//! Journal des incidents : un fichier local, que l'utilisateur seul peut lire ou transmettre. Rien ne part sur le réseau.
//! On y note où une erreur s'est produite, jamais le message d'une panique : il peut citer le texte du manuscrit.
use crate::app::donnees;
use std::{fs, io::Write, path::PathBuf, sync::Mutex};
const TAILLE: u64 = 256 << 10;
static VERROU: Mutex<()> = Mutex::new(());
pub fn chemin() -> PathBuf { donnees().join("journal.txt") }
pub fn noter(genre: &str, quoi: &str) {
    let _g = crate::app::tenir(&VERROU);
    let c = chemin();
    if let Some(d) = c.parent() { let _ = fs::create_dir_all(d); }
    if fs::metadata(&c).is_ok_and(|m| m.len() > TAILLE) { let _ = fs::rename(&c, c.with_extension("ancien.txt")); }
    let quand = glib::DateTime::now_local().and_then(|d| d.format("%Y-%m-%d %H:%M:%S"))
        .map(|s| s.to_string())
        .unwrap_or_default();
    let quoi: String = quoi.chars().map(|c| if c.is_control() { ' ' } else { c }).take(600).collect();
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(c) {
        let _ = writeln!(f, "{quand}  {}  {genre}  {quoi}", env!("CARGO_PKG_VERSION"));
    }
}
/// Toute panique laisse sa trace, d'où qu'elle vienne.
pub fn surveiller() {
    let avant = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |i| {
        noter("panique", &i.location().map(|l| format!("{}:{}", l.file(), l.line())).unwrap_or_default());
        avant(i)
    }));
}
/// Erreur imprévue de l'interface.
#[tauri::command(async)] pub fn signaler(quoi: String) { noter("interface", &quoi) }
/// Chemin du journal, s'il contient quelque chose.
#[tauri::command(async)] pub fn journal() -> Option<PathBuf> { Some(chemin()).filter(|c| c.is_file()) }
