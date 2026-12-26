//! Impression : le PDF de Catulla, remis à la boîte d'impression du bureau. Le choix des pages est fait ici, sans compter sur l'imprimante.
use coeur::{
    compilation::{self, fiches::{self, Tirage}, format::Format, livre, pdf, pdf::PagedDocument, Demande},
    erreur::{err, Erreur, Res}
};
use gtk::{glib::{self, translate::*}, prelude::*};
use serde_json::{json, Value};
use std::{cell::RefCell, ffi::{c_char, c_int, c_void, CStr, CString}, path::{Path, PathBuf}, sync::mpsc};
use tauri::{State, WebviewWindow};
type Rappel = extern "C" fn(*mut c_void, *mut c_void, *const glib::ffi::GError);
// La boîte du bureau n'est pas dans les liaisons de `gtk` : ces fonctions font partie de libgtk-3.
#[link(name = "gtk-3")] extern "C" {
    fn gtk_print_unix_dialog_new(titre: *const c_char, parent: *mut gtk::ffi::GtkWindow) -> *mut gtk::ffi::GtkWidget;
    fn gtk_print_unix_dialog_get_selected_printer(d: *mut gtk::ffi::GtkDialog) -> *mut c_void;
    fn gtk_print_unix_dialog_get_settings(d: *mut gtk::ffi::GtkDialog) -> *mut gtk::ffi::GtkPrintSettings;
    fn gtk_print_unix_dialog_set_settings(d: *mut gtk::ffi::GtkDialog, s: *mut gtk::ffi::GtkPrintSettings);
    fn gtk_print_unix_dialog_get_page_setup(d: *mut gtk::ffi::GtkDialog) -> *mut gtk::ffi::GtkPageSetup;
    fn gtk_printer_accepts_pdf(p: *mut c_void) -> c_int;
    fn gtk_printer_is_virtual(p: *mut c_void) -> c_int;
    fn gtk_print_job_new(
        titre: *const c_char,
        imprimante: *mut c_void,
        s: *mut gtk::ffi::GtkPrintSettings,
        p: *mut gtk::ffi::GtkPageSetup
    ) -> *mut c_void;
    fn gtk_print_job_set_source_file(t: *mut c_void, fichier: *const c_char, e: *mut *mut glib::ffi::GError) -> c_int;
    fn gtk_print_job_send(
        t: *mut c_void,
        rappel: Rappel,
        donnees: *mut c_void,
        liberer: Option<extern "C" fn(*mut c_void)>
    );
}
/// Choix faits dans la boîte, gardés par le fil de l'interface jusqu'à ce que le fichier soit prêt.
struct Choix { imprimante: glib::Object, reglages: gtk::PrintSettings, papier: gtk::PageSetup }
thread_local! { static CHOIX: RefCell<Option<Choix>> = const { RefCell::new(None) }; /// Réglages de la dernière impression, repris par la suivante.
    static DERNIERS: RefCell<Option<gtk::PrintSettings>> = const { RefCell::new(None) }; }
enum Reponse { Oui { plages: Option<String>, parite: Option<String> }, Non, SansPdf, AutreFormat }
fn interne(e: impl std::fmt::Display) -> Erreur { Erreur { code: "impression", detail: e.to_string() } }
/// Fichier proposé par « Imprimer dans un fichier » : le nom du document, là où l'on a enregistré la dernière fois, sinon dans Documents.
fn sortie(titre: &str, avant: Option<&str>) -> String {
    let dossier = avant.and_then(|u| glib::filename_from_uri(u).ok())
        .and_then(|(p, _)| p.parent().map(Path::to_path_buf))
        .filter(|d| d.is_dir())
        .or_else(|| glib::user_special_dir(glib::UserDirectory::Documents))
        .unwrap_or_else(glib::home_dir);
    let nom: String = titre.trim().chars().map(|c| if c == '/' || c.is_control() { '-' } else { c }).take(80).collect();
    glib::filename_to_uri(
        dossier.join(format!("{}.pdf", if nom.is_empty() { "Catulla" } else { &nom })),
        None
    ).map(|u| u.to_string()).unwrap_or_default()
}
fn demander(w: &WebviewWindow, titre: &str) -> Res<Reponse> {
    let (e, r) = mpsc::channel();
    let nom = titre.to_string();
    let titre = CString::new(titre.replace('\0', "")).unwrap();
    let f = w.clone();
    w.run_on_main_thread(move || unsafe {
        let parent = f.gtk_window().ok();
        let d: gtk::Dialog = from_glib_none(gtk_print_unix_dialog_new(titre.as_ptr(), parent.as_ref().map_or(
            std::ptr::null_mut(),
            |p| p.upcast_ref::<gtk::Window>().as_ptr()
        )) as *mut gtk::ffi::GtkDialog);
        let s = DERNIERS.take().unwrap_or_default();
        s.set("output-file-format", Some("pdf"));
        let u = sortie(&nom, s.get("output-uri").as_deref());
        s.set("output-uri", Some(&u));
        // On garde l'imprimante et le papier, jamais les pages, les copies ni l'ordre : ils valent pour une fois.
        for k in ["print-pages", "page-ranges", "page-set", "n-copies", "collate", "reverse"] { s.unset(k) }
        gtk_print_unix_dialog_set_settings(d.as_ptr(), s.to_glib_none().0);
        d.connect_response(move |d, x| {
            let p = gtk_print_unix_dialog_get_selected_printer(d.as_ptr());
            let oui = x == gtk::ResponseType::Ok && !p.is_null();
            #[cfg(feature = "essais")] let oui = oui && gtk_printer_is_virtual(p) != 0;
            let _ = e.send(if !oui { Reponse::Non } else if gtk_printer_accepts_pdf(p) == 0 { Reponse::SansPdf } else {
                let s: gtk::PrintSettings = from_glib_full(gtk_print_unix_dialog_get_settings(d.as_ptr()));
                let lire = |k: &str| s.get(k).map(|v| v.to_string());
                if gtk_printer_is_virtual(p) != 0 && lire("output-file-format").is_some_and(|f| f != "pdf") {
                    let _ = e.send(Reponse::AutreFormat);
                    d.close();
                    return
                }
                let r = Reponse::Oui {
                    plages: lire("page-ranges").filter(|_| lire("print-pages").as_deref() == Some("ranges")),
                    parite: lire("page-set")
                };
                DERNIERS.replace(s.copy()); for k in ["print-pages", "page-ranges", "page-set"] { s.unset(k) }
                CHOIX.replace(Some(Choix {
                    imprimante: from_glib_none(p as *mut glib::gobject_ffi::GObject),
                    reglages: s,
                    papier: from_glib_none(gtk_print_unix_dialog_get_page_setup(d.as_ptr()))
                }));
                r
            }); d.close();
        }); d.present(); // Pas `show_all` : il montrerait l'aperçu et l'avis de conflit, que la boîte cache d'elle-même.
    }).map_err(interne)?; r.recv().map_err(interne)
}
extern "C" fn envoye(_: *mut c_void, donnees: *mut c_void, e: *const glib::ffi::GError) {
    let d = unsafe { Box::from_raw(donnees as *mut (mpsc::Sender<Option<String>>, PathBuf)) };
    let _ = std::fs::remove_file(&d.1);
    let _ = d.0.send(if e.is_null() {
        None
    } else {
        Some(unsafe { CStr::from_ptr((*e).message) }.to_string_lossy().into_owned())
    });
}
fn envoyer(w: &WebviewWindow, titre: &str, fichier: &Path) -> Res<()> {
    let (e, r) = mpsc::channel();
    let titre = CString::new(titre.replace('\0', "")).unwrap();
    let c = CString::new(fichier.as_os_str().as_encoded_bytes()).map_err(interne)?;
    let f = fichier.to_path_buf();
    w.run_on_main_thread(move || unsafe {
        let Some(x) = CHOIX.take() else { let _ = e.send(Some("choix".into())); return };
        let t = gtk_print_job_new(
            titre.as_ptr(),
            x.imprimante.as_ptr() as *mut c_void,
            x.reglages.to_glib_none().0,
            x.papier.to_glib_none().0
        );
        let mut err = std::ptr::null_mut();
        if gtk_print_job_set_source_file(t, c.as_ptr(), &mut err) == 0 {
            let m: glib::Error = from_glib_full(err);
            let _ = std::fs::remove_file(&f);
            let _ = e.send(Some(m.to_string()));
            return
        }
        gtk_print_job_send(t, envoye, Box::into_raw(Box::new((e, f))) as *mut c_void, None);
    }).map_err(interne)?; match r.recv().map_err(interne)? { None => Ok(()), Some(m) => err("impression", m) }
}
/// Compose, demande, imprime. Rend le nombre de pages envoyées, ou rien si l'on a renoncé.
#[tauri::command(async)] pub fn imprimer(
    w: WebviewWindow,
    a: State<crate::App>,
    demande: Demande,
    format: Format,
    titre: String
) -> Res<Option<Value>> {
    let s = a.avec(|p| Ok(compilation::Source::depuis(p, &demande)))?;
    let l = livre::assembler(&s, &demande, &format.corriger());
    if l.parties.is_empty() || l.alertes.iter().any(|a| a.code == "livre_vide") { return err("livre_vide", "") }
    remettre(&w, &titre, &l.meta.id, &pdf::composer(&l)?)
}
/// Fiches à découper, ou plan.
#[tauri::command(async)] pub fn imprimer_fiches(
    w: WebviewWindow,
    a: State<crate::App>,
    tirage: Tirage
) -> Res<Option<Value>> {
    let s = a.avec(|p| fiches::source(p, &tirage))?;
    let d = crate::app::proteger(|| pdf::mettre_en_pages(s))?;
    remettre(&w, &tirage.titre, "fiches", &d)
}
fn remettre(w: &WebviewWindow, titre: &str, id: &str, d: &PagedDocument) -> Res<Option<Value>> {
    let total = d.pages.len();
    #[cfg(feature = "essais")] {
        let c = {
            let mut b = crate::app::tenir(&crate::essais::BOITE);
            if b.active { Some(b.repondre()) } else { None }
        };
        if let Some(c) = c {
            let Some(c) = c else { return Ok(None) };
            std::fs::write(c, pdf::octets(id, d, None)?)?;
            return Ok(Some(json!({ "pages": total })))
        }
    }
    let (plages, parite) = match demander(w, titre)? {
        Reponse::Oui { plages, parite } => (plages, parite),
        Reponse::Non => return Ok(None),
        Reponse::SansPdf => return err("sans_pdf", ""),
        Reponse::AutreFormat => return err("autre_format", "")
    };
    let pages = pdf::pages(plages.as_deref(), parite.as_deref(), total);
    if pages.as_ref().is_some_and(|v| v.is_empty()) { return err("aucune_page", "") }
    let dossier = crate::app::lieux().cache;
    std::fs::create_dir_all(&dossier)?;
    let f = dossier.join(format!("impression-{}.pdf", uuid::Uuid::new_v4()));
    std::fs::write(&f, pdf::octets(id, d, pages.as_deref())?)?;
    pdf::liberer();
    envoyer(w, titre, &f)?;
    Ok(Some(json!({ "pages": pages.map_or(total, |v| v.len()) })))
}
