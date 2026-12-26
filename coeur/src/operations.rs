//! Opérations sur la structure : créer, déplacer, scinder, fusionner, dupliquer, remplacer partout…
//! Une seule primitive, toujours annulable. Rien de ce qui a été écrit depuis n'est perdu par une annulation.
use crate::{erreur::{err, Res}, modele::*, projet::Projet};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::{collections::HashSet, fs};
use uuid::Uuid;
/// Document à créer, vierge ou d'après un autre (`copieDe`), puis champs imposés.
#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Nouveau {
    pub id: Uuid,
    #[serde(default)] pub copie_de: Option<Uuid>,
    #[serde(default)] pub champs: Map<String, Value>
}
#[derive(Deserialize, Debug, Clone)]
pub struct Modif { pub id: Uuid, pub champs: Map<String, Value> }
#[derive(Deserialize, Debug, Clone, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Operation {
    pub nom: String,
    pub arbre: Option<Vec<Noeud>>,
    pub nouveaux: Vec<Nouveau>,
    pub modifs: Vec<Modif>,
    /// Instantanés à recopier d'un document vers un autre (fusion).
    pub instantanes: Vec<(Uuid, Uuid)>,
    /// Titre de l'instantané à prendre avant de modifier chaque document.
    pub instantane_avant: Option<String>,
    /// Réglages du projet changés avec le reste : le plan du livre. `null` retire la clé.
    pub reglages: Map<String, Value>,
}
#[derive(Clone)]
struct Reglage { cle: String, avant: Option<Value>, apres: Option<Value> }
#[derive(Clone)]
struct Changement { avant: Option<Document>, apres: Document }
#[derive(Clone)]
struct Copie { de: Uuid, source: Uuid, vers: Uuid, id: Uuid }
#[derive(Clone)]
pub struct Etape {
    nom: String,
    arbre_avant: Vec<Noeud>,
    arbre_apres: Vec<Noeud>,
    docs: Vec<Changement>,
    copies: Vec<Copie>,
    reglages: Vec<Reglage>
}
#[derive(Serialize, Debug, Default)]
pub struct Effet {
    pub arbre: Vec<Noeud>,
    pub changes: Vec<Uuid>,
    pub retires: Vec<Uuid>,
    /// Réglages que l'opération touche, tels qu'ils sont maintenant ; `null` : la clé n'y est plus.
    pub reglages: Map<String, Value>,
    pub annuler: Option<String>,
    pub retablir: Option<String>,
    pub nom: String
}
const LIMITE: usize = 100;
/// `null` retire le champ : une liste ou un texte vidés ne s'écrivent pas, et reprennent leur valeur par défaut.
fn poser(d: &Document, champs: &Map<String, Value>) -> Res<Document> {
    let mut v = serde_json::to_value(d)?; let o = v.as_object_mut().unwrap();
    for (k, x) in champs {
        if !matches!(k.as_str(), "id" | "version" | "cree" | "modifie") {
            if x.is_null() { o.remove(k); } else { o.insert(k.clone(), x.clone()); }
        }
    }
    Ok(serde_json::from_value(v)?)
}
/// Champs qui diffèrent entre deux états, avec leur valeur dans `vers`.
pub(crate) fn difference(de: &Document, vers: &Document) -> Res<Map<String, Value>> {
    let (a, b) = (serde_json::to_value(de)?, serde_json::to_value(vers)?);
    let (a, b) = (a.as_object().unwrap(), b.as_object().unwrap());
    let cles: HashSet<&String> = a.keys().chain(b.keys()).collect();
    Ok(cles.into_iter().filter(|k| !matches!(
        k.as_str(),
        "id" | "version" | "cree" | "modifie"
    ) && a.get(*k) != b.get(*k)).map(|k| (k.clone(), b.get(k).cloned().unwrap_or(Value::Null))).collect())
}
/// Titre, statut, notes, synopsis… : ce qui a été retouché depuis reste tel quel. Seul le texte se remplace, et il part d'abord en version.
/// Les champs personnalisés se comparent un à un : en changer un ne retient pas les autres.
fn epargner(champs: &mut Map<String, Value>, attendu: &Document, actuel: &Document) -> Res<()> {
    let (a, b) = (serde_json::to_value(attendu)?, serde_json::to_value(actuel)?);
    let vide = Map::new();
    champs.retain(|k, x| {
        if k == "contenu" || a.get(k) == b.get(k) { return true }
        if k != "champs" { return false }
        let sous = |v: &Value| v.get(k).and_then(Value::as_object).unwrap_or(&vide).clone();
        let (a, mut b, vers) = (sous(&a), sous(&b), x.as_object().cloned().unwrap_or_default());
        for c in a.keys().chain(vers.keys()).cloned().collect::<HashSet<_>>() {
            if a.get(&c) != b.get(&c) { continue }
            match vers.get(&c) { Some(v) => { b.insert(c, v.clone()); } None => { b.remove(&c); } }
        }
        *x = Value::Object(b);
        true
    });
    Ok(())
}
fn ids_de(a: &[Noeud]) -> Vec<Uuid> { let mut v = vec![]; a.iter().for_each(|n| n.ids(&mut v)); v }
impl Projet {
    fn arbre_valide(&self, a: &[Noeud], attendus: &HashSet<Uuid>) -> bool {
        let l = ids_de(a); let s: HashSet<Uuid> = l.iter().copied().collect(); let r = self.manifeste.racines.liste();
        l.len() == s
            .len() && s == *attendus && a
            .iter()
            .map(|n| n.id)
            .filter(|i| r.contains(i))
            .collect::<Vec<_>>() == r
    }
    pub fn creer_document(&mut self, genre: Genre, titre: &str, parent: Uuid, rang: usize) -> Res<Document> {
        let id = Uuid::new_v4(); let mut a = self.manifeste.arbre.clone();
        let Some(p) = trouver(&mut a, parent) else { return err("introuvable", parent) };
        let r = rang.min(p.enfants.len());
        p.enfants.insert(r, Noeud::feuille(id));
        let champs = serde_json::json!({ "genre": genre, "titre": titre }).as_object().unwrap().clone();
        self.operer(Operation {
            nom: "creer".into(),
            arbre: Some(a),
            nouveaux: vec![Nouveau { id, copie_de: None, champs }],
            ..Default::default()
        })?;
        Ok(self.doc(id)?.clone())
    }
    pub fn enregistrer_arbre(&mut self, a: Vec<Noeud>) -> Res<()> {
        self.operer(Operation { nom: "deplacer".into(), arbre: Some(a), ..Default::default() }).map(|_| ())
    }

    pub fn operer(&mut self, o: Operation) -> Res<Effet> {
        self.modifiable()?;
        let mut docs = vec![];
        for n in &o.nouveaux {
            if self.docs.contains_key(&n.id) { return err("existe_deja", n.id) }
            let mut d = Document::nouveau(Genre::Texte, "");
            if let Some(c) = n.copie_de {
                let s = self.doc(c)?.clone();
                d = Document { id: d.id, cree: d.cree, modifie: d.modifie, version: d.version, ..s }
            }
            d.id = n.id;
            if let (Some(c), Some(f)) = (n.copie_de, &d.fichier) {
                let o = fs::read(self.chemin_media(c, &f.ext)?)?;
                self.deposer_media(n.id, &f.ext, &o)?;
            }
            docs.push(Changement { avant: None, apres: poser(&d, &n.champs)? });
        }
        for m in &o.modifs {
            let s = self.doc(m.id)?.clone();
            let mut a = poser(&s, &m.champs)?;
            a.modifie = maintenant();
            docs.push(Changement { avant: Some(s), apres: a })
        }
        let arbre_avant = self.manifeste.arbre.clone();
        let arbre_apres = o.arbre.unwrap_or_else(|| arbre_avant.clone());
        let attendus: HashSet<Uuid> = ids_de(&arbre_avant).into_iter().chain(o.nouveaux.iter().map(|n| n.id)).collect();
        if !self.arbre_valide(&arbre_apres, &attendus) { return err("arbre_invalide", "") }
        if let Some(t) = &o.instantane_avant { for m in &o.modifs { self.prendre_instantane(m.id, t)?; } }
        let mut copies = vec![];
        for (de, vers) in o.instantanes {
            for i in self.instantanes(de)? { copies.push(Copie { de, source: i.id, vers, id: Uuid::new_v4() }) }
        }
        let reglages = o.reglages.into_iter().map(|(cle, v)| Reglage {
            avant: self.manifeste.reglages.get(&cle).cloned(),
            apres: Some(v).filter(|v| !v.is_null()),
            cle
        }).collect();
        let e = Etape { nom: o.nom, arbre_avant, arbre_apres, docs, copies, reglages };
        self.appliquer(&e)?;
        let ef = self.effet(&e, vec![]);
        self.defaits.clear();
        self.faits.push(e);
        if self.faits.len() > LIMITE { self.faits.remove(0); }
        Ok(self.pile(ef))
    }
    /// Écrit les documents créés, puis les modifiés, puis l'arborescence : une coupure laisse au pire un doublon, jamais un trou.
    fn appliquer(&mut self, e: &Etape) -> Res<()> {
        let mut ecrits: Vec<(Uuid, Option<Document>)> = vec![];
        let r = (|| -> Res<()> {
            for c in &e.docs {
                let avant = self.docs.get(&c.apres.id).cloned();
                let d = match (&c.avant, &avant) {
                    (Some(a), Some(cur)) => {
                        let mut suite = difference(a, &c.apres)?;
                        epargner(&mut suite, a, cur)?;
                        let mut d = poser(cur, &suite)?;
                        d.modifie = maintenant();
                        d
                    }
                    (None, Some(cur)) => cur.clone(),
                    _ => c.apres.clone()
                };
                ecrits.push((d.id, avant)); self.ecrire_doc(d)?;
            }
            for c in &e.copies {
                if let Ok(mut i) = self.instantane(c.de, c.source) {
                    i.id = c.id;
                    fs::create_dir_all(self.dossier_inst(c.vers))?;
                    crate::atomique::ecrire(
                        &self.dossier_inst(c.vers).join(format!("{}.json", c.id)),
                        &serde_json::to_vec(&i)?
                    )?;
                }
            }
            let garde = (std::mem::take(&mut self.manifeste.arbre), self.manifeste.reglages.clone());
            self.manifeste.arbre = self.accorder(e.arbre_apres.clone(), &HashSet::new());
            for r in &e.reglages { self.remplacer_reglage(&r.cle, &r.avant, &r.apres); }
            if let Err(x) = self.ecrire_manifeste() {
                (self.manifeste.arbre, self.manifeste.reglages) = garde;
                return Err(x)
            }
            Ok(())
        })();
        if r.is_err() {
            self.revenir(ecrits);
            for c in &e.copies { let _ = fs::remove_file(self.dossier_inst(c.vers).join(format!("{}.json", c.id))); }
        }
        r
    }
    /// Un réglage changé depuis, par une autre voie, reste tel quel.
    fn remplacer_reglage(&mut self, cle: &str, attendu: &Option<Value>, vers: &Option<Value>) {
        let r = &mut self.manifeste.reglages;
        if r.get(cle) != attendu.as_ref() { return }
        match vers { Some(v) => { r.insert(cle.into(), v.clone()); } None => { r.remove(cle); } }
    }
    /// Échec en cours de route : chaque document reprend son état d'avant.
    fn revenir(&mut self, l: Vec<(Uuid, Option<Document>)>) {
        for (id, avant) in l {
            match avant {
                Some(d) => { if self.ecrire_doc(d.clone()).is_err() { self.docs.insert(id, d); } }
                None => self.oublier(id)
            }
        }
    }
    /// Un document présent mais absent de l'arbre va à la corbeille ; un nœud sans document disparaît, ses enfants remontent.
    fn accorder(&self, a: Vec<Noeud>, partants: &HashSet<Uuid>) -> Vec<Noeud> {
        fn filtrer(l: Vec<Noeud>, ok: &dyn Fn(Uuid) -> bool) -> Vec<Noeud> {
            l.into_iter().flat_map(|mut n| {
                n.enfants = filtrer(n.enfants, ok);
                if ok(n.id) { vec![n] } else { n.enfants }
            }).collect()
        }
        let mut a = filtrer(a, &|i| self.docs.contains_key(&i) && !partants.contains(&i));
        let dans: HashSet<Uuid> = ids_de(&a).into_iter().collect();
        let mut hors: Vec<Uuid> = self.docs.keys()
            .filter(|i| !dans.contains(i) && !partants.contains(i))
            .copied()
            .collect();
        hors.sort();
        if let Some(c) = trouver(&mut a, self.manifeste.racines.corbeille) {
            c.enfants.extend(hors.into_iter().map(Noeud::feuille))
        }
        a
    }
    fn effet(&self, e: &Etape, retires: Vec<Uuid>) -> Effet {
        Effet {
            arbre: self.manifeste.arbre.clone(),
            changes: e.docs.iter().map(|c| c.apres.id).filter(|i| self.docs.contains_key(i)).collect(),
            retires,
            reglages: e.reglages.iter().map(|r| {
                (r.cle.clone(), self.manifeste.reglages.get(&r.cle).cloned().unwrap_or(Value::Null))
            }).collect(),
            nom: e.nom.clone(),
            ..Default::default()
        }
    }
    fn pile(&self, mut ef: Effet) -> Effet {
        ef.annuler = self.faits.last().map(|e| e.nom.clone());
        ef.retablir = self.defaits.last().map(|e| e.nom.clone());
        ef
    }
    pub fn annuler(&mut self, titre_garde: &str) -> Res<Option<Effet>> {
        self.modifiable()?; let Some(e) = self.faits.pop() else { return Ok(None) };
        match self.defaire(&e, titre_garde) {
            Ok(r) => { let ef = self.effet(&e, r); self.defaits.push(e); Ok(Some(self.pile(ef))) }
            Err(x) => { self.faits.push(e); Err(x) }
        }
    }
    fn defaire(&mut self, e: &Etape, titre_garde: &str) -> Res<Vec<Uuid>> {
        let mut partants = HashSet::new(); let mut ecrits = vec![];
        let r = (|| -> Res<()> {
            for c in &e.docs {
                let Some(cur) = self.docs.get(&c.apres.id).cloned() else { continue };
                match &c.avant {
                    // Créé puis laissé tel quel : il disparaît. Retouché, ou gardé en version, il part à la corbeille (voir `accorder`).
                    None => {
                        let gardes = fs::read_dir(self.dossier_inst(cur.id)).is_ok_and(|mut l| l.next().is_some());
                        if !gardes && difference(&c.apres, &cur)?.is_empty() { partants.insert(cur.id); }
                    }
                    Some(a) => {
                        let mut retour = difference(&c.apres, a)?;
                        epargner(&mut retour, &c.apres, &cur)?;
                        if retour.contains_key("contenu") && cur.contenu != c.apres.contenu {
                            self.deposer(cur.id, titre_garde, cur.clone())?;
                        }
                        let mut d = poser(&cur, &retour)?;
                        d.modifie = maintenant();
                        ecrits.push((d.id, Some(cur)));
                        self.ecrire_doc(d)?;
                    }
                }
            }
            let garde = (self.manifeste.arbre.clone(), self.manifeste.reglages.clone());
            self.manifeste.arbre = self.accorder(e.arbre_avant.clone(), &partants);
            for r in &e.reglages { self.remplacer_reglage(&r.cle, &r.apres, &r.avant); }
            if let Err(x) = self.ecrire_manifeste() {
                (self.manifeste.arbre, self.manifeste.reglages) = garde;
                return Err(x)
            }
            Ok(())
        })();
        if let Err(x) = r { self.revenir(ecrits); return Err(x) }
        for c in &e.copies { let _ = fs::remove_file(self.dossier_inst(c.vers).join(format!("{}.json", c.id))); }
        let v: Vec<Uuid> = partants.into_iter().collect(); for i in &v { self.oublier(*i) } Ok(v)
    }
    pub fn retablir(&mut self, titre_garde: &str) -> Res<Option<Effet>> {
        self.modifiable()?; let Some(e) = self.defaits.pop() else { return Ok(None) };
        // Un texte retouché depuis l'annulation est gardé en instantané avant d'être remplacé.
        for c in &e.docs {
            if let (Some(a), Some(cur)) = (&c.avant, self.docs.get(&c.apres.id)) {
                if a.contenu != c.apres.contenu && cur.contenu != a.contenu {
                    self.deposer(cur.id, titre_garde, cur.clone())?;
                }
            }
        }
        if let Err(x) = self.appliquer(&e) { self.defaits.push(e); return Err(x) }
        let ef = self.effet(&e, vec![]); self.faits.push(e); Ok(Some(self.pile(ef)))
    }
}
