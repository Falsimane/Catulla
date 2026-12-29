//! Phase 1b : dossiers libres, conversion 1→2, opérations annulables, recherche par portée, réglages.
use coeur::{index::Options, modele::*, operations::*, projet::*};
use serde_json::{json, Map, Value};
use std::{collections::HashSet, fs, path::PathBuf};
use uuid::Uuid;
struct Banc { _t: tempfile::TempDir, p: PathBuf, l: Lieux }
fn banc() -> Banc {
    let t = tempfile::tempdir().unwrap();
    let b = t.path().to_path_buf();
    Banc { p: b.join("Roman.catulla"), l: Lieux { cache: b.join("cache"), archives: b.join("archives") }, _t: t }
}
fn o(v: Value) -> Map<String, Value> { v.as_object().unwrap().clone() }
fn para(t: &str) -> Value {
    json!([{"type":"paragraphe","attrs":{"style":"corps"},"content":[{"type":"text","text":t}]}])
}
fn arbre(p: &Projet) -> Value { serde_json::to_value(&p.manifeste.arbre).unwrap() }
fn rouvrir(b: &Banc, p: Projet) -> Projet {
    drop(p);
    let (p, r) = Projet::ouvrir(&b.p, false, b.l.clone()).unwrap();
    assert!(r.recuperes.is_empty() && r.manquants.is_empty() && r.illisibles.is_empty(), "{r:?}");
    p
}
fn etat(p: &Projet) -> Value {
    let mut v: Vec<Value> = p.docs.values().map(|d| {
        let mut x = serde_json::to_value(d).unwrap();
        x.as_object_mut().unwrap().remove("modifie");
        x
    }).collect();
    v.sort_by_key(|x| x["id"].to_string());
    json!([v, arbre(p)])
}
#[test] fn dossier_libre_au_premier_niveau() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let r = p.manifeste.racines.clone();
    let id = Uuid::new_v4();
    let mut a = p.manifeste.arbre.clone(); a.insert(1, Noeud::feuille(id));
    p.operer(Operation {
        nom: "creer".into(),
        arbre: Some(a.clone()),
        nouveaux: vec![Nouveau {
            id,
            copie_de: None,
            champs: o(json!({"genre":"dossier","titre":"Structure","icone":"engrenage"}))
        }],
        ..Default::default()
    }).unwrap();
    let mut p = rouvrir(&b, p);
    assert_eq!(p.manifeste.arbre[1].id, id);
    assert_eq!(p.docs[&id].icone.as_deref(), Some("engrenage"));
    let refus = |p: &mut Projet, a| p.enregistrer_arbre(a).unwrap_err().code;
    let mut x = a.clone();
    x.swap(0, 2);
    assert_eq!(refus(&mut p, x), "arbre_invalide", "les racines gardent leur ordre");
    let mut x = a.clone();
    let m = x.remove(0);
    x[0].enfants.push(m);
    assert_eq!(refus(&mut p, x), "arbre_invalide", "une racine ne descend pas");
    let mut x = a.clone(); x.remove(1); assert_eq!(refus(&mut p, x), "arbre_invalide", "rien ne disparaît");
    // À la corbeille avec retour au premier niveau noté, puis relu.
    let mut x = a.clone();
    let mut n = x.remove(1);
    n.origine = Some(Origine { parent: String::new(), rang: 1 });
    trouver(&mut x, r.corbeille).unwrap().enfants.push(n);
    p.enregistrer_arbre(x).unwrap();
    let p = rouvrir(&b, p); assert_eq!(p.manifeste.arbre[3].enfants[0].origine.as_ref().unwrap().parent, "");
}
#[test] fn conversion_du_format_1() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "Ancien", b.l.clone()).unwrap();
    let m = p.manifeste.racines.manuscrit;
    let l: Vec<Uuid> = (0..3).map(|i| p.creer_document(Genre::Texte, &format!("s{i}"), m, i).unwrap().id).collect();
    for i in &l { p.enregistrer(*i, o(json!({"contenu": para("Texte ancien")}))).unwrap(); }
    p.prendre_instantane(l[0], "v1").unwrap();
    drop(p);
    // Remise au format 1, tel qu'écrit par la version 0.1.0.
    let f = b.p.join("projet.json");
    let mut v: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    v["format"] = 1.into();
    v["reglages"]["statuts"] = json!(["À faire", "Terminé"]);
    v["reglages"].as_object_mut().unwrap().remove("motsCles");
    fs::write(&f, v.to_string()).unwrap();
    for (i, (st, ob)) in [
        (json!("Terminé"), json!(1200)),
        (json!("Inconnu"), json!(null)),
        (json!(null), json!(null))
    ].into_iter().enumerate() {
        let c = b.p.join(format!("documents/{}.json", l[i]));
        let mut d: Value = serde_json::from_slice(&fs::read(&c).unwrap()).unwrap();
        d["version"] = 1.into();
        d["statut"] = st;
        d["objectif"] = ob;
        d["champInconnu"] = 7.into();
        fs::write(&c, d.to_string()).unwrap();
    }
    assert_eq!(Projet::ouvrir(&b.p, true, b.l.clone()).err().unwrap().code, "migration_requise");
    let sain: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    assert_eq!(sain["format"], 1, "la lecture seule ne convertit rien");
    let (p, r) = Projet::ouvrir(&b.p, false, b.l.clone()).unwrap();
    assert!(r.migre && r.recuperes.is_empty() && r.manquants.is_empty());
    let noms = coeur::echange::noms_reglages(&p);
    let st = |i: usize| p.docs[&l[i]].statut.clone().map(|s| noms[&s].clone());
    assert_eq!([st(0), st(1), st(2)], [Some("Terminé".into()), Some("Inconnu".into()), None]);
    assert_eq!(p.docs[&l[0]].objectif, Some(json!({"min": 1200})));
    for i in &l { assert_eq!(p.docs[i].texte(), "Texte ancien\n"); assert_eq!(p.docs[i].autres["champInconnu"], 7) }
    assert_eq!(p.instantanes(l[0]).unwrap().len(), 1);
    // L'archive d'avant conversion se restaure et contient bien l'ancien format.
    let z = fs::read_dir(&b.l.archives).unwrap()
        .flatten()
        .find(|e| e.file_name().to_string_lossy().contains("-v1"))
        .unwrap()
        .path();
    let c = b.p.with_file_name("Avant");
    coeur::sauvegarde::restaurer(&z, &c).unwrap();
    let v: Value = serde_json::from_slice(&fs::read(c.join("projet.json")).unwrap()).unwrap();
    assert_eq!(v["format"], 1);
    // Reprise après coupure : documents déjà convertis, manifeste encore ancien.
    drop(p);
    let conv = fs::read(b.p.join(format!("documents/{}.json", l[0]))).unwrap();
    fs::write(c.join(format!("documents/{}.json", l[0])), conv).unwrap();
    let (p, _) = Projet::ouvrir(&c, false, b.l.clone()).unwrap();
    assert_eq!(coeur::echange::noms_reglages(&p)[p.docs[&l[0]].statut.as_ref().unwrap()], "Terminé");
    assert_eq!(p.manifeste.reglages["statuts"].as_array().unwrap().len(), 3);
}
fn trois(p: &mut Projet) -> Vec<Uuid> {
    let m = p.manifeste.racines.manuscrit;
    (0..3).map(|i| {
        let d = p.creer_document(Genre::Texte, &format!("s{i}"), m, i).unwrap().id;
        p.enregistrer(d, o(json!({"contenu": para(&format!("mot{i}")), "synopsis": format!("syn{i}")}))).unwrap();
        p.prendre_instantane(d, "i").unwrap();
        d
    }).collect()
}
fn fusion(p: &Projet, l: &[Uuid]) -> Operation {
    let mut a = p.manifeste.arbre.clone(); let c = p.manifeste.racines.corbeille;
    for x in &l[1..] {
        a[0].enfants.retain(|n| n.id != *x);
        let mut n = Noeud::feuille(*x);
        n.origine = Some(Origine { parent: p.manifeste.racines.manuscrit.to_string(), rang: 1 });
        trouver(&mut a, c).unwrap().enfants.push(n)
    }
    let contenu: Vec<Value> = l.iter().flat_map(|i| p.docs[i].contenu.clone()).collect();
    Operation {
        nom: "fusionner".into(),
        arbre: Some(a),
        modifs: vec![Modif { id: l[0], champs: o(json!({"contenu": contenu, "synopsis": "réuni"})) }],
        instantanes: l[1..].iter().map(|x| (*x, l[0])).collect(),
        ..Default::default()
    }
}
#[test] fn fusion_scission_annulees_retablies() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let l = trois(&mut p);
    let avant = etat(&p);
    let f = fusion(&p, &l);
    p.operer(f).unwrap();
    let apres = etat(&p);
    assert_eq!(p.docs[&l[0]].texte(), "mot0\nmot1\nmot2\n");
    assert_eq!(p.instantanes(l[0]).unwrap().len(), 3);
    p.annuler("garde").unwrap().unwrap();
    assert_eq!(etat(&p), avant);
    assert_eq!(p.instantanes(l[0]).unwrap().len(), 1);
    p.retablir("garde").unwrap().unwrap();
    assert_eq!(etat(&p), apres);
    assert_eq!(p.instantanes(l[0]).unwrap().len(), 3);
    p.annuler("garde").unwrap();
    // Scission : le nouveau hérite des métadonnées ; synopsis et instantanés restent au premier.
    let n = Uuid::new_v4();
    let mut a = p.manifeste.arbre.clone();
    a[0].enfants.insert(1, Noeud::feuille(n));
    p.enregistrer(l[0], o(json!({"statut": "st-1", "motsCles": ["k"]}))).unwrap();
    let avant = etat(&p);
    p.operer(Operation {
        nom: "scinder".into(),
        arbre: Some(a),
        nouveaux: vec![Nouveau {
            id: n,
            copie_de: Some(l[0]),
            champs: o(json!({"contenu": para("fin"), "titre": "", "synopsis": "", "notes": []}))
        }],
        modifs: vec![Modif { id: l[0], champs: o(json!({"contenu": para("début")})) }],
        ..Default::default()
    }).unwrap();
    assert_eq!(
        (
            p.docs[&n].statut.as_deref(),
            p.docs[&n].mots_cles.len(),
            p.docs[&n].synopsis.as_str(),
            p.instantanes(n).unwrap().len()
        ),
        (Some("st-1"), 1, "", 0)
    );
    let e = p.annuler("garde").unwrap().unwrap();
    assert_eq!(e.retires, [n]);
    assert_eq!(etat(&p), avant);
    assert!(!b.p.join(format!("documents/{n}.json")).exists());
    rouvrir(&b, p);
}
#[test] fn annuler_ne_perd_rien_de_ce_qui_suit() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let l = trois(&mut p);
    let n = Uuid::new_v4();
    let mut a = p.manifeste.arbre.clone();
    a[0].enfants.insert(1, Noeud::feuille(n));
    p.operer(Operation {
        nom: "scinder".into(),
        arbre: Some(a),
        nouveaux: vec![Nouveau { id: n, copie_de: Some(l[0]), champs: o(json!({"contenu": para("fin")})) }],
        modifs: vec![Modif { id: l[0], champs: o(json!({"contenu": para("début")})) }],
        ..Default::default()
    }).unwrap();
    p.enregistrer(n, o(json!({"contenu": para("fin, puis une phrase neuve")}))).unwrap();
    p.enregistrer(l[0], o(json!({"contenu": para("début remanié"), "titre": "Renommé"}))).unwrap();
    p.annuler("Avant annulation").unwrap();
    assert_eq!(p.docs[&l[0]].texte(), "mot0\n");
    assert_eq!(p.docs[&l[0]].titre, "Renommé", "un champ étranger à l'opération reste");
    let i = p.instantanes(l[0]).unwrap().into_iter().find(|i| i.titre == "Avant annulation").unwrap();
    assert_eq!(p.instantane(l[0], i.id).unwrap().document.texte(), "début remanié\n");
    assert_eq!(p.manifeste.arbre[3].enfants[0].id, n);
    assert!(p.docs[&n].texte().contains("phrase neuve"));
    let p = rouvrir(&b, p);
    assert!(p.docs.contains_key(&n));
    // Même garantie dans l'autre sens : rétablir garde ce qui a été retouché après l'annulation.
    let mut p = p;
    let f = fusion(&p, &l);
    p.operer(f).unwrap();
    p.annuler("x").unwrap();
    p.enregistrer(l[0], o(json!({"contenu": para("retouche")}))).unwrap();
    p.retablir("Avant rétablissement").unwrap();
    let i = p.instantanes(l[0]).unwrap().into_iter().find(|i| i.titre == "Avant rétablissement").unwrap();
    assert_eq!(p.instantane(l[0], i.id).unwrap().document.texte(), "retouche\n");
}
#[test] fn erreurs_sans_effet() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let l = trois(&mut p);
    let avant = etat(&p);
    let n = Uuid::new_v4();
    let c = |p: &mut Projet, x: Operation| p.operer(x).unwrap_err().code;
    assert_eq!(
        c(&mut p, Operation {
            nouveaux: vec![Nouveau { id: n, copie_de: None, champs: Map::new() }],
            ..Default::default()
        }),
        "arbre_invalide"
    );
    assert_eq!(
        c(&mut p, Operation { modifs: vec![Modif { id: n, champs: Map::new() }], ..Default::default() }),
        "introuvable"
    );
    let mut a = p.manifeste.arbre.clone();
    a[0].enfants.push(Noeud::feuille(l[0]));
    assert_eq!(c(&mut p, Operation { arbre: Some(a), ..Default::default() }), "arbre_invalide");
    // Arrêt en cours de route : le manifeste ne peut pas être écrit, tout revient.
    fs::create_dir(b.p.join(".projet.json.catulla-tmp")).unwrap();
    let f = fusion(&p, &l);
    assert!(p.operer(f).is_err());
    assert_eq!(etat(&p), avant);
    assert_eq!(p.instantanes(l[0]).unwrap().len(), 1);
    fs::remove_dir(b.p.join(".projet.json.catulla-tmp")).unwrap();
    let p = rouvrir(&b, p); assert_eq!(etat(&p), avant);
}
/// Chaque texte du classeur a son fichier, et chaque fichier une seule place dans le classeur.
fn accordes(p: &Projet, tour: u64) {
    fn va(a: &[Noeud], l: &mut Vec<uuid::Uuid>) { for n in a { l.push(n.id); va(&n.enfants, l) } }
    let (mut l, mut f) = (vec![], p.docs.keys().copied().collect::<Vec<_>>());
    va(&p.manifeste.arbre, &mut l);
    l.sort();
    f.sort();
    assert_eq!(l, f, "tour {tour}");
}
#[test] fn kill_9_pendant_les_operations() {
    use std::{io::{BufRead, BufReader}, process::*, time::Duration};
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    trois(&mut p);
    drop(p);
    let (mut tours, mut plage) = (0u32, 60_000u64);
    for i in 0..80u64 {
        let mut e = Command::new(env!("CARGO_BIN_EXE_marteau")).args([&b.p, &b.l.cache])
            .arg("operations")
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let mut r = BufReader::new(e.stdout.take().unwrap());
        let mut l = String::new();
        r.read_line(&mut l).unwrap();
        assert_eq!(l, "pret\n");
        std::thread::sleep(Duration::from_micros(500 + (i * 7919) % plage));
        e.kill().unwrap();
        e.wait().unwrap();
        let n = r.lines().map_while(Result::ok).count() as u32;
        tours += n;
        if n == 0 && i % 8 == 7 && tours < 5 { plage = (plage * 2).min(500_000) }
        let (p, r) = Projet::ouvrir(&b.p, false, b.l.clone()).unwrap();
        assert!(r.illisibles.is_empty() && r.manquants.is_empty(), "tour {i} : {r:?}");
        accordes(&p, i);
        let t: String = p.docs.values().map(|d| d.texte()).collect();
        for m in ["mot0", "mot1", "mot2"] { assert!(t.contains(m), "tour {i} : {m} perdu") }
    }
    assert!(tours > 5, "les arrêts doivent tomber pendant les opérations : {tours}");
}
#[test] fn recherche_par_portee_et_mots_cles() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let l = trois(&mut p);
    let rech = p.manifeste.racines.recherche;
    let h = p.creer_document(Genre::Texte, "phare", rech, 0).unwrap().id;
    p.regler(o(json!({"motsCles": [{"id":"a","nom":"Thème"},{"id":"b","nom":"Forêt","parent":"a"}]}))).unwrap();
    p.enregistrer(l[0], o(json!({"contenu": para("phare")}))).unwrap();
    p.enregistrer(l[1], o(json!({"synopsis": "phare", "motsCles": ["b"]}))).unwrap();
    p.enregistrer(l[2], o(json!({"notes": para("phare")}))).unwrap();
    let c = |p: &Projet,
    q: &str,
    po: &[&str],
    m: bool| -> HashSet<Uuid> {
        p.chercher(q, &Options {
            accents: false,
            portees: po.iter().map(|x| x.to_string()).collect(),
            manuscrit: m,
            ..Default::default()
        }).unwrap().into_iter().map(|x| x.id).collect()
    };
    assert_eq!(c(&p, "phare", &[], false), [l[0], l[1], l[2], h].into());
    assert_eq!(c(&p, "phare", &[], true), [l[0], l[1], l[2]].into());
    for (po, a) in [("titre", h), ("texte", l[0]), ("synopsis", l[1]), ("notes", l[2])] {
        assert_eq!(c(&p, "phare", &[po], false), [a].into(), "{po}")
    }
    assert_eq!(c(&p, "phare", &["texte", "titre"], false), [l[0], h].into());
    assert_eq!(c(&p, "foret", &["motsCles"], false), [l[1]].into());
    assert_eq!(c(&p, "theme", &[], false), [l[1]].into(), "un parent trouve ses enfants");
    assert!(c(&p, "phare", &["motsCles"], false).is_empty());
    p.regler(o(json!({"motsCles": [{"id":"b","nom":"Bois"}]}))).unwrap();
    assert_eq!(c(&p, "bois", &["motsCles"], false), [l[1]].into(), "un mot-clé renommé suit partout");
}
#[test] fn notes_comptees_a_part_et_medias() {
    let b = banc(); let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap(); let l = trois(&mut p);
    p.enregistrer(l[0], o(json!({
        "contenu": [{
            "type":"paragraphe",
            "attrs":{"style":"corps"},
            "content":[
                {"type":"text","text":"Un mot"},
                {"type":"note","content":[{"type":"text","text":"érudition cachée"}]},
                {"type":"text","text":" puis deux\u{a0}!"}
            ]
        }]
    }))).unwrap();
    assert_eq!(compter(&p.docs[&l[0]].corps()), (4, 18));
    assert_eq!(p.chercher("erudition", &Options::default()).unwrap().len(), 1);
    let id = Uuid::new_v4();
    p.deposer_media(id, "png", b"octets").unwrap();
    assert_eq!(p.deposer_media(id, "../x", b"").unwrap_err().code, "fichier_refuse");
    let mut a = p.manifeste.arbre.clone();
    a[1].enfants.push(Noeud::feuille(id));
    p.operer(Operation {
        nom: "importer".into(),
        arbre: Some(a),
        nouveaux: vec![Nouveau {
            id,
            copie_de: None,
            champs: o(json!({"genre":"media","titre":"Carte","fichier":{"nom":"carte.png","ext":"png"}}))
        }],
        ..Default::default()
    }).unwrap();
    let mut p = rouvrir(&b, p); assert_eq!(p.media(id).unwrap(), b"octets");
    let k = Uuid::new_v4();
    let mut a = p.manifeste.arbre.clone();
    a[1].enfants.push(Noeud::feuille(k));
    p.operer(Operation {
        nom: "dupliquer".into(),
        arbre: Some(a),
        nouveaux: vec![Nouveau { id: k, copie_de: Some(id), champs: Map::new() }],
        ..Default::default()
    }).unwrap();
    assert_eq!(p.media(k).unwrap(), b"octets", "une image dupliquée a son propre fichier");
    p.annuler("").unwrap();
    let mut a = p.manifeste.arbre.clone();
    let n = a[1].enfants.remove(0);
    a[3].enfants.push(n);
    p.enregistrer_arbre(a).unwrap();
    p.vider_corbeille().unwrap();
    assert!(!p.chemin_media(id, "png").unwrap().exists());
    assert!(p.annuler("").unwrap().is_none());
}

#[test] fn reglages_propres_a_chaque_projet() {
    let b = banc();
    let autre = b.p.with_file_name("Autre.catulla");
    let mut p = Projet::creer(&b.p, "Un", b.l.clone()).unwrap();
    let q = Projet::creer(&autre, "Deux", b.l.clone()).unwrap();
    let avant = serde_json::to_value(&q.manifeste.reglages).unwrap();
    drop(q);
    p.regler(o(json!({"etiquettes": [{"id": "e9", "nom": "Propre", "couleur": "#112233"}]}))).unwrap();
    let p = rouvrir(&b, p);
    assert!(serde_json::to_string(&p.manifeste.reglages).unwrap().contains("Propre"));
    let (q, _) = Projet::ouvrir(&autre, false, b.l.clone()).unwrap();
    assert_eq!(serde_json::to_value(&q.manifeste.reglages).unwrap(), avant);
}
/// Le clavier ne donne ni « œ », ni apostrophe courbe, ni guillemets, ni espace insécable.
#[test] fn recherche_comme_on_tape() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let l = trois(&mut p);
    let ecrit = "«\u{a0}Le cœur de l’eau\u{a0}» et l’ex\u{a0}æquo"; let sans = "Le coeur de l'eau";
    p.enregistrer(l[0], o(json!({"contenu": para(ecrit)}))).unwrap();
    p.enregistrer(l[1], o(json!({"contenu": para(sans)}))).unwrap();
    for accents in [false, true] {
        let c = |q: &str| p.chercher(q, &Options { accents, ..Default::default() }).unwrap().len();
        for q in ["coeur", "cœur", "coeu", "l'eau", "l’eau", "\"coeur de l'eau\"", "« cœur de l’eau »", "coeur eau"] {
            assert_eq!(c(q), 2, "{q} {accents}")
        }
        assert_eq!(c("aequo"), 1, "{accents}");
        for q in ["\"", "«»", "'", "(", "OR", "coeur AND NEAR"] { assert!(c(q) <= 2, "{q}") }
    }
}
/// Un filtre ou une collection a besoin de tous les documents trouvés, pas des 500 premiers.
#[test] fn recherche_sans_limite() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let r = p.manifeste.racines.manuscrit;
    let mut a = p.manifeste.arbre.clone();
    let mut nouveaux = vec![];
    let m = a.iter_mut().find(|n| n.id == r).unwrap();
    for i in 0..620 {
        let id = Uuid::new_v4();
        m.enfants.push(Noeud::feuille(id));
        nouveaux.push(Nouveau {
            id,
            copie_de: None,
            champs: o(json!({ "genre": "texte", "titre": format!("Marée {i}") }))
        })
    }
    p.operer(Operation { nom: "importer".into(), arbre: Some(a), nouveaux, ..Default::default() }).unwrap();
    let n = |tout: bool| p.chercher("marée", &Options { tout, ..Default::default() }).unwrap().len();
    assert_eq!((n(false), n(true)), (500, 620));
}
/// Le plan du livre s'écrit avec la scène qu'il place : une opération, une annulation.
#[test] fn plan_du_livre_annule_avec_le_reste() {
    let b = banc();
    let mut p = Projet::creer(&b.p, "R", b.l.clone()).unwrap();
    let m = p.manifeste.racines.manuscrit;
    let plan = |p: &Projet| p.manifeste.reglages.get("plan").cloned();
    p.oublier_operations();
    let id = Uuid::new_v4();
    let mut a = p.manifeste.arbre.clone();
    trouver(&mut a, m).unwrap().enfants.push(Noeud::feuille(id));
    let un = json!({ "colonnes": [{ "id": "c1", "nom": "Acte I", "scenes": [id] }] });
    let e = p.operer(Operation {
        nom: "plan_scene".into(),
        arbre: Some(a),
        nouveaux: vec![Nouveau { id, copie_de: None, champs: o(json!({ "titre": "Le début" })) }],
        reglages: o(json!({ "plan": un })),
        ..Default::default()
    }).unwrap();
    assert_eq!(e.reglages, o(json!({ "plan": un })));
    let deux = json!({ "colonnes": [] });
    p.operer(Operation {
        nom: "plan_lien".into(), reglages: o(json!({ "plan": deux })), ..Default::default()
    }).unwrap();
    assert_eq!(p.annuler("g").unwrap().unwrap().reglages["plan"], un);
    let e = p.annuler("g").unwrap().unwrap();
    assert!(e.reglages["plan"].is_null() && plan(&p).is_none() && !p.docs.contains_key(&id));
    p.retablir("g").unwrap();
    p.retablir("g").unwrap();
    assert_eq!(plan(&p), Some(deux));
    let mut p = rouvrir(&b, p);
    assert_eq!(plan(&p), Some(json!({ "colonnes": [] })), "relu du disque");
    // Changé depuis par une autre voie : l'annulation n'y touche pas.
    p.operer(Operation { nom: "x".into(), reglages: o(json!({ "plan": un })), ..Default::default() }).unwrap();
    p.regler(o(json!({ "plan": { "autre": 1 } }))).unwrap();
    p.annuler("g").unwrap();
    assert_eq!(plan(&p), Some(json!({ "autre": 1 })));
    // Retirer la clé, puis revenir.
    p.operer(Operation { nom: "x".into(), reglages: o(json!({ "plan": null })), ..Default::default() }).unwrap();
    assert!(plan(&p).is_none());
    p.annuler("g").unwrap();
    assert_eq!(plan(&p), Some(json!({ "autre": 1 })));
}
