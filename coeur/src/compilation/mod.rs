//! Compilation : du projet au livre, en DOCX, ODT, EPUB 3, PDF, HTML, Markdown et texte.
pub mod aspect;
pub mod docx;
pub mod epub;
pub mod feuille;
pub mod fiches;
pub mod format;
pub mod illustration;
pub mod livre;
pub mod odt;
pub mod parure;
pub mod pdf;
pub mod polices;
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
    pub date: String,
    pub serie: String,
    /// Zéro : la série n'a pas de numéros.
    pub tome: usize,
    /// La série ne paraît pas sur la page de titre ; la liseuse la connaît quand même.
    pub serie_cachee: bool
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
    medias: HashMap<Uuid, (PathBuf, String)>,
    /// Les images des textes, par leur identifiant.
    fichiers: HashMap<String, illustration::Fichier>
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
        let docs: HashMap<Uuid, Document> = ids.iter()
            .filter_map(|i| Some((*i, p.docs.get(i)?.clone())))
            .collect();
        let fichiers = docs.values()
            .flat_map(|d| [&d.contenu, &d.notes])
            .flat_map(|l| crate::images::images_du_texte(l))
            .filter_map(|(i, _)| Some((
                i.id.to_string(),
                illustration::Fichier::nouveau(p.chemin_image(&i).ok()?)
            )))
            .collect();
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
            medias,
            fichiers
        }
    }
    pub fn fichier(&self, cle: &str) -> Option<&illustration::Fichier> { self.fichiers.get(cle) }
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
    let l = entier(source, d, f)?;
    let o = rendre(&l, d.sortie)?;
    Ok((o, bilan(&l)))
}
/// Le livre entier, vérifié, avec ses images : prêt à être rendu ou imprimé.
pub fn entier(source: &Source, d: &Demande, f: &Format) -> Res<Livre> {
    let mut l = livre::assembler(source, d, f);
    verifier(&mut l, d.sortie);
    if l.parties.is_empty() || l.alertes.iter().any(|a| a.code == "livre_vide") { return err("livre_vide", "") }
    if !matches!(d.sortie, Sortie::Md | Sortie::Txt) { illustration::charger(&mut l, source, d.sortie, false) }
    Ok(l)
}
/// Ce qui ne vaut que pour un livre numérique, et qu'il faut savoir avant de l'écrire.
fn verifier(l: &mut Livre, s: Sortie) {
    illustration::verifier(l, s);
    if !matches!(s, Sortie::Epub | Sortie::Html) { return }
    match feuille::lire(&l.format.numerique.css) {
        Err(feuille::Faute(n)) => l.alertes.push(Alerte::nouvelle("css_invalide", &n.to_string())),
        Ok(x) => for t in x.ecartes { l.alertes.push(Alerte::nouvelle("css_ecarte", &t)) }
    }
    if l.format.numerique.polices {
        for n in polices::incluses(l).1 { l.alertes.push(Alerte::nouvelle("police_dehors", &n)) }
    }
}
/// Ce que montre l'écran de compilation : pages composées pour DOCX, ODT et PDF, HTML pour EPUB et HTML, texte pour le reste.
#[derive(Serialize, Debug)] #[serde(rename_all = "camelCase")] pub struct Apercu {
    pub genre: &'static str,
    pub pages: Vec<u8>,
    pub texte: String,
    pub css: String,
    pub bilan: Bilan, /// Toutes les parties du livre ; l'extrait montré va de `debut` à `fin`.
    pub parties: Vec<Etape>,
    pub debut: usize,
    pub fin: usize, /// Pages blanches posées devant l'extrait, pour que chaque page reste de son côté.
    pub blanches: usize, /// Les images du livre entier, dans l'ordre : une adresse d'image donne son rang ici.
    pub images: Vec<illustration::Montree>
}
/// Une partie du livre, telle qu'on y va depuis l'écran.
#[derive(Serialize, Debug, Clone, PartialEq)] pub struct Etape { pub titre: String, pub docs: Vec<Uuid> }
/// Où l'on en est dans le livre, et ce que l'on sait déjà de ses pages.
#[derive(Deserialize, Default, Debug, Clone)] #[serde(default)]
pub struct Vue { pub ici: usize, pub pages: Option<Pages> }
/// Le livre imprimé entier : son nombre de pages, blanches comprises, et la page où commence chaque partie.
#[derive(Serialize, Deserialize, Default, Debug, Clone, PartialEq)] #[serde(default)]
pub struct Pages { pub total: usize, pub debuts: Vec<usize>, /// Page où le compte recommence ; zéro : nulle part.
    pub corps: usize, /// Folio de chaque titre de la table.
    pub folios: Vec<String> }
pub fn apercu(source: &Source, d: &Demande, f: &Format, vue: &Vue) -> Res<Apercu> {
    let mut l = livre::assembler(source, d, f);
    verifier(&mut l, d.sortie);
    let mut a = Apercu {
        genre: "vide",
        pages: vec![],
        texte: String::new(),
        css: String::new(),
        bilan: bilan(&l),
        parties: vec![],
        debut: 0,
        fin: 0,
        blanches: 0,
        images: vec![]
    };
    if l.alertes.iter().any(|a| a.code == "livre_vide") { return Ok(a) }
    a.parties = l.parties.iter()
        .map(|p| Etape { titre: p.titre.clone(), docs: p.docs.iter().map(|d| d.0).collect() })
        .collect();
    a.images = illustration::montrees(&l);
    (a.debut, a.fin) = extraire(&mut l, vue);
    if illustration::imprimee(d.sortie) {
        illustration::charger(&mut l, source, d.sortie, true);
        a.bilan = bilan(&l)
    }
    match d.sortie {
        Sortie::Docx | Sortie::Odt | Sortie::Pdf => {
            a.genre = "pages";
            a.blanches = l.extrait.as_ref().map_or(0, |e| e.blanches);
            a.pages = pdf::ecran(&l)?
        }
        Sortie::Epub | Sortie::Html => {
            a.genre = "html";
            a.texte = epub::html(&l);
            a.css = epub::css_ecran(&l, d.sortie == Sortie::Html || f.numerique.polices)
        }
        Sortie::Md => { a.genre = "texte"; jalonner(&mut l); a.texte = texte::markdown(&l) }
        Sortie::Txt => { a.genre = "texte"; jalonner(&mut l); a.texte = texte::texte(&l) }
    }
    Ok(a)
}
/// Compose le livre entier, sans l'écrire.
pub fn compter_pages(source: &Source, d: &Demande, f: &Format) -> Res<Pages> {
    let l = livre::assembler(source, d, f);
    if l.alertes.iter().any(|a| a.code == "livre_vide") { return Ok(Pages::default()) }
    let p = pdf::compter(&l)?;
    pdf::liberer();
    Ok(p)
}
/// Dans un aperçu sans balises, deux signes privés encadrent le rang de chaque document, là où il commence : l'écran les retire.
fn jalonner(l: &mut Livre) {
    let mut n = 0;
    for p in &mut l.parties {
        for (_, k) in &p.docs {
            let j = format!("\u{E001}{n}\u{E002}");
            n += 1;
            match p.blocs.get_mut(*k) {
                Some(livre::Bloc::Titre(t)) => if let Some(x) = t.lignes.first_mut() { x.t.insert_str(0, &j) },
                Some(livre::Bloc::Para(q)) => q.spans.insert(0, livre::Span::texte(j)),
                Some(livre::Bloc::Image(x)) => x.legende.insert(0, livre::Span::texte(j)),
                _ => {}
            }
        }
    }
}
/// Longueur d'un extrait, en mots : assez pour feuilleter, assez peu pour suivre chaque réglage.
const EXTRAIT: usize = 5_000;
/// Au-delà, une partie se coupe : une nouvelle d'un seul tenant se feuillette en entier.
const LONGUE: usize = 30_000;
/// Ne garde que les parties qui commencent à `vue.ici`, avec leur texte entier : on feuillette le vrai livre, un morceau à la fois.
pub fn extraire(l: &mut Livre, vue: &Vue) -> (usize, usize) {
    let n = l.parties.len();
    let mut ici = vue.ici.min(n.saturating_sub(1));
    // Une planche et ce qu'elle a en face se montrent ensemble.
    while ici > 0 && l.parties[ici - 1].est_planche() { ici -= 1 }
    let sues = vue.pages.as_ref().filter(|p| p.debuts.len() == n);
    let folios = sues.map(|p| p.folios.clone()).unwrap_or_default();
    let titres = l.titres().enumerate()
        .map(|(i, t)| (t.clone(), folios.get(i).cloned().unwrap_or_default()))
        .collect();
    let (mut mots, mut fin, mut planche) = (0, ici, false);
    for p in &mut l.parties[ici..] {
        if fin > ici && (mots >= EXTRAIT || fin - ici >= 12) && !planche { break }
        planche = p.est_planche();
        for (i, b) in p.blocs.iter().enumerate() {
            if let livre::Bloc::Para(q) = b { mots += q.spans.iter().map(livre::Span::mots).sum::<usize>() }
            if mots >= LONGUE && i + 1 < p.blocs.len() {
                p.blocs.truncate(i + 1);
                p.blocs.push(livre::Bloc::Para(livre::Para::seul("centre", "[…]")));
                break
            }
        }
        fin += 1
    }
    let page = if ici == 0 { 1 } else { sues.map_or(0, |p| p.debuts[ici]) };
    // Tant que l'on ne sait pas où l'on est, une planche est à gauche.
    let gauche = if page == 0 {
        l.format.page.vis_a_vis && l.parties[ici].est_planche() && fin - ici > 1
    } else {
        page > 1 && page % 2 == 0
    };
    let figures = l.parties[..ici].iter().flat_map(|p| &p.blocs).filter(|b| matches!(b, livre::Bloc::Image(_))).count();
    l.parties.truncate(fin);
    l.parties.drain(..ici);
    l.extrait = Some(livre::Extrait {
        page,
        blanches: usize::from(gauche),
        figures,
        corps: sues.map_or(0, |p| p.corps),
        finit: fin == n,
        titres
    });
    (ici, fin)
}
