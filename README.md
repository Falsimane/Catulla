# Catulla

Catulla est un logiciel d'écriture longue pour Linux, pensé pour les romans et les nouvelles. On écrit par scènes, on les range et on les déplace librement, puis on en tire un livre.

Il fonctionne entièrement hors ligne : ni compte, ni télémétrie, ni intelligence artificielle. L'interface est en français.

![Le texte d'un chapitre, scène après scène](docs/images/ecrire.png)

![Le plan du livre : les scènes reliées, en trois actes, avec leurs personnages](docs/images/plan.png)

| Tableau de liège | Thème sombre |
|---|---|
| ![Les scènes d'un chapitre en fiches](docs/images/liege.png) | ![Le même chapitre en thème sombre](docs/images/sombre.png) |

## Ce qu'il fait

- **Écrire** : typographie française, notes de bas de page, images avec leur légende, correcteur d'orthographe, styles, mode focus, objectifs, abréviations, noms des personnages proposés à la frappe.
- **Bâtir** : un plan où chaque scène du livre est une case, reliée aux autres par des flèches, avec ses personnages ; en colonnes si l'on veut, ou en récit d'une page.
- **Structurer** : classeur, tableau de liège, liste, synopsis, étiquettes, statuts, mots-clés, collections, recherche, plusieurs volets.
- **Relire et réviser** : versions de chaque document et comparaison, commentaires, passes de révision en couleurs, répétitions, écoute du texte.
- **Importer** : Scrivener, DOCX, ODT, RTF, Markdown.
- **Faire le livre** : DOCX, ODT, EPUB, PDF, page HTML, Markdown et texte. Le livre se feuillette avant d'être produit, et un clic sur un titre, un numéro ou un ornement ouvre son réglage ; huit ouvertures de chapitre, lettrines, lignes face à face, série et tome, et quatre polices de livre fournies, dont EB Garamond.

La liste complète, avec ce qui est testé, partiel ou absent, est dans [docs/PARITE.md](docs/PARITE.md).

## Installer

Il faut une distribution Debian ou dérivée, sur un ordinateur 64 bits (amd64). Catulla est essayé sous Debian 13, avec GNOME.

Téléchargez le paquet `.deb` depuis la page « Releases » du dépôt, puis installez-le depuis le dossier où il se trouve :

```bash
sudo apt install ./catulla_1.5.0_amd64.deb
```

## Apprendre

La page d'accueil et le menu Aide proposent trois façons de découvrir Catulla :

- **Apprendre pas à pas** : un didacticiel dans un petit projet d'exercice. Il montre où cliquer et attend que chaque geste soit fait.
- **Voir un livre terminé** : « Le dernier feu », une nouvelle entière avec ses fiches, ses versions, ses collections, et sept pages qui disent où regarder.
- **Manuel de Catulla** (F1) : chapitre par chapitre, avec une recherche. Il se lit aussi ici : [docs/MANUEL.md](docs/MANUEL.md).

![L'aperçu du livre avant de le produire](docs/images/compiler.png)

## Où sont vos textes

| Quoi | Où |
|---|---|
| Un projet | un dossier `Nom.catulla`, là où vous l'avez créé |
| Les sauvegardes automatiques | `~/.local/share/catulla/sauvegardes` |
| Les préférences et les modèles | `~/.config/catulla` |

Chaque document est un fichier à part, que l'export Markdown ou texte rend lisible partout. Une copie des sauvegardes sur un autre disque se règle dans Préférences → Enregistrement : c'est la meilleure protection contre une panne.

**Ce dépôt ne contient que le code.** Il ne sauvegarde aucun manuscrit, et `.gitignore` écarte les projets `.catulla`.

## Limites connues

- Les fichiers DOCX sont vérifiés avec LibreOffice, pas avec Microsoft Word.
- L'import Scrivener est essayé sur un projet fabriqué pour les essais, pas encore sur un vrai manuscrit.
- Il n'y a ni listes à puces, ni tableaux, ni gestion de citations. Les images d'un DOCX ou d'un projet Scrivener importé sont rangées dans la Recherche, avec un lien à leur place : à reposer soi-même dans le texte.

## Pour les développeurs

Catulla repose sur Tauri 2, WebKitGTK, ProseMirror et Rust.

| Dossier | Contenu |
|---|---|
| `coeur/` | le noyau en Rust : projets, versions, sauvegardes, imports, compilation du livre |
| `src-tauri/` | la fenêtre et les commandes |
| `interface/` | l'interface en TypeScript |
| `essais/` | les essais dans la vraie fenêtre |
| `paquet/` | la fabrication du `.deb` |
| `outils/` | les contrôles et la mise en page du code |
| `maquette/` | les scripts qui dessinent les écrans de référence |
| `prototype/` | le prototype de départ, gardé pour mémoire |

Il faut Rust 1.85, Node 22.6 ou plus récent, npm et les fichiers de développement de WebKitGTK 4.1 et de GTK 3 (`libwebkit2gtk-4.1-dev` et `libgtk-3-dev` sous Debian).

```bash
npm ci
```

```bash
outils/verifier.sh
```

```bash
paquet/construire.sh
```

La première commande installe les dépendances de l'interface, la deuxième lance les contrôles rapides, la troisième fabrique le paquet dans `paquet/`. Si des outils sont installés dans `outils/sys`, les scripts les utilisent ; sinon, ils prennent ceux du système.

Les règles du projet, les décisions prises et les mesures de vitesse sont dans [CLAUDE.md](CLAUDE.md).

## Droits

Aucune licence n'est accordée pour l'instant : tous droits réservés. Les bibliothèques libres utilisées gardent la leur ; la liste est installée avec le paquet, dans `/usr/share/doc/catulla`. Les polices du dossier `polices/` sont libres elles aussi, sous leur propre licence, rangée à côté d'elles : SIL Open Font License pour EB Garamond, Crimson Pro et Baskervville, GUST Font License pour TeX Gyre Pagella.

Catulla est un projet indépendant, sans lien avec Literature & Latte, l'éditeur de Scrivener.
