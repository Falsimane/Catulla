//! Sauvegardes espacées dans le temps, copiées sur un autre disque, faites pendant que l'on travaille.
use coeur::{modele::Genre, projet::{Lieux, Projet}, sauvegarde::{
    a_garder,
    copier_ailleurs,
    lister,
    restaurer,
    tourner_en_marche
}};
use serde_json::json;
use std::{fs, path::Path, sync::{atomic::{AtomicBool, Ordering}, Arc}};
const H: i64 = 3_600_000;
fn lieux(d: &Path) -> Lieux { Lieux { cache: d.join("cache"), archives: d.join("archives") } }
fn neuf(d: &Path) -> Projet { Projet::creer(&d.join("P.catulla"), "Marée : basse/haute", lieux(d)).unwrap() }
fn toucher(p: &mut Projet, n: usize) {
    let m = p.manifeste.racines.manuscrit;
    p.creer_document(Genre::Texte, &format!("s{n}"), m, 0).unwrap();
}
#[test] fn un_an_de_travail() {
    // Une sauvegarde par heure, dix heures par jour, pendant un an ; le ménage passe après chacune.
    let mut l: Vec<i64> = vec![];
    let debut = 1_800_000_000_000;
    for jour in 0..365 { for h in 0..10 { l.push(debut + (jour * 24 + 8 + h) * H); l = a_garder(&l, 5); } }
    let fin = *l.iter().max().unwrap();
    let dans = |a: i64, b: i64| l.iter().filter(|t| (fin - **t) / (24 * H) >= a && (fin - **t) / (24 * H) < b).count();
    assert!(dans(0, 1) >= 5, "les dernières heures");
    for j in 1..13 { assert!(dans(j, j + 1) >= 1, "le jour {j} manque") }
    assert!((10..=13).contains(&dans(14, 90)), "{} semaines", dans(14, 90));
    assert!((8..=11).contains(&dans(90, 400)), "{} mois", dans(90, 400));
    assert!(l.len() < 50, "{} archives", l.len());
}
#[test] fn fermer_dix_fois_n_efface_pas_hier() {
    let hier = 1_800_000_000_000;
    let mut l = vec![hier];
    for i in 0..10 { l.push(hier + 24 * H + i * 60_000); l = a_garder(&l, 5); }
    assert!(l.contains(&hier));
    assert_eq!(l.len(), 6);
}
#[test] fn rien_de_neuf_rien_a_sauver() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    assert!(p.sauvegarder(5).unwrap().is_some());
    assert!(p.sauvegarder(5).unwrap().is_none(), "rien n'a changé");
    toucher(&mut p, 1);
    assert!(p.sauvegarder(5).unwrap().is_some());
    let l = lister(&p.dossier_archives());
    fs::remove_file(l.last().unwrap()).unwrap();
    assert!(p.sauvegarder(5).unwrap().is_some(), "la dernière a été effacée à la main : on la refait");
}
#[test] fn horloge_qui_recule() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let a = p.dossier_archives();
    p.sauvegarder(1).unwrap();
    let demain = a.join("9000000000000.zip");
    fs::rename(&lister(&a)[0], &demain).unwrap();
    toucher(&mut p, 1);
    let c = p.sauvegarder(1).unwrap().unwrap();
    assert!(c.exists(), "la sauvegarde neuve n'est pas prise pour la plus vieille");
    assert!(c.file_name() > demain.file_name());
}
#[test] fn sur_un_autre_disque() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (a, cle, id) = (p.dossier_archives(), d.path().join("cle"), p.manifeste.id);
    p.sauvegarder(5).unwrap();
    assert_eq!(copier_ailleurs(&a, &cle, "Marée", id, 5).unwrap_err().code, "ailleurs_absent");
    assert!(!cle.exists(), "rien n'est créé à la place d'une clé débranchée");
    fs::create_dir(&cle).unwrap();
    toucher(&mut p, 1);
    p.sauvegarder(5).unwrap();
    assert_eq!(copier_ailleurs(&a, &cle, "Marée : basse/haute", id, 5).unwrap(), 2, "le retard est rattrapé");
    assert_eq!(copier_ailleurs(&a, &cle, "Renommé", id, 5).unwrap(), 0);
    let l: Vec<_> = fs::read_dir(&cle).unwrap().flatten().map(|e| e.path()).collect();
    assert_eq!(l.len(), 1, "un livre renommé garde son dossier");
    fs::write(l[0].join("à moi.zip"), "x").unwrap();
    for i in 2..12 {
        toucher(&mut p, i);
        p.sauvegarder(2).unwrap();
        copier_ailleurs(&a, &cle, "Marée", id, 2).unwrap();
    }
    assert!(l[0].join("à moi.zip").exists(), "un fichier qui n'est pas de nous ne s'efface pas");
    let la = lister(&l[0]);
    let r = d.path().join("Rendu.catulla");
    restaurer(&la[la.len() - 2], &r).unwrap();
    assert_eq!(Projet::ouvrir(&r, true, lieux(d.path())).unwrap().0.docs.len(), p.docs.len());
}
#[test] fn pendant_que_l_on_ecrit() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    toucher(&mut p, 0);
    let id = *p.docs.iter().find(|x| x.1.titre == "s0").unwrap().0;
    let (racine, a) = (p.racine.clone(), p.dossier_archives());
    let fini = Arc::new(AtomicBool::new(false));
    let f = fini.clone();
    let ecrivain = std::thread::spawn(move || {
        let mut n = 0;
        while !f.load(Ordering::SeqCst) {
            n += 1;
            let c = json!([{
                "type": "paragraphe",
                "attrs": { "style": "corps" },
                "content": [{ "type": "text", "text": format!("mot {n} ").repeat(400) }]
            }]);
            p.enregistrer(id, serde_json::from_value(json!({ "contenu": c })).unwrap()).unwrap();
            if n % 40 == 0 { toucher(&mut p, n) }
        }
        n
    });
    let mut faites = 0;
    for i in 0..12 {
        if let Ok(Some(c)) = tourner_en_marche(&racine, &a, 5) {
            let r = d.path().join(format!("R{i}.catulla"));
            restaurer(&c, &r).unwrap();
            let (q, x) = Projet::ouvrir(&r, true, lieux(d.path())).unwrap();
            assert!(x.manquants.is_empty() && x.illisibles.is_empty());
            assert!(q.docs.contains_key(&id));
            faites += 1
        }
    }
    fini.store(true, Ordering::SeqCst);
    assert!(ecrivain.join().unwrap() > 10);
    assert!(faites > 3, "{faites} sauvegardes faites pendant la frappe");
}
/// Une sauvegarde refusée parce que le classeur bougeait n'efface aucune des anciennes.
#[test] fn une_sauvegarde_refusee_n_efface_rien() {
    let d = tempfile::tempdir().unwrap();
    let mut p = Projet::creer(&d.path().join("P.catulla"), "Essai", lieux(d.path())).unwrap();
    let (m, a) = (p.manifeste.racines.manuscrit, d.path().join("ar"));
    for n in 0..60 { p.creer_document(Genre::Texte, &"mot ".repeat(500), m, n).unwrap(); }
    std::fs::create_dir_all(&a).unwrap();
    for n in 0..3 { toucher(&mut p, n); coeur::sauvegarde::tourner(&p.racine, &a, 3).unwrap(); }
    let avant = coeur::sauvegarde::lister(&a);
    let (fini, f) = (Arc::new(AtomicBool::new(false)), p.racine.join("projet.json"));
    let (g, brut) = (fini.clone(), std::fs::read(&f).unwrap());
    let h = std::thread::spawn(move || {
        let mut n = 0;
        while !g.load(Ordering::SeqCst) {
            n += 1;
            let t = f.with_extension("essai");
            std::fs::write(&t, [brut.clone(), vec![b' '; n]].concat()).unwrap();
            std::fs::rename(&t, &f).unwrap();
            std::thread::sleep(std::time::Duration::from_micros(300));
        }
    });
    for _ in 0..3 { assert!(tourner_en_marche(&p.racine, &a, 3).is_err()); }
    fini.store(true, Ordering::SeqCst);
    h.join().unwrap();
    assert_eq!(coeur::sauvegarde::lister(&a), avant);
    assert!(tourner_en_marche(&p.racine, &a, 3).unwrap().is_some());
    assert_eq!(coeur::sauvegarde::lister(&a).len(), 3);
}
