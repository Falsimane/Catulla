//! D'un projet à l'autre : copier des documents avec tout ce qui les décrit, ou reprendre un projet entier. L'original n'est jamais modifié.
use crate::{
    erreur::{err, Res},
    index::plier,
    modele::*,
    operations::{Effet, Nouveau, Operation},
    projet::Projet
};
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::collections::{HashMap, HashSet};
use uuid::Uuid;

/// Ce qui a été copié, et ce qui n'a pas pu suivre. Chaque compte non nul se dit à l'utilisateur.
#[derive(Serialize, Debug, Default, Clone, PartialEq)]
pub struct Bilan {
    pub documents: usize,
    /// Éléments posés, dans le projet d'arrivée.
    pub poses: Vec<Uuid>,
    /// Étiquettes, statuts, mots-clés, champs et styles que le projet d'arrivée n'avait pas.
    pub crees: Vec<String>,
    /// Liens et signets vers des documents restés dans l'autre projet : le texte demeure.
    pub liens: usize,
    /// Documents ayant des versions : elles restent dans le projet d'origine.
    pub versions: usize,
}
const LISTES: [&str; 4] = ["etiquettes", "statuts", "motsCles", "typesSection"];
fn liste(r: &Map<String, Value>, k: &str) -> Vec<Value> {
    r.get(k).and_then(Value::as_array).cloned().unwrap_or_default()
}
fn texte<'a>(v: &'a Value, k: &str) -> &'a str { v[k].as_str().unwrap_or("") }

/// Accorde les réglages des deux projets : une valeur de même nom est la même, les autres se créent.
struct Accord<'a> {
    de: &'a Map<String, Value>,
    vers: Map<String, Value>,
    changees: HashSet<&'static str>,
    /// (liste, identifiant d'origine) → identifiant d'arrivée.
    deja: HashMap<(&'static str, String), Option<String>>,
    crees: Vec<String>,
}
impl Accord<'_> {
    fn ajouter(&mut self, k: &'static str, v: Value) {
        let mut l = liste(&self.vers, k);
        let nom = texte(&v, "nom").trim();
        if !nom.is_empty() { self.crees.push(nom.into()) }
        l.push(v);
        self.vers.insert(k.into(), l.into());
        self.changees.insert(k);
    }
    /// Un identifiant libre dans la liste d'arrivée ; celui d'origine s'il n'est pas pris.
    fn libre(&self, k: &str, id: &str) -> String {
        if liste(&self.vers, k).iter().any(|x| texte(x, "id") == id) {
            format!("{}-{}", id.split('-').next().unwrap_or("x"), &Uuid::new_v4().simple().to_string()[..8])
        } else {
            id.into()
        }
    }
    fn valeur(&mut self, k: &'static str, id: &str) -> Option<String> {
        if let Some(x) = self.deja.get(&(k, id.to_string())) { return x.clone() }
        // Inscrit d'abord : deux mots-clés rangés l'un dans l'autre ne tournent pas en rond.
        self.deja.insert((k, id.into()), None);
        let mut v = liste(self.de, k).into_iter().find(|x| texte(x, "id") == id)?;
        let nom = plier(texte(&v, "nom"));
        let vers = liste(&self.vers, k);
        let meme = vers.iter()
            .find(|x| texte(x, "id") == id && plier(texte(x, "nom")) == nom)
            .or_else(|| vers.iter().find(|x| plier(texte(x, "nom")) == nom))
            .map(|x| texte(x, "id").to_string());
        let n = match meme {
            Some(i) => i,
            None => {
                let n = self.libre(k, id);
                v["id"] = n.clone().into();
                if let Some(p) = v["parent"].as_str().map(str::to_string) {
                    match self.valeur(k, &p) {
                        Some(p) => v["parent"] = p.into(),
                        None => { v.as_object_mut().unwrap().remove("parent"); }
                    }
                }
                self.ajouter(k, v);
                n
            }
        };
        self.deja.insert((k, id.into()), Some(n.clone()));
        Some(n)
    }
    /// Un style du projet, de paragraphe ou de mots. Un style de Catulla redéfini garde l'allure du projet d'arrivée.
    fn style(&mut self, id: &str) -> Option<String> {
        if !id.starts_with("s-") { return Some(id.into()) }
        if let Some(x) = self.deja.get(&("styles", id.to_string())) { return x.clone() }
        let r = liste(self.de, "styles").into_iter().find(|x| texte(x, "id") == id).map(|mut v| {
            let nom = plier(texte(&v, "nom"));
            let mots = v["caractere"] == true;
            let meme = liste(&self.vers, "styles").iter()
                .find(|x| plier(texte(x, "nom")) == nom && (x["caractere"] == true) == mots)
                .map(|x| texte(x, "id").to_string());
            meme.unwrap_or_else(|| {
                let n = self.libre("styles", id);
                v["id"] = n.clone().into();
                self.ajouter("styles", v);
                n
            })
        });
        self.deja.insert(("styles", id.into()), r.clone());
        r
    }
    /// Un champ du projet : même nom et même genre, ou il se crée. Rend son identifiant et la valeur accordée.
    fn champ(&mut self, id: &str, valeur: &Value) -> Option<(String, Value)> {
        let v = liste(self.de, "champs").into_iter().find(|x| texte(x, "id") == id)?;
        let (nom, genre) = (plier(texte(&v, "nom")), texte(&v, "genre").to_string());
        let k = ("champs", id.to_string());
        let n = match self.deja.get(&k) {
            Some(Some(n)) => n.clone(),
            _ => {
                let meme = liste(&self.vers, "champs").iter()
                    .find(|x| plier(texte(x, "nom")) == nom && texte(x, "genre") == genre)
                    .map(|x| texte(x, "id").to_string());
                let n = meme.unwrap_or_else(|| {
                    let n = self.libre("champs", id);
                    let mut c = v.clone();
                    c["id"] = n.clone().into();
                    self.ajouter("champs", c);
                    n
                });
                self.deja.insert(k, Some(n.clone()));
                n
            }
        };
        if genre != "liste" { return Some((n, valeur.clone())) }
        let o = v["options"].as_array()?.iter().find(|o| o["id"] == *valeur)?.clone();
        let mut l = liste(&self.vers, "champs");
        let c = l.iter_mut().find(|x| texte(x, "id") == n)?;
        if !c["options"].is_array() { c["options"] = json!([]) }
        let opts = c["options"].as_array_mut()?;
        if let Some(x) = opts.iter().find(|x| plier(texte(x, "nom")) == plier(texte(&o, "nom"))) {
            return Some((n, x["id"].clone()))
        }
        let mut o = o;
        if opts.iter().any(|x| x["id"] == o["id"]) { o["id"] = format!("o-{}", Uuid::new_v4().simple()).into() }
        let i = o["id"].clone();
        opts.push(o);
        self.vers.insert("champs".into(), l.into());
        self.changees.insert("champs");
        Some((n, i))
    }
    /// Styles, liens et couleurs d'un contenu. Un lien vers un document qui ne suit pas redevient du texte.
    fn contenu(&mut self, v: &mut Value, ids: &HashMap<Uuid, Uuid>, connu: &dyn Fn(&Uuid) -> bool, perdus: &mut usize) {
        if v["type"] == "paragraphe" {
            if let Some(s) = v["attrs"]["style"].as_str().map(str::to_string) {
                v["attrs"]["style"] = self.style(&s).unwrap_or_else(|| "corps".into()).into()
            }
        }
        if let Some(m) = v.get_mut("marks").and_then(Value::as_array_mut) {
            m.retain_mut(|m| match m["type"].as_str().unwrap_or("") {
                // Une passe de révision appartient au projet où elle a commencé.
                "revision" => false,
                "caractere" => match self.style(m["attrs"]["id"].as_str().unwrap_or("")) {
                    Some(s) => { m["attrs"]["id"] = s.into(); true }
                    None => false
                },
                "lien" => {
                    let h = m["attrs"]["href"].as_str().unwrap_or("");
                    let Some(i) = h.strip_prefix("catulla:").and_then(|i| Uuid::parse_str(i).ok()) else { return true };
                    match ids.get(&i) {
                        Some(n) => { m["attrs"]["href"] = format!("catulla:{n}").into(); true }
                        None if connu(&i) => true,
                        None => { *perdus += 1; false }
                    }
                }
                _ => true
            });
            if m.is_empty() { v.as_object_mut().unwrap().remove("marks"); }
        }
        if let Some(c) = v.get_mut("content").and_then(Value::as_array_mut) {
            c.iter_mut().for_each(|x| self.contenu(x, ids, connu, perdus))
        }
    }
}
/// Un groupe de branches à poser sous `parent`, à la fin.
struct Groupe { parent: Uuid, noeuds: Vec<Noeud> }
fn copier(de: &Projet, vers: &mut Projet, groupes: Vec<Groupe>, dossiers: Vec<(Uuid, String)>) -> Res<(Bilan, Effet)> {
    vers.modifiable()?;
    let mut anciens = vec![];
    groupes.iter().flat_map(|g| &g.noeuds).for_each(|n| n.ids(&mut anciens));
    let faits: HashSet<Uuid> = dossiers.iter().map(|d| d.0).collect();
    let ids: HashMap<Uuid, Uuid> = anciens.iter()
        .filter(|i| !faits.contains(i))
        .map(|i| (*i, Uuid::new_v4()))
        .collect();
    let mut a = Accord {
        de: &de.manifeste.reglages,
        vers: vers.manifeste.reglages.clone(),
        changees: HashSet::new(),
        deja: HashMap::new(),
        crees: vec![]
    };
    let mut b = Bilan { documents: ids.len(), ..Default::default() };
    let mut nouveaux: Vec<Nouveau> = dossiers.iter().map(|(i, t)| Nouveau {
        id: *i,
        copie_de: None,
        champs: json!({ "genre": "dossier", "titre": t }).as_object().unwrap().clone()
    }).collect();
    let mut images: HashMap<Uuid, Image> = HashMap::new();
    let versions: HashSet<Uuid> = de.avec_instantanes().into_iter().collect();
    for i in &anciens {
        let Some(n) = ids.get(i) else { continue };
        let mut d = de.doc(*i)?.clone();
        if versions.contains(i) { b.versions += 1 }
        let connu = |x: &Uuid| vers.docs.contains_key(x);
        for v in d.contenu.iter_mut().chain(d.notes.iter_mut()) { a.contenu(v, &ids, &connu, &mut b.liens) }
        let avant = d.signets.len();
        d.signets.retain_mut(|s| {
            if s["genre"] != "doc" { return true }
            let Some(c) = s["cible"].as_str().and_then(|c| Uuid::parse_str(c).ok()) else { return false };
            if let Some(x) = ids.get(&c) { s["cible"] = x.to_string().into(); return true }
            connu(&c)
        });
        b.liens += avant - d.signets.len();
        d.etiquette = d.etiquette.and_then(|x| a.valeur(LISTES[0], &x));
        d.statut = d.statut.and_then(|x| a.valeur(LISTES[1], &x));
        d.mots_cles = d.mots_cles.iter().filter_map(|x| a.valeur(LISTES[2], x)).collect();
        d.type_section = d.type_section.and_then(|x| a.valeur(LISTES[3], &x));
        d.champs = d.champs.iter().filter_map(|(k, v)| a.champ(k, v)).collect();
        d.modele_enfants = d.modele_enfants.and_then(|m| ids.get(&m).copied());
        if let Some(f) = &d.fichier { vers.deposer_media(*n, &f.ext, &de.media(*i)?)? }
        for x in d.images() {
            if images.contains_key(&x.id) { continue }
            if let Ok(o) = de.octets_image(&x) { images.insert(x.id, vers.deposer_image(&o)?); }
        }
        d.image = d.image.take().and_then(|x| images.get(&x.id).cloned());
        for b in d.contenu.iter_mut().chain(d.notes.iter_mut()).filter(|b| b["type"] == "image") {
            let Some(id) = b["attrs"]["src"].as_str().and_then(|i| Uuid::parse_str(i).ok()) else { continue };
            // Un fichier perdu reste signalé dans le texte copié comme il l'est dans l'original.
            if let Some(y) = images.get(&id) {
                b["attrs"]["src"] = y.id.to_string().into();
                b["attrs"]["ext"] = y.ext.clone().into()
            }
        }
        let mut c = serde_json::to_value(&d)?.as_object().cloned().unwrap_or_default();
        for k in ["id", "version", "cree", "modifie"] { c.remove(k); }
        nouveaux.push(Nouveau { id: *n, copie_de: None, champs: c });
    }
    let mut arbre = vers.manifeste.arbre.clone();
    fn neuf(n: &Noeud, ids: &HashMap<Uuid, Uuid>) -> Noeud {
        Noeud {
            id: ids.get(&n.id).copied().unwrap_or(n.id),
            enfants: n.enfants.iter().map(|e| neuf(e, ids)).collect(),
            origine: None
        }
    }
    for g in &groupes {
        let Some(p) = trouver(&mut arbre, g.parent) else { return err("introuvable", g.parent) };
        for n in &g.noeuds { let n = neuf(n, &ids); b.poses.push(n.id); p.enfants.push(n) }
    }
    b.crees = std::mem::take(&mut a.crees);
    let r: Map<String, Value> = a.changees.iter().map(|k| (k.to_string(), a.vers[*k].clone())).collect();
    if !r.is_empty() { vers.regler(r)? }
    let e = vers.operer(Operation { nom: "reprendre".into(), arbre: Some(arbre), nouveaux, ..Default::default() })?;
    Ok((b, e))
}
/// Où ranger ce qui arrive d'un autre projet.
#[derive(serde::Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Ou { Manuscrit, Recherche, Modeles }
impl Projet {
    fn racine_de(&self, o: Ou) -> Uuid {
        let r = &self.manifeste.racines;
        match o { Ou::Manuscrit => r.manuscrit, Ou::Recherche => r.recherche, Ou::Modeles => r.modeles }
    }
    fn distinct(&self, autre: &Projet) -> Res<()> {
        if self.racine == autre.racine { err("meme_projet", "") } else { Ok(()) }
    }
    /// Copie ces documents, avec leurs sous-documents, à la fin d'une racine d'un autre projet. Une racine choisie donne ce qu'elle contient.
    pub fn envoyer(&self, ids: &[Uuid], cible: &mut Projet, ou: Ou) -> Res<Bilan> {
        self.distinct(cible)?;
        let voulus: HashSet<Uuid> = ids.iter().copied().collect();
        fn sommets(l: &[Noeud], v: &HashSet<Uuid>, racines: &[Uuid], r: &mut Vec<Noeud>) {
            for n in l {
                if !v.contains(&n.id) { sommets(&n.enfants, v, racines, r) }
                else if racines.contains(&n.id) { r.extend(n.enfants.iter().cloned()) }
                else { r.push(n.clone()) }
            }
        }
        let mut noeuds = vec![];
        sommets(&self.manifeste.arbre, &voulus, &self.manifeste.racines.liste(), &mut noeuds);
        if noeuds.is_empty() { return err("introuvable", "") }
        let parent = cible.racine_de(ou);
        Ok(copier(self, cible, vec![Groupe { parent, noeuds }], vec![])?.0)
    }
    /// Reprend un autre projet entier : son manuscrit et sa recherche arrivent chacun dans un dossier à son nom, ses modèles parmi les nôtres. Sa corbeille reste chez lui.
    pub fn reprendre(&mut self, autre: &Projet) -> Res<(Bilan, Effet)> {
        self.distinct(autre)?;
        let (r, nous) = (autre.manifeste.racines.clone(), self.manifeste.racines.clone());
        let mut groupes = vec![];
        let mut dossiers = vec![];
        let titre = Some(autre.manifeste.titre.trim()).filter(|t| !t.is_empty()).unwrap_or("Projet").to_string();
        let mut recherche = vec![];
        for n in &autre.manifeste.arbre {
            if n.id == r.corbeille || (r.liste().contains(&n.id) && n.enfants.is_empty()) { continue }
            if n.id == r.manuscrit {
                let d = Uuid::new_v4();
                dossiers.push((d, titre.clone()));
                groupes.push(Groupe {
                    parent: nous.manuscrit,
                    noeuds: vec![Noeud { id: d, enfants: n.enfants.clone(), origine: None }]
                })
            } else if n.id == r.modeles {
                groupes.push(Groupe { parent: nous.modeles, noeuds: n.enfants.clone() })
            } else if n.id == r.recherche {
                recherche.extend(n.enfants.iter().cloned())
            } else {
                recherche.push(n.clone())
            }
        }
        if !recherche.is_empty() {
            let d = Uuid::new_v4();
            dossiers.push((d, titre));
            groupes.push(Groupe {
                parent: nous.recherche,
                noeuds: vec![Noeud { id: d, enfants: recherche, origine: None }]
            })
        }
        if groupes.is_empty() { return err("projet_vide", "") }
        copier(autre, self, groupes, dossiers)
    }
}
