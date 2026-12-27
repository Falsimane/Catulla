//! Compile un projet sans l'application. usage : compiler PROJET FORMAT DEMANDE.json DOSSIER [docx,odt,epub,pdf,html,md,txt]
//! SOURCE=1 garde aussi la source du PDF et le format ; APERCU=1, ce que montre l'écran.
use coeur::{compilation::*, projet::*};
use std::{fs, path::Path, time::Instant};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let d = Path::new(&a[4]);
    fs::create_dir_all(d).unwrap();
    let lieux = Lieux { cache: d.join("cache"), archives: d.join("archives") };
    let (p, _) = Projet::ouvrir(Path::new(&a[1]), std::env::var("ECRIRE").is_err(), lieux).unwrap();
    let f = if a[2].ends_with(format::EXTENSION) {
        format::depuis(&fs::read(&a[2]).unwrap()).unwrap()
    } else {
        format::integres().into_iter().find(|f| f.id == a[2]).expect("format")
    };
    let mut r: Demande = serde_json::from_slice(&fs::read(&a[3]).unwrap()).unwrap();
    for s in a.get(5).map_or("docx,odt,epub,pdf,html,md,txt", |s| s).split(',') {
        r.sortie = serde_json::from_value(s.into()).unwrap();
        let t = Instant::now();
        let src = Source::depuis(&p, &r);
        let copie = t.elapsed().as_millis();
        match compiler(&src, &r, &f) {
            Ok((o, b)) => {
                println!(
                    "{} {s} : {} ms (copie {copie}), {} octets, {} sections, {} mots, {}",
                    a[2],
                    t.elapsed().as_millis(),
                    o.len(),
                    b.sections,
                    b.mots,
                    serde_json::to_string(&b.alertes).unwrap()
                );
                fs::write(d.join(format!("livre.{s}")), o).unwrap()
            }
            Err(e) => println!("{} {s} : ÉCHEC {} {}", a[2], e.code, e.detail)
        }
        if std::env::var("SOURCE").is_ok() && s == "pdf" {
            fs::write(d.join("livre.typ"), pdf::source(&livre::assembler(&src, &r, &f))).unwrap();
            fs::write(d.join("format.json"), serde_json::to_vec(&f).unwrap()).unwrap()
        }
        if std::env::var("APERCU").is_ok() {
            let t = Instant::now();
            let a = apercu(&src, &r, &f, &Default::default()).unwrap();
            println!("aperçu {s} : {} ms", t.elapsed().as_millis());
            fs::write(d.join(format!("apercu.{s}")), a.pages).unwrap();
            fs::write(d.join(format!("apercu-{s}.html")), format!(
                "<style>{}</style><div class=\"livre\">{}</div>",
                a.css,
                a.texte
            )).unwrap()
        }
    }
}
