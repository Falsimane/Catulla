#!/usr/bin/env python3
"""Planches « Finitions du livre » : une image dans le texte, des lignes face à face, une série (page « Finitions, à valider »).
usage : finitions.py CANEVAS.json   (l'index lu en ligne)   ou   --apercu DOSSIER"""
import json, pathlib, sys
import generer as G
import v080 as V
import compiler as K
from generer import F, N, TX, UI, ic, bouton, rond, feuille, racine, par, PLUIE, HANGAR
from v080 import c
from compiler import LIVRE, PC, FLEURON, SUITE, APRES, tete, rang, val, oui, pas, groupe, graisse, place, champ, filet, sous, note, puces, alineas, ecran, pied_page

PAGE = 'finitions'
TAILLES = [(x, x) for x in ('Petite', 'Moyenne', 'Grande', 'Pleine page')]
VERT = '#1F5E4E'                     # dans la page du livre, toujours blanche : la couleur du choix ne suit pas le thème


# ——— Les images du livre ———
def au_clair(f):
    """Une image est la même dans les deux thèmes."""
    t = G.C; G.C = G.CLAIR
    try: return f()
    finally: G.C = t


def plan_du_port():
    """La petite carte, large : celle que l'on glisse dans une scène."""
    x = au_clair(lambda: V.carte()); double = 'M150 44h18v14h-18z'; assert double in x
    return x.replace(double, '')


def grande_carte():
    """La carte en hauteur, au trait : elle s'imprime en noir."""
    cote = 'M6 104C40 92 62 112 88 128C116 145 120 172 150 178L196 178L196 212L150 212L150 230L206 230C228 236 226 262 214 284C200 310 236 330 250 352C262 372 268 392 264 414'
    eau = ''.join(f'<path d="{cote}" transform="translate({-d} {d * 1.1:g})" fill="none" stroke="#161616" stroke-width=".7" opacity="{o}"></path>' for d, o in ((5, .6), (11, .42), (18, .28), (26, .16)))
    maisons = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#161616" transform="rotate({r} {x} {y})"></rect>' for x, y, w, h, r in ((178, 84, 9, 6, 8), (191, 80, 7, 7, 0), (203, 85, 10, 6, -6), (184, 98, 7, 6, 0), (218, 78, 8, 6, 12), (221, 94, 9, 6, 0), (205, 100, 7, 5, 4), (236, 88, 7, 6, -10), (166, 96, 6, 6, 0)))
    pins = ''.join(f'<path d="M{x} {y}l4-9 4 9z" fill="none" stroke="#161616" stroke-width=".8"></path>' for x, y in ((62, 74), (74, 80), (52, 84), (262, 238), (272, 246), (257, 252), (262, 292), (270, 300), (110, 40), (120, 46), (98, 47)))
    mot = lambda x, y, s, t=10.5, a='start', plus='': f'<text x="{x}" y="{y}" font-family="EB Garamond, Garamond, serif" font-size="{t}" font-style="italic" text-anchor="{a}" fill="#161616" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round" paint-order="stroke" {plus}>{s}</text>'
    rose = '<g transform="translate(52 316)" stroke="#161616" fill="none"><circle r="17" stroke-width=".8"></circle><path d="M0-24L3.500 0 0 24-3.500 0z" fill="#161616" stroke-width=".5"></path><path d="M-22 0h44" stroke-width=".8"></path></g>' + mot(52, 288, 'N', 11, 'middle', 'font-weight="700"')
    return f'''<svg role="img" aria-label="Carte du port, dessinée à la plume" viewBox="0 0 290 420" style="display: block; width: 100%; background: #FFFFFF"><defs><clipPath id="cadre"><rect x="6" y="6" width="278" height="408"></rect></clipPath></defs>
<g clip-path="url(#cadre)">{eau}<path d="{cote}L290 420L290 0L0 0L0 104z" fill="#FFFFFF" stroke="none"></path><path d="{cote}" fill="none" stroke="#161616" stroke-width="1.6"></path>
<path d="M210 106C222 132 214 150 214 182M180 88C140 58 84 66 0 34M244 92C262 92 276 84 290 80" fill="none" stroke="#161616" stroke-width="2.600"></path><path d="M210 106C222 132 214 150 214 182M180 88C140 58 84 66 0 34M244 92C262 92 276 84 290 80" fill="none" stroke="#FFFFFF" stroke-width="1.300"></path>
{maisons}<path d="M211 72h8v-9l-4-6-4 6zM215 57v-6M212.500 53h5" fill="#FFFFFF" stroke="#161616" stroke-width="1"></path>{pins}
<rect x="206" y="186" width="20" height="11" fill="#161616"></rect><rect x="121" y="138" width="9" height="8" fill="#FFFFFF" stroke="#161616" stroke-width="1.200"></rect>
<path d="M180 229v-17M175 229h10M180 212l-13 5M180 212l7 3" fill="none" stroke="#161616" stroke-width="1.400"></path>
<path d="M160 188h13l-2 4h-9zM166 188v-8M176 201h13l-2 4h-9zM182 201v-7" fill="#161616" stroke="#161616" stroke-width=".6"></path></g>
{mot(231, 195, 'Le hangar')}{mot(136, 146, 'La douane')}{mot(146, 247, 'La grue', a='end')}{mot(228, 66, 'Le bourg')}{mot(72, 214, 'La rade', 15, 'middle', 'letter-spacing="2.500"')}{rose}
<g transform="translate(20 362)"><rect width="150" height="40" fill="#FFFFFF" stroke="#161616" stroke-width=".9"></rect><rect x="2.500" y="2.500" width="145" height="35" fill="none" stroke="#161616" stroke-width=".4"></rect></g><text x="95" y="380" font-family="EB Garamond, Garamond, serif" font-size="13" letter-spacing="2.400" text-anchor="middle" fill="#161616">LE PORT</text>{mot(95, 394, 'relevé à la plume, 1961', 9.5, 'middle')}
<rect x="1.500" y="1.500" width="287" height="417" fill="none" stroke="#161616" stroke-width="1.600"></rect><rect x="6" y="6" width="278" height="408" fill="none" stroke="#161616" stroke-width=".6"></rect></svg>'''


def lettre_():
    l = ''.join(f'<path d="M34 {y}c8-5 12 4 20 0s14-4 22 0 16 3 24-1 14 5 {w} 1" fill="none" stroke="#3B4A6B" stroke-width="1.500" stroke-linecap="round"></path>' for y, w in ((44, 42), (56, 48), (68, 30), (80, 46), (92, 38), (104, 20)))
    return f'<svg role="img" aria-label="La lettre du notaire" viewBox="0 0 184 122" preserveAspectRatio="xMidYMid slice" style="display: block; width: 100%; height: 100%"><rect width="184" height="122" fill="#CFC6B4"></rect><path d="M18 14h148v108H18z" fill="#F6F0E2"></path><path d="M18 62h148" stroke="#DDD3BE" stroke-width="1"></path><path d="M34 30c6-5 10 3 18 0s10-2 14 0" fill="none" stroke="#3B4A6B" stroke-width="1.700" stroke-linecap="round"></path>{l}</svg>'


def cle_(): return '<svg role="img" aria-label="La clé" viewBox="0 0 184 122" preserveAspectRatio="xMidYMid slice" style="display: block; width: 100%; height: 100%"><rect width="184" height="122" fill="#39494A"></rect><g transform="rotate(-18 92 61)"><path d="M58 40a21 21 0 1 0 0 42 21 21 0 0 0 19-13h48v12h9V69h6v9h9V54H77A21 21 0 0 0 58 40zm0 13a8 8 0 1 1 0 16 8 8 0 0 1 0-16z" fill="#C9B68A" fill-rule="evenodd"></path></g></svg>'


# ——— La fenêtre d'écriture, telle qu'elle est aujourd'hui ———
def bandeau():
    b = V.bandeau(False); vieux = rond('classeur', 'Masquer le classeur'); assert vieux in b and f'{ic("ecrire", 16)}Écrire' in b
    b = b.replace(vieux, bouton(f'{ic("classeur", 17)}Classeur{ic("bas", 13)}', f'height: 34px; display: flex; align-items: center; gap: 7px; padding: 0 9px; border-radius: 8px; font-size: 13.500px; color: {c("doux")}', nom=f'Espace{N}: Classeur', classe='s'))
    return b.replace(f'{ic("ecrire", 16)}Écrire', 'Disposition')


def ecrire(texte, dessus=''):
    f = G.feuille(G.tete_feuille(['Première partie', 'Le port', 'Le hangar'], 'Texte').replace('>Plan<', '>Liste<').replace('Plan</', 'Liste</') + texte)
    return racine(f'{bandeau()}<div class="corps" style="flex: 1; min-height: 0; display: flex; padding-right: 14px">{G.classeur("Le hangar", "Le hangar")}{f}</div>{G.pied()}{dessus}')


def colonne(dedans): return f'<div style="flex: 1; min-height: 0; overflow: hidden; display: flex; justify-content: center"><div style="width: 640px; padding-top: 40px; font-family: {TX}; font-size: 18px; line-height: 1.7">{dedans}</div></div>'


def barre_image(taille='Moyenne'):
    """Ce qui paraît au-dessus d'une image choisie. Tout y tient ; rien de plus ailleurs."""
    s = f'<span style="width: 1px; height: 20px; background: {c("trait")}; margin: 0 5px"></span>'
    b = lambda x: bouton(x, 'height: 30px; display: flex; align-items: center; padding: 0 9px; border-radius: 7px; font-size: 13px', classe='s')
    return f'<div role="toolbar" aria-label="Image" style="position: absolute; left: 50%; bottom: calc(100% + 12px); transform: translateX(-50%); display: flex; align-items: center; padding: 4px; border-radius: 11px; background: {c("flottant")}; border: 1px solid {c("trait")}; box-shadow: 0 5px 14px -3px rgba(10,25,20,{".45" if c("nom") else ".20"}); font-family: {UI}; line-height: 1.4; white-space: nowrap; z-index: 2">{groupe("Taille", TAILLES, taille)}{s}{b("Description…")}{b("Remplacer…")}{rond("corbeille", "Retirer l’image", t=30, i=16)}</div>'


# ——— Planches ———
def texte():
    """L'image est à sa place dans la scène ; sa légende s'écrit dessous."""
    im = f'''<figure style="position: relative; width: 400px; margin: 74px auto 24px">{barre_image()}<div style="border-radius: 3px; outline: 2px solid {c("accent")}; outline-offset: 4px">{plan_du_port()}</div>
<figcaption style="padding-top: 13px; text-align: center; font-size: 15.500px; font-style: italic; line-height: 1.45; color: {c("doux")}">Le port, tel que le notaire l’avait dessiné.</figcaption></figure>'''
    return ecrire(colonne(par(HANGAR[0] + HANGAR[1], True) + par('Elle déplia le papier du notaire sur le bois neuf. Il avait tracé le quai, la grue et le hangar, d’une main qui ne tremblait pas.') + im + ''.join(par(x) for x in HANGAR[2:])))


def choisir():
    """Les images du projet d'abord ; celles de l'ordinateur à côté."""
    images = [('Carte du port', f'<div style="height: 100%; display: flex; align-items: center; background: #EFE9DC">{plan_du_port()}</div>'), ('La lettre du notaire', lettre_()), ('La clé', cle_())] + [(n, f'<div style="height: 100%; display: flex; justify-content: center; background: {f}">{V.portrait(k, 122, 0)}</div>') for n, k, f in (('Marthe', 'marthe', '#C9D6CF'), ('Paul', 'paul', '#B9C8D6'), ('La tante', 'tante', '#DCCDB8'))]
    def tuile(n, x):
        a = n == 'Carte du port'
        cadre = f'box-sizing: border-box; width: 100%; height: 126px; border-radius: 9px; overflow: hidden; border: 2px solid {c("accent") if a else "transparent"}; padding: {2 if a else 0}px'
        return f'<div style="display: flex; flex-direction: column; gap: 5px">{bouton(f"<span style={chr(34)}display: block; width: 100%; height: 100%; border-radius: 6px; overflow: hidden{chr(34)}>{x}</span>", cadre, nom=n, plus=f" aria-pressed={chr(34)}{str(a).lower()}{chr(34)}")}<span style="padding-left: 4px; font-size: 13px; {"font-weight: 650; color: " + c("accent") if a else ""}">{n}</span></div>'
    b = lambda x, s, cl='s': bouton(x, f'height: 38px; box-sizing: border-box; display: flex; align-items: center; gap: 8px; padding: 0 15px; border-radius: 9px; font-size: 13.500px; font-weight: 600; {s}', classe=cl)
    boite = f'''<div style="position: absolute; inset: 0; background: {c("voile")}; display: flex; align-items: center; justify-content: center"><div role="dialog" aria-label="Insérer une image" style="{V.flot("width: 640px; padding: 22px 24px 18px")}">
<div style="display: flex; align-items: center; justify-content: space-between"><h2 style="margin: 0; font-size: 18px; font-weight: 700">Insérer une image</h2>{rond("fermer", "Fermer", t=32, i=17)}</div>
<div style="padding: 14px 0 10px; font-size: 13px; font-weight: 650; color: {c("doux")}">Images du projet</div>
<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px">{"".join(tuile(*x) for x in images)}</div>
<div style="display: flex; align-items: center; gap: 8px; padding-top: 20px">{b(ic("importer", 17) + "Depuis l’ordinateur…", f"border: 1px solid {c(chr(102) + 'ort')}")}<span style="flex: 1"></span>{b("Annuler", "")}{b("Insérer", f"background: {c(chr(97) + 'ccent')}; color: {c(chr(115) + 'ur')}", "")}</div></div></div>'''
    return ecrire(colonne(par(HANGAR[0] + HANGAR[1], True) + par('Elle déplia le papier du notaire sur le bois neuf. Il avait tracé le quai, la grue et le hangar, d’une main qui ne tremblait pas.') + ''.join(par(x) for x in HANGAR[2:])), boite)


def prise(x, nom, ecart=5):
    """Une pièce choisie dans la page du livre ; son nom est posé sur le trait."""
    return f'<div style="position: relative; outline: 2px solid {VERT}; outline-offset: {ecart}px; border-radius: 2px">{x}<span style="position: absolute; left: -{ecart + 2}px; bottom: calc(100% + {ecart}px); padding: 2px 9px; border-radius: 6px 6px 0 0; background: {VERT}; color: #FFFFFF; font: 600 12px/1.5 {UI}">{nom}</span></div>'


def reglages_image(taille, imprime=False):
    """Une image, puis toutes les images : la même page pour le livre numérique et pour le PDF."""
    fin = f'<div style="display: flex; align-items: center; gap: 7px; padding: 7px 10px 2px; font-size: 12.500px; color: {c("doux")}">{ic("coche", 15, c("accent"))}Assez fine pour être imprimée à cette taille</div>' if imprime else ''
    return tete('Image') + sous('Cette image') + f'<div style="padding: 3px 0 2px 7px">{groupe("Taille", TAILLES, taille)}</div>{fin}' + filet() + sous('Toutes les images') + \
        (oui('Imprimer en noir et gris') if imprime else '') + oui('Filet autour', False) + rang('Espace autour', pas('Espace autour', '1', f'{N}ligne')) + filet() + \
        sous('Légendes') + oui('Montrer les légendes') + rang('Taille', pas('Taille', '90', f'{N}%')) + rang('Gras, italique', graisse(False, True)) + rang('Place', place())


def numerique():
    """Un clic sur l'image du livre ouvre ses réglages, comme pour tout le reste."""
    im = f'<div style="width: 236px; margin: 37px auto 0">{prise(plan_du_port(), "Image")}</div><div style="text-align: center; font-size: .9em; font-style: italic; padding: 11px 0 17px">Le port, tel que le notaire l’avait dessiné.</div>'
    g = K.feuille(alineas(SUITE + APRES[:1]) + im + alineas(['Elle replia le papier. Il manquait quelque chose, à l’endroit de la neuvième borne.']) + alineas(HANGAR[2:3] + PLUIE[1:2]))
    d = K.feuille(alineas(HANGAR[3:] + APRES[1:2] + SUITE[:1]) + f'<div style="text-align: center; padding: 1.1em 0">{FLEURON("5.6em")}</div>' + alineas(PLUIE[:1] + PLUIE[2:] + APRES[:1], True), cl='p2')
    return ecran('Livre numérique', g + d, reglages_image('Moyenne'), bas=pied_page('Le port'), courant='Le hangar')


def pleine():
    """Une carte en face du premier chapitre : le cas le plus courant dans un roman."""
    k = dict(w=372, h=545, corps=12.7, il=1.38, rond_=1)
    g = K.feuille(f'<div style="width: 296px">{prise(grande_carte(), "Image, pleine page")}</div>', **dict(k, bord='52px 0 0 38px'))
    d = K.feuille(K.ouverture('Ornement') + alineas(PLUIE + SUITE[:1], True, True) + '<div style="position: absolute; left: 0; right: 0; bottom: 22px; text-align: center; font-size: 11.500px">9</div>', cl='p2', **dict(k, bord='40px 42px 0 50px'))
    return ecran('PDF', g + d, reglages_image('Pleine page', True), 'Livre imprimé', bas=pied_page('Pages 8 et 9 sur 268', False), courant='Le port')


def lignes():
    """Les lignes de deux pages voisines tombent en face, même après un ornement."""
    L = 18; traits = '<div aria-hidden="true">' + ''.join(f'<span style="position: absolute; left: 0; right: 0; top: {58 + L * i + L - 4}px; border-top: 1px solid {VERT}55"></span>' for i in range(24)) + '</div>'
    k = dict(w=372, h=545, corps=12.7, il=f'{L}px', rond_=1)
    pied = lambda n: f'<div style="position: absolute; left: 0; right: 0; bottom: 20px; text-align: center; font-size: 11.500px">{n}</div>'
    haut = lambda x: f'<div style="position: absolute; left: 44px; right: 44px; top: 24px; text-align: center; font-size: 11px; font-style: italic">{x}</div>'
    orne = f'<div style="height: {2 * L}px; display: flex; align-items: center; justify-content: center">{FLEURON("5em")}</div>'
    g = K.feuille(traits + haut('Marée basse') + f'<div style="position: relative; height: {24 * L}px; overflow: hidden">' + alineas(SUITE) + orne + alineas(APRES + PLUIE[1:2] + [PLUIE[3]] + PLUIE[:1], True) + '</div>' + pied('12'), **dict(k, bord='58px 40px 0 48px'))
    d = K.feuille(traits + haut('Le port') + f'<div style="position: relative; height: {24 * L}px; overflow: hidden">' + alineas([HANGAR[0] + HANGAR[1]] + HANGAR[2:] + SUITE + PLUIE[:2] + APRES[1:2]) + '</div>' + pied('13'), cl='p2', **dict(k, bord='58px 48px 0 40px'))
    p = tete('Page et texte') + puces(('Page', 'Texte'), 'Texte') + rang('Police', val('Police', 'EB Garamond')) + rang('Taille', pas('Taille', '11', f'{N}pt')) + rang('Interligne', pas('Interligne', '1,3')) + rang('Alinéa', pas('Alinéa', '5', f'{N}mm')) + rang('Entre les paragraphes', pas('Entre les paragraphes', '0', f'{N}pt')) + rang('Police des titres', val('Police des titres', 'Comme le texte')) + oui('Justifié') + oui('Couper les mots en fin de ligne') + filet() + \
        f'<div style="margin: 0 0 0 2px; border-radius: 9px; background: {c("teinte")}">{oui("Lignes face à face")}</div>' + note('Les lignes de deux pages voisines tombent en face. Les ornements, les images et les titres occupent pour cela un nombre entier de lignes.')
    return ecran('PDF', g + d, p, 'Livre imprimé', bas=pied_page('Pages 12 et 13 sur 264', False))


def serie():
    """Deux champs de plus, et la page de titre qui les montre."""
    onde = K.ONDE
    couv = f'<div style="position: absolute; inset: 0; background: #23404A; color: #F1E9DA; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 74px 30px 56px; text-align: center; hyphens: none"><div style="font-size: 15px; letter-spacing: .160em">CAMILLE ARNOUX</div><div><div style="font-size: 50px; line-height: 1.050">Marée<br>basse</div><div style="padding-top: 24px; color: #D9A47B">{onde}</div></div><div style="font-size: 14px; font-style: italic">Les Gens du port, 2</div></div>'
    titre = f'<div style="text-align: center; hyphens: none; padding-top: 40px"><div style="font-size: 1.15em; {PC}">Camille Arnoux</div><div style="font-size: 2.900em; line-height: 1.1; padding-top: 62px">Marée basse</div><div style="display: flex; justify-content: center; padding-top: 46px"><div>{prise("<div style=" + chr(34) + "font-size: 1.250em; font-style: italic; padding: 0 12px; line-height: 1.5" + chr(34) + ">Les Gens du port<br><span style=" + chr(34) + "font-style: normal; font-size: .85em" + chr(34) + ">Tome 2</span></div>", "Série")}</div></div><div style="padding-top: 58px; color: #6A6A6A">{onde}</div></div>'
    ch = lambda n, v, k='': rang(n, champ(n, v, 176))
    p = tete('Titre et auteur') + ch('Titre', 'Marée basse') + ch('Titre court', '') + ch('Sous-titre', '') + ch('Auteur', 'Camille Arnoux') + \
        f'<div style="margin: 6px 0 6px 2px; padding: 3px 0; border-radius: 9px; background: {c("teinte")}">{ch("Série", "Les Gens du port")}{rang("Tome", pas("Tome", "2"))}{oui("Sur la page de titre")}</div>' + note('La liseuse range les tomes ensemble, dans l’ordre.') + \
        ch('Éditeur', '') + ch('ISBN', '') + ch('Langue (fr, en…)', 'fr') + ch('Sujets', 'roman, port') + ch('Droits', '') + ch('Date de parution', '2026') + filet() + rang('Page de titre', val('Page de titre', 'Livre'))
    return ecran('Livre numérique', K.feuille(couv) + K.feuille(titre, cl='p2'), p, bas=pied_page('Couverture et page de titre'))


ECRANS = [('FiniTexte', '1. Une image dans la scène, sa légende dessous', texte), ('FiniChoisir', '2. La choisir : dans le projet ou sur l’ordinateur', choisir), ('FiniNumerique', '3. Livre numérique : un clic sur l’image la règle', numerique),
          ('FiniPleine', '4. PDF : une carte en pleine page', pleine), ('FiniLignes', '5. PDF : les lignes tombent en face', lignes), ('FiniSerie', '6. La série et le tome', serie)]


def tout(index):
    boards, ordre, pages = index['boards'], index['order'], index['pages']; ecrits = []
    if not any(p['id'] == PAGE for p in pages): pages.append({'id': PAGE, 'name': 'Finitions, à valider'})
    for p in pages: p['name'] = {'compiler': 'Compiler, validée'}.get(p['id'], p['name'])
    for j, theme in enumerate((G.CLAIR, G.SOMBRE)):
        G.C = theme; s = theme['nom']
        for i, (n, tt, f) in enumerate(ECRANS):
            fi = f'{n}{s}.dc.html'; (G.SORTIE / fi).write_text(K.garamond(G.page(tt + (', sombre' if s else ''), f())), encoding='utf-8'); ecrits.append(fi)
            boards[fi] = dict(boards.get(fi, {}), x=(i % 3) * 1520, y=(i // 3) * 1020 + j * 2460, w=1440, h=900, title=tt + (' (sombre)' if s else ''), expand='fill', is_interactive=True, page=PAGE)
            if fi not in ordre: ordre.append(fi)
    G.C = G.CLAIR
    index['notes'].setdefault('finitions-clair', dict(x=0, y=-260, text='Finitions du livre : images, lignes, série', kind='title1', maxW=4480, page=PAGE, w=240)); index['notes'].setdefault('finitions-sombre', dict(x=0, y=2200, text='Les mêmes en sombre', kind='title1', maxW=4480, page=PAGE, w=240))
    if 'noteOrder' in index: index['noteOrder'] = [n for n in ('finitions-sombre', 'finitions-clair') if n not in index['noteOrder']] + index['noteOrder']
    index['launch'] = {'view': 'canvas', 'page': PAGE}
    for k in ('boards', 'notes'): index[k] = {n: dict(sorted(v.items())) for n, v in sorted(index[k].items())}
    (G.SORTIE / 'canvas.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'); return ecrits


if __name__ == '__main__':
    if sys.argv[1] == '--apercu': V.ECRANS = ECRANS; V.apercu(sys.argv[2])
    else: print('\n'.join(tout(json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')))))
