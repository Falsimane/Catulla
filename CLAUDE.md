# Catulla

Logiciel d'écriture longue pour Linux, équivalent fonctionnel de Scrivener 3. On reproduit les fonctions et les façons de travailler, jamais le code, le nom, les icônes, les textes ni l'apparence. Langue de travail : français.

## Avancement

- [x] Phase 0 : matrice validée, prototype mesuré, pile acceptée (24 décembre 2026)
- [x] Phase 1a, ÉCRIRE : codée, essayée, installée par l'utilisateur
- [x] Phase 1b, STRUCTURER : codée, essayée, installée par l'utilisateur (0.2.0)
- [x] Phase 1c, COMPILER : codée et essayée le 25 décembre 2026, installée par l'utilisateur (0.3.0) ; état exact dans `docs/PARITE.md`
- [x] Refonte de l'interface (0.4.0) : maquette validée par l'utilisateur le 25 décembre 2026, appliquée, essayée et installée par lui le même jour
- [ ] Phase 2. Première tranche (0.5.0) : import Scrivener et RTF, commentaires, surlignage, liens internes, champs, filtres, collections, comparaison d'instantanés ; installée par l'utilisateur. Deuxième tranche (0.6.0, 25 décembre 2026) : styles du projet, modèles de documents et de projets, fiches reliées au texte, historique d'écriture, traits du classeur, teinte, filtre du liège et du plan, réglages du mode focus, commentaires Word ; installée par l'utilisateur. Troisième tranche (0.7.0, 25 décembre 2026), les outils du romancier : suppression définitive dans la corbeille, tri, déplacer et copier vers, branche isolée, synopsis tiré du texte, liège libre et par étiquette, tri du plan, signets, volets verrouillés ou suivis, abréviations, caractères spéciaux, recherche par mise en forme, répétitions, épreuve et impression ; installée par l'utilisateur. Quatrième tranche (0.8.0, 25 décembre 2026) : relire un seul aspect, passes de révision en couleurs, documents gardés à côté et détachés dans une fenêtre, gestion de toutes les versions, dispositions, portraits, bouton « Affichage », menu du document court, ODT et page HTML ; installée par l'utilisateur. Cinquième tranche (0.9.0, 25 décembre 2026) : audit du code (maintenabilité, sécurité, robustesse) et corrections, noms proposés à la frappe, générateur de noms, écoute du texte, rétroliens, copie et reprise entre projets, favoris, projet d'exemple, fiches et plan imprimés, classeur réduit à ce qui entre dans le livre ; installée par l'utilisateur le 26 décembre 2026. Retouche (0.9.1, 26 décembre 2026) : menus divisés, recherche dans le menu, clic droit du texte raccourci, barre de menus en option ; paquet livré. **1.0.0** (26 décembre 2026) : priorité à la solidité, à la demande de l'utilisateur ; gestes au hasard, pannes de disque, roman entier de bout en bout, sauvegardes horaires, espacées et sur un autre disque ; installée par l'utilisateur le 26 décembre 2026. 1.0.1 (26 décembre 2026) : même logiciel, paquet sans chemin personnel, README ; installée par l'utilisateur, fenêtre vide au lancement si deux volets étaient restés ouverts (défaut présent depuis la 0.8.0). 1.0.2 (26 décembre 2026) : corrigé, avec un départ de secours ; installée par l'utilisateur. 1.0.3 (26 décembre 2026) : défauts d'une revue extérieure corrigés (fichier changé ailleurs, frappe pendant une opération, annulation des titres et champs, enregistrement raté), nouvelle icône ; installée par l'utilisateur. **1.1.0** (26 décembre 2026), à la demande de l'utilisateur : manuel (F1), livre d'exemple entier, didacticiel guidé ; deux défauts anciens corrigés (coupure aux espaces insécables à l'écran, bouton des collections absent à l’ouverture) ; installée par l’utilisateur. **1.2.0** (26 décembre 2026), à la demande de l'utilisateur : le plan du livre (cases, flèches, colonnes, personnages présents, récit), codé sans maquette sur sa demande ; installée par l’utilisateur le même jour. 1.2.1 (26 décembre 2026) : polices des romans imprimés en tête des listes, quatre livrées ; installée par l’utilisateur le même jour. **1.3.0** (26 décembre 2026), à la demande de l'utilisateur : recherche dans le texte refaite (guillemets et autres signes du clavier, défilement jusqu'au mot, barre redessinée, remplacement plus sûr) ; installée par l’utilisateur le 27 décembre 2026. **1.4.0** (27 décembre 2026), à la demande de l'utilisateur, huit planches validées : compilation refaite (on clique dans le livre pour le régler, huit ouvertures de chapitre, ornements, lettrines, sortes de texte, bandes, polices et CSS dans l'EPUB) ; installée par l’utilisateur le 27 décembre 2026. **1.5.0** (27 décembre 2026), à la demande de l'utilisateur, six planches validées : images dans le texte (légende, quatre tailles, carte en face d'un chapitre), lignes face à face dans le PDF, série et tome ; installée par l’utilisateur le 28 décembre 2026. **1.5.1** (28 décembre 2026), à la demande de l'utilisateur : sélection à la souris refaite, bibliothèques corrigées par ses soins sur GitHub ; installée par l’utilisateur le même jour. 1.5.2 (29 décembre 2026) : pages blanches de l'aperçu au retour en arrière (PDF, Word, LibreOffice ; défaut présent depuis la 1.4.0), signalées par l'utilisateur ; correctif accepté, jamais publié seul. **1.6.0** (29 décembre 2026), à la demande de l'utilisateur, trois planches validées : le fichier et la présentation séparés à l'écran, galerie de onze présentations dont cinq nouvelles, « Livre numérique » devenue « Sobre », hauteur de ligne identique en PDF, Word et ODT ; installée par l’utilisateur le même jour. **1.6.1** (29 décembre 2026), à la demande de l'utilisateur : images du texte montrées entières (coupées à 210 points de haut depuis la 1.5.0), synopsis de la liste sans barre, icônes des dossiers fournis, recherches vides et projets introuvables cachés, README en anglais, icône pour GitHub ; installée par l’utilisateur le même jour. **1.6.2** (29 décembre 2026), à la demande de l'utilisateur : filtre du classeur pour toutes les étiquettes et tous les statuts, corrections d'un audit extérieur (projets piégés, image collée dans un texte que l'on quitte, dictionnaire gardé d'un projet à l'autre, classeur changé ailleurs, imports, publication bloquée si un contrôle échoue) ; installée par l’utilisateur le même jour. **1.6.3** (29 décembre 2026) : le premier clic dans un texte jetait la page tout en bas, signalé par l'utilisateur ; installée par l’utilisateur le même jour, publiée le 30 décembre 2026. **1.7.0** (2 janvier 2027), à la demande de l'utilisateur, photos validées : thèmes Sépia et Anthracite ; installée par l’utilisateur le même jour. Le reste est `absent` dans `docs/PARITE.md`
- [ ] 3

Arrêt obligatoire à la fin de 0, 1a, 1b, 1c et 2 : l'utilisateur teste.

## Règles

- `docs/PARITE.md` est tenu à jour : une fonction passe à `testé` seulement si son test existe et passe.
- Aucune télémétrie, fonctionnement entièrement hors ligne.
- Avant toute modification : `git pull --ff-only`, et lire ce qui a changé ; l'utilisateur corrige aussi les vulnérabilités sur GitHub. `main` est protégée : une branche, une demande de fusion, le contrôle « Contrôles et sécurité ». Une étiquette `v…` poussée fait construire le paquet et créer la version par GitHub.
- Une bibliothèque ne redescend jamais de version. Une exception de `deny.toml` se retire dès qu'elle ne sert plus.
- Dépôt GitHub : aucun nom, adresse, chemin personnel (`/home/…`) ni lien privé dans un fichier versionné ; un chemin se calcule sur place. Commit, envoi et release : seulement sur accord de l'utilisateur, à chaque fois. `outils/env.sh` ne fait rien si `outils/sys` manque (copie neuve).
- Hors périmètre : collaboration temps réel, mobile, IA.
- `Scrivener_Manual-Win.pdf` est protégé par le droit d'auteur : ne jamais le versionner, le redistribuer ni en recopier des passages.
- SQLite est un index reconstructible, jamais la source de vérité. Un seul format source par document.
- Styles nommés sémantiques, aucune mise en forme en dur.
- Aucune chaîne d'interface en dur (tout est dans `interface/src/textes.ts`) : l'anglais arrive en phase 3.
- L'éditeur refuse toute transaction qui change la liste des sections (greffon `garde`), sauf méta `structure`. Sans cela, « tout sélectionner » puis effacer détruit des documents.
- Un document reste marqué à enregistrer tant que son écriture n'a pas réussi.
- Aucun test intermittent toléré : chercher la cause.
- Rien de proportionnel au projet pendant une frappe. Le pied de page se met à jour après l'image, et le total du manuscrit n'est calculé que si un objectif s'en sert (il avait doublé le temps de frappe en 1b).
- La compilation copie ce qu'il lui faut du projet (`Source::depuis`), puis rend le livre sans tenir le projet : l'enregistrement continue pendant un rendu.
- Une seule représentation du livre (`compilation/livre.rs`), un rendu par sortie. Une règle qui change le contenu va dans `livre.rs`, jamais dans un rendu.
- Le parcours d'une collection à compiler existe aussi deux fois : `collection` (`livre.rs`) et `visites` (`contenu.ts`). Les changer ensemble.
- Une collection désigne des documents, elle ne les déplace ni ne les supprime. Commentaires, surlignages et liens internes ne sortent jamais dans un livre compilé.
- Un import dit tout ce qu'il ne reprend pas : chaque code `perte` ou `compte` de `echange/{scriv,rtf}.rs` a sa phrase `j_…` dans `textes.ts` (essai unitaire).
- La règle qui déduit le type de section existe deux fois : `type_de` (Rust) et `typeSelon` (`interface/src/compilation.ts`). Les changer ensemble.
- Les formats livrés, leurs noms et leurs textes sont les nôtres, jamais ceux du manuel.
- Toute mise en page se règle dans `interface/style.css`, d'après `maquette/generer.py`. Pas de `:has()` sur un élément du texte : il serait réévalué à chaque frappe.
- L'événement `mots` (`etat.ts`) dit que seuls des comptes ont changé : ne jamais y redessiner le classeur.
- Une boîte passe par `boite` ou `cadre` (`dom.ts`), un menu par `menu` ; rien d'autre ne porte la classe `menu`.
- Le greffon `muettes` reste dans chaque éditeur : sans lui, fermer une boîte avec Échap remplace une sélection de plusieurs paragraphes par un caractère invisible (défaut présent jusqu'à la 0.3.0).
- Un style du projet n'enregistre que ce qui change (`reduire`, `styles.ts`). L'allure d'origine des styles fournis existe deux fois : `style.css` et `ORIGINE` (`styles.ts`), comparées par un essai unitaire.
- Un trait du classeur (genre `separateur`) ne s'ouvre pas, ne contient rien et ne se compile jamais : toute nouvelle liste de documents l'écarte avec `estTrait` ou `sansTexte` (`etat.ts`).
- L'historique d'écriture ne compte que ce qui se tape ou se colle (`ecrit`, dans `editeur.jouer`) ; ce qui se montre est le gain, écrits moins retirés. À la frappe, une addition en mémoire et rien d'autre (`historique.ts`).
- Un modèle de document est un document rangé directement sous la racine « Modèles », rien de plus. Une copie passe par `Nouveau.copieDe`.
- Rien ne se supprime pour de bon hors de la corbeille : le noyau (`supprimer`, `projet.rs`) refuse le reste. Une question sans retour porte la classe `grave` : le clavier y part sur Annuler.
- Une vue qui montre le classeur entier ou une branche passe par `visibles` (`classeur.ts`) ; un clic du classeur, par `ouvrirDuClasseur` (`principal.ts`), qui seul connaît les verrous et le volet visé.
- Les réglages du liège et du plan vont dans leur tableau `options`, que montre le bouton « Affichage » (`affichage.ts`), filtre compris : rien de plus dans l'en-tête du volet.
- Les couleurs de révision ne sortent jamais dans un livre compilé. `teindre` (`passe.ts`) ne colore que ce qui s'écrit : une transaction qui déplace, range ou restaure porte une méta `deplace`, `entier`, `structure` ou `distant`.
- `Relire` ne pose que des décorations : rien n'est écrit dans le document.
- Une fenêtre détachée (`satellite.rs`) n'a ni script ni navigation ; seule la page principale écrit. Une bulle ou un menu se construit avec `ownerDocument`, jamais `document`.
- Une image porte son propre identifiant et sert à toutes les copies du document : elle ne s'efface que si plus personne ne la montre (`images.rs`).
- Dans une opération, un champ `null` se retire du document (`poser`, `operations.rs`).
- L'interface dit « version », jamais « instantané » ; le noyau et le disque gardent `instantanes`.
- Une disposition range les panneaux et les vues ; elle vit dans les préférences et ne change jamais de document.
- Les sorties de compilation existent deux fois : `SORTIES` (`compilation.ts`) et `enum Sortie`. Les changer ensemble.
- Un nom de classe CSS court peut déjà servir ailleurs (`gestes`, à l'accueil) : chercher avant d'en créer un. `cadreimage`, pris deux fois, coupait toutes les images du texte de la 1.5.0 à la 1.6.0 ; un essai compare leurs proportions à celles du fichier.
- Le classeur ne propose que ce que rend `proposees` (`collections.ts`) : étiquettes et statuts portés par un texte (`parValeur`, jamais enregistrés dans le projet), listes faites à la main, recherches qui trouvent quelque chose, et celle que l'on regarde. Une recherche qui redit une étiquette ou un statut sous le même nom ne s'y montre pas (`redite`). Le compte se refait après une pause, jamais pendant la frappe.
- Projets récents et favoris : toute liste passe par `projetsConnus` (`projets.ts`), qui écarte ceux dont le dossier manque. Un clic sur l'un d'eux le retire de la liste, sans fermer le projet ouvert.
- Dans la liste, le synopsis prend sa hauteur d'une copie invisible (`etire`) ; `field-sizing` est éteint dans WebKitGTK 2.54.
- La première action d'une abréviation est annulable seule : `typographie(regles, abrev)` (`greffons.ts`) la joue à part de la frappe.
- Aucun essai n'imprime sur une vraie imprimante : la version d'essai refuse toute imprimante non virtuelle (`impression.rs`), et `essais/impression.sh` rend CUPS injoignable.
- Après chaque modification : `node outils/ranger.mjs` et `node outils/ranger-rust.mjs` (120 colonnes ; ils réécrivent les fichiers), puis `outils/verifier.sh`.
- Au démarrage, sur l'accueil, `volets` est vide et `S.P` nul : rien de branché dans `demarrer` (`principal.ts`) ne les suppose. Un départ manqué recommence une fois sans les réglages de rangement (`sansRangement`, `defauts.ts`) ; toute préférence qui range la fenêtre entre dans `RANGEMENT`.
- Un essai qui part de préférences neuves ne prouve pas que Catulla se relance : `essais/depart.sh` part de réglages retenus, abîmés et anciens. Le jouer avant toute livraison.
- Aucun module de l'interface ne lit au chargement une valeur d'un module évalué après lui : la fenêtre resterait blanche (`outils/ordre.mjs` le vérifie).
- Tout nom de fichier ou chemin lu dans un projet est contrôlé avant usage : un projet peut venir de quelqu'un d'autre.
- Un raccourci (lien symbolique) qui sort du projet ne se suit jamais : `liens_dehors` les compte, les sauvegardes les laissent. Un fichier provisoire se crée par `neuf` (`atomique.rs`), jamais par `File::create`. Les racines d'un projet sont contrôlées par `racines_distinctes` avant toute écriture, conversion comprise.
- Une image arrive toujours plus tard qu'on ne l'a demandée : elle se pose par `deposer` (`illustrations.ts`), dont l'ancre suit le texte, jamais au curseur du moment.
- Ce qu'un module garde en mémoire d'un projet (`connus`, `peintes`…) s'oublie dans `installer` (`projets.ts`).
- Un classeur changé ailleurs se signale par `classeur_externe` (`projet.rs`) ; l'interface demande lequel garder (`reprendreAilleurs`, `projets.ts`).
- Dans un essai, `existe` ne reconnaît que les projets : pour un fichier, `essai_present`.
- Dans `src-tauri`, jamais `.lock().unwrap()` : `tenir` ou `proteger` (`app.rs`). Une panique ne doit ni bloquer la suite ni perdre l'enregistrement.
- Le journal note où une erreur s'est produite, jamais le texte du manuscrit ; il reste sur l'ordinateur.
- `projet.secours.json` est la copie du dernier manifeste lisible : ne pas l'écrire à partir d'un manifeste non vérifié.
- `section()` (`schema.ts`) répare un document que le schéma refuse ; l'original est gardé en version avant la première écriture.
- Une opération faite par le noyau seul (reprise d'un projet) revient à l'interface par `recevoir` (`etat.ts`).
- `charger` (`cloisons.ts`) rend `null` si le document vient de partir : ne pas en faire une erreur. `attendreOperations` ne s'appelle jamais depuis une opération.
- Le classeur garde ses lignes inchangées (`cle`, `classeur.ts`) : ce qu'une ligne montre de plus doit entrer dans cette clé.
- Aucun essai n'émet de son : la version d'essai refuse la parole sans `SPEECHD_ADDRESS`, et `essais/voix.py` tient lieu de service.
- Toute nouvelle commande se range dans `menus.ts` (pur) : une seule place, 12 lignes au plus par menu (essai unitaire). `rangees` met un menu à plat, `entreesMenu` le montre.
- Annuler ou rétablir (`operations.rs`) ne remplace jamais ce qui a été écrit depuis : le texte va en version, tout autre champ changé depuis reste (`epargner`). Un document créé puis annulé ne s'efface que s'il est intact et sans version.
- Les sauvegardes suivent `a_garder` (`sauvegarde.rs`) : les N dernières, puis une par jour, par semaine, par mois. Un fichier qui n'est pas de nous, dans leur dossier, ne s'efface jamais. Le dossier de l'autre disque n'est jamais créé s'il manque.
- `enregistrer()` (`etat.ts`) ne rend faux que si l'écriture échoue : une touche arrivée entre-temps vaut un tour de plus.
- Une action qui part de ce qui est sur le disque commence par `if (!await assurer()) return;` (`etat.ts`), jamais par un `enregistrer()` dont le résultat est ignoré.
- La frappe pendant une opération attend dans `attente.ts` (greffon `patience`, le premier de chaque éditeur, notes comprises) et se rejoue une fois la commande finie, 400 ms au plus après l'opération.
- Un texte remplacé par celui d'un autre programme est d'abord gardé en version (`relire_externes`). Tant qu'une écriture échoue, le même contenu extérieur ne se garde qu'une fois (`gardes`, `projet.rs`).
- Une commande renommée, ajoutée ou retirée touche aussi le manuel (`interface/manuel.fr.md`, commandes citées par `[[nom]]`), la visite (`coeur/src/exemple/livre.txt`) et peut-être le didacticiel : `manuel.test.ts` le vérifie. Puis `node --experimental-strip-types outils/manuel.mjs` réécrit `docs/MANUEL.md`, jamais modifié à la main.
- Une étape du didacticiel se valide sur l'état réel (`FAIT`, `didacticiel.ts`), jamais sur un clic de la carte, et compare à l'état du début de l'étape. Une étape nouvelle va dans `etapes.ts`, `textes.ts` et `essais/didacticiel.js`.
- Le projet d'exercice (`reglages.exercice`) n'est pas un livre : ni projets récents, ni copie sur l'autre disque (`estExercice`). Refait à neuf, seul un dossier qui porte cette marque s'efface.
- **Le plan du livre** (`trame.ts` pur, `tracer.ts` pur, `scenes.ts`, `graphe.ts`, `recit.ts`) n'a pas d'ordre à lui : ses cases sont les scènes du manuscrit, dans l'ordre du livre. `reglages.plan` ne garde que flèches, colonnes et présences ; `trame()` l'accorde au classeur à chaque lecture. Tout geste passe par `agir` (`scenes.ts`) : manuscrit et plan changent et s'annulent ensemble.
- Le plan reste sobre, choix de l'utilisateur : ni idées à placer, ni compteurs, ni couleurs, ni filtre de plus. Dans une case : le nom de la scène et ses personnages, rien d'autre.
- Dans l'interface, « Plan » est le plan du livre et « Liste » l'ancienne vue en lignes ; le code garde `plan` pour la liste (`v_plan`, `plan.ts`) et `graphe` pour le plan.
- Le plan prend toute la fenêtre (`body.en-plan`) : le classeur, caché, ne se redessine qu'en sortant (`cadrer`, `cloisons.ts`). Une commande qui a besoin du classeur ou d'un volet entre dans `HORS_PLAN` (`commandes.ts`).
- Polices : `RANGS` (`polices.ts`) dit lesquelles passent en tête, `polices` (`aspect.rs`) laquelle remplace une police absente ; les changer ensemble. Toute liste de polices passe par `choixPolices` (`dom.ts`). Une police livrée est un fichier fixe (Typst ne lit pas les polices variables), sans changement, avec sa licence, dans `polices/`.
- **Chercher** : une seule règle dit ce que vaut un signe tapé, `motif` (`motif.ts`, pur), pour la barre comme pour « Remplacer dans tout le projet » ; le noyau a la sienne pour l'index (`requete` et `lisser`, `index.rs`). Tout texte mis à la place passe par `rendu` (`motif.ts`).
- Une sélection posée pendant que le clavier est ailleurs ne fait pas défiler ProseMirror : appeler `amener` (`dom.ts`). Un mot trouvé est sélectionné : le clavier reste dans la barre, sinon Entrée l'effacerait.
- **Balayer le texte à la souris** (`balayage.ts`) : ProseMirror ne voit jamais le pointeur hors du texte visible, et ne fait pas défiler tant que le bouton est tenu (`handleScrollToSelection`) ; seule une horloge fait défiler, selon la distance au bord. Rien ne doit recentrer ni redimensionner la page pendant ce temps. Un essai de souris passe par `pointeur` (`outils.js`), vraie souris GTK ; attendre 700 ms avant un second appui au même endroit, sinon c'est un double-clic.
- Un texte prend le clavier par `focus` de sa page, que `sansSauter` (`balayage.ts`) remplace : WebKit défile jusqu'à un curseur à lui, même avec `preventScroll`. Un essai de souris qui commence avec le clavier déjà dans le texte ne voit pas ce défaut : partir d'un vrai clic dans le classeur.
- Teinter coûte bien plus que chercher : `poser` (`occurrences.ts`) teinte autour de l'occurrence courante, `etendre` le reste après une pause. Pendant la frappe, les teintes suivent, rien n'est relu.
- `.ProseMirror` garde `-webkit-nbsp-mode:normal` : sans lui, WebKit coupe aux espaces insécables dans une zone modifiable.
- **Compiler** : un seul réglage pour chaque chose, dans la présentation (l'interface dit « présentation », le code `Format`). `verser` (`ouvertures.ts`) y fait entrer les choix d'avant la 1.4.0. Ce qui n'est pas enregistré vit dans `reglages.compilation.retouches`, et toute retouche passe par `regler` (`compiler.ts`), qui la rend annulable.
- **Présentations** : la galerie (`presentation.ts`) range les nôtres d'après `LIVREES`, avec une phrase `fd_ID` chacune (`textes.ts`) ; une présentation livrée de plus entre dans les deux, dans `integres()` et dans la liste de `essais/compilation.py`. Aucune n'est liée à un fichier : chaque sortie retient la sienne (`c.formats`). La choisir est un `Pas` annulable (`choisir`, `compiler.ts`).
- Une miniature (`feuillet`, `miniature.ts`) est tracée d'après les vrais réglages ; ses classes (`maquettine`, `grandeur`, `surlisiere`) ne servent nulle part ailleurs.
- Word et LibreOffice comptent un interligne en pourcentage sur la hauteur propre à la police : `plancher` (`aspect.rs`) leur donne une hauteur minimale en points dès que la police n'a pas la hauteur ordinaire. Jamais une hauteur exacte : elle couperait les images. Un manuscrit en Liberation garde son pourcentage, donc son « interligne double ».
- Une ouverture toute faite (`appliquer`, `ouvertures.ts`) doit se reconnaître ensuite (`modeleDe`). Une sorte de texte qui partage sa mise en page en reçoit une à elle dès qu'on la règle (`propre`).
- Ce qui se désigne d'un clic porte une adresse : `data-e`, `data-m`, `data-d` en HTML, liens `catulla:` dans le PDF de l'aperçu. Jamais dans un fichier produit.
- L'aperçu rend un extrait en parties entières (`extraire`, `compilation/mod.rs`) ; les vrais numéros de page viennent de `compter_pages`, qui compose tout le livre à part, sur un tiers des cœurs.
- Dans un PDF, l'espace d'avant (`aspect.avant`) disparaît en haut d'une page : l'espace au-dessus d'une ouverture est `blancs`, en lignes.
- Une feuille CSS fautive est laissée de côté en entier et signalée ; rien n'y va chercher un fichier ailleurs (`feuille.rs`). Une image d'ornement voyage dans la présentation, réduite (`parure.rs`).
- **Images du texte** : un bloc `image` entre deux paragraphes (`schema.ts`, `photo.ts`), sa légende dedans, sans note. Sa taille est un mot (petite, moyenne, grande, page), jamais une mesure ; elle vit dans le texte, et l'écran de compilation l'y change (`retailler`, `illustrations.ts`), annulable. Un projet ne passe au format 6 que si un texte montre une image (`ILLUSTRE`, `modele.rs`).
- Une image en pleine page est une partie à elle (`planche`, `livre.rs`) ; en tête d'un chapitre, elle passe devant son titre, page de gauche. Un texte qui n'a que cela n'a ni titre ni numéro. Les rangs des images sont ceux du livre entier, même dans un extrait (`Extrait.figures`).
- **Lignes face à face** (`texte.grille`, absent si éteint) : tout ce qui n'est pas une ligne de texte passe par `Grille::caler` (`pdf.rs`), qui lui donne un nombre entier de lignes. Un bloc nouveau dans le PDF y passe aussi ; `lignes_face_a_face` (`figures.rs`) mesure chaque ligne de chaque page. Éteint, la source Typst reste celle d'avant.
- `aria-busy` sur l'aperçu dit dès le changement qu'il n'est plus à jour : un essai attend sa disparition, jamais une durée.
- `feuilleter.ts` tient trois choses à part : `jeton` (un nouveau livre arrive), `tour` (une autre page se dessine), `enAttente` (le document demandé tant qu'on n'y est pas). Les confondre laissait un livre périmé à l'écran ou perdait un clic (défauts présents jusqu'à la 1.4.0). Un PDF remplacé n'écrit plus rien dans les repères.
- Une toile (`canvas`) que l'on garde pour la remontrer se dessine avec `pinceau` (`dom.ts`) : sinon WebKit la rend blanche dès qu'elle a quitté la page. Ses pixels, eux, se lisent toujours, et `essai_cliche` la redessine : seule une photo du vrai écran prouve ce qui se voit (`essais/ecran.sh`).
- Une opération de structure passe par `operer` (`etat.ts`) et `coeur/src/operations.rs` : annulable, et le texte retouché depuis est gardé en instantané.

## Décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-12-24 | Nom : Catulla | Donné par l'utilisateur ; aucun homonyme trouvé |
| 2026-12-24 | Matrice de parité validée, phases étoilées et écarts compris | Accord de l'utilisateur |
| 2026-12-24 | CLA-26, CLA-18, VUE-16, NAV-13 et PRF-13 ajoutées en 1b, CLA-27 en phase 2 | Tirées des captures de l'utilisateur |
| 2026-12-25 | Romans et nouvelles seulement : listes, tableaux, images dans le texte et citations en dernier | Demande de l'utilisateur |
| 2026-12-25 | « Version 7.0 » lue comme 0.7.0 : la numérotation continue (de même 8.0 et 9.0) | Dit à l'utilisateur, sans objection |
| 2026-12-25 | Huit planches de la 0.8.0 validées (page « 0.8.0 » du canevas, `maquette/v080.py`) | « Oui valide tout tout seul » |
| 2026-12-25 | La 0.9.0 suit la 0.8.0 sans attendre de confirmation : fonctions nouvelles, et audit du code (maintenabilité, sécurité, robustesse) avec corrections | Demande de l'utilisateur. Restent à lui : `sudo`, téléchargements, suppressions |

Noms de repli : Liassier, Paperolle, Manuscrire. Contrôlés le 2026-12-24 : npm, crates.io, PyPI, Flathub, GitHub, DNS. Marques déposées non contrôlées.

| 2026-12-26 | Six planches des menus validées (page « Menus, à valider », `maquette/menus.py`), barre de menus désactivée au départ | « Ça me va comme ça oui » |
| 2026-12-26 | La 1.0 donne la priorité à la solidité sur les nouveautés ; elle garde le format 5 (préférence `ailleurs`, hors du projet) | « très robuste et prêt enfin pour écrire un roman de bout en bout » |
| 2026-12-26 | Plan du livre codé directement ; écartés : modèles de structure, courbes de tension, chronologie, variantes, alertes, couleurs, fiches dans le plan | « Ne fais pas une version à essayer à la souris, code là directement » |
| 2026-12-26 | Polices : Garamond en tête, puis Minion, Sabon, Palatino et Book Antiqua, Baskerville ; les payantes ne sont pas livrées, seulement leurs équivalents libres | Demande de l'utilisateur, téléchargement accepté |
| 2026-12-26 | Recherche : accents ignorés, sauf tant que le remplacement est ouvert | « ou » changé en « et » emporterait « où » |
| 2026-12-25 | Écartées de la 0.9.0 : recherche par motif (REC-05), liens internes dans l'EPUB (LIE-05) | Peu utiles au roman |
| 2026-12-27 | Compilation : huit planches validées (page « Compiler », `maquette/compiler.py`), l'EPUB d'abord ; écartés : tableaux, listes, LaTeX, commandes de conversion | « Oui, construis » |
| 2026-12-27 | Finitions du livre : six planches validées (`maquette/finitions.py`) ; écartés : images à fond perdu, couverture à plat avec dos, RTF, raccourcis réglables | « Oui, construis » |
| 2026-12-29 | Présentations : trois planches validées ; écartés : scénario, plans numérotés, LaTeX, étape « affecter les mises en page » | « Oui, construis » |
| 2027-01-02 | Thèmes Sépia et Anthracite, le vert de Catulla gardé ; photos montrées avant de coder | « Oui, ajoute les deux » |
| 2026-12-26 | Icône : l'enluminure E2, « la grande plume » (`maquette/icone.py` écrit `src-tauri/icons/`, version simplifiée à 16, 24 et 32 pixels ; l'accueil montre le même fichier) | Choix de l'utilisateur |

### Pile et formats, acceptés le 2026-12-24

- **Pile** : Tauri 2, WebKitGTK, ProseMirror, Rust. 
- **Format source** : un fichier JSON par document (arbre ProseMirror avec version de schéma). Il garde sans perte styles, notes et passages en langue étrangère ; un export Markdown assure la lisibilité hors de l'application.
- **Correcteur** : le nôtre (Hunspell lu par `spellbook` en Rust, décorations ProseMirror), pas celui de WebKit. Sur les clichés, WebKit ne soulignait rien, ni dans le texte existant ni à la frappe ; cause non cherchée. Le nôtre permet aussi le dictionnaire de projet et les passages en langue étrangère.
- **Vue continue** : un seul éditeur contenant une section par document.
- **Format 2** (1b) : premier niveau libre, réglages par projet, notes, médias. Un projet de format 1 est converti à l'ouverture, après une archive.
- **Format 3** (2) : `Document.champs` (absent quand vide), `reglages.champs` et `reglages.collections` ; marques `commentaire` et `surligne`, lien interne `catulla:UUID`. La 0.4.0 refuse un projet de format 3.
- **Format 4** (2, 0.6.0) : genre `separateur`, `Document.modeleEnfants` et `autresNoms` (absents quand vides), `reglages.styles`, marque `caractere` (style de mots), `Format.styles` et `options.commentaires` à la compilation, `historique.json` (écrits et retirés par jour). La 0.5.0 refuse un projet de format 4.
- **Format 5** (2, 0.8.0) : marque `revision`, `reglages.revisions`, `Document.image` (absents quand vides). La 0.7.0 refuse un projet de format 5.
- **0.7.0 garde le format 4** : `Document.signets` et `reglages.signets` (absents quand vides), sixième format de compilation `epreuve`. La 0.6.0 ouvre ces projets.
- **0.9.0 garde le format 5** : `reglages.noms` et `projet.secours.json` sont ignorés par la 0.8.0, qui ouvre ces projets.
- **1.2.0 garde le format 5** : `reglages.plan` est ignoré par la 1.1.0, qui ouvre ces projets.
- **1.4.0 garde le format 5, et la version 1 des présentations** : leurs champs nouveaux sont facultatifs. La 1.3.0 ouvre ces projets, ignore ces champs et rend l'allure d'avant.
- **Format 6** (2, 1.5.0) : bloc `image` dans un texte. Écrit seulement quand un texte en contient une ; tous les autres projets restent au format 5, que la 1.4.0 ouvre. Champs nouveaux et facultatifs : `texte.grille` et `illustrations` d'une présentation, `serie`, `tome` et `serieCachee` du livre.
- **Voix** : Speech Dispatcher (`coeur/src/voix.rs`), par sa prise locale ; ni bibliothèque ni réseau. Paquets recommandés, pas exigés.
- **Impression** : un PDF fait par nous, remis à la boîte GTK du bureau (`impression.rs`). Elle retient l'imprimante et le papier, jamais les pages ni les copies.
- **Modèles de projets** (un projet créé d'un modèle garde les identifiants de ses documents, ce qui maintient liens, signets et collections ; seul l'identifiant du projet est neuf) : `~/.config/catulla/modeles/*.catulla-modele`, une archive ZIP du projet sans corbeille, instantanés ni historique ; les textes du manuscrit n'y sont que sur demande. Les trois modèles fournis (roman, nouvelles, essai) sont dans `modeles.rs`.
- **PDF** : `pdfjs-dist` (Apache-2.0), embarqué et chargé à la demande ; ses licences sont dans le paquet.
- **PDF produit** : Typst 0.13.1 en bibliothèque (Apache-2.0), sans programme extérieur ; polices du système, incorporées au fichier. `psm` est fixé à 0.1.26 dans `Cargo.lock` : les suivants demandent un Rust plus récent.
- **DOCX, ODT, EPUB et page HTML** : écrits par nous, sans modèle. Les folios de la table des matières DOCX viennent d'une composition PDF du même livre ; Word peut les décaler un peu tant que la table n'est pas mise à jour.
- **Formats de compilation** : partagés entre projets, dans `~/.config/catulla/formats/*.catulla-format` ; le projet garde une copie de ceux qu'il utilise (`reglages.compilation.copies`). Modifier un format livré en crée un autre.
- **Validation** : EPUBCheck 4.2.6 et Java 21 dans `outils/epub/`, LibreOffice et poppler du système. Outils d'essai, absents du paquet.
- **Accueil à chaque lancement** (0.4.1), demandé par l'utilisateur ; `rouvrir` est désactivé d'office, un projet donné en argument s'ouvre directement.
- **Fenêtre sans barre de titre** (0.4.0) : sous Wayland, la barre GTK est cachée mais les décorations restent, ce qui garde l'ombre et l'étirement ; sous X11, fenêtre non décorée. Déplacement et boutons : `fenetre.ts` et la commande Rust `fenetre`.
- **Préférences** : `apparence` (3) marque le passage aux nouvelles valeurs par défaut (`defauts.ts`), fait une seule fois et seulement pour les valeurs jamais changées.
- **Thèmes** : clair, sépia, anthracite, sombre (`THEMES`, `dispositions.ts`). Chacun donne toutes ses couleurs en tête de `style.css` ; une règle qui vise un fond sombre nomme `sombre` et `anthracite`. `themes.test.ts` compare les listes et mesure les contrastes. « Comme le bureau » ne choisit qu'entre clair et sombre. Lu auprès du portail XDG ; `prefers-color-scheme` de WebKitGTK répond faux.

## Organisation

- `coeur/` : Rust sans interface (format, migrations, écriture atomique, verrou, index, opérations de structure, instantanés, sauvegardes, orthographe, `echange/` pour l'import DOCX, Markdown, RTF et Scrivener (`scriv.rs`, lecture seule du projet d'origine), `modeles.rs`, `historique.rs`, `frequences.rs` (répétitions), `revisions.rs`, `images.rs`, `ouverture.rs`, `recherche.rs` (et rétroliens), `instantanes.rs`, `sauvegarde.rs`, `atomique.rs`, `envoi.rs` (d'un projet à l'autre), `exemple.rs` (lit `exemple/livre.txt`, le livre d'exemple, et `exemple/exercice.txt`, celui du didacticiel ; images par `maquette/exemple.py`), `voix.rs`, `compilation/` pour les formats, le livre, `aspect.rs` (l'allure de chaque élément), `parure.rs` (ornements), `polices.rs` (polices dans l'EPUB), `feuille.rs` (CSS ajoutée), `illustration.rs` (images du texte : taille, netteté, gris), ses sept rendus et `fiches.rs` (fiches et plan imprimés)).
- `src-tauri/` : commandes et fenêtre. `app.rs` (état), `journal.rs`, `projet.rs`, `documents.rs`, `livre.rs`, `bureau.rs`, `cadre.rs` (fenêtre principale), `satellite.rs` (fenêtres détachées), `impression.rs`, `voix.rs`, `essais.rs`. L'option `essais` ajoute l'injection de touches ; `paquet/construire.sh` refuse de la livrer.
- `interface/` : TypeScript, ProseMirror. `principal.ts` branche les vues ; `poste.ts`, `structurer.ts`, `cloisons.ts` (volets), `pied.ts`, `trouver.ts`, `projets.ts`, `commandes.ts` (toutes les commandes), `menus.ts` (où elles se rangent), `atelier.ts` (bandeau, accueil), `incidents.ts` ; `etat.ts` tient l'état, `etats.ts` le texte partagé entre volets ; `volet.ts`, `liege.ts`, `plan.ts`, `inspecteur.ts`, `dialogues.ts`, `media.ts`, `compiler.ts` (écran de compilation ; réglages dans `compilation.ts`, présentations dans `ouvertures.ts` (pur), colonne de gauche dans `contenu.ts`, pages de réglages dans `presentation.ts`, leurs commandes dans `manettes.ts`, vignettes dans `miniature.ts`, livre au centre dans `feuilleter.ts`) sont les vues ; `palette.ts` (Ctrl+P), `flottante.ts` (barre près de la sélection), `fenetre.ts` (bandeau), `commentaires.ts`, `reprise.ts` (import Scrivener et son bilan), `champs.ts`, `collections.ts` (et la recherche filtrée), `comparer.ts`, `signets.ts`, `insertions.ts` (caractères, dates), `relecture.ts` (répétitions, impression) ; `defauts.ts`, `styles.ts` (pur) et `feuille.ts` (éditeur de styles, recherche par style), `modeles.ts` (documents, fiches, projets), `suivi.ts` (pur) et `historique.ts` ; `filtre.ts`, `filtres.ts` et `comparaison.ts` (purs) ; `affichage.ts` (bouton « Affichage » et filtre d'un volet) ; `passages.ts` (pur) et `relire.ts` ; `passe.ts` (pur) et `revision.ts` ; `acote.ts` (documents gardés à côté), `images.ts` (portraits, adresses des images), `photo.ts` (l'image dans l'éditeur) et `illustrations.ts` (boîte de choix, taille) ; `occasions.ts` (pur), `versions.ts` et `lue.ts` (version lue dans un volet) ; `dispositions.ts` (pur) et `espaces.ts` ; `noms.ts` et `prenoms.ts` (purs), `repertoire.ts` (noms du livre, générateur), `completer.ts` (noms sous le curseur) ; `ecouter.ts` ; `envoi.ts` ; `attente.ts` ; `balayage.ts` (sélection à la souris) ; `manuel.ts` (pur) et `aide.ts` (manuel à l'écran), `etapes.ts` (pur) et `didacticiel.ts` ; `trame.ts` (pur, le plan), `tracer.ts` (pur, le dessin des flèches), `scenes.ts` (du plan au projet), `graphe.ts` et `recit.ts` (ses deux vues) ; `motif.ts` (pur), `occurrences.ts` (relevé et teintes) et `trouver.ts` (recherche du projet, barre du texte). `essais/` : essais dans la vraie fenêtre. `paquet/` : le .deb. `outils/` : compilateurs locaux.
- `polices/` : les quatre polices livrées et leurs licences ; le paquet les met dans `/usr/share/fonts/catulla`, `essais/lancer.sh` les montre aux essais
- `maquette/` : `menus.py` (planches des menus, validées ; lit encore les menus de la 0.9.0, ne sert plus de référence : c'est `menus.ts`) ; `generer.py` écrit les écrans de la nouvelle interface (couleurs, tailles et icônes de référence, clair et sombre) dans `maquette/project/` ; canevas en ligne : adresse privée, jamais écrite dans le dépôt
- Un projet : `Nom.catulla/{projet.json, documents/UUID.json, medias/, instantanes/, conflits/, dictionnaire.txt}`. Index dans `~/.cache/catulla`, sauvegardes dans `~/.local/share/catulla/sauvegardes` (texte non enregistré à la fermeture : `secours/`, à côté), préférences dans `~/.config/catulla`.

## Mesures de l'application (0.4.0 ; les suivantes au même niveau, 2026-12-25)

Projet témoin de 300 000 mots, 95e centile, sur secteur. X11 : Xvfb. Wayland : GNOME sans écran, relié au portail du vrai bureau.

| Mesure | Seuil | Wayland | X11 | 1c (Wayland ; X11) |
|---|---|---|---|---|
| Frappe, document de 1 000 mots | < 30 ms | 13,8 ms | 13,3 ms | 13,1 ; 13,6 ms |
| Frappe pendant le rendu d'un PDF | < 30 ms | non mesuré | 13 ms | 12 ms (X11) |
| Frappe, vue continue de 50 000 mots | < 30 ms | 20,2 ms | 21,0 ms | 20,8 ; 19,1 ms |
| Même vue dans deux volets | < 30 ms | 23,4 ms | 22,5 ms | 24,5 ; 27,5 ms |
| Frappe, manuscrit entier (300 000 mots) | aucun | 39 ms | 39 ms | 38 ; 39 ms |
| Ouverture, index présent | < 2 s | 0,6 s | 0,6 s ; 1,5 s une fois | 0,6 à 1,15 s ; 0,6 s |
| Changement de document | < 100 ms | 15 ms | 16 ms | 48 ; 25 ms |
| Recherche | < 300 ms | 49 ms | 52 ms | 53 ; 52 ms |
| Affichage : liège ; plan (330 lignes) ; manuscrit entier | aucun | 34 ; 284 ; 661 ms | 35 ; 275 ; 662 ms | 31 ; 279 ; 637 ms (Wayland) |

Compilation des 300 000 mots par l'écran, X11 :

| Sortie | Seuil | Fichier écrit | Aperçu |
|---|---|---|---|
| EPUB | < 10 s | 0,2 s | 0,12 s |
| DOCX (3 s avec table des matières paginée) | aucun | 0,2 s | 0,8 s |
| PDF, 632 pages | aucun | 4,5 s | 0,9 s |
| Markdown ; texte | aucun | 0,15 ; 0,06 s | 0,1 s |

- 0.5.0 : frappe 13,5 ; 14,2 ms (Wayland ; X11), 50 000 mots 19,9 ; 20,7 ms, deux volets 24,3 ; 24,0 ms, recherche 50 ; 51 ms, ouverture 0,6 s. Synopsis avec une collection de 330 documents affichée : 26 ms (X11).
- 0.6.0 : frappe 13,6 ; 14,4 ms (Wayland ; X11), 50 000 mots 20,4 ; 21,8 ms, deux volets 24,7 ; 24,4 ms, changement de document 15 ; 23 ms, recherche 52 ; 54 ms, ouverture 0,6 s.
- 0.7.0, **sur batterie** (les autres versions l'ont été sur secteur, chiffres non comparables) : frappe 13,7 ; 13,8 ms (Wayland ; X11), 50 000 mots 23,1 ; 23,5 ms, deux volets 24,2 ; 23,2 ms, changement de document 26 ; 30 ms, recherche 56 ; 51 ms, ouverture 0,7 s, manuscrit entier 55 ; 52 ms. L'interface 0.6.0 mesurée en alternance au même moment (X11) donne les mêmes temps : aucune perte.
- 0.8.0, sur secteur : frappe 13,9 ; 13,7 ms (Wayland ; X11), 50 000 mots 20,9 ; 20,1 ms, deux volets 24,1 ; 22,2 ms, changement de document 15 ; 20 ms, recherche 50 ; 51 ms, ouverture 0,6 s. Frappe avec une passe allumée et chaque aspect de « Relire », X11 : 12 à 17 ms, sur 1 000 comme sur 50 000 mots. Synopsis : 21 à 29 ms, le plus près du seuil.
- 0.9.0, **sur batterie** : frappe 13,3 ; 13,8 ms (Wayland ; X11), 50 000 mots 23,1 ; 20,7 ms, deux volets 25,3 ; 22,2 ms, changement de document 25 ; 30 ms, recherche 55 ; 51 ms, ouverture 0,7 s. Avec 300 noms à proposer (X11) : 16 ms sur 1 000 mots, 21 ms sur 50 000. Synopsis : 22 à 28 ms ; différer le redessin après l'image le ralentit (31 ms contre 24).
- 1.0.0, sur secteur (X11) : frappe 13,8 ms, 50 000 mots 21,2 ms, deux volets 22,7 ms, changement de document 25 ms, recherche 51 ms, ouverture 0,6 s, synopsis 24 ms. Sauvegarde de 300 000 mots pendant la frappe : 0,9 s, frappe inchangée (14 à 15 ms). Séance de 1 232 documents ouverts : mémoire de 414 à 495 Mio, frappe 16 ms (médiane) du début à la fin.
- 1.2.0, sur secteur (X11) : frappe 13,5 ms, 50 000 mots 20,1 ms, deux volets 23,0 ms, changement de document 16 ms, recherche 51 ms, ouverture 0,6 s, synopsis 24 ms. Plan de 300 scènes : ouverture 0,16 s, présences relues dans tout le livre 18 ms, frappe dans le récit 12,7 ms (la pire touche : 21 ms ; elle montait à 187 ms à chaque retour à la ligne, tant que la page remesurait toutes ses scènes).
- 1.2.1, sur secteur (X11), texte en EB Garamond : frappe 13,7 ms, 50 000 mots 19,1 ms, deux volets 22,3 ms : la police ne coûte rien.
- 1.3.0, sur secteur (X11) : frappe 13,9 ms, 50 000 mots 20,7 ms, deux volets 22,8 ms, changement de document 21 ms, recherche 55 ms, ouverture 0,6 s, synopsis 24 ms. Barre de recherche, sur 50 000 puis 300 000 mots : une lettre dans le champ 29 ; 62 ms, occurrence suivante 25 ; 37 ms, frappe dans le texte barre ouverte 15 ; 22 ms. « Tous » : 5 800 remplacements en 1,5 s ; refusé au-delà de 8 000 (46 000 figeaient la fenêtre 70 s).
- 1.4.0, sur secteur (X11) : frappe 12,9 ms, 50 000 mots 20,2 ms, deux volets 21,7 ms, changement de document 24 ms, recherche 51 ms, ouverture 0,6 s, synopsis 24 ms : rien de perdu. Compilation de 300 000 mots : EPUB 0,3 s, DOCX 0,2 s, PDF de 792 pages 3,9 s ; réglage changé, page refaite : 0,35 s (EPUB), 1,4 s (PDF) ; aller au dernier texte 1,1 s ; pages du livre entier comptées en 3 s, sans arrêter l'aperçu.
- 1.5.0, sur secteur (X11) : frappe 14,1 ms, 50 000 mots 20,2 ms, deux volets 22,1 ms, changement de document 25 ms, recherche 52 ms, ouverture 0,6 s, synopsis 24 ms. Compilation de 300 000 mots : EPUB 0,3 s, DOCX 0,2 s, PDF 3,9 s ; frappe pendant un rendu 13 ms. Lignes face à face, livre imprimé de 1 143 pages : 8,3 s avec comme sans.
- 1.5.1, sur secteur (X11), bibliothèques corrigées et Rust 1.101 : frappe 14,5 ms, 50 000 mots 19,5 ms, deux volets 22,0 ms, changement de document 25 ms, recherche 52 ms, ouverture 0,6 s, synopsis 24 ms : rien de perdu.
- 1.6.2, sur secteur (X11) : frappe 12,9 ms, 50 000 mots 19,3 ms, deux volets 21,9 ms, changement de document 22 ms, recherche 50 ms, ouverture 0,6 s, synopsis 24 ms : rien de perdu.
- 1.7.0, sur secteur (X11) : frappe 13,8 ms, 50 000 mots 20,3 ms, deux volets 22,5 ms, changement de document 26 ms, recherche 56 ms, ouverture 0,6 s, synopsis 21 à 24 ms : rien de perdu.
- L'aperçu attend en plus 0,16 s après la dernière modification, à dessein. Il montre le vrai livre, un extrait à la fois.
- Première ouverture avec reconstruction de l'index : 2,5 à 3,6 s (hors seuil : celui-ci vaut pour un index présent).
- `content-visibility: auto` ramène le manuscrit entier à 20 ms environ, mais casse la numérotation des notes et la position de défilement : non retenu.

Limites connues de la compilation :
- DOCX jamais ouvert dans Word lui-même, seulement dans LibreOffice. LibreOffice montre l'en-tête sur certaines premières pages de chapitre qui suivent une page blanche, et peut placer les notes « en fin de chapitre » à la fin du livre.
- Les petites capitales ne sont pas rendues en Markdown.

## Prototype de la phase 0

Son code est parti le 28 décembre 2026 ; il reste dans l'historique de Git.

Contenu : 300 000 mots en 300 documents, vue continue de 50 000 mots, correcteur actif, X11 (par XWayland) et Wayland.

Mesures du 2026-12-24, correcteur Hunspell actif (95e centile, 200 frappes, 100 changements, 50 recherches) :

| Mesure | Seuil | Wayland | X11 |
|---|---|---|---|
| Frappe, document de 1 000 mots | < 30 ms | 17,1 ms | 16,4 ms |
| Frappe, vue continue de 50 000 mots | < 30 ms | 19,5 ms | 19,7 ms |
| Ouverture, index présent | < 2 s | 0,43 s (*) | 0,44 à 0,48 s |
| Ouverture, index à reconstruire | < 2 s | 0,55 s | non mesuré |
| Changement de document | < 100 ms | 24 ms | 24 ms |
| Recherche | < 300 ms | 44 ms | 43 ms |
| Affichage de la vue continue | aucun | 162 ms | 161 ms |
| Contrôle orthographique des 50 000 mots | aucun | 304 ms | 304 ms |

(*) Mesuré avant l'ajout de notre correcteur.

Limites : la frappe va de l'injection de la touche dans GTK à la remise de l'image par le moteur, sans le délai du compositeur ni de l'écran ; touches mortes et IBus non testés ; projet déjà en cache disque ; texte synthétique, sans notes ni images ; X11 à travers XWayland, pas une session X11 native. Mémoire en vue continue : environ 340 Mio.

Machine de test : AMD Ryzen 5 5600H, 14 Gio de mémoire, Debian 13, GNOME Shell 48.7 sous Wayland, WebKitGTK 2.54.5.

## Commandes

Toujours `. outils/env.sh` d'abord (rien n'est installé dans le système). Rust 1.101 est dans `outils/rust` (archives officielles, hors du dépôt) ; après une mise à jour de bibliothèques : `npm ci` et `cargo fetch --locked --target x86_64-unknown-linux-gnu`.

- contrôles rapides, tous ensemble (moins d'une minute) : `outils/verifier.sh` ; séparément : `npm run types`, `npm test`, `cargo test -p coeur --release`
- compiler pour les essais : `essais/construire.sh` (vérifie d'abord les types : une fonction non importée passait inaperçue jusqu'à l'écran)
- fichiers compilés : `cargo build --release -p coeur --example compiler`, puis `python3 essais/compilation.py` (EPUBCheck, LibreOffice, poppler ; `GARDER=1` conserve les fichiers) et `python3 essais/ouvertures.py` (les huit ouvertures, faites par le code de l'interface ; ce qu'ils partagent est dans `essais/lecture.py`), `python3 essais/illustre.py` (images, netteté, gris) ; `essais/planche.sh FORMAT` montre les pages
- essais dans la fenêtre : `essais/lancer.sh essais/X.js` (X11 virtuel) ou `essais/wayland.sh essais/X.js`, avec X = `bout-en-bout`, `structure`, `vues`, `echanges`, `compiler` (en quatre parts : `compiler:fichiers compiler:ecran compiler:galerie compiler:pages`), `images` (dans le texte), `images-livre` (dans l'écran de compilation ; aussi lignes face à face, série et tome), `interface`, `annotations`, `collections`, `atelier` (styles, filtre, focus, historique), `modeles`, `romans` (corbeille, tri, envoi, branche, synopsis, liège, plan), `relecture` (références, volets, abréviations, caractères, mise en forme, répétitions, impression), `reecrire` (relire, révision), `acote` (documents à côté, fenêtre détachée, portraits), `versions`, `espaces`, `incidents` (pannes provoquées, moteur arrêté), `noms` (noms, écoute), `voisins` (autre projet, favoris, exemple, rétroliens, fiches imprimées), `sauvegardes` (archives, restauration, autre disque, enregistrer sous), `attente` (frappe pendant une opération), `chercher` (barre de recherche, remplacement, parcours des résultats), `balayage` (sélection à la souris), `plan` et `plan-dur` (plan du livre ; cas durs, toutes les commandes), `didacticiel` en quatre parts (`essais/ensemble.sh x didacticiel:ecrire didacticiel:relire didacticiel:livre didacticiel:manuel`). `essais/ensemble.sh x|w SUITE…` les lance ensemble (X11 ou Wayland) et montre bilans et échecs. `essais/scriv.py` fabrique le projet Scrivener d'essai. `visite` prend des clichés (`PARTIE` = `textes`, `structure`, `boites`, `compiler`, `nouveau`).
- fenêtre sans barre de titre : `essais/fenetre.sh` (GNOME sans écran, souris virtuelle)
- solidité : `essais/roman.sh` (un roman entier, `LANCE=essais/wayland.sh` pour Wayland), `essais/pannes.sh` (disque débranché, dossier protégé), `essais/refus.sh` (écriture refusée, fichier changé ailleurs), `essais/accents.sh` (touches mortes), `essais/endurance.sh SECONDES` (mémoire, vitesse) ; `PARTIE=GRAINE:GESTES DUREE=280 essais/lancer.sh essais/singe.js` (gestes au hasard, une graine rejoue la même suite ; `GRAINE:GESTES:plan` insiste sur le plan) ; le même, `PARTIE=GRAINE:GESTES DUREE=140 essais/lancer.sh essais/compiler-singe.js`, dans l'écran de compilation, puis sept fichiers par présentation laissée par le hasard
- ce que montre le vrai écran : `essais/ecran.sh` (GNOME sans écran, photos ; aperçu PDF, Word, LibreOffice et PDF des Recherches, 30 s)
- impression : `essais/impression.sh` (vraie boîte du bureau, écran virtuel, dans un fichier)
- départ avec des réglages retenus : `essais/depart.sh` (8 s ; `LANCE=essais/wayland.sh` pour Wayland)
- sûreté : `essais/surete.sh`, `essais/reouverture.sh`, `essais/hors-ligne.sh`
- vitesse : `essais/vitesse.sh` (sur une copie), **seul sur la machine** ; `essais/vitesse.sh reecrire` pour la frappe avec des noms à proposer, une passe et la relecture ; `essais/vitesse.sh plan` pour le plan du livre ; `essais/vitesse.sh chercher` pour la barre de recherche ; compilation : `essais/lancer.sh essais/compiler-grand.js COPIE_DU_PROJET_TÉMOIN` ; `LANCE=essais/wayland.sh BUS_VRAI=$DBUS_SESSION_BUS_ADDRESS` pour Wayland. Sans `BUS_VRAI`, l'ouverture prend 25 s de trop : trousseau absent de la session d'essai.
- version : `src-tauri/Cargo.toml` et `src-tauri/tauri.conf.json`, les deux
- paquet : `paquet/construire.sh`, puis `essais/paquet.sh ancien.deb nouveau.deb` (conversion d'un projet de la version précédente). Il se compile à part, dans `target/paquet` : le programme d'essai reste en place. La construction s'arrête si un chemin de l'ordinateur ou un outil d'essai se trouve dans le programme, ou s'il demande une glibc plus récente que Debian 13 (2.41) : `release.yml` reste donc sur `ubuntu-24.04`, jamais `latest`.
- icône pour GitHub et la documentation : `python3 maquette/vignettes.py` écrit `docs/icone/` (SVG, 512, avatar 500, aperçu social 1280 × 640). Le README est en anglais, à la demande de l'utilisateur ; le reste du dépôt reste en français.
- captures du README et du manuel : `essais/captures.sh` (projet d'exemple, `docs/images/` et `interface/manuel/`)
- projet témoin (300 000 mots, `essais/temoin/`, hors du dépôt) : `node essais/temoin.mjs` le fabrique s'il manque ; vitesse, endurance, paquet et `compilation.py` en prennent une copie
