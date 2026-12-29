use coeur::{atomique, erreur::Erreur, migration, modele::*, projet::*, sauvegarde};
use serde_json::{json, Map, Value};
use std::{fs, io::{BufRead, BufReader}, path::{Path, PathBuf}, process::{Command, Stdio}, time::Duration};
use tempfile::TempDir;
struct Banc { _t: TempDir, p: PathBuf, l: Lieux }
fn banc() -> Banc {
    let t = tempfile::tempdir().unwrap();
    let b = t.path().to_path_buf();
    Banc { p: b.join("Roman.catulla"), l: Lieux { cache: b.join("cache"), archives: b.join("archives") }, _t: t }
}
fn champ(k: &str, v: Value) -> Map<String, Value> { let mut m = Map::new(); m.insert(k.into(), v); m }
fn para(t: &str) -> Value {
    json!([{"type":"paragraphe","attrs":{"style":"corps"},"content":[{"type":"text","text":t}]}])
}
fn creer(b: &Banc) -> Projet { Projet::creer(&b.p, "Roman", b.l.clone()).unwrap() }
fn ouvrir(b: &Banc) -> (Projet, Rapport) { Projet::ouvrir(&b.p, false, b.l.clone()).unwrap() }
fn code<T>(r: Result<T, Erreur>) -> &'static str { match r { Err(e) => e.code, Ok(_) => "ok" } }
fn chemin(b: &Banc, id: uuid::Uuid) -> PathBuf { b.p.join("documents").join(format!("{id}.json")) }

#[test] fn projet_neuf_a_ses_racines() {
    let b = banc(); drop(creer(&b)); let (p, r) = ouvrir(&b);
    assert_eq!(
        p.manifeste.arbre.iter().map(|n| p.docs[&n.id].titre.as_str()).collect::<Vec<_>>(),
        ["Manuscrit", "Recherche", "Modèles", "Corbeille"]
    );
    assert!(!r.migre && r.illisibles.is_empty() && r.recuperes.is_empty() && r.manquants.is_empty());
    assert_eq!(code(Projet::creer(&b.p, "x", b.l.clone())), "existe_deja");
}
#[test] fn aller_retour_et_champs_inconnus() {
    let b = banc(); let mut p = creer(&b); let m = p.manifeste.racines.manuscrit;
    let d = p.creer_document(Genre::Texte, "Scène 1", m, 0).unwrap();
    let mut c = champ("contenu", para("Il pleut."));
    c.insert("futur".into(), json!({"a": 1}));
    c.insert("id".into(), json!("triche"));
    p.enregistrer(d.id, c).unwrap(); drop(p); let (mut p, _) = ouvrir(&b);
    assert_eq!(p.docs[&d.id].texte(), "Il pleut.\n");
    p.enregistrer(d.id, champ("titre", json!("Autre"))).unwrap(); drop(p);
    let (p, _) = ouvrir(&b);
    assert_eq!(p.docs[&d.id].autres["futur"]["a"], 1);
    assert_eq!(p.docs[&d.id].titre, "Autre");
}
#[test] fn arbre_invalide_refuse() {
    let b = banc();
    let mut p = creer(&b);
    let m = p.manifeste.racines.manuscrit;
    p.creer_document(Genre::Texte, "a", m, 0).unwrap();
    let bon = p.manifeste.arbre.clone();
    let mut sans = bon.clone(); sans[0].enfants.clear(); assert_eq!(code(p.enregistrer_arbre(sans)), "arbre_invalide");
    let mut double = bon.clone();
    let x = double[0].enfants[0].clone();
    double[1].enfants.push(x);
    assert_eq!(code(p.enregistrer_arbre(double)), "arbre_invalide");
    let mut racines = bon.clone(); racines.swap(0, 1); assert_eq!(code(p.enregistrer_arbre(racines)), "arbre_invalide");
    let mut deplace = bon;
    let x = deplace[0].enfants.remove(0);
    deplace[1].enfants.push(x);
    p.enregistrer_arbre(deplace.clone()).unwrap();
    drop(p); assert_eq!(ouvrir(&b).0.manifeste.arbre, deplace);
}
#[test] fn verrou() {
    let b = banc(); let p = creer(&b);
    assert_eq!(code(Projet::ouvrir(&b.p, false, b.l.clone())), "deja_ouvert");
    let (mut lec, _) = Projet::ouvrir(&b.p, true, b.l.clone()).unwrap(); let m = lec.manifeste.racines.manuscrit;
    assert_eq!(code(lec.enregistrer(m, champ("titre", json!("x")))), "lecture_seule");
    assert_eq!(code(lec.creer_document(Genre::Texte, "x", m, 0)), "lecture_seule");
    drop(p); assert!(b.p.join(".verrou").exists()); ouvrir(&b); // fichier de verrou abandonné : sans effet
}
#[test] fn conflit_externe_garde_les_deux() {
    let b = banc();
    let mut p = creer(&b);
    let m = p.manifeste.racines.manuscrit;
    let d = p.creer_document(Genre::Texte, "s", m, 0).unwrap();
    let mut x = p.docs[&d.id].clone();
    x.contenu = para("externe").as_array().unwrap().clone();
    fs::write(chemin(&b, d.id), serde_json::to_vec(&x).unwrap()).unwrap();
    let r = p.enregistrer(d.id, champ("contenu", para("interne"))).unwrap();
    assert_eq!(p.instantane(d.id, r.conflit.expect("conflit signalé")).unwrap().document.texte(), "externe\n");
    assert_eq!(p.docs[&d.id].texte(), "interne\n");
    assert!(p.enregistrer(d.id, champ("titre", json!("t"))).unwrap().conflit.is_none());
    fs::write(chemin(&b, d.id), serde_json::to_vec(&x).unwrap()).unwrap();
    assert_eq!(p.relire_externes("garde").unwrap(), [d.id]);
    assert_eq!(p.docs[&d.id].texte(), "externe\n");
    assert_eq!(p.chercher("externe", &Default::default()).unwrap().len(), 1);
}
#[test] fn index_supprime_ou_abime() {
    let b = banc(); let mut p = creer(&b); let m = p.manifeste.racines.manuscrit;
    for i in 0..30 {
        let d = p.creer_document(Genre::Texte, &format!("S{i}"), m, i).unwrap();
        p.enregistrer(d.id, champ("contenu", para(&format!("L’été, la forêt numéro{i} brûle")))).unwrap();
    }
    let tri = |p: &Projet,
    q: &str| {
        let mut v: Vec<_> = p.chercher(q, &Default::default())
            .unwrap()
            .into_iter()
            .map(|t| (t.id, t.extrait))
            .collect();
        v.sort();
        v
    };
    let avant = tri(&p, "foret");
    assert_eq!(avant.len(), 30);
    assert_eq!(p.chercher("foret", &coeur::index::Options { accents: true, ..Default::default() }).unwrap().len(), 0);
    assert_eq!(p.chercher("forêt", &coeur::index::Options { accents: true, ..Default::default() }).unwrap().len(), 30);
    assert_eq!(p.chercher("\"la forêt numéro7\"", &Default::default()).unwrap().len(), 1);
    assert!(p.chercher("* \" AND (", &Default::default()).unwrap().is_empty());
    drop(p);
    let f = b.l.cache.read_dir()
        .unwrap()
        .flatten()
        .map(|e| e.path())
        .find(|p| p.extension().unwrap() == "sqlite")
        .unwrap();
    fs::remove_file(&f).unwrap();
    let (p, r) = ouvrir(&b);
    assert!(r.index_reconstruit);
    assert_eq!(tri(&p, "foret"), avant);
    drop(p);
    fs::write(&f, b"n'importe quoi, pas une base").unwrap();
    let (p, r) = ouvrir(&b);
    assert!(r.index_reconstruit);
    assert_eq!(tri(&p, "foret"), avant);
}
#[test] fn document_illisible_manquant_ou_oublie() {
    let b = banc(); let mut p = creer(&b); let m = p.manifeste.racines.manuscrit;
    let v: Vec<_> = (0..3).map(|i| p.creer_document(Genre::Texte, &format!("S{i}"), m, i).unwrap().id).collect();
    p.enregistrer(v[0], champ("contenu", para("sauvé par l'instantané"))).unwrap();
    p.prendre_instantane(v[0], "i").unwrap();
    drop(p);
    fs::write(chemin(&b, v[0]), b"{ coupe").unwrap(); fs::remove_file(chemin(&b, v[1])).unwrap();
    let o = Document::nouveau(Genre::Texte, "oublié");
    fs::write(chemin(&b, o.id), serde_json::to_vec(&o).unwrap()).unwrap();
    let (p, r) = ouvrir(&b); assert_eq!((r.illisibles, r.manquants, r.recuperes), (vec![v[0]], vec![v[1]], vec![o.id]));
    assert_eq!(p.docs[&v[0]].texte(), "sauvé par l'instantané\n");
    assert_eq!(fs::read_dir(b.p.join("conflits")).unwrap().count(), 1);
    assert_eq!(p.manifeste.arbre[1].enfants[0].id, o.id);
}
#[test] fn instantanes() {
    let b = banc();
    let mut p = creer(&b);
    let m = p.manifeste.racines.manuscrit;
    let d = p.creer_document(Genre::Texte, "s", m, 0).unwrap().id;
    p.enregistrer(d, champ("contenu", para("un"))).unwrap();
    let i = p.prendre_instantane(d, "premier").unwrap();
    p.enregistrer(d, champ("contenu", para("deux"))).unwrap();
    p.renommer_instantane(d, i, "Avant coupe").unwrap();
    assert_eq!(p.instantanes(d).unwrap()[0].titre, "Avant coupe");
    assert_eq!(p.avec_instantanes(), [d]);
    assert_eq!(p.restaurer_instantane(d, i, "avant").unwrap().texte(), "un\n");
    let l = p.instantanes(d).unwrap();
    let a = l.iter().find(|x| x.titre == "avant").unwrap();
    assert_eq!(p.instantane(d, a.id).unwrap().document.texte(), "deux\n");
    p.supprimer_instantane(d, i).unwrap(); assert_eq!(p.instantanes(d).unwrap().len(), 1);
}
#[test] fn corbeille_videe() {
    let b = banc();
    let mut p = creer(&b);
    let c = p.manifeste.racines.corbeille;
    let d = p.creer_document(Genre::Texte, "s", c, 0).unwrap().id;
    p.prendre_instantane(d, "").unwrap();
    assert_eq!(p.vider_corbeille().unwrap(), [d]);
    assert!(!chemin(&b, d).exists());
    assert!(p.doc(d).is_err());
    drop(p);
    assert!(ouvrir(&b).1.manquants.is_empty());
}
#[test] fn sauvegardes_tournantes_et_restauration() {
    let b = banc();
    let mut p = creer(&b);
    let m = p.manifeste.racines.manuscrit;
    let d = p.creer_document(Genre::Texte, "s", m, 0).unwrap().id;
    for i in 0..6 { p.enregistrer(d, champ("titre", json!(format!("v{i}")))).unwrap(); p.sauvegarder(5).unwrap(); }
    let l = sauvegarde::lister(&p.dossier_archives()); assert_eq!(l.len(), 5);
    for (i, a) in l.iter().enumerate() {
        let c = b.p.with_file_name(format!("R{i}"));
        sauvegarde::restaurer(a, &c).unwrap();
        let (q, _) = Projet::ouvrir(&c, true, b.l.clone()).unwrap();
        assert_eq!(q.docs[&d].titre, format!("v{}", i + 1));
    }
    assert_eq!(code(sauvegarde::restaurer(&l[0], &b.p)), "existe_deja");
}
#[test] fn projet_deplace() {
    let b = banc();
    drop(creer(&b));
    let c = b.p.with_file_name("Ailleurs");
    fs::rename(&b.p, &c).unwrap();
    Projet::ouvrir(&c, false, b.l.clone()).unwrap();
}
#[test] fn migration_du_prototype() {
    let b = banc();
    fs::create_dir_all(b.p.join("docs")).unwrap();
    let ids: Vec<_> = (0..3).map(|_| uuid::Uuid::new_v4()).collect();
    for (i, id) in ids.iter().enumerate() {
        fs::write(b.p.join(format!("docs/{id}.json")), json!({
            "version":1,
            "content":[{
                "type":"paragraph",
                "attrs":{"style":"corps"},
                "content":[{"type":"text","marks":[{"type":"em"}],"text":format!("texte {i}")}]
            }]
        }).to_string()).unwrap();
    }
    let docs: Vec<_> = ids.iter().enumerate().map(|(i, id)| json!({
        "id":id,
        "titre":format!("S{i}"),
        "parent":if i<2 {"C1"} else {"C2"},"synopsis":"syn"
    })).collect();
    fs::write(b.p.join("projet.json"), json!({"version":1,"titre":"Vieux","docs":docs}).to_string()).unwrap();
    let (p, r) = ouvrir(&b);
    assert!(r.migre);
    assert_eq!(p.manifeste.titre, "Vieux");
    assert_eq!(p.manifeste.arbre[0].enfants.iter().map(|c| c.enfants.len()).collect::<Vec<_>>(), [2, 1]);
    assert_eq!(p.docs[&ids[2]].texte(), "texte 2\n");
    assert_eq!(p.docs[&ids[2]].synopsis, "syn");
    assert_eq!(p.docs[&ids[0]].contenu[0]["content"][0]["marks"][0]["type"], "italique");
    assert_eq!(sauvegarde::lister(&b.l.archives).len(), 1); drop(p); assert!(!ouvrir(&b).1.migre);
    let mut m: Value = serde_json::from_slice(&fs::read(b.p.join("projet.json")).unwrap()).unwrap();
    m["format"] = json!(99);
    assert_eq!(migration::format_de(&m).unwrap(), 99);
    fs::write(b.p.join("projet.json"), m.to_string()).unwrap();
    assert_eq!(code(Projet::ouvrir(&b.p, false, b.l.clone())), "format_trop_recent");
}
/// 200 arrêts brutaux à des instants variés : le document est toujours une version complète.
/// Chaque texte du classeur a son fichier, et chaque fichier une seule place dans le classeur.
fn accordes(p: &Projet, tour: u64) {
    fn va(a: &[Noeud], l: &mut Vec<uuid::Uuid>) { for n in a { l.push(n.id); va(&n.enfants, l) } }
    let (mut l, mut f) = (vec![], p.docs.keys().copied().collect::<Vec<_>>());
    va(&p.manifeste.arbre, &mut l);
    l.sort();
    f.sort();
    assert_eq!(l, f, "tour {tour}");
}
#[test] fn kill_9_pendant_la_sauvegarde() {
    let b = banc();
    let mut p = creer(&b);
    let m = p.manifeste.racines.manuscrit;
    let d = p.creer_document(Genre::Texte, "version", m, 0).unwrap().id;
    drop(p);
    let mut versions = std::collections::HashSet::new(); let mut plage = 40_000;
    for i in 0..200u64 {
        // Disque chargé : si les écritures n'aboutissent pas, on laisse plus de temps avant de tuer.
        if i % 10 == 9 && versions.len() < 3 { plage = (plage * 2).min(640_000) }
        let mut e = Command::new(env!("CARGO_BIN_EXE_marteau")).args([&b.p, &b.l.cache])
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let mut l = String::new();
        BufReader::new(e.stdout.take().unwrap()).read_line(&mut l).unwrap();
        assert_eq!(l, "pret\n");
        std::thread::sleep(Duration::from_micros(500 + (i * 7919) % plage)); e.kill().unwrap(); e.wait().unwrap();
        let (p, r) = ouvrir(&b); assert!(r.illisibles.is_empty() && r.manquants.is_empty(), "tour {i} : {r:?}");
        accordes(&p, i);
        let x = &p.docs[&d]; if x.contenu.is_empty() { continue }
        let attendu = format!("{} ", x.titre).repeat(20);
        assert_eq!(x.contenu.len(), 300);
        assert!(x.contenu.iter().all(|c| c["content"][0]["text"] == attendu.as_str()), "mélange au tour {i}");
        versions.insert(x.titre.clone());
    }
    assert!(versions.len() > 5, "les arrêts doivent tomber pendant les écritures : {versions:?}");
}
/// Vrai volume saturé : tmpfs de 1 Mio dans un espace de noms sans privilège.
#[test] fn disque_plein() {
    if std::env::var("CATULLA_TMPFS").is_err() {
        // User namespaces parfois interdits (CI, noyaux récents) : ignorer plutôt qu'échouer.
        if !Command::new("unshare").args(["-rm", "true"]).status().map(|s| s.success()).unwrap_or(false) {
            eprintln!("disque_plein ignoré : unshare -rm indisponible sur cette machine");
            return;
        }
        let t = tempfile::tempdir().unwrap();
        let s = format!(
            "mount -t tmpfs -o size=1m tmpfs {0} && CATULLA_TMPFS={0} exec {1} --exact disque_plein",
            t.path().display(),
            std::env::current_exe().unwrap().display()
        );
        assert!(Command::new("unshare").args(["-rm", "sh", "-c", &s]).status().unwrap().success()); return
    }
    let v = PathBuf::from(std::env::var("CATULLA_TMPFS").unwrap());
    let cache = tempfile::tempdir().unwrap();
    let l = Lieux { cache: cache.path().into(), archives: cache.path().into() };
    let c = v.join("P");
    let mut p = Projet::creer(&c, "P", l.clone()).unwrap();
    let m = p.manifeste.racines.manuscrit;
    let d = p.creer_document(Genre::Texte, "s", m, 0).unwrap().id;
    p.enregistrer(d, champ("contenu", para("sûr"))).unwrap();
    let n = 1 << 20;
    let _ = fs::write(v.join("bourrage"), vec![0u8; n]);
    assert_eq!(code(p.enregistrer(d, champ("contenu", para(&"long ".repeat(5000))))), "disque_plein");
    assert_eq!(code(p.creer_document(Genre::Texte, "n", m, 0)), "disque_plein");
    assert_eq!(p.docs[&d].texte(), "sûr\n"); assert_eq!(p.manifeste.arbre[0].enfants.len(), 1);
    assert!(!fs::read_dir(c.join("documents")).unwrap()
            .flatten()
            .any(|e| e.file_name().to_string_lossy().ends_with(atomique::SUFFIXE)));
    fs::remove_file(v.join("bourrage")).unwrap(); p.enregistrer(d, champ("contenu", para("après"))).unwrap(); drop(p);
    let (p, r) = Projet::ouvrir(&c, false, l).unwrap();
    assert_eq!(p.docs[&d].texte(), "après\n");
    assert!(r.recuperes.is_empty());
    let _: &Path = &c;
}
#[test] fn orthographe() {
    let o = coeur::ortho::Ortho::charger(&[Path::new("/usr/share/hunspell")], ["Zorglub".to_string()].into()).unwrap();
    for m in [
        "l’arbre",
        "aujourd’hui",
        "dit-il",
        "va-t-on",
        "Zorglub",
        "l’Zorglub",
        "qu’elle",
        "arc-en-ciel",
        "Été",
        "cœur",
        "peut-être",
        "3e"
    ] {
        assert!(o.juste(m), "{m}")
    }
    for m in ["pierrres", "l’arbbre", "dit-ill", "zzz’arbre"] { assert!(!o.juste(m), "{m}") }
    assert!(o.suggerer("pierrres").contains(&"pierres".into()));
    assert!(o.suggerer("l’arbbre").contains(&"l’arbre".into()));
}
#[test] fn mot_appris_garde() {
    let b = banc();
    let p = creer(&b);
    p.apprendre("Zorglub").unwrap();
    drop(p);
    assert!(ouvrir(&b).0.dictionnaire().contains("Zorglub"));
}
