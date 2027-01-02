# Matrice de parité fonctionnelle

Validée par l'utilisateur le 24 décembre 2026, phases proposées comprises. État au 2 janvier 2027. Phase 1a : 51 fonctions testées, 6 partielles. Phase 1b : 54 fonctions testées, 1 partielle. Phase 1c : 26 fonctions testées, 2 partielles. Phase 2, première tranche (0.5.0) : 9 fonctions testées, 3 partielles ; deuxième tranche (0.6.0) : 16 fonctions testées ; troisième tranche (0.7.0) : 21 fonctions testées, dont trois avancées de la phase 3 (VUE-06, VUE-07, OBJ-06). Quatrième tranche (0.8.0) : 11 fonctions testées et une partielle, dont sept avancées de la phase 3 (VUE-09, VUE-15, INS-10, NAV-06, NAV-07, NAV-09, NOT-08) et REC-09. Cinquième tranche (0.9.0) : 12 fonctions testées, dont neuf avancées de la phase 3 (PRJ-03, PRJ-17, CLA-14, CLA-20, EDT-28, LIE-02, OBJ-07, OBJ-08, IPR-02), et l'audit du code (table « Robustesse »). Version 1.0.0 : cinq fonctions partielles passées à testées (PRJ-01, PRJ-12, PRJ-14, PRJ-15, NAV-12), EDT-29 ajoutée, six lignes de robustesse (SUR-11 à SUR-16). Version 1.1.0 : manuel, didacticiel et livre d'exemple (PRF-08, INT-14 à INT-16). Version 1.2.0 : plan du livre (INT-17 à INT-20) ; l'ancienne vue « Plan » (VUE-10) s'appelle « Liste » dans l'interface. Version 1.3.0 : recherche dans le texte refaite (REC-01, REC-03, REC-04). Version 1.4.0 : compilation refaite (CMP-05, CMP-06, CMP-08, CMP-12, CMP-17, CMP-18, CMP-20, CMP-26, CMP-32). Version 1.5.0 : images dans le texte (EDT-17), lignes face à face (CMP-34), série et tome (CMP-19). Version 1.6.0 : galerie de présentations (CMP-26, CMP-30). Version 1.6.2 : étiquettes et statuts au-dessus du classeur (REC-10), cinq lignes de robustesse (SUR-24 à SUR-28). Version 1.6.3 : premier clic dans un texte (EDT-31). Version 1.7.0 : thèmes Sépia et Anthracite (PRF-03).

Source : manuel officiel de Scrivener 3 pour Windows, révision 3.1.6.0-02 (mars 2026).
Les descriptions sont rédigées pour Catulla ; rien n'est repris du manuel.

## Lire le tableau

- **Phase** : `1a`, `1b`, `1c`, `2`, `3`. Une étoile (`2*`) signale une phase que je propose, faute d'indication dans vos amendements. `Écarté` : hors périmètre ; `Écarté*` : écart que je propose.
- **Statut** : `absent`, `partiel` ou `testé`. Une fonction ne devient `testé` que si le test indiqué existe, passe et est cité ici.
- **Entre crochets** : où est le test. `noyau` = `coeur/tests/` ; `unitaires` = `interface/tests/` ; les autres sont dans `essais/`.
- **Manuel** : section du manuel ; « amendements » ou « critère phase 2 » désigne une exigence qui vient de vous ; « captures », une fonction ajoutée d'après vos captures d'écran.

## Choix acceptés à la validation

1. **Phases étoilées** : acceptées en bloc.
2. **Règle et taquets libres (EDT) : écartés.** Ils contredisent « aucune mise en forme codée en dur ». L'apparence passe par les styles.
3. **Annuler une scission ou une fusion : ajouté.** L'original ne le permet pas (manuel, 15.4.1).
4. **Annuler un remplacement global : ajouté**, avec instantané préalable. L'original ne le permet pas non plus (manuel, A.3).
5. **Sauvegardes tournantes : avancées en 1a.** Vous ne les citez pas ; elles protègent aussi contre nos propres défauts.
6. **Paquet .deb dès la fin de 1a.** Flatpak reste en phase 3, mais il vous faut de quoi installer et tester avant.

## Ajouts acceptés le 24 décembre 2026

Tirés de vos captures d'écran, puis versés dans les tableaux : CLA-26, VUE-16, NAV-13 et PRF-13 en 1b, CLA-18 avancée de 3 en 1b, CLA-27 en phase 2.

## Fonctions

### Projets et sûreté des données

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| PRJ-01 | Créer un projet (nom, emplacement, modèle vide) | Point de départ de tout travail | 1a | testé | Créer, fermer, rouvrir : racines Manuscrit, Recherche, Modèles, Corbeille présentes [noyau, modeles, roman.sh; boîte du bureau remplacée par une réponse toute faite] | 5.1.1, 6.2 |
| PRJ-02 | Ouvrir un projet, projets récents, réouverture au lancement | Reprendre où l'on s'est arrêté | 1a | testé | Rouvrir l'application : même projet, même document, même position du curseur [reouverture] | 5.1.3, B.2.1 |
| PRJ-03 | Projets favoris | Accès direct aux projets au long cours | 3* | testé | Un favori reste en tête quand la liste des projets récents (douze) s'est remplie d'autres ; étoile à l’accueil, au clavier aussi ; un projet introuvable ne se montre pas, et quitte la liste au clic (1.6.1) [voisins] | 5.1.4 |
| PRJ-04 | Enregistrement automatique et Ctrl+S | Ne jamais perdre de texte | 1a | testé | Taper, attendre le délai réglé, kill -9 : texte présent à la réouverture [surete.sh] | 5.1.2, B.2.2 |
| PRJ-05 | Écriture atomique (temporaire, fsync, renommage) | Aucun fichier à moitié écrit | 1a | testé | kill -9 répété 200 fois pendant la sauvegarde : ancien ou nouveau contenu, jamais corrompu [noyau] | amendements |
| PRJ-06 | Verrou de projet | Empêcher deux instances d'écraser le même projet | 1a | testé | Seconde ouverture refusée ou en lecture seule ; verrou orphelin récupéré [noyau, reouverture] | 5.3.1 |
| PRJ-07 | Détection des modifications externes | Ne pas écraser un fichier synchronisé ou restauré | 1a | testé | Modifier un document hors de l'application : conflit signalé, deux versions gardées [noyau, reouverture] | amendements |
| PRJ-08 | Reprise après plantage | Retrouver la dernière frappe enregistrée | 1a | testé | kill -9 en cours de frappe : perte limitée au délai de sauvegarde [surete.sh] | 3.2.3 |
| PRJ-09 | Disque plein | Échouer sans détruire | 1a | testé | Volume saturé : message clair, ancien fichier intact, texte gardé en mémoire [noyau, surete.sh] | amendements |
| PRJ-10 | Index reconstructible | SQLite n'est jamais source de vérité | 1a | testé | Supprimer l'index : reconstruit à l'ouverture, recherche identique [noyau] | A.2 |
| PRJ-11 | Version de format et migrations | Ouvrir demain les projets d'aujourd'hui | 1a | testé | Projets témoins de chaque version migrés sans perte, copie préalable faite [noyau, paquet.sh] | 5.1.6, 3.2.2 |
| PRJ-12 | Enregistrer sous, déplacer, supprimer un projet | Gérer ses projets comme de simples dossiers | 1a* | testé | Dossier déplacé à la main : s'ouvre normalement [noyau, sauvegardes : copie ouverte comme projet à part ; supprimer un projet, c’est supprimer son dossier] | 5.1.2, 5.1.5 |
| PRJ-13 | Sauvegardes automatiques tournantes (zip, à la fermeture, N copies) | Revenir à la veille après une erreur | 1a* | testé | À la fermeture et à chaque heure de travail ; aucune si rien n’a changé. En plus des N dernières : une par jour (deux semaines), une par semaine (trois mois), une par mois ; chacune restaurable [noyau, surete.sh, sauvegardes] | 5.2.1, 5.2.4, B.9, C.9 |
| PRJ-14 | Sauvegarde manuelle vers un emplacement | Copie avant une opération risquée | 1a* | testé | Archive produite, ouverte, contenu identique Aussi, au choix, copie de chaque sauvegarde sur un autre disque, rattrapée à son retour [noyau, sauvegardes, roman.sh; boîte du bureau remplacée par une réponse toute faite] | 5.2.2 |
| PRJ-15 | Restaurer depuis une sauvegarde | Une sauvegarde inutilisable ne sert à rien | 1a* | testé | Restauration guidée sans écraser le projet courant [noyau, sauvegardes, roman.sh; boîte du bureau remplacée par une réponse toute faite] | 5.2.3 |
| PRJ-16 | Modèles de projet (utiliser, créer, réviser, gérer) | Repartir d'une structure éprouvée | 2 | testé | Modèle créé d'un projet : arborescence, réglages et formats repris ; dossiers fournis avec leur icône (1.6.1) [modeles, noyau] Fournis : roman, nouvelles, essai | 5.4, C.1 |
| PRJ-17 | Importer un projet dans un autre, scinder un projet | Réunir ou séparer des œuvres | 3* | testé | Reprise d’un projet entier : aucun UUID en double, aucun document perdu, une seule annulation défait tout [noyau, voisins]. Scinder se fait en copiant vers un projet neuf (CLA-14) | 5.3.2, 9.1.5 |
| PRJ-18 | Réglages de projet | Adapter types, étiquettes et statuts à l'œuvre | 1b* | testé | Réglages propres au projet, absents des autres projets [noyau, vues] | 5.5, C.7 |
| PRJ-19 | Import .scriv version 3 | Quitter l'autre logiciel sans perdre son travail | 2 | partiel | Vrai projet : arborescence, textes, synopsis, notes, métadonnées conservés ; rapport des pertes [Reste : essayé sur des projets fabriqués d’après le format, jamais sur un vrai projet Scrivener ; les différences de version sont possibles] [noyau, annotations] | critère phase 2 |
| PRJ-20 | Journal du non-importé | Savoir ce qui doit être repris à la main | 2 | testé | Chaque élément ignoré apparaît dans le rapport avec son chemin [noyau, annotations, unitaires] | critère phase 2 |

### Classeur

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| CLA-01 | Arborescence de documents et dossiers à profondeur libre | Cœur : découper le texte à volonté | 1a | testé | Créer 6 niveaux, rouvrir, structure identique [reouverture] | 4.1.3, 6.1, 6.3 |
| CLA-02 | Racines Manuscrit, Recherche, Corbeille (et Modèles) | Séparer ce qui se compile du reste | 1a | testé | Racines ni supprimables ni déplaçables ; renommables [bout-en-bout] | 6.2.1, 6.2.2, 6.2.3, C.7 |
| CLA-03 | Ajouter texte ou dossier, placé après la sélection | Créer sans quitter le clavier | 1a | testé | Règles de placement vérifiées selon sélection dossier, texte, racine [unitaires, bout-en-bout] | 6.3.1 |
| CLA-04 | Renommer sur place | Nommer une scène en passant | 1a | testé | F2, saisie, Entrée ; visible dans toutes les vues [bout-en-bout] | 6.3, 10.4.1 |
| CLA-05 | Déplacer par glisser-déposer ou clavier | Réorganiser librement le manuscrit | 1a | testé | Glisser 5 scènes entre chapitres, annuler : ordre d'origine [bout-en-bout] | 6.3.4 |
| CLA-06 | Sélections multiples, même disjointes | Agir sur plusieurs scènes à la fois | 1a | testé | Ctrl et Maj + clic, puis déplacement en bloc [bout-en-bout] | 6.3.2, 6.4 |
| CLA-07 | Déplier, replier, replier au niveau courant | Lire un long plan | 1a | testé | État conservé à la réouverture [bout-en-bout, reouverture] | 6.3.5 |
| CLA-08 | Isoler une branche | Ne voir que la partie en cours | 2* | testé | Une modification dans la branche isolée change bien le manuscrit entier ; choisir au-dehors ou jeter la branche ramène tout le classeur [romans] | 6.3.5 |
| CLA-09 | Retrouver le document courant dans le classeur | Se situer après une recherche | 1b* | testé | Depuis une recherche : ancêtres dépliés, élément sélectionné [structure] | 6.3.3 |
| CLA-10 | Dupliquer avec ou sans sous-documents | Tenter une variante | 1b* | testé | Nouveaux UUID, contenu égal, original intact [structure, noyau] | A.8 |
| CLA-11 | Regrouper dans un dossier, dégrouper | Restructurer après coup | 1b* | testé | Regrouper puis dégrouper : ordre initial [structure] | 6.3.4, A.8 |
| CLA-12 | Trier alphabétiquement les enfants | Ranger fiches et recherches | 2* | testé | Tri par titre, par longueur ou par date, de toute une branche ou des seuls éléments choisis, puis annulation [romans, unitaires] | A.3 |
| CLA-13 | Déplacer ou copier vers (menu avec cibles récentes) | Ranger sans glisser sur 300 éléments | 2* | testé | Déplacer ou copier vers un dossier replié, dernières destinations en tête, jamais dans sa propre branche, annulable ; menu du document court, le reste rangé par affaire [romans] | 6.3.4, A.8 |
| CLA-14 | Copier vers un autre projet ouvert | Réutiliser une fiche | 3* | testé | Vers un projet neuf ou existant, fermé : étiquettes, statuts, mots-clés, champs et styles absents y sont créés et annoncés, comme les liens qui se perdent ; l’original ne change pas [noyau, voisins] | A.8 |
| CLA-15 | Titre vide remplacé par le début du texte | Ne pas être forcé de nommer | 1a* | testé | Le libellé affiché suit le synopsis, puis le texte [reouverture] | 7.2 |
| CLA-16 | Un dossier peut contenir du texte ; conversion document/dossier | Faire grandir une scène en chapitre | 1b* | testé | Conversion aller-retour sans perte de texte [structure] | 7.3 |
| CLA-17 | Icônes selon type et contenu | Voir d'un coup d'œil ce qui est vide | 1a* | testé | Icône différente avec texte, synopsis ou instantané [reouverture] | 7.1 |
| CLA-18 | Icônes personnalisées | Distinguer personnages, lieux, intrigues | 1b* | testé | Icône conservée après réouverture [structure, noyau] | 7.4 |
| CLA-19 | Corbeille : jeter, restaurer, vider | Supprimer sans regret | 1a | testé | Restauration à l'emplacement d'origine ; vidage confirmé [bout-en-bout]. Suppression définitive d'un ou de plusieurs éléments, avec leurs sous-documents et leurs instantanés ; Entrée ne confirme jamais ; refusée hors de la corbeille [romans, noyau] | 6.2.3, A.7 |
| CLA-20 | Nombre de sous-documents | Mesurer une partie | 3* | testé | Compteur juste après déplacement, puis après annulation [voisins] | A.5 |
| CLA-21 | Teinte d'étiquette dans le classeur | Repérer un point de vue ou une intrigue | 2* | testé | Changer la couleur : toutes les vues suivent [modeles] | 10.4.3, B.5.2 |
| CLA-22 | Modèles de documents | Fiches répétables | 2 | testé | Document créé depuis un modèle : texte, notes et métadonnées repris [modeles, noyau] | 7.5.1, 7.5.3, 7.5.4 |
| CLA-23 | Modèle par défaut d'un dossier | Tout enfant de « Personnages » est une fiche | 2* | testé | Nouvel enfant du dossier : modèle appliqué [modeles, noyau] | 7.5.2, C.7 |
| CLA-24 | Fiches personnages et lieux | Tenir la bible du roman | 2 | testé | Fiches fournies, éditables, reliées au texte [modeles, noyau] | 7.5, 7.6 |
| CLA-25 | Types de section : manuel ou déduit de la structure | Relier la structure à la mise en page | 1c | testé | Type hérité du niveau ; choix manuel prioritaire ; déplacement réévalué [noyau, unitaires, compiler] | 7.6, C.2 |
| CLA-26 | Dossiers libres au premier niveau, à côté de Manuscrit et Recherche | Ranger « Structure » hors du manuscrit | 1b | testé | Créer, déplacer, jeter, restaurer un dossier de premier niveau ; il n'est jamais compilé [structure, noyau, compiler] | captures |
| CLA-27 | Élément affiché comme séparateur dans le classeur | Aérer un long classeur | 2 | testé | Le séparateur n'est jamais compilé [modeles, noyau, compilation] | captures |

### Éditeur

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| EDT-01 | Édition de texte riche, sélection, annulation par document | Écrire | 1a | testé | Annuler dans A ne modifie pas B [bout-en-bout] | 8.1, 15.1, 15.2.1, 15.2.2 |
| EDT-02 | Gras, italique, souligné, barré, exposant, indice, petites capitales | Marques usuelles d'un manuscrit | 1a | testé | Aller-retour disque et presse-papiers [bout-en-bout] | 15.7.2, A.9 |
| EDT-03 | Styles nommés sémantiques (corps, titre, citation, épigraphe…) | Donner un sens, pas une apparence | 1a | testé | Le fichier ne contient aucune police ni taille en dur [bout-en-bout] | 17.1, 17.2.1, 17.2.2 |
| EDT-04 | Appliquer, retirer un style ; menu et raccourcis | Mettre en forme sans la souris | 1a | testé | Styles paragraphe et caractère cumulés puis retirés [bout-en-bout] | 17.3.1, 17.3.5 |
| EDT-05 | Éditeur de styles : créer, redéfinir, supprimer | Adapter l'apparence à son œuvre | 2 | testé | Redéfinir un style : tous les passages suivent [atelier, unitaires, noyau, compilation] | 17.2.3, 17.3.2, 17.3.3, 17.3.4 |
| EDT-06 | Sélectionner et chercher par style | Contrôler l'homogénéité | 2* | testé | Tous les passages d'un style trouvés [atelier, unitaires] | 17.4.1 |
| EDT-07 | Copier-coller en gardant ou en adaptant les styles | Importer sans pollution | 1b* | testé | Collage depuis LibreOffice et navigateur ; variante sans mise en forme [echanges] | 17.4.2, 17.4.5 |
| EDT-08 | Copier les styles d'un autre projet | Réutiliser sa feuille de styles | 2* | testé | Conflits de noms résolus explicitement [atelier, unitaires, noyau] | 17.5 |
| EDT-09 | Alignement, retraits, interlignes, par style | Confort de lecture à l'écran | 1a* | partiel | Changer le réglage ne modifie aucun document [Reste : réglages globaux seulement ; le réglage style par style viendra avec l’éditeur de styles (phase 2)] | 15.7.1, C.5, B.3.2 |
| EDT-10 | Règle et taquets libres | Mise en forme directe | Écarté* | — | Contraire à « aucune mise en forme en dur » | 15.7.1 |
| EDT-11 | Remettre au style par défaut | Nettoyer un texte collé | 1b* | testé | Italiques conservées, polices parasites retirées [structure] | 15.7.4 |
| EDT-12 | Zoom d'affichage | Lisibilité sans toucher au texte | 1a* | testé | Zoom par volet, conservé [bout-en-bout, reouverture] | 15.3.1, 15.3.2 |
| EDT-13 | Correcteur orthographique, menu de suggestions, dictionnaire du projet | Relire en écrivant ; noms propres acceptés | 1a | testé | Hunspell fr actif ; mot ajouté accepté après réouverture ; un mot appris dans un projet ne passe pas dans un autre (1.6.2) [noyau, bout-en-bout, voisins] | 15.2.5, B.6 |
| EDT-14 | Menu contextuel | Commandes sous la main | 1a* | testé | Accessible aussi au clavier [bout-en-bout] | 15.3.3 |
| EDT-15 | Déplacer un paragraphe, trier des paragraphes | Retoucher la structure fine | 2* | testé | Alt+Haut/Bas, annulable [atelier, unitaires] | 15.2.4, 15.3.4 |
| EDT-16 | Listes et tableaux | Notes et documentation | 2* | absent | Conservés dans DOCX, EPUB, Markdown | 21.4.3, A.9 |
| EDT-17 | Images dans le texte, redimensionnées, liées, substituées | Livres illustrés | 2* | partiel | Image entre deux paragraphes, légende, quatre tailles, description ; compilée en DOCX, ODT, EPUB, PDF et page HTML, carte en face d'un chapitre, noir et gris, netteté contrôlée (1.5.0) [Reste : image liée à un fichier du disque, image remplacée à la compilation] ; montrée entière à toutes les tailles, large ou haute (1.6.1) [images, images-livre, illustre.py, noyau] | 15.6 |
| EDT-18 | Liens web | Sourcer une note | 1b* | testé | Ouverture dans le navigateur, export correct [structure, noyau] | 15.7.3 |
| EDT-19 | Caractères invisibles | Voir insécables et tabulations | 1a* | testé | U+00A0 et U+202F distingués [bout-en-bout] | A.5 |
| EDT-20 | Casse : majuscules, minuscules, capitales | Corriger un titre | 1b* | testé | É, Œ et ß corrects [structure] | A.3 |
| EDT-21 | Insérer date, caractère spécial, saut, ligne | Commodités de saisie | 2* | testé | Caractères spéciaux (derniers utilisés en tête), date sous cinq formes, chaque insertion annulable d'un seul Ctrl+Z [relecture]. Séparateur de scène : depuis la 1a | A.4 |
| EDT-22 | Barre d'en-tête : titre, historique, navigation | Passer d'une scène à l'autre | 1b* | testé | Précédent/suivant fidèle, titre éditable [structure] | 8.1.1 |
| EDT-23 | Barre de pied : style, compteur, objectif, séance, manuscrit, zoom | État du document sans panneau | 1a* | testé | Valeurs à jour pendant la frappe ; « inclure » est dans la fiche du document [bout-en-bout] | 8.1.2 |
| EDT-24 | Compteur de mots et de signes, sélection comprise | Mesurer | 1a | testé | Règles françaises (apostrophe, tiret, espaces) sur corpus témoin [unitaires, bout-en-bout] | 8.1.2, 20.1.3 |
| EDT-25 | Numéros de paragraphe | Relire à plusieurs | 3* | absent | Affichés sans entrer dans le texte | A.5 |
| EDT-26 | Équations MathML | Texte scientifique | Écarté* | — | Sans objet pour la fiction ; à rouvrir si besoin | A.4 |
| EDT-27 | Conserver la mise en forme (héritage) | Ancien mécanisme remplacé par les styles | Écarté* | — | Couvert par les styles | 15.7.5, 17.4.4 |
| EDT-28 | Lecture vocale | Entendre son texte | 3* | testé | Phrase après phrase, dans l’ordre des documents ; pause, voix, vitesse, sélection ; l’écriture continue pendant la lecture. Essayé avec un faux service de parole, sans aucun son : la vraie voix du poste reste à entendre [noyau, noms] | A.3, B.4.7 |
| EDT-29 | Accents par touches mortes (^ et ¨) | Écrire en français | 1a* | testé | « ê », « ï », « Ê » tapés en deux touches dans le texte, un titre, le synopsis et la recherche ; annulation sans reste [accents.sh, X11 et Wayland ; IBus avec un clavier composé non essayé] | — |
| EDT-30 | Balayer le texte à la souris | Choisir un passage sans que la page s'emballe | 1a* | testé | Vraie souris : la sélection suit le pointeur, dans les marges et sur les images aussi ; au-delà des bords, la page défile à une allure réglée par la distance, jamais par les mouvements [balayage, X11 et Wayland ; unitaires ; gestes au hasard] | — |
| EDT-31 | Cliquer dans un texte que l'on vient d'ouvrir | Écrire là où l'on a cliqué | 1a* | testé | Vraie souris : le premier clic, venu du classeur, de la recherche ou dans la marge, ne fait pas bouger la page, et le curseur va au mot visé (1.6.3) [balayage] | — |

### Typographie française

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| TYP-01 | U+00A0 avant « : » et dans les guillemets ; U+202F avant ; ! ? | Typographie conforme dès la frappe | 1a | testé | Table de cas, tous couples signe/espace [unitaires, bout-en-bout] | 20.2.1, B.6 |
| TYP-02 | Repli si la police n'a pas U+202F | Éviter les carrés vides | 1a | testé | Police sans le glyphe : U+00A0 affichée, réglage respecté [bout-en-bout] | amendements |
| TYP-03 | Guillemets « » et imbriqués “ ”, apostrophe courbe | Saisie naturelle au clavier | 1a | testé | Imbrication sur deux niveaux et fermeture juste [unitaires, bout-en-bout] | A.3 |
| TYP-04 | Tiret cadratin de dialogue + insécable | Dialogues à la française | 1a | testé | Tiret en début de paragraphe converti ; « mot-composé » intact [unitaires, bout-en-bout] | amendements |
| TYP-05 | Traitement idempotent | Réappliquer sans dégât | 1a | testé | f(f(x)) = f(x) sur corpus et textes aléatoires [unitaires] | amendements |
| TYP-06 | Annulable par Ctrl+Z | Garder la main | 1a | testé | Un Ctrl+Z retire la correction, un second la frappe [bout-en-bout] | amendements |
| TYP-07 | Exclusions : URL, heures, code, autre langue | Ne pas abîmer ce qui n'est pas du français | 1a | testé | https://x.fr, 12:30, passage marqué anglais inchangés [bout-en-bout] | amendements |
| TYP-08 | Nettoyage d'un texte importé avec aperçu | Mettre à niveau un vieux manuscrit | 1b* | testé | Chaque changement visible et refusable ; annulation globale [echanges, unitaires] | 9.5, A.3 |
| TYP-09 | Points de suspension, tirets demi-cadratins, réglages | Adapter à l'éditeur visé | 1a* | testé | Chaque règle désactivable séparément [unitaires] | B.6 |
| TYP-10 | Substitutions personnelles | Abréviations de frappe | 2* | testé | « pdt » devient « pendant » à l'espace, à la ponctuation ou à la ligne, majuscule gardée ; désactivable ; Ctrl+Z rend l'abréviation [relecture, unitaires] | B.6, 20.2.1 |

### Scrivenings

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| SCR-01 | Éditer plusieurs documents comme un seul | Cœur : lire et corriger dans la continuité | 1b | testé | 50 000 mots en 50 documents ; chaque frappe écrite dans le bon fichier [continu, structure] | 4.2.6, 15.5.1, 15.5.2 |
| SCR-02 | Séparateurs et titres éditables entre documents | Savoir où l'on est | 1b | testé | Renommer dans la vue renomme dans le classeur [structure] | 15.5.5, B.5.11 |
| SCR-03 | Frontières protégées | Ne pas fusionner par accident | 1b | testé | Retour arrière en tête de document ne franchit pas la limite [structure, unitaires] | 15.5.2 |
| SCR-04 | Session depuis une sélection disjointe ou une recherche | Relire une intrigue seule | 1b | testé | Sélection de 5 scènes éparses dans l'ordre du manuscrit [structure] | 15.5 |
| SCR-05 | Aller à un document de la session, l'isoler, élargir | Se déplacer dans un long texte | 1b* | testé | Isoler puis élargir : curseur conservé [structure] | 15.5.3, 15.5.4 |
| SCR-06 | Compteur sur toute la session | Longueur d'un chapitre découpé | 1b* | testé | Somme égale aux documents [structure] | 15.5.4 |
| SCR-07 | Scinder à la sélection, ou avec la sélection comme titre | Découper un texte importé | 1b | testé | Synopsis, notes, instantanés restent au premier ; métadonnées copiées [structure] | 15.4.1 |
| SCR-08 | Fusionner | Réunir des fragments | 1b | testé | Textes, notes, mots-clés, instantanés réunis dans l'ordre du manuscrit [structure, noyau] | 15.4.2, B.2.8 |
| SCR-09 | Annuler scission et fusion (mieux que l'original) | Oser restructurer | 1b* | testé | Ctrl+Z rétablit documents, UUID et métadonnées [structure, noyau, unitaires] | 15.4.1 |

### Tableau de liège et plan

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| VUE-01 | Trois vues d'un même dossier : texte, liège, plan | Cœur : même matière, trois regards | 1b | testé | Bascule Ctrl+1/2/3, sélection conservée [vues] | 4.2, 7.3.1 |
| VUE-02 | Tableau de liège : fiches titre + synopsis éditables | Construire l'histoire en fiches | 1b | testé | Édition de fiche visible dans l'inspecteur [vues] | 4.2.4, 8.2.1, 8.2.3 |
| VUE-03 | Déplacer une fiche réorganise le manuscrit | Cœur : la vue agit sur le livre | 1b | testé | Déplacer une fiche : classeur, texte continu et compilation suivent [vues, compiler] | 8.2.3 |
| VUE-04 | Taille, nombre par rangée, numéros | Adapter à l'écran | 1b* | testé | Réglage conservé par volet [vues] | 8.2.2, 8.2.6 |
| VUE-05 | Couleur d'étiquette, tampon de statut, pastilles de mots-clés | Voir l'équilibre d'un récit | 2* | testé | Onglet ou filet d'étiquette, tampon de statut, pastilles et numéros activables séparément [romans] | 8.2.6, B.5.4, B.5.5 |
| VUE-06 | Tableau libre, puis validation de l'ordre | Chercher sans toucher au manuscrit | 3 | testé | Positions gardées dans le projet ; ordre appliqué seulement sur demande, annulable [romans, unitaires] | 8.2.4 |
| VUE-07 | Rangement par étiquette (rails) | Suivre points de vue et intrigues | 3* | testé | Une colonne par étiquette ou par statut ; changer de colonne change l'étiquette seule, glisser dans sa colonne change l'ordre seul [romans, unitaires] | 8.2.5 |
| VUE-08 | Tableaux empilés de plusieurs dossiers | Comparer des chapitres | 3* | absent | Deux dossiers sélectionnés : deux rangées | 8.2.8 |
| VUE-09 | Image en guise de synopsis | Fiches visuelles | 3* | testé | Portrait à gauche du nom sur la fiche, texte et image ensemble ; image de l’inspecteur, copiée avec le document ; nombre de scènes où paraît chacun [acote] | 8.2.7, 13.3.1 |
| VUE-10 | Plan (« Liste » dans Catulla) : lignes hiérarchiques titre + synopsis éditables | Voir la charpente | 1b | testé | Édition sur place ; déplacement réorganise le manuscrit ; synopsis à la hauteur de son texte, quatre lignes au plus, sans barre (1.6.1) [vues] | 4.2.5, 8.3.1, 8.3.2 |
| VUE-11 | Colonnes au choix (statut, étiquette, mots, objectif…) | Piloter l'avancement | 1b* | testé | Colonnes ajoutées, ordonnées, conservées [vues] | 8.3.3, 8.3.4, 8.3.5 |
| VUE-12 | Tri d'affichage par colonne | Trouver les scènes trop courtes | 2* | testé | Le tri ne change pas le manuscrit ; troisième clic : l'ordre du classeur [romans] | 8.3.6 |
| VUE-13 | Hauteur de ligne fixe | Vue compacte | 3* | absent | Synopsis tronqué, non modifié | 8.3.7 |
| VUE-14 | Filtrer liège et plan | N'afficher que « À revoir » | 2* | testé | Filtre par mot, statut, étiquette, en un clic ; compteur juste ; critères visibles et retirables [atelier] | 11.4 |
| VUE-15 | Vue mémorisée par dossier | Personnages en fiches, chapitres en texte | 3* | testé | Chaque dossier rouvre dans sa vue, retenue d’une séance à l’autre [vues] | 4.2.1, 4.2.2, 4.2.3, 12.2.2 |
| VUE-16 | Fiche distincte quand le document a des sous-documents | Voir où descendre depuis le tableau | 1b | testé | L'aspect change dès qu'un enfant est ajouté ou retiré [vues] | captures |

### Inspecteur et métadonnées

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| INS-01 | Panneau inspecteur à onglets | Tout savoir du document courant | 1b | testé | Suit le volet actif et la sélection [vues] | 4.1.5, 13.1, 13.2 |
| INS-02 | Synopsis | Résumer pour planifier | 1b | testé | Synchronisé avec liège et plan [vues] | 10.4.2, 13.3.1 |
| INS-03 | Notes de document | Garder ses idées près du texte | 1b | testé | Jamais compilées par défaut [vues, compilation.py, compiler] | 13.3.2 |
| INS-04 | Remplir le synopsis depuis le texte, et l'inverse | Gagner du temps | 2* | testé | Texte existant jamais remplacé sans accord ; dans les deux sens, annulable [romans] | A.8 |
| INS-05 | Étiquette et statut, listes modifiables | Suivre point de vue et avancement | 1b | testé | Suppression d'une valeur utilisée : remplacement proposé [vues] | 10.4.3, 13.5.1, C.3 |
| INS-06 | Mots-clés avec couleurs, hiérarchie, panneau du projet | Relier les scènes par thème | 1b | testé | Renommer un mot-clé : tous les documents suivent [vues] | 10.4.5, 13.5.3 |
| INS-07 | Dates, type de section, inclure dans la compilation | Contrôler le destin du document | 1b | testé | Document exclu absent du fichier compilé [vues, compilation.py, compiler] | 13.5.1 |
| INS-08 | Champs personnalisés : texte, liste, case, date | Âge, lieu, jour de l'histoire | 2 | testé | Quatre types saisis, filtrés, affichés en colonne [collections, unitaires] | 10.4.4, 13.5.2, C.4 |
| INS-09 | Modifier les métadonnées de plusieurs documents | Classer 40 scènes d'un coup | 2* | testé | Étiquette ou statut donnés à toute la sélection, annulables en une fois [romans] | 10.4.7 |
| INS-10 | Verrouiller l'inspecteur sur un volet | Garder une fiche visible | 3* | testé | Une fiche gardée à côté reste quand on change de document et de volet [acote] | 13.1.1 |
| INS-11 | Signets de document et de projet, aperçu | Épingler ses sources | 2* | testé | Références d’un document ou du projet : document, fichier, adresse ; aperçu ; adresse dangereuse et programme refusés ; reprises de Scrivener [acote, relecture, noyau] | 10.3, 13.4 |
| INS-12 | Navigation complète au clavier | Écrire sans souris | 1b* | testé | Chaque onglet accessible par raccourci [vues] | 13.2.1, 13.2.2 |

### Instantanés

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| SNP-01 | Prendre un instantané, le nommer | Réécrire sans peur | 1a | testé | Texte et styles figés, horodatés [bout-en-bout] | 13.6.1, 13.6.2, 15.8.1 |
| SNP-02 | Lister, lire, supprimer | Retrouver une version | 1a | testé | Suppression confirmée [bout-en-bout] | 13.6, 15.8.2 |
| SNP-03 | Restaurer, avec instantané préalable | Revenir en arrière sans perte | 1a | testé | L'état remplacé reste récupérable [bout-en-bout] | 13.6.3 |
| SNP-04 | Comparer avec le texte ou entre eux | Voir ce qui a changé | 2 | testé | Ajouts et retraits justes par mot et par paragraphe [collections, unitaires] | 13.6.4 |
| SNP-05 | Instantanés de plusieurs documents | Jalonner une version entière | 1b* | testé | Un même titre sur 50 documents [vues] | 15.8.1 |
| SNP-06 | Gestionnaire global, ouverture dans un volet | Faire le ménage | 2* | testé | Toutes les versions du projet, groupées par occasion ; recherche, comparaison, suppression groupée confirmée, lecture dans l’autre volet [versions, unitaires] | 15.8.3, 15.8.4 |
| SNP-07 | Instantanés automatiques sur Ctrl+S et avant opération globale | Filet de sécurité | 1b* | testé | Remplacement global : instantané de chaque document touché [vues, echanges] | 15.8.5, B.4.9 |

### Volets, navigation et fenêtres

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| NAV-01 | Éditeur divisé en 2 volets | Cœur : recherches à côté du texte | 1b | testé | Même document dans deux volets : synchronisé à la frappe [structure, continu] | 4.1.4, 8.1.4 |
| NAV-02 | Historique et vue propres à chaque volet | Deux contextes de travail | 1b | testé | Retour arrière indépendant [structure] | 8.1.4, 12.1, 12.1.1 |
| NAV-03 | Choisir le volet visé par le classeur | Ne pas perdre sa page | 2* | testé | Réglages : volet actif, autre, toujours le second, aucun ; Entrée ouvre quand même [relecture] | 12.2.3, 12.2.4 |
| NAV-04 | Verrouiller un volet | Garder la référence affichée | 2* | testé | Clic dans le classeur sans effet sur le volet verrouillé ; gardé à la réouverture [relecture] | 12.2.1 |
| NAV-05 | Sélection du plan ouverte dans l'autre volet | Parcourir en lisant | 2* | testé | Clic ou flèche sur une fiche : texte dans l'autre volet, le clavier reste au liège [relecture] | 12.2.5 |
| NAV-06 | Jusqu'à 4 documents affichés (volets annexes) | Écrire entouré de ses sources | 3 | testé | Deux volets et des cartes à côté : quatre documents ensemble, corrigés sur place, hauteurs retenues [acote] | 8.1.5 |
| NAV-07 | Fenêtre de référence flottante | Seconde fenêtre, second écran | 3* | testé | Un document dans sa propre fenêtre, texte tenu à jour des deux côtés ; ni script ni navigation dans cette fenêtre [acote] | 12.6 |
| NAV-08 | Aller à…, accès rapide par titre | Atteindre une scène en 2 s | 1b* | testé | Ctrl+P, 3 lettres, Entrée [structure, interface] | 11.5, 12.1.2, A.6 |
| NAV-09 | Dispositions enregistrées | Passer d'écrire à planifier | 3* | testé | Trois dispositions fournies et les vôtres ; panneaux, vues, largeurs et thème rappelés, sans changer de document [espaces, unitaires] | 4.1.7, 12.3 |
| NAV-10 | N'afficher que les documents compilés | Contrôler le livre réel | 2* | testé | Exclus masqués, dossiers utiles gardés ; aller vers un document caché ramène tout le classeur [voisins] | 12.4 |
| NAV-11 | Barre d'outils et raccourcis configurables | S'adapter à ses habitudes | 2* | absent | Conflits signalés | 4.1.1, A.1, B.7 |
| NAV-12 | Réinitialiser l'interface | Sortir d'un affichage bloqué | 1a* | testé | Contenu jamais touché [sauvegardes : tous les documents comparés avant et après] | 12.5 |
| NAV-13 | Document précédent, document suivant | Parcourir les scènes sans le classeur | 1b | testé | Suit l'ordre du manuscrit, s'arrête aux extrémités ; un dossier sans texte est sauté [structure] | captures |

### Recherche et remplacement

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| REC-01 | Recherche dans tout le projet | Retrouver un détail en 300 ms | 1a | testé | 300 000 mots : 95e centile < 300 ms, accents ignorés au choix ; « coeur » trouve « cœur » ; Entrée parcourt les endroits trouvés, de document en document (1.3.0) [bout-en-bout, chercher, noyau, perf] | 11.1.1 |
| REC-02 | Portée : titre, texte, notes, synopsis, mots-clés, manuscrit seul | Réduire le bruit | 1b* | testé | Chaque portée testée [echanges, noyau] | 11.1.2, 11.1.3 |
| REC-03 | Rechercher et remplacer dans le document | Corriger | 1a | testé | Casse, mot entier, accents, annulation. Guillemets, apostrophes, espaces, tirets, points de suspension et ligatures du clavier valent toutes leurs formes ; notes comprises ; rang affiché ; Entrée amène le mot sous les yeux, clavier resté dans la barre ; majuscule, italique et typographie gardées au remplacement ; lecture seule respectée (1.3.0) [chercher, bout-en-bout, unitaires, perf-chercher] | 11.2 |
| REC-04 | Remplacement global avec aperçu | Renommer un personnage | 1b | testé | Occurrences cochables ; instantané préalable ; annulation globale [echanges, unitaires] | 11.3 |
| REC-05 | Expressions régulières | Recherches fines | 2* | absent | Motif invalide expliqué, délai borné | 11.7 |
| REC-06 | Collections manuelles | Ordres de lecture parallèles | 2 | testé | Réordonner ne touche pas au manuscrit [collections, unitaires] | 10.2.1, 10.2.2, 10.2.5 |
| REC-07 | Recherches enregistrées dynamiques | « Scènes de Paul à revoir » toujours à jour | 2 | testé | Modifier un statut met la liste à jour ; conversion en liste fixe ; une recherche qui ne trouve rien ne se propose pas (1.6.1) [collections, unitaires, noyau] | 10.2.3, 10.2.4, 11.1.4 |
| REC-08 | Rechercher par mise en forme | Trouver italiques, surlignages, révisions | 2* | testé | Douze critères (italique, surlignage, commentaire, note, langue…), chacun trouve ses passages [relecture, unitaires]. Révisions colorées : avec NOT-08 | 11.6 |
| REC-09 | Focus linguistique : dialogues, adverbes, etc. | Relire un seul aspect | 3 | testé | Dialogues (tiret et guillemets, incises exclues), narration, adverbes, phrases longues, répétitions ; hors ligne [reecrire, unitaires] | 20.3.2 |
| REC-10 | Voir les textes d'une étiquette ou d'un statut | Suivre un personnage, retrouver ce qui reste à faire | 2 | testé | Chaque étiquette et chaque statut portés par un texte, ceux de l'auteur compris ; la liste suit ; rien ne se propose deux fois ; modèles et corbeille exclus (1.6.2) [collections] | 10.2.3 |

### Notes et annotations

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| NOT-01 | Notes de bas de page liées | Appareil de notes | 1b | testé | Notes conservées par scission, fusion, instantané ; compilées partout [echanges, compilation.py, compiler] | 18.1, 18.3.1, 18.3.7 |
| NOT-02 | Notes de bas de page dans le fil | Rédiger la note sur place | 2* | absent | Conversion aller-retour | 18.2.2, 18.4.5 |
| NOT-03 | Commentaires en marge | Se laisser des remarques | 2 | testé | Exclus de la compilation par défaut [annotations, noyau] | 13.7, 18.3.1, 18.3.2, 18.3.6 |
| NOT-04 | Annotations dans le fil | Commenter au stylo rouge | 2* | absent | Retirées ou exportées au choix | 18.2.1, 18.2.3 |
| NOT-05 | Gérer : supprimer, rattacher, replier, chercher | Clore ses remarques | 2* | testé | Texte supprimé : aucune note orpheline silencieuse ; supprimer, rattacher, parcourir, chercher [annotations] ; réduire à une ligne [voisins] | 18.3.3, 18.3.4, 18.3.5, 18.3.8, 18.4.1, 18.4.2, 18.4.4, 18.4.6 |
| NOT-06 | Exporter commentaires et annotations | Liste de travail | 3* | absent | Titre du document et passage cités | 18.4.3 |
| NOT-07 | Surlignage | Repérer | 2* | testé | Retirable à la compilation [Toujours retiré du livre compilé] [annotations, noyau] | 18.5 |
| NOT-08 | Niveaux de révision colorés | Distinguer les campagnes de correction | 3* | testé | Passes nommées et colorées ; couleurs retirées sans toucher au texte ; jamais dans un livre compilé [reecrire, noyau, unitaires] | 18.6, 15.2.3, B.3.3 |

### Liens internes

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| LIE-01 | Lien vers un document, saisie [[Titre]] | Relier texte et fiches | 2* | testé | Survit au renommage et au déplacement (UUID) [annotations, noyau] | 10.1.1, 10.1.2 |
| LIE-02 | Rétroliens | Savoir où un personnage est cité | 3* | testé | Liste exacte après suppression ; liens du texte et des notes, et signets [noyau, voisins] | 10.1.3 |
| LIE-03 | Lien externe vers un document du projet | Ouvrir depuis une autre application | 3* | absent | URI ouvre le bon document | 10.1.6 |
| LIE-04 | Inclure le texte d'un autre document à la compilation | Contenu partagé | 3* | absent | Boucle d'inclusion détectée | 10.1.5 |
| LIE-05 | Liens internes compilés | Renvois dans l'EPUB | 2* | absent | Lien vivant si la cible est compilée, texte simple sinon | 10.1.4 |

### Import, export et recherche documentaire

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| IMP-01 | Importer DOCX | Reprendre un manuscrit existant | 1b | partiel | Styles, italiques, notes, images : corpus Word et LibreOffice [Reste : essayé sur un DOCX de LibreOffice et un DOCX écrit à la manière de Word [noyau, echanges] ; aucun fichier sorti de Word lui-même] | 9.1.1 |
| IMP-02 | Importer Markdown et texte brut | Reprendre ses notes | 1b | testé | Encodages et titres reconnus [echanges, noyau] | 9.1.1, 21.4.1 |
| IMP-03 | Importer et découper (titres, séparateur) | Passer d'un fichier à un classeur | 1b* | testé | Aperçu de l'arborescence avant import [echanges, unitaires] | 9.1.6 |
| IMP-04 | Importer ODT et RTF | Formats courants sous Linux | 2* | testé | Mêmes contrôles que DOCX, sur des fichiers de LibreOffice et des extraits à la façon de Word et de macOS [noyau, echanges] | 9.1.1 |
| IMP-05 | Images et PDF dans Recherche, affichés dans un volet | Voir ses sources en écrivant | 1b | testé | PDF de 200 pages : défilement, zoom [echanges] ; retrouvé, il se voit à l'écran [ecran] | 6.2.2, 8.1.3 |
| IMP-06 | Audio et vidéo | Transcrire un entretien | 3* | absent | Lecture pilotée au clavier depuis l'autre volet | 8.1.3, B.4.7 |
| IMP-07 | Archiver une page web | Source conservée hors ligne | 3* | absent | Seul accès réseau, à la demande explicite | 9.1.2 |
| IMP-08 | Fichiers de recherche liés sans copie | Alléger le projet | 3* | absent | Cible absente signalée et réparable | 9.2 |
| IMP-09 | OPML | Échanger un plan | 3* | absent | Aller-retour de l'arborescence | 9.1.4, 25.3 |
| IMP-10 | Cartes Scapple | Format propriétaire tiers | Écarté* | — | Pas d'usage Linux | 9.1.7 |
| IMP-11 | Exporter des documents en fichiers séparés | Garder un accès sans l'application | 1b* | testé | Arborescence de fichiers Markdown lisible [echanges, noyau] | 25.1, 25.2 |
| IMP-12 | Exporter les métadonnées en CSV | Analyser dans un tableur | 3* | absent | Ouverture correcte dans LibreOffice Calc | 10.4.6, 25.4 |
| IMP-13 | Bloc-notes global | Noter sans ouvrir le projet | 3* | absent | Note envoyée vers un document | 9.3, B.2.5 |
| IMP-14 | Ajouter la sélection à un autre document | Ranger une chute | 2* | testé | Sélection copiée ou déplacée à la fin d'un autre document ; une seule annulation pour les deux [romans] | 9.4 |
| IMP-15 | Synchronisation avec un dossier externe | Relire ailleurs en texte simple | 3* | absent | Conflit : deux versions gardées | 14.1, 14.3 |
| IMP-16 | Épreuve compilée avec liens de retour vers le projet | Corriger à partir d'une relecture | 3* | absent | Le lien de l'épreuve ouvre la scène concernée | 20.3.3, 20.3.4 |
| IMP-17 | Exporter vers les anciens formats Scrivener (v1, v2) | Compatibilité descendante | Écarté* | — | Sans objet : autre format de projet | 3.2.1, 3.2.4 |
| IMP-18 | Synchronisation iOS | Mobile | Écarté | — | Hors périmètre fixé | 14.2 |

### Écriture concentrée

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| FOC-01 | Mode focus plein écran | Écrire sans distraction | 1a | testé | F11 aller-retour, curseur conservé [bout-en-bout] | 4.1.6, 16.1 |
| FOC-02 | Focus sur texte continu, notes flottantes, largeur, fond | Longues séances | 2* | testé | Réglages propres au mode focus [atelier] | 16.1.2, 16.1.3, 16.1.4, 16.1.6 |
| FOC-03 | Focus sur un écran choisi | Double écran | 3* | absent | X11 et Wayland | 16.1.5 |
| FOC-04 | Défilement machine à écrire | Regard à hauteur fixe | 1a* | testé | Ligne active stable à la frappe [bout-en-bout] ; un clic ne déplace pas la page sous la souris [balayage] | 16.3 |
| FOC-05 | Vue en page | Ressenti du livre | 3* | absent | Annoncée comme approximation | 16.2 |
| FOC-06 | Atténuer hors du paragraphe courant | Rester sur la phrase | 2* | testé | Désactivable [atelier] | 20.3.1 |

### Objectifs et statistiques

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| OBJ-01 | Objectif du projet, avec échéance | Finir à temps | 1b | testé | Quota quotidien recalculé [vues, unitaires] | 20.1.1, 11.5.3 |
| OBJ-02 | Objectif de session, heure de remise à zéro | Tenir son rythme | 1b | testé | Suppressions comptées selon le réglage [vues, unitaires] | 20.1.1 |
| OBJ-03 | Objectif de document, minimum ou fourchette | Calibrer une scène | 1b | testé | Visible au pied et dans le plan [vues] | 20.1.2 |
| OBJ-04 | Statistiques : mots, signes, feuillets, temps de lecture | Répondre à un éditeur | 1b* | testé | Feuillet de 1 500 signes ; périmètre compilé [vues, unitaires] | 20.1.3 |
| OBJ-05 | Historique d'écriture par jour, export CSV | Voir sa progression | 2 | testé | Changement de jour, déplacement sans faux gain [atelier, unitaires, noyau] | 20.1.4 |
| OBJ-06 | Fréquence des mots | Traquer les tics | 3* | testé | Mots-outils exclus ou montrés, par document, par sélection ou pour tout le manuscrit ; un clic montre où [relecture, noyau] | 20.1.3 |
| OBJ-07 | Autocomplétion de noms | Orthographe constante des personnages | 3* | testé | Liste par projet, tirée des fiches et complétée à la main ; Tab écrit, Entrée jamais ; frappe sous 30 ms avec 300 noms [unitaires, noms, vitesse.sh reecrire] | 20.2.2, 20.2.3, C.6 |
| OBJ-08 | Générateur de noms | Trouver un nom | 3* | testé | Treize origines, listes faites pour Catulla ; initiales déjà prises évitées ; va dans le texte ou devient une fiche [unitaires, noms] | 20.4 |
| OBJ-09 | Citations et bibliographie | Essais et thèses | 3 | absent | Fichier CSL-JSON ou BibTeX, export DOCX | 20.5, B.2.7 |

### Scénario

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| SCE-01 | Mode scénario, éléments et enchaînements | Écrire pour l'écran | 3 | absent | Entrée et Tab suivent l'usage du métier | 19.1, 20.2.4, D.4 |
| SCE-02 | Formats de scénario personnalisés | Théâtre, BD, radio | 3* | absent | Format exporté puis réimporté | 19.6, 19.7 |
| SCE-03 | Export et import Final Draft (.fdx) | Remise à la production | 3 | absent | Fichier valide, éléments conservés | 19.2, 23.5.1 |
| SCE-04 | Fountain, import de scénario texte | Échange libre | 3* | absent | Aller-retour | 9.1.3, 19.3, 19.5 |
| SCE-05 | Impression de scénario | Relecture papier | 3* | absent | Pagination d'usage | 19.4 |

### Compilation

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| CMP-01 | Représentation intermédiaire unique, un rendu par format | Même livre partout | 1c | testé | Même source : texte identique extrait des 7 sorties [compilation.py] | amendements |
| CMP-02 | Formats DOCX, EPUB 3, PDF, Markdown, texte | Remettre, publier, archiver | 1c | testé | EPUBCheck sans erreur ; DOCX ouvert et rendu par LibreOffice [compilation.py, compiler, reouverture] | 23.5 |
| CMP-03 | Formats ODT, HTML, RTF | Compléments | 2* | partiel | Ouverture dans LibreOffice [Reste : RTF. ODT et page HTML testés] [compilation.py, compiler] | 23.5 |
| CMP-04 | MOBI, KindleGen, DOC, EPUB 2 | Formats abandonnés | Écarté* | — | EPUB 3 accepté par les plateformes | 23.4.7, 23.5 |
| CMP-05 | Écran de compilation : format, aperçu, contenu | Compiler sans aide | 1c | partiel | Utilisateur novice : DOCX et EPUB sans documentation [Reste : DOCX et EPUB obtenus par le seul bouton Compiler, sans rien régler ; que ce soit clair sans documentation, seul votre essai le dira] [compiler] ; une page revue se voit encore à l'écran [ecran] | 23.1, 23.3 |
| CMP-06 | Association types de section et mises en page | Cœur de la compilation | 1c | testé | Changer l'association change tout le livre ; une petite page par sorte de texte, et une sorte neuve qui se règle à part (1.4.0) [compiler, unitaires] | 23.3.3, 23.3.2 |
| CMP-07 | Mises en page : titre, métadonnées, synopsis, notes, texte | Livre, plan détaillé ou synopsis | 1c | testé | Le même projet produit un manuscrit et un synopsis [compilation.py, compiler] | 24.2.1, 24.2.2 |
| CMP-08 | Mise en forme du titre et du corps par mise en page | Maquette | 1c | testé | Italiques et styles du texte conservés. Numéro, titre, ligne sous le titre, traits, ornement (dessin ou image à soi), lettrine et espaces réglés chacun ; huit ouvertures toutes faites ; un clic dans le livre ouvre le réglage (1.4.0) [noyau, compilation.py, ouvertures.py, compiler] | 24.2.3, 23.3.1 |
| CMP-09 | Préfixe et suffixe de titre, casse | « Chapitre 3 » sans titre | 1c | testé | Numéro seul, titre seul, les deux [noyau] | 24.2.4, 24.2.6, 24.2.7, 24.2.8 |
| CMP-10 | Numérotation automatique (arabe, romain, lettres) | Déplacer un chapitre renumérote | 1c | testé | Continue ou reprise par partie ; « Un, Deux, Trois » en français [noyau, compiler] | 24.2.8 |
| CMP-11 | Sauts de page, belles pages, retrait de tête, blancs de tête | Présentation de livre | 1c | testé | PDF : chapitre toujours sur page impaire [compilation.py, noyau] | 24.2.5, 24.2.9 |
| CMP-12 | Séparateurs de scène selon les types | * * * entre scènes, rien entre fragments | 1c | testé | Aucun séparateur en début ou fin de chapitre ; signe tapé, dessin ou image (1.4.0) [noyau, compilation.py, ouvertures.py, compiler] | 24.3 |
| CMP-13 | Pages liminaires et finales, par format | Page de titre, dédicace, achevé d'imprimer | 1c | testé | Jeu EPUB et jeu PDF distincts [compilation.py, compiler] | 23.4.1 |
| CMP-14 | Table des matières | Naviguer | 1c | testé | EPUB nav valide ; PDF et DOCX paginés [compilation.py] | 22.1, 22.2, 22.3, 23.4.6 |
| CMP-15 | Variables : titre, auteur, nombre de mots… | Une seule saisie | 1c | testé | Variable inconnue signalée avant export [noyau, compiler] | 23.4.2, 24.15 |
| CMP-16 | Remplacements (projet et format) | Variantes par format | 1c | testé | Texte source jamais modifié [compilation.py, noyau, compiler] | 23.4.4, 24.14 |
| CMP-17 | En-têtes et pieds, première page et liminaires distincts | Mise en page imprimée | 1c | testé | Pages liminaires en romain ou sans folio ; page de gauche et page de droite, police, trait et distance (1.4.0) [compilation.py, noyau, compiler, unitaires] | 24.19 |
| CMP-18 | Format de page, marges, vis-à-vis | A4, poche, US Letter | 1c | testé | Dimensions mesurées dans le PDF ; marges tracées sur la page et nombre de pages du livre entier (1.4.0) [compilation.py, compiler, noyau] | 24.19.1, 24.19.2, 24.19.3 |
| CMP-19 | Métadonnées du livre | Catalogue des liseuses | 1c | testé | Lues par EPUBCheck et LibreOffice ; série et tome, sur la page de titre et pour les liseuses (1.5.0) [compilation.py, compiler, images-livre, noyau] | 23.4.2 |
| CMP-20 | Couverture | EPUB publiable | 1c | testé | Image déclarée comme couverture ; le livre s'ouvre sur elle, sur le premier chapitre ou au début (1.4.0) [compilation.py, ouvertures.py, compiler] | 23.4.5 |
| CMP-21 | Notes de bas de page ou de fin | Selon le support | 1c | testé | Popup EPUB, vraies notes DOCX, bas de page PDF [compilation.py] | 24.18.1, 23.4.3 |
| CMP-22 | Commentaires et annotations : retirer ou exporter | Copie propre ou de travail | 2* | testé | Commentaires natifs dans Word et dans LibreOffice [atelier, noyau, compilation.py] | 24.18.2, 23.4.3 |
| CMP-23 | Nettoyage : barré, surlignage, couleurs, liens | Copie propre | 1c* | partiel | Chaque option testée isolément [Reste : barré, souligné, liens et notes testés un par un ; les couleurs n’existent pas encore dans l’éditeur (NOT-08 en phase 3). Surlignage toujours retiré] [noyau, compilation.py] | 23.4.3 |
| CMP-24 | Compiler un chapitre, une nouvelle, une sélection | Envoyer un extrait | 1c | testé | Numérotation d'origine ou reprise à 1, au choix [compilation.py, noyau, compiler] | 23.4.1 |
| CMP-25 | Compiler une collection, filtrer par métadonnée | Éditions alternatives | 2 | testé | Filtre étiquette et statut [Ordre de la collection, numéros repris à 1 ; un document hors du manuscrit est signalé et laissé de côté] [collections, noyau] | 23.4.1 |
| CMP-26 | Formats de compilation : créer, dupliquer, modifier, supprimer | Réutiliser sa maquette | 1c | testé | Deux projets partagent un format ; les réglages non enregistrés restent dans le livre, s'annulent (Ctrl+Z) et se quittent d'un clic (1.4.0) ; une galerie de miniatures aux proportions du papier, un choix par sorte de fichier, annulable (1.6.0) [noyau, compiler, unitaires] | 23.2.1, 23.2.3, 23.2.4, 23.2.6, 24.1 |
| CMP-27 | Importer et exporter un format | Partager | 1c | testé | Aller-retour identique [noyau, compiler] | 23.2.5 |
| CMP-28 | Préréglage « Manuscrit FR » (défaut) | Envoi à un éditeur français | 1c | testé | A4, Times 12 ou équivalent libre, interligne 1,5, marges 2,5 cm, folios [compilation.py, compiler] | 23.2.2, D.2.4 |
| CMP-29 | Préréglage « Manuscrit US » | Envoi à un éditeur américain | 1c | testé | Courier 12, double interligne [compilation.py] | D.2.3 |
| CMP-30 | Préréglages EPUB, livre broché, plan, texte brut, épreuve | Usages courants | 2* | testé | Projet témoin compilé par chacun des onze préréglages, dans les sept sorties ; même hauteur de ligne en PDF, Word et ODT (1.6.0) [compilation.py, noyau, compiler] | D.2, D.3, D.5 |
| CMP-31 | Styles redéfinis à la compilation | Écran et papier différents | 2* | testé | Citation en retrait seulement dans le PDF [atelier, noyau] | 24.4 |
| CMP-32 | CSS et mise en page EPUB/HTML | Contrôle fin | 2* | testé | CSS invalide signalé, et laissé de côté ; rien n'y va chercher un fichier ailleurs ; polices dans le livre au choix (1.4.0) [noyau, ouvertures.py, compiler] | 24.5.2, 24.5.3, 24.6, 24.7, 24.8 |
| CMP-33 | Transformations : guillemets droits, italique en souligné | Exigences d'éditeurs | 2* | testé | Guillemets droits, italique en souligné, chacun seul : appliqués au livre avant tout rendu, contrôlés en EPUB [noyau] | 24.12 |
| CMP-34 | Options de texte PDF, césure, veuves | Qualité imprimée | 2* | testé | Ni veuve ni orpheline dans le PDF, sur 260 paragraphes et trois formats [noyau] ; césure française dans le livre, aucune dans le manuscrit [compilation] ; lignes de deux pages voisines à la même hauteur, mesurées sur chaque page dans neuf réglages (1.5.0) [noyau, images-livre] | 24.5.1 |
| CMP-35 | Tableaux et listes à la compilation | Rendu cohérent | 2* | absent | Tableau du corpus dans 5 formats | 24.16, 24.17 |
| CMP-36 | Avertissements avant export, réglages mémorisés | Éviter un envoi raté | 1c* | testé | Type sans mise en page, liste vide, variable inconnue [noyau, compiler] | 23.6 |
| CMP-37 | Compatibilité, métadonnées de format | Réglages par traitement de texte | 2* | absent | Fichiers témoins | 24.10, 24.20 |
| CMP-38 | Post-traitement par commande | Chaînes personnelles | 3* | absent | Désactivé à l'import d'un format, accord explicite | 24.21, E.1.7 |
| CMP-39 | Pandoc et MultiMarkdown comme moteurs | Flux Markdown avancés | 3* | absent | Facultatif : absent, rien ne casse | 21.2, 21.3, 21.4.2, 21.4.4, 21.4.5, 21.4.6, 21.4.7, 21.4.8, 21.5, 21.6, 21.7, 24.9, 24.13, D.5 |
| CMP-40 | LaTeX | Composition savante | Écarté* | — | Atteignable par Pandoc | 21.5.3, 24.11, D.6 |
| CMP-41 | Performance | Compiler souvent | 1c | testé | EPUB de 300 000 mots en moins de 10 s [compiler-grand] | amendements |

### Impression

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| IPR-01 | Imprimer le document | Relire sur papier | 2* | testé | Par le PDF puis la boîte du bureau : pages choisies, impression dans un fichier, renoncement [relecture, impression, noyau]. Jamais essayé sur une imprimante réelle | 26.1, 26.4, 26.5 |
| IPR-02 | Imprimer fiches et plan | Étaler l'histoire sur une table | 3* | testé | Fiches à découper (deux, quatre ou huit par feuille) et plan [noyau, voisins] ; papier réel non essayé | 26.2, 26.3 |

### Préférences et interface

| ID | Fonction | Utilité | Phase | Statut | Test qui le prouve | Manuel |
|---|---|---|---|---|---|---|
| PRF-01 | Préférences générales | Régler l'application | 1a | testé | Réglages conservés, valeurs par défaut rétablies [bout-en-bout] | B.1, B.2.3, B.2.4, B.2.6, B.2.9, B.2.10 |
| PRF-02 | Police, taille, largeur, interligne d'écran | Confort | 1a | testé | Sans effet sur la compilation [bout-en-bout, compiler] | B.3.1, B.5.7 |
| PRF-03 | Thèmes : clair, sépia, anthracite, sombre | Écrire le soir, ou des heures, sans se fatiguer les yeux | 1a* | testé | Suit le bureau (clair ou sombre) ou forcé ; quatre thèmes qui donnent toutes leurs couleurs, contrastes mesurés, à portée dans une petite fenêtre [theme, bout-en-bout, unitaires] | 4.3, B.1.1, B.5.1, E.9 |
| PRF-04 | Comportements : clics, dossiers, glisser, Entrée | Habitudes | 2* | absent | Chaque réglage testé | B.4 |
| PRF-05 | Apparence détaillée et fonds | Personnaliser | 3* | absent | Thème exporté et réimporté | B.5.3, B.5.6, B.5.8, B.5.9, B.5.10, B.5.12, B.5.13, C.8 |
| PRF-06 | Réglages d'import et d'export | Valeurs habituelles | 2* | absent | Appliqués au dialogue suivant | B.8 |
| PRF-07 | Interface français puis anglais | Diffusion | 3 | absent | Aucune chaîne en dur dès la phase 1 ; bascule complète en phase 3 | 4.3 |
| PRF-08 | Projet d'exemple guidé | Voir à quoi ressemble un livre fini | 2* | testé | Une nouvelle terminée : fiches et portraits, styles, versions, passe, collections, historique, corbeille, et sept pages de visite dont chaque commande citée existe ; tous nos textes et dessins [noyau, voisins, unitaires] | A.11 |
| PRF-09 | Hors ligne, sans télémétrie | Vie privée | 1a | testé | Exécution sans réseau ; aucune connexion observée [hors-ligne.sh] | amendements |
| PRF-10 | X11 et Wayland | Tous les bureaux Linux | 1a | testé | Parcours complet sur les deux [bout-en-bout, structure, vues, echanges sous X11 (Xvfb) et Wayland (GNOME sans écran)] | amendements |
| PRF-11 | Flatpak | Installer partout | 3 | absent | Installation neuve, portails de fichiers | 3.1 |
| PRF-12 | Licence, achat, version d'essai, mise à jour en ligne | Commerce de l'éditeur | Écarté* | — | Sans objet | 3.1.1, 3.1.2, 3.1.3, 3.1.4, 3.1.5 |
| PRF-13 | Menu complet, sous un seul bouton (F10) | Trouver une commande sans connaître son raccourci | 1b | testé | Chaque commande y figure et s'atteint au clavier [structure] | captures |
| PRF-14 | Polices des romans imprimés en tête de liste, quatre livrées (EB Garamond, Crimson Pro, TeX Gyre Pagella, Baskervville) | Donner au livre l'allure d'un livre | 2 | testé | Garamond en premier, à l'écran et à la compilation ; une police payante absente est remplacée par la plus proche ; romain, italique et gras incorporés au PDF [interface, compiler, compilation.py, unitaire, noyau] | demande de l'utilisateur |

## Bilan par phase

| Phase | Fixées par vous | Proposées (*) | Total |
|---|---|---|---|
| 1a | 41 | 15 | 56 |
| 1b | 30 | 25 | 55 |
| 1c | 26 | 2 | 28 |
| 2 | 14 | 49 | 63 |
| 3 | 8 | 39 | 47 |
| Écarté | 1 | 8 | 9 |
| **Total** | 120 | 138 | 258 |

## Interface propre à Catulla

Ajoutée le 25 décembre 2026 (0.4.0), d'après la maquette validée. Ces lignes ne viennent pas du manuel et ne comptent pas dans les totaux.

| Réf. | Fonction | Pourquoi | Statut | Preuve |
|---|---|---|---|---|
| INT-01 | Rechercher ou agir : documents, passages et commandes dans un seul champ | Tout atteindre sans menu | testé | Clavier seul, accents ignorés, corbeille à l'écart, ouverture dans l'autre volet [interface, unitaires] |
| INT-02 | Fermer l'un ou l'autre volet depuis son en-tête | Garder celui qu'on lit | testé | Fermer le premier garde le second [interface] |
| INT-03 | Barre de mise en forme près de la sélection | Pas de barre d'outils fixe | testé | Paraît, agit sans prendre le clavier, disparaît à la frappe et sur Échap [interface] |
| INT-04 | Nombre de mots dans le classeur, par document et par dossier | Voir l'équilibre du livre | testé | Juste après enregistrement, sans redessiner [interface] |
| INT-05 | Titre, étiquette et statut dans la marge du texte continu | Se repérer sans couper la lecture | testé | Dans la marge ou au-dessus selon la place, renommage [interface] |
| INT-06 | Mode focus : paragraphe en cours distingué | Se concentrer sur la phrase | testé | Suit le curseur [interface] |
| INT-07 | Bandeau unique, sans barre de titre | Une seule bande au lieu de trois | testé | Boutons, menu du projet, d'un menu à l'autre en un clic, état [interface] ; déplacer, étirer, agrandir, réduire, fermer à la souris virtuelle, GNOME sous Wayland [fenetre.sh]. Sous X11, le déplacement n'est pas essayé |
| INT-08 | Chemin du document, cliquable | Remonter d'un niveau | testé | [interface] |
| INT-09 | Accueil à chaque lancement, avec la date des projets récents | Reprendre le bon projet | testé | Affiché sans argument même si un projet était ouvert, dernier projet sous Entrée ; l'ouvrir directement reste un réglage [reouverture, interface, unitaires] |
| INT-10 | Passage aux nouvelles valeurs par défaut, sans toucher aux choix de l'utilisateur | Mise à jour sans surprise | testé | [unitaires] |
| INT-11 | Chercher une commande en tête du menu | Trouver sans savoir où c'est rangé | testé | Taper suffit ; chaque résultat dit son menu et son sous-menu ; ce qu'on ne peut pas faire ici vient après, grisé [interface] |
| INT-12 | Menus courts : 12 lignes au plus, le reste en sous-menus ; clic droit du texte de même | Lire un menu d'un coup d'œil | testé | Longueur, place unique de chaque commande [unitaires] ; sous-menus parcourus au clavier [structure] ; clic droit [interface] |
| INT-13 | Barre de menus, en option | Un clic de moins | testé | Absente au départ ; passage d'un menu à l'autre à la souris et aux flèches ; ne recouvre rien, disparaît en mode focus [interface] |
| INT-14 | Didacticiel : 38 gestes à faire, en huit chapitres, dans un projet d'exercice à part | Prendre en main sans lire | testé | Chaque geste fait pour de bon, aucune étape ne se valide seule, le halo montre où et la carte ne le couvre pas ; reprise, chapitre au choix, projet refait à neuf sans rien effacer d'autre [didacticiel, noyau, unitaires] |
| INT-15 | Manuel dans l'application (F1), avec recherche et liste de toutes les commandes | Trouver la réponse sans connexion | testé | Commandes, renvois et images cités existent [unitaires] ; recherche, renvoi vers les exercices [didacticiel] |
| INT-16 | Un guillemet ou un « ? » ne finit jamais seul en bout de ligne, à l'écran non plus | Lire un texte français bien composé | testé | Toutes largeurs [interface] |
| INT-17 | Plan du livre : une case par scène du manuscrit, des flèches, un mot sur une flèche si l'on veut, des colonnes au nom libre | Concevoir le roman avant de l'écrire, le voir de bout en bout | testé | Ajouter, nommer, relier, insérer, déplacer, jeter, à la souris et au clavier, tout s'annule ; une scène changée ailleurs a déjà sa place dans le plan [plan] ; flèches jamais confondues ni posées sur une case, sur des centaines de plans tirés au hasard [unitaires] |
| INT-18 | Personnages présents dans chaque case, reconnus dans le texte et le synopsis, corrigés à la main | Savoir qui est où | testé | Cocher, décocher, créer une fiche, suivre un personnage, Échap pour revenir [plan] ; prénom seul reconnu [noyau] |
| INT-19 | Récit : le même plan en une page, scène après scène | Relire l'histoire d'une traite | testé | Écrit le synopsis de la scène, garde le curseur, ajoute la scène suivante [plan] |
| INT-20 | Départ d'un livre vide : un début et une fin | Commencer sans page blanche | testé | Deux scènes reliées, en une seule opération annulable [plan] |

### Robustesse

Ajoutée le 25 décembre 2026 (0.9.0), à la suite de l'audit. Ces lignes ne viennent pas du manuel et ne comptent pas dans les totaux.

| Réf. | Ce qui peut arriver | Ce que fait Catulla | Statut | Preuve |
|---|---|---|---|---|
| SUR-01 | Une commande échoue sans l'avoir prévu | Le projet reste ouvert, l'enregistrement continue, le journal local note l'endroit, jamais le texte | testé | [incidents] |
| SUR-02 | Le moteur d'affichage s'arrête | La fenêtre est relancée, le projet rouvert, et c'est dit | testé | [incidents] |
| SUR-03 | `projet.json` illisible, ou un dossier principal absent du classeur | Repris de sa copie de secours, ou reconstruit avec tous les documents | testé | [noyau] |
| SUR-04 | Un document contient ce que cette version ne connaît pas | Il s'ouvre avec tout son texte ; l'original est gardé avant la première écriture | testé | [incidents] |
| SUR-05 | Un document ne peut pas être écrit | Les autres le sont, et l'échec se voit jusqu'à réussite | testé | [incidents] |
| SUR-06 | Un fichier importé ou un projet est abîmé ou piégé | Refus clair ou reprise partielle : des milliers de fichiers déformés au hasard, aucun plantage | testé | [noyau] |
| SUR-07 | Un projet reçu désigne des fichiers hors de son dossier | Refusé ; un programme ou un script n'est jamais lancé | testé | [noyau, incidents] |
| SUR-08 | Une archive démesurée, une restauration interrompue | Arrêt avant de remplir le disque ; rien à moitié restauré | testé | [noyau] |
| SUR-09 | La page tente d'aller ailleurs, un fichier est lâché sur la fenêtre | Aucune autre adresse que la nôtre ; on explique comment ajouter le fichier | testé | [incidents] |
| SUR-10 | Un document disparaît pendant qu'on le lit | Rien d'affiché, aucun faux message d'erreur | testé | [incidents] |
| SUR-11 | Des centaines de gestes au hasard : taper, couper, scinder, fusionner, déplacer, jeter, annuler, rétablir | Après chaque geste, tous les mots sont relus sur le disque : aucun ne manque, l'écran dit la même chose | testé | [singe.js] |
| SUR-12 | Le disque du projet est débranché, ou son dossier devient protégé, pendant la frappe | C'est dit, rien n'est créé à sa place, tout s'enregistre seul au retour | testé | [pannes.sh] |
| SUR-13 | On ferme alors que rien ne peut être enregistré | Le texte non enregistré est d'abord gardé en clair hors du projet, et l'on peut encore renoncer | testé | [pannes.sh] |
| SUR-14 | Une longue séance : plus de mille documents ouverts de suite | La frappe ne ralentit pas, la mémoire se stabilise | testé | [endurance.sh] |
| SUR-15 | On annule une opération après avoir écrit depuis | Texte gardé en version ; titre, statut, champs, notes et synopsis changés depuis laissés tels quels ; un document qui a des versions n'est jamais effacé par une annulation | testé | [noyau, singe.js] |
| SUR-16 | Un roman entier, du projet neuf au livre | 94 000 mots écrits, remaniés, coupés par un arrêt brutal, sauvegardés, rendus, compilés en sept formats : chaque paragraphe y est, dans l'ordre | testé | [roman.sh] |
| SUR-17 | Aucun réglage retenu ne laisse une fenêtre vide | Lancé avec deux volets retenus, des réglages abîmés ou anciens : l'accueil s'affiche ; un départ manqué recommence une fois, panneaux remis à leur place, et le dit | testé | [depart.sh, unitaires] |
| SUR-18 | On tape pendant une scission, une création, un remplacement partout | Lettres, accents, retours, effacements et collages attendent, puis s'écrivent là où l'opération a mené | testé | [attente] |
| SUR-19 | Un autre programme change un fichier du projet ouvert | Son texte est repris, celui d'ici gardé en version ; un texte pas encore enregistré n'est pas remplacé ; un fichier devenu illisible est mis de côté | testé | [noyau, refus.sh] |
| SUR-20 | L'enregistrement échoue juste avant une compilation, une opération, une sauvegarde | Rien n'est fait à partir d'un texte périmé, et c'est dit ; la sauvegarde se fait et dit ce qui lui manque | testé | [refus.sh] |
| SUR-22 | Le plan enregistré est abîmé, ou le livre a changé sans lui | Toutes les scènes s'y trouvent, dans l'ordre ; ce qui n'a pas de sens est laissé de côté, rien n'est exécuté | testé | Treize plans abîmés, 172 commandes lancées depuis le plan [plan-dur], gestes au hasard [singe.js] |
| SUR-23 | On clique, ou la fenêtre change de taille, pendant que l'aperçu du livre se refait | Le dernier livre se montre toujours, là où l'on a demandé d'aller | testé | Trente rendus dérangés à des moments différents [compiler] |
| SUR-24 | Le classeur est changé par un autre programme ou un autre ordinateur, projet ouvert | La question est posée ; celui qui n'est pas gardé va dans « conflits » | testé | [refus, noyau] |
| SUR-25 | Projet piégé : raccourci vers un autre dossier, racines en double, numéro de format absurde | Rien n'est lu ni écrit hors du projet ; un projet incohérent est refusé, sans y toucher | testé | [noyau : `pieges`] |
| SUR-26 | Une image lente à préparer, et l'on quitte son texte | Elle va là où elle a été posée, et c'est dit ; elle s'annule | testé | [images] |
| SUR-27 | Une page de l'aperçu ne se dessine pas | Elle se redessine quand on y revient | testé | [compiler] |
| SUR-28 | Une sauvegarde abîmée sur le disque | Elle ne compte plus comme copie et ne part pas sur l'autre disque | testé | [noyau : `pieges`] |
| SUR-21 | Une sauvegarde est refusée parce que le projet bougeait | Aucune ancienne archive n'est effacée | testé | [noyau] |

## Couverture du manuel

Les 630 titres de section numérotés du manuel ont été extraits et rapprochés des lignes ci-dessus par un script. Le rapprochement se fait par section ou par section parente : il montre qu'aucun sujet n'est oublié, pas que chaque option de détail a sa ligne. L'annexe des menus et les passages sur scission, fusion et texte continu ont été lus en entier ; les chapitres de compilation, en partie ; les autres chapitres, par leur plan. Chaque chapitre sera relu au début de la phase qui le concerne.

Sections sans ligne, car elles ne décrivent pas de fonction :

- 2 (conventions du manuel), 3.3 et 3.4 (installation d'outils, actualités de l'éditeur), 4.1.2 (concepts), 21.1 (présentation de Markdown) ;
- 17.4.3 (conseils d'usage des styles avec du balisage) ;
- 23.2.7 et annexe E (reprise d'anciens réglages, nouveautés depuis la version 2) ;
- A.10 (menu Fenêtre : dispositions et thèmes ont leur ligne, le reste revient au bureau Linux) ; D.1 (format par défaut).
