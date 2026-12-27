//! Commandes d'échange et de compilation. Le projet n'est retenu que le temps d'en copier le nécessaire : l'enregistrement continue pendant un rendu.
use crate::{app::*, bureau::lancer};
use coeur::{compilation::{self, format::{self, Format}, Demande}, echange, erreur::{err, Res}, sauvegarde};
use serde_json::{json, Value};
use std::path::PathBuf;
use uuid::Uuid;
#[tauri::command(async)] pub fn import_lire(chemin: PathBuf) -> Res<echange::Lecture> {
    proteger(|| echange::lire(&chemin))
}
/// Reprend un projet Scrivener dans un nouveau projet, que l'interface ouvre ensuite.
#[tauri::command(async)] pub fn importer_scriv(
    chemin: PathBuf,
    cible: PathBuf,
    images: String
) -> Res<echange::scriv::Bilan> {
    proteger(|| echange::scriv::importer(&chemin, &cible, &images))
}
#[tauri::command(async)] pub fn import_image(a: S, chemin: PathBuf, cle: String, id: Uuid, ext: String) -> Res<()> {
    let o = proteger(|| echange::image(&chemin, &cle))?;
    a.avec(|p| p.deposer_media(id, &ext, &o))
}
#[tauri::command(async)] pub fn exporter(a: S, ids: Vec<Uuid>, chemin: PathBuf) -> Res<usize> {
    a.avec(|p| if sauvegarde::dans(&p.racine, &chemin) {
        err("dans_le_projet", "")
    } else {
        echange::exporter(p, &ids, &chemin)
    })
}
#[tauri::command(async)] pub fn formats() -> Value {
    std::thread::spawn(compilation::pdf::prechauffer);
    json!({
        "formats": format::lister(&formats_perso()),
        "variables": compilation::variables::noms(),
        "dessins": compilation::parure::apercus()
    })
}
#[tauri::command(async)] pub fn format_enregistrer(format: Format) -> Res<Format> {
    format::enregistrer(&formats_perso(), format)
}
#[tauri::command(async)] pub fn format_supprimer(id: String) -> Res<()> { format::supprimer(&formats_perso(), &id) }
#[tauri::command(async)] pub fn format_importer(chemin: PathBuf) -> Res<Format> {
    format::importer(&formats_perso(), &chemin)
}
#[tauri::command(async)] pub fn format_exporter(format: Format, chemin: PathBuf) -> Res<()> {
    format::exporter(&format.corriger(), &chemin)
}
#[tauri::command(async)] pub fn compiler_apercu(
    a: S,
    demande: Demande,
    format: Format,
    vue: Option<compilation::Vue>
) -> Res<compilation::Apercu> {
    let s = a.avec(|p| Ok(compilation::Source::depuis(p, &demande)))?;
    proteger(|| compilation::apercu(&s, &demande, &format.corriger(), &vue.unwrap_or_default()))
}
/// Combien de pages fera le livre entier, une fois imprimé.
#[tauri::command(async)] pub fn compiler_pages(a: S, demande: Demande, format: Format) -> Res<compilation::Pages> {
    let s = a.avec(|p| Ok(compilation::Source::depuis(p, &demande)))?;
    proteger(|| compilation::compter_pages(&s, &demande, &format.corriger()))
}
/// Une image choisie pour un ornement, réduite, prête à voyager dans une présentation.
#[tauri::command(async)] pub fn ornement_lire(chemin: PathBuf) -> Res<String> {
    proteger(|| compilation::parure::reduire(&chemin))
}
#[tauri::command(async)] pub fn compiler(
    a: S,
    demande: Demande,
    format: Format,
    chemin: PathBuf
) -> Res<compilation::Bilan> {
    let s = a.avec(|p| if sauvegarde::dans(&p.racine, &chemin) {
        err("dans_le_projet", "")
    } else {
        Ok(compilation::Source::depuis(p, &demande))
    })?;
    let (o, b) = proteger(|| compilation::compiler(&s, &demande, &format.corriger()))?;
    compilation::pdf::liberer();
    coeur::atomique::ecrire(&chemin, &o)?;
    tenir(&a.compiles).push(chemin);
    Ok(b)
}
/// Ouvre un fichier compilé avec le programme choisi dans le bureau.
#[tauri::command(async)] pub fn ouvrir_compile(a: S, chemin: PathBuf) -> Res<()> {
    if !tenir(&a.compiles).contains(&chemin) { return err("fichier_refuse", "") }
    lancer(&chemin)
}
