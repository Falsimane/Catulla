#!/usr/bin/env python3
"""Planches des menus raccourcis (page « Menus, à valider » du canevas). Noms et raccourcis viennent du logiciel lui-même.
usage : menus.py CANEVAS.json   (l'index lu en ligne)   ou   --apercu DOSSIER"""
import json, pathlib, re, sys
import generer as G
import v080 as V
from generer import ic, bouton, rond, touche, feuille
from v080 import c, flot, trait, petit, fenetre, tete, inspecteur, fiche_insp, pied, entree

SRC = pathlib.Path(__file__).parent.parent / 'interface/src'
TXT, CMD = ((SRC / f).read_text(encoding='utf-8') for f in ('textes.ts', 'commandes.ts'))
STYLES = re.findall(r"'(\w+)'", re.search(r'STYLES_PARA = \[(.*?)\]', (SRC / 'schema.ts').read_text(encoding='utf-8'))[1])
DEJA = {'inserer_date', 'langue', 'etiqueter', 'statuer', 'nouveau_modele', 'poser_fiches', 'modele_enfants', 'deplacer_vers', 'copier_vers', 'espaces', 'cible_clic', 'trier', 'sel_deplacer', 'sel_copier'}  # ont déjà leur propre sous-menu


def nom(k): return re.search(r"^  %s: (['\"`])(.*?)\1,?$" % k, TXT, re.M)[2]
def cle(k):
    if k in STYLES: return f'Ctrl+Alt+{STYLES.index(k)}'
    m = re.search(r"^  %s: \{\s*(?:hors: true, )?touche: '([^']+)'" % k, CMD, re.M); return m[1] if m else ''


# Une ligne : une commande, '-' pour un trait, ou (nom du sous-menu, ses commandes).
def l(x): return x.split()
MENUS = {
    'Fichier': l('nouveau_projet ouvrir_projet - enregistrer enregistrer_sous') + [('Sauvegardes', l('sauvegarder_vers afficher_sauvegardes restaurer_sauvegarde')), '-', ('Importer', l('importer importer_medias - importer_scriv reprendre_projet')), 'exporter', ('Modèle et exemple', l('modele_projet projet_exemple')), '-', 'compiler', 'imprimer', '-', 'fermer_projet'],
    'Édition': l('annuler retablir - couper copier coller coller_simple tout - trouver chercher_projet remplacer_partout -') + [('Déplacer, trier', l('para_haut para_bas trier_paras - sel_deplacer sel_copier')), ('Casse et typographie', l('majuscules minuscules initiales - nettoyer'))],
    'Insertion': l('note commenter') + [('Lien', l('lien lien_doc lien_retirer'))] + l('- saut_scene caracteres inserer_date trouver_nom - langue langue_fin'),
    'Affichage': l('v_texte v_liege v_plan - classeur inspecteur') + [("Onglet de l’inspecteur", l('i_fiche i_notes instantanes i_signets')), '-', ('Volets', l('un_volet diviser_cote diviser_dessous - verrouiller suivre_fiche cible_clic')), 'espaces', '-'] + l('focus machine invisibles -') + [('Taille et couleurs', l('zoom_plus zoom_moins zoom_normal - teinter - reinitialiser'))],
    'Aller': l('aller_a - doc_prec doc_suiv retour avance - reveler ouvrir_lien -') + [('Dans une vue continue', l('aller_session isoler elargir')), ('Ouvrir ailleurs', l('autre_volet ouvrir_autre garder_cote detacher'))],
    'Réécriture': l('relire ecouter frequences - colorer') + [('Passe de révision', l('passe_nouvelle passe_suivante passe_precedente - passe_comparer passe_effacer')), '-'] + l('comm_suivant comm_precedent - prendre prendre_nomme prendre_selection versions_projet'),
    'Projet': l('reglages_projet noms_livre - objectifs statistiques historique -') + [('Montrer dans le classeur', l('deplier replier replier_niveau - isoler_branche seuls_compiles classeur_entier'))],
    'Documents': l('nouveau_texte nouveau_dossier') + [('Autres créations', l('nouveau_modele nouveau_haut nouveau_trait collection_nouvelle')), '-', 'renommer', ('Étiquette, statut, image', l('etiqueter statuer - choisir_icone image_choisir image_retirer - synopsis_du_texte texte_du_synopsis')), 'dupliquer', ('Déplacer, copier, trier', l('deplacer_vers copier_vers envoyer_projet dupliquer_seul - trier')), '-', 'scinder', 'fusionner', ('Grouper, convertir', l('scinder_titre grouper degrouper - convertir modele_enfants faire_modele poser_fiches signet_projet')), '-', 'jeter', ('Corbeille', l('restaurer supprimer_def - vider'))],
    'Format': l('gras italique souligne surligner') + [('Autres caractères', l('barre exposant indice capitales')), '-', ('Style de paragraphe', STYLES), 'styles_projet', 'style_chercher', '-', 'defaut', 'effacer'],
    'Aide': l('raccourcis journal a_propos'),
}


def verifier():
    """Aucune commande du logiciel ne se perd, aucune ne paraît deux fois."""
    m = CMD[CMD.index('export const MENUS'):CMD.index("/** Entrées d'un menu")]
    vrai = {k for k in re.findall(r"'(\w+)'", m) if not k.startswith('m_')} | set(STYLES)
    nous = [k for e in MENUS.values() for x in e for k in (x[1] if isinstance(x, tuple) else [x]) if k != '-']
    assert len(nous) == len(set(nous)), [k for k in nous if nous.count(k) > 1]
    assert vrai == set(nous), (vrai - set(nous), set(nous) - vrai)
    return len(nous)


def lignes(e): return sum(x != '-' for x in e)
def corps(e, actif=None, coches=()):
    r = ''
    for x in e:
        if x == '-': r += trait()
        elif isinstance(x, tuple): r += entree(x[0], fl=True, a=x[0] == actif, coche=False if coches else None)
        else: r += entree(nom(x), cle(x), fl=x in DEJA, a=x == actif, coche=(x in coches) if coches else None)
    return r


def boite(x, g, h, w, nom_, z=3): return f'<div role="menu" aria-label="{nom_}" style="position: absolute; left: {g}px; top: {h}px; width: {w}px; padding: 6px; z-index: {z}; {flot()}">{x}</div>'
def hauteur(e, i):
    """Ordonnée de la ligne i dans une boîte (cadre et marge comptés)."""
    return 7 + sum(11 if x == '-' else 33 for x in e[:i])
def rang(e, n): return next(i for i, x in enumerate(e) if (x[0] if isinstance(x, tuple) else x) == n)


def champ(q=''):
    d = f'<span style="flex: 1; color: {c("encre")}">{q}<span style="display: inline-block; width: 1px; height: 15px; background: {c("accent")}; vertical-align: -2px; margin-left: 1px"></span></span>' if q else '<span style="flex: 1">Chercher une commande</span>'
    return f'<div style="height: 34px; box-sizing: border-box; display: flex; align-items: center; gap: 8px; margin: 2px 2px 6px 2px; padding: 0 10px; border-radius: 8px; border: 1px solid {c("accent") if q else c("trait")}; background: {c("champ")}; color: {c("doux")}; font-size: 13.500px">{ic("chercher", 16)}{d}</div>'


RUB = list(MENUS)[:-1] + ['-', 'preferences', 'Aide', '-', 'quitter']
def premier(actif=None):
    r = champ()
    for x in RUB: r += trait() if x == '-' else entree(nom(x), cle(x)) if x in ('preferences', 'quitter') else entree(x, fl=True, a=x == actif)
    return r


def base(dessus): return fenetre(G.classeur('Le hangar') + feuille(tete(['Première partie', 'Le port'], 'Texte', rond('oeil', 'Relire', t=32)) + G.texte_continu().replace(G.bulle(), '')) + inspecteur('Fiche', fiche_insp()), pied(), dessus)


def cascade(menu, sous, w2=320, w3=340, coches=()):
    e = MENUS[menu]; h1 = 50; y1 = h1 + 42 + hauteur(RUB, RUB.index(menu)); H = hauteur(e, len(e)) + 7
    h2 = max(50, min(y1 - 7, 880 - H)); s = next(x[1] for x in e if isinstance(x, tuple) and x[0] == sous)
    h3 = min(h2 + hauteur(e, rang(e, sous)) - 7, 880 - hauteur(s, len(s)) - 7)
    return base(boite(premier(menu), 12, h1, 244, 'Menu') + boite(corps(e, sous, coches), 259, h2, w2, menu, 4) + boite(corps(s, None, ()), 262 + w2, h3, w3, sous, 5))


def documents(): return cascade('Documents', 'Déplacer, copier, trier')
def affichage(): return cascade('Affichage', 'Volets', 322, 370, ('v_texte', 'classeur', 'inspecteur'))


def recherche():
    def res(n, ou, k='', a=False): return bouton(f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column"><span>{n}</span><span style="font-size: 12px; color: {c("doux")}; font-weight: 400">{ou}</span></span>{touche(k)}', f'width: 100%; box-sizing: border-box; min-height: 46px; display: flex; align-items: center; gap: 14px; padding: 0 11px; border-radius: 7px; font-size: 13.500px; {"background: " + c("teinte") + "; color: " + c("accent") + "; font-weight: 650" if a else ""}', classe='' if a else 's')
    d = champ('copier') + res('Copier', 'Édition', 'Ctrl+C', True) + res(nom('sel_copier'), 'Édition › Déplacer, trier') + res(nom('copier_vers'), 'Documents › Déplacer, copier, trier') + res(nom('envoyer_projet'), 'Documents › Déplacer, copier, trier') + res(nom('texte_du_synopsis'), 'Documents › Étiquette, statut, image')
    return base(boite(d, 12, 50, 400, 'Commandes trouvées', 4))


def barre():
    """En option : les rubriques sous le bandeau, à un clic."""
    pos, r, g = {}, '', 12
    for n in MENUS:
        w = round(len(n) * 7.6 + 24); pos[n] = g; g += w; a = n == 'Format'
        r += bouton(n, f'width: {w}px; height: 28px; text-align: center; border-radius: 7px; font-size: 13.500px; {"background: " + c("teinte") + "; color: " + c("accent") + "; font-weight: 600" if a else ""}', classe='' if a else 's')
    e = MENUS['Format']; s = STYLES
    b = base(''); m = f'<nav aria-label="Menus" style="height: 32px; flex: none; margin-top: -4px; padding: 0 12px; display: flex; align-items: center">{r}</nav>'
    b = b.replace('</header>', '</header>' + m, 1)
    d = boite(corps(e, 'Style de paragraphe'), pos['Format'], 84, 340, 'Format') + boite(corps(s, None, ('corps',)), pos['Format'] + 343, 84 + hauteur(e, rang(e, 'Style de paragraphe')) - 7, 250, 'Style de paragraphe', 4)
    i = b.rindex('</div>'); return b[:i] + d + b[i:]


def clic():
    m = l('couper copier coller coller_simple - gras italique surligner - commenter note -'); g = [('Insérer', l('lien lien_doc - saut_scene - langue langue_fin')), ('Scinder, déplacer', l('scinder scinder_titre - sel_deplacer sel_copier')), ('Mise en forme', l('defaut effacer'))]
    e = m + g; h = 250
    return base(boite(corps(e, 'Insérer'), 500, h, 300, 'Texte') + boite(corps(g[0][1]), 803, h + hauteur(e, rang(e, 'Insérer')) - 7, 330, 'Insérer', 4))


def ensemble():
    def menu(n):
        r = ''
        for x in MENUS[n]:
            if x == '-': r += trait('5px 0')
            elif isinstance(x, tuple): r += f'<div style="margin: 3px 0; padding: 4px 9px 6px 9px; border-radius: 8px; background: {c("creux")}"><div style="display: flex; justify-content: space-between; align-items: center; min-height: 24px; font-weight: 600; color: {c("accent")}">{x[0]}{ic("droite", 14)}</div>' + ''.join(ligne(k, True) for k in x[1] if k != '-') + '</div>'
            else: r += ligne(x)
        return f'<section style="width: 326px; padding: 14px 14px 12px 14px; {flot("box-shadow: none")}"><h2 style="margin: 0 0 8px 0; padding: 0 9px; display: flex; justify-content: space-between; align-items: baseline; font-size: 16px; font-weight: 700">{n}{petit(f"{lignes(MENUS[n])} lignes", "font-weight: 400")}</h2>{r}</section>'
    def ligne(k, dans=False): return f'<div style="display: flex; justify-content: space-between; gap: 10px; min-height: 24px; align-items: center; font-size: {13 if dans else 13.5}px; padding: 0 {0 if dans else 9}px"><span>{nom(k)}</span>{touche(cle(k))}</div>'
    cols = [['Fichier', 'Aide', 'Projet'], ['Édition', 'Insertion'], ['Affichage', 'Aller'], ['Documents'], ['Réécriture', 'Format']]
    return f'<div style="width: 100%; min-height: 100vh; box-sizing: border-box; padding: 40px; background: {c("table")}; color: {c("encre")}; font-family: {G.UI}; font-size: 13.500px; line-height: 1.4"><h1 style="margin: 0; font-size: 24px; font-weight: 700">Où se range chaque commande</h1><p style="margin: 6px 0 24px 0; color: {c("doux")}; font-size: 14px">Sur fond teinté, les sous-menus et leur contenu. Les raccourcis ne changent pas.</p><div style="display: flex; gap: 16px; align-items: flex-start">' + ''.join('<div style="display: flex; flex-direction: column; gap: 16px">' + ''.join(menu(n) for n in col) + '</div>' for col in cols) + '</div></div>'


L, H = 1774, 1470
ECRANS = [('MenuDocuments', '1. Menu Documents divisé', documents), ('MenuAffichage', '2. Menu Affichage divisé', affichage), ('MenuChercher', '3. Chercher dans le menu', recherche), ('MenuClic', '4. Clic droit dans le texte', clic), ('MenuBarre', '5. Barre de menus, en option', barre), ('MenuTout', '6. Où se range chaque commande', ensemble)]
PAGE = 'menus'


def tout(index):
    boards, ordre, pages = index['boards'], index['order'], index['pages']; ecrits = []
    if not any(p['id'] == PAGE for p in pages): pages.append({'id': PAGE, 'name': 'Menus, à valider'})
    for bloc, theme in enumerate((G.CLAIR, G.SOMBRE)):
        G.C = theme; s = theme['nom']
        for i, (n, tt, f) in enumerate(ECRANS):
            w, h = (L, H) if n == 'MenuTout' else (1440, 900); fichier = f'{n}{s}.dc.html'
            (G.SORTIE / fichier).write_text(G.page(tt + (', sombre' if s else ''), f(), w, h), encoding='utf-8'); ecrits.append(fichier)
            x, y = ((i % 3) * 1520, (i // 3) * 1020) if i < 5 else (3040, 1020)
            boards[fichier] = dict(x=x, y=y + bloc * 3000, w=w, h=h, title=tt + (' (sombre)' if s else ''), expand='fill', is_interactive=True, page=PAGE)
            if fichier not in ordre: ordre.append(fichier)
    G.C = G.CLAIR
    for n, y, t in (('menus-clair', -260, 'Des menus plus courts'), ('menus-sombre', 2740, 'Les mêmes en sombre')):
        index['notes'].setdefault(n, dict(x=0, y=y, text=t, kind='title1', maxW=6000, page=PAGE))
        if 'noteOrder' in index and n not in index['noteOrder']: index['noteOrder'].insert(0, n)
    index['launch'] = {'view': 'canvas', 'page': PAGE}
    for k in ('boards', 'notes'): index[k] = {n: dict(sorted(v.items())) for n, v in sorted(index[k].items())}
    (G.SORTIE / 'canvas.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'); return ecrits


if __name__ == '__main__':
    print(verifier(), 'commandes rangées ;', ', '.join(f'{n} {lignes(e)}' for n, e in MENUS.items()))
    if sys.argv[1] == '--apercu': V.ECRANS = ECRANS; V.apercu(sys.argv[2])
    else: print('\n'.join(tout(json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')))))
