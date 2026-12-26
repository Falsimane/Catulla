//! Lecture RTF : marques, styles nommés, notes, commentaires, liens, listes, images. Police, taille et couleur du texte sont ignorées.
//! Écrit pour les deux familles de fichiers rencontrées : celle de Word et de LibreOffice, celle des éditeurs de texte de macOS et de Qt.
use super::*;
use encoding_rs::{Encoding, WINDOWS_1252};
use std::collections::BTreeMap;
/// Commentaire ou note de bas de page gardé hors du texte, retrouvé par son identifiant.
#[derive(Clone, Debug)]
pub struct Rattache { pub note: bool, pub texte: String, pub ligne: Ligne }
/// Ce que le texte ne dit pas lui-même : commentaires, noms de styles, documents du projet.
#[derive(Default)]
pub struct Contexte<'a> { pub rattaches: HashMap<String, Rattache>, /// Numéro ou identifiant d'un style, son nom.
    pub styles: HashMap<String, String>, pub cible: Option<&'a dyn Fn(&str) -> Option<Uuid>>, pub date: i64 }
#[derive(Default, Debug)]
pub struct Rtf { pub blocs: Vec<Value>, pub niveaux: Vec<u8>, pub images: Vec<(ImageImport, Vec<u8>)>, pub avis: BTreeMap<&'static str, usize>, pub styles_inconnus: Vec<String>, /// Annotations d'un texte vide, sans rien où les attacher.
    pub orphelines: Vec<String>, pub rattaches_vus: Vec<String> }
impl Rtf {
    pub fn lecture(self) -> Lecture {
        Lecture {
            titre: String::new(),
            blocs: self.blocs,
            niveaux: self.niveaux,
            images: self.images.into_iter().map(|x| x.0).collect(),
            avis: self.avis.into_iter().map(|(code, n)| Avis { code, n }).collect()
        }
    }
}
#[derive(Clone, Copy, PartialEq, Debug)]
enum Dest { Texte, Rien, Polices, Couleurs, Styles, Image, Instruction, Puce }
#[derive(Clone)]
struct Etat { m: Marques, cache: bool, dest: Dest, uc: usize, police: i32, centre: bool, style: i32, /// Niveau de plan : 0 pour le plus haut, -1 sans.
    plan: i32,
    couleur: bool,
    tableau: bool,
    champ: bool,
    note: bool,
    resultat: bool,
    /// Une destination étoilée inconnue est ignorée.
    etoile: bool }
struct Lecteur<'a> { o: &'a [u8], i: usize, c: &'a Contexte<'a>, e: Etat, pile: Vec<Etat>, lignes: Vec<Ligne>, octets: Vec<u8>, saute: usize, page: &'static Encoding, polices: HashMap<i32, &'static Encoding>, couleurs: Vec<[u8; 3]>, rvb: [u8; 3],
    styles: HashMap<i32, String>,
    plans: HashMap<i32, i32>,
    nom: String,
    champs: Vec<String>,
    image: (String, Vec<u8>),
    puce: String,
    est_puce: bool,
    dans_tableau: bool,
    para: Option<String>,
    para_ligne: Option<String>,
    annotation: Option<String>,
    nom_haut: u32,
    r: Rtf }
fn page_de(n: i32) -> &'static Encoding {
    let l = match n {
        65001 => "utf-8",
        932 => "shift_jis",
        936 => "gbk",
        949 => "euc-kr",
        950 => "big5",
        874 => "windows-874",
        866 => "ibm866",
        10000 => "macintosh",
        10007 => "x-mac-cyrillic",
        n => return Encoding::for_label(format!("windows-{n}").as_bytes()).unwrap_or(WINDOWS_1252)
    };
    Encoding::for_label(l.as_bytes()).unwrap_or(WINDOWS_1252)
}
fn page_de_jeu(n: i32) -> Option<&'static Encoding> {
    Some(page_de(match n {
        0 => 1252,
        77 => 10000,
        128 => 932,
        129 => 949,
        134 => 936,
        136 => 950,
        161 => 1253,
        162 => 1254,
        163 => 1258,
        177 => 1255,
        178 => 1256,
        186 => 1257,
        204 => 1251,
        222 => 874,
        238 => 1250,
        _ => return None
    }))
}
/// Nom de la teinte la plus proche ; rien pour un blanc, un gris ou un noir, qui sont des fonds de page.
pub fn teinte(c: [u8; 3]) -> Option<&'static str> {
    let (r, v, b) = (c[0] as i32, c[1] as i32, c[2] as i32);
    let (max, min) = (r.max(v).max(b), r.min(v).min(b));
    if max - min < 28 { return None }
    let d = (max - min) as f32;
    let h = if max == r {
        60.0 * ((v - b) as f32 / d).rem_euclid(6.0)
    } else if max == v {
        60.0 * ((b - r) as f32 / d + 2.0)
    } else {
        60.0 * ((r - v) as f32 / d + 4.0)
    };
    Some(match h as i32 { 20..=69 => "jaune", 70..=169 => "vert", 170..=269 => "bleu", _ => "rose" })
}
pub fn lire(o: &[u8], c: &Contexte) -> Res<Rtf> {
    let o = o.strip_prefix(b"\xef\xbb\xbf").unwrap_or(o);
    let debut = o.iter().position(|x| !x.is_ascii_whitespace()).unwrap_or(0);
    let o = &o[debut..];
    if !o.starts_with(b"{\\rtf") { return err("rtf_invalide", "") }
    let e = Etat {
        m: Marques::default(),
        cache: false,
        dest: Dest::Texte,
        uc: 1,
        police: -1,
        centre: false,
        style: -1,
        plan: -1,
        couleur: false,
        tableau: false,
        champ: false,
        note: false,
        resultat: false,
        etoile: false
    };
    let mut l = Lecteur {
        o,
        i: 0,
        c,
        e,
        pile: vec![],
        lignes: vec![Ligne::default()],
        octets: vec![],
        saute: 0,
        page: WINDOWS_1252,
        polices: HashMap::new(),
        couleurs: vec![],
        rvb: [0; 3],
        styles: HashMap::new(),
        plans: HashMap::new(),
        nom: String::new(),
        champs: vec![],
        image: Default::default(),
        puce: String::new(),
        est_puce: false,
        dans_tableau: false,
        para: None,
        para_ligne: None,
        annotation: None,
        nom_haut: 0,
        r: Rtf::default()
    };
    l.tout()?; Ok(l.finir())
}
impl Lecteur<'_> {
    fn compte(&mut self, c: &'static str) { *self.r.avis.entry(c).or_default() += 1 }
    fn tout(&mut self) -> Res<()> {
        while self.i < self.o.len() {
            let b = self.o[self.i]; self.i += 1;
            match b {
                b'{' => {
                    self.vider();
                    if self.pile.len() > 2000 { return err("rtf_invalide", "imbrication") }
                    self.pile.push(self.e.clone());
                    self.e.champ = false;
                    self.e.note = false;
                    self.e.resultat = false;
                    self.e.etoile = false
                }
                b'}' => { self.vider(); if !self.fermer() { break } }
                b'\\' => self.commande(),
                b'\r' | b'\n' => {}
                b => self.octet(b),
            }
        }
        self.vider(); Ok(())
    }
    fn octet(&mut self, b: u8) {
        if self.saute > 0 { self.saute -= 1; return }
        match self.e.dest {
            Dest::Image => self.image.1.push(b),
            Dest::Couleurs => if b == b';' { self.couleurs.push(self.rvb); self.rvb = [0; 3] },
            Dest::Rien => {}
            _ => self.octets.push(b)
        }
    }
    /// Convertit les octets en attente selon la page de code de la police courante.
    fn vider(&mut self) {
        if self.octets.is_empty() { return }
        let p = self.polices.get(&self.e.police).copied().unwrap_or(self.page);
        let t = p.decode_without_bom_handling(&self.octets).0.into_owned();
        self.octets.clear();
        self.ecrire(&t)
    }
    fn car(&mut self, c: char) {
        self.vider();
        if self.saute > 0 { self.saute -= 1; return }
        self.ecrire(c.encode_utf8(&mut [0; 4]))
    }
    fn ecrire(&mut self, t: &str) {
        match self.e.dest {
            Dest::Texte if self.e.cache => {}
            Dest::Texte => self.texte(t),
            Dest::Instruction => if let Some(c) = self.champs.last_mut() { c.push_str(t) },
            Dest::Puce => self.puce.push_str(t),
            Dest::Styles => for c in t.chars() {
                if c == ';' {
                    let n = std::mem::take(&mut self.nom);
                    if self.e.style >= 0 {
                        self.styles.insert(self.e.style, n.trim().into());
                        self.plans.insert(self.e.style, self.e.plan);
                    }
                } else {
                    self.nom.push(c)
                }
            },
            _ => {}
        }
    }
    /// Texte courant : les repères que Scrivener y glisse sont reconnus et retirés.
    fn texte(&mut self, mut t: &str) {
        const R: [&str; 7] = [
            "<$Scr_",
            "<!$Scr_",
            "{\\Scrv_annot",
            "\\end_Scrv_annot}",
            "{\\Scrv_fn=",
            "\\end_Scrv_fn}",
            "{\\Scrv_fn "
        ];
        while !t.is_empty() {
            if let Some(a) = &mut self.annotation {
                let (x, reste) = match t.find("\\end_Scrv_annot}") {
                    Some(p) => (&t[..p], Some(&t[p + 16..])),
                    None => (t, None)
                };
                a.push_str(x);
                let Some(r) = reste else { return };
                t = r;
                let a = self.annotation.take().unwrap();
                let a = a.split_once("\\text=").map(|x| x.1.to_string()).unwrap_or(a);
                self.annoter(&a);
                continue
            }
            let Some((p, k)) = R.iter()
                .enumerate()
                .filter_map(|(k, r)| t.find(r).map(|p| (p, k)))
                .min() else { self.poser(t); return };
            self.poser(&t[..p]); let apres = &t[p + R[k].len()..];
            match k {
                0 | 1 => {
                    let Some(f) = apres.find('>').filter(|f| *f < 60) else { self.poser(R[k]); t = apres; continue };
                    self.repere(&apres[..f], k == 0);
                    t = &apres[f + 1..]
                }
                2 => { self.annotation = Some(String::new()); t = apres }
                4 | 6 => { self.lignes.push(Ligne::default()); t = apres }
                5 => { if self.lignes.len() > 1 { let n = self.lignes.pop().unwrap(); self.ligne().note(n) } t = apres }
                _ => t = apres,
            }
        }
    }
    fn repere(&mut self, r: &str, ouvre: bool) {
        let (genre, n) = r.split_once("::").unwrap_or((r, "")); let nom = self.c.styles.get(n).cloned();
        match genre {
            "H" if nom.is_none() => {}
            "Ps" | "H" => {
                self.para = None;
                if ouvre {
                    let n = nom.unwrap_or_else(|| format!("#{n}"));
                    self.para_ligne = Some(n.clone());
                    self.para = Some(n)
                }
            }
            _ => {
                let Some(n) = nom else { return };
                let b = n.to_lowercase();
                let m = if ["emphasis", "emphase", "accentuation"].iter().any(|x| b.contains(x)) {
                    "italique"
                } else if ["strong", "forte", "élevé"].iter().any(|x| b.contains(x)) {
                    "gras"
                } else if b.contains("code") {
                    "code"
                } else {
                    if ouvre { self.inconnu(&n) }
                    return
                };
                self.e.m.mettre(m, ouvre)
            }
        }
    }
    fn inconnu(&mut self, n: &str) {
        if !self.r.styles_inconnus.iter().any(|x| x == n) { self.r.styles_inconnus.push(n.into()) }
    }
    fn ligne(&mut self) -> &mut Ligne { self.lignes.last_mut().unwrap() }
    fn poser(&mut self, t: &str) {
        if t.is_empty() { return }
        if self.e.couleur && !t.trim().is_empty() { self.compte("couleurs") }
        let mut m = self.e.m.clone();
        if m.lien.is_some() { m.mettre("souligne", false) }
        self.ligne().texte(t, &m)
    }
    /// Une annotation n'a pas de passage à elle : elle attend, puis s'attache au mot le plus proche.
    fn annoter(&mut self, t: &str) {
        let t = t.trim().to_string();
        if !t.is_empty() { self.ligne().v.push(json!({"type": "annotation", "texte": t})) }
    }
    fn mot(&mut self) -> (String, Option<i32>) {
        let d = self.i;
        while self.o.get(self.i).is_some_and(|c| c.is_ascii_alphabetic()) { self.i += 1 }
        let m = String::from_utf8_lossy(&self.o[d..self.i]).into_owned();
        let d = self.i;
        if self.o.get(self.i) == Some(&b'-') && self.o.get(self.i + 1).is_some_and(u8::is_ascii_digit) { self.i += 1 }
        while self.o.get(self.i).is_some_and(u8::is_ascii_digit) { self.i += 1 }
        let n = std::str::from_utf8(&self.o[d..self.i]).ok()
            .and_then(|s| s.parse::<i64>().ok())
            .map(|n| n.clamp(i32::MIN as i64, i32::MAX as i64) as i32);
        if self.o.get(self.i) == Some(&b' ') { self.i += 1 }
        (m, n)
    }
    fn commande(&mut self) {
        let Some(&b) = self.o.get(self.i) else { return };
        if !b.is_ascii_alphabetic() {
            self.i += 1;
            match b {
                b'\'' => {
                    let h = self.o.get(self.i..self.i + 2)
                        .and_then(|x| std::str::from_utf8(x).ok())
                        .and_then(|x| u8::from_str_radix(x, 16).ok());
                    if let Some(x) = h { self.i += 2; self.octet(x) }
                }
                b'~' => self.car('\u{a0}'), b'_' => self.car('\u{2011}'), b'-' => {} b'*' => self.e.etoile = true,
                b'\r' | b'\n' => {
                    if b == b'\r' && self.o.get(self.i) == Some(&b'\n') { self.i += 1 }
                    self.vider();
                    self.fin_para()
                }
                b'\\' | b'{' | b'}' => self.octet(b), _ => {}
            }
            return
        }
        let (m, n) = self.mot(); let oui = n != Some(0);
        if m == "u" {
            self.vider();
            let c = n.unwrap_or(0);
            let c = if c < 0 { c + 65536 } else { c } as u32;
            self.unicode(c);
            self.saute = self.e.uc;
            return
        }
        // Les substituts d'un caractère Unicode peuvent être écrits en commandes.
        if self.saute > 0 && !matches!(m.as_str(), "par" | "line" | "tab" | "cell" | "row") {
            self.saute -= 1;
            if m != "bin" { return }
        }
        if m == "bin" {
            let l = n.unwrap_or(0).max(0) as usize;
            let f = (self.i + l).min(self.o.len());
            if self.e.dest == Dest::Image { self.image.1 = self.o[self.i..f].to_vec(); self.image.0.push('b') }
            self.i = f;
            return
        }
        self.vider(); let etoile = std::mem::take(&mut self.e.etoile);
        match m.as_str() {
            // ——— Destinations ———
            "fonttbl" => self.e.dest = Dest::Polices,
            "colortbl" => self.e.dest = Dest::Couleurs,
            "stylesheet" => self.e.dest = Dest::Styles,
            "info" | "header" | "footer" | "headerl" | "headerr" | "headerf" | "footerl" | "footerr" | "footerf" | "listtable" | "listoverridetable" | "revtbl" | "rsidtbl" | "generator" | "filetbl" | "themedata" | "xmlnstbl" | "nonshppict" | "atnid" | "atnauthor" | "atnref" | "atndate" | "atnicn" | "ftnsep" | "ftnsepc" | "aftnsep" | "pgdsctbl" | "shptxt" | "bkmkstart" | "bkmkend" | "NeXTGraphic" => {
                if m == "NeXTGraphic" { self.compte("images_refusees") }
                self.e.dest = Dest::Rien
            }
            "pict" => { if self.e.dest != Dest::Rien { self.e.dest = Dest::Image; self.image = Default::default() } }
            "pngblip" | "jpegblip" | "wmetafile" | "emfblip" | "dibitmap" | "macpict" if self.e.dest == Dest::Image => self.image.0 = match m.as_str() {
                "pngblip" => "png",
                "jpegblip" => "jpg",
                _ => "?"
            }.into(),
            "field" => { self.e.champ = true; self.champs.push(String::new()) }
            "fldinst" => if self.e.dest != Dest::Rien { self.e.dest = Dest::Instruction },
            "fldrslt" => {
                self.e.dest = Dest::Texte;
                self.e.resultat = true;
                let i = self.champs.last().cloned().unwrap_or_default();
                self.lien(&i)
            }
            "footnote" => { self.lignes.push(Ligne::default()); self.e.note = true; self.e.m = Marques::default() }
            "annotation" => { self.compte("commentaires"); self.e.dest = Dest::Rien }
            "listtext" | "pntext" => { self.e.dest = Dest::Puce; self.puce.clear(); self.est_puce = true }
            "shppict" | "ltrch" | "rtlch" | "hich" | "loch" | "dbch" => {}
            _ if etoile => self.e.dest = Dest::Rien,
            // ——— Jeux de caractères ———
            "ansicpg" => if let Some(n) = n.filter(|n| *n > 0) { self.page = page_de(n) },
            "mac" => self.page = page_de(10000),
            "pc" | "pca" => self.page = page_de(1252),
            "uc" => self.e.uc = n.unwrap_or(1).max(0) as usize,
            "f" => self.e.police = n.unwrap_or(0),
            "fcharset" if self.e.dest == Dest::Polices => if let Some(p) = page_de_jeu(n.unwrap_or(0)) {
                self.polices.insert(self.e.police, p);
            },
            "cpg" if self.e.dest == Dest::Polices => { self.polices.insert(self.e.police, page_de(n.unwrap_or(1252))); }
            "red" => self.rvb[0] = n.unwrap_or(0) as u8,
            "green" => self.rvb[1] = n.unwrap_or(0) as u8,
            "blue" => self.rvb[2] = n.unwrap_or(0) as u8,
            // ——— Caractères ———
            "i" => self.e.m.mettre("italique", oui),
            "b" => self.e.m.mettre("gras", oui),
            "scaps" => self.e.m.mettre("capitales", oui),
            "v" => self.e.cache = oui,
            "ul" | "uld" | "uldb" | "ulw" | "uldash" | "ulth" | "ulwave" => self.e.m.mettre("souligne", oui),
            "ulnone" => self.e.m.mettre("souligne", false),
            "strike" | "striked" => self.e.m.mettre("barre", oui),
            "super" => { self.e.m.mettre("indice", false); self.e.m.mettre("exposant", oui) }
            "sub" => { self.e.m.mettre("exposant", false); self.e.m.mettre("indice", oui) }
            "nosupersub" => { self.e.m.mettre("exposant", false); self.e.m.mettre("indice", false) }
            "highlight" | "cb" | "chcbpat" => {
                let c = self.couleurs.get(n.unwrap_or(0).max(0) as usize).copied().filter(|_| n.unwrap_or(0) > 0);
                self.e.m.surligne = c.and_then(teinte)
            }
            "cf" => self.e.couleur = self.e.m.lien.is_none() && self.couleurs
                .get(n.unwrap_or(0).max(0) as usize)
                .copied()
                .filter(|_| n.unwrap_or(0) > 0)
                .and_then(teinte)
                .is_some(),
            "plain" => {
                let (l, c) = (self.e.m.lien.take(), self.e.m.commentaire.take());
                self.e.m = Marques { lien: l, commentaire: c, ..Default::default() };
                self.e.couleur = false;
                self.e.cache = false
            }
            // ——— Paragraphes ———
            "pard" => {
                self.e.centre = false;
                self.e.tableau = false;
                self.e.plan = -1;
                if self.e.dest == Dest::Texte { self.e.style = -1 }
            }
            "outlinelevel" => self.e.plan = n.unwrap_or(-1),
            "qc" => self.e.centre = true,
            "ql" | "qr" | "qj" => self.e.centre = false,
            "s" => self.e.style = n.unwrap_or(-1),
            "intbl" => self.e.tableau = true,
            "cs" | "ds" | "ts" if self.e.dest == Dest::Styles => self.e.style = -1,
            "par" | "sect" => if self.e.dest == Dest::Texte {
                if self.e.tableau && self.lignes.len() == 1 {
                    self.ligne().texte(" ", &Marques::default())
                } else {
                    self.fin_para()
                }
            },
            "page" | "column" => if self.e.dest == Dest::Texte {
                self.compte("sauts");
                if !self.lignes[0].v.is_empty() { self.fin_para() }
            },
            "line" => if self.e.dest == Dest::Texte { self.ligne().saut() },
            "cell" | "nestcell" => {
                if !self.dans_tableau { self.dans_tableau = true; self.compte("tableaux") }
                self.ligne().texte("\t", &Marques::default())
            }
            "row" | "nestrow" => { self.fin_para(); self.dans_tableau = true }
            "tab" => self.car('\t'),
            "emdash" => self.car('—'),
            "endash" => self.car('–'),
            "lquote" => self.car('‘'),
            "rquote" => self.car('’'),
            "ldblquote" => self.car('“'),
            "rdblquote" => self.car('”'),
            "bullet" => self.car('•'),
            "emspace" => self.car('\u{2003}'),
            "enspace" => self.car('\u{2002}'),
            "qmspace" => self.car('\u{2005}'),
            "zwj" => self.car('\u{200d}'),
            "zwnj" => self.car('\u{200c}'),
            _ => {}
        }
    }
    /// `\u` compte en unités UTF-16 : les deux moitiés d'un caractère rare arrivent l'une après l'autre.
    fn unicode(&mut self, c: u32) {
        if (0xd800..0xdc00).contains(&c) { self.nom_haut = c; return }
        let c = if (0xdc00..0xe000).contains(&c) && self.nom_haut != 0 {
            0x10000 + ((self.nom_haut - 0xd800) << 10) + (c - 0xdc00)
        } else {
            c
        };
        self.nom_haut = 0;
        match char::from_u32(c) {
            Some('\u{2028}') => if self.e.dest == Dest::Texte { self.ligne().saut() },
            Some('\u{2029}') => self.fin_para(),
            Some('\u{fffc}') | None => {}
            Some(c) if ('\u{e000}'..='\u{f8ff}').contains(&c) => self.compte("symboles"),
            Some(c) => self.ecrire(c.encode_utf8(&mut [0; 4]))
        }
    }
    /// Adresse d'un champ : web, autre document du projet, commentaire ou note rattachés.
    fn lien(&mut self, i: &str) {
        let i = i.trim();
        let Some(r) = i.strip_prefix("HYPERLINK").or_else(|| i.strip_prefix("hyperlink")) else { return };
        let r = r.trim();
        if r.starts_with("\\l") { return }
        let h = r.strip_prefix('"')
            .map(|x| x.split('"').next().unwrap_or(""))
            .unwrap_or_else(|| r.split_whitespace().next().unwrap_or(""))
            .trim()
            .to_string();
        let bas = h.to_lowercase();
        if let Some(id) = bas.strip_prefix("scrivcmt://") {
            let id = id.trim_end_matches('/').to_string();
            match self.c.rattaches.get(&id) {
                Some(x) => {
                    self.r.rattaches_vus.push(id.clone());
                    if !x.note {
                        self.e.m.commentaire = Some((Uuid::new_v4().to_string(), x.texte.clone(), self.c.date))
                    }
                }
                None => self.compte("commentaires_perdus")
            }
            return
        }
        if ["scrivlnk://", "x-scrivener-item://", "scriv://"].iter().any(|p| bas.starts_with(p)) {
            let cle = h.rsplit(['/', '=', '?']).find(|x| !x.is_empty()).unwrap_or("");
            match self.c.cible.and_then(|f| f(cle)) {
                Some(u) => self.e.m.lien = Some(format!("catulla:{u}")),
                None => self.compte("liens_perdus")
            }
            return
        }
        if markdown::lien_permis(&h) { self.e.m.lien = Some(h) } else if !h.is_empty() { self.compte("liens_refuses") }
    }
    /// Fin de groupe : les notes, les images et les champs prennent leur place. Faux à la fin du document.
    fn fermer(&mut self) -> bool {
        let Some(avant) = self.pile.pop() else { return false };
        let e = std::mem::replace(&mut self.e, avant);
        self.saute = 0;
        if e.note && self.lignes.len() > 1 { let n = self.lignes.pop().unwrap(); self.ligne().note(n) }
        if e.dest == Dest::Image && self.e.dest != Dest::Image { self.finir_image() }
        if e.resultat {
            let i = self.champs.last().cloned().unwrap_or_default().to_lowercase();
            if let Some(p) = i.find("scrivcmt://") {
                let id: String = i[p + 11..].chars()
                    .take_while(|c| !c.is_whitespace() && *c != '"' && *c != '/')
                    .collect();
                if let Some(x) = self.c.rattaches.get(&id).filter(|x| x.note) {
                    let l = x.ligne.clone();
                    self.ligne().note(l)
                }
            }
        }
        if e.champ { self.champs.pop(); }
        !self.pile.is_empty()
    }
    fn finir_image(&mut self) {
        let (g, brut) = std::mem::take(&mut self.image);
        let binaire = g.ends_with('b');
        let ext = g.trim_end_matches('b').to_string();
        if self.e.dest == Dest::Rien { return }
        if !["png", "jpg"].contains(&ext.as_str()) { self.compte("images_refusees"); return }
        let o = if binaire {
            brut
        } else {
            let h: Vec<u8> = brut.into_iter().filter_map(|c| (c as char).to_digit(16).map(|x| x as u8)).collect();
            h.chunks_exact(2).map(|c| c[0] << 4 | c[1]).collect()
        };
        if o.len() < 16 { self.compte("images_refusees"); return }
        let n = self.r.images.len() + 1;
        let nom = format!("image-{n}.{ext}");
        self.ligne().texte(&format!("[Image : {nom}]"), &Marques::default());
        self.r.images.push((ImageImport { cle: nom.clone(), nom, ext }, o));
    }
    fn fin_para(&mut self) {
        if self.e.dest != Dest::Texte { return }
        if self.lignes.len() > 1 { self.ligne().saut(); return }
        let mut l = std::mem::take(&mut self.lignes[0]);
        let nom = self.para_ligne.take().or_else(|| self.styles.get(&self.e.style).cloned());
        self.para_ligne = self.para.clone();
        if !self.e.tableau { self.dans_tableau = false }
        if std::mem::take(&mut self.est_puce) {
            self.compte("listes");
            let p = self.puce.trim();
            let c: String = p.chars().filter(|c| c.is_alphanumeric()).collect();
            let p = if c.is_empty() { "– ".to_string() } else { format!("{c}. ") };
            let mut v = Ligne::default();
            v.texte(&p, &Marques::default());
            let corps = std::mem::take(&mut l).net();
            v.v.extend(corps);
            l = v
        }
        let bas = nom.as_deref().unwrap_or("").to_lowercase(); let mut niveau = 0;
        for p in ["heading ", "titre ", "intertitre "] {
            if let Some(n) = bas.strip_prefix(p)
                .and_then(|x| x.trim().parse::<u8>().ok())
                .filter(|n| (1..=9).contains(n)) { niveau = n }
        }
        if niveau == 0 && (bas == "heading" || bas == "intertitre") { niveau = 3 }
        if niveau == 0 {
            let p = if self.e.plan >= 0 { self.e.plan } else { self.plans.get(&self.e.style).copied().unwrap_or(-1) };
            if (0..=8).contains(&p) { niveau = p as u8 + 1 }
        }
        let connu = nom.as_deref().and_then(style_de_nom); if niveau == 0 && connu == Some("titre") { niveau = 1 }
        let style = match niveau {
            1 | 2 => "titre",
            3.. => "soustitre",
            _ => connu.unwrap_or_else(|| {
                if [
                    "",
                    "normal",
                    "body",
                    "corps",
                    "corps de texte",
                    "body text",
                    "no style",
                    "sans style"
                ].contains(&bas.as_str()) || bas
                    .contains("footnote") || bas
                    .contains("comment") { "corps" } else { "?" }
            })
        };
        let style = if style == "?" {
            let n = nom.clone().unwrap_or_default();
            if !l.v.is_empty() { self.inconnu(&n) }
            if bas.contains("center") || bas.contains("centr") || self.e.centre { "centre" } else { "corps" }
        } else if style == "corps" && self.e.centre {
            "centre"
        } else {
            style
        };
        // Le gras d'un titre appartient à son style, pas à son texte.
        let mut c = l.net();
        if niveau > 0 && c.iter().all(|x| x["type"] != "text" || x["marks"].as_array().is_some_and(
            |m| m.iter().any(|k| k["type"] == "gras")
        )) {
            for x in &mut c {
                if let Some(m) = x.get_mut("marks").and_then(Value::as_array_mut) {
                    m.retain(|k| k["type"] != "gras");
                    if m.is_empty() { x.as_object_mut().unwrap().remove("marks"); }
                }
            }
        }
        let brut: String = c.iter().filter_map(|x| x["text"].as_str()).collect();
        if est_separateur(&brut) && c.iter().all(|x| x["type"] == "text") {
            self.r.blocs.push(json!({"type": "separateur"}))
        } else {
            self.r.blocs.push(paragraphe(style, c))
        }
        self.r.niveaux.push(niveau);
    }
    fn finir(mut self) -> Rtf {
        while self.lignes.len() > 1 { let n = self.lignes.pop().unwrap(); self.ligne().note(n) }
        self.e.dest = Dest::Texte;
        if let Some(a) = self.annotation.take() {
            let a = a.split_once("\\text=").map(|x| x.1.to_string()).unwrap_or(a);
            self.annoter(&a)
        }
        if !self.lignes[0].v.is_empty() || self.est_puce { self.fin_para() }
        let mut r = self.r;
        r.orphelines = attacher(&mut r.blocs, &mut r.niveaux, self.c.date);
        sans_blancs(&mut r.blocs, &mut r.niveaux);
        r
    }
}
/// Lignes vides : gardées quand elles séparent quelque chose, retirées autour d'un titre, et partout quand il y en a une après chaque paragraphe.
pub(super) fn sans_blancs(blocs: &mut Vec<Value>, niveaux: &mut Vec<u8>) {
    let vide = |b: &Value| b["type"] == "paragraphe" && b["content"].is_null();
    let pleins = blocs.iter().filter(|b| !vide(b)).count();
    let suivies = blocs.windows(2).filter(|w| !vide(&w[0]) && vide(&w[1])).count();
    let partout = pleins > 2 && suivies * 10 >= (pleins - 1) * 8;
    let (mut b, mut n) = (vec![], vec![]);
    for (x, y) in std::mem::take(blocs).into_iter().zip(std::mem::take(niveaux)) {
        if vide(&x) && (partout || n.last()
                .is_some_and(|n| *n > 0) || b
                .last()
                .is_none_or(|p| vide(p) || p["type"] == "separateur")) { continue }
        if (x["type"] == "separateur" || y > 0) && b.last().is_some_and(vide) { b.pop(); n.pop(); }
        b.push(x);
        n.push(y)
    }
    while b.last().is_some_and(vide) { b.pop(); n.pop(); } *blocs = b;
    *niveaux = n;
}
/// Pose chaque annotation, en commentaire, sur le mot qui la précède ; à défaut, sur celui qui la suit.
pub(super) fn attacher(blocs: &mut Vec<Value>, niveaux: &mut Vec<u8>, date: i64) -> Vec<String> {
    let mut attente: Vec<(String, i64)> = vec![]; let mut dernier: Option<usize> = None;
    fn sur(c: &mut Vec<Value>, i: usize, fin: bool, t: &str, date: i64) -> bool {
        let Some(x) = c.get(i)
            .filter(|x| x["text"].as_str().is_some_and(|t| t.chars().any(char::is_alphanumeric)))
            .cloned() else { return false };
        let s = x["text"].as_str().unwrap().to_string();
        let (a, b) = if fin {
            let f = s.trim_end().len();
            (s[..f].rfind(char::is_whitespace).map_or(0, |p| p + s[p..].chars().next().unwrap().len_utf8()), f)
        } else {
            let d = s.len() - s.trim_start().len();
            (d, s[d..].find(char::is_whitespace).map_or(s.len(), |p| d + p))
        };
        let bout = |t: &str,
        plus: Option<Value>| {
            let mut m = x["marks"].as_array().cloned().unwrap_or_default();
            if let Some(p) = plus { m.insert(0, p) }
            (!t.is_empty()).then(|| if m.is_empty() {
                json!({"type": "text", "text": t})
            } else {
                json!({"type": "text", "marks": m, "text": t})
            })
        };
        let l: Vec<Value> = [
            bout(&s[..a], None),
            bout(&s[a..b], Some(commentaire(&Uuid::new_v4().to_string(), t, date))),
            bout(&s[b..], None)
        ].into_iter().flatten().collect();
        c.splice(i..=i, l);
        true
    }
    let mut vides = vec![];
    for k in 0..blocs.len() {
        let Some(mut c) = blocs[k]["content"].as_array().cloned() else { continue };
        let avait = c.iter().any(|x| x["type"] == "annotation");
        while !attente.is_empty() {
            let Some(i) = c.iter().position(|x| x["text"].as_str().is_some_and(
                |t| t.chars().any(char::is_alphanumeric)
            )) else { break };
            let (t, date) = attente.remove(0);
            sur(&mut c, i, false, &t, date);
        }
        while let Some(i) = c.iter().position(|x| x["type"] == "annotation") {
            let a = c.remove(i);
            let (t, date) = (a["texte"].as_str().unwrap_or("").to_string(), a["date"].as_i64().unwrap_or(date));
            if let Some(j) = (0..i).rev().find(|j| c[*j]["text"].as_str().is_some_and(
                |t| t.chars().any(char::is_alphanumeric)
            )) {
                sur(&mut c, j, true, &t, date);
            } else if let Some(j) = (i..c.len()).find(|j| c[*j]["text"].as_str().is_some_and(|t| t.chars().any(char::is_alphanumeric))) {
                sur(&mut c, j, false, &t, date);
            }
            else if let Some(d) = dernier {
                let mut p = blocs[d]["content"].as_array().cloned().unwrap();
                if let Some(j) = (0..p.len()).rev().find(|j| p[*j]["text"].as_str().is_some_and(
                    |t| t.chars().any(char::is_alphanumeric)
                )) {
                    sur(&mut p, j, true, &t, date);
                }
                blocs[d]["content"] = p.into()
            } else {
                attente.push((t, date))
            }
        }
        let c = Ligne { v: c }.net();
        if avait && c.is_empty() { vides.push(k); blocs[k].as_object_mut().unwrap().remove("content"); continue }
        if c.iter().any(|x| x["text"].as_str().is_some_and(
            |t| t.chars().any(char::is_alphanumeric)
        )) { dernier = Some(k) }
        if !c.is_empty() { blocs[k]["content"] = c.into() }
    }
    for k in vides.into_iter().rev() { blocs.remove(k); niveaux.remove(k); } attente.into_iter().map(|x| x.0).collect()
}
