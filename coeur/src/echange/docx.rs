//! Lecture DOCX : styles nommés, marques, notes, commentaires, liens, listes, images. Police, taille et couleur sont ignorées.
use super::*;
use super::{rtf::{attacher, sans_blancs, teinte}, xml::{xml, El, Nd}};
use std::io::{Cursor, Read};
const MAX: u64 = 400 << 20;
pub(super) type Zip<'a> = zip::ZipArchive<Cursor<&'a [u8]>>;
pub(super) fn partie(z: &mut Zip, n: &str) -> Res<Option<Vec<u8>>> {
    let Ok(f) = z.by_name(n) else { return Ok(None) };
    let mut v = vec![];
    f.take(MAX + 1).read_to_end(&mut v)?;
    if v.len() as u64 > MAX { return err("docx_invalide", "trop volumineux") }
    Ok(Some(v))
}
fn partie_xml(z: &mut Zip, n: &str) -> Res<Option<El>> {
    match partie(z, n)? {
        Some(o) => Ok(Some(xml(&decoder(&o).0).map_err(|e| crate::erreur::Erreur { code: "docx_invalide", ..e })?)),
        None => Ok(None)
    }
}
#[derive(Default, Clone)]
struct Style {
    nom: String,
    base: Option<String>,
    niveau: Option<u8>,
    props: Props,
    liste: Option<(String, usize)>,
    centre: Option<bool>
}
/// `None` : non précisé, donc hérité.
#[derive(Default, Clone)]
struct Props {
    i: Option<bool>,
    b: Option<bool>,
    u: Option<bool>,
    s: Option<bool>,
    v: Option<&'static str>,
    sc: Option<bool>,
    caps: Option<bool>,
    cache: Option<bool>,
    fond: Option<Option<&'static str>>
}
fn oui(e: &El) -> bool { !matches!(e.a("w:val"), Some("0" | "false" | "none" | "off")) }
fn props(r: Option<&El>) -> Props {
    let mut p = Props::default(); let Some(r) = r else { return p };
    for e in r.els() { match e.nom.as_str() { "w:i" => p.i = Some(oui(e)), "w:b" => p.b = Some(oui(e)), "w:u" => p.u = Some(oui(e)), "w:strike" | "w:dstrike" => p.s = Some(oui(e) || p.s == Some(true)), "w:smallCaps" => p.sc = Some(oui(e)), "w:caps" => p.caps = Some(oui(e)), "w:vanish" => p.cache = Some(oui(e)), "w:highlight" => p.fond = Some(match e.a("w:val").unwrap_or("").to_lowercase() {
        c if c.contains("yellow") => Some("jaune"),
        c if c.contains("green") => Some("vert"),
        c if c.contains("blue") || c.contains("cyan") => Some("bleu"),
        c if c.contains("magenta") || c.contains("red") => Some("rose"),
        _ => None
    }),
        "w:shd" if p.fond.is_none() => p.fond = e
            .a("w:fill")
            .and_then(|h| u32::from_str_radix(h, 16).ok())
            .map(|c| teinte([(c >> 16) as u8, (c >> 8) as u8, c as u8])),
        "w:vertAlign" => p.v = Some(match e.a("w:val") {
            Some("superscript") => "exposant",
            Some("subscript") => "indice",
            _ => ""
        }),
        _ => {} } } p
}
impl Props {
    fn sur(self, b: &Props) -> Props {
        Props {
            i: self.i.or(b.i),
            b: self.b.or(b.b),
            u: self.u.or(b.u),
            s: self.s.or(b.s),
            v: self.v.or(b.v),
            sc: self.sc.or(b.sc),
            caps: self.caps.or(b.caps),
            cache: self.cache.or(b.cache),
            fond: self.fond.or(b.fond)
        }
    }
}
struct Doc { styles: HashMap<String, Style>, liens: HashMap<String, String>, notes: HashMap<String, Ligne>, listes: HashMap<(String, usize), bool>, rangs: HashMap<(String, usize), u32>, lec: Lecture, n: HashMap<&'static str, usize>, champ: usize, code_champ: bool, /// Texte et date des commentaires, par identifiant.
    coms: HashMap<String, (String, i64)>, com: Suivi, cadres: Vec<Value>, saut: bool }
impl Doc {
    fn compte(&mut self, c: &'static str) { *self.n.entry(c).or_default() += 1 }
    fn chaine(&self, id: Option<&str>) -> Vec<&Style> {
        let (mut v, mut c) = (vec![], id);
        while let Some(s) = c.and_then(|c| self.styles.get(c)) {
            v.push(s);
            if v.len() > 30 { break }
            c = s.base.as_deref();
        }
        v
    }
    fn run(&mut self, r: &El, lien: &Option<String>, l: &mut Ligne, note: bool) {
        let rp = r.un("w:rPr");
        let car = self.chaine(rp.and_then(|x| x.val("w:rStyle")))
            .into_iter()
            .fold(Props::default(), |a, s| a.sur(&s.props));
        let p = props(rp).sur(&car);
        if p.cache == Some(true) { return }
        let mut m = Marques { lien: lien.clone(), surligne: p.fond.flatten(), ..Default::default() };
        for (k, v) in [
            ("italique", p.i),
            ("gras", p.b),
            ("souligne", p.u.filter(|_| lien.is_none())),
            ("barre", p.s),
            ("capitales", p.sc)
        ] {
            if v == Some(true) { m.mettre(k, true) }
        }
        if let Some(v) = p.v.filter(|v| !v.is_empty()) { m.mettre(v, true) }
        for e in r.els() { match e.nom.as_str() {
            "w:fldChar" => match e.a("w:fldCharType") {
                Some("begin") => { self.champ += 1; self.code_champ = true }
                Some("separate") => self.code_champ = false,
                Some("end") => { self.champ = self.champ.saturating_sub(1); self.code_champ = false }
                _ => {}
            },
            _ if self.code_champ => {}
            "w:commentReference" if !note => {
                let k = e.a("w:id").unwrap_or("").to_string();
                if !self.com.vu(&k) {
                    if let Some((t, d)) = self.coms.get(&k) {
                        l.v.push(json!({"type": "annotation", "texte": t, "date": d}))
                    }
                }
            }
            "w:t" => {
                let t: String = e.enfants.iter()
                    .filter_map(|n| if let Nd::T(t) = n { Some(t.as_str()) } else { None })
                    .collect();
                if !note && !t.is_empty() { m.commentaire = self.com.marque() }
                l.texte(&if p.caps == Some(true) { t.to_uppercase() } else { t }, &m)
            }
            "w:tab" => l.texte("\t", &m), "w:noBreakHyphen" => l.texte("\u{2011}", &m),
            "w:br" | "w:cr" => if matches!(e.a("w:type"), Some("page" | "column")) {
                self.saut = true;
                self.compte("sauts")
            } else {
                l.saut()
            },
            "w:sym" => if let Some(c) = e.a("w:char")
                .and_then(|c| u32::from_str_radix(c, 16).ok())
                .and_then(char::from_u32)
                .filter(|c| !('\u{e000}'..='\u{f8ff}').contains(c)) {
                    l.texte(&c.to_string(), &m)
                } else {
                    self.compte("symboles")
                },
            "w:footnoteReference" | "w:endnoteReference" if !note => {
                let k = format!("{}{}", if e.nom.starts_with("w:f") { "f" } else { "e" }, e.a("w:id").unwrap_or(""));
                if let Some(c) = self.notes.get(&k).cloned() { l.note(c) }
            }
            "w:drawing" | "w:pict" | "w:object" | "mc:AlternateContent" => self.dessin(e, l),
            _ => {}
        } }
    }
    fn dessin(&mut self, e: &El, l: &mut Ligne) {
        let mut v = vec![]; e.cherche("a:blip", &mut v); e.cherche("v:imagedata", &mut v); let mut vus = vec![];
        for b in v { let Some(c) = b.a("r:embed").or(b.a("r:id")).and_then(|i| self.liens.get(i)).cloned() else { continue }; if vus.contains(&c) { continue } vus.push(c.clone());
            let nom = c.rsplit('/').next().unwrap_or("").to_string();
            let ext = nom.rsplit('.').next().unwrap_or("").to_lowercase();
            if !["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].contains(&ext.as_str()) {
                self.compte("images_refusees");
                continue
            }
            l.texte(&format!("[Image : {nom}]"), &Marques::default());
            if !self.lec.images.iter().any(|x| x.cle == c) { self.lec.images.push(ImageImport { cle: c, nom, ext }) } }
        // Le texte d'une zone suit le paragraphe où elle est ancrée. Word l'écrit deux fois, pour ses anciennes versions : une seule est lue.
        let e = if e.nom == "mc:AlternateContent" { e.un("mc:Choice").unwrap_or(e) } else { e };
        let mut t = vec![];
        e.cherche("w:txbxContent", &mut t);
        let mut vu = false;
        for z in t {
            let mut ps = vec![];
            z.cherche("w:p", &mut ps);
            for p in ps {
                let mut l = Ligne::default();
                self.contenu(p, &None, &mut l, true);
                let c = l.net();
                if !c.is_empty() { vu = true; self.cadres.push(paragraphe("corps", c)) }
            }
        }
        if vu { self.compte("cadres") }
    }
    fn borne(&mut self, e: &El, l: &mut Ligne) {
        let k = e.a("w:id").unwrap_or("").to_string();
        if e.nom == "w:commentRangeEnd" {
            self.com.fermer(&k, l)
        } else if let Some((t, d)) = self.coms.get(&k).cloned() {
            self.com.ouvrir(&k, t, d)
        }
    }
    /// Contenu d'un paragraphe : passages, liens, révisions acceptées, champs.
    fn contenu(&mut self, p: &El, lien: &Option<String>, l: &mut Ligne, note: bool) {
        for e in p.els() { match e.nom.as_str() {
            "w:r" => self.run(e, lien, l, note),
            "w:hyperlink" => {
                let h = e.a("r:id").and_then(|i| self.liens.get(i)).filter(|h| markdown::lien_permis(h)).cloned();
                self.contenu(e, &h.or(lien.clone()), l, note)
            }
            "w:ins" | "w:moveTo" => { self.compte("revisions"); self.contenu(e, lien, l, note) }
            "w:del" | "w:moveFrom" => self.compte("revisions"),
            "w:commentRangeStart" | "w:commentRangeEnd" if !note => self.borne(e, l),
            "w:smartTag" | "w:fldSimple" | "w:sdt" | "w:sdtContent" | "w:bdo" | "w:dir" => self.contenu(e, lien, l, note),
            _ => {}
        } }
    }
    fn para(&mut self, p: &El) {
        let pp = p.un("w:pPr");
        let ch = self.chaine(pp.and_then(|x| x.val("w:pStyle"))).into_iter().cloned().collect::<Vec<_>>();
        let niveau = pp.and_then(|x| x.val("w:outlineLvl"))
            .and_then(|v| v.parse::<u8>().ok())
            .or_else(|| ch.iter().find_map(|s| s.niveau))
            .map_or(0, |n| if n < 9 { n + 1 } else { 0 });
        let mut style = "corps";
        for s in &ch { let n = s.nom.as_str(); if let Some(x) = style_de_nom(n) { style = x; break } }
        let niveau = if niveau == 0
            && style == "titre"
            && !ch.iter().any(|s| s.nom == "intertitre") { 1 } else { niveau };
        match niveau { 1 | 2 => style = "titre", 3.. => style = "soustitre", _ => {} }
        let mut l = Ligne::default(); self.saut = false;
        // Listes : la puce ou le numéro devient du texte.
        let num = pp.and_then(|x| x.un("w:numPr")).map(|n| (n.val("w:numId").unwrap_or("0").to_string(), n.val("w:ilvl")
                .and_then(|v| v.parse().ok())
                .unwrap_or(0))).or_else(|| ch.iter().find_map(|s| s.liste.clone()));
        if let Some((id, niv)) = num.filter(|(id, _)| id != "0" && niveau == 0) { self.compte("listes"); self.rangs.retain(|k, _| k.0 != id || k.1 <= niv);
            let t = if self.listes.get(&(id.clone(), niv)).copied().unwrap_or(false) {
                let r = self.rangs.entry((id, niv)).or_default();
                *r += 1;
                format!("{r}. ")
            } else {
                "– ".into()
            };
            l.texte(&t, &Marques::default()) }
        self.contenu(p, &None, &mut l, false);
        let c = l.net(); let brut: String = c.iter().filter_map(|x| x["text"].as_str()).collect();
        if est_separateur(&brut) && c.iter().all(|x| x["type"] == "text") {
            self.lec.blocs.push(json!({"type": "separateur"}));
            self.lec.niveaux.push(0);
            return
        }
        if style == "corps" && pp.and_then(|x| x.un("w:jc"))
            .map(|j| j.a("w:val") == Some("center"))
            .or_else(|| ch.iter().find_map(|s| s.centre)) == Some(true) { style = "centre" }
        // Une ligne vide sépare souvent deux scènes : elle est gardée, et triée à la fin.
        if c.is_empty() {
            if !self.saut && self.cadres.is_empty() {
                self.lec.blocs.push(paragraphe("corps", vec![]));
                self.lec.niveaux.push(0)
            }
        } else {
            self.lec.blocs.push(paragraphe(style, c));
            self.lec.niveaux.push(niveau)
        }
        for b in std::mem::take(&mut self.cadres) { self.lec.blocs.push(b); self.lec.niveaux.push(0) }
    }
    fn corps(&mut self, b: &El) {
        for e in b.els() { match e.nom.as_str() {
            "w:p" => self.para(e),
            "w:tbl" => {
                self.compte("tableaux");
                let mut r = vec![];
                e.cherche("w:tr", &mut r);
                for l in r {
                    let mut li = Ligne::default();
                    for (i, c) in l.els().filter(|x| x.nom == "w:tc").enumerate() {
                        if i > 0 { li.texte("\t", &Marques::default()) }
                        let mut ps = vec![];
                        c.cherche("w:p", &mut ps);
                        for (j, p) in ps.into_iter().enumerate() {
                            if j > 0 { li.texte(" ", &Marques::default()) }
                            self.contenu(p, &None, &mut li, false)
                        }
                    }
                    let c = li.net();
                    if !c.is_empty() { self.lec.blocs.push(paragraphe("corps", c)); self.lec.niveaux.push(0) }
                }
            }
            "w:sdt" => if let Some(c) = e.un("w:sdtContent") {
                let toc = {
                    let mut v = vec![];
                    e.cherche("w:docPartGallery", &mut v);
                    v.iter().any(|x| x.a("w:val") == Some("Table of Contents"))
                };
                if toc { self.compte("table_matieres") } else { self.corps(c) }
            },
            "w:ins" | "w:customXml" => self.corps(e),
            "w:commentRangeStart" | "w:commentRangeEnd" => {
                let mut l = Ligne::default();
                self.borne(e, &mut l);
                if !l.v.is_empty() { self.lec.blocs.push(paragraphe("corps", l.v)); self.lec.niveaux.push(0) }
            }
            _ => {}
        } }
    }
}
fn ouvrir(o: &[u8]) -> Res<(Zip<'_>, String)> {
    let mut z = zip::ZipArchive::new(Cursor::new(o)).map_err(|e| crate::erreur::Erreur {
        code: "docx_invalide",
        detail: e.to_string()
    })?;
    let r = partie_xml(&mut z, "_rels/.rels")?; let mut doc = "word/document.xml".to_string();
    if let Some(r) = r {
        let mut v = vec![];
        r.cherche("Relationship", &mut v);
        if let Some(t) = v.iter()
            .find(|x| x.a("Type").is_some_and(|t| t.ends_with("/officeDocument")))
            .and_then(|x| x.a("Target")) {
                doc = t.trim_start_matches('/').into()
            }
    }
    Ok((z, doc))
}
fn relations(z: &mut Zip, p: &str) -> Res<HashMap<String, String>> {
    let (d, f) = p.rsplit_once('/').unwrap_or(("", p));
    let mut m = HashMap::new();
    let Some(r) = partie_xml(z, &format!("{d}/_rels/{f}.rels"))? else { return Ok(m) };
    let mut v = vec![];
    r.cherche("Relationship", &mut v);
    for x in v {
        if let (Some(i), Some(t)) = (x.a("Id"), x.a("Target")) {
            m.insert(
                i.into(),
                if x.a("TargetMode") == Some("External") { t.into() } else if let Some(t) = t.strip_prefix('/') { t.into() } else { format!("{d}/{t}") }
            );
        }
    }
    Ok(m)
}
pub fn lire(o: &[u8]) -> Res<Lecture> {
    let (mut z, chemin) = ouvrir(o)?;
    let Some(corps) = partie_xml(&mut z, &chemin)? else { return err("docx_invalide", "document absent") };
    let base = chemin.rsplit_once('/').map_or("", |x| x.0).to_string();
    let mut d = Doc {
        styles: HashMap::new(),
        liens: HashMap::new(),
        notes: HashMap::new(),
        listes: HashMap::new(),
        rangs: HashMap::new(),
        lec: Lecture::default(),
        n: HashMap::new(),
        champ: 0,
        code_champ: false,
        coms: HashMap::new(),
        com: Suivi::default(),
        cadres: vec![],
        saut: false
    };
    if let Some(s) = partie_xml(&mut z, &format!("{base}/styles.xml"))? { let mut v = vec![]; s.cherche("w:style", &mut v);
        for x in v { let Some(id) = x.a("w:styleId") else { continue }; let pp = x.un("w:pPr"); let nom = x.val("w:name").unwrap_or(id).to_lowercase();
            let titre = nom.strip_prefix("heading ")
                .or(nom.strip_prefix("titre "))
                .and_then(|n| n.parse::<u8>().ok())
                .filter(|n| (1..=9).contains(n))
                .map(|n| n - 1);
            d.styles.insert(id.into(), Style { niveau: pp.and_then(|p| p.val("w:outlineLvl")).and_then(|v| v.parse().ok()).or(titre), base: x.val("w:basedOn").map(Into::into), props: if x.a("w:type") == Some("character") { props(x.un("w:rPr")) } else { Props::default() },
                liste: pp.and_then(|p| p.un("w:numPr")).and_then(|n| Some((n.val("w:numId")?.to_string(), n.val("w:ilvl")
                        .and_then(|v| v.parse().ok())
                        .unwrap_or(0)))),
                centre: pp.and_then(|p| p.val("w:jc")).map(|j| j == "center"),
                nom }); } }
    if let Some(n) = partie_xml(&mut z, &format!("{base}/numbering.xml"))? {
        let mut abs: HashMap<&str, Vec<(usize, bool)>> = HashMap::new();
        for a in n.un("w:numbering").into_iter().flat_map(|x| x.els()) { match a.nom.as_str() {
            "w:abstractNum" => {
                abs.insert(a.a("w:abstractNumId").unwrap_or(""), a.els().filter(|l| l.nom == "w:lvl").map(|l| (l.a("w:ilvl").and_then(|v| v.parse().ok()).unwrap_or(0), !matches!(
                    l.val("w:numFmt"),
                    Some("bullet" | "none") | None
                ))).collect());
            }
            "w:num" => if let (Some(id), Some(l)) = (
                a.a("w:numId"),
                a.val("w:abstractNumId").and_then(|x| abs.get(x))
            ) {
                for (niv, num) in l { d.listes.insert((id.into(), *niv), *num); }
            },
            _ => {} } }
    }
    for (f, el, k) in [
        ("footnotes", "w:footnote", "f"),
        ("endnotes", "w:endnote", "e")
    ] { let p = format!("{base}/{f}.xml"); if let Some(x) = partie_xml(&mut z, &p)? { d.liens = relations(&mut z, &p)?; let mut v = vec![]; x.cherche(el, &mut v);
        for n in v {
            if n.a("w:type").is_some_and(|t| t != "normal") { continue }
            let mut l = Ligne::default();
            for (i, p) in n.els().filter(|e| e.nom == "w:p").enumerate() {
                if i > 0 { l.saut() }
                d.contenu(p, &None, &mut l, true)
            }
            d.notes.insert(format!("{k}{}", n.a("w:id").unwrap_or("")), Ligne { v: l.net() });
    } } }
    if let Some(x) = partie_xml(&mut z, &format!("{base}/comments.xml"))? { let mut v = vec![]; x.cherche("w:comment", &mut v); let aut: std::collections::HashSet<&str> = v.iter().filter_map(|c| c.a("w:author")).collect();
        for c in v { let mut ps = vec![]; c.cherche("w:p", &mut ps); let t = ps.iter().map(|p| {
            let mut l = Ligne::default();
            d.contenu(p, &None, &mut l, true);
            l.net().iter().map(|x| x["text"].as_str().unwrap_or("\n").to_string()).collect::<String>()
        }).collect::<Vec<_>>().join("\n").trim().to_string(); if t.is_empty() { continue }
            // Le nom n'est utile que si plusieurs personnes ont commenté.
            let t = match c.a("w:author").filter(|a| aut.len() > 1 && !a.is_empty()) {
                Some(a) => format!("{a} : {t}"),
                None => t
            };
            d.compte("commentaires_gardes");
            d.coms.insert(c.a("w:id").unwrap_or("").into(), (t, c.a("w:date")
                    .and_then(scriv::date)
                    .unwrap_or_else(maintenant)));
    } }
    d.liens = relations(&mut z, &chemin)?;
    if let Some(b) = corps.un("w:document").and_then(|x| x.un("w:body")) {
        d.corps(b)
    } else {
        return err("docx_invalide", "corps absent")
    }
    let reste = d.com.reste();
    if !reste.is_empty() { d.lec.blocs.push(paragraphe("corps", reste)); d.lec.niveaux.push(0) }
    attacher(&mut d.lec.blocs, &mut d.lec.niveaux, maintenant());
    sans_blancs(&mut d.lec.blocs, &mut d.lec.niveaux);
    d.lec.avis = avis_de(&d.n, d.lec.images.len()); Ok(d.lec)
}
/// Image d'un DOCX, désignée par la clé donnée à la lecture.
pub fn image(chemin: &Path, cle: &str) -> Res<Vec<u8>> {
    let o = fs::read(chemin)?;
    let (mut z, _) = ouvrir(&o)?;
    match partie(&mut z, cle)? { Some(v) => Ok(v), None => err("introuvable", cle) }
}
