//! Ouvrir un projet : verrou, copie de secours du manifeste, conversion, lecture, réparation du classeur.
use crate::{
    atomique::{self, empreinte},
    erreur::{err, Erreur, Res},
    index::Index,
    migration,
    modele::*,
    projet::{mettre_de_cote, Lieux, Projet, Rapport},
};
use serde_json::Value;
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::Write,
    os::unix::fs::OpenOptionsExt,
    path::Path,
    time::{Duration, Instant}
};
use uuid::Uuid;
/// Dernier `projet.json` reconnu bon. Sans lui, un seul fichier abîmé ferait perdre tout le plan du livre.
pub(crate) const SECOURS: &str = "projet.secours.json";
/// Au plus une copie de secours pendant ce délai.
const REPOS: Duration = Duration::from_secs(300);
fn verrouiller(racine: &Path) -> Res<Option<fs::File>> {
    // flock : le noyau libère le verrou si le programme meurt, il ne peut donc pas rester orphelin.
    let c = racine.join(".verrou");
    // Un raccourci à cette place ferait écrire dans un autre fichier de l'ordinateur.
    if fs::symlink_metadata(&c).is_ok_and(|m| m.is_symlink()) { fs::remove_file(&c)? }
    let mut f = fs::OpenOptions::new().create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .custom_flags(rustix::fs::OFlags::NOFOLLOW.bits() as i32)
        .open(c)?;
    // Un processus en cours de lancement garde un instant une copie du verrou rendu : on insiste avant de conclure.
    let mut essais = 0;
    while rustix::fs::flock(&f, rustix::fs::FlockOperation::NonBlockingLockExclusive).is_err() {
        essais += 1;
        if essais > 25 { return Ok(None) }
        std::thread::sleep(std::time::Duration::from_millis(20));
    }
    f.set_len(0)?; writeln!(f, "{}", std::process::id())?;
    Ok(Some(f))
}
/// Vrai si ces octets sont un manifeste utilisable : du format courant et complet, ou d'un autre format, que la suite jugera.
fn bon(o: &[u8]) -> bool {
    let Ok(v) = serde_json::from_slice::<Value>(o) else { return false };
    let Ok(f) = migration::format_de(&v) else { return false };
    v.is_object() && racines_distinctes(&v) && if est_courant(f) {
        serde_json::from_value::<Manifeste>(v).is_ok()
    } else {
        v["format"].is_u64() || v["docs"].is_array()
    }
}
/// Manuscrit, recherche, modèles et corbeille sont quatre dossiers. Si deux n'en faisaient qu'un, vider la corbeille effacerait le manuscrit.
/// Un projet du prototype n'a pas encore de racines.
fn racines_distinctes(v: &Value) -> bool {
    let r = &v["racines"];
    if r.is_null() { return true }
    // Comparées comme identifiants : le même s'écrit de plusieurs façons.
    let l: HashSet<Uuid> = ["manuscrit", "recherche", "modeles", "corbeille"]
        .iter()
        .filter_map(|k| Uuid::parse_str(r[*k].as_str()?).ok())
        .collect();
    l.len() == 4
}
/// Remplace un `projet.json` absent ou abîmé par sa copie de secours, et rend celle-ci. Le fichier abîmé va dans `conflits/`.
/// Sans copie utilisable, rien ne change : l'ouverture dira ce qui ne va pas.
fn manifeste_sain(racine: &Path, lecture_seule: bool) -> Res<Option<Vec<u8>>> {
    let c = racine.join("projet.json");
    match fs::read(&c) {
        Ok(o) if bon(&o) => return Ok(None),
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e.into()),
        _ => {}
    }
    let Some(o) = fs::read(racine.join(SECOURS)).ok().filter(|o| bon(o)) else { return Ok(None) };
    if !lecture_seule {
        if c.exists() { mettre_de_cote(racine, &c, "illisible")? }
        atomique::ecrire(&c, &o)?;
    }
    Ok(Some(o))
}
/// Les quatre racines sont au premier niveau, une fois chacune et dans l'ordre ; aucun document n'est à deux endroits. Vrai si le classeur a changé.
fn accorder_racines(m: &mut Manifeste) -> bool {
    fn uniques(l: Vec<Noeud>, vus: &mut HashSet<Uuid>) -> Vec<Noeud> {
        l.into_iter().flat_map(|mut n| {
            let neuf = vus.insert(n.id);
            n.enfants = uniques(n.enfants, vus);
            if neuf { vec![n] } else { n.enfants }
        }).collect()
    }
    fn detacher(l: &mut Vec<Noeud>, r: &[Uuid], v: &mut HashMap<Uuid, Noeud>) {
        for mut n in std::mem::take(l) {
            detacher(&mut n.enfants, r, v);
            if r.contains(&n.id) { v.insert(n.id, n); } else { l.push(n) }
        }
    }
    let r = m.racines.liste();
    let mut ids = vec![];
    m.arbre.iter().for_each(|n| n.ids(&mut ids));
    let bien = ids.len() == ids
        .iter()
        .collect::<HashSet<_>>()
        .len() && m.arbre
        .iter()
        .map(|n| n.id)
        .filter(|i| r.contains(i))
        .eq(r.iter().copied());
    if bien { return false }
    let mut reste = uniques(std::mem::take(&mut m.arbre), &mut HashSet::new());
    let mut trouvees = HashMap::new();
    detacher(&mut reste, &r, &mut trouvees);
    let mut l: Vec<Noeud> = r.iter().map(|i| trouvees.remove(i).unwrap_or_else(|| Noeud::feuille(*i))).collect();
    // Les dossiers libres du premier niveau restent avant la corbeille.
    let fin = l.pop();
    l.extend(reste);
    l.extend(fin);
    m.arbre = l;
    true
}
impl Projet {
    pub fn est_projet(racine: &Path) -> bool {
        racine.join("projet.json").is_file() || (racine.join(SECOURS).is_file() && racine.join("documents").is_dir())
    }
    pub fn ouvrir(racine: &Path, lecture_seule: bool, lieux: Lieux) -> Res<(Self, Rapport)> {
        let mut r = Rapport { lecture_seule, ..Default::default() };
        if !Self::est_projet(racine) { return err("pas_un_projet", racine.display()) }
        let verrou = if lecture_seule {
            None
        } else {
            match verrouiller(racine)? { Some(v) => Some(v), None => return err("deja_ouvert", racine.display()) }
        };
        let secouru = manifeste_sain(racine, lecture_seule)?;
        r.secours = secouru.is_some();
        // Avant la moindre conversion : un projet refusé ne doit pas avoir changé.
        let v: Value = match &secouru {
            Some(o) => serde_json::from_slice(o)?,
            None => serde_json::from_slice(&fs::read(racine.join("projet.json"))?)?
        };
        if !racines_distinctes(&v) { return err("json_invalide", "racines") }
        if !lecture_seule { r.migre = migration::migrer(racine, &lieux.archives)? }
        let brut = match secouru { Some(o) if lecture_seule => o, _ => fs::read(racine.join("projet.json"))? };
        let v: Value = serde_json::from_slice(&brut)?;
        match migration::format_de(&v)? {
            f if est_courant(f) => {}
            f if f > ILLUSTRE => return err("format_trop_recent", f),
            f => return err("migration_requise", f),
        }
        let manifeste: Manifeste = serde_json::from_value(v)?;
        let (mut docs, mut emp) = (HashMap::new(), HashMap::new());
        for e in fs::read_dir(racine.join("documents"))? {
            let p = e?.path(); let nom = p.file_name().unwrap().to_string_lossy().to_string();
            if nom.ends_with(atomique::SUFFIXE) { if !lecture_seule { let _ = fs::remove_file(&p); } continue }
            let Some(id) = nom.strip_suffix(".json").and_then(|s| Uuid::parse_str(s).ok()) else { continue };
            let o = match fs::read(&p) {
                Ok(o) => o,
                // Ce qu'on n'a pas pu lire ne sera pas remplacé : le projet ne s'ouvre qu'en lecture seule.
                Err(_) if lecture_seule => { r.illisibles.push(id); continue }
                Err(e) => {
                    let mut e = Erreur::from(e);
                    e.detail = format!("{} : {}", p.display(), e.detail);
                    return Err(e)
                }
            };
            match serde_json::from_slice::<Document>(&o) {
                Ok(d) if d.id == id => { emp.insert(id, empreinte(&o)); docs.insert(id, d); }
                _ => { r.illisibles.push(id); if !lecture_seule { mettre_de_cote(racine, &p, "illisible")?; } }
            }
        }
        // L'index n'est qu'une commodité : s'il ne peut pas s'écrire, il reste en mémoire.
        let fichier = lieux.cache.join(format!("{}.sqlite", manifeste.id));
        let (index, neuf) = match if lecture_seule { None } else { Index::ouvrir(&fichier).ok() } {
            Some(x) => x,
            None => (Index::memoire()?, true),
        };
        r.index_reconstruit = neuf;
        r.liens = crate::sauvegarde::liens_dehors(racine).len();
        let mut p = Projet {
            racine: racine.into(),
            manifeste,
            docs,
            emp,
            emp_man: empreinte(&brut),
            gardes: HashMap::new(),
            secouru: None,
            ecarte: false,
            vu_ailleurs: None,
            _verrou: verrou,
            index,
            lecture_seule,
            lieux,
            faits: vec![],
            defaits: vec![]
        };
        p.reparer(&mut r)?;
        if p.index.synchroniser(&p.docs, &p.emp).is_err() {
            p.index = Index::memoire()?;
            p.index.synchroniser(&p.docs, &p.emp)?;
            r.index_reconstruit = true;
        }
        p.secourir();
        if r.illisibles.is_empty() && r.manquants.is_empty() { p.menage_images() }
        Ok((p, r))
    }
    /// Accorde l'arborescence et les fichiers : rien de ce qui est sur le disque n'est jamais perdu de vue.
    fn reparer(&mut self, r: &mut Rapport) -> Res<()> {
        let deplace = accorder_racines(&mut self.manifeste);
        let mut ids = vec![]; self.manifeste.arbre.iter().for_each(|n| n.ids(&mut ids));
        let dans: HashSet<Uuid> = ids.iter().copied().collect();
        for id in ids { if !self.docs.contains_key(&id) {
            if !r.illisibles.contains(&id) { r.manquants.push(id) }
            // La dernière version connue vient des instantanés, s'il y en a.
            let mut d = self.instantanes(id)
                .unwrap_or_default()
                .first()
                .and_then(|i| self.instantane(id, i.id).ok())
                .map(|i| i.document)
                .unwrap_or_else(|| Document::nouveau(
                    if self.est_racine(id) { Genre::Dossier } else { Genre::Texte },
                    "⚠"
                ));
            d.id = id;
            if self.lecture_seule { self.docs.insert(id, d); } else { self.ecrire_doc(d)?; }
        } }
        r.recuperes = self.docs.keys().filter(|i| !dans.contains(i)).copied().collect();
        let rech = self.manifeste.racines.recherche;
        if let Some(n) = trouver(&mut self.manifeste.arbre, rech) {
            n.enfants.extend(r.recuperes.iter().copied().map(Noeud::feuille))
        }
        // Un texte illustré arrivé d'un autre ordinateur, avant le manifeste qui l'annonce.
        let illustre = self.manifeste.format < ILLUSTRE && self.docs.values().any(Document::illustre);
        if illustre { self.manifeste.format = ILLUSTRE }
        if (deplace || !r.recuperes.is_empty() || r.secours || illustre) && !self.lecture_seule {
            self.ecrire_manifeste()?
        }
        Ok(())
    }
    /// Garde une copie du manifeste tel qu'il est sur le disque, de loin en loin. Un échec n'empêche rien.
    pub(crate) fn secourir(&mut self) {
        if self.lecture_seule || self.secouru.is_some_and(|t| t.elapsed() < REPOS) { return }
        let Ok(o) = fs::read(self.racine.join("projet.json")) else { return };
        let c = self.racine.join(SECOURS);
        if empreinte(&o) == self.emp_man && bon(&o) && (
            fs::read(&c).is_ok_and(|x| x == o) || atomique::ecrire(&c, &o).is_ok()
        ) {
            self.secouru = Some(Instant::now());
        }
    }
}
