//! Reprise d'un projet Scrivener 3 (dossier `.scriv`) dans un nouveau projet Catulla. Le dossier d'origine n'est que lu.
//! Rien n'est abandonné en silence : ce qui n'est pas repris, ou repris autrement, va au journal avec son emplacement.
use super::{rtf::{self, Contexte, Rattache}, xml::{xml, El}, *};
use crate::{projet::vierge, erreur::Erreur};
use serde_json::Map;
use std::collections::{BTreeSet, HashSet};
/// Une ligne du journal : où, quoi, combien, et le détail utile pour y revenir.
#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Perte { pub chemin: String, pub code: &'static str, pub n: usize, pub detail: String }
#[derive(Serialize, Debug, Default)]
pub struct Bilan {
    pub documents: usize,
    pub mots: usize,
    pub instantanes: usize,
    pub medias: usize,
    pub commentaires: usize,
    pub notes: usize,
    pub signets: usize,
    pub journal: Vec<Perte>
}
fn hex(t: &str) -> Option<String> {
    let v: Vec<f32> = t.split_whitespace().filter_map(|x| x.parse().ok()).collect();
    (v.len() >= 3).then(|| format!("#{}", v[..3].iter()
            .map(|x| format!("{:02x}", (x.clamp(0.0, 1.0) * 255.0).round() as u8))
            .collect::<String>()))
}
/// « 2021-03-15 11:06:57 -0400 » en millisecondes.
pub fn date(t: &str) -> Option<i64> {
    let c: Vec<i64> = t.get(..19)?.split(['-', ' ', ':', 'T']).map(|x| x.parse().ok()).collect::<Option<_>>()?;
    let [a, m, j, h, mi, s] = c[..] else { return None };
    if !(1..=12).contains(&m) || !(1..=31).contains(&j) || h > 24 || mi > 59 || s > 60 { return None }
    let (y, mm) = if m <= 2 { (a - 1, m + 9) } else { (a, m - 3) };
    let ere = y.div_euclid(400);
    let an = y.rem_euclid(400);
    let jour = (153 * mm + 2) / 5 + j - 1;
    let jours = ere * 146097 + an * 365 + an / 4 - an / 100 + jour - 719468;
    let z = t[19..].trim();
    let z = z.strip_prefix(['+', '-']).map(|n| {
        let n = n.replace(':', "");
        let v = n.get(..2)
            .and_then(|x| x.parse::<i64>().ok())
            .unwrap_or(0) * 60 + n
            .get(2..4)
            .and_then(|x| x.parse::<i64>().ok())
            .unwrap_or(0);
        if z.starts_with('-') { -v } else { v }
    }).unwrap_or(0);
    Some((jours * 86400 + h * 3600 + mi * 60 + s - z * 60) * 1000)
}
/// Fichier ou dossier, sans tenir compte de la casse : un projet venu de Windows ou de macOS y est indifférent.
fn dans(d: &Path, n: &str) -> Option<PathBuf> {
    // Un nom lu dans le projet d'origine reste un nom : jamais un chemin qui en sorte.
    if n.contains(['/', '\\']) || n == ".." { return None }
    let p = d.join(n);
    if p.exists() { return Some(p) }
    fs::read_dir(d).ok()?.flatten().find(|e| e.file_name().to_string_lossy().eq_ignore_ascii_case(n)).map(|e| e.path())
}
fn fichiers(d: &Path) -> Vec<PathBuf> {
    let mut v: Vec<PathBuf> = fs::read_dir(d).into_iter().flatten().flatten().map(|e| e.path()).collect();
    v.sort();
    v
}
fn txt(e: &El, n: &str) -> Option<String> { e.un(n).map(|x| x.texte().trim().to_string()).filter(|t| !t.is_empty()) }
fn elements<'a>(e: &'a El, n: &str) -> Vec<&'a El> { let mut v = vec![]; e.cherche(n, &mut v); v }
/// Le dossier `.scriv` choisi, ou celui du fichier `.scrivx`.
fn racine_de(c: &Path) -> Res<(PathBuf, PathBuf)> {
    let d = if c.is_file() { c.parent().unwrap_or(c).to_path_buf() } else { c.to_path_buf() };
    let est = |p: &Path| p.extension().is_some_and(|x| x.eq_ignore_ascii_case("scrivx"));
    // Le fichier désigné est le bon, même s'il a des voisins.
    if c.is_file() && est(c) { return Ok((d, c.to_path_buf())) }
    let mut l: Vec<PathBuf> = fichiers(&d).into_iter().filter(|p| est(p)).collect();
    // Un double laissé par une synchronisation : celui qui porte le nom du dossier, sinon on ne choisit pas au hasard.
    if l.len() > 1 {
        let Some(i) = l.iter().position(|p| p.file_stem() == d.file_stem()) else {
            return err("scriv_plusieurs", l.len())
        };
        l.swap(0, i)
    }
    match l.into_iter().next() {
        Some(x) => Ok((d, x)),
        None if dans(&d, "binder.scrivproj").is_some() => err("scriv_ancien", d.display()),
        None => err("pas_un_scriv", d.display())
    }
}
struct Reprise {
    data: PathBuf,
    vieux: bool,
    dossier: PathBuf,
    ids: HashMap<String, Uuid>,
    docs: Vec<Document>,
    images: Vec<(Document, Vec<u8>)>,
    medias: Vec<(Uuid, String, Vec<u8>)>,
    insts: Vec<(Uuid, Instantane)>,
    styles: HashMap<String, String>,
    etiquettes: HashSet<String>,
    statuts: HashSet<String>,
    mots: HashSet<String>,
    types: HashMap<String, String>,
    champs: HashMap<String, (String, HashMap<String, String>)>,
    b: Bilan,
    inconnus: BTreeSet<String>
}
impl Reprise {
    /// Un signet mène à un document du classeur, à une adresse ou à un fichier de cet ordinateur.
    fn signet(&self, titre: &str, a: &str) -> Option<Value> {
        let mut s = if let Some(i) = self.ids.get(&a.trim_start_matches("scrivlnk://").to_lowercase()) {
            json!({ "genre": "doc", "cible": i })
        } else if super::markdown::lien_permis(a) {
            json!({ "genre": "lien", "cible": a })
        } else if a.starts_with('/') || (a.starts_with("file:///") && !a.contains('%')) {
            json!({ "genre": "fichier", "cible": a.trim_start_matches("file://") })
        } else {
            return None
        };
        if !titre.trim().is_empty() && s["genre"] != "doc" { s["titre"] = titre.trim().into() } Some(s)
    }
    fn perte(&mut self, chemin: &str, code: &'static str, n: usize, detail: impl Into<String>) {
        self.b.journal.push(Perte { chemin: chemin.into(), code, n, detail: detail.into() })
    }
    /// Fichier d'un document : `Files/Data/UUID/content.rtf`, ou `Files/Docs/12.rtf` avant la version 3.
    fn fichier(&self, id: &str, n: &str) -> Option<PathBuf> {
        if !self.vieux { return dans(&dans(&self.data, id)?, n) }
        let x = match n {
            "content.rtf" => format!("{id}.rtf"),
            "content.comments" => format!("{id}.comments"),
            "synopsis.txt" => format!("{id}_synopsis.txt"),
            "notes.rtf" => format!("{id}_notes.rtf"),
            _ => return None
        };
        dans(&self.data, &x)
    }
    fn rattaches(&mut self, f: Option<PathBuf>, ou: &str) -> HashMap<String, Rattache> {
        let mut m = HashMap::new();
        let Some(f) = f else { return m };
        let Some(x) = fs::read(&f).ok().and_then(|o| xml(&decoder(&o).0).ok()) else {
            self.perte(ou, "commentaires_illisibles", 1, f.display().to_string());
            return m
        };
        for c in elements(&x, "Comment") { let Some(id) = c.a("ID") else { continue }; let brut = c.texte(); let brut = brut.trim();
            let (texte, ligne) = if brut.starts_with("{\\rtf") {
                match rtf::lire(brut.as_bytes(), &Contexte::default()) {
                    Ok(r) => {
                        let mut l = Ligne::default();
                        for (i, b) in r.blocs.iter().enumerate() {
                            if i > 0 { l.saut() }
                            if let Some(c) = b["content"].as_array() { l.v.extend(c.iter().cloned()) }
                        }
                        (texte_blocs(&r.blocs).trim().to_string(), l)
                    }
                    Err(_) => { self.perte(ou, "commentaires_illisibles", 1, id); continue }
                }
            } else {
                let mut l = Ligne::default();
                for (i, x) in brut.lines().enumerate() { if i > 0 { l.saut() } l.texte(x, &Marques::default()) }
                (brut.into(), l)
            };
            m.insert(id.to_lowercase(), Rattache {
                note: matches!(c.a("Footnote").or(c.a("Type")), Some("Yes" | "Footnote" | "true" | "1")),
                texte,
                ligne
            });
        } m
    }
    /// Un fichier RTF du projet, avec ses commentaires, ses styles et ses liens.
    fn texte(
        &mut self,
        f: &Path,
        comm: Option<PathBuf>,
        styles: Option<PathBuf>,
        ou: &str,
        date: i64
    ) -> Option<rtf::Rtf> {
        let o = match fs::read(f) {
            Ok(o) => o,
            Err(e) => { self.perte(ou, "texte_illisible", 1, e.to_string()); return None }
        };
        if o.is_empty() { return None }
        let rattaches = self.rattaches(comm, ou);
        let attendus: Vec<(String, String)> = rattaches.iter().map(|(k, r)| (k.clone(), r.texte.clone())).collect();
        let mut st = self.styles.clone(); if let Some(s) = styles { st.extend(styles_de(&s)) }
        let ids = std::mem::take(&mut self.ids);
        let cible = |k: &str| ids.get(&k.to_lowercase()).copied();
        let c = Contexte { rattaches, styles: st, cible: Some(&cible), date };
        let r = rtf::lire(&o, &c); drop(c); self.ids = ids;
        let mut r = match r {
            Ok(r) => r,
            Err(_) => {
                if !f.extension().is_some_and(|x| x == "rtf") || !o.starts_with(b"{") {
                    let b = texte_brut(&decoder(&o).0);
                    return Some(rtf::Rtf { niveaux: vec![0; b.len()], blocs: b, ..Default::default() })
                }
                self.perte(ou, "texte_illisible", 1, f.display().to_string());
                return None
            }
        };
        for (code, n) in std::mem::take(&mut r.avis) { self.perte(ou, code, n, "") }
        if !r.styles_inconnus.is_empty() {
            let l = std::mem::take(&mut r.styles_inconnus);
            self.perte(ou, "styles_inconnus", l.len(), l.join(", "))
        }
        // Un commentaire que le texte n'appelle plus n'est pas perdu : il rejoint les notes du document.
        for (k, t) in attendus {
            if !r.rattaches_vus.contains(&k) && !t.is_empty() {
                self.perte(ou, "commentaire_detache", 1, t.chars().take(80).collect::<String>());
                r.orphelines.push(t)
            }
        }
        Some(r)
    }
    fn element(&mut self, e: &El, parent: &str) -> Noeud {
        let cle = e.a("UUID").or(e.a("ID")).unwrap_or("").to_string();
        let id = self.ids[&cle.to_lowercase()];
        let genre = e.a("Type").unwrap_or("Text");
        let titre = txt(e, "Title").unwrap_or_default();
        let ou = if parent.is_empty() {
            titre.clone()
        } else {
            format!("{parent} / {}", if titre.is_empty() { "…" } else { &titre })
        };
        let mut d = Document::nouveau(
            match genre {
                "DraftFolder" | "ResearchFolder" | "TrashFolder" | "Folder" => Genre::Dossier,
                _ => Genre::Texte
            },
            &titre
        );
        d.id = id;
        if let Some(t) = e.a("Created").and_then(date) { d.cree = t }
        if let Some(t) = e.a("Modified").and_then(date) { d.modifie = t }
        // ——— Propriétés ———
        if let Some(m) = e.un("MetaData") { for x in m.els() { let v = x.texte().trim().to_string(); match x.nom.as_str() {
            "LabelID" => d.etiquette = self.etiquettes.contains(&v).then(|| format!("et-{v}")),
            "StatusID" => d.statut = self.statuts.contains(&v).then(|| format!("st-s{v}")),
            "IncludeInCompile" => d.inclure_compilation = v.eq_ignore_ascii_case("yes"),
            "SectionType" => d.type_section = self.types.get(&v.to_lowercase()).cloned(),
            "CustomMetaData" => for i in x.els() {
                let k = txt(i, "FieldID").or(i.a("ID").map(Into::into)).unwrap_or_default().to_lowercase();
                let v = txt(i, "Value").unwrap_or_default();
                if v.is_empty() { continue }
                match self.champs.get(&k).cloned() {
                    Some((g, o)) => {
                        d.champs.insert(format!("ch-{k}"), match g.as_str() {
                            "case" => json!(matches!(v.to_lowercase().as_str(), "yes" | "true" | "1")),
                            "liste" => match o.get(&v) {
                                Some(x) => json!(x),
                                None => { self.perte(&ou, "champ_illisible", 1, format!("{k} : {v}")); continue }
                            },
                            "date" => match v.get(..10).filter(|_| date(&format!(
                                "{} 00:00:00",
                                v.get(..10).unwrap_or("")
                            )).is_some()) {
                                Some(j) => json!(j),
                                None => { self.perte(&ou, "champ_illisible", 1, format!("{k} : {v}")); continue }
                            },
                            _ => json!(v)
                        });
                    }
                    None => self.perte(&ou, "champ_illisible", 1, format!("{k} : {v}"))
                }
            },
            "IconFileName" => if !v.is_empty() { self.perte(&ou, "icone", 1, v) },
            "FileExtension" | "NotesTextSelection" | "TextSettings" | "ShowSynopsisImage" | "IndexCardImageFileExtension" => {}
            "Target" | "TargetCount" | "Targets" => {} n => { self.inconnus.insert(format!("MetaData/{n}")); }
        } } }
        for k in e.un("Keywords")
            .into_iter()
            .chain(e.un("MetaData").and_then(|m| m.un("Keywords")))
            .flat_map(|k| k.els()) {
                let v = k.a("ID").map(str::to_string).unwrap_or_else(|| k.texte().trim().into());
                if self.mots.contains(&v) { d.mots_cles.push(format!("mc-{v}")) }
            }
        for b in e.els().filter(|x| x.nom != "Children") {
            let mut l = elements(b, "Target");
            l.extend(elements(b, "TargetCount"));
            if b.nom.contains("Target") { l.push(b) }
            for x in l {
                let Some(n) = x.texte().trim().parse::<u64>().ok().filter(|n| *n > 0) else { continue };
                if x.a("Type").is_some_and(|t| t.to_lowercase().starts_with("char")) {
                    self.perte(&ou, "objectif_signes", n as usize, "")
                } else {
                    d.objectif = Some(json!({ "min": n }))
                }
            }
        }
        for b in e.els().filter(|x| ["Bookmarks", "References", "Links"].contains(&x.nom.as_str())) {
            for x in b.els() {
                let a = ["Destination", "URL", "Path", "UUID"].iter()
                    .find_map(|k| txt(x, k).or(x.a(k).map(Into::into)))
                    .unwrap_or_default();
                let n = txt(x, "Title").unwrap_or_else(|| if x.els().next().is_none() {
                    x.texte().trim().into()
                } else {
                    String::new()
                });
                let a = a.trim().to_string();
                match self.signet(&n, &a) {
                    Some(s) => { d.signets.push(s); self.b.signets += 1 }
                    None => self.perte(&ou, "signet", 1, [n, a].into_iter()
                            .filter(|x| !x.is_empty())
                            .collect::<Vec<_>>()
                            .join(" → "))
                }
            }
        }
        for x in e.els() {
            if ![
                "Title",
                "MetaData",
                "Keywords",
                "Children",
                "TextSettings",
                "Bookmarks",
                "References",
                "Links",
                "Target",
                "Targets"
            ].contains(&x.nom.as_str()) {
                self.inconnus.insert(x.nom.clone());
            }
        }
        // ——— Textes ———
        if let Some(s) = self.fichier(&cle, "synopsis.txt").and_then(|f| fs::read(f).ok()) {
            d.synopsis = decoder(&s).0.replace("\r\n", "\n").trim().into()
        }
        let mut orphelines = vec![];
        if let Some(f) = self.fichier(&cle, "content.rtf") {
            if let Some(r) = self.texte(
                &f,
                self.fichier(&cle, "content.comments"),
                self.fichier(&cle, "content.styles"),
                &ou,
                d.modifie
            ) {
                d.contenu = r.blocs;
                orphelines = r.orphelines;
                self.images(r.images, &mut d.contenu, &ou, id)
            }
        }
        if let Some(f) = self.fichier(&cle, "notes.rtf") {
            if let Some(r) = self.texte(
                &f,
                self.fichier(&cle, "notes.comments"),
                self.fichier(&cle, "notes.styles"),
                &ou,
                d.modifie
            ) {
                d.notes = r.blocs;
                orphelines.extend(r.orphelines);
                self.images(r.images, &mut d.notes, &ou, id)
            }
        }
        for t in orphelines {
            for l in t.lines().filter(|l| !l.trim().is_empty()) {
                d.notes.push(paragraphe("corps", vec![json!({"type": "text", "text": l})]))
            }
        }
        self.media(&mut d, &cle, genre, &ou); self.instantanes(&d, &cle, &ou);
        self.b.commentaires += commentaires(&d.contenu).len();
        self.b.notes += compter_notes(&d.contenu);
        self.b.mots += compter(&d.corps()).0;
        self.docs.push(d);
        let enfants = e.un("Children")
            .map(|c| c.els().filter(|x| x.nom == "BinderItem").collect::<Vec<_>>())
            .unwrap_or_default()
            .into_iter()
            .map(|x| self.element(x, &ou))
            .collect();
        Noeud { id, enfants, origine: None }
    }
    /// Les images d'un texte rejoignent la Recherche ; leur nom reste à leur place dans le texte.
    fn images(&mut self, l: Vec<(ImageImport, Vec<u8>)>, blocs: &mut [Value], ou: &str, doc: Uuid) {
        if l.is_empty() { return } let n = l.len(); let titre = ou.rsplit(" / ").next().unwrap_or("").to_string();
        for (i, o) in l {
            let base = self.images.len() + 1;
            let nom = format!("image-{base}.{}", i.ext);
            let mut m = Document::nouveau(Genre::Media, &nom);
            m.synopsis = titre.clone();
            m.fichier = Some(Fichier { nom: nom.clone(), ext: i.ext.clone() });
            m.inclure_compilation = false;
            m.autres.insert("tireDe".into(), json!(doc));
            for b in blocs.iter_mut() { renommer(b, &format!("[Image : {}]", i.nom), &format!("[Image : \u{1}{nom}]")) }
            self.images.push((m, o))
        }
        for b in blocs { retirer_garde(b) } self.perte(ou, "images", n, "");
    }
    fn media(&mut self, d: &mut Document, cle: &str, genre: &str, ou: &str) {
        let candidats: Vec<PathBuf> = if self.vieux {
            fichiers(&self.data).into_iter()
                .filter(|p| p.file_stem().is_some_and(|s| s.to_string_lossy() == cle))
                .collect()
        } else {
            dans(&self.data, cle).map(|p| fichiers(&p))
                .unwrap_or_default()
                .into_iter()
                .filter(|p| p.file_stem().is_some_and(|s| s.eq_ignore_ascii_case("content")))
                .collect()
        };
        let ext = |p: &Path| p.extension().unwrap_or_default().to_string_lossy().to_lowercase(); let mut vu = false;
        for p in candidats { let x = ext(&p); if [
            "rtf",
            "comments",
            "styles",
            "links",
            "rtfd",
            "txt"
        ].contains(&x.as_str()) && p.is_file() { continue } vu = true;
            if d.fichier.is_none() && p
                .is_file() && ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "pdf"]
                .contains(&x.as_str()) {
                    match fs::read(&p) {
                        Ok(o) => {
                            d.genre = Genre::Media;
                            d.fichier = Some(Fichier {
                                nom: if d.titre.to_lowercase().ends_with(&format!(".{x}")) {
                                    d.titre.clone()
                                } else {
                                    format!("{}.{x}", nom_fichier(&d.titre))
                                },
                                ext: x.clone()
                            });
                            self.medias.push((d.id, x, o));
                            self.b.medias += 1;
                            continue
                        }
                        Err(e) => { self.perte(ou, "fichier_non_repris", 1, e.to_string()); continue }
                    }
                }
            self.perte(ou, "fichier_non_repris", 1, p.strip_prefix(&self.dossier).unwrap_or(&p).display().to_string()) }
        if !vu && !["DraftFolder", "ResearchFolder", "TrashFolder", "Folder", "Text", "Root"].contains(&genre) {
            self.perte(ou, "fichier_absent", 1, genre)
        }
    }
    fn instantanes(&mut self, d: &Document, cle: &str, ou: &str) {
        let Some(s) = dans(&self.dossier, "Snapshots").and_then(
            |s| dans(&s, &format!("{cle}.snapshots"))
        ) else { return };
        let idx = dans(&s, "index.xml").and_then(|f| fs::read(f).ok()).and_then(|o| xml(&decoder(&o).0).ok());
        let mut vus = HashSet::new();
        let mut l: Vec<(PathBuf, String, i64)> = vec![];
        if let Some(x) = &idx {
            for i in elements(x, "Snapshot") {
                let Some(q) = i.a("Date").map(str::to_string).or(txt(i, "Date")) else { continue };
                let nom = txt(i, "File").or(i.a("File").map(Into::into)).unwrap_or_else(
                    || format!("{}.rtf", q.replace([':', ' '], "-"))
                );
                let Some(f) = dans(&s, &nom).or_else(|| {
                    let c: String = q.chars().filter(char::is_ascii_digit).take(14).collect();
                    // Sans une date entière, le premier fichier venu conviendrait.
                    if c.len() < 14 { return None }
                    fichiers(&s).into_iter().find(|p| p.extension().is_some_and(|x| x == "rtf") && p.file_stem().is_some_and(|n| n.to_string_lossy()
                            .chars()
                            .filter(char::is_ascii_digit)
                            .collect::<String>()
                            .starts_with(&c)))
                }) else {
                    self.perte(ou, "instantane_absent", 1, q);
                    continue
                };
                vus.insert(f.clone());
                l.push((f, txt(i, "Title").unwrap_or_default(), date(&q).unwrap_or(d.modifie)))
            }
        }
        for f in fichiers(&s) {
            if f.extension().is_some_and(|x| x == "rtf") && !vus.contains(&f) {
                let q = f.metadata()
                    .and_then(|m| m.modified())
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map_or(d.modifie, |t| t.as_millis() as i64);
                l.push((f, String::new(), q))
            }
        }
        let avant = self.b.journal.len();
        let (mut images, mut commentaires) = (0, 0);
        for (f, titre, q) in l {
            let c = f.with_extension("comments");
            let Some(r) = self.texte(
                &f,
                c.exists().then_some(c),
                self.fichier(cle, "content.styles"),
                ou,
                q
            ) else { continue };
            images += r.images.len();
            commentaires += r.orphelines.len();
            let mut x = d.clone();
            x.contenu = r.blocs;
            x.modifie = q;
            self.insts.push((d.id, Instantane { id: Uuid::new_v4(), titre, date: q, document: x }));
            self.b.instantanes += 1
        }
        // Le journal porte sur le texte ; d'un instantané, seul y figure ce qui n'est pas repris du tout.
        let v = self.b.journal.split_off(avant);
        images += v.iter().filter(|p| p.code == "images_refusees").map(|p| p.n).sum::<usize>();
        commentaires += v.iter().filter(|p| ["commentaires_perdus", "commentaires_illisibles"].contains(&p.code))
            .map(|p| p.n)
            .sum::<usize>();
        self.b.journal.extend(v.into_iter().filter(|p| p.code == "texte_illisible"));
        if images > 0 { self.perte(ou, "images_version", images, "") }
        if commentaires > 0 { self.perte(ou, "commentaires_version", commentaires, "") }
    }
}
fn compter_notes(b: &[Value]) -> usize {
    b.iter().map(|v| (v["type"] == "note") as usize + v["content"].as_array().map_or(0, |c| compter_notes(c))).sum()
}
fn renommer(v: &mut Value, de: &str, vers: &str) {
    if let Some(t) = v["text"].as_str().filter(|t| t.contains(de)) { v["text"] = t.replace(de, vers).into() }
    if let Some(c) = v.get_mut("content").and_then(Value::as_array_mut) {
        c.iter_mut().for_each(|x| renommer(x, de, vers))
    }
}
fn retirer_garde(v: &mut Value) {
    if let Some(t) = v["text"].as_str().filter(|t| t.contains('\u{1}')) { v["text"] = t.replace('\u{1}', "").into() }
    if let Some(c) = v.get_mut("content").and_then(Value::as_array_mut) { c.iter_mut().for_each(retirer_garde) }
}
/// Noms de styles par rang et par identifiant ; la forme du fichier n'étant pas documentée, tout élément nommé compte.
fn styles_de(f: &Path) -> HashMap<String, String> {
    let mut m = HashMap::new();
    let Some(x) = fs::read(f).ok().and_then(|o| xml(&decoder(&o).0).ok()) else { return m };
    let mut n = 0;
    fn va(e: &El, n: &mut usize, m: &mut HashMap<String, String>) {
        for x in e.els() {
            let nom = x.a("Name")
                .or(x.a("name"))
                .map(str::to_string)
                .or_else(|| txt(x, "Name").or(txt(x, "Title")))
                .or_else(|| (x.nom == "Style" && x.els().next().is_none()).then(|| x.texte().trim().to_string()))
                .filter(|t| !t.is_empty());
            if let Some(t) = nom {
                m.entry(n.to_string()).or_insert_with(|| t.clone());
                *n += 1;
                for k in ["ID", "Id", "id", "UUID", "Index"] {
                    if let Some(i) = x.a(k) { m.insert(i.into(), t.clone()); }
                }
            } else {
                va(x, n, m)
            }
        }
    }
    va(&x, &mut n, &mut m); m
}
/// Définitions d'une liste du projet : identifiant, nom, couleur. L'identifiant -1 veut dire « aucun ».
fn definitions(x: &El, section: &str, n: &str) -> Vec<(String, String, Option<String>)> {
    let Some(s) = x.un(section) else { return vec![] };
    elements(s, n).into_iter().filter_map(|e| {
        let id = e.a("ID")?.to_string();
        let nom = txt(e, "Title").unwrap_or_else(|| e.texte().trim().into());
        (id != "-1" && !nom.is_empty()).then(|| (id, nom, e.a("Color")
                .and_then(hex)
                .or_else(|| txt(e, "Color").and_then(|c| hex(&c)))))
    }).collect()
}
/// Lit le projet et écrit le nouveau à côté, sous un nom provisoire ; il ne prend le sien qu'une fois complet.
pub fn importer(source: &Path, cible: &Path, dossier_images: &str) -> Res<Bilan> {
    let (dossier, fx) = racine_de(source)?; if cible.exists() { return err("existe_deja", cible.display()) }
    // Le projet d'origine n'est que lu : rien ne se crée dedans.
    if crate::sauvegarde::dans(&dossier, cible) { return err("dans_le_projet", cible.display()) }
    let x = xml(&decoder(&fs::read(&fx)?).0).map_err(|e| Erreur { code: "scriv_invalide", ..e })?;
    let Some(x) = x.un("ScrivenerProject") else { return err("scriv_invalide", fx.display()) };
    let Some(classeur) = x.un("Binder") else { return err("scriv_invalide", "Binder") };
    let f = dans(&dossier, "Files");
    let data = f.as_ref().and_then(|f| dans(f, "Data"));
    let vieux = data.is_none();
    let data = data.or_else(|| f.as_ref().and_then(|f| dans(f, "Docs"))).unwrap_or_else(|| dossier.join("Files"));
    // ——— Identifiants : ceux du projet sont gardés, les liens restent donc justes ———
    let mut ids = HashMap::new();
    let mut pris = HashSet::new();
    for e in elements(classeur, "BinderItem") {
        let Some(k) = e.a("UUID").or(e.a("ID")).filter(|k| !k.is_empty()) else {
            return err("scriv_invalide", "BinderItem")
        };
        let u = Uuid::parse_str(k).ok().filter(|u| pris.insert(*u)).unwrap_or_else(Uuid::new_v4);
        if ids.insert(k.to_lowercase(), u).is_some() {
            return err("scriv_invalide", format!("identifiant en double : {k}"))
        }
    }
    let nom = cible.file_stem().unwrap_or_default().to_string_lossy().to_string();
    let (mut man, base) = vierge(&nom);
    if let Some(a) = x.a("Author") { man.auteur = a.into() }
    // ——— Listes du projet ———
    let et = definitions(x, "LabelSettings", "Label");
    let st = definitions(x, "StatusSettings", "Status");
    let r = &mut man.reglages;
    r.insert("etiquettes".into(), et.iter().map(|(i, n, c)| json!({
        "id": format!("et-{i}"),
        "nom": n,
        "couleur": c.clone().unwrap_or_else(|| "#999999".into())
    })).collect());
    if !st.is_empty() {
        r.insert("statuts".into(), st.iter().map(|(i, n, _)| json!({"id": format!("st-s{i}"), "nom": n})).collect());
    }
    let mut mots = HashSet::new();
    let mut lm = vec![];
    fn mc(e: &El, parent: Option<&str>, l: &mut Vec<Value>, s: &mut HashSet<String>) {
        for k in e.els().filter(|k| k.nom == "Keyword") {
            let (Some(i), Some(n)) = (k.a("ID"), txt(k, "Title")) else { continue };
            let id = format!("mc-{i}");
            let mut v = json!({
                "id": id,
                "nom": n,
                "couleur": k.a("Color")
                    .and_then(hex)
                    .or_else(|| txt(k, "Color").and_then(|c| hex(&c)))
                    .unwrap_or_default()
            });
            if let Some(p) = parent { v["parent"] = p.into() }
            l.push(v);
            s.insert(i.into());
            if let Some(c) = k.un("Children") { mc(c, Some(&id), l, s) }
        }
    }
    if let Some(k) = x.un("Keywords") { mc(k, None, &mut lm, &mut mots) }
    r.insert("motsCles".into(), lm.into());
    let mut types = HashMap::new(); let mut lt = r["typesSection"].as_array().cloned().unwrap_or_default();
    for (i, n, _) in definitions(x, "SectionTypes", "Type") {
        let b = n.to_lowercase();
        let id = match b.as_str() {
            "part" | "part heading" | "partie" => "partie".to_string(),
            "chapter" | "chapter heading" | "chapitre" | "titre de chapitre" => "chapitre".into(),
            "scene" | "scène" | "section" => "scene".into(),
            "front matter" | "page liminaire" => "liminaire".into(),
            _ => match lt.iter().find(|t| t["nom"].as_str().is_some_and(|x| x.to_lowercase() == b)) {
                Some(t) => t["id"].as_str().unwrap().into(),
                None => { let id = format!("ty-{}", i.to_lowercase()); lt.push(json!({"id": id, "nom": n})); id }
            }
        };
        types.insert(i.to_lowercase(), id);
    }
    r.insert("typesSection".into(), lt.into());
    let mut champs = HashMap::new();
    let mut lc = vec![];
    if let Some(s) = x.un("CustomMetaDataSettings") { for c in elements(s, "MetaDataField") { let Some(i) = c.a("ID") else { continue }; let n = txt(c, "Title").or(c.a("Title").map(Into::into)).unwrap_or_else(|| i.into()); let g = c.a("Type").or(c.a("FieldType")).unwrap_or("Text").to_lowercase(); let g = if g.contains("list") { "liste" } else if g.contains("check") || g.contains("bool") { "case" } else if g.contains("date") { "date" } else { "texte" };
        let mut opts = HashMap::new();
        let mut lo = vec![];
        for (k, o) in elements(c, "Option").into_iter().chain(elements(c, "ListItem")).enumerate() {
            let t = txt(o, "Title").unwrap_or_else(|| o.texte().trim().into());
            if t.is_empty() { continue }
            let id = format!("o{k}");
            if let Some(i) = o.a("ID") { opts.insert(i.to_string(), id.clone()); }
            opts.entry(t.clone()).or_insert(id.clone());
            lo.push(json!({"id": id, "nom": t}))
        }
        let mut v = json!({"id": format!("ch-{}", i.to_lowercase()), "nom": n, "genre": g});
        if g == "liste" { v["options"] = lo.into() }
        lc.push(v);
        champs.insert(i.to_lowercase(), (g.to_string(), opts));
    } } r.insert("champs".into(), lc.into());
    let mut styles = HashMap::new();
    for d in [f.as_ref(), dans(&dossier, "Settings").as_ref()].into_iter().flatten() {
        if let Some(s) = dans(d, "styles.xml") {
            styles.extend(styles_de(&s).into_iter().filter(|(k, _)| k.parse::<usize>().is_err()))
        }
    }
    let mut z = Reprise {
        data,
        vieux,
        dossier: dossier.clone(),
        ids,
        docs: vec![],
        images: vec![],
        medias: vec![],
        insts: vec![],
        styles,
        etiquettes: et.into_iter().map(|x| x.0).collect(),
        statuts: st.into_iter().map(|x| x.0).collect(),
        mots,
        types,
        champs,
        b: Bilan::default(),
        inconnus: BTreeSet::new()
    };
    // ——— Arborescence : les racines gardent leur rôle, le reste vient au premier niveau ———
    let modele = txt(x, "TemplateFolderUUID").or(txt(x, "TemplateFolder")).map(|t| t.to_lowercase());
    let mut fixes: [Option<Noeud>; 4] = Default::default();
    let mut haut: Vec<Option<Noeud>> = vec![];
    for e in classeur.els().filter(|e| e.nom == "BinderItem") {
        let cle = e.a("UUID").or(e.a("ID")).unwrap_or("").to_lowercase();
        let k = match e.a("Type") {
            Some("DraftFolder") => 0,
            Some("ResearchFolder") => 1,
            Some("TrashFolder") => 3,
            _ if modele.as_deref() == Some(cle.as_str()) => 2,
            _ => 9
        };
        let n = z.element(e, "");
        if k < 4 && fixes[k].is_none() { fixes[k] = Some(n); haut.push(None) } else { haut.push(Some(n)) }
    }
    let mut docs_base = vec![];
    let mut arbre_fixe = vec![];
    for (k, d) in base.into_iter().enumerate() {
        arbre_fixe.push(fixes[k].take().unwrap_or_else(|| { let n = Noeud::feuille(d.id); docs_base.push(d); n }))
    }
    man.racines = Racines {
        manuscrit: arbre_fixe[0].id,
        recherche: arbre_fixe[1].id,
        modeles: arbre_fixe[2].id,
        corbeille: arbre_fixe[3].id
    };
    for d in &mut z.docs { if man.racines.liste().contains(&d.id) { d.genre = Genre::Dossier } }
    if !z.images.is_empty() {
        let mut dos = Document::nouveau(Genre::Dossier, dossier_images);
        dos.inclure_compilation = false;
        arbre_fixe[1].enfants.push(Noeud {
            id: dos.id,
            enfants: z.images.iter().map(|x| Noeud::feuille(x.0.id)).collect(),
            origine: None
        });
        docs_base.push(dos)
    }
    // Les quatre racines restent dans l'ordre que Catulla attend ; chaque autre élément garde sa place entre elles.
    let mut reste = arbre_fixe.into_iter();
    let mut arbre = vec![];
    for h in haut { match h { Some(n) => arbre.push(n), None => arbre.extend(reste.next()) } }
    arbre.extend(reste);
    man.arbre = arbre;
    // ——— Objectifs, collections, et ce qui n'a pas d'équivalent ———
    let mut but = Map::new();
    if let Some(t) = x.un("ProjectTargets") {
        for e in t.els() {
            let Ok(n) = e.texte().trim().parse::<u64>() else { continue };
            let signes = e.a("Type").is_some_and(|t| t.to_lowercase().starts_with("char"));
            match e.nom.as_str() {
                "DraftTarget" | "SessionTarget" if signes && n > 0 => z.perte("", "objectif_signes", n as usize, ""),
                "DraftTarget" if n > 0 => {
                    but.insert("mots".into(), n.into());
                    if let Some(d) = e.a("Deadline")
                        .and_then(|d| d.get(..10))
                        .filter(|d| date(&format!("{d} 00:00:00")).is_some()) {
                            but.insert("echeance".into(), d.into());
                        }
                }
                "SessionTarget" if n > 0 => { but.insert("session".into(), n.into()); }
                _ => {}
            }
        }
    }
    if !but.is_empty() { man.reglages.insert("but".into(), but.into()); }
    let mut cols = vec![];
    if let Some(c) = x.un("Collections") {
        for e in c.els().filter(|e| e.nom == "Collection") {
            let n = txt(e, "Title").unwrap_or_default();
            let mut l: Vec<Uuid> = vec![];
            fn va(e: &El, ids: &HashMap<String, Uuid>, l: &mut Vec<Uuid>) {
                for k in ["UUID", "ID"] {
                    if e.nom != "Collection" {
                        if let Some(u) = e.a(k).and_then(|k| ids.get(&k.to_lowercase())) {
                            if !l.contains(u) { l.push(*u) }
                        }
                    }
                }
                if e.els().next().is_none() {
                    if let Some(u) = ids.get(&e.texte().trim().to_lowercase()) { if !l.contains(u) { l.push(*u) } }
                }
                for x in e.els() { va(x, ids, l) }
            }
            va(e, &z.ids, &mut l);
            let g = e.a("Type").unwrap_or("");
            if g == "Binder" || (l.is_empty() && (n.is_empty() || g == "RecentSearch")) { continue }
            if e.un("SearchSettings").is_some() || g.contains("Search") {
                z.perte("", "collection_recherche", 1, n.clone())
            }
            if !l.is_empty() || !g.contains("Search") {
                cols.push(json!({
                    "id": format!("co-{}", cols.len()),
                    "nom": n,
                    "couleur": e.a("Color").and_then(hex).unwrap_or_default(),
                    "ids": l
                }))
            }
        }
    }
    man.reglages.insert("collections".into(), cols.into());
    if let Some(b) = x.un("ProjectBookmarks").or(x.un("Favorites")) {
        let mut l = vec![];
        for e in b.els() {
            let a = ["Destination", "URL", "Path", "UUID"].iter()
                .find_map(|k| txt(e, k).or(e.a(k).map(Into::into)))
                .unwrap_or_else(|| if e.els().next().is_none() { e.texte().trim().into() } else { String::new() });
            let n = txt(e, "Title").unwrap_or_default();
            match z.signet(&n, a.trim()) {
                Some(s) => { l.push(s); z.b.signets += 1 }
                None => {
                    let t = e.texte();
                    z.perte("", "signet", 1, t.split_whitespace().collect::<Vec<_>>().join(" "))
                }
            }
        }
        if !l.is_empty() { man.reglages.insert("signets".into(), l.into()); }
    }
    for (d, n, code) in [
        (Some(dossier.clone()), "Settings/compile.xml", "reglages_compilation"),
        (Some(dossier.clone()), "Settings/Compile Formats", "reglages_compilation"),
        (f.clone(), "writing.history", "historique"),
        (f.clone(), "ProjectNotes", "notes_projet"),
        (Some(dossier.clone()), "Icons", "icones")
    ] {
        let Some(mut p) = d else { continue };
        let mut la = true;
        for s in n.split('/') { match dans(&p, s) { Some(q) => p = q, None => { la = false; break } } }
        if la && (p.is_file() || fichiers(&p).len() > 0) {
            z.perte("", code, 1, p.strip_prefix(&dossier).unwrap_or(&p).display().to_string())
        }
    }
    if !z.inconnus.is_empty() {
        let l: Vec<String> = std::mem::take(&mut z.inconnus).into_iter().collect();
        z.perte("", "elements_inconnus", l.len(), l.join(", "))
    }
    // Dossiers de textes que le classeur ne cite pas : signalés, jamais ignorés.
    if !z.vieux {
        for p in fichiers(&z.data) {
            let n = p.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
            if p.is_dir() && !z.ids
                .contains_key(&n) && fichiers(&p)
                .iter()
                .any(|f| f.metadata().is_ok_and(|m| m.len() > 0)) {
                    z.perte("", "texte_hors_classeur", 1, p.strip_prefix(&dossier).unwrap_or(&p).display().to_string())
                }
        }
    }
    // ——— Écriture ———
    let parent = cible.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
    let tmp = parent.join(format!(".catulla-import-{}", Uuid::new_v4()));
    let r = (|| -> Res<()> {
        fs::create_dir_all(tmp.join("documents"))?;
        for d in docs_base.iter().chain(&z.docs).chain(z.images.iter().map(|x| &x.0)) {
            atomique::ecrire(&tmp.join("documents").join(format!("{}.json", d.id)), &serde_json::to_vec(d)?)?
        }
        let m = tmp.join("medias");
        if !z.medias.is_empty() || !z.images.is_empty() { fs::create_dir_all(&m)? }
        for (i, e, o) in &z.medias { atomique::ecrire(&m.join(format!("{i}.{e}")), o)? }
        for (d, o) in &z.images {
            atomique::ecrire(&m.join(format!("{}.{}", d.id, d.fichier.as_ref().unwrap().ext)), o)?
        }
        for (d, i) in &z.insts {
            let c = tmp.join("instantanes").join(d.to_string());
            fs::create_dir_all(&c)?;
            atomique::ecrire(&c.join(format!("{}.json", i.id)), &serde_json::to_vec(i)?)?
        }
        atomique::ecrire(&tmp.join("projet.json"), &serde_json::to_vec_pretty(&man)?)?;
        if cible.exists() { return err("existe_deja", cible.display()) }
        Ok(fs::rename(&tmp, cible)?)
    })();
    if let Err(e) = r { let _ = fs::remove_dir_all(&tmp); return Err(e) }
    z.b.documents = z.docs.len(); z.b.medias += z.images.len(); Ok(z.b)
}
pub fn est_scriv(c: &Path) -> bool { racine_de(c).is_ok() }
