//! Un projet ouvert : arborescence, documents, instantanés, verrou et index.
use crate::{
    atomique::{self, empreinte},
    erreur::{err, Res},
    index::Index,
    operations::{difference, Etape},
    modele::*
};
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::{collections::{HashMap, HashSet}, fs, io::ErrorKind::NotFound, path::{Path, PathBuf}, time::Instant};
use uuid::Uuid;
#[derive(Serialize, Default, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Rapport {
    pub migre: bool,
    /// `projet.json` était illisible : le classeur vient de sa copie de secours.
    pub secours: bool,
    pub index_reconstruit: bool,
    pub recuperes: Vec<Uuid>,
    pub illisibles: Vec<Uuid>,
    pub manquants: Vec<Uuid>,
    pub lecture_seule: bool,
    /// Raccourcis du projet qui mènent ailleurs sur l'ordinateur : les sauvegardes ne les suivent pas.
    pub liens: usize
}
/// Dossiers de l'application : index et archives vivent hors du projet.
#[derive(Clone)]
pub struct Lieux { pub cache: PathBuf, pub archives: PathBuf }
#[derive(Serialize, Debug, Default, Clone)]
pub struct Enregistre { pub modifie: i64, /// Instantané qui garde la version externe, en cas de conflit.
    pub conflit: Option<Uuid> }
pub struct Projet {
    pub racine: PathBuf,
    pub manifeste: Manifeste,
    pub docs: HashMap<Uuid, Document>,
    pub(crate) emp: HashMap<Uuid, i64>,
    pub(crate) emp_man: i64,
    /// Contenus venus d'ailleurs déjà mis à l'abri, en attendant qu'une écriture réussisse ; l'identifiant nul est celui du manifeste.
    pub(crate) gardes: HashMap<Uuid, (i64, Option<Uuid>)>,
    /// Dernière copie de secours du manifeste.
    pub(crate) secouru: Option<Instant>,
    /// Un classeur venu d'ailleurs vient d'être mis de côté, et l'interface ne le sait pas encore.
    pub(crate) ecarte: bool,
    /// Dernier classeur venu d'ailleurs dont on a parlé.
    pub(crate) vu_ailleurs: Option<i64>,
    pub(crate) _verrou: Option<fs::File>,
    pub(crate) index: Index,
    pub lecture_seule: bool,
    pub(crate) lieux: Lieux,
    pub(crate) faits: Vec<Etape>,
    pub(crate) defaits: Vec<Etape>
}

pub fn vierge(titre: &str) -> (Manifeste, Vec<Document>) {
    let d: Vec<Document> = ["Manuscrit", "Recherche", "Modèles", "Corbeille"].iter()
        .map(|t| Document::nouveau(Genre::Dossier, t))
        .collect();
    let r = json!({
        "statuts": [
            {"id": "st-0", "nom": "À faire"},
            {"id": "st-1", "nom": "Premier jet"},
            {"id": "st-2", "nom": "À revoir"},
            {"id": "st-3", "nom": "Terminé"}
        ],
        "etiquettes": [], "motsCles": [], "champs": [], "collections": [], "styles": [],
        "typesSection": [
            {"id": "partie", "nom": "Partie"},
            {"id": "chapitre", "nom": "Chapitre"},
            {"id": "chapitre-nu", "nom": "Chapitre non numéroté"},
            {"id": "scene", "nom": "Scène"},
            {"id": "liminaire", "nom": "Page liminaire"}
        ]
    });
    let m = Manifeste { format: FORMAT, id: Uuid::new_v4(), titre: titre.into(), auteur: String::new(), racines: Racines {
        manuscrit: d[0].id,
        recherche: d[1].id,
        modeles: d[2].id,
        corbeille: d[3].id
    },
        arbre: d.iter().map(|x| Noeud::feuille(x.id)).collect(),
        reglages: r.as_object().unwrap().clone(),
        cree: maintenant(),
        autres: Map::new() };
    (m, d)
}
impl Projet {
    pub fn creer(racine: &Path, titre: &str, lieux: Lieux) -> Res<Self> {
        if racine.exists() && fs::read_dir(racine)?.next().is_some() { return err("existe_deja", racine.display()) }
        fs::create_dir_all(racine.join("documents"))?;
        let (m, docs) = vierge(titre);
        for d in &docs { atomique::ecrire(&chemin_doc(racine, d.id), &serde_json::to_vec(d)?)? }
        atomique::ecrire(&racine.join("projet.json"), &serde_json::to_vec_pretty(&m)?)?;
        Ok(Self::ouvrir(racine, false, lieux)?.0)
    }
    pub fn est_racine(&self, id: Uuid) -> bool { self.manifeste.racines.liste().contains(&id) }
    pub(crate) fn modifiable(&self) -> Res<()> { if self.lecture_seule { err("lecture_seule", "") } else { Ok(()) } }
    pub fn doc(&self, id: Uuid) -> Res<&Document> {
        match self.docs.get(&id) { Some(d) => Ok(d), None => err("introuvable", id) }
    }

    pub(crate) fn ecrire_doc(&mut self, d: Document) -> Res<Option<Uuid>> {
        self.modifiable()?;
        let c = chemin_doc(&self.racine, d.id); let mut conflit = None;
        if let Some(e) = self.emp.get(&d.id).copied() {
            match fs::read(&c) {
                Ok(o) if empreinte(&o) != e => conflit = self.garder_externe(d.id, &c, &o)?,
                Err(x) if x.kind() != NotFound => ecarter(&self.racine, &c)?,
                _ => { }
            }
        }
        // Le projet dit d'abord qu'il contient des images : une version plus ancienne le refusera au lieu de les retirer du texte.
        if self.manifeste.format < ILLUSTRE && d.illustre() {
            let f = std::mem::replace(&mut self.manifeste.format, ILLUSTRE);
            if let Err(e) = self.ecrire_manifeste() { self.manifeste.format = f; return Err(e) }
        }
        let o = serde_json::to_vec(&d)?; let e = empreinte(&o);
        atomique::ecrire(&c, &o)?;
        self.gardes.remove(&d.id);
        self.emp.insert(d.id, e); let _ = self.index.mettre(&d, e); self.docs.insert(d.id, d);
        Ok(conflit)
    }
    /// Tant que l'écriture échoue, elle se retente : le même contenu ne se garde qu'une fois.
    fn garder_externe(&mut self, id: Uuid, c: &Path, o: &[u8]) -> Res<Option<Uuid>> {
        let e = empreinte(o);
        if let Some((vu, garde)) = self.gardes.get(&id) { if *vu == e { return Ok(*garde) } }
        let garde = match serde_json::from_slice::<Document>(o) {
            Ok(x) => Some(self.deposer(id, "Version modifiée hors de Catulla", x)?),
            Err(_) => { mettre_de_cote(&self.racine, c, "externe")?; None }
        };
        self.gardes.insert(id, (e, garde));
        Ok(garde)
    }
    pub(crate) fn ecrire_manifeste(&mut self) -> Res<()> {
        self.modifiable()?;
        let c = self.racine.join("projet.json");
        match fs::read(&c) {
            Ok(o) if empreinte(&o) != self.emp_man => {
                let e = (empreinte(&o), None);
                if self.gardes.get(&Uuid::nil()) != Some(&e) {
                    mettre_de_cote(&self.racine, &c, "externe")?;
                    self.ecarte = true
                }
                self.gardes.insert(Uuid::nil(), e);
            }
            Err(x) if x.kind() != NotFound => ecarter(&self.racine, &c)?,
            _ => { }
        }
        self.secourir();
        let o = serde_json::to_vec_pretty(&self.manifeste)?;
        atomique::ecrire(&c, &o)?; self.emp_man = empreinte(&o); Ok(())
    }
    /// Modifie les champs fournis ; identifiant, version et dates restent sous contrôle du noyau.
    pub fn enregistrer(&mut self, id: Uuid, champs: Map<String, Value>) -> Res<Enregistre> {
        let mut v = serde_json::to_value(self.doc(id)?)?;
        for (k, x) in champs { if !matches!(k.as_str(), "id" | "version" | "cree" | "modifie") { v[k] = x } }
        let mut d: Document = serde_json::from_value(v)?; d.modifie = maintenant();
        let modifie = d.modifie; let conflit = self.ecrire_doc(d)?;
        Ok(Enregistre { modifie, conflit })
    }
    pub fn vider_corbeille(&mut self) -> Res<Vec<Uuid>> {
        let c = self.manifeste.racines.corbeille;
        let l: Vec<Uuid> = trouver(&mut self.manifeste.arbre, c).unwrap().enfants.iter().map(|n| n.id).collect();
        self.supprimer(&l)
    }
    /// Efface pour de bon des éléments de la corbeille, avec leurs sous-documents, instantanés et fichiers. Hors de la corbeille, rien n'est jamais supprimé.
    /// Plus rien d'antérieur ne s'annule : une annulation ferait revenir ce qui vient d'être effacé.
    pub fn supprimer(&mut self, l: &[Uuid]) -> Res<Vec<Uuid>> {
        fn oter(v: &mut Vec<Noeud>, l: &[Uuid], ids: &mut Vec<Uuid>) {
            v.retain_mut(|n| if l.contains(&n.id) { n.ids(ids); false } else { oter(&mut n.enfants, l, ids); true })
        }
        self.modifiable()?;
        let c = self.manifeste.racines.corbeille;
        let avant = self.manifeste.arbre.clone();
        let mut ids = vec![];
        oter(&mut trouver(&mut self.manifeste.arbre, c).unwrap().enfants, l, &mut ids);
        if let Some(i) = l.iter().find(|i| !ids.contains(i)) {
            self.manifeste.arbre = avant;
            return err("hors_corbeille", i)
        }
        // Dernier garde-fou : quoi que dise le classeur, une racine et ce qu'elle porte ne s'effacent jamais.
        if let Some(i) = ids.iter().find(|i| self.est_racine(**i)) {
            self.manifeste.arbre = avant;
            return err("hors_corbeille", i)
        }
        if ids.is_empty() { return Ok(ids) }
        if let Err(e) = self.ecrire_manifeste() { self.manifeste.arbre = avant; return Err(e) }
        self.faits.clear();
        self.defaits.clear();
        let images: Vec<_> = ids.iter().filter_map(|i| self.docs.get(i)).flat_map(Document::images).collect();
        for id in &ids {
            if let Some(f) = self.docs.get(id).and_then(|d| d.fichier.as_ref()) {
                if let Ok(c) = self.chemin_media(*id, &f.ext) { let _ = fs::remove_file(c); }
            }
            self.oublier(*id);
        }
        self.effacer_images(&images); Ok(ids)
    }
    /// Efface un document du disque, de l'index et de la mémoire.
    pub(crate) fn oublier(&mut self, id: Uuid) {
        let _ = fs::remove_file(chemin_doc(&self.racine, id));
        let _ = fs::remove_dir_all(self.dossier_inst(id));
        let _ = self.index.retirer(id);
        self.docs.remove(&id);
        self.emp.remove(&id);
    }
    /// Relit ce qui a changé hors de l'application. Renvoie les documents rechargés. Ce qu'ils contenaient ici est d'abord gardé en version :
    /// un fichier venu d'ailleurs peut être plus ancien. Si la version ne peut pas s'écrire, le document reste comme il est.
    pub fn relire_externes(&mut self, titre_garde: &str) -> Res<Vec<Uuid>> {
        let (mut v, mut illustre) = (vec![], false);
        let ids: Vec<Uuid> = self.docs.keys().copied().collect();
        for id in ids {
            let Ok(o) = fs::read(chemin_doc(&self.racine, id)) else { continue }; let e = empreinte(&o);
            if self.emp.get(&id) != Some(&e) {
                if let Ok(d) = serde_json::from_slice::<Document>(&o) {
                    if d.id == id {
                        let ici = &self.docs[&id];
                        if !self.lecture_seule
                            && !difference(ici, &d)?.is_empty()
                            && self.deposer(id, titre_garde, ici.clone()).is_err() { continue }
                        let _ = self.index.mettre(&d, e);
                        illustre |= d.illustre();
                        self.emp.insert(id, e);
                        self.docs.insert(id, d);
                        v.push(id)
                    }
                }
            }
        }
        // Écrit tout de suite, pour qu'une version plus ancienne refuse ce projet au lieu d'en retirer l'image. Sauf si le classeur a lui aussi changé
        // ailleurs : rien ne presse assez pour remplacer l'autre. Un échec se rattrape à la prochaine écriture, ou à l'ouverture.
        if illustre && self.manifeste.format < ILLUSTRE && !self.lecture_seule && !self.classeur_change() {
            let f = std::mem::replace(&mut self.manifeste.format, ILLUSTRE);
            if self.ecrire_manifeste().is_err() { self.manifeste.format = f }
        }
        Ok(v)
    }
    /// Le classeur du disque n'est plus celui que l'on a lu ou écrit ici : un autre programme, ou un autre ordinateur, l'a changé.
    fn classeur_change(&self) -> bool {
        fs::read(self.racine.join("projet.json")).is_ok_and(|o| empreinte(&o) != self.emp_man)
    }
    /// Ce qu'il faut dire à l'utilisateur d'un classeur changé ailleurs, une fois pour chaque changement : `attend` tant que le sien n'a rien remplacé,
    /// `ecarte` quand l'autre vient d'aller dans `conflits/`.
    pub fn classeur_externe(&mut self) -> Option<&'static str> {
        if std::mem::take(&mut self.ecarte) { return Some("ecarte") }
        let o = fs::read(self.racine.join("projet.json")).ok()?;
        let e = empreinte(&o);
        if e == self.emp_man
            || self.vu_ailleurs == Some(e)
            || serde_json::from_slice::<Manifeste>(&o).is_err() { return None }
        self.vu_ailleurs = Some(e);
        Some("attend")
    }
    /// Avant de prendre le classeur du disque : celui que l'on avait ici va dans `conflits/`.
    pub fn garder_classeur(&self) -> Res<()> {
        self.modifiable()?;
        let d = self.racine.join("conflits"); fs::create_dir_all(&d)?;
        atomique::ecrire(
            &d.join(format!("{}-remplace-projet.json", maintenant())),
            &serde_json::to_vec_pretty(&self.manifeste)?
        )
    }
    /// Un projet neuf n'a rien à annuler.
    pub fn oublier_operations(&mut self) { self.faits.clear(); self.defaits.clear() }
    /// Remplace des réglages du projet ; `titre` et `auteur` sont ceux du manifeste.
    pub fn regler(&mut self, r: Map<String, Value>) -> Res<()> {
        self.modifiable()?; let avant = self.manifeste.clone();
        for (k, v) in r {
            match (k.as_str(), v.as_str()) {
                ("titre", Some(s)) => self.manifeste.titre = s.into(),
                ("auteur", Some(s)) => self.manifeste.auteur = s.into(),
                _ => { self.manifeste.reglages.insert(k, v); }
            }
        }
        if let Err(e) = self.ecrire_manifeste() { self.manifeste = avant; return Err(e) }
        Ok(())
    }
    /// L'extension vient du fichier du projet, qui peut venir d'ailleurs : elle ne doit pas mener hors de `medias/`.
    pub fn chemin_media(&self, id: Uuid, ext: &str) -> Res<PathBuf> {
        if ext.is_empty() || ext.len() > 12 || !ext.chars().all(|c| c.is_ascii_alphanumeric()) {
            return err("fichier_refuse", ext)
        }
        Ok(self.racine.join("medias").join(format!("{id}.{ext}")))
    }
    pub fn deposer_media(&self, id: Uuid, ext: &str, octets: &[u8]) -> Res<()> {
        self.modifiable()?;
        let c = self.chemin_media(id, ext)?;
        fs::create_dir_all(self.racine.join("medias"))?;
        atomique::ecrire(&c, octets)
    }
    pub fn media(&self, id: Uuid) -> Res<Vec<u8>> {
        match &self.doc(id)?.fichier {
            Some(f) => Ok(fs::read(self.chemin_media(id, &f.ext)?)?),
            None => err("introuvable", id)
        }
    }

    pub fn dictionnaire(&self) -> HashSet<String> {
        fs::read_to_string(self.racine.join("dictionnaire.txt")).unwrap_or_default()
            .lines()
            .map(str::trim)
            .filter(|l| !l.is_empty())
            .map(Into::into)
            .collect()
    }
    pub fn apprendre(&self, mot: &str) -> Res<()> {
        self.modifiable()?;
        let mut v: Vec<String> = self.dictionnaire().into_iter().collect();
        let m = mot.replace('’', "'");
        if !v.contains(&m) { v.push(m) }
        v.sort();
        atomique::ecrire(&self.racine.join("dictionnaire.txt"), (v.join("\n") + "\n").as_bytes())
    }
    pub fn dossier_archives(&self) -> PathBuf { self.lieux.archives.join(self.manifeste.id.to_string()) }
    /// `None` : rien n'a changé depuis la dernière sauvegarde.
    pub fn sauvegarder(&self, garder: usize) -> Res<Option<PathBuf>> {
        self.modifiable()?;
        crate::sauvegarde::tourner(&self.racine, &self.dossier_archives(), garder)
    }
}
pub(crate) fn chemin_doc(r: &Path, id: Uuid) -> PathBuf { r.join("documents").join(format!("{id}.json")) }
/// Un fichier qu'on ne peut plus lire ne se recopie pas : il change de place, et rien ne l'écrase.
fn ecarter(racine: &Path, p: &Path) -> Res<()> {
    let d = racine.join("conflits"); fs::create_dir_all(&d)?;
    Ok(fs::rename(p, d.join(format!("{}-illisible-{}", maintenant(), p.file_name().unwrap().to_string_lossy())))?)
}
pub(crate) fn mettre_de_cote(racine: &Path, p: &Path, motif: &str) -> Res<()> {
    let d = racine.join("conflits"); fs::create_dir_all(&d)?;
    fs::copy(p, d.join(format!("{}-{motif}-{}", maintenant(), p.file_name().unwrap().to_string_lossy())))?; Ok(())
}
