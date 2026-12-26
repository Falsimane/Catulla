//! Portraits des fiches et images des cartes : `medias/image-{identifiant}.{extension}`. Un document copié partage l'image de l'original.
use crate::{atomique, erreur::{err, Res}, modele::Image, projet::Projet};
use std::{collections::HashSet, fs, path::PathBuf};
use uuid::Uuid;
const PREFIXE: &str = "image-";
/// Le contenu fait foi, jamais le nom du fichier.
pub fn genre(o: &[u8]) -> Option<&'static str> {
    if o.starts_with(b"\x89PNG\r\n\x1a\n") { Some("png") } else if o
        .starts_with(&[0xff, 0xd8, 0xff]) { Some("jpg") } else if o
        .starts_with(b"GIF8") { Some("gif") } else if o
        .len() > 12 && &o[..4] == b"RIFF" && &o[8..12] == b"WEBP" { Some("webp") } else { None }
}
impl Projet {
    fn chemin_image(&self, i: &Image) -> Res<PathBuf> {
        if !["png", "jpg", "gif", "webp"].contains(&i.ext.as_str()) { return err("fichier_refuse", &i.ext) }
        Ok(self.racine.join("medias").join(format!("{PREFIXE}{}.{}", i.id, i.ext)))
    }
    /// Range une image ; elle n'appartient à un document que lorsqu'une opération l'y pose.
    pub fn deposer_image(&self, octets: &[u8]) -> Res<Image> {
        self.modifiable()?;
        let Some(ext) = genre(octets) else { return err("media_illisible", "") };
        let i = Image { id: Uuid::new_v4(), ext: ext.into() };
        fs::create_dir_all(self.racine.join("medias"))?; atomique::ecrire(&self.chemin_image(&i)?, octets)?; Ok(i)
    }
    pub fn image(&self, doc: Uuid) -> Res<Vec<u8>> {
        match &self.doc(doc)?.image { Some(i) => Ok(fs::read(self.chemin_image(i)?)?), None => err("introuvable", doc) }
    }
    fn vues(&self) -> HashSet<Uuid> { self.docs.values().filter_map(|d| d.image.as_ref().map(|i| i.id)).collect() }
    /// Images de documents supprimés pour de bon, sauf si un autre document les montre encore.
    pub(crate) fn effacer_images(&self, l: &[Image]) {
        let vues = self.vues();
        for i in l { if !vues.contains(&i.id) { if let Ok(c) = self.chemin_image(i) { let _ = fs::remove_file(c); } } }
    }
    /// À l'ouverture : efface les images que plus aucun document ne montre depuis longtemps. Le délai laisse à un dossier synchronisé le temps d'apporter le document qui va avec.
    pub(crate) fn menage_images(&self) {
        if self.lecture_seule { return } let vues = self.vues();
        for e in fs::read_dir(self.racine.join("medias")).into_iter().flatten().flatten() {
            let n = e.file_name().to_string_lossy().into_owned();
            let Some(id) = n.strip_prefix(PREFIXE).and_then(|n| Uuid::parse_str(n.split('.')
                    .next()
                    .unwrap_or("")).ok()) else { continue };
            let vieille = e.metadata()
                .and_then(|m| m.modified())
                .ok()
                .and_then(|d| d.elapsed().ok())
                .is_some_and(|d| d.as_secs() > 30 * 86400);
            if vieille && !vues.contains(&id) { let _ = fs::remove_file(e.path()); }
        }
    }
}
