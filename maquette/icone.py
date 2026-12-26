#!/usr/bin/env python3
"""L'icône de Catulla : la grande plume (E2, choisie le 26 décembre 2026). Écrit src-tauri/icons/ : icon.svg (accueil et bureau),
petite.svg (sans perles ni volute, pour 16 à 32 pixels) icon.png et petite-16, 24, 32.png. usage : maquette/icone.py [DOSSIER_D_ESSAI]"""
import os, re, sys
import gi
gi.require_version('Rsvg', '2.0')
from gi.repository import Rsvg
import cairo
from enluminures import OUTRE, bas, lettre, place
from initiales import CREME, ENCRE
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OMBRE = '#e3d3ab'
def melange(a, b, t): return tuple(x + (y - x) * t for x, y in zip(a, b))
def coupe(p, t):
    ab, bc, cd = (melange(p[i], p[i + 1], t) for i in range(3)); abc, bcd = melange(ab, bc, t), melange(bc, cd, t); m = melange(abc, bcd, t)
    return (p[0], ab, abc, m), (m, bcd, cd, p[3])
def a_hauteur(p, y):
    """Le point de la courbe à cette hauteur : elle monte sans revenir."""
    a, b = 0, 1
    for _ in range(40):
        m = (a + b) / 2
        if coupe(p, m)[0][3][1] > y: a = m
        else: b = m
    return a
def bord(p, y1, creux, y2):
    """Un bord de la plume, entaillé entre deux hauteurs."""
    t1, t2 = a_hauteur(p, y1), a_hauteur(p, y2); q1, q2 = coupe(p, t1)[0], coupe(p, t2)[1]
    c = lambda q: 'C' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in q[1:])
    return f'M{p[0][0]} {p[0][1]} {c(q1)} L{creux[0]} {creux[1]} L{q2[0][0]:.1f} {q2[0][1]:.1f} {c(q2)}'
def plume(x, y, angle, e, entaille=True):
    g = [(2, -36), (-20, -44), (-27, -84), (-12, -132)]; d = [(2, -36), (24, -48), (22, -96), (-12, -132)]
    G = bord(g, -62, (-9, -70), -77) if entaille else 'M2 -36 C-20 -44 -27 -84 -12 -132'
    R = bord(d, -55, (8, -64), -73) if entaille else 'M2 -36 C24 -48 22 -96 -12 -132'
    return (f'<g transform="translate({x} {y}) rotate({angle}) scale({e})" stroke-linecap="round" stroke-linejoin="round">'
            # Un liseré du fond détache la plume de la lettre.
            f'<path d="M2 -36 C-20 -44 -27 -84 -12 -132 C22 -96 24 -48 2 -36 Z M0 0 L2 -38" fill="{OUTRE}" stroke="{OUTRE}" stroke-width="13"/>'
            f'<path d="{G} C-6 -122 0 -84 2 -36 Z" fill="{OMBRE}"/><path d="{R} C-3 -104 0 -72 2 -36 Z" fill="{CREME}"/>'
            f'<path d="M2 -34 C1 -66 -1 -92 -10 -122" fill="none" stroke="{ENCRE}" stroke-width="3.5"/>'
            f'<path d="M0 -4 L2 -38" stroke="{OMBRE}" stroke-width="6"/><path d="M0 0 L.6 -10" stroke="{ENCRE}" stroke-width="5"/></g>')
TETE = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"><defs><linearGradient id="or2" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#e2ad45"/><stop offset="1" stop-color="#bd8630"/></linearGradient></defs>'
        f'<rect x="8" y="8" width="240" height="240" rx="56" fill="{OUTRE}"/>')
GRANDE = TETE + place(8, 22, .85, lettre() + bas()) + plume(107, 172, 40, 1.3) + '</svg>\n'
PETITE = TETE + place(6, 14, .93, lettre(evide='')) + plume(118, 168, 40, 1.22, False) + '</svg>\n'
def png(svg, taille, chemin):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, taille, taille); v = Rsvg.Rectangle(); v.x = v.y = 0; v.width = v.height = taille
    Rsvg.Handle.new_from_data(svg.encode()).render_document(cairo.Context(s), v); s.write_to_png(chemin)
if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'src-tauri/icons')
    assert 'var(' not in GRANDE + PETITE
    open(f'{d}/icon.svg', 'w').write(GRANDE); open(f'{d}/petite.svg', 'w').write(PETITE); png(GRANDE, 256, f'{d}/icon.png')
    for t in (16, 24, 32): png(PETITE, t, f'{d}/petite-{t}.png')
    if len(sys.argv) > 1:
        for t in (16, 24, 32, 48, 64, 128): png(PETITE, t, f'{d}/p{t}.png'); png(GRANDE, t, f'{d}/g{t}.png')
