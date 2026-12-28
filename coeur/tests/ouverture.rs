//! Ouvertures de chapitre, séparateurs, lettrines, feuille ajoutée, polices incluses : ce qui se règle dans une présentation.
use coeur::{compilation::{aspect::{self, Piece}, format::*, livre::*, *}, modele::*, projet::*};
use serde_json::{json, Value};
use std::{collections::HashMap, io::Read};
use uuid::Uuid;

struct Essai { _d: tempfile::TempDir, p: Projet }
fn para(t: &str) -> Value {
    json!({"type": "paragraphe", "attrs": {"style": "corps"}, "content": [{"type": "text", "text": t}]})
}
fn vide() -> Value { json!({"type": "paragraphe", "attrs": {"style": "corps"}}) }
impl Essai {
    fn nouveau() -> Self {
        let d = tempfile::tempdir().unwrap();
        let lieux = Lieux { cache: d.path().join("cache"), archives: d.path().join("archives") };
        let p = Projet::creer(&d.path().join("Essai.catulla"), "Essai", lieux).unwrap();
        Essai { _d: d, p }
    }
    fn doc(&mut self, genre: Genre, titre: &str, parent: Uuid, contenu: &[Value]) -> Uuid {
        let mut d = Document::nouveau(genre, titre);
        d.contenu = contenu.to_vec();
        let i = d.id;
        self.p.docs.insert(i, d);
        trouver(&mut self.p.manifeste.arbre, parent).unwrap().enfants.push(Noeud::feuille(i));
        i
    }
    /// Un chapitre de deux scènes, comme on les range dans un roman.
    fn chapitre() -> (Self, [Uuid; 3]) {
        let mut e = Self::nouveau();
        let m = e.p.manifeste.racines.manuscrit;
        let c = e.doc(Genre::Dossier, "Le port", m, &[]);
        let a = e.doc(Genre::Texte, "Un", c, &[
            para("Marthe descendit vers le port avant l’aube."),
            vide(),
            para("La pluie cessa.")
        ]);
        let b = e.doc(Genre::Texte, "Deux", c, &[para("Le hangar sentait le goudron.")]);
        (e, [c, a, b])
    }
    fn source(&self, d: &Demande) -> Source { Source::depuis(&self.p, d) }
    fn livre(&self, f: &Format) -> Livre { assembler(&self.source(&demande(Sortie::Epub)), &demande(Sortie::Epub), f) }
    fn fichiers(&self, f: &Format, s: Sortie) -> HashMap<String, Vec<u8>> {
        let d = demande(s);
        let (o, _) = compiler(&self.source(&d), &d, f).unwrap();
        let mut z = zip::ZipArchive::new(std::io::Cursor::new(o)).unwrap();
        (0..z.len()).map(|i| {
            let mut x = z.by_index(i).unwrap();
            let mut v = vec![];
            x.read_to_end(&mut v).unwrap();
            (x.name().unwrap().into_owned(), v)
        }).collect()
    }
}
fn demande(sortie: Sortie) -> Demande {
    Demande {
        sortie,
        options: Options { sans_page_de_titre: true, table: Some(false), ..Default::default() },
        livre: FicheLivre { auteur: "Ada Exemple".into(), ..Default::default() },
        ..Default::default()
    }
}
fn integre(id: &str) -> Format { integres().into_iter().find(|f| f.id == id).unwrap() }
fn regle(f: &mut Format, id: &str, r: impl FnOnce(&mut MiseEnPage)) {
    r(f.mises_en_page.iter_mut().find(|m| m.id == id).unwrap())
}
fn texte(v: &HashMap<String, Vec<u8>>, n: &str) -> String { String::from_utf8(v[n].clone()).unwrap() }
fn titre(l: &Livre) -> &Titre {
    l.parties.iter().flat_map(|p| &p.blocs).find_map(|b| if let Bloc::Titre(t) = b { Some(t) } else { None }).unwrap()
}
fn paras(l: &Livre) -> Vec<&Para> {
    l.parties.iter().flat_map(|p| &p.blocs).filter_map(|b| if let Bloc::Para(p) = b { Some(p) } else { None }).collect()
}
/// Un PNG de 1 × 1.
const POINT: &str = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

#[test] fn chaque_ligne_a_son_role() {
    let (e, _) = Essai::chapitre();
    let roles = |pre: &str, titre_: bool, suf: &str| -> Vec<(Role, String)> {
        let mut f = integre("numerique");
        regle(&mut f, "chapitre", |m| { m.prefixe = pre.into(); m.titre = titre_; m.suffixe = suf.into() });
        titre(&e.livre(&f)).lignes.iter().map(|l| (l.role, l.t.clone())).collect()
    };
    let s = |r: Role, t: &str| (r, t.to_string());
    use Role::*;
    assert_eq!(roles("Chapitre {n}\n", true, ""), [s(Numero, "Chapitre 1"), s(Titre, "Le port")]);
    assert_eq!(roles("{n}. ", true, ""), [s(Titre, "1. Le port")], "sur la même ligne, c'est le titre");
    assert_eq!(roles("Chapitre {n}", false, ""), [s(Numero, "Chapitre 1")]);
    assert_eq!(roles("", true, "\nChapitre {n:mot}"), [s(Titre, "Le port"), s(Numero, "Chapitre un")]);
    assert_eq!(
        roles("I\n{n}\n", true, "\nrécit"),
        [s(Numero, "I"), s(Numero, "1"), s(Titre, "Le port"), s(Suite, "récit")]
    );
}
#[test] fn allure_de_chaque_ligne() {
    let (e, _) = Essai::chapitre();
    let mut f = integre("numerique");
    let avant = e.livre(&f);
    regle(&mut f, "chapitre", |m| {
        m.numero = Some(Element {
            taille: 11.0,
            casse: Casse::Majuscules,
            ecart: 20.0,
            couleur: "#AA5500".into(),
            apres: 6.0,
            ..Element::depuis(&m.aspect, m.casse)
        });
        m.filet_haut = Some(Filet { longueur: 40.0, ..Default::default() });
        m.ornement = Some(Ornement { place: PlaceOrnement::Numero, ..Default::default() })
    });
    let f = f.corriger();
    let l = e.livre(&f);
    assert_eq!(titre(&l).lignes[0].t, "CHAPITRE 1", "les capitales entrent dans le texte, comme partout");
    assert_eq!(titre(&l).lignes[1].t, "Le port", "le titre garde son allure");
    let m = l.mep(titre(&l).mep).unwrap();
    let v = aspect::ouverture(&f, m, titre(&l));
    let noms: Vec<&str> = v.iter().map(|p| match p {
        Piece::Filet { .. } => "filet",
        Piece::Dessin { .. } => "dessin",
        Piece::Ligne { t, .. } => t
    }).collect();
    assert_eq!(noms, ["filet", "CHAPITRE 1", "dessin", "Le port"]);
    let Piece::Ligne { a, .. } = &v[1] else { panic!() };
    assert_eq!((a.taille, a.ecart, a.couleur, a.apres), (11.0, 20.0, Some([0xaa, 0x55, 0]), 6.0));
    assert_eq!(v.last().unwrap().apres(), 0.0, "le blanc sous l'ouverture est celui de la mise en page");
    // Sans réglage nouveau, une ligne a l'allure du titre entier : une présentation d'avant ne change pas.
    let m = avant.mep(titre(&avant).mep).unwrap();
    for r in [Role::Numero, Role::Titre] {
        let (a, b) = (aspect::ligne_titre(&avant.format, m, r), aspect::titre(&avant.format, m));
        assert_eq!(aspect::Aspect { avant: b.avant, apres: b.apres, ..a }, b)
    }
    assert!(!m.est_travaillee());
}
/// Un chapitre est souvent un dossier sans texte : sa lettrine et son début au bord vont à sa première scène, et à elle seule.
#[test] fn la_lettrine_suit_le_chapitre() {
    let (mut e, [_, a, _]) = Essai::chapitre();
    let mut f = integre("numerique");
    regle(&mut f, "chapitre", |m| { m.lettrine = 3; m.premiers_mots = 2 });
    let v: Vec<(u8, bool)> = paras(&e.livre(&f)).iter().map(|p| (p.lettrine, p.nu)).collect();
    assert_eq!(v, [(3, true), (0, false), (0, false)]);
    let l = e.livre(&f);
    assert!(matches!(&paras(&l)[0].spans[0], Span::Texte { t, m, .. } if t == "Marthe descendit" && *m == CAPITALES));
    // Un dialogue n'en a pas ; un guillemet suit sa lettre ; une épigraphe laisse la lettrine au récit.
    let dit = |e: &mut Essai, v: Vec<Value>| e.p.docs.get_mut(&a).unwrap().contenu = v;
    dit(&mut e, vec![para("— Bien, dit-il.")]);
    assert_eq!(paras(&e.livre(&f))[0].lettrine, 0);
    dit(&mut e, vec![para("«\u{202f}Énorme\u{202f}», dit-il.")]);
    let l = e.livre(&f);
    let (i, _, reste) = initiale(&paras(&l)[0].spans).unwrap();
    assert_eq!((i.as_str(), brut(&reste, false).as_str()), ("«\u{202f}É", "norme\u{202f}», dit-il."));
    assert_eq!(ouvrant(&i), ("«\u{202f}", "É"), "le guillemet garde la taille du texte");
    dit(&mut e, vec![
        json!({"type": "paragraphe", "attrs": {"style": "epigraphe"}, "content": [{"type": "text", "text": "Va."}]}),
        para("Le jour vint.")
    ]);
    let l = e.livre(&f);
    assert_eq!(paras(&l)[..2].iter().map(|p| p.lettrine).collect::<Vec<_>>(), [0, 3]);
    for t in ["", "…", "(", "«\u{a0}"] { assert!(initiale(&[Span::texte(t)]).is_none(), "{t}") }
}
#[test] fn separateurs_dessines() {
    let (mut e, [_, a, _]) = Essai::chapitre();
    e.p.docs.get_mut(&a).unwrap().contenu.push(json!({"type": "separateur"}));
    e.p.docs.get_mut(&a).unwrap().contenu.push(para("Un pas."));
    let mut f = integre("numerique");
    let signes = |f: &Format| -> Vec<Signe> {
        e.livre(f).parties.iter()
            .flat_map(|p| &p.blocs)
            .filter_map(|b| if let Bloc::Separateur(s) = b { Some(s.clone()) } else { None })
            .collect()
    };
    let d = |n: &str| Signe::Dessin { nom: n.into(), repli: "* * *".into() };
    assert_eq!(signes(&f), [Signe::Blanc, Signe::Texte("⁂".into()), Signe::Blanc]);
    regle(&mut f, "scene", |m| { m.entre = Entre::Texte; m.dessin = "vague".into() });
    f.dessin = "losange".into();
    f.separateur = "* * *".into();
    assert_eq!(signes(&f), [Signe::Blanc, d("losange"), d("vague")]);
    f.coupure = Coupure { lignes_vides: true, sans_retrait: Some(true), ..Default::default() };
    assert_eq!(signes(&f), [d("losange"), d("losange"), d("vague")]);
    assert_eq!(paras(&e.livre(&f)).iter().map(|p| p.nu).collect::<Vec<_>>(), [false, true, true, true]);
    // En texte, un dessin s'écrit.
    let q = demande(Sortie::Txt);
    let t = String::from_utf8(compiler(&e.source(&q), &q, &f).unwrap().0).unwrap();
    assert_eq!(t.matches("* * *").count(), 3, "{t}");
}
#[test] fn epub_orne() {
    let (e, _) = Essai::chapitre();
    let mut f = integre("numerique");
    f.images.insert("sceau".into(), POINT.into());
    f.dessin = "fleuron".into();
    regle(&mut f, "chapitre", |m| {
        m.lettrine = 3;
        m.ornement = Some(Ornement { dessin: "image:sceau".into(), ..Default::default() });
        m.intitule = Some(Element { police: "Crimson Pro".into(), ..Element::depuis(&m.aspect, m.casse) })
    });
    regle(&mut f, "scene", |m| { m.entre = Entre::Texte; m.dessin = "fleuron".into() });
    f.texte.police = "EB Garamond".into();
    f.numerique = Numerique { polices: true, css: ".titre{color:#333}".into(), ouvre: Ouvre::Debut };
    let f = f.corriger();
    let v = e.fichiers(&f, Sortie::Epub);
    let (opf, css, c) = (texte(&v, "OEBPS/livre.opf"), texte(&v, "OEBPS/style.css"), texte(&v, "OEBPS/p0001.xhtml"));
    assert!(c.contains("<span class=\"numero\">Chapitre 1</span> <span class=\"titre\">Le port</span></h2>"), "{c}");
    assert!(c.contains("<span class=\"lettrine l3\">M</span>arthe descendit"), "{c}");
    assert!(c.contains("src=\"images/sceau.png\"") && v.contains_key("OEBPS/images/sceau.png"));
    assert!(c.contains("<svg ") && c.contains("currentColor") && opf.contains("properties=\"svg\""), "de nuit aussi");
    assert!(!c.contains("data-e"), "rien de l'aperçu ne sort");
    assert!(css.trim_end().ends_with(".titre{color:#333;}"), "la feuille ajoutée a le dernier mot");
    assert!(opf.contains("<guide><reference type=\"text\"") && opf.contains("href=\"p0001.xhtml\"/></guide>"));
    // Seulement les graisses dont le livre se sert ; ici, si les polices livrées sont sur l'ordinateur.
    for n in v.keys().filter(|n| n.starts_with("OEBPS/polices/")) {
        assert!(css.contains(n.trim_start_matches("OEBPS/")) && opf.contains(n.trim_start_matches("OEBPS/")));
        assert!(!n.contains("italique"), "{n}")
    }
    // Page web : tout est dedans, les images comme le reste.
    let q = demande(Sortie::Html);
    let h = String::from_utf8(compiler(&e.source(&q), &q, &f).unwrap().0).unwrap();
    assert!(h.contains(&format!("src=\"{POINT}\"")) && !h.contains("epub:type"));
    // Une feuille fautive n'entre pas, et le livre sort quand même ; l'utilisateur le sait avant.
    let g = Format { numerique: Numerique { css: "p{color:red".into(), ..f.numerique.clone() }, ..f.clone() };
    assert!(!texte(&e.fichiers(&g, Sortie::Epub), "OEBPS/style.css").contains("color:red"));
    let q = demande(Sortie::Epub);
    let a = apercu(&e.source(&q), &q, &g, &Default::default()).unwrap().bilan.alertes;
    assert!(a.iter().any(|a| a.code == "css_invalide" && a.detail == "1"), "{a:?}");
    let g = Format { numerique: Numerique { css: "p{background:url(x)}".into(), ..f.numerique.clone() }, ..f.clone() };
    let a = apercu(&e.source(&q), &q, &g, &Default::default()).unwrap().bilan.alertes;
    assert!(a.iter().any(|a| a.code == "css_ecarte"), "{a:?}");
}
#[test] fn apercu_qui_se_laisse_designer() {
    let (e, _) = Essai::chapitre();
    let mut f = integre("numerique");
    regle(&mut f, "chapitre", |m| { m.ornement = Some(Ornement::default()); m.lettrine = 3 });
    regle(&mut f, "scene", |m| m.entre = Entre::Texte);
    f.numerique.css = "body, html p{margin:0}".into();
    let q = demande(Sortie::Epub);
    let a = apercu(&e.source(&q), &q, &f, &Default::default()).unwrap();
    for x in ["numero", "titre", "ornement", "lettrine", "corps"] {
        assert!(a.texte.contains(&format!("data-e=\"{x}\" data-m=\"")), "{x}")
    }
    assert!(a.texte.contains("data-e=\"separateur\"") && a.texte.contains(
        "<article data-titre=\"Chapitre 1 – Le port\">"
    ));
    assert!(a.css.contains(".livre, .livre p{margin:0;}") && !a.css.contains("body"), "{}", a.css);
    f.entetes.pied[1] = "{page}".into();
    let q = demande(Sortie::Pdf);
    let brut = String::from_utf8_lossy(&apercu(&e.source(&q), &q, &f, &Default::default()).unwrap().pages).into_owned();
    assert!(brut.contains("catulla:titre/") && brut.contains("catulla:separateur/") && brut.contains("catulla:pied/"));
    let fichier = String::from_utf8_lossy(&compiler(&e.source(&q), &q, &f).unwrap().0).into_owned();
    assert!(!fichier.contains("catulla:"), "le PDF écrit n'en garde rien");
}
#[test] fn word_et_libreoffice_ornes() {
    let (e, _) = Essai::chapitre();
    let mut f = integre("livre");
    f.images.insert("sceau".into(), POINT.into());
    regle(&mut f, "chapitre", |m| {
        m.prefixe = "Chapitre {n:mot}\n".into();
        m.lettrine = 3;
        m.numero = Some(Element { casse: Casse::PetitesCapitales, apres: 8.0, ..Element::depuis(&m.aspect, m.casse) });
        m.ornement = Some(Ornement::default());
        m.filet_bas = Some(Filet { longueur: 20.0, epaisseur: 1.5, ..Default::default() })
    });
    regle(&mut f, "scene", |m| { m.entre = Entre::Texte; m.dessin = "image:sceau".into() });
    f.entetes.haut = Some(Bande { italique: true, filet: true, distance: 6.0, ..Default::default() });
    let f = f.corriger();
    let v = e.fichiers(&f, Sortie::Docx);
    let (doc, st, rel, ct) = (
        texte(&v, "word/document.xml"),
        texte(&v, "word/styles.xml"),
        texte(&v, "word/_rels/document.xml.rels"),
        texte(&v, "[Content_Types].xml")
    );
    // Le titre reste un seul paragraphe : la table de Word y lit « Chapitre un – Le port », pas la moitié.
    let p = doc.split("<w:p>").find(|p| p.contains("Le port") && p.contains("bookmarkStart")).unwrap();
    assert!(p.contains("Chapitre un") && p.contains("w:val=\"Titre2\"") && p.contains("<w:drawing>"), "{p}");
    assert!(doc.contains(
        "<w:pBdr><w:top w:val=\"single\" w:sz=\"12\""
    ) && doc.contains("w:dropCap=\"drop\" w:lines=\"3\""));
    assert!(st.contains("Chapitre, numéro") && st.contains("<w:smallCaps/>"));
    let images: Vec<&String> = v.keys().filter(|n| n.starts_with("word/media/")).collect();
    assert!(images.len() == 2 && images.iter().all(|n| v[*n].starts_with(b"\x89PNG")), "{images:?}");
    assert!(rel.matches("relationships/image\"").count() == 2 && ct.contains("Extension=\"png\""));
    let v = e.fichiers(&f, Sortie::Odt);
    let (c, st) = (texte(&v, "content.xml"), texte(&v, "styles.xml"));
    let h = c.split("<text:h ").nth(1).unwrap().split("</text:h>").next().unwrap();
    assert!(h.contains("Chapitre un") && h.contains("Le port") && h.contains("<draw:frame"), "{h}");
    assert!(c.contains(
        "<style:drop-cap style:lines=\"3\" style:length=\"1\""
    ) && c.contains("fo:border-top=\"1.50pt solid"));
    assert!(
        st.contains("fo:border-bottom=\"0.4pt solid")
            && texte(&v, "META-INF/manifest.xml").contains("Pictures/image0.png")
    );
    assert_eq!(v.keys().filter(|n| n.starts_with("Pictures/")).count(), 2);
}
#[test] fn pdf_orne() {
    let (mut e, [_, a, _]) = Essai::chapitre();
    let long = "Marthe descendit vers le port avant l’aube, et la pluie qui tombait depuis trois jours cessa d’un coup. ".repeat(6);
    e.p.docs.get_mut(&a).unwrap().contenu = vec![para(&long)];
    let q = demande(Sortie::Pdf);
    for (n, police) in [(2, "EB Garamond"), (3, "Times New Roman"), (5, "Liberation Sans")] {
        let mut f = integre("livre");
        f.images.insert("sceau".into(), POINT.into());
        f.texte.police = police.into();
        regle(&mut f, "chapitre", |m| {
            m.lettrine = n;
            m.ornement = Some(Ornement {
                dessin: "image:sceau".into(),
                place: PlaceOrnement::Titre,
                ..Default::default()
            });
            m.filet_haut = Some(Filet::default());
            m.filet_bas = Some(Filet { couleur: "#336699".into(), ..Default::default() })
        });
        regle(&mut f, "scene", |m| { m.entre = Entre::Texte; m.dessin = "vague".into() });
        f.entetes.haut = Some(Bande {
            casse: Casse::PetitesCapitales,
            filet: true,
            distance: 5.0,
            ..Default::default()
        });
        f.entetes.sur_blanches = true;
        f.entetes.debut_sans_pied = true;
        f.table.gras = true;
        let q = Demande { options: Options { table: Some(true), ..q.options.clone() }, ..q.clone() };
        let (o, _) = compiler(&e.source(&q), &q, &f.corriger()).unwrap();
        assert!(o.starts_with(b"%PDF"));
    }
    // Un mot seul, une phrase courte, une note dès la première ligne : la lettrine tient partout.
    let mut f = integre("livre");
    regle(&mut f, "chapitre", |m| m.lettrine = 4);
    for p in [
        para("Oui."),
        para("À"),
        json!({"type": "paragraphe", "attrs": {"style": "corps"}, "content": [
            {"type": "text", "text": "Le phare", "marks": [{"type": "italique"}]},
            {"type": "note", "content": [{"type": "text", "text": "Construit en 1863."}]},
            {"type": "saut_ligne"},
            {"type": "text", "text": " tournait."}
        ]})
    ] {
        e.p.docs.get_mut(&a).unwrap().contenu = vec![p];
        for s in [Sortie::Pdf, Sortie::Docx, Sortie::Odt, Sortie::Epub, Sortie::Html] {
            let q = demande(s);
            compiler(&e.source(&q), &q, &f).unwrap();
        }
    }
}
/// Un format vient parfois de quelqu'un d'autre : rien de ce qu'il porte n'est cru sur parole.
#[test] fn formats_venus_d_ailleurs() {
    let v = json!({
        "version": 1, "id": "x", "nom": "X",
        "dessin": "../../etc/passwd",
        "images": {
            "bon": POINT,
            "../x": POINT,
            "inutile": POINT,
            "faux": "data:image/png;base64,PHN2Zz4=",
            "loin": "https://exemple.org/pixel.png",
            "svg": "data:image/svg+xml;base64,PHN2Zz4="
        },
        "coupure": {"taille": 1e9, "espace": -4.0},
        "numerique": {"css": "x".repeat(90_000)},
        "entetes": {"haut": {"taille": 900.0, "distance": -5.0}},
        "misesEnPage": [{
            "id": "chapitre", "nom": "Chapitre", "titre": true, "lettrine": 200,
            "numero": {"taille": 1e30, "couleur": "red;}</style>", "ecart": 9e9, "police": "'};x{"},
            "ornement": {"dessin": "image:loin"},
            "filetHaut": {"longueur": 5000.0, "epaisseur": 0.0}
        }, {"id": "scene", "nom": "Scène", "dessin": "image:bon", "entre": "texte"}]
    });
    let f = depuis(&serde_json::to_vec(&v).unwrap()).unwrap();
    assert_eq!(f.images.keys().collect::<Vec<_>>(), ["bon"]);
    let m = &f.mises_en_page[0];
    let n = m.numero.as_ref().unwrap();
    assert!(m.ornement.is_none() && m.lettrine == 6 && n.taille == 144.0 && n.couleur.is_empty() && n.ecart == 100.0);
    assert!(
        f.dessin.is_empty() && f.coupure.taille == 500.0 && f.coupure.espace == 0.0 && f.numerique.css.len() == 40_000
    );
    let h = m.filet_haut.as_ref().unwrap();
    assert_eq!((h.longueur, h.epaisseur), (100.0, 0.25));
    let (e, _) = Essai::chapitre();
    let c = epub::css(&e.livre(&f), true);
    assert!(!c.contains("};x{") && !c.contains("</style"), "{c}");
    for s in [Sortie::Pdf, Sortie::Docx, Sortie::Odt, Sortie::Epub, Sortie::Html] {
        let q = demande(s);
        compiler(&e.source(&q), &q, &f).unwrap_or_else(|x| panic!("{s:?} {} {}", x.code, x.detail));
    }
    // Aller-retour : ce qui est réglé se retrouve, ce qui ne l'est pas ne s'écrit pas.
    let f2 = depuis(&serde_json::to_vec(&f).unwrap()).unwrap();
    assert_eq!(f, f2);
    let nu = serde_json::to_string(&integre("livre")).unwrap();
    for c in ["lettrine", "ornement", "filet", "coupure", "numerique", "images", "intitule", "haut\":{", "aPart"] {
        assert!(!nu.contains(&format!("\"{c}")), "{c} : {nu}")
    }
}
#[test] fn image_choisie() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("i.png");
    image::RgbaImage::from_pixel(3000, 1000, image::Rgba([10, 20, 30, 128])).save(&c).unwrap();
    let v = parure::reduire(&c).unwrap();
    let (ext, o) = parure::donnees(&v).unwrap();
    assert_eq!((ext, parure::dimensions(&o)), ("png", Some((1200.0, 400.0))), "réduite, transparence gardée");
    for (n, t) in [("faux.png", &b"pas une image"[..]), ("x.svg", b"<svg xmlns='http://www.w3.org/2000/svg'/>")] {
        let c = d.path().join(n);
        std::fs::write(&c, t).unwrap();
        assert_eq!(parure::reduire(&c).unwrap_err().code, "image_illisible")
    }
}
#[test]
fn une_page_de_gauche_reprend_celle_de_droite_ou_reste_vide() {
    use coeur::compilation::format::Entetes;
    let t = |a: &str, b: &str, c: &str| [a.to_string(), b.to_string(), c.to_string()];
    let mut e = Entetes { tete: t("", "{titre}", ""), ..Default::default() };
    assert_eq!(e.places(true, true), t("", "{titre}", ""));
    e.tete_paire = t("", " ", "");
    assert_eq!(e.places(true, true), t("", "", ""), "une espace dit : rien ici");
    assert_eq!(e.places(true, false), t("", "{titre}", ""));
    e.tete_paire = t("{auteur}", "", "");
    assert_eq!(e.places(true, true), t("{auteur}", "", ""));
}
#[test]
fn on_feuillette_le_livre_entier() {
    let mut e = Essai::nouveau();
    let m = e.p.manifeste.racines.manuscrit;
    let chapitres: Vec<Uuid> = (1..=20).map(|i| {
        let c = e.doc(Genre::Dossier, &format!("Chapitre d'essai {i}"), m, &[]);
        let long = vec![para(&"mot ".repeat(300)); 1 + i % 4];
        e.doc(Genre::Texte, "Scène", c, &long);
        c
    }).collect();
    let mut f = integre("livre");
    f.table = Table { active: true, fin: false, ..f.table };
    for liminaires in [Folios::Sans, Folios::Romain, Folios::Suite] {
        f.entetes.liminaires = liminaires;
        let mut q = demande(Sortie::Pdf);
        q.options.table = None;
        let s = e.source(&q);
        let p = compter_pages(&s, &q, &f).unwrap();
        let entier = pdf::composer(&assembler(&s, &q, &f)).unwrap();
        assert_eq!((p.total, p.debuts.len(), p.folios.len()), (entier.pages.len(), 21, 20));
        let folio = |d: &pdf::PagedDocument,
        n: usize| pdf::texte_de(d, n).split_whitespace().last().unwrap().to_string();
        for ici in [0, 1, 6, 13, 20] {
            let vue = Vue { ici, pages: Some(p.clone()) };
            let a = apercu(&s, &q, &f, &vue).unwrap();
            assert_eq!((a.debut, a.parties.len()), (ici, 21));
            assert!(a.fin > ici && a.parties[ici].docs.first() == ici.checked_sub(1).map(|i| &chapitres[i]));
            assert_eq!(a.blanches, usize::from(p.debuts[ici] % 2 == 0));
            // Chaque page de l'extrait est celle du livre, avec le même texte et le même folio.
            let mut l = assembler(&s, &q, &f);
            extraire(&mut l, &vue);
            let x = pdf::composer(&l).unwrap();
            for n in 0..x.pages.len() - a.blanches {
                let (la, ici_) = (pdf::texte_de(&x, n + a.blanches), pdf::texte_de(&entier, p.debuts[ici] - 1 + n));
                assert_eq!(la, ici_, "{liminaires:?}, partie {ici}, page {n}")
            }
        }
        assert_eq!(folio(&entier, p.debuts[1] - 1), p.folios[0]);
        // Sans connaître les pages, l'extrait se montre quand même, sans inventer de numéro.
        let a = apercu(&s, &q, &f, &Vue { ici: 6, pages: None }).unwrap();
        assert!(a.debut == 6 && a.blanches == 0 && !a.pages.is_empty());
        assert_eq!(
            apercu(&s, &q, &f, &Vue { ici: 900, pages: None }).unwrap().debut,
            20,
            "hors du livre : la dernière"
        );
    }
    // Un chapitre démesuré ne retient pas l'écran.
    let c = e.doc(Genre::Dossier, "Long", m, &[]);
    e.doc(Genre::Texte, "Scène", c, &vec![para(&"mot ".repeat(500)); 100]);
    let q = demande(Sortie::Epub);
    let a = apercu(&e.source(&q), &q, &integre("numerique"), &Vue { ici: 20, pages: None }).unwrap();
    assert!(a.texte.contains("[…]") && a.texte.len() < 160_000, "{}", a.texte.len());
}
#[test]
fn l_apercu_dit_ou_commence_chaque_texte() {
    let mut e = Essai::nouveau();
    let m = e.p.manifeste.racines.manuscrit;
    let c = e.doc(Genre::Dossier, "Le quai", m, &[]);
    let a = e.doc(Genre::Texte, "Un", c, &[para("Premier texte."), para("Sa suite.")]);
    let b = e.doc(Genre::Texte, "Deux", c, &[para("Second texte.")]);
    let q = demande(Sortie::Epub);
    let x = apercu(&e.source(&q), &q, &integre("numerique"), &Default::default()).unwrap().texte;
    let marque = |t: &str, u: Uuid| {
        let i = x.find(t).unwrap();
        x[x[..i].rfind("<p").unwrap()..i].contains(&u.to_string())
    };
    assert!(marque("Premier texte", a) && marque("Second texte", b) && !marque("Sa suite", a), "{x}");
    assert_eq!(x.matches("data-d=").count(), 3, "le chapitre, puis chaque scène : {x}");
    // Rien de tout cela ne sort dans un fichier produit.
    let q = demande(Sortie::Html);
    let l = assembler(&e.source(&q), &q, &integre("numerique"));
    assert!(!epub::page_seule(&l).contains("data-"));
    // Sans balises, un jalon que l'écran retire : l'aperçu seul en a.
    for s in [Sortie::Txt, Sortie::Md] {
        let q = demande(s);
        let t = apercu(&e.source(&q), &q, &integre("numerique"), &Default::default()).unwrap().texte;
        assert!(t.contains("\u{E001}1\u{E002}Premier texte.") && t.contains("\u{E001}2\u{E002}Second texte."), "{t}");
        let l = assembler(&e.source(&q), &q, &integre("numerique"));
        assert!(!format!("{}{}", texte::texte(&l), texte::markdown(&l)).contains('\u{E001}'));
    }
    let q = demande(Sortie::Pdf);
    let p = apercu(&e.source(&q), &q, &integre("livre"), &Default::default()).unwrap().pages;
    let t = String::from_utf8_lossy(&p);
    for u in [a, b, c] { assert_eq!(t.matches(&u.to_string()).count(), 1, "une seule adresse par texte") }
}
