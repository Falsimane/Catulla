//! Passes de révision : ce que chacune a écrit, document par document. La couleur est une marque du texte, `revision {passe}`.
use crate::modele::{compter as mots, Document};
use serde::Serialize;
use serde_json::Value;
use std::collections::BTreeMap;
use uuid::Uuid;
#[derive(Serialize, Clone, Debug, PartialEq)] pub struct Part { pub passe: String, pub doc: Uuid, pub mots: usize }
fn passe_de(v: &Value) -> Option<&str> {
    v["marks"].as_array()?.iter().find(|m| m["type"] == "revision")?["attrs"]["passe"].as_str()
}
/// Un passage s'arrête au changement de passe et à la fin du paragraphe : un mot coupé par une couleur compte une fois de chaque côté.
fn va(l: &[Value], c: &mut BTreeMap<String, usize>) {
    let mut suite: Option<(&str, String)> = None;
    let mut clore = |s: &mut Option<(&str, String)>| if let Some((p, t)) = s.take() {
        *c.entry(p.into()).or_default() += mots(&t).0
    };
    for n in l {
        let (Some(t), p) = (n["text"].as_str(), passe_de(n)) else { clore(&mut suite); continue };
        match (&mut suite, p) {
            (Some((q, s)), Some(p)) if *q == p => s.push_str(t),
            (s, p) => { clore(s); suite = p.map(|p| (p, t.to_string())) }
        }
    }
    clore(&mut suite); for n in l { if let Some(x) = n["content"].as_array() { va(x, c) } }
}
pub fn compter<'a>(docs: impl Iterator<Item = &'a Document>) -> Vec<Part> {
    docs.flat_map(|d| {
        let mut c = BTreeMap::new();
        va(&d.contenu, &mut c);
        c.into_iter().map(|(passe, mots)| Part { passe, doc: d.id, mots }).collect::<Vec<_>>()
    }).collect()
}
#[cfg(test)] mod essais {
    use super::*; use crate::modele::Genre; use serde_json::json;
    #[test] fn compte_par_passe() {
        let t = |s: &str,
        p: &str| if p.is_empty() {
            json!({"type": "text", "text": s})
        } else {
            json!({"type": "text", "text": s, "marks": [{"type": "gras"}, {"type": "revision", "attrs": {"passe": p}}]})
        };
        let mut d = Document::nouveau(Genre::Texte, "x");
        d.contenu = vec![
            json!({
                "type": "paragraphe",
                "content": [
                    t("Un deux ", ""),
                    t("trois qua", "a"),
                    t("tre cinq", "a"),
                    t(" six", "b"),
                    {"type": "note", "content": [t("dans la note", "a")]}
                ]
            }),
            json!({"type": "paragraphe", "content": [t("sept", "b")]})
        ];
        let r = compter([&d].into_iter());
        assert_eq!(r, vec![Part { passe: "a".into(), doc: d.id, mots: 6 }, Part {
            passe: "b".into(),
            doc: d.id,
            mots: 2
        }]);
        assert!(compter([&Document::nouveau(Genre::Texte, "")].into_iter()).is_empty());
    }
}
