//! Ce qui s'écrit chaque jour, dans `historique.json`. L'interface envoie des écarts ; déplacer, importer ou annuler une opération n'en produit pas.
use crate::{atomique, erreur::{err, Res}, projet::Projet};
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, fs};
/// Mots écrits et retirés dans le manuscrit, puis ailleurs dans le projet ; `total` : longueur du manuscrit à la dernière frappe du jour.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Jour { pub ecrits: u64, pub retires: u64, pub autres_ecrits: u64, pub autres_retires: u64, pub total: u64 }
#[derive(Serialize, Deserialize, Default)] struct Fichier {
    #[serde(default)] version: u32,
    #[serde(default)] jours: BTreeMap<String, Jour>
}
fn jour_valide(j: &str) -> bool {
    j.len() == 10 && j.bytes().enumerate().all(|(i, b)| if i == 4 || i == 7 { b == b'-' } else { b.is_ascii_digit() })
}
impl Projet {
    pub fn historique(&self) -> BTreeMap<String, Jour> {
        fs::read(self.racine.join("historique.json")).ok()
            .and_then(|o| serde_json::from_slice::<Fichier>(&o).ok())
            .map(|f| f.jours)
            .unwrap_or_default()
    }
    /// Ajoute des écarts à un ou plusieurs jours. Un fichier illisible est mis de côté, jamais écrasé en silence.
    pub fn noter_historique(&mut self, l: &BTreeMap<String, Jour>) -> Res<()> {
        self.modifiable()?;
        if let Some(j) = l.keys().find(|j| !jour_valide(j)) { return err("json_invalide", j) }
        let c = self.racine.join("historique.json");
        let mut jours = match fs::read(&c) {
            Err(_) => BTreeMap::new(),
            Ok(o) => match serde_json::from_slice::<Fichier>(&o) {
                Ok(f) => f.jours,
                Err(_) => { crate::projet::mettre_de_cote(&self.racine, &c, "illisible")?; BTreeMap::new() }
            }
        };
        for (j, x) in l {
            let e = jours.entry(j.clone()).or_default();
            e.ecrits += x.ecrits;
            e.retires += x.retires;
            e.autres_ecrits += x.autres_ecrits;
            e.autres_retires += x.autres_retires;
            e.total = x.total
        }
        atomique::ecrire(&c, &serde_json::to_vec_pretty(&Fichier { version: 1, jours })?)
    }
}
