//! Portraits des fiches, images des cartes et images posées dans un texte : `medias/image-{identifiant}.{extension}`. Un document copié partage l'image de l'original.
use crate::{atomique, erreur::{err, Res}, modele::*, projet::Projet};
use serde::Serialize;
use serde_json::Value;
use std::{collections::HashSet, fs, io, path::{Path, PathBuf}};
use uuid::Uuid;
const PREFIXE: &str = "image-";
pub const EXTENSIONS: [&str; 4] = ["png", "jpg", "gif", "webp"];
/// Le contenu fait foi, jamais le nom du fichier.
pub fn genre(o: &[u8]) -> Option<&'static str> {
    if o.starts_with(b"\x89PNG\r\n\x1a\n") { Some("png") } else if o
        .starts_with(&[0xff, 0xd8, 0xff]) { Some("jpg") } else if o
        .starts_with(b"GIF8") { Some("gif") } else if o
        .len() > 12 && &o[..4] == b"RIFF" && &o[8..12] == b"WEBP" { Some("webp") } else { None }
}
/// Une image du projet, pour la boîte qui les montre toutes. `id` est celui du fichier, ou du document quand c'est un média de la recherche.
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Vignette { pub genre: &'static str, pub id: Uuid, pub ext: String, pub doc: Uuid, pub legende: String }
fn long(c: &Path) -> Option<u64> { fs::metadata(c).ok().map(|m| m.len()) }
fn memes(a: &Path, b: &Path) -> bool { matches!((fs::read(a), fs::read(b)), (Ok(x), Ok(y)) if x == y) }
/// Le fichier contient-il ces octets quelque part ?
fn contient(c: &Path, quoi: &[u8]) -> io::Result<bool> { Ok(fs::read(c)?.windows(quoi.len()).any(|w| w == quoi)) }
impl Projet {
    pub fn chemin_image(&self, i: &Image) -> Res<PathBuf> {
        if !EXTENSIONS.contains(&i.ext.as_str()) { return err("fichier_refuse", &i.ext) }
        Ok(self.racine.join("medias").join(format!("{PREFIXE}{}.{}", i.id, i.ext)))
    }
    /// Range une image ; elle n'appartient à un document que lorsqu'une opération l'y pose. La même image, déposée deux fois, ne prend qu'un fichier.
    pub fn deposer_image(&self, octets: &[u8]) -> Res<Image> {
        self.modifiable()?;
        let Some(ext) = genre(octets) else { return err("media_illisible", "") };
        let d = self.racine.join("medias");
        for i in self.fichiers_images().into_iter().filter(|i| i.ext == ext) {
            let c = self.chemin_image(&i)?;
            if long(&c) == Some(octets.len() as u64) && fs::read(&c).is_ok_and(|o| o == octets) {
                // Remise à neuf : le ménage ne doit pas l'emporter avant qu'un document la montre.
                let _ = fs::File::options().append(true)
                    .open(&c)
                    .and_then(|f| f.set_modified(std::time::SystemTime::now()));
                return Ok(i)
            }
        }
        let i = Image { id: Uuid::new_v4(), ext: ext.into() };
        fs::create_dir_all(d)?; atomique::ecrire(&self.chemin_image(&i)?, octets)?; Ok(i)
    }
    pub fn image(&self, doc: Uuid) -> Res<Vec<u8>> {
        match &self.doc(doc)?.image { Some(i) => self.octets_image(i), None => err("introuvable", doc) }
    }
    pub fn octets_image(&self, i: &Image) -> Res<Vec<u8>> { Ok(fs::read(self.chemin_image(i)?)?) }
    fn fichiers_images(&self) -> Vec<Image> {
        fs::read_dir(self.racine.join("medias")).into_iter().flatten().flatten().filter_map(|e| {
            let n = e.file_name().to_string_lossy().into_owned();
            let (id, ext) = n.strip_prefix(PREFIXE)?.split_once('.')?;
            Some(Image { id: Uuid::parse_str(id).ok()?, ext: EXTENSIONS.contains(&ext).then(|| ext.into())? })
        }).collect()
    }
    /// Toutes celles qu'un document montre : son portrait, et celles de son texte et de ses notes.
    fn vues(&self) -> HashSet<Uuid> { self.docs.values().flat_map(Document::images).map(|i| i.id).collect() }
    /// Une version gardée, ou un fichier mis de côté, la montre-t-elle ? Au moindre doute, oui : on n'efface pas ce qui servirait encore.
    fn citee(&self, id: Uuid) -> bool {
        fn va(d: &Path, quoi: &[u8]) -> io::Result<bool> {
            let l = match fs::read_dir(d) {
                Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(false),
                l => l?
            };
            for e in l {
                let e = e?;
                let c = e.path();
                // Un raccourci vers un dossier ne se suit pas : il pourrait tourner en rond.
                if if e.file_type()?.is_dir() { va(&c, quoi)? } else { contient(&c, quoi)? } { return Ok(true) }
            }
            Ok(false)
        }
        let quoi = id.to_string();
        ["instantanes", "conflits"].iter().any(|d| va(&self.racine.join(d), quoi.as_bytes()).unwrap_or(true))
    }
    /// Images de documents supprimés pour de bon, sauf si un autre document ou une version les montre encore.
    pub(crate) fn effacer_images(&self, l: &[Image]) {
        let vues = self.vues();
        for i in l {
            if vues.contains(&i.id) || self.citee(i.id) { continue }
            if let Ok(c) = self.chemin_image(i) { let _ = fs::remove_file(c); }
        }
    }
    /// À l'ouverture : efface les images que plus rien ne montre depuis longtemps. Le délai laisse à un dossier synchronisé le temps d'apporter le document qui va avec.
    pub(crate) fn menage_images(&self) {
        if self.lecture_seule { return } let vues = self.vues();
        for i in self.fichiers_images() {
            if vues.contains(&i.id) { continue }
            let Ok(c) = self.chemin_image(&i) else { continue };
            let vieille = fs::metadata(&c)
                .and_then(|m| m.modified())
                .ok()
                .and_then(|d| d.elapsed().ok())
                .is_some_and(|d| d.as_secs() > 30 * 86400);
            if vieille && !self.citee(i.id) { let _ = fs::remove_file(c); }
        }
    }
    /// Toutes les images du projet, une fois chacune : celles des textes dans l'ordre du classeur, puis les portraits, puis les médias de la recherche.
    pub fn galerie(&self) -> Vec<Vignette> {
        let mut ids = vec![];
        self.manifeste.arbre.iter().for_each(|n| n.ids(&mut ids));
        let docs: Vec<&Document> = ids.iter().filter_map(|i| self.docs.get(i)).collect();
        let (mut v, mut vus, mut chemins) = (vec![], HashSet::new(), Vec::<(u64, PathBuf)>::new());
        let mut garder = |genre: &'static str, id: Uuid, ext: &str, doc: Uuid, legende: String, c: Res<PathBuf>| {
            let Ok(c) = c else { return };
            let Some(n) = long(&c) else { return };
            if !vus.insert(id) || chemins.iter().any(|(m, x)| *m == n && memes(x, &c)) { return }
            chemins.push((n, c));
            v.push(Vignette { genre, id, ext: ext.into(), doc, legende })
        };
        for d in &docs {
            for (i, l) in images_du_texte(&d.contenu) {
                garder("texte", i.id, &i.ext, d.id, l, self.chemin_image(&i))
            }
        }
        for d in &docs {
            if let Some(i) = &d.image { garder("portrait", i.id, &i.ext, d.id, String::new(), self.chemin_image(i)) }
        }
        for d in docs.iter().filter(|d| d.genre == Genre::Media) {
            let Some(f) = d.fichier.as_ref().filter(|f| f.ext.to_lowercase() != "pdf") else { continue };
            garder("media", d.id, &f.ext, d.id, String::new(), self.chemin_media(d.id, &f.ext))
        }
        v
    }
}
/// Les images d'un texte, chacune avec sa légende. Un identifiant ou une extension qui n'en est pas une ne mène nulle part.
pub fn images_du_texte(l: &[Value]) -> Vec<(Image, String)> {
    l.iter().filter(|b| b["type"] == "image").filter_map(|b| {
        let a = &b["attrs"];
        let ext = a["ext"].as_str().filter(|e| EXTENSIONS.contains(e))?;
        let i = Image { id: Uuid::parse_str(a["src"].as_str()?).ok()?, ext: ext.into() };
        Some((i, extraire(b["content"].as_array().map_or(&[][..], |c| c), false).replace('\n', "").trim().into()))
    }).collect()
}
impl Document {
    pub fn images(&self) -> Vec<Image> {
        let d = |l: &[Value]| images_du_texte(l).into_iter().map(|x| x.0).collect::<Vec<_>>();
        self.image.iter().cloned().chain(d(&self.contenu)).chain(d(&self.notes)).collect()
    }
    /// Vrai si son texte ou ses notes contiennent une image : une version de Catulla d'avant la 1.5.0 ne saurait pas les lire.
    pub(crate) fn illustre(&self) -> bool { self.contenu.iter().chain(&self.notes).any(|b| b["type"] == "image") }
}
