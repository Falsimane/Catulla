//! PDF : le livre est écrit en Typst, puis composé ici même. Aucun programme extérieur, aucun accès au réseau.
use super::{
    aspect::{self, Aspect, Piece, Police},
    epub::langue,
    parure::{self, Dessin},
    polices,
    format::*,
    livre::*,
    variables::{self, Morceau}
};
use crate::erreur::{err, Erreur, Res};
use std::{collections::HashMap, sync::OnceLock};
use typst::{
    diag::{FileError, FileResult, Severity},
    foundations::{Bytes, Datetime, Label, Selector, Smart},
    introspection::Introspector,
    syntax::{FileId, Source, VirtualPath},
    text::{Font, FontBook, FontVariant},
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
/// Une police de l'ordinateur, dans la variante la plus proche.
pub(super) fn police(famille: &str, v: FontVariant) -> Option<Font> {
    let f = fontes();
    f.l.get(f.livre.select(famille, v)?)?.get()
}
/// Images du livre, par le nom que la source leur donne.
type Fichiers = HashMap<String, Bytes>;
struct Monde { bib: LazyHash<Library>, source: Source, fichiers: Fichiers }
impl World for Monde {
    fn library(&self) -> &LazyHash<Library> { &self.bib }
    fn book(&self) -> &LazyHash<FontBook> { &fontes().livre }
    fn main(&self) -> FileId { self.source.id() }
    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.source.id() { Ok(self.source.clone()) } else { Err(FileError::AccessDenied) }
    }
    /// Rien du disque : seulement les images que le livre porte.
    fn file(&self, id: FileId) -> FileResult<Bytes> {
        self.fichiers.get(&*id.vpath().as_rootless_path().to_string_lossy()).cloned().ok_or(FileError::AccessDenied)
    }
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
/// `ecran` : chaque élément porte une adresse, que l'aperçu relit pour savoir ce qu'un clic vient régler.
struct T {
    fin: bool,
    chapitre: bool,
    notes: Vec<(usize, String)>,
    ecran: bool,
    rang: usize,
    figures: usize,
    docs: String
}
impl T {
    fn prise(&mut self, e: &str, m: usize, x: String) -> String {
        if !self.ecran { return x }
        self.rang += 1;
        let m = if m == usize::MAX { String::new() } else { m.to_string() };
        let d = std::mem::take(&mut self.docs);
        format!("link({},{x})", q(&format!("catulla:{e}/{m}/{}{}{d}", self.rang, if d.is_empty() { "" } else { "/" })))
    }
    /// Les premiers mots un par un, chacun avec l'espace qui le suit : on ne coupe une ligne qu'entre deux.
    fn mots(&mut self, v: &[Span], n: usize) -> (Vec<String>, String) {
        let (mut l, mut c): (Vec<String>, Vec<Span>) = (vec![], vec![]);
        for (i, s) in v.iter().enumerate() {
            let Span::Texte { t, m, lien, langue } = s else { c.push(s.clone()); continue };
            let mut p = 0;
            for (k, x) in t.char_indices() {
                if x != ' ' { continue }
                c.push(Span::Texte { t: t[p..=k].into(), m: *m, lien: lien.clone(), langue: langue.clone() });
                p = k + 1;
                l.push(self.spans(&std::mem::take(&mut c)));
                if l.len() == n {
                    let mut r = vec![Span::Texte {
                        t: t[p..].into(),
                        m: *m,
                        lien: lien.clone(),
                        langue: langue.clone()
                    }];
                    r.extend_from_slice(&v[i + 1..]);
                    return (l, self.spans(&r))
                }
            }
            if p < t.len() {
                c.push(Span::Texte { t: t[p..].into(), m: *m, lien: lien.clone(), langue: langue.clone() })
            }
        }
        if !c.is_empty() { l.push(self.spans(&c)) }
        (l, "none".into())
    }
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
fn police_de(f: &Format, p: Police) -> String {
    format!("({},)", aspect::polices(f, p).iter().map(|x| q(x)).collect::<Vec<_>>().join(","))
}
/// Le folio se déduit de la page où commence le corps : un en-tête est composé avant que le compteur de Typst ne change.
const FOLIOS: &str = "#let folio-de(n)={let c=query(<corps>);let d=if c.len()>0{c.first().location().page()}else{0};let r=query(<romain>).len()>0;if d>0 and n>=d{str(n - d+1)}else if r{numbering(\"i\",n)}else{str(n)}}\n#let folio()=folio-de(here().page())";
/// Les folios d'un extrait qui ne commence pas au début du livre, comptés d'où il se trouve.
fn folios_extrait(x: &Extrait, romain: bool) -> String {
    let n = if x.page == 0 {
        "\"…\"".into()
    } else {
        format!(
            "{{let r=n+{}-{};if {2}>0 and r>={2}{{str(r - {2}+1)}}else if {3}{{numbering(\"i\",r)}}else{{str(r)}}}}",
            x.page,
            1 + x.blanches,
            x.corps,
            romain && x.corps > 0
        )
    };
    format!("#let folio-de(n)={n}\n#let folio()=folio-de(here().page())")
}
/// Interlignage : chaque ligne occupe exactement un corps, le reste est le blanc entre deux lignes.
fn blanc(a: &Aspect) -> f32 { a.interligne * aspect::SIMPLE - 1.0 }
/// Écart des lettres et couleur, seulement s'ils s'écartent de l'ordinaire.
fn teinte(a: &Aspect) -> String {
    let mut s = String::new();
    if a.ecart != 0.0 { s += &format!(",tracking:{:.4}em", a.ecart / 100.0) }
    if let Some(c) = a.couleur { s += &format!(",fill:{}", couleur(Some(c))) }
    s
}
fn couleur(c: Option<[u8; 3]>) -> String { format!("rgb(\"{}\")", parure::hexa(c.unwrap_or_default())) }
fn dessin(d: &Dessin, c: Option<[u8; 3]>) -> String {
    let (l, h) = d.taille();
    match d {
        Dessin::Trace { .. } => {
            let s = d.trace(&format!("#{}", parure::hexa(c.unwrap_or_default())), "").unwrap_or_default();
            format!("image(bytes({}),format:\"svg\",width:{l:.2}pt,height:{h:.2}pt)", q(&s))
        }
        Dessin::Image { cle, .. } => format!("image({},width:{l:.2}pt,height:{h:.2}pt)", q(cle))
    }
}
fn regles_de(f: &Format, a: &Aspect, alinea: bool, bords: &str, entre: &str, apres: f32) -> String {
    format!(
        "set text(font:{},size:{}pt,weight:{},style:{}{}{bords});set par(justify:{},leading:{entre},spacing:{entre}+{apres:.4}pt,first-line-indent:(amount:{:.2}mm,all:true));set align({});",
        police_de(f, a.police),
        a.taille,
        if a.gras { "\"bold\"" } else { "\"regular\"" },
        if a.italique { "\"italic\"" } else { "\"normal\"" },
        teinte(a),
        a.aligne == Aligne::Justifie,
        if alinea { a.alinea } else { 0.0 },
        al(a.aligne)
    )
}
fn regles(f: &Format, a: &Aspect, alinea: bool) -> String {
    let bords = if f.texte.grille { ",top-edge:0.75em,bottom-edge:-0.25em" } else { "" };
    regles_de(f, a, alinea, bords, &format!("{:.4}em", blanc(a)), if a.groupe { 0.0 } else { a.apres })
}
/// Les règles d'un texte qui court d'une page à l'autre : ses lignes suivent celles de la page.
fn regles_calees(f: &Format, a: &Aspect, alinea: bool) -> String {
    let Some(g) = Grille::de(f) else { return regles(f, a, alinea) };
    let bords = format!(",top-edge:{:.4}pt,bottom-edge:{:.4}pt", 0.75 * g.corps, -0.25 * g.corps);
    let entre = format!("{:.4}pt", g.entre(a.taille));
    regles_de(f, a, alinea, &bords, &entre, if a.groupe { 0.0 } else { g.lignes(a.apres) })
}
/// Lignes face à face. Chaque ligne de texte, grande ou petite, occupe la hauteur d'une ligne du texte courant et tombe à un nombre entier de pas du haut de la page ; tout le reste (`caler`) prend un nombre entier de pas.
#[derive(Clone, Copy)]
struct Grille { pas: f32, corps: f32 }
impl Grille {
    fn de(f: &Format) -> Option<Self> {
        f.texte.grille.then(|| Grille { pas: aspect::ligne(f), corps: f.texte.corps })
    }
    /// Blanc entre deux lignes d'un texte de cette taille. Un grand texte prend une ligne sur deux.
    fn entre(&self, taille: f32) -> f32 {
        (taille / self.pas.max(self.corps) - 0.02).ceil().max(1.0) * self.pas - self.corps
    }
    /// Un espace, en lignes entières : le plus proche, mais jamais rien quand il se voyait.
    fn lignes(&self, x: f32) -> f32 {
        if x < self.pas * 0.25 { 0.0 } else { (x / self.pas + 0.01).round().max(1.0) * self.pas }
    }
    /// Un élément d'un seul tenant, avec le blanc voulu au-dessus et au-dessous. Les lignes entières de ce blanc sont dehors, et disparaissent aux bords d'une page. `part` : ce qui va au-dessus de l'élément dans le blanc que l'arrondi ajoute ; tout, pour un titre, dont le blanc de dessous reste celui que l'on a réglé.
    fn caler(&self, avant: f32, apres: f32, part: f32, solidaire: bool, x: &str) -> String {
        let n = |x: f32| (x / self.pas + 0.01).floor().max(0.0) * self.pas;
        format!(
            "caler({:.4}pt,{:.4}pt,{:.4}pt,{:.4}pt,{:.4}pt,{:.4}pt,{part},{solidaire},{x});\n",
            self.pas,
            self.corps,
            n(avant),
            n(apres),
            (avant - n(avant)).max(0.0),
            (apres - n(apres)).max(0.0)
        )
    }
}
const CALER: &str = "#let caler(pas,corps,dessus,dessous,avant,apres,part,solidaire,x)=block(width:100%,above:pas - corps+dessus,below:pas - corps+dessous,breakable:false,sticky:solidaire,layout(t=>{let h=avant+measure(block(width:t.width,x)).height+apres;let e=calc.max(1,calc.ceil((h+pas - corps)/pas - 0.02))*pas - pas+corps;block(width:100%,height:e,above:0pt,below:0pt,pad(top:avant+calc.max(0pt,e - h)*part,x))}))\n";
fn champ(t: &str, l: &Livre, c: Casse) -> String {
    let c = |x: String| match c {
        Casse::Normale => x,
        Casse::Majuscules => format!("upper({x})"),
        Casse::PetitesCapitales => format!("pcap({x})")
    };
    let v: Vec<String> = variables::entete(t, &l.faits).into_iter().map(|m| match m {
        Morceau::Texte(t) => c(q(&t)),
        Morceau::Page => "folio()".into(),
        Morceau::Pages => "folio-de(query(<f>).last().location().page())".into(),
        Morceau::Chapitre => c("titre".into())
    }).collect();
    if v.is_empty() { "none".into() } else { format!("{{{}}}", v.join(";")) }
}
/// Lettrine : la lettre est posée à côté des lignes qui tiennent dans sa hauteur, et le reste du paragraphe reprend dessous. `mots` se coupe où l'on veut ; `haut` est la hauteur de ces lignes.
const LETTRINE: &str = "#let lettrine(lettre,tombe,bas,haut,entre,dessous,mots,reste)=block(width:100%,above:dessous,below:dessous,layout(t=>{let l=measure(lettre).width+entre;let large=t.width - l;let h(k)=measure(block(width:large,par(mots.slice(0,k).join()))).height;let (a,z)=(0,mots.len());if h(z)<=haut+0.1pt{a=z}else{while z - a>1{let m=calc.quo(a+z,2);if h(m)<=haut+0.1pt{a=m}else{z=m}}};a=calc.max(a,1);let fini=a==mots.len() and reste==none;block(width:100%,breakable:false,above:0pt,below:dessous,sticky:true,grid(columns:(l,1fr),pad(top:tombe,bottom:bas,lettre),par({mots.slice(0,a).join();if not fini{linebreak(justify:par.justify)}})));if not fini{par({mots.slice(a).join();reste})}}))\n";
/// Une image et sa légende sur une page à elles, aussi grandes que la page le permet. La marque dit à cette page de rester sans bandes.
const PLANCHE: &str = "#let planche(im,ratio,ecart,legende)=layout(t=>{let bas=if legende==none{0pt}else{measure(block(width:t.width,legende)).height+ecart};let l=calc.min(t.width,(t.height - bas)*ratio);block(width:100%,height:100%,breakable:false,above:0pt,below:0pt,{[#metadata(0)<planche>];set align(center+horizon);stack(dir:ttb,spacing:ecart,im(l,l/ratio),..if legende!=none{(block(width:100%,legende),)})})})\n";
/// Une image du texte. En pleine page, elle attend le haut d'une page, et le texte continue sans laisser de blanc.
fn figure(t: &mut T, l: &Livre, x: &Figure, seule: bool) -> String {
    let f = &l.format;
    let a = aspect::para(f, "legende", None);
    let filet = if f.illustrations.filet { "stroke:0.5pt+black" } else { "stroke:none" };
    let desc = x.decrite();
    let alt = if desc.is_empty() { String::new() } else { format!(",alt:{}", q(&desc)) };
    // Sans son fichier, une image garde sa place : c'est ce qu'il faut pour compter les pages.
    let im = |w: &str, h: &str| match l.images.get(&x.cle) {
        Some(i) => format!("rect(inset:0pt,{filet},image({},width:{w},height:{h}{alt}))", q(&nom(&x.cle, i))),
        None => format!("rect(inset:0pt,{filet},width:{w},height:{h})")
    };
    let rang = t.figures;
    t.figures += 1;
    // L'image et sa légende se désignent chacune, sans le blanc qui les entoure.
    let pleine = x.taille == Taille::Page;
    let (large, haut) = aspect::image(f, x);
    let dessin = if pleine { im("l", "h") } else { im(&format!("{large:.2}pt"), &format!("{haut:.2}pt")) };
    let dessin = t.prise("image", rang, dessin);
    let legende = if x.legende.is_empty() {
        None
    } else {
        let p = format!("{{{}par({})}}", regles(f, &a, false), t.spans(&x.legende));
        Some(t.prise("legende", rang, p))
    };
    if pleine {
        let p = format!(
            "planche((l,h)=>{dessin},{:.5},{:.2}pt,{})",
            x.l / x.h,
            a.avant,
            legende.as_deref().unwrap_or("none")
        );
        return if seule {
            format!("{p};\n")
        } else {
            format!("place(top,float:true,clearance:0pt,block(width:100%,height:100%,{p}));\n")
        }
    }
    let c = aspect::para(f, "corps", None);
    let h = blanc(&c) * c.taille;
    let mut s = format!("block(width:100%,above:0pt,below:0pt,align(center,{dessin}));");
    if let Some(g) = legende { s += &format!("block(width:100%,above:{:.2}pt,below:0pt,{g});", a.avant) }
    if let Some(g) = Grille::de(f) {
        return g.caler(a.apres, a.apres, 0.5, false, &format!("block(width:100%,{{{s}}})"))
    }
    format!(
        "block(width:100%,above:{0:.2}pt,below:{0:.2}pt,breakable:false,{{{s}}});\n",
        a.apres + h
    )
}
/// Une ouverture : chaque ligne à son allure, l'ornement et les traits entre elles.
fn ouverture(t: &mut T, l: &Livre, ti: &Titre) -> String {
    let f = &l.format;
    let vide = MiseEnPage::default();
    let m = l.mep(ti.mep).unwrap_or(&vide);
    let v = aspect::ouverture(f, m, ti);
    if v.is_empty() { return String::new() }
    let (a, c) = (aspect::titre(f, m), aspect::para(f, "corps", None));
    let entre = |p: &Piece| if let Piece::Ligne { a, .. } = p { blanc(a) * a.taille } else { 0.0 };
    let mut s = String::new();
    for (i, p) in v.iter().enumerate() {
        let dessous = v.get(i + 1).map_or(0.0, |n| p.apres() + (entre(p) + entre(n)) / 2.0);
        let (r, x, e) = match p {
            Piece::Ligne { role, t: x, a } => (
                format!("{}set text(hyphenate:false);", regles(f, a, false)),
                if a.petites { format!("pcap({})", q(x)) } else { q(x) },
                match role { Role::Numero => "numero", Role::Titre => "titre", Role::Suite => "suite" }
            ),
            Piece::Dessin { d, aligne, couleur, .. } => (
                format!("set align({});", al(*aligne)),
                dessin(d, *couleur),
                "ornement"
            ),
            Piece::Filet { longueur, epaisseur, aligne, couleur: k, .. } => (
                format!("set align({});", al(*aligne)),
                format!("line(length:{longueur:.1}pt,stroke:{epaisseur:.2}pt+{})", couleur(*k)),
                "filets"
            )
        };
        // L'espace ne se voit pas : il sépare les lignes dans les signets du PDF.
        s += &format!("block(width:100%,above:0pt,below:{dessous:.2}pt,{{{r}{}}});[ ];", t.prise(e, ti.mep, x))
    }
    let corps = if ti.niveau > 0 && !ti.lignes.is_empty() {
        format!("[#heading(level:{},{{{s}}})<{}>]", ti.niveau, ti.ancre)
    } else {
        format!("{{{s}}}")
    };
    let (h, x) = (blanc(&c) * c.taille, format!("{{set text(size:{}pt);{corps}}}", f.texte.corps));
    if let Some(g) = Grille::de(f) {
        return g.caler((a.avant - h).max(0.0), (a.apres - h).max(0.0), 1.0, true, &format!("block(width:100%,{x})"))
    }
    format!(
        "block(width:100%,above:{:.1}pt,below:{:.1}pt,sticky:true,breakable:false,{x});\n",
        a.avant.max(h),
        a.apres.max(h)
    )
}
/// La source Typst du livre.
pub fn source(l: &Livre) -> String { source_de(l, false) }
fn source_de(l: &Livre, ecran: bool) -> String {
    let f = &l.format;
    let p = &f.page;
    let e = &f.entetes;
    let c = aspect::para(f, "corps", None);
    let g = langue(&l.meta.langue);
    let mut t = T {
        fin: l.notes == PlaceNotes::Fin,
        chapitre: l.notes == PlaceNotes::Chapitre,
        notes: vec![],
        ecran,
        rang: 0,
        figures: l.extrait.as_ref().map_or(0, |x| x.figures),
        docs: String::new()
    };
    let (haut, bas) = (e.bande(true), e.bande(false));
    let trois = |v: &[String; 3],
    c: Casse| format!("({},{},{})", champ(&v[0], l, c), champ(&v[1], l, c), champ(&v[2], l, c));
    let lettres = |b: &Bande| format!(
        "set text(font:{},size:{}pt,weight:{},style:{},hyphenate:false);",
        police_de(f, aspect::police_nommee(&b.police, Police::Texte)),
        b.taille,
        if b.gras { "\"bold\"" } else { "\"regular\"" },
        if b.italique { "\"italic\"" } else { "\"normal\"" }
    );
    // Un trait suit la bande du côté du texte ; il ne se montre pas sous une bande vide.
    let trait_ = |b: &Bande| if b.filet { "0.4pt" } else { "none" };
    let mut s = format!("#set document(title:{},author:({}))\n", q(&l.meta.titre), l.meta.auteur.split(';')
            .map(str::trim)
            .filter(|a| !a.is_empty())
            .map(|a| q(a) + ",")
            .collect::<String>());
    s += &format!(
        "#set text(font:{},size:{}pt,lang:{},hyphenate:{},top-edge:0.75em,bottom-edge:-0.25em,overhang:false)\n",
        police_de(f, Police::Texte),
        f.texte.corps,
        q(g.split('-').next().unwrap()),
        f.texte.cesure
    );
    s += "#let pcap(t)={for m in t.matches(regex(\"\\p{Ll}+|[^\\p{Ll}]+\")){if m.text.contains(regex(\"\\p{Ll}\")){text(size:0.8em,upper(m.text))}else{m.text}}}\n";
    s += &format!("#let fixe(t)=text(font:{},size:0.9em,t)\n{}\n", police_de(f, Police::Fixe), l.extrait.as_ref()
            .filter(|x| x.page != 1)
            .map_or(FOLIOS.into(), |x| folios_extrait(x, e.liminaires == Folios::Romain)));
    s += LETTRINE;
    let planches = l.figures().any(|x| x.taille == Taille::Page);
    if planches { s += PLANCHE }
    let g = Grille::de(f);
    if g.is_some() { s += CALER }
    // Où l'on est : chaque partie pose une borne à son début et à sa fin. Une page entre deux bornes est blanche.
    s += &format!("#let bande(haut)=context{{let n=here().page();let s=query(<d>).filter(m=>m.location().page()<=n);if s.len()==0{{return}};let d=s.last();let i=d.value.at(0);let z=d.value.at(1);let titre=d.value.at(2);let f=query(<f>).filter(m=>m.value==i);if not {} and f.len()>0 and f.first().location().page() < n {{return}};if z==\"nue\"{{return}};{}let ouvre=d.location().page()==n;if haut and ouvre and {}{{return}};if not haut and ouvre and {}{{return}};let liminaire=z==\"lim\";if liminaire and {}{{return}};if liminaire and haut{{return}};let pair=calc.even(n);let v=if haut{{if pair{{{}}}else{{{}}}}}else{{if pair{{{}}}else{{{}}}}};show:x=>if haut{{{}x}}else{{{}x}};set par(leading:0.4em,first-line-indent:0pt);if v.all(x=>x==none){{return}};let g=grid(columns:(1fr,auto,1fr),column-gutter:4mm,align(left,v.at(0)),align(center,v.at(1)),align(right,v.at(2)));let g={};let k=if haut{{{}}}else{{{}}};if k==none{{g}}else if haut{{block(width:100%,inset:(bottom:3pt),stroke:(bottom:k),g)}}else{{block(width:100%,inset:(top:4pt),stroke:(top:k),g)}}}}\n",
        e.sur_blanches,
        if planches { "if query(<planche>).any(m=>m.location().page()==n){return};" } else { "" },
        e.debut_sans_tete,
        e.debut_sans_pied,
        e.liminaires == Folios::Sans,
        trois(&e.places(true, p.vis_a_vis), haut.casse),
        trois(&e.places(true, false), haut.casse),
        trois(&e.places(false, p.vis_a_vis), bas.casse),
        trois(&e.places(false, false), bas.casse),
        lettres(&haut),
        lettres(&bas),
        if ecran { "link(if haut{\"catulla:tete//0\"}else{\"catulla:pied//0\"},g)" } else { "g" },
        trait_(&haut),
        trait_(&bas));
    let marges = if p.vis_a_vis {
        format!("inside:{}mm,outside:{}mm", p.interieur, p.exterieur)
    } else {
        format!("left:{}mm,right:{}mm", p.interieur, p.exterieur)
    };
    let ailleurs = l.extrait.as_ref().is_some_and(|x| x.page != 1);
    let corps_debut = l.parties.iter().position(|p| p.zone == Zone::Corps).filter(|_| !ailleurs);
    let romain = e.liminaires == Folios::Romain && corps_debut.is_some_and(|i| i > 0);
    s += &format!(
        "#set page(width:{}mm,height:{}mm,margin:({marges},top:{}mm,bottom:{}mm),binding:left,numbering:{},header:bande(true),footer:bande(false),header-ascent:{}mm,footer-descent:{}mm)\n",
        p.largeur,
        p.hauteur,
        p.haut,
        p.bas,
        if romain { "\"i\"" } else { "\"1\"" },
        if haut.distance > 0.0 { haut.distance.min(p.haut) } else { p.haut * 0.4 },
        if bas.distance > 0.0 { bas.distance.min(p.bas) } else { p.bas * 0.4 }
    );
    let n = aspect::para(f, "appel", None);
    s += &format!(
        "#set footnote.entry(separator:line(length:30%,stroke:0.4pt),clearance:0.8em,gap:0.35em)\n#show footnote.entry:it=>{{{}link(it.note.location(),super(numbering(it.note.numbering,..counter(footnote).at(it.note.location()))));[~];it.note.body}}\n#show heading:it=>it.body\n#show link:it=>it\n",
        regles(f, &n, false)
    );
    s += &format!("#{{{}\n", regles_calees(f, &c, true));
    if l.extrait.as_ref().is_some_and(|x| x.blanches > 0) { s += "pagebreak();" }
    if romain { s += "[#metadata(0)<romain>];" } let mut compte_corps = false; let mut n_corps = 0;
    for (i, pa) in l.parties.iter().enumerate() {
        if pa.zone == Zone::Corps { n_corps += 1 } let premier_corps = pa.zone == Zone::Corps && n_corps == 1 && i > 0;
        // Une planche est à gauche, en face de ce qui la suit. En tête du livre aussi : la page 1 reste alors blanche.
        let a_gauche = p.vis_a_vis && pa.est_planche() && l.parties.get(i + 1).is_some_and(|s| !s.est_planche());
        if a_gauche && (i > 0 || !ailleurs) {
            s += "pagebreak(to:\"even\");"
        } else if i > 0 {
            s += if pa.saut == Saut::Belle || (premier_corps && p.vis_a_vis) {
                "pagebreak(to:\"odd\");"
            } else {
                "pagebreak();"
            }
        }
        if romain && Some(i) == corps_debut { s += "set page(numbering:\"1\");" }
        if premier_corps && !ailleurs && !compte_corps && e.liminaires != Folios::Suite {
            s += "counter(page).update(1);[#metadata(0)<corps>];";
            compte_corps = true
        }
        let zone = if pa.page_de_titre
            || pa.est_planche() { "nue" } else if pa.zone == Zone::Liminaire { "lim" } else { "corps" };
        s += &format!("[#metadata(({i},\"{zone}\",{}))<d>];\n", q(&pa.titre));
        let planche = pa.est_planche();
        for (k, b) in pa.blocs.iter().enumerate() { t.docs = pa.commence(k); match b {
            Bloc::Image(x) => s += &figure(&mut t, l, x, planche),
            Bloc::Titre(ti) => {
                if ti.blancs > 0 { s += &format!("v({:.4}pt);", ti.blancs as f32 * aspect::ligne(f)) }
                s += &ouverture(&mut t, l, ti)
            }
            Bloc::Para(Para { style: "corps", mep, spans, nu, lettrine, .. }) => {
                let a = aspect::para(f, "corps", l.mep(*mep));
                let marges = |x: String| if a.gauche + a.droite > 0.0 {
                    format!("pad(left:{:.1}mm,right:{:.1}mm,{x})", a.gauche, a.droite)
                } else {
                    x
                };
                if let (n, Some((i, k, reste))) = (*lettrine as f32, initiale(spans).filter(|_| *lettrine > 0)) {
                    let cap = polices::mesures(f).0;
                    // Hauteur d'une ligne, blanc entre deux, et ce qui suit le paragraphe.
                    let (boite, entre, dessous) = match g {
                        Some(g) => (c.taille, g.entre(a.taille), g.lignes(a.apres)),
                        None => (a.taille, blanc(&a) * a.taille, a.apres)
                    };
                    let ligne = boite + entre;
                    let (o, i) = ouvrant(&i);
                    let mut i = if o.is_empty() {
                        q(i)
                    } else {
                        format!("{{text(size:{}pt,baseline:{:.2}pt,{});{}}}", a.taille, (1.0 - n) * ligne, q(o), q(i))
                    };
                    if k & GRAS != 0 { i = format!("strong({i})") }
                    if k & ITALIQUE != 0 { i = format!("emph({i})") }
                    let i = t.prise("lettrine", *mep, i);
                    let (mut mots, reste) = t.mots(&reste, 160);
                    if mots.is_empty() { mots.push("none".into()) }
                    let x = format!(
                        "lettrine(text(size:{:.2}pt,top-edge:{:.4}em,bottom-edge:0em,{i}),{:.4}pt,{:.4}pt,{:.4}pt,{:.2}pt,{:.4}pt,({},),{reste})",
                        ((n - 1.0) * ligne + cap * a.taille) / cap,
                        cap,
                        0.75 * boite - cap * a.taille,
                        0.25 * boite,
                        n * ligne - entre,
                        a.taille * 0.12,
                        entre + if a.groupe { 0.0 } else { dessous },
                        mots.join(",")
                    );
                    s += &format!("{{{}{}}};\n", regles_calees(f, &a, false), marges(x));
                    continue
                }
                let x = t.spans(spans);
                let x = format!("par({})", t.prise("corps", *mep, x));
                if a == c && !nu {
                    s += &format!("{x};\n")
                } else {
                    s += &format!("{{{}{}}};\n", regles_calees(f, &a, !nu), marges(x))
                }
            }
            Bloc::Para(Para { style, mep, spans, tete, queue, .. }) => {
                let a = aspect::para(f, style, l.mep(*mep));
                let x = t.spans(spans);
                let x = t.prise(style, *mep, x);
                let entre = g.map_or(blanc(&a) * a.taille, |g| g.entre(a.taille));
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
                let retraits = format!("inset:(left:{:.1}mm,right:{:.1}mm)", a.gauche, a.droite);
                // Une page de titre a ses propres espaces, et rien en face.
                let g = g.filter(|_| !style.starts_with("pt-"));
                if let Some(g) = g.filter(|_| a.solidaire) {
                    let x = format!("block(width:100%,{retraits},{{{}par({x})}})", regles(f, &a, true));
                    s += &g.caler(av, ap, 1.0, true, &x);
                    continue
                }
                let (av, ap, entre, r) = match g {
                    Some(g) => (g.lignes(av), g.lignes(ap), entre, regles_calees(f, &a, true)),
                    None => (av, ap, blanc(&a) * a.taille, regles(f, &a, true))
                };
                s += &format!(
                    "block(width:100%,above:{:.4}pt,below:{:.4}pt,sticky:{},{retraits},{{{r}par({x})}});\n",
                    av + entre,
                    ap + entre,
                    a.solidaire
                )
            }
            Bloc::Separateur(x) => {
                let a = aspect::coupure(f);
                let h = blanc(&c) * c.taille;
                let d = if let Signe::Dessin { nom, .. } = x { aspect::dessin_coupure(f, nom) } else { None };
                s += &if *x == Signe::Blanc {
                    let v = aspect::vide(f);
                    format!("v({:.4}pt);", g.map_or(v, |g| g.lignes(v)))
                } else {
                    let x = d.map_or_else(|| q(x.texte()), |d| dessin(&d, a.couleur));
                    let x = t.prise("separateur", usize::MAX, x);
                    if let Some(g) = g {
                        let x = format!("block(width:100%,{{{}{x}}})", regles(f, &a, false));
                        s += &g.caler(a.avant, a.apres, 0.5, true, &x);
                        continue
                    }
                    format!(
                        "block(width:100%,above:{:.1}pt,below:{:.1}pt,sticky:true,{{{}{}}});\n",
                        a.avant + h,
                        a.apres + h,
                        regles(f, &a, false),
                        x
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
                for (i, t) in l.titres().enumerate() {
                    let r = t.niveau.saturating_sub(1) as f32 * 5.0;
                    let nom = if f.table.gras && t.niveau == 1 {
                        format!("strong({})", q(&t.ligne()))
                    } else {
                        q(&t.ligne())
                    };
                    let (lien, folio) = match &l.extrait {
                        None => (format!("<{}>", t.ancre), format!("context folio-de(locate(<{}>).page())", t.ancre)),
                        Some(x) => {
                            let n = &x.titres[i].1;
                            ("\"catulla:table//0\"".into(), q(if n.is_empty() { "…" } else { n }))
                        }
                    };
                    s += &format!(
                        "block(width:100%,above:{:.1}pt,below:0pt,inset:(left:{r}mm),link({lien},grid(columns:(1fr,auto),column-gutter:2mm,align:(left+bottom,right+bottom),{{{nom};box(width:1fr,baseline:0.25em,repeat(gap:0.25em,\".\"))}},{folio})));",
                        if t.niveau == 1 { 8.0 } else { 4.0 }
                    )
                }
                s += "};\n"
            }
        } }
        if t.chapitre { s += &deposer(&mut t.notes, f) }
        if t.fin && i + 1 == l.parties.len() && l.extrait.as_ref().is_none_or(|x| x.finit) {
            s += &deposer(&mut t.notes, f)
        }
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
    composer_de(l, false, false)
}
/// Les pages de l'aperçu, où chaque élément se laisse désigner.
pub fn ecran(l: &Livre) -> Res<Vec<u8>> { octets(&l.meta.id, &composer_de(l, true, false)?, None) }
fn composer_de(l: &Livre, ecran: bool, fond: bool) -> Res<PagedDocument> {
    let fichiers = |l: &Livre| -> Fichiers {
        let du_format = l.format.images.iter()
            .filter_map(|(k, v)| Some((k.clone(), Bytes::new(parure::donnees(v)?.1))));
        du_format.chain(l.images.iter().map(|(k, i)| (nom(k, i), Bytes::new(Octets(i.clone()))))).collect()
    };
    let r = mettre_en_pages_avec(source_de(l, ecran), fichiers(l), fond);
    if !matches!(&r, Err(e) if e.detail == PANIQUE) { return r }
    let coupable = l.parties.iter().find(|p| {
        let seul = Livre { parties: vec![(*p).clone()], ..l.clone() };
        mettre_en_pages_avec(source_de(&seul, ecran), fichiers(l), fond).is_err_and(|e| e.detail == PANIQUE)
    });
    match coupable {
        Some(p) if !p.titre.is_empty() => err("composition_dans", &p.titre),
        _ => err("composition", "")
    }
}
/// Nom d'une image du texte dans la source : son extension dit comment la lire.
fn nom(cle: &str, i: &Image) -> String { format!("texte-{cle}.{}", i.ext) }
/// Les octets d'une image, partagés avec le livre.
struct Octets(std::sync::Arc<Image>);
impl AsRef<[u8]> for Octets { fn as_ref(&self) -> &[u8] { &self.0.octets } }
const PANIQUE: &str = "panique";
/// Une source Typst, écrite par nous, devient des pages. Dans un fil à grande pile : la composition est récursive, et les fils de l'application ont une pile courte.
pub fn mettre_en_pages(source: String) -> Res<PagedDocument> { mettre_en_pages_avec(source, Fichiers::new(), false) }
/// Un travail de fond prend un tiers des cœurs : l'aperçu, qui se compose en même temps, garde les autres.
fn mettre_en_pages_avec(source: String, fichiers: Fichiers, fond: bool) -> Res<PagedDocument> {
    static FOND: std::sync::OnceLock<Option<rayon::ThreadPool>> = std::sync::OnceLock::new();
    let part = fond.then(|| FOND.get_or_init(|| {
        let n = std::thread::available_parallelism().map_or(1, |n| n.get() / 3).max(1);
        rayon::ThreadPoolBuilder::new().num_threads(n).stack_size(64 << 20).build().ok()
    }).as_ref()).flatten();
    std::thread::scope(|s| std::thread::Builder::new().stack_size(64 << 20)
            .spawn_scoped(s, || match part {
                Some(p) => p.install(|| composer_ici(source, fichiers)),
                None => composer_ici(source, fichiers)
            })
            .map_err(Erreur::from)?
            .join()
            .unwrap_or_else(|_| Err(Erreur { code: "composition", detail: PANIQUE.into() })))
}
/// Rend la mémoire gardée entre deux compositions, qui sert à rafraîchir l'aperçu sans tout refaire.
pub fn liberer() { typst::comemo::evict(0) }
fn composer_ici(source: String, fichiers: Fichiers) -> Res<PagedDocument> {
    let m = Monde {
        fichiers,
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
    composer(l).map(|d| folios_de(l, &d)).unwrap_or_default()
}
/// Pages, début de chaque partie et folio de chaque titre, tirés du livre composé.
pub fn compter(l: &Livre) -> Res<super::Pages> {
    let d = composer_de(l, false, true)?;
    let mut f = folios_de(l, &d);
    let ou = |nom: &str| d.introspector.query(&Selector::Label(Label::construct(nom.into())))
        .iter()
        .filter_map(|e| Some(d.introspector.page(e.location()?).get()))
        .collect::<Vec<_>>();
    Ok(super::Pages {
        total: d.pages.len(),
        debuts: ou("d"),
        corps: ou("corps").first().copied().unwrap_or(0),
        folios: l.titres().map(|t| f.remove(&t.ancre).unwrap_or_default()).collect()
    })
}
/// Le texte d'une page composée, dans l'ordre où il s'y trouve.
pub fn texte_de(d: &PagedDocument, page: usize) -> String {
    fn va(f: &typst::layout::Frame, s: &mut String) {
        for (_, x) in f.items() {
            match x {
                typst::layout::FrameItem::Group(g) => va(&g.frame, s),
                typst::layout::FrameItem::Text(t) => { s.push_str(&t.text); s.push(' ') }
                _ => {}
            }
        }
    }
    let mut s = String::new();
    if let Some(p) = d.pages.get(page) { va(&p.frame, &mut s) }
    s
}
/// Les morceaux de texte d'une page : la hauteur de leur ligne d'écriture depuis le haut de la feuille, et leur taille, en points.
pub fn lignes_de(d: &PagedDocument, page: usize) -> Vec<(f32, f32)> {
    fn va(f: &typst::layout::Frame, y: f64, v: &mut Vec<(f32, f32)>) {
        for (p, x) in f.items() {
            let y = y + p.y.to_pt();
            match x {
                typst::layout::FrameItem::Group(g) => va(&g.frame, y + g.transform.ty.to_pt(), v),
                typst::layout::FrameItem::Text(t) => v.push((y as f32, t.size.to_pt() as f32)),
                _ => {}
            }
        }
    }
    let mut v = vec![];
    if let Some(p) = d.pages.get(page) { va(&p.frame, 0.0, &mut v) }
    v
}
fn folios_de(l: &Livre, d: &PagedDocument) -> HashMap<String, String> {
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
