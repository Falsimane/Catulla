//! EPUB 3 : un fichier par saut de page, navigation, notes en bulle, couverture. Lisible aussi par les liseuses EPUB 2 (toc.ncx).
use super::{aspect::{self, Aspect, Police}, format::*, livre::*};
use crate::erreur::Res;
use std::io::{Cursor, Write};
use zip::{write::SimpleFileOptions, CompressionMethod, ZipWriter};
/// Échappe le XML et retire les caractères qu'il interdit.
pub fn x(t: &str) -> String {
    let mut s = String::with_capacity(t.len() + 8);
    for c in t.chars() {
        match c {
            '&' => s.push_str("&amp;"),
            '<' => s.push_str("&lt;"),
            '>' => s.push_str("&gt;"),
            '"' => s.push_str("&quot;"),
            '\t' | '\n' | '\r' => s.push(c),
            c if (c as u32) < 0x20 || matches!(c as u32, 0xfffe | 0xffff) => {}
            c => s.push(c)
        }
    }
    s
}
pub fn langue(l: &str) -> String {
    let s: String = l.trim().chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').take(12).collect();
    if s.len() < 2 || !s.starts_with(|c: char| c.is_ascii_alphabetic()) { "fr".into() } else { s }
}
struct Html { notes: Vec<(usize, String)>, fin: bool, /// Fichier où trouver le texte des notes, si elles sont en fin de livre.
    ici: String }
impl Html {
    fn spans(&mut self, v: &[Span]) -> String {
        let mut s = String::new();
        for p in v { match p {
            Span::Commentaire(..) => {} Span::Saut => s += "<br/>",
            Span::Note(n, t) => {
                let c = self.spans(t);
                self.notes.push((*n, c));
                let cible = if self.fin { "notes.xhtml" } else { "" };
                s += &format!(
                    r##"<a class="appel" epub:type="noteref" role="doc-noteref" id="r{n}" href="{cible}#n{n}">{n}</a>"##
                )
            }
            Span::Texte { t, m, lien, langue: g } => {
                let mut h = x(t);
                for (b, (o, f)) in [
                    (CODE, ("<code>", "</code>")),
                    (CAPITALES, (r#"<span class="capitales">"#, "</span>")),
                    (INDICE, ("<sub>", "</sub>")),
                    (EXPOSANT, ("<sup>", "</sup>")),
                    (BARRE, ("<s>", "</s>")),
                    (SOULIGNE, ("<u>", "</u>")),
                    (GRAS, ("<strong>", "</strong>")),
                    (ITALIQUE, ("<em>", "</em>"))
                ] {
                    if m & b != 0 { h = format!("{o}{h}{f}") }
                }
                if let Some(g) = g { let g = langue(g); h = format!(r#"<span xml:lang="{g}" lang="{g}">{h}</span>"#) }
                if let Some(u) = lien { h = format!(r#"<a href="{}">{h}</a>"#, x(u)) }
                s += &h
            }
        } } s
    }
    fn blocs(&mut self, l: &Livre, p: &Partie) -> String {
        let mut s = String::new();
        for b in &p.blocs { match b {
            Bloc::Titre(t) => {
                if t.blancs > 0 { s += &format!("<div class=\"blancs\" style=\"height:{}em\"></div>\n", t.blancs) }
                if t.lignes.is_empty() { continue }
                let b = if t.niveau == 0 { "p".into() } else { format!("h{}", t.niveau) };
                s += &format!("<{b} class=\"m{}\" id=\"{}\">{}</{b}>\n", t.mep, t.ancre, t.lignes.iter()
                        .map(|x_| x(x_))
                        .collect::<Vec<_>>()
                        .join("<br/>"))
            }
            Bloc::Para {
                style,
                mep,
                spans,
                premier,
                tete,
                ..
            } => {
                let mut c = style.to_string();
                if *style == "corps" {
                    if let Some(m) = l.mep(*mep) {
                        c += &format!(" c{mep}");
                        if *premier && !m.alinea_premier { c += " nu" }
                    }
                }
                if *tete { c += " tete" }
                s += &format!("<p class=\"{c}\">{}</p>\n", self.spans(spans))
            }
            Bloc::Separateur(t) if t.is_empty() => s += "<p class=\"blanc\" role=\"separator\">\u{a0}</p>\n",
            Bloc::Separateur(t) => s += &format!("<p class=\"separateur\" role=\"separator\">{}</p>\n", x(t)),
            Bloc::Table => {}
        } } s
    }
    fn deposer(&mut self) -> String {
        self.notes.drain(..).map(|(n, t)| format!(
            "<aside class=\"note\" epub:type=\"footnote\" role=\"doc-footnote\" id=\"n{n}\"><p><a href=\"{}#r{n}\">{n}.</a> {t}</p></aside>\n",
            self.ici
        )).collect()
    }
}
fn css_aspect(a: &Aspect, f: &Format) -> String {
    let c = f.texte.corps; let em = |pt: f32| format!("{:.3}em", pt / a.taille); let mm = |m: f32| em(m * 72.0 / 25.4);
    format!(
        "font-size:{:.3}em;font-weight:{};font-style:{};text-align:{};text-indent:{};margin:0 {} {} {};line-height:{:.2};{}{}",
        a.taille / c,
        if a.gras { "bold" } else { "normal" },
        if a.italique { "italic" } else { "normal" },
        match a.aligne {
            Aligne::Gauche => "left",
            Aligne::Centre => "center",
            Aligne::Droite => "right",
            Aligne::Justifie => "justify"
        },
        mm(a.alinea),
        mm(a.droite),
        em(if a.groupe { 0.0 } else { a.apres }),
        mm(a.gauche),
        a.interligne.min(1.6) * aspect::SIMPLE,
        if a.solidaire { "page-break-after:avoid;break-after:avoid;" } else { "" },
        if a.police == Police::Fixe { "font-family:monospace;white-space:pre-wrap;" } else { "" }
    )
}
pub fn css(l: &Livre) -> String {
    let f = &l.format;
    let mut s = String::from(
        "body{margin:0 5%}p{widows:2;orphans:2}.capitales{font-variant:small-caps}.appel{font-size:.7em;vertical-align:super;line-height:0;text-decoration:none}aside.note{font-size:.85em;margin:.6em 0}aside.note:first-of-type{margin-top:2.5em}nav ol{list-style:none;padding-left:1.2em}img.couverture{display:block;margin:0 auto;max-width:100%;max-height:100%}h1,h2,h3,h4,h5,h6{font-family:inherit}\n"
    );
    s += if f.texte.cesure {
        "p{-epub-hyphens:auto;hyphens:auto}h1,h2,h3,h4,h5,h6,p.centre,p.separateur{-epub-hyphens:none;hyphens:none}\n"
    } else {
        "p{-epub-hyphens:none;hyphens:none}\n"
    };
    for st in aspect::tous(f) {
        let a = aspect::para(f, st, None);
        s += &format!("p.{st}{{{}}}\n", css_aspect(&a, f));
        if a.groupe && a.avant > 0.0 {
            s += &format!("p.{st}.tete{{margin-top:{:.2}em}}\n", (a.avant / a.taille).min(
                if st.starts_with("pt-") { 9.0 } else { 3.0 }
            ))
        }
    }
    s += "p.blanc{margin:0;line-height:1.4}\n";
    for (i, m) in f.mises_en_page.iter().enumerate() {
        let a = aspect::titre(f, m);
        s += &format!(
            ".m{i}{{{}margin-top:{:.3}em;font-variant:{}}}\n",
            css_aspect(&a, f),
            a.avant / a.taille,
            if m.casse == Casse::PetitesCapitales { "small-caps" } else { "normal" }
        );
        s += &format!("p.c{i}{{{}}}\n", css_aspect(&aspect::para(f, "corps", Some(m)), f))
    }
    s + "p.nu{text-indent:0}\n"
}
fn page(l: &Livre, titre: &str, attr: &str, corps: &str) -> String {
    let g = langue(&l.meta.langue);
    format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE html>\n<html xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:epub=\"http://www.idpf.org/2007/ops\" xml:lang=\"{g}\" lang=\"{g}\">\n<head><meta charset=\"UTF-8\"/><title>{}</title><link rel=\"stylesheet\" type=\"text/css\" href=\"style.css\"/></head>\n<body{attr}>\n{corps}</body>\n</html>\n",
        x(if titre.trim().is_empty() { "Livre" } else { titre })
    )
}
/// Listes imbriquées de la navigation, quel que soit l'écart entre deux rangs.
fn arbre(
    v: &[(u8, String, String)],
    ouvre: &str,
    ferme: &str,
    noeud: &mut dyn FnMut(&str, &str) -> String,
    fin: &str
) -> String {
    fn va(
        v: &[(u8, String, String)],
        i: &mut usize,
        sup: u8,
        m: (&str, &str, &str),
        noeud: &mut dyn FnMut(&str, &str) -> String
    ) -> String {
        let mut s = String::new();
        while let Some((n, t, u)) = v.get(*i).filter(|x| x.0 > sup) {
            s += &noeud(t, u);
            *i += 1;
            if v.get(*i).is_some_and(|x| x.0 > *n) { s += m.0; s += &va(v, i, *n, m, noeud); s += m.1 }
            s += m.2
        }
        s
    }
    format!("{ouvre}{}{ferme}", va(v, &mut 0, 0, (ouvre, ferme, fin), noeud))
}
pub fn rendre(l: &Livre) -> Res<Vec<u8>> {
    let g = langue(&l.meta.langue);
    let mut h = Html { notes: vec![], fin: l.notes == PlaceNotes::Fin, ici: String::new() };
    let (mut fichiers, mut nav, mut debut, mut table): (
        Vec<(String, String)>,
        Vec<(u8, String, String)>,
        Option<String>,
        Option<usize>
    ) = (vec![], vec![], None, None);
    for (i, p) in l.parties.iter().enumerate() {
        if p.blocs.contains(&Bloc::Table) {
            table = Some(fichiers.len());
            fichiers.push(("nav.xhtml".into(), String::new()));
            continue
        }
        let nom = format!("p{:04}.xhtml", i + 1);
        if p.zone == Zone::Corps && debut.is_none() { debut = Some(nom.clone()) }
        for b in &p.blocs {
            if let Bloc::Titre(t) = b {
                if t.niveau > 0 && t.niveau <= l.format.table.niveaux && !t.lignes.is_empty() {
                    nav.push((t.niveau, t.ligne(), format!("{nom}#{}", t.ancre)))
                }
            }
        }
        h.ici = if h.fin { nom.clone() } else { String::new() }; let avant = h.notes.len(); let mut c = h.blocs(l, p);
        // En fin de livre, chaque note garde l'adresse de son appel.
        if h.fin { for n in &mut h.notes[avant..] { n.1 = format!("{}\u{1}{}", nom, n.1) } } else { c += &h.deposer() }
        let genre = match p.zone {
            _ if p.page_de_titre => " epub:type=\"titlepage\"",
            Zone::Liminaire => " epub:type=\"frontmatter\"",
            Zone::Corps => " epub:type=\"bodymatter\"",
            Zone::Finale => " epub:type=\"backmatter\""
        };
        fichiers.push((nom, page(l, &p.titre, genre, &c)));
    }
    if h.fin && !h.notes.is_empty() {
        let c: String = h.notes.iter().map(|(n, t)| {
            let (ou, t) = t.split_once('\u{1}').unwrap_or(("", t));
            format!("<li id=\"n{n}\" epub:type=\"endnote\"><p><a href=\"{ou}#r{n}\">{n}.</a> {t}</p></li>\n")
        }).collect();
        fichiers.push(("notes.xhtml".into(), page(l, "Notes", " epub:type=\"backmatter\"", &format!(
            "<section epub:type=\"endnotes\" role=\"doc-endnotes\"><h2 id=\"notes\">Notes</h2><ol style=\"list-style:none;padding:0\">\n{c}</ol></section>"
        ))));
        nav.push((1, "Notes".into(), "notes.xhtml#notes".into()))
    }
    if nav.is_empty() {
        let u = debut.clone().or(fichiers.first().map(|f| f.0.clone())).unwrap_or_default();
        nav.push((1, if l.meta.titre.is_empty() { "Livre".into() } else { l.meta.titre.clone() }, u))
    }
    let debut = debut.unwrap_or_else(|| fichiers.iter()
            .find(|f| f.0 != "nav.xhtml")
            .map(|f| f.0.clone())
            .unwrap_or_default());
    let ol = arbre(&nav, "<ol>\n", "</ol>\n", &mut |t, u| format!("<li><a href=\"{u}\">{}</a>", x(t)), "</li>\n");
    let tdm = if l.format.table.titre.trim().is_empty() { "Table des matières" } else { &l.format.table.titre };
    let nav_x = page(l, tdm, "", &format!(
        "<nav epub:type=\"toc\" role=\"doc-toc\" id=\"toc\"><h1 style=\"font-size:1.4em;text-align:center\">{}</h1>\n{ol}</nav>\n<nav epub:type=\"landmarks\" hidden=\"hidden\"><ol>{}{}<li><a epub:type=\"bodymatter\" href=\"{debut}\">{}</a></li></ol></nav>\n",
        x(tdm),
        if l.couverture.is_some() {
            "<li><a epub:type=\"cover\" href=\"couverture.xhtml\">Couverture</a></li>"
        } else {
            ""
        },
        if table.is_some() {
            format!("<li><a epub:type=\"toc\" href=\"nav.xhtml\">{}</a></li>", x(tdm))
        } else {
            String::new()
        },
        x(if l.meta.titre.is_empty() { "Livre" } else { &l.meta.titre })
    ));
    if let Some(i) = table { fichiers[i].1 = nav_x.clone() }
    let isbn: String = l.meta.isbn.chars().filter(|c| c.is_ascii_digit() || *c == 'X').collect();
    let ident = if [10, 13].contains(&isbn.len()) {
        format!("urn:isbn:{isbn}")
    } else {
        format!("urn:uuid:{}", l.meta.id)
    };
    let mut k = 0;
    let ncx = arbre(
        &nav,
        "",
        "",
        &mut |t,
        u| {
            k += 1;
            format!(
                "<navPoint id=\"np{k}\" playOrder=\"{k}\"><navLabel><text>{}</text></navLabel><content src=\"{u}\"/>",
                x(t)
            )
        },
        "</navPoint>\n"
    );
    let ncx = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<ncx xmlns=\"http://www.daisy.org/z3986/2005/ncx/\" version=\"2005-1\" xml:lang=\"{g}\"><head><meta name=\"dtb:uid\" content=\"{}\"/></head><docTitle><text>{}</text></docTitle><navMap>\n{ncx}</navMap></ncx>",
        x(&ident),
        x(&l.meta.titre)
    );
    // ——— Paquet ———
    let m = &l.meta;
    let s = crate::modele::maintenant() / 1000;
    let (a, mo, j) = super::variables::civile(s / 86_400);
    let modif = format!("{a:04}-{mo:02}-{j:02}T{:02}:{:02}:{:02}Z", s / 3600 % 24, s / 60 % 60, s % 60);
    let mut md = format!(
        "<dc:identifier id=\"id\">{}</dc:identifier><dc:title>{}</dc:title><dc:language>{g}</dc:language><meta property=\"dcterms:modified\">{modif}</meta>",
        x(&ident),
        x(if m.titre.is_empty() { "Sans titre" } else { &m.titre })
    );
    for a in m.auteur.split(';').map(str::trim).filter(|a| !a.is_empty()) {
        md += &format!("<dc:creator>{}</dc:creator>", x(a))
    }
    for (b, v) in [("publisher", &m.editeur), ("description", &m.description), ("rights", &m.droits)] {
        if !v.is_empty() { md += &format!("<dc:{b}>{}</dc:{b}>", x(v)) }
    }
    if regex::Regex::new(r"^\d{4}(-\d\d(-\d\d)?)?$").unwrap().is_match(&m.date) {
        md += &format!("<dc:date>{}</dc:date>", m.date)
    }
    for v in &m.sujets { md += &format!("<dc:subject>{}</dc:subject>", x(v)) }
    md += "<meta property=\"schema:accessMode\">textual</meta><meta property=\"schema:accessModeSufficient\">textual</meta><meta property=\"schema:accessibilityFeature\">tableOfContents</meta><meta property=\"schema:accessibilityFeature\">readingOrder</meta><meta property=\"schema:accessibilityHazard\">none</meta>";
    let (mut manif, mut epine) = (
        String::from(
            "<item id=\"nav\" href=\"nav.xhtml\" media-type=\"application/xhtml+xml\" properties=\"nav\"/><item id=\"ncx\" href=\"toc.ncx\" media-type=\"application/x-dtbncx+xml\"/><item id=\"css\" href=\"style.css\" media-type=\"text/css\"/>"
        ),
        String::new()
    );
    if let Some(c) = &l.couverture {
        let mime = match c.ext.as_str() {
            "png" => "image/png",
            "gif" => "image/gif",
            "svg" => "image/svg+xml",
            "webp" => "image/webp",
            _ => "image/jpeg"
        };
        manif += &format!(
            "<item id=\"couv\" href=\"couverture.{}\" media-type=\"{mime}\" properties=\"cover-image\"/><item id=\"pcouv\" href=\"couverture.xhtml\" media-type=\"application/xhtml+xml\"/>",
            c.ext
        );
        epine += "<itemref idref=\"pcouv\"/>";
        md += "<meta name=\"cover\" content=\"couv\"/>"
    }
    for (n, _) in &fichiers {
        let id = n.trim_end_matches(".xhtml");
        if id != "nav" { manif += &format!("<item id=\"{id}\" href=\"{n}\" media-type=\"application/xhtml+xml\"/>") }
        epine += &format!("<itemref idref=\"{id}\"/>")
    }
    let opf = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\" unique-identifier=\"id\" xml:lang=\"{g}\" prefix=\"schema: http://schema.org/\"><metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\">{md}</metadata><manifest>{manif}</manifest><spine toc=\"ncx\">{epine}</spine></package>"
    );
    let mut z = ZipWriter::new(Cursor::new(Vec::new()));
    let (nu, serre) = (
        SimpleFileOptions::default().compression_method(CompressionMethod::Stored),
        SimpleFileOptions::default().compression_method(CompressionMethod::Deflated)
    );
    z.start_file("mimetype", nu)?; z.write_all(b"application/epub+zip")?;
    let mut mettre = |n: &str, o: &[u8]| -> Res<()> { z.start_file(n, serre)?; z.write_all(o)?; Ok(()) };
    mettre(
        "META-INF/container.xml",
        b"<?xml version=\"1.0\"?><container version=\"1.0\" xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\"><rootfiles><rootfile full-path=\"OEBPS/livre.opf\" media-type=\"application/oebps-package+xml\"/></rootfiles></container>"
    )?;
    mettre("OEBPS/livre.opf", opf.as_bytes())?;
    mettre("OEBPS/toc.ncx", ncx.as_bytes())?;
    mettre("OEBPS/style.css", css(l).as_bytes())?;
    if table.is_none() { mettre("OEBPS/nav.xhtml", nav_x.as_bytes())? }
    if let Some(c) = &l.couverture {
        mettre(&format!("OEBPS/couverture.{}", c.ext), &c.octets)?;
        mettre("OEBPS/couverture.xhtml", page(l, "Couverture", " epub:type=\"cover\"", &format!(
            "<div style=\"text-align:center\"><img class=\"couverture\" src=\"couverture.{}\" alt=\"{}\"/></div>\n",
            c.ext,
            x(&format!("Couverture : {}", m.titre))
        )).as_bytes())?
    }
    for (n, c) in &fichiers { mettre(&format!("OEBPS/{n}"), c.as_bytes())? }
    Ok(z.finish()?.into_inner())
}
/// Le livre en une page web qui se suffit à elle-même : ni police, ni script, ni image venus d'ailleurs.
pub fn page_seule(l: &Livre) -> String {
    let (f, m) = (&l.format, &l.meta);
    let g = langue(&m.langue);
    let mut h = Html { notes: vec![], fin: false, ici: String::new() };
    let mut s = String::new();
    for p in &l.parties {
        let c = if p.blocs.contains(&Bloc::Table) {
            format!(
                "<nav aria-label=\"{0}\"><h2>{0}</h2>\n{1}</nav>\n",
                x(&f.table.titre),
                l.titres().filter(|t| !t.lignes.is_empty()).map(|t| format!(
                    "<p class=\"table\" style=\"padding-left:{}em\"><a href=\"#{}\">{}</a></p>\n",
                    t.niveau.saturating_sub(1),
                    t.ancre,
                    x(&t.ligne())
                )).collect::<String>()
            )
        } else {
            h.blocs(l, p)
        };
        s += &format!(
            "<section>\n{c}{}</section>\n",
            if l.notes == PlaceNotes::Fin { String::new() } else { h.deposer() }
        )
    }
    let n = h.deposer(); if !n.is_empty() { s += &format!("<section>\n<h2>Notes</h2>\n{n}</section>\n") }
    // L'attribut des liseuses n'existe pas en HTML.
    let s = regex::Regex::new(r#" epub:type="[^"]*""#).unwrap().replace_all(&s, "").into_owned();
    let police = aspect::polices(f, Police::Texte).iter()
        .map(|p| format!("'{}'", p.replace(['\'', '"', '\\', '<', ';'], "")))
        .collect::<Vec<_>>()
        .join(",");
    let info = |n: &str,
    v: &str| if v.trim().is_empty() { String::new() } else { format!("<meta name=\"{n}\" content=\"{}\">\n", x(v)) };
    format!(
        "<!DOCTYPE html>\n<html lang=\"{g}\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>{}</title>\n{}{}<style>\n{}body{{margin:0 auto;padding:3em 1.25em 6em;max-width:36em;font-family:{police},serif;font-size:1.15rem;color:#1c2421;background:#fff;overflow-wrap:break-word}}section+section{{margin-top:4em}}nav h2{{font-size:1.4em;text-align:center}}a{{color:inherit}}\n@media(prefers-color-scheme:dark){{body{{color:#e2e8e4;background:#161b19}}}}\n@media print{{section+section{{margin-top:0;break-before:page}}}}\n</style>\n</head>\n<body>\n{s}</body>\n</html>\n",
        x(if m.titre.is_empty() { "Livre" } else { &m.titre }),
        info("author", &m.auteur),
        info("description", &m.description),
        css(l)
    ).replace("<br/>", "<br>")
}
/// Aperçu : une seule page HTML autonome, sans lien actif.
pub fn html(l: &Livre) -> String {
    let mut h = Html { notes: vec![], fin: false, ici: String::new() }; let mut s = String::new();
    for p in &l.parties {
        let c = if p.blocs.contains(&Bloc::Table) {
            format!(
                "<h1 style=\"font-size:1.4em;text-align:center\">{}</h1>{}",
                x(&l.format.table.titre),
                l.titres().map(|t| format!(
                    "<p class=\"table\" style=\"padding-left:{}em\">{}</p>",
                    t.niveau.saturating_sub(1),
                    x(&t.ligne())
                )).collect::<String>()
            )
        } else {
            h.blocs(l, p)
        };
        s += &format!("<article>{c}{}</article>", h.deposer())
    }
    s
}
