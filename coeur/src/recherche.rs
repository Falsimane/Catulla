//! Chercher dans le projet : par mots, par mots-clés, et les endroits où le manuscrit parle d'une fiche.
use crate::{erreur::Res, index::{contient_mots, lisser, termes, Options, Trouvaille}, modele::*, projet::Projet};
use serde::Serialize;
use serde_json::Value;
use std::collections::{BTreeMap, HashMap, HashSet};
use uuid::Uuid;
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Citation { pub id: Uuid, pub n: usize, pub liens: usize, pub extrait: String }
/// Document qui mène à un autre : par des liens dans son texte ou ses notes, ou par un signet.
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Renvoi { pub id: Uuid, pub liens: usize, pub signet: bool }
impl Projet {
    /// Tout ce qui mène à ce document, dans l'ordre du classeur, corbeille exclue.
    pub fn renvois(&self, id: Uuid) -> Vec<Renvoi> {
        let vise = format!("catulla:{id}"); let cible = id.to_string();
        let mut ids = vec![];
        let corbeille = self.manifeste.racines.corbeille;
        self.manifeste.arbre.iter().filter(|n| n.id != corbeille).for_each(|n| n.ids(&mut ids));
        ids.into_iter().filter(|i| *i != id).filter_map(|i| {
            let d = self.docs.get(&i)?;
            let l = d.contenu.iter().chain(&d.notes).map(|b| liens(b, &vise)).sum();
            let signet = d.signets.iter().any(|s| s["genre"] == "doc" && s["cible"] == *cible);
            (l > 0 || signet).then_some(Renvoi { id: i, liens: l, signet })
        }).collect()
    }
    /// Cherche dans les champs choisis ; les mots-clés sont lus par leur nom, ancêtres compris.
    pub fn chercher(&self, q: &str, o: &Options) -> Res<Vec<Trouvaille>> {
        let tous = o.portees.is_empty(); let dans = |c: &str| tous || o.portees.iter().any(|p| p == c);
        let colonnes: Vec<&str> = ["titre", "texte", "synopsis", "notes"].into_iter().filter(|c| dans(c)).collect();
        let mut v = if colonnes.is_empty() {
            vec![]
        } else {
            self.index.chercher(
                q,
                if colonnes.len() == 4 { &[] } else { &colonnes },
                if o.tout { 1_000_000 } else { 2000 }
            )?
        };
        let t: Vec<String> = termes(q).into_iter().map(|x| x.0.to_lowercase()).collect();
        if o.accents {
            v.retain(|x| self.docs.get(&x.id).is_some_and(|d| {
                let mut s = String::new();
                for c in &colonnes {
                    s += &match *c {
                        "titre" => d.titre.clone(),
                        "texte" => d.texte(),
                        "synopsis" => d.synopsis.clone(),
                        _ => texte_blocs(&d.notes)
                    };
                    s.push('\n')
                }
                let s = lisser(&s).to_lowercase(); t.iter().all(|m| s.contains(&lisser(m))) }));
        }
        if dans("motsCles") && !t.is_empty() {
            let deja: HashSet<Uuid> = v.iter().map(|x| x.id).collect(); let noms = self.noms_mots_cles();
            for d in self.docs.values().filter(|d| !d.mots_cles.is_empty() && !deja.contains(&d.id)) {
                let l: Vec<&str> = d.mots_cles.iter()
                    .flat_map(|m| noms.get(m).into_iter().flatten().map(String::as_str))
                    .collect();
                if contient_mots(&l.join(" "), &t, o.accents) {
                    v.push(Trouvaille { id: d.id, extrait: format!("\u{1}#\u{2} {}", l.join(", ")) })
                }
            }
        }
        if o.manuscrit {
            let mut ids = vec![]; let m = self.manifeste.racines.manuscrit;
            if let Some(n) = self.manifeste.arbre.iter().find(|n| n.id == m) { n.ids(&mut ids) }
            let s: HashSet<Uuid> = ids.into_iter().collect(); v.retain(|x| s.contains(&x.id));
        }
        if !o.tout { v.truncate(500) } Ok(v)
    }
    /// Dans combien de textes du manuscrit paraît chacune de ces fiches. Chaque texte n'est lu qu'une fois.
    pub fn presences(&self, ids: &[Uuid]) -> BTreeMap<Uuid, usize> {
        let mut n: BTreeMap<Uuid, usize> = ids.iter().filter(|i| self.docs.contains_key(i)).map(|i| (*i, 0)).collect();
        for i in self.nommes(ids, None).into_values().flatten() { *n.get_mut(&i).unwrap() += 1; }
        n
    }
    /// Pour chaque document du manuscrit, les fiches qu'il nomme, dans l'ordre demandé. Le plan donne aussi le nom court de chacune (« Yves »
    /// pour « Yves Kermeur ») ; pour lui, le synopsis compte, avant même que la scène soit écrite.
    pub fn nommes(&self, ids: &[Uuid], courts: Option<&[String]>) -> BTreeMap<Uuid, Vec<Uuid>> {
        let court = |k: usize| courts.and_then(|c| c.get(k)).map_or("", |c| c.as_str());
        let quoi: Vec<(Uuid, Option<regex::Regex>, String)> = ids.iter()
            .enumerate()
            .filter_map(|(k, i)| Some((k, self.docs.get(i)?)))
            .map(|(k, d)| (d.id, cherche_fiche(d, court(k)), format!("catulla:{}", d.id)))
            .collect();
        let mut lus = vec![];
        if let Some(m) = self.manifeste.arbre.iter().find(
            |n| n.id == self.manifeste.racines.manuscrit
        ) { m.ids(&mut lus) }
        lus.iter().filter_map(|i| self.docs.get(i)).filter_map(|d| {
            let mut t = texte_blocs(&d.contenu);
            if courts.is_some() { t.push('\n'); t.push_str(&d.synopsis); }
            let l: Vec<Uuid> = quoi.iter().filter(|(id, re, vise)| *id != d.id && (re.as_ref()
                    .is_some_and(|r| r.is_match(&t)) || d.contenu.iter().any(|b| liens(b, vise) > 0)))
                .map(|q| q.0)
                .collect();
            (!l.is_empty()).then_some((d.id, l))
        }).collect()
    }
    /// Où le manuscrit parle d'une fiche : par son titre, ses autres noms, ou un lien vers elle. Dans l'ordre du livre ; majuscules respectées, « Rose » n'est pas « rose ».
    pub fn citations(&self, id: Uuid) -> Res<Vec<Citation>> {
        let re = cherche_fiche(self.doc(id)?, ""); let vise = format!("catulla:{id}");
        let mut ids = vec![];
        if let Some(n) = self.manifeste.arbre.iter().find(
            |n| n.id == self.manifeste.racines.manuscrit
        ) { n.ids(&mut ids) }
        Ok(ids.into_iter().filter(|i| *i != id).filter_map(|i| {
            let d = self.docs.get(&i)?;
            let t = texte_blocs(&d.contenu);
            let mut n = 0;
            let mut premier = None;
            if let Some(r) = &re { for m in r.find_iter(&t) { n += 1; premier.get_or_insert((m.start(), m.end())); } }
            let l = d.contenu.iter().map(|b| liens(b, &vise)).sum();
            if n + l == 0 { return None }
            let extrait = premier.map(|(a, z)| {
                let de = t[..a].char_indices().rev().nth(39).map_or(0, |x| x.0);
                let fin = t[z..].char_indices().nth(60).map_or(t.len(), |x| z + x.0);
                format!(
                    "{}{}\u{1}{}\u{2}{}{}",
                    if de > 0 { "…" } else { "" },
                    &t[de..a],
                    &t[a..z],
                    &t[z..fin],
                    if fin < t.len() { "…" } else { "" }
                ).split_whitespace().collect::<Vec<_>>().join(" ")
            }).unwrap_or_default();
            Some(Citation { id: i, n, liens: l, extrait })
        }).collect())
    }
    /// Nom de chaque mot-clé, suivi de ceux de ses ancêtres.
    fn noms_mots_cles(&self) -> HashMap<String, Vec<String>> {
        let vide = vec![]; let l = self.manifeste.reglages.get("motsCles").and_then(Value::as_array).unwrap_or(&vide);
        let m: HashMap<&str, (&str, Option<&str>)> = l.iter()
            .filter_map(|x| Some((x["id"].as_str()?, (x["nom"].as_str()?, x["parent"].as_str()))))
            .collect();
        m.keys().map(|k| {
            let (mut v, mut c) = (vec![], Some(*k));
            while let Some((n, p)) = c.and_then(|c| m.get(c)) {
                if v.len() > 20 { break }
                v.push(n.to_string());
                c = *p;
            }
            (k.to_string(), v)
        }).collect()
    }
}
/// Le titre d'une fiche et ses autres noms, en mots entiers, quelle que soit l'apostrophe. Rien si elle n'a pas de nom.
fn cherche_fiche(d: &Document, court: &str) -> Option<regex::Regex> {
    let mut noms: Vec<String> = std::iter::once(d.titre.as_str()).chain(d.autres_noms.split([',', ';', '\n'])).chain([court])
        .map(|n| n.trim().to_string())
        .filter(|n| n.chars().filter(|c| c.is_alphanumeric()).count() > 1)
        .collect();
    noms.sort_by_key(|n| std::cmp::Reverse(n.len()));
    noms.dedup();
    if noms.is_empty() { return None }
    regex::Regex::new(&format!(r"\b{{start-half}}(?:{})\b{{end-half}}", noms.iter()
            .map(|n| regex::escape(n).replace(['\'', '’'], "['’]"))
            .collect::<Vec<_>>()
            .join("|"))).ok()
}
/// Liens internes vers `vise` dans ce bloc.
fn liens(v: &Value, vise: &str) -> usize {
    v["marks"].as_array()
        .map_or(0, |m| m.iter().filter(|m| m["type"] == "lien" && m["attrs"]["href"] == vise).count()) + v["content"]
        .as_array()
        .map_or(0, |c| c.iter().map(|x| liens(x, vise)).sum())
}
