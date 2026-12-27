//! Projets écrits d'avance : « Le dernier feu », livre d'exemple terminé où presque tout a servi, et le projet d'exercice du didacticiel.
//! Leurs textes sont les nôtres, dans `exemple/livre.txt` et `exemple/exercice.txt` ; l'écriture est décrite en tête du premier.
use crate::{
    atomique,
    compilation::{parure::dimensions, variables::civile},
    erreur::{err, Res},
    historique::Jour,
    modele::*,
    modeles,
    operations::{Nouveau, Operation},
    projet::{Lieux, Projet, Rapport}
};
use serde_json::{json, Map, Value};
use std::{collections::{BTreeMap, HashMap}, fs, path::Path};
use uuid::Uuid;
const LIVRE: &str = include_str!("exemple/livre.txt");
const EXERCICE: &str = include_str!("exemple/exercice.txt");
const PASSE: &str = "rv-deuxieme";
const JOUR: i64 = 86_400_000;
fn image(nom: &str) -> &'static [u8] {
    match nom {
        "jeanne" => include_bytes!("exemple/jeanne.png"),
        "yves" => include_bytes!("exemple/yves.png"),
        "phare" => include_bytes!("exemple/phare.png"),
        "carte.png" => include_bytes!("exemple/carte.png"),
        _ => panic!("image inconnue : {nom}")
    }
}
/// Espaces insécables du français : les textes d'ici s'écrivent avec des espaces ordinaires.
fn typo(s: &str) -> String {
    [
        (" ;", "\u{202f};"),
        (" !", "\u{202f}!"),
        (" ?", "\u{202f}?"),
        (" :", "\u{a0}:"),
        ("« ", "«\u{a0}"),
        (" »", "\u{a0}»"),
        ("— ", "—\u{a0}"),
        ("'", "’")
    ]
        .iter()
        .fold(s.to_string(), |s, (a, b)| s.replace(a, b))
}

// ——— Lecture ———
struct Piece<'a> {
    cle: &'a str,
    genre: &'a str,
    niveau: usize,
    titre: String,
    reglages: Vec<(&'a str, &'a str)>,
    texte: Vec<&'a str>
}
impl<'a> Piece<'a> {
    fn dit(&self, k: &str) -> Option<&'a str> { self.reglages.iter().find(|r| r.0 == k).map(|r| r.1) }
}
fn lire(source: &str) -> Vec<Piece<'_>> {
    let mut v: Vec<Piece> = vec![];
    let mut en_tete = false;
    for l in source.lines() {
        if let Some(t) = l.strip_prefix("=== ") {
            let mut m = t.splitn(4, ' ');
            let (cle, genre) = (m.next().unwrap(), m.next().unwrap());
            let niveau = m.next().and_then(|n| n.parse().ok()).unwrap_or(0);
            v.push(Piece {
                cle,
                genre,
                niveau,
                titre: typo(m.next().unwrap_or("")),
                reglages: vec![],
                texte: vec![]
            });
            en_tete = true;
        } else if let Some(p) = v.last_mut() {
            if l.is_empty() { en_tete = false } else if en_tete {
                let (k, x) = l.split_once(": ").expect("réglage sans valeur");
                p.reglages.push((k, x));
            } else { p.texte.push(l) }
        }
    }
    v
}
type Cles<'a> = HashMap<&'a str, Uuid>;
fn texte(s: &str, marque: Option<Value>) -> Value {
    match marque {
        Some(m) => json!({ "type": "text", "text": s, "marks": [m] }),
        None => json!({ "type": "text", "text": s })
    }
}
/// Marques en ligne ; elles ne s'emboîtent pas.
fn ligne(s: &str, cles: &Cles) -> Vec<Value> {
    let (mut v, mut nu, mut r) = (vec![], String::new(), s);
    while !r.is_empty() {
        let pris = [
            ("**", "**"), ("*", "*"), ("^[", "]"), ("[", ")"), ("{", "}")
        ].iter().find_map(|(a, b)| r.strip_prefix(a).and_then(|x| x.split_once(b)).map(|(d, f)| (*a, d, f)));
        let Some((a, d, f)) = pris else {
            let c = r.chars().next().unwrap();
            nu.push(c);
            r = &r[c.len_utf8()..];
            continue
        };
        if !nu.is_empty() { v.push(texte(&std::mem::take(&mut nu), None)) }
        v.push(match a {
            "**" => texte(d, Some(json!({ "type": "gras" }))),
            "*" => texte(d, Some(json!({ "type": "italique" }))),
            "^[" => json!({ "type": "note", "content": [texte(d, None)] }),
            "[" => {
                let (t, c) = d.split_once("](").expect("lien");
                let i = cles.get(c).unwrap_or_else(|| panic!("lien vers {c}"));
                texte(t, Some(json!({ "type": "lien", "attrs": { "href": format!("catulla:{i}") } })))
            }
            _ => {
                if let Some((t, remarque)) = d.strip_prefix('?').and_then(|x| x.split_once('|')) {
                    texte(t, Some(json!({ "type": "commentaire", "attrs": {
                        "id": Uuid::new_v4().to_string(), "texte": remarque, "date": maintenant() - 3 * JOUR
                    } })))
                } else {
                    let (k, t) = d.split_once(':').expect("marque");
                    texte(t, Some(match k {
                        "jaune" | "vert" | "bleu" | "rose" => json!({ "type": "surligne", "attrs": { "couleur": k } }),
                        "rev" => json!({ "type": "revision", "attrs": { "passe": PASSE } }),
                        "nef" => json!({ "type": "caractere", "attrs": { "id": "s-navire" } }),
                        _ => json!({ "type": "langue", "attrs": { "code": k } })
                    }))
                }
            }
        });
        r = f;
    }
    if !nu.is_empty() { v.push(texte(&nu, None)) }
    v
}
fn blocs(l: &[&str], cles: &Cles) -> Vec<Value> {
    l.iter().map(|x| {
        if *x == "***" { return json!({ "type": "separateur" }) }
        // @image fichier taille Description|Légende
        if let Some(s) = x.strip_prefix("@image ") {
            let mut m = s.splitn(3, ' ');
            let (nom, taille) = (m.next().unwrap(), m.next().expect("taille"));
            let (desc, legende) = m.next().and_then(|r| r.split_once('|')).expect("description et légende");
            let (l, h) = dimensions(image(nom)).expect("image lisible");
            return json!({ "type": "image", "attrs": {
                "src": cles[nom], "ext": "png", "taille": taille, "desc": typo(desc), "l": l as u32, "h": h as u32
            }, "content": ligne(&typo(legende), cles) })
        }
        let (style, s) = [("## ", "soustitre"), ("@cahier ", "s-cahier"), ("@centre ", "centre")].iter()
            .find_map(|(a, n)| x.strip_prefix(a).map(|s| (*n, s)))
            .unwrap_or(("corps", x));
        json!({ "type": "paragraphe", "attrs": { "style": style }, "content": ligne(&typo(s), cles) })
    }).collect()
}
/// Le texte d'avant la passe de révision : sans ce qu'elle a ajouté.
fn avant_passe(l: &[Value]) -> Vec<Value> {
    l.iter().filter_map(|b| {
        let mut b = b.clone();
        if let Some(c) = b.get_mut("content").and_then(Value::as_array_mut) {
            c.retain(|x| x["marks"][0]["type"] != "revision");
            if c.is_empty() { return None }
        }
        Some(b)
    }).collect()
}

// ——— Construction ———
/// Titres montrés avant de créer, avec leur niveau.
pub(crate) fn apercu() -> Vec<(usize, String)> {
    let mut v = vec![];
    for p in lire(LIVRE).into_iter().take_while(|p| p.cle != "corbeille") {
        v.push((p.niveau, p.titre));
        if p.cle == "modeles" { v.extend(modeles::fiches().iter().map(|f| (1, f.titre.to_string()))) }
    }
    v
}
/// Pose tous les documents d'une source. Rend les clés, qui servent ensuite aux réglages.
fn poser<'a>(pr: &mut Projet, l: &[Piece<'a>]) -> Res<Cles<'a>> {
    let r = pr.manifeste.racines.clone();
    let mut cles: Cles = HashMap::from([
        ("manuscrit", r.manuscrit), ("recherche", r.recherche), ("modeles", r.modeles), ("corbeille", r.corbeille)
    ]);
    let ancien = |p: &Piece| ["version", "avant"].contains(&p.cle);
    for p in l { if p.genre != "racine" && !ancien(p) { cles.insert(p.cle, Uuid::new_v4()); } }
    for x in l.iter().flat_map(|p| &p.texte).filter_map(|x| x.strip_prefix("@image ")) {
        let nom = x.split(' ').next().unwrap();
        cles.insert(nom, pr.deposer_image(image(nom))?.id);
    }
    let mut nouveaux = vec![];
    for f in modeles::fiches() {
        let id = Uuid::new_v4();
        cles.insert(f.cle, id);
        nouveaux.push(Nouveau { id, copie_de: None, champs: json!({ "genre": "texte", "titre": f.titre, "synopsis": f.synopsis, "icone": f.icone,
            "contenu": f.contenu, "inclureCompilation": false }).as_object().unwrap().clone() });
    }
    let modeles_: Vec<Noeud> = modeles::fiches().iter().map(|f| Noeud::feuille(cles[f.cle])).collect();
    let mut racine = "";
    for p in l {
        if p.genre == "racine" { racine = p.cle; continue }
        if ancien(p) { continue }
        let id = cles[p.cle];
        let mut c = Map::new();
        let mut met = |k: &str, v: Value| { c.insert(k.into(), v); };
        met("genre", p.genre.into());
        met("titre", p.titre.clone().into());
        met("contenu", blocs(&p.texte, &cles).into());
        // Rangées hors du manuscrit, les pages de début sont du livre quand même.
        if racine == "recherche" && p.dit("type") != Some("liminaire") { met("inclureCompilation", false.into()) }
        for (k, x) in &p.reglages {
            match *k {
                "synopsis" => met("synopsis", typo(x).into()),
                "autres" => met("autresNoms", typo(x).into()),
                "icone" => met("icone", (*x).into()),
                "statut" => met("statut", format!("st-{x}").into()),
                "etiquette" => met("etiquette", format!("et-{x}").into()),
                "type" => met("typeSection", (*x).into()),
                "mots" => met("motsCles", x.split(", ").map(|m| format!("mc-{m}")).collect::<Vec<_>>().into()),
                "objectif" => met("objectif", json!({ "min": x.parse::<u32>().unwrap() })),
                "note" => met("notes", blocs(&[x], &cles).into()),
                "modele" => met("modeleEnfants", json!(cles[x])),
                "signets" => met("signets", x.split(", ")
                        .map(|s| json!({ "genre": "doc", "cible": cles[s] }))
                        .collect::<Vec<_>>()
                        .into()),
                "champs" => met("champs", x.split(", ").map(|s| {
                    let (k, v) = s.split_once('=').unwrap();
                    (format!("ch-{k}"), match k {
                        "pdv" => format!("pv-{v}").into(),
                        "verifier" => true.into(),
                        _ => v.into()
                    })
                }).collect::<Map<String, Value>>().into()),
                "image" => met("image", json!(pr.deposer_image(image(x))?)),
                "fichier" => {
                    let (_, ext) = x.rsplit_once('.').unwrap();
                    pr.deposer_media(id, ext, image(x))?;
                    met("fichier", json!({ "nom": x, "ext": ext }))
                }
                "origine" => (),
                _ => panic!("réglage inconnu : {k}")
            }
        }
        nouveaux.push(Nouveau { id, copie_de: None, champs: c });
    }
    let mut arbre = pr.manifeste.arbre.clone();
    trouver(&mut arbre, r.modeles).unwrap().enfants = modeles_;
    let mut parents: Vec<Uuid> = vec![];
    for p in l {
        if ancien(p) { continue }
        let id = cles[p.cle];
        parents.truncate(p.niveau);
        if let Some(q) = parents.last() {
            let mut n = Noeud::feuille(id);
            n.origine = p.dit("origine").map(|o| Origine { parent: cles[o].to_string(), rang: 0 });
            trouver(&mut arbre, *q).unwrap().enfants.push(n);
        }
        parents.push(id);
    }
    pr.operer(Operation { nom: "creer".into(), arbre: Some(arbre), nouveaux, ..Default::default() })?;
    Ok(cles)
}
fn version(pr: &Projet, id: Uuid, titre: &str, jours: i64, contenu: Vec<Value>) -> Res<()> {
    let mut d = pr.doc(id)?.clone();
    d.contenu = contenu;
    let i = pr.deposer(id, titre, d)?;
    let mut v = pr.instantane(id, i)?;
    v.date -= jours * JOUR;
    atomique::ecrire(&pr.dossier_inst(id).join(format!("{i}.json")), &serde_json::to_vec(&v)?)
}
/// Trois semaines de travail inventées : le graphique de l'historique a quelque chose à montrer.
fn passe_invente(pr: &mut Projet, total: u64) -> Res<()> {
    const ECRITS: [u64; 20] = [0, 120, 0, 85, 210, 190, 0, 0, 340, 265, 150, 0, 420, 310, 95, 0, 0, 380, 275, 460];
    let auj = maintenant() / JOUR;
    let (mut l, mut reste) = (BTreeMap::new(), total);
    for (k, e) in ECRITS.into_iter().enumerate().filter(|x| x.1 > 0) {
        let (a, m, j) = civile(auj - 1 - k as i64);
        let retires = e / 7;
        l.insert(format!("{a}-{m:02}-{j:02}"), Jour { ecrits: e, retires, total: reste, ..Default::default() });
        reste = reste.saturating_sub(e - retires);
    }
    pr.noter_historique(&l)
}
fn objet(v: Value) -> Map<String, Value> { v.as_object().cloned().unwrap_or_default() }
pub(crate) fn creer(cible: &Path, titre: &str, lieux: Lieux) -> Res<Projet> {
    let mut pr = Projet::creer(cible, titre, lieux)?;
    let l = lire(LIVRE);
    let c = poser(&mut pr, &l)?;
    let debut = c["debut"];
    let annexes: Map<String, Value> = ["docx", "odt", "epub", "pdf", "html"].iter()
        .map(|s| (s.to_string(), json!({ "liminaires": debut })))
        .collect();
    pr.regler(objet(json!({
        "etiquettes": [
            { "id": "et-jeanne", "nom": "Jeanne", "couleur": "#3b6fb5" },
            { "id": "et-yves", "nom": "Yves", "couleur": "#c9822b" },
            { "id": "et-helene", "nom": "Hélène", "couleur": "#8a5aa8" },
            { "id": "et-loic", "nom": "Loïc", "couleur": "#2e8b74" }
        ],
        "motsCles": [
            { "id": "mc-mer", "nom": "La mer", "couleur": "#2b5fa3" },
            { "id": "mc-lumiere", "nom": "La lumière", "couleur": "#c9822b" },
            { "id": "mc-cahiers", "nom": "Les cahiers", "couleur": "#6a7b74" }
        ],
        "champs": [
            { "id": "ch-pdv", "nom": "Point de vue", "genre": "liste", "options": [
                { "id": "pv-jeanne", "nom": "Jeanne" }, { "id": "pv-yves", "nom": "Yves" }
            ] },
            { "id": "ch-quand", "nom": "Date du récit", "genre": "date" },
            { "id": "ch-verifier", "nom": "À vérifier", "genre": "case" }
        ],
        "collections": [{
            "id": "co-a-revoir", "nom": "À revoir", "couleur": "#c9822b", "ids": [],
            "recherche": {
                "q": "",
                "portees": [],
                "manuscrit": true,
                "accents": false,
                "filtres": [{ "c": "statut", "v": ["st-2"] }]
            }
        }, {
            "id": "co-helene", "nom": typo("Le fil d'Hélène"), "couleur": "#8a5aa8",
            "ids": [c["onzieme"], c["cuisine"], c["marches"], c["matin"]]
        }],
        "styles": [
            { "id": "s-cahier", "nom": "Cahier", "base": "corps", "allure": {
                "italique": true, "alinea": 0, "gauche": 2, "droite": 1, "avant": 0.4, "apres": 0.4
            } },
            { "id": "s-navire", "nom": "Nom de bateau", "caractere": true, "allure": { "italique": true } }
        ],
        "revisions": [{
            "id": PASSE, "nom": "Deuxième jet", "couleur": "r2", "date": maintenant() - 9 * JOUR,
            "avant": typo("Avant « Deuxième jet »")
        }],
        "signets": [{ "genre": "doc", "cible": c["visite"] }, { "genre": "doc", "cible": c["chrono"] }],
        "noms": ["Chandeleur", typo("L'Obstinée")],
        "tableaux": { c["pistes"].to_string(): {
            c["p1"].to_string(): [0, 40], c["p2"].to_string(): [300, 0],
            c["p3"].to_string(): [610, 70], c["p4"].to_string(): [330, 230]
        } },
        "but": { "mots": 2500, "session": 250 },
        "plan": plan(&c),
        "compilation": { "livre": { "sousTitre": "Nouvelle", "auteur": "Exemple de Catulla" }, "annexes": annexes }
    })))?;
    for p in &l {
        match p.cle {
            // « version » et « avant » : la clé du document suit, puis l'ancienneté en jours.
            "version" => version(&pr, c[p.genre], &p.titre, p.niveau as i64, blocs(&p.texte, &c))?,
            "avant" => {
                let a = avant_passe(&pr.doc(c[p.genre])?.contenu);
                version(&pr, c[p.genre], &typo("Avant « Deuxième jet »"), p.niveau as i64, a)?
            }
            _ => ()
        }
    }
    let mut ids = vec![];
    if let Some(n) = trouver(&mut pr.manifeste.arbre.clone(), pr.manifeste.racines.manuscrit) { n.ids(&mut ids) }
    let total = ids.iter().filter_map(|i| pr.doc(*i).ok()).map(|d| compter(&d.corps()).0 as u64).sum();
    passe_invente(&mut pr, total)?;
    noms_propres(&pr, &["Catulla", "Morvan", "Kermeur", "Goff", "Tanguy", "Loïc", "Maryvonne", "ciré", "gazole"])?;
    pr.oublier_operations();
    Ok(pr)
}
/// Le plan du livre : trois actes, le fil des scènes, trois mots, une annonce, et Jeanne là où le texte ne la nomme pas.
fn plan(c: &HashMap<&str, Uuid>) -> Value {
    let actes: [(&str, &[&str]); 3] = [
        ("Acte I", &["arrivee", "maison", "lettre", "eau"]),
        ("Acte II", &["gardien", "onzieme", "buee", "cuisine", "bateau"]),
        ("Acte III", &["marches", "matin", "trentedeux"])
    ];
    let suite: Vec<&str> = actes.iter().flat_map(|a| a.1.iter().copied()).collect();
    let lien = |de: &str, vers: &str, mot: &str| json!({ "de": c[de], "vers": c[vers], "mot": mot });
    let mut liens: Vec<Value> = suite.windows(2).map(|d| lien(d[0], d[1], match d[0] {
        "lettre" | "bateau" => "donc",
        "onzieme" => "mais",
        _ => ""
    })).collect();
    liens.push(lien("lettre", "bateau", "annonce"));
    let presents: Map<String, Value> = suite.iter()
        .map(|s| (c[s].to_string(), json!({ c["jeanne"].to_string(): true })))
        .collect();
    let colonnes: Vec<Value> = actes.iter().enumerate().map(|(k, (nom, l))| {
        let scenes: Vec<Uuid> = l.iter().map(|i| c[i]).collect();
        json!({ "id": format!("acte-{}", k + 1), "nom": nom, "scenes": scenes })
    }).collect();
    json!({ "colonnes": colonnes, "liens": liens, "presents": presents })
}
fn noms_propres(pr: &Projet, l: &[&str]) -> Res<()> {
    Ok(fs::write(pr.racine.join("dictionnaire.txt"), l.join("\n") + "\n")?)
}
/// Projet d'exercice du didacticiel. Rend aussi les clés de ses documents, que les étapes désignent.
pub fn exercice(cible: &Path, titre: &str, lieux: Lieux) -> Res<Projet> {
    let mut pr = Projet::creer(cible, titre, lieux)?;
    let c = poser(&mut pr, &lire(EXERCICE))?;
    let cles: Map<String, Value> = c.iter().map(|(k, v)| (k.to_string(), json!(v))).collect();
    pr.regler(objet(json!({
        "etiquettes": [
            { "id": "et-alma", "nom": "Alma", "couleur": "#3b6fb5" },
            { "id": "et-martin", "nom": "Martin", "couleur": "#c9822b" }
        ],
        "exercice": cles
    })))?;
    noms_propres(&pr, &["Alma", "accordeuse"])?;
    pr.oublier_operations();
    Ok(pr)
}
/// Le projet d'exercice, dans son propre dossier : repris où il en était, ou refait à neuf. Rien d'autre que lui n'y est jamais effacé.
pub fn ouvrir_exercice(dossier: &Path, titre: &str, neuf: bool, lieux: impl Fn() -> Lieux) -> Res<(Projet, Rapport)> {
    let c = dossier.join(format!("{}.catulla", crate::echange::nom_fichier(titre)));
    if c.exists() && neuf {
        if !est_exercice(&c) { return err("exercice", "") }
        fs::remove_dir_all(&c)?;
    }
    if c.exists() { return Projet::ouvrir(&c, false, lieux()) }
    fs::create_dir_all(dossier)?;
    Ok((exercice(&c, titre, lieux())?, Rapport::default()))
}
fn est_exercice(c: &Path) -> bool {
    ["projet.json", "projet.secours.json"].iter().any(|n| fs::read(c.join(n)).ok()
            .and_then(|o| serde_json::from_slice::<Value>(&o).ok())
            .is_some_and(|m| m["reglages"]["exercice"].is_object()))
}
