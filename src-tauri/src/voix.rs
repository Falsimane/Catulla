//! Commandes de la lecture à voix haute. Une séance par lecture : la page dit chaque phrase et attend sa fin.
use crate::app::*;
use coeur::{erreur::Res, voix::{Timbre, Voix}};
fn ouvrir() -> Res<Voix> {
    // Un essai ne parle qu'à un faux service, jamais aux haut-parleurs.
    #[cfg(feature = "essais")] if std::env::var_os("SPEECHD_ADDRESS").is_none() {
        return coeur::erreur::err("voix_absente", "")
    }
    Voix::ouvrir()
}
#[tauri::command(async)] pub fn voix_timbres(langue: String) -> Res<Vec<Timbre>> { ouvrir()?.timbres(&langue) }
#[tauri::command(async)] pub fn voix_commencer(a: S, langue: String, vitesse: i32, timbre: String) -> Res<()> {
    voix_taire(a.clone())?;
    let mut v = ouvrir()?;
    v.regler(&langue, vitesse, &timbre)?;
    let s = v.silence()?;
    *tenir(&a.voix) = Some(v);
    *tenir(&a.silence) = Some(s);
    Ok(())
}
/// Rend faux si la lecture a été interrompue.
#[tauri::command(async)] pub fn voix_dire(a: S, texte: String) -> Res<bool> {
    let mut v = tenir(&a.voix);
    if tenir(&a.silence).is_none() { *v = None }
    let Some(x) = v.as_mut() else { return Ok(false) };
    let r = x.dire(&texte);
    if !matches!(r, Ok(true)) { *v = None; tenir(&a.silence).take(); }
    r
}
#[tauri::command(async)] pub fn voix_taire(a: S) -> Res<()> {
    let s = tenir(&a.silence).take();
    // Le service a pu s'arrêter de lui-même : il n'y a alors plus rien à faire taire.
    if let Some(mut s) = s { let _ = s.taire(); }
    Ok(())
}
