//! Ce que l'application demande au bureau : boîtes de fichiers, liens, programmes, polices, thème.
#[cfg(feature = "essais")] use crate::essais;
use crate::app::*;
use coeur::{compilation::format, echange, erreur::{err, Erreur, Res}, modeles};
use gtk::{gio, prelude::*};
use serde_json::{json, Value};
use std::{fs, io::Read, path::{Path, PathBuf}};
use tauri::{AppHandle, Emitter, WebviewWindow};
use tauri_plugin_dialog::DialogExt;
/// Adresse web ou courriel, ouverte par l'application par défaut du bureau.
#[tauri::command(async)] pub fn ouvrir_lien(adresse: String) -> Res<()> {
    if !echange::markdown::lien_permis(&adresse) { return err("lien_refuse", adresse) }
    gio::AppInfo::launch_default_for_uri(&adresse, None::<&gio::AppLaunchContext>).map_err(interne)
}
/// Extensions qu'un double clic lance au lieu de les montrer, Wine compris.
const LANCEURS: [&str; 34] = [
    "desktop",
    "sh",
    "bash",
    "csh",
    "zsh",
    "run",
    "bin",
    "appimage",
    "jar",
    "jnlp",
    "py",
    "pyw",
    "pl",
    "rb",
    "deb",
    "rpm",
    "flatpakref",
    "flatpakrepo",
    "snap",
    "exe", "com", "bat", "cmd", "msi", "msix", "scr", "pif", "lnk", "url", "reg", "vbs", "ps1", "hta", "cpl"
];
/// Vrai pour ce qui peut s'exécuter, d'après son nom, ses droits ou son contenu.
fn executable(c: &Path) -> Res<bool> {
    use std::os::unix::fs::PermissionsExt;
    if c.extension().is_some_and(|x| LANCEURS.iter().any(|y| x.eq_ignore_ascii_case(y))) { return Ok(true) }
    // Les clés USB rendent tout exécutable : le droit n'y dit rien.
    let amovible = c.starts_with("/media") || c.starts_with("/run/media") || c.starts_with("/mnt");
    if fs::metadata(c)?.permissions().mode() & 0o111 != 0 && !amovible { return Ok(true) }
    let mut debut = vec![];
    fs::File::open(c)?.take(4096).read_to_end(&mut debut)?;
    let signature = [&b"\x7fELF"[..], b"MZ", b"#!", b"[Desktop Entry]"].iter().any(|s| debut.starts_with(s));
    let (genre, _) = gio::content_type_guess(Some(c), &debut);
    Ok(signature || [
        "application/x-executable",
        "application/x-ms-dos-executable",
        "application/x-shellscript",
        "application/x-desktop",
        "application/x-java-archive"
    ]
            .iter().any(|x| gio::content_type_is_a(&genre, x)))
}
pub fn lancer(chemin: &Path) -> Res<()> {
    gio::AppInfo::launch_default_for_uri(&gio::File::for_path(chemin).uri(), None::<&gio::AppLaunchContext>)
        .map_err(|e| Erreur { code: "aucun_programme", detail: e.to_string() })
}
/// Fichier désigné par un signet, ouvert par le programme du bureau. Rien qui puisse s'exécuter : un projet peut venir d'ailleurs.
#[tauri::command(async)] pub fn ouvrir_fichier(chemin: PathBuf) -> Res<()> {
    if !chemin.is_absolute() { return err("fichier_risque", "") }
    // Le lien est suivi avant le contrôle : c'est le vrai fichier qui s'ouvre.
    let c = fs::canonicalize(&chemin)?;
    if !c.is_file() || executable(&c)? { return err("fichier_risque", "") }
    lancer(&c)
}
#[tauri::command(async)] pub fn choisir_fichiers(app: AppHandle, titre: String, media: bool) -> Vec<PathBuf> {
    #[cfg(feature = "essais")] {
        let b = tenir(&essais::BOITE);
        if b.active { return b.reponse.iter().cloned().collect() }
    }
    let d = app.dialog().file().set_title(titre);
    let d = if media {
        d.add_filter("PNG, JPEG, GIF, WebP, SVG, PDF", &["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "pdf"])
    } else {
        d.add_filter("DOCX, ODT, RTF, Markdown, TXT", &["docx", "odt", "ott", "rtf", "md", "markdown", "txt"])
    };
    d.blocking_pick_files().unwrap_or_default().into_iter().filter_map(|p| p.into_path().ok()).collect()
}
#[tauri::command(async)] pub fn dialogue(app: AppHandle, genre: String, titre: String, nom: String) -> Option<PathBuf> {
    #[cfg(feature = "essais")] {
        let mut b = tenir(&essais::BOITE);
        if b.active { b.vus.push(nom); return b.repondre() }
    }
    let d = app.dialog().file().set_title(titre);
    match genre.as_str() {
        "dossier" => d.blocking_pick_folder(),
        "archive" => d.add_filter("ZIP", &["zip"]).blocking_pick_file(),
        "format" => d.add_filter("Catulla", &[format::EXTENSION]).blocking_pick_file(),
        "modele" => d.add_filter("Catulla", &[modeles::EXTENSION]).blocking_pick_file(),
        "fichier" => d.blocking_pick_file(),
        "image" => d.add_filter("Images", &["png", "jpg", "jpeg", "gif", "webp"]).blocking_pick_file(),
        _ => d.set_file_name(nom).blocking_save_file()
    }.and_then(|p| p.into_path().ok())
}
/// Familles installées, et présence de l'espace fine insécable dans la police demandée.
#[tauri::command] pub fn polices(w: WebviewWindow, police: String) -> Res<Value> {
    let (e, r) = std::sync::mpsc::channel();
    w.with_webview(move |v| { let c = v.inner().pango_context(); let mut l: Vec<String> = c.list_families().iter().map(|f| f.name().to_string()).collect(); l.sort_by_key(|s| s.to_lowercase()); l.dedup();
        let fine = c.load_font(&pango::FontDescription::from_string(&format!("{police} 12")))
            .map(|f| f.coverage(&pango::Language::from_string("fr")))
            .is_some_and(|k| k.get(0x202f) == pango::CoverageLevel::Exact);
        let _ = e.send(json!({ "familles": l, "fine": fine }));
    }).map_err(interne)?;
    r.recv_timeout(std::time::Duration::from_secs(3)).map_err(interne)
}
/// Préférence claire ou sombre du bureau, lue auprès du portail XDG (GNOME, KDE…). WebKitGTK ne la suit pas de façon fiable.
#[tauri::command(async)] pub fn bureau_sombre() -> Option<bool> {
    let c = gio::bus_get_sync(gio::BusType::Session, None::<&gio::Cancellable>).ok()?;
    let r = c.call_sync(
        Some("org.freedesktop.portal.Desktop"),
        "/org/freedesktop/portal/desktop",
        "org.freedesktop.portal.Settings",
        "Read",
        Some(&("org.freedesktop.appearance", "color-scheme").to_variant()),
        None,
        gio::DBusCallFlags::NONE,
        60_000,
        None::<&gio::Cancellable>
    ).ok()?;
    let mut v = r.child_value(0);
    while v.is_type(gtk::glib::VariantTy::VARIANT) { v = v.child_value(0) }
    v.get::<u32>().map(|n| n == 1)
}
pub fn suivre_bureau(app: AppHandle) {
    if let Ok(c) = gio::bus_get_sync(gio::BusType::Session, None::<&gio::Cancellable>) {
        c.signal_subscribe(
            None,
            Some("org.freedesktop.portal.Settings"),
            Some("SettingChanged"),
            Some("/org/freedesktop/portal/desktop"),
            Some("org.freedesktop.appearance"),
            gio::DBusSignalFlags::NONE,
            move |_,
            _,
            _,
            _,
            _,
            _| { let _ = app.emit("bureau", ()); }
        );
        std::mem::forget(c);
    }
}
