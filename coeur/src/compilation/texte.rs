//! Texte brut et Markdown.
use super::{format::PlaceNotes, livre::*};
use serde_json::{json, Value};
fn notes_de(b: &Bloc, v: &mut Vec<(usize, Vec<Span>)>) {
    if let Bloc::Para(q) = b { for s in &q.spans { if let Span::Note(n, t) = s { v.push((*n, t.clone())) } } }
}
fn plat(v: &[Span]) -> String {
    v.iter().map(|s| match s {
        Span::Texte { t, .. } => t.clone(),
        Span::Saut => "\n".into(),
        Span::Note(n, _) => format!("[{n}]"),
        Span::Commentaire(..) => String::new()
    }).collect()
}
pub fn texte(l: &Livre) -> String {
    let mut s = String::new();
    let mut notes = vec![];
    let vide = |s: &mut String,
    n: usize| { while s.ends_with('\n') { s.pop(); } if !s.is_empty() { s.push_str(&"\n".repeat(n + 1)) } };
    let deposer = |s: &mut String,
    notes: &mut Vec<(usize, Vec<Span>)>| {
        if notes.is_empty() { return }
        vide(s, 2);
        s.push_str("Notes\n");
        for (n, t) in notes.drain(..) { s.push_str(&format!("\n[{n}] {}", plat(&t))) }
    };
    for p in &l.parties {
        vide(&mut s, 3);
        for b in &p.blocs {
            notes_de(b, &mut notes);
            match b {
                Bloc::Titre(t) if t.lignes.is_empty() => {}
                Bloc::Titre(t) => { vide(&mut s, 2); for l in t.textes() { s += l; s.push('\n') } }
                Bloc::Para(Para { spans, style, tete, .. }) => {
                    vide(&mut s, if style.starts_with("pt-") && !*tete { 0 } else { 1 });
                    s += &plat(spans)
                }
                // Une image n'entre pas dans un texte : il en reste sa légende.
                Bloc::Image(x) if x.legende.is_empty() => {}
                Bloc::Image(x) => { vide(&mut s, 1); s += &plat(&x.legende) }
                Bloc::Separateur(t) => { vide(&mut s, 1); s += if t.texte().is_empty() { "\u{a0}" } else { t.texte() } }
                Bloc::Table => {
                    vide(&mut s, 2);
                    s += &l.format.table.titre;
                    s.push('\n');
                    for t in l.titres() {
                        s += &format!("\n{}{}", "    ".repeat(t.niveau.saturating_sub(1) as usize), t.ligne())
                    }
                }
            }
        }
        if l.notes == PlaceNotes::Chapitre { deposer(&mut s, &mut notes) }
    }
    deposer(&mut s, &mut notes); vide(&mut s, 0); s.replace("\n\u{a0}\n", "\n\n")
}
/// Suite de l'éditeur, pour réemployer l'écriture Markdown de l'export.
fn json(v: &[Span]) -> Vec<Value> {
    v.iter()
        .filter(|s| !matches!(s, Span::Commentaire(..)))
        .map(|s| match s { Span::Saut | Span::Commentaire(..) => json!({"type": "saut_ligne"}), Span::Note(_, n) => json!({
            "type": "note",
            "content": json(n)
        }),
            Span::Texte {
                t,
                m,
                lien,
                ..
            } => {
                let mut k: Vec<Value> = MARQUES.iter().filter(|x| m & x.1 != 0).map(|x| json!({"type": x.0})).collect();
                if let Some(h) = lien { k.push(json!({"type": "lien", "attrs": {"href": h}})) }
                json!({"type": "text", "text": t, "marks": k})
        } }).collect()
}
pub fn markdown(l: &Livre) -> String {
    use crate::echange::markdown::{blocs, proteger};
    let mut v: Vec<String> = vec![];
    let mut notes = vec![];
    let mut deposees = 0;
    let q = |s: &str| serde_json::to_string(s).unwrap();
    let mut y = format!("---\ntitle: {}\n", q(&l.meta.titre));
    if !l.meta.sous_titre.is_empty() { y += &format!("subtitle: {}\n", q(&l.meta.sous_titre)) }
    if !l.meta.auteur.is_empty() { y += &format!("author: {}\n", q(&l.meta.auteur)) }
    if !l.meta.serie.is_empty() { y += &format!("belongs-to-collection: {}\n", q(&l.meta.serie)) }
    if !l.meta.tome.is_empty() { y += &format!("group-position: {}\n", l.meta.tome) }
    y += &format!("lang: {}\n---", l.meta.langue);
    v.push(y);
    for p in &l.parties {
        for b in &p.blocs { match b {
            Bloc::Titre(t) if t.lignes.is_empty() => {}
            Bloc::Titre(t) if t.niveau == 0 => v.push(format!("**{}**", proteger(&t.ligne()))),
            Bloc::Titre(t) => v.push(format!("{} {}", "#".repeat(t.niveau as usize), proteger(&t.ligne()))),
            Bloc::Para(Para { style: "pt-titre", spans, .. }) => v.push(
                format!("**{}**", proteger(&brut(spans, false)))
            ),
            Bloc::Para(Para { style, spans, .. }) => {
                let style = &super::aspect::origine(&l.format, style);
                let x = blocs(
                    &[json!({"type": "paragraphe", "attrs": {"style": style}, "content": json(spans)})],
                    &mut notes
                );
                if x.is_empty() { continue }
                if ["citation", "epigraphe", "vers"].contains(style) && v.last().is_some_and(|d| d.starts_with("> ")) {
                    v.last_mut().unwrap().push_str(&format!("\n>\n{x}"))
                } else {
                    v.push(x)
                }
            }
            Bloc::Image(x) => {
                let x = blocs(
                    &[json!({"type": "paragraphe", "attrs": {"style": "centre"}, "content": json(&x.legende)})],
                    &mut notes
                );
                if !x.is_empty() { v.push(x) }
            }
            // Toute coupure de scène devient une ligne de séparation : une ligne blanche ne se verrait pas.
            Bloc::Separateur(_) => v.push("* * *".into()),
            Bloc::Table => {
                v.push(format!("**{}**", proteger(&l.format.table.titre)));
                v.push(l.titres().map(|t| format!(
                    "{}- {}",
                    "  ".repeat(t.niveau.saturating_sub(1) as usize),
                    proteger(&t.ligne())
                )).collect::<Vec<_>>().join("\n"))
            }
        } }
        if l.notes == PlaceNotes::Chapitre {
            for (i, n) in notes.iter().enumerate().skip(deposees) {
                v.push(format!("[^{}]: {}", i + 1, n.replace("\\\n", " ")))
            }
            deposees = notes.len()
        }
    }
    for (i, n) in notes.iter().enumerate().skip(deposees) {
        v.push(format!("[^{}]: {}", i + 1, n.replace("\\\n", " ")))
    }
    v.join("\n\n") + "\n"
}
