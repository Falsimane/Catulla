#!/usr/bin/env python3
"""L'enluminure en plus fort : variantes de l'initiale E. Un SVG par piste et une planche, dans maquette/enluminures/. usage : maquette/enluminures.py"""
import math, os
import pistes
from initiales import BLEU, BORDEAUX, CREME, NUIT, OR, ROUGE, fond, initiale, plume, rinceaux
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'enluminures')
OUTRE, ENCRE, VIF, SOMBRE, DORE, DORE2 = '#1b2c4d', '#0f1b33', '#7fc8a0', '#4f9a78', '#e6b955', '#a97722'
ORNER = OR.replace('</defs>', '<linearGradient id="or2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#e2ad45"/><stop offset="1" stop-color="#bd8630"/></linearGradient></defs>')

def lettre(evide=OUTRE, perles=True, c='url(#or2)'):
    """Un C épais ; le plein est évidé et rempli de perles, comme dans les manuscrits."""
    s = f'<path d="M208 66 C188 38 162 24 130 24 C70 24 24 70 24 130 C24 191 70 232 130 232 C169 232 200 215 218 184 L207 176 C194 194 176 202 156 202 C114 202 88 171 88 127 C88 84 112 54 148 54 C165 54 179 62 189 78 C196 89 215 80 208 66 Z" fill="{c}"/>'
    if evide:
        s += f'<path d="M80 62 C28 96 28 162 82 196 C62 156 62 100 80 62 Z" fill="{evide}"/>'
        if perles: s += ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{CREME}"/>' for x, y, r in [(66, 88, 4), (57, 107, 5.5), (54, 129, 6.5), (57, 151, 5.5), (66, 170, 4)])
    return s
def feuille(x, y, a, e=1, c=VIF, o=SOMBRE):
    return (f'<g transform="translate({x:.1f} {y:.1f}) rotate({a:.0f}) scale({e})"><path d="M0 0 C-14 -8 -15 -26 0 -40 Z" fill="{c}"/><path d="M0 0 C14 -8 15 -26 0 -40 Z" fill="{o}"/></g>')
def volute(cx, cy, r, depart, tours, feuilles=(), sens=1, c=VIF, o=SOMBRE, baie=ROUGE, l=7, fin=.2):
    """Une tige qui s'enroule, ses feuilles à l'extérieur, une baie au cœur."""
    def pt(t):
        a = math.radians(depart + sens * 360 * tours * t); q = r * (1 - (1 - fin) * t); return cx + q * math.cos(a), cy + q * math.sin(a), a
    s = ''
    for t, e in feuilles:
        x, y, a = pt(t); s += feuille(x, y, math.degrees(a) + 90 + sens * 38, e, c, o)
    s += f'<path d="M{" L".join("%.1f %.1f" % pt(i / 60)[:2] for i in range(61))}" fill="none" stroke="{c}" stroke-width="{l}" stroke-linecap="round" stroke-linejoin="round"/>'
    x, y, _ = pt(1); return s + f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{l * 1.25}" fill="{baie}"/><circle cx="{x - 2:.1f}" cy="{y - 2:.1f}" r="{l * .35}" fill="#fff" opacity=".7"/>'
def bas(**k): return volute(214, 153, 25, 88, 1.15, [(.1, .68), (.25, .68)], -1, **k)
def bouts(**k):
    """Les deux tiges qui prolongent la lettre et s'enroulent dans son ouverture."""
    return volute(211, 98, 25, 264, 1.15, [(.1, .68), (.25, .68)], 1, **k) + bas(**k)
def points(l, c=DORE): return ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>' for x, y, r in l)
def place(x, y, e, c): return f'<g transform="translate({x} {y}) scale({e})">{c}</g>'
def rayons(cx, cy, c, n=24, r1=34, r2=190):
    o = ''
    for i in range(n):
        a = 2 * math.pi * i / n; d = math.pi / n * .5
        o += f'<path d="M{cx + r1 * math.cos(a):.1f} {cy + r1 * math.sin(a):.1f} L{cx + r2 * math.cos(a - d):.1f} {cy + r2 * math.sin(a - d):.1f} L{cx + r2 * math.cos(a + d):.1f} {cy + r2 * math.sin(a + d):.1f} Z" fill="{c}"/>'
    return f'<clipPath id="r"><rect x="8" y="8" width="240" height="240" rx="56"/></clipPath><g clip-path="url(#r)">{o}</g>'
def cadre(champ, bord='url(#or2)'):
    return f'<rect x="24" y="24" width="208" height="208" rx="38" fill="{champ}" stroke="{bord}" stroke-width="7"/>'
ECU = 'M28 20 H228 A12 12 0 0 1 240 32 V120 C240 186 196 226 128 248 C60 226 16 186 16 120 V32 A12 12 0 0 1 28 20 Z'
trou = lambda f, c, base=None: f'<g style="--trou:{f}">{ORNER}{base or fond(f)}{c}</g>'
LOGOS = [
    ('E1', 'perlee', 'La lettre perlée', 'Un C bien plus épais, évidé et garni de perles, avec de vraies volutes de feuilles.',
     trou(OUTRE, place(2, 11, .92, lettre() + bouts() + plume(130, 188, 12, 1.08)))),
    ('E2', 'grande-plume', 'La grande plume', 'La plume passe devant la lettre et la dépasse : c’est elle qui mène.',
     trou(OUTRE, place(8, 22, .85, lettre() + bas()) + plume(107, 172, 40, 1.3))),
    ('E3', 'encre', 'L’encre qui fleurit', 'La plume touche le parchemin, et ce qu’elle écrit devient feuillage.',
     trou(OUTRE, place(3, 17, .87, lettre()
          + feuille(150, 172, 160, .62) + feuille(172, 160, 4, .66)
          + f'<path d="M112 184 C132 198 160 156 208 155" fill="none" stroke="{VIF}" stroke-width="7" stroke-linecap="round"/>'
          + volute(213, 127, 28, 100, 1.2, [(.06, .7), (.2, .72), (.36, .72)], -1) + plume(112, 184, 14, 1.06)))),
    ('E4', 'cadre', 'Le cadre d’or', 'La lettre dans un cadre doré, sur un champ rouge, comme en tête de chapitre.',
     trou(BORDEAUX, place(20, 31, .76, lettre(BORDEAUX) + bouts() + plume(130, 188, 12, 1.08)), fond(OUTRE) + cadre(BORDEAUX))),
    ('E5', 'rayons', 'La lumière', 'Des rayons partent de la plume, et le feuillage passe à l’or. La plus éclatante des six.',
     trou(OUTRE, rayons(126, 118, '#2f4a78') + place(2, 11, .92, lettre() + bouts(c=DORE, o=DORE2) + plume(130, 188, 12, 1.08)))),
    ('E6', 'blason', 'Le blason', 'L’initiale devient des armoiries : une forme à part, sans carré.',
     trou(OUTRE, place(22, 24, .77, lettre() + bouts() + plume(130, 188, 12, 1.08)),
          f'<path d="{ECU}" fill="url(#or2)"/><path d="{ECU}" fill="{OUTRE}" transform="translate(8.3 8.6) scale(.935)"/>')),
]
if __name__ == '__main__':
    os.makedirs(D, exist_ok=True)
    for n, cle, _, _, c in LOGOS: open(f'{D}/{n}-{cle}.svg', 'w').write(pistes.svg(c) + '\n')
    pistes.LOGOS = LOGOS
    open(f'{D}/planche.html', 'w', encoding='utf-8').write(pistes.planche().replace('width="148" height="148"', 'width="230" height="230"').replace('minmax(min(100%,430px),1fr)', 'minmax(min(100%,460px),1fr)'))
