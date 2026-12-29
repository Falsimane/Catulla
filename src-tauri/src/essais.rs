//! Outils des essais dans la fenêtre réelle. Absents du programme livré (option `essais`).
use gtk::{glib::translate::ToGlibPtr, prelude::*};
use tauri::{AppHandle, WebviewWindow};
use webkit2gtk::WebViewExt;
/// Exécute le script d'essai par le moteur, sans assouplir la politique de sécurité de la page.
#[tauri::command] pub fn essai_script(w: WebviewWindow) {
    if let Ok(s) = std::env::var("CATULLA_ESSAI").map(|f| std::fs::read_to_string(f).unwrap()) {
        let _ = w.with_webview(|v| if let Some(t) = v.inner()
                .toplevel()
                .and_then(|t| t.downcast::<gtk::Window>().ok()) { t.present() });
        w.eval(&s).unwrap()
    }
}
/// Fenêtres détachées ouvertes ; `nom` : cliché de la première.
#[tauri::command] pub fn essai_satellites(w: WebviewWindow, nom: Option<String>) -> usize {
    let (e, r) = std::sync::mpsc::channel();
    let _ = w.with_webview(move |v| { let mere = v.inner().toplevel(); let l: Vec<gtk::Window> = gtk::Window::list_toplevels().into_iter().filter(
        |t| Some(t) != mere.as_ref() && t.is_visible()
    ).filter_map(|t| t.downcast().ok()).filter(
        |f: &gtk::Window| f.child().is_some_and(|c| c.is::<webkit2gtk::WebView>())
    ).collect();
        if let (Some(n), Some(f)) = (nom, l.first()) {
            f.child().and_then(|c| c.downcast::<webkit2gtk::WebView>().ok()).unwrap().snapshot(
                webkit2gtk::SnapshotRegion::Visible,
                webkit2gtk::SnapshotOptions::NONE,
                None::<&gtk::gio::Cancellable>,
                move |s| if let Ok(s) = s {
                    let _ = cairo::ImageSurface::try_from(s).unwrap().write_to_png(&mut std::fs::File::create(n).unwrap());
                }
            )
        }
        let _ = e.send(l.len());
    }); r.recv_timeout(std::time::Duration::from_secs(3)).unwrap_or(0)
}
/// La croix d'une fenêtre détachée.
#[tauri::command] pub fn essai_croix(w: WebviewWindow) {
    let _ = w.with_webview(|v| {
        let mere = v.inner().toplevel();
        for t in gtk::Window::list_toplevels() {
            if Some(&t) != mere.as_ref() && t.is_visible() { if let Ok(f) = t.downcast::<gtk::Window>() { f.close() } }
        }
    });
}
#[tauri::command] pub fn essai_note(m: String) { println!("{m}") }
#[tauri::command] pub fn essai_fin(app: AppHandle, code: i32) { app.exit(code) }
#[tauri::command] pub fn essai_cliche(w: WebviewWindow, nom: String) {
    let _ = w.with_webview(move |v| v.inner().snapshot(webkit2gtk::SnapshotRegion::Visible, webkit2gtk::SnapshotOptions::NONE, None::<&gtk::gio::Cancellable>, move |s| if let Ok(s) = s {
        let _ = cairo::ImageSurface::try_from(s).unwrap().write_to_png(&mut std::fs::File::create(nom).unwrap()); }));
}
/// Vraie touche GTK : `t` est un caractère ou un nom de touche (« Return »), `m` combine Maj 1, Ctrl 4, Alt 8. Renvoie l'heure d'envoi.
#[tauri::command] pub fn essai_touche(w: WebviewWindow, t: String, m: u32) -> f64 {
    let _ = w.with_webview(move |v| {
        let v = v.inner();
        if !v.has_focus() { v.grab_focus() }
        for presse in [true, false] { envoyer(v.upcast_ref(), presse, &t, m) }
    });
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs_f64() * 1000.0
}
fn envoyer(w: &gtk::Widget, presse: bool, t: &str, m: u32) {
    use gdk::ffi as g;
    unsafe {
        let mut cs = t.chars();
        let val = match (cs.next(), cs.next()) {
            (Some(c), None) => g::gdk_unicode_to_keyval(c as u32),
            _ => g::gdk_keyval_from_name(t.to_glib_none().0)
        };
        let ev = g::gdk_event_new(if presse { g::GDK_KEY_PRESS } else { g::GDK_KEY_RELEASE });
        let k = ev as *mut g::GdkEventKey;
        (*k).window = w.window().unwrap().to_glib_full();
        (*k).time = (glib::monotonic_time() / 1000) as u32;
        (*k).keyval = val;
        (*k).state = m;
        let d = g::gdk_display_get_default(); let (mut keys, mut n) = (std::ptr::null_mut(), 0);
        if g::gdk_keymap_get_entries_for_keyval(
            g::gdk_keymap_get_for_display(d),
            val,
            &mut keys,
            &mut n
        ) != 0 && n > 0 && !keys.is_null() {
            (*k).hardware_keycode = (*keys).keycode as u16;
            (*k).group = (*keys).group as u8;
            glib::ffi::g_free(keys as _)
        }
        g::gdk_event_set_device(ev, g::gdk_seat_get_keyboard(g::gdk_display_get_default_seat(d)));
        gtk::ffi::gtk_main_do_event(ev);
        g::gdk_event_free(ev);
    }
}
/// Vraie souris GTK, en points de la page. `quoi` : « appui », « va » ou « lache » ; `tenu` : bouton gauche enfoncé pendant le trajet.
#[tauri::command] pub fn essai_souris(w: WebviewWindow, quoi: String, x: f64, y: f64, tenu: bool) {
    let _ = w.with_webview(move |v| {
        use gdk::ffi as g;
        let w: gtk::Widget = v.inner().upcast();
        unsafe {
            let genre = match quoi.as_str() {
                "appui" => g::GDK_BUTTON_PRESS,
                "lache" => g::GDK_BUTTON_RELEASE,
                _ => g::GDK_MOTION_NOTIFY
            };
            let ev = g::gdk_event_new(genre);
            if ev.is_null() { return; }
            let (fen, temps) = (w.window().unwrap(), (glib::monotonic_time() / 1000) as u32);
            let (_, ox, oy) = fen.origin();
            let (rx, ry) = (x + ox as f64, y + oy as f64);
            let etat = if tenu { g::GDK_BUTTON1_MASK } else { 0 };
            let souris = g::gdk_seat_get_pointer(g::gdk_display_get_default_seat(g::gdk_display_get_default()));
            if genre == g::GDK_MOTION_NOTIFY {
                let m = ev as *mut g::GdkEventMotion;
                (*m).window = fen.to_glib_full();
                (*m).time = temps;
                (*m).x = x;
                (*m).y = y;
                (*m).x_root = rx;
                (*m).y_root = ry;
                (*m).state = etat;
            } else {
                let b = ev as *mut g::GdkEventButton;
                (*b).window = fen.to_glib_full();
                (*b).time = temps;
                (*b).x = x;
                (*b).y = y;
                (*b).x_root = rx;
                (*b).y_root = ry;
                (*b).state = etat;
                (*b).button = 1;
            }
            g::gdk_event_set_device(ev, souris);
            gtk::ffi::gtk_main_do_event(ev);
            g::gdk_event_free(ev);
        }
    });
}
/// Réponse donnée à la place de l'utilisateur par la boîte de fichiers du bureau, que l'essai ne peut pas manier. `vus` : noms proposés.
#[derive(Default)] pub struct Boite { pub active: bool, pub reponse: Option<std::path::PathBuf>, /// Réponses des boîtes suivantes, dans l'ordre.
    pub suite: Vec<std::path::PathBuf>, pub vus: Vec<String> }
impl Boite {
    pub fn repondre(&mut self) -> Option<std::path::PathBuf> {
        let r = self.reponse.clone();
        if !self.suite.is_empty() { self.reponse = Some(self.suite.remove(0)); }
        r
    }
}
pub static BOITE: std::sync::Mutex<Boite> = std::sync::Mutex::new(Boite {
    active: false,
    reponse: None,
    suite: vec![],
    vus: vec![]
});
#[tauri::command] pub fn essai_dialogue(
    reponse: Option<std::path::PathBuf>,
    suite: Option<Vec<std::path::PathBuf>>
) -> Vec<String> {
    let mut b = BOITE.lock().unwrap();
    b.active = true;
    b.reponse = reponse;
    b.suite = suite.unwrap_or_default();
    b.vus.clone()
}
#[tauri::command] pub fn essai_taille(w: WebviewWindow, l: f64, h: f64) {
    let _ = w.unmaximize();
    let _ = w.set_size(tauri::LogicalSize::new(l, h));
}
/// Un fichier écrit par un essai : journal de la fausse voix, projet copié.
#[tauri::command] pub fn essai_lire(chemin: std::path::PathBuf) -> String {
    std::fs::read_to_string(chemin).unwrap_or_default()
}
/// `existe` ne reconnaît que les projets.
#[tauri::command] pub fn essai_present(chemin: std::path::PathBuf) -> bool { chemin.exists() }
/// Un dossier que l'utilisateur range ailleurs pendant que Catulla est ouvert.
#[tauri::command] pub fn essai_deplacer(de: std::path::PathBuf, vers: std::path::PathBuf) {
    std::fs::rename(de, vers).unwrap()
}
/// Comme un clic sur le bouton de fermeture de la fenêtre.
#[tauri::command] pub fn essai_fermer(w: WebviewWindow) { let _ = w.close(); }
/// Une commande qui panique pendant qu'elle tient le projet.
#[tauri::command(async)] pub fn essai_panique(a: crate::app::S) -> coeur::erreur::Res<()> {
    a.avec(|_| panic!("essai"))
}
/// Arrêt du moteur de la page, comme si le système l'avait tué.
#[tauri::command] pub fn essai_chute(w: WebviewWindow) {
    let _ = w.with_webview(|v| v.inner().terminate_web_process());
}
/// Les messages et les erreurs de la page vont dans la sortie de l'essai : une page qui ne démarre pas dit pourquoi.
pub fn console(w: &WebviewWindow) {
    let _ = w.with_webview(|v| if let Some(s) = WebViewExt::settings(&v.inner()) {
        webkit2gtk::SettingsExt::set_enable_write_console_messages_to_stdout(&s, true)
    });
}
