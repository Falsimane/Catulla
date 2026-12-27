//! EPUB 3 : un fichier par saut de page, navigation, notes en bulle, couverture. Lisible aussi par les liseuses EPUB 2 (toc.ncx).
use super::{aspect::{self, Aspect, Piece, Police}, feuille, format::*, livre::*, parure::{self, Dessin}, polices};
use crate::erreur::Res;
use std::{collections::BTreeSet, io::{Cursor, Write}};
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
/// Où va le HTML : dans un livre numérique, dans une page qui se suffit, ou à l'écran, où chaque élément dit ce qu'il est.
#[derive(Clone, Copy, PartialEq)] enum Lieu { Epub, Page, Ecran }
struct Html<'a> { l: &'a Livre, lieu: Lieu, notes: Vec<(usize, String)>, fin: bool, /// Fichier où trouver le texte des notes, si elles sont en fin de livre.
    ici: String, /// Images du format montrées quelque part.
    images: BTreeSet<String>, /// Images du texte déjà rencontrées, à l'écran.
    figures: usize, /// Documents dont le premier élément reste à marquer.
    docs: String }
fn nom_role(r: Role) -> &'static str {
    match r { Role::Numero => "numero", Role::Titre => "titre", Role::Suite => "suite" }
}
impl<'a> Html<'a> {
    fn nouveau(l: &'a Livre, lieu: Lieu, fin: bool) -> Self {
        Html {
            l,
            lieu,
            notes: vec![],
            fin,
            ici: String::new(),
            images: BTreeSet::new(),
            figures: l.extrait.as_ref().map_or(0, |x| x.figures),
            docs: String::new()
        }
    }
    /// À l'écran seulement : ce qu'un clic viendra régler.
    fn prise(&mut self, e: &str, m: usize) -> String {
        if self.lieu != Lieu::Ecran { return String::new() }
        let mut s = format!(" data-e=\"{e}\"");
        if m != usize::MAX { s += &format!(" data-m=\"{m}\"") }
        if !self.docs.is_empty() { s += &format!(" data-d=\"{}\"", std::mem::take(&mut self.docs).replace('+', " ")) }
        s
    }
    /// Un dessin, en cadratins du corps `em` ; il prend la couleur du texte, de jour comme de nuit.
    fn dessin(&mut self, d: &Dessin, em: f32) -> String {
        let (l, h) = d.taille();
        let s = format!("width:{:.3}em;height:{:.3}em;max-width:100%", l / em, h / em);
        match d {
            Dessin::Trace { .. } => d.trace(
                "currentColor",
                &format!(" class=\"dessin\" aria-hidden=\"true\" style=\"{s}\"")
            ).unwrap_or_default(),
            Dessin::Image { cle, .. } => {
                let Some(v) = self.l.format.images.get(cle) else { return String::new() };
                let u = if self.lieu == Lieu::Epub {
                    self.images.insert(cle.clone());
                    format!("images/{cle}.{}", if v.starts_with("data:image/png") { "png" } else { "jpg" })
                } else {
                    v.clone()
                };
                format!("<img class=\"dessin\" alt=\"\" style=\"{s}\" src=\"{u}\"/>")
            }
        }
    }
    fn ouverture(&mut self, t: &Titre) -> String {
        let vide = MiseEnPage::default();
        let l = self.l;
        let m = l.mep(t.mep).unwrap_or(&vide);
        let em = m.aspect.taille;
        let mut c = vec![];
        let mut filets = 0;
        for p in aspect::ouverture(&l.format, m, t) { c.push(match p {
            Piece::Ligne { role, t: x_, .. } => format!(
                "<span class=\"{0}\"{1}>{2}</span>",
                nom_role(role),
                self.prise(nom_role(role), t.mep),
                x(x_)
            ),
            Piece::Dessin { d, .. } => {
                let p = self.prise("ornement", t.mep);
                format!("<span class=\"ornement\"{p}>{}</span>", self.dessin(&d, em))
            }
            Piece::Filet { .. } => {
                filets += 1;
                let g = if filets == 1 && m.filet_haut.is_some() { "haut" } else { "bas" };
                format!("<span class=\"filet {g}\"{}></span>", self.prise("filets", t.mep))
            }
        }) }
        if c.is_empty() { return String::new() }
        let b = if t.lignes.is_empty() {
            "div".into()
        } else if t.niveau == 0 {
            "p".into()
        } else {
            format!("h{}", t.niveau)
        };
        format!("<{b} class=\"ouverture m{}\" id=\"{}\">{}</{b}>\n", t.mep, t.ancre, c.join(" "))
    }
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
    fn blocs(&mut self, p: &Partie) -> String {
        let l = self.l;
        let mut s = String::new();
        for (k, b) in p.blocs.iter().enumerate() { self.docs = p.commence(k); match b {
            Bloc::Titre(t) => {
                if t.blancs > 0 { s += &format!("<div class=\"blancs\" style=\"height:{}em\"></div>\n", t.blancs) }
                s += &self.ouverture(t)
            }
            Bloc::Para(q) => {
                let mut c = q.style.to_string();
                if q.style == "corps" && l.mep(q.mep).is_some() { c += &format!(" c{}", q.mep) }
                if q.nu { c += " nu" }
                if q.tete { c += " tete" }
                let e = self.prise(q.style, q.mep);
                let t = match (q.lettrine, initiale(&q.spans)) {
                    (n, Some((i, m, reste))) if n > 0 => {
                        let (o, i) = ouvrant(&i);
                        let o = if o.is_empty() { String::new() } else { format!("<span>{}</span>", x(o)) };
                        let i = [(GRAS, "strong"), (ITALIQUE, "em")].iter()
                            .filter(|b| m & b.0 != 0)
                            .fold(o + &x(i), |t, b| format!("<{0}>{t}</{0}>", b.1));
                        format!(
                            "<span class=\"lettrine l{n}\"{}>{i}</span>{}",
                            self.prise("lettrine", q.mep),
                            self.spans(&reste)
                        )
                    }
                    _ => self.spans(&q.spans)
                };
                s += &format!("<p class=\"{c}\"{e}>{t}</p>\n")
            }
            Bloc::Separateur(t) => {
                let e = self.prise("separateur", usize::MAX);
                let d = if let Signe::Dessin { nom, .. } = t { aspect::dessin_coupure(&l.format, nom) } else { None };
                let (c, t) = match (d, t.texte()) {
                    (Some(d), _) => ("separateur orne", self.dessin(&d, aspect::coupure(&l.format).taille)),
                    (None, "") => ("blanc", "\u{a0}".into()),
                    (None, t) => ("separateur", x(t))
                };
                s += &format!("<p class=\"{c}\" role=\"separator\"{e}>{t}</p>\n")
            }
            Bloc::Image(f) => s += &self.figure(f),
            Bloc::Table => {}
        } } s
    }
    /// Une image du texte et sa légende. À l'écran, la page va elle-même chercher le fichier.
    fn figure(&mut self, f: &Figure) -> String {
        let e = self.prise("image", self.figures);
        self.figures += 1;
        let u = match (self.lieu, self.l.images.get(&f.cle)) {
            (Lieu::Ecran, _) => format!(
                " data-image=\"{}\" data-ext=\"{}\" width=\"{}\" height=\"{}\"",
                f.cle,
                f.ext,
                f.l,
                f.h
            ),
            (_, None) => return String::new(),
            (Lieu::Epub, Some(i)) => format!(" src=\"images/{}.{}\"", f.cle, i.ext),
            (Lieu::Page, Some(i)) => format!(
                " src=\"data:image/{};base64,{}\"",
                if i.ext == "png" { "png" } else { "jpeg" },
                base64::Engine::encode(&base64::engine::general_purpose::STANDARD, &i.octets)
            )
        };
        let c = if f.legende.is_empty() {
            String::new()
        } else {
            format!("<figcaption>{}</figcaption>", self.spans(&f.legende))
        };
        format!("<figure class=\"image {}\"{e}><img alt=\"{}\"{u}/>{c}</figure>\n", f.taille.nom(), x(&f.decrite()))
    }
    fn deposer(&mut self) -> String {
        self.notes.drain(..).map(|(n, t)| format!(
            "<aside class=\"note\" epub:type=\"footnote\" role=\"doc-footnote\" id=\"n{n}\"><p><a href=\"{}#r{n}\">{n}.</a> {t}</p></aside>\n",
            self.ici
        )).collect()
    }
}
/// Nom d'une police et sa suite, pour une feuille de style. Rien pour celle du texte : elle s'hérite.
fn famille(f: &Format, p: Police) -> String {
    if p == Police::Texte || p == Police::Titres && f.police_titres.trim().is_empty() { return String::new() }
    format!("font-family:{};", noms_css(f, p))
}
fn noms_css(f: &Format, p: Police) -> String {
    let v = aspect::polices(f, p);
    let baton = v.iter().any(|n| n == "Liberation Sans");
    v.iter()
        .map(|p| format!("'{}'", p.replace(['\'', '"', '\\', '<', ';', '{', '}'], "")))
        .chain([if baton { "sans-serif" } else { "serif" }.to_string()])
        .collect::<Vec<_>>()
        .join(",")
}
fn css_lettres(a: &Aspect) -> String {
    format!(
        "font-variant:{};{}{}",
        if a.petites { "small-caps" } else { "normal" },
        if a.ecart != 0.0 { format!("letter-spacing:{:.3}em;", a.ecart / 100.0) } else { String::new() },
        a.couleur.map_or(String::new(), |c| format!("color:#{};", parure::hexa(c)))
    )
}
fn cote(a: Aligne) -> &'static str {
    match a {
        Aligne::Gauche => "left",
        Aligne::Centre => "center",
        Aligne::Droite => "right",
        Aligne::Justifie => "justify"
    }
}
/// Les lignes de l'ouverture, l'ornement et les traits d'une mise en page.
fn css_ouverture(f: &Format, i: usize, m: &MiseEnPage, familles: bool) -> String {
    let base = m.aspect.taille;
    let mut s = String::new();
    // Les lignes ne servent ici qu'à décrire chaque rôle ; leur texte n'importe pas.
    let t = Titre {
        niveau: m.niveau,
        lignes: [Role::Numero, Role::Titre, Role::Suite].map(|role| Ligne { role, t: String::new() }).into(),
        mep: i,
        ancre: String::new(),
        blancs: 0
    };
    let mut filets = 0;
    for p in aspect::ouverture(f, m, &t) {
        match p {
            Piece::Ligne { role, a, .. } => s += &format!(
                ".m{i} .{}{{font-size:{:.3}em;font-weight:{};font-style:{};text-align:{};margin-bottom:{:.3}em;{}{}}}\n",
                nom_role(role),
                a.taille / base,
                if a.gras { "bold" } else { "normal" },
                if a.italique { "italic" } else { "normal" },
                cote(a.aligne),
                a.apres / a.taille,
                css_lettres(&a),
                if familles { famille(f, a.police) } else { String::new() }
            ),
            Piece::Dessin { aligne, couleur, apres, .. } => s += &format!(
                ".m{i} .ornement{{text-align:{};margin-bottom:{:.3}em;{}}}\n",
                cote(aligne),
                apres / base,
                couleur.map_or(String::new(), |c| format!("color:#{};", parure::hexa(c)))
            ),
            Piece::Filet { longueur, epaisseur, aligne, couleur, apres } => {
                filets += 1;
                let auto = |oui: bool| if oui { "auto" } else { "0" };
                s += &format!(
                    ".m{i} .filet.{}{{width:{:.1}%;border-top:{:.2}px solid {};margin:0 {} {:.3}em {}}}\n",
                    if filets == 1 && m.filet_haut.is_some() { "haut" } else { "bas" },
                    100.0 * longueur / aspect::justification(f),
                    (epaisseur * 96.0 / 72.0).max(1.0),
                    couleur.map_or("currentColor".into(), |c| format!("#{}", parure::hexa(c))),
                    auto(aligne == Aligne::Centre || aligne == Aligne::Gauche),
                    apres / base,
                    auto(aligne == Aligne::Centre || aligne == Aligne::Droite)
                )
            }
        }
    }
    // Deux marges qui se touchent n'en font qu'une, la plus grande : l'écart du trait du bas suit la même règle partout.
    if let Some(x) = &m.filet_bas { s += &format!(".m{i} .filet.bas{{margin-top:{:.3}em}}\n", x.espace / base) }
    s
}
/// Première lettre sur `n` lignes : sa tête au niveau des capitales de la première ligne, son pied sur la dernière.
fn css_lettrine(f: &Format, n: u8, haut: f32) -> String {
    let (cap, axe) = polices::mesures(f);
    let n = n as f32;
    let taille = ((n - 1.0) * haut + cap) / cap;
    let boite = n * haut - 0.15;
    let monte = haut / 2.0 + axe + (n - 1.0) * haut - (boite / 2.0 + axe * taille);
    format!(
        ".lettrine.l{n}{{font-size:{taille:.3}em;line-height:{:.3};margin:{:.3}em .06em 0 0}}.lettrine.l{n} span{{font-size:{:.3}em;line-height:0;vertical-align:{:.3}em}}\n",
        boite / taille,
        monte / taille,
        1.0 / taille,
        (n - 1.0) * haut
    )
}
fn css_aspect(a: &Aspect, f: &Format) -> String {
    let c = f.texte.corps; let em = |pt: f32| format!("{:.3}em", pt / a.taille); let mm = |m: f32| em(m * 72.0 / 25.4);
    format!(
        "font-size:{:.3}em;font-weight:{};font-style:{};text-align:{};text-indent:{};margin:0 {} {} {};line-height:{:.2};{}{}",
        a.taille / c,
        if a.gras { "bold" } else { "normal" },
        if a.italique { "italic" } else { "normal" },
        cote(a.aligne),
        mm(a.alinea),
        mm(a.droite),
        em(if a.groupe { 0.0 } else { a.apres }),
        mm(a.gauche),
        a.interligne.min(1.6) * aspect::SIMPLE,
        if a.solidaire { "page-break-after:avoid;break-after:avoid;" } else { "" },
        if a.police == Police::Fixe { "font-family:monospace;white-space:pre-wrap;" } else { "" }
    )
}
/// Les images du texte. Une image en pleine page prend un écran entier de la liseuse.
fn css_images(f: &Format, familles: bool) -> String {
    let (i, a) = (&f.illustrations, Aspect { apres: 0.0, ..aspect::para(f, "legende", None) });
    let e = i.espace * f.texte.interligne.min(1.6) * aspect::SIMPLE;
    let mut s = format!(
        "figure.image{{margin:{e:.3}em 0;text-align:center;page-break-inside:avoid;break-inside:avoid}}figure.image img{{max-width:100%;max-height:90vh;height:auto;object-fit:contain{}}}",
        if i.filet { ";border:1px solid currentColor;box-sizing:border-box" } else { "" }
    );
    for t in [Taille::Petite, Taille::Moyenne, Taille::Grande] {
        s += &format!("figure.{} img{{width:{:.0}%}}", t.nom(), t.part() * 100.0)
    }
    s += "figure.page{margin:0;page-break-before:always;break-before:page;page-break-after:always;break-after:page}figure.page img{width:auto}";
    s + &format!(
        "figcaption{{{}{}margin-top:{:.3}em;hyphens:none}}\n",
        css_aspect(&a, f),
        if familles { famille(f, a.police) } else { String::new() },
        a.avant / a.taille
    )
}
/// La feuille de style. `familles` : nommer les polices, ce qui n'a de sens que si le lecteur les a.
pub fn css(l: &Livre, familles: bool) -> String {
    let f = &l.format;
    let avec = |a: &Aspect| css_aspect(a, f) + &if familles { famille(f, a.police) } else { String::new() };
    let mut s = String::from(
        "body{margin:0 5%}p{widows:2;orphans:2}.capitales{font-variant:small-caps}.appel{font-size:.7em;vertical-align:super;line-height:0;text-decoration:none}aside.note{font-size:.85em;margin:.6em 0}aside.note:first-of-type{margin-top:2.5em}nav ol{list-style:none;padding-left:1.2em}img.couverture{display:block;margin:0 auto;max-width:100%;max-height:100%}h1,h2,h3,h4,h5,h6{font-family:inherit}.ouverture span{display:block}.ouverture span:last-child{margin-bottom:0}.lettrine{float:left}.dessin{vertical-align:middle}.ornement{line-height:1}\n"
    );
    s += if f.texte.cesure {
        "p{-epub-hyphens:auto;hyphens:auto}h1,h2,h3,h4,h5,h6,p.centre,p.separateur{-epub-hyphens:none;hyphens:none}\n"
    } else {
        "p{-epub-hyphens:none;hyphens:none}\n"
    };
    if familles { s += &format!("body{{font-family:{}}}\n", noms_css(f, Police::Texte)) }
    s += &css_images(f, familles);
    for st in aspect::tous(f).into_iter().filter(|s| *s != "legende") {
        let a = if st == "separateur" { aspect::coupure(f) } else { aspect::para(f, st, None) };
        s += &format!("p.{st}{{{}}}\n", avec(&a));
        if st == "separateur" {
            s += &format!("p.separateur{{margin:{:.3}em 0 {:.3}em}}\n", a.avant / a.taille, a.apres / a.taille);
            continue
        }
        if a.groupe && a.avant > 0.0 {
            s += &format!("p.{st}.tete{{margin-top:{:.2}em}}\n", (a.avant / a.taille).min(
                if st.starts_with("pt-") { 9.0 } else { 3.0 }
            ))
        }
    }
    let blanc = if f.coupure.espace == Coupure::default().espace { 1.4 } else { aspect::vide(f) / f.texte.corps };
    s += &format!("p.blanc{{margin:0;line-height:{blanc:.2}}}\n");
    for (i, m) in f.mises_en_page.iter().enumerate() {
        let a = aspect::titre(f, m);
        s += &format!(".m{i}{{{}margin-top:{:.3}em}}\n", avec(&a), a.avant / a.taille);
        if m.a_un_titre() || m.est_ornee() { s += &css_ouverture(f, i, m, familles) }
        s += &format!("p.c{i}{{{}}}\n", avec(&aspect::para(f, "corps", Some(m))))
    }
    s += "p.nu{text-indent:0}\n";
    let lettrines: BTreeSet<(u8, u32)> = l.parties.iter().flat_map(|p| &p.blocs).filter_map(|b| match b {
        Bloc::Para(q) if q.lettrine > 0 => {
            Some((q.lettrine, (
                aspect::para(f, "corps", l.mep(q.mep)).interligne.min(1.6) * aspect::SIMPLE * 1000.0
            ) as u32))
        }
        _ => None
    }).collect();
    for (n, h) in lettrines { s += &css_lettrine(f, n, h as f32 / 1000.0) }
    if f.table.gras { s += "nav#toc>ol>li>a,p.table.rang1{font-weight:bold}\n" }
    s
}
/// Nos règles, puis celles que l'utilisateur ajoute, relues. Une faute les écarte toutes : elle est signalée ailleurs.
fn feuille_entiere(l: &Livre, familles: bool) -> String {
    css(l, familles) + &feuille::lire(&l.format.numerique.css).map(|x| x.css).unwrap_or_default()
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
    let mut h = Html::nouveau(l, Lieu::Epub, l.notes == PlaceNotes::Fin);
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
                    // La table montre ce que le livre montre.
                    nav.push((t.niveau, t.ligne(), format!("{nom}#{}", t.ancre)))
                }
            }
        }
        h.ici = if h.fin { nom.clone() } else { String::new() }; let avant = h.notes.len(); let mut c = h.blocs(p);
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
    // Où le livre s'ouvre la première fois, pour les liseuses qui le demandent.
    let ouvre = match l.format.numerique.ouvre {
        Ouvre::Couverture if l.couverture.is_some() => "couverture.xhtml".to_string(),
        Ouvre::Debut | Ouvre::Couverture => fichiers.first().map_or(debut.clone(), |f| f.0.clone()),
        Ouvre::Chapitre => debut.clone()
    };
    let ol = arbre(&nav, "<ol>\n", "</ol>\n", &mut |t, u| format!("<li><a href=\"{u}\">{}</a>", x(t)), "</li>\n");
    let tdm = if l.format.table.titre.trim().is_empty() { "Table des matières" } else { &l.format.table.titre };
    let nav_x = page(l, tdm, "", &format!(
        "<nav epub:type=\"toc\" role=\"doc-toc\" id=\"toc\"><h1 style=\"font-size:1.4em;text-align:center\">{}</h1>\n{ol}</nav>\n<nav epub:type=\"landmarks\" hidden=\"hidden\"><ol>{}{}<li><a epub:type=\"bodymatter\" href=\"{ouvre}\">{}</a></li></ol></nav>\n",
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
    // La série, comme le demande la norme, puis comme la lit Calibre : les liseuses suivent l'une ou l'autre.
    if !m.serie.is_empty() {
        md += &format!(
            "<meta property=\"belongs-to-collection\" id=\"serie\">{0}</meta><meta refines=\"#serie\" property=\"collection-type\">series</meta><meta name=\"calibre:series\" content=\"{0}\"/>",
            x(&m.serie)
        );
        if !m.tome.is_empty() {
            md += &format!(
                "<meta refines=\"#serie\" property=\"group-position\">{0}</meta><meta name=\"calibre:series_index\" content=\"{0}\"/>",
                m.tome
            )
        }
    }
    if l.figures().next().is_some() {
        md += "<meta property=\"schema:accessMode\">visual</meta>";
        if l.figures().all(|f| !f.decrite().is_empty()) {
            md += "<meta property=\"schema:accessibilityFeature\">alternativeText</meta>"
        }
    }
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
    for (n, c) in &fichiers {
        let id = n.trim_end_matches(".xhtml");
        if id != "nav" {
            manif += &format!(
                "<item id=\"{id}\" href=\"{n}\" media-type=\"application/xhtml+xml\"{}/>",
                if c.contains("<svg ") { " properties=\"svg\"" } else { "" }
            )
        }
        epine += &format!("<itemref idref=\"{id}\"/>")
    }
    let images: Vec<(String, Vec<u8>)> = h.images.iter().filter_map(|k| {
        let (ext, o) = parure::donnees(l.format.images.get(k)?)?;
        manif += &format!(
            "<item id=\"i-{k}\" href=\"images/{k}.{ext}\" media-type=\"image/{}\"/>",
            if ext == "png" { "png" } else { "jpeg" }
        );
        Some((format!("images/{k}.{ext}"), o))
    }).collect();
    let mut figures: Vec<_> = l.images.iter().map(|(k, i)| (format!("images/{k}.{}", i.ext), i)).collect();
    figures.sort_by(|a, b| a.0.cmp(&b.0));
    for (k, (n, i)) in figures.iter().enumerate() {
        manif += &format!(
            "<item id=\"fig{k}\" href=\"{n}\" media-type=\"image/{}\"/>",
            if i.ext == "png" { "png" } else { "jpeg" }
        )
    }
    let polices = if l.format.numerique.polices { polices::incluses(l).0 } else { vec![] };
    let mut faces = String::new();
    for (i, p) in polices.iter().enumerate() {
        manif += &format!("<item id=\"police{i}\" href=\"polices/{}\" media-type=\"font/{}\"/>", p.fichier, p.ext);
        faces += &p.regle(&format!("polices/{}", p.fichier))
    }
    let opf = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\" unique-identifier=\"id\" xml:lang=\"{g}\" prefix=\"schema: http://schema.org/\"><metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\">{md}</metadata><manifest>{manif}</manifest><spine toc=\"ncx\">{epine}</spine><guide><reference type=\"text\" title=\"{}\" href=\"{ouvre}\"/></guide></package>",
        x(if m.titre.is_empty() { "Livre" } else { &m.titre })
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
    mettre("OEBPS/style.css", (faces + &feuille_entiere(l, l.format.numerique.polices)).as_bytes())?;
    for p in &polices { mettre(&format!("OEBPS/polices/{}", p.fichier), &p.octets)? }
    for (n, o) in &images { mettre(&format!("OEBPS/{n}"), o)? }
    for (n, i) in &figures { mettre(&format!("OEBPS/{n}"), &i.octets)? }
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
    let mut h = Html::nouveau(l, Lieu::Page, false);
    let mut s = String::new();
    for p in &l.parties {
        let c = if p.blocs.contains(&Bloc::Table) {
            format!(
                "<nav aria-label=\"{0}\"><h2>{0}</h2>\n{1}</nav>\n",
                x(&f.table.titre),
                l.titres().map(|t| format!(
                    "<p class=\"table rang{}\" style=\"padding-left:{}em\"><a href=\"#{}\">{}</a></p>\n",
                    t.niveau,
                    t.niveau.saturating_sub(1),
                    t.ancre,
                    x(&t.ligne())
                )).collect::<String>()
            )
        } else {
            h.blocs(p)
        };
        s += &format!(
            "<section>\n{c}{}</section>\n",
            if l.notes == PlaceNotes::Fin { String::new() } else { h.deposer() }
        )
    }
    let n = h.deposer(); if !n.is_empty() { s += &format!("<section>\n<h2>Notes</h2>\n{n}</section>\n") }
    // L'attribut des liseuses n'existe pas en HTML.
    let s = regex::Regex::new(r#" epub:type="[^"]*""#).unwrap().replace_all(&s, "").into_owned();
    let faces: String = if f.numerique.polices {
        polices::incluses(l).0.iter().map(|p| p.regle(&p.en_ligne())).collect()
    } else {
        String::new()
    };
    let info = |n: &str,
    v: &str| if v.trim().is_empty() { String::new() } else { format!("<meta name=\"{n}\" content=\"{}\">\n", x(v)) };
    format!(
        "<!DOCTYPE html>\n<html lang=\"{g}\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>{}</title>\n{}{}<style>\n{}body{{margin:0 auto;padding:3em 1.25em 6em;max-width:36em;font-size:1.15rem;color:#1c2421;background:#fff;overflow-wrap:break-word}}section+section{{margin-top:4em}}nav h2{{font-size:1.4em;text-align:center}}a{{color:inherit}}\n@media(prefers-color-scheme:dark){{body{{color:#e2e8e4;background:#161b19}}}}\n@media print{{section+section{{margin-top:0;break-before:page}}}}\n{}</style>\n</head>\n<body>\n{s}</body>\n</html>\n",
        x(if m.titre.is_empty() { "Livre" } else { &m.titre }),
        info("author", &m.auteur),
        info("description", &m.description),
        faces + &css(l, true),
        feuille::lire(&f.numerique.css).map(|x| x.css).unwrap_or_default()
    ).replace("<br/>", "<br>")
}
/// La feuille de l'aperçu. Il n'y a pas de `body` à l'écran : c'est la page qui en tient lieu.
pub fn css_ecran(l: &Livre, familles: bool) -> String {
    regex::Regex::new(r"(^|[\s,}>])(?:html|body)\b").unwrap()
        .replace_all(&feuille_entiere(l, familles), "$1.livre")
        .into_owned()
}
/// Aperçu : une seule page HTML autonome, sans lien actif.
pub fn html(l: &Livre) -> String {
    let mut h = Html::nouveau(l, Lieu::Ecran, false); let mut s = String::new();
    for p in &l.parties {
        let c = if p.blocs.contains(&Bloc::Table) {
            format!(
                "<h1 style=\"font-size:1.4em;text-align:center\"{0}>{1}</h1>{2}",
                h.prise("table", usize::MAX),
                x(&l.format.table.titre),
                l.titres().map(|t| format!(
                    "<p class=\"table rang{}\" data-e=\"table\" style=\"padding-left:{}em\">{}</p>",
                    t.niveau,
                    t.niveau.saturating_sub(1),
                    x(&t.ligne())
                )).collect::<String>()
            )
        } else {
            h.blocs(p)
        };
        let notes = if l.notes == PlaceNotes::Fin { String::new() } else { h.deposer() };
        s += &format!("<article data-titre=\"{}\">{c}{notes}</article>", x(&p.titre))
    }
    if l.extrait.as_ref().is_none_or(|x| x.finit) {
        let n = h.deposer();
        if !n.is_empty() { s += &format!("<article data-titre=\"Notes\"><h2>Notes</h2>{n}</article>") }
    }
    s
}
