//! Supprimer pour de bon : seulement depuis la corbeille, et tout ce qui appartient au document.
use coeur::{modele::*, operations::*, projet::*};
use serde_json::json;
use std::path::{Path, PathBuf};
use uuid::Uuid;
fn projet(d: &Path) -> Projet {
    Projet::creer(&d.join("P.catulla"), "Le Livre", Lieux {
        cache: d.join("cache"),
        archives: d.join("archives")
    }).unwrap()
}
fn jeter(p: &mut Projet, l: &[Uuid]) {
    let mut a = p.manifeste.arbre.clone();
    let c = p.manifeste.racines.corbeille;
    fn oter(v: &mut Vec<Noeud>, i: Uuid) -> Option<Noeud> {
        if let Some(k) = v.iter().position(|n| n.id == i) { return Some(v.remove(k)) }
        v.iter_mut().find_map(|n| oter(&mut n.enfants, i))
    }
    for i in l { let n = oter(&mut a, *i).unwrap(); trouver(&mut a, c).unwrap().enfants.push(n) }
    p.operer(Operation { nom: "jeter".into(), arbre: Some(a), ..Default::default() }).unwrap();
}
fn fichiers(p: &Projet, i: Uuid) -> [PathBuf; 2] {
    [p.racine.join(format!("documents/{i}.json")), p.racine.join(format!("instantanes/{i}"))]
}
#[test] fn supprimer_un_element_de_la_corbeille() {
    let d = tempfile::tempdir().unwrap(); let mut p = projet(d.path()); let m = p.manifeste.racines.manuscrit;
    let dossier = p.creer_document(Genre::Dossier, "Chapitre", m, 0).unwrap().id;
    let dedans = p.creer_document(Genre::Texte, "Scène", dossier, 0).unwrap().id;
    let garde = p.creer_document(Genre::Texte, "Gardée", m, 1).unwrap().id;
    let reste = p.creer_document(Genre::Texte, "Chute", m, 2).unwrap().id;
    let image = p.creer_document(Genre::Media, "Carte", dossier, 1).unwrap().id;
    p.deposer_media(image, "png", b"x").unwrap();
    p.enregistrer(image, json!({"fichier": {"nom": "carte.png", "ext": "png"}}).as_object().unwrap().clone()).unwrap();
    p.prendre_instantane(dedans, "avant").unwrap();
    // Hors de la corbeille, rien ne s'efface, même mêlé à un élément qui s'y trouve.
    assert_eq!(p.supprimer(&[garde]).unwrap_err().code, "hors_corbeille");
    jeter(&mut p, &[dossier, reste]);
    assert_eq!(p.supprimer(&[dossier, garde]).unwrap_err().code, "hors_corbeille");
    assert!(p.docs.contains_key(&dossier) && fichiers(&p, dossier)[0].exists());
    assert_eq!(p.supprimer(&[p.manifeste.racines.corbeille]).unwrap_err().code, "hors_corbeille");
    // Un seul élément choisi : lui et ses sous-documents, pas le reste.
    let l = p.supprimer(&[dossier]).unwrap();
    assert_eq!(l.len(), 3);
    for i in [dossier, dedans, image] {
        assert!(!p.docs.contains_key(&i));
        for f in fichiers(&p, i) { assert!(!f.exists()) }
    }
    assert!(!p.chemin_media(image, "png").unwrap().exists());
    assert!(p.docs.contains_key(&reste) && p.docs.contains_key(&garde));
    assert!(p.annuler("x").unwrap().is_none(), "rien ne doit faire revenir ce qui est effacé");
    assert!(p.chercher("Scène", &Default::default()).unwrap().is_empty());
    let r = p.racine.clone();
    drop(p);
    let (mut p, b) = Projet::ouvrir(&r, false, Lieux {
        cache: d.path().join("cache"),
        archives: d.path().join("archives")
    }).unwrap();
    assert!(b.recuperes.is_empty() && b.manquants.is_empty(), "{b:?}");
    assert_eq!(p.vider_corbeille().unwrap(), [reste]);
    assert!(p.vider_corbeille().unwrap().is_empty());
}
#[test] fn supprimer_dans_un_dossier_jete() {
    let d = tempfile::tempdir().unwrap();
    let mut p = projet(d.path());
    let m = p.manifeste.racines.manuscrit;
    let a = p.creer_document(Genre::Dossier, "A", m, 0).unwrap().id;
    let b = p.creer_document(Genre::Texte, "B", a, 0).unwrap().id;
    jeter(&mut p, &[a]);
    // Un parent et son enfant choisis ensemble ne comptent qu'une fois.
    assert_eq!(p.supprimer(&[b]).unwrap(), [b]);
    assert!(p.docs.contains_key(&a));
    let c = p.creer_document(Genre::Texte, "C", a, 0).unwrap().id;
    let mut l = p.supprimer(&[a]).unwrap();
    l.sort();
    let mut v = vec![a, c];
    v.sort();
    assert_eq!(l, v);
}
