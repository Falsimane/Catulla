//! Lecture à voix haute, devant un faux service de parole : aucun son ne sort d'un essai.
use coeur::voix::{Timbre, Voix};
use std::{
    io::{BufRead, BufReader, Write},
    os::unix::net::UnixListener,
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant}
};
/// Un seul essai pour toute la conversation : la prise se désigne par une variable du programme.
#[test] fn une_conversation_entiere() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("parole.sock");
    std::env::set_var("SPEECHD_ADDRESS", "inet_socket:exemple.org:6560");
    assert_eq!(Voix::ouvrir().err().unwrap().code, "voix_absente", "jamais le réseau");
    std::env::set_var("SPEECHD_ADDRESS", format!("unix_socket:{}", c.display()));
    assert_eq!(Voix::ouvrir().err().unwrap().code, "voix_absente");
    let dits: Arc<Mutex<Vec<String>>> = Default::default();
    let (e, l) = (dits.clone(), UnixListener::bind(&c).unwrap());
    thread::spawn(move || for s in l.incoming() {
        let s = s.unwrap(); let e = e.clone();
        thread::spawn(move || {
            let mut w = s.try_clone().unwrap(); let mut r = BufReader::new(s); let mut id = 40;
            let mut texte: Option<String> = None; let mut lit = String::new();
            loop {
                lit.clear(); if r.read_line(&mut lit).unwrap_or(0) == 0 { return }
                assert!(lit.ends_with("\r\n"), "{lit:?}");
                let x = lit.trim_end().to_string();
                if let Some(t) = texte.take() {
                    if x != "." { texte = Some(t + &x); continue }
                    id += 1; e.lock().unwrap().push(format!("DIT {t}"));
                    write!(w, "225-{id}\r\n225 OK MESSAGE QUEUED\r\n701-{id}\r\n701-1\r\n701 BEGIN\r\n").unwrap();
                    if t.contains("meurs") { return }
                    // « longue » attend qu'on la fasse taire ; les autres finissent seules, après la nouvelle d'une phrase ancienne.
                    if !t.contains("longue") {
                        write!(w, "702-7\r\n702-1\r\n702 END\r\n702-{id}\r\n702-1\r\n702 END\r\n").unwrap()
                    }
                    continue
                }
                e.lock().unwrap().push(x.clone());
                match x.as_str() {
                    "SPEAK" => { texte = Some(String::new()); write!(w, "230 OK RECEIVING DATA\r\n").unwrap() }
                    "CANCEL SELF" => write!(w, "210 OK CANCELED\r\n703-{id}\r\n703-1\r\n703 CANCELED\r\n").unwrap(),
                    "LIST SYNTHESIS_VOICES" => write!(
                        w,
                        "249-Denise\tfr\tnone\r\n249-Paul\tfr-FR\tnone\r\n249-Ann\ten\tnone\r\n249 OK VOICE LIST SENT\r\n"
                    ).unwrap(),
                    v if v.starts_with("SET SELF SYNTHESIS_VOICE Inconnue") => write!(w, "409 ERR COULDNT SET VOICE\r\n").unwrap(),
                    _ => write!(w, "208 OK\r\n").unwrap()
                }
            }
        });
    });
    let mut v = Voix::ouvrir().unwrap();
    assert_eq!(v.timbres("fr").unwrap(), [Timbre { nom: "Denise".into(), langue: "fr".into() }, Timbre {
        nom: "Paul".into(),
        langue: "fr-fr".into()
    }]);
    assert_eq!(v.timbres("").unwrap().len(), 3);
    v.regler("fr", 400, "Inconnue").unwrap();
    v.regler("fr\r\nQUIT", 10, "Denise\r\nQUIT").unwrap();
    assert!(v.dire("Bonjour.\nTout va bien ?").unwrap());
    assert!(v.dire(".").unwrap() && v.dire("… —").unwrap(), "rien à dire n'est pas une erreur");
    assert!(v.dire(". commence par un point 1").unwrap());
    let l = dits.lock().unwrap().clone();
    assert!(l.contains(&"SET SELF RATE 100".to_string()) && !l.iter().any(|x| x.starts_with("QUIT")), "{l:?}");
    assert!(
        l.contains(&"DIT Bonjour. Tout va bien ?".to_string()) && l.contains(
            &"DIT .. commence par un point 1".to_string()
        ),
        "{l:?}"
    );
    let mut s = v.silence().unwrap(); let t = Instant::now();
    thread::spawn(move || { thread::sleep(Duration::from_millis(150)); s.taire().unwrap() });
    assert!(!v.dire("Une phrase très longue").unwrap());
    assert!(t.elapsed() < Duration::from_secs(3));
    assert!(v.dire("Encore une.").unwrap(), "la voix reprend après un silence");
    assert_eq!(v.dire("Je meurs").unwrap_err().code, "voix_perdue");
}
