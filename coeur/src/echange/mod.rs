//! Import (DOCX, ODT, RTF, Markdown, texte) et export Markdown. Tout passe par les blocs du format de Catulla.
pub mod docx; pub mod markdown; pub mod odt; pub mod rtf; pub mod scriv; mod xml;
use crate::{atomique, erreur::{err, Res}, modele::*, projet::Projet};
use serde::Serialize;
use serde_json::{json, Value};
use std::{collections::HashMap, fs, path::{Path, PathBuf}};
use uuid::Uuid;
/// Ce qu'un import n'a pas pu garder tel quel : un code traduisible et un nombre.
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Avis { pub code: &'static str, pub n: usize }
#[derive(Serialize, Debug, Clone)]
pub struct ImageImport { pub cle: String, pub nom: String, pub ext: String }
#[derive(Serialize, Debug, Default)]
pub struct Lecture { pub titre: String, pub blocs: Vec<Value>, /// Niveau de titre de chaque bloc, 0 pour le reste.
    pub niveaux: Vec<u8>, pub images: Vec<ImageImport>, pub avis: Vec<Avis> }
/// Ordre des marques du schéma de l'éditeur.
const MARQUES: [&str; 12] = [
    "commentaire",
    "surligne",
    "lien",
    "langue",
    "italique",
    "gras",
    "souligne",
    "barre",
    "exposant",
    "indice",
    "capitales",
    "code"
];
#[derive(Clone, Default, PartialEq, Debug)]
pub struct Marques { pub noms: Vec<&'static str>, pub lien: Option<String>, pub surligne: Option<&'static str>, /// Identifiant, texte, date.
    pub commentaire: Option<(String, String, i64)> }
impl Marques {
    pub fn mettre(&mut self, m: &'static str, oui: bool) { self.noms.retain(|x| *x != m); if oui { self.noms.push(m) } }
    fn json(&self) -> Vec<Value> {
        MARQUES.iter().filter_map(|m| match *m {
            "lien" => self.lien.as_ref().map(|h| json!({"type": "lien", "attrs": {"href": h}})),
            "surligne" => self.surligne.map(|c| json!({"type": "surligne", "attrs": {"couleur": c}})),
            "commentaire" => self.commentaire.as_ref().map(|(i, t, d)| commentaire(i, t, *d)),
            m => self.noms.contains(&m).then(|| json!({ "type": m }))
        }).collect()
    }
}
pub fn commentaire(id: &str, texte: &str, date: i64) -> Value {
    json!({"type": "commentaire", "attrs": {"id": id, "texte": texte, "date": date}})
}
/// Commentaires dont le passage a un début et une fin. Un texte n'en porte qu'un : deux remarques posées au même endroit (une réponse, par exemple) sont réunies ; ailleurs, la plus récente l'emporte.
#[derive(Default)]
pub struct Suivi { ouverts: Vec<Ouvert>, vus: Vec<String> }
struct Ouvert { cles: Vec<String>, id: String, texte: String, date: i64, vu: bool }
impl Ouvert { fn seul(self) -> Value { json!({"type": "annotation", "texte": self.texte, "date": self.date}) } }
impl Suivi {
    pub fn ouvrir(&mut self, cle: &str, texte: String, date: i64) {
        self.vus.push(cle.into());
        if let Some(d) = self.ouverts.last_mut().filter(|d| !d.vu) {
            d.texte += &format!("\n{texte}");
            d.cles.push(cle.into());
            return
        }
        self.ouverts.push(Ouvert { cles: vec![cle.into()], id: Uuid::new_v4().to_string(), texte, date, vu: false })
    }
    /// Un commentaire qui n'a couvert aucun texte s'attachera au mot le plus proche.
    pub fn fermer(&mut self, cle: &str, l: &mut Ligne) {
        let Some(i) = self.ouverts.iter().position(|o| o.cles.iter().any(|c| c == cle)) else { return };
        self.ouverts[i].cles.retain(|c| c != cle);
        if self.ouverts[i].cles.is_empty() { let o = self.ouverts.remove(i); if !o.vu { l.v.push(o.seul()) } }
    }
    pub fn marque(&mut self) -> Option<(String, String, i64)> {
        self.ouverts.last_mut().map(|o| { o.vu = true; (o.id.clone(), o.texte.clone(), o.date) })
    }
    pub fn vu(&self, cle: &str) -> bool { self.vus.iter().any(|x| x == cle) }
    pub fn reste(&mut self) -> Vec<Value> {
        std::mem::take(&mut self.ouverts).into_iter().filter(|o| !o.vu).map(Ouvert::seul).collect()
    }
}
fn avis_de(n: &HashMap<&'static str, usize>, images: usize) -> Vec<Avis> {
    let mut a: Vec<Avis> = n.iter().map(|(c, n)| Avis { code: c, n: *n }).collect();
    if images > 0 { a.push(Avis { code: "images", n: images }) }
    a.sort_by_key(|x| x.code);
    a
}
/// Contenu d'un paragraphe en construction ; les morceaux de même mise en forme sont réunis.
#[derive(Default, Clone, Debug)]
pub struct Ligne { pub v: Vec<Value> }
impl Ligne {
    pub fn texte(&mut self, t: &str, m: &Marques) {
        if t.is_empty() { return } let marques = m.json();
        if let Some(d) = self.v.last_mut() {
            if d["type"] == "text" && d["marks"].as_array().cloned().unwrap_or_default() == marques {
                let s = format!("{}{t}", d["text"].as_str().unwrap());
                d["text"] = s.into();
                return
            }
        }
        self.v.push(if marques.is_empty() {
            json!({"type": "text", "text": t})
        } else {
            json!({"type": "text", "marks": marques, "text": t})
        });
    }
    pub fn saut(&mut self) { self.v.push(json!({"type": "saut_ligne"})) }
    pub fn note(&mut self, c: Ligne) {
        let c = c.net();
        self.v.push(if c.is_empty() { json!({"type": "note"}) } else { json!({"type": "note", "content": c}) })
    }
    /// Sans blancs aux extrémités (les insécables restent).
    pub fn net(mut self) -> Vec<Value> {
        let blanc = |c: char| matches!(c, ' ' | '\t' | '\n' | '\r');
        while let Some(p) = self.v.first_mut() {
            if p["type"] == "saut_ligne" { self.v.remove(0); continue }
            let Some(t) = p["text"].as_str().map(|t| t.trim_start_matches(blanc).to_string()) else { break };
            if t.is_empty() { self.v.remove(0); } else { p["text"] = t.into(); break }
        }
        while let Some(p) = self.v.last_mut() {
            if p["type"] == "saut_ligne" { self.v.pop(); continue }
            let Some(t) = p["text"].as_str().map(|t| t.trim_end_matches(blanc).to_string()) else { break };
            if t.is_empty() { self.v.pop(); } else { p["text"] = t.into(); break }
        }
        self.v
    }
}
/// Style de Catulla qui correspond à un nom de style venu d'ailleurs, en français ou en anglais.
pub fn style_de_nom(n: &str) -> Option<&'static str> {
    let n = n.trim().to_lowercase(); let c = |k: &[&str]| k.iter().any(|x| n.contains(x));
    Some(if c(&["quote", "citation", "quotation"]) { "citation" } else if c(&["epigraph", "épigraphe", "epigraphe"]) { "epigraphe" } else if c(&[
        "verse",
        "vers",
        "poem",
        "poème",
        "poeme",
        "poésie"
    ]) && !c(&["version", "envers"]) { "vers" } else if c(&["preformatted", "préformaté", "source", "macro"]) || n == "code" || n == "code block" { "code" } else if n == "subtitle" || n == "sous-titre" || n == "intertitre 2" { "soustitre" } else if n == "title" || n == "titre" || n == "titre principal" || n == "intertitre" { "titre" } else if n == "centré" { "centre" } else { return None })
}
pub fn paragraphe(style: &str, c: Vec<Value>) -> Value {
    if c.is_empty() {
        json!({"type": "paragraphe", "attrs": {"style": style}})
    } else {
        json!({"type": "paragraphe", "attrs": {"style": style}, "content": c})
    }
}
/// Ligne faite seulement de signes de séparation : « * * * », « ⁂ », « --- »…
pub fn est_separateur(t: &str) -> bool {
    let s: String = t.chars().filter(|c| !c.is_whitespace()).collect();
    !s.is_empty() && (["#", "⁂", "◊", "❦", "§"].contains(&s.as_str()) || (s.chars()
            .count() >= 3 && s
            .chars()
            .count() <= 12 && ["*", "-", "_", "~", "•", "—", "="]
            .iter()
            .any(|k| s.chars().all(|c| k.contains(c)))))
}
/// UTF-8, UTF-16 (avec marque) ou Windows-1252.
pub fn decoder(o: &[u8]) -> (String, bool) {
    if let Some((e, n)) = encoding_rs::Encoding::for_bom(o) {
        return (e.decode_without_bom_handling(&o[n..]).0.into_owned(), false)
    }
    match std::str::from_utf8(o) {
        Ok(s) => (s.into(), false),
        Err(_) => (encoding_rs::WINDOWS_1252.decode(o).0.into_owned(), true)
    }
}
/// Texte brut. S'il contient des lignes vides, elles séparent les paragraphes ; sinon chaque ligne en est un.
pub fn texte_brut(t: &str) -> Vec<Value> {
    let t = t.replace("\r\n", "\n").replace('\r', "\n");
    let mut v = vec![];
    let vides = t.trim().contains("\n\n");
    let m = Marques::default();
    let longues = t.lines()
        .filter(|l| l.chars().count() > 100)
        .count() > 0; // lignes non coupées : une par paragraphe, même avec des lignes vides
    for p in if vides && !longues { t.split("\n\n").collect::<Vec<_>>() } else { t.split('\n').collect() } {
        let p = p.trim_matches(|c| c == '\n' || c == ' '); if p.is_empty() { continue }
        if est_separateur(p) { v.push(json!({"type": "separateur"})); continue }
        let mut l = Ligne::default();
        // Un vers ou une réplique garde ses lignes ; un paragraphe coupé à 70 colonnes est recousu.
        let lignes: Vec<&str> = p.lines().map(str::trim).collect();
        let coupe = lignes.len() > 1 && lignes[..lignes.len() - 1].iter().all(|x| x.chars().count() >= 45);
        for (i, x) in lignes.iter().enumerate() {
            if i > 0 { if coupe { l.texte(" ", &m) } else { l.saut() } }
            l.texte(x, &m)
        }
        v.push(paragraphe("corps", l.net()));
    }
    v
}
pub fn lire(chemin: &Path) -> Res<Lecture> {
    let ext = chemin.extension().unwrap_or_default().to_string_lossy().to_lowercase(); let o = fs::read(chemin)?;
    let mut l = match ext.as_str() {
        "docx" => docx::lire(&o)?,
        "odt" | "ott" => odt::lire(&o)?,
        "rtf" => rtf::lire(&o, &rtf::Contexte::default())?.lecture(),
        "md" | "markdown" | "mdown" | "mkd" | "txt" | "text" => {
            if o.contains(&0) && encoding_rs::Encoding::for_bom(&o).is_none() {
                return err("fichier_refuse", "binaire")
            }
            let (t, vieux) = decoder(&o);
            let mut l = if ext.starts_with('t') {
                let b = texte_brut(&t);
                Lecture { niveaux: vec![0; b.len()], blocs: b, ..Default::default() }
            } else {
                let mut l = markdown::lire(&t);
                l.images.retain(|i| voisine(chemin, &i.cle).is_some());
                l
            };
            if vieux { l.avis.push(Avis { code: "encodage", n: 1 }) } l
        }
        _ => return err("fichier_refuse", ext),
    };
    l.titre = chemin.file_stem().unwrap_or_default().to_string_lossy().into(); Ok(l)
}
/// L'image qu'un texte Markdown montre, si elle est dans son dossier. Une adresse, ou un chemin qui en sort, ne mène nulle part : un texte reçu
/// n'a pas à faire entrer dans le livre un autre fichier de l'ordinateur.
fn voisine(texte: &Path, cle: &str) -> Option<PathBuf> {
    let ici = fs::canonicalize(texte.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."))).ok()?;
    // Certains logiciels écrivent une espace « %20 » ; d'autres, dont le nôtre, telle quelle.
    [cle.to_string(), sans_pourcent(cle)].iter().find_map(|n| {
        let c = fs::canonicalize(ici.join(n)).ok().filter(|c| c.starts_with(&ici) && c.is_file())?;
        let e = c.extension()?.to_string_lossy().to_lowercase();
        ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].contains(&e.as_str()).then_some(c)
    })
}
fn sans_pourcent(s: &str) -> String {
    let (o, mut v, mut i) = (s.as_bytes(), vec![], 0);
    while i < o.len() {
        let n = o.get(i + 1..i + 3).filter(|_| o[i] == b'%').and_then(|h| std::str::from_utf8(h).ok())
            .and_then(|h| u8::from_str_radix(h, 16).ok());
        v.push(n.unwrap_or(o[i]));
        i += if n.is_some() { 3 } else { 1 }
    }
    String::from_utf8_lossy(&v).into_owned()
}
/// Une image d'un fichier importé, d'après sa clé.
pub fn image(chemin: &Path, cle: &str) -> Res<Vec<u8>> {
    if chemin.extension().is_some_and(
        |x| ["md", "markdown", "mdown", "mkd"].iter().any(|e| x.eq_ignore_ascii_case(e))
    ) {
        let Some(c) = voisine(chemin, cle) else { return err("introuvable", cle) };
        return Ok(fs::read(c)?)
    }
    if !chemin.extension().is_some_and(|x| x.eq_ignore_ascii_case("rtf")) { return docx::image(chemin, cle) }
    rtf::lire(&fs::read(chemin)?, &rtf::Contexte::default())?.images.into_iter()
        .find(|x| x.0.cle == cle)
        .map(|x| x.1)
        .ok_or_else(|| crate::erreur::Erreur { code: "introuvable", detail: cle.into() })
}
/// Nom de fichier lisible, sans caractère interdit sous Linux, Windows ou macOS.
pub fn nom_fichier(t: &str) -> String {
    let s: String = t.chars()
        .map(|c| if c.is_control() || "/\\:*?\"<>|".contains(c) { ' ' } else { c })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let s: String = s.trim_matches(['.', ' ']).chars().take(80).collect();
    if s.is_empty() { "Sans titre".into() } else { s }
}
/// Exporte des branches en fichiers Markdown : un dossier par conteneur, numérotés dans l'ordre du classeur.
pub fn exporter(p: &Projet, ids: &[Uuid], cible: &Path) -> Res<usize> {
    if cible.exists() && fs::read_dir(cible)?.next().is_some() { return err("existe_deja", cible.display()) }
    fs::create_dir_all(cible)?; let mut n = 0; let mut noms = noms_reglages(p); noms.extend(bases(p));
    fn va(p: &Projet, noeud: &Noeud, rang: usize, d: &Path, noms: &HashMap<String, String>, n: &mut usize) -> Res<()> {
        let doc = p.doc(noeud.id)?;
        if doc.genre == Genre::Separateur && noeud.enfants.is_empty() { return Ok(()) }
        let titre = if doc.titre.is_empty() {
            doc.corps().lines().next().unwrap_or("").chars().take(40).collect()
        } else {
            doc.titre.clone()
        };
        let base = format!("{rang:02} - {}", nom_fichier(&titre)); let mut dossier: PathBuf = d.into();
        let ecrire = |c: PathBuf,
        n: &mut usize| -> Res<()> {
            let mut x = doc.clone();
            for b in &mut x.contenu {
                if let Some(s) = b["attrs"]["style"].as_str().and_then(|s| noms.get(s)).cloned() {
                    b["attrs"]["style"] = s.into()
                }
            }
            // Chaque image va à côté du texte qui la montre, sous un nom qui le rappelle.
            let mut rang = 0;
            for b in x.contenu.iter_mut().filter(|b| b["type"] == "image") {
                let Some((i, _)) = crate::images::images_du_texte(std::slice::from_ref(b)).pop() else { continue };
                let Ok(o) = p.octets_image(&i) else { continue };
                rang += 1;
                let nom = format!("{} - image {rang}.{}", c.file_stem().unwrap_or_default().to_string_lossy(), i.ext);
                atomique::ecrire(&c.with_file_name(&nom), &o)?;
                b["attrs"]["fichier"] = nom.into()
            }
            atomique::ecrire(&c, markdown::ecrire(&x, noms).as_bytes())?;
            *n += 1;
            Ok(())
        };
        if let Some(f) = &doc.fichier {
            atomique::ecrire(&d.join(format!("{base}.{}", f.ext)), &p.media(doc.id)?)?;
            *n += 1;
        }
        if doc.genre == Genre::Dossier || !noeud.enfants.is_empty() {
            dossier.push(&base); fs::create_dir_all(&dossier)?;
            if !doc.corps().trim().is_empty() || !doc.synopsis.is_empty() || !doc.notes.is_empty() {
                ecrire(dossier.join("00 - Texte du dossier.md"), n)?
            }
        } else if doc.fichier.is_none() { ecrire(d.join(format!("{base}.md")), n)? }
        for (i, e) in noeud.enfants.iter().enumerate() { va(p, e, i + 1, &dossier, noms, n)? } Ok(())
    }
    let mut a = p.manifeste.arbre.clone();
    for (i, id) in ids.iter().enumerate() {
        let Some(x) = trouver(&mut a, *id) else { return err("introuvable", id) };
        let x = x.clone();
        va(p, &x, i + 1, cible, &noms, &mut n)?
    }
    Ok(n)
}
/// Noms des statuts, étiquettes, mots-clés et types par identifiant.
/// Styles du projet : identifiant, style de Catulla dont il part. Markdown ne connaît que ceux-là.
fn bases(p: &Projet) -> HashMap<String, String> {
    p.manifeste.reglages.get("styles")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|x| Some((x["id"].as_str()?.to_string(), x["base"].as_str()?.to_string())))
        .collect()
}
pub fn noms_reglages(p: &Projet) -> HashMap<String, String> {
    ["statuts", "etiquettes", "motsCles", "typesSection"].iter()
        .flat_map(|k| p.manifeste.reglages.get(*k).and_then(Value::as_array).cloned().unwrap_or_default())
        .filter_map(|x| Some((x["id"].as_str()?.to_string(), x["nom"].as_str()?.to_string())))
        .collect()
}
