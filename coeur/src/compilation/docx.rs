//! DOCX : styles nommés, vraies notes, sections, en-têtes et folios. Écrit pour Word et LibreOffice.
use super::{
    aspect::{self, Aspect, Piece},
    epub::{langue, x},
    format::*,
    livre::*,
    parure::{self, Dessin},
    variables::{self, Morceau}
};
use crate::erreur::Res;
use std::{borrow::Cow, collections::HashMap, io::{Cursor, Write}};
use zip::{write::SimpleFileOptions, CompressionMethod, ZipWriter};
const NS: &str = r#"xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships""#;
fn tw(pt: f32) -> i32 { (pt * 20.0).round() as i32 } fn mm(m: f32) -> i32 { tw(m * 72.0 / 25.4) }
/// Identifiant de style Word et nom connu de Word, pour que le document reste maniable une fois ouvert.
fn id_style(s: &str) -> (&str, &str) {
    match s {
        "corps" => ("Corps", "Body Text"),
        "titre" => ("Intertitre", "Intertitre"),
        "soustitre" => ("Intertitre2", "Intertitre 2"),
        "citation" => ("Citation", "Quote"),
        "epigraphe" => ("Epigraphe", "Épigraphe"),
        "vers" => ("Vers", "Vers"),
        "centre" => ("Centre", "Centré"),
        "code" => ("Code", "HTML Preformatted"),
        "separateur" => ("Separateur", "Séparateur"),
        "metadonnee" => ("Metadonnees", "Métadonnées"),
        "synopsis" => ("Synopsis", "Synopsis"),
        "legende" => ("Legende", "caption"),
        "notes" => ("NotesDocument", "Notes de document"),
        "appel" => ("Notedebasdepage", "footnote text"),
        "pt-titre" => ("Titre", "Title"),
        "pt-soustitre" => ("SousTitre", "Subtitle"),
        "pt-serie" => ("Serie", "Série"),
        "pt-tome" => ("Tome", "Tome"),
        "pt-auteur" => ("Auteur", "Auteur"),
        "pt-auteur-haut" => ("AuteurEnTete", "Auteur en tête"),
        "pt-bas" => ("BasDeTitre", "Bas de page de titre"),
        "pt-haut" => ("Coordonnees", "Coordonnées"),
        "pt-compte" => ("Longueur", "Longueur"),
        _ => ("Table", "Table des matières")
    }
}
/// Le même, styles du projet compris : ils gardent leur nom dans Word, et se rattachent au style dont ils partent.
fn style_word(f: &Format, s: &str) -> (String, String, String) {
    match aspect::style_du_livre(f, s).filter(|x| x.id != x.base) {
        Some(x) => {
            let pris = |n: &str| aspect::STYLES.iter().any(|s| id_style(s.0).1.eq_ignore_ascii_case(n));
            (
                format!("P{}", x.id.replace('-', "")),
                if pris(&x.nom) { format!("{} (projet)", x.nom) } else { x.nom.clone() },
                id_style(x.base).0.into()
            )
        }
        None => { let (i, n) = id_style(s); (i.into(), n.into(), "Normal".into()) }
    }
}
struct P { ppr: String, corps: String }
struct W<'a> { notes: Vec<(usize, String)>, liens: Vec<String>, fin: bool, /// Nom, extension et octets des images.
    images: Vec<(String, &'a str, Cow<'a, [u8]>)>, /// Combien d'images sont posées : chacune a son numéro.
    poses: usize }
impl<'a> W<'a> {
    /// Un dessin dans la ligne. Word ne lit pas nos tracés : ils deviennent des images.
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
        self.poser(i, d.taille(), "Ornement", "", false)
    }
    /// L'image `i`, dans la ligne, en points.
    fn poser(&mut self, i: usize, (l, h): (f32, f32), nom: &str, desc: &str, filet: bool) -> String {
        self.poses += 1;
        let (l, h) = ((l * 12_700.0) as i64, (h * 12_700.0) as i64);
        let trait_ = if filet {
            "<a:ln w=\"6350\"><a:solidFill><a:srgbClr val=\"000000\"/></a:solidFill></a:ln>"
        } else {
            ""
        };
        format!(
            "<w:r><w:drawing><wp:inline xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\" distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\"><wp:extent cx=\"{l}\" cy=\"{h}\"/><wp:docPr id=\"{0}\" name=\"{nom} {0}\" descr=\"{1}\"/><a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"{0}\" name=\"{nom} {0}\"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"image{i}\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"{l}\" cy=\"{h}\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom>{trait_}</pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>",
            self.poses,
            x(desc)
        )
    }
    /// Une image du texte, puis sa légende.
    fn figure(&mut self, l: &'a Livre, q: &Figure, avant: &str) -> Vec<P> {
        let f = &l.format;
        let Some(o) = l.images.get(&q.cle) else { return vec![] };
        let i = self.images.iter().position(|x| x.0 == q.cle).unwrap_or_else(|| {
            self.images.push((q.cle.clone(), &o.ext, Cow::Borrowed(&o.octets)));
            self.images.len() - 1
        });
        let a = aspect::para(f, "legende", None);
        let (page, seule) = (q.taille == Taille::Page, q.legende.is_empty());
        let espace = if page { 0.0 } else { a.apres };
        let c = self.poser(i, aspect::image(f, q), "Image", &q.decrite(), f.illustrations.filet);
        let mut v = vec![P {
            ppr: format!(
                "<w:pStyle w:val=\"Normal\"/>{}{avant}<w:suppressAutoHyphens/><w:spacing w:before=\"{}\" w:after=\"{}\" w:line=\"240\" w:lineRule=\"auto\"/><w:jc w:val=\"center\"/>",
                if seule { "" } else { "<w:keepNext/>" },
                tw(espace),
                if seule { tw(espace) } else { 0 }
            ),
            corps: c
        }];
        if !seule {
            let c = self.spans(&q.legende, false);
            v.push(P { ppr: "<w:pStyle w:val=\"Legende\"/>".into(), corps: c })
        }
        v
    }
    /// Une ouverture : un paragraphe par suite de morceaux alignés pareil. Celui du titre porte le rang et le signet.
    fn ouverture(&mut self, l: &Livre, t: &Titre, st: &str, avant: &str, signet: usize) -> Vec<P> {
        let f = &l.format;
        let vide = MiseEnPage::default();
        let m = l.mep(t.mep).unwrap_or(&vide);
        let a = aspect::titre(f, m);
        let (v, tenu) = aspect::paragraphes(f, m, t);
        let n = v.len();
        v.into_iter().enumerate().map(|(i, g)| {
            let saut = if i == 0 { avant } else { "" };
            let espaces = (
                tw(if i == 0 { a.avant } else { 0.0 }),
                tw(if i + 1 == n { a.apres } else { g.last().map_or(0.0, |p| p.apres()) })
            );
            if let Piece::Filet { longueur, epaisseur, aligne, couleur, .. } = &g[0] {
                let reste = tw(aspect::justification(f) - longueur).max(0);
                let (ga, dr) = match aligne {
                    Aligne::Centre => (reste / 2, reste / 2),
                    Aligne::Droite => (reste, 0),
                    _ => (0, reste)
                };
                return P {
                    ppr: format!(
                        "<w:pStyle w:val=\"Normal\"/><w:keepNext/>{saut}<w:pBdr><w:top w:val=\"single\" w:sz=\"{}\" w:space=\"0\" w:color=\"{}\"/></w:pBdr><w:spacing w:before=\"{}\" w:after=\"{}\" w:line=\"20\" w:lineRule=\"exact\"/><w:ind w:left=\"{ga}\" w:right=\"{dr}\"/>",
                        (epaisseur * 8.0).round().max(2.0),
                        couleur.map_or("auto".into(), parure::hexa),
                        espaces.0,
                        espaces.1
                    ),
                    corps: String::new()
                }
            }
            let mut c = String::new();
            for (k, p) in g.iter().enumerate() {
                let (r, x_) = match p {
                    Piece::Ligne { role, t: x_, a } => {
                        // Word inverse le gras, l'italique et les petites capitales que deux styles demandent à la fois : ils se disent ici, une fois pour toutes.
                        let oui = |b: bool| if b { 1 } else { 0 };
                        let r = if m.est_travaillee() { format!(
                            "<w:rPr><w:rStyle w:val=\"{}\"/><w:b w:val=\"{}\"/><w:i w:val=\"{}\"/><w:smallCaps w:val=\"{}\"/></w:rPr>",
                            id_role(t.mep, *role),
                            oui(a.gras),
                            oui(a.italique),
                            oui(a.petites)
                        ) } else { String::new() };
                        let x_ = format!("<w:r>{r}<w:t xml:space=\"preserve\">{}</w:t></w:r>", x(x_));
                        (r, x_)
                    }
                    Piece::Dessin { d, couleur, .. } => (String::new(), self.dessin(f, d, *couleur)),
                    Piece::Filet { .. } => continue
                };
                c += &x_;
                if k + 1 == g.len() { continue }
                c += &format!("<w:r>{r}<w:br/></w:r>");
                // Un titre reste un seul paragraphe, sans quoi Word n'en mettrait qu'un bout dans sa table : l'écart est une ligne vide à sa taille.
                if p.apres() > 0.0 {
                    let s = (aspect::corps_vide(p.apres(), &a) * 2.0).round() as i32;
                    c += &format!("<w:r><w:rPr><w:sz w:val=\"{s}\"/><w:szCs w:val=\"{s}\"/></w:rPr><w:br/></w:r>")
                }
            }
            let al = jc(g[0].aligne());
            let espaces = format!("<w:spacing w:before=\"{}\" w:after=\"{}\"", espaces.0, espaces.1);
            if Some(i) == tenu {
                let propre = if m.est_travaillee() {
                    format!("{espaces}/><w:jc w:val=\"{al}\"/>")
                } else {
                    String::new()
                };
                P {
                    ppr: format!("<w:pStyle w:val=\"{st}\"/>{saut}{propre}"),
                    corps: format!(
                        "<w:bookmarkStart w:id=\"{signet}\" w:name=\"{}\"/>{c}<w:bookmarkEnd w:id=\"{signet}\"/>",
                        t.ancre
                    )
                }
            } else {
                P {
                    ppr: format!(
                        "<w:pStyle w:val=\"Normal\"/><w:keepNext/>{saut}{espaces} w:line=\"{}\" w:lineRule=\"auto\"/><w:jc w:val=\"{al}\"/>",
                        (a.interligne * 240.0).round() as i32
                    ),
                    corps: c
                }
            }
        }).collect()
    }
    /// La lettrine de Word : un paragraphe d'une lettre, dans un cadre que le texte contourne.
    fn lettrine(l: &Livre, q: &Para, i: &str, m: u16, avant: &str) -> P {
        let f = &l.format;
        let a = aspect::para(f, "corps", l.mep(q.mep));
        let (n, ligne, cap) = (
            q.lettrine as f32,
            a.taille * a.interligne * aspect::SIMPLE,
            super::polices::mesures(f).0
        );
        let taille = ((n - 1.0) * ligne + cap * a.taille) / cap;
        P {
            ppr: format!(
                "<w:pStyle w:val=\"Corps\"/><w:keepNext/>{avant}<w:framePr w:dropCap=\"drop\" w:lines=\"{}\" w:hSpace=\"57\" w:wrap=\"around\" w:vAnchor=\"text\" w:hAnchor=\"text\"/><w:spacing w:before=\"0\" w:after=\"0\" w:line=\"{}\" w:lineRule=\"exact\"/><w:ind w:firstLine=\"0\"/><w:jc w:val=\"left\"/><w:textAlignment w:val=\"baseline\"/>",
                q.lettrine,
                tw(n * ligne)
            ),
            corps: {
                let (o, i) = ouvrant(i);
                let bas = -taille * 0.18;
                let un = |t: &str, taille: f32, haut: f32| if t.is_empty() { String::new() } else { format!(
                    "<w:r><w:rPr>{}{}<w:position w:val=\"{}\"/><w:sz w:val=\"{3}\"/><w:szCs w:val=\"{3}\"/></w:rPr><w:t xml:space=\"preserve\">{4}</w:t></w:r>",
                    if m & GRAS != 0 { "<w:b/>" } else { "" },
                    if m & ITALIQUE != 0 { "<w:i/>" } else { "" },
                    haut.round() as i32,
                    (taille * 2.0).round() as i32,
                    x(t)
                ) };
                un(o, a.taille, bas + (n - 1.0) * ligne * 2.0) + &un(i, taille, bas)
            }
        }
    }
    fn rpr(m: u16, langue_: Option<&str>, style: &str) -> String {
        let mut s = String::new();
        if !style.is_empty() {
            s += &format!("<w:rStyle w:val=\"{style}\"/>")
        } else if m & CODE != 0 {
            s += "<w:rStyle w:val=\"CodeCar\"/>"
        }
        for (b, t) in [
            (GRAS, "<w:b/>"),
            (ITALIQUE, "<w:i/>"),
            (CAPITALES, "<w:smallCaps/>"),
            (BARRE, "<w:strike/>"),
            (SOULIGNE, "<w:u w:val=\"single\"/>"),
            (EXPOSANT, "<w:vertAlign w:val=\"superscript\"/>"),
            (INDICE, "<w:vertAlign w:val=\"subscript\"/>")
        ] {
            if m & b != 0 { s += t }
        }
        if let Some(g) = langue_ { s += &format!("<w:lang w:val=\"{}\"/>", langue(g)) }
        if s.is_empty() { s } else { format!("<w:rPr>{s}</w:rPr>") }
    }
    fn spans(&mut self, v: &[Span], dans_note: bool) -> String {
        let mut s = String::new();
        for p in v { match p {
            Span::Saut => s += "<w:r><w:br/></w:r>",
            Span::Commentaire(n, true) => s += &format!("<w:commentRangeStart w:id=\"{n}\"/>"),
            Span::Commentaire(n, false) => s += &format!(
                "<w:commentRangeEnd w:id=\"{n}\"/><w:r><w:rPr><w:rStyle w:val=\"Marquedecommentaire\"/></w:rPr><w:commentReference w:id=\"{n}\"/></w:r>"
            ),
            Span::Note(n, t) => {
                let c = self.spans(t, true);
                self.notes.push((*n, c));
                let (g, st) = if self.fin {
                    ("endnote", "Appeldenotedefin")
                } else {
                    ("footnote", "Appelnotedebasdep")
                };
                s += &format!("<w:r><w:rPr><w:rStyle w:val=\"{st}\"/></w:rPr><w:{g}Reference w:id=\"{n}\"/></w:r>")
            }
            Span::Texte { t, m, lien, langue: g } => {
                // Un lien dans une note demanderait ses propres relations : l'adresse reste lisible dans le texte.
                let vif = lien.as_ref().filter(|_| !dans_note);
                let r = Self::rpr(*m, g.as_deref(), if vif.is_some() { "Lienhypertexte" } else { "" });
                let r = t.split('\t').map(|k| if k.is_empty() {
                    String::new()
                } else {
                    format!("<w:r>{r}<w:t xml:space=\"preserve\">{}</w:t></w:r>", x(k))
                }).collect::<Vec<_>>().join("<w:r><w:tab/></w:r>");
                s += &if let Some(u) = vif {
                    self.liens.push(u.clone());
                    format!("<w:hyperlink r:id=\"lien{}\">{r}</w:hyperlink>", self.liens.len())
                } else {
                    r
                }
            }
        } } s
    }
}
fn jc(a: Aligne) -> &'static str {
    match a {
        Aligne::Gauche => "left",
        Aligne::Centre => "center",
        Aligne::Droite => "right",
        Aligne::Justifie => "both"
    }
}
/// Style de caractères d'une ligne de l'ouverture.
fn id_role(mep: usize, r: Role) -> String {
    format!("Ouverture{mep}{}", match r { Role::Numero => "Numero", Role::Titre => "Titre", Role::Suite => "Suite" })
}
fn ppr(a: &Aspect, f: &Format) -> String {
    let jc = jc(a.aligne);
    format!(
        "{}<w:widowControl/>{}<w:spacing w:before=\"{}\" w:after=\"{}\" {}/><w:ind w:left=\"{}\" w:right=\"{}\" w:firstLine=\"{}\"/>{}<w:jc w:val=\"{jc}\"/>",
        if a.solidaire { "<w:keepNext/>" } else { "" },
        if f.texte.cesure && a.aligne == Aligne::Justifie { "" } else { "<w:suppressAutoHyphens/>" },
        tw(a.avant),
        tw(a.apres),
        match aspect::plancher(a, f) {
            Some(h) => format!("w:line=\"{}\" w:lineRule=\"atLeast\"", tw(h)),
            None => format!("w:line=\"{}\" w:lineRule=\"auto\"", (a.interligne * 240.0).round() as i32)
        },
        mm(a.gauche),
        mm(a.droite),
        mm(a.alinea),
        if a.groupe && (a.avant > 0.0 || a.apres > 0.0) { "<w:contextualSpacing/>" } else { "" }
    )
}
fn rpr(a: &Aspect, f: &Format) -> String {
    let p = x(&aspect::polices(f, a.police)[0]);
    let s = (a.taille * 2.0).round() as i32;
    format!(
        "<w:rFonts w:ascii=\"{p}\" w:hAnsi=\"{p}\" w:cs=\"{p}\" w:eastAsia=\"{p}\"/>{}{}{}{}{}<w:sz w:val=\"{s}\"/><w:szCs w:val=\"{s}\"/>",
        if a.gras { "<w:b/>" } else { "<w:b w:val=\"0\"/>" },
        if a.italique { "<w:i/>" } else { "<w:i w:val=\"0\"/>" },
        if a.petites { "<w:smallCaps/>" } else { "" },
        a.couleur.map_or(String::new(), |c| format!("<w:color w:val=\"{}\"/>", parure::hexa(c))),
        if a.ecart == 0.0 {
            String::new()
        } else {
            format!("<w:spacing w:val=\"{}\"/>", tw(a.taille * a.ecart / 100.0))
        }
    )
}
/// Style Word de chaque mise en page : « heading N » pour la première de ce rang, dérivé pour les suivantes.
fn styles_titres(f: &Format) -> Vec<(String, String, Option<String>)> {
    let mut pris: HashMap<u8, String> = HashMap::new();
    f.mises_en_page.iter().enumerate().map(|(i, m)| {
        if m.niveau == 0 {
            (format!("TitreLibre{i}"), format!("{} (titre)", m.nom), None)
        } else if let Some(p) = pris.get(&m.niveau) {
            (format!("Titre{}m{i}", m.niveau), format!("{} (titre)", m.nom), Some(p.clone()))
        } else {
            let id = format!("Titre{}", m.niveau);
            pris.insert(m.niveau, id.clone());
            (id, format!("heading {}", m.niveau), None)
        }
    }).collect()
}
fn styles(l: &Livre) -> String {
    let f = &l.format;
    let n = aspect::para(f, "corps", None);
    let g = langue(&l.meta.langue);
    let g = match g.as_str() { "fr" => "fr-FR".into(), "en" => "en-US".into(), _ => g };
    let mut s = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:styles {NS}><w:docDefaults><w:rPrDefault><w:rPr>{}<w:lang w:val=\"{g}\"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/><w:qFormat/></w:style><w:style w:type=\"character\" w:default=\"1\" w:styleId=\"Policepardefaut\"><w:name w:val=\"Default Paragraph Font\"/></w:style>",
        rpr(&n, f)
    );
    let mut p = |id: &str,
    nom: &str,
    sur: &str,
    a: &Aspect,
    plus: &str| s += &format!(
        "<w:style w:type=\"paragraph\" w:styleId=\"{id}\"><w:name w:val=\"{}\"/><w:basedOn w:val=\"{sur}\"/><w:qFormat/><w:pPr>{}{plus}</w:pPr><w:rPr>{}</w:rPr></w:style>",
        x(nom),
        ppr(a, f),
        rpr(a, f)
    );
    for st in aspect::tous(f) {
        let (id, nom, sur) = style_word(f, st);
        let a = if st == "separateur" { aspect::coupure(f) } else { aspect::para(f, st, None) };
        p(&id, &nom, &sur, &a, "")
    }
    for (i, (m, (id, nom, sur))) in f.mises_en_page.iter().zip(styles_titres(f)).enumerate() {
        p(
            &id,
            &nom,
            sur.as_deref().unwrap_or("Normal"),
            &aspect::titre(f, m),
            &if m.niveau > 0 { format!("<w:outlineLvl w:val=\"{}\"/>", m.niveau - 1) } else { String::new() }
        );
        if m.corps != AspectCorps::default() {
            p(
                &format!("Corps{i}"),
                &format!("Corps, {}", m.nom),
                "Corps",
                &aspect::para(f, "corps", Some(m)),
                ""
            )
        }
    }
    for k in 1..=6u8 {
        let a = Aspect { gauche: (k - 1) as f32 * 5.0, ..aspect::para(f, "table", None) };
        let a = Aspect { gras: a.gras || k == 1 && f.table.gras, ..a };
        p(&format!("TM{k}"), &format!("toc {k}"), "Normal", &a, "")
    }
    for (id, nom, haut) in [("Entete", "header", true), ("Pieddepage", "footer", false)] {
        p(id, nom, "Normal", &aspect::bande(f, haut), "")
    }
    for (i, m) in f.mises_en_page.iter().enumerate().filter(|x| x.1.est_travaillee()) {
        for (r, n) in [(Role::Numero, "numéro"), (Role::Titre, "titre"), (Role::Suite, "suite")] {
            s += &format!(
                "<w:style w:type=\"character\" w:styleId=\"{}\"><w:name w:val=\"{}\"/><w:rPr>{}</w:rPr></w:style>",
                id_role(i, r),
                x(&format!("{}, {n}", m.nom)),
                rpr(&aspect::ligne_titre(f, m, r), f)
            )
        }
    }
    s + "<w:style w:type=\"character\" w:styleId=\"Appelnotedebasdep\"><w:name w:val=\"footnote reference\"/><w:rPr><w:vertAlign w:val=\"superscript\"/></w:rPr></w:style><w:style w:type=\"character\" w:styleId=\"Appeldenotedefin\"><w:name w:val=\"endnote reference\"/><w:rPr><w:vertAlign w:val=\"superscript\"/></w:rPr></w:style><w:style w:type=\"character\" w:styleId=\"Lienhypertexte\"><w:name w:val=\"Hyperlink\"/><w:rPr><w:u w:val=\"single\"/></w:rPr></w:style><w:style w:type=\"character\" w:styleId=\"Marquedecommentaire\"><w:name w:val=\"annotation reference\"/><w:rPr><w:sz w:val=\"16\"/></w:rPr></w:style><w:style w:type=\"paragraph\" w:styleId=\"Commentaire\"><w:name w:val=\"annotation text\"/><w:basedOn w:val=\"Normal\"/><w:rPr><w:sz w:val=\"20\"/></w:rPr></w:style><w:style w:type=\"character\" w:styleId=\"CodeCar\"><w:name w:val=\"HTML Code\"/><w:rPr><w:rFonts w:ascii=\"Courier New\" w:hAnsi=\"Courier New\" w:cs=\"Courier New\"/></w:rPr></w:style></w:styles>"
}
fn champ(code: &str, cache: &str) -> String {
    format!(
        "<w:r><w:fldChar w:fldCharType=\"begin\"/></w:r><w:r><w:instrText xml:space=\"preserve\"> {code} </w:instrText></w:r><w:r><w:fldChar w:fldCharType=\"separate\"/></w:r><w:r><w:t>{cache}</w:t></w:r><w:r><w:fldChar w:fldCharType=\"end\"/></w:r>"
    )
}
fn bande(l: &Livre, v: &[String; 3], titre: &str, tete: bool) -> String {
    let f = &l.format;
    let large = mm(f.page.largeur - f.page.interieur - f.page.exterieur);
    let allure = f.entetes.bande(tete);
    let k = |t: &str| if allure.casse == Casse::Majuscules { t.to_uppercase() } else { t.to_string() };
    let un = |t: &str| -> String {
        variables::entete(t, &l.faits).into_iter().map(|m| match m {
            Morceau::Texte(t) => format!("<w:r><w:t xml:space=\"preserve\">{}</w:t></w:r>", x(&k(&t))),
            Morceau::Page => champ("PAGE", "1"),
            Morceau::Pages => champ("NUMPAGES", "1"),
            Morceau::Chapitre => format!("<w:r><w:t xml:space=\"preserve\">{}</w:t></w:r>", x(&k(titre)))
        }).collect()
    };
    let (b, st) = if tete { ("hdr", "Entete") } else { ("ftr", "Pieddepage") };
    let vide = v.iter().all(|x| x.is_empty());
    format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:{b} {NS}><w:p><w:pPr><w:pStyle w:val=\"{st}\"/>{}<w:tabs><w:tab w:val=\"center\" w:pos=\"{}\"/><w:tab w:val=\"right\" w:pos=\"{large}\"/></w:tabs></w:pPr>{}</w:p></w:{b}>",
        if allure.filet && !vide {
            let b = if tete { "bottom" } else { "top" };
            format!("<w:pBdr><w:{b} w:val=\"single\" w:sz=\"4\" w:space=\"3\" w:color=\"auto\"/></w:pBdr>")
        } else {
            String::new()
        },
        large / 2,
        if vide {
            String::new()
        } else {
            format!("{}<w:r><w:tab/></w:r>{}<w:r><w:tab/></w:r>{}", un(&v[0]), un(&v[1]), un(&v[2]))
        }
    )
}
pub fn rendre(l: &Livre) -> Res<Vec<u8>> {
    let f = &l.format;
    let e = &f.entetes;
    let pg = &f.page;
    let mut w = W { notes: vec![], liens: vec![], fin: l.notes != PlaceNotes::Page, images: vec![], poses: 0 };
    let titres = styles_titres(f);
    let paires = pg.vis_a_vis && e.tete_paire.iter().chain(&e.pied_paire).any(|x| !x.is_empty());
    let courant = e.tete.iter()
        .chain(&e.pied)
        .chain(&e.tete_paire)
        .chain(&e.pied_paire)
        .any(|t| t.contains("{chapitre}"));
    // Une section par saut de page seulement si la maquette l'exige ; sinon un manuscrit reste d'un seul tenant.
    let decoupe = e.debut_sans_tete
        || e.debut_sans_pied
        || courant
        || l.notes == PlaceNotes::Chapitre
        || l.parties.iter().any(|p| p.saut == Saut::Belle);
    let folios = if l.parties.iter().any(|p| p.blocs.contains(&Bloc::Table)) { super::pdf::folios(l) } else { HashMap::new() };
    let mut bandes: Vec<(String, bool)> = vec![];
    let mut doc = String::new();
    let mut paras: Vec<P> = vec![];
    let mut signets = 0;
    let mut corps_vu = false;
    for (i, p) in l.parties.iter().enumerate() {
        let suivante = l.parties.get(i + 1);
        let coupe = suivante.is_none_or(
            |s| coupe_entre(p, s, decoupe)
        );
        let nouvelle = i > 0 && !doc.is_empty() && paras.is_empty();
        let saut = i > 0 && !nouvelle; let mut attend_saut = saut;
        for b in &p.blocs { let avant = if attend_saut { "<w:pageBreakBefore/>" } else { "" };
            match b {
                Bloc::Titre(t) => {
                    let st = titres.get(t.mep).map_or("Normal", |s| s.0.as_str());
                    // Le blanc de tête est un paragraphe vide de hauteur exacte : LibreOffice ignore l'espace avant en haut de page.
                    let avant = if t.blancs > 0 {
                        paras.push(P {
                            ppr: format!(
                                "<w:pStyle w:val=\"Normal\"/><w:keepNext/>{avant}<w:spacing w:before=\"0\" w:after=\"0\" w:line=\"{}\" w:lineRule=\"exact\"/>",
                                tw(t.blancs as f32 * aspect::ligne(f))
                            ),
                            corps: String::new()
                        });
                        ""
                    } else {
                        avant
                    };
                    signets += 1;
                    paras.append(&mut w.ouverture(l, t, st, avant, signets))
                }
                Bloc::Para(q) => {
                    let Para { style, mep, spans, nu, .. } = q;
                    let m = l.mep(*mep);
                    let st = if *style == "corps"
                        && m.is_some_and(|m| m.corps != AspectCorps::default()) { format!("Corps{mep}") } else { style_word(f, style).0 };
                    let nu = if *nu { "<w:ind w:firstLine=\"0\"/>" } else { "" };
                    let (mut avant, mut reste) = (avant, None);
                    if let Some((i, m, r)) = initiale(spans).filter(|_| q.lettrine > 0) {
                        paras.push(W::lettrine(l, q, &i, m, avant));
                        (avant, reste) = ("", Some(r))
                    }
                    let c = w.spans(reste.as_ref().unwrap_or(spans), false);
                    paras.push(P { ppr: format!("<w:pStyle w:val=\"{st}\"/>{avant}{nu}"), corps: c })
                }
                Bloc::Separateur(Signe::Blanc) => paras.push(P {
                    ppr: format!(
                        "<w:pStyle w:val=\"Corps\"/>{avant}{}",
                        if f.coupure.espace == Coupure::default().espace {
                            String::new()
                        } else {
                            format!(
                                "<w:spacing w:before=\"0\" w:after=\"0\" w:line=\"{}\" w:lineRule=\"exact\"/>",
                                tw(aspect::vide(f).max(1.0))
                            )
                        }
                    ),
                    corps: String::new()
                }),
                Bloc::Separateur(t) => {
                    let d = if let Signe::Dessin { nom, .. } = t { aspect::dessin_coupure(f, nom) } else { None };
                    paras.push(P {
                        ppr: format!("<w:pStyle w:val=\"Separateur\"/>{avant}"),
                        corps: match d {
                            Some(d) => w.dessin(f, &d, None),
                            None => format!("<w:r><w:t xml:space=\"preserve\">{}</w:t></w:r>", x(t.texte()))
                        }
                    })
                }
                Bloc::Image(q) => {
                    let page = q.taille == Taille::Page;
                    let v = w.figure(l, q, if page && !paras.is_empty() { "<w:pageBreakBefore/>" } else { avant });
                    // Une page entière : ce qui suit reprend sur la page d'après.
                    if v.is_empty() { continue }
                    paras.extend(v);
                    attend_saut = page;
                    continue
                }
                Bloc::Table => {
                    let g = mm(pg.largeur - pg.interieur - pg.exterieur);
                    paras.push(P {
                        ppr: format!(
                            "<w:pStyle w:val=\"Table\"/>{avant}<w:spacing w:after=\"240\"/><w:jc w:val=\"center\"/>"
                        ),
                        corps: format!(
                            "<w:r><w:rPr><w:b/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r>",
                            x(&f.table.titre)
                        )
                    });
                    let v: Vec<&Titre> = l.titres().collect(); let n = v.len();
                    for (k, t) in v.into_iter().enumerate() {
                        let debut = if k == 0 {
                            format!(
                                "<w:r><w:fldChar w:fldCharType=\"begin\" w:dirty=\"true\"/></w:r><w:r><w:instrText xml:space=\"preserve\"> TOC \\o \"1-{}\" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType=\"separate\"/></w:r>",
                                f.table.niveaux
                            )
                        } else {
                            String::new()
                        };
                        let fin = if k + 1 == n { "<w:r><w:fldChar w:fldCharType=\"end\"/></w:r>" } else { "" };
                        paras.push(P {
                            ppr: format!(
                                "<w:pStyle w:val=\"TM{}\"/><w:tabs><w:tab w:val=\"right\" w:leader=\"dot\" w:pos=\"{g}\"/></w:tabs>",
                                t.niveau
                            ),
                            corps: format!(
                                "{debut}<w:hyperlink w:anchor=\"{0}\"><w:r><w:t xml:space=\"preserve\">{1}</w:t></w:r><w:r><w:tab/></w:r>{2}</w:hyperlink>{fin}",
                                t.ancre,
                                x(&t.ligne()),
                                champ(&format!("PAGEREF {} \\h", t.ancre), folios.get(&t.ancre).map_or("", |s| s))
                            )
                        })
                    }
                }
            } attend_saut = false }
        if coupe {
            let lim = p.zone == Zone::Liminaire;
            let sans = p.page_de_titre || p.est_planche() || (lim && e.liminaires == Folios::Sans);
            let vide: [String; 3] = Default::default();
            let mut refs = String::new();
            let mut r = |tete: bool,
            genre: &str,
            v: &[String; 3]| {
                let c = bande(l, v, &p.titre, tete);
                let k = bandes.iter()
                    .position(|x| x.0 == c)
                    .unwrap_or_else(|| { bandes.push((c, tete)); bandes.len() - 1 });
                refs += &format!(
                    "<w:{}Reference w:type=\"{genre}\" r:id=\"bande{k}\"/>",
                    if tete { "header" } else { "footer" }
                )
            };
            let (tete, pied) = (e.places(true, false), e.places(false, false));
            let (tete_g, pied_g) = (e.places(true, true), e.places(false, true));
            let (t, d) = (if sans || lim { &vide } else { &tete }, if sans { &vide } else { &pied });
            r(true, "default", t);
            r(false, "default", d);
            if paires {
                r(true, "even", if sans || lim { &vide } else { &tete_g });
                r(false, "even", if sans { &vide } else { &pied_g })
            }
            let sans_tete = (e.debut_sans_tete || e.debut_sans_pied) && !sans;
            if sans_tete {
                r(true, "first", if e.debut_sans_tete { &vide } else { t });
                r(false, "first", if e.debut_sans_pied { &vide } else { d })
            }
            let num = if lim && e.liminaires == Folios::Romain {
                "<w:pgNumType w:fmt=\"lowerRoman\"/>"
            } else if p.zone != Zone::Liminaire && !corps_vu && e.liminaires != Folios::Suite {
                "<w:pgNumType w:start=\"1\"/>"
            } else {
                ""
            };
            if !lim { corps_vu = true }
            // Le type d'une section dit comment ELLE commence : celui de la première partie qu'elle contient.
            let premier = l.parties[..=i].iter()
                .rposition(|_| true)
                .map(|_| { let mut k = i; while k > 0 && !coupe_avant(l, k, decoupe) { k -= 1 } k })
                .unwrap_or(i);
            let sect = format!(
                "<w:sectPr>{refs}{}<w:type w:val=\"{}\"/><w:pgSz w:w=\"{}\" w:h=\"{}\"{}/><w:pgMar w:top=\"{}\" w:right=\"{}\" w:bottom=\"{}\" w:left=\"{}\" w:header=\"{}\" w:footer=\"{}\" w:gutter=\"0\"/>{num}{}</w:sectPr>",
                if l.notes == PlaceNotes::Chapitre {
                    "<w:endnotePr><w:numFmt w:val=\"decimal\"/></w:endnotePr>"
                } else {
                    ""
                },
                if l.parties[premier].saut == Saut::Belle {
                    "oddPage"
                } else if pg.vis_a_vis && l.parties[premier].est_planche() {
                    "evenPage"
                } else {
                    "nextPage"
                },
                mm(pg.largeur),
                mm(pg.hauteur),
                if pg.largeur > pg.hauteur { " w:orient=\"landscape\"" } else { "" },
                mm(pg.haut),
                mm(pg.exterieur),
                mm(pg.bas),
                mm(pg.interieur),
                bord(pg.haut, &e.bande(true)),
                bord(pg.bas, &e.bande(false)),
                if sans_tete { "<w:titlePg/>" } else { "" }
            );
            let dernier = suivante.is_none();
            if paras.is_empty() { paras.push(P { ppr: String::new(), corps: String::new() }) }
            if !dernier { paras.last_mut().unwrap().ppr += &sect }
            for q in paras.drain(..) { doc += &format!("<w:p><w:pPr>{}</w:pPr>{}</w:p>", q.ppr, q.corps) }
            if dernier { doc += &sect }
        }
    }
    let doc = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:document {NS}><w:body>{doc}</w:body></w:document>"
    );
    let (g, nom, st, ap) = if w.fin {
        ("endnote", "endnotes", "Notedebasdepage", "Appeldenotedefin")
    } else {
        ("footnote", "footnotes", "Notedebasdepage", "Appelnotedebasdep")
    };
    let mut notes = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:{nom} {NS}><w:{g} w:type=\"separator\" w:id=\"-1\"><w:p><w:r><w:separator/></w:r></w:p></w:{g}><w:{g} w:type=\"continuationSeparator\" w:id=\"0\"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:{g}>"
    );
    for (n, t) in &w.notes {
        notes += &format!(
            "<w:{g} w:id=\"{n}\"><w:p><w:pPr><w:pStyle w:val=\"{st}\"/></w:pPr><w:r><w:rPr><w:rStyle w:val=\"{ap}\"/></w:rPr><w:{g}Ref/></w:r><w:r><w:t xml:space=\"preserve\"> </w:t></w:r>{t}</w:p></w:{g}>"
        )
    }
    notes += &format!("</w:{nom}>");
    let reglages = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:settings {NS}>{}{}{}<w:defaultTabStop w:val=\"709\"/><w:{g}Pr>{}<w:numFmt w:val=\"decimal\"/><w:{g} w:id=\"-1\"/><w:{g} w:id=\"0\"/></w:{g}Pr><w:compat><w:compatSetting w:name=\"compatibilityMode\" w:uri=\"http://schemas.microsoft.com/office/word\" w:val=\"15\"/></w:compat></w:settings>",
        if pg.vis_a_vis { "<w:mirrorMargins/>" } else { "" },
        if f.texte.cesure { "<w:autoHyphenation/>" } else { "" },
        if paires { "<w:evenAndOddHeaders/>" } else { "" },
        if w.fin {
            if l.notes == PlaceNotes::Chapitre { "<w:pos w:val=\"sectEnd\"/>" } else { "<w:pos w:val=\"docEnd\"/>" }
        } else {
            "<w:pos w:val=\"pageBottom\"/>"
        }
    );
    const REL: &str = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const CT: &str = "application/vnd.openxmlformats-officedocument.wordprocessingml";
    let mut rels = format!(
        "<Relationship Id=\"st\" Type=\"{REL}/styles\" Target=\"styles.xml\"/><Relationship Id=\"rg\" Type=\"{REL}/settings\" Target=\"settings.xml\"/><Relationship Id=\"nt\" Type=\"{REL}/{nom}\" Target=\"{nom}.xml\"/>"
    );
    let mut types = format!(
        "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"{CT}.document.main+xml\"/><Override PartName=\"/word/styles.xml\" ContentType=\"{CT}.styles+xml\"/><Override PartName=\"/word/settings.xml\" ContentType=\"{CT}.settings+xml\"/><Override PartName=\"/word/{nom}.xml\" ContentType=\"{CT}.{nom}+xml\"/><Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/>"
    );
    for (i, u) in w.liens.iter().enumerate() {
        rels += &format!(
            "<Relationship Id=\"lien{}\" Type=\"{REL}/hyperlink\" Target=\"{}\" TargetMode=\"External\"/>",
            i + 1,
            x(u)
        )
    }
    for (i, (_, ext, _)) in w.images.iter().enumerate() {
        rels += &format!("<Relationship Id=\"image{i}\" Type=\"{REL}/image\" Target=\"media/image{i}.{ext}\"/>")
    }
    for ext in ["png", "jpg"] {
        if w.images.iter().any(|x| x.1 == ext) {
            types += &format!(
                "<Default Extension=\"{ext}\" ContentType=\"image/{}\"/>",
                if ext == "png" { "png" } else { "jpeg" }
            )
        }
    }
    for (i, (_, t)) in bandes.iter().enumerate() {
        let g = if *t { "header" } else { "footer" };
        rels += &format!("<Relationship Id=\"bande{i}\" Type=\"{REL}/{g}\" Target=\"bande{i}.xml\"/>");
        types += &format!("<Override PartName=\"/word/bande{i}.xml\" ContentType=\"{CT}.{g}+xml\"/>")
    }
    let m = &l.meta;
    let s = crate::modele::maintenant() / 1000;
    let (a, mo, j) = variables::civile(s / 86_400);
    let quand = format!("{a:04}-{mo:02}-{j:02}T{:02}:{:02}:{:02}Z", s / 3600 % 24, s / 60 % 60, s % 60);
    let core = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<cp:coreProperties xmlns:cp=\"http://schemas.openxmlformats.org/package/2006/metadata/core-properties\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" xmlns:dcterms=\"http://purl.org/dc/terms/\" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"><dc:title>{}</dc:title><dc:subject>{}</dc:subject><dc:creator>{}</dc:creator><cp:keywords>{}</cp:keywords><dc:description>{}</dc:description><dc:language>{}</dc:language><dcterms:created xsi:type=\"dcterms:W3CDTF\">{quand}</dcterms:created><dcterms:modified xsi:type=\"dcterms:W3CDTF\">{quand}</dcterms:modified></cp:coreProperties>",
        x(&m.titre),
        x(&m.sous_titre),
        x(&m.auteur),
        x(&m.sujets.join(", ")),
        x(&m.description),
        langue(&m.langue)
    );
    let auteur = if m.auteur.is_empty() { "Catulla" } else { m.auteur.as_str() };
    let initiales: String = auteur.split([' ', '-']).filter_map(|p| p.chars().next()).take(4).collect();
    let comm: String = l.commentaires.iter().enumerate().map(|(i, (t, d))| {
        let s = d / 1000;
        let (a, mo, j) = variables::civile(s.div_euclid(86_400));
        let s = s.rem_euclid(86_400);
        format!(
            "<w:comment w:id=\"{}\" w:author=\"{}\" w:date=\"{a:04}-{mo:02}-{j:02}T{:02}:{:02}:{:02}Z\" w:initials=\"{}\">{}</w:comment>",
            i + 1,
            x(auteur),
            s / 3600,
            s / 60 % 60,
            s % 60,
            x(&initiales),
            t.split('\n').map(|p| format!(
                "<w:p><w:pPr><w:pStyle w:val=\"Commentaire\"/></w:pPr><w:r><w:t xml:space=\"preserve\">{}</w:t></w:r></w:p>",
                x(p)
            )).collect::<String>()
        )
    }).collect();
    if !comm.is_empty() {
        rels += &format!("<Relationship Id=\"cm\" Type=\"{REL}/comments\" Target=\"comments.xml\"/>");
        types += &format!("<Override PartName=\"/word/comments.xml\" ContentType=\"{CT}.comments+xml\"/>")
    }
    let mut z = ZipWriter::new(Cursor::new(Vec::new()));
    let o = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    for (i, (_, ext, c)) in w.images.iter().enumerate() {
        z.start_file(format!("word/media/image{i}.{ext}"), o)?;
        z.write_all(c)?
    }
    let mut mettre = |n: &str,
    c: &str| -> Res<()> { z.start_file(n, o)?; z.write_all(c.as_bytes())?; Ok(()) };
    const RELS: &str = "xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"";
    mettre("[Content_Types].xml", &format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">{types}</Types>"
    ))?;
    mettre("_rels/.rels", &format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Relationships {RELS}><Relationship Id=\"d\" Type=\"{REL}/officeDocument\" Target=\"word/document.xml\"/><Relationship Id=\"c\" Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\" Target=\"docProps/core.xml\"/></Relationships>"
    ))?;
    mettre("word/document.xml", &doc)?;
    mettre("word/_rels/document.xml.rels", &format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<Relationships {RELS}>{rels}</Relationships>"
    ))?;
    mettre("word/styles.xml", &styles(l))?;
    mettre("word/settings.xml", &reglages)?;
    mettre(&format!("word/{nom}.xml"), &notes)?;
    mettre("docProps/core.xml", &core)?;
    if !comm.is_empty() {
        mettre("word/comments.xml", &format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n<w:comments {NS}>{comm}</w:comments>"
        ))?
    }
    for (i, (c, _)) in bandes.iter().enumerate() { mettre(&format!("word/bande{i}.xml"), c)? }
    Ok(z.finish()?.into_inner())
}
/// Du bord de la feuille à une bande : la moitié de la marge, ou ce que laisse la distance demandée.
fn bord(marge: f32, b: &Bande) -> i32 {
    if b.distance == 0.0 { return mm(marge * 0.5) }
    (mm(marge - b.distance) - tw(b.taille * aspect::SIMPLE)).max(0)
}
/// La partie `k` ouvre-t-elle une section Word ?
fn coupe_avant(l: &Livre, k: usize, decoupe: bool) -> bool {
    coupe_entre(&l.parties[k - 1], &l.parties[k], decoupe)
}
fn coupe_entre(p: &Partie, s: &Partie, decoupe: bool) -> bool {
    decoupe
        || s.page_de_titre
        || p.page_de_titre
        || s.est_planche()
        || p.est_planche()
        || (s.zone == Zone::Corps) != (p.zone == Zone::Corps)
        && p.zone == Zone::Liminaire
}
