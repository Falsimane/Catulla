use gtk::prelude::*;
use gtk::glib::translate::ToGlibPtr;
use rusqlite::Connection;
use std::{cell::RefCell, fs, io::Write, path::PathBuf, rc::Rc, sync::Mutex, time::{Duration, Instant, SystemTime, UNIX_EPOCH}};
use tauri::{Manager, State, WebviewWindow};
use webkit2gtk::{WebContextExt, WebViewExt};

struct App { racine: PathBuf, db: Mutex<Connection>, t_main: f64, index_ms: f64 }
fn ms() -> f64 { SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs_f64() * 1000.0 }
type R<T> = Result<T, String>;
fn e<E: std::fmt::Display>(x: E) -> String { x.to_string() }

fn texte(v: &serde_json::Value, s: &mut String) {
    if let Some(t) = v["text"].as_str() { s.push_str(t) }
    if let Some(c) = v["content"].as_array() { for x in c { texte(x, s) } if v["type"] == "paragraph" { s.push('\n') } }
}
fn index(racine: &PathBuf) -> (Connection, f64) {
    let t = Instant::now();
    let mut db = Connection::open(racine.join("index.sqlite")).unwrap();
    db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; CREATE VIRTUAL TABLE IF NOT EXISTS t USING fts5(id UNINDEXED, texte, tokenize='unicode61 remove_diacritics 2', prefix='2 3');").unwrap();
    let n: i64 = db.query_row("SELECT count(*) FROM t", [], |r| r.get(0)).unwrap();
    if n == 0 {
        let tx = db.transaction().unwrap();
        for f in fs::read_dir(racine.join("docs")).unwrap() {
            let f = f.unwrap().path(); let mut s = String::new();
            texte(&serde_json::from_slice(&fs::read(&f).unwrap()).unwrap(), &mut s);
            tx.execute("INSERT INTO t VALUES(?,?)", (f.file_stem().unwrap().to_str(), s)).unwrap();
        }
        tx.commit().unwrap();
    }
    (db, t.elapsed().as_secs_f64() * 1000.0)
}
#[tauri::command]
fn ouvrir_projet(a: State<App>) -> R<serde_json::Value> {
    let p = fs::read_to_string(a.racine.join("projet.json")).map_err(e)?;
    let t0: f64 = std::env::var("T0").ok().and_then(|x| x.parse().ok()).unwrap_or(a.t_main);
    Ok(serde_json::json!({"projet": p, "t0": t0, "t_main": a.t_main, "index_ms": a.index_ms, "banc": std::env::var("BANC").is_ok(), "partie": std::env::var("PARTIE").unwrap_or_default(), "cv": std::env::var("CV").is_ok()}))
}
#[tauri::command]
fn lire(a: State<App>, ids: Vec<String>) -> R<Vec<String>> { ids.iter().map(|i| fs::read_to_string(a.racine.join("docs").join(format!("{i}.json"))).map_err(e)).collect() }
#[tauri::command(async)]
fn ecrire(a: State<App>, id: String, json: String, texte: String) -> R<()> {
    let d = a.racine.join("docs"); let tmp = d.join(format!(".{id}.tmp"));
    let mut f = fs::File::create(&tmp).map_err(e)?; f.write_all(json.as_bytes()).map_err(e)?; f.sync_all().map_err(e)?;
    fs::rename(&tmp, d.join(format!("{id}.json"))).map_err(e)?; fs::File::open(&d).map_err(e)?.sync_all().map_err(e)?;
    a.db.lock().unwrap().execute("UPDATE t SET texte=? WHERE id=?", (texte, id)).map_err(e)?; Ok(())
}
#[tauri::command(async)]
fn chercher(a: State<App>, q: String) -> R<Vec<(String, String)>> {
    let db = a.db.lock().unwrap();
    let mut s = db.prepare_cached("SELECT id, snippet(t,1,'[',']','…',12) FROM t WHERE t MATCH ? ORDER BY rank LIMIT 300").map_err(e)?;
    let r = s.query_map([q], |r| Ok((r.get(0)?, r.get(1)?))).map_err(e)?.collect::<Result<_, _>>().map_err(e)?; Ok(r)
}
fn touche(w: &gtk::Widget, presse: bool, c: char) {
    use gdk::ffi as g;
    unsafe {
        let val = g::gdk_unicode_to_keyval(c as u32);
        let ev = g::gdk_event_new(if presse { g::GDK_KEY_PRESS } else { g::GDK_KEY_RELEASE });
        let k = ev as *mut g::GdkEventKey;
        let win = w.window().unwrap(); let p: *mut g::GdkWindow = win.to_glib_full();
        (*k).window = p; (*k).time = (glib::monotonic_time() / 1000) as u32; (*k).keyval = val;
        let disp = g::gdk_display_get_default(); let (mut keys, mut n) = (std::ptr::null_mut(), 0);
        let found = g::gdk_keymap_get_entries_for_keyval(g::gdk_keymap_get_for_display(disp), val, &mut keys, &mut n);
        if found != 0 && n > 0 && !keys.is_null() { (*k).hardware_keycode = (*keys).keycode as u16; (*k).group = (*keys).group as u8; glib::ffi::g_free(keys as _); }
        g::gdk_event_set_device(ev, g::gdk_seat_get_keyboard(g::gdk_display_get_default_seat(disp)));
        gtk::ffi::gtk_main_do_event(ev); g::gdk_event_free(ev);
    }
}
#[tauri::command]
fn taper(w: WebviewWindow, n: usize) -> R<()> {
    let w2 = w.clone();
    w.with_webview(move |v| {
        let v = v.inner(); v.grab_focus();
        let t: Vec<char> = "le vieux marin regardait la mer sans rien dire et la lumière tombait sur les pierrres du port quand une voix monta de la rue ".chars().cycle().take(n).collect();
        let env = Rc::new(RefCell::new(Vec::new())); let i = Rc::new(RefCell::new(0usize));
        glib::timeout_add_local(Duration::from_millis(83), move || {
            let k = *i.borrow(); if k == t.len() { w2.eval(&format!("finTape({:?})", env.borrow())).unwrap(); return glib::ControlFlow::Break }
            env.borrow_mut().push(ms()); touche(v.upcast_ref(), true, t[k]); touche(v.upcast_ref(), false, t[k]); *i.borrow_mut() += 1; glib::ControlFlow::Continue
        });
    }).map_err(e)
}
#[tauri::command]
fn cliche(w: WebviewWindow, nom: String) -> R<()> {
    w.with_webview(move |v| v.inner().snapshot(webkit2gtk::SnapshotRegion::Visible, webkit2gtk::SnapshotOptions::NONE, None::<&gtk::gio::Cancellable>, move |s| {
        if let Ok(s) = s { let i = cairo::ImageSurface::try_from(s).unwrap(); i.write_to_png(&mut fs::File::create(format!("{}-{nom}.png", std::env::var("SORTIE").unwrap())).unwrap()).unwrap(); }
    })).map_err(e)
}
static DIC: std::sync::OnceLock<spellbook::Dictionary> = std::sync::OnceLock::new();
fn dic() -> &'static spellbook::Dictionary { DIC.get_or_init(|| { let t = Instant::now(); let l = |x| fs::read_to_string(format!("/usr/share/hunspell/fr.{x}")).unwrap();
    let d = spellbook::Dictionary::new(&l("aff"), &l("dic")).unwrap(); eprintln!("dictionnaire {} ms", t.elapsed().as_millis()); d }) }
/// Renvoie les mots inconnus du dictionnaire.
#[tauri::command(async)]
fn verifier(mots: Vec<String>) -> Vec<String> { let d = dic(); mots.into_iter().filter(|m| !d.check(m)).collect() }
#[tauri::command]
fn journal(m: String) { eprintln!("{m}") }
#[tauri::command]
fn fin(app: tauri::AppHandle, json: String) { fs::write(format!("{}.json", std::env::var("SORTIE").unwrap_or("resultat".into())), json).unwrap(); app.exit(0) }

fn main() {
    let t_main = ms(); std::thread::spawn(dic); let racine = PathBuf::from(std::env::args().nth(1).expect("chemin du projet")); let (db, index_ms) = index(&racine);
    tauri::Builder::default().manage(App { racine, db: Mutex::new(db), t_main, index_ms })
        .setup(|app| {
            app.get_webview_window("main").unwrap().with_webview(|v| { let c = v.inner().context().unwrap(); c.set_spell_checking_languages(&["fr_FR"]); c.set_spell_checking_enabled(true);
                eprintln!("affichage={} correcteur={} langues={:?}", gdk::Display::default().unwrap().type_().name(), c.is_spell_checking_enabled(), c.spell_checking_languages()); })?; Ok(())
        })
        .invoke_handler(tauri::generate_handler![ouvrir_projet, lire, ecrire, chercher, taper, cliche, journal, verifier, fin]).run(tauri::generate_context!()).unwrap();
}
