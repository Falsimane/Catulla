#!/usr/bin/env python3
"""Maquette de l'interface : écrit un écran par fichier, en clair et en sombre, dans maquette/project/.
Les couleurs, les tailles et les icônes de ce fichier serviront de référence au code."""
import datetime, json, pathlib, re

ICI = pathlib.Path(__file__).parent
SORTIE = ICI / 'project'
F = '\u202f'  # espace fine insécable
N = '\u00a0'  # espace insécable
UI = "'Hanken Grotesk', 'Noto Sans', system-ui, sans-serif"
TX = "Literata, 'Noto Serif', Georgia, serif"

CLAIR = dict(nom='', table='#E9EDEA', feuille='#FFFFFF', creux='#F3F6F4', champ='#F8FAF9', trait='#D9E0DC', fort='#B9C4BE', encre='#17211E', doux='#54625C',
             accent='#1F5E4E', sur='#FFFFFF', teinte='#DDEBE5', survol='#DFE5E1', choisi='#FFFFFF', abricot='#D4753F', flottant='#FFFFFF', voile='rgba(23,33,30,.34)',
             ombre='0 1px 2px rgba(23,45,38,.06)', haute='0 18px 50px rgba(23,45,38,.22), 0 2px 8px rgba(23,45,38,.10)', brique='#A8442F', bleu='#35628F', rail='#D3DBD6')
SOMBRE = dict(nom='Sombre', table='#111514', feuille='#1C2220', creux='#171C1A', champ='#232A27', trait='#2B3330', fort='#46524D', encre='#E4E9E6', doux='#9CAAA4',
              accent='#8ACDB4', sur='#0F211B', teinte='#294339', survol='#1E2422', choisi='#28302D', abricot='#E8995F', flottant='#262D2A', voile='rgba(0,0,0,.55)',
              ombre='0 1px 2px rgba(0,0,0,.35)', haute='0 18px 50px rgba(0,0,0,.55), 0 2px 8px rgba(0,0,0,.35)', brique='#A94A36', bleu='#3E6C9A', rail='#343E3A')
C = CLAIR

IC = {
    'menu': 'M3.5 6h13M3.5 10h13M3.5 14h13', 'classeur': 'M5.250 3.750h9.500a2.500 2.500 0 0 1 2.500 2.500v7.500a2.500 2.500 0 0 1-2.500 2.500h-9.500a2.500 2.500 0 0 1-2.500-2.500v-7.500a2.500 2.500 0 0 1 2.500-2.500zM8 3.750v12.500',
    'inspecteur': 'M5.250 3.750h9.500a2.500 2.500 0 0 1 2.500 2.500v7.500a2.500 2.500 0 0 1-2.500 2.500h-9.500a2.500 2.500 0 0 1-2.500-2.500v-7.500a2.500 2.500 0 0 1 2.500-2.500zM12 3.750v12.500',
    'diviser': 'M5.250 3.750h9.500a2.500 2.500 0 0 1 2.500 2.500v7.500a2.500 2.500 0 0 1-2.500 2.500h-9.500a2.500 2.500 0 0 1-2.500-2.500v-7.500a2.500 2.500 0 0 1 2.500-2.500zM10 3.750v12.500',
    'chercher': 'M9 3.750a5.250 5.250 0 1 1 0 10.500 5.250 5.250 0 0 1 0-10.500zM12.900 12.900l3.600 3.600', 'plus': 'M10 4.500v11M4.500 10h11', 'bas': 'M6 8l4 4 4-4', 'droite': 'M8 6l4 4-4 4', 'gauche': 'M12 6l-4 4 4 4',
    'texte': 'M4 5h12M4 8.330h12M4 11.660h12M4 15h7', 'liege': 'M3.500 4h5.500v5H3.500zM11 4h5.500v5H11zM3.500 11h5.500v5H3.500zM11 11h5.500v5H11z', 'plan': 'M3.500 5h1.500M8 5h8.500M5.500 10H7M10 10h6.500M5.500 15H7M10 15h6.500',
    'livre': 'M10 5.200C8.400 4 6.200 3.700 3.500 3.900v11.200c2.700-.2 4.900.1 6.500 1.300 1.600-1.200 3.800-1.500 6.500-1.300V3.900C13.800 3.700 11.600 4 10 5.200zM10 5.200v11.200',
    'dossier': 'M2.750 6c0-.8.7-1.500 1.500-1.500h3.300l1.700 2h6.500c.8 0 1.500.7 1.500 1.500v6.500c0 .8-.7 1.500-1.500 1.500H4.250c-.8 0-1.500-.7-1.500-1.500z', 'page': 'M5 3.250h6.500L15 6.750v10H5zM7.500 10h5M7.500 13h5', 'vide': 'M5 3.250h6.500L15 6.750v10H5z',
    'corbeille': 'M4 5.500h12M8 5.500V3.750h4V5.500M5.500 5.500l.7 11h7.600l.7-11', 'fermer': 'M5.500 5.500l9 9M14.500 5.500l-9 9', 'reduire': 'M5.500 12.500h9', 'agrandir': 'M5.750 5.750h8.500v8.500h-8.500z', 'coche': 'M4.500 10.500l3.500 3.500 7.500-8',
    'lien': 'M8.200 11.800l3.600-3.600M9.200 6.600l1.500-1.500a3 3 0 0 1 4.200 4.200l-1.500 1.500M10.800 13.400l-1.500 1.500a3 3 0 0 1-4.200-4.200l1.500-1.500', 'scinder': 'M4 3.500V7.500h12V3.500M4 16.500v-4h12v4M2.500 10h2M7 10h2M11.500 10h2M16 10h1.500',
    'note': 'M4 4.500h12M4 7.500h12M4 10.500h7M4 14h5M4 16.500h9', 'image': 'M3 4.500h14v11H3zM3.500 14l4-4 3 3 2-2 4 4M12.700 7.500h.1', 'horloge': 'M10 3.250a6.750 6.750 0 1 1 0 13.500 6.750 6.750 0 0 1 0-13.500zM10 6.250V10l2.700 1.700',
    'focus': 'M4 7.500V4h3.500M12.500 4H16v3.500M16 12.500V16h-3.500M7.500 16H4v-3.500', 'personnage': 'M10 3.750a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4.250 16.500c.5-3.200 2.700-4.800 5.750-4.800s5.250 1.600 5.750 4.800', 'reglages': 'M4 6.500h6.500M14.500 6.500H16M4 13.500h1.500M9.500 13.500H16M12.500 4.750a1.750 1.750 0 1 1 0 3.500 1.750 1.750 0 0 1 0-3.500zM7.500 11.750a1.750 1.750 0 1 1 0 3.500 1.750 1.750 0 0 1 0-3.500z',
    'exporter': 'M10 12V3.500M6.500 6.500L10 3.200l3.500 3.300M4 11.500v4.750h12V11.500', 'importer': 'M10 3.500V12M6.500 8.800l3.500 3.300 3.500-3.300M4 11.500v4.750h12V11.500', 'ouvrir': 'M7 4H4v12h12v-3M11 4h5v5M16 4l-7 7', 'plusieurs': 'M5 10h.01M10 10h.01M15 10h.01',
}


def ic(nom, t=18, couleur=None, ep=1.5):
    ep = 2.4 if nom == 'plusieurs' else ep
    d = re.sub(r'(\.\d*?)0+(?=\D|$)', r'\1', IC[nom]).replace('. ', ' ')
    return f'<svg aria-hidden="true" width="{t}" height="{t}" viewBox="0 0 20 20" fill="none" stroke="{couleur or "currentColor"}" stroke-width="{ep}" stroke-linecap="round" stroke-linejoin="round" style="flex: none; display: block"><path d="{IC[nom]}"></path></svg>'


def vers(ecran): return f'{ecran if (ecran != "Main" or not C["nom"]) else "Ecrire"}{C["nom"]}.dc.html'


NU = 'border: 0; background: none; font: inherit; color: inherit; padding: 0; margin: 0; cursor: pointer; text-align: left; '
def bouton(dedans, style='', lien=None, nom=None, plus='', classe=''):
    a = f' aria-label="{nom}" title="{nom}"' if nom else ''
    cl = f' class="{classe}"' if classe else ''
    if lien: return f'<a{cl} href="{vers(lien)}"{a}{plus} style="color: inherit; text-decoration: none; {style}">{dedans}</a>'
    return f'<button{cl} type="button"{a}{plus} style="{NU}{style}">{dedans}</button>'


def rond(icone, nom, lien=None, actif=False, t=34, i=18):
    fond = f'background: {C["teinte"]}; color: {C["accent"]}; ' if actif else f'color: {C["doux"]}; '
    return bouton(ic(icone, i), f'width: {t}px; height: {t}px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex: none; {fond}', lien, nom, classe='s')


def touche(x): return f'<span style="font-size: 12px; color: {C["doux"]}; white-space: nowrap">{x}</span>'


def barre(p, couleur=None, l='100%', h=4): return f'<span style="display: block; width: {l}; height: {h}px; border-radius: {h}px; background: {C["rail"]}; overflow: hidden; flex: none"><span style="display: block; width: {p}%; height: 100%; border-radius: {h}px; background: {couleur or C["accent"]}"></span></span>'


def pastille(c, t=9): return f'<span style="width: {t}px; height: {t}px; border-radius: 50%; background: {C[c]}; flex: none"></span>'


# ——— Bandeau, classeur, inspecteur, pied ———
def bandeau(insp=True, menu=False):
    fen = ''.join(rond(i, n, t=30, i=16) for i, n in (('reduire', 'Réduire la fenêtre'), ('agrandir', 'Agrandir la fenêtre'), ('fermer', 'Fermer la fenêtre')))
    return f'''<header style="height: 54px; flex: none; display: flex; align-items: center; gap: 16px; padding: 0 12px">
<div style="flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 4px">
{rond('menu', 'Menu', 'Main' if menu else 'Menu', actif=menu)}{rond('classeur', 'Masquer le classeur')}
{bouton(f'<span style="font-size: 14.500px; font-weight: 650; white-space: nowrap">Marée basse</span>{ic("bas", 14, C["doux"])}', 'display: flex; align-items: center; gap: 5px; height: 34px; padding: 0 8px; border-radius: 8px', 'Accueil', classe='s')}
<span style="display: flex; align-items: center; gap: 5px; font-size: 12.500px; color: {C['doux']}; padding-left: 4px">{ic('coche', 14)}Enregistré</span>
</div>
{bouton(f'{ic("chercher", 17)}<span style="flex: 1">Rechercher ou agir</span>{touche("Ctrl+P")}', f'width: 400px; height: 36px; box-sizing: border-box; display: flex; align-items: center; gap: 9px; padding: 0 12px; border-radius: 10px; background: {C["creux"] if not C["nom"] else C["feuille"]}; border: 1px solid {C["trait"]}; color: {C["doux"]}; font-size: 13.500px', 'Rechercher', classe='c')}
<div style="flex: 1 1 0; min-width: 0; display: flex; align-items: center; justify-content: flex-end; gap: 4px">
{bouton(f'{ic("livre", 17)}Compiler', f'display: flex; align-items: center; gap: 7px; height: 34px; padding: 0 13px 0 10px; border-radius: 8px; font-size: 13.500px; font-weight: 600; color: {C["accent"]}', 'Compiler', classe='s')}
{rond('focus', 'Mode focus', 'Focus')}{rond('inspecteur', 'Inspecteur', actif=insp)}
<span style="width: 1px; height: 20px; background: {C['trait']}; margin: 0 6px"></span>{fen}
</div>
</header>'''


ARBRE = [(0, 'dossier', 'Première partie', '8 675', None, 1), (1, 'dossier', 'Le port', '4 395', None, 1), (2, 'page', 'La pluie', '1 240', 'brique', 0), (2, 'page', 'Le hangar', '980', 'brique', 0), (2, 'page', 'Une visite', '1 415', 'bleu', 0),
         (2, 'page', 'Le registre', '760', 'bleu', 0), (2, 'vide', 'La grue', '', None, 0), (1, 'dossier', 'La caisse', '1 962', None, 2), (1, 'dossier', 'La nuit du 12', '2 318', None, 2), (0, 'dossier', 'Deuxième partie', '3 845', None, 1), (1, 'page', 'Au large', '2 640', None, 0), (1, 'page', 'Le retour du ferry', '1 205', None, 0)]


def ligne(prof, icone, nom, mots, coul, pli, choisi=False, courant=False):
    chev = ic('bas' if pli == 1 else 'droite', 13, C['doux'], 1.8) if pli else '<span style="width: 13px; flex: none"></span>'
    poids = 'font-weight: 650; ' if choisi or courant else ('font-weight: 550; ' if prof == 0 else '')
    fond = f'background: {C["choisi"]}; box-shadow: {C["ombre"]}; ' if choisi else ''
    texte = f'color: {C["accent"]}; ' if courant else ''
    pt = pastille(coul, 8) if coul else ''
    return bouton(f'{chev}<span style="color: {C["accent"] if courant else C["doux"]}; display: flex">{ic(icone, 17)}</span><span style="flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{nom}</span>{pt}<span style="width: 38px; text-align: right; font-size: 12px; font-weight: 400; color: {C["doux"]}; font-variant-numeric: tabular-nums">{mots.replace(" ", F)}</span>',
                  f'width: 100%; box-sizing: border-box; height: 31px; display: flex; align-items: center; gap: 6px; padding: 0 9px 0 {7 + prof * 15}px; border-radius: 8px; font-size: 14px; {fond}{texte}{poids}', classe='' if choisi else 's')


def classeur(choisi='Le port', courant='Le hangar', rech=None):
    tete = lambda n, m='': f'<div style="display: flex; align-items: baseline; justify-content: space-between; padding: 0 9px 5px 9px; font-size: 13px; font-weight: 650; color: {C["doux"]}"><span>{n}</span><span style="font-size: 12px; font-weight: 400; font-variant-numeric: tabular-nums">{m}</span></div>'
    rech = rech or [(0, 'personnage', 'Marthe', '', None, 0), (0, 'personnage', 'Le douanier', '', None, 0), (0, 'image', 'Carte du port', '', None, 0)]
    return f'''<nav aria-label="Classeur" style="width: 288px; flex: none; box-sizing: border-box; padding: 0 12px; display: flex; flex-direction: column; gap: 18px; min-height: 0">
<div style="display: flex; align-items: center; gap: 6px; height: 40px">
{bouton(f'{ic("plus", 16)}Nouveau texte', f'flex: 1; box-sizing: border-box; height: 36px; display: flex; align-items: center; justify-content: center; gap: 7px; border-radius: 9px; background: {C["accent"]}; color: {C["sur"]}; font-size: 13.500px; font-weight: 600')}
{bouton(ic('dossier', 18), f'width: 40px; height: 36px; box-sizing: border-box; border: 1px solid {C["fort"]}; border-radius: 9px; display: flex; align-items: center; justify-content: center; color: {C["encre"]}', nom='Nouveau dossier', classe='s')}
</div>
<div>{tete('Manuscrit', f'12{F}520 mots')}<div style="display: flex; flex-direction: column; gap: 1px">{''.join(ligne(*l, choisi=l[2] == choisi, courant=l[2] == courant) for l in ARBRE)}</div></div>
<div>{tete('Recherche')}<div style="display: flex; flex-direction: column; gap: 1px">{''.join(ligne(*l, choisi=l[2] == choisi) for l in rech)}</div></div>
<div style="margin-top: auto; padding-bottom: 4px">{ligne(0, 'corbeille', 'Corbeille', '', None, 0)}</div>
</nav>'''


def interrupteur(oui=True, nom='Inclure dans la compilation'):
    return f'<button type="button" role="switch" aria-checked="{"true" if oui else "false"}" aria-label="{nom}" style="{NU}width: 34px; height: 20px; border-radius: 10px; background: {C["accent"] if oui else C["fort"]}; display: flex; align-items: center; justify-content: {"flex-end" if oui else "flex-start"}; padding: 0 3px; flex: none"><span style="width: 14px; height: 14px; border-radius: 50%; background: {C["feuille"] if oui else C["encre"]}"></span></button>'


def prop(nom, valeur, chevron=True):
    return bouton(f'<span style="color: {C["doux"]}">{nom}</span><span style="display: flex; align-items: center; gap: 7px; font-weight: 550">{valeur}{ic("bas", 13, C["doux"]) if chevron else ""}</span>', 'width: 100%; box-sizing: border-box; min-height: 34px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 8px; border-radius: 7px; font-size: 13.500px', classe='s')


def titre(x, droite=''): return f'<div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 650; padding: 0 8px">{x}{droite}</div>'


def inspecteur():
    onglet = lambda n, k, a: bouton(f'{n}<span style="font-weight: 400; color: {C["doux"]}">{k}</span>' if k else n, f'flex: 1 1 auto; height: 30px; display: flex; align-items: center; justify-content: center; gap: 5px; border-radius: 7px; font-size: 13px; {("background: " + C["choisi"] + "; box-shadow: " + C["ombre"] + "; font-weight: 650") if a else "color: " + C["doux"]}')
    puce = lambda x: f'<span style="height: 26px; display: flex; align-items: center; padding: 0 10px; border-radius: 13px; background: {C["teinte"]}; font-size: 12.500px">{x}</span>'
    cadre = f'margin: 0 8px; padding: 10px 12px; border-radius: 9px; background: {C["feuille"]}; border: 1px solid {C["trait"]}; font-family: {TX}; font-size: 14px; line-height: 1.55; text-wrap: pretty'
    return f'''<aside class="insp" aria-label="Inspecteur" style="width: 304px; flex: none; box-sizing: border-box; padding: 0 8px; display: flex; flex-direction: column; gap: 20px; min-height: 0">
<div style="display: flex; gap: 2px; padding: 3px; margin: 2px 4px 0 4px; border-radius: 10px; background: {C['survol']}">{onglet('Fiche', '', 1)}{onglet('Notes', '2', 0)}{onglet('Instantanés', '3', 0)}</div>
<div style="display: flex; align-items: center; gap: 8px; padding: 0 8px; font-size: 16px; font-weight: 650">{ic('page', 19, C['doux'])}Le hangar</div>
<div style="display: flex; flex-direction: column; gap: 8px">{titre('Synopsis')}<div style="{cadre}">Marthe ouvre le hangar et trouve la caisse. Elle n’ose pas encore y toucher.</div></div>
<div style="display: flex; flex-direction: column; gap: 1px">
{prop('Étiquette', pastille('brique') + 'Marthe')}{prop('Statut', 'Premier jet')}{prop('Type de section', 'Scène')}
{prop('Objectif', f'980 / 1{F}200 mots', False)}<div style="padding: 0 8px 6px 8px">{barre(82)}</div>
<div style="min-height: 34px; display: flex; align-items: center; justify-content: space-between; padding: 0 8px; font-size: 13.500px; color: {C['doux']}">Inclure dans la compilation{interrupteur()}</div>
</div>
<div style="display: flex; flex-direction: column; gap: 9px">{titre('Mots-clés')}<div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 0 8px">{puce('clé')}{puce('hangar')}{puce('caisse')}{bouton(ic('plus', 14), f'width: 26px; height: 26px; box-sizing: border-box; border: 1px dashed {C["fort"]}; border-radius: 13px; display: flex; align-items: center; justify-content: center; color: {C["doux"]}', nom='Ajouter un mot-clé')}</div></div>
<div style="display: flex; flex-direction: column; gap: 8px">{titre('Notes de travail')}<div style="{cadre}; min-height: 72px">D’où vient l’odeur de pomme{F}? À reprendre dans «{N}La nuit du 12{N}».</div></div>
</aside>'''


def pied(style='Corps', doc='Le hangar', mots='980', texte=True):
    g = f'{bouton(f"{style}{ic(chr(98) + chr(97) + chr(115), 13)}", "display: flex; align-items: center; gap: 5px; height: 26px; padding: 0 8px; border-radius: 6px", nom="Style du paragraphe", classe="s")}' if texte else f'<span style="padding: 0 8px">{style}</span>'
    return f'''<footer style="height: 38px; flex: none; display: flex; align-items: center; justify-content: space-between; padding: 0 20px 0 16px; font-size: 12.500px; color: {C['doux']}; font-variant-numeric: tabular-nums">
<div style="display: flex; align-items: center; gap: 12px">{g}<span>{doc}, {mots} mots</span></div>
<div style="display: flex; align-items: center; gap: 18px"><span style="display: flex; align-items: center; gap: 9px">Séance{barre(64, C['abricot'], '84px')}640 / 1{F}000</span><span style="display: flex; align-items: center; gap: 9px">Manuscrit{barre(21, None, '84px')}12{F}520 / 60{F}000</span><span>100{N}%</span></div>
</footer>'''


def vues(active, court=False):
    r = ''
    for nom, i, e in (('Texte', 'texte', 'Main'), ('Liège', 'liege', 'Liege'), ('Plan', 'plan', 'Plan')):
        a = nom == active
        s = f'height: 28px; display: flex; align-items: center; gap: 6px; padding: 0 {8 if court else 11}px; border-radius: 6px; font-size: 13px; ' + (f'background: {C["feuille"] if not C["nom"] else C["choisi"]}; box-shadow: {C["ombre"]}; font-weight: 650; color: {C["encre"]}' if a else f'color: {C["doux"]}')
        r += bouton(ic(i, 16) + ('' if court else nom), s, e, nom if court else None, ' aria-current="page"' if a else '')
    return f'<div style="display: flex; gap: 2px; padding: 3px; border-radius: 9px; background: {C["table"]}">{r}</div>'


def tete_feuille(chemin, active, outils='', court=False):
    fil = ''.join(f'<span style="color: {C["doux"]}; white-space: nowrap">{x}</span>{ic("droite", 13, C["doux"])}' for x in chemin[:-1])
    return f'''<div style="height: 50px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 10px; border-bottom: 1px solid {C['trait']}">
<div style="display: flex">{rond('gauche', 'Retour', t=30)}{rond('droite', 'Suite', t=30)}</div>
<div style="flex: 1; min-width: 0; display: flex; align-items: center; gap: 5px; font-size: 13.500px">{fil}<span style="font-weight: 650; white-space: nowrap">{chemin[-1]}</span></div>
{outils}{vues(active, court)}{rond('fermer', 'Fermer ce volet', 'Main', t=30, i=16) if court else rond('diviser', 'Deux volets', 'Volets', t=32)}
</div>'''


def feuille(dedans, fond=None, plus=''): return f'<main style="flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; border-radius: 13px; overflow: hidden; background: {fond or C["feuille"]}; border: 1px solid {C["trait"]}; box-shadow: {C["ombre"]}; {plus}">{dedans}</main>'


def fenetre(corps, bas, dessus='', inerte=False, insp=True, menu=False):
    base = f'{bandeau(insp, menu)}<div class="corps" style="flex: 1; min-height: 0; display: flex; gap: 0">{corps}</div>{bas}'
    if inerte: base = f'<div aria-hidden="true" style="flex: 1; min-height: 0; display: flex; flex-direction: column">{base}</div>'
    return racine(base + dessus)


def racine(x, fond=None): return f'<div style="position: relative; width: 100%; min-width: 1000px; height: 100vh; box-sizing: border-box; display: flex; flex-direction: column; overflow: hidden; background: {fond or C["table"]}; color: {C["encre"]}; font-family: {UI}; font-size: 14px; line-height: 1.4">{x}</div>'


# ——— Le roman de démonstration, écrit pour la maquette ———
PLUIE = ['La pluie tombait depuis trois jours quand Marthe descendit au port. Les bateaux ne sortaient plus. On les avait serrés contre le quai, bord à bord, et leurs coques se cognaient doucement, avec un bruit de vaisselle qu’on range.',
         'Elle avait gardé la clé dans sa poche. Une clé plate, sans étiquette, que le notaire lui avait remise avec l’air de s’excuser.', f'—{N}Vous cherchez quelqu’un{F}?',
         'L’homme se tenait sous l’auvent de la douane. Il avait parlé sans lever les yeux de son registre.', f'—{N}Un hangar, dit Marthe. Le dernier, après la grue.']
HANGAR = ['La porte céda au deuxième essai.', ' À l’intérieur, l’obscurité sentait le goudron et la pomme. Marthe attendit que ses yeux s’habituent, puis elle vit la caisse.', 'On l’avait posée au milieu du sol, à l’endroit exact où l’on aurait mis une table.',
          'Elle en fit le tour deux fois. Le bois était neuf, le cadenas aussi. Quelqu’un était venu ici avant l’hiver, et ce quelqu’un avait balayé en partant.']


def par(x, premier=False, plus=''): return f'<p style="margin: 0; {"" if premier else "text-indent: 1.600em; "}text-wrap: pretty; {plus}">{x}</p>'


def bulle():
    s = f'<span style="width: 1px; height: 20px; background: {C["trait"]}; margin: 0 4px"></span>'
    let = lambda x, n, st: bouton(x, f'width: 32px; height: 32px; border-radius: 7px; display: flex; align-items: center; justify-content: center; font-size: 15px; {st}', nom=n, classe='s')
    return f'''<span style="position: absolute; left: -6px; bottom: 30px; display: flex; align-items: center; gap: 1px; padding: 4px; border-radius: 11px; background: {C['flottant']}; border: 1px solid {C['trait']}; box-shadow: 0 5px 14px -3px rgba(10,25,20,{'.45' if C['nom'] else '.20'}); font-family: {UI}; line-height: 1.4; text-indent: 0; white-space: nowrap; z-index: 2">{bouton(f'Corps{ic("bas", 13, C["doux"])}', 'height: 32px; display: flex; align-items: center; gap: 5px; padding: 0 9px; border-radius: 7px; font-size: 13.500px', classe='s')}{s}{let('G', 'Gras', 'font-weight: 750')}{let('I', 'Italique', f'font-style: italic; font-family: {TX}')}{let('S', 'Souligné', 'text-decoration: underline')}{s}{bouton(f'{ic("note", 17)}Note', 'height: 32px; display: flex; align-items: center; gap: 6px; padding: 0 9px; border-radius: 7px; font-size: 13.500px', classe='s')}{rond('lien', 'Lien web', t=32)}{bouton(f'{ic("scinder", 17)}Scinder ici', 'height: 32px; display: flex; align-items: center; gap: 6px; padding: 0 9px; border-radius: 7px; font-size: 13.500px', classe='s')}</span>'''


def scene(nom, coul, etat, paras, marge=True):
    pt = pastille(coul, 8) if coul else ''
    if marge: tt = f'<div style="width: 138px; flex: none; text-align: right; font-size: 13px; padding-top: 5px; line-height: 1.4"><div style="display: flex; align-items: center; justify-content: flex-end; gap: 7px; font-weight: 650">{nom}{pt}</div><div style="color: {C["doux"]}; font-size: 12.500px">{etat}</div></div>'
    else: tt = f'<div style="display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 650; padding-bottom: 8px">{pt}{nom}<span style="font-weight: 400; color: {C["doux"]}">{etat}</span></div>'
    return f'<section style="display: flex; {"gap: 28px" if marge else "flex-direction: column"}">{tt}<div style="flex: 1; min-width: 0; font-family: {TX}; font-size: {18.5 if marge else 17.5}px; line-height: 1.7">{paras}</div></section>'


def texte_continu():
    choix = f'<span style="position: relative; background: {C["teinte"]}; border-radius: 3px; box-shadow: 0 0 0 2px {C["teinte"]}">{bulle()}{HANGAR[0]}</span>'
    s1 = scene('La pluie', 'brique', 'Relu', ''.join(par(x, i == 0) for i, x in enumerate(PLUIE)))
    s2 = scene('Le hangar', 'brique', 'Premier jet', par(choix + HANGAR[1], True) + ''.join(par(x) for x in HANGAR[2:]))
    return f'<div style="flex: 1; min-height: 0; overflow: hidden; display: flex; justify-content: center"><div style="width: 756px; margin-right: 34px; padding-top: 38px; display: flex; flex-direction: column; gap: 62px">{s1}{s2}</div></div>'


def ecrire(): return fenetre(classeur() + feuille(tete_feuille(['Première partie', 'Le port'], 'Texte') + texte_continu()) + inspecteur(), pied())


FICHES = [(1, 'La pluie', 'brique', 'Marthe', 'Marthe arrive au port avec la clé du notaire. Le douanier l’observe.', 'Relu', '1 240', 100), (2, 'Le hangar', 'brique', 'Marthe', 'Elle ouvre le hangar et trouve la caisse. Elle n’ose pas encore y toucher.', 'Premier jet', '980', 82),
          (3, 'Une visite', 'bleu', 'Le douanier', 'Le douanier passe la voir. Il dit qu’il ne voit rien, et regarde la caisse.', 'Premier jet', '1 415', 100), (4, 'Le registre', 'bleu', 'Le douanier', 'Une ligne a été grattée dans le registre du mois de novembre.', 'Premier jet', '760', 63), (5, 'La grue', None, '', 'Marthe monte dans la cabine et voit le port d’en haut pour la première fois.', 'À écrire', '', 0)]


def fiche(n, nom, coul, et, syn, statut, mots, p, choisie=False, lien=None):
    onglet = f'<span style="height: 24px; display: inline-flex; align-items: center; padding: 0 11px; margin-left: 14px; border-radius: 7px 7px 0 0; background: {C[coul]}; color: #FFFFFF; font-size: 12px; font-weight: 600">{et}</span>' if coul else ''
    bord = f'border: 2px solid {C["accent"]}; padding: 13px 15px 12px 15px' if choisie else f'border: 1px solid {C["trait"]}; padding: 14px 16px 13px 16px'
    bas = f'<span>{statut}</span><span style="font-variant-numeric: tabular-nums">{mots.replace(" ", F)} mots</span>' if mots else f'<span>{statut}</span>'
    return f'''<article style="display: flex; flex-direction: column"><div style="height: 24px; display: flex">{onglet}</div><div style="height: 208px; box-sizing: border-box; {bord}; border-radius: 11px; background: {C['flottant']}; box-shadow: {C['ombre']}; display: flex; flex-direction: column; gap: 8px">
<div style="display: flex; align-items: baseline; gap: 8px; font-size: 15.500px; font-weight: 650"><span style="color: {C['doux']}; font-weight: 400; font-size: 13px">{n}</span>{nom}</div>
<div style="flex: 1; font-family: {TX}; font-size: 14.500px; line-height: 1.55; text-wrap: pretty">{syn}</div>
<div style="display: flex; justify-content: space-between; font-size: 12.500px; color: {C['doux']}">{bas}</div>{barre(p, h=3)}</div></article>'''


def grille(cols, marge=24):
    neuf = f'<div style="display: flex; flex-direction: column"><div style="height: 24px"></div>{bouton(f"{ic(chr(112) + chr(108) + chr(117) + chr(115), 20)}Nouvelle fiche", f"height: 208px; box-sizing: border-box; border: 1.500px dashed {C[chr(102) + chr(111) + chr(114) + chr(116)]}; border-radius: 11px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; font-size: 13.500px; color: {C[chr(100) + chr(111) + chr(117) + chr(120)]}")}</div>'
    return f'<div style="flex: 1; min-height: 0; overflow: hidden; padding: 14px {marge}px 24px {marge}px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min({230 if cols == 3 else 200}px, 100%), 1fr)); gap: 14px 20px; align-content: start">{"".join(fiche(*f, choisie=f[1] == "Le hangar") for f in FICHES)}{neuf}</div>'


def curseur_taille(): return f'<label style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: {C["doux"]}; padding-right: 8px">Taille<input type="range" min="1" max="5" value="3" style="width: 96px; accent-color: {C["accent"]}"></label>'


def liege(): return fenetre(classeur() + feuille(tete_feuille(['Première partie', 'Le port'], 'Liège', curseur_taille()) + grille(3), C['creux']) + inspecteur(), pied('5 fiches', texte=False))


def plan():
    td = f'border-bottom: 1px solid {C["trait"]}; padding: 9px 8px; vertical-align: top; text-align: left; font-weight: 400'
    lignes = [(0, 'dossier', 'Le port', 'Marthe découvre ce que sa tante lui a laissé.', None, '', '', '4 395', '')]
    lignes += [(1, 'page' if f[6] else 'vide', f[1], f[4], f[2], f[3], f[5], f[6], f[7]) for f in FICHES]
    lignes += [(0, 'dossier', 'La caisse', 'Ce qu’elle contient, et ce qu’elle ne contient plus.', None, '', '', '1 962', ''), (1, 'page', 'Le cadenas', 'Il faut une seconde clé.', 'brique', 'Marthe', 'Premier jet', '1 102', 92), (1, 'page', 'Ce que disait la lettre', 'Trois pages, dont une blanche.', 'brique', 'Marthe', 'Premier jet', '860', 72),
               (0, 'dossier', 'La nuit du 12', 'Tout le village a une version.', None, '', 'À relire', '2 318', '')]
    corps = ''
    for prof, i, nom, syn, coul, et, st, m, p in lignes:
        f = f'; background: {C["teinte"]}' if nom == 'Le hangar' else ''
        but = f'<span style="display: flex; align-items: center; gap: 8px; padding-top: 1px; font-size: 12.500px; color: {C["doux"]}; font-variant-numeric: tabular-nums">{barre(p, None, "56px")}{p}{N}%</span>' if p != '' else '<br>'
        corps += f'''<tr><th scope="row" style="{td}{f}; padding-left: {18 + prof * 24}px"><div style="display: flex; gap: 9px"><span style="color: {C['doux']}; padding-top: 1px">{ic(i, 18)}</span><span style="min-width: 0; display: flex; flex-direction: column; gap: 1px"><span style="font-size: 14px; font-weight: 650">{nom}</span><span style="font-family: {TX}; font-size: 13px; color: {C['doux']}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{syn}</span></span></div></th>
<td style="{td}{f}; font-size: 13.500px">{f'<span style="display: flex; align-items: center; gap: 7px">{pastille(coul)}{et}</span>' if coul else '<br>'}</td><td style="{td}{f}; font-size: 13.500px">{st or '<br>'}</td><td style="{td}{f}; font-size: 13.500px; text-align: right; font-variant-numeric: tabular-nums">{m.replace(' ', F) or '<br>'}</td><td style="{td}{f}; padding-left: 22px">{but}</td></tr>'''
    th = lambda x, l, s='': f'<th scope="col" style="width: {l}%; padding: 0 8px; height: 38px; text-align: left; font-size: 12.500px; font-weight: 600; color: {C["doux"]}; background: {C["creux"]}; border-bottom: 1px solid {C["trait"]}{s}">{x}</th>'
    pd = f'padding: 11px 8px; font-size: 13.500px; font-weight: 650'
    table = f'''<table class="t" style="width: 100%; table-layout: fixed"><thead><tr>{th('Titre et synopsis', 46, '; padding-left: 18px')}{th('Étiquette', 16)}{th('Statut', 13)}{th('Mots', 9, '; text-align: right')}{th('Objectif', 16, '; padding-left: 22px')}</tr></thead><tbody>{corps}</tbody>
<tfoot><tr><td style="{pd}; padding-left: 18px">Première partie</td><td style="{pd}"><br></td><td style="{pd}"><br></td><td style="{pd}; text-align: right; font-variant-numeric: tabular-nums">8{F}675</td><td style="{pd}"><br></td></tr></tfoot></table>'''
    col = bouton(f'{ic("reglages", 16)}Colonnes', f'height: 32px; display: flex; align-items: center; gap: 7px; padding: 0 10px; border-radius: 8px; font-size: 13px; color: {C["doux"]}', classe='s')
    return fenetre(classeur('Première partie') + feuille(tete_feuille(['Manuscrit', 'Première partie'], 'Plan', col) + f'<div style="flex: 1; min-height: 0; overflow: hidden">{table}</div>') + inspecteur(), pied('10 documents', texte=False))


def volets():
    curs = f'<span style="display: inline-block; width: 2px; height: 1.150em; vertical-align: -0.200em; margin-left: 1px; background: {C["abricot"]}"></span>'
    t = scene('La pluie', 'brique', 'Relu', ''.join(par(x, i == 0) for i, x in enumerate(PLUIE)), False) + scene('Le hangar', 'brique', 'Premier jet', par(HANGAR[0] + HANGAR[1] + curs, True), False)
    d = feuille(tete_feuille(['Le port'], 'Texte', court=True) + f'<div style="flex: 1; min-height: 0; overflow: hidden; padding: 30px 50px 0 50px; display: flex; flex-direction: column; gap: 34px">{t}</div>', plus=f'border-color: {C["accent"]}; box-shadow: 0 0 0 1px {C["accent"]}')
    return fenetre(classeur() + f'<div style="flex: 1; min-width: 0; display: flex; gap: 12px; padding-right: 14px">{feuille(tete_feuille(["Le port"], "Liège", court=True) + grille(2, 20), C["creux"])}{d}</div>', pied(), insp=False)


def rechercher():
    m = lambda a, b, c='': f'{a}<mark style="background: {C["teinte"]}; color: {C["accent"]}; font-weight: 700; border-radius: 3px">{b}</mark>{c}'
    def r(i, x, sous, droite='', a=False, serif=False):
        f = f'background: {C["teinte"]}; ' if a else ''
        return bouton(f'<span style="color: {C["accent"] if a else C["doux"]}">{ic(i, 19)}</span><span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px"><span style="font-size: 14.500px; font-weight: 550">{x}</span><span style="font-size: 13px; color: {C["doux"]}; {f"font-family: {TX}; " if serif else ""}white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{sous}</span></span>{touche(droite)}', f'width: 100%; box-sizing: border-box; min-height: 50px; display: flex; align-items: center; gap: 13px; padding: 5px 14px; border-radius: 9px; {f}', 'Main' if a else None, classe='' if a else 's')
    g = lambda n: f'<div style="padding: 12px 14px 5px 14px; font-size: 12.500px; font-weight: 650; color: {C["doux"]}">{n}</div>'
    boite = f'''<div style="position: absolute; inset: 0; background: {C['voile']}; display: flex; justify-content: center; align-items: flex-start; padding-top: 74px"><div role="dialog" aria-label="Rechercher ou agir" style="width: 660px; border-radius: 16px; background: {C['flottant']}; border: 1px solid {C['trait']}; box-shadow: {C['haute']}; overflow: hidden">
<div style="display: flex; align-items: center; gap: 12px; padding: 0 20px; height: 60px; border-bottom: 1px solid {C['trait']}">{ic('chercher', 20, C['accent'])}<label style="flex: 1; display: flex"><span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%)">Rechercher ou agir</span><input type="text" value="port" style="width: 100%; border: 0; outline: 0; background: none; font: inherit; font-size: 18px; color: {C['encre']}"></label>{bouton('Fermer', f'font-size: 13px; color: {C["doux"]}; height: 30px; display: flex; align-items: center; padding: 0 9px; border-radius: 7px', 'Main', classe='s')}</div>
<div style="padding: 2px 8px 8px 8px">
{g('Documents')}{r('dossier', m('Le ', 'port'), 'Première partie', 'Entrée', True)}{r('image', m('Carte du ', 'port'), 'Recherche')}
{g('Dans les textes')}{r('page', 'La pluie', m('… depuis trois jours quand Marthe descendit au ', 'port', '. Les bateaux ne sortaient plus.'), '1 passage', serif=True)}{r('page', 'La grue', m('Synopsis' + N + ': … et voit le ', 'port', ' d’en haut pour la première fois.'), '1 passage', serif=True)}
{g('Actions')}{r('importer', m('Im', 'port', 'er des textes…'), 'Word, Markdown ou texte brut')}{r('exporter', m('Ex', 'port', 'er en fichiers Markdown…'), 'Un fichier par document')}
</div>
<div style="display: flex; gap: 20px; padding: 0 20px; height: 40px; align-items: center; border-top: 1px solid {C['trait']}; font-size: 12.500px; color: {C['doux']}"><span>↑ ↓ choisir</span><span>Entrée ouvrir</span><span>Ctrl+Entrée ouvrir dans l’autre volet</span></div>
</div></div>'''
    return fenetre(classeur() + feuille(tete_feuille(['Première partie', 'Le port'], 'Texte') + texte_continu().replace(bulle(), '')) + inspecteur(), pied(), boite, True)


def choix(nom, valeurs, i=0):
    r = ''.join(bouton(v, f'height: 30px; padding: 0 12px; border-radius: 6px; font-size: 13px; display: flex; align-items: center; ' + (f'background: {C["feuille"] if not C["nom"] else C["fort"]}; box-shadow: {C["ombre"]}; font-weight: 650' if k == i else f'color: {C["doux"]}'), plus=f' aria-pressed="{"true" if k == i else "false"}"') for k, v in enumerate(valeurs))
    return f'<div role="group" aria-label="{nom}" style="display: flex; gap: 2px; padding: 3px; border-radius: 9px; background: {C["table"]}">{r}</div>'


def liste(nom, valeur, l='auto'): return bouton(f'{valeur}{ic("bas", 14, C["doux"])}', f'width: {l}; box-sizing: border-box; height: 34px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 10px 0 12px; border-radius: 8px; border: 1px solid {C["fort"]}; background: {C["champ"]}; font-size: 13.500px', nom=nom)


def preferences():
    onglet = lambda i, n, a: bouton(f'{ic(i, 18)}{n}', f'width: 100%; box-sizing: border-box; height: 36px; display: flex; align-items: center; gap: 10px; padding: 0 10px; border-radius: 8px; font-size: 14px; ' + (f'background: {C["teinte"]}; color: {C["accent"]}; font-weight: 650' if a else f'color: {C["encre"]}'), classe='' if a else 's')
    rang = lambda n, x: f'<div style="min-height: 50px; display: flex; align-items: center; justify-content: space-between; gap: 20px; border-bottom: 1px solid {C["trait"]}; font-size: 14px">{n}{x}</div>'
    glis = lambda n, v, mn, mx, pas, u: f'<label style="display: flex; align-items: center; gap: 12px; font-size: 13.500px; color: {C["doux"]}; font-variant-numeric: tabular-nums"><span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%)">{n}</span><input type="range" min="{mn}" max="{mx}" step="{pas}" value="{v}" style="width: 180px; accent-color: {C["accent"]}"><span style="width: 78px; text-align: right">{u}</span></label>'
    boite = f'''<div style="position: absolute; inset: 0; background: {C['voile']}; display: flex; justify-content: center; align-items: center"><div role="dialog" aria-label="Préférences" style="width: 840px; border-radius: 16px; background: {C['flottant']}; border: 1px solid {C['trait']}; box-shadow: {C['haute']}; display: flex; overflow: hidden">
<div style="width: 216px; flex: none; box-sizing: border-box; padding: 22px 12px; background: {C['creux']}; border-right: 1px solid {C['trait']}; display: flex; flex-direction: column; gap: 3px"><h2 style="margin: 0; padding: 0 10px 14px 10px; font-size: 18px; font-weight: 700">Préférences</h2>{onglet('texte', 'Affichage', 1)}{onglet('page', 'Typographie', 0)}{onglet('coche', 'Orthographe', 0)}{onglet('horloge', 'Enregistrement', 0)}</div>
<div style="flex: 1; min-width: 0; padding: 22px 26px 20px 26px; display: flex; flex-direction: column; gap: 18px">
<div>{rang('Thème', choix('Thème', ['Comme le bureau', 'Clair', 'Sombre'], 2 if C['nom'] else 1))}{rang('Police du texte', liste('Police du texte', 'Literata', '220px'))}{rang('Taille', glis('Taille', 18, 12, 28, 1, '18 points'))}{rang('Largeur du texte', glis('Largeur du texte', 34, 24, 50, 1, '64 signes'))}{rang('Interligne', glis('Interligne', 1.7, 1.2, 2.2, .1, '1,7'))}</div>
<div style="border-radius: 11px; border: 1px solid {C['trait']}; background: {C['feuille']}; padding: 18px 24px; font-family: {TX}; font-size: 18px; line-height: 1.7; text-wrap: pretty">Elle avait gardé la clé dans sa poche. Une clé plate, sans étiquette, que le notaire lui avait remise avec l’air de s’excuser.</div>
<div style="display: flex; justify-content: space-between; align-items: center">{bouton('Valeurs par défaut', f'height: 36px; padding: 0 10px; border-radius: 9px; font-size: 13.500px; color: {C["doux"]}; display: flex; align-items: center', classe='s')}{bouton('Terminé', f'height: 36px; padding: 0 18px; border-radius: 9px; font-size: 13.500px; font-weight: 600; background: {C["accent"]}; color: {C["sur"]}; display: flex; align-items: center', 'Main')}</div>
</div></div></div>'''
    return fenetre(classeur() + feuille(tete_feuille(['Première partie', 'Le port'], 'Texte') + texte_continu().replace(bulle(), '')) + inspecteur(), pied(), boite, True)


def menu():
    entree = lambda n, k='', fl=False, a=False: bouton(f'<span style="flex: 1">{n}</span>{ic("droite", 14, C["doux"]) if fl else touche(k)}', f'width: 100%; box-sizing: border-box; height: 33px; display: flex; align-items: center; gap: 24px; padding: 0 {8 if fl else 11}px 0 11px; border-radius: 7px; font-size: 13.500px; white-space: nowrap; {"background: " + C["teinte"] + "; color: " + C["accent"] + "; font-weight: 650" if a else ""}', classe='' if a else 's')
    trait = f'<div style="height: 1px; margin: 5px 11px; background: {C["trait"]}"></div>'
    cadre = f'position: absolute; box-sizing: border-box; padding: 6px; border-radius: 13px; background: {C["flottant"]}; border: 1px solid {C["trait"]}; box-shadow: {C["haute"]}'
    un = entree('Fichier', fl=True) + entree('Édition', fl=True) + entree('Insertion', fl=True) + entree('Affichage', fl=True) + entree('Aller', fl=True) + entree('Projet', fl=True) + entree('Documents', fl=True, a=True) + entree('Format', fl=True) + trait + entree('Préférences…', 'Ctrl+,') + entree('Aide', fl=True) + trait + entree('Quitter', 'Ctrl+Q')
    deux = DOCUMENTS(entree, trait)
    dessus = f'<div role="menu" aria-label="Menu" style="{cadre}; left: 12px; top: 50px; width: 232px">{un}</div><div role="menu" aria-label="Documents" style="{cadre}; left: 248px; top: 250px; width: 372px">{deux}</div>'
    return fenetre(classeur() + feuille(tete_feuille(['Première partie', 'Le port'], 'Texte') + texte_continu().replace(bulle(), '')) + inspecteur(), pied(), dessus, menu=True)


def DOCUMENTS(e, trait):
    return (e('Renommer', 'F2') + e('Dupliquer avec les sous-documents', 'Ctrl+D') + e('Convertir en dossier ou en texte') + e('Choisir une icône…') + trait + e('Scinder au curseur', 'Ctrl+Maj+K') + e('Scinder, sélection comme titre', 'Ctrl+Alt+K') + e('Fusionner', 'Ctrl+Maj+M') + trait
            + e('Grouper dans un dossier', 'Ctrl+Alt+G') + e('Dégrouper') + trait + e('Prendre un instantané', 'Ctrl+5') + e('Mettre à la corbeille', 'Suppr'))


def focus():
    curs = f'<span style="display: inline-block; width: 2px; height: 1.150em; vertical-align: -0.200em; margin-left: 1px; background: {C["abricot"]}"></span>'
    pale = '#77837D' if not C['nom'] else '#76837D'
    p = ''.join(par(x, i == 0, f'color: {pale}') for i, x in enumerate([HANGAR[0] + HANGAR[1], HANGAR[2]])) + par(HANGAR[3] + curs)
    return racine(f'''<div style="flex: 1; min-height: 0; display: flex; justify-content: center; align-items: center"><div style="width: 660px; font-family: {TX}; font-size: 21px; line-height: 1.75">{p}</div></div>
<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 56px; padding: 0 28px; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: {C['doux']}; font-variant-numeric: tabular-nums"><span>Le hangar</span><span style="display: flex; align-items: center; gap: 10px">{barre(64, C['abricot'], '120px')}640 mots aujourd’hui</span>{bouton(f'Quitter le mode focus {touche("F11")}', 'display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 10px; border-radius: 8px', 'Main', classe='s')}</div>''', C['feuille'])


MARQUE = '<svg role="img" aria-label="Catulla" width="{t}" height="{t}" viewBox="0 0 256 256" style="display: block"><rect x="12" y="12" width="232" height="232" rx="52" fill="#2F4842"></rect><path d="M172 88.500a64 64 0 1 0 0 79" fill="none" stroke="#F3EAD8" stroke-width="22" stroke-linecap="round"></path><path d="M204 128H122M139 113l-17 15 17 15" fill="none" stroke="#D9895B" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"></path></svg>'


def accueil():
    act = lambda i, n, t, fort=False: bouton(f'{ic(i, 19)}<span style="flex: 1">{n}</span><span style="font-size: 12.500px; font-weight: 400; color: {C["sur"] if fort else C["doux"]}">{t}</span>', 'width: 100%; box-sizing: border-box; height: 48px; display: flex; align-items: center; gap: 12px; padding: 0 16px; border-radius: 11px; font-size: 14.500px; font-weight: 600; ' + (f'background: {C["accent"]}; color: {C["sur"]}' if fort else f'border: 1px solid {C["fort"]}'), classe='' if fort else 's')
    proj = lambda n, ch, d, dern=False: bouton(f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px"><span style="font-family: {TX}; font-size: 22px; line-height: 1.250">{n}</span><span style="font-size: 13px; color: {C["doux"]}">{ch}</span></span><span style="font-size: 13px; color: {C["doux"]}">{d}</span>', f'display: flex; align-items: center; gap: 20px; padding: 19px 22px; {"" if dern else "border-bottom: 1px solid " + C["trait"]}', 'Main', classe='l')
    fen = ''.join(rond(i, n, t=30, i=16) for i, n in (('reduire', 'Réduire la fenêtre'), ('agrandir', 'Agrandir la fenêtre'), ('fermer', 'Fermer la fenêtre')))
    return racine(f'''<header style="height: 54px; flex: none; display: flex; align-items: center; justify-content: space-between; padding: 0 12px">{rond('menu', 'Menu')}<div style="display: flex; gap: 4px">{fen}</div></header>
<div style="flex: 1; display: flex; justify-content: center; align-items: flex-start; gap: 96px; padding: 128px 80px 0 80px">
<div style="width: 330px; flex: none; display: flex; flex-direction: column; gap: 34px"><div style="display: flex; flex-direction: column; gap: 18px">{MARQUE.format(t=76)}<div><h1 style="margin: 0; font-size: 40px; line-height: 1.100; font-weight: 700; letter-spacing: -0.020em">Catulla</h1><p style="margin: 8px 0 0 0; font-size: 16px; color: {C['doux']}">Écrire, découper, réorganiser.</p></div></div>
<div style="display: flex; flex-direction: column; gap: 9px">{act('plus', 'Nouveau projet', 'Ctrl+Maj+N', True)}{act('dossier', 'Ouvrir un projet', 'Ctrl+O')}{act('horloge', 'Restaurer une sauvegarde', '')}</div></div>
<div style="width: 600px; min-width: 0; display: flex; flex-direction: column; gap: 12px"><h2 style="margin: 0; padding: 0 22px; font-size: 14px; font-weight: 650; color: {C['doux']}">Projets récents</h2>
<div style="border-radius: 14px; overflow: hidden; background: {C['feuille']}; border: 1px solid {C['trait']}; box-shadow: {C['ombre']}">{proj('Marée basse', 'Documents / Romans', 'Aujourd’hui')}{proj('Carnet de Lisbonne', 'Documents / Voyages', 'Mardi')}{proj('Sept nouvelles', 'Documents / Nouvelles', '12 décembre')}{proj('Notes pour une histoire du sel', 'Documents / Essais', '30 novembre', True)}</div></div>
</div>''')


def compiler():
    sortie = lambda n, e, a: bouton(f'{n}<span style="font-weight: 400; font-size: 12.500px; color: {C["doux"]}">{e}</span>', f'height: 32px; display: flex; align-items: center; gap: 6px; padding: 0 13px; border-radius: 7px; font-size: 13.500px; ' + (f'background: {C["choisi"]}; box-shadow: {C["ombre"]}; font-weight: 650' if a else ''), plus=f' aria-pressed="{"true" if a else "false"}"')
    fen = ''.join(rond(i, n, t=30, i=16) for i, n in (('reduire', 'Réduire la fenêtre'), ('agrandir', 'Agrandir la fenêtre'), ('fermer', 'Fermer la fenêtre')))
    def doc(prof, n, ty, oui=True):
        return f'<label style="height: 33px; display: flex; align-items: center; gap: 9px; padding: 0 8px 0 {8 + prof * 17}px; font-size: 13.500px; {"font-weight: 650; " if prof == 0 else ""}{"" if oui else "color: " + C["doux"] + "; "}"><input type="checkbox" {"checked " if oui else ""}style="width: 16px; height: 16px; margin: 0; flex: none; accent-color: {C["accent"]}"><span style="flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{n}</span><span style="font-weight: 400; font-size: 12.500px; color: {C["doux"]}; display: flex; align-items: center; gap: 3px">{ty}{ic("bas", 12)}</span></label>'
    docs = [(0, 'Première partie', 'Partie'), (1, 'Le port', 'Chapitre'), (2, 'La pluie', 'Scène'), (2, 'Le hangar', 'Scène'), (2, 'Une visite', 'Scène'), (2, 'Le registre', 'Scène'), (2, 'La grue', 'Scène', False), (1, 'La caisse', 'Chapitre'), (2, 'Le cadenas', 'Scène'), (2, 'Ce que disait la lettre', 'Scène'), (1, 'La nuit du 12', 'Chapitre'), (0, 'Deuxième partie', 'Partie'), (1, 'Au large', 'Chapitre'), (1, 'Le retour du ferry', 'Chapitre')]
    trait = lambda l, op=1: f'<span style="display: block; height: 2px; width: {l}%; background: {C["doux"]}; opacity: {op}"></span>'
    def vign(k):
        l = {'m': [60, 0, 100, 100, 100, 80, 100, 100, 70], 'u': [50, 0, 0, 100, 0, 100, 0, 90, 0, 100], 'l': [0, 40, 0, 100, 100, 100, 100, 90, 100, 100], 'n': [55, 100, 100, 100, 70], 's': [45, 90, 0, 50, 80, 0, 40, 95]}[k]
        return f'<span style="width: 34px; height: 46px; box-sizing: border-box; padding: 6px 6px; border-radius: 3px; background: {C["feuille"]}; border: 1px solid {C["fort"]}; display: flex; flex-direction: column; gap: 1.500px; flex: none; overflow: hidden">{"".join(trait(x, .55) if x else trait(0) for x in l)}</span>'
    def pres(k, n, d, a=False):
        return bouton(f'{vign(k)}<span style="min-width: 0; display: flex; flex-direction: column; gap: 1px"><span style="font-size: 14px; font-weight: 650">{n}</span><span style="font-size: 12.500px; color: {C["doux"]}">{d}</span></span>', f'width: 100%; box-sizing: border-box; display: flex; align-items: center; gap: 12px; padding: 7px 10px; border-radius: 10px; ' + (f'background: {C["feuille"]}; border: 2px solid {C["accent"]}; padding: 6px 9px' if a else 'border: 1px solid transparent'), plus=f' aria-pressed="{"true" if a else "false"}"', classe='' if a else 's')
    P = "'Times New Roman', 'Liberation Serif', Tinos, serif"
    pp = lambda x, a=True: f'<p style="margin: 0; {"text-indent: 1.800em; " if a else ""}">{x}</p>'
    page = lambda tete, x, num, cl='': f'<div class="{cl}" style="width: 372px; height: 526px; box-sizing: border-box; padding: 34px 50px 0 50px; background: #FFFFFF; color: #111111; box-shadow: 0 6px 22px rgba(0,0,0,{".45" if C["nom"] else ".14"}); font-family: {P}; font-size: 9.800px; line-height: 1.620; position: relative; flex: none; overflow: hidden"><div style="height: 26px; font-size: 8.500px; text-align: right">{tete}</div>{x}<div style="position: absolute; left: 0; right: 0; bottom: 18px; text-align: center; font-size: 8.500px">{num}</div></div>'
    g = page('', f'<div style="text-align: center; padding: 70px 0 38px 0; font-size: 14px; line-height: 1.500; font-weight: 700">Chapitre 1<br>Le port</div>{"".join(pp(x) for x in PLUIE)}', '3')
    d = page('Marée basse', f'{pp("La lumière venait d’une seule lampe, au bout du quai. Marthe compta les bornes, comme on compte les marches dans le noir, et s’arrêta à la neuvième.")}{pp("La grue ne bougeait pas. Elle passa dessous en baissant la tête.")}<div style="text-align: center; padding: 8px 0">*</div>{"".join(pp(x) for x in [HANGAR[0] + HANGAR[1]] + HANGAR[2:])}', '4', 'p2')
    plie = lambda n, s: bouton(f'<span style="display: flex; flex-direction: column; gap: 1px"><span style="font-size: 14px; font-weight: 650">{n}</span><span style="font-size: 12.500px; color: {C["doux"]}">{s}</span></span>{ic("droite", 15, C["doux"])}', f'width: 100%; box-sizing: border-box; min-height: 52px; display: flex; align-items: center; justify-content: space-between; padding: 0 10px; border-top: 1px solid {C["trait"]}')
    rang = lambda n, x: f'<div style="min-height: 40px; display: flex; align-items: center; justify-content: space-between; padding: 0 10px; font-size: 13.500px">{n}{x}</div>'
    val = lambda n, v: bouton(f'{v}{ic("bas", 13, C["doux"])}', 'display: flex; align-items: center; gap: 5px; font-weight: 550; font-size: 13.500px; height: 30px; padding: 0 7px; border-radius: 7px', nom=n, classe='s')
    return racine(f'''<header style="height: 60px; flex: none; display: flex; align-items: center; gap: 16px; padding: 0 12px">
<div style="flex: 1 1 0; display: flex; align-items: center; gap: 10px">{bouton(f'{ic("gauche", 17)}Marée basse', f'height: 34px; display: flex; align-items: center; gap: 4px; padding: 0 11px 0 6px; border-radius: 8px; font-size: 13.500px; color: {C["doux"]}', 'Main', classe='s')}<h1 style="margin: 0; font-size: 17px; font-weight: 700">Compiler</h1></div>
<div role="group" aria-label="Fichier à produire" style="display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: {C['survol']}">{sortie('Word', '.docx', 1)}{sortie('Livre numérique', '.epub', 0)}{sortie('PDF', '.pdf', 0)}{sortie('Markdown', '.md', 0)}{sortie('Texte', '.txt', 0)}</div>
<div style="flex: 1 1 0; display: flex; align-items: center; justify-content: flex-end; gap: 4px">{fen}</div></header>
<div style="flex: 1; min-height: 0; display: flex">
<section aria-label="Contenu" style="width: 300px; flex: none; box-sizing: border-box; padding: 8px 8px 0 14px; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; align-items: center; justify-content: space-between; padding: 0 8px"><h2 style="margin: 0; font-size: 14.500px; font-weight: 700">Contenu</h2>{val('Ce qu’il faut compiler', 'Tout le manuscrit')}</div>
<div>{''.join(doc(*x) for x in docs)}</div>
<div style="margin-top: auto; padding-bottom: 18px">{rang('Avant le texte', val('Avant le texte', 'Dédicace'))}{rang('Après le texte', val('Après le texte', 'Rien'))}</div></section>
<section aria-label="Aperçu" style="flex: 1; min-width: 0; display: flex; flex-direction: column; border-radius: 13px 13px 0 0; background: {'#D8DFDB' if not C['nom'] else '#0B0E0D'}; border: 1px solid {C['trait']}; border-bottom: 0"><div style="flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; gap: 18px">{g}{d}</div>
<div style="height: 56px; flex: none; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 13px; color: {C['encre']}">{rond('gauche', 'Pages précédentes', t=30)}<span style="font-variant-numeric: tabular-nums">Pages 3 et 4</span>{rond('droite', 'Pages suivantes', t=30)}</div></section>
<section aria-label="Présentation" style="width: 326px; flex: none; box-sizing: border-box; padding: 8px 14px 0 14px; display: flex; flex-direction: column; gap: 10px"><div style="display: flex; align-items: center; justify-content: space-between; padding: 0 0 0 10px"><h2 style="margin: 0; font-size: 14.500px; font-weight: 700">Présentation</h2>{bouton('Modifier…', f'height: 30px; display: flex; align-items: center; padding: 0 8px; border-radius: 7px; font-size: 13px; font-weight: 600; color: {C["accent"]}', classe='s')}</div>
<div style="display: flex; flex-direction: column; gap: 2px">{pres('m', 'Manuscrit', 'A4, Times 12, interligne 1,5', True)}{pres('u', 'Manuscrit américain', 'Letter, Courier 12, double')}{pres('l', 'Livre imprimé', '140 × 205 mm, vis-à-vis')}{pres('n', 'Livre numérique', 'Sobre, pour l’écran')}{pres('s', 'Synopsis', 'Titres et synopsis seuls')}</div>
<div>{rang('Page de titre', interrupteur(True, 'Page de titre'))}{rang('Table des matières', interrupteur(False, 'Table des matières'))}{rang('Notes', val('Notes', 'En bas de page'))}</div>
<div>{plie('Fiche du livre', 'Titre, auteur, couverture, ISBN')}{plie('Mise en page des sections', 'Partie, chapitre, scène')}{plie('Copie propre', 'Remplacements, liens, texte barré')}</div>
<div style="margin-top: auto; padding: 0 0 16px 0">{bouton(f'{ic("exporter", 18)}Compiler en Word…', f'width: 100%; box-sizing: border-box; height: 44px; display: flex; align-items: center; justify-content: center; gap: 9px; border-radius: 11px; background: {C["accent"]}; color: {C["sur"]}; font-size: 14.500px; font-weight: 650')}</div></section>
</div>''')


def fondations():
    global C
    def col(theme, nom):
        global C
        C = theme
        ech = lambda k, n: f'<div style="display: flex; flex-direction: column; gap: 6px; width: 98px"><span style="height: 54px; border-radius: 9px; background: {C[k]}; border: 1px solid {C["fort"]}; box-sizing: border-box"></span><span style="font-size: 13px; font-weight: 600">{n}</span><span style="font-size: 12px; color: {C["doux"]}; font-variant-numeric: tabular-nums">{C[k]}</span></div>'
        st = lambda n, x: f'<div style="display: flex; flex-direction: column; gap: 12px"><h2 style="margin: 0; font-size: 14px; font-weight: 650; color: {C["doux"]}">{n}</h2>{x}</div>'
        rg = lambda x, g=12: f'<div style="display: flex; flex-wrap: wrap; align-items: center; gap: {g}px">{x}</div>'
        b = lambda x, s: bouton(x, f'height: 36px; padding: 0 16px; border-radius: 9px; font-size: 13.500px; font-weight: 600; display: flex; align-items: center; gap: 7px; {s}')
        champ = f'<label style="display: flex; align-items: center; gap: 10px; font-size: 13.500px">Titre<input type="text" value="Marée basse" style="width: 170px; box-sizing: border-box; height: 34px; padding: 0 12px; border-radius: 8px; border: 2px solid {C["accent"]}; background: {C["champ"]}; color: {C["encre"]}; font: inherit"></label>'
        coche = f'<label style="display: flex; align-items: center; gap: 8px; font-size: 13.500px"><input type="checkbox" checked style="width: 16px; height: 16px; margin: 0; accent-color: {C["accent"]}">Casse</label>'
        icones = ''.join(f'<span style="width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 9px; background: {C["creux"]}">{ic(i, 20)}</span>' for i in IC)
        return f'''<section style="flex: 1; min-width: 0; box-sizing: border-box; padding: 44px 48px; background: {C['feuille']}; color: {C['encre']}; display: flex; flex-direction: column; gap: 34px"><h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.010em">{nom}</h1>
{st('Couleurs', rg(ech('table', 'Table') + ech('feuille', 'Feuille') + ech('trait', 'Trait') + ech('doux', 'Discret') + ech('encre', 'Encre')) + rg(ech('accent', 'Action') + ech('teinte', 'Choix') + ech('abricot', 'Écriture') + ech('brique', 'Étiquette') + ech('bleu', 'Étiquette')))}
{st('Lettres', f'<div style="font-size: 22px; font-weight: 650">Hanken Grotesk, pour l’outil</div><div style="font-family: {TX}; font-size: 22px">Literata, pour ce que vous écrivez</div><div style="font-size: 14px; color: {C["doux"]}">Interface{N}: 14 et 13 points. Texte{N}: 18,5 points, interligne 1,7, environ 64 signes par ligne.</div>')}
{st('Commandes', rg(b(f'{ic("plus", 16)}Nouveau texte', f'background: {C["accent"]}; color: {C["sur"]}') + b('Secondaire', f'border: 1px solid {C["fort"]}; box-sizing: border-box') + b('Discret', f'color: {C["doux"]}')) + rg(interrupteur(True, 'Activé') + interrupteur(False, 'Désactivé') + coche + champ, 18) + rg(vues('Texte') + liste('Statut', 'Premier jet', '150px'), 18) + rg(f'<span style="display: flex; align-items: center; gap: 10px; font-size: 13px">Séance{barre(64, C["abricot"], "120px")}</span><span style="display: flex; align-items: center; gap: 10px; font-size: 13px">Objectif{barre(82, None, "120px")}</span>', 26))}
{st('Icônes', rg(icones, 8))}</section>'''
    a, s = col(CLAIR, 'Clair'), col(SOMBRE, 'Sombre')
    C = CLAIR
    return f'<div style="width: 1440px; height: 990px; display: flex; font-family: {UI}; font-size: 14px; line-height: 1.4">{a}{s}</div>'


def page(titre_, corps, w=1440, h=900):
    corps = re.sub(r'(\d\.\d*?[1-9])0+(?=px|em|[; "])', r'\1', corps)
    corps = re.sub(r'(\d)\.0+(?=px|em)', r'\1', corps)
    return f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{titre_}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..750&amp;family=Literata:ital,opsz,wght@0,7..72,400..650;1,7..72,400..650&amp;display=swap">
<style>
body{{margin:0}}
a{{color:inherit}}a:hover{{color:inherit}}
.s:hover{{background:{C['survol']}!important}}.l:hover{{background:{C['creux']}!important}}.c:hover{{border-color:{C['fort']}!important}}
:focus-visible{{outline:2px solid {C['accent']};outline-offset:1px}}
.t{{border-collapse:separate;border-spacing:0;overflow:clip}}
@media(max-width:1260px){{.insp{{display:none!important}}.corps{{padding-right:14px}}}}
@media(max-width:1410px){{.p2{{display:none}}}}
</style>
</helmet>
{corps}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''


ECRANS = [('Main', 'Écrire', ecrire), ('Liege', 'Liège', liege), ('Plan', 'Plan', plan), ('Volets', 'Deux volets', volets), ('Rechercher', 'Rechercher ou agir', rechercher), ('Compiler', 'Compiler', compiler), ('Preferences', 'Préférences', preferences), ('Focus', 'Mode focus', focus), ('Accueil', 'Accueil', accueil), ('Menu', 'Menu', menu)]


def tout():
    global C
    SORTIE.mkdir(exist_ok=True)
    boards, ordre = {}, []
    for bloc, theme in enumerate((CLAIR, SOMBRE)):
        C = theme
        for i, (nom, tt, f) in enumerate(ECRANS):
            fichier = vers(nom)
            (SORTIE / fichier).write_text(page(f'{tt}{", sombre" if theme["nom"] else ""}', f()), encoding='utf-8')
            boards[fichier] = dict(x=bloc * 4800 + (i % 3) * 1520, y=(i // 3) * 1020, w=1440, h=900, title=tt + (' (sombre)' if theme['nom'] else ''), expand='fill', is_interactive=True)
            ordre.append(fichier)
    C = CLAIR
    (SORTIE / 'Fondations.dc.html').write_text(page('Fondations', fondations(), 1440, 990), encoding='utf-8')
    boards['Fondations.dc.html'] = dict(x=1520, y=3060, w=1440, h=990, title='Fondations')
    ordre.append('Fondations.dc.html')
    canevas = {'v': 3, 'createdOnFiles': {'v': 1, 'at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}, 'title': 'Catulla, nouvelle interface', 'launch': {'view': 'canvas'}, 'pages': [], 'boards': boards, 'order': ordre,
               'notes': {'clair': {'x': 0, 'y': -260, 'text': 'Thème clair', 'kind': 'title1', 'maxW': 4480}, 'sombre': {'x': 4800, 'y': -260, 'text': 'Thème sombre', 'kind': 'title1', 'maxW': 4480}}, 'designSystems': []}
    (SORTIE / 'canvas.json').write_text(json.dumps(canevas, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    tout()
    for f in sorted(SORTIE.iterdir()): print(f.name, f.stat().st_size)
