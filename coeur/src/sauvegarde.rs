//! Sauvegardes compressées et tournantes, et leur restauration.
use crate::{atomique::{self, SUFFIXE}, erreur::{err, Res}, modele::maintenant, ouverture::SECOURS};
use serde_json::{json, Value};
use std::{fs, io::{self, Read}, path::{Path, PathBuf}};
use uuid::Uuid;
/// Raccourcis qui mènent hors du projet. Catulla n'en crée pas ; un projet venu d'ailleurs peut en contenir, et ferait entrer dans une
/// sauvegarde, que l'on dépose ensuite en ligne, un fichier privé de l'ordinateur.
pub fn liens_dehors(projet: &Path) -> Vec<PathBuf> {
    fn va(d: &Path, base: &Path, v: &mut Vec<PathBuf>) {
        for e in fs::read_dir(d).into_iter().flatten().flatten() {
            let Ok(t) = e.file_type() else { continue };
            if t.is_dir() { va(&e.path(), base, v) } else if t.is_symlink()
                && fs::canonicalize(e.path()).is_ok_and(
                    |c| !c.starts_with(base) && !base.starts_with(&c)
                ) { v.push(e.path()) }
        }
    }
    let mut v = vec![];
    if let Ok(base) = fs::canonicalize(projet) { va(projet, &base, &mut v) }
    v
}
/// Fichiers du projet. Un raccourci n'est suivi que s'il reste dans le projet. `chaine` retient les dossiers en cours : un lien qui remonte ne
/// tourne pas en rond.
fn parcourir(d: &Path, base: &Path, chaine: &mut Vec<PathBuf>, v: &mut Vec<PathBuf>) -> Res<()> {
    let vrai = fs::canonicalize(d)?;
    if chaine.contains(&vrai) { return Ok(()) }
    chaine.push(vrai);
    for e in fs::read_dir(d)? {
        let e = e?;
        let (p, n) = (e.path(), e.file_name().to_string_lossy().to_string());
        if n == ".verrou" || n.ends_with(SUFFIXE) { continue }
        // Un lien cassé n'a rien à sauver ; il n'empêche pas de sauver le reste.
        let Ok(m) = fs::metadata(&p) else {
            if e.file_type()?.is_symlink() { continue } else { return err("entree_sortie", p.display()) }
        };
        if e.file_type()?.is_symlink() && !dans(base, &p) { continue }
        if m.is_dir() {
            parcourir(&p, base, chaine, v)?
        } else if m.is_file() {
            v.push(p.strip_prefix(base).unwrap_or(&p).into())
        }
    }
    chaine.pop();
    Ok(())
}
/// Vrai si `c`, qui peut ne pas exister encore, est dans le projet.
pub fn dans(projet: &Path, c: &Path) -> bool {
    let Ok(p) = fs::canonicalize(projet) else { return false };
    c.ancestors().find_map(|a| fs::canonicalize(a).ok()).is_some_and(|a| a.starts_with(p))
}
/// Archive le projet dans `cible`, écrite sous un nom provisoire, relue, puis renommée.
pub fn archiver(projet: &Path, cible: &Path) -> Res<()> {
    // Rangée dans le projet, chaque sauvegarde contiendrait les précédentes.
    if dans(projet, cible) { return err("dans_le_projet", cible.display()) }
    if let Some(d) = cible.parent() { fs::create_dir_all(d)? }
    let mut l = vec![];
    parcourir(projet, projet, &mut vec![], &mut l)?;
    l.sort();
    let tmp = PathBuf::from(format!("{}{SUFFIXE}", cible.display()));
    let r = (|| -> Res<()> {
        let mut z = zip::ZipWriter::new(atomique::neuf(&tmp)?);
        for p in &l {
            let mut f = fs::File::open(projet.join(p))?;
            let grand = f.metadata()?.len() >= u32::MAX as u64;
            z.start_file(p.to_string_lossy(), zip::write::SimpleFileOptions::default().large_file(grand))?;
            io::copy(&mut f, &mut z)?;
        }
        z.finish()?.sync_all()?;
        relire(&tmp, l.len())?;
        fs::rename(&tmp, cible)?;
        Ok(())
    })();
    if r.is_err() { let _ = fs::remove_file(&tmp); }
    r
}
/// Une sauvegarde qu'on ne peut pas relire n'en est pas une : les sommes de contrôle sont vérifiées avant d'en effacer une plus ancienne.
fn relire(archive: &Path, attendus: usize) -> Res<()> {
    let mut z = zip::ZipArchive::new(fs::File::open(archive)?)?;
    if z.len() != attendus { return err("archive", format!("{} fichiers sur {attendus}", z.len())) }
    for i in 0..z.len() { io::copy(&mut z.by_index(i)?, &mut io::sink())?; }
    Ok(())
}
fn lisible(archive: &Path) -> bool {
    fs::File::open(archive).ok()
        .and_then(|f| zip::ZipArchive::new(f).ok())
        .is_some_and(|z| relire(archive, z.len()).is_ok())
}
pub fn lister(dossier: &Path) -> Vec<PathBuf> {
    let mut v: Vec<PathBuf> = fs::read_dir(dossier).into_iter()
        .flatten()
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "zip"))
        .collect();
    v.sort();
    v
}
/// Date d'une archive, d'après son nom ; celle qui n'est pas de nous n'en a pas, et ne s'efface jamais.
fn date(p: &Path) -> Option<i64> { p.file_stem()?.to_str()?.parse().ok() }
const JOUR: i64 = 86_400_000;
/// Au-delà, les sauvegardes espacées s'effacent, la plus ancienne d'abord. Les récentes restent toujours.
const PLACE: u64 = 2 << 30;
/// Ce qui reste de sauvegardes datées, la plus récente d'abord : les `garder` dernières, puis une par jour pendant deux semaines,
/// une par semaine pendant trois mois, une par mois ensuite. Fermer dix fois de suite n'efface donc jamais le livre d'hier.
pub fn a_garder(dates: &[i64], garder: usize) -> Vec<i64> {
    let mut l = dates.to_vec();
    l.sort_by(|a, b| b.cmp(a));
    let Some(&neuve) = l.first() else { return l };
    let mut vus = std::collections::HashSet::new();
    let mut r = vec![];
    for (i, t) in l.into_iter().enumerate() {
        let age = (neuve - t) / JOUR;
        let pas = if age < 14 { 1 } else if age < 90 { 7 } else { 30 };
        let premiere = vus.insert((pas, t.div_euclid(JOUR * pas)));
        if i < garder.max(1) || premiere { r.push(t) }
    }
    r
}
fn elaguer(dossier: &Path, garder: usize) -> Res<()> {
    let l: Vec<_> = lister(dossier).into_iter().filter_map(|p| Some((date(&p)?, p))).collect();
    let mut reste = a_garder(&l.iter().map(|x| x.0).collect::<Vec<_>>(), garder);
    let taille = |t: &i64| l.iter().find(|x| x.0 == *t).and_then(|x| fs::metadata(&x.1).ok()).map_or(0, |m| m.len());
    let mut total: u64 = reste.iter().map(taille).sum();
    while total > PLACE && reste.len() > garder.max(1) { total -= reste.pop().map_or(0, |t| taille(&t)); }
    for (t, p) in &l { if !reste.contains(t) { fs::remove_file(p)? } }
    Ok(())
}
/// Ce que contient le projet, sans en lire les fichiers : noms, tailles et dates.
fn etat(projet: &Path) -> Res<String> {
    let mut l = vec![];
    parcourir(projet, projet, &mut vec![], &mut l)?;
    l.sort();
    let mut s = String::new();
    for p in l {
        let m = fs::metadata(projet.join(&p))?;
        let d = m.modified()?.duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_nanos());
        s += &format!("{}|{}|{d}\n", p.display(), m.len());
    }
    Ok(format!("{:016x}", atomique::empreinte(s.as_bytes())))
}
/// Nouvelle archive datée, puis ménage. `None` : rien n'a changé depuis la dernière.
pub fn tourner(projet: &Path, dossier: &Path, garder: usize) -> Res<Option<PathBuf>> {
    let c = dater(projet, dossier)?;
    if c.is_some() { elaguer(dossier, garder)? }
    Ok(c)
}
/// L'archive seule : les anciennes ne s'effacent qu'une fois celle-ci retenue.
fn dater(projet: &Path, dossier: &Path) -> Res<Option<PathBuf>> {
    let avant = etat(projet)?;
    let temoin = dossier.join("dernier");
    let derniere = lister(dossier).into_iter().rfind(|p| date(p).is_some());
    if let Some(d) = &derniere {
        let dit = format!("{} {avant}", date(d).unwrap_or(0));
        if fs::read_to_string(&temoin).is_ok_and(|x| x == dit) { return Ok(None) }
    }
    // Une horloge qui recule ne doit pas faire passer la sauvegarde neuve pour la plus vieille.
    let t = maintenant().max(derniere.and_then(|p| date(&p)).map_or(0, |t| t + 1));
    let c = dossier.join(format!("{t}.zip"));
    archiver(projet, &c)?;
    let _ = atomique::ecrire(&temoin, format!("{t} {avant}").as_bytes());
    Ok(Some(c))
}
/// Sauvegarde pendant que l'on travaille, sans retenir le projet : on recommence si quoi que ce soit a bougé entre-temps, pour que toutes les
/// scènes datent du même instant. Au troisième essai, un texte tapé pendant la copie ne suffit plus à la refuser : chaque fichier est entier.
pub fn tourner_en_marche(projet: &Path, dossier: &Path, garder: usize) -> Res<Option<PathBuf>> {
    let lire = || fs::read(projet.join("projet.json")).map(|o| atomique::empreinte(&o));
    let mut echec = err("occupe", "");
    for essai in 0..3 {
        let (classeur, avant) = (lire()?, etat(projet).ok());
        match dater(projet, dossier) {
            Ok(None) => return Ok(None),
            Ok(Some(c)) => {
                let fige = avant.is_some() && etat(projet).ok() == avant;
                if fige || (essai == 2 && lire()? == classeur) { elaguer(dossier, garder)?; return Ok(Some(c)) }
                let _ = fs::remove_file(c);
            }
            Err(e) => echec = Err(e)
        }
    }
    echec
}
/// Copie les sauvegardes dans un dossier choisi, d'ordinaire sur un autre disque. Ce dossier doit exister : une clé débranchée ne se remplace pas par un dossier vide.
/// Tout ce qui manque là-bas y va, y compris ce qui a été fait pendant son absence.
pub fn copier_ailleurs(dossier: &Path, ailleurs: &Path, titre: &str, id: Uuid, garder: usize) -> Res<usize> {
    if !ailleurs.is_dir() { return err("ailleurs_absent", ailleurs.display()) }
    let nom: String = titre.chars()
        .map(|c| if c.is_alphanumeric() || " -_'’".contains(c) { c } else { ' ' })
        .take(60)
        .collect();
    let marque = &id.to_string()[..8];
    // Un livre renommé garde son dossier.
    let la = fs::read_dir(ailleurs)?.flatten().map(|e| e.path())
        .find(|p| p.is_dir() && p.file_name().is_some_and(|n| n.to_string_lossy().ends_with(&format!("({marque})"))))
        .unwrap_or_else(|| ailleurs.join(format!("{} ({marque})", nom.trim())));
    fs::create_dir_all(&la)?;
    let ici: Vec<_> = lister(dossier).into_iter().filter_map(|p| Some((date(&p)?, p))).collect();
    let mut dates: Vec<i64> = lister(&la).iter().filter_map(|p| date(p)).chain(ici.iter().map(|x| x.0)).collect();
    dates.sort();
    dates.dedup();
    let utiles = a_garder(&dates, garder);
    let mut n = 0;
    for (t, p) in ici {
        let c = la.join(format!("{t}.zip"));
        if !utiles.contains(&t) || c.exists() { continue }
        let tmp = la.join(format!(".{t}.zip{SUFFIXE}"));
        let r = (|| -> Res<()> {
            let mut f = atomique::neuf(&tmp)?;
            io::copy(&mut fs::File::open(&p)?, &mut f)?;
            f.sync_all()?;
            // La même longueur ne prouve pas le même contenu.
            relire(&tmp, zip::ZipArchive::new(fs::File::open(&p)?)?.len())?;
            Ok(fs::rename(&tmp, &c)?)
        })();
        if let Err(e) = r {
            let _ = fs::remove_file(&tmp);
            // Abîmée ici aussi : elle ne sauverait rien, et ne doit pas empêcher les autres de partir.
            if !lisible(&p) { continue }
            return Err(e)
        }
        n += 1
    }
    elaguer(&la, garder)?;
    Ok(n)
}
/// Restaure dans un nouveau dossier, sans jamais écraser un projet existant.
pub fn restaurer(archive: &Path, cible: &Path) -> Res<()> { restaurer_borne(archive, cible, u64::MAX) }
/// De même, pour une archive venue d'ailleurs : `limite` borne ce qu'elle peut écrire, quoi qu'elle annonce.
/// Tout est rendu dans un dossier provisoire, voisin de la cible et renommé à la fin : on n'obtient jamais un projet à moitié rendu.
pub fn restaurer_borne(archive: &Path, cible: &Path, limite: u64) -> Res<()> {
    rendre(archive, cible, limite, |_| Ok(()))
}
/// Copie complète sous un nouvel identifiant : index et sauvegardes restent distincts de l'original.
pub fn copier(projet: &Path, cible: &Path) -> Res<()> {
    if cible.exists() { return err("existe_deja", cible.display()) }
    if dans(projet, cible) { return err("dans_le_projet", cible.display()) }
    let z = cible.with_file_name(format!(".{}{SUFFIXE}", Uuid::new_v4()));
    let r = archiver(projet, &z).and_then(|_| rendre(&z, cible, u64::MAX, |d| {
        let f = d.join("projet.json");
        let mut m: Value = serde_json::from_slice(&fs::read(&f)?)?;
        m["id"] = json!(Uuid::new_v4());
        atomique::ecrire(&f, &serde_json::to_vec_pretty(&m)?)?;
        // La copie de secours porterait encore l'identifiant de l'original.
        let _ = fs::remove_file(d.join(SECOURS));
        Ok(())
    }));
    let _ = fs::remove_file(&z);
    r
}
/// `finir` retouche le dossier provisoire juste avant qu'il prenne sa place.
fn rendre(archive: &Path, cible: &Path, limite: u64, finir: impl FnOnce(&Path) -> Res<()>) -> Res<()> {
    if cible.exists() { return err("existe_deja", cible.display()) }
    let mut z = zip::ZipArchive::new(fs::File::open(archive)?)?;
    if z.by_name("projet.json").is_err() { return err("archive", "projet.json absent") }
    let mut annonce = 0u64;
    for i in 0..z.len() { annonce = annonce.saturating_add(z.by_index(i)?.size()) }
    if annonce > limite { return err("archive", format!("{} Mio", annonce >> 20)) }
    let dossier = match cible.parent() { Some(d) if !d.as_os_str().is_empty() => d, _ => Path::new(".") };
    fs::create_dir_all(dossier)?;
    if let Ok(s) = rustix::fs::statvfs(dossier) {
        if annonce > s.f_bavail.saturating_mul(s.f_frsize) {
            return err("disque_plein", format!("{} Mio", annonce >> 20))
        }
    }
    let tmp = dossier.join(format!(".{}{SUFFIXE}", Uuid::new_v4()));
    let r = (|| -> Res<()> {
        let mut reste = annonce;
        for i in 0..z.len() {
            let mut f = z.by_index(i)?;
            let Some(rel) = f.enclosed_name() else { return err("archive", "chemin interdit") };
            if f.is_dir() { continue }
            let p = tmp.join(rel);
            if let Some(d) = p.parent() { fs::create_dir_all(d)? }
            let mut s = fs::File::create(p)?;
            // Une entrée plus longue qu'annoncé s'arrête là.
            let n = io::copy(&mut (&mut f).take(reste + 1), &mut s)?;
            if n > reste { return err("archive", "taille fausse") }
            reste -= n;
            s.sync_all()?;
        }
        finir(&tmp)?;
        fs::rename(&tmp, cible)?;
        Ok(())
    })();
    if r.is_err() && tmp.exists() { let _ = fs::remove_dir_all(&tmp); }
    r
}
