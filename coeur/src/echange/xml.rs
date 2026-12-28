//! Arbre XML minimal, partagé par les lecteurs DOCX et Scrivener.
use crate::erreur::{err, Res};
use quick_xml::{events::Event, Reader};
pub struct El { pub nom: String, pub att: Vec<(String, String)>, pub enfants: Vec<Nd> }
pub enum Nd { E(El), T(String) }
impl El {
    pub fn a(&self, n: &str) -> Option<&str> { self.att.iter().find(|x| x.0 == n).map(|x| x.1.as_str()) }
    pub fn els(&self) -> impl Iterator<Item = &El> {
        self.enfants.iter().filter_map(|n| if let Nd::E(e) = n { Some(e) } else { None })
    }
    pub fn un(&self, n: &str) -> Option<&El> { self.els().find(|e| e.nom == n) }
    /// Texte de l'élément, sous-éléments compris.
    pub fn texte(&self) -> String {
        self.enfants.iter().map(|n| match n { Nd::T(t) => t.clone(), Nd::E(e) => e.texte() }).collect()
    }
    pub fn val(&self, n: &str) -> Option<&str> { self.un(n).and_then(|e| e.a("w:val")) }
    pub fn cherche<'a>(&'a self, n: &str, v: &mut Vec<&'a El>) {
        for e in self.els() { if e.nom == n { v.push(e) } e.cherche(n, v) }
    }
}
pub fn xml(s: &str) -> Res<El> {
    let mauvais = |e: &dyn std::fmt::Display| crate::erreur::Erreur { code: "xml_invalide", detail: e.to_string() };
    let mut r = Reader::from_str(s); let mut pile = vec![El { nom: String::new(), att: vec![], enfants: vec![] }];
    let ouvrir = |b: &quick_xml::events::BytesStart| El {
        nom: String::from_utf8_lossy(b.name().as_ref()).into(),
        enfants: vec![],
        att: b.attributes()
            .flatten()
            .map(|a| (String::from_utf8_lossy(a.key.as_ref()).into(), a.normalized_value(quick_xml::XmlVersion::Implicit1_0)
                    .map(|v| v.into_owned())
                    .unwrap_or_default())).collect()
    };
    let texte = |p: &mut Vec<El>,
    t: String| {
        let e = &mut p.last_mut().unwrap().enfants;
        if let Some(Nd::T(d)) = e.last_mut() { d.push_str(&t) } else { e.push(Nd::T(t)) }
    };
    loop { match r.read_event().map_err(|e| mauvais(&e))? {
        Event::Start(b) => { if pile.len() > 500 { return err("xml_invalide", "imbrication") } pile.push(ouvrir(&b)) }
        Event::Empty(b) => { let e = ouvrir(&b); pile.last_mut().unwrap().enfants.push(Nd::E(e)) }
        Event::End(_) => {
            let e = pile.pop().unwrap();
            match pile.last_mut() { Some(p) => p.enfants.push(Nd::E(e)), None => return err("xml_invalide", "balise") }
        }
        Event::Text(t) => texte(&mut pile, t.decode().map_err(|e| mauvais(&e))?.into_owned()),
        Event::GeneralRef(g) => {
            let c = match g.resolve_char_ref() {
                Ok(Some(c)) => c.to_string(),
                _ => match g.decode().map_err(|e| mauvais(&e))?.as_ref() {
                    "amp" => "&",
                    "lt" => "<",
                    "gt" => ">",
                    "quot" => "\"",
                    "apos" => "'",
                    _ => ""
                }.into()
            };
            texte(&mut pile, c)
        }
        Event::CData(t) => texte(&mut pile, String::from_utf8_lossy(&t).into()),
        Event::Eof => break, _ => {}
    } }
    if pile.len() != 1 { return err("xml_invalide", "tronqué") } Ok(pile.pop().unwrap())
}
