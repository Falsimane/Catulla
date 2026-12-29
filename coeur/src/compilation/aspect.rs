//! Apparence de chaque style, déduite du format. Les rendus DOCX, EPUB et PDF la partagent.
use super::{format::*, livre::{Figure, Role, Taille, Titre}, parure::{self, Dessin}};
use serde_json::Value;
use std::{collections::HashSet, sync::{Mutex, OnceLock}};
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Police { Texte, Titres, Fixe, /// Choisie pour un seul élément.
    Nommee(&'static str) }
/// Tailles et espaces en points, retraits en millimètres.
#[derive(Clone, Debug, PartialEq)]
pub struct Aspect { pub police: Police, pub taille: f32, pub gras: bool, pub italique: bool, pub aligne: Aligne, pub alinea: f32, pub gauche: f32, pub droite: f32, pub avant: f32, pub apres: f32, pub interligne: f32, pub solidaire: bool, /// Espaces avant et après seulement aux bouts d'une suite de même style.
    pub groupe: bool, pub petites: bool, /// Entre les lettres, en centièmes de cadratin.
    pub ecart: f32, pub couleur: Option<[u8; 3]> }
/// Un interligne simple vaut 1,15 fois le corps, comme dans un traitement de texte.
pub const SIMPLE: f32 = 1.15;
pub const STYLES: [(&str, &str); 24] = [("legende", "Légende"), ("corps", "Corps"), ("titre", "Titre interne"), ("soustitre", "Sous-titre interne"), ("citation", "Citation"), ("epigraphe", "Épigraphe"), ("vers", "Vers"), ("centre", "Centré"), ("code", "Code"), ("separateur", "Séparateur"), ("metadonnee", "Métadonnées"), ("synopsis", "Synopsis"), ("notes", "Notes de document"), ("appel", "Note"),
    ("pt-titre", "Page de titre"),
    ("pt-soustitre", "Page de titre, sous-titre"),
    ("pt-serie", "Page de titre, série"),
    ("pt-tome", "Page de titre, tome"),
    ("pt-auteur", "Page de titre, auteur"),
    ("pt-auteur-haut", "Page de titre, auteur en tête"),
    ("pt-bas", "Page de titre, bas"),
    ("pt-haut", "Page de titre, coordonnées"),
    ("pt-compte", "Page de titre, longueur"),
    ("table", "Table des matières")];
/// Styles de paragraphe de Catulla, ceux qu'un texte peut porter sans réglage du projet.
pub const PARAGRAPHES: [&str; 8] = ["corps", "titre", "soustitre", "citation", "epigraphe", "vers", "centre", "code"];
/// Un identifiant du projet devient permanent : ils sont peu nombreux, et les rendus comparent des `&'static str`.
fn permanent(s: &str) -> &'static str {
    static L: OnceLock<Mutex<HashSet<&'static str>>> = OnceLock::new();
    let mut l = L.get_or_init(Default::default).lock().unwrap();
    if let Some(x) = l.get(s) { return x }
    let x: &'static str = Box::leak(s.to_string().into_boxed_str());
    l.insert(x);
    x
}
fn id_perso(s: &str) -> bool {
    s.len() > 2 && s
        .len() <= 40 && s
        .starts_with("s-") && s
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}
/// La feuille de styles du livre : réglages du projet, puis ceux du format. Un style du projet suit celui dont il part. Le corps suit toujours le format.
pub fn feuille(projet: Option<&Value>, f: &Format) -> Vec<StyleLivre> {
    let vide = vec![];
    let l = projet.and_then(Value::as_array).unwrap_or(&vide);
    let allure = |v: &Value| serde_json::from_value::<Allure>(v["allure"].clone()).unwrap_or_default().corriger();
    let du_format = |cle: &str| f.styles.get(cle).cloned().unwrap_or_default();
    let mut v: Vec<StyleLivre> = PARAGRAPHES.iter().filter(|b| **b != "corps").filter_map(|b| {
        let a = l.iter().find(|x| x["id"] == **b).map(allure).unwrap_or_default().puis(&du_format(b));
        (a != Allure::default()).then(|| StyleLivre { id: b, nom: String::new(), base: b, caractere: false, allure: a })
    }).collect();
    for x in l {
        let (Some(id), Some(nom)) = (x["id"].as_str().filter(|i| id_perso(i)), x["nom"].as_str()
                .map(str::trim)
                .filter(|n| !n.is_empty())) else { continue };
        if v.iter().any(|s| s.id == id) { continue }
        let caractere = x["caractere"] == true;
        let base = PARAGRAPHES.iter().find(|b| x["base"] == **b).copied().unwrap_or("corps");
        let origine = if caractere {
            Allure::default()
        } else {
            v.iter().find(|s| s.id == base).map(|s| s.allure.clone()).unwrap_or_default()
        };
        v.push(StyleLivre {
            id: permanent(id),
            nom: nom.into(),
            base,
            caractere,
            allure: origine.puis(&allure(x)).puis(&du_format(&nom.to_lowercase()))
        });
    } v
}
pub fn style_du_livre<'a>(f: &'a Format, id: &str) -> Option<&'a StyleLivre> { f.feuille.iter().find(|s| s.id == id) }
/// Style de Catulla dont part un style, pour les sorties qui ne connaissent que ceux-là.
pub fn origine(f: &Format, id: &'static str) -> &'static str { style_du_livre(f, id).map_or(id, |s| s.base) }
/// Tous les styles à décrire dans un fichier : ceux de Catulla, puis ceux du projet.
pub fn tous(f: &Format) -> Vec<&'static str> {
    STYLES.iter()
        .map(|x| x.0)
        .chain(f.feuille.iter().filter(|s| !s.caractere && !PARAGRAPHES.contains(&s.id)).map(|s| s.id))
        .collect()
}
fn retoucher(a: Aspect, r: &Allure, f: &Format) -> Aspect {
    let taille = r.taille.map_or(a.taille, |t| f.texte.corps * t / 100.0);
    let em = |v: Option<f32>,
    d: f32| v.map_or(d, |v| v * taille * 25.4 / 72.0);
    let li = |v: Option<f32>,
    d: f32| v.map_or(d, |v| v * ligne(f));
    Aspect { police: match r.police.as_deref() {
        Some("fixe") => Police::Fixe,
        Some("titres") => Police::Titres,
        Some("texte") => Police::Texte,
        _ => a.police
    }, taille, gras: r.gras.unwrap_or(a.gras), italique: r.italique.unwrap_or(a.italique), aligne: r.aligne.unwrap_or(a.aligne),
        alinea: em(r.alinea, a.alinea),
        gauche: em(r.gauche, a.gauche),
        droite: em(r.droite, a.droite),
        avant: li(r.avant, a.avant),
        apres: li(r.apres, a.apres),
        groupe: a.groupe || r.avant.is_some() || r.apres.is_some(),
        ..a }
}
pub fn para(f: &Format, style: &str, m: Option<&MiseEnPage>) -> Aspect {
    match style_du_livre(f, style) {
        Some(s) => retoucher(d_origine(f, s.base, m), &s.allure, f),
        None => d_origine(f, style, m)
    }
}
/// Hauteur d'une ligne de texte courant en points, quand un pourcentage tromperait : Word et LibreOffice le prennent sur la hauteur propre à la police, 18 % de trop en Noto Serif. Rien pour une police de hauteur ordinaire : un manuscrit garde son « interligne double ».
pub fn plancher(a: &Aspect, f: &Format) -> Option<f32> {
    let propre = super::polices::hauteur(f)?;
    (a.police == Police::Texte && a.interligne > 1.0 && (propre - SIMPLE).abs() > 0.03)
        .then_some(a.taille * a.interligne * SIMPLE)
}
pub fn ligne(f: &Format) -> f32 { f.texte.corps * f.texte.interligne * SIMPLE }
fn base(f: &Format) -> Aspect {
    let t = &f.texte;
    Aspect {
        police: Police::Texte,
        taille: t.corps,
        gras: false,
        italique: false,
        aligne: if t.justifie { Aligne::Justifie } else { Aligne::Gauche },
        alinea: 0.0,
        gauche: 0.0,
        droite: 0.0,
        avant: 0.0,
        apres: 0.0,
        interligne: t.interligne,
        solidaire: false,
        groupe: true,
        petites: false,
        ecart: 0.0,
        couleur: None
    }
}
fn d_origine(f: &Format, style: &str, m: Option<&MiseEnPage>) -> Aspect {
    let b = base(f);
    let (c, l, h) = (f.texte.corps, ligne(f), (f.page.hauteur - f.page.haut - f.page.bas) * 72.0 / 25.4);
    let demi = l * 0.5;
    let marge = (f.texte.alinea + 5.0).max(10.0).min(f.page.largeur * 0.12);
    let non = |a: Aspect| Aspect { aligne: Aligne::Centre, ..a };
    match style {
        "titre" => Aspect {
            police: Police::Titres,
            gras: true,
            taille: c * 1.15,
            aligne: Aligne::Gauche,
            avant: l,
            apres: demi,
            solidaire: true,
            ..b
        },
        "soustitre" => Aspect {
            police: Police::Titres,
            gras: true,
            italique: true,
            aligne: Aligne::Gauche,
            avant: l,
            apres: demi,
            solidaire: true,
            ..b
        },
        "citation" => Aspect { gauche: marge, droite: marge, avant: demi, apres: demi, ..b },
        "epigraphe" => Aspect {
            italique: true,
            aligne: Aligne::Droite,
            gauche: marge * 3.0,
            avant: demi,
            apres: l,
            ..b
        },
        "vers" => Aspect { gauche: marge, aligne: Aligne::Gauche, avant: demi, apres: demi, ..b },
        "centre" => non(b), "separateur" => Aspect { avant: demi, apres: demi, solidaire: true, ..non(b) },
        "legende" => {
            let x = &f.illustrations;
            Aspect {
                taille: c * x.taille / 100.0,
                gras: x.gras,
                italique: x.italique,
                aligne: x.aligne,
                interligne: f.texte.interligne.min(1.25),
                avant: l * 0.35,
                apres: l * x.espace,
                groupe: false,
                ..b
            }
        }
        "code" => Aspect {
            police: Police::Fixe,
            taille: c * 0.85,
            aligne: Aligne::Gauche,
            interligne: 1.0,
            avant: demi,
            apres: demi,
            ..b
        },
        "metadonnee" => Aspect { taille: c * 0.85, aligne: Aligne::Gauche, interligne: 1.0, ..b },
        "synopsis" => Aspect { apres: f.texte.apres, groupe: false, ..b },
        "notes" => Aspect { taille: c * 0.9, gauche: marge, ..b },
        "appel" => Aspect { taille: (c * 0.83).max(7.0), interligne: 1.0, apres: 2.0, groupe: false, ..b },
        "table" => Aspect { aligne: Aligne::Gauche, apres: 2.0, groupe: false, ..b },
        "pt-titre" if f.page_de_titre == PageTitre::Soumission => Aspect { avant: h * 0.32, ..non(b) },
        "pt-titre" => Aspect {
            police: Police::Titres,
            gras: f.page_de_titre == PageTitre::Manuscrit,
            taille: c * 1.9,
            avant: h * 0.24,
            apres: demi,
            interligne: 1.0,
            ..non(b)
        },
        "pt-soustitre" => Aspect { italique: true, taille: c * 1.2, interligne: 1.0, apres: demi, ..non(b) },
        "pt-serie" => Aspect { italique: true, taille: c * 1.2, avant: l, interligne: 1.0, ..non(b) },
        "pt-tome" => Aspect { avant: demi * 0.5, interligne: 1.0, apres: demi, ..non(b) },
        "pt-auteur" => Aspect {
            taille: if f.page_de_titre == PageTitre::Soumission { c } else { c * 1.2 },
            avant: l,
            interligne: 1.0,
            ..non(b)
        },
        "pt-auteur-haut" => Aspect { taille: c * 1.25, avant: h * 0.05, interligne: 1.0, ..non(b) },
        "pt-bas" => Aspect { avant: h * 0.24, interligne: 1.15, ..non(b) },
        "pt-haut" => Aspect { aligne: Aligne::Gauche, interligne: 1.0, ..b },
        "pt-compte" => Aspect { aligne: Aligne::Droite, interligne: 1.0, ..b },
        _ => {
            let k = m.map(|m| m.corps.clone()).unwrap_or_default();
            Aspect {
                taille: if k.taille > 0.0 { k.taille } else { c },
                gras: k.gras,
                italique: k.italique,
                gauche: k.retrait,
                droite: k.retrait,
                aligne: k.aligne.unwrap_or(b.aligne),
                alinea: f.texte.alinea,
                apres: f.texte.apres,
                groupe: false,
                ..b
            }
        }
    }
}
pub fn titre(f: &Format, m: &MiseEnPage) -> Aspect {
    let a = &m.aspect;
    Aspect {
        police: Police::Titres,
        taille: a.taille,
        gras: a.gras,
        italique: a.italique,
        aligne: a.aligne,
        avant: a.avant,
        apres: a.apres,
        interligne: 1.0f32.max(f.texte.interligne.min(1.25)),
        solidaire: true,
        groupe: false,
        petites: m.casse == Casse::PetitesCapitales,
        ..base(f)
    }
}
/// Les réglages d'une ligne de l'ouverture : les siens, sinon ceux du titre entier.
pub fn element(m: &MiseEnPage, r: Role) -> Element {
    match r { Role::Numero => &m.numero, Role::Titre => &m.intitule, Role::Suite => &m.suite }.clone()
        .unwrap_or_else(|| Element::depuis(&m.aspect, m.casse))
}
pub fn police_nommee(p: &str, sinon: Police) -> Police {
    if p.trim().is_empty() { sinon } else { Police::Nommee(permanent(&p.trim().chars().take(80).collect::<String>())) }
}
pub fn ligne_titre(f: &Format, m: &MiseEnPage, r: Role) -> Aspect {
    let e = element(m, r);
    Aspect {
        police: police_nommee(&e.police, Police::Titres),
        taille: e.taille,
        gras: e.gras,
        italique: e.italique,
        aligne: e.aligne,
        avant: 0.0,
        apres: e.apres,
        petites: e.casse == Casse::PetitesCapitales,
        ecart: e.ecart,
        couleur: parure::rvb(&e.couleur),
        ..titre(f, m)
    }
}
/// Un morceau de l'ouverture, de haut en bas. `apres` : le blanc qui le sépare du suivant, en points ; zéro pour le dernier.
#[derive(Clone, Debug)]
pub enum Piece<'a> {
    Ligne { role: Role, t: &'a str, a: Aspect },
    Dessin { d: Dessin, aligne: Aligne, couleur: Option<[u8; 3]>, apres: f32 },
    /// Longueur en points.
    Filet { longueur: f32, epaisseur: f32, aligne: Aligne, couleur: Option<[u8; 3]>, apres: f32 }
}
impl Piece<'_> {
    pub fn aligne(&self) -> Aligne {
        match self {
            Piece::Ligne { a, .. } => a.aligne,
            Piece::Dessin { aligne, .. } | Piece::Filet { aligne, .. } => *aligne
        }
    }
    pub fn apres(&self) -> f32 {
        match self {
            Piece::Ligne { a, .. } => a.apres,
            Piece::Dessin { apres, .. } | Piece::Filet { apres, .. } => *apres
        }
    }
    fn regler(&mut self, v: f32) {
        match self {
            Piece::Ligne { a, .. } => a.apres = v,
            Piece::Dessin { apres, .. } | Piece::Filet { apres, .. } => *apres = v
        }
    }
}
/// Largeur d'une ligne de texte, en points.
pub fn justification(f: &Format) -> f32 {
    ((f.page.largeur - f.page.interieur - f.page.exterieur) * 72.0 / 25.4).max(60.0)
}
/// Hauteur du texte d'une page, en points.
pub fn hauteur(f: &Format) -> f32 { ((f.page.hauteur - f.page.haut - f.page.bas) * 72.0 / 25.4).max(60.0) }
/// Largeur et hauteur d'une image imprimée, en points : sa part de la ligne, sans dépasser ce qu'une page peut tenir avec sa légende.
pub fn image(f: &Format, x: &Figure) -> (f32, f32) {
    let large = justification(f);
    let a = para(f, "legende", None);
    let signes = super::livre::brut(&x.legende, false).chars().count() as f32;
    // Une légende est courte : son nombre de lignes s'estime.
    let legende = if signes == 0.0 {
        0.0
    } else {
        a.avant + (signes * a.taille * 0.5 / large).ceil() * a.taille * a.interligne * SIMPLE
    };
    let haut = (hauteur(f) * if x.taille == Taille::Page { 0.98 } else { 0.8 } - legende).max(30.0);
    let l = (large * x.taille.part()).min(haut * x.l / x.h);
    (l, l * x.h / x.l)
}
/// Points d'image par pouce de papier.
pub fn nettete(f: &Format, x: &Figure) -> f32 { x.l / (image(f, x).0 / 72.0) }
/// L'ouverture entière, dans l'ordre où elle se lit. Les rendus la posent telle quelle : ils n'ont rien à décider.
pub fn ouverture<'a>(f: &Format, m: &MiseEnPage, t: &'a Titre) -> Vec<Piece<'a>> {
    let large = justification(f);
    let mut v: Vec<Piece> = t.lignes.iter()
        .map(|l| Piece::Ligne { role: l.role, t: &l.t, a: ligne_titre(f, m, l.role) })
        .collect();
    let apres = |v: &[Piece],
    r: Role| v.iter().rposition(|p| matches!(p, Piece::Ligne { role, .. } if *role == r)).map(|i| i + 1);
    if let Some(o) = &m.ornement {
        if let Some(d) = parure::dessin(&o.dessin, &f.images, f.texte.corps * 1.25, o.taille, large) {
            let i = match o.place {
                PlaceOrnement::Haut => 0,
                PlaceOrnement::Numero => apres(&v, Role::Numero).unwrap_or(0),
                PlaceOrnement::Titre => apres(&v, Role::Titre).or(apres(&v, Role::Numero)).unwrap_or(0)
            };
            v.insert(i, Piece::Dessin { d, aligne: o.aligne, couleur: parure::rvb(&o.couleur), apres: o.apres })
        }
    }
    let aligne = element(
        m,
        if t.lignes.iter().any(|l| l.role == Role::Titre) { Role::Titre } else { Role::Numero }
    ).aligne;
    let filet = |x: &Filet, apres: f32| Piece::Filet {
        longueur: large * x.longueur / 100.0,
        epaisseur: x.epaisseur,
        aligne,
        couleur: parure::rvb(&x.couleur),
        apres
    };
    if let Some(x) = &m.filet_haut { v.insert(0, filet(x, x.espace)) }
    if let Some(x) = &m.filet_bas {
        if let Some(p) = v.last_mut() { p.regler(x.espace.max(p.apres())) }
        v.push(filet(x, 0.0))
    }
    if let Some(p) = v.last_mut() { p.regler(0.0) }
    v
}
/// Les morceaux qui tiennent dans un même paragraphe de traitement de texte : même alignement, et jamais un trait. Puis le rang de celui qui porte le titre.
pub fn paragraphes<'a>(f: &Format, m: &MiseEnPage, t: &'a Titre) -> (Vec<Vec<Piece<'a>>>, Option<usize>) {
    let mut v: Vec<Vec<Piece>> = vec![];
    for p in ouverture(f, m, t) {
        let trait_ = |p: &Piece| matches!(p, Piece::Filet { .. });
        match v.last_mut() {
            Some(g) if !trait_(&p) && !trait_(&g[0]) && g[0].aligne() == p.aligne() => g.push(p),
            _ => v.push(vec![p])
        }
    }
    let tient = |r: Option<Role>| v.iter().position(|g| g.iter().any(
        |p| matches!(p, Piece::Ligne { role, .. } if r.is_none_or(|r| *role == r))
    ));
    let i = tient(Some(Role::Titre)).or_else(|| tient(None));
    (v, i)
}
/// Corps d'une ligne vide qui occupe `h` points de haut, avec l'interligne de `a`.
pub fn corps_vide(h: f32, a: &Aspect) -> f32 { (h / SIMPLE / a.interligne.max(0.5)).max(1.0) }
/// Toutes les polices qu'un livre peut nommer.
pub fn toutes(f: &Format) -> Vec<Police> {
    let mut v = vec![Police::Texte, Police::Titres, Police::Fixe];
    for m in &f.mises_en_page {
        for r in [Role::Numero, Role::Titre, Role::Suite] { v.push(ligne_titre(f, m, r).police) }
    }
    for b in [true, false] { v.push(police_nommee(&f.entetes.bande(b).police, Police::Texte)) }
    v
}
/// Allure d'une bande, pour un traitement de texte.
pub fn bande(f: &Format, haut: bool) -> Aspect {
    let b = f.entetes.bande(haut);
    Aspect {
        police: police_nommee(&b.police, Police::Texte),
        taille: b.taille,
        gras: b.gras,
        italique: b.italique,
        petites: b.casse == Casse::PetitesCapitales,
        aligne: Aligne::Gauche,
        interligne: 1.0,
        groupe: false,
        ..base(f)
    }
}
/// Le dessin d'un séparateur, à sa taille ; rien si le livre l'écrit avec des lettres.
pub fn dessin_coupure(f: &Format, nom: &str) -> Option<Dessin> {
    parure::dessin(nom, &f.images, f.texte.corps, f.coupure.taille, justification(f))
}
/// Allure d'un séparateur écrit, et blanc au-dessus et au-dessous de tout séparateur.
pub fn coupure(f: &Format) -> Aspect {
    let a = para(f, "separateur", None);
    let c = &f.coupure;
    let e = if c.espace == Coupure::default().espace { a.avant } else { c.espace * ligne(f) };
    Aspect { taille: a.taille * c.taille / 100.0, avant: e, apres: if e == a.avant { a.apres } else { e }, ..a }
}
/// Hauteur d'une ligne laissée blanche entre deux scènes.
pub fn vide(f: &Format) -> f32 { ligne(f) * f.coupure.espace * 2.0 }
/// Police demandée puis équivalents libres, du plus proche au plus général.
pub fn polices(f: &Format, p: Police) -> Vec<String> {
    let nom = match p {
        Police::Texte => f.texte.police.clone(),
        Police::Titres if !f.police_titres.trim().is_empty() => f.police_titres.clone(),
        Police::Titres => f.texte.police.clone(),
        Police::Fixe => "Courier New".into(),
        Police::Nommee(n) => n.into()
    };
    let bas = nom.to_lowercase();
    let fixe = ["courier", "mono", "typewriter", "consol"].iter().any(|x| bas.contains(x));
    let baton = ["arial", "helvet", "sans", "calibri", "verdana"].iter().any(|x| bas.contains(x));
    // Les mêmes rapprochements qu'à l'écran (`polices.ts`) : ces quatre polices libres sont livrées avec Catulla.
    let proche = [
        ("garamond", "EB Garamond"),
        ("sabon", "EB Garamond"),
        ("minion", "Crimson Pro"),
        ("palatino", "TeX Gyre Pagella"),
        ("antiqua", "TeX Gyre Pagella"),
        ("baskerv", "Baskervville"),
        ("noto serif", "TeX Gyre Pagella")
    ].iter().find(|(m, _)| bas.contains(m)).map(|(_, p)| *p);
    let suite: &[&str] = if fixe {
        &["Courier New", "Liberation Mono", "Courier Prime", "TeX Gyre Cursor", "DejaVu Sans Mono"]
    } else if baton {
        &["Arial", "Liberation Sans", "DejaVu Sans"]
    } else {
        &["Times New Roman", "Liberation Serif", "TeX Gyre Termes", "Tinos", "DejaVu Serif"]
    };
    let mut v = vec![nom];
    for s in proche.iter().chain(suite) { if !v[0].eq_ignore_ascii_case(s) { v.push(s.to_string()) } }
    v
}
