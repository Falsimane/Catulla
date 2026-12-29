//! Commandes du projet entier : ouvrir, fermer, sauvegarder, régler, et les modèles de projets.
use crate::{app::*, journal};
use coeur::{
    atomique,
    envoi::{Bilan, Ou},
    erreur::{err, Res},
    modele::*,
    modeles,
    operations::Effet,
    ortho::Ortho,
    projet::*,
    sauvegarde
};
use serde_json::{json, Map, Value};
use std::{fs, path::{Path, PathBuf}, sync::atomic::Ordering};
use tauri::AppHandle;
use uuid::Uuid;
/// Ce que l'interface garde en mémoire pour chaque document : tout sauf le texte et les notes.
pub fn fiche(d: &Document) -> Value {
    let t = d.corps();
    let (mots, signes) = compter(&t);
    let mut v = serde_json::to_value(d).unwrap();
    let o = v.as_object_mut().unwrap();
    o.remove("contenu");
    o.remove("notes");
    o.insert("vide".into(), json!(t.trim().is_empty() && d.fichier.is_none()));
    o.insert("extrait".into(), json!(t.trim().chars().take(60).collect::<String>()));
    o.insert("mots".into(), json!(mots));
    o.insert("signes".into(), json!(signes));
    v
}
pub fn effet(p: &Projet, e: Effet) -> Value {
    json!({
        "arbre": e.arbre,
        "fiches": e.changes.iter().filter_map(|i| p.docs.get(i)).map(fiche).collect::<Vec<_>>(),
        "retires": e.retires,
        "reglages": e.reglages,
        "annuler": e.annuler,
        "retablir": e.retablir,
        "nom": e.nom
    })
}
pub fn installer(a: &App, p: Projet, r: Rapport) -> Value {
    let v = json!({
        "chemin": p.racine,
        "manifeste": p.manifeste,
        "rapport": r,
        "instantanes": p.avec_instantanes(),
        "docs": p.docs.values().map(fiche).collect::<Vec<_>>()
    });
    let perso = p.dictionnaire();
    let mut o = a.ortho.write().unwrap_or_else(|e| e.into_inner());
    if let Some(o) = o.as_mut() {
        o.perso = perso
    } else {
        *o = Ortho::charger(&[Path::new("/usr/share/hunspell"), Path::new("/usr/share/myspell")], perso).ok()
    }
    drop(o);
    *a.projet() = Some(p);
    v
}
#[tauri::command(async)] pub fn lire_preferences() -> Value {
    let Ok(o) = fs::read(prefs()) else { return json!({}) };
    match serde_json::from_slice::<Value>(&o) {
        Ok(v) if v.is_object() => v,
        // Un fichier abîmé est gardé à côté, au lieu d'être remplacé par les réglages d'origine.
        _ => {
            let _ = fs::rename(prefs(), prefs().with_extension("illisible.json"));
            journal::noter("preferences", "illisibles");
            json!({})
        }
    }
}
#[tauri::command(async)] pub fn ecrire_preferences(v: Value) -> Res<()> {
    let p = prefs();
    fs::create_dir_all(p.parent().unwrap())?;
    coeur::atomique::ecrire(&p, &serde_json::to_vec_pretty(&v)?)
}
#[tauri::command(async)] pub fn demarrage(a: S) -> Value {
    // Un départ manqué, provoqué par `essais/depart.sh` : la première réponse est vide.
    #[cfg(feature = "essais")] {
        static DEJA: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
        if std::env::var_os("CATULLA_DEPART_MANQUE").is_some()
            && !DEJA.swap(true, Ordering::SeqCst) { return Value::Null }
    }
    a.prete.store(true, Ordering::SeqCst);
    // Un projet encore ouvert ici : la page s'est arrêtée et vient d'être relancée.
    let repris = a.projet().as_ref().map(|p| p.racine.clone());
    json!({
        "repris": repris,
        "argument": std::env::args().skip(1).find(|x| !x.starts_with('-')),
        "essais": cfg!(feature = "essais"),
        "version": env!("CARGO_PKG_VERSION")
    })
}
#[tauri::command(async)] pub fn existe(chemin: PathBuf) -> bool { Projet::est_projet(&chemin) }
/// Dernière écriture de chaque projet récent, en millisecondes ; rien s'il n'est plus là.
#[tauri::command(async)] pub fn dates(chemins: Vec<PathBuf>) -> Vec<Option<u64>> {
    chemins.iter().map(|c| {
        let d = |n: &str| c.join(n)
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64);
        d("projet.json").or_else(|| d("projet.secours.json")).map(|a| a.max(d("documents").unwrap_or(0)))
    }).collect()
}
#[tauri::command(async)] pub fn creer_projet(a: S, chemin: PathBuf, titre: String) -> Res<Value> {
    *a.projet() = None;
    let p = Projet::creer(&chemin, &titre, lieux())?;
    Ok(installer(&a, p, Rapport::default()))
}
/// Projet neuf d'après un modèle, fourni ou tiré d'un autre projet.
#[tauri::command(async)] pub fn creer_depuis(
    a: S,
    chemin: PathBuf,
    titre: String,
    modele: String,
    fourni: bool
) -> Res<Value> {
    *a.projet() = None;
    let p = modeles::creer(&modeles_perso(), &modele, fourni, &chemin, &titre, lieux())?;
    Ok(installer(&a, p, Rapport::default()))
}
/// Projet d'exercice du didacticiel, rangé avec les données de Catulla et non parmi les livres.
#[tauri::command(async)] pub fn ouvrir_exercice(a: S, titre: String, neuf: bool) -> Res<Value> {
    *a.projet() = None;
    proteger(|| {
        let (p, r) = coeur::exemple::ouvrir_exercice(&donnees().join("didacticiel"), &titre, neuf, lieux)?;
        Ok(installer(&a, p, r))
    })
}
#[tauri::command(async)] pub fn ouvrir_projet(a: S, chemin: PathBuf, lecture: bool) -> Res<Value> {
    let chemin = fs::canonicalize(&chemin)?;
    a.projet().take_if(|p| p.racine == chemin);
    proteger(|| { let (p, r) = Projet::ouvrir(&chemin, lecture, lieux())?; Ok(installer(&a, p, r)) })
}
/// Où vont les copies des sauvegardes, si l'utilisateur a choisi un autre disque.
fn ailleurs(archives: &Path, vers: Option<PathBuf>, titre: &str, id: Uuid, garder: usize) -> Option<&'static str> {
    let v = vers.filter(|v| !v.as_os_str().is_empty())?;
    proteger(|| sauvegarde::copier_ailleurs(archives, &v, titre, id, garder)).map_err(|e| {
        journal::noter("copie_ailleurs", e.code);
        e.code
    }).err()
}
/// Ferme le projet ; une sauvegarde est faite s'il était modifiable. L'échec de la sauvegarde n'empêche pas de fermer.
/// Rend le code de ce qui a empêché la copie sur un autre disque, s'il y a lieu.
#[tauri::command(async)] pub fn fermer_projet(a: S, garder: usize, vers: Option<PathBuf>) -> Res<Option<&'static str>> {
    let p = a.projet().take();
    proteger(|| match p {
        Some(p) if !p.lecture_seule && garder > 0 => {
            p.sauvegarder(garder)?;
            Ok(ailleurs(&p.dossier_archives(), vers, &p.manifeste.titre, p.manifeste.id, garder))
        }
        _ => Ok(None)
    })
}
/// Sauvegarde sans fermer. Le projet n'est pas retenu : l'enregistrement continue.
#[tauri::command(async)] pub fn sauvegarder(a: S, garder: usize, vers: Option<PathBuf>) -> Res<Option<&'static str>> {
    let (racine, archives, titre, id) = a.avec(|p| {
        if p.lecture_seule { return err("lecture_seule", "") }
        Ok((p.racine.clone(), p.dossier_archives(), p.manifeste.titre.clone(), p.manifeste.id))
    })?;
    proteger(|| {
        sauvegarde::tourner_en_marche(&racine, &archives, garder)?;
        Ok(ailleurs(&archives, vers, &titre, id, garder))
    })
}
/// Dernier recours, quand le projet refuse tout et que l'on ferme quand même : le texte non enregistré, en clair, à côté des sauvegardes.
#[tauri::command(async)] pub fn secourir(titre: String, texte: String) -> Res<PathBuf> {
    let nom: String = titre.chars().map(|c| if c.is_alphanumeric() || c == ' ' { c } else { ' ' }).take(60).collect();
    let d = donnees().join("secours");
    fs::create_dir_all(&d)?;
    let c = d.join(format!("{} {}.txt", nom.trim(), maintenant()));
    atomique::ecrire(&c, texte.as_bytes())?;
    Ok(c)
}
#[tauri::command(async)] pub fn quitter(a: S, app: AppHandle) { a.ferme.store(true, Ordering::SeqCst); app.exit(0) }
/// L'utilisateur a renoncé à fermer : la prochaine demande repassera par l'interface.
#[tauri::command(async)] pub fn annuler_fermeture(a: S) { a.ferme.store(false, Ordering::SeqCst) }
#[tauri::command(async)] pub fn regler(a: S, reglages: Map<String, Value>) -> Res<Value> {
    a.avec(|p| { p.regler(reglages)?; Ok(serde_json::to_value(&p.manifeste)?) })
}
#[tauri::command(async)] pub fn relire_externes(a: S, garde: String) -> Res<Value> {
    a.avec(|p| {
        let v = p.relire_externes(&garde)?; let fiches: Vec<Value> = v.iter().map(|i| fiche(&p.docs[i])).collect();
        Ok(serde_json::json!({ "fiches": fiches, "classeur": p.classeur_externe() }))
    })
}
#[tauri::command(async)] pub fn garder_classeur(a: S) -> Res<()> { a.avec(|p| p.garder_classeur()) }
/// Copie des documents dans un autre projet, qui s'ouvre et se referme aussitôt. `neuf` : le titre d'un projet à créer.
#[tauri::command(async)] pub fn envoyer_vers_projet(
    a: S,
    ids: Vec<Uuid>,
    chemin: PathBuf,
    neuf: Option<String>,
    ou: Ou
) -> Res<Bilan> {
    a.avec(|p| {
        let mut c = match neuf {
            Some(t) => Projet::creer(&chemin, &t, lieux())?,
            None => {
                let c = fs::canonicalize(&chemin)?;
                if c == p.racine { return err("meme_projet", "") }
                Projet::ouvrir(&c, false, lieux())?.0
            }
        };
        p.envoyer(&ids, &mut c, ou)
    })
}
/// Reprend un autre projet entier dans celui-ci. L'autre n'est que lu.
#[tauri::command(async)] pub fn reprendre_projet(a: S, chemin: PathBuf) -> Res<Value> {
    a.avec(|p| {
        let c = fs::canonicalize(&chemin)?;
        if c == p.racine { return err("meme_projet", "") }
        let autre = Projet::ouvrir(&c, true, lieux())?.0;
        let (b, e) = p.reprendre(&autre)?;
        Ok(json!({ "bilan": b, "effet": effet(p, e), "reglages": p.manifeste.reglages }))
    })
}
/// Styles d'un autre projet, seulement lus.
#[tauri::command(async)] pub fn styles_de(chemin: PathBuf) -> Res<Value> {
    let c = chemin.join("projet.json");
    if !c.is_file() { return err("pas_un_projet", chemin.display()) }
    let m: Value = serde_json::from_slice(&fs::read(c)?)?;
    Ok(m["reglages"]["styles"].as_array().cloned().unwrap_or_default().into())
}
#[tauri::command(async)] pub fn sauvegarder_vers(a: S, chemin: PathBuf) -> Res<()> {
    a.avec(|p| sauvegarde::archiver(&p.racine, &chemin))
}
#[tauri::command(async)] pub fn sauvegardes(a: S) -> Res<Vec<Value>> {
    a.avec(|p| Ok(sauvegarde::lister(&p.dossier_archives()).iter().rev().map(|c| json!({
        "chemin": c,
        "date": c.file_stem().and_then(|s| s.to_string_lossy().parse::<i64>().ok())
    })).collect()))
}
#[tauri::command(async)] pub fn restaurer_sauvegarde(archive: PathBuf, cible: PathBuf) -> Res<()> {
    proteger(|| sauvegarde::restaurer(&archive, &cible))
}
/// Copie complète sous un nouvel identifiant : index et sauvegardes restent distincts de l'original.
#[tauri::command(async)] pub fn enregistrer_sous(a: S, chemin: PathBuf) -> Res<()> {
    a.avec(|p| sauvegarde::copier(&p.racine, &chemin))
}
#[tauri::command(async)] pub fn modeles_lister() -> Vec<modeles::Info> { modeles::lister(&modeles_perso()) }
#[tauri::command(async)] pub fn modele_apercu(id: String, fourni: bool) -> Res<Vec<(usize, String)>> {
    proteger(|| modeles::apercu(&modeles_perso(), &id, fourni))
}
#[tauri::command(async)] pub fn modele_enregistrer(
    a: S,
    nom: String,
    description: String,
    textes: bool,
    remplacer: bool
) -> Res<modeles::Info> {
    a.avec(|p| modeles::enregistrer(p, &modeles_perso(), &nom, &description, textes, remplacer))
}
#[tauri::command(async)] pub fn modele_supprimer(id: String) -> Res<()> { modeles::supprimer(&modeles_perso(), &id) }
#[tauri::command(async)] pub fn modele_importer(chemin: PathBuf) -> Res<modeles::Info> {
    proteger(|| modeles::importer(&modeles_perso(), &chemin))
}
#[tauri::command(async)] pub fn modele_exporter(id: String, chemin: PathBuf) -> Res<()> {
    modeles::exporter(&modeles_perso(), &id, &chemin)
}
#[tauri::command(async)] pub fn fiches_fournies() -> Vec<modeles::FicheFournie> { modeles::fiches() }
