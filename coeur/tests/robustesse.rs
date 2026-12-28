//! Projets abîmés, malveillants ou mal rangés, pannes d'écriture : rien ne doit se perdre, ni sortir du projet, ni paniquer.
use coeur::{atomique, compilation, echange, erreur::Res, modele::*, projet::*, sauvegarde};
use serde_json::{json, Value};
use std::{
    fs,
    io::Write,
    os::unix::fs::{symlink, PermissionsExt},
    panic::{catch_unwind, AssertUnwindSafe},
    path::{Path, PathBuf}
};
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
/// Retouche un fichier JSON du projet comme le ferait un programme étranger.
fn retoucher(c: &Path, f: impl FnOnce(&mut Value)) {
    let mut v: Value = serde_json::from_slice(&fs::read(c).unwrap()).unwrap();
    f(&mut v);
    fs::write(c, serde_json::to_vec(&v).unwrap()).unwrap();
}

#[test] fn extension_piegee_hors_du_projet() {
    let d = tempfile::tempdir().unwrap();
    let secret = d.path().join("secret.txt");
    fs::write(&secret, "privé").unwrap();
    let mut p = neuf(d.path());
    let (man, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let i = doc(&mut p, man.corbeille, "Piège", "x");
    drop(p);
    // `medias/{id}.` puis un chemin qui remonte : il faut que le premier dossier existe.
    fs::create_dir_all(racine.join("medias").join(format!("{i}.x"))).unwrap();
    retoucher(&racine.join("documents").join(format!("{i}.json")), |v| {
        v["genre"] = "media".into();
        v["fichier"] = json!({ "nom": "photo.png", "ext": "x/../../../secret.txt" });
    });
    let (mut p, _) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap();
    assert!(p.media(i).is_err(), "lecture hors du projet");
    p.vider_corbeille().unwrap();
    assert_eq!(fs::read_to_string(&secret).unwrap(), "privé", "effacement hors du projet");
}
#[test] fn racine_absente_du_classeur() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let i = doc(&mut p, r.manuscrit, "Chapitre", "Marthe arrive.");
    drop(p);
    retoucher(&racine.join("projet.json"), |v| {
        let garde: Vec<Value> = v["arbre"].as_array()
            .unwrap()
            .iter()
            .filter(|n| n["id"] == json!(r.manuscrit))
            .cloned()
            .collect();
        // Le manuscrit deux fois, les autres racines envolées.
        v["arbre"] = json!([garde[0], garde[0]]);
    });
    let (mut p, _) = Projet::ouvrir(&racine, false, lieux(d.path())).expect("s'ouvre");
    assert_eq!(
        p.manifeste.arbre.iter().map(|n| n.id).filter(|i| r.liste().contains(i)).collect::<Vec<_>>(),
        r.liste().to_vec()
    );
    let mut ids = vec![];
    p.manifeste.arbre.iter().for_each(|n| n.ids(&mut ids));
    assert_eq!(ids.iter().filter(|x| **x == i).count(), 1, "une seule fois");
    p.vider_corbeille().unwrap();
    doc(&mut p, r.recherche, "Suite", "On travaille encore.");
}
#[test] fn manifeste_illisible() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let a = doc(&mut p, r.manuscrit, "Premier", "Un.");
    drop(p);
    drop(Projet::ouvrir(&racine, false, lieux(d.path())).unwrap());
    let (mut p, _) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap();
    let b = doc(&mut p, r.manuscrit, "Second", "Deux.");
    drop(p);
    for abime in ["", "{\"format\":5,\"id\":", "[]"] {
        fs::write(racine.join("projet.json"), abime).unwrap();
        let (p, rap) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap_or_else(|e| panic!("« {abime} » : {e}"));
        assert!(rap.secours, "l'interface est prévenue");
        assert_eq!(p.manifeste.titre, "Essai");
        assert!(p.docs.contains_key(&a) && p.docs.contains_key(&b), "aucun document perdu");
        let mut ids = vec![];
        p.manifeste.arbre.iter().for_each(|n| n.ids(&mut ids));
        assert!(ids.contains(&a) && ids.contains(&b), "tous dans le classeur");
        assert!(fs::read_dir(racine.join("conflits")).unwrap().count() > 0, "le fichier abîmé est gardé");
    }
    // Un format trop récent n'est pas un fichier abîmé.
    fs::write(racine.join("projet.json"), "{\"format\":999}").unwrap();
    assert_eq!(Projet::ouvrir(&racine, false, lieux(d.path())).err().unwrap().code, "format_trop_recent");
}
#[test] fn index_impossible_a_ecrire() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    doc(&mut p, r.manuscrit, "Chapitre", "Marthe arrive.");
    drop(p);
    let l = Lieux { cache: d.path().join("fichier"), archives: d.path().join("archives") };
    fs::write(&l.cache, "pas un dossier").unwrap();
    let (p, _) = Projet::ouvrir(&racine, false, l).expect("l'index n'est jamais indispensable");
    assert_eq!(p.chercher("marthe", &Default::default()).unwrap().len(), 1, "et la recherche marche");
}
#[test] fn sauvegarde_sans_fin() {
    let d = tempfile::tempdir().unwrap();
    let p = neuf(d.path());
    symlink("..", p.racine.join("boucle")).unwrap();
    symlink("absent", p.racine.join("casse")).unwrap();
    let c = p.sauvegarder(3).unwrap().expect("la sauvegarde se fait");
    let z = zip::ZipArchive::new(fs::File::open(&c).unwrap()).unwrap();
    assert!(z.len() < 20, "{} entrées", z.len());
}
#[test] fn sauvegarde_dans_le_projet() {
    let d = tempfile::tempdir().unwrap();
    let p = neuf(d.path());
    assert_eq!(sauvegarde::archiver(&p.racine, &p.racine.join("copie.zip")).unwrap_err().code, "dans_le_projet");
}
#[test] fn restauration_interrompue() {
    let d = tempfile::tempdir().unwrap();
    let (a, cible) = (d.path().join("a.zip"), d.path().join("Rendu.catulla"));
    let mut z = zip::ZipWriter::new(fs::File::create(&a).unwrap());
    let o = zip::write::SimpleFileOptions::default();
    z.start_file("projet.json", o).unwrap();
    z.write_all(b"{}").unwrap();
    z.start_file("../dehors.txt", o).unwrap();
    z.write_all(b"x").unwrap();
    z.finish().unwrap();
    assert!(sauvegarde::restaurer(&a, &cible).is_err());
    assert!(!d.path().join("dehors.txt").exists());
    assert!(!cible.exists(), "rien d'à moitié rendu");
    assert_eq!(fs::read_dir(d.path()).unwrap().count(), 1, "aucun reste");
}
#[test] fn archive_demesuree() {
    let d = tempfile::tempdir().unwrap();
    let a = d.path().join("bombe.zip");
    let mut z = zip::ZipWriter::new(fs::File::create(&a).unwrap());
    let o = zip::write::SimpleFileOptions::default();
    z.start_file("projet.json", o).unwrap();
    z.write_all(b"{}").unwrap();
    z.start_file("documents/enorme.json", o).unwrap();
    let bloc = vec![b' '; 1 << 20];
    for _ in 0..300 { z.write_all(&bloc).unwrap() }
    z.finish().unwrap();
    assert!(fs::metadata(&a).unwrap().len() < 1 << 20);
    assert_eq!(sauvegarde::restaurer_borne(&a, &d.path().join("R"), 100 << 20).unwrap_err().code, "archive");
    assert!(!d.path().join("R").exists());
}
#[test] fn ecriture_garde_les_droits() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("f.json");
    fs::write(&c, "a").unwrap();
    fs::set_permissions(&c, fs::Permissions::from_mode(0o600)).unwrap();
    atomique::ecrire(&c, b"b").unwrap();
    assert_eq!(fs::metadata(&c).unwrap().permissions().mode() & 0o777, 0o600);
}
#[test] fn document_illisible_en_lecture_seule() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let (a, b) = (doc(&mut p, r.manuscrit, "Fermé", "Un."), doc(&mut p, r.manuscrit, "Ouvert", "Deux."));
    drop(p);
    let c = racine.join("documents").join(format!("{a}.json"));
    fs::set_permissions(&c, fs::Permissions::from_mode(0o0)).unwrap();
    if fs::read(&c).is_ok() { return } // Le superutilisateur lit tout : rien à essayer.
    let e = Projet::ouvrir(&racine, false, lieux(d.path())).err().expect(
        "en écriture, on ne remplace pas ce qu'on n'a pas lu"
    );
    assert!(e.detail.contains(&a.to_string()), "l'erreur nomme le fichier : {e}");
    let (p, rap) = Projet::ouvrir(&racine, true, lieux(d.path())).expect("en lecture seule, le reste se lit");
    assert_eq!(rap.illisibles, [a]);
    assert!(p.docs[&b].texte().contains("Deux"));
}

// ——— Fichiers abîmés au hasard ———
/// Tirage reproductible, sans dépendance.
struct Hasard(u64);
impl Hasard {
    fn n(&mut self, max: usize) -> usize {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        ((self.0 >> 33) as usize) % max.max(1)
    }
}
fn abimer(o: &[u8], h: &mut Hasard) -> Vec<u8> {
    let mut v = o.to_vec();
    for _ in 0..1 + h.n(6) {
        if v.is_empty() { break }
        let i = h.n(v.len());
        match h.n(5) {
            0 => v[i] = h.n(256) as u8,
            1 => { v.truncate(i); }
            2 => { let j = (i + h.n(40)).min(v.len()); v.drain(i..j); }
            3 => {
                let j = (i + h.n(60)).min(v.len());
                let m = v[i..j].to_vec();
                let k = h.n(v.len());
                v.splice(k..k, m);
            }
            _ => {
                let s: [&[u8]; 8] = [
                    b"{",
                    b"}",
                    b"\\",
                    b"<",
                    b"\"",
                    b"\xe2\x80",
                    b"-2147483648",
                    b"99999999999999999999"
                ];
                let x = s[h.n(8)].to_vec();
                v.splice(i..i, x);
            }
        }
    }
    v
}
/// Aucune panique, quel que soit le contenu : une erreur dite, ou un texte lu.
fn endurer(nom: &str, essais: u64, mut f: impl FnMut(&mut Hasard)) {
    for g in 0..essais {
        let mut h = Hasard(g.wrapping_mul(7919) + 1);
        assert!(catch_unwind(AssertUnwindSafe(|| f(&mut h))).is_ok(), "{nom} : panique au tirage {g}");
    }
}
fn corpus(n: &str) -> Vec<u8> {
    fs::read(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/corpus").join(n)).unwrap()
}
/// Abîme une partie d'un document compressé, puis le recompresse : le lecteur XML la voit, pas seulement le lecteur d'archives.
fn abimer_partie(o: &[u8], partie: &str, h: &mut Hasard) -> Vec<u8> {
    let mut z = zip::ZipArchive::new(std::io::Cursor::new(o)).unwrap();
    let mut w = zip::ZipWriter::new(std::io::Cursor::new(vec![]));
    for i in 0..z.len() {
        let mut f = z.by_index(i).unwrap();
        let (nom, mut c) = (f.name().unwrap().into_owned(), vec![]);
        std::io::Read::read_to_end(&mut f, &mut c).unwrap();
        w.start_file(
            &nom,
            zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored)
        ).unwrap();
        w.write_all(&if nom == partie { abimer(&c, h) } else { c }).unwrap();
    }
    w.finish().unwrap().into_inner()
}
#[test] fn hasard_rtf() {
    let l: Vec<Vec<u8>> = ["libreoffice.rtf", "titres.rtf"].iter().map(|n| corpus(n)).collect();
    endurer("rtf", 1500, |h| {
        let i = h.n(l.len());
        let _ = echange::rtf::lire(&abimer(&l[i], h), &Default::default());
    });
}
#[test] fn hasard_docx() {
    let o = corpus("relu.docx");
    endurer("docx", 250, |h| {
        let q = ["word/document.xml", "word/footnotes.xml", "word/styles.xml", "word/comments.xml"][h.n(4)];
        let _ = echange::docx::lire(&abimer_partie(&o, q, h));
    });
    endurer("docx brut", 150, |h| { let _ = echange::docx::lire(&abimer(&o, h)); });
}
#[test] fn hasard_odt() {
    let o = corpus("relu.odt");
    endurer("odt", 250, |h| {
        let q = ["content.xml", "styles.xml"][h.n(2)];
        let _ = echange::odt::lire(&abimer_partie(&o, q, h));
    });
}
#[test] fn hasard_markdown() {
    let t = "# Titre\n\nUn *deux* **trois** [lien](https://exemple.org) et [^1].\n\n> Citation\n> > dedans\n\n- a\n  - b\n\n[^1]: note\n\n***\n\n```\ncode\n```\n";
    endurer("markdown", 1500, |h| {
        let o = abimer(t.as_bytes(), h);
        let _ = echange::markdown::lire(&echange::decoder(&o).0);
    });
}
#[test] fn imbrications_profondes() {
    let n = 200_000;
    for t in ["{\\rtf1 ".to_string() + &"{".repeat(n), format!("{{\\rtf1 {}a{}}}", "{\\b ".repeat(n), "}".repeat(n))] {
        let _ = echange::rtf::lire(t.as_bytes(), &Default::default());
    }
    for t in [">".repeat(20_000), "- ".repeat(5_000), "*a ".repeat(20_000), "[".repeat(20_000)] {
        let _ = echange::markdown::lire(&t);
    }
}
/// Un document et un manifeste au contenu imprévu : ouverture, recherche et compilation tiennent.
#[test] fn hasard_projet() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let (r, racine) = (p.manifeste.racines.clone(), p.racine.clone());
    let i = p.creer_document(Genre::Texte, "Chapitre", r.manuscrit, 0).unwrap().id;
    let riche = json!([{ "type": "paragraphe", "attrs": { "style": "corps" }, "content": [
        {
            "type": "text",
            "text": "Marthe ",
            "marks": [{ "type": "italique" }, { "type": "revision", "attrs": { "passe": "p1" } }]
        },
        { "type": "note", "content": [{ "type": "text", "text": "Une note." }] },
        { "type": "text", "text": "dort", "marks": [{ "type": "lien", "attrs": { "href": "https://exemple.org" } }] },
        { "type": "saut_ligne" }] },
        { "type": "separateur" }]);
    p.enregistrer(i, json!({ "contenu": riche, "autresNoms": "Marthe, la tante", "champs": { "a": 1 } }).as_object()
            .unwrap()
            .clone()).unwrap();
    drop(p);
    let (cd, cm) = (racine.join("documents").join(format!("{i}.json")), racine.join("projet.json"));
    let (bd, bm) = (fs::read(&cd).unwrap(), fs::read(&cm).unwrap());
    let format = compilation::format::integres().remove(0);
    let mut ouverts = 0;
    endurer("projet", 220, |h| {
        fs::write(&cd, if h.n(2) == 0 { secouer(&bd, h) } else { bd.clone() }).unwrap();
        fs::write(&cm, if h.n(2) == 0 { secouer(&bm, h) } else { bm.clone() }).unwrap();
        let essai: Res<()> = (|| {
            let (mut p, _) = Projet::ouvrir(&racine, false, lieux(d.path()))?;
            let _ = p.chercher("marthe", &Default::default())?;
            let _ = (p.versions(), p.presences(&[i]), p.citations(i));
            for s in [
                compilation::Sortie::Epub,
                compilation::Sortie::Docx,
                compilation::Sortie::Odt,
                compilation::Sortie::Md
            ] {
                let q = compilation::Demande { sortie: s, ..Default::default() };
                let _ = compilation::compiler(&compilation::Source::depuis(&p, &q), &q, &format);
            }
            let r = p.manifeste.racines.clone();
            let _ = p.creer_document(Genre::Texte, "Encore", r.manuscrit, 9);
            let _ = p.annuler("garde");
            let _ = p.vider_corbeille();
            Ok(())
        })();
        if essai.is_ok() { ouverts += 1 }
    });
    assert!(ouverts > 100, "{ouverts} projets ouverts : le tirage essaie bien quelque chose");
}
/// Change des valeurs dans un JSON qui reste bien formé : c'est ainsi qu'un projet abîmé atteint le reste du programme.
fn secouer(o: &[u8], h: &mut Hasard) -> Vec<u8> {
    fn places(v: &mut Value, n: &mut usize, vise: Option<usize>, x: &Value) {
        if Some(*n) == vise { *v = x.clone(); }
        *n += 1;
        match v {
            Value::Array(l) => l.iter_mut().for_each(|e| places(e, n, vise, x)),
            Value::Object(m) => m.values_mut().for_each(|e| places(e, n, vise, x)),
            _ => {}
        }
    }
    let mut v: Value = serde_json::from_slice(o).unwrap();
    for _ in 0..1 + h.n(3) {
        let x = [
            json!(null),
            json!([]),
            json!({}),
            json!(-1),
            json!(1e300),
            json!(""),
            json!("é\u{0}\u{202e}"),
            json!([[[]]]),
            json!(true),
            json!({ "type": "text" }),
            json!([{ "type": "note", "content": 3 }])
        ][h.n(11)].clone();
        let mut n = 0;
        places(&mut v, &mut n, None, &x);
        let vise = 1 + h.n(n);
        n = 0;
        places(&mut v, &mut n, Some(vise), &x);
    }
    serde_json::to_vec(&v).unwrap()
}
/// Un projet Scrivener abîmé : un bilan ou une erreur, jamais une panique, et l'original n'est pas touché.
#[test]
fn hasard_scrivener() {
    let d = tempfile::tempdir().unwrap();
    let s = d.path().join("P.scriv");
    let (a, b) = (Uuid::new_v4(), Uuid::new_v4());
    for i in [a, b] { fs::create_dir_all(s.join("Files/Data").join(i.to_string())).unwrap(); }
    fs::write(s.join("Files/version.txt"), "23").unwrap();
    let plan = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?><ScrivenerProject Version=\"2.0\"><Binder><BinderItem UUID=\"{a}\" Type=\"DraftFolder\" Created=\"2024-01-01 10:00:00 +0100\"><Title>Manuscrit</Title><Children><BinderItem UUID=\"{b}\" Type=\"Text\" Created=\"2024-01-01 10:00:00 +0100\"><Title>Un</Title><MetaData><LabelID>1</LabelID><IncludeInCompile>Yes</IncludeInCompile></MetaData></BinderItem></Children></BinderItem></Binder><LabelSettings><Labels><Label ID=\"1\" Color=\"1.0 0.5 0.0\">Rouge</Label></Labels></LabelSettings></ScrivenerProject>"
    );
    let texte = corpus("titres.rtf");
    let (cp, ct) = (s.join("P.scrivx"), s.join("Files/Data").join(b.to_string()).join("content.rtf"));
    let mut lus = 0;
    endurer("scrivener", 300, |h| {
        let p = if h.n(3) > 0 { abimer(plan.as_bytes(), h) } else { plan.clone().into_bytes() };
        fs::write(&cp, &p).unwrap();
        fs::write(&ct, if h.n(2) == 0 { abimer(&texte, h) } else { texte.clone() }).unwrap();
        let cible = d.path().join("Repris.catulla");
        let _ = fs::remove_dir_all(&cible);
        if echange::scriv::importer(&s, &cible, "Images").is_ok() {
            lus += 1;
            Projet::ouvrir(&cible, false, lieux(d.path())).unwrap_or_else(|e| panic!(
                "projet repris qui ne s'ouvre pas : {e}"
            ));
        } else { assert!(!cible.exists(), "un import manqué ne laisse rien") }
        assert_eq!(fs::read(&cp).unwrap(), p);
    });
    assert!(lus > 60, "{lus} imports réussis : le tirage essaie bien quelque chose");
}
/// Balises, code Typst, caractères de contrôle ou de sens d'écriture : chaque format reste bien formé et garde le texte.
#[test]
fn textes_pieges_compiles() {
    let pieges = [
        "<b>&amp;</b> ]]> <!-- \"' --> <?x ?>",
        "#panic(\"non\") #read(\"/etc/passwd\") $x^2$ *a* _b_ `c` \\ ~ @ref <etiq> // rien /* rien",
        "nul\u{0} cloche\u{7} échappe\u{1b}[31m saut\u{b} page\u{c}",
        "sens\u{202e}inverse\u{202c} joint\u{200d} \u{feff}bom \u{fffe}\u{ffff}",
        "👩‍👩‍👧‍👦 𝕏 e\u{301} ﷽ \u{e000}",
        "[x](javascript:alert(1)) ![i](y) # * - 1. > | `",
        "=== \t\u{a0}\u{202f}\u{2028}\u{2029} fin",
        "\\input{x} %s {0} ${a} \r\n\r"
    ];
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let r = p.manifeste.racines.clone();
    for (n, t) in pieges.iter().enumerate() {
        let i = p.creer_document(Genre::Texte, t, r.manuscrit, n).unwrap().id;
        let c = json!([{ "type": "paragraphe", "attrs": { "style": "corps" }, "content": [
            {
                "type": "text",
                "text": t,
                "marks": [{ "type": "lien", "attrs": { "href": format!("https://exemple.org/\"><script>{n}") } }]
            },
            { "type": "note", "content": [{ "type": "text", "text": t }] },
            { "type": "text", "text": "témoin", "marks": [{ "type": "gras" }] }] }]);
        p.enregistrer(i, json!({ "contenu": c, "synopsis": t }).as_object().unwrap().clone()).unwrap();
    }
    p.regler(json!({ "titre": pieges[0], "auteur": pieges[1] }).as_object().unwrap().clone()).unwrap();
    let formats = compilation::format::integres();
    for s in [
        compilation::Sortie::Docx,
        compilation::Sortie::Odt,
        compilation::Sortie::Epub,
        compilation::Sortie::Html,
        compilation::Sortie::Pdf,
        compilation::Sortie::Md
    ] {
        for f in &formats {
            let q = compilation::Demande { sortie: s, ..Default::default() };
            let (o, _) = compilation::compiler(
                &compilation::Source::depuis(&p, &q),
                &q,
                f
            ).unwrap_or_else(|e| panic!("{s:?}, {} : {e}", f.nom));
            assert!(!o.is_empty());
            if s == compilation::Sortie::Html {
                let h = String::from_utf8(o).unwrap();
                assert!(
                    !h.contains("<script>") && !h.contains("javascript:alert(1)\""),
                    "balise ou lien actif dans la page"
                );
                continue;
            }
            if !matches!(
                s,
                compilation::Sortie::Docx | compilation::Sortie::Odt | compilation::Sortie::Epub
            ) { continue }
            let mut z = zip::ZipArchive::new(std::io::Cursor::new(o)).unwrap();
            let mut temoins = 0;
            for i in 0..z.len() {
                let mut e = z.by_index(i).unwrap();
                let nom = e.name().unwrap().into_owned();
                if ![".xml", ".rels", ".xhtml", ".opf", ".ncx"].iter().any(|x| nom.ends_with(x)) { continue }
                let mut t = String::new();
                std::io::Read::read_to_string(&mut e, &mut t).unwrap();
                let x = roxmltree::Document::parse_with_options(&t, roxmltree::ParsingOptions {
                    allow_dtd: true,
                    ..Default::default()
                });
                assert!(x.is_ok(), "{s:?}, {} : {nom} mal formé : {}", f.nom, x.unwrap_err());
                temoins += t.matches("témoin").count();
            }
            // Un format qui ne montre que les synopsis n'a pas les textes.
            if !f.nom.contains("Synopsis") {
                assert!(temoins >= pieges.len(), "{s:?}, {} : {temoins} textes sur {}", f.nom, pieges.len());
            }
        }
    }
}
/// Annuler une fusion ou une modification ne remplace jamais ce qui a été écrit depuis dans les notes ou le synopsis.
#[test] fn annuler_epargne_notes_et_synopsis() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    let id = p.creer_document(Genre::Texte, "s", m, 0).unwrap().id;
    let note = |s: &str| json!([{
        "type": "paragraphe",
        "attrs": { "style": "corps" },
        "content": [{ "type": "text", "text": s }]
    }]);
    let champs = |v: Value| v.as_object().unwrap().clone();
    p.enregistrer(id, champs(json!({ "notes": note("avant"), "synopsis": "avant" }))).unwrap();
    p.operer(coeur::operations::Operation {
        nom: "fusionner".into(),
        modifs: vec![coeur::operations::Modif {
            id,
            champs: champs(json!({ "notes": note("réunies"), "synopsis": "réunis", "titre": "t" }))
        }],
        ..Default::default()
    }).unwrap();
    p.annuler("garde").unwrap();
    assert_eq!(
        (p.docs[&id].synopsis.as_str(), p.docs[&id].titre.as_str()),
        ("avant", "s"),
        "rien retouché : tout revient"
    );
    p.retablir("garde").unwrap();
    assert_eq!(p.docs[&id].synopsis, "réunis");
    p.enregistrer(id, champs(json!({
        "notes": note("réunies, puis reprises"),
        "synopsis": "réunis, repris"
    }))).unwrap();
    for tour in 0..2 {
        p.annuler("garde").unwrap();
        assert_eq!(p.docs[&id].titre, "s", "tour {tour}");
        assert_eq!(p.docs[&id].synopsis, "réunis, repris");
        p.retablir("garde").unwrap();
        assert_eq!(p.docs[&id].titre, "t");
        assert_eq!(json!(p.docs[&id].notes), note("réunies, puis reprises"));
    }
}
/// Une version gardée protège son document : annuler jusqu'à sa création ne doit pas l'emporter avec lui.
#[test] fn annuler_une_creation_garde_les_versions() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    let texte = |s: &str| json!([{
        "type": "paragraphe",
        "attrs": { "style": "corps" },
        "content": [{ "type": "text", "text": s }]
    }]);
    let champs = |s: &str| json!({ "contenu": texte(s) }).as_object().unwrap().clone();
    let id = p.creer_document(Genre::Texte, "s", m, 0).unwrap().id;
    p.operer(coeur::operations::Operation {
        nom: "remplacer".into(),
        modifs: vec![coeur::operations::Modif { id, champs: champs("remplacé") }],
        ..Default::default()
    }).unwrap();
    p.enregistrer(id, champs("une page écrite ensuite")).unwrap();
    p.annuler("garde").unwrap();
    assert_eq!(p.instantanes(id).unwrap().len(), 1);
    p.annuler("garde").unwrap();
    let l = p.instantanes(id).unwrap();
    assert!(p.docs.contains_key(&id) && l.len() == 1, "le document reste à la corbeille, avec sa version");
    assert_eq!(json!(p.instantane(id, l[0].id).unwrap().document.contenu), texte("une page écrite ensuite"));
    p.retablir("garde").unwrap();
    assert!(p.doc(id).is_ok());
}
fn json_de(s: &str) -> serde_json::Map<String, Value> { serde_json::from_str(s).unwrap() }
/// Titre, statut, champs : ce qui a été changé à la main depuis une opération n'est défait ni par « annuler », ni par « rétablir ».
#[test] fn annuler_epargne_tous_les_champs() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    let id = doc(&mut p, m, "A", "texte");
    p.enregistrer(id, json_de(r#"{"champs":{"lieu":"port","heure":"midi"}}"#)).unwrap();
    p.operer(coeur::operations::Operation {
        nom: "modifier".into(),
        modifs: vec![coeur::operations::Modif {
            id,
            champs: json_de(
                r#"{"titre":"B","statut":"fait","motsCles":["mer"],"champs":{"lieu":"digue","heure":"soir"}}"#
            )
        }],
        ..Default::default()
    }).unwrap();
    p.enregistrer(id, json_de(r#"{"titre":"C","champs":{"lieu":"phare","heure":"soir"}}"#)).unwrap();
    let dit = |p: &Projet| {
        let x = &p.docs[&id];
        (x.titre.clone(), x.statut.clone(), x.mots_cles.len(), x.champs["lieu"].clone(), x.champs["heure"].clone())
    };
    for tour in 0..2 {
        p.annuler("garde").unwrap();
        assert_eq!(dit(&p), ("C".into(), None, 0, json!("phare"), json!("midi")), "annulé, tour {tour}");
        p.retablir("garde").unwrap();
        assert_eq!(
            dit(&p),
            ("C".into(), Some("fait".into()), 1, json!("phare"), json!("soir")),
            "rétabli, tour {tour}"
        );
    }
    p.annuler("garde").unwrap();
    p.enregistrer(id, json_de(r#"{"titre":"D"}"#)).unwrap();
    p.retablir("garde").unwrap();
    assert_eq!(p.docs[&id].titre, "D");
}
/// Un fichier changé par un autre programme est repris, mais ce que Catulla contenait reste parmi les versions.
#[test] fn fichier_change_ailleurs_garde_l_ancien() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    let id = doc(&mut p, m, "A", "écrit ici");
    let c = p.racine.join("documents").join(format!("{id}.json"));
    retoucher(&c, |v| v["contenu"] = json!([para("venu d’ailleurs")]));
    assert_eq!(p.relire_externes("garde").unwrap(), [id]);
    assert_eq!(p.docs[&id].texte(), "venu d’ailleurs\n");
    let l = p.instantanes(id).unwrap();
    assert_eq!((l.len(), l[0].titre.as_str()), (1, "garde"));
    assert_eq!(p.instantane(id, l[0].id).unwrap().document.texte(), "écrit ici\n");
    // Réécrit sans rien changer (une synchronisation) : rien à garder.
    retoucher(&c, |v| v["modifie"] = json!(1));
    p.relire_externes("garde").unwrap();
    assert_eq!(p.instantanes(id).unwrap().len(), 1);
    // La version ne peut pas s'écrire : le texte d'ici n'est pas remplacé, et le prochain enregistrement garde les deux.
    let autre = doc(&mut p, m, "B", "ici");
    retoucher(&p.racine.join("documents").join(format!("{autre}.json")), |v| v["contenu"] = json!([para("ailleurs")]));
    let v = p.racine.join("instantanes");
    fs::set_permissions(&v, fs::Permissions::from_mode(0o555)).unwrap();
    assert!(p.relire_externes("garde").unwrap().is_empty());
    assert_eq!(p.docs[&autre].texte(), "ici\n");
    fs::set_permissions(&v, fs::Permissions::from_mode(0o755)).unwrap();
    let r = p.enregistrer(autre, json!({ "contenu": [para("ici, encore")] }).as_object().unwrap().clone()).unwrap();
    assert_eq!(p.instantane(autre, r.conflit.unwrap()).unwrap().document.texte(), "ailleurs\n");
}
/// Un fichier devenu illisible après l'ouverture n'est pas écrasé : il va dans `conflits/`.
#[test] fn fichier_illisible_mis_de_cote() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    let id = doc(&mut p, m, "A", "avant");
    let c = p.racine.join("documents").join(format!("{id}.json"));
    for f in [&c, &p.racine.join("projet.json")] { fs::set_permissions(f, fs::Permissions::from_mode(0o000)).unwrap(); }
    p.enregistrer(id, json!({ "contenu": [para("après")] }).as_object().unwrap().clone()).unwrap();
    p.creer_document(Genre::Texte, "B", m, 0).unwrap();
    let l: Vec<_> = fs::read_dir(p.racine.join("conflits")).unwrap().flatten().map(|e| e.path()).collect();
    assert_eq!(l.len(), 2, "{l:?}");
    for f in &l { fs::set_permissions(f, fs::Permissions::from_mode(0o644)).unwrap(); }
    assert!(l.iter().any(|f| fs::read_to_string(f).unwrap().contains("avant")));
    assert!(fs::read_to_string(&c).unwrap().contains("après"));
}
/// Tant que l'écriture est refusée, elle se retente : le texte venu d'ailleurs ne se garde qu'une fois, et le conflit est dit à la fin.
#[test] fn ecriture_retentee_garde_une_seule_version() {
    let d = tempfile::tempdir().unwrap();
    let mut p = neuf(d.path());
    let m = p.manifeste.racines.manuscrit;
    let id = doc(&mut p, m, "A", "ici");
    let dossier = p.racine.join("documents");
    retoucher(&dossier.join(format!("{id}.json")), |v| v["contenu"] = json!([para("ailleurs")]));
    fs::set_permissions(&dossier, fs::Permissions::from_mode(0o555)).unwrap();
    let suite = json!({ "contenu": [para("ici, encore")] }).as_object().unwrap().clone();
    for _ in 0..4 { assert!(p.enregistrer(id, suite.clone()).is_err()); }
    fs::set_permissions(&dossier, fs::Permissions::from_mode(0o755)).unwrap();
    let r = p.enregistrer(id, suite).unwrap();
    let l = p.instantanes(id).unwrap();
    assert_eq!((l.len(), Some(l[0].id)), (1, r.conflit));
    assert_eq!(p.docs[&id].texte(), "ici, encore\n");
}
