//! Modèles de projet : ceux fournis avec Catulla, et ceux que l'utilisateur tire de ses projets (archives `.catulla-modele`).
use crate::{
    atomique,
    echange::{nom_fichier, paragraphe},
    erreur::{err, Res},
    exemple,
    modele::*,
    operations::{Nouveau, Operation},
    projet::{Lieux, Projet},
    sauvegarde
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::{collections::HashMap, fs, io::{Read, Write}, path::{Path, PathBuf}};
use uuid::Uuid;
pub const EXTENSION: &str = "catulla-modele";
/// Un modèle peut venir de n'importe qui : ce qu'il peut écrire est borné.
const TAILLE: u64 = 1 << 30;
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Info { /// Clé d'un modèle fourni, ou nom du fichier sans extension.
    #[serde(default)] pub id: String,
    pub nom: String,
    #[serde(default)] pub description: String,
    #[serde(default)] pub fourni: bool,
    #[serde(default)] pub date: i64 }

// ——— Fournis avec Catulla ———
/// Une page à remplir : intertitres suivis d'un paragraphe vide.
fn trame(l: &[&str]) -> Vec<Value> {
    l.iter().flat_map(|t| [
        paragraphe("soustitre", vec![json!({ "type": "text", "text": t })]),
        paragraphe("corps", vec![])
    ]).collect()
}
#[derive(Serialize, Clone, Debug)]
pub struct FicheFournie { pub cle: &'static str, pub titre: &'static str, pub icone: &'static str, pub synopsis: &'static str, pub contenu: Vec<Value>, /// Dossier de la recherche qui les rassemble.
    pub dossier: &'static str }
pub fn fiches() -> Vec<FicheFournie> { vec![
    FicheFournie {
        cle: "personnage",
        titre: "Personnage",
        icone: "personnage",
        dossier: "Personnages",
        synopsis: "Ce que veut ce personnage, et ce qui l’en empêche.",
        contenu: trame(&[
            "En deux mots",
            "Ce qu’on voit de lui",
            "Sa façon de parler",
            "Ce qu’il cherche, ce qu’il craint",
            "Avant le début du livre",
            "Ce qui change en lui",
            "Avec les autres"
        ])
    },
    FicheFournie {
        cle: "lieu",
        titre: "Lieu",
        icone: "lieu",
        dossier: "Lieux",
        synopsis: "Pourquoi l’histoire passe par ici.",
        contenu: trame(&[
            "En deux mots",
            "Ce qu’on voit en arrivant",
            "Bruits, odeurs, lumière",
            "Qui y vit, qui y passe",
            "Ce qui s’y est passé avant"
        ])
    },
] }
fn lecture() -> FicheFournie {
    FicheFournie {
        cle: "lecture",
        titre: "Fiche de lecture",
        icone: "livre",
        dossier: "Sources",
        synopsis: "Ce que cette source apporte à l’argument.",
        contenu: trame(&["Référence complète", "Thèse", "Passages à citer", "Ce que j’en retiens", "Ce que je discute"])
    }
}
struct Branche { titre: String, genre: Genre, synopsis: &'static str, enfants: Vec<Branche> }
fn d(t: &str, enfants: Vec<Branche>) -> Branche {
    Branche { titre: t.into(), genre: Genre::Dossier, synopsis: "", enfants }
}
fn x(t: &str, synopsis: &'static str) -> Branche {
    Branche { titre: t.into(), genre: Genre::Texte, synopsis, enfants: vec![] }
}
struct Plan {
    manuscrit: Vec<Branche>,
    recherche: Vec<(&'static str, &'static str)>,
    fiches: Vec<FicheFournie>,
    reglages: Value
}
const FOURNIS: [&str; 4] = ["roman", "nouvelles", "essai", EXEMPLE];
/// Le projet qui apprend à se servir de Catulla : `exemple.rs`.
const EXEMPLE: &str = "exemple";
fn plan(cle: &str) -> Option<Plan> {
    let a_revoir = json!({
        "id": "co-a-revoir",
        "nom": "À revoir",
        "couleur": "#c9822b",
        "ids": [],
        "recherche": {
            "q": "",
            "portees": [],
            "manuscrit": true,
            "accents": false,
            "filtres": [{ "c": "statut", "v": ["st-2"] }]
        }
    });
    Some(match cle {
        "roman" => Plan { manuscrit: vec![
            d("Première partie", vec![
                d("Premier chapitre", vec![x("Ouverture", "Où l’on est, et ce qui se dérègle."), x("Suite", "")]),
                d("Deuxième chapitre", vec![x("Scène", "")])
            ]),
            d("Deuxième partie", vec![d("Troisième chapitre", vec![x("Scène", "")])]),
            d("Troisième partie", vec![d("Dernier chapitre", vec![x("Dénouement", "")])])],
            recherche: vec![("Documentation", "loupe")],
            fiches: fiches(),
            reglages: json!({ "collections": [a_revoir] }) },
        "nouvelles" => Plan { manuscrit: vec![
            x("Première nouvelle", ""),
            x("Deuxième nouvelle", ""),
            x("Troisième nouvelle", "")
        ], recherche: vec![("Idées", "idee"), ("Documentation", "loupe")], fiches: fiches(),
            reglages: json!({
                "structure": {
                    "dossiers": ["chapitre", "chapitre", "scene"],
                    "textes": ["chapitre", "scene", "scene"]
                },
                "collections": [a_revoir]
        }) },
        "essai" => Plan { manuscrit: vec![
            x("Introduction", "La question posée, et pourquoi elle se pose."),
            d("Premier chapitre", vec![x("Argument", ""), x("Objections", "")]),
            d("Deuxième chapitre", vec![x("Argument", "")]),
            x("Conclusion", ""),
            x("Bibliographie", "")
        ],
            recherche: vec![("Notes", "plume")],
            fiches: vec![lecture()],
            reglages: json!({
                "structure": {
                    "dossiers": ["chapitre", "chapitre", "scene"],
                    "textes": ["chapitre-nu", "scene", "scene"]
                },
                "collections": [a_revoir]
        }) },
        _ => return None,
    })
}
/// Projet neuf d'après un modèle fourni.
fn creer_fourni(cible: &Path, titre: &str, cle: &str, lieux: Lieux) -> Res<Projet> {
    let Some(pl) = plan(cle) else { return err("introuvable", cle) };
    let mut p = Projet::creer(cible, titre, lieux)?;
    let r = p.manifeste.racines.clone();
    let mut a = p.manifeste.arbre.clone();
    let mut nouveaux = vec![];
    fn champs(v: Value) -> Map<String, Value> { v.as_object().cloned().unwrap_or_default() }
    fn va(l: Vec<Branche>, n: &mut Vec<Nouveau>) -> Vec<Noeud> {
        l.into_iter().map(|b| {
            let id = Uuid::new_v4();
            n.push(Nouveau {
                id,
                copie_de: None,
                champs: champs(json!({ "genre": b.genre, "titre": b.titre, "synopsis": b.synopsis }))
            });
            Noeud { id, enfants: va(b.enfants, n), origine: None }
        }).collect()
    }
    let m = va(pl.manuscrit, &mut nouveaux); trouver(&mut a, r.manuscrit).unwrap().enfants = m;
    for f in pl.fiches {
        let (id, dossier) = (Uuid::new_v4(), Uuid::new_v4());
        nouveaux.push(Nouveau {
            id,
            copie_de: None,
            champs: champs(json!({
                "genre": "texte",
                "titre": f.titre,
                "synopsis": f.synopsis,
                "icone": f.icone,
                "contenu": f.contenu,
                "inclureCompilation": false
            }))
        });
        nouveaux.push(Nouveau {
            id: dossier,
            copie_de: None,
            champs: champs(json!({ "genre": "dossier", "titre": f.dossier, "icone": f.icone, "modeleEnfants": id }))
        });
        trouver(&mut a, r.modeles).unwrap().enfants.push(Noeud::feuille(id));
        trouver(&mut a, r.recherche).unwrap().enfants.push(Noeud::feuille(dossier));
    }
    for (titre, icone) in pl.recherche {
        let id = Uuid::new_v4();
        nouveaux.push(Nouveau {
            id,
            copie_de: None,
            champs: champs(json!({ "genre": "dossier", "titre": titre, "icone": icone }))
        });
        trouver(&mut a, r.recherche).unwrap().enfants.push(Noeud::feuille(id));
    }
    p.operer(Operation { nom: "creer".into(), arbre: Some(a), nouveaux, ..Default::default() })?;
    p.regler(champs(pl.reglages))?;
    p.oublier_operations();
    Ok(p)
}

// ——— De l'utilisateur ———
fn lire_info(c: &Path) -> Res<Info> {
    let mut z = zip::ZipArchive::new(fs::File::open(c)?)?;
    if z.by_name("projet.json").is_err() { return err("modele_invalide", c.display()) }
    let mut o = vec![];
    let Ok(f) = z.by_name("modele.json") else { return err("modele_invalide", c.display()) };
    f.take(1 << 16).read_to_end(&mut o)?;
    let mut i: Info = serde_json::from_slice(&o).or_else(|_| err("modele_invalide", c.display()))?;
    i.id = c.file_stem().unwrap_or_default().to_string_lossy().into();
    i.fourni = false;
    if i.nom.trim().is_empty() { i.nom = i.id.clone() }
    if let Some(s) = i.id.strip_prefix(&nom_fichier(&i.nom)).and_then(|s| s.strip_prefix(' ')) {
        if s.parse::<u32>().is_ok() { i.nom = format!("{} {s}", i.nom) }
    }
    Ok(i)
}
/// Modèles fournis (leurs noms sont dans l'interface), puis ceux du dossier, par nom.
pub fn lister(dossier: &Path) -> Vec<Info> {
    let mut v: Vec<Info> = fs::read_dir(dossier).into_iter()
        .flatten()
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == EXTENSION))
        .filter_map(|p| lire_info(&p).ok())
        .collect();
    v.sort_by_key(|i| crate::index::plier(&i.nom));
    FOURNIS.iter().map(|k| Info {
        id: k.to_string(),
        nom: String::new(),
        description: String::new(),
        fourni: true,
        date: 0
    }).chain(v).collect()
}
fn chemin(dossier: &Path, id: &str) -> Res<PathBuf> {
    if id.is_empty() || nom_fichier(id) != id { return err("introuvable", id) }
    Ok(dossier.join(format!("{id}.{EXTENSION}")))
}
/// Fait un modèle du projet ouvert : arborescence, réglages, formats, modèles de documents. Corbeille, instantanés et historique restent à l'auteur.
/// Sans les textes, les documents du manuscrit gardent titres, icônes et types ; ceux de la recherche et des modèles sont repris entiers.
pub fn enregistrer(
    p: &Projet,
    dossier: &Path,
    nom: &str,
    description: &str,
    textes: bool,
    remplacer: bool
) -> Res<Info> {
    let nom = nom.trim();
    if nom.is_empty() { return err("nom_vide", "") }
    let id = nom_fichier(nom);
    let cible = chemin(dossier, &id)?;
    if cible.exists() && !remplacer { return err("modele_existe", nom) }
    let mut m = p.manifeste.clone(); if let Some(c) = trouver(&mut m.arbre, m.racines.corbeille) { c.enfants.clear() }
    let mut ids = vec![];
    m.arbre.iter().for_each(|n| n.ids(&mut ids));
    let mut man = vec![];
    if let Some(n) = trouver(&mut m.arbre, m.racines.manuscrit) { n.ids(&mut man) }
    if let Some(l) = m.reglages.get_mut("compilation").and_then(|c| c.get_mut("livre")).and_then(Value::as_object_mut) {
        for k in [
            "titre",
            "titreCourt",
            "sousTitre",
            "isbn",
            "description",
            "date",
            "serie",
            "tome",
            "serieCachee"
        ] { l.remove(k); }
    }
    let info = Info { id, nom: nom.into(), description: description.trim().into(), fourni: false, date: maintenant() };
    fs::create_dir_all(dossier)?;
    let tmp = PathBuf::from(format!("{}{}", cible.display(), atomique::SUFFIXE));
    let r = (|| -> Res<()> {
        let mut z = zip::ZipWriter::new(atomique::neuf(&tmp)?);
        let o = zip::write::SimpleFileOptions::default();
        let mut mettre = |n: String,
        c: &[u8]| -> Res<()> { z.start_file(n, o)?; z.write_all(c)?; Ok(()) };
        mettre("projet.json".into(), &serde_json::to_vec_pretty(&m)?)?;
        mettre("modele.json".into(), &serde_json::to_vec_pretty(&info)?)?;
        let mut images = std::collections::HashSet::new();
        for i in &ids {
            let mut d = p.doc(*i)?.clone();
            if !textes && man.contains(i) && d.genre != Genre::Media {
                d.contenu.clear();
                d.notes.clear();
                d.synopsis.clear();
                d.statut = None
            }
            if let Some(f) = &d.fichier { mettre(format!("medias/{i}.{}", f.ext), &p.media(*i)?)? }
            for x in d.images() {
                if !images.insert(x.id) { continue }
                match p.octets_image(&x) {
                    Ok(o) => mettre(format!("medias/image-{}.{}", x.id, x.ext), &o)?,
                    Err(_) => if d.image.as_ref().is_some_and(|y| y.id == x.id) { d.image = None }
                }
            }
            mettre(format!("documents/{i}.json"), &serde_json::to_vec(&d)?)?;
        }
        if let Ok(d) = fs::read(p.racine.join("dictionnaire.txt")) { mettre("dictionnaire.txt".into(), &d)? }
        z.finish()?.sync_all()?; fs::rename(&tmp, &cible)?; Ok(())
    })();
    if r.is_err() { let _ = fs::remove_file(&tmp); } r?; Ok(info)
}
/// Projet neuf d'après un modèle, fourni ou non. Un modèle d'un format plus ancien est converti à l'ouverture.
pub fn creer(dossier: &Path, id: &str, fourni: bool, cible: &Path, titre: &str, lieux: Lieux) -> Res<Projet> {
    if cible.exists() && (!cible.is_dir() || fs::read_dir(cible)?.next().is_some()) {
        return err("existe_deja", cible.display())
    }
    if fourni && id == EXEMPLE { return exemple::creer(cible, titre, lieux) }
    if fourni { return creer_fourni(cible, titre, id, lieux) }
    let c = chemin(dossier, id)?;
    lire_info(&c)?;
    if cible.exists() { fs::remove_dir(cible)? }
    let fait = (|| -> Res<()> {
        sauvegarde::restaurer_borne(&c, cible, TAILLE)?;
        fs::remove_file(cible.join("modele.json"))?;
        fs::create_dir_all(cible.join("documents"))?;
        let f = cible.join("projet.json");
        let mut m: Value = serde_json::from_slice(&fs::read(&f)?)?;
        m["id"] = json!(Uuid::new_v4());
        m["titre"] = titre.into();
        m["cree"] = maintenant().into();
        atomique::ecrire(&f, &serde_json::to_vec_pretty(&m)?)
    })();
    if let Err(e) = fait { let _ = fs::remove_dir_all(cible); return Err(e) } Ok(Projet::ouvrir(cible, false, lieux)?.0)
}
pub fn supprimer(dossier: &Path, id: &str) -> Res<()> { Ok(fs::remove_file(chemin(dossier, id)?)?) }
/// Copie un modèle reçu dans le dossier, sans jamais en remplacer un autre.
pub fn importer(dossier: &Path, source: &Path) -> Res<Info> {
    let i = lire_info(source)?;
    let base = nom_fichier(&i.nom);
    let mut id = base.clone();
    let mut n = 2;
    while chemin(dossier, &id)?.exists() { id = format!("{base} {n}"); n += 1 }
    atomique::ecrire(&{ fs::create_dir_all(dossier)?; chemin(dossier, &id)? }, &fs::read(source)?)?;
    lire_info(&chemin(dossier, &id)?)
}
pub fn exporter(dossier: &Path, id: &str, cible: &Path) -> Res<()> {
    atomique::ecrire(cible, &fs::read(chemin(dossier, id)?)?)
}
/// Titres des documents d'un modèle de l'utilisateur, par racine : ce que montre l'écran de choix.
pub fn apercu(dossier: &Path, id: &str, fourni: bool) -> Res<Vec<(usize, String)>> {
    if fourni && id == EXEMPLE { return Ok(exemple::apercu()) }
    if fourni {
        let Some(p) = plan(id) else { return err("introuvable", id) };
        fn va(l: &[Branche], n: usize, v: &mut Vec<(usize, String)>) {
            for b in l { v.push((n, b.titre.clone())); va(&b.enfants, n + 1, v) }
        }
        let mut v = vec![(0, "Manuscrit".into())];
        va(&p.manuscrit, 1, &mut v);
        v.push((0, "Recherche".into()));
        v.extend(p.fiches.iter().map(|f| f.dossier).chain(p.recherche.iter().map(|x| x.0)).map(|t| (1, t.to_string())));
        v.push((0, "Modèles".into()));
        v.extend(p.fiches.iter().map(|f| (1, f.titre.to_string())));
        return Ok(v)
    }
    let mut z = zip::ZipArchive::new(fs::File::open(chemin(dossier, id)?)?)?;
    let m: Manifeste = { let f = z.by_name("projet.json")?; serde_json::from_reader(f)? };
    let mut titres: HashMap<Uuid, String> = HashMap::new();
    let mut ids = vec![];
    m.arbre.iter().for_each(|n| n.ids(&mut ids));
    for i in ids.into_iter().take(400) {
        if let Ok(f) = z.by_name(&format!("documents/{i}.json")) {
            if let Ok(d) = serde_json::from_reader::<_, Document>(f) { titres.insert(i, d.titre); }
        }
    }
    fn va(l: &[Noeud], n: usize, t: &HashMap<Uuid, String>, v: &mut Vec<(usize, String)>) {
        for x in l { if let Some(s) = t.get(&x.id) { v.push((n, s.clone())); va(&x.enfants, n + 1, t, v) } }
    }
    let mut v = vec![];
    va(&m.arbre.iter().filter(|n| n.id != m.racines.corbeille).cloned().collect::<Vec<_>>(), 0, &titres, &mut v);
    Ok(v)
}
