# Manuel de Catulla

<!-- Écrit par outils/manuel.mjs : corriger interface/manuel.fr.md, puis relancer. -->

- [Premiers pas](#premiers-pas)
- [Écrire](#ecrire)
- [Mettre en forme](#forme)
- [Ranger dans le classeur](#ranger)
- [Couper et réunir](#couper)
- [Faire le plan](#plan)
- [Voir le livre de haut](#haut)
- [Fiches, étiquettes et personnages](#fiches)
- [Avoir plusieurs choses sous les yeux](#cote)
- [Chercher et remplacer](#chercher)
- [Notes, commentaires et liens](#notes)
- [Se relire](#relire)
- [Garder les anciennes versions](#versions)
- [Se fixer un but](#buts)
- [Faire le livre](#compiler)
- [Imprimer](#imprimer)
- [Faire entrer et sortir des textes](#echanges)
- [Ne rien perdre](#perdre)
- [Régler Catulla](#regler)
- [En cas de souci](#souci)
- [Toutes les commandes](#commandes)

<a id="premiers-pas"></a>

## Premiers pas

Catulla sert à écrire des livres longs : un roman, un recueil de nouvelles. Au lieu d’un seul long fichier, le livre est fait de petits textes, une scène chacun, que l’on range, que l’on déplace et que l’on relit séparément. Quand tout est prêt, Catulla les réunit et en fait un livre.

Tout reste sur votre ordinateur. Catulla n’envoie rien, nulle part, et fonctionne sans connexion.

![La fenêtre de Catulla : le classeur à gauche, le texte au milieu](../interface/manuel/ecrire.png)

### Trois façons de commencer

- **Apprendre en faisant.** **Didacticiel** ouvre un petit projet d’exercice et vous guide geste par geste. Vos livres n’y sont pas.
- **Regarder un livre terminé.** **Projet d’exemple** crée « Le dernier feu », une nouvelle complète où presque toutes les fonctions ont servi. Une visite en sept pages dit où regarder.
- **Se lancer.** **Nouveau projet** (Ctrl+Maj+N) crée le vôtre. Le modèle « Roman » pose des parties, des chapitres et des fiches de personnages ; « Recueil de nouvelles » pose une suite de textes ; le projet vide ne pose rien.

### La fenêtre

- À gauche, **le classeur** : tout ce que contient le projet, en arborescence. **Classeur** (Ctrl+Alt+B) le montre ou le cache. Le bouton **Classeur**, en haut, mène aussi au [plan](#plan).
- Au milieu, **la page** : le texte choisi, ou un groupe de textes, ou leurs cartes.
- À droite, **l’inspecteur** : ce que l’on sait du texte choisi. **Inspecteur** (Ctrl+Maj+I) le montre ou le cache.
- En bas, le nombre de mots, votre séance du jour et l’avancement du livre.

### Trouver une commande

Trois chemins mènent à tout. Le bouton de menu, en haut à gauche (F10), classe les commandes par thème ; tapez quelques lettres et il les cherche. **Rechercher ou agir** (Ctrl+P) trouve à la fois un document, un mot du livre ou une commande. **Raccourcis clavier** (Ctrl+F1) montre les touches.

Dans ce manuel, une commande s’écrit ainsi : **Relire** (F7). Son menu est donné dans la liste complète, au dernier chapitre.

### Le projet sur le disque

Un projet est un dossier dont le nom finit par « .catulla ». Rangez-le où vous voulez ; pour le déplacer, fermez d’abord Catulla. **Ouvrir un projet** (Ctrl+O) ouvre ce dossier, et l’accueil garde la liste des derniers. L’étoile, à droite d’un projet, le garde en tête. Un projet dont le dossier a été déplacé ou supprimé ne s’y montre plus : rouvrez-le là où vous l’avez rangé. **Fermer et revenir à l’accueil** (Ctrl+W) ramène à l’accueil, **Quitter** (Ctrl+Q) ferme tout.

<a id="ecrire"></a>

## Écrire

Cliquez sur un texte du classeur et écrivez. Il n’y a rien à enregistrer : Catulla le fait une seconde après votre dernière frappe. **Enregistrer** (Ctrl+S) force la chose, pour qui aime le geste.

### La typographie se fait seule

Tapez des guillemets droits, ils deviennent « français », avec leurs espaces insécables. L’apostrophe se courbe, deux tirets font un tiret long, trois points font des points de suspension, et l’espace avant un point d’interrogation ne passera jamais seule à la ligne. Un tiret en début de paragraphe ouvre une réplique.

Si une correction vous gêne, **Annuler** (Ctrl+Z) la retire et garde ce que vous avez tapé. Chaque règle se désactive dans **Préférences** (Ctrl+,), page Typographie. Pour un texte venu d’ailleurs, **Nettoyer la typographie** propose toutes les corrections d’un coup ; vous cochez celles que vous voulez.

### Les noms de vos personnages

Commencez un nom par sa majuscule et deux lettres : il se propose sous le curseur. **Tab** l’écrit, **Échap** le renvoie. Les noms viennent de vos fiches ; **Noms du livre** en ajoute d’autres. S’il vous manque un nom, **Trouver un nom** en propose, par époque et par pays.

### Se concentrer

**Mode focus** (F11) ne laisse que la page. **Échap** en sort. Le fond, la largeur et l’estompage des autres paragraphes se règlent dans les préférences, page Mode focus.

**Défilement machine à écrire** (Ctrl+Alt+T) garde la ligne que vous écrivez au milieu de l’écran. **Caractères invisibles** (Ctrl+Alt+I) montre les espaces et les fins de paragraphe ; si vous voyez un petit signe à la fin de chaque paragraphe, c’est elle, et la même commande le retire.

### Les gestes du texte

- **Annuler** (Ctrl+Z) et **Rétablir** (Ctrl+Y) reviennent en arrière et en avant, pas à pas.
- **Couper** (Ctrl+X), **Copier** (Ctrl+C), **Coller** (Ctrl+V) ; **Coller sans mise en forme** (Ctrl+Maj+V) ne garde que les mots.
- **Tout sélectionner** (Ctrl+A) prend tout le texte affiché.
- **Monter le paragraphe** (Alt+↑) et **Descendre le paragraphe** (Alt+↓) déplacent le paragraphe entier.
- **Trier les paragraphes choisis** les range par ordre alphabétique.
- **MAJUSCULES**, **minuscules**, **Initiales En Majuscules** changent la casse des mots choisis.

### L’orthographe

Un mot inconnu est souligné. Clic droit : des corrections, ou l’ajout au dictionnaire de ce projet. Un passage en anglais ou en latin n’a pas à être souligné : choisissez-le, puis **Passage en langue étrangère**. **Retour au français** rend la main au français.

### Les abréviations

Dans les préférences, page Typographie, une abréviation tapée puis suivie d’une espace se remplace par ce que vous voulez : « mlg » par « Maryvonne Le Goff ». **Caractères spéciaux** (Ctrl+Alt+S) donne les signes que le clavier n’a pas, et **Date ou heure** pose la date du jour.

<a id="forme"></a>

## Mettre en forme

Dans Catulla on ne choisit pas une police pour chaque phrase. On dit ce qu’est un passage, une citation, un vers, une lettre, et le livre décide de son allure à la compilation.

### Quelques mots

Choisissez des mots : une petite barre paraît au-dessus. **Gras** (Ctrl+B), **Italique** (Ctrl+I), **Souligné** (Ctrl+U), et plus rarement **Barré**, **Exposant**, **Indice** et **Petites capitales**. **Retirer la mise en forme** (Ctrl+Maj+E) retire tout cela.

### Un paragraphe

Le style se choisit en bas à gauche de la fenêtre, ou au clavier : **Corps** (Ctrl+Alt+0), **Titre** (Ctrl+Alt+1), **Intertitre** (Ctrl+Alt+2), **Citation** (Ctrl+Alt+3), **Épigraphe** (Ctrl+Alt+4), **Vers** (Ctrl+Alt+5), **Centré** (Ctrl+Alt+6), **Code** (Ctrl+Alt+7). **Remettre au style par défaut** (Ctrl+Maj+D) revient au style ordinaire.

### Vos propres styles

**Styles** change l’allure des styles fournis, et en crée d’autres : « Lettre », « Journal », « Nom de bateau ». Changer un style change tous les passages qui l’utilisent. **Trouver un style ou une mise en forme** retrouve chaque passage d’un style, ou tout ce qui est en italique.

### Une image dans le texte

**Image** pose une carte, un dessin, une lettre reproduite entre deux paragraphes. Prenez-la parmi les images du projet ou sur l’ordinateur : elle est copiée dans le projet, votre fichier ne bouge pas. On peut aussi la coller.

Écrivez la **légende** juste dessous, ou laissez-la vide. Un clic sur l’image montre ses tailles : **Petite**, **Moyenne**, **Grande**, ou **Pleine page**, seule sur la sienne. **Description…** dit ce qu’elle montre à qui l’écoute sur une liseuse ; elle ne s’imprime pas.

Pour une carte en face du premier chapitre, posez-la en pleine page tout au début de ce chapitre, ou seule dans un texte juste avant : ce texte n’a alors ni titre ni numéro dans le livre.

Un livre qui contient une image ne s’ouvre plus avec une version de Catulla antérieure à la 1.5.0.

### Changer de scène dans un même texte

**Séparateur de scène** (Ctrl+Maj+H) pose un séparateur. Le livre l’imprime comme son format le veut : trois étoiles, un blanc.

<a id="ranger"></a>

## Ranger dans le classeur

Le classeur a quatre tiroirs. **Manuscrit** : ce qui fera le livre. **Recherche** : vos fiches, vos notes, vos images ; rien de cela n’entre dans le livre. **Modèles** : des documents tout prêts à copier. **Corbeille** : ce que vous avez jeté, et qui attend.

### Créer

- **Nouveau texte** (Ctrl+N) crée une scène après celle qui est choisie. Tapez son titre, puis Entrée.
- **Nouveau dossier** (Ctrl+Alt+N) crée un chapitre. **Nouveau dossier au premier niveau** crée un dossier à côté du Manuscrit, pour ce qui n’est ni du livre ni de la recherche.
- **Nouveau trait de séparation** pose une ligne entre deux groupes, pour l’œil seulement.
- **Renommer** (F2) change un titre. Une scène peut rester sans titre : ses premiers mots en tiennent lieu.

### Déplacer

Faites glisser une ligne du classeur : un trait montre où elle ira. Avec **Ctrl** ou **Maj**, on en prend plusieurs. Pour aller loin sans glisser, **Déplacer vers** demande la destination, **Copier vers** y laisse une copie, et **Trier** range par titre, par date ou par longueur.

**Dupliquer avec les sous-documents** (Ctrl+D) copie un chapitre et ce qu’il contient, **Dupliquer sans les sous-documents** le seul document. **Grouper dans un dossier** (Ctrl+Alt+G) réunit les documents choisis dans un dossier neuf, **Dégrouper** fait l’inverse. **Convertir en dossier ou en texte** change un texte en dossier, ou un dossier en texte.

Tout s’annule : **Annuler** (Ctrl+Z) remet les choses comme avant, même après un grand rangement.

### Lire plusieurs scènes à la suite

Cliquez sur un chapitre : ses scènes s’affichent l’une sous l’autre, et s’écrivent comme un seul texte. C’est vrai aussi de tout le Manuscrit. Dans cette vue, **Aller à un document de la vue** (Ctrl+G) saute à une scène, **Isoler le document courant** (Ctrl+Alt+J) n’en garde qu’une à l’écran et **Élargir de nouveau** (Ctrl+Alt+E) rend les autres.

### Ne voir qu’une partie

- **Tout déplier**, **Tout replier**, **Replier à ce niveau** ouvrent et ferment les dossiers.
- **Ne montrer que cette branche** : seulement ce chapitre, et ce qu’il contient.
- **Seulement ce qui entre dans le livre** : le livre, sans ce que vous en avez écarté.
- **Montrer tout le classeur** rend tout.
- **Retrouver dans le classeur** (Ctrl+Alt+R) retrouve dans le classeur le texte que vous lisez.

### Jeter

**Mettre à la corbeille** (Suppr) envoie à la corbeille, sans rien effacer. **Remettre à sa place** remet le document là où il était. **Supprimer définitivement** et **Vider la corbeille** effacent pour de bon : Catulla demande confirmation, parce que cela ne s’annule pas.

<a id="couper"></a>

## Couper et réunir

On écrit souvent deux scènes en croyant n’en écrire qu’une.

- **Scinder au curseur** (Ctrl+Maj+K) coupe le texte à l’endroit du curseur. La suite devient un nouveau document, juste après.
- **Scinder, sélection comme titre** (Ctrl+Alt+K) fait de même, et prend les mots choisis comme titre.
- **Fusionner** (Ctrl+Maj+M) réunit les documents choisis en un seul, dans l’ordre du classeur.
- **Déplacer la sélection à la fin de** et **Copier la sélection à la fin de** envoient le passage choisi au bout d’un autre document. C’est pratique pour une phrase que l’on veut garder sans savoir où.

<a id="plan"></a>

## Faire le plan

Le plan montre toute l’histoire d’un coup, avant même qu’elle soit écrite : une case par scène, des flèches de l’une à l’autre, et sous chaque nom, les personnages présents. Le bouton **Classeur**, en haut à gauche, y mène ; **Plan du livre** (Ctrl+Maj+B) aussi, et en ressort.

![Le plan du livre : les scènes en cases, reliées par des flèches, en trois actes](../interface/manuel/plan.png)

### Partir de rien

Dans un livre vide, le plan demande deux choses : comment l’histoire commence, et où elle mène. Ces deux scènes suffisent. Les autres viendront entre elles, et tout pourra changer.

Choisissez une case, appuyez sur **Tab**, tapez un nom, puis Tab encore : l’histoire avance d’une scène à l’autre. Une scène peut rester sans nom ; elle s’affiche « à trouver ».

### Ce sont vos scènes

Une case n’est pas une note à part : c’est une vraie scène de votre livre. Celle que vous ajoutez naît dans le classeur, à sa place. Celle que vous faites glisser change de place **dans le livre**. Suppr la met à la corbeille. Tout s’annule avec **Annuler** (Ctrl+Z).

Un double-clic ouvre la scène pour l’écrire ; Alt et la flèche gauche ramènent au plan.

### Les flèches

Le fil suit l’ordre du livre, sans rien faire. Pour relier deux scènes éloignées, choisissez la première, attrapez le rond à son bord droit et tirez-le jusqu’à l’autre. Dans le vide, il crée une scène.

Un clic sur une flèche permet d’y écrire un mot. « Donc » et « mais » sont proposés : quand deux scènes ne sont reliées que par « et puis », il manque souvent une cause ou un obstacle. Le « + » qui paraît au milieu glisse une scène entre les deux.

### Les colonnes

Un acte, une partie, une saison : le bouton **Colonne** commence une séparation à la scène choisie, et vous lui donnez le nom que vous voulez. Retirer une colonne laisse ses scènes en place.

### Les personnages

Catulla reconnaît les personnages qui ont une fiche, dans le texte de la scène ou dans son synopsis. Le petit bouton au bas d’une case choisie ouvre la liste : cochez, décochez, ou tapez un nom nouveau, qui aura sa fiche.

Un clic sur un nom montre toutes ses scènes et pâlit les autres. On voit alors qui disparaît trop longtemps, et qui n’est là qu’une fois. Échap montre de nouveau tout le livre.

### Le récit

En bas à gauche, **Récit** montre le même plan sous forme de page : le nom de chaque scène et ce qui s’y passe, à la suite. C’est le synopsis de la scène : il sert aussi sur le liège et dans l’inspecteur. Relu d’une traite, il dit vite si l’histoire tient. Ctrl et Entrée ajoutent la scène suivante.

<a id="haut"></a>

## Voir le livre de haut

Choisissez un chapitre, ou le Manuscrit, puis changez de regard. **Texte** (Ctrl+1) montre le texte, **Tableau de liège** (Ctrl+2) des cartes, **Liste** (Ctrl+3) une liste. Ce sont les mêmes documents : ce que vous changez ici change partout.

![Le tableau de liège : une carte par scène](../interface/manuel/liege.png)

### Le tableau de liège

Une carte par scène, avec son titre et son **synopsis**, le résumé en deux phrases que vous écrivez dessus. Faites glisser une carte : le livre suit. Un double-clic sur une carte, en dehors de son texte, l’ouvre.

Le bouton **Affichage**, en haut du volet, règle ce que montrent les cartes : étiquette, statut, mots-clés, images, avancement. Il range aussi les cartes **par étiquette** ou **par statut**, en colonnes : on voit alors d’un coup qu’un personnage disparaît pendant cent pages. **Librement**, les cartes restent où vous les posez, sans rien changer au livre ; « Appliquer l’ordre » donne ensuite cet ordre au manuscrit, si vous le voulez.

### La liste

Les mêmes documents ligne à ligne, avec des colonnes : mots, statut, étiquette, objectif, avancement, et vos propres champs. Un clic sur un en-tête trie la vue sans déplacer les documents.

### Écrire les synopsis

**Synopsis d’après le texte** en tire un du début du texte, ou du passage choisi. **Copier le synopsis dans le texte** fait l’inverse, pour partir d’un résumé et l’écrire. Une histoire peut commencer par là : vingt cartes, vingt phrases, puis les scènes. Le [plan](#plan) sert à cela.

<a id="fiches"></a>

## Fiches, étiquettes et personnages

### Ce que l’on sait d’une scène

Dans l’inspecteur, l’onglet **Fiche** (Alt+1) montre le synopsis, l’étiquette, le statut, les mots-clés, l’objectif et la place dans le livre.

- **L’étiquette** est une couleur : souvent, le personnage qui voit la scène. **Étiquette** la choisit, **Teinter le classeur selon l’étiquette** colore le classeur avec elle.
- **Le statut** dit où en est le texte : à faire, premier jet, à revoir, terminé. **Statut** le change.
- **Les mots-clés** sont autant que vous voulez : un lieu, un objet, un fil de l’histoire.
- **Réglages du projet** change ces listes, et ajoute vos **champs** : une date du récit, une case « à vérifier », une liste de points de vue.

### Une fiche par personnage

Dans la Recherche, les dossiers Personnages et Lieux ont chacun leur modèle : **Nouveau texte** (Ctrl+N), dans ces dossiers, crée une fiche déjà préparée. Si votre projet n’en a pas, **Ajouter les fiches Personnage et Lieu** les ajoute.

Dans la fiche, **Autres noms** reçoit le prénom seul, le surnom : Catulla trouve alors toutes les scènes où l’on parle de ce personnage, et les liste dans l’inspecteur. **Image de la fiche** lui donne un portrait, **Retirer l’image** le retire. **Choisir une icône** change le dessin dans le classeur.

### Vos modèles

**En faire un modèle** copie n’importe quel document dans les Modèles. **Nouveau depuis un modèle** (Ctrl+Alt+M) en crée ensuite un d’après lui, et **Modèle des nouveaux documents** décide de ce que reçoit chaque nouveau document d’un dossier.

<a id="cote"></a>

## Avoir plusieurs choses sous les yeux

### À côté du texte

**À côté du texte** (Alt+4) est un panneau où vous posez des documents : la fiche d’un personnage, une carte, la scène d’avant. **Garder à côté** y ajoute le document choisi. Il y reste pendant que vous passez d’un texte à l’autre, et s’y corrige directement. **Détacher dans une fenêtre** le met dans sa propre fenêtre, pour un second écran.

En bas de ce panneau, les **références** : des documents, des adresses, des fichiers attachés à ce texte. **Référence pour tout le projet** en attache une à tout le projet.

### Deux volets

**Deux volets côte à côte** (Ctrl+Alt+V) ou **Deux volets superposés** (Ctrl+Alt+H) coupent la page en deux ; **Un seul volet** (Ctrl+Alt+U) revient à une seule. **Passer à l’autre volet** (F6) passe de l’un à l’autre, **Ouvrir dans l’autre volet** (Ctrl+Alt+A) ouvre le document choisi en face. Les deux peuvent montrer le même texte à deux endroits.

**Verrouiller ce volet** fige un volet : ce que vous ouvrez va dans l’autre. **Ouvrir la fiche choisie dans l’autre volet** ouvre dans l’autre volet chaque carte que vous choisissez sur le liège. **Un clic dans le classeur ouvre** décide une fois pour toutes où mène un clic du classeur.

### Les espaces de travail

**Espace de travail** range la fenêtre en un geste : **Écrire** (Maj+F1), **Construire** (Maj+F2), **Relire** (Maj+F3). **Garder la disposition actuelle** retient la vôtre, que **Votre premier espace** (Maj+F4) rappelle, et **Renommer, retirer** les range.

### Se déplacer

**Document précédent** (Ctrl+PgPréc) et **Document suivant** (Ctrl+PgSuiv) suivent l’ordre du livre. **Retour** (Alt+←) et **Suite** (Alt+→) suivent votre chemin, comme dans un navigateur.

<a id="chercher"></a>

## Chercher et remplacer

- **Rechercher ou agir** (Ctrl+P) : le plus rapide. Quelques lettres d’un titre, un mot du texte, une commande.
- **Rechercher dans le document** (Ctrl+F) : dans le texte affiché, notes comprises. Entrée va au mot suivant, Maj+Entrée au précédent, et la page suit. Échap rend le texte, avec le curseur sur le mot trouvé.
- **Rechercher dans le projet** (Ctrl+Maj+F) : partout. Entrée ouvre le premier résultat, puis va d’un endroit à l’autre, de document en document. Le bouton à droite du champ limite aux titres, aux synopsis, aux notes ; les filtres ajoutent un statut, une étiquette, un mot-clé.
- **Remplacer dans tout le projet** (Ctrl+Maj+R) montre chaque passage avant de le changer. Une version de chaque texte touché est gardée, et l’ensemble s’annule d’un coup.

### Tapez comme d’habitude

Les touches du clavier valent toutes leurs formes. Le guillemet droit trouve « bonjour » comme “bonjour”, l’apostrophe droite trouve l’apostrophe courbe, trois points trouvent les points de suspension, « coeur » trouve « cœur », et une espace ordinaire trouve l’espace insécable.

Les accents ne comptent pas, sauf si vous allumez **Accents**. **Casse** distingue les majuscules, **Mot entier** écarte les mots plus longs.

### Remplacer dans le texte

Le bouton **Remplacer** de la barre, ou Ctrl+H, ouvre une seconde ligne. **Celui-ci** remplace le mot en avant et va au suivant ; **Tous** les remplace d’un coup, et **Annuler** (Ctrl+Z) les rend d’un coup.

Tant que cette ligne est ouverte, les accents comptent : remplacer « ou » ne touche pas à « où ». Le mot mis à la place prend la majuscule de celui qu’il remplace, et la même typographie que votre frappe.

### Une étiquette, un statut, une collection

Au-dessus du classeur, le bouton **Classeur** ouvre la liste de tout ce que vous pouvez y montrer. Chaque étiquette et chaque statut portés par au moins un texte s’y trouvent, y compris ceux que vous avez créés : choisissez-en un, et le classeur ne montre plus que ses textes. La croix ramène au classeur entier. Une étiquette que plus aucun texte ne porte quitte la liste d’elle-même.

Une collection est une liste de documents, au-dessus du classeur. Elle ne les déplace pas. **Nouvelle collection** en crée une avec les documents choisis : les scènes d’un fil de l’histoire, par exemple.

Une recherche peut aussi devenir une collection : elle se met alors à jour seule, et ne se montre que lorsqu’elle trouve quelque chose.

<a id="notes"></a>

## Notes, commentaires et liens

### Pour vous

**Commentaire** (Ctrl+Alt+C) accroche une remarque au passage choisi. **Commentaire suivant** (F8) et **Commentaire précédent** (Maj+F8) vont de l’une à l’autre ; l’onglet **Notes et commentaires** (Alt+2) les montre toutes. **Surligner** (Ctrl+Maj+L) met une couleur sur des mots. Rien de cela ne sort dans le livre.

Chaque document a aussi une page de **notes de travail**, dans l’onglet Fiche.

### Pour le lecteur

**Note de bas de page** (Ctrl+Alt+F) pose une vraie note de bas de page. Son numéro se calcule seul, et le livre l’imprime en bas de page, en fin de chapitre ou en fin de volume, à votre choix.

### Les liens

**Lien vers un document** (Ctrl+Alt+L) mène à un autre document du projet ; on peut aussi taper son titre entre doubles crochets. **Lien web** (Ctrl+K) mène à une adresse web. **Ctrl** et un clic les suivent, comme **Ouvrir le lien** ; **Retirer le lien** garde les mots et retire le lien. L’inspecteur d’un document liste ceux qui mènent à lui.

<a id="relire"></a>

## Se relire

### Une chose à la fois

**Relire** (F7) n’allume qu’un aspect du texte et pâlit le reste : les dialogues, la narration, les adverbes, les phrases longues, les répétitions proches. Rien n’est écrit dans votre texte, ce n’est qu’un éclairage.

**Mots répétés** compte les mots qui reviennent dans tout le livre. Un clic montre où.

### Avec l’oreille

**Écouter le texte** (Maj+F7) lit à voix haute à partir du curseur. On entend les phrases trop longues, et les mots que l’œil saute. Si rien ne se passe, voyez le chapitre « En cas de souci ».

### Un deuxième jet en couleur

**Nouvelle passe** ouvre une **passe de révision** : tout ce que vous écrivez ensuite prend une couleur, et Catulla garde une version de chaque texte tel qu’il était. **Colorer ce que j’écris** met la couleur en pause ou la reprend.

**Passage suivant de cette passe** (F9) et **Passage précédent de cette passe** (Maj+F9) vont d’un passage coloré à l’autre. **Comparer avec l’état d’avant** montre ce qui a été ajouté et retiré. Quand la passe est finie, **Retirer les couleurs** rend au texte sa couleur, sans changer un mot.

<a id="versions"></a>

## Garder les anciennes versions

Avant de reprendre une scène, gardez-la telle qu’elle est.

- **Prendre une version** (Ctrl+5) : tout de suite, sans question. **Prendre une version nommée** (Ctrl+Maj+5) lui donne un nom.
- **Prendre une version de la sélection** : pour tout un chapitre.
- **Versions** (Alt+3) : les versions de ce texte, dans l’inspecteur. Cliquez sur l’une d’elles, puis **Aperçu** pour la lire, **Comparer** pour voir ce qui a changé, **Rétablir** pour la reprendre.
- **Toutes les versions** : toutes celles du livre, pour faire le tri.

Rétablir une version ne perd rien : le texte qu’elle remplace devient lui-même une version. Catulla en prend aussi une sans qu’on le demande, avant chaque remplacement dans tout le projet.

<a id="buts"></a>

## Se fixer un but

**Objectifs** (Ctrl+Maj+T) règle la longueur visée pour le livre, une échéance et votre séance. Avec une échéance, Catulla calcule ce qu’il faut écrire chaque jour, et le recalcule le lendemain. L’avancement se lit en bas de la fenêtre.

Une scène peut avoir le sien : dans sa fiche, « Objectif », au moins ou au plus.

**Historique d’écriture** montre ce que vous avez écrit, jour après jour. Déplacer ou importer un texte n’y compte pas : seul ce qui se tape compte. **Statistiques** donne les mots, les signes, les feuillets et le temps de lecture.

<a id="compiler"></a>

## Faire le livre

**Compiler** (Ctrl+E) réunit les scènes, numérote les chapitres et met en page. Vos textes ne changent pas : c’est une copie qui sort. Au centre, votre vrai livre, à feuilleter avec les flèches. À gauche, ce qui entre dedans. À droite, la manière dont il se présente.

![L’écran de compilation : le contenu à gauche, le livre au centre, la présentation à droite](../interface/manuel/compiler.png)

Deux choix, qui ne dépendent pas l’un de l’autre : le **fichier** à produire, en haut, et la **présentation** du livre, à droite.

### Quel fichier

- **Liseuse** (EPUB) : pour les liseuses, les tablettes et les librairies en ligne.
- **PDF** : pour imprimer, ou pour relire tel quel. C’est le seul fichier exactement pareil à l’écran.
- **Word** : pour un éditeur. **LibreOffice** : pour ce logiciel.
- **Page web**, **Markdown** et **Texte** : pour tout le reste.

### Changer une chose : cliquez dessus

Dans le livre, au centre, cliquez sur un titre, un numéro, un ornement, le signe entre deux scènes, un haut de page ou le texte : son réglage s’ouvre à droite, et la page montre ce qui va changer. La liste de droite mène aux mêmes endroits. **Ctrl+Z** défait un réglage.

### Quelle présentation

La **présentation** donne son allure au livre d’un seul coup. **Changer**, en haut à droite, ouvre la galerie : un clic, et le livre se refait.

- **Pour lire et imprimer** : Sobre, Classique, Moderne, Orné, Poche, Grands caractères, Livre imprimé.
- **Pour envoyer ou relire** : Manuscrit pour un éditeur, Manuscrit américain, Épreuve de relecture, Synopsis.

Toutes servent à tous les fichiers : Sobre a la même allure sur une liseuse, en PDF et dans Word. Chaque fichier retient la sienne : par exemple Manuscrit en Word pour l’éditeur, et Classique en PDF pour vos lecteurs. Partez de la plus proche, puis changez ce qui ne vous plaît pas : tout se règle ensuite. **Ctrl+Z** rend la présentation d’avant.

### L’ouverture des chapitres

Huit ouvertures sont prêtes : sobre, classique, grand chiffre, filets, ornement, à gauche, titre bas, chiffre seul. Choisissez, et tous les chapitres suivent. **Lettrine** agrandit la première lettre.

**Régler chaque élément…** va plus loin : le compte (1, I, un, premier…), le mot devant (« Chapitre »), la place du numéro, la police, la taille, la couleur, les traits, l’ornement, qui peut être une image à vous, et les espaces.

**Entre deux scènes** choisit le blanc, les astérisques, un fleuron, une image ou un signe à vous.

### Une présentation par sorte de texte

**Sortes de texte** montre une petite page pour chacune : partie, chapitre, scène, prologue… Cliquez sur l’une pour la régler. **Nouvelle sorte** sert à une lettre ou un journal intime, que vous voulez en italique ou en retrait : elle part de celle que vous regardiez, puis se choisit à gauche, en face du nom de chaque texte.

### Pour une liseuse

**Fichier numérique** choisit la couverture, l’endroit où le livre s’ouvre et la table des matières. Tant que vous ne choisissez pas de police, le lecteur garde la sienne ; celle que vous choisissez voyage dans le livre. Lui seul règle la taille, et certaines liseuses simplifient les lettrines : c’est ainsi pour tous les livres. En bas du livre, **Téléphone** le montre sur un petit écran.

Qui connaît le langage CSS peut ajouter sa feuille de style. Une faute est signalée, et la feuille laissée de côté.

### Pour un livre de papier

**Page et texte** règle le papier, les marges et le texte, et dit combien de pages fera le livre entier. **Haut et bas des pages** choisit ce qui s’écrit sur la page de gauche et sur celle de droite : titre, auteur, chapitre, numéro.

**Lignes face à face**, page Texte, fait tomber les lignes de deux pages voisines à la même hauteur, comme dans un livre d’éditeur. De fins traits verts les montrent à l’écran ; ils ne s’impriment pas. Les présentations de livres le font d’elles-mêmes, sauf « Sobre ».

### Les images du livre

Cliquez sur une image, au centre : sa taille, puis ce qui vaut pour toutes, filet, espace et légendes. Pour un PDF, une ligne dit si elle est **assez fine pour être imprimée à cette taille** ; sinon, choisissez-la plus petite, ou remplacez-la par un fichier plus grand. **Imprimer en noir et gris** laisse vos fichiers en couleurs.

Markdown et Texte ne prennent pas les images : un avertissement le rappelle.

### Garder votre présentation

Vos réglages restent dans le livre. **Enregistrer…**, en bas à droite, en fait une présentation à votre nom, que vos autres livres verront aussi, dans la galerie ; la flèche à côté revient à celle d’origine. Le bouton **⋯** sert à dupliquer, exporter ou supprimer.

### Quelle police

Pour un roman, les polices des livres imprimés sont en tête de liste. **EB Garamond** est le Garamond des classiques. **Crimson Pro** ressemble à Minion, **TeX Gyre Pagella** à Palatino, et **Baskervville** est un Baskerville. Elles sont libres et viennent avec Catulla ; si vous avez acheté Adobe Garamond, Minion ou Sabon, elles paraîtront aussi en tête.

La police du livre se choisit dans la compilation, page Texte. Celle de l’écran, dans **Préférences** (Ctrl+,), ne change que votre confort. Un PDF emporte ses polices avec lui. Un fichier Word ou LibreOffice n’en garde que le nom : si l’éditeur ne l’a pas, il en verra une autre. Pour un envoi, Times New Roman reste la plus sûre.

### Ce qui entre dans le livre

La colonne de gauche liste les textes : décochez ce qui doit rester dehors ; un clic sur un nom y mène dans le livre. On peut compiler tout le manuscrit, un chapitre, la sélection ou une collection.

Un dossier de niveau un est une partie s’il contient des chapitres, un chapitre sinon ; un texte rangé dedans est une scène, et son titre ne s’imprime pas. Pour faire exception, changez sa sorte, en face de son nom, ou le « type de section » dans sa fiche.

**Avant le texte** et **Après le texte** prennent un dossier rangé hors du manuscrit : dédicace, remerciements. Titre, auteur et ISBN se remplissent sur la page **Titre et auteur**.

### Un livre dans une série

Sur la même page, donnez le nom de la **Série** et le numéro du **Tome** : la page de titre les écrit, et les liseuses rangent les tomes ensemble, dans l’ordre. Écrivez le nom de la même façon dans chaque tome. **Sur la page de titre**, éteint, ne les montre qu’aux liseuses.

<a id="imprimer"></a>

## Imprimer

**Imprimer** (Ctrl+Alt+P) ouvre d’abord un choix, puis la boîte de votre ordinateur. **Le texte** sort comme il est, ou en épreuve : lignes écartées et grandes marges pour le crayon.

**L’histoire** sort en fiches à découper, une carte par scène avec son synopsis, ou en plan. Étalées sur une vraie table, les cartes montrent parfois ce que l’écran cachait.

<a id="echanges"></a>

## Faire entrer et sortir des textes

- **Importer des textes** (Ctrl+Alt+O) : DOCX, ODT, RTF, Markdown et texte. Un long fichier peut se découper à chaque titre et à chaque séparateur de scène ; un aperçu montre les documents qui seront créés.
- **Importer des images ou des PDF** : images et PDF, rangés dans la Recherche.
- **Importer un projet Scrivener** : votre projet Scrivener n’est que lu, jamais modifié. Un bilan dit ce qui a été repris et ce qui ne l’a pas été.
- **Reprendre un autre projet Catulla** : tout un autre projet Catulla, dans celui-ci.
- **Copier vers un autre projet** : l’inverse, pour les documents choisis.
- **Exporter en fichiers Markdown** : tout le projet en fichiers Markdown, lisibles sans Catulla.
- **Faire un modèle de ce projet** : ce projet servira de point de départ aux suivants.

<a id="perdre"></a>

## Ne rien perdre

### Ce que Catulla fait seul

Le texte s’enregistre une seconde après la frappe. Une **sauvegarde** de tout le projet se fait à chaque heure de travail et à la fermeture. Les dernières sont gardées, puis une par jour pendant deux semaines, une par semaine pendant trois mois, et une par mois ensuite.

### Ce qu’il vaut mieux faire vous-même

Dans **Préférences** (Ctrl+,), page Enregistrement, choisissez un **autre disque** ou une clé : les sauvegardes y seront aussi copiées. Si l’ordinateur tombe en panne, votre livre n’y sera pas resté.

### Retrouver un livre

**Sauvegardes du projet** montre celles du projet ouvert. **Restaurer une sauvegarde** en ouvre une dans un nouveau dossier : le projet actuel n’est pas touché. **Sauvegarder une copie** en fait une où vous voulez, tout de suite ; **Enregistrer sous** (Ctrl+Maj+S) fait une copie et continue dans la copie.

Pour une seule scène, les versions suffisent : voyez [Garder les anciennes versions](#versions).

<a id="regler"></a>

## Régler Catulla

**Préférences** (Ctrl+,) tient en quelques pages : affichage, typographie, mode focus, orthographe, enregistrement. Le thème habille toute la fenêtre : il suit le bureau, clair ou sombre, ou reste celui que vous choisissez. **Sépia** pose un texte brun sur un fond crème, **Anthracite** un texte ivoire sur un gris chaud : les deux fatiguent moins les yeux que le blanc et le noir. Le livre compilé ne change pas.

- **Agrandir** (Ctrl++), **Réduire** (Ctrl+-) et **Taille normale** (Ctrl+0) changent la taille du texte à l’écran, pas dans le livre.
- La **barre de menus**, en option dans la page Affichage, étale les menus en haut de la fenêtre.
- **Réinitialiser l’affichage** remet les panneaux et les tailles comme au premier jour. Vos textes ne changent pas.

<a id="souci"></a>

## En cas de souci

**Un signe étrange à la fin de chaque paragraphe.** Ce sont les caractères invisibles : **Caractères invisibles** (Ctrl+Alt+I) les retire.

**Le classeur a disparu.** **Classeur** (Ctrl+Alt+B) le ramène. S’il ne montre qu’un chapitre, **Montrer tout le classeur**.

**Une scène a disparu.** Regardez la corbeille, puis cherchez un de ses mots avec **Rechercher dans le projet** (Ctrl+Maj+F).

**J’ai abîmé un texte.** **Annuler** (Ctrl+Z) d’abord ; puis **Versions** (Alt+3) ; puis **Restaurer une sauvegarde**.

**Une scène manque dans le livre compilé.** Elle est peut-être décochée, ou rangée hors du Manuscrit. **Seulement ce qui entre dans le livre** montre exactement ce qui entre dans le livre.

**Aucun mot n’est souligné.** Le dictionnaire français manque : installez le paquet « hunspell-fr », puis relancez Catulla.

**La lecture à voix haute ne dit rien.** Installez les paquets « speech-dispatcher » et « espeak-ng ».

**Le projet est déjà ouvert ailleurs.** Catulla propose de l’ouvrir en lecture seule. Fermez l’autre fenêtre, puis rouvrez-le.

**Un fichier a changé pendant que Catulla était ouvert**, par un dossier synchronisé par exemple. Catulla relit le texte venu d’ailleurs et garde le vôtre en version : rien n’est écrasé.

**Un message d’erreur.** Votre texte continue d’être enregistré. **Journal des incidents** note ce qui s’est passé, sans jamais noter vos phrases ; il reste sur cet ordinateur. **À propos de Catulla** donne le numéro de version. **Manuel de Catulla** (F1) rouvre ces pages.

<a id="commandes"></a>

## Toutes les commandes

### Fichier

- Nouveau projet (Ctrl+Maj+N)
- Ouvrir un projet (Ctrl+O)
- Enregistrer (Ctrl+S)
- Enregistrer sous (Ctrl+Maj+S)
- Exporter en fichiers Markdown
- Faire un modèle de ce projet
- Compiler (Ctrl+E)
- Imprimer (Ctrl+Alt+P)
- Fermer et revenir à l’accueil (Ctrl+W)

### Fichier › Sauvegardes

- Sauvegarder une copie
- Sauvegardes du projet
- Restaurer une sauvegarde

### Fichier › Importer

- Importer des textes (Ctrl+Alt+O)
- Importer des images ou des PDF
- Importer un projet Scrivener
- Reprendre un autre projet Catulla

### Édition

- Annuler (Ctrl+Z)
- Rétablir (Ctrl+Y)
- Couper (Ctrl+X)
- Copier (Ctrl+C)
- Coller (Ctrl+V)
- Coller sans mise en forme (Ctrl+Maj+V)
- Tout sélectionner (Ctrl+A)
- Rechercher dans le document (Ctrl+F)
- Rechercher dans le projet (Ctrl+Maj+F)
- Remplacer dans tout le projet (Ctrl+Maj+R)

### Édition › Déplacer, trier

- Monter le paragraphe (Alt+↑)
- Descendre le paragraphe (Alt+↓)
- Trier les paragraphes choisis
- Déplacer la sélection à la fin de
- Copier la sélection à la fin de

### Édition › Casse et typographie

- MAJUSCULES
- minuscules
- Initiales En Majuscules
- Nettoyer la typographie

### Insertion

- Note de bas de page (Ctrl+Alt+F)
- Commentaire (Ctrl+Alt+C)
- Image
- Séparateur de scène (Ctrl+Maj+H)
- Caractères spéciaux (Ctrl+Alt+S)
- Date ou heure
- Trouver un nom
- Passage en langue étrangère
- Retour au français

### Insertion › Lien

- Lien web (Ctrl+K)
- Lien vers un document (Ctrl+Alt+L)
- Retirer le lien

### Affichage

- Texte (Ctrl+1)
- Tableau de liège (Ctrl+2)
- Liste (Ctrl+3)
- Classeur (Ctrl+Alt+B)
- Inspecteur (Ctrl+Maj+I)
- Mode focus (F11)
- Défilement machine à écrire (Ctrl+Alt+T)
- Caractères invisibles (Ctrl+Alt+I)
- Espace de travail

### Affichage › Onglet de l’inspecteur

- Fiche (Alt+1)
- Notes et commentaires (Alt+2)
- Versions (Alt+3)
- À côté du texte (Alt+4)

### Affichage › Volets

- Un seul volet (Ctrl+Alt+U)
- Deux volets côte à côte (Ctrl+Alt+V)
- Deux volets superposés (Ctrl+Alt+H)
- Verrouiller ce volet
- Ouvrir la fiche choisie dans l’autre volet
- Un clic dans le classeur ouvre

### Affichage › Espace de travail

- Écrire (Maj+F1)
- Construire (Maj+F2)
- Relire (Maj+F3)
- Votre premier espace (Maj+F4)
- Garder la disposition actuelle
- Renommer, retirer

### Affichage › Taille et couleurs

- Agrandir (Ctrl++)
- Réduire (Ctrl+-)
- Taille normale (Ctrl+0)
- Teinter le classeur selon l’étiquette
- Réinitialiser l’affichage

### Aller

- Rechercher ou agir (Ctrl+P)
- Document précédent (Ctrl+PgPréc)
- Document suivant (Ctrl+PgSuiv)
- Retour (Alt+←)
- Suite (Alt+→)
- Retrouver dans le classeur (Ctrl+Alt+R)
- Ouvrir le lien

### Aller › Dans une vue continue

- Aller à un document de la vue (Ctrl+G)
- Isoler le document courant (Ctrl+Alt+J)
- Élargir de nouveau (Ctrl+Alt+E)

### Aller › Ouvrir ailleurs

- Passer à l’autre volet (F6)
- Ouvrir dans l’autre volet (Ctrl+Alt+A)
- Garder à côté
- Détacher dans une fenêtre

### Réécriture

- Relire (F7)
- Écouter le texte (Maj+F7)
- Mots répétés
- Colorer ce que j’écris
- Commentaire suivant (F8)
- Commentaire précédent (Maj+F8)
- Prendre une version (Ctrl+5)
- Prendre une version nommée (Ctrl+Maj+5)
- Prendre une version de la sélection
- Toutes les versions

### Réécriture › Passe de révision

- Nouvelle passe
- Passage suivant de cette passe (F9)
- Passage précédent de cette passe (Maj+F9)
- Comparer avec l’état d’avant
- Retirer les couleurs

### Projet

- Plan du livre (Ctrl+Maj+B)
- Réglages du projet
- Noms du livre
- Objectifs (Ctrl+Maj+T)
- Statistiques
- Historique d’écriture

### Projet › Montrer dans le classeur

- Tout déplier
- Tout replier
- Replier à ce niveau
- Ne montrer que cette branche
- Seulement ce qui entre dans le livre
- Montrer tout le classeur

### Documents

- Nouveau texte (Ctrl+N)
- Nouveau dossier (Ctrl+Alt+N)
- Renommer (F2)
- Dupliquer avec les sous-documents (Ctrl+D)
- Scinder au curseur (Ctrl+Maj+K)
- Fusionner (Ctrl+Maj+M)
- Mettre à la corbeille (Suppr)

### Documents › Autres créations

- Nouveau depuis un modèle (Ctrl+Alt+M)
- Nouveau dossier au premier niveau
- Nouveau trait de séparation
- Nouvelle collection

### Documents › Étiquette, statut, image

- Étiquette
- Statut
- Choisir une icône
- Image de la fiche
- Retirer l’image
- Synopsis d’après le texte
- Copier le synopsis dans le texte

### Documents › Déplacer, copier, trier

- Déplacer vers
- Copier vers
- Copier vers un autre projet
- Dupliquer sans les sous-documents
- Trier

### Documents › Grouper, convertir

- Scinder, sélection comme titre (Ctrl+Alt+K)
- Grouper dans un dossier (Ctrl+Alt+G)
- Dégrouper
- Convertir en dossier ou en texte
- Modèle des nouveaux documents
- En faire un modèle
- Ajouter les fiches Personnage et Lieu
- Référence pour tout le projet

### Documents › Corbeille

- Remettre à sa place
- Supprimer définitivement
- Vider la corbeille

### Format

- Gras (Ctrl+B)
- Italique (Ctrl+I)
- Souligné (Ctrl+U)
- Surligner (Ctrl+Maj+L)
- Styles
- Trouver un style ou une mise en forme
- Remettre au style par défaut (Ctrl+Maj+D)
- Retirer la mise en forme (Ctrl+Maj+E)

### Format › Autres caractères

- Barré
- Exposant
- Indice
- Petites capitales

### Format › Style de paragraphe

- Corps (Ctrl+Alt+0)
- Titre (Ctrl+Alt+1)
- Intertitre (Ctrl+Alt+2)
- Citation (Ctrl+Alt+3)
- Épigraphe (Ctrl+Alt+4)
- Vers (Ctrl+Alt+5)
- Centré (Ctrl+Alt+6)
- Code (Ctrl+Alt+7)

### Aide

- Manuel de Catulla (F1)
- Didacticiel
- Projet d’exemple
- Raccourcis clavier (Ctrl+F1)
- Journal des incidents
- À propos de Catulla

### Général

- Préférences (Ctrl+,)
- Quitter (Ctrl+Q)
