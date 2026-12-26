//! Fenêtres détachées : un document gardé sous les yeux, sur un second écran par exemple. La page principale les remplit elle-même et
//! reste seule à écrire. Elles partagent son moteur et sa politique de sécurité (aucun script n'y est chargé), et ne peuvent aller à aucune adresse.
use gtk::prelude::*;
use tauri::WebviewWindow;
use webkit2gtk::{
    NavigationPolicyDecision,
    NavigationPolicyDecisionExt,
    PolicyDecisionExt,
    SettingsExt,
    URIRequestExt,
    WebView,
    WebViewExt
};

/// Seule adresse admise : la page vide que l'ouvrante remplit.
fn vide(adresse: Option<&str>) -> bool { matches!(adresse, None | Some("" | "about:blank")) }

pub fn permettre(w: &WebviewWindow) {
    let _ = w.with_webview(|v| {
        let mere = v.inner();
        if let Some(s) = WebViewExt::settings(&mere) { s.set_javascript_can_open_windows_automatically(true) }
        mere.connect_create(|mere, action| {
            if !vide(action.request().and_then(|r| r.uri()).as_deref()) { return None }
            let vue = WebView::builder().related_view(mere).build();
            if let (Some(a), Some(b)) = (WebViewExt::settings(&vue), WebViewExt::settings(mere)) {
                a.set_enable_smooth_scrolling(b.enables_smooth_scrolling());
                a.set_hardware_acceleration_policy(b.hardware_acceleration_policy())
            }
            let f = gtk::Window::new(gtk::WindowType::Toplevel); f.set_default_size(460, 640); f.set_title("Catulla");
            if let Some(m) = mere.toplevel().and_then(|t| t.downcast::<gtk::Window>().ok()) {
                f.set_icon(m.icon().as_ref());
                if let Some(a) = m.application() { a.add_window(&f) }
            }
            f.add(&vue);
            vue.connect_decide_policy(|_, d, _| {
                let ailleurs = d.dynamic_cast_ref::<NavigationPolicyDecision>()
                    .and_then(|d| d.navigation_action())
                    .and_then(|a| a.request())
                    .and_then(|r| r.uri())
                    .is_some_and(|u| !vide(Some(u.as_str())));
                if ailleurs { d.ignore() }
                ailleurs
            });
            let g = f.clone(); vue.connect_ready_to_show(move |v| { g.show_all(); g.present(); v.grab_focus() });
            let g = f.clone();
            vue.connect_title_notify(move |v| if let Some(t) = v.title().filter(|t| !t.is_empty()) { g.set_title(&t) });
            // Par la croix comme par la page : la page apprend la fermeture (`pagehide`), puis la fenêtre disparaît.
            let v = vue.clone(); f.connect_delete_event(move |_, _| { v.try_close(); gtk::glib::Propagation::Stop });
            let g = f.clone(); vue.connect_close(move |_| unsafe { g.destroy() });
            Some(vue.upcast())
        });
    });
}
