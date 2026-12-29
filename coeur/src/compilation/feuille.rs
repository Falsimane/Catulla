//! La feuille de style qu'un utilisateur ajoute à son livre numérique. Un format peut venir d'ailleurs : elle est relue règle par règle, et rien n'y appelle un fichier ou une adresse.
#[derive(Debug, PartialEq, Default)]
pub struct Lue { pub css: String, /// Ce qui a été laissé de côté : règles et déclarations qui vont chercher ailleurs.
    pub ecartes: Vec<String> }
/// Ligne de la faute, comptée à partir de 1.
#[derive(Debug, PartialEq)] pub struct Faute(pub usize);

struct Lecteur<'a> { s: &'a [char], i: usize, ecartes: Vec<String> }
const INTERDITS: [&str; 8] = [
    "url(",
    "expression(",
    "javascript:",
    "behavior",
    "-moz-binding",
    "image-set(",
    "src(",
    "image("
];
/// Le texte tel qu'un lecteur de livres le comprendra : « \75rl » s'y lit « url ». C'est sous cette forme que l'on cherche ce qui est interdit.
fn sans_echappement(t: &str) -> String {
    let mut l = t.chars().peekable();
    let mut r = String::new();
    while let Some(c) = l.next() {
        if c != '\\' { r.push(c); continue }
        let mut h = String::new();
        while h.len() < 6 {
            match l.next_if(char::is_ascii_hexdigit) { Some(x) => h.push(x), None => break }
        }
        if h.is_empty() { r.extend(l.next()) } else {
            // Un seul blanc ferme le nombre.
            l.next_if(|c| c.is_whitespace());
            r.push(u32::from_str_radix(&h, 16).ok().and_then(char::from_u32).unwrap_or('\u{fffd}'))
        }
    }
    r
}
/// Une barre oblique inverse hors des guillemets : rien d'honnête n'en a besoin dans une valeur.
fn echappe_a_nu(t: &str) -> bool {
    let (mut g, mut l) = (None, t.chars());
    while let Some(c) = l.next() {
        match (g, c) {
            (None, '\\') => return true,
            (Some(_), '\\') => { l.next(); }
            (None, '"' | '\'') => g = Some(c),
            (Some(x), _) if x == c => g = None,
            _ => {}
        }
    }
    false
}
impl Lecteur<'_> {
    fn faute<T>(&self, i: usize) -> Result<T, Faute> {
        Err(Faute(1 + self.s[..i.min(self.s.len())].iter().filter(|c| **c == '\n').count()))
    }
    fn blancs(&mut self) { while self.s.get(self.i).is_some_and(|c| c.is_whitespace()) { self.i += 1 } }
    /// Jusqu'à l'un des caractères de `fins`, hors guillemets et parenthèses. Rend le texte lu et le caractère trouvé.
    fn jusque(&mut self, fins: &[char]) -> Result<(String, Option<char>), Faute> {
        let (debut, mut t, mut paren) = (self.i, String::new(), 0i32);
        while let Some(&c) = self.s.get(self.i) {
            if paren == 0 && fins.contains(&c) { self.i += 1; return Ok((t, Some(c))) }
            match c {
                '"' | '\'' => {
                    let d = self.i;
                    t.push(c);
                    loop {
                        self.i += 1;
                        match self.s.get(self.i) {
                            Some('\\') => {
                                t.push('\\');
                                self.i += 1;
                                if let Some(x) = self.s.get(self.i) { t.push(*x) }
                            }
                            Some(x) if *x == c => { t.push(c); break }
                            Some('\n') | None => return self.faute(d),
                            Some(x) => t.push(*x)
                        }
                    }
                }
                '(' => { paren += 1; t.push(c) }
                ')' => { paren -= 1; if paren < 0 { return self.faute(self.i) } t.push(c) }
                // Une feuille de style n'a pas à fermer la page qui la porte.
                '<' => return self.faute(self.i),
                c => t.push(c)
            }
            self.i += 1
        }
        if paren != 0 { return self.faute(debut) }
        Ok((t, None))
    }
    fn regles(&mut self, dedans: bool) -> Result<String, Faute> {
        let mut r = String::new();
        loop {
            self.blancs();
            if self.i >= self.s.len() { return if dedans { self.faute(self.i) } else { Ok(r) } }
            let d = self.i;
            if self.s[d] == '}' { return if dedans { self.i += 1; Ok(r) } else { self.faute(d) } }
            let (tete, fin) = self.jusque(&['{', ';', '}'])?;
            let tete = tete.split_whitespace().collect::<Vec<_>>().join(" ");
            let bas = tete.to_lowercase();
            match fin {
                // Une instruction sans bloc ne peut être qu'un appel à un autre fichier.
                Some(';') if bas.starts_with('@') => self.ecartes.push(tete),
                Some('{') if bas.starts_with("@media") || bas.starts_with("@supports") => {
                    let c = self.regles(true)?;
                    r += &format!("{tete}{{{c}}}\n")
                }
                Some('{') => {
                    if tete.is_empty() { return self.faute(d) }
                    let c = self.declarations()?;
                    if bas.starts_with('@') || bas
                        .contains(":host") || bas
                        .contains("::slotted") || bas
                        .contains("::part") {
                            self.ecartes.push(tete)
                        } else if !c.is_empty() {
                            r += &format!("{tete}{{{c}}}\n")
                        }
                }
                _ => return self.faute(d)
            }
        }
    }
    fn declarations(&mut self) -> Result<String, Faute> {
        let mut r = String::new();
        loop {
            self.blancs();
            let d = self.i;
            let (t, fin) = self.jusque(&[';', '}', '{'])?;
            if fin.is_none() || fin == Some('{') { return self.faute(d) }
            let t = t.split_whitespace().collect::<Vec<_>>().join(" ");
            if !t.is_empty() {
                let Some((nom, v)) = t.split_once(':') else { return self.faute(d) };
                let (nom, v) = (nom.trim(), v.trim());
                let bon = |c: char| c.is_ascii_alphanumeric() || c == '-';
                if nom.is_empty() || !nom.chars().all(bon) || v.is_empty() { return self.faute(d) }
                let bas = sans_echappement(&t).to_lowercase().replace(' ', "");
                if INTERDITS.iter()
                    .any(|x| bas.contains(x)) || nom.eq_ignore_ascii_case("position") || echappe_a_nu(v) {
                        self.ecartes.push(t.clone())
                    } else {
                        r += &format!("{nom}:{v};")
                    }
            }
            if fin == Some('}') { return Ok(r) }
        }
    }
}
pub fn lire(css: &str) -> Result<Lue, Faute> {
    // Les commentaires s'en vont d'abord ; leurs retours à la ligne restent, pour nommer la bonne ligne.
    let mut s = String::with_capacity(css.len());
    let mut reste = css;
    let mut guillemet = None;
    while let Some(c) = reste.chars().next() {
        if guillemet.is_none() && reste.starts_with("/*") {
            let Some(f) = reste.find("*/") else { return Err(Faute(1 + s.matches('\n').count())) };
            s.extend(reste[..f].chars().filter(|c| *c == '\n'));
            s.push(' ');
            reste = &reste[f + 2..];
            continue
        }
        match guillemet {
            None if c == '"' || c == '\'' => guillemet = Some(c),
            Some(g) if c == g || c == '\n' => guillemet = None,
            _ => {}
        }
        s.push(c);
        reste = &reste[c.len_utf8()..]
    }
    let v: Vec<char> = s.chars().collect();
    let mut l = Lecteur { s: &v, i: 0, ecartes: vec![] };
    let css = l.regles(false)?;
    Ok(Lue { css, ecartes: l.ecartes })
}

#[cfg(test)]
mod essais {
    use super::*;
    #[test] fn une_feuille_ordinaire() {
        let l = lire(
            "/* mes\nréglages */\n.titre { color : #444 ; letter-spacing: .1em }\n@media (min-width: 30em) { p { margin: 0 } }"
        ).unwrap();
        assert_eq!(l.css, ".titre{color:#444;letter-spacing:.1em;}\n@media (min-width: 30em){p{margin:0;}\n}\n");
        assert!(l.ecartes.is_empty());
        assert_eq!(lire("").unwrap(), Lue::default());
        assert_eq!(lire("p{content:\"}\"}").unwrap().css, "p{content:\"}\";}\n");
    }
    #[test] fn les_fautes_disent_leur_ligne() {
        for (t, n) in [
            ("p{color:red", 1),
            ("p{color:red}\n}", 2),
            ("p{color red}", 1),
            ("\n\np{color:}", 3),
            ("p{content:\"a}", 1),
            ("p{margin:calc(1em}", 1),
            ("/* sans fin", 1),
            ("p", 1),
            ("{color:red}", 1),
            ("a{}</style><script>", 1),
            ("@media print{p{margin:0}", 1)
        ] {
            assert_eq!(lire(t), Err(Faute(n)), "{t}")
        }
    }
    #[test] fn rien_ne_va_chercher_ailleurs() {
        let l = lire(
            "@import 'http://a.b/c.css';@font-face{font-family:x;src:url(y)}p{background:URL( 'http://a.b/i.png');color:red}:host{display:none}q{background:\\75rl(x)}r{position:fixed}"
        ).unwrap();
        assert_eq!(l.css, "p{color:red;}\n");
        assert_eq!(l.ecartes.len(), 7, "{:?}", l.ecartes);
        for t in ["http", "url", "position"] { assert!(!l.css.contains(t)) }
        for t in [
            r#"p{background:\75rl("https://exemple.invalid/x")}"#,
            r#"p{background:\000075 rl("https://exemple.invalid/x")}"#,
            r#"p{background:u\rl("https://exemple.invalid/x")}"#,
            r#"p{background:"a" \55 RL("https://exemple.invalid/x")}"#,
            r#"p{background:image("https://exemple.invalid/x")}"#,
            "p{POSITION:fixed}",
            "p{Position : absolute}"
        ] {
            let l = lire(t).unwrap();
            assert!(l.css.is_empty() && l.ecartes.len() == 1, "{t} : {l:?}")
        }
        // Un signe désigné par son numéro, dans des guillemets, reste permis.
        assert_eq!(lire(r#"p::before{content:"\201C\"x"}"#).unwrap().css, "p::before{content:\"\\201C\\\"x\";}\n");
    }
}
