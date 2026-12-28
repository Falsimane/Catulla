//! Les images d'un texte, dans le livre et dans chaque fichier produit.
use coeur::{compilation::{format::*, livre::*, *}, modele::*, projet::*};
use image::{DynamicImage, ImageFormat, Rgb, RgbImage};
use serde_json::{json, Value};
use std::io::{Cursor, Read};
use uuid::Uuid;
fn dessin(l: u32, h: u32, genre: ImageFormat, teinte: u8) -> Vec<u8> {
    let i = RgbImage::from_fn(l, h, |x, y| Rgb([teinte, (x * 255 / l) as u8, (y * 255 / h) as u8]));
    let mut o = Cursor::new(vec![]);
    DynamicImage::ImageRgb8(i).write_to(&mut o, genre).unwrap();
    o.into_inner()
}
fn para(t: &str) -> Value {
    let c = if t.is_empty() { json!([]) } else { json!([{"type": "text", "text": t}]) };
    json!({"type": "paragraphe", "attrs": {"style": "corps"}, "content": c})
}
fn coupure() -> Value { json!({"type": "separateur"}) }
struct Essai { _d: tempfile::TempDir, p: Projet, rang: usize }
impl Essai {
    fn nouveau() -> Self {
        let d = tempfile::tempdir().unwrap();
        let l = Lieux { cache: d.path().join("c"), archives: d.path().join("a") };
        Essai { p: Projet::creer(&d.path().join("P.catulla"), "Le Livre", l).unwrap(), _d: d, rang: 0 }
    }
    fn image(&mut self, octets: &[u8], taille: &str, legende: &str) -> Value {
        let i = self.p.deposer_image(octets).unwrap();
        let mut v = json!({"type": "image", "attrs": {
            "src": i.id, "ext": i.ext, "taille": taille, "desc": "", "l": 1, "h": 1
        }});
        if !legende.is_empty() { v["content"] = json!([{"type": "text", "text": legende}]) }
        v
    }
    fn chapitre(&mut self, titre: &str, corps: Vec<Value>) -> Uuid {
        let m = self.p.manifeste.racines.manuscrit;
        let i = self.p.creer_document(Genre::Texte, titre, m, self.rang).unwrap().id;
        self.rang += 1;
        self.p.docs.get_mut(&i).unwrap().contenu = corps;
        i
    }
    fn livre(&self, f: &Format) -> Livre {
        let d = demande(Sortie::Pdf);
        assembler(&Source::depuis(&self.p, &d), &d, f)
    }
    fn fichier(&self, s: Sortie, f: &Format) -> (Vec<u8>, Vec<Alerte>) {
        let d = demande(s);
        let (o, b) = compiler(&Source::depuis(&self.p, &d), &d, f).unwrap();
        (o, b.alertes)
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
fn format(id: &str) -> Format { integres().into_iter().find(|f| f.id == id).unwrap() }
/// Une lettre par bloc : T titre, p paragraphe, i image, I image en pleine page, s séparateur, b ligne blanche.
fn forme(p: &Partie) -> String {
    p.blocs.iter().map(|b| match b {
        Bloc::Titre(_) => 'T',
        Bloc::Para(_) => 'p',
        Bloc::Image(x) if x.taille == Taille::Page => 'I',
        Bloc::Image(_) => 'i',
        Bloc::Separateur(Signe::Blanc) => 'b',
        Bloc::Separateur(_) => 's',
        Bloc::Table => 't'
    }).collect()
}
fn formes(l: &Livre) -> Vec<String> { l.parties.iter().map(forme).collect() }
fn zip(o: &[u8], nom: &str) -> Vec<u8> {
    let mut z = zip::ZipArchive::new(Cursor::new(o)).unwrap();
    let mut v = vec![];
    z.by_name(nom).unwrap_or_else(|_| panic!("{nom}")).read_to_end(&mut v).unwrap();
    v
}
fn noms(o: &[u8]) -> Vec<String> {
    zip::ZipArchive::new(Cursor::new(o)).unwrap().file_names().map(|nom| nom.unwrap().to_string()).collect()
}
fn texte(o: Vec<u8>) -> String { String::from_utf8(o).unwrap() }

#[test] fn une_image_entre_deux_paragraphes() {
    let mut e = Essai::nouveau();
    let i = e.image(&dessin(400, 300, ImageFormat::Png, 1), "petite", " Le port ");
    e.chapitre("Un", vec![para("Avant."), para(""), i.clone(), para(""), para("Après."), coupure(), i, para("Fin.")]);
    let l = e.livre(&format("livre"));
    // Les lignes vides contre l'image disparaissent ; un vrai séparateur reste.
    assert_eq!(formes(&l), ["Tpipsip"]);
    let x = l.figures().next().unwrap();
    assert_eq!(
        (x.taille, brut(&x.legende, false).as_str(), x.l, x.h, x.rang),
        (Taille::Petite, "Le port", 400.0, 300.0, Some(0))
    );
    assert_eq!(l.figures().map(|x| x.rang).collect::<Vec<_>>(), [Some(0), Some(1)]);
    // Sans les légendes, l'image garde de quoi être décrite… par sa description seulement.
    let mut f = format("livre");
    f.illustrations.legendes = false;
    assert!(e.livre(&f).figures().all(|x| x.legende.is_empty()));
}
#[test] fn une_planche_fait_face_au_chapitre() {
    let mut e = Essai::nouveau();
    let carte = e.image(&dessin(600, 900, ImageFormat::Jpeg, 2), "page", "La baie");
    // Seule dans son texte, avant le premier chapitre : ni titre, ni numéro.
    e.chapitre("Carte", vec![para(""), carte.clone()]);
    e.chapitre("Un", vec![para("Premier.")]);
    // Au tout début d'un chapitre : elle passe devant.
    e.chapitre("Deux", vec![carte.clone(), para("Deuxième.")]);
    // Au milieu : elle attend le haut d'une page, le texte ne s'arrête pas.
    e.chapitre("Trois", vec![para("Troisième."), carte, para("Encore.")]);
    let l = e.livre(&format("livre"));
    assert_eq!(formes(&l), ["I", "Tp", "I", "Tp", "TpIp"]);
    let numeros: Vec<String> = l.parties.iter().flat_map(|p| &p.blocs)
        .filter_map(|b| if let Bloc::Titre(t) = b { Some(t.ligne()) } else { None }).collect();
    assert_eq!(numeros, ["1 – Un", "2 – Deux", "3 – Trois"]);
    assert_eq!((l.parties[0].zone, l.parties[1].zone, l.parties[2].zone), (Zone::Liminaire, Zone::Corps, Zone::Corps));
    // Dans les pages : la carte à gauche, le chapitre en face, à droite.
    let d = demande(Sortie::Pdf);
    let s = Source::depuis(&e.p, &d);
    let p = compter_pages(&s, &d, &format("livre")).unwrap();
    assert_eq!(p.debuts[1], p.debuts[0] + 1);
    assert_eq!(p.debuts[3], p.debuts[2] + 1);
    assert!(p.debuts[0] % 2 == 0 && p.debuts[1] % 2 == 1, "{:?}", p.debuts);
    assert_eq!(p.corps, p.debuts[1], "le premier chapitre est la page 1");
    // Une planche n'a ni en-tête ni folio.
    let l = entier(&s, &d, &format("livre")).unwrap();
    let doc = pdf::composer(&l).unwrap();
    assert_eq!(pdf::texte_de(&doc, p.debuts[2] - 1).trim(), "La baie");
    // Au milieu du chapitre, l'image a sa page, et le texte qui la suit est resté avec celui qui la précède.
    let t = pdf::texte_de(&doc, p.debuts[4] - 1);
    assert!(t.contains("Troisième.") && t.contains("Encore."), "{t}");
    assert_eq!(pdf::texte_de(&doc, p.debuts[4]).trim(), "La baie");
}
/// Le cas ordinaire d'un roman : le chapitre est un dossier, la carte ouvre sa première scène ou se trouve seule devant elle.
#[test] fn une_planche_dans_un_chapitre_en_scenes() {
    let mut e = Essai::nouveau();
    let carte = e.image(&dessin(600, 900, ImageFormat::Jpeg, 2), "page", "La baie");
    let m = e.p.manifeste.racines.manuscrit;
    let mut scenes = vec![];
    for (k, (titre, l)) in [
        ("Un", vec![vec![carte.clone(), para("Premier.")], vec![para("Suite."), carte.clone()]]),
        ("Deux", vec![vec![carte.clone()], vec![para("Deuxième.")], vec![carte.clone(), para("Suite.")]])
    ].into_iter().enumerate() {
        let c = e.p.creer_document(Genre::Dossier, titre, m, k).unwrap().id;
        e.p.docs.get_mut(&c).unwrap().type_section = Some("chapitre".into());
        for (r, corps) in l.into_iter().enumerate() {
            let i = e.p.creer_document(Genre::Texte, "Scène", c, r).unwrap().id;
            let d = e.p.docs.get_mut(&i).unwrap();
            d.contenu = corps;
            d.type_section = Some("scene".into());
            scenes.push(i)
        }
    }
    let l = e.livre(&format("livre"));
    assert_eq!(formes(&l), ["I", "TpbpI", "I", "TpIbp"]);
    // On retrouve chaque scène là où elle est montrée, une planche seule nulle part ailleurs.
    let ou = |s: Uuid| l.parties.iter().enumerate()
        .flat_map(|(i, p)| p.docs.iter().filter(move |d| d.0 == s).map(move |d| (i, d.1))).collect::<Vec<_>>();
    assert_eq!(scenes.iter().map(|s| ou(*s)).collect::<Vec<_>>(), [
        vec![(0, 0), (1, 1)], vec![(1, 3)], vec![(2, 0)], vec![(3, 1)], vec![(3, 2)]
    ]);
}
#[test] fn chaque_fichier_porte_l_image() {
    let mut e = Essai::nouveau();
    let (a, b) = (dessin(1200, 800, ImageFormat::Jpeg, 3), dessin(500, 500, ImageFormat::Png, 4));
    let (x, y) = (e.image(&a, "moyenne", "Le port & l’île"), e.image(&b, "grande", ""));
    e.chapitre("Un", vec![para("Avant."), x.clone(), para("Entre."), y, x, para("Après.")]);
    let mut f = format("numerique");
    f.illustrations.filet = true;
    let (o, al) = e.fichier(Sortie::Epub, &f);
    assert!(al.iter().all(|a| !a.code.starts_with("image")), "{al:?}");
    let im: Vec<String> = noms(&o).into_iter().filter(|n| n.contains("images/")).collect();
    assert_eq!(im.len(), 2, "la même image deux fois ne fait qu'un fichier : {im:?}");
    assert!(im.iter().any(|n| zip(&o, n) == a) && im.iter().any(|n| zip(&o, n) == b), "les octets sont ceux du projet");
    let p = texte(zip(&o, "OEBPS/p0001.xhtml"));
    assert!(p.contains("<figure class=\"image moyenne\"><img alt=\"Le port &amp; l’île\" src=\"images/"), "{p}");
    assert!(p.contains("<figcaption>Le port &amp; l’île</figcaption>") && !p.contains("data-"));
    let (o, _) = e.fichier(Sortie::Html, &f);
    assert_eq!(texte(o).matches("src=\"data:image/").count(), 3);
    for (s, d, n) in [(Sortie::Docx, "word/document.xml", "word/media/"), (Sortie::Odt, "content.xml", "Pictures/")] {
        let (o, _) = e.fichier(s, &f);
        assert_eq!(noms(&o).iter().filter(|x| x.starts_with(n)).count(), 2);
        let t = texte(zip(&o, d));
        assert_eq!(t.matches("Le port &amp; l’île</").count(), if s == Sortie::Odt { 4 } else { 2 });
    }
    // Un texte n'a que les légendes, et le dit.
    for s in [Sortie::Md, Sortie::Txt] {
        let (o, al) = e.fichier(s, &f);
        assert!(texte(o).contains("Le port & l’île"));
        assert!(al.iter().any(|a| a.code == "images_hors" && a.n == 3), "{al:?}");
    }
}
#[test] fn en_gris_sur_le_papier_seulement() {
    let mut e = Essai::nouveau();
    let x = e.image(&dessin(300, 200, ImageFormat::Png, 200), "moyenne", "");
    e.chapitre("Un", vec![para("Avant."), x]);
    let mut f = format("livre");
    f.illustrations.gris = true;
    let couleur = |o: &[u8], n: &str| {
        let i = image::load_from_memory(&zip(o, n)).unwrap().to_rgb8();
        i.pixels().any(|p| p[0] != p[1] || p[1] != p[2])
    };
    let (o, _) = e.fichier(Sortie::Docx, &f);
    assert!(!couleur(&o, "word/media/image0.png"));
    let (o, _) = e.fichier(Sortie::Epub, &f);
    let n = noms(&o).into_iter().find(|n| n.contains("images/")).unwrap();
    assert!(couleur(&o, &n));
}
#[test] fn une_image_perdue_ou_abimee_n_arrete_pas_le_livre() {
    let mut e = Essai::nouveau();
    let (a, b) = (dessin(300, 200, ImageFormat::Jpeg, 5), dessin(300, 200, ImageFormat::Png, 6));
    let (perdue, abimee) = (e.image(&a, "grande", "Perdue"), e.image(&b, "grande", "Abîmée"));
    let fichier = |e: &Essai, v: &Value| e.p.chemin_image(&coeur::modele::Image {
        id: Uuid::parse_str(v["attrs"]["src"].as_str().unwrap()).unwrap(),
        ext: v["attrs"]["ext"].as_str().unwrap().into()
    }).unwrap();
    std::fs::remove_file(fichier(&e, &perdue)).unwrap();
    // L'en-tête reste bon, le dessin s'arrête en route.
    std::fs::write(fichier(&e, &abimee), &b[..b.len() / 2]).unwrap();
    e.chapitre("Le quai", vec![para("Avant."), perdue, abimee, para("Après.")]);
    for s in [Sortie::Pdf, Sortie::Epub, Sortie::Docx, Sortie::Odt, Sortie::Html] {
        let (o, al) = e.fichier(s, &format("livre"));
        assert!(o.len() > 500);
        let x = al.iter().find(|a| a.code == "image_absente").unwrap_or_else(|| panic!("{s:?} {al:?}"));
        assert_eq!((x.detail.as_str(), x.n), ("Le quai", 2), "{s:?}");
    }
}
#[test] fn nettete_et_mesures() {
    let mut e = Essai::nouveau();
    let (fine, floue) = (dessin(1200, 800, ImageFormat::Jpeg, 7), dessin(200, 130, ImageFormat::Jpeg, 8));
    let (a, b) = (e.image(&fine, "grande", ""), e.image(&floue, "grande", ""));
    e.chapitre("Le quai", vec![para("Avant."), a, b, para("Après.")]);
    let f = format("livre");
    let (_, al) = e.fichier(Sortie::Pdf, &f);
    assert_eq!(al.iter().filter(|a| a.code == "image_floue").map(|a| a.n).collect::<Vec<_>>(), [1]);
    let (_, al) = e.fichier(Sortie::Epub, &f);
    assert!(al.iter().all(|a| a.code != "image_floue"), "sur un écran, la question ne se pose pas");
    let d = demande(Sortie::Pdf);
    let a = apercu(&Source::depuis(&e.p, &d), &d, &f, &Vue::default()).unwrap();
    assert_eq!(
        a.images.iter().map(|x| (x.rang, x.taille, x.fine)).collect::<Vec<_>>(),
        [(Some(0), "grande", true), (Some(1), "grande", false)]
    );
    // Une image très haute ne déborde pas de sa page.
    let mut e = Essai::nouveau();
    let x = e.image(&dessin(100, 900, ImageFormat::Png, 9), "grande", "Le phare");
    e.chapitre("Un", vec![x, para("Après.")]);
    let l = e.livre(&f);
    let (w, h) = aspect::image(&f, l.figures().next().unwrap());
    assert!(h < aspect::hauteur(&f) * 0.81 && (w * 9.0 - h).abs() < 0.1);
}
/// Un commentaire qui commence dans une légende et finit dans le texte garde ses deux bornes, ou n'en a aucune.
#[test] fn commentaire_a_cheval_sur_une_legende() {
    let mut e = Essai::nouveau();
    let k = json!([{"type": "commentaire", "attrs": {"id": "c1", "texte": "À revoir", "date": 0}}]);
    let mut x = e.image(&dessin(300, 200, ImageFormat::Png, 10), "moyenne", "");
    x["content"] = json!([{"type": "text", "text": "Le port", "marks": k}]);
    let mut p = para("Après.");
    p["content"][0]["marks"] = k;
    e.chapitre("Un", vec![x, p]);
    let mut d = demande(Sortie::Docx);
    d.options.commentaires = true;
    for montrer in [true, false] {
        let mut f = format("livre");
        f.illustrations.legendes = montrer;
        let (o, _) = compiler(&Source::depuis(&e.p, &d), &d, &f).unwrap();
        let t = texte(zip(&o, "word/document.xml"));
        assert_eq!((t.matches("commentRangeStart").count(), t.matches("commentRangeEnd").count()), (1, 1));
    }
}
/// Rien ne change pour un livre sans image.
#[test] fn un_livre_sans_image_garde_sa_source() {
    let mut e = Essai::nouveau();
    e.chapitre("Un", vec![para("Avant."), para("Après.")]);
    let s = pdf::source(&e.livre(&format("livre")));
    assert!(!s.contains("planche") && !s.contains("rect("));
    let j = serde_json::to_string(&format("livre")).unwrap();
    assert!(!j.contains("illustrations"), "une présentation jamais réglée s'écrit comme avant");
}
/// L'aperçu montre un morceau du livre : une image y garde son rang, une page son côté, et la planche son chapitre.
#[test] fn un_extrait_garde_rangs_et_cotes() {
    let mut e = Essai::nouveau();
    let (carte, petite) = (
        e.image(&dessin(600, 900, ImageFormat::Jpeg, 2), "page", "La baie"),
        e.image(&dessin(300, 200, ImageFormat::Png, 3), "petite", "")
    );
    let long = |n: usize| (0..n).map(|_| para(&"La pluie tombait depuis le matin. ".repeat(30))).collect::<Vec<_>>();
    e.chapitre("Un", [long(2), vec![petite.clone()], long(30)].concat());
    e.chapitre("Deux", [vec![carte], long(3), vec![petite]].concat());
    let (d, f) = (demande(Sortie::Pdf), format("livre"));
    let s = Source::depuis(&e.p, &d);
    let p = compter_pages(&s, &d, &f).unwrap();
    assert_eq!(p.debuts.len(), 3);
    for (pages, ici) in [(None, 2), (Some(p.clone()), 2), (Some(p.clone()), 1)] {
        let connu = pages.is_some();
        let vue = Vue { ici, pages };
        let a = apercu(&s, &d, &f, &vue).unwrap();
        assert_eq!((a.debut, a.fin, a.blanches), (1, 3, 1), "la planche ouvre l'extrait, à gauche");
        assert_eq!(a.images.iter().map(|x| x.rang).collect::<Vec<_>>(), [Some(0), Some(0), Some(1)]);
        let mut l = assembler(&s, &d, &f);
        extraire(&mut l, &vue);
        let x = l.extrait.as_ref().unwrap();
        assert_eq!((x.figures, x.page), (1, if connu { p.debuts[1] } else { 0 }));
        let mut l2 = l.clone();
        l2.extrait.as_mut().unwrap().figures = 0;
        assert!(epub::html(&l).contains("data-e=\"image\" data-m=\"1\"") && epub::html(&l2).contains("data-m=\"0\""));
    }
}
/// Les lignes de texte tombent toutes à un nombre entier de pas du haut de la page, quoi qu'il y ait entre elles.
#[test] fn lignes_face_a_face() {
    let mut e = Essai::nouveau();
    let (port, carte) = (
        e.image(&dessin(400, 260, ImageFormat::Png, 1), "moyenne", "Le port, tel qu'il était"),
        e.image(&dessin(600, 900, ImageFormat::Jpeg, 2), "page", "")
    );
    let phrase = "La pluie tombait depuis le matin sur les toits de zinc, et personne ne songeait à partir. ";
    let style = |s: &str,
    t: String| json!({"type": "paragraphe", "attrs": {"style": s}, "content": [{"type": "text", "text": t}]});
    let marque = |m: &str| json!({"type": "paragraphe", "attrs": {"style": "corps"}, "content": [
        {"type": "text", "text": phrase.repeat(2)}, {"type": "text", "text": phrase.repeat(2), "marks": [{"type": m}]},
        {"type": "note", "content": [{"type": "text", "text": "Une note au bas de la page."}]},
        {"type": "text", "text": "Fin."}
    ]});
    let mut corps = vec![];
    for k in 0..14 {
        corps.push(para(&phrase.repeat(2 + k % 4)));
        corps.push(match k {
            0 => port.clone(),
            1 => style("titre", "Un titre interne".into()),
            2 => style("citation", phrase.repeat(9)),
            3 => coupure(),
            4 => style("vers", "Vers un".into()),
            5 => marque("code"),
            6 => marque("capitales"),
            7 => carte.clone(),
            8 => style("epigraphe", "Courte.".into()),
            9 => marque("exposant"),
            10 => style(
                "titre",
                "Un titre interne assez long pour prendre deux lignes entières, et peut-être davantage".into()
            ),
            11 => style("code", phrase.repeat(3)),
            12 => port.clone(),
            _ => para("")
        });
    }
    for t in ["Un", "Deux", "Trois"] { e.chapitre(t, corps.clone()); }
    let verifier = |f: &Format, quoi: &str| {
        let d = demande(Sortie::Pdf);
        let l = entier(&Source::depuis(&e.p, &d), &d, f).unwrap();
        let doc = pdf::composer(&l).unwrap();
        let (pas, c) = (aspect::ligne(f), f.texte.corps);
        let (mut n, mut faux) = (0, vec![]);
        for p in 0..doc.pages.len() {
            for (y, t) in pdf::lignes_de(&doc, p) {
                if (t - c).abs() > 0.01 { continue }
                let k = (y - f.page.haut * 72.0 / 25.4 - 0.75 * c) / pas;
                n += 1;
                if (k - k.round()).abs() * pas > 0.05 { faux.push((p + 1, y, k)) }
            }
        }
        assert!(n > 300, "{quoi} : {n} lignes seulement");
        (n, faux)
    };
    // Le signe entre deux scènes et la légende ont leur taille : seules restent les lignes de texte.
    let mut f = format("livre");
    f.table.active = false;
    f.coupure.taille = 120.0;
    assert!(f.texte.grille, "le livre imprimé a ses lignes face à face");
    let mut cas: Vec<(&str, Format)> = vec![("livre", f.clone())];
    for (nom, g) in [
        ("interligne serré", (|f| f.texte.interligne = 0.8) as fn(&mut Format)),
        ("interligne large", |f| f.texte.interligne = 1.7),
        ("espace entre les paragraphes", |f| f.texte.apres = 6.0),
        ("lettrine", |f| for m in &mut f.mises_en_page { m.lettrine = 3 }),
        ("ligne blanche entre les scènes", |f| {
            for m in &mut f.mises_en_page { m.separateur = String::new(); m.entre = Entre::Blanc }
            f.coupure.espace = 0.4
        }),
        ("notes en fin de chapitre", |f| f.notes = PlaceNotes::Chapitre),
        ("chapitres qui se suivent", |f| for m in &mut f.mises_en_page { m.saut = Saut::Aucun }),
        ("titres sans page blanche", |f| for m in &mut f.mises_en_page {
            m.saut = Saut::Page;
            m.blancs = 0;
            m.aspect.avant = 13.0;
            m.aspect.apres = 7.0
        })
    ] {
        let mut x = f.clone();
        g(&mut x);
        cas.push((nom, x));
    }
    for (nom, f) in &cas {
        let (n, faux) = verifier(f, nom);
        assert!(
            faux.is_empty(),
            "{nom} : {} lignes sur {n} hors de la grille, {:?}",
            faux.len(),
            &faux[..faux.len().min(6)]
        );
    }
    // Éteint, rien ne les y tient : l'essai mesure bien quelque chose.
    f.texte.grille = false;
    assert!(!verifier(&f, "sans grille").1.is_empty());
}
