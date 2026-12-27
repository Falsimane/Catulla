//! Migrations de format, appliquées dans l'ordre. Une archive est faite avant la première.
use crate::{atomique, erreur::{err, Res}, modele::*, projet, sauvegarde};
use serde_json::Value;
use std::{fs, path::Path};
pub fn format_de(m: &Value) -> u32 { m["format"].as_u64().unwrap_or(0) as u32 }
/// Met le projet au format courant. Renvoie vrai si une migration a eu lieu.
pub fn migrer(racine: &Path, archives: &Path) -> Res<bool> {
    let m: Value = serde_json::from_slice(&fs::read(racine.join("projet.json"))?)?;
    let f = format_de(&m);
    if f > ILLUSTRE { return err("format_trop_recent", f) }
    if est_courant(f) { return Ok(false) }
    sauvegarde::archiver(racine, &archives.join(format!("avant-migration-{}-v{f}.zip", maintenant())))?;
    if f == 0 { de_0_a_1(racine, &m)? }
    if f <= 1 { de_1_a_2(racine)? }
    if f <= 2 { de_2_a_3(racine)? }
    if f <= 3 { de_3_a_4(racine)? }
    if f <= 4 { de_4_a_5(racine)? }
    Ok(true)
}
/// Format 0 : celui du prototype. `docs/` est conservé ; `projet.json`, écrit en dernier, valide la migration.
fn de_0_a_1(racine: &Path, m: &Value) -> Res<()> {
    let Some(docs) = m["docs"].as_array() else { return err("json_invalide", "docs absent") };
    fs::create_dir_all(racine.join("documents"))?;
    let (mut man, racines) = projet::vierge(m["titre"].as_str().unwrap_or("Sans titre")); man.format = 1;
    man.reglages.insert("statuts".into(), serde_json::json!(["À faire", "Premier jet", "À revoir", "Terminé"]));
    let ecrire = |d: &Document| atomique::ecrire(
        &racine.join("documents").join(format!("{}.json", d.id)),
        &serde_json::to_vec(d).unwrap()
    );
    for d in &racines { ecrire(d)? }
    let mut chap: Option<(String, Noeud)> = None;
    for x in docs {
        let id = x["id"].as_str().and_then(|s| uuid::Uuid::parse_str(s).ok());
        let Some(id) = id else { return err("json_invalide", "identifiant") };
        let brut: Value = serde_json::from_slice(&fs::read(racine.join("docs").join(format!("{id}.json")))?)?;
        let mut d = Document::nouveau(Genre::Texte, x["titre"].as_str().unwrap_or(""));
        d.id = id;
        d.synopsis = x["synopsis"].as_str().unwrap_or("").into();
        d.statut = x["statut"].as_str().map(Into::into);
        d.contenu = brut["content"].as_array().cloned().unwrap_or_default();
        d.contenu.iter_mut().for_each(renommer); ecrire(&d)?;
        let p = x["parent"].as_str().unwrap_or("").to_string();
        if chap.as_ref().map(|c| &c.0) != Some(&p) {
            if let Some((_, n)) = chap.take() { man.arbre[0].enfants.push(n) }
            let c = Document::nouveau(Genre::Dossier, &p); ecrire(&c)?; chap = Some((p, Noeud::feuille(c.id)));
        }
        chap.as_mut().unwrap().1.enfants.push(Noeud::feuille(id));
    }
    if let Some((_, n)) = chap { man.arbre[0].enfants.push(n) }
    atomique::ecrire(&racine.join("projet.json"), &serde_json::to_vec_pretty(&man)?)
}
fn renommer(v: &mut Value) {
    match v["type"].as_str() {
        Some("paragraph") => v["type"] = "paragraphe".into(),
        Some("em") => v["type"] = "italique".into(),
        Some("strong") => v["type"] = "gras".into(),
        _ => {}
    }
    for k in ["content", "marks"] {
        if let Some(a) = v.get_mut(k).and_then(Value::as_array_mut) { a.iter_mut().for_each(renommer) }
    }
}

/// Format 5 : passes de révision, écrites dans le texte par une marque. Rien à convertir.
fn de_4_a_5(racine: &Path) -> Res<()> {
    let c = racine.join("projet.json"); let mut m: Value = serde_json::from_slice(&fs::read(&c)?)?;
    m["format"] = 5.into(); atomique::ecrire(&c, &serde_json::to_vec_pretty(&m)?)
}
/// Format 4 : styles du projet et styles de caractères, séparateurs du classeur, modèle par défaut d'un dossier. Rien à convertir non plus.
fn de_3_a_4(racine: &Path) -> Res<()> {
    let c = racine.join("projet.json"); let mut m: Value = serde_json::from_slice(&fs::read(&c)?)?;
    if m["reglages"]["styles"].is_null() { m["reglages"]["styles"] = serde_json::json!([]) }
    m["format"] = 4.into(); atomique::ecrire(&c, &serde_json::to_vec_pretty(&m)?)
}
/// Format 3 : champs personnalisés, collections, commentaires et surlignage dans le texte. Rien à convertir : le numéro empêche une version plus ancienne d'ouvrir un texte qu'elle ne saurait pas lire.
fn de_2_a_3(racine: &Path) -> Res<()> {
    let c = racine.join("projet.json"); let mut m: Value = serde_json::from_slice(&fs::read(&c)?)?;
    for k in ["champs", "collections"] { if m["reglages"][k].is_null() { m["reglages"][k] = serde_json::json!([]) } }
    m["format"] = 3.into(); atomique::ecrire(&c, &serde_json::to_vec_pretty(&m)?)
}
/// Format 2 : statuts et étiquettes désignés par identifiant, objectif à fourchette, dossiers libres au premier niveau, notes de bas de page, médias.
/// Peut être repris après une coupure : un document déjà converti ne change plus ; `projet.json` valide le tout.
fn de_1_a_2(racine: &Path) -> Res<()> {
    let c = racine.join("projet.json"); let mut m: Value = serde_json::from_slice(&fs::read(&c)?)?;
    let mut listes: Vec<(&str, &str, Vec<Value>)> = vec![];
    for (cle, champ, prefixe) in [("statuts", "statut", "st"), ("etiquettes", "etiquette", "et")] {
        let l = m["reglages"][cle].as_array().cloned().unwrap_or_default().into_iter().enumerate()
            .map(|(i, x)| match x {
                Value::String(s) => serde_json::json!({ "id": format!("{prefixe}-{i}"), "nom": s }),
                autre => autre
            }).collect();
        listes.push((cle, champ, l));
    }
    let mut chemins: Vec<_> = fs::read_dir(racine.join("documents"))?.flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .collect();
    chemins.sort();
    for p in chemins {
        // Un fichier illisible reste tel quel : l'ouverture le mettra de côté.
        let Ok(mut d) = serde_json::from_slice::<Value>(&fs::read(&p)?) else { continue }; let avant = d.clone();
        for (cle, champ, l) in &mut listes {
            let Some(v) = d[*champ].as_str().map(str::to_string) else { continue };
            if l.iter().any(|x| x["id"] == v.as_str()) { continue }
            let id = match l.iter().find(|x| x["nom"] == v.as_str()) {
                Some(x) => x["id"].clone(),
                None => {
                    let id = Value::from(format!("{}-{}", &cle[..2], uuid::Uuid::new_v4()));
                    l.push(serde_json::json!({ "id": id, "nom": v }));
                    id
                }
            };
            d[*champ] = id;
        }
        if let Some(n) = d["objectif"].as_u64() { d["objectif"] = serde_json::json!({ "min": n }) }
        if d != avant { d["version"] = 2.into(); atomique::ecrire(&p, &serde_json::to_vec(&d)?)? }
    }
    if !m["reglages"].is_object() { m["reglages"] = serde_json::json!({}) }
    for (cle, _, l) in listes { m["reglages"][cle] = l.into() }
    if m["reglages"]["motsCles"].is_null() { m["reglages"]["motsCles"] = serde_json::json!([]) }
    m["format"] = 2.into(); atomique::ecrire(&c, &serde_json::to_vec_pretty(&m)?)
}
