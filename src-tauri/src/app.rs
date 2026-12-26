//! État de l'application, dossiers, et ce qui la tient debout quand une commande échoue sans l'avoir prévu.
use crate::journal;
use coeur::{erreur::{err, Erreur, Res}, ortho::Ortho, projet::{Lieux, Projet}, voix::{Silence, Voix}};
use std::{
    panic::{catch_unwind, AssertUnwindSafe},
    path::PathBuf,
    sync::{atomic::AtomicBool, Mutex, MutexGuard, RwLock},
    time::Instant
};
#[derive(Default)]
pub struct App {
    projet: Mutex<Option<Projet>>,
    pub ortho: RwLock<Option<Ortho>>,
    pub ferme: AtomicBool,
    pub prete: AtomicBool,
    /// Derniers fichiers compilés, seuls que l'interface peut faire ouvrir.
    pub compiles: Mutex<Vec<PathBuf>>,
    /// Lecture à voix haute en cours, et de quoi la faire taire.
    pub voix: Mutex<Option<Voix>>,
    pub silence: Mutex<Option<Silence>>,
    /// Arrêts récents du moteur de la page.
    pub chutes: Mutex<Vec<Instant>>,
}
pub type S<'a> = tauri::State<'a, App>;
/// Un verrou qu'une panique a « empoisonné » reste utilisable : ce qu'il garde est aussi sur le disque, et refuser tout enregistrement serait pire.
pub fn tenir<T>(m: &Mutex<T>) -> MutexGuard<'_, T> { m.lock().unwrap_or_else(|e| e.into_inner()) }
/// Une panique devient une erreur ordinaire : sans cela, l'interface attendrait une réponse qui ne vient jamais.
pub fn proteger<T>(f: impl FnOnce() -> Res<T>) -> Res<T> {
    catch_unwind(AssertUnwindSafe(f)).unwrap_or_else(|_| err("interne", ""))
}
pub fn interne(e: impl std::fmt::Display) -> Erreur { Erreur { code: "interne", detail: e.to_string() } }
impl App {
    pub fn projet(&self) -> MutexGuard<'_, Option<Projet>> { tenir(&self.projet) }
    pub fn avec<T>(&self, f: impl FnOnce(&mut Projet) -> Res<T>) -> Res<T> {
        let mut g = self.projet();
        let Some(p) = g.as_mut() else { return err("aucun_projet", "") };
        match catch_unwind(AssertUnwindSafe(|| f(p))) {
            // Le disque ou la clé du projet n'est plus là : le dire vaut mieux que « fichier introuvable ».
            Ok(Err(e)) if e.code == "introuvable" && !p.racine.is_dir() => err("projet_absent", ""),
            Ok(r) => r,
            Err(_) => {
                // La mémoire peut être à moitié changée, jamais les fichiers : on repart d'eux.
                let (racine, lecture) = (p.racine.clone(), p.lecture_seule);
                *g = None;
                *g = proteger(|| Ok(
                    Projet::ouvrir(&racine, lecture, lieux())?.0
                )).map_err(|e| journal::noter("reouverture", e.code)).ok();
                err("interne", "")
            }
        }
    }
}
fn xdg(var: &str, repli: &str) -> PathBuf {
    std::env::var_os(var).map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .unwrap_or_else(|| PathBuf::from(std::env::var_os("HOME").unwrap_or_else(|| "/tmp".into())).join(repli))
        .join("catulla")
}
fn config() -> PathBuf { xdg("XDG_CONFIG_HOME", ".config") }
pub fn donnees() -> PathBuf { xdg("XDG_DATA_HOME", ".local/share") }
pub fn lieux() -> Lieux { Lieux { cache: xdg("XDG_CACHE_HOME", ".cache"), archives: donnees().join("sauvegardes") } }
pub fn prefs() -> PathBuf { config().join("preferences.json") }
pub fn modeles_perso() -> PathBuf { config().join("modeles") }
pub fn formats_perso() -> PathBuf { config().join("formats") }
