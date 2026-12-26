//! Fréquence des mots : ce qu'un texte répète, compté forme par forme.
use crate::modele::Document;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
/// Élisions détachées du mot qu'elles précèdent. « aujourd’hui » ou « quelqu’un » restent entiers.
const ELISIONS: [&str; 14] = ["l", "d", "j", "n", "s", "m", "t", "c", "ç", "qu", "jusqu", "lorsqu", "puisqu", "quoiqu"];
/// Pronoms accrochés au verbe par un trait d'union.
const SUITES: [&str; 23] = [
    "je",
    "tu",
    "il",
    "elle",
    "on",
    "nous",
    "vous",
    "ils",
    "elles",
    "ce",
    "moi",
    "toi",
    "lui",
    "leur",
    "le",
    "la",
    "les",
    "en",
    "y",
    "ci",
    "là",
    "t",
    "même"
];
/// Mots-outils : ils reviennent dans tous les textes et n'apprennent rien sur celui-ci.
const OUTILS: &str = "le la les l un une des du de d au aux à a en et ou où mais donc or ni car que qu qui quoi dont quand comme si ne n pas plus point rien jamais personne aucun aucune y ce c ça cela ceci cet cette ces celui celle ceux celles son sa ses mon ma mes ton ta tes notre nos votre vos leur leurs je j tu il elle on nous vous ils elles me m te t se s lui eux moi toi soi même mêmes dans sur sous par pour avec sans vers chez entre contre depuis pendant avant après devant derrière dès jusque jusqu lorsque lorsqu puisque puisqu quoique quoiqu parce afin tout toute tous toutes très trop peu bien mal aussi encore déjà puis alors ainsi là ici voilà voici être suis es est sommes êtes sont étais était étions étiez étaient fus fut fûmes furent serai seras sera serons serez seront serais serait serions seriez seraient sois soit soyons soyez soient fût été étant avoir ai as avons avez ont avais avait avions aviez avaient eus eut eurent aurai auras aura aurons aurez auront aurais aurait aurions auriez auraient aie aies ait ayons ayez aient eût eu ayant non oui autre autres chaque plusieurs quelque quelques tel telle tels telles quel quelle quels quelles sinon cependant pourtant";
/// Les mêmes mots pour l'interface, qui les écarte des répétitions proches.
pub fn outils() -> Vec<&'static str> { OUTILS.split(' ').collect() }
#[
    derive(Serialize, Clone, Debug, PartialEq)
] pub struct Frequence { pub mot: String, pub n: usize, /// Documents où il paraît.
    pub docs: usize, pub outil: bool }
#[derive(Serialize, Clone, Debug)] pub struct Repetitions { /// Occurrences comptées, et formes différentes.
    pub mots: usize, pub formes: usize, pub liste: Vec<Frequence> }
/// Découpe un texte en mots, élisions et pronoms accrochés détachés. Un mot contient au moins une lettre.
pub fn mots(t: &str, mut f: impl FnMut(&str)) {
    let lettre = |c: char| c.is_alphanumeric() || matches!(
        c,
        '\u{301}' | '\u{300}' | '\u{302}' | '\u{308}' | '\u{327}'
    );
    let mut un = |m: &str| if m.chars().any(char::is_alphabetic) { f(m) };
    for brut in t.split(|c: char| !(lettre(c) || matches!(c, '\'' | '’' | '-' | '\u{2011}'))) {
        let mut m = brut.trim_matches(|c| matches!(c, '\'' | '’' | '-' | '\u{2011}'));
        while let Some((i, c)) = m.char_indices().find(|(_, c)| matches!(c, '\'' | '’')) {
            if !ELISIONS.contains(&m[..i].to_lowercase().as_str()) { break }
            un(&m[..i]);
            m = &m[i + c.len_utf8()..]
        }
        let mut fin = vec![];
        while let Some(i) = m.rfind(['-', '\u{2011}']) {
            let s = m[i..].trim_start_matches(['-', '\u{2011}']);
            if !SUITES.contains(&s.to_lowercase().as_str()) { break }
            if s != "t" && s != "T" { fin.push(s) }
            m = &m[..i]
        }
        if !m.is_empty() { un(m) } fin.into_iter().rev().for_each(&mut un);
    }
}
/// Toutes les formes, de la plus fréquente à la plus rare. Un nom toujours écrit avec une majuscule la garde.
pub fn compter<'a>(docs: impl Iterator<Item = &'a Document>) -> Repetitions {
    struct C { forme: String, n: usize, bas: bool, docs: usize, vu: usize }
    let outils: HashSet<&str> = OUTILS.split(' ').collect();
    let mut m: HashMap<String, C> = HashMap::new();
    let mut total = 0;
    for (k, d) in docs.enumerate() {
        mots(&d.corps(), |x| {
            total += 1;
            let c = m.entry(x.to_lowercase()).or_insert_with(|| C {
                forme: x.into(),
                n: 0,
                bas: false,
                docs: 0,
                vu: usize::MAX
            });
            c.n += 1;
            if c.vu != k { c.vu = k; c.docs += 1 }
            if !c.bas && x.chars().next().is_some_and(|l| !l.is_uppercase()) { c.bas = true }
        })
    }
    let formes = m.len();
    let mut liste: Vec<Frequence> = m.into_iter().map(|(k, c)| Frequence {
        outil: outils.contains(k.as_str()),
        mot: if c.bas { k } else { c.forme },
        n: c.n,
        docs: c.docs
    }).collect();
    liste.sort_by(|a, b| b.n.cmp(&a.n).then_with(|| a.mot.cmp(&b.mot)));
    liste.truncate(4000);
    Repetitions { mots: total, formes, liste }
}
#[cfg(test)] mod essais {
    use super::*;
    fn l(t: &str) -> Vec<String> { let mut v = vec![]; mots(t, |m| v.push(m.into())); v }
    #[test] fn decoupe_le_francais() {
        assert_eq!(l("L’homme qu’il a vu, lorsqu'elle…"), ["L", "homme", "qu", "il", "a", "vu", "lorsqu", "elle"]);
        assert_eq!(l("aujourd’hui quelqu’un — peut-être ? « arc-en-ciel »"), [
            "aujourd’hui",
            "quelqu’un",
            "peut-être",
            "arc-en-ciel"
        ]);
        assert_eq!(l("demanda-t-il, dit-elle ; donnez-le-moi. Celui-là"), [
            "demanda",
            "il",
            "dit",
            "elle",
            "donnez",
            "le",
            "moi",
            "Celui",
            "là"
        ]);
        assert_eq!(l("12 h 30 -- l' - ’ "), ["h", "l"]);
    }
}
