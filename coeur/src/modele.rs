//! Modèle de données sur disque. Les champs inconnus sont conservés (`autres`).
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;
/// Format d'un projet neuf. Il ne passe à `ILLUSTRE` que le jour où une image entre dans un texte : tant qu'il n'y en a pas, une version plus ancienne l'ouvre.
pub const FORMAT: u32 = 5;
pub const ILLUSTRE: u32 = 6;
pub fn est_courant(f: u32) -> bool { (FORMAT..=ILLUSTRE).contains(&f) }
pub fn maintenant() -> i64 { SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0) }
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Genre { Dossier, Texte, /// Image ou PDF : le fichier est dans `medias/`.
    Media, /// Trait dans le classeur ; jamais affiché dans un texte ni compilé.
    Separateur }
fn vrai() -> bool { true }
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Document {
    pub version: u32,
    pub id: Uuid,
    pub genre: Genre,
    #[serde(default)] pub titre: String,
    #[serde(default)] pub synopsis: String,
    #[serde(default)] pub notes: Vec<Value>,
    #[serde(default)] pub statut: Option<String>,
    #[serde(default)] pub etiquette: Option<String>,
    #[serde(default)] pub mots_cles: Vec<String>,
    #[serde(default)] pub type_section: Option<String>,
    #[serde(default)] pub objectif: Option<Value>,
    #[serde(default = "vrai")] pub inclure_compilation: bool,
    #[serde(default)] pub cree: i64,
    #[serde(default)] pub modifie: i64,
    #[serde(default)] pub contenu: Vec<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")] pub icone: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")] pub fichier: Option<Fichier>,
    /// Champs personnalisés du projet : identifiant du champ, valeur.
    #[serde(default, skip_serializing_if = "Map::is_empty")] pub champs: Map<String, Value>,
    /// Dossier : modèle de document repris par chaque nouvel enfant.
    #[serde(default, skip_serializing_if = "Option::is_none")] pub modele_enfants: Option<Uuid>,
    /// Fiche : les autres noms sous lesquels le texte la désigne, séparés par des virgules.
    #[serde(default, skip_serializing_if = "String::is_empty")] pub autres_noms: String,
    /// Renvois à portée de main : `{genre: doc|lien|fichier, cible, titre?}`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")] pub signets: Vec<Value>,
    /// Portrait d'une fiche, image d'une scène.
    #[serde(default, skip_serializing_if = "Option::is_none")] pub image: Option<Image>,
    #[serde(flatten)] pub autres: Map<String, Value>,
}
impl Document {
    pub fn nouveau(genre: Genre, titre: &str) -> Self {
        let t = maintenant();
        Document { version: FORMAT, id: Uuid::new_v4(), genre, titre: titre.into(), synopsis: String::new(), notes: vec![], statut: None, etiquette: None, mots_cles: vec![],
            type_section: None,
            objectif: None,
            inclure_compilation: true,
            cree: t,
            modifie: t,
            contenu: vec![],
            icone: None,
            fichier: None,
            champs: Map::new(),
            modele_enfants: None,
            autres_noms: String::new(),
            signets: vec![],
            image: None,
            autres: Map::new() }
    }
    /// Texte, notes de bas de page et commentaires, pour la recherche.
    pub fn texte(&self) -> String {
        let mut s = texte_blocs(&self.contenu);
        for c in commentaires(&self.contenu) { s.push_str(&c.1); s.push('\n') }
        s
    }
    /// Texte seul, pour les compteurs.
    pub fn corps(&self) -> String { extraire(&self.contenu, false) }
}
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Fichier { pub nom: String, pub ext: String }
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Image { pub id: Uuid, pub ext: String }
/// Commentaires d'un texte, dans l'ordre et sans répétition : (identifiant, texte).
pub fn commentaires(b: &[Value]) -> Vec<(String, String)> {
    fn va(v: &Value, r: &mut Vec<(String, String)>) {
        for m in v["marks"].as_array().map_or(&[][..], |m| m) {
            if m["type"] == "commentaire" {
                let i = m["attrs"]["id"].as_str().unwrap_or("");
                if !r.iter().any(|x| x.0 == i) { r.push((i.into(), m["attrs"]["texte"].as_str().unwrap_or("").into())) }
            }
        }
        if let Some(c) = v["content"].as_array() { c.iter().for_each(|x| va(x, r)) }
    }
    let mut r = vec![]; b.iter().for_each(|x| va(x, &mut r)); r
}
pub fn texte_blocs(b: &[Value]) -> String { extraire(b, true) }
pub(crate) fn extraire(b: &[Value], notes: bool) -> String {
    fn va(v: &Value, notes: bool, s: &mut String) {
        if let Some(t) = v["text"].as_str() { s.push_str(t) }
        let note = v["type"] == "note"; if note && !notes { return }
        if note { s.push(' ') }
        if v["type"] == "saut_ligne" { s.push('\n') }
        if let Some(c) = v["content"].as_array() { c.iter().for_each(|x| va(x, notes, s)) }
        if note { s.push(' ') }
    }
    let mut s = String::new();
    for x in b { va(x, notes, &mut s); s.push('\n') }
    s
}
/// Mêmes règles que `interface/src/compte.ts` : (mots, signes).
pub fn compter(t: &str) -> (usize, usize) {
    (
        t.split(|c: char| c.is_whitespace()).filter(|m| m.chars().any(char::is_alphanumeric)).count(),
        t.chars().filter(|c| *c != '\n').count()
    )
}
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Origine { /// Vide : premier niveau.
    pub parent: String, pub rang: usize }
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Noeud {
    pub id: Uuid,
    #[serde(default, skip_serializing_if = "Vec::is_empty")] pub enfants: Vec<Noeud>,
    /// Emplacement d'avant la mise à la corbeille.
    #[serde(default, skip_serializing_if = "Option::is_none")] pub origine: Option<Origine>,
}
impl Noeud {
    pub fn feuille(id: Uuid) -> Self { Noeud { id, enfants: vec![], origine: None } }
    pub fn ids(&self, v: &mut Vec<Uuid>) { v.push(self.id); self.enfants.iter().for_each(|e| e.ids(v)) }
}
pub fn trouver(a: &mut [Noeud], id: Uuid) -> Option<&mut Noeud> {
    for n in a { if n.id == id { return Some(n) } if let Some(x) = trouver(&mut n.enfants, id) { return Some(x) } }
    None
}
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Racines { pub manuscrit: Uuid, pub recherche: Uuid, pub modeles: Uuid, pub corbeille: Uuid }
impl Racines { pub fn liste(&self) -> [Uuid; 4] { [self.manuscrit, self.recherche, self.modeles, self.corbeille] } }
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Manifeste {
    pub format: u32,
    pub id: Uuid,
    pub titre: String,
    #[serde(default)] pub auteur: String,
    pub racines: Racines,
    pub arbre: Vec<Noeud>,
    #[serde(default)] pub reglages: Map<String, Value>,
    #[serde(default)] pub cree: i64,
    #[serde(flatten)] pub autres: Map<String, Value>,
}
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Instantane { pub id: Uuid, pub titre: String, pub date: i64, pub document: Document }
#[derive(Serialize, Clone, Debug)]
pub struct InfoInstantane { pub id: Uuid, pub titre: String, pub date: i64 }
/// Une version parmi toutes celles du projet, avec la longueur du texte qu'elle garde.
#[derive(Serialize, Clone, Debug)]
pub struct Version { pub doc: Uuid, pub id: Uuid, pub titre: String, pub date: i64, pub mots: usize }
