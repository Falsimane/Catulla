//! Lecture à voix haute par Speech Dispatcher, le service de parole du bureau. Tout se passe sur l'ordinateur : une prise locale, jamais le réseau.
use crate::erreur::{err, Erreur, Res};
use serde::Serialize;
use std::{
    io::{BufRead, BufReader, Write},
    os::unix::net::UnixStream,
    path::PathBuf,
    process::Command,
    time::{Duration, Instant}
};
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Timbre { pub nom: String, pub langue: String }
/// Prise du service : `SPEECHD_ADDRESS` si elle désigne un fichier local, sinon celle de la session.
fn prise() -> Res<PathBuf> {
    match std::env::var("SPEECHD_ADDRESS") {
        Ok(a) if !a.is_empty() => match a.strip_prefix("unix_socket:").or_else(|| a.strip_prefix("unix_socket")) {
            Some(c) if c.starts_with('/') => return Ok(c.into()),
            _ => return err("voix_absente", a)
        },
        _ => {}
    }
    match std::env::var_os("XDG_RUNTIME_DIR") {
        Some(d) => Ok(PathBuf::from(d).join("speech-dispatcher/speechd.sock")),
        None => err("voix_absente", "")
    }
}
fn perdue(e: impl std::fmt::Display) -> Erreur { Erreur { code: "voix_perdue", detail: e.to_string() } }
pub struct Voix { ecrire: UnixStream, lire: BufReader<UnixStream> }
/// De quoi faire taire la voix pendant qu'elle lit.
pub struct Silence(UnixStream);
impl Silence {
    pub fn taire(&mut self) -> Res<()> { self.0.write_all(b"CANCEL SELF\r\n").map_err(perdue) }
}
impl Voix {
    /// Se relie au service ; s'il dort, le réveille une fois.
    pub fn ouvrir() -> Res<Self> {
        let c = prise()?;
        let s = match UnixStream::connect(&c) {
            Ok(s) => s,
            Err(_) if std::env::var_os("SPEECHD_ADDRESS").is_some() => return err("voix_absente", c.display()),
            Err(_) => {
                let lance = Command::new("speech-dispatcher").arg("--spawn").output();
                if !lance.is_ok_and(|o| o.status.success()) { return err("voix_absente", "") }
                let fin = Instant::now() + Duration::from_secs(4);
                loop {
                    match UnixStream::connect(&c) {
                        Ok(s) => break s,
                        Err(_) if Instant::now() < fin => std::thread::sleep(Duration::from_millis(100)),
                        Err(e) => return err("voix_absente", e)
                    }
                }
            }
        };
        s.set_write_timeout(Some(Duration::from_secs(5)))?;
        let mut v = Voix { lire: BufReader::new(s.try_clone()?), ecrire: s };
        v.demander("SET SELF CLIENT_NAME lecteur:catulla:texte")?;
        v.demander("SET SELF NOTIFICATION ALL ON")?;
        Ok(v)
    }
    pub fn silence(&self) -> Res<Silence> { Ok(Silence(self.ecrire.try_clone()?)) }
    fn attendre(&self, d: Duration) -> Res<()> { self.lire.get_ref().set_read_timeout(Some(d)).map_err(perdue) }
    /// Une réponse entière : son code, et le texte de chaque ligne.
    fn reponse(&mut self) -> Res<(u16, Vec<String>)> {
        let mut l = vec![];
        loop {
            let mut s = String::new();
            if self.lire.read_line(&mut s).map_err(perdue)? == 0 { return Err(perdue("fin")) }
            let s = s.trim_end();
            let code = s.get(..3).and_then(|c| c.parse::<u16>().ok()).ok_or_else(|| perdue(s))?;
            l.push(s.get(4..).unwrap_or("").to_string());
            if s.as_bytes().get(3) != Some(&b'-') { return Ok((code, l)) }
        }
    }
    /// Réponse à une commande ; les nouvelles d'une lecture passée (7xx) ne la regardent pas.
    fn reponse_seche(&mut self) -> Res<Vec<String>> {
        loop {
            let (c, l) = self.reponse()?;
            match c {
                700..=799 => continue,
                200..=299 => return Ok(l),
                _ => return err("voix_refus", format!("{c} {}", l.join(" ")))
            }
        }
    }
    fn demander(&mut self, c: &str) -> Res<Vec<String>> {
        self.attendre(Duration::from_secs(8))?;
        self.ecrire.write_all(format!("{c}\r\n").as_bytes()).map_err(perdue)?;
        self.reponse_seche()
    }
    /// Les timbres de cette langue, ou tous. Un nom qui ne peut pas se redemander est laissé de côté.
    pub fn timbres(&mut self, langue: &str) -> Res<Vec<Timbre>> {
        let l = self.demander("LIST SYNTHESIS_VOICES")?;
        let n = l.len().saturating_sub(1);
        Ok(l.into_iter().take(n).filter_map(|x| {
            let mut c = x.split('\t');
            let (nom, g) = (c.next()?.trim().to_string(), c.next().unwrap_or("").trim().to_lowercase());
            let garde = !nom.is_empty()
                && !nom.contains(char::is_control)
                && (langue.is_empty() || g.split(['-', '_']).next() == Some(langue));
            garde.then_some(Timbre { nom, langue: g })
        }).collect())
    }
    /// `vitesse` va de -100 à 100. Un timbre inconnu du service n'empêche pas de lire.
    pub fn regler(&mut self, langue: &str, vitesse: i32, timbre: &str) -> Res<()> {
        let g: String = langue.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').take(12).collect();
        if !g.is_empty() { self.demander(&format!("SET SELF LANGUAGE {g}"))?; }
        self.demander(&format!("SET SELF RATE {}", vitesse.clamp(-100, 100)))?;
        if !timbre.is_empty() && !timbre.contains(char::is_control) {
            match self.demander(&format!("SET SELF SYNTHESIS_VOICE {timbre}")) {
                Err(e) if e.code == "voix_refus" => {}
                r => { r?; }
            }
        }
        Ok(())
    }
    /// Lit une phrase et attend la fin. Rend faux si l'on a fait taire la voix.
    pub fn dire(&mut self, texte: &str) -> Res<bool> {
        let t: String = texte.chars().map(|c| if c.is_control() { ' ' } else { c }).collect();
        let t = t.trim();
        if !t.chars().any(char::is_alphanumeric) { return Ok(true) }
        self.demander("SPEAK")?;
        // Une ligne qui commence par un point en porte deux : un point seul finit le message.
        let p = if t.starts_with('.') { "." } else { "" };
        self.ecrire.write_all(format!("{p}{t}\r\n.\r\n").as_bytes()).map_err(perdue)?;
        let id = self.reponse_seche()?.first().cloned().unwrap_or_default();
        // Même très lente, une voix dit plus de trois signes par seconde.
        self.attendre(Duration::from_secs(15 + t.chars().count() as u64 / 3))?;
        loop {
            let (c, l) = self.reponse()?;
            if (200..300).contains(&c) { continue }
            if l.first() != Some(&id) { if c >= 300 && c < 700 { return err("voix_refus", l.join(" ")) } continue }
            match c { 702 => return Ok(true), 703 => return Ok(false), _ => {} }
        }
    }
}
