//! Fiches à découper et plan imprimé : l'histoire étalée sur une table. Rien ici ne passe par les formats du livre.
use super::pdf::q;
use crate::{erreur::{err, Res}, modele::*, projet::Projet};
use serde::Deserialize;
use serde_json::Value;
use std::collections::HashSet;
use uuid::Uuid;
/// Les mots écrits sur le papier viennent de l'interface, comme tout ce qui se lit.
#[derive(Deserialize, Clone, Debug, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Mots { pub sans_titre: String, pub suite: String, /// « {n} mots ».
    pub mots: String, pub un_mot: String, pub etiquette: String, pub statut: String, pub longueur: String }
#[derive(Deserialize, Clone, Debug, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Tirage {
    /// Fiches à découper, sinon le plan.
    pub fiches: bool,
    /// Documents à tirer, avec leurs sous-documents.
    pub ids: Vec<Uuid>,
    /// Fiches par feuille : 2, 4 ou 8.
    pub par_feuille: u8,
    /// Étiquette, statut et nombre de mots.
    pub details: bool,
    pub titre: String,
    pub mots: Mots,
}
struct Ligne {
    titre: String,
    synopsis: String,
    niveau: usize,
    pere: String,
    couleur: String,
    etiquette: String,
    statut: String,
    mots: usize,
    dossier: bool
}
fn valeur(p: &Projet, k: &str, id: &Option<String>) -> (String, String) {
    let l = p.manifeste.reglages.get(k).and_then(Value::as_array);
    let v = id.as_ref().and_then(|i| l?.iter().find(|x| x["id"] == **i));
    let lire = |c: &str| v.and_then(|v| v[c].as_str()).unwrap_or("").to_string();
    // Une couleur vient d'un fichier : seule une vraie couleur entre dans la source.
    let c = lire("couleur");
    let bonne = c.len() == 7 && c.starts_with('#') && c[1..].chars().all(|x| x.is_ascii_hexdigit());
    (lire("nom"), if bonne { c } else { String::new() })
}
fn nom(d: &Document, m: &Mots) -> String {
    let t = d.titre.trim();
    if !t.is_empty() { return t.into() }
    let c = d.corps();
    let c = c.trim().lines().next().unwrap_or("");
    if c.is_empty() { return m.sans_titre.clone() }
    let mut s: String = c.chars().take(60).collect();
    if c.chars().count() > 60 { s.push('…') }
    s
}
fn lignes(p: &Projet, t: &Tirage) -> Vec<Ligne> {
    let voulus: HashSet<Uuid> = t.ids.iter().copied().collect();
    let r = p.manifeste.racines.liste();
    struct V<'a> { p: &'a Projet, t: &'a Tirage, voulus: HashSet<Uuid>, r: [Uuid; 4], l: Vec<Ligne> }
    impl V<'_> {
        /// Rend les mots de la branche : ceux que le livre compte, sous-documents compris.
        fn va(&mut self, n: &Noeud, pris: bool, niveau: usize, pere: &str) -> usize {
            let Some(d) = self.p.docs.get(&n.id) else { return 0 };
            let pris = pris || self.voulus.contains(&n.id);
            let montre = pris && !self.r.contains(&n.id) && d.genre != Genre::Separateur;
            let place = self.l.len();
            let titre = nom(d, &self.t.mots);
            if montre {
                let (etiquette, couleur) = valeur(self.p, "etiquettes", &d.etiquette);
                self.l.push(Ligne {
                    titre: titre.clone(),
                    synopsis: d.synopsis.trim().into(),
                    niveau,
                    pere: pere.into(),
                    couleur,
                    etiquette,
                    statut: valeur(self.p, "statuts", &d.statut).0,
                    mots: 0,
                    dossier: d.genre == Genre::Dossier || !n.enfants.is_empty()
                })
            }
            let dessous = if montre { titre.as_str() } else { "" };
            let e: usize = n.enfants.iter().map(|x| self.va(x, pris, niveau + usize::from(montre), dessous)).sum();
            let siens = compter(&d.corps()).0;
            let comptes = if d.inclure_compilation { siens } else { 0 };
            if montre { self.l[place].mots = e + if n.enfants.is_empty() { siens } else { comptes } }
            e + comptes
        }
    }
    let mut v = V { p, t, voulus, r, l: vec![] };
    for n in &p.manifeste.arbre { v.va(n, false, 0, ""); }
    v.l
}
/// Rien pour un document sans texte : « 0 mots » n'apprend rien.
fn compte(n: usize, m: &Mots) -> String {
    if n == 0 { return String::new() }
    let s = n.to_string();
    let mut g = String::new();
    for (i, c) in s.chars().enumerate() { if i > 0 && (s.len() - i) % 3 == 0 { g.push('\u{202f}') } g.push(c) }
    if n == 1 { m.un_mot.clone() } else { m.mots.replace("{n}", &g) }
}
const TETE: &str = "#set text(font:(\"Noto Serif\",\"Liberation Serif\",\"DejaVu Serif\"),lang:\"fr\",size:10pt,hyphenate:true)\n#let gris=rgb(\"#5c5c5c\")\n#let puce(c)=if c!=\"\"{box(baseline:-0.08em,circle(radius:0.28em,fill:rgb(c),stroke:0.4pt+gris));h(0.4em)}\n";
/// Une fiche trop longue continue sur une autre, jamais coupée en silence. La taille du texte baisse d'abord, de 10 à 8 points.
const FICHES: &str = r##"
#set page(paper:"a4",margin:0mm)
#set par(leading:0.5em,spacing:0.7em,justify:false)
#let marge=8mm
#let large=W - 2*marge
#let corps(t,s)=block(width:large,{set text(size:s);for (i,p) in t.split("\n").enumerate(){if i>0{parbreak()};p}})
#let tete(f,suite)=block(width:large,{puce(f.couleur);text(size:11.5pt,weight:"bold",f.titre);if suite{text(size:9pt,fill:gris," "+SUITE)}})
#let pied(f)=text(size:7.5pt,fill:gris,grid(columns:(1fr,auto),column-gutter:3mm,f.bas,f.numero))
#let combien(mots,s,h)={let a=0;let b=mots.len();while a < b {let c=calc.ceil((a+b)/2);if measure(corps(mots.slice(0,c).join(" "),s)).height <= h {a=c}else{b=c - 1}};a}
#context{
let cartes=()
for f in LISTE{
  let mots=if f.synopsis==""{()}else{f.synopsis.split(" ")}
  let suite=false
  let taille=10pt
  while true{
    let h=H - 2*marge - measure(tete(f,suite)).height - measure(block(width:large,pied(f))).height - 5mm
    if not suite{for s in (10pt,9pt,8pt){taille=s;if mots.len()==0 or combien(mots,s,h)==mots.len(){break}}}
    let n=if mots.len()==0{0}else{calc.max(1,combien(mots,taille,h))}
    cartes.push(block(width:W,height:H,inset:marge,clip:true,{tete(f,suite);v(1.2mm);if n>0{corps(mots.slice(0,n).join(" "),taille)};place(bottom+left,block(width:large,pied(f)))}))
    mots=mots.slice(n)
    suite=true
    if mots.len()==0{break}
  }
}
let trait=(paint:rgb("#8a8a8a"),thickness:0.4pt,dash:"dotted")
grid(columns:(W,)*COLONNES,rows:H,stroke:(x,y)=>(right:if x+1 < COLONNES {trait},bottom:if calc.rem(y+1,RANGS)!=0{trait}),..cartes)
}
"##;
const PLAN: &str = r##"
#set page(paper:"a4",margin:(x:18mm,top:20mm,bottom:18mm),header:text(size:8.5pt,fill:gris,TITRE),footer:align(right,text(size:8.5pt,fill:gris,context[#counter(page).display() / #counter(page).final().first()])))
#set par(leading:0.5em,spacing:0.6em,justify:false)
#let rang(f)=(pad(left:f.niveau*5mm,{puce(f.couleur);text(weight:if f.dossier{"bold"}else{"regular"},f.titre);if f.synopsis!=""{block(above:0.55em,text(size:8.5pt,fill:gris,{for (i,p) in f.synopsis.split("\n").enumerate(){if i>0{linebreak()};p}}))}}),)+if DETAILS{(text(size:8.5pt,f.etiquette),text(size:8.5pt,f.statut),align(right,text(size:8.5pt,f.mots)))}else{()}
#table(columns:if DETAILS{(1fr,28mm,28mm,24mm)}else{(1fr,)},inset:(x:1.5mm,y:2mm),stroke:(x,y)=>(bottom:0.3pt+rgb("#c4c4c4")),..if DETAILS{(table.header(..(none,TETE1,TETE2,align(right,TETE3)).map(x=>text(size:8pt,fill:gris,x))),)}else{()},..LISTE.map(rang).flatten())
"##;
/// La source à composer. Elle se fait avec le projet en main ; la composition, sans lui.
pub fn source(p: &Projet, t: &Tirage) -> Res<String> {
    let l = lignes(p, t);
    if l.is_empty() { return err("livre_vide", "") }
    let total = l.len();
    let bas = |x: &Ligne| [
        x.pere.clone(),
        if t.details { x.etiquette.clone() } else { String::new() },
        if t.details { x.statut.clone() } else { String::new() },
        if t.details { compte(x.mots, &t.mots) } else { String::new() }
    ].into_iter().filter(|s| !s.is_empty()).collect::<Vec<_>>().join(" · ");
    let liste: String = l.iter().enumerate().map(|(i, x)| format!(
        "(titre:{},synopsis:{},niveau:{},couleur:{},etiquette:{},statut:{},mots:{},dossier:{},bas:{},numero:{}),",
        q(&x.titre),
        q(&x.synopsis),
        x.niveau.min(8),
        q(&x.couleur),
        q(&x.etiquette),
        q(&x.statut),
        q(&compte(x.mots, &t.mots)),
        x.dossier,
        q(&bas(x)),
        q(&format!("{} / {total}", i + 1))
    )).collect();
    let mut s = format!("#set document(title:{})\n{TETE}#let LISTE=({liste})\n", q(&t.titre));
    if t.fiches {
        let (colonnes, rangs) = match t.par_feuille { 0..=2 => (1, 2), 3..=4 => (2, 2), _ => (2, 4) };
        s += &format!(
            "#let W={}mm\n#let H={:.3}mm\n#let COLONNES={colonnes}\n#let RANGS={rangs}\n#let SUITE={}\n",
            210 / colonnes,
            // Un cheveu de moins que la feuille : une hauteur arrondie au-dessus pousserait la dernière rangée.
            297.0 / rangs as f32 - 0.01,
            q(&t.mots.suite)
        );
        s += FICHES
    } else {
        s += &format!(
            "#let DETAILS={}\n#let TITRE={}\n#let TETE1={}\n#let TETE2={}\n#let TETE3={}\n",
            t.details,
            q(&t.titre),
            q(&t.mots.etiquette),
            q(&t.mots.statut),
            q(&t.mots.longueur)
        );
        s += PLAN
    }
    Ok(s)
}
