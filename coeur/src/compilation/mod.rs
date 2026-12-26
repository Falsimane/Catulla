//! Compilation : du projet au livre, en DOCX, ODT, EPUB 3, PDF, HTML, Markdown et texte.
pub mod aspect;
pub mod docx;
pub mod epub;
pub mod fiches;
pub mod format;
pub mod livre;
pub mod odt;
pub mod pdf;
pub mod texte;
pub mod variables;
use crate::{erreur::{err, Res}, modele::*, projet::Projet};
use format::{Format, PlaceNotes, Remplacement};
use livre::Livre;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::{collections::{HashMap, HashSet}, fs, path::PathBuf};
use uuid::Uuid;
#[derive(
    Serialize,
    Deserialize,
    Clone,
    Copy,
    Debug,
    PartialEq,
    Default
)] #[serde(rename_all = "lowercase")] pub enum Sortie {
    #[default] Docx,
    Odt,
    Epub,
    Pdf,
    Html,
    Md,
    Txt
}
#[derive(
    Serialize,
    Deserialize,
    Clone,
    Copy,
    Debug,
    PartialEq,
    Default
)] #[serde(rename_all = "lowercase")] pub enum Barre {
    #[default] Garder,
    Supprimer,
    Normal
}
#[derive(Serialize, Deserialize, Clone, Debug, Default)] #[serde(rename_all = "camelCase", default)]
pub struct Contenu { /// « manuscrit », « element », « selection », « collection », qui suit l'ordre de `ids`, ou « documents » : ceux de `ids`, où qu'ils soient rangés, pour une impression de travail.
    pub quoi: String, pub ids: Vec<Uuid>, pub sous_documents: bool, /// L'élément choisi lui-même, avec son titre.
    pub conteneur: bool, /// Comme un livre complet : comptes repris à 1, pages liminaires et finales.
    pub a_part: bool }
impl Contenu {
    pub fn tout(&self) -> bool { !matches!(self.quoi.as_str(), "element" | "selection" | "collection" | "documents") }
    pub fn entier(&self) -> bool { self.tout() || self.a_part || self.quoi == "collection" }
}
#[derive(Serialize, Deserialize, Clone, Debug, Default)] #[serde(rename_all = "camelCase", default)]
pub struct FicheLivre {
    pub titre: String,
    pub titre_court: String,
    pub sous_titre: String,
    pub auteur: String,
    pub coordonnees: String,
    pub editeur: String,
    pub isbn: String,
    pub langue: String,
    pub description: String,
    pub sujets: String,
    pub droits: String,
    pub date: String
}
#[derive(Serialize, Deserialize, Clone, Debug, Default)] #[serde(rename_all = "camelCase", default)]
pub struct Options { /// Vide : selon le format.
    pub notes: Option<PlaceNotes>,
    pub sans_notes: bool,
    pub barre: Barre,
    pub sans_liens: bool,
    pub souligne_en_italique: bool,
    pub italique_en_souligne: bool,
    /// « » et ’ deviennent " et '.
    pub guillemets_droits: bool,
    pub table: Option<bool>,
    pub sans_page_de_titre: bool,
    /// Commentaires natifs, dans un DOCX ou un ODT de travail.
    pub commentaires: bool }
#[derive(Serialize, Deserialize, Clone, Debug, Default)] #[serde(rename_all = "camelCase", default)]
pub struct Demande { pub sortie: Sortie, pub contenu: Contenu, pub liminaires: Option<Uuid>, pub finales: Option<Uuid>, /// Type de section → mise en page, pour ce projet et ce format.
    pub associations: HashMap<String, String>,
    pub livre: FicheLivre,
    pub couverture: Option<Uuid>,
    pub options: Options,
    pub remplacements: Vec<Remplacement> }
/// Ce que l'utilisateur doit savoir avant d'exporter.
#[derive(Serialize, Clone, Debug, PartialEq)] pub struct Alerte {
    pub code: &'static str,
    pub detail: String,
    pub n: usize
}
impl Alerte {
    pub fn nouvelle(code: &'static str, detail: &str) -> Self { Alerte { code, detail: detail.into(), n: 1 } }
}
/// Copie de ce dont la compilation a besoin : le projet reste libre pendant le rendu.
pub struct Source {
    pub id: Uuid,
    pub titre: String,
    pub auteur: String,
    pub reglages: Map<String, Value>,
    pub noms: HashMap<String, String>,
    pub manuscrit: Option<Noeud>,
    pub annexes: HashMap<Uuid, Noeud>,
    pub docs: HashMap<Uuid, Document>,
    medias: HashMap<Uuid, (PathBuf, String)>
}
impl Source {
    pub fn depuis(p: &Projet, d: &Demande) -> Self {
        let mut a = p.manifeste.arbre.clone(); let manuscrit = trouver(&mut a, p.manifeste.racines.manuscrit).cloned();
        let annexes: HashMap<Uuid, Noeud> = [d.liminaires, d.finales].into_iter()
            .flatten()
            .filter_map(|i| Some((i, trouver(&mut a, i)?.clone())))
            .collect();
        let manuscrit = if d.contenu.quoi == "documents" {
            Some(Noeud {
                id: p.manifeste.racines.manuscrit,
                origine: None,
                enfants: d.contenu.ids.iter().filter_map(|i| {
                    let n = trouver(&mut a, *i)?.clone();
                    Some(if d.contenu.sous_documents { n } else { Noeud::feuille(n.id) })
                }).collect()
            })
        } else {
            manuscrit
        };
        let mut ids = vec![];
        manuscrit.iter().chain(annexes.values()).for_each(|n| n.ids(&mut ids));
        let ids: HashSet<Uuid> = ids.into_iter().collect();
        let docs = ids.iter().filter_map(|i| Some((*i, p.docs.get(i)?.clone()))).collect();
        let medias = d.couverture.iter().filter_map(|i| {
            let f = p.docs.get(i)?.fichier.as_ref()?;
            Some((*i, (p.chemin_media(*i, &f.ext).ok()?, f.ext.to_lowercase())))
        }).collect();
        Source {
            id: p.manifeste.id,
            titre: p.manifeste.titre.clone(),
            auteur: p.manifeste.auteur.clone(),
            reglages: p.manifeste.reglages.clone(),
            noms: crate::echange::noms_reglages(p),
            manuscrit,
            annexes,
            docs,
            medias
        }
    }
    pub fn image(&self, id: Uuid) -> Option<livre::Image> {
        let (c, e) = self.medias.get(&id)?;
        if !["png", "jpg", "jpeg", "gif", "svg", "webp"].contains(&e.as_str()) { return None }
        Some(livre::Image { ext: e.clone(), octets: fs::read(c).ok()? })
    }
}
pub fn rendre(l: &Livre, s: Sortie) -> Res<Vec<u8>> {
    match s {
        Sortie::Docx => docx::rendre(l),
        Sortie::Odt => odt::rendre(l),
        Sortie::Html => Ok(epub::page_seule(l).into_bytes()),
        Sortie::Epub => epub::rendre(l),
        Sortie::Pdf => pdf::rendre(l),
        Sortie::Md => Ok(texte::markdown(l).into_bytes()),
        Sortie::Txt => Ok(texte::texte(l).into_bytes())
    }
}
#[derive(Serialize, Debug, Clone)] #[serde(rename_all = "camelCase")] pub struct Bilan {
    pub alertes: Vec<Alerte>,
    pub sections: usize,
    pub mots: String,
    pub signes: String
}
pub fn bilan(l: &Livre) -> Bilan {
    Bilan {
        alertes: l.alertes.clone(),
        sections: l.sections,
        mots: l.faits.0["mots"].clone(),
        signes: l.faits.0["signes"].clone()
    }
}
/// Le livre entier en octets. Un livre vide est refusé.
pub fn compiler(source: &Source, d: &Demande, f: &Format) -> Res<(Vec<u8>, Bilan)> {
    let l = livre::assembler(source, d, f);
    if l.parties.is_empty() || l.alertes.iter().any(|a| a.code == "livre_vide") { return err("livre_vide", "") }
    let o = rendre(&l, d.sortie)?;
    Ok((o, bilan(&l)))
}
/// Ce que montre l'écran de compilation : pages composées pour DOCX, ODT et PDF, HTML pour EPUB et HTML, texte pour le reste.
#[derive(Serialize, Debug)] #[serde(rename_all = "camelCase")] pub struct Apercu {
    pub genre: &'static str,
    pub pages: Vec<u8>,
    pub texte: String,
    pub css: String,
    pub bilan: Bilan
}
pub fn apercu(source: &Source, d: &Demande, f: &Format) -> Res<Apercu> {
    let mut l = livre::assembler(source, d, f);
    let bilan = bilan(&l);
    let mut a = Apercu { genre: "vide", pages: vec![], texte: String::new(), css: String::new(), bilan };
    if l.alertes.iter().any(|a| a.code == "livre_vide") { return Ok(a) }
    abreger(&mut l);
    match d.sortie {
        Sortie::Docx | Sortie::Odt | Sortie::Pdf => { a.genre = "pages"; a.pages = pdf::rendre(&l)? }
        Sortie::Epub | Sortie::Html => { a.genre = "html"; a.texte = epub::html(&l); a.css = epub::css(&l) }
        Sortie::Md => { a.genre = "texte"; a.texte = texte::markdown(&l) }
        Sortie::Txt => { a.genre = "texte"; a.texte = texte::texte(&l) }
    }
    Ok(a)
}
/// Les premières pages, chaque section abrégée : assez pour juger la maquette, vite.
pub fn abreger(l: &mut Livre) {
    let (mut corps, mut n) = (0, 0); let plein = l.parties.len();
    l.parties.retain(|p| { if p.zone == livre::Zone::Corps { corps += 1; corps <= 6 } else { n += 1; n <= 6 } });
    let coupe = l.parties.len() < plein;
    for p in &mut l.parties {
        let mut suite = 0;
        let mut v = vec![];
        for b in std::mem::take(&mut p.blocs) {
            match &b {
                livre::Bloc::Para {
                    ..
                } => {
                    suite += 1;
                    if suite == 5 {
                        v.push(livre::Bloc::Para {
                            style: "centre",
                            mep: usize::MAX,
                            spans: vec![livre::Span::texte("[…]")],
                            premier: true,
                            tete: true,
                            queue: true
                        })
                    }
                    if suite >= 5 { continue }
                }
                _ => suite = 0
            }
            v.push(b);
            if v.len() > 24 { break }
        }
        p.blocs = v
    }
    if coupe {
        if let Some(p) = l.parties.last_mut() {
            p.blocs.push(livre::Bloc::Para {
                style: "centre",
                mep: usize::MAX,
                spans: vec![livre::Span::texte("[…]")],
                premier: true,
                tete: true,
                queue: true
            })
        }
    }
}
