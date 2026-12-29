//! Index de recherche SQLite, hors du projet et toujours reconstructible.
use crate::{erreur::Res, modele::{texte_blocs, Document}};
use rusqlite::{Connection, OptionalExtension};
use serde::Serialize;
use std::{collections::HashMap, fs, path::Path};
use uuid::Uuid;
pub struct Index { db: Connection }
#[derive(Serialize, Debug, Clone)]
pub struct Trouvaille { pub id: Uuid, pub extrait: String }
/// Portées : titre, texte, synopsis, notes, motsCles ; aucune veut dire toutes.
#[derive(serde::Deserialize, Default, Debug, Clone)]
#[serde(default)]
pub struct Options { pub accents: bool, pub portees: Vec<String>, pub manuscrit: bool, /// Sans limite de nombre : la liste sera encore filtrée, ou sert de collection.
    pub tout: bool }
const VERSION: i64 = 2;
impl Index {
    /// Ouvre l'index ; absent, périmé ou abîmé, il est recréé. Le booléen dit s'il a été recréé.
    pub fn ouvrir(chemin: &Path) -> Res<(Self, bool)> {
        if let Some(d) = chemin.parent() { fs::create_dir_all(d)? }
        let existait = chemin.exists();
        if existait { if let Ok(i) = Self::preparer(chemin) { return Ok((i, false)) } }
        for s in ["", "-wal", "-shm"] { let _ = fs::remove_file(format!("{}{s}", chemin.display())); }
        Ok((Self::preparer(chemin)?, true))
    }
    pub fn memoire() -> Res<Self> { Self::schema(Connection::open_in_memory()?) }
    fn preparer(c: &Path) -> Res<Self> {
        let db = Connection::open(c)?;
        let v: i64 = db.query_row("PRAGMA user_version", [], |r| r.get(0))?;
        if v != 0 && v != VERSION { return crate::erreur::err("index", "version") }
        let ok: String = db.query_row("PRAGMA quick_check(1)", [], |r| r.get(0))?;
        if ok != "ok" { return crate::erreur::err("index", ok) }
        Self::schema(db)
    }
    fn schema(db: Connection) -> Res<Self> {
        db.execute_batch(&format!(
            "PRAGMA journal_mode=WAL; PRAGMA synchronous=OFF; PRAGMA user_version={VERSION};
            CREATE TABLE IF NOT EXISTS docs(n INTEGER PRIMARY KEY, id TEXT UNIQUE, empreinte INTEGER);
            CREATE VIRTUAL TABLE IF NOT EXISTS fts USING fts5(titre, texte, synopsis, notes, tokenize='unicode61 remove_diacritics 2', prefix='2 3');"
        ))?;
        Ok(Index { db })
    }
    pub fn synchroniser(&mut self, docs: &HashMap<Uuid, Document>, emp: &HashMap<Uuid, i64>) -> Res<usize> {
        let connus: HashMap<String, i64> = self.db.prepare("SELECT id, empreinte FROM docs")?
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
            .collect::<Result<_, _>>()?;
        self.db.execute_batch("BEGIN")?;
        let mut n = 0;
        for (id, d) in docs {
            let e = emp.get(id).copied().unwrap_or(0);
            if connus.get(&id.to_string()) != Some(&e) { self.mettre(d, e)?; n += 1 }
        }
        for k in connus.keys() { if let Ok(u) = Uuid::parse_str(k) { if !docs.contains_key(&u) { self.retirer(u)? } } }
        self.db.execute_batch("COMMIT")?;
        Ok(n)
    }
    /// Tout ou rien : coupée au milieu, une mise à jour laisserait un texte que l'index croit à jour et ne trouve plus. Peut s'emboîter.
    fn ensemble<T>(&self, f: impl FnOnce() -> Res<T>) -> Res<T> {
        self.db.execute_batch("SAVEPOINT m")?;
        let r = f();
        self.db.execute_batch(if r.is_ok() { "RELEASE m" } else { "ROLLBACK TO m; RELEASE m" })?;
        r
    }
    pub fn retirer(&self, id: Uuid) -> Res<()> { self.ensemble(|| self.oter(id)) }
    fn oter(&self, id: Uuid) -> Res<()> {
        let n: Option<i64> = self.db.query_row(
            "SELECT n FROM docs WHERE id=?",
            [id.to_string()],
            |r| r.get(0)
        ).optional()?;
        if let Some(n) = n {
            self.db.execute("DELETE FROM fts WHERE rowid=?", [n])?;
            self.db.execute("DELETE FROM docs WHERE n=?", [n])?;
        }
        Ok(())
    }
    pub fn mettre(&self, d: &Document, empreinte: i64) -> Res<()> { self.ensemble(|| self.poser(d, empreinte)) }
    fn poser(&self, d: &Document, empreinte: i64) -> Res<()> {
        self.db.prepare_cached(
            "INSERT INTO docs(id,empreinte) VALUES(?1,?2) ON CONFLICT(id) DO UPDATE SET empreinte=?2"
        )?.execute((d.id.to_string(), empreinte))?;
        let n: i64 = self.db.prepare_cached("SELECT n FROM docs WHERE id=?")?.query_row([d.id.to_string()], |r| r.get(0))?;
        self.db.prepare_cached("DELETE FROM fts WHERE rowid=?")?.execute([n])?;
        self.db.prepare_cached(
            "INSERT INTO fts(rowid,titre,texte,synopsis,notes) VALUES(?,?,?,?,?)"
        )?.execute((n, &d.titre, d.texte(), &d.synopsis, texte_blocs(&d.notes)))?;
        Ok(())
    }
    /// Chaque mot est cherché par son début ; une expression entre guillemets, telle quelle.
    pub fn chercher(&self, q: &str, colonnes: &[&str], limite: usize) -> Res<Vec<Trouvaille>> {
        let mut r = requete(q);
        if r.is_empty() { return Ok(vec![]) }
        if !colonnes.is_empty() { r = format!("{{{}}} : ({r})", colonnes.join(" ")) }
        let mut s = self.db.prepare_cached(
            "SELECT docs.id, snippet(fts,-1,char(1),char(2),'…',14) FROM fts JOIN docs ON docs.n=fts.rowid WHERE fts MATCH ? ORDER BY bm25(fts,5.0,1.0,2.0,1.0) LIMIT ?"
        )?;
        let v = s.query_map((r, limite as i64), |r| Ok((r.get::<_, String>(0)?, r.get(1)?)))?
            .filter_map(|x| x.ok())
            .filter_map(|(i, e)| Uuid::parse_str(&i).ok().map(|id| Trouvaille { id, extrait: e }))
            .collect();
        Ok(v)
    }
}
pub fn termes(q: &str) -> Vec<(String, bool)> {
    let q = q.replace(['«', '»', '“', '”'], "\"");
    q.split('"').enumerate().flat_map(|(i, p)| if i % 2 == 1 {
        vec![(p.trim().to_string(), true)]
    } else {
        p.split_whitespace().map(|m| (m.to_string(), false)).collect()
    })
        .filter(|(t, _)| t.chars().any(char::is_alphanumeric)).collect()
}
fn requete(q: &str) -> String {
    termes(q).into_iter().map(|(t, exact)| {
        // L'index garde « œ » tel quel : on cherche les deux écritures.
        let nu = delier(&t); let lie = nu.replace("oe", "œ").replace("Oe", "Œ").replace("OE", "Œ").replace("ae", "æ");
        let f = |x: &str| format!("\"{x}\"{}", if exact { "" } else { "*" });
        if nu == lie { f(&nu) } else { format!("({} OR {})", f(&nu), f(&lie)) }
    }).collect::<Vec<_>>().join(" AND ")
}
fn delier(s: &str) -> String { s.replace('œ', "oe").replace('Œ', "OE").replace('æ', "ae").replace('Æ', "AE") }
/// Ce que le clavier ne distingue pas : apostrophes, espaces de toute sorte, « œ » écrit en deux lettres.
pub fn lisser(s: &str) -> String {
    delier(s).chars().map(|c| match c {
        '’' | '‘' | 'ʼ' => '\'',
        c if c.is_whitespace() && c != '\n' => ' ',
        c => c
    }).collect()
}

/// Minuscules sans accents, pour comparer des noms courts.
pub fn plier(s: &str) -> String {
    s.to_lowercase().chars().flat_map(|c| match c {
        'à' | 'â' | 'ä' | 'á' | 'ã' => "a",
        'é' | 'è' | 'ê' | 'ë' => "e",
        'î' | 'ï' | 'í' => "i",
        'ô' | 'ö' | 'ó' | 'õ' => "o",
        'ù' | 'û' | 'ü' | 'ú' => "u",
        'ç' => "c",
        'ñ' => "n",
        'ÿ' => "y",
        'œ' => "oe",
        'æ' => "ae",
        _ => ""
    }
        .chars().chain(
            if "àâäáãéèêëîïíôöóõùûüúçñÿœæ".contains(c) { None } else { Some(c) }
        ).collect::<Vec<_>>()).collect()
}
/// Vrai si chaque terme commence un mot de `s`.
pub fn contient_mots(s: &str, termes: &[String], accents: bool) -> bool {
    let f = |x: &str| if accents { lisser(x).to_lowercase() } else { plier(&lisser(x)) }; let s = f(s);
    termes.iter().all(|t| {
        let t = f(t);
        s.match_indices(&t).any(|(i, _)| !s[..i].chars().next_back().is_some_and(char::is_alphanumeric))
    })
}
#[cfg(test)]
mod essais {
    use super::*;
    use crate::modele::Genre;
    #[test] fn une_mise_a_jour_coupee_ne_laisse_rien() {
        let mut i = Index::memoire().unwrap();
        let d = Document::nouveau(Genre::Texte, "Marthe");
        i.mettre(&d, 1).unwrap();
        // Le texte ne peut plus s'écrire : l'empreinte ne doit pas dire qu'il l'a été.
        i.db.execute_batch("ALTER TABLE fts RENAME TO ailleurs").unwrap();
        assert!(i.mettre(&d, 2).is_err());
        let e: i64 = i.db.query_row("SELECT empreinte FROM docs", [], |r| r.get(0)).unwrap();
        assert_eq!(e, 1);
        i.db.execute_batch("ALTER TABLE ailleurs RENAME TO fts").unwrap();
        assert_eq!(
            i.synchroniser(&[(d.id, d.clone())].into(), &[(d.id, 2)].into()).unwrap(),
            1,
            "l'ouverture le remet à jour"
        );
        assert_eq!(i.chercher("marthe", &[], 9).unwrap().len(), 1);
    }
}
