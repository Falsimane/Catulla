//! Outil de test : crée un projet vide.
fn main() {
    let a: Vec<String> = std::env::args().collect();
    coeur::projet::Projet::creer(a[1].as_ref(), "Essai", coeur::projet::Lieux {
        cache: a[2].clone().into(),
        archives: a[2].clone().into()
    }).unwrap();
}
