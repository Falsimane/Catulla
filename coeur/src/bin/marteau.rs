//! Outil de test : écrit sans fin des versions complètes d'un document, jusqu'à être tué.
use coeur::{modele::*, operations::*, projet::*};
use serde_json::{json, Map, Value};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let l = Lieux { cache: a[2].clone().into(), archives: a[2].clone().into() };
    let (mut p, _) = Projet::ouvrir(a[1].as_ref(), false, l).expect("ouverture");
    if a.len() > 3 { return operations(p) }
    let id = p.manifeste.arbre[0].enfants[0].id; println!("pret");
    for n in 0u64.. {
        let blocs: Vec<_> = (0..300).map(|_| json!({
            "type":"paragraphe",
            "content":[{"type":"text","text":format!("version {n} ").repeat(20)}]
        })).collect();
        let mut c = Map::new();
        c.insert("titre".into(), json!(format!("version {n}")));
        c.insert("contenu".into(), json!(blocs));
        p.enregistrer(id, c).expect("écriture");
        if n % 5 == 0 { p.creer_document(Genre::Texte, "ajout", p.manifeste.racines.recherche, 0).expect("création"); }
    }
}
/// Fusionne, vide la corbeille, scinde, annule, rétablit, sans fin : le texte doit toujours exister quelque part.
fn operations(mut p: Projet) {
    use std::io::Write; println!("pret"); let dit = |x: &str| { println!("{x}"); std::io::stdout().flush().unwrap() };
    for tour in 0u64.. {
        let l: Vec<_> = p.manifeste.arbre[0].enfants.iter().map(|n| n.id).collect();
        let mut a = p.manifeste.arbre.clone();
        let c = |v: Value| v.as_object().unwrap().clone();
        if l.len() > 1 {
            let contenu: Vec<Value> = l.iter().flat_map(|i| p.docs[i].contenu.clone()).collect();
            let r = a[0].enfants.split_off(1);
            a[3].enfants.extend(r);
            p.operer(Operation {
                nom: "fusionner".into(),
                arbre: Some(a),
                modifs: vec![Modif { id: l[0], champs: c(json!({ "contenu": contenu })) }],
                instantanes: l[1..].iter().map(|x| (*x, l[0])).collect(),
                ..Default::default()
            }).expect("fusion");
            dit("fusion");
            if tour % 3 == 0 {
                p.annuler("x").expect("annuler");
                dit("annule");
                p.retablir("x").expect("retablir");
                dit("retabli")
            }
            p.vider_corbeille().expect("vider");
        } else {
            let b = p.docs[&l[0]].contenu.clone();
            let n: Vec<_> = b[1..].iter().map(|x| Nouveau {
                id: uuid::Uuid::new_v4(),
                copie_de: Some(l[0]),
                champs: c(json!({ "contenu": [x] }))
            }).collect();
            a[0].enfants.extend(n.iter().map(|x| Noeud::feuille(x.id)));
            p.operer(Operation {
                nom: "scinder".into(),
                arbre: Some(a),
                nouveaux: n,
                modifs: vec![Modif { id: l[0], champs: c(json!({ "contenu": [b[0]] })) }],
                ..Default::default()
            }).expect("scission");
            dit("scission");
            if tour % 5 == 0 { p.annuler("x").expect("annuler"); dit("annule") }
        }
    }
}
