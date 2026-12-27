//! D'un projet à l'autre : rien ne se perd, rien ne se confond. Rétroliens, projet d'exemple, fiches et plan imprimés.
use coeur::{compilation::{fiches, pdf}, envoi::Ou, modele::*, modeles, operations::*, projet::*};
use serde_json::{json, Value};
use std::{collections::HashSet, path::Path};
use uuid::Uuid;
fn lieux(d: &Path) -> Lieux { Lieux { cache: d.join("cache"), archives: d.join("archives") } }
fn projet(d: &Path, n: &str) -> Projet { Projet::creer(&d.join(format!("{n}.catulla")), n, lieux(d)).unwrap() }
fn champs(v: Value) -> serde_json::Map<String, Value> { v.as_object().unwrap().clone() }
fn enfants(p: &Projet, i: Uuid) -> Vec<Noeud> { trouver(&mut p.manifeste.arbre.clone(), i).unwrap().enfants.clone() }
fn lien(t: &str, i: Uuid) -> Value {
    json!({
        "type": "text",
        "text": t,
        "marks": [{ "type": "lien", "attrs": { "href": format!("catulla:{i}") } }, { "type": "gras" }]
    })
}
/// Un projet qui se sert de tout ce qui peut se perdre en route.
fn riche(d: &Path) -> (Projet, [Uuid; 4]) {
    let mut p = projet(d, "Tome 1");
    let (m, r) = (p.manifeste.racines.manuscrit, p.manifeste.racines.recherche);
    let dossier = p.creer_document(Genre::Dossier, "Personnages", r, 0).unwrap().id;
    let rose = p.creer_document(Genre::Texte, "Rose", dossier, 0).unwrap().id;
    let paul = p.creer_document(Genre::Texte, "Paul", dossier, 1).unwrap().id;
    let scene = p.creer_document(Genre::Texte, "Scène", m, 0).unwrap().id;
    p.regler(champs(json!({
        "etiquettes": [{ "id": "et-1", "nom": "Héroïne", "couleur": "#aa0000" }],
        "motsCles": [{ "id": "mc-1", "nom": "Lieux" }, { "id": "mc-2", "nom": "Port", "parent": "mc-1" }],
        "champs": [
            { "id": "ch-1", "nom": "Âge", "genre": "texte" },
            {
                "id": "ch-2",
                "nom": "Camp",
                "genre": "liste",
                "options": [{ "id": "o-1", "nom": "Nord" }, { "id": "o-2", "nom": "Sud" }]
            }
        ],
        "styles": [
            { "id": "s-1", "nom": "Lettre", "base": "corps", "allure": { "italique": true } },
            { "id": "s-2", "nom": "Mot étranger", "caractere": true, "allure": { "italique": true } }
        ],
        "revisions": [{ "id": "r-1", "nom": "Passe", "couleur": "r1", "date": 1 }]
    }))).unwrap();
    let image = p.deposer_image(b"\x89PNG\r\n\x1a\nimage").unwrap();
    p.enregistrer(rose, champs(json!({
        "synopsis": "Une femme pressée.", "etiquette": "et-1", "statut": "st-2", "motsCles": ["mc-2"],
        "champs": { "ch-1": "42", "ch-2": "o-2" }, "autresNoms": "Rosalie", "image": image,
        "notes": [{ "type": "paragraphe", "attrs": { "style": "corps" }, "content": [lien("Paul", paul)] }],
        "signets": [
            { "genre": "doc", "cible": paul },
            { "genre": "doc", "cible": scene },
            { "genre": "lien", "cible": "https://exemple.org" }
        ],
        "contenu": [{ "type": "paragraphe", "attrs": { "style": "s-1" }, "content": [
            { "type": "text", "text": "Elle ", "marks": [{ "type": "revision", "attrs": { "passe": "r-1" } }] },
            { "type": "text", "text": "saudade", "marks": [{ "type": "caractere", "attrs": { "id": "s-2" } }] },
            lien(" voir Paul", paul), lien(" voir la scène", scene)
        ] }]
    }))).unwrap();
    p.enregistrer(paul, champs(json!({ "image": image, "champs": { "ch-2": "o-1" } }))).unwrap();
    p.prendre_instantane(rose, "avant").unwrap();
    (p, [dossier, rose, paul, scene])
}
#[test] fn copier_des_fiches_vers_un_autre_projet() {
    let d = tempfile::tempdir().unwrap();
    let (a, [dossier, rose, _, scene]) = riche(d.path());
    let avant = serde_json::to_value(&a.manifeste).unwrap();
    let mut b = projet(d.path(), "Tome 2");
    // Le tome 2 a déjà une étiquette du même identifiant sous un autre nom, et le même champ sans son option.
    b.regler(champs(json!({
        "etiquettes": [{ "id": "et-1", "nom": "Méchant", "couleur": "#00aa00" }],
        "champs": [{ "id": "autre", "nom": "camp", "genre": "liste", "options": [{ "id": "o-2", "nom": "Est" }] }]
    }))).unwrap();
    let r = a.envoyer(&[dossier, rose], &mut b, Ou::Recherche).unwrap();
    assert_eq!((r.documents, r.versions, r.liens), (3, 1, 2), "{r:?}");
    let mut crees = r.crees.clone();
    crees.sort();
    assert_eq!(crees, ["Héroïne", "Lettre", "Lieux", "Mot étranger", "Port", "Âge"]);
    let n = &enfants(&b, b.manifeste.racines.recherche)[0];
    assert_eq!((n.id, n.enfants.len()), (r.poses[0], 2));
    let x = b.doc(n.enfants[0].id).unwrap().clone();
    let y = b.doc(n.enfants[1].id).unwrap().clone();
    assert!(x.id != rose && x.titre == "Rose" && x.synopsis == "Une femme pressée." && x.autres_noms == "Rosalie");
    let g = |k: &str| b.manifeste.reglages[k].as_array().unwrap().clone();
    let nomme = |k: &str, i: &str| g(k).iter().find(|v| v["id"] == i).unwrap()["nom"].as_str().unwrap().to_string();
    let e = x.etiquette.clone().unwrap();
    assert!(e != "et-1" && nomme("etiquettes", &e) == "Héroïne" && nomme("etiquettes", "et-1") == "Méchant");
    assert_eq!(x.statut.as_deref(), Some("st-2"));
    let port = g("motsCles").iter().find(|v| v["id"] == *x.mots_cles[0]).unwrap().clone();
    assert_eq!(
        (port["nom"].as_str(), nomme("motsCles", port["parent"].as_str().unwrap())),
        (Some("Port"), "Lieux".into())
    );
    assert_eq!(g("champs").len(), 2, "« Camp » et « camp » sont le même champ");
    let camp = g("champs")[0].clone();
    let option = |v: &Value| camp["options"].as_array().unwrap().iter().find(|o| o["id"] == *v).unwrap()["nom"].clone();
    assert_eq!((option(&x.champs["autre"]), option(&y.champs["autre"])), (json!("Sud"), json!("Nord")));
    // Le texte entier reste ; seuls le lien vers la scène restée là-bas et la couleur de révision s'en vont.
    let t = &x.contenu[0]["content"];
    assert_eq!(x.corps().trim(), "Elle saudade voir Paul voir la scène");
    assert!(t[0].get("marks").is_none(), "{t}");
    assert_eq!(t[2]["marks"][0]["attrs"]["href"], format!("catulla:{}", y.id));
    assert_eq!(t[3]["marks"], json!([{ "type": "gras" }]));
    assert_eq!(x.notes[0]["content"][0]["marks"][0]["attrs"]["href"], format!("catulla:{}", y.id));
    assert_eq!(x.signets.len(), 2);
    assert_eq!(x.signets[0]["cible"], y.id.to_string());
    // Une image partagée le reste, sous un identifiant neuf.
    let (i, j) = (x.image.clone().unwrap(), y.image.clone().unwrap());
    assert!(i == j && i != a.doc(rose).unwrap().image.clone().unwrap());
    assert_eq!(b.image(x.id).unwrap(), b"\x89PNG\r\n\x1a\nimage");
    // L'original n'a pas bougé, l'arrivée s'annule d'un geste, une seconde copie ne recrée aucun réglage.
    assert_eq!(serde_json::to_value(&a.manifeste).unwrap(), avant);
    b.annuler("x").unwrap().unwrap();
    assert!(enfants(&b, b.manifeste.racines.recherche).is_empty());
    let r = a.envoyer(&[scene, rose], &mut b, Ou::Manuscrit).unwrap();
    assert!(r.crees.is_empty() && r.documents == 2, "{r:?}");
    let l = enfants(&b, b.manifeste.racines.manuscrit);
    let nouvelle = l.iter().map(|n| b.doc(n.id).unwrap()).find(|d| d.titre == "Rose").unwrap();
    assert_eq!(
        nouvelle.contenu[0]["content"][3]["marks"][0]["attrs"]["href"],
        format!("catulla:{}", l.iter().map(|n| b.doc(n.id).unwrap()).find(|d| d.titre == "Scène").unwrap().id)
    );
    assert_eq!(a.envoyer(&[Uuid::new_v4()], &mut b, Ou::Manuscrit).unwrap_err().code, "introuvable");
}
#[test] fn reprendre_un_projet_entier() {
    let d = tempfile::tempdir().unwrap();
    let (mut a, _) = riche(d.path());
    let m = a.manifeste.racines.manuscrit;
    let photo = a.creer_document(Genre::Media, "Carte", m, 1).unwrap().id;
    a.deposer_media(photo, "png", b"octets").unwrap();
    a.enregistrer(photo, champs(json!({ "fichier": { "nom": "carte.png", "ext": "png" } }))).unwrap();
    let mut b = projet(d.path(), "Intégrale");
    let garde = b.creer_document(Genre::Texte, "Déjà là", b.manifeste.racines.manuscrit, 0).unwrap().id;
    let (r, e) = b.reprendre(&a).unwrap();
    assert_eq!((r.documents, r.liens), (5, 0), "{r:?}");
    assert_eq!(e.changes.len(), 7, "cinq documents et deux dossiers");
    let l = enfants(&b, b.manifeste.racines.manuscrit);
    assert!(l[0].id == garde && b.doc(l[1].id).unwrap().titre == "Tome 1" && l[1].enfants.len() == 2);
    assert_eq!(b.media(l[1].enfants[1].id).unwrap(), b"octets");
    // Aucun identifiant en double, aucun document perdu, même après réouverture ; deux reprises ne se mêlent pas.
    b.reprendre(&a).unwrap();
    let racine = b.racine.clone();
    drop(b);
    let (b, x) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap();
    assert!(x.recuperes.is_empty() && x.manquants.is_empty() && x.illisibles.is_empty());
    let mut ids = vec![];
    b.manifeste.arbre.iter().for_each(|n| n.ids(&mut ids));
    assert_eq!(ids.len(), ids.iter().collect::<HashSet<_>>().len());
    assert_eq!((ids.len(), b.docs.len()), (4 + 1 + 14, 4 + 1 + 14));
    // Le même projet, un projet vide, un projet en lecture seule.
    let (mut lu, _) = Projet::ouvrir(&racine, true, lieux(d.path())).unwrap();
    assert_eq!(lu.reprendre(&b).unwrap_err().code, "meme_projet");
    assert_eq!(lu.reprendre(&a).unwrap_err().code, "lecture_seule");
    assert_eq!(a.reprendre(&projet(d.path(), "Vide")).unwrap_err().code, "projet_vide");
}
#[test] fn retroliens() {
    let d = tempfile::tempdir().unwrap();
    let (mut p, [dossier, rose, paul, scene]) = riche(d.path());
    let v = |p: &Projet, i| p.renvois(i).into_iter().map(|r| (r.id, r.liens, r.signet)).collect::<Vec<_>>();
    assert_eq!(v(&p, paul), [(rose, 2, true)]);
    assert_eq!(v(&p, scene), [(rose, 1, true)]);
    assert!(v(&p, rose).is_empty());
    p.enregistrer(scene, champs(json!({
        "contenu": [{ "type": "paragraphe", "content": [lien("Paul", paul)] }]
    }))).unwrap();
    assert_eq!(v(&p, paul), [(scene, 1, false), (rose, 2, true)]);
    // Un document jeté, puis effacé, ne renvoie plus à rien.
    let c = p.manifeste.racines.corbeille;
    let mut a = p.manifeste.arbre.clone();
    trouver(&mut a, dossier).unwrap().enfants.retain(|n| n.id != rose);
    trouver(&mut a, c).unwrap().enfants.push(Noeud::feuille(rose));
    p.operer(Operation { nom: "jeter".into(), arbre: Some(a), ..Default::default() }).unwrap();
    assert_eq!(v(&p, paul), [(scene, 1, false)]);
    p.vider_corbeille().unwrap();
    assert_eq!(v(&p, paul), [(scene, 1, false)]);
}
#[test] fn projet_d_exemple() {
    let d = tempfile::tempdir().unwrap();
    let mut p = modeles::creer(
        d.path(),
        "exemple",
        true,
        &d.path().join("E.catulla"),
        "Le dernier feu",
        lieux(d.path())
    ).unwrap();
    // Tout lien et tout signet mène quelque part, et l'aperçu montré avant la création dit vrai.
    let ids: HashSet<Uuid> = p.docs.keys().copied().collect();
    let tout = serde_json::to_string(&p.docs.values().collect::<Vec<_>>()).unwrap();
    let liens: Vec<Uuid> = tout.split("catulla:").skip(1).map(|s| Uuid::parse_str(&s[..36]).unwrap()).collect();
    assert!(liens.len() >= 9 && liens.iter().all(|i| ids.contains(i)));
    assert!(!tout.contains(" ?") && !tout.contains("« "), "les espaces du français sont insécables");
    let montres = modeles::apercu(d.path(), "exemple", true).unwrap();
    let reels: Vec<String> = p.docs.values().map(|d| d.titre.clone()).collect();
    assert!(montres.iter().all(|(_, t)| reels.contains(t)), "{montres:?} {reels:?}");
    assert!(p.annuler("x").unwrap().is_none());
    // Les fiches se retrouvent dans l'histoire.
    let par = |t: &str| p.docs.values().find(|d| d.titre == t).unwrap_or_else(|| panic!("{t}")).id;
    for (f, n) in [
        ("Jeanne Morvan", 9),
        ("Yves Kermeur", 3),
        ("Hélène Morvan", 2),
        ("Loïc Tanguy", 2),
        ("Le phare", 5)
    ] {
        assert!(p.citations(par(f)).unwrap().len() >= n, "{f}");
    }
    // Presque tout y sert : rien de ce que la visite annonce ne manque.
    let r = &p.manifeste.reglages;
    for k in ["etiquettes", "motsCles", "champs", "collections", "styles", "revisions", "signets", "noms"] {
        assert!(!r[k].as_array().unwrap().is_empty(), "{k}");
    }
    for m in [
        "commentaire", "surligne", "revision", "caractere", "langue", "note", "separateur", "italique", "gras", "image"
    ] {
        assert!(tout.contains(&format!("\"type\":\"{m}\"")), "{m}");
    }
    assert_eq!(p.docs.values().filter(|d| d.image.is_some()).count(), 3);
    assert!(p.docs.values().filter(|d| d.fichier.is_some()).all(|d| p.media(d.id).unwrap().len() > 1000));
    assert_eq!(p.versions().len(), 3);
    assert!(p.historique().len() > 10);
    let lettre = p.instantanes(par("La buée")).unwrap();
    let avant = p.instantane(par("La buée"), lettre[0].id).unwrap().document.corps();
    assert!(!avant.contains("Il faut imaginer") && p.doc(par("La buée")).unwrap().corps().contains("Il faut imaginer"));
    // Une scène écartée sait d'où elle vient.
    let c = trouver(&mut p.manifeste.arbre.clone(), p.manifeste.racines.corbeille).unwrap().enfants.clone();
    assert!(c.len() == 1 && c[0].origine.is_some());
    // Le livre ne contient que la nouvelle, terminée, avec sa dédicace quand on la demande.
    use coeur::compilation::{format::integres, livre::assembler, Demande, Source};
    let d_: Uuid = p.docs.values().find(|d| d.titre == "Pages de début").unwrap().id;
    for q in [
        Demande::default(), serde_json::from_value(json!({ "liminaires": d_ })).unwrap()
    ] {
        let s = Source::depuis(&p, &q);
        for f in integres() {
            let t = format!("{:?}", assembler(&s, &q, &f).parties);
            assert!(!t.contains("Visite du projet"), "{}", f.nom);
            // Le format « Synopsis » n'imprime pas le texte.
            if f.id != "synopsis" {
                assert!(t.contains("négligence") && t.contains("feu interrompu quatre"), "{}", f.nom)
            }
            assert!(!t.contains("Au café du port") && !t.contains("Qui parle ici"));
            let debut = q.liminaires.is_some();
            assert_eq!(t.contains("À ceux qui rentrent tard"), debut, "{}", f.nom);
            assert_eq!(t.contains("La pointe et son phare"), debut, "{}", f.nom);
        }
    }
}
#[test] fn projet_d_exercice() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("X.catulla");
    let p = coeur::exemple::exercice(&c, "Premiers pas", lieux(d.path())).unwrap();
    let cles = p.manifeste.reglages["exercice"].as_object().unwrap().clone();
    for k in ["page", "quai", "deux", "perdue", "trop", "depart", "alma", "personnages"] {
        let i: Uuid = serde_json::from_value(cles[k].clone()).unwrap();
        assert!(p.docs.contains_key(&i), "{k}");
    }
    drop(p);
    let (p, r) = Projet::ouvrir(&c, false, lieux(d.path())).unwrap();
    assert!(!r.migre && r.recuperes.is_empty() && r.manquants.is_empty());
    drop(p);
    // Repris tel quel, puis refait à neuf ; un autre projet, à cette place, n'est jamais effacé.
    let dos = d.path().join("didacticiel");
    let ouvrir = |neuf| coeur::exemple::ouvrir_exercice(&dos, "Premiers pas", neuf, || lieux(d.path()));
    let un = ouvrir(false).unwrap().0.manifeste.id;
    assert_eq!(ouvrir(false).unwrap().0.manifeste.id, un);
    assert_ne!(ouvrir(true).unwrap().0.manifeste.id, un);
    std::fs::remove_dir_all(dos.join("Premiers pas.catulla")).unwrap();
    drop(Projet::creer(&dos.join("Premiers pas.catulla"), "Mon roman", lieux(d.path())).unwrap());
    assert_eq!(ouvrir(true).err().unwrap().code, "exercice");
    assert!(dos.join("Premiers pas.catulla/projet.json").exists());
}
fn tirage(p: &Projet, fiches_: bool, n: u8) -> fiches::Tirage {
    fiches::Tirage {
        fiches: fiches_,
        ids: vec![p.manifeste.racines.manuscrit],
        par_feuille: n,
        details: true,
        titre: "Mon « livre » #eval(1)".into(),
        mots: fiches::Mots {
            sans_titre: "Sans titre".into(), suite: "(suite)".into(), mots: "{n} mots".into(), un_mot: "1 mot".into(),
            etiquette: "Étiquette".into(), statut: "Statut".into(), longueur: "Longueur".into()
        }
    }
}
#[test] fn fiches_et_plan_imprimes() {
    let d = tempfile::tempdir().unwrap();
    let mut p = projet(d.path(), "P");
    let m = p.manifeste.racines.manuscrit;
    assert_eq!(fiches::source(&p, &tirage(&p, true, 8)).unwrap_err().code, "livre_vide");
    p.regler(champs(json!({
        "etiquettes": [{ "id": "a", "nom": "Rouge", "couleur": "#ff0000" }, {
            "id": "b",
            "nom": "Piège",
            "couleur": "x\");#panic(\""
        }]
    }))).unwrap();
    let c = p.creer_document(Genre::Dossier, "Chapitre \"un\" #let", m, 0).unwrap().id;
    for i in 0..9 {
        let s = p.creer_document(Genre::Texte, &format!("Scène {i}"), c, i).unwrap().id;
        p.enregistrer(s, champs(json!({ "synopsis": format!("Résumé {i}\nSeconde ligne."), "etiquette": if i % 2 == 0 { "a" } else { "b" },
            "contenu": [{
                "type": "paragraphe",
                "content": [{ "type": "text", "text": "un deux trois" }]
        }] }))).unwrap();
    }
    let pages = |p: &Projet,
    f,
    n| pdf::mettre_en_pages(fiches::source(p, &tirage(p, f, n)).unwrap()).unwrap().pages.len();
    // Dix fiches : le chapitre et ses neuf scènes.
    assert_eq!((pages(&p, true, 8), pages(&p, true, 4), pages(&p, true, 2), pages(&p, false, 0)), (2, 3, 5, 1));
    let s = fiches::source(&p, &tirage(&p, true, 8)).unwrap();
    assert!(s.contains("27 mots") && s.contains("#ff0000") && !s.contains("#panic"));
    // Un résumé très long continue sur d'autres fiches, sans rien perdre ; une ligne sans espace n'arrête rien.
    let long = p.creer_document(Genre::Texte, "", m, 1).unwrap().id;
    let t: String = (0..1500).map(|i| format!("mot{i} ")).collect();
    p.enregistrer(long, champs(json!({ "synopsis": t }))).unwrap();
    assert!(pages(&p, true, 8) >= 3);
    p.enregistrer(long, champs(json!({ "synopsis": "x".repeat(4000) }))).unwrap();
    assert!(pages(&p, true, 8) >= 2);
    let o = pdf::octets(
        "fiches",
        &pdf::mettre_en_pages(fiches::source(&p, &tirage(&p, true, 8)).unwrap()).unwrap(),
        None
    ).unwrap();
    assert!(o.starts_with(b"%PDF"));
}
