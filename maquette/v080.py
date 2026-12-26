#!/usr/bin/env python3
"""Planches de la 0.8.0 : réécrire, relire, et une interface allégée. Même vocabulaire que generer.py, une page à part dans le canevas.
usage : v080.py CANEVAS.json   (l'index lu en ligne : on n'y ajoute que nos clés)   écrit dans maquette/project/ ; --apercu DOSSIER : pages simples pour contrôle à l'œil."""
import json, pathlib, sys
import generer as G
from generer import F, N, TX, UI, ic, bouton, rond, touche, barre, pastille, interrupteur, titre, scene, par, feuille, vues, racine, fiche, choix, PLUIE, HANGAR, FICHES

# Passes de révision : lisibles sur la feuille, et distinctes aussi par leur clarté.
G.CLAIR.update(r1='#B3372B', r2='#2B5FA3', r3='#2E7440', r4='#7B3F9E', r5='#8F5600'); G.SOMBRE.update(r1='#F3A093', r2='#93BDF2', r3='#93D3A0', r4='#D3ADEE', r5='#E8BA6C')
G.IC.update({'oeil': 'M2.750 10C4.500 6.700 7 5 10 5s5.500 1.700 7.250 5c-1.750 3.300-4.250 5-7.250 5s-5.500-1.700-7.250-5zM10 7.750a2.250 2.250 0 1 1 0 4.500 2.250 2.250 0 0 1 0-4.500z', 'epingle': 'M7 3.500h6M8 3.500v5l-2.500 3h9L12 8.500v-5M10 11.500v5', 'fenetre': 'M4 7.500h9v9H4zM7 7.500v-4h9v9h-3',
             'monter': 'M6 12l4-4 4 4', 'etiquette': 'M3.500 4.500v5l7 7 6-6-7-7h-5zM6.700 7.200h.1', 'filtre': 'M3.500 5h13M6 10h8M8.500 15h3', 'ecrire': 'M4 16l.8-3.300L13.500 4l2.500 2.500-8.700 8.700zM12 5.500L14.500 8', 'copier': 'M7.500 7.500h9v9h-9zM12.500 7.500v-4h-9v9h4'})
c = lambda k: G.C[k]
flot = lambda plus='': f'box-sizing: border-box; border-radius: 13px; background: {c("flottant")}; border: 1px solid {c("trait")}; box-shadow: {c("haute")}; {plus}'
trait = lambda m='5px 11px': f'<div style="height: 1px; margin: {m}; background: {c("trait")}"></div>'
petit = lambda x, s='': f'<span style="font-size: 12.500px; color: {c("doux")}; {s}">{x}</span>'
sombre = lambda: bool(G.C['nom'])


def bandeau(insp=True, ouvert=False):
    """Le bandeau gagne une seule commande, l'espace de travail ; elle remplace le va-et-vient entre classeur, volets et inspecteur."""
    b = G.bandeau(insp); marque = bouton(f'{ic("livre", 17)}Compiler', f'display: flex; align-items: center; gap: 7px; height: 34px; padding: 0 13px 0 10px; border-radius: 8px; font-size: 13.500px; font-weight: 600; color: {c("accent")}', 'Compiler', classe='s')
    fond = f'background: {c("teinte")}; color: {c("accent")}; ' if ouvert else ''
    esp = bouton(f'{ic("ecrire", 16)}Écrire{ic("bas", 13, None if ouvert else c("doux"))}', f'display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 8px 0 10px; border-radius: 8px; font-size: 13.500px; font-weight: 550; {fond}', nom='Espace de travail', classe='' if ouvert else 's')
    assert marque in b; return b.replace(marque, esp + marque)


def fenetre(corps, bas, dessus='', insp=True, ouvert=False):
    return racine(f'{bandeau(insp, ouvert)}<div class="corps" style="flex: 1; min-height: 0; display: flex; gap: 0">{corps}</div>{bas}{dessus}')


def tete(chemin, active, outils='', court=False):
    return G.tete_feuille(chemin, active, outils, court)


def onglets(actif, l=320):
    r = ''
    for n, k in (('Fiche', ''), ('Notes', '2'), ('Versions', '3'), ('À côté', '2')):
        a = n == actif; st = f'background: {c("choisi")}; box-shadow: {c("ombre")}; font-weight: 650' if a else f'color: {c("doux")}'
        r += bouton(n + (f'<span style="font-weight: 400; font-size: 12px; color: {c("doux")}">{k}</span>' if k else ''), f'flex: 1 1 auto; height: 30px; display: flex; align-items: center; justify-content: center; gap: 5px; border-radius: 7px; font-size: 13px; {st}', plus=f' aria-pressed="{"true" if a else "false"}"')
    return f'<div style="display: flex; gap: 2px; padding: 3px; margin: 2px 4px 0 4px; border-radius: 10px; background: {c("survol")}">{r}</div>'


def inspecteur(actif='Fiche', dedans='', l=320):
    return f'<aside class="insp" aria-label="Inspecteur" style="width: {l}px; flex: none; box-sizing: border-box; padding: 0 8px; display: flex; flex-direction: column; gap: 16px; min-height: 0">{onglets(actif)}{dedans}</aside>'


def cadre(plus=''): return f'margin: 0 8px; padding: 10px 12px; border-radius: 9px; background: {c("feuille")}; border: 1px solid {c("trait")}; font-family: {TX}; font-size: 14px; line-height: 1.55; text-wrap: pretty; {plus}'


def fiche_insp(ouverte=False, nom="Le hangar", syn="Marthe ouvre le hangar et trouve la caisse. Elle n’ose pas encore y toucher.", coul=("brique", "Marthe"), but=(f"980 / 1{F}200 mots", 82), note=f"D’où vient l’odeur de pomme{F}? À reprendre dans «{N}La nuit du 12{N}».", mots=("clé", "hangar", "caisse")):
    """Moins de boutons : l'icône se change en cliquant dessus, une liste se modifie depuis la liste elle-même."""
    puce = lambda x: f'<span style="height: 26px; display: flex; align-items: center; padding: 0 10px; border-radius: 13px; background: {c("teinte")}; font-size: 12.500px">{x}</span>'
    et = f'<div style="position: relative">{G.prop("Étiquette", pastille(coul[0]) + coul[1])}' + (choix_etiquette() if ouverte else '') + '</div>'
    return f'''<div style="display: flex; align-items: center; gap: 4px; padding: 0 4px; font-size: 16px; font-weight: 650">{bouton(ic('page', 19, c('doux')), 'width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; border-radius: 7px', nom='Changer l’icône', classe='s')}{nom}</div>
<div style="{cadre()}">{syn}</div>
<div style="display: flex; flex-direction: column; gap: 1px">{et}{G.prop('Statut', 'Premier jet')}{G.prop('Objectif', but[0], False)}<div style="padding: 0 8px 6px 8px">{barre(but[1])}</div>
<div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 8px">{''.join(puce(x) for x in mots)}{bouton(ic('plus', 14), f'width: 26px; height: 26px; box-sizing: border-box; border: 1px dashed {c("fort")}; border-radius: 13px; display: flex; align-items: center; justify-content: center; color: {c("doux")}', nom='Ajouter un mot-clé')}</div></div>
<div style="display: flex; flex-direction: column; gap: 8px">{titre('Notes de travail')}<div style="{cadre('min-height: 118px')}">{note}</div></div>
{bouton(f'<span>Compilation</span><span style="display: flex; align-items: center; gap: 7px; color: {c("doux")}; font-weight: 400">Scène, incluse{ic("droite", 13)}</span>', f'margin: 0 0 0 0; min-height: 40px; display: flex; align-items: center; justify-content: space-between; padding: 0 8px; border-top: 1px solid {c("trait")}; font-size: 13.500px; font-weight: 550', classe='s')}'''


def entree(n, k='', fl=False, a=False, pt=None, coche=None, icone=None):
    g = (f'<span style="width: 15px; flex: none; color: {c("accent")}">{ic("coche", 15) if coche else ""}</span>' if coche is not None else '') + (ic(icone, 17, None if a else c('doux')) if icone else '') + (pastille(pt) if pt else '')
    return bouton(f'{g}<span style="flex: 1">{n}</span>{ic("droite", 14, c("doux")) if fl else touche(k) if k else ""}', f'width: 100%; box-sizing: border-box; height: 33px; display: flex; align-items: center; gap: 9px; padding: 0 {8 if fl else 11}px 0 11px; border-radius: 7px; font-size: 13.500px; white-space: nowrap; {"background: " + c("teinte") + "; color: " + c("accent") + "; font-weight: 650" if a else ""}', classe='' if a else 's')


def choix_etiquette():
    return f'<div role="menu" aria-label="Étiquette" style="position: absolute; right: 4px; top: 36px; width: 236px; padding: 6px; z-index: 3; {flot()}">{entree("Marthe", pt="brique", coche=True)}{entree("Le douanier", pt="bleu", coche=False)}{entree("Aucune", coche=False)}{trait()}{entree("Modifier les étiquettes…")}</div>'


def pied(passe=None, ouvert=False, **k):
    p = G.pied(**k)
    if passe is None: return p
    fond = f'background: {c("teinte")}; color: {c("accent")}; ' if ouvert else ''
    b = bouton(f'{pastille(passe)}Deuxième jet{ic("bas", 13)}', f'display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 8px; border-radius: 6px; {fond}', nom='Révision en cours', classe='' if ouvert else 's')
    return p.replace('<span>Le hangar, 980 mots</span>', f'{b}<span>Le hangar, 980 mots</span>')


VISITE = [f'—{N}Vous avez trouvé, dit-il.', 'Ce n’était pas une question. Il se tenait dans la porte, le registre sous le bras, et il regardait lentement la caisse.', f'—{N}Vous saviez ce qu’il y avait là{F}?', f'—{N}Je note ce qui entre. Pas ce qui reste.', 'Marthe referma doucement la porte derrière lui. Dehors, la grue grinçait.']


# ——— Écrans ———
def relire():
    pale = '#77837D' if not sombre() else '#76837D'
    def dial(x, premier=False):
        if not x.startswith('—'): return par(x, premier, f'color: {pale}')
        return par(x.replace(' dit-il.', f' <span style="color: {pale}">dit-il.</span>').replace(', dit Marthe. Le', f', <span style="color: {pale}">dit Marthe.</span> Le'), premier, f'color: {c("encre")}')
    s1 = scene('La pluie', 'brique', 'Relu', ''.join(dial(x, i == 0) for i, x in enumerate(PLUIE))); s2 = scene('Une visite', 'bleu', 'Premier jet', ''.join(dial(x, i == 0) for i, x in enumerate(VISITE)))
    puces = ''.join(bouton(n, f'height: 28px; display: flex; align-items: center; padding: 0 11px; border-radius: 14px; font-size: 13px; ' + (f'background: {c("accent")}; color: {c("sur")}; font-weight: 600' if a else f'box-sizing: border-box; border: 1px solid {c("trait")}'), plus=f' aria-pressed="{"true" if a else "false"}"', classe='' if a else 's') for n, a in (('Dialogues', 1), ('Narration', 0), ('Adverbes', 0), ('Phrases longues', 0), ('Répétitions', 0)))
    bande = f'<div role="toolbar" aria-label="Relire" style="height: 46px; flex: none; display: flex; align-items: center; gap: 6px; padding: 0 8px 0 14px; border-bottom: 1px solid {c("trait")}; background: {c("creux")}">{puces}<span style="flex: 1; text-align: right; padding-right: 6px; font-size: 13px; color: {c("doux")}; white-space: nowrap; font-variant-numeric: tabular-nums">5 répliques, 11{N}%</span>{rond("monter", "Passage précédent", t=30)}{rond("bas", "Passage suivant", t=30)}{rond("fermer", "Fermer", t=30, i=16)}</div>'
    txt = f'<div style="flex: 1; min-height: 0; overflow: hidden; display: flex; justify-content: center"><div style="width: 756px; margin-right: 34px; padding-top: 34px; display: flex; flex-direction: column; gap: 54px">{s1}{s2}</div></div>'
    return fenetre(G.classeur(courant='Une visite') + feuille(tete(['Première partie', 'Le port'], 'Texte', rond('oeil', 'Relire', actif=True, t=32)) + bande + txt) + inspecteur('Fiche', fiche_insp(nom='Une visite', syn='Le douanier passe la voir. Il dit qu’il ne voit rien, et regarde la caisse.', coul=('bleu', 'Le douanier'), but=(f'1{F}415 / 1{F}400 mots', 100), note='Il ne pose aucune question. C’est elle qui devrait s’en étonner.', mots=('registre', 'caisse'))), pied(doc='Une visite', mots=f'1{F}415'))


def reviser():
    r = lambda x: f'<span style="color: {c("r2")}">{x}</span>'; v = lambda x: f'<span style="color: {c("r1")}">{x}</span>'
    curs = f'<span style="display: inline-block; width: 2px; height: 1.150em; vertical-align: -0.200em; margin-left: 1px; background: {c("abricot")}"></span>'
    s1 = scene('La pluie', 'brique', 'Relu', par(PLUIE[0].replace('bord à bord, et', v('si près qu’on aurait pu passer de l’un à l’autre, et')), True) + par(PLUIE[1]) + par(PLUIE[2]))
    s2 = scene('Le hangar', 'brique', 'Deuxième jet', par(HANGAR[0] + ' À l’intérieur, l’obscurité sentait le goudron et la pomme. ' + r('Une odeur de cuisine, presque, dans un lieu où personne n’avait jamais cuisiné. ') + 'Marthe attendit que ses yeux s’habituent, puis elle vit la caisse.', True) + par(HANGAR[2]) + par('Elle en fit le tour deux fois. ' + r('La seconde, elle garda une main sur le bois.') + curs) + par(HANGAR[3].replace('Elle en fit le tour deux fois. ', '')))
    passe = lambda k, n, m, a=False: bouton(f'<span style="width: 15px; flex: none; color: {c("accent")}">{ic("coche", 15) if a else ""}</span>{pastille(k, 11)}<span style="flex: 1; {"font-weight: 650" if a else ""}">{n}</span>{petit(m)}', 'width: 100%; box-sizing: border-box; height: 36px; display: flex; align-items: center; gap: 9px; padding: 0 11px; border-radius: 7px; font-size: 13.500px', classe='s')
    pop = f'''<div role="dialog" aria-label="Révision" style="position: absolute; left: 14px; bottom: 44px; width: 336px; padding: 8px; z-index: 3; {flot()}"><div style="display: flex; align-items: center; justify-content: space-between; padding: 6px 11px 8px 11px; font-size: 14px; font-weight: 650">Colorer ce que j’écris{interrupteur(True, 'Colorer ce que j’écris')}</div>{trait('0 11px 5px 11px')}
{passe('r1', 'Relecture de Claire', '118 mots')}{passe('r2', 'Deuxième jet', '1' + F + '204 mots', True)}{entree('Nouvelle passe…', icone='plus')}{trait()}{entree('Passage suivant de cette passe', 'F8')}{entree('Comparer avec l’état d’avant…')}{entree('Retirer les couleurs…')}</div>'''
    txt = f'<div style="flex: 1; min-height: 0; overflow: hidden; display: flex; justify-content: center"><div style="width: 756px; margin-right: 34px; padding-top: 38px; display: flex; flex-direction: column; gap: 62px">{s1}{s2}</div></div>'
    return fenetre(G.classeur() + feuille(tete(['Première partie', 'Le port'], 'Texte', rond('oeil', 'Relire', t=32)) + txt) + inspecteur('Fiche', fiche_insp()), pied('r2', True), pop)


def portrait(k, t=84, r=9):
    """Petits portraits dessinés, à la place des photos que l'on y déposera."""
    fond, peau, cheveux, habit, extra = {'marthe': ('#C9D6CF', '#E3B99A', '#5B3A2B', '#A8442F', 'M28 40c0-15 9-24 22-24s22 9 22 24c0 6-1 14-3 20-2-10-5-17-10-21-8 4-18 5-26 3-1 5-2 11-3 18-2-6-2-14-2-20z'), 'paul': ('#B9C8D6', '#D9A680', '#8A8F92', '#35628F', 'M31 36c0-12 8-19 19-19s19 7 19 19l-3 5c-1-6-3-9-5-10-7 2-16 2-22 0-2 1-4 4-5 10z'), 'tante': ('#DCCDB8', '#E6C3A8', '#D9D6CF', '#54625C', 'M50 8c6 0 9 4 8 8 9 2 15 10 15 20l-4 4c-2-8-6-12-10-13-6 3-13 3-19 0-4 1-8 5-10 13l-4-4c0-10 6-18 15-20-1-4 3-8 9-8z'), 'notaire': ('#CBC7D6', '#C98F6B', '#2B2522', '#2B3330', 'M31 34c0-10 8-17 19-17s19 7 19 17l-2 4c-3-7-9-10-17-10s-14 3-17 10z')}[k]
    return f'<svg role="img" aria-label="Portrait" width="{t}" height="{t}" viewBox="0 0 100 100" style="display: block; flex: none; border-radius: {r}px"><rect width="100" height="100" fill="{fond}"></rect><path d="M12 100c2-20 16-29 38-29s36 9 38 29z" fill="{habit}"></path><path d="M42 58h16v14c-4 5-12 5-16 0z" fill="{peau}"></path><path d="M42 62c5 4 11 4 16 0v5c-5 4-11 4-16 0z" fill="rgba(0,0,0,.12)"></path><ellipse cx="50" cy="43" rx="17" ry="20" fill="{peau}"></ellipse><path d="{extra}" fill="{cheveux}"></path><path d="M43 44h.1M57 44h.1" stroke="#2B2522" stroke-width="3.400" stroke-linecap="round"></path><path d="M46 54c3 1.500 5 1.500 8 0" stroke="#2B2522" stroke-width="1.600" fill="none" stroke-linecap="round"></path></svg>'


def carte(l=300, h=150):
    e = '#DCE6EA' if not sombre() else '#22313A'; t = '#EFE9DC' if not sombre() else '#3A382F'; q = '#B9B2A0' if not sombre() else '#6A6655'; x = '#3C4A45' if not sombre() else '#D3DBD6'
    m = lambda a, b, s: f'<text x="{a}" y="{b}" font-family="{TX.replace(chr(39), "")}" font-size="11" font-style="italic" fill="{x}">{s}</text>'
    return f'<svg role="img" aria-label="Carte du port" width="100%" viewBox="0 0 300 150" style="display: block; border-radius: 7px"><rect width="300" height="150" fill="{e}"></rect><path d="M0 0H300V44C262 50 238 40 212 52 190 62 186 86 160 90 120 96 96 78 60 88 36 94 18 110 0 112z" fill="{t}"></path><path d="M212 52l46 58M160 90l22 40" stroke="{q}" stroke-width="7" stroke-linecap="round"></path><path d="M20 128c14-6 24-6 38 0M96 124c14-6 24-6 38 0M216 134c10-5 18-5 28 0" stroke="{q}" stroke-width="1.500" fill="none" stroke-linecap="round"></path><path d="M112 56h26v18h-26zM150 44h18v14h-18z" fill="{q}"></path><path d="M112 56h26v18h-26z" fill="{c("brique")}"></path><path d="M196 60v-22h18" stroke="{x}" stroke-width="2.500" fill="none"></path>{m(98, 49, "Le hangar")}{m(196, 30, "La grue")}{m(14, 60, "La douane")}<path d="M24 66h20v13h-20z" fill="{q}"></path></svg>'


def acote():
    ch = lambda i, n, a: bouton(f'{ic(i, 15, None if a else c("doux"))}{n}', f'height: 28px; box-sizing: border-box; display: flex; align-items: center; gap: 6px; padding: 0 10px 0 8px; border-radius: 14px; font-size: 13px; ' + (f'background: {c("teinte")}; color: {c("accent")}; font-weight: 600' if a else f'border: 1px solid {c("trait")}'), plus=f' aria-pressed="{"true" if a else "false"}"', classe='' if a else 's')
    def bloc(i, n, corps, h=''): return f'<section aria-label="{n}" style="margin: 0 6px; border-radius: 11px; background: {c("feuille")}; border: 1px solid {c("trait")}; box-shadow: {c("ombre")}; display: flex; flex-direction: column; min-height: 0; overflow: hidden; {h}"><div style="height: 40px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; font-size: 14px; font-weight: 650">{ic(i, 17, c("doux"))}<span style="flex: 1">{n}</span>{rond("ouvrir", "Ouvrir dans le volet", t=28, i=15)}{rond("fenetre", "Détacher dans une fenêtre", t=28, i=15)}{rond("fermer", "Retirer d’ici", t=28, i=14)}</div>{corps}</section>'
    marthe = f'<div style="padding: 2px 14px 16px 14px; display: flex; flex-direction: column; gap: 11px; overflow: hidden"><div style="display: flex; gap: 13px; align-items: center">{portrait("marthe")}<div style="font-size: 13.500px; line-height: 1.5; color: {c("doux")}; text-wrap: pretty">Quarante ans, têtue. Correctrice à Rennes. N’a pas revu le port depuis l’enterrement de sa mère.</div></div><div style="font-family: {TX}; font-size: 14.500px; line-height: 1.6; text-wrap: pretty"><p style="margin: 0">Elle compte tout{N}: les marches, les bornes, les silences. Elle ne ment jamais, mais elle dit volontiers qu’elle ne sait pas.</p><p style="margin: 8px 0 0 0"><strong>Ce qu’elle porte.</strong> Un caban d’homme, trop large. La clé, toujours dans la poche gauche.</p><p style="margin: 8px 0 0 0"><strong>Ce qu’elle ignore.</strong> Que sa tante louait le hangar au douanier.</p></div></div>'
    dedans = f'''<div style="display: flex; flex-wrap: wrap; gap: 6px; padding: 0 6px">{ch('personnage', 'Marthe', 1)}{ch('image', 'Carte du port', 1)}{ch('personnage', 'Le douanier', 0)}{ch('lien', 'Horaires des marées', 0)}{bouton(ic('plus', 15), f'width: 28px; height: 28px; box-sizing: border-box; border: 1px dashed {c("fort")}; border-radius: 14px; display: flex; align-items: center; justify-content: center; color: {c("doux")}', nom='Ajouter à côté')}</div>
{bloc('personnage', 'Marthe', marthe)}{bloc('image', 'Carte du port', f'<div style="padding: 0 10px 10px 10px">{carte()}</div>')}'''
    t = G.texte_continu().replace(G.bulle(), '').replace('margin-right: 34px; ', 'margin-right: 24px; ')
    return fenetre(G.classeur() + feuille(tete(['Première partie', 'Le port'], 'Texte', rond('oeil', 'Relire', t=32))
                   + t) + inspecteur('À côté', dedans, 372), pied())


def plan_mini(k):
    """Vignettes des espaces : la disposition se lit avant son nom."""
    b = lambda x, y, l, h, f: f'<rect x="{x}" y="{y}" width="{l}" height="{h}" rx="2" fill="{c(f)}"></rect>'
    l = lambda x, y, w: ''.join(f'<rect x="{x}" y="{y + i * 5}" width="{w if i % 3 < 2 else w * .6}" height="1.800" rx=".9" fill="{c("fort")}"></rect>' for i in range(5))
    f4 = lambda x, y: ''.join(f'<rect x="{x + (i % 2) * 13}" y="{y + (i // 2) * 11}" width="11" height="9" rx="1.500" fill="{c("teinte")}" stroke="{c("fort")}" stroke-width=".8"></rect>' for i in range(4))
    d = {'ecrire': b(3, 6, 14, 36, 'rail') + b(19, 6, 34, 36, 'feuille') + l(24, 12, 24) + b(55, 6, 14, 36, 'rail'), 'construire': b(3, 6, 14, 36, 'rail') + b(19, 6, 30, 36, 'feuille') + f4(21.5, 10) + b(51, 6, 18, 36, 'feuille') + l(54, 12, 12), 'relire': b(3, 6, 48, 36, 'feuille') + l(12, 12, 30) + b(53, 6, 16, 36, 'rail'), 'nuit': b(3, 6, 66, 36, 'feuille') + l(22, 12, 28)}[k]
    return f'<svg aria-hidden="true" width="72" height="48" viewBox="0 0 72 48" style="flex: none; display: block; border-radius: 6px; background: {c("table")}; border: 1px solid {c("trait")}">{d}</svg>'


def espaces():
    def e(k, n, d, t, a=False): return bouton(f'{plan_mini(k)}<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 14px; font-weight: 650">{n}</span>{petit(d)}</span>{touche(t)}', f'width: 100%; box-sizing: border-box; min-height: 64px; display: flex; align-items: center; gap: 13px; padding: 7px 12px 7px 8px; border-radius: 10px; {"background: " + c("teinte") if a else ""}', classe='' if a else 's')
    pop = f'<div role="menu" aria-label="Espace de travail" style="position: absolute; right: 232px; top: 50px; width: 396px; padding: 7px; z-index: 3; {flot()}">{e("ecrire", "Écrire", "Le texte, sa fiche à droite", "Ctrl+Alt+1", True)}{e("construire", "Construire", "Le liège et le texte côte à côte", "Ctrl+Alt+2")}{e("relire", "Relire", "Le texte et vos remarques", "Ctrl+Alt+3")}{e("nuit", "Le soir", "La vôtre{0}: page seule, sombre".format(N), "Ctrl+Alt+4")}{trait("6px 11px")}{entree("Garder la disposition actuelle…", icone="plus")}{entree("Renommer, retirer…")}</div>'
    return fenetre(G.classeur() + feuille(tete(['Première partie', 'Le port'], 'Texte', rond('oeil', 'Relire', t=32)) + G.texte_continu().replace(G.bulle(), '')) + inspecteur('Fiche', fiche_insp()), pied(), pop, ouvert=True)


def affichage(ouvert=False, filtre=False):
    fond = f'background: {c("teinte")}; color: {c("accent")}; font-weight: 600; ' if ouvert else f'color: {c("doux")}; '
    return bouton(f'{ic("reglages", 17)}Affichage', f'height: 32px; display: flex; align-items: center; gap: 7px; padding: 0 11px 0 9px; border-radius: 8px; font-size: 13px; {fond}', classe='' if ouvert else 's')


def liege():
    rang = lambda n, x: f'<div style="min-height: 42px; display: flex; align-items: center; justify-content: space-between; gap: 14px; font-size: 13.500px">{n}{x}</div>'
    bas = lambda n, a: f'<label style="display: flex; align-items: center; gap: 8px; font-size: 13.500px; height: 30px"><input type="checkbox" {"checked " if a else ""}style="width: 16px; height: 16px; margin: 0; accent-color: {c("accent")}">{n}</label>'
    puce = lambda x, a, pt=None: bouton((pastille(pt, 8) if pt else '') + x, 'height: 28px; box-sizing: border-box; display: flex; align-items: center; gap: 6px; padding: 0 11px; border-radius: 14px; font-size: 13px; ' + (f'background: {c("teinte")}; color: {c("accent")}; font-weight: 600' if a else f'border: 1px solid {c("trait")}'), plus=f' aria-pressed="{"true" if a else "false"}"', classe='' if a else 's')
    pop = f'''<div role="dialog" aria-label="Affichage du liège" style="position: absolute; right: 26px; top: 108px; width: 420px; padding: 14px 18px 16px 18px; z-index: 3; {flot()}">
{rang('Ranger', choix('Ranger', ['Dans l’ordre', 'Librement', 'En colonnes'], 0))}{rang('Taille', f'<input type="range" min="1" max="5" value="3" aria-label="Taille des fiches" style="width: 200px; accent-color: {c("accent")}">')}
{trait('8px 0')}<div style="font-size: 13px; font-weight: 650; padding: 4px 0">Sur chaque fiche</div><div style="display: grid; grid-template-columns: 1fr 1fr; column-gap: 14px">{bas('Étiquette', 1)}{bas('Image', 1)}{bas('Statut en tampon', 0)}{bas('Mots-clés', 0)}{bas('Numéro', 1)}{bas('Objectif', 1)}</div>
{trait('8px 0')}<div style="font-size: 13px; font-weight: 650; padding: 4px 0 8px 0">Ne montrer que</div><div style="display: flex; flex-wrap: wrap; gap: 6px">{puce('Marthe', 1, 'brique')}{puce('Le douanier', 0, 'bleu')}{puce('Premier jet', 0)}{puce('À relire', 0)}{puce('Un mot…', 0)}</div></div>'''
    actifs = f'<div style="height: 42px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 14px 0 24px; font-size: 13px; color: {c("doux")}"><span>2 fiches sur 5</span>{bouton(f"{pastille("brique", 8)}Marthe{ic("fermer", 13)}", f"height: 26px; display: flex; align-items: center; gap: 6px; padding: 0 8px 0 10px; border-radius: 13px; background: {c("teinte")}; color: {c("accent")}; font-weight: 600", nom="Retirer ce filtre")}</div>'
    g = f'<div style="flex: 1; min-height: 0; overflow: hidden; padding: 0 24px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px 20px; align-content: start">{"".join(fiche(*f, choisie=f[1] == "Le hangar") for f in FICHES[:2])}</div>'
    return fenetre(G.classeur() + feuille(tete(['Première partie', 'Le port'], 'Liège', affichage(True)) + actifs + g, c('creux'), 'margin-right: 14px') , pied(style='5 fiches', texte=False), pop, insp=False)


def personnages():
    P = [('marthe', 'Marthe', 'Quarante ans, têtue. Correctrice. Compte tout, même les silences.', '14 scènes'), ('paul', 'Le douanier', 'Tient le registre depuis trente ans. Ne ment que par omission.', '9 scènes'), ('tante', 'Tante Odile', 'Morte avant la première page. Tout le monde l’a mal connue.', '6 scènes'), ('notaire', 'Maître Kerviel', 'S’excuse avant de parler. Sait ce que contient la caisse.', '2 scènes')]
    f = lambda k, n, s, m, a=False: f'<article style="box-sizing: border-box; {"border: 2px solid " + c("accent") + "; padding: 13px" if a else "border: 1px solid " + c("trait") + "; padding: 14px"}; border-radius: 12px; background: {c("flottant")}; box-shadow: {c("ombre")}; display: flex; gap: 16px">{portrait(k, 112, 9)}<div style="min-width: 0; display: flex; flex-direction: column; gap: 6px"><span style="font-size: 15.500px; font-weight: 650">{n}</span><span style="flex: 1; font-family: {TX}; font-size: 14.500px; line-height: 1.5; text-wrap: pretty">{s}</span>{petit(m)}</div></article>'
    neuf = bouton(f'{ic("plus", 20)}Nouveau personnage', f'height: 140px; box-sizing: border-box; border: 1.500px dashed {c("fort")}; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; font-size: 13.500px; color: {c("doux")}')
    g = f'<div style="flex: 1; min-height: 0; overflow: hidden; padding: 24px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-content: start">{"".join(f(*p, a=p[0] == "marthe") for p in P)}{neuf}</div>'
    cl = G.classeur('Personnages', '', [(0, 'dossier', 'Personnages', '', None, 2), (0, 'dossier', 'Lieux', '', None, 2), (0, 'image', 'Carte du port', '', None, 0)])
    dep = lambda n, t: f'<div style="display: flex; justify-content: space-between; gap: 10px; min-height: 32px; align-items: center; padding: 0 8px; font-size: 13.500px"><span>{n}</span>{petit(t)}</div>'
    insp = f'<div style="display: flex; align-items: center; gap: 8px; padding: 0 8px; font-size: 16px; font-weight: 650">{ic("personnage", 19, c("doux"))}Marthe</div><div style="padding: 0 8px; position: relative">{portrait("marthe", 288, 11).replace("height=" + chr(34) + "288" + chr(34), "height=" + chr(34) + "210" + chr(34)).replace("viewBox", "preserveAspectRatio=" + chr(34) + "xMidYMid slice" + chr(34) + " viewBox")}<span style="position: absolute; right: 18px; bottom: 10px; display: flex; border-radius: 9px; background: {c("flottant")}; box-shadow: {c("ombre")}">{bouton("Changer l’image…", "height: 32px; display: flex; align-items: center; padding: 0 12px; font-size: 13px; font-weight: 550")}</span></div><div style="{cadre()}">Quarante ans, têtue. Correctrice. Compte tout, même les silences.</div><div>{titre("Paraît dans")}<div style="padding-top: 4px">{dep("La pluie", "4 fois")}{dep("Le hangar", "3 fois")}{dep("Une visite", "2 fois")}{dep("La grue", "1 fois")}</div></div>'
    return fenetre(cl + feuille(tete(['Recherche', 'Personnages'], 'Liège', affichage()) + g, c('creux')) + inspecteur('Fiche', insp), pied(style='4 fiches', doc='Personnages', mots=f'1{F}930', texte=False))


def menus():
    m = f'<div role="menu" aria-label="Le hangar" style="position: absolute; left: 150px; top: 240px; width: 300px; padding: 6px; z-index: 3; {flot()}">{entree("Nouveau", fl=True, icone="plus")}{entree("Renommer", "F2", icone="ecrire")}{entree("Étiquette et statut", fl=True, icone="etiquette", a=True)}{trait()}{entree("Déplacer vers", fl=True, icone="dossier")}{entree("Dupliquer", "Ctrl+D", icone="copier")}{entree("Scinder, fusionner, grouper", fl=True, icone="scinder")}{trait()}{entree("Ouvrir dans l’autre volet", "Ctrl+Alt+A", icone="ouvrir")}{entree("Garder à côté", icone="epingle")}{entree("Prendre une version", "Ctrl+5", icone="horloge")}{trait()}{entree("Autres actions", fl=True, icone="plusieurs")}{entree("Mettre à la corbeille", "Suppr", icone="corbeille")}</div>'
    s = f'<div role="menu" aria-label="Étiquette et statut" style="position: absolute; left: 454px; top: 300px; width: 226px; padding: 6px; z-index: 4; {flot()}">{entree("Marthe", pt="brique", coche=True)}{entree("Le douanier", pt="bleu", coche=False)}{trait()}{entree("À écrire", coche=False)}{entree("Premier jet", coche=True)}{entree("À relire", coche=False)}{entree("Relu", coche=False)}{trait()}{entree("Modifier ces listes…")}</div>'
    return fenetre(G.classeur('Le hangar') + feuille(tete(['Première partie', 'Le port'], 'Texte', rond('oeil', 'Relire', t=32)) + G.texte_continu().replace(G.bulle(), '')) + inspecteur('Fiche', fiche_insp(True)), pied(), m + s)


def versions():
    def v(n, d, m, a=False, coche=False): return f'<div style="display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 10px; border-radius: 9px; {"background: " + c("teinte") if a else ""}"><input type="checkbox" aria-label="{n}" {"checked " if coche else ""}style="width: 16px; height: 16px; margin: 0; flex: none; accent-color: {c("accent")}"><span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px"><span style="font-size: 14px; {"font-weight: 650" if a else ""}">{n}</span>{petit(d)}</span>{petit(m, "font-variant-numeric: tabular-nums")}</div>'
    g = lambda n, k: f'<div style="display: flex; justify-content: space-between; padding: 14px 10px 5px 10px; font-size: 13px; font-weight: 650">{n}{petit(k, "font-weight: 400")}</div>'
    moins = lambda x: f'<del style="color: {c("r1")}; text-decoration-thickness: 1px">{x}</del>'; plus = lambda x: f'<ins style="color: {c("r3")}; text-decoration: none; background: {c("teinte")}; border-radius: 3px">{x}</ins>'
    txt = par(HANGAR[0] + ' À l’intérieur, ' + moins('il faisait noir et ça sentait le goudron.') + ' ' + plus('l’obscurité sentait le goudron et la pomme.') + ' Marthe attendit que ses yeux s’habituent, puis elle vit la caisse.', True) + par(HANGAR[2]) + par('Elle en fit le tour deux fois. Le bois était neuf, ' + moins('comme le cadenas.') + ' ' + plus('le cadenas aussi.') + ' Quelqu’un était venu ici avant l’hiver' + plus(', et ce quelqu’un avait balayé en partant') + '.')
    b = lambda x, s='', i=None: bouton((ic(i, 16) if i else '') + x, f'height: 34px; box-sizing: border-box; display: flex; align-items: center; gap: 7px; padding: 0 14px; border-radius: 9px; font-size: 13.500px; font-weight: 550; {s or "border: 1px solid " + c("fort")}')
    dlg = f'''<div style="position: absolute; inset: 0; background: {c('voile')}; display: flex; justify-content: center; align-items: center"><div role="dialog" aria-label="Versions" style="width: 1080px; height: 700px; {flot('border-radius: 16px; overflow: hidden; display: flex; flex-direction: column')}">
<div style="height: 60px; flex: none; display: flex; align-items: center; gap: 16px; padding: 0 14px 0 22px; border-bottom: 1px solid {c('trait')}"><h2 style="margin: 0; font-size: 18px; font-weight: 700">Versions</h2><label style="flex: 1; max-width: 300px; height: 34px; box-sizing: border-box; display: flex; align-items: center; gap: 8px; padding: 0 11px; border-radius: 9px; border: 1px solid {c('trait')}; background: {c('champ')}; color: {c('doux')}">{ic('chercher', 16)}<input type="text" aria-label="Chercher une version" placeholder="Titre ou nom de version" style="flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; font-size: 13.500px; color: {c('encre')}"></label>{G.choix('Portée', ['Ce chapitre', 'Tout le projet'], 1)}<span style="flex: 1"></span>{rond('fermer', 'Fermer', t=32, i=16)}</div>
<div style="flex: 1; min-height: 0; display: flex"><div style="width: 392px; flex: none; box-sizing: border-box; padding: 0 10px; border-right: 1px solid {c('trait')}; background: {c('creux')}; overflow: hidden">
{g('Avant le deuxième jet', '12 documents, hier')}{v('Le hangar', 'Prise en commençant la passe', '912 mots', True)}{v('La pluie', 'Prise en commençant la passe', f'1{F}188 mots')}{v('Une visite', 'Prise en commençant la passe', f'1{F}415 mots')}{bouton(f'Voir les 9 autres{ic("bas", 13)}', f'height: 32px; display: flex; align-items: center; gap: 6px; padding: 0 10px 0 36px; border-radius: 8px; font-size: 13px; color: {c("accent")}; font-weight: 550', classe='s')}
{g('Prises à la main', '2')}{v('Le hangar', 'Avant coupe, 12 décembre', f'1{F}240 mots')}{v('Le registre', 'Fin alternative, 9 décembre', '702 mots')}
{g('Avant un remplacement', '2, automatiques')}{v('La pluie', 'Douanier par gabelou, 2 décembre', f'1{F}201 mots', coche=True)}{v('Au large', 'Douanier par gabelou, 2 décembre', f'2{F}633 mots', coche=True)}</div>
<div style="flex: 1; min-width: 0; display: flex; flex-direction: column"><div style="height: 50px; flex: none; display: flex; align-items: center; justify-content: space-between; padding: 0 16px 0 28px; font-size: 14px"><span><strong style="font-weight: 650">Le hangar</strong>{petit('comparé au texte actuel', 'padding-left: 9px')}</span>{petit('2 passages coupés, 3 ajoutés')}</div><div style="flex: 1; min-height: 0; overflow: hidden; padding: 12px 60px 0 28px; font-family: {TX}; font-size: 17px; line-height: 1.7">{txt}</div></div></div>
<div style="height: 62px; flex: none; display: flex; align-items: center; gap: 9px; padding: 0 16px; border-top: 1px solid {c('trait')}">{b('Supprimer les 2 cochées…', f"color: {c('r1')}", 'corbeille')}<span style="flex: 1"></span>{b('Lire dans l’autre volet')}{b('Rétablir cette version', f"background: {c('accent')}; color: {c('sur')}; font-weight: 600")}</div></div></div>'''
    base = fenetre(G.classeur() + feuille(tete(['Première partie', 'Le port'], 'Texte', rond('oeil', 'Relire', t=32)) + G.texte_continu().replace(G.bulle(), '')) + inspecteur('Fiche', fiche_insp()), pied(), dlg)
    return base


ECRANS = [('Relire', 'Relire un seul aspect', relire), ('Reviser', 'Réviser en couleurs', reviser), ('ACote', 'À côté du texte', acote), ('Versions', 'Toutes les versions', versions), ('Espaces', 'Espaces de travail', espaces), ('LiegeAllege', 'Liège allégé', liege), ('Personnages', 'Personnages en images', personnages), ('MenusCourts', 'Menus et fiche raccourcis', menus)]
PAGE = 'v080'


def tout(index):
    boards = index['boards']; ordre = index['order']; pages = index.setdefault('pages', []); ecrits = []
    if not any(p['id'] == PAGE for p in pages): pages[:] = [{'id': 'interface', 'name': 'Interface, validée'}, {'id': PAGE, 'name': '0.8.0, à valider'}]
    for bloc, theme in enumerate((G.CLAIR, G.SOMBRE)):
        G.C = theme
        for i, (nom, tt, f) in enumerate(ECRANS):
            fichier = f'{nom}{theme["nom"]}.dc.html'; (G.SORTIE / fichier).write_text(G.page(f'{tt}{", sombre" if theme["nom"] else ""}', f()), encoding='utf-8'); ecrits.append(fichier)
            boards.setdefault(fichier, dict(x=(i % 4) * 1520, y=(i // 4) * 1020 + bloc * 2460, w=1440, h=900, title=tt + (' (sombre)' if theme['nom'] else ''), expand='fill', is_interactive=True, page=PAGE))
            if fichier not in ordre: ordre.append(fichier)
    G.C = G.CLAIR; index['notes'].setdefault('v080-clair', dict(x=0, y=-260, text='0.8.0 : réécrire, relire, alléger', kind='title1', maxW=6000, page=PAGE)); index['notes'].setdefault('v080-sombre', dict(x=0, y=2200, text='Les mêmes en sombre', kind='title1', maxW=6000, page=PAGE)); index['launch'] = {'view': 'canvas', 'page': PAGE}
    if 'noteOrder' in index: index['noteOrder'] = [n for n in ('v080-clair', 'v080-sombre') if n not in index['noteOrder']] + index['noteOrder']
    # Écrit comme la page l'écrit (clés triées, retrait de 2) : une ligne venue d'elle reste la même au caractère près, sinon l'envoi est refusé.
    for k in ('boards', 'notes'): index[k] = {n: dict(sorted(v.items())) for n, v in sorted(index[k].items())}
    (G.SORTIE / 'canvas.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'); return ecrits


def apercu(dossier):
    d = pathlib.Path(dossier); d.mkdir(parents=True, exist_ok=True)
    for theme in (G.CLAIR, G.SOMBRE):
        G.C = theme
        for nom, tt, f in ECRANS:
            t = G.page(tt, f()); style = t[t.index('<style>'):t.index('</style>') + 8]; corps = t[t.index('</helmet>') + 9:t.index('</x-dc>')]; (d / f'{nom}{theme["nom"]}.html').write_text(f'<!doctype html><html lang="fr"><meta charset="utf-8"><title>{tt}</title>{style}{corps}</html>', encoding='utf-8')
    G.C = G.CLAIR


if __name__ == '__main__':
    if sys.argv[1] == '--apercu': apercu(sys.argv[2])
    else: print('\n'.join(tout(json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')))))
