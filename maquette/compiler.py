#!/usr/bin/env python3
"""Planches « Compiler » : on clique dans l'aperçu sur ce que l'on veut changer, ses réglages paraissent à droite (page « Compiler, à valider »).
usage : compiler.py CANEVAS.json   (l'index lu en ligne)   ou   --apercu DOSSIER"""
import json, pathlib, sys
import generer as G
import v080 as V
from generer import F, N, UI, ic, bouton, rond, interrupteur, racine, PLUIE, HANGAR
from v080 import c

LIVRE = "'EB Garamond', Garamond, 'Times New Roman', serif"
G.IC.update({'agauche': 'M4 5h12M4 8.330h7M4 11.660h12M4 15h7', 'acentre': 'M4 5h12M6.500 8.330h7M4 11.660h12M6.500 15h7', 'adroite': 'M4 5h12M9 8.330h7M4 11.660h12M9 15h7', 'moins': 'M5.500 10h9', 'retablir': 'M5 8.500h7a3.500 3.500 0 0 1 0 7H8M7.500 5.500L4.500 8.500l3 3', 'crayon': 'M4 16l.8-3.300L13.500 4l2.500 2.500-8.700 8.700zM12 5.500L14.500 8'})


# ——— Pièces de l'interface ———
def val(nom, v, large=''):
    return bouton(f'<span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{v}</span>{ic("bas", 13, c("doux"))}', f'display: flex; align-items: center; justify-content: space-between; gap: 6px; font-weight: 550; font-size: 13.500px; height: 30px; padding: 0 7px; border-radius: 7px; {large}', nom=nom, classe='s')


def rang(n, x, h=37): return f'<div style="min-height: {h}px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 3px 0 10px; font-size: 13.500px"><span>{n}</span>{x}</div>'


def oui(n, o=True): return rang(n, f'<span style="padding-right: 7px; display: flex">{interrupteur(o, n)}</span>')


def pas(nom, v, unite=''):
    b = lambda i, n: bouton(ic(i, 14, c('doux')), 'width: 26px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 6px', nom=n, classe='s')
    return f'<span style="display: flex; align-items: center; height: 30px; box-sizing: border-box; border: 1px solid {c("trait")}; border-radius: 8px; background: {c("feuille")}">{b("moins", nom + " : moins")}<span style="min-width: 46px; text-align: center; font-size: 13.500px; font-weight: 550; font-variant-numeric: tabular-nums">{v}<span style="font-weight: 400; color: {c("doux")}">{unite}</span></span>{b("plus", nom + " : plus")}</span>'


def groupe(nom, l, actif, i=None):
    """Un choix parmi quelques-uns, tous visibles."""
    r = ''
    for n, x in l:
        a = n == actif
        r += bouton(x, f'height: 26px; min-width: 30px; padding: 0 {7 if i else 10}px; display: flex; align-items: center; justify-content: center; border-radius: 6px; font-size: 13px; white-space: nowrap; ' + (f'background: {c("choisi")}; box-shadow: {c("ombre")}; font-weight: 650; color: {c("accent")}' if a else ''), nom=n if i else None, plus=f' aria-pressed="{"true" if a else "false"}"')
    return f'<span role="group" aria-label="{nom}" style="display: flex; gap: 1px; padding: 2px; border-radius: 8px; background: {c("survol")}">{r}</span>'


def place(actif='Centré'): return groupe('Place', [('À gauche', ic('agauche', 16)), ('Centré', ic('acentre', 16)), ('À droite', ic('adroite', 16))], actif, True)
def graisse(g=False, i=False):
    def b(x, n, a, s): return bouton(x, f'width: 30px; height: 28px; display: flex; align-items: center; justify-content: center; border-radius: 7px; font-family: {LIVRE}; font-size: 16px; {s}; ' + (f'background: {c("teinte")}; color: {c("accent")}' if a else ''), nom=n, plus=f' aria-pressed="{"true" if a else "false"}"', classe='' if a else 's')
    return f'<span style="display: flex; gap: 3px; padding-right: 3px">{b("G", "Gras", g, "font-weight: 700")}{b("I", "Italique", i, "font-style: italic")}</span>'


def champ(nom, v, l=150): return f'<input type="text" aria-label="{nom}" value="{v}" style="width: {l}px; box-sizing: border-box; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid {c("trait")}; background: {c("feuille")}; color: {c("encre")}; font: inherit; font-size: 13.500px">'


def filet(): return f'<div style="height: 1px; margin: 7px 10px; background: {c("trait")}"></div>'
def sous(x): return f'<h3 style="margin: 0; padding: 6px 10px 3px; font-size: 12.500px; font-weight: 650; color: {c("doux")}">{x}</h3>'
def note(x): return f'<p style="margin: 0; padding: 3px 10px 5px; font-size: 12.500px; line-height: 1.45; color: {c("doux")}; text-wrap: pretty">{x}</p>'


def puces(l, actif):
    """Les éléments voisins : tout s'atteint aussi au clavier, sans viser dans la page."""
    return f'<div role="group" aria-label="Éléments de la page" style="display: flex; flex-wrap: wrap; gap: 5px; padding: 0 6px 6px">' + ''.join(bouton(n, f'height: 27px; padding: 0 10px; display: flex; align-items: center; border-radius: 14px; font-size: 12.500px; ' + (f'background: {c("teinte")}; color: {c("accent")}; font-weight: 650' if n == actif else f'box-sizing: border-box; border: 1px solid {c("trait")}'), plus=f' aria-pressed="{"true" if n == actif else "false"}"', classe='' if n == actif else 's') for n in l) + '</div>'


SORTIES = ('Word', 'LibreOffice', 'Livre numérique', 'PDF', 'Page web', 'Markdown', 'Texte')
DOCS = [(0, 'Avant la pluie', 'Prologue'), (0, 'Première partie', 'Partie'), (1, 'Le port', 'Chapitre'), (2, 'La pluie', 'Scène'), (2, 'Le hangar', 'Scène'), (2, 'Une visite', 'Scène'), (2, 'Le registre', 'Scène'), (2, 'La grue', 'Scène', False), (1, 'La caisse', 'Chapitre'), (2, 'Le cadenas', 'Scène'), (2, 'La lettre du notaire', 'Lettre'), (1, 'La nuit du 12', 'Chapitre'), (0, 'Deuxième partie', 'Partie'), (1, 'Au large', 'Chapitre'), (1, 'Le retour du ferry', 'Chapitre')]


def ecran(sortie, milieu, panneau, format_='Livre numérique', modifie=True, bas='', dessus='', courant=''):
    def so(n):
        a = n == sortie
        return bouton(n, f'height: 32px; display: flex; align-items: center; padding: 0 12px; border-radius: 7px; font-size: 13.500px; white-space: nowrap; ' + (f'background: {c("choisi")}; box-shadow: {c("ombre")}; font-weight: 650' if a else ''), plus=f' aria-pressed="{"true" if a else "false"}"')
    def doc(prof, n, ty, ok=True):
        la = f'background: {c("choisi")}; box-shadow: {c("ombre")}; border-radius: 8px; ' if n == courant else ''
        return f'<label style="height: 33px; display: flex; align-items: center; gap: 9px; padding: 0 8px 0 {8 + prof * 17}px; font-size: 13.500px; {la}{"font-weight: 650; " if prof == 0 else ""}{"" if ok else "color: " + c("doux") + "; "}"><input type="checkbox" {"checked " if ok else ""}style="width: 16px; height: 16px; margin: 0; flex: none; accent-color: {c("accent")}"><span style="flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{n}</span><span style="font-weight: 400; font-size: 12.500px; color: {c("doux")}; display: flex; align-items: center; gap: 3px">{ty}{ic("bas", 12)}</span></label>'
    fen = ''.join(rond(i, n, t=30, i=16) for i, n in (('reduire', 'Réduire la fenêtre'), ('agrandir', 'Agrandir la fenêtre'), ('fermer', 'Fermer la fenêtre')))
    garde = f'<div style="display: flex; align-items: center; gap: 4px; padding: 0 0 9px 10px; font-size: 12.500px; color: {c("doux")}"><span style="flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{format_}, modifié</span>{bouton("Enregistrer…", f"height: 28px; display: flex; align-items: center; padding: 0 8px; border-radius: 7px; font-size: 12.500px; font-weight: 600; color: {c(chr(97) + "ccent")}", nom="Enregistrer cette présentation sous un nom", classe="s")}{rond("retablir", "Revenir à la présentation d’origine", t=28, i=16)}</div>' if modifie else ''
    verbe = {'PDF': 'Compiler en PDF…'}.get(sortie, 'Compiler en EPUB…')
    return racine(f'''<header style="height: 60px; flex: none; display: flex; align-items: center; gap: 16px; padding: 0 12px">
<div style="flex: 1 1 0; display: flex; align-items: center; gap: 10px">{bouton(f'{ic("gauche", 17)}Marée basse', f'height: 34px; display: flex; align-items: center; gap: 4px; padding: 0 11px 0 6px; border-radius: 8px; font-size: 13.500px; color: {c("doux")}; white-space: nowrap', classe='s')}<h1 style="margin: 0; font-size: 17px; font-weight: 700">Compiler</h1></div>
<div role="group" aria-label="Fichier à produire" style="display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: {c('survol')}">{''.join(so(n) for n in SORTIES)}</div>
<div style="flex: 1 1 0; display: flex; align-items: center; justify-content: flex-end; gap: 4px">{fen}</div></header>
<div style="flex: 1; min-height: 0; display: flex; position: relative">
<section aria-label="Contenu" style="width: 288px; flex: none; box-sizing: border-box; padding: 8px 8px 0 14px; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; align-items: center; justify-content: space-between; padding: 0 0 0 8px"><h2 style="margin: 0; font-size: 14.500px; font-weight: 700">Contenu</h2>{val('Ce qu’il faut compiler', 'Tout le manuscrit')}</div>
<div>{''.join(doc(*x) for x in DOCS)}</div>
<div style="margin-top: auto; padding-bottom: 14px">{rang('Avant le texte', val('Avant le texte', 'Dédicace'))}{rang('Après le texte', val('Après le texte', 'Remerciements'))}</div></section>
<section aria-label="Aperçu" style="flex: 1; min-width: 0; display: flex; flex-direction: column; border-radius: 13px 13px 0 0; background: {'#D8DFDB' if not c('nom') else '#0B0E0D'}; border: 1px solid {c('trait')}; border-bottom: 0"><div style="flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; gap: 18px">{milieu}</div>
<div style="height: 54px; flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 14px; font-size: 13px">{bas}</div></section>
<section aria-label="Présentation" style="width: 338px; flex: none; box-sizing: border-box; padding: 8px 14px 0 12px; display: flex; flex-direction: column; min-height: 0">{panneau}
<div style="margin-top: auto; padding: 8px 0 14px 0">{garde}{bouton(f'{ic("exporter", 18)}{verbe}', f'width: 100%; box-sizing: border-box; height: 44px; display: flex; align-items: center; justify-content: center; gap: 9px; border-radius: 11px; background: {c("accent")}; color: {c("sur")}; font-size: 14.500px; font-weight: 650')}</div></section>
{dessus}</div>''')


def tete(nom, retour=True):
    r = rond('gauche', 'Toute la présentation', t=30) if retour else ''
    return f'<div style="display: flex; align-items: center; gap: 4px; min-height: 34px; padding: 0 0 6px {0 if retour else 10}px">{r}<h2 style="margin: 0; font-size: 14.500px; font-weight: 700">{nom}</h2></div>'


def pied_page(texte, epub=True):
    aide = f'<span style="flex: 1 1 0; color: {c("doux")}">Cliquez sur ce que vous voulez changer.</span>'
    nav = f'<span style="display: flex; align-items: center; gap: 8px">{rond("gauche", "Pages précédentes", t=30)}<span style="font-variant-numeric: tabular-nums; white-space: nowrap">{texte}</span>{rond("droite", "Pages suivantes", t=30)}</span>'
    fin = groupe('Voir comme sur', [('Liseuse', 'Liseuse'), ('Téléphone', 'Téléphone')], 'Liseuse') if epub else ''
    return f'{aide}{nav}<span style="flex: 1 1 0; display: flex; justify-content: flex-end">{fin}</span>'


# ——— Pièces du livre ———
FLEURON = lambda l='5.4em': f'<svg aria-hidden="true" viewBox="0 0 108 24" style="width: {l}; display: inline-block; vertical-align: middle" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"><path d="M54 4c4 4 4 12 0 16c-4-4-4-12 0-16z" fill="currentColor" stroke="none"></path><path d="M46 12C38 3 29 5 28 11c-.500 4 4 5.500 6 3M62 12c8-9 17-7 18-1c.500 4-4 5.500-6 3M46 12c-7 6-22 6-42 0M62 12c7 6 22 6 42 0"></path></svg>'
ONDE = '<svg aria-hidden="true" viewBox="0 0 80 12" style="width: 4em; display: inline-block; vertical-align: middle" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"><path d="M3 6c6-6 12-6 18 0s12 6 18 0 12-6 18 0 12 6 18 0"></path></svg>'
LOSANGE = '<svg aria-hidden="true" viewBox="0 0 90 10" style="width: 4.600em; display: inline-block; vertical-align: middle" fill="none" stroke="currentColor" stroke-width="1"><path d="M2 5h36M52 5h36"></path><path d="M45 .800L49.200 5 45 9.200 40.800 5z" fill="currentColor" stroke="none"></path></svg>'
PC = 'font-variant: small-caps; letter-spacing: .050em'


def marque(x, nom, ligne=True, ecart=5):
    """Ce qui est choisi dans la page : un trait autour, et son nom."""
    return f'<span style="position: relative; display: {"inline-block" if ligne else "block"}; outline: 2px solid #1F5E4E; outline-offset: {ecart}px; border-radius: 2px">{x}<span style="position: absolute; right: calc(100% + {ecart + 7}px); top: 50%; transform: translateY(-50%); padding: 3px 9px; border-radius: 6px; background: #1F5E4E; color: #FFFFFF; font: 600 12px/1.4 {UI}; font-variant: normal; font-style: normal; letter-spacing: 0; white-space: nowrap; text-indent: 0; text-transform: none">{nom}</span></span>'


def ouverture(k, choix=None):
    """Huit ouvertures de chapitre. Tout est en cadratins : la même pièce sert dans la page et dans la vignette."""
    m = lambda x, nom: marque(x, nom) if choix == nom else x
    return {
        'Sobre': f'<div style="text-align: center; padding: 3.600em 0 2.600em; font-weight: 700"><div style="font-size: 1.350em">Chapitre 1<br>Le port</div></div>',
        'Classique': f'<div style="text-align: center; padding: 3.300em 0 2.500em"><div style="font-size: 1.900em; line-height: 1.500">I</div><div style="font-size: 1.300em; {PC}">Le port</div></div>',
        'Grand chiffre': f'<div style="text-align: center; padding: 2.700em 0 2.500em"><div>{m("<span style=" + chr(34) + "font-size: 5em; line-height: .900" + chr(34) + ">1</span>", "Numéro")}</div><div style="font-size: 1.450em; font-style: italic; padding-top: .500em">Le port</div></div>',
        'Filets': f'<div style="text-align: center; padding: 3.200em 0 2.600em"><div style="border-top: 1px solid; border-bottom: 1px solid; padding: 1em 0 1.100em"><div style="font-size: .820em; letter-spacing: .220em; text-indent: .220em">CHAPITRE PREMIER</div><div style="font-size: 1.700em; padding-top: .200em">Le port</div></div></div>',
        'Ornement': f'<div style="text-align: center; padding: 2.700em 0 2.300em"><div>{m(FLEURON(), "Ornement")}</div><div style="font-size: 1.050em; {PC}; padding: 1em 0 .450em">{m("Chapitre un", "Numéro")}</div><div style="font-size: 1.700em">{m("Le port", "Titre")}</div></div>',
        'À gauche': f'<div style="padding: 3.300em 0 2.500em"><div style="font-size: 1.100em; font-weight: 700; color: #6A6A6A">1</div><div style="font-size: 2em; font-weight: 700; line-height: 1.200">Le port</div><div style="width: 2.600em; height: 2px; background: currentColor; margin-top: .900em"></div></div>',
        'Titre bas': f'<div style="text-align: right; padding: 7em 0 2.200em"><div style="font-size: .900em; letter-spacing: .200em">UN</div><div style="font-size: 1.700em; font-style: italic">Le port</div></div>',
        'Chiffre seul': '<div style="text-align: center; padding: 4.400em 0 3em"><div style="font-size: 1.500em">1</div></div>',
    }[k]


OUVERTURES = ('Sobre', 'Classique', 'Grand chiffre', 'Filets', 'Ornement', 'À gauche', 'Titre bas', 'Chiffre seul')
LETTRINE = {'Classique', 'Ornement', 'Grand chiffre'}


def alineas(l, premier=False, lettrine=False):
    r = ''
    for i, x in enumerate(l):
        t = 'text-indent: 1.500em; '
        if i == 0 and premier:
            t = ''
            if lettrine:
                a, b = x[0], x[1:]; n = b.index('depuis'); x = f'<span style="float: left; font-size: 3.300em; line-height: .700; height: .780em; padding: .075em .070em 0 0; box-sizing: border-box">{a}</span><span style="{PC}">{b[:n]}</span>{b[n:]}'
        r += f'<p style="margin: 0; {t}">{x}</p>'
    return r


def feuille(dedans, w=366, h=560, bord='46px 42px 0', corps=13.2, il=1.42, rond_=6, plus='', cl=''):
    return f'<div class="{cl}" lang="fr" style="width: {w}px; height: {h}px; box-sizing: border-box; padding: {bord}; background: #FFFFFF; color: #161616; border-radius: {rond_}px; box-shadow: 0 6px 22px rgba(0,0,0,{".45" if c("nom") else ".14"}); font-family: {LIVRE}; font-size: {corps}px; line-height: {il}; text-align: justify; hyphens: auto; position: relative; flex: none; overflow: hidden; {plus}">{dedans}</div>'


SUITE = ['La lumière venait d’une seule lampe, au bout du quai. Marthe compta les bornes, comme on compte les marches dans le noir, et s’arrêta à la neuvième.', 'La grue ne bougeait pas. Elle passa dessous en baissant la tête.']
APRES = ['Le hangar sentait la pomme et le goudron. Elle attendit que ses yeux s’habituent, une main sur la porte, sans oser l’ouvrir tout à fait.', 'Au fond, sous une bâche, il y avait une caisse. Elle n’était pas grande. On aurait pu la porter à deux, ou la traîner seul, une nuit de vent.', f'—{N}Elle est restée là tout ce temps, dit une voix derrière elle.', 'Marthe ne se retourna pas. Elle connaissait cette voix, elle l’avait entendue la veille, sous l’auvent de la douane.']


def deux(k, choix=None, sep=FLEURON('5.600em')):
    g = feuille(ouverture(k, choix) + alineas(PLUIE, True, k in LETTRINE))
    d = feuille(alineas(SUITE) + f'<div style="text-align: center; padding: 1.100em 0">{sep}</div>' + alineas(APRES, True), cl='p2')
    return g + d


# ——— Planches ———
def arrivee():
    """Tout ce qui se règle, avec sa valeur d'aujourd'hui : une ligne ouvre ses réglages, comme un clic dans la page."""
    def ligne(n, v): return bouton(f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px"><span style="font-size: 13.500px; font-weight: 600">{n}</span><span style="font-size: 12.500px; color: {c("doux")}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{v}</span></span>{ic("droite", 15, c("doux"))}', 'width: 100%; box-sizing: border-box; min-height: 50px; display: flex; align-items: center; gap: 8px; padding: 0 9px 0 10px; border-radius: 9px', classe='s')
    lignes = [('Titre et auteur', 'Marée basse, Camille Arnoux'), ('Ouverture des chapitres', 'Ornement, lettrine'), ('Entre deux scènes', 'Fleuron'), ('Texte', f'EB Garamond, 11{N}pt, justifié'), ('Sortes de texte', 'Partie, chapitre, scène, prologue, lettre'), ('Notes', 'À la fin du livre'), ('Remplacements', 'Aucun'), ('Fichier numérique', 'Couverture, table, police incluse')]
    p = f'<div style="display: flex; align-items: center; justify-content: space-between; min-height: 34px; padding: 0 0 8px 10px"><h2 style="margin: 0; font-size: 14.500px; font-weight: 700">Présentation</h2>{val("Présentation", "Livre numérique")}</div><div>{"".join(ligne(*x) for x in lignes)}</div>'
    return ecran('Livre numérique', deux('Ornement', None, FLEURON('5.600em')), p, bas=pied_page('Le port'))


def ouvertures():
    """Une ouverture toute faite, puis on retouche ce que l'on veut."""
    def tuile(k):
        a = k == 'Ornement'; bord = f'2px solid {c("accent")}' if a else f'1px solid {c("trait")}'
        mini = f'<span aria-hidden="true" style="display: block; height: 102px; overflow: hidden; background: #FFFFFF; color: #161616; border-radius: 6px; padding: 0 14px; font-family: {LIVRE}; font-size: 7.600px; line-height: 1.350; text-align: justify">{ouverture(k)}{alineas(PLUIE[:1], True)}</span>'
        return f'<div style="display: flex; flex-direction: column; gap: 3px">{bouton(mini, f"display: block; width: 100%; box-sizing: border-box; border: {bord}; border-radius: 8px; overflow: hidden", nom=k, plus=f" aria-pressed={chr(34)}{str(a).lower()}{chr(34)}")}<span style="padding-left: 3px; font-size: 12.500px; {"font-weight: 650; color: " + c("accent") if a else "color: " + c("doux")}">{k}</span></div>'
    p = tete('Ouverture des chapitres') + f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 9px 10px; padding: 0 2px 0 6px">{"".join(tuile(k) for k in OUVERTURES)}</div><div style="padding-top: 8px">{rang("Première lettre", groupe("Première lettre", [("Simple", "Simple"), ("Lettrine", "Lettrine")], "Lettrine"))}</div>'
    return ecran('Livre numérique', deux('Ornement'), p, bas=pied_page('Le port'))


def element():
    """Un clic sur « Chapitre un » : ses réglages, et rien d'autre."""
    p = tete('Numéro du chapitre') + puces(('Ornement', 'Numéro', 'Titre', 'Début du texte', 'Espaces'), 'Numéro') + \
        rang('Compte', val('Compte', 'Un, deux, trois')) + rang('Mot devant', champ('Mot devant', 'Chapitre')) + rang('Placé', val('Placé', 'Au-dessus du titre')) + filet() + \
        rang('Police', val('Police', 'EB Garamond')) + rang('Taille', pas('Taille', '14', f'{N}pt')) + rang('Gras, italique', graisse()) + rang('Lettres', val('Lettres', 'Petites capitales')) + rang('Écart des lettres', pas('Écart des lettres', '5', f'{N}%')) + rang('Place', place()) + rang('Couleur', val('Couleur', '<span style="display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: #161616; box-shadow: 0 0 0 1px ' + c('fort') + '; margin-right: 7px"></span>Noir')) + rang('Espace dessous', pas('Espace dessous', '3', f'{N}pt')) + filet() + oui('Recommencer à chaque partie', False)
    return ecran('Livre numérique', deux('Ornement', 'Numéro'), p, bas=pied_page('Le port'))


def separateur():
    """Entre deux scènes : un signe, un ornement ou une image."""
    signes = [('Blanc', ''), ('Astérisque', '*'), ('Trois astérisques', '* * *'), ('Astérisme', '⁂'), ('Fleuron', FLEURON('4.400em')), ('Losange', LOSANGE), ('Vague', ONDE), ('Image…', ic('image', 20))]
    t = ''.join(f'<div style="display: flex; flex-direction: column; gap: 3px">{bouton(x or "&nbsp;", f"width: 100%; box-sizing: border-box; height: 46px; display: flex; align-items: center; justify-content: center; border: " + ("2px solid " + c("accent") if n == "Fleuron" else "1px solid " + c("trait")) + f"; border-radius: 8px; background: {c(chr(102) + "euille")}; font-family: {LIVRE}; font-size: 15px", nom=n, plus=f" aria-pressed={chr(34)}{str(n == 'Fleuron').lower()}{chr(34)}")}<span style="padding-left: 3px; font-size: 12.500px; {"font-weight: 650; color: " + c("accent") if n == "Fleuron" else "color: " + c("doux")}">{n}</span></div>' for n, x in signes)
    p = tete('Entre deux scènes') + f'<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; padding: 0 2px 8px 6px">{t}</div>' + rang('Taille', pas('Taille', '120', f'{N}%')) + rang('Espace autour', pas('Espace autour', '1', f'{N}ligne')) + filet() + oui('Première ligne sans retrait') + oui('Aussi pour les lignes vides du texte') + note(f'Une ligne vide tapée au milieu d’une scène devient alors le même signe.')
    return ecran('Livre numérique', deux('Ornement', None, marque(FLEURON('5.600em'), 'Entre deux scènes', ecart=9)), p, bas=pied_page('Le port'))


def entetes():
    """Le haut et le bas des pages imprimées, page de gauche et page de droite."""
    FILETE = 'display: block; font-style: italic; border-bottom: .700px solid #161616; padding-bottom: 3px'
    ha = lambda x: f'<div style="position: absolute; left: 48px; right: 40px; top: 22px; text-align: center; font-size: 11px"><span style="{FILETE}">{x}</span></div>'
    pied = lambda n: f'<div style="position: absolute; left: 0; right: 0; bottom: 22px; text-align: center; font-size: 11.500px">{n}</div>'
    k = dict(w=372, h=545, bord='58px 40px 0 48px', corps=12.7, il=1.38, rond_=1)
    g = feuille(ha('Marée basse') + alineas(SUITE) + f'<div style="text-align: center; padding: 1.100em 0">{FLEURON("5em")}</div>' + alineas(APRES + [PLUIE[3]], True) + pied('12'), **k)
    ici = f'<span style="position: absolute; left: 1px; top: 0; padding: 0 7px; border-radius: 4px; background: #1F5E4E; color: #FFFFFF; font: 600 11px/1.5 {UI}">Haut de page</span>'
    d = feuille(f'<div style="position: absolute; left: 40px; right: 48px; top: 22px; font-size: 11px; text-align: center"><span style="position: relative; display: block; outline: 2px solid #1F5E4E; outline-offset: 5px; border-radius: 2px"><span style="{FILETE}">Le port</span>{ici}</span></div>' + alineas(HANGAR + SUITE + PLUIE[1:2]) + pied('13'), cl='p2', **dict(k, bord='58px 48px 0 40px'))
    p = tete('Haut et bas des pages') + puces(('Haut', 'Bas', 'Pages du début'), 'Haut') + \
        rang('Page de gauche', val('Page de gauche', 'Titre du livre')) + rang('Page de droite', val('Page de droite', 'Titre du chapitre')) + rang('Place', place()) + filet() + \
        rang('Police', val('Police', 'Comme le texte')) + rang('Taille', pas('Taille', '9', f'{N}pt')) + rang('Lettres', val('Lettres', 'Italique')) + oui('Trait dessous') + rang('Distance du texte', pas('Distance du texte', '7', f'{N}mm')) + filet() + oui('Rien sur la première page d’un chapitre') + oui('Rien sur les pages blanches') + \
        f'<div style="padding: 5px 4px 0">{bouton("Composer soi-même : gauche, centre, droite…", f"min-height: 32px; display: flex; align-items: center; padding: 0 7px; border-radius: 7px; font-size: 13px; font-weight: 600; color: {c(chr(97) + "ccent")}", classe="s")}</div>'
    return ecran('PDF', g + d, p, 'Livre imprimé', bas=pied_page(f'Pages 12 et 13 sur 264', False))


def page():
    """Le papier et les marges, tracées sur les pages ; le nombre de pages du livre suit chaque réglage."""
    k = dict(w=372, h=545, corps=12.7, il=1.38, rond_=1)
    trait = lambda s: f'<span style="position: absolute; border: 0 dashed #1F5E4E; opacity: .700; {s}"></span>'
    def cadre(gauche, droite): return ''.join((trait(f'left: 0; right: 0; top: 56px; border-top-width: 1px'), trait('left: 0; right: 0; bottom: 60px; border-top-width: 1px'), trait(f'top: 0; bottom: 0; left: {gauche}px; border-left-width: 1px'), trait(f'top: 0; bottom: 0; right: {droite}px; border-left-width: 1px')))
    cote = lambda x, s: f'<span style="position: absolute; {s}; padding: 2px 7px; border-radius: 5px; background: #1F5E4E; color: #FFFFFF; font: 600 11.500px/1.4 {UI}; white-space: nowrap">{x}</span>'
    pied = lambda n: f'<div style="position: absolute; left: 0; right: 0; bottom: 22px; text-align: center; font-size: 11.500px">{n}</div>'
    g = feuille(cadre(44, 54) + cote(f'18{N}mm', 'left: 50%; top: 16px; transform: translateX(-50%)') + cote('16', 'left: 6px; top: 48%') + cote('20', 'right: 10px; top: 48%') + alineas(SUITE) + f'<div style="text-align: center; padding: 1.100em 0">{FLEURON("5em")}</div>' + alineas(APRES + [PLUIE[3]], True) + cote('20', 'left: 50%; bottom: 34px; transform: translateX(-50%)') + pied('12').replace('bottom: 22px', 'bottom: 12px'), **dict(k, bord='58px 54px 0 44px'))
    d = feuille(cadre(54, 44) + alineas(HANGAR + SUITE + PLUIE[1:2]) + pied('13').replace('bottom: 22px', 'bottom: 12px'), cl='p2', **dict(k, bord='58px 44px 0 54px'))
    p = tete('Page et texte') + puces(('Page', 'Texte'), 'Page') + rang('Papier', val('Papier', f'Roman, 140 × 205{N}mm')) + rang('Marge du haut', pas('Marge du haut', '18', f'{N}mm')) + rang('Marge du bas', pas('Marge du bas', '20', f'{N}mm')) + rang('Marge intérieure', pas('Marge intérieure', '20', f'{N}mm')) + rang('Marge extérieure', pas('Marge extérieure', '16', f'{N}mm')) + oui('Pages en vis-à-vis') + oui('Chapitres sur la page de droite') + filet() + \
        f'<div style="padding: 8px 10px"><div style="font-size: 26px; font-weight: 700; letter-spacing: -.010em; font-variant-numeric: tabular-nums">264 pages</div><div style="font-size: 12.500px; color: {c("doux")}">avec ces réglages, pages blanches comprises</div></div>'
    return ecran('PDF', g + d, p, 'Livre imprimé', bas=pied_page('Pages 12 et 13 sur 264', False))


def sortes():
    """Chaque sorte de texte a son allure ; une sorte nouvelle part d'une autre."""
    LETTRE = ['Chère Marthe,', 'Quand vous lirez ceci, la caisse sera encore à sa place. Je n’ai pas eu le courage de la déplacer, ni celui de vous en parler.']
    def carte(n, qui, dedans, a=False):
        bord = f'outline: 2px solid {c("accent")}; outline-offset: 3px; ' if a else ''
        f_ = feuille(dedans, 232, 268, '20px 24px 0', 9.4, 1.4, 5, bord)
        return f'<div style="display: flex; flex-direction: column; gap: 8px">{f_}<div style="display: flex; align-items: baseline; justify-content: space-between; padding: 0 2px; font-size: 13.500px"><span style="font-weight: 650; {"color: " + c("accent") if a else ""}">{n}</span><span style="font-size: 12.500px; color: {c("doux")}">{qui}</span></div></div>'
    pro = f'<div style="text-align: center; padding: 3em 0 2em; font-size: 1.500em; font-style: italic">Avant la pluie</div>' + ''.join(f'<p style="margin: 0; font-style: italic; {"text-indent: 1.500em" if i else ""}">{x}</p>' for i, x in enumerate(SUITE))
    cartes = carte('Partie', '2 textes', f'<div style="text-align: center; padding-top: 7.500em; font-size: 1.100em; {PC}">Première partie</div><div style="text-align: center; padding-top: 1em">{FLEURON("6em")}</div>') + carte('Chapitre', '5 textes', ouverture('Ornement') + alineas(PLUIE[:2], True, True)) + carte('Prologue', '1 texte', pro, True) + \
        carte('Scène', '6 textes', alineas(SUITE) + f'<div style="text-align: center; padding: .900em 0">{FLEURON("5em")}</div>' + alineas(APRES[:2], True)) + carte('Lettre', '1 texte', alineas(SUITE[1:]) + f'<div style="margin: 1.200em 1.600em; font-style: italic; text-align: left; hyphens: none">{LETTRE[0]}<br><span style="display: block; padding-top: .500em">{LETTRE[1]}</span></div>' + alineas(APRES[:1])) + \
        f'<div>{bouton(ic("plus", 22) + "<span>Nouvelle sorte</span>", f"width: 232px; height: 268px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; border: 1.500px dashed {c(chr(102) + "ort")}; border-radius: 5px; font-size: 13.500px; font-weight: 600; color: {c(chr(100) + "oux")}", classe="s")}</div>'
    m = f'<div style="display: grid; grid-template-columns: repeat(3, 232px); gap: 26px 22px">{cartes}</div>'
    p = tete('Prologue') + rang('Ressemble à', val('Ressemble à', 'Chapitre')) + filet() + oui('Montrer le titre') + oui('Montrer le numéro', False) + oui('Montrer le texte') + oui('Montrer le synopsis', False) + filet() + rang('Commence', val('Commence', 'Sur une nouvelle page')) + oui('Dans la table des matières') + filet() + sous('Texte') + rang('Gras, italique', graisse(False, True)) + rang('Taille', pas('Taille', '100', f'{N}%')) + rang('Retrait des deux côtés', pas('Retrait des deux côtés', '0', f'{N}mm')) + note('Le reste suit le chapitre : si son ouverture change, le prologue change aussi.')
    b = f'<span style="color: {c("doux")}">Cliquez sur une sorte de texte pour la régler.</span>'
    return ecran('Livre numérique', m, p, bas=b, courant='Avant la pluie')


def fichier():
    """Ce qui n'est propre qu'au livre numérique : table, polices incluses, feuille de style."""
    lignes = [(0, 'Avant la pluie'), (0, 'Première partie'), (1, 'Le port'), (1, 'La caisse'), (1, 'La nuit du 12'), (0, 'Deuxième partie'), (1, 'Au large'), (1, 'Le retour du ferry'), (0, 'Remerciements')]
    couv = f'<div style="position: absolute; inset: 0; background: #23404A; color: #F1E9DA; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 74px 30px 56px; text-align: center; hyphens: none"><div style="font-size: 15px; letter-spacing: .160em">CAMILLE ARNOUX</div><div><div style="font-size: 50px; line-height: 1.050">Marée<br>basse</div><div style="padding-top: 24px; color: #D9A47B">{ONDE}</div></div><div style="font-size: 14px; font-style: italic">roman</div></div>'
    table = f'<div style="text-align: center; font-size: 1.600em; padding: 1.500em 0 1.400em">Table</div>' + ''.join(f'<div style="padding: {".700em" if not n else ".150em"} 0 0 {n * 1.6}em; {"font-weight: 700" if not n else ""}; text-align: left">{x}</div>' for n, x in lignes)
    css = '''.titre { color: #23404A; }
.lettrine { font-family: serif; }'''
    p = tete('Fichier numérique') + rang('Couverture', val('Couverture', 'Couverture.jpg')) + rang('S’ouvre sur', val('S’ouvre sur', 'Le premier chapitre')) + filet() + sous('Table des matières') + rang('Titre', champ('Titre de la table', 'Table')) + rang('Rangs montrés', val('Rangs montrés', 'Parties et chapitres')) + oui('Parties en gras') + oui('Aussi dans le livre, au début') + filet() + sous('Polices') + oui('Mettre la police dans le livre') + note(f'EB Garamond est libre : elle peut voyager avec le livre. Le lecteur garde le droit d’en changer.') + filet() + \
        f'<div style="padding: 2px 10px 4px; display: flex; align-items: center; justify-content: space-between; font-size: 13.500px"><label for="css">Feuille de style ajoutée (CSS)</label><span style="font-size: 12.500px; color: {c("doux")}">facultatif</span></div><div style="padding: 2px 6px 0 10px"><textarea id="css" rows="3" style="width: 100%; box-sizing: border-box; resize: none; padding: 8px 10px; border-radius: 8px; border: 1px solid {c("trait")}; background: {c("feuille")}; color: {c("encre")}; font: 12.500px/1.5 ui-monospace, monospace">{css}</textarea></div>'
    return ecran('Livre numérique', feuille(couv) + feuille(table, cl='p2'), p, bas=pied_page('Couverture et table'))


ECRANS = [('CompilerArrivee', '1. En arrivant : le livre, et tout ce qui se règle', arrivee), ('CompilerOuvertures', '2. Choisir une ouverture de chapitre', ouvertures), ('CompilerElement', '3. Cliquer sur un élément : ses réglages, et rien d’autre', element), ('CompilerScenes', '4. Entre deux scènes', separateur), ('CompilerSortes', '5. Chaque sorte de texte a son allure', sortes),
          ('CompilerFichier', '6. Livre numérique : couverture, table, polices', fichier), ('CompilerEntetes', '7. PDF : haut et bas des pages', entetes), ('CompilerPage', '8. PDF : papier, marges, nombre de pages', page)]
PAGE = 'compiler'


def garamond(t): return t.replace('css2?family=Hanken', 'css2?family=EB+Garamond:ital,wght@0,400..700;1,400..700&amp;family=Hanken')


def tout(index):
    boards, ordre, pages = index['boards'], index['order'], index['pages']; ecrits = []
    if not any(p['id'] == PAGE for p in pages): pages.append({'id': PAGE, 'name': 'Compiler, à valider'})
    for p in pages: p['name'] = {'graphe': 'Graphe, première version', 'menus': 'Menus, validée', 'v080': '0.8.0, validée'}.get(p['id'], p['name'])
    for j, theme in enumerate((G.CLAIR, G.SOMBRE)):
        G.C = theme; s = theme['nom']
        for i, (n, tt, f) in enumerate(ECRANS):
            fi = f'{n}{s}.dc.html'; (G.SORTIE / fi).write_text(garamond(G.page(tt + (', sombre' if s else ''), f())), encoding='utf-8'); ecrits.append(fi)
            boards[fi] = dict(boards.get(fi, {}), x=(i % 4) * 1520, y=(i // 4) * 1020 + j * 2460, w=1440, h=900, title=tt + (' (sombre)' if s else ''), expand='fill', is_interactive=True, page=PAGE)
            if fi not in ordre: ordre.append(fi)
    G.C = G.CLAIR
    index['notes'].setdefault('compiler-clair', dict(x=0, y=-260, text='Compiler : cliquer sur ce que l’on veut changer', kind='title1', maxW=6000, page=PAGE, w=240)); index['notes'].setdefault('compiler-sombre', dict(x=0, y=2200, text='Les mêmes en sombre', kind='title1', maxW=6000, page=PAGE, w=240))
    if 'noteOrder' in index: index['noteOrder'] = [n for n in ('compiler-sombre', 'compiler-clair') if n not in index['noteOrder']] + index['noteOrder']
    index['launch'] = {'view': 'canvas', 'page': PAGE}
    for k in ('boards', 'notes'): index[k] = {n: dict(sorted(v.items())) for n, v in sorted(index[k].items())}
    (G.SORTIE / 'canvas.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'); return ecrits


if __name__ == '__main__':
    if sys.argv[1] == '--apercu': V.ECRANS = ECRANS; V.apercu(sys.argv[2])
    else: print('\n'.join(tout(json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')))))
