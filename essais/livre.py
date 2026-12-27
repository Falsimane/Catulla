#!/usr/bin/env python3
"""Projet d'essai de la compilation : les cas difficiles réunis. usage : livre.py DOSSIER ; écrit Livre.catulla et demande.json"""
import re, json, os, struct, sys, uuid, zlib
D = sys.argv[1]; P = f'{D}/Livre.catulla'; os.makedirs(f'{P}/documents'); os.makedirs(f'{P}/medias'); T = 1766600000000; N = 0
def ident():
    global N; N += 1; return str(uuid.UUID(int=(0xCA7 << 100) + N, version=4))
def t(x, *m): return {'type': 'text', 'text': x, 'marks': [y if isinstance(y, dict) else {'type': y} for y in m]}
def p(*c, style='corps'): return {'type': 'paragraphe', 'attrs': {'style': style}, 'content': [t(x) if isinstance(x, str) else x for x in c if x]}
def note(*c): return {'type': 'note', 'content': [t(x) if isinstance(x, str) else x for x in c]}
SEP = {'type': 'separateur'}; SAUT = {'type': 'saut_ligne'}; docs = {}
def d(titre, contenu=(), genre='texte', enfants=(), **k):
    i = ident(); docs[i] = {'version': 1, 'id': i, 'genre': genre, 'titre': titre, 'synopsis': '', 'notes': [], 'statut': None, 'etiquette': None, 'motsCles': [], 'typeSection': None, 'objectif': None, 'inclureCompilation': True, 'cree': T, 'modifie': T, 'contenu': list(contenu), **k}
    return {'id': i, 'enfants': list(enfants)}
LONG = 'La pluie tombait depuis le matin sur les toits de zinc, et personne, dans la petite salle, ne songeait à partir. '
def long(n, mot): return [p(f'{mot} {i + 1}. ' + LONG * 4) for i in range(n)]
dedicace = d('Dédicace', [p('À ceux qui lisent jusqu’au bout.', style='centre')]); droits = d('Droits', [p('© {annee} {auteur}. ISBN {isbn}.')])
lim = d('Pages liminaires', genre='dossier', enfants=[droits, dedicace]); lim2 = d('Liminaires numériques', genre='dossier', enfants=[d('Avis', [p('Édition numérique de {titre}.')])])
fin = d('Pages finales', genre='dossier', enfants=[d('Remerciements', [p('Remerciements', style='titre'), p('Merci à tous.')])])
quai = d('Le quai', [p('« Vous êtes en retard\u00a0», dit-', t('elle', 'italique'), t(' sans ', 'italique', 'gras'), 'lever les yeux\u202f; puis rien', note('Une note avec de l’', t('italique', 'italique'), ' & un <chevron>.'), '.'),
    p('Il lut ', t('Hamlet', 'souligne'), ', ', t('barré', 'barre'), ', H', t('2', 'indice'), 'O, le XIX', t('e', 'exposant'), ' siècle, ', t('les Petites Capitales', 'capitales'), ' et ', t('#set {x} \\ "y"', 'code'), '.'),
    p('Un ', t('lien', {'type': 'lien', 'attrs': {'href': 'https://exemple.fr/?a=1&b=2'}}), ' et ', t('to be or not to be', {'type': 'langue', 'attrs': {'code': 'en'}}), '.'), SEP,
    p('Après la coupure, le train entra', note('Seconde note.'), ' en gare.'), p(), p('Après un blanc.'), p('Une citation courte.', style='citation'), p('Sa suite.', style='citation'), p('Vers un,', SAUT, 'vers deux.', style='vers'), p('Reprise du récit.'), p('Ma chère enfant, ', t('reviens', {'type': 'caractere', 'attrs': {'id': 's-pensee'}}, {'type': 'commentaire', 'attrs': {'id': 'k1', 'texte': 'Vérifier ce <prénom>.', 'date': T}}), ' vite.', style='s-lettre')], synopsis='Elle attend. Il arrive trop tard.', statut='st-1', motsCles=['mc-1'])
attente = d('L’attente', [p('{inconnue} *astérisques* _et_ [crochets] # dièse @arobase $dollar$ <balise>.')] + long(12, 'Attente'), synopsis='Rien ne se passe, et tout change.', notes=[p('Note de travail, à ne pas imprimer.')])
exclu = d('Fragment écarté', [p('TEXTE EXCLU')], inclureCompilation=False)
train = d('Compartiment', [p(), SEP, p('Le compartiment était vide.'), *long(8, 'Wagon'), SEP, p(), p()], synopsis='Seul dans le train.'); image = d('Carte', genre='media', fichier={'nom': 'carte.png', 'ext': 'png'})
nuit = d('Nuit', long(3, 'Nuit')); arrivee = d('Arrivée', long(2, 'Arrivée') + [p('Titre interne', style='titre'), p('Fin du récit.')])
partie1 = d('La gare', genre='dossier', synopsis='Première époque.', enfants=[d('Départ', genre='dossier', synopsis='Le départ manqué.', enfants=[quai, attente, exclu]), d('Le train', genre='dossier', enfants=[train, image])])
partie2 = d('Le retour', genre='dossier', enfants=[d('La nuit', genre='dossier', enfants=[nuit, arrivee])])
prologue = d('Prologue', [p('Tout commence ici.')], typeSection='chapitre-nu'); couv = d('Couverture', genre='media', fichier={'nom': 'couverture.png', 'ext': 'png'})
racines = [d('Manuscrit', genre='dossier', enfants=[prologue, partie1, d('Acte II', genre='separateur'), partie2]), d('Recherche', genre='dossier', enfants=[lim, lim2, fin, couv]), d('Modèles', genre='dossier'), d('Corbeille', genre='dossier')]
def png(l, h, c):
    def b(k, o): return struct.pack('>I', len(o)) + k + o + struct.pack('>I', zlib.crc32(k + o))
    return b'\x89PNG\r\n\x1a\n' + b(b'IHDR', struct.pack('>IIBBBBB', l, h, 8, 2, 0, 0, 0)) + b(b'IDAT', zlib.compress((b'\0' + bytes(c) * l) * h)) + b(b'IEND', b'')
for i in (image, couv): open(f'{P}/medias/{i["id"]}.png', 'wb').write(png(600, 900, (40, 70, 110)))
types = [('partie', 'Partie'), ('chapitre', 'Chapitre'), ('chapitre-nu', 'Chapitre non numéroté'), ('scene', 'Scène'), ('liminaire', 'Page liminaire')]
F = int(re.search(r'pub const FORMAT: u32 = (\d+)', open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'coeur/src/modele.rs')).read())[1])  # format de projet : celui du noyau
for i, x in docs.items(): json.dump({**x, 'version': F}, open(f'{P}/documents/{i}.json', 'w'), ensure_ascii=False)
json.dump({'format': F, 'id': ident(), 'titre': 'Les Heures & les Jours', 'auteur': 'Ada Exemple', 'racines': dict(zip(['manuscrit', 'recherche', 'modeles', 'corbeille'], [r['id'] for r in racines])), 'arbre': racines, 'cree': T,
    'reglages': {'styles': [{'id': 's-lettre', 'nom': 'Lettre', 'base': 'citation', 'allure': {'gauche': 6, 'gras': True}}, {'id': 's-pensee', 'nom': 'Pensée', 'caractere': True, 'allure': {'capitales': True}}], 'statuts': [{'id': 'st-1', 'nom': 'Premier jet'}], 'etiquettes': [], 'motsCles': [{'id': 'mc-1', 'nom': 'gare'}], 'typesSection': [{'id': a, 'nom': b} for a, b in types]}}, open(f'{P}/projet.json', 'w'), ensure_ascii=False)
json.dump({'contenu': {'quoi': 'manuscrit'}, 'liminaires': lim['id'], 'finales': fin['id'], 'couverture': couv['id'], 'livre': {'sousTitre': 'Roman', 'serie': 'Les Gares & les Trains', 'tome': 2, 'titreCourt': 'Les Heures', 'auteur': 'Ada Exemple', 'editeur': 'Éditions d’Essai', 'isbn': '978-2-07-036822-8', 'langue': 'fr', 'description': 'Un roman d’essai <court>.', 'sujets': 'roman, train', 'droits': '© Ada Exemple', 'date': '2026', 'coordonnees': '1 rue des Essais\n75000 Paris'}}, open(f'{D}/demande.json', 'w'), ensure_ascii=False)
json.dump({'lim': lim['id'], 'lim2': lim2['id'], 'fin': fin['id'], 'partie1': partie1['id'], 'partie2': partie2['id'], 'quai': quai['id'], 'nuit': nuit['id'], 'depart': partie1['enfants'][0]['id']}, open(f'{D}/ids.json', 'w'))
