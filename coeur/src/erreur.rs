use serde::Serialize;
/// Erreur transmise à l'interface : un code traduisible et un détail technique.
#[derive(Debug, Serialize, Clone)]
pub struct Erreur { pub code: &'static str, pub detail: String }
pub type Res<T> = Result<T, Erreur>;
pub fn err<T>(code: &'static str, detail: impl ToString) -> Res<T> { Err(Erreur { code, detail: detail.to_string() }) }
impl std::fmt::Display for Erreur {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { write!(f, "{} : {}", self.code, self.detail) }
}
impl std::error::Error for Erreur {}
impl From<std::io::Error> for Erreur {
    fn from(e: std::io::Error) -> Self {
        // ENOSPC 28, EDQUOT 122, EROFS 30
        let code = match e.raw_os_error() { Some(28 | 122) => "disque_plein", Some(30) => "acces_refuse", _ => match e.kind() {
            std::io::ErrorKind::PermissionDenied => "acces_refuse",
            std::io::ErrorKind::NotFound => "introuvable",
            _ => "entree_sortie" } };
        Erreur { code, detail: e.to_string() }
    }
}
impl From<serde_json::Error> for Erreur {
    fn from(e: serde_json::Error) -> Self { Erreur { code: "json_invalide", detail: e.to_string() } }
}
impl From<rusqlite::Error> for Erreur {
    fn from(e: rusqlite::Error) -> Self { Erreur { code: "index", detail: e.to_string() } }
}
impl From<zip::result::ZipError> for Erreur {
    fn from(e: zip::result::ZipError) -> Self {
        match e { zip::result::ZipError::Io(e) => e.into(), e => Erreur { code: "archive", detail: e.to_string() } }
    }
}
