//! Markdown : lecture CommonMark (notes, barré) et écriture relisible par le même lecteur.
use super::*;
use pulldown_cmark::{CodeBlockKind, Event, HeadingLevel, Options, Parser, Tag, TagEnd};
pub fn lire(t: &str) -> Lecture {
    let t = t.replace("\r\n", "\n"); let mut l = Lecture::default();
    // En-tête YAML : ignoré, sauf mention dans le rapport.
    let corps = if let Some(r) = t.strip_prefix("---\n") {
        match r.find("\n---\n") {
            Some(i) => { l.avis.push(Avis { code: "entete", n: 1 }); &r[i + 5..] }
            None => &t[..]
        }
    } else {
        &t[..]
    };
    let ev: Vec<Event> = Parser::new_ext(
        corps,
        Options::ENABLE_FOOTNOTES | Options::ENABLE_STRIKETHROUGH | Options::ENABLE_TABLES
    ).collect();
    // Les notes d'abord : leur appel peut précéder leur texte.
    let mut notes: HashMap<String, Ligne> = HashMap::new(); let mut i = 0; let mut reste = vec![];
    while i < ev.len() {
        if let Event::Start(Tag::FootnoteDefinition(n)) = &ev[i] {
            let f = (i..ev.len()).find(|j| matches!(
                ev[*j],
                Event::End(TagEnd::FootnoteDefinition)
            )).unwrap_or(ev.len() - 1);
            let mut m = Etat::default();
            m.dans_note = true;
            for e in &ev[i + 1..f] { m.evenement(e, &HashMap::new()) }
            notes.insert(n.to_string(), m.ligne);
            i = f + 1;
        } else { reste.push(&ev[i]); i += 1 }
    }
    let mut m = Etat::default(); for e in reste { m.evenement(e, &notes) } m.finir();
    l.blocs = m.blocs;
    l.niveaux = m.niveaux;
    l.images = m.fichiers;
    for (code, n) in [("images", m.images), ("tableaux", m.tableaux), ("listes", m.listes), ("html", m.html)] {
        if n > 0 { l.avis.push(Avis { code, n }) }
    }
    l
}
#[derive(Default)]
struct Etat {
    blocs: Vec<Value>,
    niveaux: Vec<u8>,
    ligne: Ligne,
    m: Marques,
    citation: usize,
    niveau: u8,
    code: bool,
    dans_note: bool,
    liste: Vec<Option<u64>>,
    images: usize,
    /// Images citées par le texte : leur adresse, telle qu'écrite. `echange::lire` ne garde que celles qui sont vraiment à côté.
    fichiers: Vec<ImageImport>,
    tableaux: usize,
    listes: usize,
    html: usize,
    dans_image: bool
}
impl Etat {
    fn finir(&mut self) {
        if self.dans_note { if !self.ligne.v.is_empty() { self.ligne.saut() } return }
        // Une balise HTML restée ouverte ne déborde pas sur les paragraphes suivants.
        for k in ["souligne", "exposant", "indice"] { self.m.mettre(k, false) } self.m.surligne = None;
        let c = std::mem::take(&mut self.ligne).net(); if c.is_empty() { return }
        let style = if self.code {
            "code"
        } else {
            match self.niveau {
                1 | 2 => "titre",
                3.. => "soustitre",
                _ if self.citation > 0 => "citation",
                _ => "corps"
            }
        };
        self.blocs.push(paragraphe(style, c)); self.niveaux.push(self.niveau);
    }
    fn evenement(&mut self, e: &Event, notes: &HashMap<String, Ligne>) {
        match e {
            Event::Start(t) => match t {
                Tag::Heading {
                    level,
                    ..
                } => {
                    self.finir();
                    self.niveau = match level {
                        HeadingLevel::H1 => 1,
                        HeadingLevel::H2 => 2,
                        HeadingLevel::H3 => 3,
                        HeadingLevel::H4 => 4,
                        HeadingLevel::H5 => 5,
                        HeadingLevel::H6 => 6
                    }
                }
                Tag::BlockQuote(_) => { self.finir(); self.citation += 1 }
                Tag::CodeBlock(k) => { self.finir(); self.code = true; let _ = matches!(k, CodeBlockKind::Indented); }
                Tag::List(d) => { self.finir(); if self.liste.is_empty() { self.listes += 1 } self.liste.push(*d) }
                Tag::Item => {
                    self.finir();
                    let p = match self.liste.last_mut() {
                        Some(Some(n)) => { *n += 1; format!("{}. ", *n - 1) }
                        _ => "– ".into()
                    };
                    self.ligne.texte(&p, &Marques::default())
                }
                Tag::Emphasis => self.m.mettre("italique", true),
                Tag::Strong => self.m.mettre("gras", true),
                Tag::Strikethrough => self.m.mettre("barre", true),
                Tag::Link { dest_url, .. } => if lien_permis(dest_url) { self.m.lien = Some(dest_url.to_string()) },
                Tag::Image { dest_url, .. } => {
                    self.images += 1;
                    self.dans_image = true;
                    self.ligne.texte("[Image : ", &Marques::default());
                    let nom = dest_url.rsplit('/').next().unwrap_or("").to_string();
                    let ext = nom.rsplit_once('.').map_or("", |x| x.1).to_lowercase();
                    if !self.fichiers.iter().any(|f| f.cle == **dest_url) {
                        self.fichiers.push(ImageImport { cle: dest_url.to_string(), nom, ext })
                    }
                }
                Tag::Table(_) => { self.finir(); self.tableaux += 1 }
                _ => {}
            },
            Event::End(t) => match t {
                TagEnd::Heading(_) => { self.finir(); self.niveau = 0 }
                TagEnd::Paragraph | TagEnd::Item | TagEnd::TableRow | TagEnd::TableHead => self.finir(),
                TagEnd::TableCell => self.ligne.texte("\t", &Marques::default()),
                TagEnd::BlockQuote(_) => { self.finir(); self.citation -= 1 }
                TagEnd::CodeBlock => {
                    if self.ligne.v.last().is_some_and(|x| x["type"] == "saut_ligne") { self.ligne.v.pop(); }
                    self.finir();
                    self.code = false
                }
                TagEnd::List(_) => { self.finir(); self.liste.pop(); }
                TagEnd::Emphasis => self.m.mettre("italique", false),
                TagEnd::Strong => self.m.mettre("gras", false),
                TagEnd::Strikethrough => self.m.mettre("barre", false),
                TagEnd::Link => self.m.lien = None,
                TagEnd::Image => { self.dans_image = false; self.ligne.texte("]", &Marques::default()) }
                _ => {}
            },
            Event::Text(t) if self.code => for (i, x) in t.split('\n').enumerate() {
                if i > 0 { self.ligne.saut() }
                self.ligne.texte(x, &Marques::default())
            },
            Event::Text(t) => self.ligne.texte(t, &self.m.clone()),
            Event::Code(t) => { let mut m = self.m.clone(); m.mettre("code", true); self.ligne.texte(t, &m) }
            Event::SoftBreak => self.ligne.texte(" ", &self.m.clone()), Event::HardBreak => self.ligne.saut(),
            Event::Rule => { self.finir(); self.blocs.push(json!({"type": "separateur"})); self.niveaux.push(0) }
            Event::FootnoteReference(n) => { if let Some(c) = notes.get(n.as_ref()) { self.ligne.note(c.clone()) } }
            // Balises que notre propre export utilise ; les autres sont ignorées et comptées.
            Event::InlineHtml(h) => match h.as_ref() {
                "<u>" => self.m.mettre("souligne", true),
                "</u>" => self.m.mettre("souligne", false),
                "<sup>" => self.m.mettre("exposant", true),
                "</sup>" => self.m.mettre("exposant", false),
                "<sub>" => self.m.mettre("indice", true),
                "</sub>" => self.m.mettre("indice", false),
                "<br>" => self.ligne.saut(),
                "<mark>" => self.m.surligne = Some("jaune"),
                "</mark>" => self.m.surligne = None,
                x if x.starts_with("<!--") => {},
                _ => self.html += 1
            },
            Event::Html(h) => if !h.trim_start().starts_with("<!--") && !h.trim().is_empty() { self.html += 1 },
            _ => {}
        }
    }
}
pub fn lien_permis(h: &str) -> bool {
    let h = h.to_lowercase();
    ["http://", "https://", "mailto:"].iter().any(|p| h.starts_with(p))
}
pub(crate) fn proteger(t: &str) -> String {
    let mut s = String::new();
    let mut l = t.chars().peekable();
    // Une esperluette suivie d'une espace ne peut pas ouvrir une entité : elle reste lisible.
    while let Some(c) = l.next() {
        if "\\`*_[]<>~".contains(c) { s.push('\\') }
        if c == '&' && l.peek().is_some_and(
            |n| n.is_ascii_alphanumeric() || *n == '#'
        ) { s.push_str("&amp;") } else { s.push(c) }
    }
    s
}
fn debut_sur(l: String) -> String {
    let b = l.as_bytes(); let chiffres = b.iter().take_while(|c| c.is_ascii_digit()).count();
    if l.starts_with(['#', '+', '-', '=', '|']) {
        format!("\\{l}")
    } else if chiffres > 0 && b.get(chiffres).is_some_and(|c| *c == b'.' || *c == b')') {
        format!("{}\\{}", &l[..chiffres], &l[chiffres..])
    } else {
        l
    }
}
fn ligne(c: &[Value], notes: &mut Vec<String>) -> String {
    const B: [(&str, &str, &str); 8] = [
        ("surligne", "<mark>", "</mark>"),
        ("gras", "**", "**"),
        ("italique", "*", "*"),
        ("barre", "~~", "~~"),
        ("souligne", "<u>", "</u>"),
        ("exposant", "<sup>", "</sup>"),
        ("indice", "<sub>", "</sub>"),
        ("code", "`", "`")
    ];
    let a = |x: &Value, m: &str| x["marks"].as_array().is_some_and(|l| l.iter().any(|k| k["type"] == m));
    let lien = |x: &Value| x["marks"].as_array()
        .and_then(|l| l.iter().find(|k| k["type"] == "lien"))
        .and_then(|k| k["attrs"]["href"].as_str())
        .filter(|h| lien_permis(h))
        .map(str::to_string);
    let mut s = String::new(); let mut ouvertes: Vec<usize> = vec![]; let mut href: Option<String> = None;
    for x in c {
        if x["type"] == "note" || x["type"] == "saut_ligne" {
            for i in ouvertes.drain(..).rev() { fermer(&mut s, B[i].2) }
            if let Some(u) = href.take() { fermer(&mut s, &format!("]({u})")) }
        }
        if x["type"] == "note" {
            let n = notes.len();
            notes.push(String::new());
            let t = ligne(x["content"].as_array().map_or(&[], |v| v), notes);
            notes[n] = t;
            s += &format!("[^{}]", n + 1);
            continue
        }
        if x["type"] == "saut_ligne" { s += "\\\n"; continue }
        let Some(t) = x["text"].as_str() else { continue };
        let veut: Vec<usize> = (0..B.len()).filter(|i| a(x, B[*i].0)).collect();
        let h = lien(x);
        // Les blancs restent hors des marques, sinon Markdown ne les reconnaît pas.
        let blanc = |c: char| c.is_whitespace();
        let dedans = t.trim_matches(blanc);
        let (av, ap) = if dedans.is_empty() {
            (t, "")
        } else {
            (&t[..t.len() - t.trim_start_matches(blanc).len()], &t[t.trim_end_matches(blanc).len()..])
        };
        let commun = if h != href { 0 } else { ouvertes.iter().zip(&veut).take_while(|(x, y)| x == y).count() };
        let continue_ = av.is_empty() || dedans.is_empty();
        if !(continue_ && ouvertes == veut && h == href) {
            for i in ouvertes.drain(commun..).rev() { fermer(&mut s, B[i].2) }
            if h != href { if let Some(u) = href.take() { fermer(&mut s, &format!("]({u})")) } }
        }
        s += av; if dedans.is_empty() { continue }
        if h != href { if h.is_some() { s.push('[') } href = h }
        for i in &veut[ouvertes.len().min(veut.len())..] { s += B[*i].1; ouvertes.push(*i) }
        s += &if a(x, "code") { dedans.to_string() } else { proteger(dedans) }; s += ap;
    }
    for i in ouvertes.drain(..).rev() { fermer(&mut s, B[i].2) }
    if let Some(u) = href { fermer(&mut s, &format!("]({u})")) }
    s
}
/// Ferme une marque avant les blancs de fin.
fn fermer(s: &mut String, m: &str) { let n = s.trim_end_matches(char::is_whitespace).len(); s.insert_str(n, m) }
pub fn blocs(b: &[Value], notes: &mut Vec<String>) -> String {
    let mut v = vec![];
    for x in b {
        if x["type"] == "separateur" { v.push("* * *".into()); continue }
        let c = x["content"].as_array().map_or(&[][..], |v| v);
        if x["type"] == "image" {
            if let Some(f) = x["attrs"]["fichier"].as_str() {
                let d = proteger(x["attrs"]["desc"].as_str().unwrap_or("")).replace(['\n', '\r'], " ");
                v.push(format!("![{d}](<{f}>)"))
            }
            let l = ligne(c, notes);
            if !l.trim().is_empty() { v.push(debut_sur(l)) }
            continue
        }
        let style = x["attrs"]["style"].as_str().unwrap_or("corps");
        if style == "code" { v.push(format!("```\n{}\n```", extraire_brut(c))); continue }
        let l = ligne(c, notes); if l.trim().is_empty() { continue }
        v.push(match style {
            "titre" => format!("## {}", l.replace("\\\n", " ")),
            "soustitre" => format!("### {}", l.replace("\\\n", " ")),
            "citation" | "epigraphe" | "vers" => debut_sur(l).lines()
                .map(|x| format!("> {x}"))
                .collect::<Vec<_>>()
                .join("\n"),
            _ => debut_sur(l)
        });
    }
    v.join("\n\n")
}
fn extraire_brut(c: &[Value]) -> String {
    c.iter().map(|x| if x["type"] == "saut_ligne" {
        "\n".into()
    } else {
        x["text"].as_str().unwrap_or("").to_string()
    }).collect()
}
/// Un document complet : titre, propriétés en commentaire, texte, notes de bas de page.
pub fn ecrire(d: &Document, noms: &HashMap<String, String>) -> String {
    let mut s = String::new(); let nom = |i: &str| noms.get(i).cloned().unwrap_or_else(|| i.into());
    if !d.titre.is_empty() { s += &format!("# {}\n\n", proteger(&d.titre)) }
    let mut m = vec![]; if !d.synopsis.is_empty() { m.push(format!("Synopsis : {}", d.synopsis)) }
    if let Some(x) = &d.statut { m.push(format!("Statut : {}", nom(x))) }
    if let Some(x) = &d.etiquette { m.push(format!("Étiquette : {}", nom(x))) }
    if !d.mots_cles.is_empty() {
        m.push(format!("Mots-clés : {}", d.mots_cles.iter().map(|x| nom(x)).collect::<Vec<_>>().join(", ")))
    }
    let n = texte_blocs(&d.notes); if !n.trim().is_empty() { m.push(format!("Notes : {}", n.trim())) }
    for (_, c) in commentaires(&d.contenu) { m.push(format!("Commentaire : {}", c.replace('\n', " "))) }
    if !m.is_empty() { s += &format!("<!--\n{}\n-->\n\n", m.join("\n").replace("--", "- -")) }
    let mut notes = vec![]; s += &blocs(&d.contenu, &mut notes);
    for (i, n) in notes.iter().enumerate() { s += &format!("\n\n[^{}]: {}", i + 1, n.replace("\\\n", " ")) }
    s.trim_end().to_string() + "\n"
}
