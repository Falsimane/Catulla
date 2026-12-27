//! Variables entre accolades : {titre}, {auteur}, {mots}, {n:romain}… Valables dans les maquettes, les en-têtes et le texte.
use super::{format::MiseEnPage, livre::Meta};
use regex::Regex;
use std::{collections::{BTreeMap, HashMap}, sync::OnceLock};
fn motif() -> &'static Regex {
    static R: OnceLock<Regex> = OnceLock::new();
    R.get_or_init(|| Regex::new(r"\{([a-zà-ÿ][a-zà-ÿ-]*)(?::([A-Za-zÀ-ÿ-]+))?\}").unwrap())
}
#[derive(Clone, Debug, Default)]
pub struct Faits(pub BTreeMap<&'static str, String>);
pub fn milliers(n: usize) -> String {
    let s = n.to_string();
    let mut r = String::new();
    for (i, c) in s.chars().enumerate() { if i > 0 && (s.len() - i) % 3 == 0 { r.push('\u{202f}') } r.push(c) }
    r
}
fn arrondi(n: usize) -> usize {
    let p = if n >= 10_000 { 1000 } else if n >= 1000 { 100 } else if n >= 100 { 10 } else { 1 };
    (n + p / 2) / p * p
}
const MOIS: [&str; 12] = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre"
];
/// Date civile à partir du nombre de jours depuis 1970.
pub fn civile(j: i64) -> (i64, u32, u32) {
    let z = j + 719_468;
    let e = z.div_euclid(146_097);
    let d = z.rem_euclid(146_097);
    let a = (d - d / 1460 + d / 36_524 - d / 146_096) / 365;
    let r = d - (365 * a + a / 4 - a / 100);
    let m = (5 * r + 2) / 153;
    let mois = if m < 10 { m + 3 } else { m - 9 };
    (a + e * 400 + (mois <= 2) as i64, mois as u32, (r - (153 * m + 2) / 5 + 1) as u32)
}
impl Faits {
    pub fn nouveaux(m: &Meta, coordonnees: &str, mots: usize, signes: usize) -> Self {
        let premier = m.auteur.split([';', ',']).next().unwrap_or("").trim().to_string();
        let (prenom, nom) = premier.rsplit_once(' ').unwrap_or(("", &premier));
        let (a, mo, j) = civile(crate::modele::maintenant() / 86_400_000);
        let en = |n: usize| milliers(n).replace('\u{202f}', ",");
        Faits(BTreeMap::from([("titre", m.titre.clone()), ("titre-court", m.titre_court.clone()), ("sous-titre", m.sous_titre.clone()), ("auteur", m.auteur.clone()), ("nom", nom.into()), ("prenom", prenom.into()), ("editeur", m.editeur.clone()), ("isbn", m.isbn.clone()), ("droits", m.droits.clone()), ("serie", m.serie.clone()), ("tome", m.tome.clone()), ("coordonnees", coordonnees.into()),
            ("mots", milliers(mots)),
            ("mots-arrondis", milliers(arrondi(mots))),
            ("mots-arrondis-en", en(arrondi(mots))),
            ("signes", milliers(signes)),
            ("signes-arrondis", milliers(arrondi(signes))),
            ("feuillets", milliers(signes.div_ceil(1500))),
            ("date", format!("{}{} {} {a}", j, if j == 1 { "er" } else { "" }, MOIS[mo as usize - 1])),
            ("annee", a.to_string())]))
    }
}
pub fn noms() -> Vec<&'static str> {
    let mut v: Vec<&str> = Faits::nouveaux(&Meta::default(), "", 0, 0).0.keys().copied().collect();
    v.extend(["n", "section", "synopsis", "statut", "etiquette", "chapitre", "page", "pages"]);
    v
}
/// Remplace les variables connues ; rend aussi les inconnues, laissées telles quelles dans le texte.
pub fn remplir(
    t: &str,
    f: &Faits,
    n: Option<usize>,
    locales: impl Fn(&str) -> Option<String>
) -> (String, Vec<String>) {
    let mut inconnues = vec![];
    let r = motif().replace_all(t, |c: &regex::Captures| {
        let (cle, forme) = (&c[1], c.get(2).map(|m| m.as_str()));
        if cle == "n" { if let Some(x) = n.and_then(|n| nombre(n, forme.unwrap_or(""))) { return x } }
        else if forme.is_none() { if let Some(x) = locales(cle).or_else(|| f.0.get(cle).cloned()) { return x } }
        inconnues.push(c[0].to_string()); c[0].to_string()
    }).into_owned();
    (r, inconnues)
}
/// Un en-tête découpé : texte fixe, folio, nombre de pages, titre courant.
#[derive(Debug, Clone, PartialEq)] pub enum Morceau { Texte(String), Page, Pages, Chapitre }
pub fn entete(t: &str, f: &Faits) -> Vec<Morceau> {
    let s = remplir(t, f, None, |_| None).0; let mut v = vec![]; let mut p = 0;
    for c in motif().captures_iter(&s) {
        let m = c.get(0).unwrap();
        let x = match m.as_str() {
            "{page}" => Morceau::Page,
            "{pages}" => Morceau::Pages,
            "{chapitre}" => Morceau::Chapitre,
            _ => continue
        };
        if m.start() > p { v.push(Morceau::Texte(s[p..m.start()].into())) }
        v.push(x);
        p = m.end();
    }
    if p < s.len() { v.push(Morceau::Texte(s[p..].into())) } v
}
/// Un compte par mise en page. `reprise` : retour à 1 après une section de rang supérieur.
#[derive(Default)] pub struct Compteurs { n: HashMap<String, (usize, usize)>, rangs: [usize; 7] }
impl Compteurs {
    pub fn suivant(&mut self, m: &MiseEnPage) -> Option<usize> {
        if m.niveau > 0 && m.a_un_titre() { self.rangs[m.niveau as usize] += 1 }
        if !format!("{}{}{}", m.prefixe, m.suffixe, m.separateur).contains("{n") { return None }
        let ere = if m.reprise { self.rangs[1..(m.niveau.max(1) as usize)].iter().sum() } else { 0 };
        let x = self.n.entry(m.id.clone()).or_insert((0, ere));
        if x.1 != ere { *x = (0, ere) }
        x.0 += 1;
        Some(x.0)
    }
}
/// Formes : rien, romain, lettre, mot, ordinal, ordinale, mot-en ; la casse du nom donne celle du résultat.
pub fn nombre(n: usize, forme: &str) -> Option<String> {
    let bas = forme.to_lowercase();
    let r = match bas.as_str() {
        "" => return Some(n.to_string()),
        "romain" => romain(n).to_lowercase(),
        "lettre" => lettres(n),
        "mot" => mot_fr(n),
        "ordinal" => if n == 1 { "premier".into() } else { ordinal_fr(n) },
        "ordinale" => if n == 1 { "première".into() } else { ordinal_fr(n) },
        "mot-en" => mot_en(n),
        _ => return None
    };
    let tout = forme.chars().filter(|c| c.is_alphabetic());
    Some(if forme.chars().next().is_some_and(char::is_uppercase) {
        if tout.clone().all(char::is_uppercase) {
            r.to_uppercase()
        } else {
            let mut c = r.chars();
            c.next().map(|x| x.to_uppercase().chain(c).collect()).unwrap_or_default()
        }
    } else {
        r
    })
}
pub fn romain(mut n: usize) -> String {
    if n == 0 || n > 3999 { return n.to_string() }
    let mut s = String::new();
    for (v, r) in [
        (1000, "M"),
        (900, "CM"),
        (500, "D"),
        (400, "CD"),
        (100, "C"),
        (90, "XC"),
        (50, "L"),
        (40, "XL"),
        (10, "X"),
        (9, "IX"),
        (5, "V"),
        (4, "IV"),
        (1, "I")
    ] {
        while n >= v { s += r; n -= v }
    }
    s
}
fn lettres(mut n: usize) -> String {
    let mut s = vec![];
    while n > 0 { n -= 1; s.push((b'a' + (n % 26) as u8) as char); n /= 26 }
    s.iter().rev().collect()
}
const UNITES: [&str; 20] = [
    "zéro",
    "un",
    "deux",
    "trois",
    "quatre",
    "cinq",
    "six",
    "sept",
    "huit",
    "neuf",
    "dix",
    "onze",
    "douze",
    "treize",
    "quatorze",
    "quinze",
    "seize",
    "dix-sept",
    "dix-huit",
    "dix-neuf"
];
pub fn mot_fr(n: usize) -> String {
    match n {
        0..=19 => UNITES[n].into(),
        20..=69 => {
            let d = ["vingt", "trente", "quarante", "cinquante", "soixante"][n / 10 - 2];
            match n % 10 { 0 => d.into(), 1 => format!("{d} et un"), u => format!("{d}-{}", UNITES[u]) }
        }
        71 => "soixante et onze".into(),
        70..=79 => format!("soixante-{}", UNITES[n - 60]),
        80 => "quatre-vingts".into(),
        81..=99 => format!("quatre-vingt-{}", UNITES[n - 80]),
        100..=999 => {
            let (c, r) = (n / 100, n % 100);
            let t = if c == 1 {
                "cent".to_string()
            } else {
                format!("{} cent{}", UNITES[c], if r == 0 { "s" } else { "" })
            };
            if r == 0 { t } else { format!("{t} {}", mot_fr(r)) }
        }
        _ => n.to_string(),
    }
}
fn ordinal_fr(n: usize) -> String {
    let m = mot_fr(n); if n > 999 { return format!("{n}e") }
    if let Some(r) = m.strip_suffix("neuf") { return format!("{r}neuvième") }
    if let Some(r) = m.strip_suffix("cinq") { return format!("{r}cinquième") }
    format!("{}ième", m.strip_suffix('e').or(if n >= 80 {
        m.strip_suffix('s').filter(|_| n % 100 == 80 || (n % 100 == 0 && n > 100))
    } else {
        None
    }).unwrap_or(&m))
}
fn mot_en(n: usize) -> String {
    const U: [&str; 20] = [
        "zero",
        "one",
        "two",
        "three",
        "four",
        "five",
        "six",
        "seven",
        "eight",
        "nine",
        "ten",
        "eleven",
        "twelve",
        "thirteen",
        "fourteen",
        "fifteen",
        "sixteen",
        "seventeen",
        "eighteen",
        "nineteen"
    ];
    match n {
        0..=19 => U[n].into(),
        20..=99 => {
            let d = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"][n / 10 - 2];
            if n % 10 == 0 { d.into() } else { format!("{d}-{}", U[n % 10]) }
        }
        100..=999 => {
            let t = format!("{} hundred", U[n / 100]);
            if n % 100 == 0 { t } else { format!("{t} {}", mot_en(n % 100)) }
        }
        _ => n.to_string()
    }
}
