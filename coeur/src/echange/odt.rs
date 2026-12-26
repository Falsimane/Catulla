//! Lecture ODT (LibreOffice, OpenOffice) : styles nommés, marques, notes, commentaires, liens, listes, images. Police, taille et couleur sont ignorées.
use super::{docx::{partie, Zip}, rtf::{attacher, sans_blancs, teinte}, scriv::date, xml::{xml, El, Nd}, *};
use std::io::Cursor;
/// `None` : non précisé, donc hérité.
#[derive(Default, Clone, Debug)]
struct Props {
    i: Option<bool>,
    b: Option<bool>,
    u: Option<bool>,
    s: Option<bool>,
    sc: Option<bool>,
    maj: Option<bool>,
    cache: Option<bool>,
    v: Option<&'static str>,
    fond: Option<Option<&'static str>>
}
impl Props {
    fn sur(self, b: &Props) -> Props {
        Props {
            i: self.i.or(b.i),
            b: self.b.or(b.b),
            u: self.u.or(b.u),
            s: self.s.or(b.s),
            sc: self.sc.or(b.sc),
            maj: self.maj.or(b.maj),
            cache: self.cache.or(b.cache),
            v: self.v.or(b.v),
            fond: self.fond.or(b.fond)
        }
    }
}
#[derive(Default, Clone)]
struct Style { nom: String, base: Option<String>, /// Mise en forme posée à la main, que LibreOffice range dans un style sans nom.
    auto: bool, props: Props, centre: Option<bool>, saut: bool }
/// Le texte en cours. Un blanc qui suit un blanc ne compte pas : l'ODF écrit les espaces répétées à part.
#[derive(Default)]
struct Cours { l: Ligne, blanc: bool, note: bool }
struct Doc { styles: HashMap<String, Style>, /// Listes : numérotée ou non, par niveau. Absent : ni puce ni numéro.
    listes: HashMap<String, HashMap<usize, bool>>,
    rangs: HashMap<(String, usize), u32>,
    noms: Vec<String>,
    c: Cours,
    com: Suivi,
    apres_note: Vec<Value>,
    apres_para: Vec<Value>,
    plusieurs: bool,
    lec: Lecture,
    n: HashMap<&'static str, usize> }
fn props(e: Option<&El>) -> Props {
    let Some(e) = e else { return Props::default() };
    let trait_ = |k: &[&str]| k.iter().filter_map(|k| e.a(k)).map(|v| v != "none").reduce(|a, b| a || b);
    Props { i: e.a("fo:font-style").map(|v| v != "normal"), b: e.a("fo:font-weight").map(
        |v| v == "bold" || v.parse::<u32>().is_ok_and(|n| n >= 600)
    ), u: trait_(&["style:text-underline-style"]), s: trait_(&[
        "style:text-line-through-style",
        "style:text-line-through-type"
    ]),
        sc: e.a("fo:font-variant").map(|v| v == "small-caps"),
        maj: e.a("fo:text-transform").map(|v| v == "uppercase"),
        cache: e.a("text:display").map(|v| v == "none"),
        v: e.a("style:text-position").map(|v| {
            let h = v.split_whitespace().next().unwrap_or("");
            match h.trim_end_matches('%').parse::<f32>() {
                Ok(n) if n > 0.0 => "exposant",
                Ok(n) if n < 0.0 => "indice",
                Ok(_) => "",
                Err(_) if h == "super" => "exposant",
                Err(_) if h == "sub" => "indice",
                _ => ""
            }
        }),
        fond: e.a("fo:background-color").map(|v| {
            let h = v.strip_prefix('#')?;
            let c = u32::from_str_radix(h, 16).ok().filter(|_| h.len() == 6)?;
            teinte([(c >> 16) as u8, (c >> 8) as u8, c as u8])
    }) }
}
/// « Heading_20_1 » → « heading 1 ».
fn nom_lisible(n: &str) -> String {
    let mut s = String::new();
    let mut r = n;
    while let Some(p) = r.find('_') {
        s.push_str(&r[..p]);
        let q = &r[p + 1..];
        match q.find('_').and_then(|f| Some((f, char::from_u32(u32::from_str_radix(&q[..f], 16).ok()?)?))) {
            Some((f, c)) if f > 0 => { s.push(c); r = &q[f + 1..] }
            _ => { s.push('_'); r = q }
        }
    }
    (s + r).to_lowercase()
}
/// Niveau d'un titre d'après le nom de son style.
fn niveau_de_nom(n: &str) -> Option<u8> {
    ["heading ", "titre "].iter()
        .find_map(|p| n.strip_prefix(p)?.trim().parse::<u8>().ok())
        .filter(|n| (1..=9).contains(n))
}
impl Doc {
    fn compte(&mut self, c: &'static str) { *self.n.entry(c).or_default() += 1 }
    fn chaine(&self, famille: char, nom: Option<&str>) -> Vec<&Style> {
        let (mut v, mut c) = (vec![], nom.map(|n| format!("{famille}{n}")));
        while let Some(s) = c.and_then(|c| self.styles.get(&c)) {
            v.push(s);
            if v.len() > 30 { break }
            c = s.base.as_ref().map(|b| format!("{famille}{b}"));
        }
        v
    }
    fn lire_styles(&mut self, x: &El) {
        for (groupe, auto) in [
            ("office:styles", false),
            ("office:automatic-styles", true)
        ] { let mut g = vec![]; x.cherche(groupe, &mut g); for s in g.into_iter().flat_map(|g| g.els()) { let Some(id) = s.a("style:name") else { continue }; match s.nom.as_str() {
            "style:style" => { let f = match s.a("style:family") {
                Some("paragraph") => 'p',
                Some("text") => 't',
                _ => continue
            }; let pp = s.un("style:paragraph-properties");
                self.styles.insert(format!("{f}{id}"), Style {
                    nom: s.a("style:display-name").map(str::to_lowercase).unwrap_or_else(|| nom_lisible(id)),
                    base: s.a("style:parent-style-name").map(Into::into),
                    auto,
                    props: props(s.un("style:text-properties")),
                    centre: pp.and_then(|p| p.a("fo:text-align")).map(|a| a == "center"),
                    saut: pp.is_some_and(
                        |p| matches!(p.a("fo:break-before"), Some("page"))
                            || matches!(p.a("fo:break-after"), Some("page"))
                    )
                });
            }
            "text:list-style" => {
                let n = s.els().filter_map(|l| Some((l.a("text:level")?.parse::<usize>().ok()?, match l.nom.as_str() {
                    "text:list-level-style-number" => l.a("style:num-format").filter(|f| !f.is_empty()).map(|_| true)?,
                    _ => false
                }))).collect();
                self.listes.insert(id.into(), n);
            }
            _ => {} } } }
    }
    // ——— Texte ———
    fn texte(&mut self, t: &str, p: &Props, lien: &Option<String>) {
        let mut s = String::with_capacity(t.len());
        for c in t.chars() {
            if matches!(c, ' ' | '\t' | '\n' | '\r') {
                if !self.c.blanc { s.push(' '); self.c.blanc = true }
            } else {
                s.push(c);
                self.c.blanc = false
            }
        }
        self.poser(&s, p, lien)
    }
    fn poser(&mut self, t: &str, p: &Props, lien: &Option<String>) {
        if t.is_empty() || p.cache == Some(true) { return }
        let mut m = Marques {
            lien: lien.clone(),
            surligne: p.fond.flatten(),
            commentaire: if self.c.note { None } else { self.com.marque() },
            ..Default::default()
        };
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
        if p.maj == Some(true) { self.c.l.texte(&t.to_uppercase(), &m) } else { self.c.l.texte(t, &m) }
    }
    fn contenu(&mut self, e: &El, p: &Props, lien: &Option<String>) {
        for n in &e.enfants { let e = match n {
            Nd::T(t) => { self.texte(t, p, lien); continue }
            Nd::E(e) => e
        }; match e.nom.as_str() {
            "text:span" => {
                let q = self.chaine('t', e.a("text:style-name"))
                    .into_iter()
                    .fold(Props::default(), |a, s| a.sur(&s.props))
                    .sur(p);
                self.contenu(e, &q, lien)
            }
            "text:s" => {
                let n = e.a("text:c").and_then(|n| n.parse::<usize>().ok()).unwrap_or(1).min(200);
                self.poser(&" ".repeat(n), p, lien);
                self.c.blanc = false
            }
            "text:tab" => { self.poser("\t", p, lien); self.c.blanc = false }
            "text:line-break" => { self.c.l.saut(); self.c.blanc = true }
            "text:a" => {
                let h = e.a("xlink:href").filter(|h| markdown::lien_permis(h)).map(str::to_string);
                self.contenu(e, p, &h.or(lien.clone()))
            }
            "text:note" => if !self.c.note { self.note(e) },
            "office:annotation" => self.annotation(e),
            "office:annotation-end" => {
                let k = e.a("office:name").unwrap_or("").to_string();
                self.com.fermer(&k, &mut self.c.l)
            }
            "text:ruby" => if let Some(b) = e.un("text:ruby-base") { self.contenu(b, p, lien) },
            "text:tracked-changes" | "text:hidden-text" | "text:note-citation" | "text:script" | "office:forms" | "text:bibliography-mark" => {}
            x if x.starts_with("draw:") => self.dessin(e),
            _ => self.contenu(e, p, lien),
        } }
    }
    fn note(&mut self, e: &El) {
        let avant = std::mem::replace(&mut self.c, Cours { blanc: true, note: true, ..Default::default() });
        if let Some(b) = e.un("text:note-body") {
            let mut ps = vec![];
            fn va<'a>(e: &'a El, v: &mut Vec<&'a El>) {
                for x in e.els() { if matches!(x.nom.as_str(), "text:p" | "text:h") { v.push(x) } else { va(x, v) } }
            }
            va(b, &mut ps);
            for (i, p) in ps.into_iter().enumerate() {
                if i > 0 { self.c.l.saut(); self.c.blanc = true }
                let q = self.a_la_main(p);
                self.contenu(p, &q, &None)
            }
        }
        let n = std::mem::replace(&mut self.c, avant);
        self.c.l.note(n.l);
        self.c.blanc = false;
        let v = std::mem::take(&mut self.apres_note);
        self.c.l.v.extend(v);
    }
    fn annotation(&mut self, e: &El) {
        let mut ps = vec![];
        e.cherche("text:p", &mut ps);
        let t = ps.iter().map(|p| p.texte()).collect::<Vec<_>>().join("\n").trim().to_string();
        if t.is_empty() { return }
        self.compte("commentaires_gardes");
        let t = match e.un("dc:creator").map(|c| c.texte()).filter(|c| self.plusieurs && !c.trim().is_empty()) {
            Some(a) => format!("{} : {t}", a.trim()),
            None => t
        };
        let d = e.un("dc:date").and_then(|d| date(d.texte().trim())).unwrap_or_else(maintenant);
        // Sans fin déclarée, ou posé dans une note : il s'attachera au mot qui précède.
        match e.a("office:name").filter(|n| !self.c.note && self.noms.iter().any(|x| x == n)) {
            Some(n) => self.com.ouvrir(n, t, d),
            None => {
                let a = json!({"type": "annotation", "texte": t, "date": d});
                if self.c.note { self.apres_note.push(a) } else { self.c.l.v.push(a) }
            }
        }
    }
    fn dessin(&mut self, e: &El) {
        let mut v = vec![];
        if e.nom == "draw:image" { v.push(e) }
        e.cherche("draw:image", &mut v);
        let mut boites = vec![];
        porteurs(e, &mut boites);
        for (i, b) in v.into_iter().enumerate() {
            let Some(h) = b.a("xlink:href")
                .map(|h| h.trim_start_matches("./"))
                .filter(|h| !h.is_empty() && !h.contains(':') && !h.starts_with('/') && !h.contains("..")) else {
                    self.compte("images_refusees");
                    continue
                };
            let ext = h.rsplit('.').next().unwrap_or("").to_lowercase();
            // Une image vectorielle est suivie de sa copie en points : une seule suffit.
            if !["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].contains(&ext.as_str()) {
                if i == 0 { self.compte("images_refusees") }
                continue
            }
            let nom = e.a("draw:name")
                .map(nom_fichier)
                .filter(|n| n != "Sans titre")
                .map(|n| format!("{n}.{ext}"))
                .unwrap_or_else(|| h.rsplit('/').next().unwrap_or("").into());
            if self.lec.images.iter().any(|x| x.cle == h) && i > 0 { continue }
            self.c.l.texte(&format!("[Image : {nom}]"), &Marques::default());
            self.c.blanc = false;
            if !self.lec.images.iter().any(|x| x.cle == h) {
                self.lec.images.push(ImageImport { cle: h.into(), nom, ext })
            }
        }
        // Le texte d'un cadre suit le paragraphe où il est ancré.
        for b in boites {
            let t = b.texte();
            if t.trim().is_empty() { continue }
            self.compte("cadres");
            let note = self.c.note;
            let avant = std::mem::replace(&mut self.c, Cours { blanc: true, note, ..Default::default() });
            let (blocs, niveaux) = (std::mem::take(&mut self.lec.blocs), std::mem::take(&mut self.lec.niveaux));
            self.corps(b);
            let v = std::mem::replace(&mut self.lec.blocs, blocs);
            self.lec.niveaux = niveaux;
            self.c = avant;
            self.apres_para.extend(v.into_iter().filter(|x| !x["content"].is_null()))
        }
    }
    // ——— Paragraphes ———
    /// Ce qu'on a posé à la main sur tout le paragraphe. Ce qui vient d'un style nommé appartient au style.
    fn a_la_main(&self, p: &El) -> Props {
        self.chaine('p', p.a("text:style-name")).first().filter(|s| s.auto).map(|s| s.props.clone()).unwrap_or_default()
    }
    fn para(&mut self, p: &El, prefixe: Option<String>) {
        let ch = self.chaine('p', p.a("text:style-name")).into_iter().cloned().collect::<Vec<_>>();
        let nommes = || ch.iter().filter(|s| !s.auto);
        let mut niveau = if p.nom == "text:h" {
            p.a("text:outline-level").and_then(|n| n.parse::<u8>().ok()).unwrap_or(1).min(9)
        } else {
            nommes().find_map(|s| niveau_de_nom(&s.nom)).unwrap_or(0)
        };
        let mut style = nommes().find_map(|s| style_de_nom(&s.nom)).unwrap_or("corps");
        if niveau == 0 && style == "titre" && !nommes().any(|s| s.nom == "intertitre") { niveau = 1 }
        match niveau { 0 => {} 1 | 2 => style = "titre", _ => style = "soustitre" }
        if ch.first().is_some_and(|s| s.auto && s.saut) && niveau == 0 { self.compte("sauts") }
        let mut q = self.a_la_main(p); if niveau > 0 { (q.b, q.i) = (None, None) }
        self.c = Cours { blanc: true, ..Default::default() };
        if let Some(t) = prefixe.filter(|_| niveau == 0) {
            self.compte("listes");
            self.c.l.texte(&t, &Marques::default())
        }
        self.contenu(p, &q, &None);
        let mut c = std::mem::take(&mut self.c).l.net();
        let brut: String = c.iter().filter_map(|x| x["text"].as_str()).collect();
        // Le gras d'un titre appartient à son style, même posé à la main.
        if niveau > 0 && c.iter()
            .filter(|x| x["type"] == "text")
            .all(|x| x["marks"].as_array().is_some_and(|m| m.iter().any(|k| k["type"] == "gras"))) {
                for x in &mut c {
                    if let Some(m) = x.get_mut("marks").and_then(Value::as_array_mut) {
                        m.retain(|k| k["type"] != "gras");
                        if m.is_empty() { x.as_object_mut().unwrap().remove("marks"); }
                    }
                }
            }
        let ligne = c.is_empty() && nommes().any(
            |s| ["horizontal line", "ligne horizontale"].contains(&s.nom.as_str())
        );
        if style == "corps" && ch.iter().find_map(|s| s.centre) == Some(true) { style = "centre" }
        if ligne || est_separateur(&brut) && c.iter().all(|x| x["type"] == "text") {
            self.pousser(json!({"type": "separateur"}), 0)
        } else if c.is_empty() {
            self.pousser(paragraphe("corps", vec![]), 0)
        } else {
            self.pousser(paragraphe(style, c), niveau)
        }
        for b in std::mem::take(&mut self.apres_para) { self.pousser(b, 0) }
    }
    fn pousser(&mut self, b: Value, n: u8) { self.lec.blocs.push(b); self.lec.niveaux.push(n) }
    fn liste(&mut self, e: &El, style: &str, niv: usize) {
        let style = e.a("text:style-name").unwrap_or(style).to_string();
        let genre = self.listes.get(&style).and_then(|l| l.get(&niv)).copied();
        let cle = (style.clone(), niv);
        if e.a("text:continue-numbering") != Some("true") && e.a("text:continue-list").is_none() {
            self.rangs.remove(&cle);
        }
        for i in e.els().filter(|i| matches!(i.nom.as_str(), "text:list-item" | "text:list-header")) {
            if let Some(n) = i.a("text:start-value").and_then(|n| n.parse::<u32>().ok()) {
                self.rangs.insert(cle.clone(), n.saturating_sub(1));
            }
            let mut premier = i.nom == "text:list-item";
            for x in i.els() { match x.nom.as_str() {
                "text:list" => self.liste(x, &style, niv + 1),
                "text:p" => {
                    let t = genre.filter(|_| std::mem::take(&mut premier)).map(|num| if num {
                        let r = self.rangs.entry(cle.clone()).or_default();
                        *r += 1;
                        format!("{r}. ")
                    } else {
                        "– ".into()
                    });
                    self.para(x, t)
                }
                "text:h" => self.para(x, None), _ => {} } }
        }
    }
    fn corps(&mut self, b: &El) {
        for e in b.els() { match e.nom.as_str() {
            "text:p" | "text:h" => self.para(e, None), "text:list" => self.liste(e, "", 1),
            "text:tracked-changes" => {
                for _ in e.els().filter(|x| x.nom == "text:changed-region") { self.compte("revisions") }
            }
            "table:table" => {
                self.compte("tableaux");
                let mut r = vec![];
                e.cherche("table:table-row", &mut r);
                for l in r {
                    self.c = Cours { blanc: true, ..Default::default() };
                    for (i, c) in l.els().filter(|x| x.nom == "table:table-cell").enumerate() {
                        if i > 0 { self.c.l.texte("\t", &Marques::default()) }
                        self.c.blanc = true;
                        let mut ps = vec![];
                        c.cherche("text:p", &mut ps);
                        for (j, p) in ps.into_iter().enumerate() {
                            if j > 0 { self.c.l.texte(" ", &Marques::default()); self.c.blanc = true }
                            let q = self.a_la_main(p);
                            self.contenu(p, &q, &None)
                        }
                    }
                    let c = std::mem::take(&mut self.c).l.net();
                    if !c.is_empty() { self.pousser(paragraphe("corps", c), 0) }
                }
            }
            "text:table-of-content" | "text:illustration-index" | "text:table-index" | "text:object-index" | "text:user-index" | "text:alphabetical-index" => self.compte("table_matieres"),
            "text:section" | "text:numbered-paragraph" | "text:bibliography" | "text:index-body" => self.corps(e),
            "office:annotation-end" => {
                let k = e.a("office:name").unwrap_or("").to_string();
                let mut l = Ligne::default();
                self.com.fermer(&k, &mut l);
                if !l.v.is_empty() { self.pousser(paragraphe("corps", l.v), 0) }
            }
            x if x.starts_with("draw:") => {
                self.c = Cours { blanc: true, ..Default::default() };
                self.dessin(e);
                let c = std::mem::take(&mut self.c).l.net();
                if !c.is_empty() { self.pousser(paragraphe("corps", c), 0) }
                for b in std::mem::take(&mut self.apres_para) { self.pousser(b, 0) }
            }
            _ => {}
        } }
    }
}
/// Cadres et formes dessinées qui portent du texte.
fn porteurs<'a>(e: &'a El, v: &mut Vec<&'a El>) {
    if e.els().any(|x| matches!(x.nom.as_str(), "text:p" | "text:h" | "text:list")) {
        v.push(e)
    } else {
        for x in e.els().filter(|x| x.nom.starts_with("draw:")) { porteurs(x, v) }
    }
}
fn mauvais(d: impl ToString) -> crate::erreur::Erreur {
    crate::erreur::Erreur { code: "odt_invalide", detail: d.to_string() }
}
pub fn lire(o: &[u8]) -> Res<Lecture> {
    let mut z: Zip = zip::ZipArchive::new(Cursor::new(o)).map_err(mauvais)?;
    let texte = |z: &mut Zip,
    n: &str| -> Res<Option<String>> { Ok(partie(z, n)?.map(|o| decoder(&o).0)) };
    if texte(&mut z, "META-INF/manifest.xml")?.is_some_and(|m| m.contains("encryption-data")) {
        return err("odt_protege", "")
    }
    let arbre = |t: &str| xml(t).map_err(|e| mauvais(e.detail));
    let corps = arbre(&texte(&mut z, "content.xml")?.ok_or_else(|| mauvais("content.xml"))?)?;
    let mut fins = vec![];
    corps.cherche("office:annotation-end", &mut fins);
    let mut aut = vec![];
    corps.cherche("office:annotation", &mut aut);
    let auteurs: std::collections::HashSet<String> = aut.iter()
        .filter_map(|a| a.un("dc:creator"))
        .map(|c| c.texte().trim().to_string())
        .collect();
    let mut d = Doc {
        styles: HashMap::new(),
        listes: HashMap::new(),
        rangs: HashMap::new(),
        noms: fins.iter().filter_map(|f| f.a("office:name")).map(Into::into).collect(),
        c: Cours::default(),
        com: Suivi::default(),
        apres_note: vec![],
        apres_para: vec![],
        plusieurs: auteurs.len() > 1,
        lec: Lecture::default(),
        n: HashMap::new()
    };
    if let Some(s) = texte(&mut z, "styles.xml")? { d.lire_styles(&arbre(&s)?) } d.lire_styles(&corps);
    let mut t = vec![];
    corps.cherche("office:text", &mut t);
    let Some(t) = t.first() else { return Err(mauvais("office:text")) };
    d.corps(t);
    let reste = d.com.reste();
    if !reste.is_empty() { d.pousser(paragraphe("corps", reste), 0) }
    attacher(&mut d.lec.blocs, &mut d.lec.niveaux, maintenant());
    sans_blancs(&mut d.lec.blocs, &mut d.lec.niveaux);
    d.lec.avis = avis_de(&d.n, d.lec.images.len()); Ok(d.lec)
}
