//! Pour regarder les fiches et le plan imprimés : `fiches DOSSIER` crée le projet d'exemple dans un dossier vide et y pose les PDF.
use coeur::{compilation::{fiches::{self, Mots, Tirage}, pdf}, modeles, projet::Lieux};
use std::path::PathBuf;
fn main() {
    let d = PathBuf::from(std::env::args().nth(1).expect("dossier"));
    let l = Lieux { cache: d.join("cache"), archives: d.join("archives") };
    let p = modeles::creer(&d, "exemple", true, &d.join("Exemple.catulla"), "Le dernier feu", l).unwrap();
    for (nom, fiches, par_feuille) in [("fiches-8", true, 8), ("fiches-4", true, 4), ("plan", false, 0)] {
        let t = Tirage {
            fiches,
            ids: vec![p.manifeste.racines.manuscrit, p.manifeste.racines.recherche],
            par_feuille,
            details: true,
            titre: "Le dernier feu".into(),
            mots: Mots {
                sans_titre: "Sans titre".into(),
                suite: "(suite)".into(),
                mots: "{n} mots".into(),
                un_mot: "1 mot".into(),
                etiquette: "Étiquette".into(),
                statut: "Statut".into(),
                longueur: "Longueur".into()
            }
        };
        let x = pdf::mettre_en_pages(fiches::source(&p, &t).unwrap()).unwrap();
        std::fs::write(d.join(format!("{nom}.pdf")), pdf::octets("exemple", &x, None).unwrap()).unwrap();
    }
}
