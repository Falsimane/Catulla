//! PDF : le livre est écrit en Typst, puis composé ici même. Aucun programme extérieur, aucun accès au réseau.
use super::{aspect::{self, Aspect, Police}, epub::langue, format::*, livre::*, variables::{self, Morceau}};
use crate::erreur::{err, Erreur, Res};
use std::{collections::HashMap, sync::OnceLock};
use typst::{
    diag::{FileError, FileResult, Severity},
    foundations::{Bytes, Datetime, Smart},
    syntax::{FileId, Source, VirtualPath},
    text::{Font, FontBook},
    utils::LazyHash,
    Library,
    World
};
pub use typst::layout::PagedDocument;
struct Fontes { livre: LazyHash<FontBook>, l: Vec<typst_kit::fonts::FontSlot> }
fn fontes() -> &'static Fontes {
    static F: OnceLock<Fontes> = OnceLock::new();
    F.get_or_init(|| {
        let f = typst_kit::fonts::FontSearcher::new().include_system_fonts(true).search();
        Fontes { livre: LazyHash::new(f.book), l: f.fonts }
    })
}
/// Prépare les polices à l'avance : leur recherche est la seule partie lente du premier aperçu.
pub fn prechauffer() { let _ = fontes(); }
struct Monde { bib: LazyHash<Library>, source: Source }
impl World for Monde {
    fn library(&self) -> &LazyHash<Library> { &self.bib }
    fn book(&self) -> &LazyHash<FontBook> { &fontes().livre }
    fn main(&self) -> FileId { self.source.id() }
    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.source.id() { Ok(self.source.clone()) } else { Err(FileError::AccessDenied) }
    }
    fn file(&self, _: FileId) -> FileResult<Bytes> { Err(FileError::AccessDenied) }
    fn font(&self, i: usize) -> Option<Font> { fontes().l.get(i)?.get() }
    fn today(&self, _: Option<i64>) -> Option<Datetime> {
        let (a, m, j) = variables::civile(crate::modele::maintenant() / 86_400_000);
        Datetime::from_ymd(a as i32, m as u8, j as u8)
    }
}
/// Caractères qui n'ont rien à montrer, et sur lesquels la composition s'arrête : sens d'écriture forcé, usage privé, non-caractères.
fn sans_dessin(c: char) -> bool {
    matches!(
        c,
        '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}' | '\u{e000}'..='\u{f8ff}' | '\u{fdd0}'..='\u{fdef}' | '\u{fff9}'..='\u{fffb}'
    )
        || c as u32 & 0xfffe == 0xfffe
}
/// Chaîne Typst : seul moyen par lequel du texte entre dans la source, donc rien n'y est jamais interprété.
pub(super) fn q(t: &str) -> String {
    let mut s = String::from("\"");
    for c in t.chars() {
        match c {
            '"' => s.push_str("\\\""),
            '\\' => s.push_str("\\\\"),
            '\n' => s.push_str("\\n"),
            '\t' => s.push_str("\\t"),
            c if c.is_control() || sans_dessin(c) => {}
            c => s.push(c)
        }
    }
    s.push('"');
    s
}
struct T { fin: bool, chapitre: bool, notes: Vec<(usize, String)> }
impl T {
    fn spans(&mut self, v: &[Span]) -> String {
        let mut s = String::from("{");
        for p in v { match p {
            Span::Commentaire(..) => {}
            Span::Saut => s += "linebreak();",
            Span::Note(n, t) => {
                let c = self.spans(t);
                if self.fin || self.chapitre {
                    s += &format!("super(\"{n}\");");
                    self.notes.push((*n, c))
                } else {
                    s += &format!("footnote({c});")
                }
            }
            Span::Texte { t, m, lien, langue: g } => {
                let mut h = if m & CAPITALES != 0 { format!("pcap({})", q(t)) } else { q(t) };
                for (b, f) in [
                    (CODE, "fixe"),
                    (INDICE, "sub"),
                    (EXPOSANT, "super"),
                    (BARRE, "strike"),
                    (SOULIGNE, "underline"),
                    (GRAS, "strong"),
                    (ITALIQUE, "emph")
                ] {
                    if m & b != 0 { h = format!("{f}({h})") }
                }
                if let Some(g) = g {
                    let c = langue(g);
                    h = format!("text(lang:{},{h})", q(c.split('-').next().unwrap()))
                }
                if let Some(u) = lien { h = format!("link({},{h})", q(u)) }
                s += &h;
                s.push(';')
            }
        } } s + "}"
    }
}
fn al(a: Aligne) -> &'static str {
    match a { Aligne::Gauche | Aligne::Justifie => "left", Aligne::Centre => "center", Aligne::Droite => "right" }
}
fn police(f: &Format, p: Police) -> String {
    format!("({},)", aspect::polices(f, p).iter().map(|x| q(x)).collect::<Vec<_>>().join(","))
}
/// Le folio se déduit de la page où commence le corps : un en-tête est composé avant que le compteur de Typst ne change.
const FOLIOS: &str = "#let folio-de(n)={let c=query(<corps>);let d=if c.len()>0{c.first().location().page()}else{0};let r=query(<romain>).len()>0;if d>0 and n>=d{str(n - d+1)}else if r{numbering(\"i\",n)}else{str(n)}}\n#let folio()=folio-de(here().page())";
/// Interlignage : chaque ligne occupe exactement un corps, le reste est le blanc entre deux lignes.
fn blanc(a: &Aspect) -> f32 { a.interligne * aspect::SIMPLE - 1.0 }
fn regles(f: &Format, a: &Aspect, alinea: bool) -> String {
    format!(
        "set text(font:{},size:{}pt,weight:{},style:{});set par(justify:{},leading:{:.4}em,spacing:{:.4}em+{:.2}pt,first-line-indent:(amount:{:.2}mm,all:true));set align({});",
        police(f, a.police),
        a.taille,
        if a.gras { "\"bold\"" } else { "\"regular\"" },
        if a.italique { "\"italic\"" } else { "\"normal\"" },
        a.aligne == Aligne::Justifie,
        blanc(a),
        blanc(a),
        if a.groupe { 0.0 } else { a.apres },
        if alinea { a.alinea } else { 0.0 },
        al(a.aligne)
    )
}
fn champ(t: &str, l: &Livre) -> String {
    let v: Vec<String> = variables::entete(t, &l.faits).into_iter().map(|m| match m {
        Morceau::Texte(t) => q(&t),
        Morceau::Page => "folio()".into(),
        Morceau::Pages => "folio-de(query(<f>).last().location().page())".into(),
        Morceau::Chapitre => "titre".into()
    }).collect();
    if v.is_empty() { "none".into() } else { format!("{{{}}}", v.join(";")) }
}
/// La source Typst du livre.
pub fn source(l: &Livre) -> String {
    let f = &l.format;
    let p = &f.page;
    let e = &f.entetes;
    let c = aspect::para(f, "corps", None);
    let g = langue(&l.meta.langue);
    let mut t = T { fin: l.notes == PlaceNotes::Fin, chapitre: l.notes == PlaceNotes::Chapitre, notes: vec![] };
    let trois = |v: &[String; 3]| format!("({},{},{})", champ(&v[0], l), champ(&v[1], l), champ(&v[2], l));
    let paires = |a: &[String; 3],
    b: &[String; 3]| if p.vis_a_vis && b.iter().any(|x| !x.is_empty()) { trois(b) } else { trois(a) };
    let mut s = format!("#set document(title:{},author:({}))\n", q(&l.meta.titre), l.meta.auteur.split(';')
            .map(str::trim)
            .filter(|a| !a.is_empty())
            .map(|a| q(a) + ",")
            .collect::<String>());
    s += &format!(
        "#set text(font:{},size:{}pt,lang:{},hyphenate:{},top-edge:0.75em,bottom-edge:-0.25em,overhang:false)\n",
        police(f, Police::Texte),
        f.texte.corps,
        q(g.split('-').next().unwrap()),
        f.texte.cesure
    );
    s += "#let pcap(t)={for m in t.matches(regex(\"\\p{Ll}+|[^\\p{Ll}]+\")){if m.text.contains(regex(\"\\p{Ll}\")){text(size:0.8em,upper(m.text))}else{m.text}}}\n";
    s += &format!("#let fixe(t)=text(font:{},size:0.9em,t)\n{}\n", police(f, Police::Fixe), FOLIOS);
    // Où l'on est : chaque partie pose une borne à son début et à sa fin. Une page entre deux bornes est blanche.
    s += &format!("#let bande(haut)=context{{let n=here().page();let s=query(<d>).filter(m=>m.location().page()<=n);if s.len()==0{{return}};let d=s.last();let i=d.value.at(0);let z=d.value.at(1);let titre=d.value.at(2);let f=query(<f>).filter(m=>m.value==i);if f.len()>0 and f.first().location().page() < n {{return}};if z==\"nue\"{{return}};let ouvre=d.location().page()==n;if haut and ouvre and {}{{return}};let liminaire=z==\"lim\";if liminaire and {}{{return}};if liminaire and haut{{return}};let pair=calc.even(n);let v=if haut{{if pair{{{}}}else{{{}}}}}else{{if pair{{{}}}else{{{}}}}};set text(size:{}pt,hyphenate:false);set par(leading:0.4em,first-line-indent:0pt);grid(columns:(1fr,auto,1fr),column-gutter:4mm,align(left,v.at(0)),align(center,v.at(1)),align(right,v.at(2)))}}\n",
        e.debut_sans_tete,
        e.liminaires == Folios::Sans,
        paires(&e.tete, &e.tete_paire),
        trois(&e.tete),
        paires(&e.pied, &e.pied_paire),
        trois(&e.pied),
        e.taille);
    let marges = if p.vis_a_vis {
        format!("inside:{}mm,outside:{}mm", p.interieur, p.exterieur)
    } else {
        format!("left:{}mm,right:{}mm", p.interieur, p.exterieur)
    };
    let corps_debut = l.parties.iter().position(|p| p.zone == Zone::Corps);
    let romain = e.liminaires == Folios::Romain && corps_debut.is_some_and(|i| i > 0);
    s += &format!(
        "#set page(width:{}mm,height:{}mm,margin:({marges},top:{}mm,bottom:{}mm),binding:left,numbering:{},header:bande(true),footer:bande(false),header-ascent:{}mm,footer-descent:{}mm)\n",
        p.largeur,
        p.hauteur,
        p.haut,
        p.bas,
        if romain { "\"i\"" } else { "\"1\"" },
        p.haut * 0.4,
        p.bas * 0.4
    );
    let n = aspect::para(f, "appel", None);
    s += &format!(
        "#set footnote.entry(separator:line(length:30%,stroke:0.4pt),clearance:0.8em,gap:0.35em)\n#show footnote.entry:it=>{{{}link(it.note.location(),super(numbering(it.note.numbering,..counter(footnote).at(it.note.location()))));[~];it.note.body}}\n#show heading:it=>it.body\n#show link:it=>it\n",
        regles(f, &n, false)
    );
    s += &format!("#{{{}\n", regles(f, &c, true));
    if romain { s += "[#metadata(0)<romain>];" } let mut compte_corps = false; let mut n_corps = 0;
    for (i, pa) in l.parties.iter().enumerate() {
        if pa.zone == Zone::Corps { n_corps += 1 } let premier_corps = pa.zone == Zone::Corps && n_corps == 1 && i > 0;
        if i > 0 {
            s += if pa.saut == Saut::Belle || (premier_corps && p.vis_a_vis) {
                "pagebreak(to:\"odd\");"
            } else {
                "pagebreak();"
            }
        }
        if romain && Some(i) == corps_debut { s += "set page(numbering:\"1\");" }
        if premier_corps && !compte_corps && e.liminaires != Folios::Suite {
            s += "counter(page).update(1);[#metadata(0)<corps>];";
            compte_corps = true
        }
        let zone = if pa.page_de_titre { "nue" } else if pa.zone == Zone::Liminaire { "lim" } else { "corps" };
        s += &format!("[#metadata(({i},\"{zone}\",{}))<d>];\n", q(&pa.titre));
        for b in &pa.blocs { match b {
            Bloc::Titre(ti) => {
                if ti.blancs > 0 { s += &format!("v({:.1}pt);", ti.blancs as f32 * aspect::ligne(f)) }
                if ti.lignes.is_empty() { continue }
                let vide = MiseEnPage::default();
                let a = aspect::titre(f, l.mep(ti.mep).unwrap_or(&vide));
                let petites = l.mep(ti.mep).is_some_and(|m| m.casse == Casse::PetitesCapitales);
                let corps = ti.lignes.iter()
                    .map(|x| if petites { format!("pcap({})", q(x)) } else { q(x) })
                    .collect::<Vec<_>>()
                    .join(";linebreak();");
                s += &format!(
                    "block(width:100%,above:{:.1}pt,below:{:.1}pt,sticky:true,breakable:false,{{{}set text(hyphenate:false);",
                    a.avant.max(blanc(&c) * c.taille),
                    a.apres.max(blanc(&c) * c.taille),
                    regles(f, &a, false)
                );
                s += &if ti.niveau > 0 {
                    format!(
                        "[#heading(level:{},{{set text(size:{}pt,weight:{},style:{});{corps}}})<{}>]",
                        ti.niveau,
                        a.taille,
                        if a.gras { "\"bold\"" } else { "\"regular\"" },
                        if a.italique { "\"italic\"" } else { "\"normal\"" },
                        ti.ancre
                    )
                } else {
                    format!("par({{{corps}}})")
                };
                s += "});\n"
            }
            Bloc::Para {
                style: "corps",
                mep,
                spans,
                premier,
                ..
            } => {
                let m = l.mep(*mep);
                let a = aspect::para(f, "corps", m);
                let x = t.spans(spans);
                if a == c && !(*premier && m.is_some_and(|m| !m.alinea_premier)) {
                    s += &format!("par({x});\n")
                } else {
                    s += &format!("{{{}par({x})}};\n", regles(f, &a, !(
                        *premier && m.is_some_and(|m| !m.alinea_premier)
                    )))
                }
            }
            Bloc::Para { style, mep, spans, tete, queue, .. } => {
                let a = aspect::para(f, style, l.mep(*mep));
                let x = t.spans(spans);
                let entre = blanc(&a) * a.taille;
                let (av, ap) = if a.groupe {
                    (if *tete { a.avant } else { 0.0 }, if *queue { a.apres } else { 0.0 })
                } else {
                    (a.avant, a.apres)
                };
                if *style == "pt-bas" && *tete {
                    s += "v(1fr);"
                } else if style.starts_with("pt-") && av > 0.0 {
                    s += &format!("v({av:.1}pt);")
                }
                let av = if style.starts_with("pt-") { 0.0 } else { av };
                s += &format!(
                    "block(width:100%,above:{:.1}pt,below:{:.1}pt,inset:(left:{:.1}mm,right:{:.1}mm),{{{}par({x})}});\n",
                    av + entre,
                    ap + entre,
                    a.gauche,
                    a.droite,
                    regles(f, &a, true)
                )
            }
            Bloc::Separateur(x) => {
                let a = aspect::para(f, "separateur", None);
                let h = blanc(&c) * c.taille;
                s += &if x.is_empty() {
                    format!("v({:.1}pt);", aspect::ligne(f))
                } else {
                    format!(
                        "block(width:100%,above:{:.1}pt,below:{:.1}pt,sticky:true,{{{}{}}});\n",
                        a.avant + h,
                        a.apres + h,
                        regles(f, &a, false),
                        q(x)
                    )
                }
            }
            Bloc::Table => {
                let a = aspect::para(f, "table", None);
                s += &format!(
                    "block(width:100%,below:{:.1}pt,{{{}text(size:1.25em,weight:\"bold\",{})}});{{{}",
                    aspect::ligne(f),
                    regles(f, &Aspect { aligne: Aligne::Centre, ..a.clone() }, false),
                    q(&f.table.titre),
                    regles(f, &a, false)
                );
                for t in l.titres().filter(|t| !t.lignes.is_empty()) {
                    let r = t.niveau.saturating_sub(1) as f32 * 5.0;
                    s += &format!(
                        "block(width:100%,above:{:.1}pt,below:0pt,inset:(left:{r}mm),link(<{}>,grid(columns:(1fr,auto),column-gutter:2mm,align:(left+bottom,right+bottom),{{{};box(width:1fr,baseline:0.25em,repeat(gap:0.25em,\".\"))}},context folio-de(locate(<{}>).page()))));",
                        if t.niveau == 1 { 8.0 } else { 4.0 },
                        t.ancre,
                        q(&t.ligne()),
                        t.ancre
                    )
                }
                s += "};\n"
            }
        } }
        if t.chapitre { s += &deposer(&mut t.notes, f) }
        if t.fin && i + 1 == l.parties.len() { s += &deposer(&mut t.notes, f) }
        s += &format!("[#metadata({i})<f>];\n");
    }
    s + "}\n"
}
fn deposer(notes: &mut Vec<(usize, String)>, f: &Format) -> String {
    if notes.is_empty() { return String::new() }
    let a = aspect::para(f, "appel", None);
    let mut s = format!(
        "block(above:{:.1}pt,below:6pt,line(length:30%,stroke:0.4pt));{{{}",
        aspect::ligne(f) * 1.5,
        regles(f, &a, false)
    );
    for (n, c) in notes.drain(..) { s += &format!("par({{\"{n}. \";{c}}});") }
    s + "};\n"
}
/// Compose le livre. Si la bibliothèque renonce sans explication, l'erreur nomme le document en cause.
pub fn composer(l: &Livre) -> Res<PagedDocument> {
    let r = mettre_en_pages(source(l));
    if !matches!(&r, Err(e) if e.detail == PANIQUE) { return r }
    let coupable = l.parties.iter().find(|p| {
        let seul = Livre { parties: vec![(*p).clone()], ..l.clone() };
        mettre_en_pages(source(&seul)).is_err_and(|e| e.detail == PANIQUE)
    });
    match coupable {
        Some(p) if !p.titre.is_empty() => err("composition_dans", &p.titre),
        _ => err("composition", "")
    }
}
const PANIQUE: &str = "panique";
/// Une source Typst, écrite par nous, devient des pages. Dans un fil à grande pile : la composition est récursive, et les fils de l'application ont une pile courte.
pub fn mettre_en_pages(source: String) -> Res<PagedDocument> {
    std::thread::scope(|s| std::thread::Builder::new().stack_size(64 << 20)
            .spawn_scoped(s, || composer_ici(source))
            .map_err(Erreur::from)?
            .join()
            .unwrap_or_else(|_| Err(Erreur { code: "composition", detail: PANIQUE.into() })))
}
/// Rend la mémoire gardée entre deux compositions, qui sert à rafraîchir l'aperçu sans tout refaire.
pub fn liberer() { typst::comemo::evict(0) }
fn composer_ici(source: String) -> Res<PagedDocument> {
    let m = Monde {
        bib: LazyHash::new(Library::default()),
        source: Source::new(FileId::new(None, VirtualPath::new("livre.typ")), source)
    };
    let r = typst::compile::<PagedDocument>(&m).output;
    r.map_err(|v| {
        let d = v.iter().find(|d| d.severity == Severity::Error).unwrap_or(&v[0]);
        let ou = d.span.id()
            .and_then(|_| m.source.range(d.span))
            .map(|r| m.source.text()[r.start..].chars().take(120).collect::<String>())
            .unwrap_or_default();
        Erreur { code: "composition", detail: format!("{} — {ou}", d.message) }
    })
}
pub fn rendre(l: &Livre) -> Res<Vec<u8>> { octets(&l.meta.id, &composer(l)?, None) }
/// Pages demandées, comptées à partir de 1 ; rien : toutes. `id` identifie l'ouvrage dans le fichier.
pub fn octets(id: &str, d: &PagedDocument, pages: Option<&[usize]>) -> Res<Vec<u8>> {
    let page_ranges = pages.map(|v| typst::layout::PageRanges::new(v.iter()
            .map(|n| { let n = std::num::NonZeroUsize::new(*n); n..=n })
            .collect()));
    let s = crate::modele::maintenant() / 1000;
    let (a, m, j) = variables::civile(s / 86_400);
    let o = typst_pdf::PdfOptions {
        ident: Smart::Custom(id),
        timestamp: Datetime::from_ymd_hms(
            a as i32,
            m as u8,
            j as u8,
            (s / 3600 % 24) as u8,
            (s / 60 % 60) as u8,
            (s % 60) as u8
        ).map(typst_pdf::Timestamp::new_utc),
        page_ranges,
        standards: Default::default()
    };
    let r = typst_pdf::pdf(d, &o).map_err(|v| Erreur {
        code: "composition",
        detail: v.first().map(|d| d.message.to_string()).unwrap_or_default()
    });
    typst::comemo::evict(3);
    r
}
/// Ce que demande une boîte d'impression : « 0-2,4 » compte à partir de zéro, la parité vaut pour les pages retenues. Rien : toutes les pages.
pub fn pages(plages: Option<&str>, parite: Option<&str>, total: usize) -> Option<Vec<usize>> {
    let v: Vec<usize> = match plages {
        None => (1..=total).collect(),
        Some(p) => {
            let mut v: Vec<usize> = p.split(',').flat_map(|x| {
                let (a, b) = x.trim().split_once('-').unwrap_or((x.trim(), x.trim()));
                match (a.trim().parse::<usize>(), b.trim().parse::<usize>()) {
                    (Ok(a), Ok(b)) => a + 1..=(b.min(total) + 1).min(total),
                    _ => 1..=0
                }
            }).collect();
            v.sort();
            v.dedup();
            v
        }
    };
    let v: Vec<usize> = match parite {
        Some("even") => v.into_iter().filter(|n| n % 2 == 0).collect(),
        Some("odd") => v.into_iter().filter(|n| n % 2 == 1).collect(),
        _ => v
    };
    if v.len() == total { None } else { Some(v) }
}
/// Folio de chaque titre, pour la table des matières du DOCX.
pub fn folios(l: &Livre) -> HashMap<String, String> {
    use typst::{introspection::Introspector, foundations::{Label, Selector}};
    let Ok(d) = composer(l) else { return HashMap::new() };
    let i: &Introspector = &d.introspector;
    l.titres().filter_map(|t| {
        let e = i.query_first(&Selector::Label(Label::construct(t.ancre.as_str().into())))?;
        let p = i.page(e.location()?).get();
        let pages = &d.pages;
        let n = pages.get(p - 1)?.number;
        Some((t.ancre.clone(), if pages[p - 1].numbering.as_ref().is_some_and(|x| format!("{x:?}").contains("\"i\"")) {
            variables::romain(n).to_lowercase()
        } else {
            n.to_string()
        }))
    }).collect()
}
