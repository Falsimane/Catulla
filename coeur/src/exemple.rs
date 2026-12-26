//! « Le dernier feu », projet d'exemple : une nouvelle inachevée, ses fiches, et quatre pages qui montrent Catulla en l'ouvrant. Tous les textes sont les nôtres.
use crate::{
    erreur::Res,
    modele::*,
    modeles,
    operations::{Nouveau, Operation},
    projet::{Lieux, Projet}
};
use serde_json::{json, Map, Value};
use std::path::Path;
use uuid::Uuid;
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
fn n(s: &str) -> Value { json!({ "type": "text", "text": typo(s) }) }
fn m(s: &str, marque: Value) -> Value { json!({ "type": "text", "text": typo(s), "marks": [marque] }) }
fn italique(s: &str) -> Value { m(s, json!({ "type": "italique" })) }
fn gras(s: &str) -> Value { m(s, json!({ "type": "gras" })) }
fn lien(s: &str, i: Uuid) -> Value { m(s, json!({ "type": "lien", "attrs": { "href": format!("catulla:{i}") } })) }
fn note(s: &str, remarque: &str) -> Value {
    m(s, json!({
        "type": "commentaire",
        "attrs": { "id": Uuid::new_v4().to_string(), "texte": typo(remarque), "date": maintenant() }
    }))
}
fn p(c: Vec<Value>) -> Value { json!({ "type": "paragraphe", "attrs": { "style": "corps" }, "content": c }) }
fn titre(s: &str) -> Value { json!({ "type": "paragraphe", "attrs": { "style": "soustitre" }, "content": [n(s)] }) }
fn l(s: &str) -> Value { p(vec![n(s)]) }
fn blanc() -> Value { json!({ "type": "separateur" }) }

/// Titres montrés avant de créer, avec leur niveau.
pub(crate) fn apercu() -> Vec<(usize, String)> {
    [
        (0, "Manuscrit"), (1, "La marée basse"), (2, "L’arrivée"), (2, "La lettre"), (1, "La marée haute"),
        (2, "Le gardien"), (2, "Le matin"), (0, "Recherche"), (1, "Découvrir Catulla"),
        (2, "1. Écrire"), (2, "2. Ranger son histoire"), (2, "3. Se relire"), (2, "4. Faire le livre"),
        (1, "Personnages"), (2, "Jeanne Morvan"), (2, "Yves Kermeur"),
        (1, "Lieux"), (2, "Le phare"), (0, "Modèles"), (1, "Personnage"), (1, "Lieu")
    ].iter().map(|(n, t)| (*n, t.to_string())).collect()
}
struct Chantier { nouveaux: Vec<Nouveau> }
impl Chantier {
    fn doc(&mut self, id: Uuid, v: Value) -> Uuid {
        let mut champs: Map<String, Value> = v.as_object().cloned().unwrap_or_default();
        for k in ["titre", "synopsis", "autresNoms"] {
            if let Some(s) = champs.get(k).and_then(Value::as_str).map(typo) { champs.insert(k.into(), s.into()); }
        }
        self.nouveaux.push(Nouveau { id, copie_de: None, champs });
        id
    }
}
pub(crate) fn creer(cible: &Path, titre_projet: &str, lieux: Lieux) -> Res<Projet> {
    let mut pr = Projet::creer(cible, titre_projet, lieux)?;
    let r = pr.manifeste.racines.clone();
    let mut arbre = pr.manifeste.arbre.clone();
    let mut c = Chantier { nouveaux: vec![] };
    let [un, deux, arrivee, lettre, gardien, matin] = std::array::from_fn(|_| Uuid::new_v4());
    let [guide, ecrire, ranger, relire, livre] = std::array::from_fn(|_| Uuid::new_v4());
    let [personnages, jeanne, yves, lieux_, phare] = std::array::from_fn(|_| Uuid::new_v4());
    let fiches = modeles::fiches();
    let types: Vec<Uuid> = fiches.iter().map(|f| c.doc(Uuid::new_v4(), json!({
        "genre": "texte",
        "titre": f.titre,
        "synopsis": f.synopsis,
        "icone": f.icone,
        "contenu": f.contenu,
        "inclureCompilation": false
    }))).collect();

    // ——— La nouvelle ———
    c.doc(un, json!({
        "genre": "dossier",
        "titre": "La marée basse",
        "synopsis": "Jeanne vient vider la maison du gardien. Elle trouve une lettre à son nom."
    }));
    c.doc(deux, json!({
        "genre": "dossier",
        "titre": "La marée haute",
        "synopsis": "La mer coupe la chaussée. Il faut passer la nuit au phare, et tout lire."
    }));
    c.doc(arrivee, json!({ "genre": "texte", "titre": "L'arrivée", "statut": "st-3", "etiquette": "et-jeanne",
        "synopsis": "Jeanne traverse la chaussée à pied, avec les clés et deux heures devant elle.",
        "contenu": [
            p(vec![n(
                "La mer s'était retirée si loin qu'on aurait cru à une négligence. Jeanne posa le pied sur la première pierre de la chaussée et regarda sa montre : deux heures, avait dit la femme de la mairie, deux heures et pas une minute de plus."
            )]),
            p(vec![
                n("Au bout, le "),
                lien("phare", phare),
                n(" avait l'air d'attendre quelqu'un d'autre. On l'avait éteint en octobre. "),
                note(
                    "On ne l'avait dit à personne.",
                    "Qui parle ici ? Si c'est Jeanne, elle ne peut pas encore le savoir."
                ),
                n(" Un matin, simplement, les pêcheurs étaient rentrés plus tard que d'habitude.")
            ]),
            l("Elle avait emporté des sacs-poubelle, un thermos, et la clé, trop lourde pour une clé."),
            l("— Vous êtes de la famille ? avait demandé la femme de la mairie."),
            l("— C'est ce que dit le papier."),
            l(
                "La porte s'ouvrit du premier coup. À l'intérieur, tout était rangé comme avant un long voyage : les bols retournés sur un torchon, le lit au carré, la lampe-tempête pleine. Sur la table, une enveloppe portait son prénom."
            )
    ] }));
    c.doc(lettre, json!({ "genre": "texte", "titre": "La lettre", "statut": "st-2", "etiquette": "et-yves",
        "synopsis": "Yves écrit à une nièce qu'il n'a vue qu'une fois. Il lui demande un service étrange.",
        "contenu": [
            p(vec![italique("Jeanne,")]),
            p(vec![italique(
                "Tu ne te souviens pas de moi et c'est bien normal, tu avais quatre ans et tu dormais. Je ne laisse rien qui vaille le déplacement. Mais il y a dans l'armoire du haut trente et un cahiers, un par année, et je voudrais que quelqu'un les lise avant l'eau."
            )]),
            p(vec![italique("Ne te presse pas. Si la mer monte, il y a du café.")]),
            blanc(),
            p(vec![
                n("Elle relut la dernière phrase. "),
                n("Puis elle regarda par la fenêtre, et comprit que "),
                note("lentement, tranquillement, patiemment", "Trois adverbes : un seul suffit."),
                n(", la chaussée était en train de disparaître.")
            ])
    ] }));
    c.doc(gardien, json!({ "genre": "texte", "titre": "Le gardien", "statut": "st-1", "etiquette": "et-yves",
        "synopsis": "Les cahiers d'Yves : des naufrages évités, le prix du beurre, et un nom qui revient.",
        "objectif": { "min": 400 },
        "contenu": [
            p(vec![
                n("Les premiers cahiers ne disaient que le temps. "),
                italique("Vent de noroît, forte houle, rien à signaler."),
                n(
                    " Yves Kermeur avait une écriture de caissier, droite et sans ratures, et il lui fallut sept ans pour employer le mot « je »."
                )
            ]),
            l(
                "Jeanne lisait assise par terre, le dos contre le poêle. Vers minuit, elle s'aperçut qu'elle avait cessé de sauter des pages."
            ),
            l("C'est dans le onzième cahier que revenait, pour la première fois, le prénom de sa mère.")
    ] }));
    c.doc(matin, json!({ "genre": "texte", "titre": "Le matin", "statut": "st-0", "etiquette": "et-jeanne",
        "synopsis": "La mer s'est retirée. Jeanne peut partir. Elle monte d'abord rallumer le feu. À vous d'écrire la fin.",
        "contenu": [] }));

    // ——— Les pages qui montrent le logiciel ———
    c.doc(guide, json!({ "genre": "dossier", "titre": "Découvrir Catulla", "icone": "livre", "inclureCompilation": false,
        "synopsis": "Quatre pages courtes, à lire dans l'ordre. Rien de ce que vous ferez ici ne touche à vos vrais livres.",
        "contenu": [
            p(vec![gras("Ce projet est à vous."), n(
                " Écrivez dedans, déplacez, jetez : il n'est là que pour ça. Il contient une nouvelle inachevée, ses personnages, et quatre pages comme celle-ci."
            )]),
            p(vec![n("1. "), lien("Écrire", ecrire)]),
            p(vec![n("2. "), lien("Ranger son histoire", ranger)]),
            p(vec![n("3. "), lien("Se relire", relire)]),
            p(vec![n("4. "), lien("Faire le livre", livre)]),
            l("Un lien se suit avec Ctrl et un clic. Pour revenir où vous étiez : Alt et la flèche gauche.")
    ] }));
    c.doc(ecrire, json!({ "genre": "texte", "titre": "1. Écrire", "inclureCompilation": false,
        "synopsis": "Une scène par document, et rien d'autre à l'écran.",
        "contenu": [
            p(vec![
                n("À gauche, le classeur : le "),
                gras("Manuscrit"),
                n(" contient ce qui fera le livre, la "),
                gras("Recherche"),
                n(" tout ce qui l'entoure. Une scène, un document. Ouvrez "),
                lien("Le matin", matin),
                n(" : la page est blanche, son résumé vous attend dans la fiche.")
            ]),
            l("Tout s'enregistre seul. Il n'y a pas de bouton à penser."),
            titre("À essayer"),
            l("F11 : il ne reste que la page. Échap pour revenir."),
            l(
                "Tapez des guillemets droits, ou une question : les guillemets et les espaces du français se posent d'eux-mêmes. Ctrl+Z les retire."
            ),
            l("Commencez à taper « Jea » : Catulla propose les noms de vos personnages, la touche Tab les écrit."),
            l("Cliquez sur « La marée basse » : les deux scènes se lisent à la suite, et s'écrivent de même.")
    ] }));
    c.doc(ranger, json!({ "genre": "texte", "titre": "2. Ranger son histoire", "inclureCompilation": false,
        "synopsis": "Voir le livre de haut, déplacer une scène comme on déplace une carte.",
        "contenu": [
            p(vec![n(
                "Choisissez le Manuscrit, puis Ctrl+2 : chaque scène devient une carte, avec son résumé. Faites-en glisser une, le livre suit. Ctrl+3 montre la même chose en plan, Ctrl+1 rend le texte."
            )]),
            titre("À essayer"),
            p(vec![n("Ouvrez la fiche de "), lien("Jeanne", jeanne), n(
                " : l'inspecteur, à droite, dit dans quelles scènes on parle d'elle."
            )]),
            l("Clic droit sur une scène, « Étiquette » ou « Statut » : une couleur, un état d'avancement."),
            l("Menu Fichier, « Imprimer », puis « Fiches à découper » : l'histoire s'étale sur une vraie table.")
    ] }));
    c.doc(relire, json!({ "genre": "texte", "titre": "3. Se relire", "inclureCompilation": false,
        "synopsis": "Garder les anciennes versions, noter ses doutes, entendre ses phrases.",
        "contenu": [
            p(vec![n("Dans "), lien("La lettre", lettre), n(
                ", un passage est souligné : c'est un commentaire, il ne sortira jamais dans le livre. F8 va au suivant, Ctrl+Alt+C en pose un."
            )]),
            titre("À essayer"),
            l(
                "Ctrl+5 garde une version de la scène. Changez tout ensuite : l'onglet Versions la rend, ou montre ce qui a changé."
            ),
            l("F7 : ne voir que les dialogues, ou que les adverbes."),
            l("Menu Réécriture, « Écouter le texte » : l'oreille entend les répétitions que l'œil ne voit plus.")
    ] }));
    c.doc(livre, json!({ "genre": "texte", "titre": "4. Faire le livre", "inclureCompilation": false,
        "synopsis": "Un bouton, et le manuscrit devient un fichier Word, un PDF ou un livre numérique.",
        "contenu": [
            l(
                "Le bouton « Compiler », en haut à droite, réunit les scènes, numérote les chapitres et met en page. L'aperçu change à mesure que vous choisissez."
            ),
            l(
                "Ce qui est dans la Recherche n'y entre jamais. Pour écarter aussi une scène, décochez-la dans sa fiche, sous « Compilation »."
            ),
            titre("À essayer"),
            l("Compilez cette nouvelle en EPUB, puis en DOCX au format « Manuscrit »."),
            p(vec![n(
                "Quand vous aurez fini, fermez ce projet et créez le vôtre : modèle « Roman » ou « Recueil de nouvelles »."
            )])
    ] }));

    // ——— Les fiches ———
    let fiche = |k: usize| fiches[k].icone;
    c.doc(personnages, json!({
        "genre": "dossier",
        "titre": "Personnages",
        "modeleEnfants": types[0],
        "inclureCompilation": false
    }));
    c.doc(jeanne, json!({ "genre": "texte", "titre": "Jeanne Morvan", "autresNoms": "Jeanne", "icone": fiche(0), "etiquette": "et-jeanne", "inclureCompilation": false,
        "synopsis": "Veut en finir vite avec une succession qui ne la regarde pas. Ce qui l'en empêche : elle sait lire.",
        "contenu": [
            titre("En deux mots"),
            l(
                "Trente-huit ans, relectrice dans une maison d'édition de manuels scolaires. Trouve les fautes, pas les mots."
            ),
            titre("Sa façon de parler"), l("Phrases courtes. Répond aux questions par une autre question."),
            titre("Ce qui change en elle"),
            l("Elle arrive pour vider une maison ; elle repart avec trente et un cahiers.")
    ] }));
    c.doc(yves, json!({ "genre": "texte", "titre": "Yves Kermeur", "autresNoms": "Yves, Kermeur, le gardien", "icone": fiche(0), "etiquette": "et-yves", "inclureCompilation": false,
        "synopsis": "Gardien du phare pendant trente et un ans. On ne l'entend que par ses cahiers.",
        "contenu": [
            titre("En deux mots"), l("Mort avant la première page. Écrivait tous les soirs, ne l'a dit à personne."),
            titre("Avec les autres"),
            p(vec![n("L'oncle de "), lien("Jeanne", jeanne), n(". A aimé sa mère, et s'est tu.")])
    ] }));
    c.doc(lieux_, json!({
        "genre": "dossier",
        "titre": "Lieux",
        "modeleEnfants": types[1],
        "inclureCompilation": false
    }));
    c.doc(phare, json!({ "genre": "texte", "titre": "Le phare", "autresNoms": "phare", "icone": fiche(1), "inclureCompilation": false,
        "synopsis": "Relié à la terre deux heures par marée. C'est la mer qui décide de la durée de l'histoire.",
        "contenu": [
            titre("Ce qu'on voit en arrivant"),
            l("Une chaussée de pierres noires, puis la tour, puis la maison basse, collée contre elle comme un chien."),
            titre("Bruits, odeurs, lumière"), l("Le poêle, le sel, et la nuit le silence neuf du feu éteint.")
    ] }));

    let b = |i: Uuid,
    e: &[Uuid]| Noeud { id: i, enfants: e.iter().copied().map(Noeud::feuille).collect(), origine: None };
    trouver(&mut arbre, r.manuscrit).unwrap().enfants = vec![b(un, &[arrivee, lettre]), b(deux, &[gardien, matin])];
    trouver(&mut arbre, r.recherche).unwrap().enfants = vec![
        b(guide, &[ecrire, ranger, relire, livre]),
        b(personnages, &[jeanne, yves]),
        b(lieux_, &[phare])
    ];
    trouver(&mut arbre, r.modeles).unwrap().enfants = types.into_iter().map(Noeud::feuille).collect();
    pr.regler(json!({
        "etiquettes": [
            { "id": "et-jeanne", "nom": "Jeanne", "couleur": "#3b6fb5" },
            { "id": "et-yves", "nom": "Yves", "couleur": "#c9822b" }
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
        }],
        "signets": [{ "genre": "doc", "cible": guide }]
    }).as_object().unwrap().clone())?;
    pr.operer(Operation { nom: "creer".into(), arbre: Some(arbre), nouveaux: c.nouveaux, ..Default::default() })?;
    pr.oublier_operations();
    Ok(pr)
}
