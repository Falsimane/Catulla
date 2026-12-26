//! Imports DOCX, ODT, RTF, Markdown et texte ; export Markdown et relecture.
use coeur::{echange::*, modele::*, projet::*};
use coeur::echange::docx::image as docx_image;
use serde_json::{json, Value};
use std::{fs, io::Write, path::{Path, PathBuf}};
fn brut(v: &Value) -> String { texte_blocs(std::slice::from_ref(v)).trim_end_matches('\n').into() }
fn styles(l: &Lecture) -> Vec<&str> {
    l.blocs.iter()
        .map(|b| if b["type"] == "separateur" { "---" } else { b["attrs"]["style"].as_str().unwrap() })
        .collect()
}
fn marques(l: &Lecture, t: &str) -> Vec<String> {
    fn va(v: &Value, t: &str, r: &mut Option<Vec<String>>) {
        if v["text"] == t {
            *r = Some(v["marks"].as_array().map_or(vec![], |m| m.iter()
                    .map(|x| x["type"].as_str().unwrap().to_string())
                    .collect()))
        }
        if let Some(c) = v["content"].as_array() { c.iter().for_each(|x| va(x, t, r)) }
    }
    let mut r = None;
    l.blocs.iter().for_each(|b| va(b, t, &mut r));
    r.unwrap_or_else(|| panic!("« {t} » absent de {:#?}", l.blocs))
}
fn avis(l: &Lecture, c: &str) -> usize { l.avis.iter().find(|a| a.code == c).map_or(0, |a| a.n) }
#[test] fn docx_de_libreoffice() {
    let c = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/libreoffice.docx"); let l = lire(&c).unwrap();
    assert_eq!(
        styles(&l),
        [
            "titre",
            "titre",
            "corps",
            "---",
            "citation",
            "corps",
            "corps",
            "corps",
            "corps",
            "corps",
            "corps",
            "titre",
            "corps"
        ],
        "{:#?}",
        l.blocs
    );
    assert_eq!(l.niveaux, [1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0]);
    assert_eq!(brut(&l.blocs[2]), "Il disait peut-être, et jamais plus Une note savante. \u{202f}!");
    assert_eq!(marques(&l, "peut-être"), ["italique"]);
    assert_eq!(marques(&l, "jamais"), ["gras"]);
    assert_eq!(marques(&l, "savante"), ["italique"]);
    assert_eq!(marques(&l, "xix"), ["capitales"]);
    assert_eq!(marques(&l, "e"), ["exposant"]);
    assert_eq!(marques(&l, "un lien"), ["lien"]);
    let s = serde_json::to_string(&l.blocs).unwrap();
    assert!(s.contains("https://example.org/a?b=1&c=2"));
    assert!(!s.contains("Arial") && !s.contains("ff0000"));
    assert_eq!([6, 7, 8, 9].map(|i| brut(&l.blocs[i])), ["– puce", "1. premier", "2. second", "a\tb"]);
    assert_eq!(l.images.len(), 1);
    assert_eq!(&docx_image(&c, &l.images[0].cle).unwrap()[1..4], b"PNG");
    assert_eq!((avis(&l, "images"), avis(&l, "tableaux"), avis(&l, "listes")), (1, 1, 3));
}
#[test] fn odt_de_libreoffice() {
    // Le témoin DOCX enregistré en ODT par LibreOffice : même texte, mêmes styles, mêmes marques.
    let d = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus");
    let (o, x) = (lire(&d.join("libreoffice.odt")).unwrap(), lire(&d.join("libreoffice.docx")).unwrap());
    let textes = |l: &Lecture| l.blocs.iter()
        .map(brut)
        .map(|t| if t.starts_with("[Image") { "[Image]".to_string() } else { t })
        .collect::<Vec<_>>();
    assert_eq!(textes(&o), textes(&x));
    assert_eq!(styles(&o), styles(&x));
    assert_eq!(o.niveaux, x.niveaux);
    for t in ["peut-être", "jamais", "savante", "xix", "e", "un lien"] {
        assert_eq!(marques(&o, t), marques(&x, t), "{t}")
    }
    assert_eq!(o.images.len(), 1);
    assert_eq!(&image(&d.join("libreoffice.odt"), &o.images[0].cle).unwrap()[1..4], b"PNG");
    assert_eq!((avis(&o, "images"), avis(&o, "tableaux"), avis(&o, "listes")), (1, 1, 3));
}
fn remarques(l: &Lecture) -> Vec<(String, String)> {
    l.blocs.iter().flat_map(|b| b["content"].as_array().cloned().unwrap_or_default()).filter_map(|x| {
        let k = x["marks"].as_array()?.iter().find(|k| k["type"] == "commentaire")?.clone();
        Some((x["text"].as_str()?.into(), k["attrs"]["texte"].as_str()?.into()))
    }).collect()
}
/// Un manuscrit qui revient d'un éditeur : commentaires, suivi des modifications, surlignage, zone de texte, lignes vides entre deux scènes.
#[test] fn manuscrit_relu() {
    let d = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus");
    for f in ["relu.docx", "relu.odt"] {
        let l = lire(&d.join(f)).unwrap(); let t: Vec<String> = l.blocs.iter().map(brut).collect();
        assert_eq!(
            t[..6],
            [
                "La gare",
                "Elle attendait le train du soir.",
                "Personne ne venait jamais ici.",
                "Avis de recherche",
                "",
                "Le lendemain, tout avait changé."
            ],
            "{f}"
        );
        assert_eq!(t.last().unwrap(), "Fin.");
        assert_eq!(styles(&l)[styles(&l).len() - 2], "---", "{f} : pas de ligne vide autour d'un séparateur");
        let r = remarques(&l);
        assert_eq!(r.iter().map(|x| x.0.as_str()).collect::<Vec<_>>(), ["attendait", "soir", "jamais"], "{f}");
        let mut deux: Vec<&str> = r[0].1.split('\n').collect();
        deux.sort();
        assert_eq!(
            deux,
            ["Claire : Trop passif ?", "Marc : Non, gardez."],
            "{f} : deux remarques au même endroit n'en font qu'une"
        );
        assert_eq!((r[1].1.as_str(), r[2].1.as_str()), ("Claire : Quelle heure ?", "Claire : Coupe possible."));
        assert_eq!(marques(&l, "venait"), ["surligne"]);
        assert_eq!(marques(&l, "soir"), ["commentaire", "italique"]);
        assert!(serde_json::to_string(&l.blocs).unwrap().contains("1766577600000"), "{f} : date du commentaire");
        assert_eq!(
            (
                avis(&l, "commentaires_gardes"),
                avis(&l, "commentaires"),
                avis(&l, "revisions"),
                avis(&l, "cadres"),
                avis(&l, "sauts")
            ),
            (4, 0, 2, 1, 1),
            "{f}"
        );
    }
}
/// Écrit comme LibreOffice : espaces répétées à part, italique d'un paragraphe entier dans un style sans nom, styles français.
fn odt(corps: &str) -> tempfile::NamedTempFile {
    let f = tempfile::Builder::new().suffix(".odt").tempfile().unwrap();
    let mut z = zip::ZipWriter::new(f.reopen().unwrap());
    let s = r#"<style:style style:name="Heading_20_2" style:display-name="Heading 2" style:family="paragraph"/><style:style style:name="Quotations" style:family="paragraph"><style:text-properties fo:font-style="italic"/></style:style><style:style style:name="Ma_20_scène" style:display-name="Ma scène" style:family="paragraph" style:parent-style-name="Heading_20_2"/><style:style style:name="Emphasis" style:family="text"><style:text-properties fo:font-style="italic"/></style:style><style:style style:name="Horizontal_20_Line" style:display-name="Horizontal Line" style:family="paragraph"/>"#;
    let a = r##"<style:style style:name="P1" style:family="paragraph" style:parent-style-name="Standard"><style:text-properties fo:font-style="italic"/></style:style><style:style style:name="T1" style:family="text"><style:text-properties fo:font-style="normal" fo:font-weight="700"/></style:style><style:style style:name="T2" style:family="text"><style:text-properties style:text-position="-33% 58%" fo:text-transform="uppercase"/></style:style><style:style style:name="T3" style:family="text"><style:text-properties text:display="none"/></style:style><text:list-style style:name="L1"><text:list-level-style-number text:level="1" style:num-format="1"/><text:list-level-style-bullet text:level="2" text:bullet-char="•"/></text:list-style>"##;
    for (n, c) in [
        ("content.xml", format!(
            "<office:document-content><office:automatic-styles>{a}</office:automatic-styles><office:body><office:text>{corps}</office:text></office:body></office:document-content>"
        )),
        ("styles.xml", format!("<office:document-styles><office:styles>{s}</office:styles></office:document-styles>"))
    ] {
        z.start_file(n, zip::write::SimpleFileOptions::default()).unwrap();
        z.write_all(c.as_bytes()).unwrap()
    }
    z.finish().unwrap();
    f
}
#[test] fn odt_a_la_main() {
    let f = odt(
        r#"<text:h text:style-name="Ma_20_scène" text:outline-level="2">Le <text:span text:style-name="T1">quai</text:span></text:h>
        <text:p text:style-name="P1">  Tout   en
          italique, <text:span text:style-name="T1">sauf ceci</text:span><text:s text:c="2"/>fin<text:span text:style-name="T3">caché</text:span>.<text:tab/>x<text:line-break/>y</text:p><text:p text:style-name="Quotations">Cité, h<text:span text:style-name="T2">2</text:span>o</text:p>
        <text:p text:style-name="Horizontal_20_Line"/><text:list text:style-name="L1"><text:list-item><text:p>un</text:p><text:p>suite</text:p><text:list><text:list-item><text:p>bas</text:p></text:list-item></text:list></text:list-item><text:list-item text:start-value="7"><text:p>sept</text:p></text:list-item></text:list>
        <text:list text:style-name="L1" text:continue-numbering="true"><text:list-item><text:p>huit</text:p></text:list-item></text:list><text:table-of-content><text:index-body><text:p>Table</text:p></text:index-body></text:table-of-content>
        <text:section><text:p>Voir <text:a xlink:href="https://a.fr">là</text:a> ou <text:a xlink:href="javascript:x">pas</text:a><text:note><text:note-citation>1</text:note-citation><text:note-body><text:p>Une.</text:p><text:p>Deux.<office:annotation><dc:date>2025-01-02T03:04:05</dc:date><text:p>Sûr ?</text:p></office:annotation></text:p></text:note-body></text:note>, page <text:page-number>3</text:page-number>.<draw:frame draw:name="Vue"><draw:image xlink:href="../../etc/passwd.png"/></draw:frame></text:p></text:section>"#
    );
    let l = lire(f.path()).unwrap();
    assert_eq!(
        l.blocs.iter().map(brut).collect::<Vec<_>>(),
        [
            "Le quai",
            "Tout en italique, sauf ceci  fin.\tx\ny",
            "Cité, h2o",
            "",
            "1. un",
            "suite",
            "– bas",
            "7. sept",
            "8. huit",
            "Voir là ou pas Une.\nDeux. , page 3."
        ],
        "{:#?}",
        l.blocs
    );
    assert_eq!(styles(&l)[..4], ["titre", "corps", "citation", "---"]);
    assert_eq!(l.niveaux[0], 2);
    assert_eq!(marques(&l, "Tout en italique, "), ["italique"]);
    assert_eq!(marques(&l, "sauf ceci"), ["gras"]);
    assert!(marques(&l, "Cité, h").is_empty(), "l'italique du style n'est pas une marque");
    assert_eq!(marques(&l, "2"), ["indice"]);
    assert_eq!(marques(&l, "là"), ["lien"]);
    assert!(l.images.is_empty() && !serde_json::to_string(&l.blocs).unwrap().contains("javascript"));
    assert_eq!(remarques(&l), [("pas".into(), "Sûr ?".into())]);
    assert_eq!((avis(&l, "table_matieres"), avis(&l, "listes"), avis(&l, "images_refusees")), (1, 4, 1));
    let d = tempfile::tempdir().unwrap();
    let c = d.path().join("x.odt");
    fs::write(&c, b"pas un zip").unwrap();
    assert_eq!(lire(&c).unwrap_err().code, "odt_invalide");
    assert_eq!(lire(odt("<text:p>").path()).unwrap_err().code, "odt_invalide");
    let mut z = zip::ZipWriter::new(fs::File::create(&c).unwrap());
    z.start_file("META-INF/manifest.xml", zip::write::SimpleFileOptions::default()).unwrap();
    z.write_all(b"<manifest:manifest><manifest:encryption-data/></manifest:manifest>").unwrap();
    z.finish().unwrap();
    assert_eq!(lire(&c).unwrap_err().code, "odt_protege");
}
#[test] fn rtf_de_libreoffice() {
    // Le même document que le témoin DOCX, enregistré en RTF par LibreOffice : il doit donner le même texte.
    let d = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus");
    let (r, x) = (lire(&d.join("libreoffice.rtf")).unwrap(), lire(&d.join("libreoffice.docx")).unwrap());
    let textes = |l: &Lecture| l.blocs.iter()
        .map(brut)
        .map(|t| if t.starts_with("[Image") { "[Image]".to_string() } else { t })
        .collect::<Vec<_>>(); // Le RTF ne garde pas le nom d'une image.
    assert_eq!(textes(&r), textes(&x));
    assert_eq!(styles(&r)[3..5], ["---", "citation"]); // LibreOffice y a perdu les styles de titre du DOCX : voir titres.rtf.
    assert_eq!(marques(&r, "peut-être"), ["italique"]);
    assert_eq!(marques(&r, "jamais"), ["gras"]);
    assert_eq!(marques(&r, "savante"), ["italique"]);
    assert_eq!(marques(&r, "un lien"), ["lien"]);
    assert_eq!(r.images.len(), 1);
    assert_eq!(&image(&d.join("libreoffice.rtf"), &r.images[0].cle).unwrap()[1..4], b"PNG");
}
#[test] fn rtf_titres() {
    let c = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/corpus/titres.rtf");
    let l = lire(&c).unwrap();
    assert_eq!(l.niveaux, [1, 2, 0, 2, 0, 3, 0]);
    assert_eq!(styles(&l), ["titre", "titre", "corps", "titre", "corps", "soustitre", "corps"]);
    assert_eq!(marques(&l, "enfin"), ["italique"]);
    assert_eq!(marques(&l, "nuit"), ["gras"]);
    assert!(marques(&l, "Première partie").is_empty(), "le gras du style n'est pas une marque");
    // Style au nom inconnu : son niveau de plan dit que c'est un titre ; le niveau 9 de Word veut dire « corps de texte ».
    let f = tempfile::Builder::new().suffix(".rtf").tempfile().unwrap();
    fs::write(
        f.path(),
        br"{\rtf1\ansi{\stylesheet{\s0 Normal;}{\s7\outlinelevel1 Ma sc\'e8ne;}{\s8\outlinelevel9 Mon texte;}}\pard\s7 La gare\par\pard\s8 Un train.\par\pard\outlinelevel0 Seul\par\pard Suite.\par}"
    ).unwrap();
    let l = lire(f.path()).unwrap();
    assert_eq!(l.niveaux, [2, 0, 1, 0], "{:#?}", l.blocs);
}
/// Structure telle que Word l'écrit : passages fragmentés, styles français, révisions, champs, notes numérotées.
fn docx(corps: &str) -> tempfile::NamedTempFile {
    let f = tempfile::Builder::new().suffix(".docx").tempfile().unwrap();
    let mut z = zip::ZipWriter::new(f.reopen().unwrap());
    let ns = r#"xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships""#;
    for (n, c) in [(
        "_rels/.rels",
        r#"<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>"#.to_string()
    ),
        (
            "word/_rels/document.xml.rels",
            r#"<Relationships><Relationship Id="rId9" Type="x/hyperlink" Target="https://exemple.fr" TargetMode="External"/><Relationship Id="rId8" Type="x/hyperlink" Target="javascript:alert(1)" TargetMode="External"/></Relationships>"#.into()
        ),
        ("word/styles.xml", format!(
            r#"<w:styles {ns}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Titre1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Scene"><w:name w:val="Ma scène"/><w:basedOn w:val="Titre3"/></w:style><w:style w:type="paragraph" w:styleId="Titre3"><w:name w:val="heading 3"/></w:style><w:style w:type="paragraph" w:styleId="Citation"><w:name w:val="Quote"/><w:rPr><w:i/></w:rPr></w:style><w:style w:type="character" w:styleId="Accentuation"><w:name w:val="Emphasis"/><w:rPr><w:i/></w:rPr></w:style></w:styles>"#
        )),
        ("word/footnotes.xml", format!(
            r#"<w:footnotes {ns}><w:footnote w:type="separator" w:id="-1"><w:p/></w:footnote><w:footnote w:id="1"><w:p><w:r><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> Ma </w:t></w:r><w:r><w:rPr><w:rStyle w:val="Accentuation"/></w:rPr><w:t>note</w:t></w:r></w:p></w:footnote></w:footnotes>"#
        )),
        ("word/document.xml", format!(
            r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {ns}><w:body>{corps}<w:sectPr/></w:body></w:document>"#
    ))] { z.start_file(n, zip::write::SimpleFileOptions::default()).unwrap(); z.write_all(c.as_bytes()).unwrap() }
    z.finish().unwrap(); f
}
#[test] fn docx_a_la_word() {
    let f = docx(
        r#"<w:p><w:pPr><w:pStyle w:val="Titre1"/></w:pPr><w:r><w:t>Chap</w:t></w:r><w:proofErr/><w:r w:rsidR="00A"><w:t>itre&#160;1</w:t></w:r></w:p>
        <w:p><w:pPr><w:pStyle w:val="Scene"/></w:pPr><w:r><w:t>La gare</w:t></w:r></w:p>
        <w:p><w:r><w:t xml:space="preserve">Un </w:t></w:r><w:r><w:rPr><w:rStyle w:val="Accentuation"/></w:rPr><w:t>mot</w:t></w:r><w:r><w:rPr><w:rStyle w:val="Accentuation"/><w:i w:val="0"/></w:rPr><w:t xml:space="preserve"> droit</w:t></w:r><w:r><w:footnoteReference w:id="1"/></w:r><w:del><w:r><w:delText>supprimé</w:delText></w:r></w:del><w:ins><w:r><w:t xml:space="preserve"> ajouté</w:t></w:r></w:ins><w:r><w:br/><w:t>suite</w:t></w:r></w:p>
        <w:p><w:pPr><w:pStyle w:val="Citation"/></w:pPr><w:r><w:t>Cité</w:t></w:r></w:p><w:p/><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>*</w:t></w:r><w:r><w:tab/><w:t>*</w:t></w:r><w:r><w:t xml:space="preserve"> *</w:t></w:r></w:p>
        <w:p><w:hyperlink r:id="rId9"><w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>site</w:t></w:r></w:hyperlink><w:hyperlink r:id="rId8"><w:r><w:t>piège</w:t></w:r></w:hyperlink><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>12</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>"#
    );
    let l = lire(f.path()).unwrap();
    assert_eq!(styles(&l), ["titre", "soustitre", "corps", "citation", "---", "corps"], "{:#?}", l.blocs);
    assert_eq!(l.niveaux, [1, 3, 0, 0, 0, 0]);
    assert_eq!(brut(&l.blocs[0]), "Chapitre\u{a0}1");
    assert_eq!(brut(&l.blocs[2]), "Un mot droit Ma note  ajouté\nsuite");
    assert_eq!(marques(&l, "mot"), ["italique"]);
    assert_eq!(marques(&l, "note"), ["italique"]);
    assert!(marques(&l, "Cité").is_empty(), "l'italique du style n'est pas une marque");
    assert_eq!(marques(&l, "site"), ["lien"]);
    assert!(!serde_json::to_string(&l.blocs).unwrap().contains("javascript"));
    assert_eq!(brut(&l.blocs[5]), "sitepiège12");
    assert_eq!(avis(&l, "revisions"), 2);
}
#[test] fn docx_abime() {
    let d = tempfile::tempdir().unwrap();
    for (i, o) in [b"pas un zip".to_vec(), vec![]].into_iter().enumerate() {
        let c = d.path().join(format!("{i}.docx"));
        fs::write(&c, o).unwrap();
        assert_eq!(lire(&c).unwrap_err().code, "docx_invalide")
    }
    let f = docx("<w:p><w:r>");
    assert_eq!(lire(f.path()).unwrap_err().code, "docx_invalide");
}
#[test] fn markdown_et_encodages() {
    let l = markdown::lire(
        "---\ntitle: x\n---\n# Un\n\nDu *texte* **gras *double***[^a] et ~~non~~\nsur deux lignes.\n\n> Cité\n\n* * *\n\n### Bas\n\n- un\n- deux\n\n3. trois\n\n[l](https://a.fr) [x](javascript:1)\n\n    code brut\n\n[^a]: La *note*.\n"
    );
    assert_eq!(
        styles(&l),
        ["titre", "corps", "citation", "---", "soustitre", "corps", "corps", "corps", "corps", "code"],
        "{:#?}",
        l.blocs
    );
    assert_eq!(l.niveaux[0], 1);
    assert_eq!(l.niveaux[4], 3);
    assert_eq!(brut(&l.blocs[1]), "Du texte gras double La note.  et non sur deux lignes.");
    assert_eq!(marques(&l, "double"), ["italique", "gras"]);
    assert_eq!(marques(&l, "non"), ["barre"]);
    assert!(marques(&l, " x").is_empty());
    assert_eq!(brut(&l.blocs[7]), "3. trois");
    let d = tempfile::tempdir().unwrap();
    let e = |n: &str,
    o: &[u8]| { let c = d.path().join(n); fs::write(&c, o).unwrap(); lire(&c) };
    let att = "L’été, cœur";
    let (cp, _, _) = encoding_rs::WINDOWS_1252.encode(att);
    let mut u16_: Vec<u8> = vec![0xff, 0xfe];
    att.encode_utf16().for_each(|x| u16_.extend(x.to_le_bytes()));
    let mut bom = vec![0xef, 0xbb, 0xbf];
    bom.extend(att.as_bytes());
    for (n, o) in [("a.txt", att.as_bytes().to_vec()), ("b.txt", cp.to_vec()), ("c.txt", u16_), ("d.txt", bom)] {
        let l = e(n, &o).unwrap();
        assert_eq!(brut(&l.blocs[0]), att, "{n}");
        assert_eq!(l.titre, n[..1]);
    }
    assert_eq!(e("e.txt", b"a\0b").unwrap_err().code, "fichier_refuse");
    assert_eq!(e("f.exe", b"x").unwrap_err().code, "fichier_refuse");
    assert_eq!(
        texte_brut(
            "Un paragraphe coupé vers la soixantième colonne comme\nautrefois.\n\n***\n\n— Vers\ncourts"
        ).iter().map(brut).collect::<Vec<_>>(),
        ["Un paragraphe coupé vers la soixantième colonne comme autrefois.", "", "— Vers\ncourts"]
    );
    assert_eq!(texte_brut("Un.\nDeux.").len(), 2);
}
/// Ce que l'export écrit, le lecteur le relit à l'identique (styles réductibles à Markdown compris).
#[test] fn markdown_aller_retour() {
    let t = |x: &str,
    m: &[&str]| if m.is_empty() {
        json!({"type":"text","text":x})
    } else {
        json!({"type":"text","marks":m.iter().map(|k| json!({"type":k})).collect::<Vec<_>>(),"text":x})
    };
    let b = vec![paragraphe("titre", vec![t("Titre", &[])]), paragraphe("corps", vec![
        t("Un * astérisque_, 3 < 4 & [crochets] ", &[]),
        t("ital", &["italique"]),
        t("gras-ital", &["italique", "gras"]),
        t(" et ", &[]),
        t("souligné", &["souligne"]),
        t("2", &["exposant"]),
        json!({"type":"note","content":[t("La ", &[]), t("note", &["italique"])]}),
        json!({"type":"saut_ligne"}),
        t("— suite", &[])
    ]),
        json!({"type":"separateur"}),
        paragraphe("citation", vec![t("Cité.", &[])]),
        paragraphe("corps", vec![t("1. pas une liste", &[])]),
        paragraphe("corps", vec![t("# pas un titre", &[])]),
        paragraphe("corps", vec![t("- ni une puce", &[])]),
        paragraphe("code", vec![t("a *b* c", &[])]),
        paragraphe("corps", vec![
            json!({"type":"text","marks":[{"type":"lien","attrs":{"href":"https://a.fr/x"}}],"text":"lien"}),
            t(" fin", &[])
    ])];
    let mut n = vec![];
    let mut s = markdown::blocs(&b, &mut n);
    for (i, x) in n.iter().enumerate() { s += &format!("\n\n[^{}]: {x}", i + 1) }
    let l = markdown::lire(&s);
    assert_eq!(l.blocs, b, "{s}");
}
#[test] fn export_en_dossiers() {
    let d = tempfile::tempdir().unwrap();
    let l = Lieux { cache: d.path().join("c"), archives: d.path().join("a") };
    let mut p = Projet::creer(&d.path().join("P"), "R", l).unwrap();
    let m = p.manifeste.racines.manuscrit;
    let c = p.creer_document(Genre::Dossier, "Chapitre : un/deux ?", m, 0).unwrap().id;
    let s = p.creer_document(Genre::Texte, "", c, 0).unwrap().id;
    p.enregistrer(s, json!({
        "contenu":[paragraphe("corps", vec![json!({"type":"text","text":"Il pleuvait."})])],
        "synopsis":"Pluie",
        "statut":"st-3"
    }).as_object().unwrap().clone()).unwrap();
    let cible = d.path().join("Sortie");
    assert_eq!(exporter(&p, &[m], &cible).unwrap(), 1);
    let f = cible.join("01 - Manuscrit/01 - Chapitre un deux/01 - Il pleuvait.md");
    let t = fs::read_to_string(&f).unwrap_or_else(|_| panic!("{:?}", walk(&cible)));
    assert!(t.contains("Synopsis : Pluie") && t.contains("Statut : Terminé") && t.ends_with("Il pleuvait.\n"), "{t}");
    assert_eq!(exporter(&p, &[m], &cible).unwrap_err().code, "existe_deja");
}
fn walk(p: &Path) -> Vec<PathBuf> {
    fs::read_dir(p).unwrap()
        .flatten()
        .flat_map(|e| if e.path().is_dir() { walk(&e.path()) } else { vec![e.path()] })
        .collect()
}
