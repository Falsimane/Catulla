//! Images posées dans un texte : elles ne se perdent pas, ne traînent pas, et le projet dit qu'il en contient.
use coeur::{envoi::Ou, images::images_du_texte, modele::*, modeles, operations, projet::*};
use serde_json::{json, Map, Value};
use std::{fs, path::{Path, PathBuf}};
use uuid::Uuid;
fn lieux(d: &Path) -> Lieux { Lieux { cache: d.join("cache"), archives: d.join("archives") } }
fn champs(v: Value) -> Map<String, Value> { v.as_object().unwrap().clone() }
fn png(n: u8) -> Vec<u8> { [b"\x89PNG\r\n\x1a\n".as_slice(), &[n; 40]].concat() }
fn para(t: &str) -> Value {
    json!({"type": "paragraphe", "attrs": {"style": "corps"}, "content": [{"type": "text", "text": t}]})
}
fn figure(i: &Image, legende: &str) -> Value {
    let mut v = json!({"type": "image", "attrs": {
        "src": i.id, "ext": i.ext, "taille": "moyenne", "desc": "", "l": 40, "h": 30
    }});
    if !legende.is_empty() { v["content"] = json!([{"type": "text", "text": legende}]) }
    v
}
struct Essai { d: tempfile::TempDir, p: Projet, racine: PathBuf }
impl Essai {
    fn nouveau() -> Self {
        let d = tempfile::tempdir().unwrap();
        let racine = d.path().join("P.catulla");
        Essai { p: Projet::creer(&racine, "Le Livre", lieux(d.path())).unwrap(), racine, d }
    }
    fn texte(&mut self, t: &str, parent: Uuid, corps: &[Value]) -> Uuid {
        let i = self.p.creer_document(Genre::Texte, t, parent, 99).unwrap().id;
        self.poser(i, corps);
        i
    }
    fn poser(&mut self, i: Uuid, corps: &[Value]) {
        self.p.enregistrer(i, champs(json!({ "contenu": corps }))).unwrap();
    }
    fn fichier(&self, i: &Image) -> PathBuf { self.p.chemin_image(i).unwrap() }
    fn format(&self) -> u64 {
        let v: Value = serde_json::from_slice(&fs::read(self.racine.join("projet.json")).unwrap()).unwrap();
        v["format"].as_u64().unwrap()
    }
    /// Ferme le projet, vieillit ses images et le rouvre.
    fn vieillir(self) -> Self {
        let Essai { d, p, racine } = self;
        drop(p);
        let quand = std::time::SystemTime::now() - std::time::Duration::from_secs(40 * 86400);
        for f in fs::read_dir(racine.join("medias")).unwrap().flatten() {
            fs::File::options().write(true).open(f.path()).unwrap().set_modified(quand).unwrap()
        }
        Essai { p: Projet::ouvrir(&racine, false, lieux(d.path())).unwrap().0, racine, d }
    }
}
/// Le numéro du projet ne change que le jour où une image entre dans un texte : tant qu'il n'y en a pas, la 1.4.0 l'ouvre.
#[test] fn le_format_suit_les_images() {
    let mut e = Essai::nouveau();
    let m = e.p.manifeste.racines.manuscrit;
    let i = e.p.deposer_image(&png(1)).unwrap();
    let a = e.texte("Un", m, &[para("Rien à voir.")]);
    e.p.enregistrer(a, champs(json!({ "image": i }))).unwrap();
    assert_eq!((e.format(), FORMAT), (5, 5), "un portrait n'y change rien");
    e.poser(a, &[para("Avant."), figure(&i, "Le port")]);
    assert_eq!(e.format(), 6);
    // Rouvert tel quel : ni conversion, ni archive.
    let Essai { d, p, racine } = e;
    drop(p);
    let (p, r) = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap();
    assert!(!r.migre && !d.path().join("archives").exists() && p.manifeste.format == 6);
    assert_eq!(images_du_texte(&p.doc(a).unwrap().contenu), [(i.clone(), "Le port".to_string())]);
    // La légende se cherche et se compte ; l'image ne compte pour rien.
    assert_eq!(compter(&p.doc(a).unwrap().corps()).0, 3);
    drop(p);
    // Un manifeste plus ancien que ses textes, laissé par un dossier synchronisé, se corrige à l'ouverture.
    let f = racine.join("projet.json");
    let mut v: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    v["format"] = 5.into();
    fs::write(&f, serde_json::to_vec(&v).unwrap()).unwrap();
    let p = Projet::ouvrir(&racine, false, lieux(d.path())).unwrap().0;
    let v: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    assert_eq!((p.manifeste.format, v["format"].as_u64()), (6, Some(6)));
    drop(p);
    let mut v = v;
    v["format"] = 7.into();
    fs::write(&f, serde_json::to_vec(&v).unwrap()).unwrap();
    assert_eq!(Projet::ouvrir(&racine, false, lieux(d.path())).err().unwrap().code, "format_trop_recent");
}
/// Un texte illustré qui arrive d'un autre ordinateur pendant que le projet est ouvert.
#[test] fn un_texte_illustre_arrive_du_dehors() {
    let mut e = Essai::nouveau();
    let m = e.p.manifeste.racines.manuscrit;
    let i = e.p.deposer_image(&png(1)).unwrap();
    let a = e.texte("Un", m, &[para("Avant.")]);
    let f = e.racine.join("documents").join(format!("{a}.json"));
    let mut v: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    v["contenu"] = json!([para("Avant."), figure(&i, "")]);
    fs::write(&f, serde_json::to_vec(&v).unwrap()).unwrap();
    assert_eq!(e.p.relire_externes("Avant").unwrap(), [a]);
    e.p.regler(champs(json!({ "auteur": "A. Dumas" }))).unwrap();
    assert_eq!(e.format(), 6);
}
/// Aucune image qu'un texte, une note, une version ou une copie montre encore ne s'efface ; les autres partent après trente jours.
#[test] fn rien_ne_s_efface_tant_qu_on_la_montre() {
    let mut e = Essai::nouveau();
    let (m, corb) = (e.p.manifeste.racines.manuscrit, e.p.manifeste.racines.corbeille);
    let l: Vec<Image> = (0..5).map(|n| e.p.deposer_image(&png(n)).unwrap()).collect();
    assert_eq!(e.p.deposer_image(&png(0)).unwrap(), l[0], "la même image ne prend qu'un fichier");
    let a = e.texte("Un", m, &[figure(&l[0], ""), figure(&l[1], "")]);
    e.p.enregistrer(a, champs(json!({ "notes": [figure(&l[2], "")] }))).unwrap();
    e.p.prendre_instantane(a, "Avec deux images").unwrap();
    e.poser(a, &[figure(&l[0], "")]);
    let mut e = e.vieillir();
    let reste = |e: &Essai| l.iter().map(|i| e.fichier(i).is_file()).collect::<Vec<_>>();
    assert_eq!(reste(&e), [true, true, true, false, false], "la deuxième n'est plus que dans une version");
    // Un double partage l'image : supprimer l'un ne la retire pas à l'autre.
    let b = Uuid::new_v4();
    let mut arbre = e.p.manifeste.arbre.clone();
    trouver(&mut arbre, corb).unwrap().enfants.push(Noeud::feuille(b));
    e.p.operer(operations::Operation {
        nom: "dupliquer".into(),
        arbre: Some(arbre),
        nouveaux: vec![operations::Nouveau { id: b, copie_de: Some(a), champs: Map::new() }],
        ..Default::default()
    }).unwrap();
    e.p.supprimer(&[b]).unwrap();
    assert_eq!(reste(&e)[..3], [true, true, true]);
    // Le document supprimé, ses versions et ses images partent avec lui.
    let mut arbre = e.p.manifeste.arbre.clone();
    let n = trouver(&mut arbre, m).unwrap().enfants.pop().unwrap();
    trouver(&mut arbre, corb).unwrap().enfants.push(n);
    e.p.operer(operations::Operation { nom: "jeter".into(), arbre: Some(arbre), ..Default::default() }).unwrap();
    e.p.supprimer(&[a]).unwrap();
    assert_eq!(reste(&e), [false, true, false, false, false], "celle de la version attend le ménage");
    assert_eq!(reste(&e.vieillir()), [false; 5]);
}
/// Vers un autre projet, puis par un modèle : les fichiers suivent, sous un identifiant à eux.
#[test] fn les_images_voyagent_avec_leur_texte() {
    let mut e = Essai::nouveau();
    let m = e.p.manifeste.racines.manuscrit;
    let i = e.p.deposer_image(&png(1)).unwrap();
    let perdue = Image { id: Uuid::new_v4(), ext: "png".into() };
    let a = e.texte("Un", m, &[figure(&i, "Le port"), figure(&i, ""), figure(&perdue, "Perdue")]);
    let mut q = Projet::creer(&e.d.path().join("Q.catulla"), "Q", lieux(e.d.path())).unwrap();
    let b = e.p.envoyer(&[a], &mut q, Ou::Manuscrit).unwrap().poses[0];
    let l = images_du_texte(&q.doc(b).unwrap().contenu);
    assert!(l[0].0 == l[1].0 && l[0].0.id != i.id && l[2].0 == perdue, "{l:?}");
    assert_eq!((q.octets_image(&l[0].0).unwrap(), q.manifeste.format), (png(1), 6));
    let ou = e.d.path().join("modeles");
    for textes in [true, false] {
        let n = modeles::enregistrer(&e.p, &ou, "Illustré", "", textes, true).unwrap().id;
        let c = e.d.path().join(format!("M{textes}.catulla"));
        let r = modeles::creer(&ou, &n, false, &c, "M", lieux(e.d.path())).unwrap();
        assert_eq!(r.octets_image(&i).is_ok(), textes);
        assert_eq!(images_du_texte(&r.doc(a).unwrap().contenu).len(), if textes { 3 } else { 0 });
    }
}
/// La boîte « Images du projet » : chaque image une fois, dans l'ordre du classeur, avec ce qui la nomme.
#[test] fn galerie_du_projet() {
    let mut e = Essai::nouveau();
    let (m, r) = (e.p.manifeste.racines.manuscrit, e.p.manifeste.racines.recherche);
    let (i, j) = (e.p.deposer_image(&png(1)).unwrap(), e.p.deposer_image(&png(2)).unwrap());
    let a = e.texte("Un", m, &[figure(&i, " Le port\n"), figure(&i, "")]);
    let rose = e.texte("Rose", r, &[]);
    e.p.enregistrer(rose, champs(json!({ "image": j }))).unwrap();
    let mut media = |t: &str, ext: &str, o: &[u8]| {
        let c = e.p.creer_document(Genre::Media, t, r, 99).unwrap().id;
        e.p.deposer_media(c, ext, o).unwrap();
        e.p.enregistrer(c, champs(json!({ "fichier": { "nom": t, "ext": ext } }))).unwrap();
        c
    };
    let (carte, _pdf, _double) = (
        media("Carte", "svg", b"<svg/>"),
        media("Plan", "pdf", b"%PDF"),
        media("Port", "png", &png(1))
    );
    let v = e.p.galerie();
    let dit: Vec<_> = v.iter().map(|x| (x.genre, x.id, x.doc, x.legende.as_str())).collect();
    assert_eq!(dit, [("texte", i.id, a, "Le port"), ("portrait", j.id, rose, ""), ("media", carte, carte, "")]);
}
/// En Markdown, l'image est posée à côté du texte et sa légende dessous.
#[test] fn export_en_markdown() {
    let mut e = Essai::nouveau();
    let m = e.p.manifeste.racines.manuscrit;
    let i = e.p.deposer_image(&png(1)).unwrap();
    let mut x = figure(&i, "Le *port*");
    x["attrs"]["desc"] = "Des bateaux [à quai]".into();
    let perdue = figure(&Image { id: Uuid::new_v4(), ext: "png".into() }, "Perdue");
    let a = e.texte("Un", m, &[para("Avant."), x, para("Après."), perdue]);
    let c = e.d.path().join("sortie");
    coeur::echange::exporter(&e.p, &[a], &c).unwrap();
    assert_eq!(fs::read(c.join("01 - Un - image 1.png")).unwrap(), png(1));
    let t = fs::read_to_string(c.join("01 - Un.md")).unwrap();
    let voulu = "Avant.\n\n![Des bateaux \\[à quai\\]](<01 - Un - image 1.png>)\n\nLe \\*port\\*\n\nAprès.\n\nPerdue\n";
    assert!(t.ends_with(voulu), "{t}");
    // Repris, le fichier retrouve son image.
    let f = c.join("01 - Un.md");
    let l = coeur::echange::lire(&f).unwrap();
    assert_eq!(l.images.len(), 1, "{:?}", l.images);
    assert_eq!((l.images[0].ext.as_str(), l.images[0].nom.as_str()), ("png", "01 - Un - image 1.png"));
    assert_eq!(coeur::echange::image(&f, &l.images[0].cle).unwrap(), png(1));
}
/// Un texte Markdown ne fait lire que les images rangées à côté de lui.
#[test] fn images_voisines_seulement() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("texte");
    fs::create_dir_all(c.join("vues")).unwrap();
    fs::write(d.path().join("secret.png"), png(1)).unwrap();
    fs::write(c.join("vues/le port.png"), png(2)).unwrap();
    std::os::unix::fs::symlink(d.path().join("secret.png"), c.join("lien.png")).unwrap();
    let absolu = d.path().join("secret.png");
    let f = c.join("a.md");
    fs::write(&f, format!(
        "Un.\n\n![a](vues/le%20port.png)\n\n![b](../secret.png)\n\n![c](<{}>)\n\n![d](https://exemple.fr/x.png)\n\n![e](lien.png)\n",
        absolu.display()
    )).unwrap();
    let l = coeur::echange::lire(&f).unwrap();
    assert_eq!(l.images.len(), 1, "{:?}", l.images);
    assert_eq!(coeur::echange::image(&f, &l.images[0].cle).unwrap(), png(2));
    for x in ["../secret.png", absolu.to_str().unwrap(), "lien.png", "../texte/../secret.png"] {
        assert!(coeur::echange::image(&f, x).is_err(), "{x}");
    }
}
/// Un projet venu d'ailleurs ne fait lire aucun autre fichier.
#[test] fn chemins_refuses() {
    let mut e = Essai::nouveau();
    let m = e.p.manifeste.racines.manuscrit;
    let i = e.p.deposer_image(&png(1)).unwrap();
    let mut x = figure(&i, "");
    x["attrs"]["ext"] = "png/../../projet.json".into();
    let mut y = figure(&i, "");
    y["attrs"]["src"] = "../../projet".into();
    let a = e.texte("Un", m, &[x, y]);
    assert!(images_du_texte(&e.p.doc(a).unwrap().contenu).is_empty() && e.p.galerie().is_empty());
    let r = e.p.octets_image(&Image { id: i.id, ext: "json".into() });
    assert_eq!(r.unwrap_err().code, "fichier_refuse");
}
