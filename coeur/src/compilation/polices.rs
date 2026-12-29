//! Les polices de l'ordinateur, vues par la compilation : leurs mesures, et les fichiers à mettre dans un livre numérique.
use super::{aspect::{self, Police}, format::Format, livre::*, pdf};
use base64::{engine::general_purpose::STANDARD, Engine};
use typst::text::{Font, FontStretch, FontStyle, FontVariant, FontWeight};

/// Un fichier de police qui voyage avec le livre.
pub struct Incluse {
    pub famille: String,
    pub gras: bool,
    pub italique: bool,
    pub fichier: String,
    pub ext: &'static str,
    pub octets: Vec<u8>
}
impl Incluse {
    pub fn regle(&self, ou: &str) -> String {
        format!(
            "@font-face{{font-family:'{}';font-weight:{};font-style:{};src:url({ou})}}\n",
            self.famille.replace(['\'', '"', '\\', '<', ';', '{', '}'], ""),
            if self.gras { "bold" } else { "normal" },
            if self.italique { "italic" } else { "normal" }
        )
    }
    /// La police elle-même, écrite dans la feuille de style.
    pub fn en_ligne(&self) -> String { format!("data:font/{};base64,{}", self.ext, STANDARD.encode(&self.octets)) }
}
fn chercher(nom: &str, gras: bool, italique: bool) -> Option<Font> {
    let v = FontVariant {
        style: if italique { FontStyle::Italic } else { FontStyle::Normal },
        weight: if gras { FontWeight::BOLD } else { FontWeight::REGULAR },
        stretch: FontStretch::NORMAL
    };
    pdf::police(&nom.to_lowercase(), v)
}
/// Celle qui servira vraiment : la première présente sur l'ordinateur.
pub fn presente(f: &Format, p: Police) -> Option<(String, Font)> {
    aspect::polices(f, p).into_iter().find_map(|n| chercher(&n, false, false).map(|x| (n, x)))
}
/// Hauteur des capitales, et milieu entre jambages et hampes, en cadratins : de quoi caler une lettrine.
pub fn mesures(f: &Format) -> (f32, f32) {
    let Some((_, p)) = presente(f, Police::Texte) else { return (0.66, 0.34) };
    let t = p.ttf();
    let u = t.units_per_em() as f32;
    let cap = t.capital_height().filter(|c| *c > 0).map_or(0.66, |c| c as f32 / u);
    // Les liseuses mesurent une ligne avec les hauteurs « hhea ».
    (cap.clamp(0.4, 0.9), ((t.ascender() as f32 + t.descender() as f32) / 2.0 / u).clamp(0.1, 0.6))
}
/// Hauteur d'une ligne telle que la police la demande, en cadratins.
pub fn hauteur(f: &Format) -> Option<f32> {
    let (_, p) = presente(f, Police::Texte)?;
    let t = p.ttf();
    Some((t.ascender() as f32 - t.descender() as f32 + t.line_gap() as f32) / t.units_per_em() as f32)
}
/// Une police dont l'auteur interdit l'inclusion ne part pas dans un livre.
fn permise(p: &Font) -> bool {
    use ttf_parser_024::Permissions::*;
    !matches!(p.ttf().permissions(), Some(Restricted | PreviewAndPrint))
}
/// Les polices du livre, seulement dans les graisses dont il se sert. Puis le nom de celles qui restent dehors.
pub fn incluses(l: &Livre) -> (Vec<Incluse>, Vec<String>) {
    let f = &l.format;
    let mut veut: Vec<(Police, bool, bool)> = vec![(Police::Texte, false, false)];
    let mut noter = |p: Police,
    g: bool,
    i: bool| if p != Police::Fixe && !veut.contains(&(p, g, i)) { veut.push((p, g, i)) };
    fn accents(v: &[Span], m: &mut u16) {
        for s in v {
            match s {
                Span::Texte { m: x, .. } => *m |= 1 << (x & (GRAS | ITALIQUE)), Span::Note(_, n) => accents(n, m), _ => {}
            }
        }
    }
    for b in l.parties.iter().flat_map(|p| &p.blocs) {
        match b {
            Bloc::Titre(t) => if let Some(m) = l.mep(t.mep) {
                for x in &t.lignes { let a = aspect::ligne_titre(f, m, x.role); noter(a.police, a.gras, a.italique) }
            },
            Bloc::Para(q) => {
                let a = aspect::para(f, q.style, l.mep(q.mep));
                let mut m = 0;
                accents(&q.spans, &mut m);
                for k in 0..4 {
                    if m & 1 << k != 0 { noter(a.police, a.gras || k & GRAS != 0, a.italique || k & ITALIQUE != 0) }
                }
            }
            Bloc::Image(q) if !q.legende.is_empty() => {
                let a = aspect::para(f, "legende", None);
                let mut m = 0;
                accents(&q.legende, &mut m);
                for k in 0..4 {
                    if m & 1 << k != 0 { noter(a.police, a.gras || k & GRAS != 0, a.italique || k & ITALIQUE != 0) }
                }
            }
            _ => {}
        }
    }
    let (mut v, mut dehors): (Vec<Incluse>, Vec<String>) = (vec![], vec![]);
    for (p, gras, italique) in veut {
        let Some((famille, _)) = presente(f, p) else { continue };
        let Some(x) = chercher(&famille, gras, italique) else { continue };
        if v.iter().any(|y| y.famille == famille && y.gras == gras && y.italique == italique) { continue }
        // Une graisse qui manque n'est pas une autre graisse sous un faux nom : la liseuse la fera elle-même.
        let i = &x.info().variant;
        if (i.weight >= FontWeight::SEMIBOLD) != gras || (i.style != FontStyle::Normal) != italique { continue }
        let o = x.data().as_slice();
        let ext = match o.get(..4) { Some(b"OTTO") => "otf", Some([0, 1, 0, 0] | b"true") => "ttf", _ => "" };
        if ext.is_empty() || !permise(&x) || o.len() > 8_000_000 {
            if !dehors.contains(&famille) { dehors.push(famille) }
            continue
        }
        let nom: String = famille.to_lowercase()
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
            .collect();
        v.push(Incluse {
            fichier: format!(
                "{nom}{}{}.{ext}",
                if gras { "-gras" } else { "" },
                if italique { "-italique" } else { "" }
            ),
            famille,
            gras,
            italique,
            ext,
            octets: o.to_vec()
        })
    }
    // La police demandée n'est pas là : une autre a pris sa place, et l'utilisateur doit le savoir.
    (v, dehors)
}
