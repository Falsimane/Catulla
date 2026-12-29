//! Format de compilation : la maquette d'un livre, indépendante du projet. JSON, partagé entre projets.
use super::parure;
use crate::{atomique, erreur::{err, Res}};
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, fs, path::Path};
pub const VERSION: u32 = 1;
pub const EXTENSION: &str = "catulla-format";

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Page { /// Millimètres.
    pub largeur: f32,
    pub hauteur: f32,
    pub haut: f32,
    pub bas: f32,
    pub interieur: f32,
    pub exterieur: f32,
    pub vis_a_vis: bool }
impl Default for Page {
    fn default() -> Self {
        Page {
            largeur: 210.0,
            hauteur: 297.0,
            haut: 25.0,
            bas: 25.0,
            interieur: 25.0,
            exterieur: 25.0,
            vis_a_vis: false
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Texte { pub police: String, /// Points.
    pub corps: f32, /// Multiple de l'interligne simple.
    pub interligne: f32, /// Retrait de première ligne, en millimètres.
    pub alinea: f32, /// Espace après un paragraphe, en points.
    pub apres: f32,
    pub justifie: bool,
    pub cesure: bool,
    /// Lignes face à face, dans le PDF : tout occupe un nombre entier de lignes.
    #[serde(skip_serializing_if = "est_vide")] pub grille: bool }
impl Default for Texte {
    fn default() -> Self {
        Texte {
            police: "Times New Roman".into(),
            corps: 12.0,
            interligne: 1.5,
            alinea: 10.0,
            apres: 0.0,
            justifie: true,
            cesure: false,
            grille: false
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum Aligne { Gauche, #[default] Centre, Droite, Justifie }
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub enum Casse { #[default] Normale, Majuscules, PetitesCapitales }
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum Saut { #[default] Aucun, Page, /// Page impaire, dite belle page.
    Belle }
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum Entre { Rien, #[default] Blanc, Texte }
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum PlaceNotes { #[default] Page, Chapitre, Fin }
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum PageTitre { Aucune, #[default] Manuscrit, Soumission, Livre }
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum Folios { #[default] Sans, Romain, Suite }

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct AspectTitre { pub taille: f32, pub gras: bool, pub italique: bool, pub aligne: Aligne, /// Points.
    pub avant: f32, pub apres: f32 }
impl Default for AspectTitre {
    fn default() -> Self {
        AspectTitre { taille: 14.0, gras: true, italique: false, aligne: Aligne::Centre, avant: 0.0, apres: 24.0 }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AspectCorps { /// Zéro : la taille du texte.
    pub taille: f32, pub italique: bool, pub aligne: Option<Aligne>,
    #[serde(skip_serializing_if = "est_vide")] pub gras: bool,
    /// Retrait des deux côtés, en millimètres.
    #[serde(skip_serializing_if = "est_vide")] pub retrait: f32 }
fn est_vide<T: Default + PartialEq>(v: &T) -> bool { *v == T::default() }

// ——— Ouverture d'une section ———
/// Allure d'une seule ligne de l'ouverture : le numéro, le titre, ou ce qui le suit. Absente, elle suit `AspectTitre`. Points ; `ecart` en centièmes de cadratin.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Element { /// Vide : la police des titres.
    pub police: String,
    pub taille: f32,
    pub gras: bool,
    pub italique: bool,
    pub casse: Casse,
    pub ecart: f32,
    pub aligne: Aligne,
    /// « #rrggbb » ; vide : la couleur du texte.
    pub couleur: String, /// Espace au-dessous, avant la ligne suivante de l'ouverture.
    pub apres: f32 }
impl Default for Element { fn default() -> Self { Element::depuis(&AspectTitre::default(), Casse::Normale) } }
impl Element {
    pub fn depuis(a: &AspectTitre, casse: Casse) -> Self {
        Element {
            police: String::new(),
            taille: a.taille,
            gras: a.gras,
            italique: a.italique,
            casse,
            ecart: 0.0,
            aligne: a.aligne,
            couleur: String::new(),
            apres: 0.0
        }
    }
}
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum PlaceOrnement { /// Au-dessus de tout, puis sous le numéro, puis sous le titre.
    #[default] Haut, Numero, Titre }
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Ornement { /// Un dessin de `parure`, ou « image:clé ».
    pub dessin: String, pub place: PlaceOrnement, /// Pour cent de sa taille ordinaire.
    pub taille: f32, pub aligne: Aligne, pub couleur: String, pub apres: f32 }
impl Default for Ornement {
    fn default() -> Self {
        Ornement {
            dessin: "fleuron".into(),
            place: PlaceOrnement::Haut,
            taille: 100.0,
            aligne: Aligne::Centre,
            couleur: String::new(),
            apres: 12.0
        }
    }
}
/// Un trait au-dessus ou au-dessous de l'ouverture. Longueur en pour cent de la ligne ; le reste en points.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Filet { pub longueur: f32, pub epaisseur: f32, /// Entre le trait et l'ouverture.
    pub espace: f32, pub couleur: String }
impl Default for Filet {
    fn default() -> Self { Filet { longueur: 100.0, epaisseur: 0.5, espace: 10.0, couleur: String::new() } }
}
/// Allure des séparateurs de scène. `espace` : en lignes, au-dessus et au-dessous.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Coupure { pub taille: f32, pub espace: f32, /// Le paragraphe qui suit commence au bord. Absent : selon la mise en page.
    #[serde(skip_serializing_if = "Option::is_none")] pub sans_retrait: Option<bool>,
    /// Une ligne vide tapée dans le texte devient le même signe.
    pub lignes_vides: bool }
impl Default for Coupure {
    fn default() -> Self { Coupure { taille: 100.0, espace: 0.5, sans_retrait: None, lignes_vides: false } }
}

/// Allure des images posées dans le texte, et de leurs légendes. La taille d'une image est dans le texte, avec elle.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Illustrations { /// En lignes, au-dessus et au-dessous.
    pub espace: f32, /// Un trait fin tout autour.
    pub filet: bool, /// En noir et gris, sur le papier seulement.
    pub gris: bool, pub legendes: bool, /// Légendes, en pour cent du texte.
    pub taille: f32, pub gras: bool, pub italique: bool, pub aligne: Aligne }
impl Default for Illustrations {
    fn default() -> Self {
        Illustrations {
            espace: 1.0,
            filet: false,
            gris: false,
            legendes: true,
            taille: 90.0,
            gras: false,
            italique: true,
            aligne: Aligne::Centre
        }
    }
}

/// Ce que devient un type de section dans le livre.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct MiseEnPage {
    pub id: String, pub nom: String,
    pub titre: bool, pub metadonnees: bool, pub synopsis: bool, pub notes: bool, pub texte: bool,
    pub prefixe: String, pub suffixe: String, pub casse: Casse,
    /// Rang dans la table des matières, de 1 à 6 ; zéro : absent.
    pub niveau: u8, pub aspect: AspectTitre, pub corps: AspectCorps,
    pub saut: Saut, /// Lignes vides au-dessus du titre, après un saut de page.
    pub blancs: u8, /// Premiers mots du texte en petites capitales.
    pub premiers_mots: u8, pub alinea_premier: bool,
    /// Le compte reprend à 1 après chaque section de rang supérieur.
    pub reprise: bool,
    /// Entre deux sections de suite, sans titre ni saut de page.
    pub entre: Entre, pub separateur: String,
    /// Dessin mis à la place de `separateur`, qui reste pour les sorties en texte.
    #[serde(skip_serializing_if = "est_vide")] pub dessin: String,
    #[serde(skip_serializing_if = "Option::is_none")] pub numero: Option<Element>,
    #[serde(skip_serializing_if = "Option::is_none")] pub intitule: Option<Element>,
    #[serde(skip_serializing_if = "Option::is_none")] pub suite: Option<Element>,
    #[serde(skip_serializing_if = "Option::is_none")] pub ornement: Option<Ornement>,
    #[serde(skip_serializing_if = "Option::is_none")] pub filet_haut: Option<Filet>,
    #[serde(skip_serializing_if = "Option::is_none")] pub filet_bas: Option<Filet>,
    /// Hauteur de la première lettre, en lignes ; zéro : une lettre ordinaire.
    #[serde(skip_serializing_if = "est_vide")] pub lettrine: u8,
    /// Mise en page dont celle-ci est partie, par son identifiant.
    #[serde(skip_serializing_if = "est_vide")] pub modele: String,
    /// Son ouverture ne suit pas celle des autres mises en page du même rang.
    #[serde(skip_serializing_if = "est_vide")] pub a_part: bool,
}
impl Default for MiseEnPage { fn default() -> Self { MiseEnPage { id: String::new(), nom: String::new(), titre: false, metadonnees: false, synopsis: false, notes: false, texte: true, prefixe: String::new(), suffixe: String::new(), casse: Casse::Normale, niveau: 0,
    aspect: AspectTitre::default(),
    corps: AspectCorps::default(),
    saut: Saut::Aucun,
    blancs: 0,
    premiers_mots: 0,
    alinea_premier: true,
    reprise: false,
    entre: Entre::Blanc,
    separateur: "* * *".into(),
    dessin: String::new(),
    numero: None,
    intitule: None,
    suite: None,
    ornement: None,
    filet_haut: None,
    filet_bas: None,
    lettrine: 0,
    modele: String::new(),
    a_part: false } } }
impl MiseEnPage {
    pub fn a_un_titre(&self) -> bool {
        self.titre || !self.prefixe.trim().is_empty() || !self.suffixe.trim().is_empty()
    }
    /// Une ligne ou un dessin a sa propre allure : le titre n'est plus d'un seul tenant.
    pub fn est_travaillee(&self) -> bool {
        self.numero.is_some() || self.intitule.is_some() || self.suite.is_some() || self.est_ornee()
    }
    /// Quelque chose à dessiner au-dessus du texte, même sans une ligne de titre.
    pub fn est_ornee(&self) -> bool {
        self.ornement.is_some() || self.filet_haut.is_some() || self.filet_bas.is_some()
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Bande { /// Vide : la police du texte.
    pub police: String,
    pub taille: f32,
    pub gras: bool,
    pub italique: bool,
    pub casse: Casse,
    /// Entre la bande et le texte.
    pub filet: bool, /// Distance du texte, en millimètres ; zéro : deux cinquièmes de la marge.
    pub distance: f32 }
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Entetes { /// Gauche, centre, droite. En vis-à-vis : pages impaires.
    pub tete: [String; 3], pub pied: [String; 3], pub tete_paire: [String; 3], pub pied_paire: [String; 3],
    /// Pas d'en-tête sur la première page d'une section qui saute une page.
    pub debut_sans_tete: bool, pub liminaires: Folios, pub taille: f32,
    /// Allure de chaque bande ; absente : la police du texte, à la taille ci-dessus.
    #[serde(skip_serializing_if = "Option::is_none")] pub haut: Option<Bande>,
    #[serde(skip_serializing_if = "Option::is_none")] pub bas: Option<Bande>,
    #[serde(skip_serializing_if = "est_vide")] pub debut_sans_pied: bool,
    /// Les pages laissées blanches avant un chapitre portent aussi leurs bandes.
    #[serde(skip_serializing_if = "est_vide")] pub sur_blanches: bool }
impl Entetes {
    /// Ce que porte une page de gauche ou de droite. Une page de gauche jamais réglée reprend celle de droite ; une seule espace dit qu'elle reste vide.
    pub fn places(&self, haut: bool, gauche: bool) -> [String; 3] {
        let (droite, paire) = if haut { (&self.tete, &self.tete_paire) } else { (&self.pied, &self.pied_paire) };
        let v = if gauche && paire.iter().any(|x| !x.is_empty()) { paire } else { droite };
        v.clone().map(|x| if x.trim().is_empty() { String::new() } else { x })
    }
    pub fn bande(&self, haut: bool) -> Bande {
        (if haut { &self.haut } else { &self.bas }).clone()
            .unwrap_or_else(|| Bande { taille: self.taille, ..Default::default() })
    }
}
/// Ce qui ne vaut que pour un livre numérique.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Default)]
#[serde(rename_all = "lowercase")]
pub enum Ouvre { /// Le premier chapitre, la première page après la couverture, ou la couverture.
    #[default] Chapitre, Debut, Couverture }
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Numerique { /// Les fichiers des polices voyagent dans le livre.
    pub polices: bool, /// Feuille de style ajoutée après la nôtre.
    pub css: String, pub ouvre: Ouvre }
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Table { pub active: bool, pub titre: String, pub niveaux: u8, pub fin: bool, /// Le premier rang en gras.
    #[serde(skip_serializing_if = "est_vide")] pub gras: bool }
impl Default for Table {
    fn default() -> Self {
        Table { active: false, titre: "Table des matières".into(), niveaux: 3, fin: false, gras: false }
    }
}
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Remplacement {
    pub actif: bool,
    pub de: String,
    pub par: String,
    pub casse: bool,
    pub mot_entier: bool,
    pub regex: bool
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Format {
    pub version: u32, pub id: String, pub nom: String, /// Livré avec Catulla : se duplique, ne se modifie pas.
    pub integre: bool, pub page: Page, pub texte: Texte, /// Vide : la police du texte.
    pub police_titres: String,
    pub mises_en_page: Vec<MiseEnPage>,
    /// Type de section → mise en page, par identifiant ou par nom.
    pub associations: BTreeMap<String, String>,
    pub page_de_titre: PageTitre,
    pub entetes: Entetes,
    pub notes: PlaceNotes,
    pub table: Table,
    pub remplacements: Vec<Remplacement>, /// Séparateur de scène posé dans le texte.
    pub separateur: String, /// Dessin mis à sa place.
    #[serde(skip_serializing_if = "est_vide")] pub dessin: String,
    #[serde(skip_serializing_if = "est_vide")] pub coupure: Coupure,
    #[serde(skip_serializing_if = "est_vide")] pub illustrations: Illustrations,
    #[serde(skip_serializing_if = "est_vide")] pub numerique: Numerique,
    /// Images dont le format se sert, en « data: » : il voyage avec elles.
    #[serde(skip_serializing_if = "BTreeMap::is_empty")] pub images: BTreeMap<String, String>,
    /// Mention après la dernière ligne du livre.
    pub fin: String,
    /// Styles redéfinis dans ce format seulement : identifiant d'un style de Catulla, ou nom en minuscules d'un style du projet.
    pub styles: BTreeMap<String, Allure>,
    /// Styles du livre en cours, calculés à l'assemblage.
    #[serde(skip)] pub feuille: Vec<StyleLivre>,
}
/// Ce qu'un style change à l'allure d'origine ; le reste suit le format. Taille en pour cent du texte, retraits en cadratins, espaces en lignes.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Allure {
    #[serde(skip_serializing_if = "Option::is_none")] pub police: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")] pub taille: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")] pub gras: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")] pub italique: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")] pub capitales: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")] pub souligne: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")] pub aligne: Option<Aligne>,
    #[serde(skip_serializing_if = "Option::is_none")] pub alinea: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")] pub gauche: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")] pub droite: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")] pub avant: Option<f32>,
    #[serde(skip_serializing_if = "Option::is_none")] pub apres: Option<f32>,
}
impl Allure {
    /// Les valeurs de `x` l'emportent.
    pub fn puis(&self, x: &Allure) -> Allure {
        Allure {
            police: x.police.clone().or(self.police.clone()),
            taille: x.taille.or(self.taille),
            gras: x.gras.or(self.gras),
            italique: x.italique.or(self.italique),
            capitales: x.capitales.or(self.capitales),
            souligne: x.souligne.or(self.souligne),
            aligne: x.aligne.or(self.aligne),
            alinea: x.alinea.or(self.alinea),
            gauche: x.gauche.or(self.gauche),
            droite: x.droite.or(self.droite),
            avant: x.avant.or(self.avant),
            apres: x.apres.or(self.apres)
        }
    }
    /// Des bornes sûres : un projet ou un format peut venir d'ailleurs.
    pub fn corriger(mut self) -> Self {
        let b = |x: &mut Option<f32>,
        a: f32,
        z: f32| *x = x.filter(|v| v.is_finite()).map(|v| v.clamp(a, z));
        b(&mut self.taille, 40.0, 400.0);
        b(&mut self.alinea, 0.0, 12.0);
        b(&mut self.gauche, 0.0, 20.0);
        b(&mut self.droite, 0.0, 20.0);
        b(&mut self.avant, 0.0, 10.0);
        b(&mut self.apres, 0.0, 10.0);
        self
    }
}
/// Style du projet tel que le livre l'emploie. `id` vient des réglages du projet, jamais du texte.
#[derive(Clone, Debug, PartialEq)]
pub struct StyleLivre { pub id: &'static str, pub nom: String, /// Style de Catulla dont il part.
    pub base: &'static str, pub caractere: bool, pub allure: Allure }
impl Format {
    pub fn mise_en_page(&self, id: &str) -> Option<&MiseEnPage> { self.mises_en_page.iter().find(|m| m.id == id) }
    /// Ramène les valeurs dans des bornes sûres : un format peut venir d'ailleurs.
    pub fn corriger(mut self) -> Self {
        let b = |x: &mut f32, a: f32, z: f32, d: f32| *x = if x.is_finite() { x.clamp(a, z) } else { d };
        let p = &mut self.page; b(&mut p.largeur, 60.0, 1000.0, 210.0); b(&mut p.hauteur, 80.0, 1400.0, 297.0);
        let (l, h) = (p.largeur, p.hauteur);
        b(&mut p.interieur, 0.0, l * 0.4, 25.0);
        b(&mut p.exterieur, 0.0, l * 0.4, 25.0);
        b(&mut p.haut, 0.0, h * 0.4, 25.0);
        b(&mut p.bas, 0.0, h * 0.4, 25.0);
        let t = &mut self.texte;
        b(&mut t.corps, 5.0, 48.0, 12.0);
        b(&mut t.interligne, 0.8, 4.0, 1.5);
        b(&mut t.alinea, 0.0, l * 0.3, 10.0);
        b(&mut t.apres, 0.0, 72.0, 0.0);
        if t.police.trim().is_empty() { t.police = "Times New Roman".into() }
        if self.entetes.taille == 0.0 { self.entetes.taille = (self.texte.corps * 0.85 * 2.0).round() / 2.0 }
        b(&mut self.entetes.taille, 5.0, 24.0, 10.0);
        for x in [&mut self.entetes.haut, &mut self.entetes.bas].into_iter().flatten() {
            if x.taille == 0.0 { x.taille = self.entetes.taille }
            b(&mut x.taille, 5.0, 24.0, 10.0);
            b(&mut x.distance, 0.0, 60.0, 0.0)
        }
        self.images.retain(|k, v| parure::cle_sure(k) && parure::donnees(v).is_some());
        let images: Vec<String> = self.images.keys().cloned().collect();
        let dessin = |d: &mut String| if !parure::connu(d, &images) { d.clear() };
        dessin(&mut self.dessin);
        b(&mut self.coupure.taille, 30.0, 500.0, 100.0);
        b(&mut self.coupure.espace, 0.0, 8.0, 0.5);
        b(&mut self.illustrations.espace, 0.0, 8.0, 1.0);
        b(&mut self.illustrations.taille, 40.0, 200.0, 90.0);
        self.numerique.css.truncate(self.numerique.css.char_indices().nth(40_000).map_or(usize::MAX, |x| x.0));
        self.table.niveaux = self.table.niveaux.clamp(1, 6);
        self.version = VERSION;
        self.styles = self.styles.into_iter()
            .map(|(k, a)| (k, a.corriger()))
            .filter(|(_, a)| *a != Allure::default())
            .collect();
        let mut vus = std::collections::HashSet::new();
        for (i, m) in self.mises_en_page.iter_mut().enumerate() {
            if m.id.is_empty() || !vus.insert(m.id.clone()) {
                m.id = format!("mep-{i}-{}", uuid::Uuid::new_v4().simple());
                vus.insert(m.id.clone());
            }
            if m.nom.trim().is_empty() { m.nom = format!("Mise en page {}", i + 1) }
            m.niveau = m.niveau.min(6); m.blancs = m.blancs.min(40); m.premiers_mots = m.premiers_mots.min(20);
            b(&mut m.aspect.taille, 5.0, 96.0, 14.0);
            b(&mut m.aspect.avant, 0.0, 400.0, 0.0);
            b(&mut m.aspect.apres, 0.0, 400.0, 0.0);
            if m.corps.taille != 0.0 { b(&mut m.corps.taille, 5.0, 48.0, 0.0) }
            b(&mut m.corps.retrait, 0.0, l * 0.3, 0.0);
            m.lettrine = if m.lettrine < 2 { 0 } else { m.lettrine.min(6) };
            dessin(&mut m.dessin);
            for e in [&mut m.numero, &mut m.intitule, &mut m.suite].into_iter().flatten() {
                b(&mut e.taille, 5.0, 144.0, 14.0);
                b(&mut e.ecart, -10.0, 100.0, 0.0);
                b(&mut e.apres, 0.0, 200.0, 0.0);
                parure::couleur_sure(&mut e.couleur)
            }
            for x in [&mut m.filet_haut, &mut m.filet_bas].into_iter().flatten() {
                b(&mut x.longueur, 3.0, 100.0, 100.0);
                b(&mut x.epaisseur, 0.25, 8.0, 0.5);
                b(&mut x.espace, 0.0, 100.0, 10.0);
                parure::couleur_sure(&mut x.couleur)
            }
            if let Some(o) = &mut m.ornement {
                b(&mut o.taille, 30.0, 500.0, 100.0);
                b(&mut o.apres, 0.0, 200.0, 12.0);
                parure::couleur_sure(&mut o.couleur);
                dessin(&mut o.dessin)
            }
            if m.ornement.as_ref().is_some_and(|o| o.dessin.is_empty()) { m.ornement = None }
        }
        // Une image que plus rien ne montre ne voyage pas avec le format.
        let vues: std::collections::HashSet<String> = self.mises_en_page.iter()
            .flat_map(|m| [Some(&m.dessin), m.ornement.as_ref().map(|o| &o.dessin)])
            .flatten()
            .chain([&self.dessin])
            .filter_map(|d| parure::image(d).map(str::to_string))
            .collect();
        self.images.retain(|k, _| vues.contains(k));
        self
    }
}

fn mep(id: &str, nom: &str, f: impl FnOnce(&mut MiseEnPage)) -> MiseEnPage {
    let mut m = MiseEnPage { id: id.into(), nom: nom.into(), ..Default::default() };
    f(&mut m);
    m
}
fn t3(a: &str, b: &str, c: &str) -> [String; 3] { [a.into(), b.into(), c.into()] }
fn assoc(v: &[(&str, &str)]) -> BTreeMap<String, String> {
    v.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect()
}
/// Par identifiant, ou par nom en minuscules pour les types créés dans un projet.
const ASSOC: [(&str, &str); 8] = [
    ("partie", "partie"),
    ("chapitre", "chapitre"),
    ("chapitre-nu", "chapitre-nu"),
    ("chapitre non numéroté", "chapitre-nu"),
    ("prologue", "chapitre-nu"),
    ("épilogue", "chapitre-nu"),
    ("scene", "scene"),
    ("liminaire", "liminaire")
];
fn asp(taille: f32, gras: bool, aligne: Aligne, avant: f32, apres: f32) -> AspectTitre {
    AspectTitre { taille, gras, italique: false, aligne, avant, apres }
}

/// Les formats livrés. Textes et maquettes sont les nôtres.
pub fn integres() -> Vec<Format> {
    let commun = |id: &str,
    nom: &str| Format {
        version: VERSION,
        id: id.into(),
        nom: nom.into(),
        integre: true,
        associations: assoc(&ASSOC),
        separateur: "* * *".into(),
        ..Default::default()
    };
    let chapitres = |titre: AspectTitre, blancs: u8, saut: Saut, entre: Entre, prefixe: &str| vec![
        mep("partie", "Partie", |m| {
            m.titre = true;
            m.prefixe = "{n:Ordinale} partie\n".into();
            m.casse = Casse::Majuscules;
            m.niveau = 1;
            m.aspect = AspectTitre { taille: titre.taille + 4.0, ..titre.clone() };
            m.saut = saut;
            m.blancs = blancs + 4;
        }),
        mep("chapitre", "Chapitre", |m| {
            m.titre = true;
            m.prefixe = prefixe.into();
            m.niveau = 2;
            m.aspect = titre.clone();
            m.saut = if saut == Saut::Belle { Saut::Belle } else { Saut::Page };
            m.blancs = blancs;
        }),
        mep("chapitre-nu", "Chapitre non numéroté", |m| {
            m.titre = true;
            m.niveau = 2;
            m.aspect = titre.clone();
            m.saut = if saut == Saut::Belle { Saut::Belle } else { Saut::Page };
            m.blancs = blancs;
        }),
        mep("scene", "Scène", |m| { m.entre = entre; }),
        mep("scene-titree", "Scène avec titre", |m| {
            m.titre = true;
            m.niveau = 3;
            m.aspect = asp(titre.taille - 2.0, true, Aligne::Gauche, 18.0, 6.0);
        }),
        mep("liminaire", "Page liminaire", |m| { m.saut = Saut::Page; m.blancs = 6; }),
    ];
    let mut v = vec![];
    // Usage courant des maisons françaises : A4, corps 12, interligne 1,5, marges de 2,5 cm, folios.
    let mut f = commun("manuscrit-fr", "Manuscrit");
    f.mises_en_page = chapitres(
        asp(14.0, true, Aligne::Centre, 0.0, 28.0),
        3,
        Saut::Page,
        Entre::Texte,
        "Chapitre {n}\n"
    );
    f.entetes = Entetes {
        tete: t3("{auteur}", "", "{titre-court}"),
        pied: t3("", "{page}", ""),
        taille: 10.0,
        ..Default::default()
    };
    v.push(f);
    let mut f = commun("manuscrit-us", "Manuscrit américain");
    f.page = Page {
        largeur: 215.9,
        hauteur: 279.4,
        haut: 25.4,
        bas: 25.4,
        interieur: 25.4,
        exterieur: 25.4,
        vis_a_vis: false
    };
    f.texte = Texte {
        police: "Courier New".into(),
        corps: 12.0,
        interligne: 2.0,
        alinea: 12.7,
        apres: 0.0,
        justifie: false,
        cesure: false,
        grille: false
    };
    f.page_de_titre = PageTitre::Soumission;
    f.separateur = "#".into();
    f.fin = "END".into();
    f.mises_en_page = chapitres(
        asp(12.0, false, Aligne::Centre, 0.0, 24.0),
        8,
        Saut::Page,
        Entre::Texte,
        "Chapter {n:Mot-en}\n"
    );
    for m in &mut f.mises_en_page {
        m.separateur = "#".into();
        if m.id == "partie" { m.prefixe = "Part {n:mot-en}\n".into(); m.aspect.taille = 12.0 }
    }
    f.entetes = Entetes { tete: t3("", "", "{nom} / {titre-court} / {page}"), taille: 12.0, ..Default::default() };
    f.table.titre = "Contents".into();
    v.push(f);
    let mut f = commun("livre", "Livre imprimé");
    f.page = Page {
        largeur: 140.0,
        hauteur: 205.0,
        haut: 20.0,
        bas: 22.0,
        interieur: 20.0,
        exterieur: 16.0,
        vis_a_vis: true
    };
    f.texte = Texte {
        police: "Liberation Serif".into(),
        corps: 11.0,
        interligne: 1.15,
        alinea: 5.0,
        apres: 0.0,
        justifie: true,
        cesure: true,
        grille: true
    };
    f.page_de_titre = PageTitre::Livre;
    f.separateur = "⁂".into();
    f.mises_en_page = chapitres(asp(15.0, false, Aligne::Centre, 0.0, 34.0), 5, Saut::Belle, Entre::Blanc, "{n}\n");
    f.table = Table { active: true, fin: true, ..Default::default() };
    f.entetes = Entetes {
        tete: t3("", "{chapitre}", ""),
        tete_paire: t3("", "{titre}", ""),
        pied: t3("", "{page}", ""),
        pied_paire: t3("", "{page}", ""),
        debut_sans_tete: true,
        liminaires: Folios::Sans,
        taille: 9.0,
        ..Default::default()
    };
    v.push(f);
    // L'allure du livre numérique, sur une page de papier : la même partout.
    let mut f = commun("numerique", "Sobre");
    f.page = Page {
        largeur: 129.0,
        hauteur: 198.0,
        haut: 16.0,
        bas: 19.0,
        interieur: 15.0,
        exterieur: 15.0,
        vis_a_vis: false
    };
    f.texte = Texte {
        police: "Noto Serif".into(),
        corps: 12.0,
        interligne: 1.2,
        alinea: 6.0,
        apres: 0.0,
        justifie: true,
        cesure: true,
        grille: false
    };
    f.page_de_titre = PageTitre::Livre;
    f.separateur = "⁂".into();
    f.mises_en_page = chapitres(
        asp(18.0, true, Aligne::Centre, 0.0, 28.0),
        2,
        Saut::Page,
        Entre::Blanc,
        "Chapitre {n}\n"
    );
    f.entetes.pied = t3("", "{page}", "");
    f.table = Table { active: true, ..Default::default() };
    v.push(f);
    // Les livres : même construction, une allure chacun. Chaque ouverture est l'une des huit de l'écran (`ouvertures.ts`).
    let livre = |id: &str, nom: &str, (l, h, haut, bas, int, ext): (f32, f32, f32, f32, f32, f32), police: &str,
    corps: f32, interligne: f32, partie: AspectTitre| {
        let mut f = commun(id, nom);
        f.page = Page { largeur: l, hauteur: h, haut, bas, interieur: int, exterieur: ext, vis_a_vis: true };
        f.texte = Texte {
            police: police.into(),
            corps,
            interligne,
            alinea: 5.0,
            apres: 0.0,
            justifie: true,
            cesure: true,
            grille: true
        };
        f.page_de_titre = PageTitre::Livre;
        f.table = Table { active: true, fin: true, ..Default::default() };
        f.entetes = Entetes {
            pied: t3("", "{page}", ""),
            pied_paire: t3("", "{page}", ""),
            debut_sans_tete: true,
            taille: 9.0,
            ..Default::default()
        };
        f.mises_en_page = chapitres(partie, 5, Saut::Belle, Entre::Texte, "{n}\n");
        for m in &mut f.mises_en_page { if m.id == "scene-titree" { m.aspect.taille = corps + 2.0 } }
        f
    };
    let ouvrir = |f: &mut Format, prefixe: &str, g: &dyn Fn(&mut MiseEnPage)| for m in &mut f.mises_en_page {
        if m.niveau == 2 { g(m) }
        if m.id == "chapitre" { m.prefixe = prefixe.into() } else { m.numero = None }
    };
    let ligne = |taille: f32, gras: bool, aligne: Aligne, casse: Casse, ecart: f32, apres: f32| Element {
        ecart,
        apres,
        ..Element::depuis(&asp(taille, gras, aligne, 0.0, 0.0), casse)
    };
    let courants = |e: &mut Entetes, gauche: [String; 3], droite: [String; 3]| {
        e.tete_paire = gauche;
        e.tete = droite
    };
    let titre = |taille: f32, apres: f32| asp(taille, false, Aligne::Centre, 0.0, apres);
    let mut f = livre(
        "classique",
        "Classique",
        (140.0, 205.0, 21.0, 22.0, 20.0, 17.0),
        "EB Garamond",
        12.0,
        1.15,
        titre(18.0, 30.0)
    );
    ouvrir(&mut f, "{n:ROMAIN}\n", &|m| {
        m.aspect = titre(15.5, 30.0);
        m.casse = Casse::PetitesCapitales;
        m.intitule = Some(ligne(15.5, false, Aligne::Centre, Casse::PetitesCapitales, 5.0, 0.0));
        m.numero = Some(ligne(23.0, false, Aligne::Centre, Casse::Normale, 0.0, 3.5));
        m.lettrine = 3
    });
    courants(&mut f.entetes, t3("", "{titre}", ""), t3("", "{chapitre}", ""));
    f.entetes.haut = Some(Bande { taille: 9.0, italique: true, ..Default::default() });
    v.push(f);
    let mut f = livre(
        "moderne",
        "Moderne",
        (140.0, 205.0, 19.0, 22.0, 19.0, 18.0),
        "Crimson Pro",
        11.5,
        1.2,
        asp(23.0, true, Aligne::Gauche, 0.0, 29.0)
    );
    f.police_titres = "Liberation Sans".into();
    ouvrir(&mut f, "{n}\n", &|m| {
        m.aspect = asp(23.0, true, Aligne::Gauche, 0.0, 29.0);
        m.numero = Some(Element {
            couleur: "#6a6a6a".into(),
            ..ligne(12.5, true, Aligne::Gauche, Casse::Normale, 0.0, 0.0)
        });
        m.filet_bas = Some(Filet { longueur: 12.0, epaisseur: 2.0, espace: 10.5, ..Default::default() })
    });
    for m in &mut f.mises_en_page { if m.id == "scene" { m.entre = Entre::Blanc } }
    f.entetes.pied = t3("", "", "{page}");
    f.entetes.pied_paire = t3("{page}", "", "");
    v.push(f);
    let mut f = livre(
        "orne",
        "Orné",
        (148.0, 210.0, 23.0, 24.0, 21.0, 19.0),
        "TeX Gyre Pagella",
        11.0,
        1.2,
        titre(18.5, 25.5)
    );
    ouvrir(&mut f, "Chapitre {n:mot}\n", &|m| {
        m.aspect = titre(18.5, 25.5);
        m.blancs = 4;
        m.numero = Some(ligne(11.5, false, Aligne::Centre, Casse::PetitesCapitales, 5.0, 3.5));
        m.ornement = Some(Ornement { apres: 10.0, ..Default::default() });
        m.lettrine = 3
    });
    for m in &mut f.mises_en_page { if m.id == "scene" { m.dessin = "fleuron".into() } }
    f.dessin = "fleuron".into();
    courants(&mut f.entetes, t3("", "{titre}", ""), t3("", "{chapitre}", ""));
    v.push(f);
    let mut f = livre(
        "poche",
        "Poche",
        (108.0, 177.0, 14.0, 15.0, 14.0, 11.0),
        "Crimson Pro",
        10.5,
        1.05,
        titre(18.0, 27.5)
    );
    ouvrir(&mut f, "Chapitre {n:ordinal}\n", &|m| {
        m.aspect = titre(18.0, 27.5);
        m.numero = Some(ligne(9.0, false, Aligne::Centre, Casse::Majuscules, 22.0, 3.0));
        m.filet_haut = Some(Filet { espace: 10.5, ..Default::default() });
        m.filet_bas = m.filet_haut.clone()
    });
    for m in &mut f.mises_en_page { if m.id == "scene" { m.separateur = "*".into() } }
    f.separateur = "*".into();
    courants(&mut f.entetes, t3("{auteur}", "", ""), t3("", "", "{titre}"));
    v.push(f);
    let mut f = livre(
        "grands",
        "Grands caractères",
        (155.0, 240.0, 20.0, 22.0, 19.0, 17.0),
        "Baskervville",
        16.0,
        1.25,
        AspectTitre { italique: true, ..titre(26.0, 40.0) }
    );
    (f.texte.justifie, f.texte.cesure) = (false, false);
    ouvrir(&mut f, "{n}\n", &|m| {
        m.aspect = AspectTitre { italique: true, ..titre(23.0, 40.0) };
        m.blancs = 1;
        m.numero = Some(ligne(80.0, false, Aligne::Centre, Casse::Normale, 0.0, 5.0))
    });
    f.entetes.taille = 15.0;
    v.push(f);
    // Les titres et les résumés, sans le texte : pour travailler ou pour un dossier d'éditeur.
    let mut f = commun("synopsis", "Synopsis");
    f.texte = Texte { interligne: 1.15, alinea: 0.0, apres: 6.0, justifie: false, ..Default::default() };
    f.entetes.pied = t3("{auteur}", "{titre-court}", "{page}");
    f.mises_en_page = vec![
        mep("partie", "Partie", |m| {
            m.titre = true;
            m.synopsis = true;
            m.texte = false;
            m.prefixe = "{n:ROMAIN}. ".into();
            m.niveau = 1;
            m.aspect = asp(16.0, true, Aligne::Gauche, 24.0, 8.0);
        }),
        mep("chapitre", "Chapitre", |m| {
            m.titre = true;
            m.synopsis = true;
            m.texte = false;
            m.prefixe = "{n}. ".into();
            m.niveau = 2;
            m.aspect = asp(13.0, true, Aligne::Gauche, 16.0, 4.0);
        }),
        mep("chapitre-nu", "Chapitre non numéroté", |m| {
            m.titre = true;
            m.synopsis = true;
            m.texte = false;
            m.niveau = 2;
            m.aspect = asp(13.0, true, Aligne::Gauche, 16.0, 4.0);
        }),
        mep("scene", "Scène", |m| {
            m.titre = true;
            m.synopsis = true;
            m.texte = false;
            m.niveau = 3;
            m.aspect = AspectTitre { italique: true, ..asp(12.0, false, Aligne::Gauche, 8.0, 2.0) };
        }),
        mep("liminaire", "Page liminaire", |m| { m.saut = Saut::Page; }),
    ]; v.push(f);
    // Pour relire au crayon : lignes très écartées, large marge à droite, scènes repérées par leur titre.
    let mut f = commun("epreuve", "Épreuve de relecture");
    f.page = Page { haut: 22.0, bas: 22.0, interieur: 22.0, exterieur: 58.0, ..Default::default() };
    f.texte = Texte {
        police: "Liberation Serif".into(),
        interligne: 1.9,
        alinea: 8.0,
        justifie: false,
        ..Default::default()
    };
    f.page_de_titre = PageTitre::Aucune;
    f.mises_en_page = chapitres(asp(14.0, true, Aligne::Gauche, 0.0, 18.0), 0, Saut::Page, Entre::Texte, "{n}. ");
    f.entetes = Entetes {
        tete: t3("{titre-court}", "", "{date}"),
        pied: t3("", "", "{page} / {pages}"),
        taille: 9.0,
        ..Default::default()
    };
    f.associations.insert("scene".into(), "scene-titree".into());
    v.push(f);
    v.into_iter().map(Format::corriger).collect()
}

fn fichier(d: &Path, id: &str) -> Res<std::path::PathBuf> {
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') { return err("format_invalide", id) }
    Ok(d.join(format!("{id}.{EXTENSION}")))
}
pub fn depuis(o: &[u8]) -> Res<Format> {
    let v: serde_json::Value = serde_json::from_slice(o).map_err(|e| crate::erreur::Erreur {
        code: "format_invalide",
        detail: e.to_string()
    })?;
    if !v["misesEnPage"].is_array() { return err("format_invalide", "misesEnPage") }
    if v["version"].as_u64().unwrap_or(0) > VERSION as u64 {
        return err("format_trop_recent", v["version"].to_string())
    }
    let f: Format = serde_json::from_value(v).map_err(|e| crate::erreur::Erreur {
        code: "format_invalide",
        detail: e.to_string()
    })?;
    Ok(Format { integre: false, ..f.corriger() })
}
/// Formats livrés, puis ceux de l'utilisateur. Un fichier illisible est laissé en place et ignoré.
pub fn lister(d: &Path) -> Vec<Format> {
    let mut m: Vec<Format> = fs::read_dir(d).into_iter()
        .flatten()
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == EXTENSION))
        .filter_map(|p| {
            let mut f = depuis(&fs::read(&p).ok()?).ok()?;
            f.id = p.file_stem()?.to_string_lossy().into();
            Some(f)
        }).collect();
    m.sort_by_key(|f| f.nom.to_lowercase());
    let mut v = integres();
    m.retain(|f| v.iter().all(|x| x.id != f.id));
    v.extend(m);
    v
}
pub fn enregistrer(d: &Path, f: Format) -> Res<Format> {
    let mut f = Format { integre: false, ..f.corriger() };
    if f.id.is_empty() || integres().iter().any(|x| x.id == f.id) { f.id = uuid::Uuid::new_v4().to_string() }
    let c = fichier(d, &f.id)?; fs::create_dir_all(d)?; atomique::ecrire(&c, &serde_json::to_vec_pretty(&f)?)?; Ok(f)
}
pub fn supprimer(d: &Path, id: &str) -> Res<()> { Ok(fs::remove_file(fichier(d, id)?)?) }
pub fn exporter(f: &Format, cible: &Path) -> Res<()> {
    atomique::ecrire(cible, &serde_json::to_vec_pretty(&Format { integre: false, ..f.clone() })?)
}
/// L'identifiant est renouvelé si un autre format le porte déjà.
pub fn importer(d: &Path, source: &Path) -> Res<Format> {
    if fs::metadata(source)?.len() > 4_000_000 { return err("format_invalide", "taille") }
    let mut f = depuis(&fs::read(source)?)?;
    if fichier(d, &f.id).is_err() || lister(d).iter().any(|x| x.id == f.id) { f.id = String::new() }
    enregistrer(d, f)
}
