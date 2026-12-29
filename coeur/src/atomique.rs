//! Écriture atomique : fichier temporaire, fsync, renommage, fsync du dossier.
use crate::erreur::{err, Res};
use std::{fs, io::{self, Write}, path::Path};
pub const SUFFIXE: &str = ".catulla-tmp";
/// Fichier neuf, à écrire de zéro. Un projet peut venir d'ailleurs : un raccourci posé là d'avance mènerait l'écriture à un autre fichier de
/// l'ordinateur. Ce qui porte déjà ce nom s'en va, sans que l'on suive où il mène.
pub(crate) fn neuf(chemin: &Path) -> io::Result<fs::File> {
    match fs::remove_file(chemin) { Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e), _ => {} }
    fs::OpenOptions::new().write(true).create_new(true).open(chemin)
}
/// Remplace `chemin` d'un coup : après une coupure, on retrouve l'ancien contenu ou le nouveau, jamais un mélange.
pub fn ecrire(chemin: &Path, octets: &[u8]) -> Res<()> {
    let (Some(dossier), Some(nom)) = (chemin.parent(), chemin.file_name()) else {
        return err("entree_sortie", chemin.display())
    };
    let tmp = dossier.join(format!(".{}{SUFFIXE}", nom.to_string_lossy()));
    let r = (|| -> io::Result<()> {
        let mut f = neuf(&tmp)?;
        // Le fichier remplacé garde ses droits ; certains disques n'en ont pas.
        if let Ok(m) = fs::metadata(chemin) { let _ = f.set_permissions(m.permissions()); }
        f.write_all(octets)?;
        f.sync_all()?;
        fs::rename(&tmp, chemin)
    })();
    if let Err(e) = r { let _ = fs::remove_file(&tmp); return Err(e.into()) }
    match fs::File::open(dossier).and_then(|d| d.sync_all()) {
        Err(e) if !sans_effet(&e) => Err(e.into()),
        _ => Ok(()),
    }
}
/// Le fichier est déjà en place : un dossier réseau ou chiffré qui ne sait pas se synchroniser n'est pas un échec.
/// EACCES 13, EINVAL 22, ENOSYS 38, EOPNOTSUPP 95.
fn sans_effet(e: &io::Error) -> bool { matches!(e.raw_os_error(), Some(13 | 22 | 38 | 95)) }
/// FNV-1a : empreinte stable d'un fichier, pour repérer une modification externe.
pub fn empreinte(o: &[u8]) -> i64 {
    o.iter().fold(0xcbf29ce484222325u64, |h, b| (h ^ *b as u64).wrapping_mul(0x100000001b3)) as i64
}
