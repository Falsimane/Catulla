//! Versions gardées d'un document (« instantanés » sur le disque) : `instantanes/{document}/{version}.json`.
use crate::{atomique, erreur::Res, modele::*, projet::Projet};
use serde_json::Map;
use std::{fs, path::PathBuf};
use uuid::Uuid;
impl Projet {
    pub(crate) fn dossier_inst(&self, id: Uuid) -> PathBuf { self.racine.join("instantanes").join(id.to_string()) }
    pub(crate) fn deposer(&self, id: Uuid, titre: &str, document: Document) -> Res<Uuid> {
        self.modifiable()?;
        let i = Instantane { id: Uuid::new_v4(), titre: titre.into(), date: maintenant(), document };
        let d = self.dossier_inst(id);
        fs::create_dir_all(&d)?;
        atomique::ecrire(&d.join(format!("{}.json", i.id)), &serde_json::to_vec(&i)?)?;
        Ok(i.id)
    }
    pub fn prendre_instantane(&self, id: Uuid, titre: &str) -> Res<Uuid> {
        self.deposer(id, titre, self.doc(id)?.clone())
    }
    pub fn instantane(&self, doc: Uuid, id: Uuid) -> Res<Instantane> {
        Ok(serde_json::from_slice(&fs::read(self.dossier_inst(doc).join(format!("{id}.json")))?)?)
    }
    pub fn instantanes(&self, doc: Uuid) -> Res<Vec<InfoInstantane>> {
        let Ok(l) = fs::read_dir(self.dossier_inst(doc)) else { return Ok(vec![]) };
        let mut v: Vec<InfoInstantane> = l.flatten().filter(|e| e.path().extension().is_some_and(|x| x == "json"))
            .filter_map(
                |e| serde_json::from_slice::<Instantane>(&fs::read(e.path()).ok()?).ok()
            ).map(|i| InfoInstantane { id: i.id, titre: i.titre, date: i.date }).collect();
        v.sort_by_key(|i| std::cmp::Reverse(i.date)); Ok(v)
    }
    /// Toutes les versions du projet, de la plus récente à la plus ancienne. Un fichier illisible est passé.
    pub fn versions(&self) -> Vec<Version> {
        let mut v: Vec<Version> = self.avec_instantanes()
            .into_iter()
            .filter(|d| self.docs.contains_key(d))
            .flat_map(|doc| fs::read_dir(self.dossier_inst(doc)).into_iter().flatten().flatten().filter(|e| e.path()
                    .extension()
                    .is_some_and(|x| x == "json"))
                    .filter_map(move |e| {
                        let i: Instantane = serde_json::from_slice(&fs::read(e.path()).ok()?).ok()?;
                        Some(Version {
                            doc,
                            id: i.id,
                            titre: i.titre,
                            date: i.date,
                            mots: compter(&i.document.corps()).0
                        })
                    }).collect::<Vec<_>>()).collect();
        v.sort_by_key(|i| (std::cmp::Reverse(i.date), i.doc)); v
    }
    pub fn avec_instantanes(&self) -> Vec<Uuid> {
        fs::read_dir(self.racine.join("instantanes")).into_iter()
            .flatten()
            .flatten()
            .filter(|e| fs::read_dir(e.path()).is_ok_and(|mut d| d.next().is_some()))
            .filter_map(|e| Uuid::parse_str(&e.file_name().to_string_lossy()).ok())
            .collect()
    }
    pub fn renommer_instantane(&self, doc: Uuid, id: Uuid, titre: &str) -> Res<()> {
        self.modifiable()?;
        let mut i = self.instantane(doc, id)?;
        i.titre = titre.into();
        atomique::ecrire(&self.dossier_inst(doc).join(format!("{id}.json")), &serde_json::to_vec(&i)?)
    }
    pub fn supprimer_instantane(&self, doc: Uuid, id: Uuid) -> Res<()> {
        self.modifiable()?;
        Ok(fs::remove_file(self.dossier_inst(doc).join(format!("{id}.json")))?)
    }
    /// Remet le texte de l'instantané ; l'état remplacé devient lui-même un instantané.
    pub fn restaurer_instantane(&mut self, doc: Uuid, id: Uuid, titre_avant: &str) -> Res<Document> {
        let i = self.instantane(doc, id)?; self.prendre_instantane(doc, titre_avant)?;
        let mut c = Map::new();
        c.insert("contenu".into(), i.document.contenu.into());
        self.enregistrer(doc, c)?;
        Ok(self.doc(doc)?.clone())
    }
}
