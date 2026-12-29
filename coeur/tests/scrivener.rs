//! Import RTF et import d'un projet Scrivener 3, sur un projet écrit ici à la manière du logiciel : aucun texte ni fichier de lui.
use coeur::{echange::{rtf::{self, Contexte}, scriv}, modele::*, projet::*};
use serde_json::{json, Value};
use std::{fs, path::{Path, PathBuf}};
use uuid::Uuid;
fn lieux(d: &Path) -> Lieux { Lieux { cache: d.join("cache"), archives: d.join("archives") } }
fn simple(o: &str) -> rtf::Rtf { rtf::lire(o.as_bytes(), &Contexte::default()).unwrap() }
fn brut(b: &Value) -> String {
    if b["type"] == "separateur" {
        "---".into()
    } else {
        texte_blocs(std::slice::from_ref(b)).trim_end_matches('\n').into()
    }
}
fn marques<'a>(b: &'a [Value], t: &str) -> Vec<&'a Value> {
    fn va<'a>(v: &'a Value, t: &str, r: &mut Option<Vec<&'a Value>>) {
        if v["text"] == t { *r = Some(v["marks"].as_array().map_or(vec![], |m| m.iter().collect())) }
        if let Some(c) = v["content"].as_array() { c.iter().for_each(|x| va(x, t, r)) }
    }
    let mut r = None;
    b.iter().for_each(|x| va(x, t, &mut r));
    r.unwrap_or_else(|| panic!("« {t} » absent de {b:#?}"))
}
fn noms(m: &[&Value]) -> Vec<String> { m.iter().map(|x| x["type"].as_str().unwrap().to_string()).collect() }
#[test] fn rtf_de_macos() {
    // Retour à la ligne échappé pour un paragraphe, `\uc0`, fond blanc posé partout.
    let r = simple(
        "{\\rtf1\\ansi\\ansicpg1252\\cocoartf2580\n{\\fonttbl\\f0\\froman\\fcharset0 Palatino-Roman;\\f1\\froman\\fcharset0 Palatino-Italic;}\n{\\colortbl;\\red255\\green255\\blue255;\\red0\\green0\\blue0;\\red250\\green240\\blue90;}\n{\\*\\expandedcolortbl;;\\cssrgb\\c0\\c0\\c0;}\n\\pard\\tx360\\fi360\\pardirnatural\\partightenfactor0\n\n\\f0\\fs26 \\cf2 \\cb1 Elle ouvrit \\'e0 \\uc0\\u233 t\\u233 , \n\\f1\\i lentement\n\\f0\\i0 , la porte\\'85\\\n\\pard\\qc\\cf2 *\\'a0*\\'a0*\\\n\\pard\\cf2 Le \\cb3 mot jaune\\cb1  et le \\b gras\\b0 .\\\n\\\nApr\\'e8s un blanc.}"
    );
    assert_eq!(
        r.blocs.iter().map(brut).collect::<Vec<_>>(),
        ["Elle ouvrit à été, lentement, la porte…", "---", "Le mot jaune et le gras.", "", "Après un blanc."],
        "{:#?}",
        r.blocs
    );
    assert_eq!(noms(&marques(&r.blocs, "lentement")), ["italique"]);
    assert_eq!(marques(&r.blocs, "mot jaune")[0], &json!({"type": "surligne", "attrs": {"couleur": "jaune"}}));
    assert!(marques(&r.blocs, "Après un blanc.").is_empty());
    assert!(r.avis.is_empty(), "{:?}", r.avis);
}
#[test] fn rtf_de_word() {
    let r = simple(
        r#"{\rtf1\ansi\ansicpg1252\deff0{\fonttbl{\f0\fnil\fcharset0 Times;}{\f1\fnil\fcharset204 Arial;}{\f2\fnil\fcharset2 Symbol;}}{\stylesheet{\s0 Normal;}{\s1\sbasedon0\b heading 1;}{\s2 Block Quote;}{\*\cs10 Default;}}{\info{\title Secret}{\author X}}{\header Tête\par}
\pard\s1\b Chapitre un\par\pard\plain\s2 Cit\'e9\par\pard\s0 Une\~note{\super{\footnote\pard {\super\chftn} Bas {\i de} page.\par}} ici, \f1\'cc\'ee\f0  et \u8364? \u-10179?\u-8704?.\par{\listtext\'95\tab}puce\par{\listtext 2.\tab}deux\par
\trowd\intbl a\cell b\cell\row\pard fin {\field{\*\fldinst{HYPERLINK "https://exemple.fr/a"}}{\fldrslt{\ul\cf1 lien}}}{\field{\*\fldinst PAGE}{\fldrslt 7}}{\*\inconnu caché}{\v invisible}\page {\pict\wmetafile8 0102}\par}"#
    );
    assert_eq!(
        r.blocs.iter().map(brut).collect::<Vec<_>>(),
        [
            "Chapitre un",
            "Cité",
            "Une\u{a0}note Bas de page.  ici, Мо et € 😀.",
            "– puce",
            "2. deux",
            "a\tb",
            "fin lien7"
        ],
        "{:#?}",
        r.blocs
    );
    assert_eq!(r.niveaux, [1, 0, 0, 0, 0, 0, 0]);
    assert_eq!(
        (r.blocs[0]["attrs"]["style"].as_str(), r.blocs[1]["attrs"]["style"].as_str()),
        (Some("titre"), Some("citation"))
    );
    assert!(marques(&r.blocs, "Chapitre un").is_empty(), "le gras vient du style");
    assert_eq!(marques(&r.blocs, "lien"), [&json!({"type": "lien", "attrs": {"href": "https://exemple.fr/a"}})]);
    assert_eq!((r.avis["listes"], r.avis["tableaux"], r.avis["images_refusees"], r.avis["sauts"]), (2, 1, 1, 1));
}
#[test] fn rtf_annotations_et_abime() {
    let r = simple(
        r"{\rtf1\ansi Il partit\{\\Scrv_annot \\color=\{\\R=1.0\\G=0.0\\B=0.0\} \\text=vérifier la date\\end_Scrv_annot\} hier\{\\Scrv_fn=Une note \i vive\i0 .\\end_Scrv_fn\}.\par\{\\Scrv_annot \\text=seule\\end_Scrv_annot\}\par}".replace("é", "\\'e9").as_str()
    );
    assert_eq!(r.blocs.len(), 1, "{:#?}", r.blocs);
    assert_eq!(texte_blocs(&r.blocs), "Il partit hier Une note vive. .\n");
    assert_eq!(marques(&r.blocs, "partit")[0]["attrs"]["texte"], "vérifier la date");
    assert_eq!(commentaires(&r.blocs).iter().map(|x| x.1.as_str()).collect::<Vec<_>>(), ["vérifier la date", "seule"]);
    for x in ["", "bonjour", "{\\rt"] {
        assert_eq!(rtf::lire(x.as_bytes(), &Contexte::default()).unwrap_err().code, "rtf_invalide")
    }
    // Fichier coupé, accolades en trop, commandes absurdes : du texte ou une erreur, jamais un arrêt.
    let bon = r"{\rtf1\ansi{\fonttbl{\f0 A;}}\b Un {\i deux {\footnote trois}} \'e9\u233 e quatre{\field{\*\fldinst{HYPERLINK scrivcmt://1}}{\fldrslt x}}\par}";
    for n in 0..bon.len() {
        if bon.is_char_boundary(n) { let _ = rtf::lire(bon[..n].as_bytes(), &Contexte::default()); }
    }
    simple(r"{\rtf1 a}}}}{{{\bin999999 b\u99999999 \'zz\cell\row\fldrslt}");
    let p = "{\\rtf1".to_string() + &"{".repeat(3000);
    assert!(rtf::lire(p.as_bytes(), &Contexte::default()).is_err());
}
struct Faux { d: tempfile::TempDir, s: PathBuf }
const U: [&str; 12] = [
    "0A000000-0000-4000-8000-000000000001",
    "0A000000-0000-4000-8000-000000000002",
    "0A000000-0000-4000-8000-000000000003",
    "0A000000-0000-4000-8000-000000000004",
    "0A000000-0000-4000-8000-000000000005",
    "0A000000-0000-4000-8000-000000000006",
    "0A000000-0000-4000-8000-000000000007",
    "0A000000-0000-4000-8000-000000000008",
    "0A000000-0000-4000-8000-000000000009",
    "0A000000-0000-4000-8000-00000000000A",
    "0A000000-0000-4000-8000-00000000000B",
    "0A000000-0000-4000-8000-00000000000C"
];
const PNG: &[u8] = b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\x01\0\0\0\x01\x08\x06\0\0\0\x1f\x15\xc4\x89";
fn u(n: usize) -> Uuid { Uuid::parse_str(U[n]).unwrap() }
fn faux() -> Faux {
    let d = tempfile::tempdir().unwrap();
    let s = d.path().join("Marée.scriv");
    let w = |c: String,
    o: &[u8]| { let p = s.join(c); fs::create_dir_all(p.parent().unwrap()).unwrap(); fs::write(p, o).unwrap() };
    let data = |n: usize,
    f: &str| format!("Files/Data/{}/{f}", U[n]);
    let hex: String = PNG.iter().map(|b| format!("{b:02x}")).collect();
    w("Marée.scrivx".into(), format!(
        r##"<?xml version="1.0" encoding="UTF-8"?>
<ScrivenerProject Template="No" Version="2.0" Identifier="X" Creator="TEST" Author="A. Nonyme"><Binder>
<BinderItem UUID="{0}" Type="DraftFolder" Created="2021-03-15 11:06:57 -0400" Modified="2021-03-16 09:00:00 +0100"><Title>Marée</Title><MetaData><IncludeInCompile>Yes</IncludeInCompile></MetaData><Children>
 <BinderItem UUID="{1}" Type="Folder"><Title>Chapitre &amp; port</Title><MetaData><LabelID>2</LabelID><StatusID>1</StatusID><IncludeInCompile>Yes</IncludeInCompile><SectionType>AA-1</SectionType></MetaData><Children>
  <BinderItem UUID="{2}" Type="Text" Created="2020-02-29 23:30:00 +0000"><Title>La gare</Title><MetaData><LabelID>-1</LabelID><StatusID>9</StatusID><IncludeInCompile>No</IncludeInCompile><SectionType>BB-2</SectionType><IconFileName>rouge</IconFileName><CustomMetaData><MetaDataItem><FieldID>lieu</FieldID><Value>Brest</Value></MetaDataItem><MetaDataItem><FieldID>vu</FieldID><Value>Yes</Value></MetaDataItem><MetaDataItem><FieldID>arc</FieldID><Value>1</Value></MetaDataItem><MetaDataItem><FieldID>jour</FieldID><Value>1923-05-01 00:00:00 +0000</Value></MetaDataItem><MetaDataItem><FieldID>absent</FieldID><Value>x</Value></MetaDataItem></CustomMetaData></MetaData><Keywords><KeywordID>7</KeywordID><KeywordID>8</KeywordID></Keywords><Targets><Target Type="Words">500</Target></Targets><Bookmarks><Bookmark><Title>Horaires</Title><Destination>https://exemple.fr/h</Destination></Bookmark><Bookmark><Title>Quai</Title><Destination>scrivlnk://{2}</Destination></Bookmark><Bookmark><Title>Ailleurs</Title><Destination>inconnu:1</Destination></Bookmark></Bookmarks><Mystere/></BinderItem>
  <BinderItem UUID="{3}" Type="Text"><Title></Title><MetaData><IncludeInCompile>Yes</IncludeInCompile></MetaData></BinderItem></Children></BinderItem></Children></BinderItem>
<BinderItem UUID="{4}" Type="Folder"><Title>Personnages</Title><MetaData/></BinderItem>
<BinderItem UUID="{5}" Type="ResearchFolder"><Title>Documentation</Title><Children><BinderItem UUID="{6}" Type="Image"><Title>Carte</Title><MetaData><FileExtension>png</FileExtension></MetaData></BinderItem><BinderItem UUID="{7}" Type="WebArchive"><Title>Page</Title></BinderItem></Children></BinderItem>
<BinderItem UUID="{8}" Type="Folder"><Title>Fiches types</Title></BinderItem>
<BinderItem UUID="{9}" Type="TrashFolder"><Title>Corbeille</Title><Children><BinderItem UUID="{10}" Type="Text"><Title>Jeté</Title></BinderItem></Children></BinderItem></Binder>
<TemplateFolderUUID>{8}</TemplateFolderUUID>
<Collections><Collection Type="Binder"><Title>Binder</Title></Collection><Collection Type="Arbitrary" ID="C1" Color="0.0 0.5 1.0"><Title>Paul</Title><BinderUUIDs><BinderUUID>{3}</BinderUUID><BinderUUID>{2}</BinderUUID></BinderUUIDs></Collection><Collection Type="SavedSearch" ID="C2"><Title>À revoir</Title><SearchSettings/></Collection></Collections>
<LabelSettings><Title>Label</Title><DefaultLabelID>-1</DefaultLabelID><Labels><Label ID="-1">No Label</Label><Label ID="2" Color="1.0 0.5 0.0">Paul</Label></Labels></LabelSettings>
<StatusSettings><Title>Status</Title><StatusItems><Status ID="-1">No Status</Status><Status ID="1">Relu</Status></StatusItems></StatusSettings>
<Keywords><Keyword ID="7"><Title>mer</Title><Color>0.0 0.0 1.0</Color><Children><Keyword ID="8"><Title>tempête</Title></Keyword></Children></Keyword></Keywords>
<SectionTypes><TypeDefinitions><Type ID="AA-1">Chapter Heading</Type><Type ID="BB-2">Lettre</Type></TypeDefinitions></SectionTypes>
<CustomMetaDataSettings><MetaDataField ID="lieu" Type="Text"><Title>Lieu</Title></MetaDataField><MetaDataField ID="vu" Type="Checkbox"><Title>Vu</Title></MetaDataField><MetaDataField ID="arc" Type="List"><Title>Arc</Title><ListOptions><Option ID="0">Paix</Option><Option ID="1">Guerre</Option></ListOptions></MetaDataField><MetaDataField ID="jour" Type="Date"><Title>Jour</Title></MetaDataField></CustomMetaDataSettings>
<ProjectTargets><DraftTarget Type="Words" Deadline="2027-06-30 00:00:00 +0000">80000</DraftTarget><SessionTarget Type="Words">500</SessionTarget></ProjectTargets></ScrivenerProject>"##,
        U[0],
        U[1],
        U[2],
        U[3],
        U[4],
        U[5],
        U[6],
        U[7],
        U[8],
        U[9],
        U[10]
    ).as_bytes());
    w(data(2, "content.rtf"), format!(
        r#"{{\rtf1\ansi\ansicpg1252 Le <$Scr_Cs::1>train<!$Scr_Cs::1> {{\field{{\*\fldinst{{HYPERLINK "scrivcmt://CC-1"}}}}{{\fldrslt entra en \b gare}}}} et {{\field{{\*\fldinst{{HYPERLINK "scrivcmt://FF-1"}}}}{{\fldrslt siffla}}}}.\par <$Scr_Ps::0>Cit\'e9 un.\par Cit\'e9 deux.<!$Scr_Ps::0>\par Voir {{\field{{\*\fldinst{{HYPERLINK "scrivlnk://{}"}}}}{{\fldrslt la carte}}}} ou {{\field{{\*\fldinst{{HYPERLINK "scrivlnk://DEAD"}}}}{{\fldrslt rien}}}}.\par {{\pict\pngblip {hex}}}\par}}"#,
        U[6]
    ).as_bytes());
    w(
        data(2, "content.comments"),
        r#"<?xml version="1.0" encoding="UTF-8"?><Comments><Comment ID="CC-1" Color="1 1 0"><![CDATA[{\rtf1\ansi\ansicpg1252 Quelle gare\~?\par V\'e9rifier.}]]></Comment><Comment ID="FF-1" Footnote="Yes"><![CDATA[{\rtf1\ansi Deux {\i fois}.}]]></Comment><Comment ID="ZZ-9">Oubliée</Comment></Comments>"#.as_bytes()
    );
    w(
        data(2, "content.styles"),
        br#"<Styles><Style ID="S-1" Name="Block Quote" Type="Paragraph"/><Style ID="S-2" Name="Emphasis" Type="Character"/></Styles>"#
    );
    w(data(2, "synopsis.txt"), "Paul arrive.\r\nIl pleut.".as_bytes());
    w(data(2, "notes.rtf"), br"{\rtf1\ansi Penser au quai.}");
    w(data(3, "content.rtf"), br"{\rtf1\ansi Sans titre.}");
    w(data(6, "content.png"), PNG);
    w(data(7, "content.webarchive"), b"xx");
    w(data(10, "content.rtf"), br"{\rtf1\ansi Vieux.}");
    w(data(11, "content.rtf"), br"{\rtf1\ansi Perdu.}");
    w(
        format!("Snapshots/{}.snapshots/index.xml", U[2]),
        br#"<SnapshotIndexes><Snapshot Date="2021-01-02 03:04:05 +0000"><Title>Avant coupe</Title></Snapshot><Snapshot Date="2019-01-01 00:00:00 +0000"><Title>Envole</Title></Snapshot></SnapshotIndexes>"#
    );
    w(format!("Snapshots/{}.snapshots/2021-01-02-03-04-05-+0000.rtf", U[2]), br"{\rtf1\ansi Le vieux train.}");
    w("Settings/compile.xml".into(), b"<x/>");
    Faux { d, s }
}
fn empreintes(d: &Path) -> Vec<(PathBuf, Vec<u8>, std::time::SystemTime)> {
    let mut v = vec![];
    let mut p = vec![d.to_path_buf()];
    while let Some(x) = p.pop() {
        for e in fs::read_dir(x).unwrap().flatten() {
            if e.path().is_dir() {
                p.push(e.path())
            } else {
                v.push((e.path(), fs::read(e.path()).unwrap(), e.metadata().unwrap().modified().unwrap()))
            }
        }
    }
    v.sort();
    v
}
#[test] fn projet_scrivener_repris() {
    let f = faux();
    let avant = empreintes(&f.s);
    let cible = f.d.path().join("Marée.catulla");
    let b = scriv::importer(&f.s, &cible, "Images du texte").unwrap();
    assert_eq!(empreintes(&f.s), avant, "le projet d'origine n'est que lu");
    let (p, r) = Projet::ouvrir(&cible, false, lieux(f.d.path())).unwrap();
    assert!(!r.migre && r.recuperes.is_empty() && r.manquants.is_empty() && r.illisibles.is_empty(), "{r:?}");
    let m = &p.manifeste;
    let t = |i: usize| p.doc(u(i)).unwrap();
    // Arborescence : rôles, ordre, premier niveau libre.
    assert_eq!((m.titre.as_str(), m.auteur.as_str()), ("Marée", "A. Nonyme"));
    assert_eq!(
        m.arbre.iter().map(|n| p.doc(n.id).unwrap().titre.as_str()).collect::<Vec<_>>(),
        ["Marée", "Personnages", "Documentation", "Fiches types", "Corbeille"]
    );
    assert_eq!(m.racines.liste(), [u(0), u(5), u(8), u(9)]);
    assert_eq!(m.arbre[0].enfants[0].id, u(1));
    assert_eq!(m.arbre[0].enfants[0].enfants.iter().map(|n| n.id).collect::<Vec<_>>(), [u(2), u(3)]);
    assert_eq!(m.arbre[4].enfants[0].id, u(10));
    assert_eq!(t(1).genre, Genre::Dossier);
    // Propriétés.
    let l = |k: &str,
    id: &Option<String>| {
        let i = id.clone().unwrap();
        m.reglages[k].as_array().unwrap().iter().find(|x| x["id"] == i.as_str()).unwrap().clone()
    };
    assert_eq!(l("etiquettes", &t(1).etiquette), json!({"id": "et-2", "nom": "Paul", "couleur": "#ff8000"}));
    assert_eq!(l("statuts", &t(1).statut)["nom"], "Relu");
    assert_eq!(t(1).type_section.as_deref(), Some("chapitre"));
    assert_eq!(l("typesSection", &t(2).type_section)["nom"], "Lettre");
    assert_eq!(
        (t(2).etiquette.clone(), t(2).statut.clone(), t(2).inclure_compilation, t(3).inclure_compilation),
        (None, None, false, true)
    );
    assert_eq!(t(2).mots_cles, ["mc-7", "mc-8"]);
    assert_eq!(l("motsCles", &Some("mc-8".into()))["parent"], "mc-7");
    assert_eq!(t(2).objectif, Some(json!({"min": 500})));
    assert_eq!((t(0).cree, t(2).cree), (1615820817000, 1583019000000));
    assert_eq!(t(2).synopsis, "Paul arrive.\nIl pleut.");
    assert_eq!(Value::from(t(2).champs.clone()), json!({
        "ch-lieu": "Brest",
        "ch-vu": true,
        "ch-arc": "o1",
        "ch-jour": "1923-05-01"
    }));
    assert_eq!(m.reglages["champs"][2], json!({
        "id": "ch-arc",
        "nom": "Arc",
        "genre": "liste",
        "options": [{"id": "o0", "nom": "Paix"}, {"id": "o1", "nom": "Guerre"}]
    }));
    assert_eq!(m.reglages["but"], json!({"mots": 80000, "echeance": "2027-06-30", "session": 500}));
    assert_eq!(m.reglages["collections"], json!([{
        "id": "co-0",
        "nom": "Paul",
        "couleur": "#0080ff",
        "ids": [u(3), u(2)]
    }]));
    // Texte : commentaire, note, styles, liens, image.
    let c = &t(2).contenu;
    assert_eq!(
        c.iter().map(brut).collect::<Vec<_>>(),
        [
            "Le train entra en gare et siffla Deux fois. .",
            "Cité un.",
            "Cité deux.",
            "Voir la carte ou rien.",
            "[Image : image-1.png]"
        ],
        "{c:#?}"
    );
    assert_eq!(
        c.iter().map(|b| b["attrs"]["style"].as_str().unwrap()).collect::<Vec<_>>(),
        ["corps", "citation", "citation", "corps", "corps"]
    );
    assert_eq!(noms(&marques(c, "train")), ["italique"]);
    assert_eq!(noms(&marques(c, "gare")), ["commentaire", "gras"]);
    assert_eq!(commentaires(c).iter().map(|x| x.1.as_str()).collect::<Vec<_>>(), ["Quelle gare\u{a0}?\nVérifier."]);
    assert_eq!(noms(&marques(c, "fois")), ["italique"]);
    assert_eq!(marques(c, "la carte")[0]["attrs"]["href"], format!("catulla:{}", u(6)));
    assert!(marques(c, " ou rien.").is_empty());
    assert_eq!(texte_blocs(&t(2).notes), "Penser au quai.\nOubliée\n");
    assert_eq!(texte_blocs(&t(3).contenu), "Sans titre.\n");
    let image = m.arbre[2].enfants.last().unwrap();
    assert_eq!(p.doc(image.id).unwrap().titre, "Images du texte");
    assert_eq!(p.media(image.enfants[0].id).unwrap(), PNG);
    assert_eq!(p.media(u(6)).unwrap(), PNG);
    assert_eq!(t(6).genre, Genre::Media);
    let i = p.instantanes(u(2)).unwrap();
    assert_eq!(i.iter().map(|x| (x.titre.as_str(), x.date)).collect::<Vec<_>>(), [("Avant coupe", 1609556645000)]);
    assert_eq!(p.instantane(u(2), i[0].id).unwrap().document.corps(), "Le vieux train.\n");
    assert_eq!(p.chercher("quelle gare", &Default::default()).unwrap().len(), 1, "un commentaire se cherche");
    assert_eq!((b.documents, b.instantanes, b.medias, b.commentaires, b.notes), (11, 1, 2, 1, 1));
    // Journal : tout ce qui manque, avec son emplacement.
    let a = |c: &str| b.journal.iter()
        .filter(|x| x.code == c)
        .map(|x| (x.chemin.as_str(), x.detail.as_str()))
        .collect::<Vec<_>>();
    let gare = "Marée / Chapitre & port / La gare";
    assert_eq!(a("signet"), [(gare, "Ailleurs → inconnu:1")]);
    assert_eq!(serde_json::json!(t(2).signets), serde_json::json!([
        {"genre": "lien", "cible": "https://exemple.fr/h", "titre": "Horaires"},
        {"genre": "doc", "cible": t(2).id}
    ]));
    assert_eq!(b.signets, 2);
    assert_eq!(a("champ_illisible"), [(gare, "absent : x")]);
    assert_eq!(a("icone"), [(gare, "rouge")]);
    assert_eq!(a("commentaire_detache"), [(gare, "Oubliée")]);
    assert_eq!(a("liens_perdus"), [(gare, "")]);
    assert_eq!(a("images"), [(gare, "")]);
    assert_eq!(a("instantane_absent"), [(gare, "2019-01-01 00:00:00 +0000")]);
    assert_eq!(a("fichier_non_repris"), [("Documentation / Page", format!(
        "Files/Data/{}/content.webarchive",
        U[7]
    ).as_str())]);
    assert_eq!(a("texte_hors_classeur"), [("", format!("Files/Data/{}", U[11]).as_str())]);
    assert_eq!(a("collection_recherche"), [("", "À revoir")]);
    assert_eq!(a("reglages_compilation"), [("", "Settings/compile.xml")]);
    assert_eq!(a("elements_inconnus"), [("", "Mystere")]);
}
#[test] fn projet_scrivener_refuse() {
    let f = faux();
    let c = f.d.path().join("A.catulla");
    let code = |s: &Path,
    c: &Path| scriv::importer(s, c, "I").unwrap_err().code;
    fs::create_dir(&c).unwrap();
    assert_eq!(code(&f.s, &c), "existe_deja");
    fs::remove_dir(&c).unwrap();
    assert_eq!(code(f.d.path(), &c), "pas_un_scriv");
    assert!(scriv::importer(&f.s.join("Marée.scrivx"), &c, "I").is_ok(), "le fichier .scrivx convient aussi");
    let x = f.s.join("Marée.scrivx");
    let bon = fs::read_to_string(&x).unwrap();
    let c = f.d.path().join("B.catulla");
    fs::write(&x, &bon[..bon.len() / 2]).unwrap();
    assert_eq!(code(&f.s, &c), "scriv_invalide");
    fs::write(&x, "<autre/>").unwrap();
    assert_eq!(code(&f.s, &c), "scriv_invalide");
    assert!(!c.exists());
    assert!(
        fs::read_dir(f.d.path()).unwrap()
            .flatten()
            .all(|e| !e.file_name().to_string_lossy().starts_with(".catulla-import")),
        "rien d'inachevé ne reste"
    );
}
/// Un dossier peut contenir plusieurs fichiers `.scrivx`, laissés par une copie : on ne devine pas lequel est le bon.
#[test] fn plusieurs_scrivx() {
    let f = faux();
    let titre = |s: &Path, n: &str| {
        let c = f.d.path().join(n);
        scriv::importer(s, &c, "I").map(|_| {
            let m: Value = serde_json::from_slice(&fs::read(c.join("projet.json")).unwrap()).unwrap();
            m["auteur"].as_str().unwrap().to_string()
        }).map_err(|e| e.code)
    };
    let bon = fs::read_to_string(f.s.join("Marée.scrivx")).unwrap();
    let ancien = f.s.join("Ancien.scrivx");
    fs::write(&ancien, bon.replace("A. Nonyme", "Ancienne copie")).unwrap();
    assert_eq!(titre(&f.s, "A.catulla").unwrap(), "A. Nonyme", "celui qui porte le nom du dossier");
    assert_eq!(titre(&ancien, "B.catulla").unwrap(), "Ancienne copie", "celui que l'on désigne");
    fs::rename(f.s.join("Marée.scrivx"), f.s.join("Autre.scrivx")).unwrap();
    assert_eq!(titre(&f.s, "C.catulla").unwrap_err(), "scriv_plusieurs");
    assert!(!f.d.path().join("C.catulla").exists());
}
/// Rien ne s'écrit dans le projet d'origine, même si l'on y désigne la destination.
#[test] fn jamais_dans_l_original() {
    let f = faux();
    let avant = empreintes(&f.s);
    for c in [f.s.join("Neuf.catulla"), f.s.join("Files/Neuf.catulla")] {
        assert_eq!(scriv::importer(&f.s, &c, "I").unwrap_err().code, "dans_le_projet");
    }
    assert_eq!(empreintes(&f.s), avant);
}
/// Une version garde son texte ; ses images et ses commentaires, qu'elle ne garde pas, sont annoncés.
#[test] fn version_illustree() {
    let f = faux();
    let hex: String = PNG.iter().map(|b| format!("{b:02x}")).collect();
    fs::write(f.s.join(format!("Snapshots/{}.snapshots/2021-01-02-03-04-05-+0000.rtf", U[2])), format!(
        r#"{{\rtf1\ansi Le {{\field{{\*\fldinst{{HYPERLINK "scrivcmt://CC-7"}}}}{{\fldrslt vieux}}}} train.\par {{\pict\pngblip {hex}}}\par}}"#
    )).unwrap();
    let b = scriv::importer(&f.s, &f.d.path().join("A.catulla"), "I").unwrap();
    for c in ["images_version", "commentaires_version"] {
        assert!(b.journal.iter().any(|p| p.code == c && p.n == 1), "{c} : {:?}", b.journal);
    }
}
#[test] fn dates() {
    assert_eq!(scriv::date("1970-01-01 00:00:00 +0000"), Some(0));
    assert_eq!(scriv::date("2024-02-29 12:00:00 +0530"), Some(1709188200000));
    assert_eq!(scriv::date("2024-13-01 00:00:00 +0000"), None);
    assert_eq!(scriv::date("été"), None);
    assert_eq!(scriv::date(""), None);
}
#[test] fn format_2_converti() {
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("P.catulla");
    drop(Projet::creer(&c, "P", lieux(d.path())).unwrap());
    let f = c.join("projet.json");
    let mut m: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
    m["format"] = 2.into();
    m["reglages"].as_object_mut().unwrap().remove("champs");
    m["reglages"].as_object_mut().unwrap().remove("collections");
    fs::write(&f, serde_json::to_vec(&m).unwrap()).unwrap();
    let (p, r) = Projet::ouvrir(&c, false, lieux(d.path())).unwrap();
    assert!(r.migre);
    assert_eq!(p.manifeste.format, FORMAT);
    assert_eq!(p.manifeste.reglages["champs"], json!([]));
    assert_eq!(p.manifeste.reglages["collections"], json!([]));
    assert_eq!(fs::read_dir(d.path().join("archives")).unwrap().count(), 1, "archivé avant conversion");
}
