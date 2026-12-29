//! ODT : styles nommés, vraies notes, styles de page, table des matières. Écrit pour LibreOffice ; Word l'ouvre aussi.
use super::{
    aspect::{self, Aspect, Piece},
    epub::{langue, x},
    format::*,
    livre::*,
    parure::{self, Dessin},
    variables::{self, Morceau}
};
use crate::erreur::Res;
use std::{borrow::Cow, collections::{BTreeSet, HashMap}, io::{Cursor, Write}};
use zip::{write::SimpleFileOptions, CompressionMethod, ZipWriter};
const NS: &str = r#"xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0" office:version="1.3""#;
const OOO: &str = r#"xmlns:ooo="http://openoffice.org/2004/office""#;
const TETE: &str = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
/// Nom de style de LibreOffice quand il en a un pour cet usage, sinon le nôtre.
fn nom_style(s: &str) -> &str {
    match s {
        "corps" => "Text body",
        "titre" => "Intertitre",
        "soustitre" => "Intertitre 2",
        "citation" => "Quotations",
        "epigraphe" => "Épigraphe",
        "vers" => "Vers",
        "centre" => "Centré",
        "code" => "Preformatted Text",
        "separateur" => "Séparateur",
        "metadonnee" => "Métadonnées",
        "synopsis" => "Synopsis",
        "legende" => "Caption",
        "notes" => "Notes de document",
        "appel" => "Footnote",
        "pt-titre" => "Title",
        "pt-soustitre" => "Subtitle",
        "pt-serie" => "Série",
        "pt-tome" => "Tome",
        "pt-auteur" => "Auteur",
        "pt-auteur-haut" => "Auteur en tête",
        "pt-bas" => "Bas de page de titre",
        "pt-haut" => "Coordonnées",
        "pt-compte" => "Longueur",
        _ => "Contents Heading"
    }
}
/// Un nom de style est un identifiant XML : le reste s'écrit _20_, comme le fait LibreOffice.
fn id(n: &str) -> String {
    let mut s = String::new();
    for (i, c) in n.chars().enumerate() {
        if c.is_alphabetic() || i > 0 && c.is_ascii_digit() { s.push(c) } else { s += &format!("_{:x}_", c as u32) }
    }
    s
}
fn mm(v: f32) -> String { format!("{:.2}mm", v) } fn pt(v: f32) -> String { format!("{:.2}pt", v) }
/// Nom, et style dont il part.
fn style_odt(f: &Format, s: &str) -> (String, &'static str) {
    match aspect::style_du_livre(f, s).filter(|y| y.id != y.base) {
        Some(y) => {
            let pris = |n: &str| aspect::STYLES.iter().any(|s| nom_style(s.0).eq_ignore_ascii_case(n));
            (if pris(&y.nom) { format!("{} (projet)", y.nom) } else { y.nom.clone() }, nom_style(y.base))
        }
        None => (nom_style(s).into(), "Standard")
    }
}
fn styles_titres(f: &Format) -> Vec<(String, String)> {
    let mut pris = BTreeSet::new();
    f.mises_en_page.iter().map(|m| if m.niveau == 0 {
        (format!("{} (titre)", m.nom), "Standard".into())
    } else if pris.insert(m.niveau) {
        (format!("Heading {}", m.niveau), "Standard".into())
    } else {
        (format!("{} (titre)", m.nom), format!("Heading {}", m.niveau))
    }).collect()
}
/// Texte ODF : les espaces répétées, ou en tête, s'écrivent à part.
fn echappe(t: &str, blanc: &mut bool) -> String {
    let mut s = String::new();
    let mut suite = 0;
    let vider = |s: &mut String,
    suite: &mut usize| {
        if *suite > 0 {
            *s += &if *suite == 1 { "<text:s/>".into() } else { format!("<text:s text:c=\"{suite}\"/>") };
            *suite = 0
        }
    };
    for c in t.chars() {
        match c {
            ' ' => if *blanc { suite += 1 } else { s.push(' '); *blanc = true },
            '\t' => { vider(&mut s, &mut suite); s += "<text:tab/>"; *blanc = true }
            c => { vider(&mut s, &mut suite); s += &x(c.encode_utf8(&mut [0; 4])); *blanc = false }
        }
    }
    vider(&mut s, &mut suite);
    s
}
fn langues(g: &str) -> String {
    let g = langue(g);
    let (l, p) = g.split_once('-')
        .map(|(l, p)| (l.to_string(), p.to_uppercase()))
        .unwrap_or_else(|| (g.clone(), match g.as_str() {
            "fr" => "FR",
            "en" => "US",
            "de" => "DE",
            "es" => "ES",
            "it" => "IT",
            _ => "none"
        }.into()));
    format!("fo:language=\"{l}\" fo:country=\"{p}\"")
}
fn quand(ms: i64) -> String {
    let s = ms.div_euclid(1000);
    let (a, mo, j) = variables::civile(s.div_euclid(86_400));
    let s = s.rem_euclid(86_400);
    format!("{a:04}-{mo:02}-{j:02}T{:02}:{:02}:{:02}", s / 3600, s / 60 % 60, s % 60)
}
#[derive(Default)]
struct W<'a> {
    texte: Vec<(u16, Option<String>)>,
    para: Vec<String>,
    /// Allures des lignes d'ouverture.
    allures: Vec<String>,
    /// Nom, extension et octets des images.
    images: Vec<(String, &'a str, Cow<'a, [u8]>)>,
    cadres: usize,
    fin: bool,
    auteur: &'a str,
    commentaires: &'a [(String, i64)]
}
impl<'a> W<'a> {
    fn dessin(&mut self, f: &Format, d: &Dessin, c: Option<[u8; 3]>) -> String {
        let (nom, o) = match d {
            Dessin::Trace { nom, largeur, .. } => {
                (
                    format!("{nom}-{:.0}-{}", largeur * 10.0, parure::hexa(c.unwrap_or_default())),
                    d.png(c).map(|o| ("png", o))
                )
            }
            Dessin::Image { cle, .. } => (cle.clone(), f.images.get(cle).and_then(|v| parure::donnees(v)))
        };
        let i = match self.images.iter().position(|x| x.0 == nom) {
            Some(i) => i,
            None => {
                let Some((ext, o)) = o else { return String::new() };
                self.images.push((nom, ext, o.into()));
                self.images.len() - 1
            }
        };
        self.cadres += 1;
        let (l, h) = d.taille();
        format!(
            "<draw:frame draw:name=\"Ornement {}\" text:anchor-type=\"as-char\" svg:width=\"{}\" svg:height=\"{}\"><draw:image xlink:href=\"Pictures/image{i}.{}\" xlink:type=\"simple\" xlink:show=\"embed\" xlink:actuate=\"onLoad\"/></draw:frame>",
            self.cadres,
            pt(l),
            pt(h),
            self.images[i].1
        )
    }
    /// Une image du texte, puis sa légende.
    fn figure(&mut self, l: &'a Livre, q: &Figure, page: &str, saut: &str) -> String {
        let f = &l.format;
        let Some(o) = l.images.get(&q.cle) else { return String::new() };
        let i = self.images.iter().position(|x| x.0 == q.cle).unwrap_or_else(|| {
            self.images.push((q.cle.clone(), &o.ext, Cow::Borrowed(&o.octets)));
            self.images.len() - 1
        });
        let a = aspect::para(f, "legende", None);
        let seule = q.legende.is_empty();
        let espace = if q.taille == Taille::Page { 0.0 } else { a.apres };
        let st = self.auto("Standard", page, &format!(
            "{saut} fo:text-align=\"center\" fo:margin-top=\"{}\" fo:margin-bottom=\"{}\" fo:keep-with-next=\"{}\"",
            pt(espace),
            pt(if seule { espace } else { 0.0 }),
            if seule { "auto" } else { "always" }
        ));
        self.cadres += 1;
        let (large, haut) = aspect::image(f, q);
        let mut s = format!(
            "<text:p text:style-name=\"{st}\"><draw:frame draw:style-name=\"{}\" draw:name=\"Image {}\" text:anchor-type=\"as-char\" svg:width=\"{}\" svg:height=\"{}\"><draw:image xlink:href=\"Pictures/image{i}.{}\" xlink:type=\"simple\" xlink:show=\"embed\" xlink:actuate=\"onLoad\"/><svg:desc>{}</svg:desc></draw:frame></text:p>",
            if f.illustrations.filet { "Cadre_20_filet" } else { "Cadre" },
            self.cadres,
            pt(large),
            pt(haut),
            o.ext,
            x(&q.decrite())
        );
        if !seule { s += &format!("<text:p text:style-name=\"Caption\">{}</text:p>", self.spans(&q.legende, false)) }
        s
    }
    fn allure(&mut self, props: String, c: &str) -> String {
        let i = self.allures.iter()
            .position(|y| *y == props)
            .unwrap_or_else(|| { self.allures.push(props); self.allures.len() - 1 });
        format!("<text:span text:style-name=\"L{i}\">{c}</text:span>")
    }
    /// Une ouverture : un paragraphe par suite de morceaux alignés pareil. Celui du titre porte le rang et le signet.
    fn ouverture(&mut self, l: &Livre, t: &Titre, st: &str, pg: &str, sa: &str) -> String {
        let f = &l.format;
        let vide = MiseEnPage::default();
        let m = l.mep(t.mep).unwrap_or(&vide);
        let a = aspect::titre(f, m);
        let (v, tenu) = aspect::paragraphes(f, m, t);
        let n = v.len();
        let mut s = String::new();
        for (i, g) in v.into_iter().enumerate() {
            let (pg, sa) = if i == 0 { (pg, sa) } else { ("", "") };
            let marges = format!(
                " fo:margin-top=\"{}\" fo:margin-bottom=\"{}\"",
                pt(if i == 0 { a.avant } else { 0.0 }),
                pt(if i + 1 == n { a.apres } else { g.last().map_or(0.0, |p| p.apres()) })
            );
            if let Piece::Filet { longueur, epaisseur, aligne, couleur, .. } = &g[0] {
                let reste = (aspect::justification(f) - longueur).max(0.0);
                let (ga, dr) = match aligne {
                    Aligne::Centre => (reste / 2.0, reste / 2.0),
                    Aligne::Droite => (reste, 0.0),
                    _ => (0.0, reste)
                };
                let st = self.auto("Standard", pg, &format!(
                    "{sa}{marges} fo:margin-left=\"{}\" fo:margin-right=\"{}\" fo:line-height=\"1pt\" fo:padding=\"0mm\" fo:border-top=\"{} solid #{}\" fo:border-bottom=\"none\" fo:border-left=\"none\" fo:border-right=\"none\" fo:keep-with-next=\"always\"",
                    pt(ga),
                    pt(dr),
                    pt(*epaisseur),
                    parure::hexa(couleur.unwrap_or_default())
                ));
                s += &format!("<text:p text:style-name=\"{st}\"/>");
                continue
            }
            let mut c = String::new();
            for (k, p) in g.iter().enumerate() {
                c += &match p {
                    Piece::Ligne { t: x_, a, .. } => {
                        let e = echappe(x_, &mut true);
                        if m.est_travaillee() { self.allure(lettres(a, f), &e) } else { e }
                    }
                    Piece::Dessin { d, couleur, .. } => self.dessin(f, d, *couleur),
                    Piece::Filet { .. } => continue
                };
                if k + 1 == g.len() { continue }
                c += "<text:line-break/>";
                // L'écart est une ligne vide à sa taille : le titre reste d'un seul tenant dans la table des matières.
                if p.apres() > 0.0 {
                    let props = format!(
                        "<style:text-properties fo:font-size=\"{}\"/>",
                        pt(aspect::corps_vide(p.apres(), &a))
                    );
                    c += &self.allure(props, "<text:line-break/>")
                }
            }
            let propre = if m.est_travaillee() {
                format!("{marges} fo:text-align=\"{}\"", cote(g[0].aligne()))
            } else {
                String::new()
            };
            if Some(i) == tenu {
                let st = self.auto(st, pg, &format!("{sa}{propre}"));
                let c = format!("<text:bookmark text:name=\"{}\"/>{c}", t.ancre);
                s += &if t.niveau == 0 {
                    format!("<text:p text:style-name=\"{st}\">{c}</text:p>")
                } else {
                    format!("<text:h text:style-name=\"{st}\" text:outline-level=\"{}\">{c}</text:h>", t.niveau)
                }
            } else {
                let st = self.auto("Standard", pg, &format!(
                    "{sa}{propre} fo:keep-with-next=\"always\" fo:line-height=\"{:.0}%\"",
                    a.interligne * 100.0
                ));
                s += &format!("<text:p text:style-name=\"{st}\">{c}</text:p>")
            }
        }
        s
    }
    fn spans(&mut self, v: &[Span], dans_note: bool) -> String {
        let mut s = String::new(); let mut blanc = true;
        for p in v { match p {
            Span::Saut => { s += "<text:line-break/>"; blanc = true }
            Span::Commentaire(n, true) => {
                let (t, d) = &self.commentaires[n - 1];
                s += &format!(
                    "<office:annotation office:name=\"commentaire{n}\"><dc:creator>{}</dc:creator><dc:date>{}</dc:date>{}</office:annotation>",
                    x(self.auteur),
                    quand(*d),
                    t.split('\n').map(|l| format!("<text:p>{}</text:p>", echappe(l, &mut true))).collect::<String>()
                )
            }
            Span::Commentaire(n, false) => s += &format!("<office:annotation-end office:name=\"commentaire{n}\"/>"),
            Span::Note(n, t) => {
                let c = self.spans(t, true);
                let (g, st) = if self.fin { ("endnote", "Endnote") } else { ("footnote", "Footnote") };
                s += &format!(
                    "<text:note text:id=\"note{n}\" text:note-class=\"{g}\"><text:note-citation>{n}</text:note-citation><text:note-body><text:p text:style-name=\"{st}\">{c}</text:p></text:note-body></text:note>"
                );
                blanc = false
            }
            Span::Texte { t, m, lien, langue: g } => {
                let mut r = echappe(t, &mut blanc);
                if *m != 0 || g.is_some() {
                    let k = (*m, g.clone());
                    let i = self.texte.iter()
                        .position(|y| *y == k)
                        .unwrap_or_else(|| { self.texte.push(k); self.texte.len() - 1 });
                    r = format!("<text:span text:style-name=\"T{}\">{r}</text:span>", i + 1)
                }
                s += &match lien.as_ref().filter(|_| !dans_note) {
                    Some(u) => format!(
                        "<text:a xlink:type=\"simple\" xlink:href=\"{}\" text:style-name=\"Internet_20_link\" text:visited-style-name=\"Internet_20_link\">{r}</text:a>",
                        x(u)
                    ),
                    None => r
                }
            }
        } } s
    }
    /// Style sans nom : un style nommé, plus un saut de page ou un retrait supprimé.
    fn auto(&mut self, parent: &str, page: &str, props: &str) -> String { self.auto_avec(parent, page, props, "") }
    fn auto_avec(&mut self, parent: &str, page: &str, props: &str, dedans: &str) -> String {
        let parent = id(parent);
        if page.is_empty() && props.is_empty() && dedans.is_empty() { return parent }
        let c = format!(
            "style:family=\"paragraph\" style:parent-style-name=\"{parent}\"{page}><style:paragraph-properties{props}{}",
            if dedans.is_empty() { "/>".into() } else { format!(">{dedans}</style:paragraph-properties>") }
        );
        let i = self.para.iter().position(|y| *y == c).unwrap_or_else(|| { self.para.push(c); self.para.len() - 1 });
        format!("P{}", i + 1)
    }
}
fn cote(a: Aligne) -> &'static str {
    match a {
        Aligne::Gauche => "start",
        Aligne::Centre => "center",
        Aligne::Droite => "end",
        Aligne::Justifie => "justify"
    }
}
fn props(a: &Aspect, f: &Format) -> String {
    let al = cote(a.aligne);
    format!(
        "<style:paragraph-properties fo:margin-left=\"{}\" fo:margin-right=\"{}\" fo:text-indent=\"{}\" style:auto-text-indent=\"false\" fo:margin-top=\"{}\" fo:margin-bottom=\"{}\" {} fo:text-align=\"{al}\" fo:widows=\"2\" fo:orphans=\"2\" fo:keep-with-next=\"{}\" style:contextual-spacing=\"{}\"/>{}",
        mm(a.gauche),
        mm(a.droite),
        mm(a.alinea),
        pt(a.avant),
        pt(a.apres),
        match aspect::plancher(a, f) {
            Some(h) => format!("style:line-height-at-least=\"{}\"", pt(h)),
            None => format!("fo:line-height=\"{:.0}%\"", a.interligne * 100.0)
        },
        if a.solidaire { "always" } else { "auto" },
        a.groupe && (a.avant > 0.0 || a.apres > 0.0),
        lettres(a, f)
    )
}
fn lettres(a: &Aspect, f: &Format) -> String {
    let p = x(&aspect::polices(f, a.police)[0]);
    format!(
        "<style:text-properties style:font-name=\"{p}\" fo:font-size=\"{}\" fo:font-weight=\"{}\" fo:font-style=\"{}\"{}{}{} fo:hyphenate=\"{}\"/>",
        pt(a.taille),
        if a.gras { "bold" } else { "normal" },
        if a.italique { "italic" } else { "normal" },
        if a.petites { " fo:font-variant=\"small-caps\"" } else { "" },
        a.couleur.map_or(String::new(), |c| format!(" fo:color=\"#{}\"", parure::hexa(c))),
        if a.ecart == 0.0 {
            String::new()
        } else {
            format!(" fo:letter-spacing=\"{}\"", pt(a.taille * a.ecart / 100.0))
        },
        f.texte.cesure && a.aligne == Aligne::Justifie
    )
}
fn polices(f: &Format) -> String {
    let v: BTreeSet<String> = aspect::toutes(f).into_iter()
        .map(|p| aspect::polices(f, p)[0].clone())
        .collect();
    format!("<office:font-face-decls>{}</office:font-face-decls>", v.iter().map(|p| format!(
        "<style:font-face style:name=\"{0}\" svg:font-family=\"&apos;{0}&apos;\"/>",
        x(p)
    )).collect::<String>())
}
/// Une page maîtresse : bandes, folios, et la page qui la suit.
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
struct Page { /// Page de titre, ou liminaire sans numéro.
    nue: bool, lim: bool, /// Début de chapitre sans en-tête.
    ouverture: bool, /// Toujours à droite.
    belle: bool, /// Toujours à gauche : une planche, en face de ce qui suit.
    gauche: bool }
impl Page {
    fn suite(self) -> Page { Page { ouverture: false, belle: false, gauche: false, ..self } }
    fn nom(self) -> String {
        let b = match (self.nue, self.lim) { (true, _) => "Sans folio", (_, true) => "Liminaires", _ => "Standard" };
        if self.gauche { return format!("{b}, à gauche") }
        match (self.ouverture, self.belle) {
            (false, false) => b.into(),
            (true, false) => format!("{b}, ouverture"),
            (false, true) => format!("{b}, à droite"),
            (true, true) => format!("{b}, ouverture à droite")
        }
    }
}
fn pages(l: &Livre, vues: &[Page]) -> (String, String) {
    let f = &l.format;
    let (e, g) = (&f.entetes, &f.page);
    let vide: [String; 3] = Default::default();
    let paires = g.vis_a_vis && e.tete_paire.iter().chain(&e.pied_paire).any(|x| !x.is_empty());
    let mut toutes: Vec<Page> = vec![Page { nue: false, lim: false, ouverture: false, belle: false, gauche: false }];
    for v in vues { for p in [*v, v.suite()] { if !toutes.contains(&p) { toutes.push(p) } } }
    // Le titre courant est un champ : il suit les titres de ce rang ou au-dessus.
    let rang = l.parties.iter().filter(|p| p.saut != Saut::Aucun).filter_map(|p| p.blocs.iter().find_map(
        |b| if let Bloc::Titre(t) = b { Some(t.niveau) } else { None }
    )).max().unwrap_or(1).max(1);
    let bande = |v: &[String; 3],
    st: &str| -> String {
        let hautes = e.bande(st == "Header").casse == Casse::Majuscules;
        let un = |t: &str| -> String {
            variables::entete(t, &l.faits).into_iter().map(|m| match m {
                Morceau::Texte(t) => echappe(&if hautes { t.to_uppercase() } else { t }, &mut false),
                Morceau::Page => "<text:page-number text:select-page=\"current\">1</text:page-number>".into(),
                Morceau::Pages => "<text:page-count>1</text:page-count>".into(),
                Morceau::Chapitre => format!("<text:chapter text:display=\"name\" text:outline-level=\"{rang}\"/>")
            }).collect()
        };
        format!(
            "<text:p text:style-name=\"{st}\">{}<text:tab/>{}<text:tab/>{}</text:p>",
            un(&v[0]),
            un(&v[1]),
            un(&v[2])
        )
    };
    let (tete, pied) = (e.places(true, false), e.places(false, false));
    let (tete_g, pied_g) = (e.places(true, paires), e.places(false, paires));
    let (mut plans, mut maitres) = (String::new(), String::new());
    for (i, p) in toutes.iter().enumerate() {
        let (t, tp) = if p.nue || p.lim || p.ouverture && e.debut_sans_tete {
            (&vide, &vide)
        } else {
            (&tete, &tete_g)
        };
        let (d, dp) = if p.nue || p.ouverture && e.debut_sans_pied { (&vide, &vide) } else { (&pied, &pied_g) };
        let plein = |a: &[String; 3],
        b: &[String; 3]| a.iter().chain(b).any(|x| !x.is_empty());
        let (ht, hd) = (plein(t, tp), plein(d, dp));
        // La bande prend la moitié de la marge : le texte garde la même place avec ou sans elle.
        let part = |marge: f32, b: &Bande| if b.distance == 0.0 {
            marge * 0.5
        } else {
            (b.distance + b.taille * aspect::SIMPLE * 25.4 / 72.0).min(marge)
        };
        let (h_tete, h_pied) = (part(g.haut, &e.bande(true)), part(g.bas, &e.bande(false)));
        let genre = |oui: bool,
        n: &str,
        h: f32,
        cote: &str| if oui {
            format!(
                "<style:{n}-style><style:header-footer-properties svg:height=\"{}\" fo:min-height=\"{}\" fo:margin-{cote}=\"0mm\" style:dynamic-spacing=\"false\"/></style:{n}-style>",
                mm(h),
                mm(h)
            )
        } else {
            format!("<style:{n}-style/>")
        };
        plans += &format!("<style:page-layout style:name=\"pm{i}\"{}><style:page-layout-properties fo:page-width=\"{}\" fo:page-height=\"{}\" style:print-orientation=\"{}\" fo:margin-top=\"{}\" fo:margin-bottom=\"{}\" fo:margin-left=\"{}\" fo:margin-right=\"{}\" style:num-format=\"{}\" style:writing-mode=\"lr-tb\" style:footnote-max-height=\"0mm\"><style:footnote-sep style:width=\"0.18mm\" style:distance-before-sep=\"2mm\" style:distance-after-sep=\"2mm\" style:line-style=\"solid\" style:adjustment=\"left\" style:rel-width=\"25%\" style:color=\"#000000\"/></style:page-layout-properties>{}{}</style:page-layout>",
            if p.belle {
                " style:page-usage=\"right\""
            } else if p.gauche {
                " style:page-usage=\"left\""
            } else if g.vis_a_vis {
                " style:page-usage=\"mirrored\""
            } else {
                ""
            },
            mm(g.largeur),
            mm(g.hauteur),
            if g.largeur > g.hauteur { "landscape" } else { "portrait" },
            mm(if ht { g.haut - h_tete } else { g.haut }),
            mm(if hd { g.bas - h_pied } else { g.bas }),
            mm(g.interieur),
            mm(g.exterieur),
            if p.lim && e.liminaires == Folios::Romain { "i" } else { "1" },
            genre(ht, "header", h_tete, "bottom"),
            genre(hd, "footer", h_pied, "top"));
        let suite = p.suite();
        let n = p.nom();
        let mut b = String::new();
        if ht {
            b += &format!("<style:header>{}</style:header>", bande(t, "Header"));
            if g.vis_a_vis && t != tp {
                b += &format!("<style:header-left>{}</style:header-left>", bande(tp, "Header"))
            }
        }
        if hd {
            b += &format!("<style:footer>{}</style:footer>", bande(d, "Footer"));
            if g.vis_a_vis && d != dp {
                b += &format!("<style:footer-left>{}</style:footer-left>", bande(dp, "Footer"))
            }
        }
        maitres += &format!(
            "<style:master-page style:name=\"{}\" style:display-name=\"{}\" style:page-layout-name=\"pm{i}\"{}>{b}</style:master-page>",
            id(&n),
            x(&n),
            if suite == *p { String::new() } else { format!(" style:next-style-name=\"{}\"", id(&suite.nom())) }
        );
        if i == 0 {
            maitres += &format!(
                "<style:master-page style:name=\"Endnote\" style:page-layout-name=\"pm0\">{b}</style:master-page>"
            )
        }
    } (plans, maitres)
}
fn styles(l: &Livre, vues: &[Page]) -> String {
    let f = &l.format;
    let n = aspect::para(f, "corps", None);
    let large = f.page.largeur - f.page.interieur - f.page.exterieur;
    let mut s = format!(
        "<style:default-style style:family=\"paragraph\"><style:paragraph-properties style:tab-stop-distance=\"12.5mm\"/><style:text-properties style:font-name=\"{}\" fo:font-size=\"{}\" {}/></style:default-style><style:style style:name=\"Standard\" style:family=\"paragraph\" style:class=\"text\"/>",
        x(&aspect::polices(f, aspect::Police::Texte)[0]),
        pt(n.taille),
        langues(&l.meta.langue)
    );
    let mut p = |nom: &str,
    sur: &str,
    a: &Aspect,
    attr: &str,
    tabs: &str| {
        let c = props(a, f);
        s += &format!(
            "<style:style style:name=\"{}\" style:display-name=\"{}\" style:family=\"paragraph\" style:parent-style-name=\"{}\"{attr}>{}</style:style>",
            id(nom),
            x(nom),
            id(sur),
            if tabs.is_empty() {
                c
            } else {
                c.replacen("/>", &format!("><style:tab-stops>{tabs}</style:tab-stops></style:paragraph-properties>"), 1)
            }
        )
    };
    for st in aspect::tous(f) {
        let (nom, sur) = style_odt(f, st);
        let a = if st == "separateur" { aspect::coupure(f) } else { aspect::para(f, st, None) };
        p(&nom, sur, &a, "", "");
        if st == "appel" { p("Endnote", "Standard", &a, "", "") }
    }
    for (i, (m, (nom, sur))) in f.mises_en_page.iter().zip(styles_titres(f)).enumerate() {
        p(
            &nom,
            &sur,
            &aspect::titre(f, m),
            &if m.niveau > 0 {
                format!(" style:next-style-name=\"Text_20_body\" style:default-outline-level=\"{}\"", m.niveau)
            } else {
                String::new()
            },
            ""
        );
        if m.corps != AspectCorps::default() {
            p(&format!("Corps {i}, {}", m.nom), "Text body", &aspect::para(f, "corps", Some(m)), "", "")
        }
    }
    for k in 1..=6u8 {
        p(
            &format!("Contents {k}"),
            "Standard",
            &Aspect { gauche: (k - 1) as f32 * 5.0, gras: k == 1 && f.table.gras, ..aspect::para(f, "table", None) },
            "",
            &format!(
                "<style:tab-stop style:position=\"{}\" style:type=\"right\" style:leader-style=\"dotted\" style:leader-text=\".\"/>",
                mm(large - (k - 1) as f32 * 5.0)
            )
        )
    }
    let tabs = format!(
        "<style:tab-stop style:position=\"{}\" style:type=\"center\"/><style:tab-stop style:position=\"{}\" style:type=\"right\"/>",
        mm(large / 2.0),
        mm(large)
    );
    for (nom, haut) in [("Header", true), ("Footer", false)] {
        let b = f.entetes.bande(haut);
        // Le pied se pose sous le blanc qui le sépare du texte.
        let avant = if haut { 0.0 } else if b.distance > 0.0 { b.distance } else { f.page.bas * 0.2 } * 72.0 / 25.4;
        p(nom, "Standard", &Aspect { avant, ..aspect::bande(f, haut) }, "", &tabs)
    }
    for (nom, haut) in [("Header", true), ("Footer", false)] {
        if !f.entetes.bande(haut).filet { continue }
        const P: &str = "<style:paragraph-properties";
        let d = s.find(&format!("style:name=\"{nom}\"")).unwrap_or(0);
        if let Some(i) = s[d..].find(P).map(|i| d + i + P.len()) {
            let cote = if haut { "bottom" } else { "top" };
            s.insert_str(i, &format!(" fo:border-{cote}=\"0.4pt solid #000000\" fo:padding-{cote}=\"3pt\""))
        }
    }
    for (nom, c) in [
        ("Index Link", ""),
        ("Footnote Symbol", " style:text-position=\"super 58%\""),
        ("Endnote Symbol", " style:text-position=\"super 58%\""),
        ("Footnote anchor", " style:text-position=\"super 58%\""),
        ("Endnote anchor", " style:text-position=\"super 58%\""),
        (
            "Internet link",
            " style:text-underline-style=\"solid\" style:text-underline-width=\"auto\" style:text-underline-color=\"font-color\""
        )
    ] {
        s += &format!(
            "<style:style style:name=\"{}\" style:display-name=\"{nom}\" style:family=\"text\"><style:text-properties{c}/></style:style>",
            id(nom)
        )
    }
    s += "<text:outline-style style:name=\"Outline\">";
    for k in 1..=10 { s += &format!("<text:outline-level-style text:level=\"{k}\" style:num-format=\"\"/>") }
    s += "</text:outline-style>";
    s += "<text:notes-configuration text:note-class=\"footnote\" text:citation-style-name=\"Footnote_20_Symbol\" text:citation-body-style-name=\"Footnote_20_anchor\" style:num-suffix=\" \" style:num-format=\"1\" text:start-value=\"0\" text:footnotes-position=\"page\" text:start-numbering-at=\"document\"/><text:notes-configuration text:note-class=\"endnote\" text:citation-style-name=\"Endnote_20_Symbol\" text:citation-body-style-name=\"Endnote_20_anchor\" text:master-page-name=\"Endnote\" style:num-suffix=\" \" style:num-format=\"1\" text:start-value=\"0\"/>";
    let (plans, maitres) = pages(l, vues);
    format!(
        "{TETE}<office:document-styles {NS}>{}<office:styles>{s}</office:styles><office:automatic-styles>{plans}</office:automatic-styles><office:master-styles>{maitres}</office:master-styles></office:document-styles>",
        polices(f)
    )
}
pub fn rendre(l: &Livre) -> Res<Vec<u8>> {
    let f = &l.format;
    let e = &f.entetes;
    let auteur = if l.meta.auteur.is_empty() { "Catulla" } else { l.meta.auteur.as_str() };
    let mut w = W { fin: l.notes != PlaceNotes::Page, auteur, commentaires: &l.commentaires, ..Default::default() };
    let titres = styles_titres(f);
    let folios = if l.parties.iter().any(|p| p.blocs.contains(&Bloc::Table)) { super::pdf::folios(l) } else { HashMap::new() };
    let (mut doc, mut vues, mut avant, mut corps_vu, mut sections) = (String::new(), vec![], None::<Page>, false, 0);
    for (i, p) in l.parties.iter().enumerate() {
        let lim = p.zone == Zone::Liminaire;
        let nue = p.page_de_titre || p.est_planche() || lim && e.liminaires == Folios::Sans;
        let g = Page {
            nue,
            lim: lim && !nue,
            ouverture: !nue && !lim && (
                e.debut_sans_tete && e.tete.iter().chain(&e.tete_paire).any(|x| !x.is_empty())
                    || e.debut_sans_pied && e.pied.iter().chain(&e.pied_paire).any(|x| !x.is_empty())
            ),
            belle: p.saut == Saut::Belle,
            gauche: f.page.vis_a_vis && p.est_planche()
        };
        // Un simple saut de page tant que la page maîtresse reste la même.
        let reprise = !lim && !corps_vu && e.liminaires != Folios::Suite && i > 0; if !lim { corps_vu = true }
        let (mut page, mut saut) = if i > 0 && avant == Some(g) && !g.ouverture && !g.belle && !g.gauche && !reprise {
            (String::new(), " fo:break-before=\"page\"".to_string())
        } else {
            if !vues.contains(&g) { vues.push(g) }
            (format!(" style:master-page-name=\"{}\"", id(&g.nom())), if reprise {
                " style:page-number=\"1\"".into()
            } else {
                " style:page-number=\"auto\"".into()
            })
        };
        avant = Some(g.suite());
        let mut c = String::new();
        for b in &p.blocs { let (pg, sa) = (std::mem::take(&mut page), std::mem::take(&mut saut)); match b {
            Bloc::Image(q) => {
                const PAGE: &str = " fo:break-before=\"page\"";
                let entiere = q.taille == Taille::Page;
                let x = w.figure(l, q, &pg, if entiere && !c.is_empty() { PAGE } else { &sa });
                if x.is_empty() { (page, saut) = (pg, sa); continue }
                c += &x;
                // Une page entière : ce qui suit reprend sur la page d'après.
                if entiere { saut = PAGE.into() }
            }
            Bloc::Titre(t) => {
                let st = titres.get(t.mep).map_or("Standard", |s| s.0.as_str()); let (mut pg, mut sa) = (pg, sa);
                // Le blanc de tête est un paragraphe vide de hauteur exacte, comme dans le DOCX.
                if t.blancs > 0 {
                    let st = w.auto("Standard", &pg, &format!(
                        "{sa} fo:line-height=\"{}\" fo:keep-with-next=\"always\"",
                        pt(t.blancs as f32 * aspect::ligne(f))
                    ));
                    c += &format!("<text:p text:style-name=\"{st}\"/>");
                    pg.clear();
                    sa.clear()
                }
                let o = w.ouverture(l, t, st, &pg, &sa);
                if o.is_empty() { (page, saut) = (pg, sa); continue }
                c += &o
            }
            Bloc::Para(q) => {
                let Para { style, mep, spans, nu, .. } = q;
                let m = l.mep(*mep);
                let st = match m {
                    Some(m) if *style == "corps"
                        && m.corps != AspectCorps::default() => format!("Corps {mep}, {}", m.nom),
                    _ => style_odt(f, style).0
                };
                let nu = if *nu { " fo:text-indent=\"0mm\" style:auto-text-indent=\"false\"" } else { "" };
                let lettrine = initiale(spans).filter(|_| q.lettrine > 0).map_or(String::new(), |i| format!(
                    "<style:drop-cap style:lines=\"{}\" style:length=\"{}\" style:distance=\"0.5mm\"/>",
                    q.lettrine,
                    i.0.chars().count()
                ));
                let st = w.auto_avec(&st, &pg, &format!("{sa}{nu}"), &lettrine);
                let t = w.spans(spans, false);
                c += &format!("<text:p text:style-name=\"{st}\">{t}</text:p>")
            }
            Bloc::Separateur(Signe::Blanc) => {
                let h = if f.coupure.espace == Coupure::default().espace {
                    String::new()
                } else {
                    format!(" fo:line-height=\"{}\"", pt(aspect::vide(f).max(1.0)))
                };
                let st = w.auto("Text body", &pg, &format!("{sa}{h}"));
                c += &format!("<text:p text:style-name=\"{st}\"/>")
            }
            Bloc::Separateur(t) => {
                let st = w.auto("Séparateur", &pg, &sa);
                let d = if let Signe::Dessin { nom, .. } = t { aspect::dessin_coupure(f, nom) } else { None };
                let x = d.map_or_else(|| echappe(t.texte(), &mut true), |d| w.dessin(f, &d, None));
                c += &format!("<text:p text:style-name=\"{st}\">{x}</text:p>")
            }
            Bloc::Table => {
                // Le titre reste hors de la table : LibreOffice la refait sans perdre le saut de page.
                let st = w.auto("Contents Heading", &pg, &format!(
                    "{sa} fo:text-align=\"center\" fo:margin-bottom=\"12pt\""
                ));
                let v: Vec<&Titre> = l.titres().collect();
                c += &format!(
                    "<text:p text:style-name=\"{st}\"><text:span text:style-name=\"T0\">{}</text:span></text:p><text:table-of-content text:name=\"Table des matières\" text:protected=\"false\"><text:table-of-content-source text:outline-level=\"{}\">",
                    x(&f.table.titre),
                    f.table.niveaux
                );
                for k in 1..=6 {
                    c += &format!(
                        "<text:table-of-content-entry-template text:outline-level=\"{k}\" text:style-name=\"Contents_20_{k}\"><text:index-entry-link-start text:style-name=\"Index_20_Link\"/><text:index-entry-text/><text:index-entry-tab-stop style:type=\"right\" style:leader-char=\".\"/><text:index-entry-page-number/><text:index-entry-link-end/></text:table-of-content-entry-template>"
                    )
                }
                c += "</text:table-of-content-source><text:index-body>";
                for t in v {
                    c += &format!(
                        "<text:p text:style-name=\"Contents_20_{}\"><text:a xlink:type=\"simple\" xlink:href=\"#{}\" text:style-name=\"Index_20_Link\" text:visited-style-name=\"Index_20_Link\">{}<text:tab/>{}</text:a></text:p>",
                        t.niveau,
                        t.ancre,
                        echappe(&t.ligne(), &mut true),
                        folios.get(&t.ancre).map_or("", |s| s)
                    )
                }
                c += "</text:index-body></text:table-of-content>"
            }
        } }
        // Notes de fin de chapitre : chaque chapitre est une section, qui garde les siennes.
        if l.notes == PlaceNotes::Chapitre && c.contains("<text:note ") {
            sections += 1;
            c = format!(
                "<text:section text:style-name=\"Chapitre\" text:name=\"Chapitre {sections}\">{c}</text:section>"
            )
        }
        doc += &c;
    }
    let mut a = String::from(
        "<style:style style:name=\"T0\" style:family=\"text\"><style:text-properties fo:font-weight=\"bold\"/></style:style>"
    );
    for (i, c) in w.para.iter().enumerate() {
        a += &format!("<style:style style:name=\"P{}\" {c}</style:style>", i + 1)
    }
    for (i, c) in w.allures.iter().enumerate() {
        a += &format!("<style:style style:name=\"L{i}\" style:family=\"text\">{c}</style:style>")
    }
    for (i, (m, g)) in w.texte.iter().enumerate() {
        let mut t = String::new();
        for (b, s) in [
            (ITALIQUE, "fo:font-style=\"italic\""),
            (GRAS, "fo:font-weight=\"bold\""),
            (
                SOULIGNE,
                "style:text-underline-style=\"solid\" style:text-underline-width=\"auto\" style:text-underline-color=\"font-color\""
            ),
            (BARRE, "style:text-line-through-style=\"solid\" style:text-line-through-type=\"single\""),
            (EXPOSANT, "style:text-position=\"super 58%\""),
            (INDICE, "style:text-position=\"sub 58%\""),
            (CAPITALES, "fo:font-variant=\"small-caps\""),
            (CODE, "style:font-name=\"Courier New\"")
        ] {
            if m & b != 0 { t += &format!(" {s}") }
        }
        if let Some(g) = g { t += &format!(" {}", langues(g)) }
        a += &format!(
            "<style:style style:name=\"T{}\" style:family=\"text\"><style:text-properties{t}/></style:style>",
            i + 1
        )
    }
    if l.figures().next().is_some() {
        for (n, b) in [("Cadre", "none"), ("Cadre_20_filet", "0.5pt solid #000000")] {
            a += &format!(
                "<style:style style:name=\"{n}\" style:family=\"graphic\"><style:graphic-properties style:vertical-pos=\"top\" style:vertical-rel=\"baseline\" fo:border=\"{b}\" fo:padding=\"0mm\" fo:margin=\"0mm\"/></style:style>"
            )
        }
    }
    if sections > 0 {
        a += "<style:style style:name=\"Chapitre\" style:family=\"section\"><style:section-properties style:editable=\"false\"><style:columns fo:column-count=\"1\" fo:column-gap=\"0mm\"/><text:notes-configuration text:note-class=\"endnote\"/></style:section-properties></style:style>"
    }
    let contenu = format!(
        "{TETE}<office:document-content {NS}>{}<office:automatic-styles>{a}</office:automatic-styles><office:body><office:text>{doc}</office:text></office:body></office:document-content>",
        polices(f)
    );
    let m = &l.meta;
    let q = quand(crate::modele::maintenant());
    let meta = format!(
        "{TETE}<office:document-meta {NS}><office:meta><meta:generator>Catulla</meta:generator><dc:title>{}</dc:title><dc:subject>{}</dc:subject><dc:description>{}</dc:description><meta:initial-creator>{aut}</meta:initial-creator><dc:creator>{aut}</dc:creator><meta:creation-date>{q}</meta:creation-date><dc:date>{q}</dc:date><dc:language>{}</dc:language>{}</office:meta></office:document-meta>",
        x(&m.titre),
        x(&m.sous_titre),
        x(&m.description),
        langue(&m.langue),
        m.sujets.iter().map(|s| format!("<meta:keyword>{}</meta:keyword>", x(s))).collect::<String>(),
        aut = x(&m.auteur)
    );
    let reglages = format!(
        "{TETE}<office:document-settings {OOO} {NS}><office:settings><config:config-item-set config:name=\"ooo:configuration-settings\">{}</config:config-item-set></office:settings></office:document-settings>",
        [
            ("AddParaTableSpacing", false),
            ("AddParaTableSpacingAtStart", true),
            ("AddParaSpacingToTableCells", true),
            ("UseFormerLineSpacing", false),
            ("UseFormerObjectPositioning", false),
            ("ConsiderTextWrapOnObjPos", false)
        ].map(|(n, v)| format!("<config:config-item config:name=\"{n}\" config:type=\"boolean\">{v}</config:config-item>")).concat()
    );
    let mut z = ZipWriter::new(Cursor::new(Vec::new()));
    let (nu, serre) = (
        SimpleFileOptions::default().compression_method(CompressionMethod::Stored),
        SimpleFileOptions::default().compression_method(CompressionMethod::Deflated)
    );
    const MIME: &str = "application/vnd.oasis.opendocument.text";
    z.start_file("mimetype", nu)?;
    z.write_all(MIME.as_bytes())?;
    let mut manifeste = format!(
        "{TETE}<manifest:manifest xmlns:manifest=\"urn:oasis:names:tc:opendocument:xmlns:manifest:1.0\" manifest:version=\"1.3\"><manifest:file-entry manifest:full-path=\"/\" manifest:version=\"1.3\" manifest:media-type=\"{MIME}\"/>"
    );
    for (n, c) in [
        ("content.xml", contenu),
        ("styles.xml", styles(l, &vues)),
        ("meta.xml", meta),
        ("settings.xml", reglages)
    ] {
        z.start_file(n, serre)?;
        z.write_all(c.as_bytes())?;
        manifeste += &format!("<manifest:file-entry manifest:full-path=\"{n}\" manifest:media-type=\"text/xml\"/>")
    }
    for (i, (_, ext, o)) in w.images.iter().enumerate() {
        z.start_file(format!("Pictures/image{i}.{ext}"), serre)?;
        z.write_all(o)?;
        manifeste += &format!(
            "<manifest:file-entry manifest:full-path=\"Pictures/image{i}.{ext}\" manifest:media-type=\"image/{}\"/>",
            if *ext == "png" { "png" } else { "jpeg" }
        )
    }
    z.start_file("META-INF/manifest.xml", serre)?;
    z.write_all(format!("{manifeste}</manifest:manifest>").as_bytes())?;
    Ok(z.finish()?.into_inner())
}
