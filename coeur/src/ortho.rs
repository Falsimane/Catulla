//! Correcteur : dictionnaire Hunspell du système et mots propres au projet.
use crate::erreur::{err, Res};
use std::{collections::HashSet, fs, path::Path};
pub struct Ortho { dic: spellbook::Dictionary, pub perso: HashSet<String> }
fn normaliser(m: &str) -> String { m.replace('’', "'") }
impl Ortho {
    pub fn charger(dossiers: &[&Path], perso: HashSet<String>) -> Res<Self> {
        for d in dossiers { for n in ["fr", "fr_FR"] {
            if let (Ok(a), Ok(b)) = (
                fs::read_to_string(d.join(format!("{n}.aff"))),
                fs::read_to_string(d.join(format!("{n}.dic")))
            ) {
                return match spellbook::Dictionary::new(&a, &b) {
                    Ok(dic) => Ok(Ortho { dic, perso }),
                    Err(e) => err("dictionnaire", e)
                }
        } } }
        err("dictionnaire_absent", "hunspell-fr")
    }
    pub fn juste(&self, mot: &str) -> bool {
        let m = normaliser(mot);
        let un = |x: &str| x.is_empty() || self.dic
            .check(x) || self.perso
            .contains(x) || self.perso
            .contains(&x.to_lowercase());
        let elide = |x: &str| un(x) || x.split_once('\'').is_some_and(|(a, b)| !b.is_empty() && un(b) &&
                matches!(
                    a.to_lowercase().as_str(),
                    "l" | "d" | "j" | "m" | "t" | "s" | "n" | "c" | "qu" | "jusqu" | "lorsqu" | "puisqu" | "quoiqu"
        ));
        if m.chars().any(|c| c.is_ascii_digit()) || elide(&m) { return true }
        // « dit-il », « va-t-on », « Jean-Pierre » : chaque partie doit être connue.
        m.contains('-') && m.split('-').all(|p| p == "t" || elide(p))
    }
    pub fn suggerer(&self, mot: &str) -> Vec<String> {
        let m = normaliser(mot);
        let (tete, corps) = match m.split_once('\'') {
            Some((a, b)) if a.chars().count() <= 6 && !b.is_empty() => (format!("{a}’"), b.to_string()),
            _ => (String::new(), m.clone())
        };
        let mut v = vec![]; self.dic.suggest(&corps, &mut v);
        v.into_iter().take(7).map(|s| format!("{tete}{}", s.replace('\'', "’"))).collect()
    }
}
