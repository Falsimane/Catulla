//! Relire : répétitions, épreuve à imprimer, pages choisies. Et les signets, qui voyagent avec le projet.
use coeur::{compilation::{format::*, livre::*, *}, frequences, modele::*, projet::*};
use serde_json::{json, Value};
use uuid::Uuid;
fn para(t: &str) -> Value {
    json!({"type": "paragraphe", "attrs": {"style": "corps"}, "content": [{"type": "text", "text": t}]})
}
fn projet() -> (tempfile::TempDir, Projet) {
    let d = tempfile::tempdir().unwrap();
    let l = Lieux { cache: d.path().join("c"), archives: d.path().join("a") };
    let p = Projet::creer(&d.path().join("P.catulla"), "Le Livre", l).unwrap();
    (d, p)
}
fn doc(p: &mut Projet, g: Genre, t: &str, parent: Uuid, corps: &[Value]) -> Uuid {
    let r = trouver(&mut p.manifeste.arbre, parent).unwrap().enfants.len();
    let i = p.creer_document(g, t, parent, r).unwrap().id;
    p.enregistrer(i, json!({ "contenu": corps }).as_object().unwrap().clone()).unwrap();
    i
}
fn titres(l: &Livre) -> Vec<String> {
    l.parties.iter()
        .flat_map(|p| &p.blocs)
        .filter_map(|b| if let Bloc::Titre(t) = b { Some(t.ligne()) } else { None })
        .collect()
}
fn epreuve() -> Format { integres().into_iter().find(|f| f.id == "epreuve").unwrap() }

#[test] fn repetitions_du_projet() {
    let (_d, mut p) = projet();
    let m = p.manifeste.racines.manuscrit;
    let a = doc(&mut p, Genre::Texte, "A", m, &[
        para("La pluie. Marie regarde la pluie, puis Marie sort."),
        para("Rouge ?")
    ]);
    let b = doc(&mut p, Genre::Texte, "B", m, &[para("« Pluie d’été », dit-elle. Le rouge, encore le rouge.")]);
    let r = frequences::compter([a, b].iter().filter_map(|i| p.docs.get(i)));
    let n = |x: &str| r.liste.iter().find(|f| f.mot == x).map(|f| (f.n, f.docs, f.outil));
    assert_eq!(n("pluie"), Some((3, 2, false)));
    assert_eq!(n("rouge"), Some((3, 2, false)), "la majuscule de début de phrase ne compte pas à part");
    assert_eq!(n("Marie"), Some((2, 1, false)), "un nom propre garde sa majuscule");
    assert_eq!(n("la"), Some((2, 1, true)));
    assert_eq!(n("elle"), Some((1, 1, true)));
    assert_eq!(n("été").map(|x| x.0), Some(1));
    assert_eq!(r.liste[0].n, 3);
    assert_eq!(r.mots, r.liste.iter().map(|f| f.n).sum::<usize>());
    assert_eq!(r.formes, r.liste.len());
}
#[test] fn epreuve_de_relecture() {
    let (_d, mut p) = projet();
    let m = p.manifeste.racines.manuscrit;
    let c = doc(&mut p, Genre::Dossier, "Départ", m, &[]);
    doc(&mut p, Genre::Texte, "Le quai", c, &[para("Il pleut.")]);
    doc(&mut p, Genre::Texte, "", c, &[para("Elle attend.")]);
    let mut d = Demande {
        sortie: Sortie::Pdf,
        livre: FicheLivre { auteur: "Ada Exemple".into(), ..Default::default() },
        ..Default::default()
    };
    let l = assembler(&Source::depuis(&p, &d), &d, &epreuve());
    let t = titres(&l);
    assert_eq!(
        t.iter().filter(|x| !x.is_empty()).collect::<Vec<_>>(),
        ["1. Départ", "Le quai"],
        "chaque scène se repère par son titre"
    );
    assert!(l.alertes.iter().all(|a| a.code == "titre_vide"), "{:?}", l.alertes);
    assert!(l.format.texte.interligne > 1.8 && l.format.page.exterieur > 50.0);
    assert!(!l.parties.iter().any(|p| p.page_de_titre));
    d.associations.insert("scene".into(), "scene".into());
    assert_eq!(
        titres(&assembler(&Source::depuis(&p, &d), &d, &epreuve())),
        ["1. Départ"],
        "les titres de scènes se retirent"
    );
}
#[test] fn imprimer_des_documents_de_travail() {
    // Une fiche rangée hors du manuscrit s'imprime aussi, avec son nom ; seule, ou avec ses sous-documents.
    let (_d, mut p) = projet();
    let r = p.manifeste.racines.recherche;
    let f = doc(&mut p, Genre::Texte, "Marie", r, &[para("Née à Brest.")]);
    doc(&mut p, Genre::Texte, "Enfance", f, &[para("Le port.")]);
    p.enregistrer(f, json!({"inclureCompilation": false}).as_object().unwrap().clone()).unwrap();
    let mut d = Demande {
        sortie: Sortie::Pdf,
        contenu: Contenu { quoi: "documents".into(), ids: vec![f], ..Default::default() },
        ..Default::default()
    };
    let l = |d: &Demande| assembler(&Source::depuis(&p, d), d, &epreuve());
    assert_eq!((titres(&l(&d)), l(&d).sections), (vec!["Marie".to_string()], 1));
    d.contenu.sous_documents = true;
    assert_eq!(titres(&l(&d)), ["Marie", "Enfance"]);
}
#[test] fn pages_choisies() {
    // La boîte d'impression compte à partir de zéro ; une plage qui dépasse s'arrête à la dernière page.
    assert_eq!(pdf::pages(None, None, 5), None);
    assert_eq!(pdf::pages(None, Some("all"), 5), None);
    assert_eq!(pdf::pages(Some("0-4"), None, 5), None);
    assert_eq!(pdf::pages(Some("0-1,3"), None, 5), Some(vec![1, 2, 4]));
    assert_eq!(pdf::pages(Some("3-20"), None, 5), Some(vec![4, 5]));
    assert_eq!(pdf::pages(None, Some("odd"), 5), Some(vec![1, 3, 5]));
    assert_eq!(pdf::pages(Some("1-3"), Some("even"), 5), Some(vec![2, 4]));
    assert_eq!(pdf::pages(Some("9-12"), None, 5), Some(vec![]));
    assert_eq!(pdf::pages(Some("x"), None, 5), Some(vec![]));
    let (_d, mut p) = projet();
    let m = p.manifeste.racines.manuscrit;
    for i in 0..4 {
        let c = doc(&mut p, Genre::Dossier, &format!("C{i}"), m, &[]);
        doc(&mut p, Genre::Texte, "s", c, &[para("Il pleut.")]);
    }
    let d = Demande::default();
    let l = assembler(&Source::depuis(&p, &d), &d, &epreuve());
    let x = pdf::composer(&l).unwrap();
    assert_eq!(x.pages.len(), 4);
    let n = |v: Option<&[usize]>| {
        let o = pdf::octets(&l.meta.id, &x, v).unwrap();
        let s = String::from_utf8_lossy(&o);
        s.matches("/Type /Page\n").count()
    };
    assert_eq!((n(None), n(Some(&[2, 4])), n(Some(&[3]))), (4, 2, 1));
}
#[test] fn signets_gardes() {
    let (d, mut p) = projet();
    let m = p.manifeste.racines.manuscrit;
    let a = doc(&mut p, Genre::Texte, "A", m, &[]);
    let b = doc(&mut p, Genre::Texte, "B", m, &[]);
    assert!(
        !std::fs::read_to_string(p.racine.join(format!("documents/{a}.json"))).unwrap().contains("signets"),
        "absent quand il n'y en a pas"
    );
    let s = json!([{"genre": "doc", "cible": b}, {
        "genre": "lien",
        "cible": "https://exemple.fr",
        "titre": "Horaires"
    }]);
    p.enregistrer(a, json!({ "signets": s }).as_object().unwrap().clone()).unwrap();
    p.regler(json!({ "signets": s }).as_object().unwrap().clone()).unwrap();
    let r = p.racine.clone();
    drop(p);
    let (p, _) = Projet::ouvrir(&r, false, Lieux { cache: d.path().join("c"), archives: d.path().join("a") }).unwrap();
    assert_eq!(json!(p.docs[&a].signets), s);
    assert_eq!(p.manifeste.reglages["signets"], s);
    assert_eq!(p.manifeste.format, FORMAT);
}

/// Hauteurs de ligne où paraît chaque paragraphe, repéré par un mot qui n'est qu'à lui.
fn lignes(
    f: &typst::layout::Frame,
    haut: f64,
    m: &mut std::collections::BTreeMap<usize, std::collections::BTreeSet<i64>>
) {
    use typst::layout::FrameItem::*;
    for (p, x) in f.items() {
        let y = haut + p.y.to_pt();
        match x {
            Group(g) => lignes(&g.frame, y, m),
            Text(t) => for k in t.text.split_whitespace().filter_map(|k| k.strip_prefix('q')) {
                if let Ok(n) = k.trim_end_matches('.').parse() {
                    m.entry(n).or_default().insert((y * 10.0).round() as i64);
                }
            },
            _ => {}
        }
    }
}
/// CMP-34 : ni première ligne seule au bas d'une page, ni dernière ligne seule en haut de la suivante.
#[test] fn ni_veuve_ni_orpheline() {
    let (_d, mut p) = projet();
    let m = p.manifeste.racines.manuscrit;
    let l: Vec<Value> = (0..260).map(|i| para(&format!(
        "{}.",
        vec![format!("q{i:03}"); 14 + (i * 37) % 95].join(" ")
    ))).collect();
    doc(&mut p, Genre::Texte, "Chapitre", m, &l);
    for id in ["manuscrit-fr", "livre", "epreuve"] {
        let f = integres().into_iter().find(|f| f.id == id).unwrap();
        let r = Demande::default();
        let liv = assembler(&Source::depuis(&p, &r), &r, &f);
        let d = pdf::composer(&liv).unwrap();
        let pages: Vec<_> = d.pages.iter()
            .map(|p| { let mut m = Default::default(); lignes(&p.frame, 0.0, &mut m); m })
            .collect();
        let (mut coupes, mut courts) = (0, 0);
        for i in 0..260 {
            let v: Vec<usize> = pages.iter().filter_map(|m| m.get(&i).map(|s| s.len())).collect();
            assert!(!v.is_empty(), "{id} : paragraphe {i} perdu");
            if v.len() > 1 {
                coupes += 1;
                assert!(v.iter().all(|n| *n >= 2), "{id} : paragraphe {i} coupé en {v:?} lignes")
            } else if v[0] <= 3 {
                courts += 1
            }
        }
        assert!(
            coupes >= 5 && courts >= 5,
            "{id} : l'essai doit rencontrer des paragraphes coupés ({coupes}) et des courts ({courts})"
        );
    }
}
