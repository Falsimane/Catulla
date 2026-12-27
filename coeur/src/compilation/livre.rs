//! Représentation intermédiaire du livre, et son assemblage depuis le projet. Les sept rendus partent d'ici.
use super::{aspect, format::*, variables::{self, Compteurs, Faits}, Demande, Barre, Alerte, Source};
use crate::modele::*;
use regex::Regex;
use serde_json::Value;
use std::{collections::{HashMap, HashSet}, sync::Arc};
use uuid::Uuid;

pub const ITALIQUE: u16 = 1;
pub const GRAS: u16 = 2;
pub const SOULIGNE: u16 = 4;
pub const BARRE: u16 = 8;
pub const EXPOSANT: u16 = 16;
pub const INDICE: u16 = 32;
pub const CAPITALES: u16 = 64;
pub const CODE: u16 = 128;
pub const MARQUES: [(&str, u16); 8] = [
    ("italique", ITALIQUE),
    ("gras", GRAS),
    ("souligne", SOULIGNE),
    ("barre", BARRE),
    ("exposant", EXPOSANT),
    ("indice", INDICE),
    ("capitales", CAPITALES),
    ("code", CODE)
];
#[derive(Clone, Debug, PartialEq)]
pub enum Span { Texte {
    t: String,
    m: u16,
    lien: Option<String>,
    langue: Option<String>
}, Saut, /// Numéro et texte de la note.
    Note(usize, Vec<Span>),
    /// Borne d'un commentaire à exporter (DOCX, ODT) : son numéro, et si le passage commence ou finit.
    Commentaire(usize, bool) }
impl Span {
    pub fn texte(t: impl Into<String>) -> Self { Span::Texte { t: t.into(), m: 0, lien: None, langue: None } }
    pub fn mots(&self) -> usize {
        match self {
            Span::Texte { t, .. } => t.split_whitespace().count(),
            Span::Note(_, n) => n.iter().map(Span::mots).sum(),
            _ => 0
        }
    }
}
/// Ce qu'est une ligne de l'ouverture : chacune peut avoir son allure.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)] pub enum Role { Numero, Titre, Suite }
#[derive(Clone, Debug, PartialEq)] pub struct Ligne { pub role: Role, pub t: String }
#[derive(Clone, Debug, PartialEq)]
pub struct Titre { pub niveau: u8, pub lignes: Vec<Ligne>, pub mep: usize, pub ancre: String, pub blancs: u8 }
impl Titre {
    pub fn textes(&self) -> impl Iterator<Item = &str> { self.lignes.iter().map(|l| l.t.as_str()) }
    /// Sur une ligne, pour les tables, les en-têtes et Markdown.
    pub fn ligne(&self) -> String { self.textes().collect::<Vec<_>>().join(" – ") }
}
/// Ce qui sépare deux scènes. Un dessin garde de quoi s'écrire dans une sortie en texte.
#[derive(Clone, Debug, PartialEq)] pub enum Signe { Blanc, Texte(String), Dessin { nom: String, repli: String } }
impl Signe {
    fn nouveau(dessin: &str, texte: String) -> Self {
        if !dessin.is_empty() {
            Signe::Dessin { nom: dessin.into(), repli: if texte.trim().is_empty() { "* * *".into() } else { texte } }
        } else if texte.is_empty() {
            Signe::Blanc
        } else {
            Signe::Texte(texte)
        }
    }
    /// Vide : une ligne blanche.
    pub fn texte(&self) -> &str {
        match self { Signe::Blanc => "", Signe::Texte(t) | Signe::Dessin { repli: t, .. } => t }
    }
}
#[derive(Clone, Debug, PartialEq)]
pub enum Bloc {
    Titre(Titre),
    Para(Para),
    Separateur(Signe),
    Image(Figure),
    Table,
}
/// Une part de la ligne, ou une page à elle.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)] pub enum Taille { Petite, #[default] Moyenne, Grande, Page }
impl Taille {
    fn lire(s: Option<&str>) -> Self {
        [Taille::Petite, Taille::Grande, Taille::Page].into_iter()
            .find(|t| s == Some(t.nom()))
            .unwrap_or_default()
    }
    pub fn nom(self) -> &'static str {
        match self {
            Taille::Petite => "petite",
            Taille::Moyenne => "moyenne",
            Taille::Grande => "grande",
            Taille::Page => "page"
        }
    }
    /// Part de la ligne qu'elle occupe, comme dans l'éditeur (`style.css`).
    pub fn part(self) -> f32 { match self { Taille::Petite => 0.35, Taille::Moyenne => 0.6, _ => 1.0 } }
}
/// Une image posée entre deux paragraphes. `cle` nomme son fichier ; `l` et `h` sont ses points d'image. `doc`, `titre` et `rang` la retrouvent dans le projet : le combientième du texte, ou rien dans des notes.
#[derive(Clone, Debug, PartialEq)]
pub struct Figure {
    pub cle: String,
    pub taille: Taille,
    pub legende: Vec<Span>,
    pub desc: String,
    pub l: f32,
    pub h: f32,
    pub doc: Uuid,
    pub titre: String,
    pub rang: Option<usize>, pub ext: String
}
impl Figure {
    /// Pour qui ne voit pas l'image : la description, sinon la légende.
    pub fn decrite(&self) -> String {
        if self.desc.is_empty() {
            brut(&self.legende, false).replace('\n', " ").trim().into()
        } else {
            self.desc.clone()
        }
    }
}
/// `tete` et `queue` : premier et dernier d'une suite de même style. `nu` : sans retrait de première ligne. `lettrine` : hauteur de la première lettre, en lignes.
#[derive(Clone, Debug, PartialEq)]
pub struct Para {
    pub style: &'static str,
    pub mep: usize,
    pub spans: Vec<Span>,
    pub premier: bool,
    pub tete: bool,
    pub queue: bool,
    pub nu: bool,
    pub lettrine: u8
}
impl Para {
    /// Un paragraphe seul de son style, étranger à toute mise en page.
    pub fn seul(style: &'static str, t: impl Into<String>) -> Self {
        Para {
            style,
            mep: usize::MAX,
            spans: vec![Span::texte(t)],
            premier: true,
            tete: true,
            queue: true,
            nu: false,
            lettrine: 0
        }
    }
}
/// La première lettre, avec le guillemet qui l'ouvre, ses accents de mise en forme, et le reste du paragraphe. Un tiret de dialogue n'en a pas.
pub fn initiale(v: &[Span]) -> Option<(String, u16, Vec<Span>)> {
    let i = v.iter().position(|s| !matches!(s, Span::Commentaire(..)))?;
    let Span::Texte { t, m, lien: None, langue } = &v[i] else { return None };
    if m & (CODE | EXPOSANT | INDICE) != 0 { return None }
    let ouvrant = |c: char| matches!(c, '«' | '“' | '‘' | '"' | '(' | '[');
    let mut fin = 0;
    for c in t.chars() {
        if ouvrant(c) || fin > 0 && c.is_whitespace() { fin += c.len_utf8() } else { break }
    }
    let c = t[fin..].chars().next().filter(|c| c.is_alphanumeric())?;
    fin += c.len_utf8();
    // Les accents écrits à part restent avec leur lettre.
    fin += t[fin..].chars().take_while(|c| matches!(*c as u32, 0x300..=0x36f)).map(char::len_utf8).sum::<usize>();
    let mut r = v.to_vec();
    r[i] = Span::Texte { t: t[fin..].into(), m: *m, lien: None, langue: langue.clone() };
    Some((t[..fin].into(), m & (ITALIQUE | GRAS), souder(r)))
}
/// Ce qui ouvre une lettrine, et la lettre : un guillemet garde la taille du texte, posé sur la première ligne.
pub fn ouvrant(i: &str) -> (&str, &str) { i.split_at(i.find(char::is_alphanumeric).unwrap_or(0)) }
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Zone { Liminaire, Corps, Finale }
/// Suite de blocs qui commence sur une nouvelle page (ou au début du livre).
#[derive(Clone, Debug)]
pub struct Partie { pub zone: Zone, pub saut: Saut, pub titre: String, pub blocs: Vec<Bloc>, pub page_de_titre: bool, /// Documents qui s'y trouvent, dans l'ordre, et le bloc où chacun commence.
    pub docs: Vec<(Uuid, usize)> }
impl Partie {
    /// Les documents qui commencent à ce bloc, pour l'aperçu.
    pub fn commence(&self, bloc: usize) -> String {
        self.docs.iter().filter(|d| d.1 == bloc).map(|d| d.0.to_string()).collect::<Vec<_>>().join("+")
    }
    /// Rien que des images en pleine page : ni bandes, ni folio, et toujours en face de ce qui suit.
    pub fn est_planche(&self) -> bool {
        !self.blocs.is_empty() && self.blocs.iter().all(|b| matches!(b, Bloc::Image(x) if x.taille == Taille::Page))
    }
}
#[derive(Clone, Debug, Default)]
pub struct Meta {
    pub titre: String,
    pub titre_court: String,
    pub sous_titre: String,
    pub auteur: String,
    pub editeur: String,
    pub isbn: String,
    pub langue: String,
    pub description: String,
    pub sujets: Vec<String>,
    pub droits: String,
    pub date: String,
    pub id: String,
    pub serie: String,
    /// Vide si la série n'a pas de numéros, ou s'il n'y a pas de série.
    pub tome: String
}
impl Meta {
    /// « Tome 2 », dans la langue du livre.
    pub fn tome_dit(&self) -> String {
        let mot = if self.langue.to_lowercase().starts_with("en") { "Book" } else { "Tome" };
        if self.tome.is_empty() { String::new() } else { format!("{mot} {}", self.tome) }
    }
}
#[derive(Clone, Debug)]
pub struct Image { pub ext: String, pub octets: Vec<u8> }
#[derive(Clone)]
pub struct Livre { pub meta: Meta, pub format: Format, pub parties: Vec<Partie>, pub notes: PlaceNotes, pub couverture: Option<Image>, pub faits: Faits, pub alertes: Vec<Alerte>, pub sections: usize, /// Texte et date des commentaires demandés, dans l'ordre de leurs numéros.
    pub commentaires: Vec<(String, i64)>,
    /// Les images du texte, par leur clé. Vide tant que `illustration::charger` n'est pas passé : leur place reste, sans dessin.
    pub images: HashMap<String, Arc<Image>>,
    /// Quand seule une partie du livre se montre : où elle se trouve, et tous les titres.
    pub extrait: Option<Extrait> }
#[derive(Clone, Default)]
pub struct Extrait { /// Page où commence l'extrait, puis page où recommence le compte ; zéro : inconnue.
    pub page: usize, pub corps: usize, /// L'extrait va jusqu'à la fin du livre.
    pub finit: bool, /// Pages blanches à poser devant l'extrait : une page de gauche doit y rester à gauche.
    pub blanches: usize, /// Combien d'images le livre a montrées avant lui.
    pub figures: usize, /// Tous les titres du livre, avec leur folio s'il est connu.
    pub titres: Vec<(Titre, String)> }
impl Livre {
    /// Les titres de la table. Un extrait montre la table entière.
    pub fn titres(&self) -> impl Iterator<Item = &Titre> {
        let tous = self.extrait.as_ref().map(|e| e.titres.as_slice()).unwrap_or_default();
        let dedans = self.dedans().filter(|_| self.extrait.is_none());
        tous.iter().map(|t| &t.0).chain(dedans)
    }
    /// Les titres des parties présentes.
    pub fn dedans(&self) -> impl Iterator<Item = &Titre> {
        let n = self.format.table.niveaux;
        self.parties.iter().flat_map(|p| &p.blocs).filter_map(move |b| match b {
            Bloc::Titre(t) if t.niveau > 0 && t.niveau <= n && !t.lignes.is_empty() => Some(t),
            _ => None
        })
    }
    pub fn mep(&self, i: usize) -> Option<&MiseEnPage> { self.format.mises_en_page.get(i) }
    /// Un avertissement de plus ; le même deux fois se compte.
    pub fn alerter(&mut self, code: &'static str, detail: &str) { alerter(&mut self.alertes, code, detail) }
}
fn alerter(l: &mut Vec<Alerte>, code: &'static str, detail: &str) {
    match l.iter_mut().find(|a| a.code == code && a.detail == detail) {
        Some(a) => a.n += 1,
        None => l.push(Alerte::nouvelle(code, detail))
    }
}

pub const PARTIE: &str = "partie";
pub const CHAPITRE: &str = "chapitre";
pub const SCENE: &str = "scene";
pub const LIMINAIRE: &str = "liminaire";
/// Type de section d'un document : choix manuel, sinon table du projet par niveau, sinon rôle dans l'arbre.
pub fn type_de(
    d: &Document,
    n: &Noeud,
    niveau: usize,
    reglages: &serde_json::Map<String, Value>,
    genre: impl Fn(Uuid) -> Genre
) -> String {
    let types = reglages.get("typesSection").and_then(Value::as_array);
    let connu = |id: &str| types.is_some_and(|l| l.iter().any(|x| x["id"] == id));
    if let Some(t) = d.type_section.as_deref().filter(|t| connu(t)) { return t.into() }
    let dossier = d.genre == Genre::Dossier;
    let table = &reglages.get("structure").cloned().unwrap_or(Value::Null)[if dossier { "dossiers" } else { "textes" }];
    if let Some(l) = table.as_array() {
        if let Some(t) = l.get(niveau.clamp(1, l.len().max(1)) - 1)
            .and_then(Value::as_str)
            .filter(|t| connu(t)) { return t.into() }
    }
    match (dossier, niveau) {
        (true, 1) if n.enfants.iter().any(|e| genre(e.id) == Genre::Dossier) => PARTIE,
        (true, 1 | 2) | (false, 1) => CHAPITRE,
        _ => SCENE
    }.into()
}

struct Regle(Regex, String);
struct Ctx<'a> { d: &'a Demande, f: &'a Format, regles: Vec<Regle>, notes: usize, faits: Faits, noms: HashMap<String, String>, alertes: Vec<Alerte>, source: &'a Source, commentaires: Vec<(String, i64)>, /// Commentaire du document en cours : numéro (0 : pas commencé), morceaux de texte encore à venir.
    suivis: HashMap<String, (usize, usize)> }
struct Section<'a> { doc: &'a Document, type_: String, emis: bool }

fn regles(l: &[Remplacement], alertes: &mut Vec<Alerte>) -> Vec<Regle> {
    l.iter().filter(|r| r.actif && !r.de.is_empty()).filter_map(|r| {
        let m = if r.regex { r.de.clone() } else { regex::escape(&r.de) };
        let m = if r.mot_entier { format!(r"(?:\b{{start}}|^)(?:{m})(?:\b{{end}}|$)") } else { m };
        match regex::RegexBuilder::new(&m).case_insensitive(!r.casse).size_limit(1 << 20).build() {
            Ok(x) => Some(Regle(x, if r.regex { r.par.clone() } else { r.par.replace('$', "$$") })),
            Err(_) => { alertes.push(Alerte::nouvelle("remplacement_invalide", &r.de)); None }
        }
    }).collect()
}
/// Applique les remplacements à travers les changements de mise en forme ; le texte mis à la place prend celle de son début.
fn remplacer(v: &mut Vec<Span>, regles: &[Regle]) {
    for Regle(re, par) in regles {
        let mut i = 0;
        while i < v.len() {
            if !matches!(v[i], Span::Texte { .. }) { i += 1; continue }
            let j = (i..v.len()).find(|j| !matches!(v[*j], Span::Texte { .. })).unwrap_or(v.len());
            let tout: String = v[i..j].iter()
                .map(|s| if let Span::Texte { t, .. } = s { t.as_str() } else { "" })
                .collect();
            if !re.is_match(&tout) { i = j; continue }
            let mut coupes = vec![];
            let mut p = 0;
            for s in &v[i..j] {
                if let Span::Texte { t, .. } = s { coupes.push((p, p + t.len(), s.clone())); p += t.len(); }
            }
            let mut sortie: Vec<Span> = vec![]; let mut ajoute = |a: usize, b: usize, neuf: Option<String>| {
                if let Some(n) = neuf {
                    if n.is_empty() { return }
                    let s = &coupes.iter().find(|c| a < c.1).or(coupes.last()).unwrap().2;
                    if let Span::Texte {
                        m,
                        lien,
                        langue,
                        ..
                    } = s {
                        sortie.push(Span::Texte { t: n, m: *m, lien: lien.clone(), langue: langue.clone() })
                    }
                    return
                }
                for (x, y, s) in &coupes {
                    let (d, f) = (a.max(*x), b.min(*y));
                    if d < f {
                        if let Span::Texte {
                            m,
                            lien,
                            langue,
                            ..
                        } = s {
                            sortie.push(Span::Texte {
                                t: tout[d..f].into(),
                                m: *m,
                                lien: lien.clone(),
                                langue: langue.clone()
                            })
                        }
                    }
                }
            };
            let mut fin = 0;
            for c in re.captures_iter(&tout) {
                let m = c.get(0).unwrap();
                if m.is_empty() { continue }
                ajoute(fin, m.start(), None);
                let mut n = String::new();
                c.expand(par, &mut n);
                ajoute(m.start(), m.end(), Some(n));
                fin = m.end();
            }
            ajoute(fin, tout.len(), None);
            let l = sortie.len(); v.splice(i..j, sortie); i += l;
        }
    }
}
/// Réunit les morceaux de même mise en forme.
fn souder(v: Vec<Span>) -> Vec<Span> {
    let mut r: Vec<Span> = vec![];
    for s in v {
        if let (Some(Span::Texte { t: a, m, lien, langue }), Span::Texte {
            t,
            m: m2,
            lien: l2,
            langue: g2
        }) = (r.last_mut(), &s) {
            if m == m2 && lien == l2 && langue == g2 { a.push_str(t); continue }
        }
        if matches!(&s, Span::Texte { t, .. } if t.is_empty()) { continue }
        r.push(s)
    }
    r
}
fn blanc(c: char) -> bool { matches!(c, ' ' | '\t' | '\n' | '\r') }
pub fn brut(v: &[Span], notes: bool) -> String {
    v.iter().map(|s| match s {
        Span::Texte { t, .. } => t.clone(),
        Span::Saut => "\n".into(),
        Span::Note(_, n) => if notes { brut(n, false) } else { String::new() },
        Span::Commentaire(..) => String::new()
    }).collect()
}

impl Ctx<'_> {
    fn spans(&mut self, c: &Value, dans_note: bool, sec: Option<&Section>) -> Vec<Span> {
        let mut v = vec![]; let o = &self.d.options;
        for x in c.as_array().map_or(&[][..], |v| v) {
            match x["type"].as_str() {
                Some("saut_ligne") => v.push(Span::Saut),
                Some("note") if dans_note || o.sans_notes => {}
                Some("note") => {
                    self.notes += 1;
                    let n = self.notes;
                    let s = self.spans(&x["content"], true, sec);
                    if brut(&s, false).trim().is_empty() { self.notes -= 1 } else { v.push(Span::Note(n, s)) }
                }
                _ => {
                    let Some(t) = x["text"].as_str() else { continue };
                    let (mut m, mut lien, mut langue) = (0, None, None);
                    let mut finis = vec![];
                    if !dans_note { for k in x["marks"].as_array().map_or(&[][..], |v| v).iter().filter(|k| k["type"] == "commentaire") { let Some((n, reste)) = k["attrs"]["id"].as_str().and_then(|i| self.suivis.get_mut(i)) else { continue };
                        if *n == 0 {
                            self.commentaires.push((
                                k["attrs"]["texte"].as_str().unwrap_or("").into(),
                                k["attrs"]["date"].as_i64().unwrap_or(0)
                            ));
                            *n = self.commentaires.len();
                            v.push(Span::Commentaire(*n, true))
                        } *reste -= 1;
                        if *reste == 0 { finis.push(Span::Commentaire(*n, false)) } } }
                    for k in x["marks"].as_array().map_or(&[][..], |v| v) {
                        match k["type"].as_str().unwrap_or("") {
                            "lien" => lien = k["attrs"]["href"].as_str()
                                .filter(|h| crate::echange::markdown::lien_permis(h))
                                .map(str::to_string),
                            "langue" => langue = k["attrs"]["code"].as_str().map(str::to_string),
                            "caractere" => m |= k["attrs"]["id"].as_str()
                                .and_then(|i| aspect::style_du_livre(self.f, i))
                                .filter(|s| s.caractere)
                                .map_or(0, |s| accents(&s.allure)),
                            n => if let Some(b) = MARQUES.iter().find(|x| x.0 == n) { m |= b.1 }
                        }
                    }
                    if m & BARRE != 0 {
                        match o.barre {
                            Barre::Garder => {}
                            Barre::Supprimer => { v.append(&mut finis); continue }
                            Barre::Normal => m &= !BARRE
                        }
                    }
                    if o.sans_liens { lien = None }
                    if o.souligne_en_italique && m & SOULIGNE != 0 {
                        m = m & !SOULIGNE | ITALIQUE
                    } else if o.italique_en_souligne && m & ITALIQUE != 0 {
                        m = m & !ITALIQUE | SOULIGNE
                    }
                    v.push(Span::Texte { t: t.into(), m, lien, langue }); v.append(&mut finis)
                }
            }
        }
        remplacer(&mut v, &self.regles); let mut v = souder(v);
        for s in &mut v {
            if let Span::Texte {
                t,
                m,
                ..
            } = s {
                if *m & CODE == 0 && t.contains('{') { *t = self.remplir(t, sec, None) }
            }
        }
        v
    }
    fn remplir(&mut self, t: &str, sec: Option<&Section>, n: Option<usize>) -> String {
        let locales = |cle: &str| -> Option<String> {
            let d = sec?.doc;
            Some(match cle {
                "section" => d.titre.clone(),
                "synopsis" => d.synopsis.clone(),
                "statut" => d.statut.as_ref().map(|x| self.noms.get(x).unwrap_or(x).clone()).unwrap_or_default(),
                "etiquette" => d.etiquette.as_ref().map(|x| self.noms.get(x).unwrap_or(x).clone()).unwrap_or_default(),
                _ => return None
            })
        };
        let (r, inconnues) = variables::remplir(t, &self.faits, n, locales);
        for i in inconnues { self.alerte("variable_inconnue", &i) }
        r
    }
    fn alerte(&mut self, code: &'static str, detail: &str) {
        alerter(&mut self.alertes, code, detail)
    }
}
/// Style d'un paragraphe ; un style retiré du projet redevient du corps.
fn style(f: &Format, s: &str) -> &'static str {
    aspect::PARAGRAPHES.into_iter()
        .find(|x| *x == s)
        .or_else(|| aspect::style_du_livre(f, s).filter(|x| !x.caractere).map(|x| x.id))
        .unwrap_or("corps")
}
/// Accents d'un style de caractères, écrits comme ceux posés à la main : les cinq sorties les connaissent.
fn accents(a: &Allure) -> u16 {
    [
        (a.gras, GRAS),
        (a.italique, ITALIQUE),
        (a.capitales, CAPITALES),
        (a.souligne, SOULIGNE),
        (Some(a.police.as_deref() == Some("fixe")), CODE)
    ].iter().filter(|x| x.0 == Some(true)).map(|x| x.1).sum()
}
fn casse(t: &str, c: Casse) -> String { if c == Casse::Majuscules { t.to_uppercase() } else { t.into() } }
/// Les premiers mots en petites capitales ; ponctuation et guillemets d'ouverture ne comptent pas.
fn premiers_mots(v: Vec<Span>, n: u8) -> Vec<Span> {
    let mut reste = n as usize; let mut r = vec![];
    for s in v { match s { Span::Texte { t, m, lien, langue } if reste > 0 && m & CODE == 0 => {
        let mut coupe = t.len(); let mut dans = false;
        for (i, c) in t.char_indices() {
            if c.is_whitespace() {
                if dans { reste -= 1; dans = false; if reste == 0 { coupe = i; break } }
            } else if c.is_alphanumeric() {
                dans = true
            }
        }
        r.push(Span::Texte { t: t[..coupe].into(), m: m | CAPITALES, lien: lien.clone(), langue: langue.clone() });
        r.push(Span::Texte { t: t[coupe..].into(), m, lien, langue });
    } s => r.push(s) } } souder(r)
}

/// Ce qui précède un paragraphe qui commence quelque chose.
#[derive(Clone, Copy, PartialEq)] enum Debut { Page, Ouverture(usize), Coupure }
struct Assemble<'a> { f: &'a Format, parties: Vec<Partie>, /// Du texte de section attend, dans la partie en cours, un éventuel séparateur.
    texte_avant: bool,
    attente: Option<Signe>,
    premier: Option<Debut>,
    /// Mise en page dont la première lettre et les premiers mots attendent leur texte ; `usize::MAX` : la sienne.
    lettre: Option<usize>, /// Planches glissées devant un chapitre déjà ouvert.
    glissees: usize }
impl Assemble<'_> {
    fn pousser(&mut self, b: Bloc) {
        if self.parties.is_empty() {
            self.parties.push(Partie {
                zone: Zone::Corps,
                saut: Saut::Aucun,
                titre: String::new(),
                blocs: vec![],
                page_de_titre: false,
                docs: vec![]
            })
        }
        self.parties.last_mut().unwrap().blocs.push(b)
    }
    fn para(&mut self, style: &'static str, mep: usize, spans: Vec<Span>) {
        // Un séparateur n'est posé qu'entre deux textes : jamais en tête ni en fin de chapitre, jamais deux de suite.
        if let Some(s) = self.attente.take() {
            if self.texte_avant { self.pousser(Bloc::Separateur(s)); self.premier = Some(Debut::Coupure) }
        }
        let premier = self.premier.take();
        let (mut spans, mut lettrine, mut nu) = (spans, 0, false);
        if style == "corps" {
            let l = &self.f.mises_en_page;
            if let Some(o) = self.lettre.take() {
                if let Some(m) = l.get(o) { if m.premiers_mots > 0 { spans = premiers_mots(spans, m.premiers_mots) } }
                lettrine = l.get(if o == usize::MAX { mep } else { o }).map_or(0, |m| m.lettrine);
                if initiale(&spans).is_none() { lettrine = 0 }
            }
            let au_bord = |i: usize| l.get(i).is_some_and(|m| !m.alinea_premier);
            nu = lettrine > 0 || match premier {
                None => false,
                Some(Debut::Page) => au_bord(mep),
                Some(Debut::Ouverture(o)) => au_bord(mep) || au_bord(o),
                Some(Debut::Coupure) => self.f.coupure.sans_retrait.unwrap_or_else(|| au_bord(mep))
            };
        }
        self.pousser(Bloc::Para(Para {
            style,
            mep,
            spans,
            premier: premier.is_some(),
            tete: true,
            queue: true,
            nu,
            lettrine
        }));
        self.texte_avant = true;
    }
    /// Une image se pose entre deux textes, comme un paragraphe. Une page à part n'interrompt rien : ce qui attendait le texte suivant l'attend encore.
    fn image(&mut self, x: Figure) {
        if x.taille != Taille::Page {
            if let Some(s) = self.attente.take() {
                if self.texte_avant { self.pousser(Bloc::Separateur(s)); self.premier = Some(Debut::Coupure) }
            }
            self.texte_avant = true
        }
        self.pousser(Bloc::Image(x))
    }
    /// Des images en pleine page ouvrent une partie à elles. Avant le premier chapitre, elles n'en sont pas la page 1.
    fn planche(&mut self, zone: Zone, titre: &str, doc: Uuid, l: Vec<Figure>) {
        let p = Self::partie_planche(zone, &self.parties, titre, doc, l);
        self.partie(p.zone, p.saut, String::new());
        if let Some(d) = self.parties.last_mut() { *d = p }
    }
    /// Le chapitre vient de s'ouvrir sur son titre, sans un mot encore : la planche passe devant lui.
    fn glisser(&mut self, titre: &str, doc: Uuid, l: Vec<Figure>) {
        let i = self.parties.len() - 1;
        let p = Self::partie_planche(self.parties[i].zone, &self.parties[..i], titre, doc, l);
        self.parties.insert(i, p);
        self.glissees += 1
    }
    fn partie_planche(zone: Zone, avant: &[Partie], titre: &str, doc: Uuid, l: Vec<Figure>) -> Partie {
        let premiere = zone == Zone::Corps && !avant.iter().any(|p| p.zone == Zone::Corps);
        Partie {
            zone: if premiere { Zone::Liminaire } else { zone },
            saut: Saut::Page,
            titre: titre.into(),
            blocs: l.into_iter().map(Bloc::Image).collect(),
            page_de_titre: false,
            docs: vec![(doc, 0)]
        }
    }
    fn a_peine_ouverte(&self) -> bool {
        self.attente.is_none()
            && self.parties.last().is_some_and(|p| {
                !p.blocs.is_empty() && p.blocs.iter().all(|b| matches!(b, Bloc::Titre(_)))
            })
    }
    fn separer(&mut self, s: Signe) {
        match &self.attente { Some(a) if *a != Signe::Blanc => {} _ => self.attente = Some(s) }
    }
    fn partie(&mut self, zone: Zone, saut: Saut, titre: String) {
        self.parties.push(Partie { zone, saut, titre, blocs: vec![], page_de_titre: false, docs: vec![] });
        self.texte_avant = false;
        self.attente = None;
        self.premier = Some(Debut::Page);
        self.lettre = Some(usize::MAX)
    }
}

pub fn assembler(source: &Source, d: &Demande, f: &Format) -> Livre {
    let f = &Format { feuille: aspect::feuille(source.reglages.get("styles"), f), ..f.clone() };
    let mut alertes = vec![];
    let mut l: Vec<Remplacement> = d.remplacements.clone();
    l.extend(f.remplacements.iter().cloned());
    let regles = regles(&l, &mut alertes);
    let mut c = Ctx {
        d,
        f,
        regles,
        notes: 0,
        faits: Faits::default(),
        noms: source.noms.clone(),
        alertes,
        source,
        commentaires: vec![],
        suivis: HashMap::new()
    };
    // ——— Ce qui entre dans le livre ———
    let corps = c.sections(); let (lim, fin) = (c.annexes(d.liminaires), c.annexes(d.finales));
    let r = &d.livre;
    let ou = |a: &str,
    b: &str| if a.trim().is_empty() { b.trim().to_string() } else { a.trim().to_string() };
    let titre = ou(&r.titre, &source.titre);
    let meta = Meta {
        titre_court: ou(&r.titre_court, &titre),
        titre,
        sous_titre: ou(&r.sous_titre, ""),
        auteur: ou(&r.auteur, &source.auteur),
        editeur: ou(&r.editeur, ""),
        isbn: ou(&r.isbn, ""),
        langue: ou(&r.langue, "fr"),
        description: ou(&r.description, ""),
        sujets: r.sujets.split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect(),
        droits: ou(&r.droits, ""),
        date: ou(&r.date, ""),
        id: source.id.to_string(),
        tome: if r.tome == 0 || r.serie.trim().is_empty() { String::new() } else { r.tome.to_string() },
        serie: ou(&r.serie, "")
    };
    let (mut mots, mut signes) = (0, 0);
    for s in corps.iter().filter(|s| s.emis) { let (a, b) = compter(&s.doc.corps()); mots += a; signes += b }
    c.faits = Faits::nouveaux(&meta, &r.coordonnees, mots, signes);
    if meta.auteur.is_empty() { c.alerte("sans_auteur", "") }
    if !corps.iter().any(|s| s.emis) { c.alerte("livre_vide", "") }
    // ——— Assemblage ———
    let mut a = Assemble {
        f,
        parties: vec![],
        texte_avant: false,
        attente: None,
        premier: Some(Debut::Page),
        lettre: Some(usize::MAX),
        glissees: 0
    };
    let mut comptes = Compteurs::default();
    if !d.options.sans_page_de_titre && f.page_de_titre != PageTitre::Aucune && d.contenu.entier() {
        page_de_titre(&mut a, &mut c, f.page_de_titre, &meta, &r.coordonnees, !r.serie_cachee)
    }
    for (i, s) in lim.iter().enumerate() { section(&mut a, &mut c, s, Zone::Liminaire, &mut comptes, i == 0); }
    let table = d.options.table.unwrap_or(f.table.active) && d.contenu.entier();
    if table && !f.table.fin { a.partie(Zone::Liminaire, Saut::Page, f.table.titre.clone()); a.pousser(Bloc::Table) }
    let mut premiere = true;
    for s in &corps { section(&mut a, &mut c, s, Zone::Corps, &mut comptes, premiere); if s.emis { premiere = false } }
    if !f.fin.trim().is_empty() && d.contenu.entier() {
        let t = c.remplir(&f.fin, None, None);
        a.attente = Some(Signe::Blanc);
        a.para("centre", usize::MAX, vec![Span::texte(t)])
    }
    let mut premiere = true;
    for s in &fin { section(&mut a, &mut c, s, Zone::Finale, &mut comptes, premiere); premiere = false }
    if table && f.table.fin { a.partie(Zone::Finale, Saut::Page, f.table.titre.clone()); a.pousser(Bloc::Table) }
    a.parties.retain(|p| !p.blocs.is_empty());
    for p in &mut a.parties {
        let st: Vec<Option<&'static str>> = p.blocs.iter()
            .map(|b| if let Bloc::Para(q) = b { Some(q.style) } else { None })
            .collect();
        for (i, b) in p.blocs.iter_mut().enumerate() {
            if let Bloc::Para(q) = b {
                q.tete = i == 0 || st[i - 1] != st[i];
                q.queue = st.get(i + 1) != Some(&st[i])
            }
        }
    }
    if let Some(p) = a.parties.first_mut() { p.saut = Saut::Aucun }
    let couverture = d.couverture.and_then(|i| {
        let x = source.image(i);
        if x.is_none() { c.alerte("couverture_absente", "") }
        x
    });
    // Les en-têtes sont vérifiés avant tout rendu : une variable inconnue se voit avant l'export.
    let e = &f.entetes;
    for t in e.tete.iter().chain(&e.pied).chain(if f.page.vis_a_vis {
        [&e.tete_paire, &e.pied_paire].map(|x| x.as_slice())
    } else {
        [&[][..]; 2]
    }.into_iter().flatten()) {
        let (_, inc) = variables::remplir(
            t,
            &c.faits,
            None,
            |k| ["page", "pages", "chapitre"].contains(&k).then(String::new)
        );
        for i in inc { c.alerte("variable_inconnue", &i) }
    }
    let sections = corps.iter().filter(|s| s.emis).count() + lim.len() + fin.len();
    let mut l = Livre {
        meta,
        format: f.clone(),
        parties: a.parties,
        notes: d.options.notes.unwrap_or(f.notes),
        couverture,
        faits: c.faits,
        alertes: c.alertes,
        sections,
        commentaires: c.commentaires,
        images: HashMap::new(),
        extrait: None
    };
    if d.options.guillemets_droits { droits(&mut l) } l
}
/// Guillemets et apostrophes droits partout où le livre s'imprime : texte, notes, titres, en-têtes. L'espace collée au guillemet français s'en va avec lui.
fn droits(l: &mut Livre) {
    let r: Vec<Regle> = [
        ("«[\u{a0}\u{202f}\u{2009} ]?|[\u{a0}\u{202f}\u{2009} ]?»|[“”„‟]", "\""),
        ("[‘’‚‛]", "'")
    ].map(|(a, b)| Regle(Regex::new(a).unwrap(), b.into())).into();
    let mot = |t: &mut String| for Regle(re, p) in &r {
        if re.is_match(t) { *t = re.replace_all(t, p.as_str()).into_owned() }
    };
    fn va(v: &mut Vec<Span>, r: &[Regle]) {
        for s in v.iter_mut() { if let Span::Note(_, n) = s { va(n, r) } }
        remplacer(v, r);
        *v = souder(std::mem::take(v))
    }
    for p in &mut l.parties {
        mot(&mut p.titre);
        for b in &mut p.blocs {
            match b {
                Bloc::Titre(t) => t.lignes.iter_mut().for_each(|l| mot(&mut l.t)),
                Bloc::Para(q) => va(&mut q.spans, &r),
                Bloc::Separateur(Signe::Texte(t)) => mot(t),
                Bloc::Image(x) => { va(&mut x.legende, &r); mot(&mut x.desc) }
                Bloc::Separateur(_) | Bloc::Table => {}
            }
        }
    }
    l.faits.0.values_mut().for_each(mot);
    let e = &mut l.format.entetes;
    for v in [&mut e.tete, &mut e.pied, &mut e.tete_paire, &mut e.pied_paire] { v.iter_mut().for_each(mot) }
    mot(&mut l.format.table.titre)
}

impl<'a> Ctx<'a> {
    fn mep_de(&self, type_: &str) -> Option<String> {
        let nom = self.noms.get(type_).map(|n| n.to_lowercase()).unwrap_or_default();
        let id = self.d.associations.get(type_)
            .or_else(|| self.f.associations.get(type_))
            .or_else(|| self.f.associations.get(&nom))?;
        self.f.mise_en_page(id).map(|m| m.id.clone())
    }
    /// Tout le manuscrit dans l'ordre, chaque section marquée « émise » ou seulement comptée.
    fn sections(&mut self) -> Vec<Section<'a>> {
        let s = self.source;
        let p = &self.d.contenu;
        let choix: HashSet<Uuid> = p.ids.iter().copied().collect();
        let mut v = vec![];
        let mut medias = 0;
        // Documents de travail : ni la compilation ni les types de section ne les concernent.
        if p.quoi == "documents" {
            fn va<'a>(s: &'a Source, n: &Noeud, v: &mut Vec<Section<'a>>) {
                for e in &n.enfants {
                    if let Some(d) = s.docs.get(&e.id).filter(|d| !matches!(
                        d.genre,
                        Genre::Separateur | Genre::Media
                    )) {
                        v.push(Section { doc: d, type_: SCENE.into(), emis: true })
                    }
                    va(s, e, v)
                }
            }
            if let Some(m) = &s.manuscrit { va(s, m, &mut v) }
            return v
        }
        fn va<'a>(
            s: &'a Source,
            p: &super::Contenu,
            choix: &HashSet<Uuid>,
            n: &Noeud,
            niveau: usize,
            herite: bool,
            v: &mut Vec<Section<'a>>,
            medias: &mut usize
        ) {
            for e in &n.enfants {
                let Some(d) = s.docs.get(&e.id) else { continue }; let vise = choix.contains(&e.id);
                let emis = p.tout() || herite || (vise && (
                    p.quoi == "selection" || p.conteneur || e.enfants.is_empty()
                ));
                if d.inclure_compilation && d.genre != Genre::Separateur {
                    if d.genre == Genre::Media {
                        if emis { *medias += 1 }
                    } else {
                        v.push(Section {
                            doc: d,
                            type_: type_de(
                                d,
                                e,
                                niveau,
                                &s.reglages,
                                |i| s.docs.get(&i).map_or(Genre::Texte, |d| d.genre)
                            ),
                            emis
                        })
                    }
                }
                va(
                    s,
                    p,
                    choix,
                    e,
                    niveau + 1,
                    herite || (vise && (p.quoi != "selection" || p.sous_documents)),
                    v,
                    medias
                )
            }
        }
        if p.quoi == "collection" {
            self.collection(&choix, &mut v, &mut medias)
        } else if let Some(m) = &s.manuscrit {
            va(s, p, &choix, m, 1, choix.contains(&m.id), &mut v, &mut medias)
        }
        if medias > 0 { self.alerte("medias_ignores", &medias.to_string()) }
        if p.a_part { v.retain(|x| x.emis) } v
    }
    /// Dans l'ordre de la collection. Un document qu'elle cite garde son rang à elle, même rangé sous un dossier qu'elle cite aussi.
    fn collection(&mut self, choix: &HashSet<Uuid>, v: &mut Vec<Section<'a>>, medias: &mut usize) {
        let s = self.source;
        let p = &self.d.contenu;
        let mut places: HashMap<Uuid, (&'a Noeud, usize)> = HashMap::new();
        fn reperer<'a>(n: &'a Noeud, niveau: usize, m: &mut HashMap<Uuid, (&'a Noeud, usize)>) {
            for e in &n.enfants { m.insert(e.id, (e, niveau)); reperer(e, niveau + 1, m) }
        }
        if let Some(m) = &s.manuscrit { reperer(m, 1, &mut places) }
        #[allow(clippy::too_many_arguments)]
        fn poser<'a>(
            s: &'a Source,
            e: &'a Noeud,
            niveau: usize,
            tete: bool,
            sous: bool,
            choix: &HashSet<Uuid>,
            v: &mut Vec<Section<'a>>,
            medias: &mut usize
        ) {
            if !tete && choix.contains(&e.id) { return } let Some(d) = s.docs.get(&e.id) else { return };
            if d.inclure_compilation && d.genre != Genre::Separateur {
                if d.genre == Genre::Media {
                    *medias += 1
                } else {
                    v.push(Section {
                        doc: d,
                        type_: type_de(d, e, niveau, &s.reglages, |i| s.docs.get(&i).map_or(Genre::Texte, |d| d.genre)),
                        emis: true
                    })
                }
            }
            if sous { for x in &e.enfants { poser(s, x, niveau + 1, false, sous, choix, v, medias) } }
        }
        let (mut vus, mut dehors) = (HashSet::new(), 0);
        for i in p.ids.iter().filter(|i| vus.insert(**i)) {
            match places.get(i) {
                Some((e, n)) => poser(s, e, *n, true, p.sous_documents, choix, v, medias),
                None => dehors += 1
            }
        }
        if dehors > 0 { self.alerte("hors_manuscrit", &dehors.to_string()) }
    }
    fn annexes(&self, id: Option<Uuid>) -> Vec<Section<'a>> {
        let s = self.source;
        let mut v = vec![];
        let Some(n) = id.filter(|_| self.d.contenu.entier()).and_then(|i| s.annexes.get(&i)) else { return v };
        fn va<'a>(s: &'a Source, n: &Noeud, v: &mut Vec<Section<'a>>) {
            for e in &n.enfants {
                if let Some(d) = s.docs.get(&e.id).filter(|d| d.inclure_compilation && !matches!(
                    d.genre,
                    Genre::Media | Genre::Separateur
                )) {
                    let t = d.type_section.clone().filter(|t| s.noms.contains_key(t)).unwrap_or(LIMINAIRE.into());
                    v.push(Section { doc: d, type_: t, emis: true })
                }
                va(s, e, v)
            }
        }
        va(s, n, &mut v); v
    }
}

/// Un texte qui ne contient que des images en pleine page n'est pas un chapitre : ni titre, ni numéro.
fn que_des_planches(l: &[Value]) -> bool {
    let vide = |b: &Value| b["type"] != "separateur" && b["content"].as_array().is_none_or(|c| c.is_empty());
    let planche = |b: &Value| b["type"] == "image" && b["attrs"]["taille"] == "page";
    l.iter().any(planche) && l.iter().all(|b| planche(b) || b["type"] != "image" && vide(b))
}
/// Ce qu'un document donne au livre, dans l'ordre. Un paragraphe sans rien est une ligne vide.
enum Brique { Coupure, Para(&'static str, Vec<Span>), Image(Figure) }
impl Brique { fn est_vide(&self) -> bool { matches!(self, Brique::Para(_, v) if v.is_empty()) } }
/// Des images en pleine page au tout début d'un texte passent devant lui : la carte fait face à l'ouverture.
fn planches_de_tete(v: &mut Vec<Brique>) -> Vec<Figure> {
    let page = |b: &Brique| matches!(b, Brique::Image(x) if x.taille == Taille::Page);
    let n = v.iter().take_while(|b| page(b) || b.est_vide()).count();
    if !v[..n].iter().any(page) { return vec![] }
    v.drain(..n).filter_map(|b| if let Brique::Image(x) = b { Some(x) } else { None }).collect()
}
fn section(a: &mut Assemble, c: &mut Ctx, s: &Section, zone: Zone, comptes: &mut Compteurs, premiere: bool) {
    let avant = (a.parties.len() - a.glissees, a.parties.last().map_or(0, |p| p.blocs.len()));
    poser_section(a, c, s, zone, comptes, premiere);
    let k = if a.parties.len() - a.glissees != avant.0 { 0 } else { avant.1 };
    let ici = |p: &Partie| p.docs.iter().any(|d| d.0 == s.doc.id);
    // Une planche a déjà son document ; ce qui la suit ne l'a que s'il vient du même.
    let ailleurs = a.parties.iter().rev().take(2).any(ici);
    if let Some(p) = a.parties.last_mut().filter(|p| s.emis && !ici(p) && (!ailleurs || p.blocs.len() > k)) {
        // Ce qui sépare deux scènes n'est ni à l'une ni à l'autre.
        p.docs.push((s.doc.id, k + usize::from(matches!(p.blocs.get(k), Some(Bloc::Separateur(_))))))
    }
}
fn poser_section(a: &mut Assemble, c: &mut Ctx, s: &Section, zone: Zone, comptes: &mut Compteurs, premiere: bool) {
    let id = c.mep_de(&s.type_); let f = c.f;
    let i = match &id { Some(i) => f.mises_en_page.iter().position(|m| m.id == *i).unwrap(), None => usize::MAX };
    let nu = MiseEnPage::default();
    let m = f.mises_en_page.get(i).unwrap_or(&nu);
    if id.is_none() && s.emis {
        let n = c.noms.get(&s.type_).cloned().unwrap_or_else(|| s.type_.clone());
        c.alerte("type_sans_mise_en_page", &n)
    }
    let coupe = |a: &Assemble| m.saut != Saut::Aucun
        || (premiere && !a.parties.is_empty())
        || a.parties.last().is_none_or(|p| p.zone != zone || p.est_planche());
    if m.texte && !(m.synopsis || m.notes || m.metadonnees) && que_des_planches(&s.doc.contenu) {
        if !s.emis { return }
        let l: Vec<Figure> = c.blocs(&s.doc.contenu, s, true).into_iter()
            .filter_map(|b| if let Brique::Image(x) = b { Some(x) } else { None })
            .collect();
        if l.is_empty() { return }
        let nom = s.doc.titre.trim();
        if coupe(a) {
            a.planche(zone, nom, s.doc.id, l)
        } else if a.a_peine_ouverte() {
            a.glisser(nom, s.doc.id, l)
        } else {
            for x in l { a.image(x) }
        }
        return
    }
    let numero = comptes.suivant(m); if !s.emis { return }
    // ——— Titre ———
    let mut lignes: Vec<Ligne> = vec![];
    if m.a_un_titre() {
        let t = if m.titre { s.doc.titre.trim() } else { "" };
        let (pre, suf) = (c.remplir(&m.prefixe, Some(s), numero), c.remplir(&m.suffixe, Some(s), numero));
        // Un préfixe qui finit par un saut de ligne ne laisse pas de ligne vide devant un titre absent.
        let (a, z) = (pre.len(), pre.len() + t.len());
        // Un numéro placé sous le titre reste un numéro.
        let dessous = if m.suffixe.contains("{n") && !m.prefixe.contains("{n") { Role::Numero } else { Role::Suite };
        let mut p = 0;
        for l in format!("{pre}{t}{suf}").split('\n') {
            let (d, fin) = (p, p + l.len());
            p = fin + 1;
            if l.trim().is_empty() { continue }
            let role = if d < z && fin > a && z > a { Role::Titre } else if d < a { Role::Numero } else { dessous };
            lignes.push(Ligne { role, t: casse(l.trim(), aspect::element(m, role).casse) })
        }
        if m.titre && t.is_empty() && lignes.is_empty() {
            c.alerte("titre_vide", &s.doc.corps().trim().chars().take(40).collect::<String>())
        }
    }
    // Une section qui n'a rien à montrer n'ouvre pas de page blanche.
    let mut contenu = if m.texte {
        c.suivre(&s.doc.contenu);
        c.blocs(&s.doc.contenu, s, true)
    } else {
        vec![]
    };
    c.suivis.clear();
    let (syn, notes) = (
        m.synopsis && !s.doc.synopsis.trim().is_empty(),
        m.notes && !texte_blocs(&s.doc.notes).trim().is_empty()
    );
    if lignes.is_empty() && contenu.is_empty() && !syn && !notes && !m.metadonnees { return }
    let titre = Titre {
        niveau: m.niveau,
        lignes,
        mep: i,
        ancre: format!("s{}", s.doc.id.simple()),
        blancs: if m.saut == Saut::Aucun { 0 } else { m.blancs }
    };
    let nouvelle = !a.parties.is_empty() && coupe(a);
    if nouvelle || a.parties.is_empty() {
        let nom: String = if titre.lignes.is_empty() { s.doc.titre.trim().into() } else { titre.ligne() };
        let l = planches_de_tete(&mut contenu);
        if !l.is_empty() { a.planche(zone, &nom, s.doc.id, l) }
        a.partie(zone, if m.saut == Saut::Aucun { Saut::Page } else { m.saut }, nom);
    }
    else if titre.lignes.is_empty() && !m.est_ornee() && a.a_peine_ouverte() {
        let l = planches_de_tete(&mut contenu);
        if !l.is_empty() { a.glisser(s.doc.titre.trim(), s.doc.id, l) }
    }
    if !titre.lignes.is_empty() || m.est_ornee() || (nouvelle && titre.blancs > 0) {
        a.attente = None;
        a.texte_avant = false;
        a.premier = Some(Debut::Ouverture(i));
        a.lettre = Some(i);
        a.pousser(Bloc::Titre(titre))
    }
    else if a.texte_avant {
        match m.entre {
            Entre::Rien => {}
            Entre::Blanc => a.separer(Signe::Blanc),
            Entre::Texte => {
                let t = c.remplir(&m.separateur, Some(s), numero);
                a.separer(Signe::nouveau(&m.dessin, t))
            }
        }
    }
    // ——— Contenu ———
    if m.metadonnees { for (k, v) in [("statut", &s.doc.statut), ("etiquette", &s.doc.etiquette)] {
        if let Some(v) = v {
            let n = c.noms.get(v).cloned().unwrap_or_default();
            if !n.is_empty() {
                a.para("metadonnee", i, vec![Span::texte(format!(
                    "{} : {n}",
                    if k == "statut" { "Statut" } else { "Étiquette" }
                ))])
            }
        }
    }
        let k: Vec<String> = s.doc.mots_cles.iter().filter_map(|x| c.noms.get(x).cloned()).collect();
        if !k.is_empty() { a.para("metadonnee", i, vec![Span::texte(format!("Mots-clés : {}", k.join(", ")))]) }
        a.para("metadonnee", i, vec![Span::texte(format!("{} mots", variables::milliers(compter(&s.doc.corps()).0)))]) }
    if syn {
        for l in s.doc.synopsis.trim().split('\n').map(str::trim).filter(|l| !l.is_empty()) {
            a.para("synopsis", i, vec![Span::texte(l)])
        }
    }
    if notes {
        for b in c.blocs(&s.doc.notes, s, false) {
            match b {
                Brique::Coupure => {}
                Brique::Para(_, v) => a.para("notes", i, v),
                Brique::Image(x) => a.image(x)
            }
        }
    }
    let mut debut = true;
    // Une ligne vide contre une image ne sépare pas deux scènes : l'image a déjà son blanc.
    let dans_le_texte = |b: &Brique| matches!(b, Brique::Image(x) if x.taille != Taille::Page);
    let contre: Vec<bool> = (0..contenu.len()).map(|k| contenu[k].est_vide() && (
        contenu[..k].iter().rev().find(|b| !b.est_vide()).is_some_and(dans_le_texte)
            || contenu[k..].iter().find(|b| !b.est_vide()).is_some_and(dans_le_texte)
    )).collect();
    for (b, contre) in contenu.into_iter().zip(contre) { match b {
        Brique::Coupure => a.separer(Signe::nouveau(&f.dessin, f.separateur.clone())),
        Brique::Para(_, v) if v.is_empty() => if !contre { a.separer(if f.coupure.lignes_vides {
            Signe::nouveau(&f.dessin, f.separateur.clone())
        } else {
            Signe::Blanc
        }) },
        Brique::Para(st, mut v) => {
            if debut && m.premiers_mots > 0 && st == "corps" { v = premiers_mots(v, m.premiers_mots) }
            debut = false;
            a.para(st, i, v)
        }
        Brique::Image(x) => a.image(x)
    } }
}
impl Ctx<'_> {
    /// Commentaires du texte qui vient : combien de morceaux chacun couvre. Un commentaire dont le passage a disparu n'en a aucun.
    fn suivre(&mut self, l: &[Value]) {
        self.suivis.clear();
        if !self.d.options.commentaires || !matches!(self.d.sortie, super::Sortie::Docx | super::Sortie::Odt) { return }
        let montres: Vec<&Value> = l.iter()
            .filter(|b| b["type"] != "image" || self.f.illustrations.legendes && self.fichier(b).is_some())
            .flat_map(|b| b["content"].as_array().map_or(&[][..], |v| v))
            .filter(|x| x["text"].is_string())
            .collect();
        for x in montres {
            for k in x["marks"].as_array().map_or(&[][..], |v| v).iter().filter(|k| k["type"] == "commentaire") {
                if let Some(i) = k["attrs"]["id"].as_str() { self.suivis.entry(i.into()).or_default().1 += 1 }
            }
        }
    }
    /// Le fichier d'une image du texte, et sa taille. Rien s'il manque ou ne se lit pas.
    fn fichier(&self, b: &Value) -> Option<(String, String, f32, f32)> {
        let cle = Uuid::parse_str(b["attrs"]["src"].as_str()?).ok()?.to_string();
        let f = self.source.fichier(&cle)?;
        let (l, h) = f.taille()?;
        Some((cle, f.ext()?, l, h))
    }
    fn figure(&mut self, b: &Value, s: &Section, rang: Option<usize>) -> Option<Figure> {
        let titre = s.doc.titre.trim().to_string();
        let Some((cle, ext, l, h)) = self.fichier(b) else { self.alerte("image_absente", &titre); return None };
        let mut legende = if self.f.illustrations.legendes {
            self.spans(&b["content"], false, Some(s))
        } else {
            vec![]
        };
        if brut(&legende, false).trim().is_empty() { legende.retain(|x| matches!(x, Span::Commentaire(..))) }
        rogner(&mut legende);
        Some(Figure {
            cle,
            taille: Taille::lire(b["attrs"]["taille"].as_str()),
            legende: souder(legende),
            desc: b["attrs"]["desc"].as_str().unwrap_or("").trim().into(),
            l,
            h,
            doc: s.doc.id,
            titre,
            rang,
            ext
        })
    }
    /// Paragraphes nettoyés, images et séparateurs de scène. Rien de vide aux extrémités.
    fn blocs(&mut self, l: &[Value], s: &Section, texte: bool) -> Vec<Brique> {
        let mut v = vec![];
        let mut images = 0;
        for b in l {
            if b["type"] == "separateur" { v.push(Brique::Coupure); continue }
            if b["type"] == "image" {
                images += 1;
                v.extend(self.figure(b, s, texte.then_some(images - 1)).map(Brique::Image));
                continue
            }
            let st = style(self.f, b["attrs"]["style"].as_str().unwrap_or("corps"));
            let mut x = self.spans(&b["content"], false, Some(s));
            while x.last().is_some_and(|y| matches!(y, Span::Saut)) { x.pop(); }
            // Petites capitales et souligné d'un style de paragraphe : portés par le texte lui-même.
            if let Some(e) = aspect::style_du_livre(self.f, st).map(|s| accents(&Allure {
                capitales: s.allure.capitales,
                souligne: s.allure.souligne,
                ..Default::default()
            })).filter(|e| *e != 0) {
                for y in &mut x { if let Span::Texte { m, .. } = y { *m |= e } }
            }
            if aspect::origine(self.f, st) != "code" { rogner(&mut x) }
            v.push(Brique::Para(st, souder(x)));
        }
        while v.first().is_some_and(Brique::est_vide) { v.remove(0); }
        while v.last().is_some_and(Brique::est_vide) { v.pop(); }
        v
    }
}
/// Ni blanc au début, ni blanc à la fin.
fn rogner(x: &mut [Span]) {
    let borne = |s: &&mut Span| !matches!(s, Span::Commentaire(..));
    if let Some(Span::Texte { t, .. }) = x.iter_mut().find(borne) { *t = t.trim_start_matches(blanc).into() }
    if let Some(Span::Texte { t, .. }) = x.iter_mut().rev().find(borne) { *t = t.trim_end_matches(blanc).into() }
}

fn page_de_titre(a: &mut Assemble, c: &mut Ctx, g: PageTitre, m: &Meta, coordonnees: &str, montrer: bool) {
    a.partie(Zone::Liminaire, Saut::Page, m.titre.clone());
    let p = |a: &mut Assemble,
    st: &'static str,
    t: &str| for l in t.split('\n').map(str::trim).filter(|l| !l.is_empty()) {
        a.pousser(Bloc::Para(Para::seul(st, l)))
    };
    let serie = |a: &mut Assemble| if montrer { p(a, "pt-serie", &m.serie); p(a, "pt-tome", &m.tome_dit()) };
    match g {
        PageTitre::Manuscrit => {
            p(a, "pt-titre", &m.titre);
            p(a, "pt-soustitre", &m.sous_titre);
            serie(a);
            p(a, "pt-auteur", &m.auteur);
            p(a, "pt-bas", coordonnees);
            let t = c.remplir("{mots-arrondis} mots · {signes-arrondis} signes espaces comprises", None, None);
            p(a, "pt-bas", &t)
        }
        PageTitre::Soumission => {
            p(a, "pt-haut", &m.auteur);
            p(a, "pt-haut", coordonnees);
            let t = c.remplir("about {mots-arrondis-en} words", None, None);
            p(a, "pt-compte", &t);
            p(a, "pt-titre", &m.titre);
            p(a, "pt-soustitre", &m.sous_titre);
            serie(a);
            if !m.auteur.is_empty() { p(a, "pt-auteur", &format!("by {}", m.auteur)) }
        }
        PageTitre::Livre => {
            p(a, "pt-auteur-haut", &m.auteur);
            p(a, "pt-titre", &m.titre);
            p(a, "pt-soustitre", &m.sous_titre);
            serie(a);
            p(a, "pt-bas", &m.editeur)
        }
        PageTitre::Aucune => {}
    }
    a.parties.last_mut().unwrap().page_de_titre = true;
}
