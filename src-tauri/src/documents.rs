//! Commandes des documents : texte, structure, médias, recherche, versions, orthographe.
use crate::{app::*, projet::effet};
use coeur::{
    erreur::{err, Res},
    frequences::{self, Repetitions},
    historique::Jour,
    index::Options,
    modele::*,
    operations::*,
    ortho::Ortho,
    projet::*,
    recherche::{Citation, Renvoi},
    revisions
};
use serde_json::{json, Map, Value};
use std::{collections::BTreeMap, fs, path::PathBuf, sync::RwLockReadGuard};
use uuid::Uuid;
/// Un média passe tout entier par la mémoire.
const MEDIA: u64 = 512 << 20;
fn lu<'a>(a: &'a App) -> RwLockReadGuard<'a, Option<Ortho>> { a.ortho.read().unwrap_or_else(|e| e.into_inner()) }
#[tauri::command(async)] pub fn lire(a: S, id: Uuid) -> Res<Vec<Value>> { a.avec(|p| Ok(p.doc(id)?.contenu.clone())) }
#[tauri::command(async)] pub fn enregistrer(a: S, id: Uuid, champs: Map<String, Value>) -> Res<Enregistre> {
    a.avec(|p| p.enregistrer(id, champs))
}
#[tauri::command(async)] pub fn lire_plusieurs(a: S, ids: Vec<Uuid>) -> Res<Vec<Document>> {
    a.avec(|p| ids.iter().map(|i| p.doc(*i).cloned()).collect())
}
#[tauri::command(async)] pub fn operer(a: S, op: Operation) -> Res<Value> {
    a.avec(|p| { let e = p.operer(op)?; Ok(effet(p, e)) })
}
#[tauri::command(async)] pub fn annuler_operation(a: S, garde: String) -> Res<Option<Value>> {
    a.avec(|p| { let e = p.annuler(&garde)?; Ok(e.map(|e| effet(p, e))) })
}
#[tauri::command(async)] pub fn retablir_operation(a: S, garde: String) -> Res<Option<Value>> {
    a.avec(|p| { let e = p.retablir(&garde)?; Ok(e.map(|e| effet(p, e))) })
}
#[tauri::command(async)] pub fn vider_corbeille(a: S) -> Res<Value> {
    a.avec(|p| { let v = p.vider_corbeille()?; Ok(json!({ "ids": v, "arbre": p.manifeste.arbre })) })
}
/// Supprime pour de bon des éléments de la corbeille.
#[tauri::command(async)] pub fn supprimer_documents(a: S, ids: Vec<Uuid>) -> Res<Value> {
    a.avec(|p| { let v = p.supprimer(&ids)?; Ok(json!({ "ids": v, "arbre": p.manifeste.arbre })) })
}
#[tauri::command(async)] pub fn media(a: S, id: Uuid) -> Res<tauri::ipc::Response> {
    a.avec(|p| Ok(tauri::ipc::Response::new(p.media(id)?)))
}
/// Octets d'une image choisie sur l'ordinateur ; l'interface la réduit avant de la déposer.
#[tauri::command(async)] pub fn lire_image(chemin: PathBuf) -> Res<tauri::ipc::Response> {
    if fs::metadata(&chemin)?.len() > 80 << 20 { return err("media_illisible", "80 Mio") }
    let o = fs::read(&chemin)?;
    if coeur::images::genre(&o).is_none() { return err("media_illisible", chemin.display()) }
    Ok(tauri::ipc::Response::new(o))
}
#[tauri::command(async)] pub fn deposer_image(a: S, request: tauri::ipc::Request<'_>) -> Res<Image> {
    let tauri::ipc::InvokeBody::Raw(o) = request.body() else { return err("media_illisible", "") };
    a.avec(|p| p.deposer_image(o))
}
/// Un portrait ou une image posée dans un texte, par son propre identifiant.
#[tauri::command(async)] pub fn image(a: S, id: Uuid, ext: String) -> Res<tauri::ipc::Response> {
    a.avec(|p| Ok(tauri::ipc::Response::new(p.octets_image(&Image { id, ext })?)))
}
#[tauri::command(async)] pub fn galerie(a: S) -> Res<Vec<coeur::images::Vignette>> { a.avec(|p| Ok(p.galerie())) }
/// Copie une image ou un PDF dans le projet ; le document est créé ensuite par `operer`.
#[tauri::command(async)] pub fn importer_media(a: S, chemin: PathBuf, id: Uuid) -> Res<Value> {
    let ext = chemin.extension().unwrap_or_default().to_string_lossy().to_lowercase();
    if !["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "pdf"].contains(&ext.as_str()) {
        return err("fichier_refuse", ext)
    }
    if fs::metadata(&chemin)?.len() > MEDIA { return err("media_trop_gros", "") }
    let o = fs::read(&chemin)?;
    a.avec(|p| p.deposer_media(id, &ext, &o))?;
    Ok(json!({ "nom": chemin.file_name().unwrap_or_default().to_string_lossy(), "ext": ext }))
}
#[tauri::command(async)] pub fn chercher(a: S, q: String, options: Options) -> Res<Vec<coeur::index::Trouvaille>> {
    a.avec(|p| p.chercher(&q, &options))
}
#[tauri::command(async)] pub fn presences(a: S, ids: Vec<Uuid>) -> Res<BTreeMap<Uuid, usize>> {
    a.avec(|p| Ok(p.presences(&ids)))
}
/// Qui paraît dans chaque scène, d'après son texte et son synopsis.
#[tauri::command(async)] pub fn nommes(a: S, ids: Vec<Uuid>, courts: Vec<String>) -> Res<BTreeMap<Uuid, Vec<Uuid>>> {
    a.avec(|p| Ok(p.nommes(&ids, Some(&courts))))
}
#[tauri::command(async)] pub fn citations(a: S, id: Uuid) -> Res<Vec<Citation>> { a.avec(|p| p.citations(id)) }
/// Documents qui mènent à celui-ci, par un lien ou un signet.
#[tauri::command(async)] pub fn renvois(a: S, id: Uuid) -> Res<Vec<Renvoi>> { a.avec(|p| Ok(p.renvois(id))) }
/// Fréquence des mots de ces documents, sans leurs notes.
#[tauri::command(async)] pub fn mots_outils() -> Vec<&'static str> { frequences::outils() }
#[tauri::command(async)] pub fn repetitions(a: S, ids: Vec<Uuid>) -> Res<Repetitions> {
    a.avec(|p| Ok(frequences::compter(ids.iter().filter_map(|i| p.docs.get(i)))))
}
#[tauri::command(async)] pub fn revisions(a: S) -> Res<Vec<revisions::Part>> {
    a.avec(|p| Ok(revisions::compter(p.docs.values())))
}
#[tauri::command(async)] pub fn historique(a: S) -> Res<BTreeMap<String, Jour>> { a.avec(|p| Ok(p.historique())) }
#[tauri::command(async)] pub fn noter_historique(a: S, jours: BTreeMap<String, Jour>) -> Res<()> {
    a.avec(|p| p.noter_historique(&jours))
}
/// Tableau de l'historique, là où l'utilisateur l'a demandé.
#[tauri::command(async)] pub fn exporter_csv(chemin: PathBuf, texte: String) -> Res<()> {
    if !chemin.extension().is_some_and(|x| x.eq_ignore_ascii_case("csv")) {
        return err("fichier_refuse", chemin.display())
    }
    coeur::atomique::ecrire(&chemin, texte.as_bytes())
}
#[tauri::command(async)] pub fn prendre_instantanes(a: S, ids: Vec<Uuid>, titre: String) -> Res<()> {
    a.avec(|p| ids.iter().try_for_each(|i| p.prendre_instantane(*i, &titre).map(|_| ())))
}
#[tauri::command(async)] pub fn prendre_instantane(a: S, id: Uuid, titre: String) -> Res<Uuid> {
    a.avec(|p| p.prendre_instantane(id, &titre))
}
#[tauri::command(async)] pub fn instantanes(a: S, id: Uuid) -> Res<Vec<InfoInstantane>> {
    a.avec(|p| p.instantanes(id))
}
#[tauri::command(async)] pub fn lire_instantane(a: S, doc: Uuid, id: Uuid) -> Res<Vec<Value>> {
    a.avec(|p| Ok(p.instantane(doc, id)?.document.contenu))
}
#[tauri::command(async)] pub fn renommer_instantane(a: S, doc: Uuid, id: Uuid, titre: String) -> Res<()> {
    a.avec(|p| p.renommer_instantane(doc, id, &titre))
}
#[tauri::command(async)] pub fn supprimer_instantane(a: S, doc: Uuid, id: Uuid) -> Res<()> {
    a.avec(|p| p.supprimer_instantane(doc, id))
}
#[tauri::command(async)] pub fn restaurer_instantane(a: S, doc: Uuid, id: Uuid, titre: String) -> Res<()> {
    a.avec(|p| p.restaurer_instantane(doc, id, &titre).map(|_| ()))
}
#[tauri::command(async)] pub fn versions(a: S) -> Res<Vec<Version>> { a.avec(|p| Ok(p.versions())) }
#[tauri::command(async)] pub fn supprimer_versions(a: S, l: Vec<(Uuid, Uuid)>) -> Res<()> {
    a.avec(|p| l.iter().try_for_each(|(d, i)| p.supprimer_instantane(*d, *i)))
}
#[tauri::command(async)] pub fn verifier(a: S, mots: Vec<String>) -> Vec<String> {
    match lu(&a).as_ref() {
        Some(o) => mots.into_iter().filter(|m| !o.juste(m)).collect(),
        None => vec![]
    }
}
#[tauri::command(async)] pub fn correcteur_present(a: S) -> bool { lu(&a).is_some() }
#[tauri::command(async)] pub fn suggerer(a: S, mot: String) -> Vec<String> {
    lu(&a).as_ref().map(|o| o.suggerer(&mot)).unwrap_or_default()
}
#[tauri::command(async)] pub fn apprendre(a: S, mot: String) -> Res<()> {
    let d = a.avec(|p| { p.apprendre(&mot)?; Ok(p.dictionnaire()) })?;
    if let Some(o) = a.ortho.write().unwrap_or_else(|e| e.into_inner()).as_mut() { o.perso = d }
    Ok(())
}
