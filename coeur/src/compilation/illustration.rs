//! Les images posées dans le texte, prêtes à entrer dans un livre : lues, vérifiées, mises en gris ou allégées pour l'écran.
//! Leur place vient de `livre.rs`, leur taille de `aspect.rs` : ici, on ne s'occupe que des fichiers.
use super::{aspect, livre::{Bloc, Image, Livre}, Alerte, Sortie, Source};
use image::{codecs::jpeg::JpegEncoder, DynamicImage, ImageFormat, ImageReader};
use serde::Serialize;
use std::{collections::HashMap, io::Cursor, path::{Path, PathBuf}, sync::{Arc, Mutex, OnceLock}};
use uuid::Uuid;
/// Un fichier du projet qu'un texte montre. Sa taille se lit dans son en-tête, une seule fois.
pub struct Fichier { chemin: PathBuf, taille: OnceLock<Option<(f32, f32)>> }
impl Fichier {
    pub fn nouveau(chemin: PathBuf) -> Self { Fichier { chemin, taille: OnceLock::new() } }
    pub fn ext(&self) -> Option<String> { Some(self.chemin.extension()?.to_str()?.into()) }
    /// Rien si le fichier manque, ou s'il n'est pas une image que les sorties savent écrire.
    pub fn taille(&self) -> Option<(f32, f32)> {
        *self.taille.get_or_init(|| {
            let (l, h) = ImageReader::open(&self.chemin).ok()?.with_guessed_format().ok()?.into_dimensions().ok()?;
            (l > 0 && h > 0 && l <= COTE && h <= COTE).then_some((l as f32, h as f32))
        })
    }
}
const COTE: u32 = 12_000;
/// Côté d'une image à l'écran : assez pour une page, assez peu pour suivre chaque réglage.
const ECRAN: u32 = 1200;
/// En dessous, en points d'image par pouce de papier, une image manque de netteté.
const FINE: f32 = 200.0;
fn decoder(o: &[u8]) -> Option<DynamicImage> {
    let mut l = ImageReader::new(Cursor::new(o)).with_guessed_format().ok()?;
    let mut limites = image::Limits::default();
    limites.max_image_width = Some(COTE);
    limites.max_image_height = Some(COTE);
    limites.max_alloc = Some(600 << 20);
    l.limits(limites);
    l.decode().ok()
}
fn ecrire(i: &DynamicImage, png: bool, qualite: u8) -> Option<Image> {
    let mut o = Cursor::new(vec![]);
    if png {
        i.write_to(&mut o, ImageFormat::Png).ok()?
    } else if i.color().has_color() {
        i.to_rgb8().write_with_encoder(JpegEncoder::new_with_quality(&mut o, qualite)).ok()?
    } else {
        i.to_luma8().write_with_encoder(JpegEncoder::new_with_quality(&mut o, qualite)).ok()?
    }
    Some(Image { ext: if png { "png" } else { "jpg" }.into(), octets: o.into_inner() })
}
/// Une image relue en entier : un fichier abîmé ne doit pas arrêter le livre. Elle garde ses octets, sauf s'il faut la changer.
fn preparer(chemin: &Path, gris: bool, ecran: bool) -> Option<Image> {
    let octets = std::fs::read(chemin).ok()?;
    let genre = crate::images::genre(&octets)?;
    let i = decoder(&octets)?;
    let petite = ecran && i.width().max(i.height()) > ECRAN;
    let gris = gris && i.color().has_color();
    if !petite && !gris && matches!(genre, "png" | "jpg") { return Some(Image { ext: genre.into(), octets }) }
    let i = if petite { i.thumbnail(ECRAN, ECRAN) } else { i };
    let png = i.color().has_alpha() || genre != "jpg" && !petite;
    let i = if gris { i.grayscale() } else { i };
    ecrire(&i, png, if ecran { 85 } else { 93 })
}
/// Ce qu'on a déjà préparé pour l'écran. Le fichier d'une image ne change jamais : un autre dessin porte un autre identifiant.
type Gardees = HashMap<(PathBuf, bool), Option<Arc<Image>>>;
fn gardees() -> &'static Mutex<Gardees> {
    static G: OnceLock<Mutex<Gardees>> = OnceLock::new();
    G.get_or_init(Default::default)
}
fn pour_ecran(chemin: &Path, gris: bool) -> Option<Arc<Image>> {
    let cle = (chemin.to_path_buf(), gris);
    let tenir = || gardees().lock().unwrap_or_else(|e| e.into_inner());
    if let Some(x) = tenir().get(&cle) { return x.clone() }
    let x = preparer(chemin, gris, true).map(Arc::new);
    let mut g = tenir();
    if g.values().flatten().map(|i| i.octets.len()).sum::<usize>() > 80 << 20 { g.clear() }
    g.insert(cle, x.clone());
    x
}
/// Fait entrer dans le livre les images de ses pages. Une image qui ne se lit pas laisse sa place vide, et le dit.
pub fn charger(l: &mut Livre, s: &Source, sortie: Sortie, ecran: bool) {
    let gris = l.format.illustrations.gris && imprimee(sortie);
    let mut cles: Vec<(String, String)> = vec![];
    for x in l.figures() {
        if !cles.iter().any(|c| c.0 == x.cle) { cles.push((x.cle.clone(), x.titre.clone())) }
    }
    use rayon::prelude::*;
    let lues: Vec<_> = cles.into_par_iter().map(|(cle, titre)| {
        let c = s.fichier(&cle).map(|f| f.chemin.clone());
        let i = c.and_then(|c| if ecran {
            pour_ecran(&c, gris)
        } else {
            preparer(&c, gris, false).map(Arc::new)
        });
        (cle, titre, i)
    }).collect();
    for (cle, titre, i) in lues {
        match i { Some(i) => { l.images.insert(cle, i); } None => l.alerter("image_absente", &titre) }
    }
}
/// Les sorties qui finissent sur du papier.
pub fn imprimee(s: Sortie) -> bool { matches!(s, Sortie::Pdf | Sortie::Docx | Sortie::Odt) }
/// Ce que l'écran doit savoir d'une image montrée : où elle se trouve dans le projet, sa taille, et si elle sera nette sur le papier.
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Montree { pub doc: Uuid, pub rang: Option<usize>, pub taille: &'static str, pub fine: bool }
pub fn montrees(l: &Livre) -> Vec<Montree> {
    l.figures().map(|x| Montree {
        doc: x.doc,
        rang: x.rang,
        taille: x.taille.nom(),
        fine: aspect::nettete(&l.format, x) >= FINE
    }).collect()
}
/// Ce qu'il faut savoir des images avant de les imprimer, ou de les perdre.
pub fn verifier(l: &mut Livre, s: Sortie) {
    if matches!(s, Sortie::Md | Sortie::Txt) {
        let n = l.figures().count();
        if n > 0 { l.alertes.push(Alerte { code: "images_hors", detail: n.to_string(), n }) }
    } else if imprimee(s) {
        let floues: Vec<String> = l.figures()
            .filter(|x| aspect::nettete(&l.format, x) < FINE)
            .map(|x| x.titre.clone())
            .collect();
        for t in floues { l.alerter("image_floue", &t) }
    }
}
impl Livre {
    /// Les images du livre, dans l'ordre où elles se lisent.
    pub fn figures(&self) -> impl Iterator<Item = &super::livre::Figure> {
        self.parties.iter()
            .flat_map(|p| &p.blocs)
            .filter_map(|b| if let Bloc::Image(x) = b { Some(x) } else { None })
    }
}
