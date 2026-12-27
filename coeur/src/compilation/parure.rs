//! Ce qui se dessine dans un livre : les ornements de Catulla, les images choisies par l'utilisateur, et leurs couleurs. Un format peut venir d'ailleurs : rien n'y est cru sur parole.
use crate::erreur::{err, Res};
use base64::{engine::general_purpose::STANDARD, Engine};
use std::path::Path;

/// Nom, largeur et hauteur du dessin, tracé. Les nôtres : aucun n'est repris d'un autre logiciel ni d'une police.
pub const DESSINS: [(&str, f32, f32, &str); 3] = [
    (
        "fleuron",
        108.0,
        24.0,
        r#"<path d="M54 4c4 4 4 12 0 16c-4-4-4-12 0-16z" fill="COULEUR" stroke="none"/><path d="M46 12C38 3 29 5 28 11c-.5 4 4 5.5 6 3M62 12c8-9 17-7 18-1c.5 4-4 5.5-6 3M46 12c-7 6-22 6-42 0M62 12c7 6 22 6 42 0" fill="none" stroke="COULEUR" stroke-width="1.5" stroke-linecap="round"/>"#
    ),
    (
        "losange",
        90.0,
        12.0,
        r#"<path d="M2 6h36M52 6h36" fill="none" stroke="COULEUR" stroke-width="1"/><path d="M45 1.2L49.8 6 45 10.8 40.2 6z" fill="COULEUR"/>"#
    ),
    (
        "vague",
        80.0,
        12.0,
        r#"<path d="M4 6c6-6 12-6 18 0s12 6 18 0 12-6 18 0 12 6 18 0" fill="none" stroke="COULEUR" stroke-width="1.5" stroke-linecap="round"/>"#
    )
];
/// Unités du dessin pour un cadratin : la même proportion partout.
const CADRATIN: f32 = 20.0;
/// Poids d'une image dans un format, une fois écrite en texte.
const MAXIMUM: usize = 900_000;

pub fn image(d: &str) -> Option<&str> { d.strip_prefix("image:") }
pub fn cle_sure(k: &str) -> bool {
    (1..=40).contains(&k.len()) && k.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}
pub fn connu(d: &str, images: &[String]) -> bool {
    DESSINS.iter().any(|x| x.0 == d) || image(d).is_some_and(|k| images.iter().any(|i| i == k))
}
pub fn couleur_sure(c: &mut String) {
    let bon = c.len() == 7 && c.starts_with('#') && c[1..].bytes().all(|b| b.is_ascii_hexdigit());
    if bon { c.make_ascii_lowercase() } else { c.clear() }
}
pub fn rvb(c: &str) -> Option<[u8; 3]> {
    if c.len() != 7 { return None }
    let n = u32::from_str_radix(c.strip_prefix('#')?, 16).ok()?;
    Some([(n >> 16) as u8, (n >> 8) as u8, n as u8])
}
pub fn hexa(c: [u8; 3]) -> String { format!("{:02x}{:02x}{:02x}", c[0], c[1], c[2]) }
/// Extension et octets d'une image de format. Tout ce qui n'est pas un PNG ou un JPEG en « data: » est refusé.
pub fn donnees(v: &str) -> Option<(&'static str, Vec<u8>)> {
    if v.len() > MAXIMUM { return None }
    let (ext, d) = v.strip_prefix("data:image/png;base64,")
        .map(|d| ("png", d))
        .or_else(|| v.strip_prefix("data:image/jpeg;base64,").map(|d| ("jpg", d)))?;
    let o = STANDARD.decode(d).ok()?;
    let bon = if ext == "png" { o.starts_with(b"\x89PNG\r\n\x1a\n") } else { o.starts_with(&[0xff, 0xd8, 0xff]) };
    bon.then_some((ext, o))
}
/// Une image choisie sur l'ordinateur devient une petite image à nous : relue, réduite, réécrite. Rien de son fichier ne passe tel quel.
pub fn reduire(chemin: &Path) -> Res<String> {
    use image::{codecs::jpeg::JpegEncoder, imageops::FilterType, ImageFormat, ImageReader};
    let refus = |_| crate::erreur::Erreur { code: "image_illisible", detail: String::new() };
    if std::fs::metadata(chemin)?.len() > 40_000_000 { return err("image_illisible", "taille") }
    let mut l = ImageReader::open(chemin)?.with_guessed_format()?;
    let mut limites = image::Limits::default();
    limites.max_image_width = Some(12_000);
    limites.max_image_height = Some(12_000);
    limites.max_alloc = Some(400 << 20);
    l.limits(limites);
    let i = l.decode().map_err(refus)?;
    for cote in [1200, 800, 500, 300] {
        let x = if i.width().max(i.height()) > cote { i.resize(cote, cote, FilterType::Lanczos3) } else { i.clone() };
        let mut o = std::io::Cursor::new(vec![]);
        let genre = if x.color().has_alpha() || x.width() * x.height() < 90_000 {
            x.write_to(&mut o, ImageFormat::Png).map_err(refus)?;
            "png"
        } else {
            x.to_rgb8().write_with_encoder(JpegEncoder::new_with_quality(&mut o, 88)).map_err(refus)?;
            "jpeg"
        };
        let v = format!("data:image/{genre};base64,{}", STANDARD.encode(o.into_inner()));
        if v.len() <= MAXIMUM { return Ok(v) }
    }
    err("image_illisible", "taille")
}
/// Largeur et hauteur d'un PNG ou d'un JPEG, lues dans son en-tête.
pub fn dimensions(o: &[u8]) -> Option<(f32, f32)> {
    let (l, h) = image::ImageReader::new(std::io::Cursor::new(o)).with_guessed_format().ok()?.into_dimensions().ok()?;
    (l > 0 && h > 0).then_some((l as f32, h as f32))
}
pub fn svg(trace: &str, l: f32, h: f32, couleur: &str, plus: &str) -> String {
    format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {l} {h}\"{plus}>{}</svg>",
        trace.replace("COULEUR", couleur)
    )
}
/// Nos dessins, tels que l'écran les montre : à la couleur et au corps du texte qui les entoure.
pub fn apercus() -> std::collections::BTreeMap<&'static str, String> {
    DESSINS.iter().map(|(n, l, h, t)| (*n, svg(t, *l, *h, "currentColor", &format!(
        " aria-hidden=\"true\" style=\"width:{:.2}em;height:{:.2}em\"",
        l / CADRATIN,
        h / CADRATIN
    )))).collect()
}
/// Un dessin prêt à poser, à la taille d'un corps donné : tout en points.
#[derive(Clone, Debug, PartialEq)]
pub enum Dessin {
    Trace { nom: &'static str, largeur: f32, hauteur: f32 },
    Image { cle: String, largeur: f32, hauteur: f32 }
}
impl Dessin {
    pub fn taille(&self) -> (f32, f32) {
        match self {
            Dessin::Trace { largeur, hauteur, .. } | Dessin::Image { largeur, hauteur, .. } => (*largeur, *hauteur)
        }
    }
    /// Le fichier SVG d'un de nos dessins.
    pub fn trace(&self, couleur: &str, plus: &str) -> Option<String> {
        let Dessin::Trace { nom, .. } = self else { return None };
        let x = DESSINS.iter().find(|x| x.0 == *nom)?;
        Some(svg(x.3, x.1, x.2, couleur, plus))
    }
    /// En image, pour les sorties qui ne connaissent pas les tracés : 600 points par pouce.
    pub fn png(&self, couleur: Option<[u8; 3]>) -> Option<Vec<u8>> {
        use resvg::{tiny_skia::{Pixmap, Transform}, usvg::{Options, Tree}};
        let s = self.trace(&format!("#{}", hexa(couleur.unwrap_or([0; 3]))), "")?;
        let a = Tree::from_str(&s, &Options::default()).ok()?;
        let (l, h) = self.taille();
        let e = (600.0 / 72.0 * l / a.size().width()).min(4000.0 / a.size().width());
        let mut p = Pixmap::new((a.size().width() * e).ceil() as u32, (a.size().height() * e).ceil() as u32)?;
        let _ = h;
        resvg::render(&a, Transform::from_scale(e, e), &mut p.as_mut());
        p.encode_png().ok()
    }
}
/// Le dessin nommé par un format, pour un corps de texte et une taille en pour cent. `large` : la ligne, que rien ne dépasse.
pub fn dessin(
    d: &str,
    images: &std::collections::BTreeMap<String, String>,
    corps: f32,
    taille: f32,
    large: f32
) -> Option<Dessin> {
    let k = taille / 100.0;
    if let Some(cle) = image(d) {
        let (_, o) = donnees(images.get(cle)?)?;
        let (l, h) = dimensions(&o)?;
        // Une image prend trois lignes de haut, comme un ornement ; elle ne sort jamais de la page.
        let haut = corps * 3.0 * k;
        let r = (large / (l * haut / h)).min(1.0);
        return Some(Dessin::Image { cle: cle.into(), largeur: l * haut / h * r, hauteur: haut * r })
    }
    let x = DESSINS.iter().find(|x| x.0 == d)?;
    let r = (corps * k / CADRATIN).min(large / x.1);
    Some(Dessin::Trace { nom: x.0, largeur: x.1 * r, hauteur: x.2 * r })
}
