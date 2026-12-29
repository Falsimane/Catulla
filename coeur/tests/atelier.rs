//! Styles du projet, modèles, historique d'écriture, séparateurs, citations d'une fiche, commentaires Word.
use coeur::{
    compilation::{format::*, livre::*, *},
    echange,
    historique::Jour,
    modele::*,
    modeles,
    operations,
    projet::*
};
use serde_json::{json, Map, Value};
use std::{collections::BTreeMap, fs, io::Read, path::Path};
use uuid::Uuid;
fn p(style: &str, t: &str) -> Value {
    json!({"type": "paragraphe", "attrs": {"style": style}, "content": [{"type": "text", "text": t}]})
}
fn lieux(d: &Path) -> Lieux { Lieux { cache: d.join("cache"), archives: d.join("archives") } }
struct Essai { d: tempfile::TempDir, p: Projet }
impl Essai {
    fn nouveau() -> Self {
        let d = tempfile::tempdir().unwrap();
        Essai { p: Projet::creer(&d.path().join("P.catulla"), "Le Livre", lieux(d.path())).unwrap(), d }
    }
    fn doc(&mut self, g: Genre, t: &str, parent: Uuid, corps: &[Value]) -> Uuid {
        let r = trouver(&mut self.p.manifeste.arbre, parent).unwrap().enfants.len();
        let i = self.p.creer_document(g, t, parent, r).unwrap().id;
        self.poser(i, json!({ "contenu": corps }));
        i
    }
    fn poser(&mut self, i: Uuid, v: Value) { self.p.enregistrer(i, v.as_object().unwrap().clone()).unwrap(); }
    fn man(&self) -> Uuid { self.p.manifeste.racines.manuscrit }
    fn regler(&mut self, v: Value) { self.p.regler(v.as_object().unwrap().clone()).unwrap() }
    fn livre(&self, d: &Demande, f: &Format) -> Livre { assembler(&Source::depuis(&self.p, d), d, f) }
}
fn integre(id: &str) -> Format { integres().into_iter().find(|f| f.id == id).unwrap() }
fn nus(s: Sortie) -> Demande {
    Demande { sortie: s, options: Options { sans_page_de_titre: true, ..Default::default() }, ..Default::default() }
}
fn partie(o: &[u8], n: &str) -> Option<String> {
    let mut z = zip::ZipArchive::new(std::io::Cursor::new(o)).unwrap();
    let mut s = String::new();
    z.by_name(n).ok()?.read_to_string(&mut s).unwrap();
    Some(s)
}

#[test] fn styles_du_projet_dans_le_livre() {
    let mut e = Essai::nouveau(); let m = e.man();
    e.regler(json!({ "styles": [{
        "id": "citation",
        "allure": { "taille": 90, "gauche": 4 }
    }, {
        "id": "s-lettre",
        "nom": "Lettre",
        "base": "citation",
        "allure": { "italique": true }
    }, {
        "id": "s-panneau",
        "nom": "Panneau",
        "base": "corps",
        "allure": { "capitales": true, "aligne": "centre", "avant": 1 }
    }, {
        "id": "s-pensee",
        "nom": "Pensée",
        "caractere": true,
        "allure": { "italique": true }
    }, {
        "id": "s-machine",
        "nom": "Machine",
        "caractere": true,
        "allure": { "police": "fixe" }
    },
        { "id": "../mal", "nom": "Mauvais", "allure": {} },
        { "id": "s-tordu", "nom": "Tordu", "base": "inconnu", "allure": { "taille": "grand" } }] }));
    let pensee = json!({
        "type": "paragraphe",
        "attrs": {"style": "corps"},
        "content": [
            {"type": "text", "text": "Il se dit : "},
            {"type": "text", "text": "jamais", "marks": [{"type": "caractere", "attrs": {"id": "s-pensee"}}]},
            {"type": "text", "text": "retiré", "marks": [{"type": "caractere", "attrs": {"id": "s-parti"}}]}
        ]
    });
    e.doc(Genre::Texte, "Un", m, &[
        p("citation", "Citée."),
        p("s-lettre", "Chère Marthe,"),
        p("s-lettre", "à demain."),
        p("s-panneau", "Défense d’entrer"),
        pensee,
        p("s-parti", "Style retiré."),
        p("s-tordu", "Tordu.")
    ]);
    let f = integre("manuscrit-fr");
    let l = e.livre(&nus(Sortie::Docx), &f);
    let c = f.texte.corps;
    let a = |s: &str| aspect::para(&l.format, s, None);
    assert!((a("citation").taille - c * 0.9).abs() < 0.001);
    assert!((a("citation").gauche - 4.0 * c * 0.9 * 25.4 / 72.0).abs() < 0.01);
    assert_eq!(
        (a("s-lettre").taille, a("s-lettre").gauche, a("s-lettre").italique),
        (a("citation").taille, a("citation").gauche, true),
        "un style suit celui dont il part"
    );
    assert_eq!(a("s-panneau").aligne, Aligne::Centre);
    assert_eq!(a("s-tordu"), a("corps"), "une allure illisible ne change rien");
    let v: Vec<(&str, String, bool, bool)> = l.parties.iter()
        .flat_map(|p| &p.blocs)
        .filter_map(|b| if let Bloc::Para(q) = b {
            Some((q.style, brut(&q.spans, false), q.tete, q.queue))
        } else {
            None
        }).collect();
    assert_eq!(
        v.iter().map(|x| x.0).collect::<Vec<_>>(),
        ["citation", "s-lettre", "s-lettre", "s-panneau", "corps", "corps", "s-tordu"],
        "un style retiré redevient du corps"
    );
    assert_eq!((v[1].2, v[1].3, v[2].2, v[2].3), (true, false, false, true));
    let accents: Vec<(String, u16)> = l.parties.iter()
        .flat_map(|p| &p.blocs)
        .flat_map(|b| if let Bloc::Para(q) = b { q.spans.clone() } else { vec![] })
        .filter_map(|s| if let Span::Texte { t, m, .. } = s { Some((t, m)) } else { None })
        .collect();
    assert!(
        accents.contains(&("jamais".into(), ITALIQUE)) && accents
            .contains(&("retiré".into(), 0)) && accents
            .contains(&("Défense d’entrer".into(), CAPITALES)),
        "{accents:?}"
    );
    let o = rendre(&l, Sortie::Docx).unwrap();
    let (st, doc) = (partie(&o, "word/styles.xml").unwrap(), partie(&o, "word/document.xml").unwrap());
    assert!(
        st.contains("w:styleId=\"Pslettre\"><w:name w:val=\"Lettre\"/><w:basedOn w:val=\"Citation\"/>") && doc
            .matches("<w:pStyle w:val=\"Pslettre\"/>")
            .count() == 2,
        "le style garde son nom dans Word"
    );
    assert!(!st.contains("Mauvais") && !st.contains("Pensée"));
    let css = epub::css(&l, false);
    assert!(css.contains("p.s-lettre{") && css.contains("p.s-panneau.tete{margin-top"), "{css}");
    assert!(epub::page_seule(&l).contains("<p class=\"s-lettre tete\">Chère Marthe,</p>"));
    assert!(texte::markdown(&l).contains("> Chère Marthe,"), "Markdown : le style d’origine");
    assert!(pdf::rendre(&l).unwrap().starts_with(b"%PDF"));
}
#[test] fn styles_redefinis_dans_un_format() {
    let mut e = Essai::nouveau();
    let m = e.man();
    e.regler(json!({
        "styles": [{ "id": "s-lettre", "nom": "Lettre", "base": "citation", "allure": { "italique": true } }]
    }));
    e.doc(Genre::Texte, "Un", m, &[p("citation", "Citée."), p("s-lettre", "Chère Marthe,")]);
    let nu = integre("manuscrit-fr");
    let mut f = nu.clone();
    f.styles.insert("citation".into(), Allure { gauche: Some(6.0), ..Default::default() });
    f.styles.insert("lettre".into(), Allure { italique: Some(false), taille: Some(f32::NAN), ..Default::default() });
    f.styles.insert("vide".into(), Allure::default());
    let f = f.corriger();
    assert_eq!(f.styles.len(), 2);
    let (a, b) = (e.livre(&nus(Sortie::Pdf), &nu), e.livre(&nus(Sortie::Pdf), &f));
    let g = |l: &Livre,
    s: &str| aspect::para(&l.format, s, None);
    assert!(g(&b, "citation").gauche > g(&a, "citation").gauche * 1.5);
    assert_eq!(
        (g(&a, "s-lettre").italique, g(&b, "s-lettre").italique, g(&b, "s-lettre").gauche),
        (true, false, g(&b, "citation").gauche)
    );
    let s = serde_json::to_string(&f).unwrap();
    assert!(!s.contains("feuille") && s.contains("\"styles\":{\"citation\":{\"gauche\":6.0}"));
    let r: Format = serde_json::from_str(&s).unwrap();
    assert_eq!(r.styles, f.styles);
    assert!(
        serde_json::from_str::<Format>("{\"id\":\"ancien\"}").unwrap().styles.is_empty(),
        "un format d’avant se lit"
    );
}
#[test] fn separateur_jamais_compile() {
    let mut e = Essai::nouveau();
    let m = e.man();
    e.doc(Genre::Texte, "Un", m, &[p("corps", "Premier.")]);
    let s = e.doc(Genre::Separateur, "Trait", m, &[p("corps", "INTRUS")]);
    e.doc(Genre::Texte, "Deux", m, &[p("corps", "Second.")]);
    let dessous = e.doc(Genre::Texte, "Dessous", s, &[p("corps", "Rangé sous le trait.")]);
    for contenu in [Contenu::default(), Contenu {
        quoi: "collection".into(),
        ids: vec![s, dessous],
        ..Default::default()
    }] {
        let c = !contenu.tout();
        let t = texte::texte(&e.livre(&Demande { contenu, ..nus(Sortie::Txt) }, &integre("manuscrit-fr")));
        assert!(!t.contains("INTRUS") && !t.contains("Trait"), "{t}");
        assert!(
            t.contains("Rangé sous le trait.") && (c || t.contains("Second.")),
            "ce qui est rangé dessous reste compilé : {t}"
        );
    }
    let d = Demande { liminaires: Some(m), ..nus(Sortie::Txt) };
    assert!(!texte::texte(&e.livre(&d, &integre("manuscrit-fr"))).contains("INTRUS"));
    let c = e.d.path().join("md");
    echange::exporter(&e.p, &[m], &c).unwrap();
    let mut noms = vec![];
    fn va(d: &Path, v: &mut Vec<String>) {
        for x in fs::read_dir(d).unwrap().flatten() {
            if x.path().is_dir() { va(&x.path(), v) } else { v.push(x.file_name().to_string_lossy().into()) }
        }
    }
    va(&c, &mut noms);
    noms.sort();
    assert!(noms.iter().any(|n| n.contains("Un")) && noms.iter().any(|n| n.contains("Deux")), "{noms:?}");
}
#[test] fn commentaires_word() {
    let mut e = Essai::nouveau();
    let m = e.man();
    let c = |i: &str,
    t: &str| json!({"type": "commentaire", "attrs": {"id": i, "texte": t, "date": 1766577600000i64}});
    let k = c("a", "À revoir <vite>\nsinon non.");
    let tx = |t: &str,
    m: Vec<Value>| json!({"type": "text", "text": t, "marks": m});
    e.doc(Genre::Texte, "Un", m, &[
        json!({
            "type": "paragraphe",
            "attrs": {"style": "corps"},
            "content": [
                tx(" Avant ", vec![]),
                tx("commenté ", vec![k.clone()]),
                tx("fort", vec![json!({"type": "gras"}), k.clone(), c("b", "Second")]),
                {"type": "note"}
            ]
        }),
        json!({
            "type": "paragraphe",
            "attrs": {"style": "corps"},
            "content": [
                tx("suite", vec![k.clone()]),
                tx(" barré", vec![json!({"type": "barre"}), c("c", "Sur du barré")]),
                tx(" fin.", vec![])
            ]
        })
    ].map(|mut b: Value| { if let Some(l) = b["content"].as_array_mut() { l.retain(|x| x["type"] != "note") } b }));
    let mut d = nus(Sortie::Docx);
    let f = integre("manuscrit-fr");
    assert!(
        partie(&rendre(&e.livre(&d, &f), Sortie::Docx).unwrap(), "word/comments.xml").is_none(),
        "par défaut, rien ne sort"
    );
    d.options.commentaires = true;
    d.options.barre = Barre::Supprimer;
    let l = e.livre(&d, &f);
    assert_eq!(l.commentaires.len(), 3);
    let o = rendre(&l, Sortie::Docx).unwrap();
    let (x, doc) = (partie(&o, "word/comments.xml").unwrap(), partie(&o, "word/document.xml").unwrap());
    assert!(
        x.contains("À revoir &lt;vite&gt;</w:t>") && x
            .contains("sinon non.") && x
            .contains("w:date=\"2025-12-24T12:00:00Z\""),
        "{x}"
    );
    assert!(partie(&o, "[Content_Types].xml").unwrap()
            .contains("comments+xml") && partie(&o, "word/_rels/document.xml.rels")
            .unwrap()
            .contains("comments.xml"));
    for i in 1..=3 {
        let q = |s: &str| doc.find(&format!("<w:{s} w:id=\"{i}\"/>")).unwrap_or_else(|| panic!("{s} {i}"));
        assert!(q("commentRangeStart") < q("commentRangeEnd") && q("commentRangeEnd") < q("commentReference"));
        assert_eq!(doc.matches(&format!("commentRangeStart w:id=\"{i}\"")).count(), 1);
    }
    assert!(
        doc.find("commentRangeEnd w:id=\"1\"").unwrap() > doc.find("suite").unwrap(),
        "un commentaire sur deux paragraphes finit au second"
    );
    assert!(!doc.contains("barré"));
    d.sortie = Sortie::Epub;
    assert!(e.livre(&d, &f).commentaires.is_empty());
    assert!(!epub::html(&e.livre(&d, &f)).contains("revoir"));
}
#[test] fn citations_d_une_fiche() {
    let mut e = Essai::nouveau();
    let (m, r) = (e.man(), e.p.manifeste.racines.recherche);
    let marthe = e.doc(Genre::Texte, "Marthe Le Goff", r, &[p("corps", "Marthe est née en 1899.")]);
    e.poser(marthe, json!({ "autresNoms": "Marthe, Mme Le Goff ; la patronne de l’Escale" }));
    let ch = e.doc(Genre::Dossier, "Chapitre", m, &[]);
    let a = e.doc(Genre::Texte, "A", ch, &[p(
        "corps",
        "Marthe Le Goff attend. Marthe attend toujours, la patronne de l'Escale !"
    )]);
    e.doc(Genre::Texte, "B", ch, &[p("corps", "marthe en minuscules, Marthes au pluriel.")]);
    let c = e.doc(Genre::Texte, "C", m, &[json!({
        "type": "paragraphe",
        "attrs": {"style": "corps"},
        "content": [{
            "type": "text",
            "text": "elle",
            "marks": [{"type": "lien", "attrs": {"href": format!("catulla:{marthe}")}}]
        }]
    })]);
    let l = e.p.citations(marthe).unwrap();
    assert_eq!(l.iter().map(|x| (x.id, x.n, x.liens)).collect::<Vec<_>>(), [(a, 3, 0), (c, 0, 1)]);
    assert!(l[0].extrait.starts_with("\u{1}Marthe Le Goff\u{2} attend"), "{}", l[0].extrait);
    let n = e.p.presences(&[marthe, a]);
    assert_eq!((n[&marthe], n[&a]), (2, 0), "une scène par texte, noms et liens compris");
    let l = e.p.nommes(&[c, marthe], Some(&[]));
    assert_eq!((l.len(), &l[&a]), (2, &vec![marthe]), "une scène qui ne nomme personne n’est pas rendue");
    let prevue = e.doc(Genre::Texte, "", m, &[]);
    let dit = json!({ "synopsis": "Marthe rentre." }).as_object().unwrap().clone();
    e.p.operer(operations::Operation {
        nom: "x".into(), modifs: vec![operations::Modif { id: prevue, champs: dit }], ..Default::default()
    }).unwrap();
    assert_eq!(
        e.p.nommes(&[marthe], Some(&[]))[&prevue],
        [marthe],
        "le synopsis compte avant que la scène soit écrite"
    );
    assert!(!e.p.nommes(&[marthe], None).contains_key(&prevue));
    let yves = e.doc(Genre::Texte, "Yves Kermeur", r, &[]);
    let seul = e.doc(Genre::Texte, "", m, &[p("texte", "Yves ne dormait pas.")]);
    assert!(!e.p.nommes(&[yves], Some(&[])).contains_key(&seul));
    assert_eq!(
        e.p.nommes(&[marthe, yves], Some(&["".into(), "Yves".into()]))[&seul],
        [yves],
        "le nom court suffit au plan"
    );
    let vide = e.doc(Genre::Texte, "", r, &[]);
    assert!(e.p.citations(vide).unwrap().is_empty());
    let sauvage = e.doc(Genre::Texte, "(?:.*", r, &[]);
    assert!(e.p.citations(sauvage).unwrap().is_empty(), "un titre n’est jamais une expression");
}
#[test] fn historique_par_jour() {
    let mut e = Essai::nouveau();
    let j = |a,
    b,
    t| Jour { ecrits: a, retires: b, total: t, ..Default::default() };
    let un = |k: &str,
    x: Jour| BTreeMap::from([(k.to_string(), x)]);
    assert!(e.p.historique().is_empty());
    e.p.noter_historique(&un("2026-12-24", j(300, 20, 280))).unwrap();
    e.p.noter_historique(&un("2026-12-24", j(100, 0, 380))).unwrap();
    e.p.noter_historique(&BTreeMap::from([
        ("2026-12-24".into(), j(5, 0, 385)),
        ("2026-12-25".into(), j(50, 60, 375))
    ])).unwrap();
    assert_eq!(e.p.historique(), BTreeMap::from([
        ("2026-12-24".into(), j(405, 20, 385)),
        ("2026-12-25".into(), j(50, 60, 375))
    ]));
    assert_eq!(e.p.noter_historique(&un("../../x", j(1, 0, 1))).unwrap_err().code, "json_invalide");
    let c = e.p.racine.join("historique.json");
    fs::write(&c, "{cassé").unwrap();
    assert!(e.p.historique().is_empty());
    e.p.noter_historique(&un("2026-12-26", j(1, 0, 1))).unwrap();
    assert_eq!(e.p.historique().len(), 1);
    assert_eq!(fs::read_dir(e.p.racine.join("conflits")).unwrap().count(), 1, "l’ancien fichier est mis de côté");
}
#[test] fn modeles_fournis() {
    let d = tempfile::tempdir().unwrap();
    let m = d.path().join("modeles");
    let l = modeles::lister(&m);
    assert_eq!(l.iter().map(|x| x.id.as_str()).collect::<Vec<_>>(), ["roman", "nouvelles", "essai", "exemple"]);
    assert!(l.iter().all(|x| x.fourni));
    for i in &l {
        let c = d.path().join(format!("{}.catulla", i.id));
        let p = modeles::creer(&m, &i.id, true, &c, "Mon livre", lieux(d.path())).unwrap();
        assert_eq!(p.manifeste.titre, "Mon livre");
        let ap = modeles::apercu(&m, &i.id, true).unwrap();
        let mut jetes = vec![];
        trouver(&mut p.manifeste.arbre.clone(), p.manifeste.racines.corbeille).unwrap().ids(&mut jetes);
        assert_eq!(ap.len(), p.docs.len() - jetes.len(), "l’aperçu montre tout, sauf la corbeille");
        for (_, t) in &ap { assert!(p.docs.values().any(|d| d.titre == *t), "{t}") }
        assert!(p.docs.len() > 8);
        let r = &p.manifeste.racines;
        let mut a = p.manifeste.arbre.clone();
        let mods: Vec<Uuid> = trouver(&mut a, r.modeles).unwrap().enfants.iter().map(|n| n.id).collect();
        assert!(!mods.is_empty());
        let liees = p.docs.values().filter(|x| x.modele_enfants.is_some_and(|k| mods.contains(&k))).count();
        assert_eq!(liees, mods.len(), "chaque fiche a son dossier");
        // Chaque dossier fourni de la Recherche a son icône, la même dans tous les modèles.
        for n in &trouver(&mut a, r.recherche).unwrap().enfants {
            let x = &p.docs[&n.id];
            let voulue = match x.titre.as_str() {
                "Personnages" => Some("personnage"),
                "Lieux" => Some("lieu"),
                "Idées" => Some("idee"),
                "Documentation" => Some("loupe"),
                _ => x.icone.as_deref()
            };
            assert_eq!(x.icone.as_deref(), voulue, "{}", x.titre);
        }
        drop(p);
        let (p, rap) = Projet::ouvrir(&c, false, lieux(d.path())).unwrap();
        assert!(rap.recuperes.is_empty() && rap.manquants.is_empty() && !rap.migre);
        drop(p);
        assert_eq!(modeles::creer(&m, &i.id, true, &c, "X", lieux(d.path())).err().unwrap().code, "existe_deja");
    }
    assert_eq!(
        modeles::creer(&m, "../roman", false, &d.path().join("z"), "X", lieux(d.path())).err().unwrap().code,
        "introuvable"
    );
    assert!(!d.path().join("z").exists());
}
#[test] fn modele_tire_d_un_projet() {
    let mut e = Essai::nouveau();
    let dos = e.d.path().join("modeles");
    let (m, r) = (e.man(), e.p.manifeste.racines.clone());
    let ch = e.doc(Genre::Dossier, "Chapitre", m, &[]);
    let s = e.doc(Genre::Texte, "Scène", ch, &[p("corps", "Texte secret du roman.")]);
    e.poser(s, json!({
        "synopsis": "Résumé",
        "notes": [p("corps", "Note")],
        "statut": "st-2",
        "icone": "lieu",
        "typeSection": "scene"
    }));
    let fiche = e.doc(Genre::Texte, "Fiche", r.modeles, &[p("soustitre", "Portrait")]);
    let im = e.doc(Genre::Media, "Plan", r.recherche, &[]);
    e.poser(im, json!({ "fichier": { "nom": "plan.png", "ext": "png" } }));
    e.p.deposer_media(im, "png", b"IMAGE").unwrap();
    let jete = e.doc(Genre::Texte, "Jeté", r.corbeille, &[p("corps", "poubelle")]);
    e.p.prendre_instantane(s, "avant").unwrap();
    e.p.noter_historique(&BTreeMap::from([("2026-12-24".into(), Jour { ecrits: 4, ..Default::default() })])).unwrap();
    e.p.apprendre("Kerlouan").unwrap();
    e.regler(json!({
        "styles": [{ "id": "s-lettre", "nom": "Lettre", "base": "citation", "allure": {} }],
        "compilation": {
            "sortie": "epub",
            "copies": { "f": { "id": "f", "nom": "Mien" } },
            "livre": { "titre": "Titre du roman", "auteur": "Ada" }
        }
    }));
    let i = modeles::enregistrer(&e.p, &dos, "Ma saga : tome", "Trois parties", false, false).unwrap();
    assert_eq!(modeles::enregistrer(&e.p, &dos, "Ma saga : tome", "", false, false).unwrap_err().code, "modele_existe");
    let l = modeles::lister(&dos);
    assert_eq!(
        (l.len(), l[4].nom.as_str(), l[4].description.as_str(), &l[4].id),
        (5, "Ma saga : tome", "Trois parties", &i.id)
    );
    assert_eq!(
        modeles::apercu(&dos, &i.id, false).unwrap().iter().map(|x| (x.0, x.1.as_str())).collect::<Vec<_>>(),
        [(0, "Manuscrit"), (1, "Chapitre"), (2, "Scène"), (0, "Recherche"), (1, "Plan"), (0, "Modèles"), (1, "Fiche")]
    );
    let c = e.d.path().join("Neuf.catulla");
    let p2 = modeles::creer(&dos, &i.id, false, &c, "Tome 2", lieux(e.d.path())).unwrap();
    let n = p2.doc(s).unwrap();
    assert_eq!(
        (
            n.titre.as_str(),
            n.contenu.len(),
            n.notes.len(),
            n.synopsis.as_str(),
            n.statut.as_deref(),
            n.icone.as_deref(),
            n.type_section.as_deref()
        ),
        ("Scène", 0, 0, "", None, Some("lieu"), Some("scene"))
    );
    assert_eq!(p2.doc(fiche).unwrap().corps().trim(), "Portrait");
    assert_eq!(p2.media(im).unwrap(), b"IMAGE");
    assert!(p2.doc(jete).is_err());
    assert!(p2.manifeste.id != e.p.manifeste.id && p2.manifeste.titre == "Tome 2");
    assert_eq!(p2.manifeste.reglages["styles"], e.p.manifeste.reglages["styles"]);
    assert_eq!(
        p2.manifeste.reglages["compilation"],
        json!({ "sortie": "epub", "copies": { "f": { "id": "f", "nom": "Mien" } }, "livre": { "auteur": "Ada" } }),
        "formats repris, pas l’état civil du livre"
    );
    assert!(p2.dictionnaire()
            .contains("Kerlouan") && p2
            .historique()
            .is_empty() && p2
            .instantanes(s)
            .unwrap()
            .is_empty());
    assert!(!c.join("modele.json").exists());
    drop(p2);
    modeles::enregistrer(&e.p, &dos, "Ma saga : tome", "Avec textes", true, true).unwrap();
    let c3 = e.d.path().join("Trois.catulla");
    let p3 = modeles::creer(&dos, &i.id, false, &c3, "Tome 3", lieux(e.d.path())).unwrap();
    assert!(p3.doc(s).unwrap().corps().contains("secret"));
    drop(p3);
    assert!(e.p.doc(s).unwrap().corps().contains("secret"), "le projet d’origine n’a pas changé");
    let ex = e.d.path().join("envoi.catulla-modele");
    modeles::exporter(&dos, &i.id, &ex).unwrap();
    let k = modeles::importer(&dos, &ex).unwrap();
    assert!(k.id != i.id && modeles::lister(&dos).len() == 6);
    assert_eq!(k.nom, "Ma saga : tome 2", "deux modèles ne portent pas le même nom");
    modeles::supprimer(&dos, &k.id).unwrap();
    assert_eq!(modeles::lister(&dos).len(), 5);
    fs::write(&ex, "rien").unwrap();
    assert!(modeles::importer(&dos, &ex).is_err());
    let z = e.d.path().join("piege.catulla-modele");
    {
        let mut w = zip::ZipWriter::new(fs::File::create(&z).unwrap());
        use std::io::Write;
        for n in ["projet.json", "../../evade.txt"] {
            w.start_file(n, zip::write::SimpleFileOptions::default()).unwrap();
            w.write_all(b"{}").unwrap()
        }
        w.finish().unwrap();
    }
    assert_eq!(modeles::importer(&dos, &z).unwrap_err().code, "modele_invalide");
}
#[test] fn format_3_converti() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("P.catulla");
    drop(Projet::creer(&c, "P", lieux(d.path())).unwrap());
    let f = c.join("projet.json");
    let mut m: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    m["format"] = 3.into();
    m["reglages"].as_object_mut().unwrap().remove("styles");
    fs::write(&f, serde_json::to_vec(&m).unwrap()).unwrap();
    let (p, r) = Projet::ouvrir(&c, false, lieux(d.path())).unwrap();
    assert!(r.migre);
    assert_eq!((p.manifeste.format, &p.manifeste.reglages["styles"]), (FORMAT, &json!([])));
    assert_eq!(fs::read_dir(d.path().join("archives")).unwrap().count(), 1, "archivé avant conversion");
    let mut n = Map::new();
    n.insert("modeleEnfants".into(), json!(p.manifeste.racines.modeles));
    let mut p = p;
    let i = p.manifeste.racines.recherche;
    p.enregistrer(i, n).unwrap();
    assert_eq!(p.doc(i).unwrap().modele_enfants, Some(p.manifeste.racines.modeles));
}
/// Un projet de la 0.7.0 : seul le numéro change, après une archive ; il empêche l'ancienne version de lire un texte coloré.
#[test] fn format_4_converti_et_versions() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("P.catulla");
    let mut p = Projet::creer(&c, "P", lieux(d.path())).unwrap();
    let (m, r) = (p.manifeste.racines.manuscrit, p.manifeste.racines.recherche);
    let ecrire = |p: &mut Projet,
    i,
    t: &str,
    passe: &str| {
        let mut n = Map::new();
        n.insert("contenu".into(), json!([{
            "type": "paragraphe",
            "content": [{"type": "text", "text": t, "marks": [{"type": "revision", "attrs": {"passe": passe}}]}]
        }]));
        p.enregistrer(i, n).unwrap();
    };
    ecrire(&mut p, m, "un deux trois", "a");
    let v1 = p.prendre_instantane(m, "Avant").unwrap();
    ecrire(&mut p, m, "un deux", "a");
    ecrire(&mut p, r, "quatre", "b");
    std::thread::sleep(std::time::Duration::from_millis(3));
    let v2 = p.prendre_instantane(r, "").unwrap();
    let l = p.versions();
    assert_eq!(l.iter().map(|v| (v.doc, v.id, v.mots)).collect::<Vec<_>>(), [(r, v2, 1), (m, v1, 3)]);
    fs::write(c.join("instantanes").join(m.to_string()).join("abime.json"), "{").unwrap();
    assert_eq!(p.versions().len(), 2, "un fichier abîmé est passé");
    p.supprimer_instantane(r, v2).unwrap();
    assert_eq!(p.versions().len(), 1);
    let parts = coeur::revisions::compter([p.doc(m).unwrap(), p.doc(r).unwrap()].into_iter());
    assert_eq!(parts.iter().map(|x| (x.passe.as_str(), x.mots)).collect::<Vec<_>>(), [("a", 2), ("b", 1)]);
    drop(p);
    let f = c.join("projet.json");
    let mut j: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    j["format"] = 4.into();
    fs::write(&f, serde_json::to_vec(&j).unwrap()).unwrap();
    let (p, x) = Projet::ouvrir(&c, false, lieux(d.path())).unwrap();
    assert!(x.migre && p.manifeste.format == FORMAT);
    assert_eq!(fs::read_dir(d.path().join("archives")).unwrap().count(), 1);
    assert!(p.doc(m).unwrap().corps().contains("un deux"));
}
/// Portraits : contenu vérifié, partagés par une copie, repris par un modèle, effacés avec le dernier document qui les montre.
#[test] fn portraits() {
    let mut e = Essai::nouveau();
    let png = [b"\x89PNG\r\n\x1a\n".as_slice(), &[0; 40]].concat();
    assert_eq!(e.p.deposer_image(b"<svg onload=x>").unwrap_err().code, "media_illisible");
    let autre = [b"\x89PNG\r\n\x1a\n".as_slice(), &[1; 40]].concat();
    let (i, seule) = (e.p.deposer_image(&png).unwrap(), e.p.deposer_image(&autre).unwrap());
    let (man, corb) = (e.man(), e.p.manifeste.racines.corbeille);
    let a = e.doc(Genre::Texte, "Marthe", man, &[]);
    e.poser(a, json!({ "image": i }));
    assert_eq!(e.p.image(a).unwrap(), png);
    let b = Uuid::new_v4();
    let mut arbre = e.p.manifeste.arbre.clone();
    trouver(&mut arbre, corb).unwrap().enfants.push(Noeud { id: b, enfants: vec![], origine: None });
    e.p.operer(operations::Operation {
        nom: "dupliquer".into(),
        arbre: Some(arbre),
        nouveaux: vec![operations::Nouveau { id: b, copie_de: Some(a), champs: Map::new() }],
        ..Default::default()
    }).unwrap();
    assert_eq!(e.p.image(b).unwrap(), png);
    let medias = e.d.path().join("P.catulla/medias");
    let f = medias.join(format!("image-{}.png", i.id));
    e.p.supprimer(&[b]).unwrap();
    assert!(f.is_file(), "l'original la montre encore");
    // Repris par un modèle de projet, puis par le projet qui en vient.
    let m = e.d.path().join("modeles");
    let info = modeles::enregistrer(&e.p, &m, "Avec portraits", "", true, false).unwrap();
    let q = modeles::creer(&m, &info.id, false, &e.d.path().join("Q.catulla"), "Q", lieux(e.d.path())).unwrap();
    assert_eq!(q.image(a).unwrap(), png);
    // Un projet venu d'ailleurs ne fait lire ni effacer aucun autre fichier.
    e.poser(a, json!({ "image": { "id": i.id, "ext": "png/../../../x" } }));
    assert_eq!(e.p.image(a).unwrap_err().code, "fichier_refuse");
    e.poser(a, json!({ "image": i }));
    // À l'ouverture, seules partent les images oubliées depuis longtemps.
    let r = e.d.path().join("P.catulla");
    let f2 = medias.join(format!("image-{}.png", seule.id));
    let Essai { d, p } = e;
    drop(p);
    let p = Projet::ouvrir(&r, false, lieux(d.path())).unwrap().0;
    assert!(f2.is_file());
    drop(p);
    let vieux = std::time::SystemTime::now() - std::time::Duration::from_secs(40 * 86400);
    for x in [&f, &f2] { fs::File::options().write(true).open(x).unwrap().set_modified(vieux).unwrap() }
    let mut p = Projet::ouvrir(&r, false, lieux(d.path())).unwrap().0;
    assert!(f.is_file() && !f2.is_file());
    let mut arbre = p.manifeste.arbre.clone();
    let n = trouver(&mut arbre, man).unwrap().enfants.pop().unwrap();
    trouver(&mut arbre, corb).unwrap().enfants.push(n);
    p.operer(operations::Operation { nom: "jeter".into(), arbre: Some(arbre), ..Default::default() }).unwrap();
    p.supprimer(&[a]).unwrap();
    assert!(!f.exists());
}
/// Vider une liste ou un texte absents quand ils sont vides : défaut jusqu'à la 0.7.0, où retirer le dernier signet échouait.
#[test] fn champs_vides_par_une_operation() {
    let mut e = Essai::nouveau();
    let man = e.man();
    let a = e.doc(Genre::Texte, "Marthe", man, &[]);
    let plein = json!({
        "signets": [{ "genre": "lien", "cible": "https://exemple.fr" }],
        "autresNoms": "Marthou",
        "champs": { "c1": "Rennes" }
    });
    let op = |v: Value| operations::Operation {
        nom: "champs".into(),
        modifs: vec![operations::Modif { id: a, champs: v.as_object().unwrap().clone() }],
        ..Default::default()
    };
    e.p.operer(op(plein.clone())).unwrap();
    e.p.operer(op(json!({ "signets": [], "autresNoms": "", "champs": {} }))).unwrap();
    let d = e.p.doc(a).unwrap();
    assert!(d.signets.is_empty() && d.autres_noms.is_empty() && d.champs.is_empty());
    e.p.annuler("x").unwrap();
    assert_eq!(e.p.doc(a).unwrap().signets.len(), 1);
    e.p.annuler("x").unwrap();
    assert!(e.p.doc(a).unwrap().signets.is_empty());
    e.p.retablir("x").unwrap();
    e.p.retablir("x").unwrap();
    assert!(e.p.doc(a).unwrap().signets.is_empty());
}
