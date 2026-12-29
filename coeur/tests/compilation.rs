//! Compilation : assemblage du livre, numéros, variables, formats. Les fichiers produits sont éprouvés par essais/compilation.py.
use coeur::{compilation::{format::*, livre::*, variables::*, *}, modele::*, projet::*};
use serde_json::{json, Value};
use std::fs;
use uuid::Uuid;
fn para(t: &str) -> Value {
    json!({"type": "paragraphe", "attrs": {"style": "corps"}, "content": [{"type": "text", "text": t}]})
}
struct Essai { _d: tempfile::TempDir, p: Projet }
impl Essai {
    fn nouveau() -> Self {
        let d = tempfile::tempdir().unwrap();
        let l = Lieux { cache: d.path().join("c"), archives: d.path().join("a") };
        Essai { p: Projet::creer(&d.path().join("P.catulla"), "Le Livre", l).unwrap(), _d: d }
    }
    fn doc(&mut self, g: Genre, t: &str, parent: Uuid, corps: &[Value]) -> Uuid {
        let r = trouver(&mut self.p.manifeste.arbre, parent).unwrap().enfants.len();
        let i = self.p.creer_document(g, t, parent, r).unwrap().id;
        self.p.docs.get_mut(&i).unwrap().contenu = corps.to_vec();
        i
    }
    fn man(&self) -> Uuid { self.p.manifeste.racines.manuscrit }
    /// Deux parties de deux chapitres d'une scène.
    fn roman() -> (Self, Vec<Uuid>) {
        let mut e = Self::nouveau();
        let mut v = vec![];
        for p in ["Un", "Deux"] {
            let m = e.man();
            let i = e.doc(Genre::Dossier, p, m, &[]);
            v.push(i);
            for c in ["A", "B"] {
                let c = e.doc(Genre::Dossier, &format!("{p}{c}"), i, &[]);
                v.push(c);
                v.push(e.doc(Genre::Texte, "scène", c, &[para("Il était une fois un roi très vieux.")]))
            }
        }
        (e, v)
    }
    fn livre(&self, d: &Demande, f: &Format) -> Livre { assembler(&Source::depuis(&self.p, d), d, f) }
}
fn integre(id: &str) -> Format { integres().into_iter().find(|f| f.id == id).unwrap() }
fn nus() -> Demande {
    Demande {
        options: Options { sans_page_de_titre: true, ..Default::default() },
        livre: FicheLivre { auteur: "Ada Exemple".into(), ..Default::default() },
        ..Default::default()
    }
}
fn titres(l: &Livre) -> Vec<String> {
    l.parties.iter()
        .flat_map(|p| &p.blocs)
        .filter_map(|b| if let Bloc::Titre(t) = b { Some(t.ligne()) } else { None })
        .collect()
}
fn regle(f: &mut Format, id: &str, r: impl FnOnce(&mut MiseEnPage)) {
    r(f.mises_en_page.iter_mut().find(|m| m.id == id).unwrap())
}

#[test] fn numeros() {
    let (e, v) = Essai::roman();
    let mut f = integre("manuscrit-fr");
    let t = |f: &Format,
    d: &Demande| titres(&e.livre(d, f));
    assert_eq!(t(&f, &nus()), [
        "PREMIÈRE PARTIE – UN",
        "Chapitre 1 – UnA",
        "Chapitre 2 – UnB",
        "DEUXIÈME PARTIE – DEUX",
        "Chapitre 3 – DeuxA",
        "Chapitre 4 – DeuxB"
    ]);
    regle(&mut f, "chapitre", |m| { m.reprise = true; m.prefixe = "{n:Mot} : ".into() });
    assert_eq!(t(&f, &nus())[1..], ["Un : UnA", "Deux : UnB", "DEUXIÈME PARTIE – DEUX", "Un : DeuxA", "Deux : DeuxB"]);
    // Une partie seule garde ses numéros, sauf si elle forme un livre à part.
    let d = Demande {
        contenu: Contenu { quoi: "element".into(), ids: vec![v[5]], conteneur: true, ..Default::default() },
        ..nus()
    };
    let f = integre("manuscrit-fr");
    assert_eq!(t(&f, &d), ["DEUXIÈME PARTIE – DEUX", "Chapitre 3 – DeuxA", "Chapitre 4 – DeuxB"]);
    let mut d = d;
    d.contenu.a_part = true;
    d.contenu.conteneur = false;
    assert_eq!(t(&f, &d), ["Chapitre 1 – DeuxA", "Chapitre 2 – DeuxB"]);
    d.contenu = Contenu { quoi: "selection".into(), ids: vec![v[2]], ..Default::default() };
    let l = e.livre(&d, &f);
    assert_eq!((titres(&l).len(), l.sections), (0, 1));
}
#[test] fn collection() {
    let (mut e, v) = Essai::roman();
    let f = integre("manuscrit-fr");
    let c = |ids: &[Uuid],
    sous: bool| Demande {
        contenu: Contenu { quoi: "collection".into(), ids: ids.to_vec(), sous_documents: sous, ..Default::default() },
        ..nus()
    };
    // L'ordre est celui de la collection, les numéros aussi ; chaque document garde le type que lui donne sa place dans le manuscrit.
    assert_eq!(titres(&e.livre(&c(&[v[8], v[1], v[6]], false), &f)), [
        "Chapitre 1 – DeuxB",
        "Chapitre 2 – UnA",
        "Chapitre 3 – DeuxA"
    ]);
    let l = e.livre(&c(&[v[8], v[1]], true), &f);
    assert_eq!((titres(&l).len(), l.sections), (2, 4), "avec leurs scènes");
    let l = e.livre(&c(&[v[5], v[8], v[6]], true), &f);
    assert_eq!(
        titres(&l),
        ["PREMIÈRE PARTIE – DEUX", "Chapitre 1 – DeuxB", "Chapitre 2 – DeuxA"],
        "un chapitre cité garde son rang"
    );
    assert_eq!(l.sections, 5, "et ne sort qu'une fois");
    e.p.docs.get_mut(&v[1]).unwrap().inclure_compilation = false;
    let r = e.p.manifeste.racines.recherche;
    let x = e.doc(Genre::Texte, "Hors du livre", r, &[para("Note.")]);
    let l = e.livre(&c(&[v[1], x, v[6], v[6]], false), &f);
    assert_eq!(titres(&l), ["Chapitre 1 – DeuxA"]);
    assert!(l.alertes.iter().any(|a| a.code == "hors_manuscrit" && a.detail == "1"));
}
/// NOT-03, NOT-07, LIE-01 : les remarques, les teintes et les liens entre documents servent à écrire ; le livre n'en garde que le texte.
#[test] fn annotations_absentes_du_livre() {
    let mut e = Essai::nouveau();
    let m = e.man();
    let cible = Uuid::new_v4();
    let mot = |t: &str,
    k: Value| json!({"type": "text", "text": t, "marks": [k]});
    e.doc(Genre::Texte, "Scène", m, &[json!({
        "type": "paragraphe",
        "attrs": {"style": "corps"},
        "content": [
            mot("Le phare", json!({
                "type": "commentaire",
                "attrs": {"id": "c1", "texte": "REMARQUE SECRÈTE", "date": 1}
            })),
            {"type": "text", "text": " de "},
            mot("Brest", json!({"type": "surligne", "attrs": {"couleur": "jaune"}})),
            {"type": "text", "text": ", dit "},
            mot("Paul", json!({"type": "lien", "attrs": {"href": format!("catulla:{cible}")}})),
            {"type": "text", "text": ", "},
            mot("ici", json!({"type": "lien", "attrs": {"href": "https://exemple.fr"}})),
            {"type": "text", "text": "."}
        ]
    })]);
    for s in [Sortie::Docx, Sortie::Odt, Sortie::Epub, Sortie::Pdf, Sortie::Html, Sortie::Md, Sortie::Txt] {
        let d = Demande { sortie: s, ..nus() };
        let f = integre("manuscrit-fr");
        let l = e.livre(&d, &f);
        let brut = format!("{:?}", l.parties);
        assert!(!brut.contains("REMARQUE") && !brut.contains("catulla:") && !brut.contains("jaune"), "{s:?} {brut}");
        assert!(brut.contains("https://exemple.fr"), "le vrai lien reste");
        let (o, _) = compiler(&Source::depuis(&e.p, &d), &d, &f).unwrap();
        let mut t = String::from_utf8_lossy(&o).into_owned();
        if matches!(s, Sortie::Docx | Sortie::Odt | Sortie::Epub) {
            let mut z = zip::ZipArchive::new(std::io::Cursor::new(&o)).unwrap();
            for i in 0..z.len() {
                let mut x = String::new();
                if std::io::Read::read_to_string(&mut z.by_index(i).unwrap(), &mut x).is_ok() { t += &x }
            }
        }
        assert!(
            !t.contains("REMARQUE") && !t.contains("catulla:") && !t.contains("<mark") && !t.contains("w:highlight"),
            "{s:?}"
        );
        if s != Sortie::Pdf { assert!(t.contains("Le phare") && t.contains("Paul"), "{s:?} : le texte annoté reste") }
    }
}
#[test] fn nombres() {
    let m = |n,
    f| nombre(n, f).unwrap();
    let v: Vec<String> = [1, 2, 21, 71, 80, 81, 91, 100, 200, 301].iter().map(|n| m(*n, "mot")).collect();
    assert_eq!(v, [
        "un",
        "deux",
        "vingt et un",
        "soixante et onze",
        "quatre-vingts",
        "quatre-vingt-un",
        "quatre-vingt-onze",
        "cent",
        "deux cents",
        "trois cent un"
    ]);
    let v: Vec<String> = [1, 2, 4, 5, 9, 21, 30, 80, 100].iter().map(|n| m(*n, "ordinal")).collect();
    assert_eq!(v, [
        "premier",
        "deuxième",
        "quatrième",
        "cinquième",
        "neuvième",
        "vingt et unième",
        "trentième",
        "quatre-vingtième",
        "centième"
    ]);
    assert_eq!(
        [m(3, "Mot"), m(14, "ROMAIN"), m(4, "romain"), m(1, "ORDINALE"), m(28, "lettre"), m(42, "Mot-en"), m(7, "")],
        ["Trois", "XIV", "iv", "PREMIÈRE", "ab", "Forty-two", "7"]
    );
    assert_eq!(nombre(1, "inconnu"), None);
    assert_eq!(civile(0), (1970, 1, 1));
    assert_eq!(civile(20_812), (2026, 12, 25));
    assert_eq!(civile(11_016), (2000, 2, 29));
}
#[test] fn types_de_section() {
    let (mut e, v) = Essai::roman();
    let m = e.man();
    let seul = e.doc(Genre::Texte, "Épilogue", m, &[para("Fin.")]);
    let types = |e: &Essai| { titres(&e.livre(&nus(), &integre("manuscrit-fr"))) };
    // Un type créé dans le projet est reconnu par son nom ; un type livré, même renommé, par son identifiant.
    {
        let (mut e, _) = Essai::roman();
        let m = e.man();
        let t = e.p.manifeste.reglages["typesSection"].as_array_mut().unwrap();
        t.push(json!({"id": "t-1", "nom": "Épilogue"}));
        for x in t.iter_mut() { if x["id"] == "chapitre-nu" { x["nom"] = json!("Sans numéro") } }
        for (n, k) in [("Fin", "t-1"), ("Mot", "chapitre-nu")] {
            let i = e.doc(Genre::Texte, n, m, &[para("Fin.")]);
            e.p.docs.get_mut(&i).unwrap().type_section = Some(k.into())
        }
        let l = e.livre(&nus(), &integre("manuscrit-fr"));
        assert_eq!(titres(&l)[6..], ["Fin", "Mot"]);
        assert!(l.alertes.is_empty(), "{:?}", l.alertes);
    }
    // Automatique : un texte de premier niveau est un chapitre.
    assert_eq!(types(&e)[6], "Chapitre 5 – Épilogue");
    // Choix manuel, puis table du projet par niveau.
    e.p.docs.get_mut(&seul).unwrap().type_section = Some("chapitre-nu".into()); assert_eq!(types(&e)[6], "Épilogue");
    e.p.regler(json!({"structure": {"dossiers": ["chapitre", "scene"], "textes": ["", "scene"]}}).as_object()
            .unwrap()
            .clone()).unwrap();
    let t = types(&e);
    assert_eq!(t, ["Chapitre 1 – Un", "Chapitre 2 – Deux", "Épilogue"]);
    // Un type que le format ignore passe tel quel, avec un avertissement ; l'association du projet le règle.
    let mut r = e.p.manifeste.reglages["typesSection"].as_array().unwrap().clone();
    r.push(json!({"id": "t-1", "nom": "Lettre"}));
    e.p.regler(json!({"typesSection": r, "structure": null}).as_object().unwrap().clone()).unwrap();
    e.p.docs.get_mut(&v[2]).unwrap().type_section = Some("t-1".into());
    let mut d = nus();
    let f = integre("manuscrit-fr");
    assert!(e.livre(&d, &f).alertes.iter().any(|a| a.code == "type_sans_mise_en_page" && a.detail == "Lettre"));
    d.associations.insert("t-1".into(), "scene-titree".into());
    let l = e.livre(&d, &f);
    assert!(l.alertes.is_empty(), "{:?}", l.alertes);
    assert!(titres(&l).contains(&"scène".into()));
}
#[test] fn separateurs_et_premiers_mots() {
    let (mut e, v) = Essai::roman();
    let sep = json!({"type": "separateur"});
    let vide = json!({"type": "paragraphe", "attrs": {"style": "corps"}});
    let c = v[1];
    e.p.docs.get_mut(&v[2]).unwrap().contenu = vec![
        vide.clone(),
        sep.clone(),
        para("— Bien, dit-il enfin."),
        sep.clone(),
        sep.clone(),
        vide.clone(),
        para("Suite."),
        vide.clone(),
        vide.clone(),
        para("Encore."),
        sep.clone(),
        vide
    ];
    e.doc(Genre::Texte, "deux", c, &[sep, para("Après.")]);
    let mut f = integre("manuscrit-fr");
    regle(&mut f, "scene", |m| { m.premiers_mots = 2; m.entre = Entre::Blanc });
    let l = e.livre(&nus(), &f);
    let p = l.parties.iter().find(|p| p.titre.contains("UnA")).unwrap();
    let s: Vec<String> = p.blocs[1..].iter().map(|b| match b {
        Bloc::Separateur(t) => format!("|{}|", t.texte()),
        Bloc::Para(q) => brut(&q.spans, false),
        _ => "?".into()
    }).collect();
    assert_eq!(s, ["— Bien, dit-il enfin.", "|* * *|", "Suite.", "||", "Encore.", "|* * *|", "Après."]);
    let Bloc::Para(Para { spans, premier, .. }) = &p.blocs[1] else { panic!() };
    assert!(premier);
    assert_eq!(
        spans.iter().map(|s| if let Span::Texte {
            t,
            m,
            ..
        } = s {
            (t.as_str(), m & CAPITALES != 0)
        } else {
            ("", false)
        }).collect::<Vec<_>>(),
        [("— Bien, dit-il", true), (" enfin.", false)]
    );
}
#[test] fn avertissements_et_source_intacte() {
    let (mut e, v) = Essai::roman();
    e.p.docs.get_mut(&v[2]).unwrap().contenu = vec![para("{titre} de {auteur}, {mots} mots, {faute}, {n}.")];
    let avant = serde_json::to_string(&e.p.docs[&v[2]]).unwrap();
    let mut f = integre("livre");
    f.entetes.pied[0] = "{tire}".into();
    regle(&mut f, "chapitre", |m| m.prefixe = "{n:chinois} ".into());
    let d = Demande {
        remplacements: vec![
            Remplacement { actif: true, de: "(".into(), regex: true, ..Default::default() },
            Remplacement { actif: true, de: "de".into(), par: "par".into(), mot_entier: true, ..Default::default() }
        ],
        livre: FicheLivre::default(),
        ..nus()
    };
    let l = e.livre(&d, &f);
    let a: Vec<(&str, &str)> = l.alertes.iter().map(|a| (a.code, a.detail.as_str())).collect();
    for x in [
        ("remplacement_invalide", "("),
        ("sans_auteur", ""),
        ("variable_inconnue", "{faute}"),
        ("variable_inconnue", "{n}"),
        ("variable_inconnue", "{n:chinois}"),
        ("variable_inconnue", "{tire}")
    ] {
        assert!(a.contains(&x), "{x:?} dans {a:?}")
    }
    let t = texte::texte(&l);
    assert!(t.contains("Le Livre par , 31 mots, {faute}, {n}."), "{t}");
    assert_eq!(serde_json::to_string(&e.p.docs[&v[2]]).unwrap(), avant);
    e.p.docs.values_mut().for_each(|d| d.inclure_compilation = false);
    assert_eq!(compiler(&Source::depuis(&e.p, &d), &d, &f).unwrap_err().code, "livre_vide");
}
#[test] fn police_payante_absente() {
    let mut f = integres().remove(0);
    for (nom, libre) in [
        ("Adobe Garamond Pro", "EB Garamond"),
        ("Sabon", "EB Garamond"),
        ("Minion Pro", "Crimson Pro"),
        ("Palatino Linotype", "TeX Gyre Pagella"),
        ("Book Antiqua", "TeX Gyre Pagella"),
        ("Baskerville", "Baskervville")
    ] {
        f.texte.police = nom.into();
        let l = aspect::polices(&f, aspect::Police::Texte);
        assert_eq!(l[..2], [nom.to_string(), libre.to_string()], "l'originale d'abord, puis la plus proche");
        assert!(l.iter().any(|p| p == "Liberation Serif"))
    }
    f.texte.police = "EB Garamond".into();
    let l = aspect::polices(&f, aspect::Police::Texte);
    assert_eq!(l.iter().filter(|p| *p == "EB Garamond").count(), 1);
    f.texte.police = "Times New Roman".into();
    assert_eq!(aspect::polices(&f, aspect::Police::Texte)[1], "Liberation Serif")
}
#[test] fn formats_partages() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("formats");
    let n = integres().len();
    assert_eq!(lister(&c).len(), n);
    for f in integres() {
        let s = serde_json::to_vec(&f).unwrap();
        assert_eq!(Format { integre: true, ..depuis(&s).unwrap() }, f, "aller-retour de {}", f.id);
        assert!(f.associations.values().all(|m| f.mise_en_page(m).is_some()))
    }
    // Modifier un format livré en crée un autre.
    let mut f = integre("livre");
    f.nom = "Poche".into();
    f.page.largeur = 108.0;
    let g = enregistrer(&c, f.clone()).unwrap();
    assert!(g.id != "livre" && !g.integre);
    assert_eq!(lister(&c).len(), n + 1);
    assert_eq!(lister(&c).last().unwrap(), &g);
    // Export puis import ailleurs : identique ; ici : autre identifiant, même contenu.
    let x = d.path().join("poche.catulla-format");
    exporter(&g, &x).unwrap();
    assert_eq!(importer(&d.path().join("autre"), &x).unwrap(), g);
    let h = importer(&c, &x).unwrap();
    assert_ne!(h.id, g.id);
    assert_eq!(Format { id: g.id.clone(), ..h }, g);
    // Valeurs folles, fichiers étrangers, chemins malveillants.
    fs::write(
        &x,
        r#"{"version":1,"id":"../../x","misesEnPage":[{"niveau":99,"aspect":{"taille":1e9}},{}],"page":{"largeur":-5,"interieur":900}}"#
    ).unwrap();
    let i = importer(&c, &x).unwrap();
    assert!(
        i.page.largeur >= 60.0
            && i.page.interieur < i.page.largeur / 2.0
            && i.mises_en_page[0].niveau == 6
            && i.mises_en_page[0].id != i.mises_en_page[1].id
            && !i.id.contains('/')
    );
    for (t, e) in [
        ("pas du json", "format_invalide"),
        ("{}", "format_invalide"),
        (r#"{"version":99,"misesEnPage":[]}"#, "format_trop_recent")
    ] {
        fs::write(&x, t).unwrap();
        assert_eq!(importer(&c, &x).unwrap_err().code, e)
    }
    assert!(supprimer(&c, "../x").is_err());
    supprimer(&c, &g.id).unwrap();
    assert!(lister(&c).iter().all(|f| f.id != g.id));
}
#[test] fn serie_et_tome() {
    let (mut e, v) = Essai::roman();
    let f = integre("livre");
    let page = |e: &Essai, l: FicheLivre| {
        let d = Demande { livre: FicheLivre { auteur: "Ada Exemple".into(), ..l }, ..Default::default() };
        let l = e.livre(&d, &f);
        let p = l.parties.iter().find(|p| p.page_de_titre).unwrap();
        let v: Vec<(String, String)> = p.blocs.iter().filter_map(|b| match b {
            Bloc::Para(x) if x.style.starts_with("pt-") => Some((x.style.to_string(), x.spans.iter().map(|s| match s {
                Span::Texte { t, .. } => t.as_str(),
                _ => ""
            }).collect())),
            _ => None
        }).collect();
        (l, v)
    };
    let fiche = |serie: &str, tome: usize| FicheLivre { serie: serie.into(), tome, ..Default::default() };
    let dit = |v: &[(String, String)]| v.iter().map(|x| x.1.clone()).collect::<Vec<_>>();
    // Sans série, rien ne change, même si un numéro traîne.
    assert_eq!(dit(&page(&e, fiche("", 0)).1), dit(&page(&e, fiche("  ", 4)).1));
    let (l, p) = page(&e, fiche(" Les Gares ", 2));
    assert_eq!(dit(&p), ["Ada Exemple", "Le Livre", "Les Gares", "Tome 2"]);
    assert_eq!((l.meta.serie.as_str(), l.meta.tome.as_str()), ("Les Gares", "2"));
    assert_eq!(dit(&page(&e, fiche("Les Gares", 0)).1), ["Ada Exemple", "Le Livre", "Les Gares"]);
    let anglais = page(&e, FicheLivre { langue: "en-GB".into(), ..fiche("Stations", 3) }).1;
    assert_eq!(dit(&anglais).last().unwrap(), "Book 3");
    // Cachée, la liseuse la connaît toujours.
    let (l, p) = page(&e, FicheLivre { serie_cachee: true, ..fiche("Les Gares", 2) });
    assert_eq!(dit(&p), ["Ada Exemple", "Le Livre"]);
    assert_eq!(l.meta.serie, "Les Gares");
    // Les deux variables servent dans le texte.
    e.p.docs.get_mut(&v[2]).unwrap().contenu = vec![para("Voici {serie}, {tome}.")];
    let (l, _) = page(&e, fiche("Les Gares", 2));
    let d = pdf::composer(&l).unwrap();
    let tout: String = (0..d.pages.len()).map(|i| pdf::texte_de(&d, i)).collect();
    assert!(tout.contains("Voici Les Gares, 2."), "{tout}");
}
#[test] fn folios_romains_et_rendus() {
    let (mut e, _) = Essai::roman();
    let r = e.p.manifeste.racines.recherche;
    let lim = e.doc(Genre::Dossier, "Liminaires", r, &[]);
    for t in ["Droits", "Avis"] { e.doc(Genre::Texte, t, lim, &[para(t)]); }
    let mut f = integre("livre");
    f.entetes.liminaires = Folios::Romain;
    f.table.fin = false;
    let d = Demande { liminaires: Some(lim), ..nus() };
    let l = e.livre(&d, &f);
    assert_eq!(l.parties.iter().filter(|p| p.zone == Zone::Liminaire).count(), 3);
    let g = pdf::folios(&l);
    assert_eq!(l.titres().map(|t| g[&t.ancre].as_str()).collect::<Vec<_>>(), ["1", "3", "5", "7", "9", "11"]);
    assert!(pdf::rendre(&l).unwrap().starts_with(b"%PDF"));
    // Toutes les maquettes et toutes les sorties se rendent, même pour un texte hostile et un livre d'une ligne.
    let mut e = Essai::nouveau();
    let m = e.man();
    e.doc(Genre::Texte, "\" + #x </w:t> & \\", m, &[para("\u{1}</p>]]> \"; #panic() \\u{0} {}")]);
    for f in integres() {
        for s in [Sortie::Docx, Sortie::Odt, Sortie::Epub, Sortie::Pdf, Sortie::Html, Sortie::Md, Sortie::Txt] {
            let d = Demande { sortie: s, ..nus() };
            compiler(&Source::depuis(&e.p, &d), &d, &f).unwrap_or_else(|x| panic!(
                "{} {s:?} {} {}",
                f.id,
                x.code,
                x.detail
            ));
        }
    }
}
/// Une ligne a la même hauteur en PDF, dans Word et dans LibreOffice, quelle que soit la police ; un manuscrit garde son interligne double.
#[test] fn hauteur_des_lignes() {
    let mut e = Essai::nouveau();
    let m = e.man();
    e.doc(Genre::Texte, "Un", m, &[para("Le phare.")]);
    let styles = |s: Sortie,
    f: &Format,
    nom: &str| {
        let d = Demande { sortie: s, ..nus() };
        let o = compiler(&Source::depuis(&e.p, &d), &d, f).unwrap().0;
        let mut z = zip::ZipArchive::new(std::io::Cursor::new(o)).unwrap();
        let mut x = String::new();
        std::io::Read::read_to_string(&mut z.by_name(nom).unwrap(), &mut x).unwrap();
        x
    };
    let mut vus = 0;
    for mut f in integres() {
        for p in ["Liberation Serif", "EB Garamond", "Noto Serif", "TeX Gyre Pagella"] {
            f.texte.police = p.into();
            let Some(propre) = polices::hauteur(&f) else { continue };
            let a = aspect::para(&f, "corps", None);
            let h = a.taille * a.interligne * aspect::SIMPLE;
            let (w, l) = (styles(Sortie::Docx, &f, "word/styles.xml"), styles(Sortie::Odt, &f, "styles.xml"));
            let (en_points, en_part) = (
                format!("w:line=\"{}\" w:lineRule=\"atLeast\"", (h * 20.0).round()),
                format!("w:line=\"{}\" w:lineRule=\"auto\"", (a.interligne * 240.0).round())
            );
            let ordinaire = (propre - aspect::SIMPLE).abs() <= 0.03 || a.interligne <= 1.0;
            assert_eq!(w.contains(&en_points), !ordinaire, "{} {p}, Word", f.id);
            assert_eq!(l.contains("line-height-at-least"), !ordinaire, "{} {p}, ODT", f.id);
            assert!(!ordinaire || w.contains(&en_part), "{} {p}", f.id);
            vus += 1
        }
    }
    assert!(vus > 0, "aucune police pour essayer")
}
/// Chaque option de nettoyage, essayée seule, ne touche que sa cible.
#[test] fn nettoyages() {
    let m = |t: &str,
    k: &str| if k.is_empty() {
        json!({"type": "text", "text": t})
    } else if k == "lien" {
        json!({"type": "text", "text": t, "marks": [{"type": "lien", "attrs": {"href": "https://exemple.org/"}}]})
    } else {
        json!({"type": "text", "text": t, "marks": [{"type": k}]})
    };
    let mut e = Essai::nouveau();
    let man = e.man();
    e.doc(Genre::Texte, "Un", man, &[json!({
        "type": "paragraphe",
        "attrs": {"style": "corps"},
        "content": [
            m("Nu, ", ""),
            m("ôté", "barre"),
            m(" puis ", ""),
            m("appuyé", "souligne"),
            m(" et ", ""),
            m("ailleurs", "lien"),
            m(" fin", ""),
            json!({"type": "note", "content": [{"type": "text", "text": "En bas."}]}),
            m(".", "")
        ]
    })]);
    let f = integre("numerique");
    let r = |o: Options| {
        let h = epub::html(&e.livre(
            &Demande {
                sortie: Sortie::Epub,
                options: Options { sans_page_de_titre: true, table: Some(false), ..o },
                ..nus()
            },
            &f
        ));
        let a = h.find("Nu, ").unwrap();
        let q = [
            h.contains("ôté"),
            h.contains("<s>ôté</s>"),
            h.contains("<u>appuyé</u>"),
            h.contains("<em>appuyé</em>") || h.contains("<i>appuyé</i>"),
            h.contains("https://exemple.org/"),
            h.contains("ailleurs"),
            h.contains("En bas.")
        ];
        assert!(h[a..].contains(" fin"));
        q
    };
    let o = Options::default;
    let temoin = r(o());
    assert_eq!(temoin, [true, true, true, false, true, true, true], "sans option");
    assert_eq!(
        r(Options { barre: Barre::Supprimer, ..o() }),
        [false, false, true, false, true, true, true],
        "barré supprimé"
    );
    assert_eq!(
        r(Options { barre: Barre::Normal, ..o() }),
        [true, false, true, false, true, true, true],
        "barré en clair"
    );
    assert_eq!(
        r(Options { souligne_en_italique: true, ..o() }),
        [true, true, false, true, true, true, true],
        "souligné en italique"
    );
    assert_eq!(r(Options { sans_liens: true, ..o() }), [true, true, true, false, false, true, true], "liens ôtés");
    assert_eq!(r(Options { sans_notes: true, ..o() }), [true, true, true, false, true, true, false], "notes ôtées");
}
/// Numéro seul, titre seul, les deux ; la mise en page habille le titre et le corps sans toucher à l'italique du texte ; un format sert à deux projets.
#[test] fn maquettes() {
    let (mut e, v) = Essai::roman();
    e.p.docs.get_mut(&v[2]).unwrap().contenu = vec![
        json!({
            "type": "paragraphe",
            "attrs": {"style": "corps"},
            "content": [
                {"type": "text", "text": "Un "},
                {"type": "text", "text": "roi", "marks": [{"type": "italique"}]},
                {"type": "text", "text": " las."}
            ]
        }),
        json!({"type": "paragraphe", "attrs": {"style": "citation"}, "content": [{"type": "text", "text": "Jadis."}]})
    ];
    let mut f = integre("numerique"); let un = |f: &Format| titres(&e.livre(&nus(), f))[1].clone();
    regle(&mut f, "chapitre", |m| { m.prefixe = "Chapitre {n}".into(); m.titre = false });
    assert_eq!(un(&f), "Chapitre 1");
    regle(&mut f, "chapitre", |m| { m.prefixe = "".into(); m.titre = true });
    assert_eq!(un(&f), "UnA");
    regle(&mut f, "chapitre", |m| { m.prefixe = "{n}. ".into(); m.casse = Casse::Majuscules });
    assert_eq!(un(&f), "1. UNA");
    let h = |f: &Format| epub::html(&e.livre(&Demande { sortie: Sortie::Epub, ..nus() }, f));
    let c = |f: &Format| epub::css(&e.livre(&Demande { sortie: Sortie::Epub, ..nus() }, f), false);
    let (h1, c1) = (h(&f), c(&f));
    assert!(h1.contains("Un <em>roi</em> las.") || h1.contains("Un <i>roi</i> las."), "{h1}");
    regle(&mut f, "chapitre", |m| {
        m.aspect.italique = !m.aspect.italique;
        m.aspect.taille += 9.0;
        m.aspect.aligne = Aligne::Droite
    });
    regle(&mut f, "scene", |m| { m.corps.italique = true; m.corps.taille = 17.0 });
    let (h2, c2) = (h(&f), c(&f));
    assert_ne!(c1, c2);
    assert!(c2.contains("text-align:right"), "{c2}");
    assert!(h2.contains("<em>roi</em>") || h2.contains("<i>roi</i>"));
    assert!(h1.contains("citation") && h2.contains("citation"), "{h2}");
    // Le format enregistré par un projet compile l'autre.
    let d = tempfile::tempdir().unwrap();
    f.nom = "Commun".into();
    enregistrer(d.path(), f).unwrap();
    let g = lister(d.path()).pop().unwrap();
    let mut b = Essai::nouveau();
    let m = b.man();
    b.doc(Genre::Texte, "Ailleurs", m, &[para("Texte.")]);
    assert_eq!((un(&g), titres(&b.livre(&nus(), &g))), ("1. UNA".into(), vec!["1. AILLEURS".into()]));
}
/// Exigences d'éditeurs (CMP-33) : italique changé en souligné, guillemets et apostrophes droits, chacun seul.
#[test] fn transformations() {
    let mut e = Essai::nouveau();
    let man = e.man();
    let i = |t: &str| json!({"type": "text", "text": t, "marks": [{"type": "italique"}]});
    let n = |t: &str| json!({"type": "text", "text": t});
    e.doc(Genre::Texte, "L’« aube »", man, &[json!({
        "type": "paragraphe",
        "attrs": {"style": "corps"},
        "content": [
            n("«\u{a0}C’est "),
            i("ici\u{202f}»"),
            n(", dit-elle “bas”."),
            json!({"type": "note", "content": [n("L’«\u{202f}ombre\u{202f}».")]})
        ]
    })]);
    let f = integre("numerique");
    let r = |o: Options| epub::html(&e.livre(
        &Demande {
            sortie: Sortie::Epub,
            options: Options { sans_page_de_titre: true, table: Some(false), ..o },
            ..nus()
        },
        &f
    ));
    let h = r(Options::default());
    assert!(h.contains("«\u{a0}C’est <em>ici\u{202f}»</em>") && h.contains("L’« aube »"), "{h}");
    let h = r(Options { italique_en_souligne: true, ..Default::default() });
    assert!(h.contains("<u>ici\u{202f}»</u>") && !h.contains("<em>") && h.contains("C’est"), "{h}");
    let h = r(Options { guillemets_droits: true, ..Default::default() });
    let nu = h.replace("&quot;", "\"").replace("&#39;", "'").replace("&apos;", "'");
    assert!(
        nu.contains("\"C'est <em>ici\"</em>, dit-elle \"bas\".") && nu
            .contains("L'\"aube\"") && nu
            .contains("L'\"ombre\"."),
        "{h}"
    );
    assert!(!h.contains(['«', '»', '’', '“', '”']), "{h}");
    // Le texte d'origine ne bouge pas.
    assert!(serde_json::to_string(&e.p.docs.values()
            .find(|d| d.titre.contains("aube"))
            .unwrap().contenu).unwrap().contains("C’est"));
}
/// Un livre compilé en ODT ou en DOCX, puis importé de nouveau : même texte, mêmes styles, notes et commentaires.
#[test] fn aller_retour() {
    let mut e = Essai::nouveau();
    let man = e.man();
    let k = |t: &str,
    k: Value| json!({"type": "text", "text": t, "marks": [k]});
    let n = |t: &str| json!({"type": "text", "text": t});
    let st = |s: &str,
    c: Value| json!({"type": "paragraphe", "attrs": {"style": s}, "content": c});
    let remarque = json!({
        "type": "commentaire",
        "attrs": {"id": "c1", "texte": "Ou Marthe ?\nÀ voir.", "date": 1_700_000_000_000i64}
    });
    e.doc(Genre::Texte, "Le départ", man, &[
        st("corps", json!([
            n("Il  dit "),
            k("oui", json!({"type": "italique"})),
            n(" à "),
            k("Jeanne", remarque),
            {"type": "note", "content": [n("Une note.")]},
            n(".")
        ])),
        json!({"type": "separateur"}),
        st("titre", json!([n("Le soir")])),
        st("citation", json!([n("Une citation.")])),
        st("centre", json!([n("Au milieu")]))
    ]);
    let f = integre("manuscrit-fr"); let dir = tempfile::tempdir().unwrap();
    for (s, x) in [(Sortie::Odt, "odt"), (Sortie::Docx, "docx")] {
        let d = Demande {
            sortie: s,
            options: Options { sans_page_de_titre: true, commentaires: true, ..Default::default() },
            ..nus()
        };
        let (o, _) = compiler(&Source::depuis(&e.p, &d), &d, &f).unwrap();
        let c = dir.path().join(format!("l.{x}"));
        fs::write(&c, o).unwrap();
        let l = coeur::echange::lire(&c).unwrap();
        let v: Vec<(String, String)> = l.blocs.iter().map(|b| (
            b["attrs"]["style"].as_str().unwrap_or("---").into(),
            texte_blocs(std::slice::from_ref(b)).trim().into()
        )).collect();
        let attendu = [
            ("titre", "Chapitre 1"),
            ("corps", "Il  dit oui à Jeanne"),
            ("---", ""),
            ("titre", "Le soir"),
            ("citation", "Une citation."),
            ("centre", "Au milieu")
        ];
        assert_eq!(v.len(), attendu.len(), "{x} {v:?}");
        for (a, b) in v.iter().zip(attendu) { assert!(a.0 == b.0 && a.1.starts_with(b.1), "{x} {a:?} {b:?}") }
        assert_eq!(l.niveaux[0], 2, "{x} : un chapitre est du deuxième rang, sous les parties");
        assert_eq!(l.niveaux[3], 0, "{x} : un intertitre ne découpe pas le livre");
        let j = serde_json::to_string(&l.blocs).unwrap();
        for t in ["Une note.", "Ou Marthe ?\\nÀ voir.", "1700000000000", "italique"] {
            assert!(j.contains(t), "{x} « {t} » {j}")
        }
    }
}
