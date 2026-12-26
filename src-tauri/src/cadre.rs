//! La fenêtre principale : bandeau, navigation bornée à notre page, relance si le moteur s'arrête.
use crate::{app::*, journal};
use gtk::prelude::*;
use std::time::{Duration, Instant};
use tauri::{plugin::TauriPlugin, Manager, Runtime, Url, WebviewWindow};
use webkit2gtk::WebViewExt;
/// Au-delà dans ce délai, relancer ne sert à rien.
const CHUTES: (usize, Duration) = (3, Duration::from_secs(60));
/// Seules adresses où la page peut aller. Un fichier lâché sur la fenêtre ou un lien d'aperçu ne doit pas remplacer l'application.
fn permise(u: &Url) -> bool {
    matches!(u.scheme(), "tauri" | "about" | "blob") || u.host_str() == Some("tauri.localhost")
}
pub fn garde<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::new("garde").on_navigation(|_, u| permise(u)).build()
}
/// Quand le moteur de la page s'arrête (mémoire épuisée, défaut), la fenêtre resterait blanche : on recharge, et l'interface rouvre le projet encore tenu ici.
pub fn relancer(w: &WebviewWindow) {
    let app = w.app_handle().clone();
    let _ = w.with_webview(move |v| {
        v.inner().connect_web_process_terminated(move |v, r| {
            journal::noter("moteur", &format!("{r:?}"));
            let a = app.state::<App>();
            let mut l = tenir(&a.chutes);
            l.retain(|t| t.elapsed() < CHUTES.1);
            l.push(Instant::now());
            if l.len() > CHUTES.0 { app.exit(1) } else { v.reload() }
        });
    });
}
#[tauri::command] pub fn plein_ecran(w: WebviewWindow, oui: bool) { let _ = w.set_fullscreen(oui); }
#[tauri::command] pub fn titre(w: WebviewWindow, texte: String) { let _ = w.set_title(&texte); }
/// Gestes de notre bandeau, qui remplace la barre de titre du bureau.
#[tauri::command] pub fn fenetre(w: WebviewWindow, geste: String) {
    let _ = match geste.as_str() {
        "glisser" => w.start_dragging(),
        "reduire" => w.minimize(),
        "agrandir" => if w.is_maximized().unwrap_or(false) { w.unmaximize() } else { w.maximize() },
        "fermer" => w.close(),
        _ => Ok(())
    };
}
/// Retire la barre de titre. Sous Wayland, on masque celle de GTK sans renoncer à ses décorations : l'ombre et les bords à étirer restent. Sous X11, les bords sont tenus par tauri.
pub fn sans_barre(w: &WebviewWindow) {
    let Ok(g) = w.gtk_window() else { return };
    match g.titlebar() {
        Some(b) => {
            b.set_no_show_all(true);
            b.hide();
            let c = gtk::CssProvider::new();
            if c.load_from_data(b"window.csd decoration, window.csd { border-radius: 0 }").is_ok() {
                if let Some(e) = GtkWindowExt::screen(&g) {
                    gtk::StyleContext::add_provider_for_screen(&e, &c, gtk::STYLE_PROVIDER_PRIORITY_APPLICATION)
                }
            }
        }
        None => g.set_decorated(false)
    }
}
/// Couper, copier, coller par le moteur lui-même, depuis notre menu contextuel.
#[tauri::command] pub fn edition(w: WebviewWindow, commande: String) {
    if matches!(commande.as_str(), "Cut" | "Copy" | "Paste" | "PasteAsPlainText" | "SelectAll") {
        let _ = w.with_webview(move |v| webkit2gtk::WebViewExt::execute_editing_command(&v.inner(), &commande));
    }
}
