//! Projets préparés pour nuire, ou changés ailleurs pendant qu'ils sont ouverts : rien ne s'efface, rien ne sort, et l'utilisateur le sait.
use coeur::{modele::*, projet::*, sauvegarde};
use serde_json::{json, Value};
use std::{fs, os::unix::fs::{symlink, PermissionsExt}, path::Path};
use uuid::Uuid;

fn lieux(d: &Path) -> Lieux { Lieux { cache: d.join("cache"), archives: d.join("archives") } }
fn neuf(d: &Path) -> Projet { Projet::creer(&d.join("P.catulla"), "Essai", lieux(d)).unwrap() }
fn para(t: &str) -> Value {
    json!({ "type": "paragraphe", "attrs": { "style": "corps" }, "content": [{ "type": "text", "text": t }] })
}
fn doc(p: &mut Projet, parent: Uuid, titre: &str, texte: &str) -> Uuid {
    let i = p.creer_document(Genre::Texte, titre, parent, 0).unwrap().id;
    p.enregistrer(i, json!({ "contenu": [para(texte)] }).as_object().unwrap().clone()).unwrap();
    i
}
fn lu(c: &Path) -> Value { serde_json::from_slice(&fs::read(c).unwrap()).unwrap() }
fn retoucher(c: &Path, f: impl FnOnce(&mut Value)) {
    let mut v = lu(c);
    f(&mut v);
    fs::write(c, serde_json::to_vec(&v).unwrap()).unwrap();
}
/// Tout ce que contient un dossier, verrou à part : de quoi prouver que rien n'a bougé.
fn photo(d: &Path) -> Vec<(String, Vec<u8>)> {
    fn va(d: &Path, v: &mut Vec<(String, Vec<u8>)>) {
        for e in fs::read_dir(d).unwrap().flatten() {
            let c = e.path();
            if c.is_dir() { va(&c, v) } else if !c.ends_with(".verrou") {
                v.push((c.display().to_string(), fs::read(&c).unwrap()))
            }
        }
    }
    let mut v = vec![];
    va(d, &mut v);
    v.sort();
    v
}
fn code<T>(r: coeur::erreur::Res<T>) -> &'static str { r.err().expect("refusé").code }

#[test] fn deux_racines_en_une_seule() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let a = doc(&mut p, r.manuscrit, "Chapitre", "Marthe arrive.");
    drop(p);
    let c = racine.join("projet.json");
    // Le même identifiant, écrit de deux façons.
    for faux in [r.manuscrit.to_string(), r.manuscrit.simple().to_string().to_uppercase()] {
        retoucher(&c, |v| v["racines"]["corbeille"] = json!(faux));
        let (mut p, x) = Projet::ouvrir(&racine, false, lieux(d.path())).expect("la copie de secours le remplace");
        assert!(x.secours);
        p.vider_corbeille().unwrap();
        assert!(p.docs.contains_key(&a) && racine.join(format!("documents/{a}.json")).exists());
        drop(p);
    }
    // Sans copie de secours, et quel que soit le format : refusé, et rien n'a changé sur le disque.
    fs::remove_file(racine.join("projet.secours.json")).unwrap();
    for f in [1, 4, 5, 6] {
        retoucher(&c, |v| { v["racines"]["corbeille"] = json!(r.manuscrit); v["format"] = f.into() });
        let avant = photo(&racine);
        for lecture in [false, true] {
            assert_eq!(code(Projet::ouvrir(&racine, lecture, lieux(d.path()))), "json_invalide", "format {f}");
        }
        assert!(photo(&racine) == avant, "format {f} : rien n'a bougé");
    }
}
#[test] fn un_numero_de_format_absurde() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    doc(&mut p, r.manuscrit, "Chapitre", "Marthe arrive.");
    drop(p);
    fs::remove_file(racine.join("projet.secours.json")).unwrap();
    for (f, attendu) in [
        (json!(4294967296u64), "format_trop_recent"),
        (json!(4294967301u64), "format_trop_recent"),
        (json!(-3), "json_invalide"),
        (json!(5.5), "json_invalide"),
        (json!("5"), "json_invalide")
    ] {
        // Avec `docs`, il ressemble en plus à un projet du prototype, que l'on convertirait.
        retoucher(&racine.join("projet.json"), |v| { v["format"] = f.clone(); v["docs"] = json!([]) });
        let avant = photo(&racine);
        assert_eq!(code(Projet::ouvrir(&racine, false, lieux(d.path()))), attendu, "{f}");
        assert!(photo(&racine) == avant, "{f} : rien n'a bougé");
    }
}
#[test] fn un_raccourci_ne_fait_pas_ecrire_ailleurs() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let a = doc(&mut p, r.manuscrit, "Chapitre", "Marthe arrive.");
    drop(p);
    let prive = d.path().join("prive.txt");
    fs::write(&prive, "à moi").unwrap();
    fs::remove_file(racine.join(".verrou")).unwrap();
    for c in [".verrou".into(), ".projet.json.catulla-tmp".into(), ".dictionnaire.txt.catulla-tmp".into(),
        format!("documents/.{a}.json.catulla-tmp")] {
            symlink(&prive, racine.join(c)).unwrap()
        }
    let (mut p, _) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap();
    // Posé après l'ouverture, qui fait le ménage.
    let _ = symlink(&prive, racine.join(format!("documents/.{a}.json.catulla-tmp")));
    p.enregistrer(a, json!({ "contenu": [para("Marthe repart.")] }).as_object().unwrap().clone()).unwrap();
    p.regler(json!({ "titre": "Neuf" }).as_object().unwrap().clone()).unwrap();
    p.apprendre("Zorglub").unwrap();
    assert_eq!(fs::read_to_string(&prive).unwrap(), "à moi");
    assert_eq!(p.docs[&a].corps(), "Marthe repart.\n");
    assert_eq!(lu(&racine.join("projet.json"))["titre"], "Neuf");
    // Et le verrou en est toujours un.
    assert_eq!(code(Projet::ouvrir(&racine, false, lieux(d.path()))), "deja_ouvert");
}
#[test] fn une_sauvegarde_ne_prend_rien_ailleurs() {
    let d = tempfile::tempdir().unwrap();
    let p = neuf(d.path());
    let racine = p.racine.clone();
    drop(p);
    let prive = d.path().join("prive");
    fs::create_dir(&prive).unwrap();
    fs::write(prive.join("cle.txt"), "secret").unwrap();
    fs::create_dir_all(racine.join("medias")).unwrap();
    symlink(prive.join("cle.txt"), racine.join("medias/a.txt")).unwrap();
    symlink(&prive, racine.join("medias/tout")).unwrap();
    // Dans le projet, un raccourci se suit encore.
    symlink("../projet.json", racine.join("medias/dedans.json")).unwrap();
    let (p, x) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap();
    assert_eq!(x.liens, 2, "et l'utilisateur est prévenu");
    let c = p.sauvegarder(3).unwrap().unwrap();
    let z = zip::ZipArchive::new(fs::File::open(&c).unwrap()).unwrap();
    let noms: Vec<String> = z.file_names().map(|n| n.unwrap().into_owned()).collect();
    assert!(!noms.iter().any(|n| n.contains("a.txt") || n.contains("tout")), "{noms:?}");
    assert!(noms.iter().any(|n| n == "medias/dedans.json"));
}
#[test] fn un_raccourci_en_rond_dans_les_versions() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let mut o = std::io::Cursor::new(vec![]);
    image::DynamicImage::new_rgb8(4, 4).write_to(&mut o, image::ImageFormat::Png).unwrap();
    let i = p.deposer_image(o.get_ref()).unwrap();
    let c = p.manifeste.racines.corbeille;
    let a = doc(&mut p, c, "Portrait", "x");
    p.enregistrer(a, json!({ "image": i }).as_object().unwrap().clone()).unwrap();
    fs::create_dir_all(p.racine.join("conflits")).unwrap();
    symlink("..", p.racine.join("conflits/rond")).unwrap();
    // Il suffit que cela finisse ; dans le doute, l'image reste.
    p.vider_corbeille().unwrap();
    assert!(p.chemin_image(&i).unwrap().exists());
}
#[test] fn conversion_coupee() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let l: Vec<Uuid> = (0..3).map(|i| doc(&mut p, r.manuscrit, &format!("s{i}"), "Texte")).collect();
    drop(p);
    let fichier = |i: Uuid| racine.join(format!("documents/{i}.json"));
    retoucher(&racine.join("projet.json"), |v| {
        v["format"] = 1.into();
        v["reglages"]["statuts"] = json!(["À faire"])
    });
    for i in &l { retoucher(&fichier(*i), |v| { v["version"] = 1.into(); v["statut"] = "En attente".into() }) }
    // Coupée au premier document : le dossier refuse l'écriture.
    let droits = |m| fs::set_permissions(racine.join("documents"), fs::Permissions::from_mode(m)).unwrap();
    droits(0o555);
    if fs::write(racine.join("documents/x"), "").is_ok() { return } // Le superutilisateur écrit partout.
    assert!(Projet::ouvrir(&racine, false, lieux(d.path())).is_err());
    droits(0o755);
    let m = lu(&racine.join("projet.json"));
    assert_eq!(m["format"], 1, "la conversion n'est pas validée");
    let id = m["reglages"]["statuts"].as_array().unwrap().iter().find(|x| x["nom"] == "En attente")
        .expect("mais les noms ont déjà leur identifiant")["id"].clone();
    // Un document converti, les autres non : c'est ce qu'une coupure plus tardive aurait laissé.
    retoucher(&fichier(l[0]), |v| { v["version"] = 2.into(); v["statut"] = id.clone() });
    let (p, _) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap();
    for i in &l { assert_eq!(json!(p.docs[i].statut), id) }
    let noms: Vec<_> = p.manifeste.reglages["statuts"].as_array().unwrap().iter().map(|x| x["nom"].clone()).collect();
    assert_eq!(noms, ["À faire", "En attente"], "aucun identifiant pris pour un nom");
}
#[test] fn un_texte_illustre_arrive_d_ailleurs() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    let (a, b) = (doc(&mut p, m, "Carte", "x"), doc(&mut p, m, "Autre", "y"));
    let format = |p: &Projet| lu(&p.racine.join("projet.json"))["format"].clone();
    let illustrer = |p: &Projet, i: Uuid| retoucher(&p.racine.join(format!("documents/{i}.json")), |v| v["contenu"]
            .as_array_mut()
            .unwrap()
            .push(json!({ "type": "image", "attrs": { "src": Uuid::new_v4(), "ext": "png" } })));
    // Le classeur a changé lui aussi : ne rien écrire par-dessus.
    let sien = fs::read(p.racine.join("projet.json")).unwrap();
    retoucher(&p.racine.join("projet.json"), |v| v["titre"] = "Ailleurs".into());
    illustrer(&p, a);
    assert_eq!(p.relire_externes("avant").unwrap(), [a]);
    assert_eq!(lu(&p.racine.join("projet.json"))["titre"], "Ailleurs");
    assert!(!p.racine.join("conflits").exists());
    // Il n'a pas changé : le projet dit tout de suite qu'il contient une image.
    fs::write(p.racine.join("projet.json"), sien).unwrap();
    illustrer(&p, b);
    assert_eq!(p.relire_externes("avant").unwrap(), [b]);
    assert_eq!(format(&p), 6);
}
#[test] fn un_classeur_change_ailleurs_se_dit_une_fois() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    doc(&mut p, m, "Un", "x");
    assert_eq!(p.classeur_externe(), None);
    let c = p.racine.join("projet.json");
    retoucher(&c, |v| v["titre"] = "Ailleurs".into());
    assert_eq!(p.classeur_externe(), Some("attend"));
    assert_eq!(p.classeur_externe(), None, "une seule fois");
    doc(&mut p, m, "Deux", "y");
    assert_eq!(p.classeur_externe(), Some("ecarte"), "le nôtre l'a remplacé");
    assert_eq!(p.classeur_externe(), None);
    let garde = fs::read_dir(p.racine.join("conflits")).unwrap().flatten().next().unwrap().path();
    assert_eq!(lu(&garde)["titre"], "Ailleurs", "et l'autre est gardé");
    // Prendre celui du disque : celui d'ici est gardé avant.
    p.garder_classeur().unwrap();
    let l: Vec<_> = fs::read_dir(p.racine.join("conflits")).unwrap().flatten().map(|x| x.path()).collect();
    let mien = l.iter().find(|x| x.to_string_lossy().contains("-remplace-")).unwrap();
    assert_eq!(lu(mien)["titre"], p.manifeste.titre.as_str());
    // Un fichier à moitié arrivé n'est pas encore un classeur.
    fs::write(&c, "{\"format\":").unwrap();
    assert_eq!(p.classeur_externe(), None);
}
#[test] fn une_copie_abimee_se_voit() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (a, cle, id) = (p.dossier_archives(), d.path().join("cle"), p.manifeste.id);
    fs::create_dir(&cle).unwrap();
    let premiere = p.sauvegarder(5).unwrap().unwrap();
    let mut o = fs::read(&premiere).unwrap();
    // Au milieu des données du premier fichier : la longueur ne change pas.
    o[120] ^= 0xff;
    fs::write(&premiere, o).unwrap();
    let m = p.manifeste.racines.manuscrit;
    doc(&mut p, m, "Suite", "x");
    p.sauvegarder(5).unwrap().unwrap();
    assert_eq!(sauvegarde::copier_ailleurs(&a, &cle, "Essai", id, 5).unwrap(), 1, "la bonne part, l'abîmée reste");
}
