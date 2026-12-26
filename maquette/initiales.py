#!/usr/bin/env python3
"""Logos en initiale habitée : un C doré et une scène d'écriture. Un SVG par piste et une planche, dans maquette/initiales/. usage : maquette/initiales.py"""
import os
import pistes
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'initiales')
NUIT, VERT, BORDEAUX, BLEU, PARCHEMIN, CREME = '#17453a', '#1f5e4e', '#6b2430', '#20344f', '#f5e8c8', '#fbf4e2'
PEAU, BOIS, BOIS2, ROUGE, ROBE, ROBE2, ENCRE = '#f0c49a', '#8a5230', '#6a3c22', '#c8492f', '#6f9fb5', '#55859c', '#2a2320'
OR = '<defs><linearGradient id="or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset=".55" stop-color="#d9a53f"/><stop offset="1" stop-color="#b98228"/></linearGradient></defs>'
fond = pistes.fond
def initiale(c='url(#or)'):
    return (f'<path d="M203 64 C184 40 158 28 130 28 C72 28 30 71 30 130 C30 188 73 228 130 228 C166 228 195 212 212 184 L204 178 C190 198 169 209 146 209 C99 209 71 176 71 127 C71 79 98 47 139 47'
            f' C160 47 177 55 189 72 C194 80 206 76 203 64 Z" fill="{c}"/>')
def plume(x, y, angle, e=1, clair=CREME, ombre='#e3d3ab', bas='#e3d3ab'):
    """Une plume d'oie ; (x, y) est la pointe, l'angle part de la verticale."""
    return (f'<g transform="translate({x} {y}) rotate({angle}) scale({e})"><path d="M2 -36 C-20 -44 -27 -84 -12 -132 C-6 -122 0 -84 2 -36 Z" fill="{ombre}"/>'
            f'<path d="M2 -36 C24 -48 22 -96 -12 -132 C-3 -104 0 -72 2 -36 Z" fill="{clair}"/><path d="M-22 -76 L-10 -70 L-20 -64 Z M19 -72 L8 -64 L15 -56 Z" fill="var(--trou)"/>'
            f'<path d="M2 -34 C1 -66 -1 -92 -10 -122" fill="none" stroke="{ENCRE}" stroke-width="3.5" stroke-linecap="round"/>'
            f'<path d="M0 -4 L2 -38" stroke="{bas}" stroke-width="6" stroke-linecap="round"/><path d="M0 0 L.6 -10" stroke="{ENCRE}" stroke-width="5" stroke-linecap="round"/></g>')
def encrier(x, y, e=1, verre='#3f8f77', ombre='#2f7460'):
    return (f'<g transform="translate({x} {y}) scale({e})"><path d="M-14 -40 H14 V-28 C30 -24 38 -12 38 4 V10 A8 8 0 0 1 30 18 H-30 A8 8 0 0 1 -38 10 V4 C-38 -12 -30 -24 -14 -28 Z" fill="{verre}"/>'
            f'<path d="M-38 2 H38 V10 A8 8 0 0 1 30 18 H-30 A8 8 0 0 1 -38 10 Z" fill="{ombre}"/><rect x="-19" y="-46" width="38" height="10" rx="5" fill="url(#or)"/></g>')
def copiste(papier=CREME, ombre='#e3d3ab', bas='#e3d3ab'):
    return (f'<g transform="translate(17 25) scale(.88)"><rect x="86" y="170" width="52" height="10" rx="4" fill="{BOIS}"/><path d="M94 180 V205 M130 180 V205" stroke="{BOIS2}" stroke-width="8" stroke-linecap="round"/>'
            # Pupitre incliné et sa feuille.
            f'<path d="M172 142 L214 122 V206 H172 Z" fill="{BOIS2}"/><path d="M154 146 L218 108 L224 118 L160 156 Z" fill="{BOIS}"/><path d="M162 138 L208 111 L212 117 L166 145 Z" fill="{CREME}"/>'
            f'<rect x="182" y="154" width="22" height="16" rx="3" fill="{BOIS}"/><rect x="182" y="178" width="22" height="16" rx="3" fill="{BOIS}"/>'
            # Jambes, robe, bras.
            f'<path d="M104 160 H146 C156 162 160 170 160 180 V200 H142 V184 H104 Z" fill="{ROUGE}"/><path d="M140 198 H164 C168 198 170 206 164 207 H140 Z" fill="{ENCRE}"/>'
            f'<path d="M118 96 C98 104 86 134 88 176 H142 C150 160 148 122 140 98 Z" fill="{ROBE}"/><path d="M89 158 H145" stroke="{BOIS2}" stroke-width="6"/>'
            f'{plume(175, 131, 10, .56, papier, ombre, bas)}<path d="M124 116 L140 142 L168 132" fill="none" stroke="{ROBE2}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><circle cx="173" cy="130" r="7" fill="{PEAU}"/>'
            # Tête, cheveux, bonnet.
            f'<path d="M124 88 H140 V104 H124 Z" fill="{PEAU}"/><circle cx="138" cy="82" r="18" fill="{PEAU}"/><path d="M153 78 C158 82 161 86 159 89 C157 91 154 90 152 90 Z" fill="{PEAU}"/>'
            f'<path d="M142 66 C140 78 134 80 132 92 C122 100 114 92 116 78 C118 66 130 60 142 66 Z" fill="{BOIS2}"/><path d="M116 74 C114 56 134 48 150 58 C158 62 158 70 152 72 Z" fill="{ROUGE}"/><circle cx="147" cy="80" r="2.6" fill="{ENCRE}"/></g>')
def rinceaux(c='#8fbf9a', baie=ROUGE):
    feuille = lambda x, y, a, e=1: f'<path transform="translate({x} {y}) rotate({a}) scale({e})" d="M0 0 C-11 -8 -11 -22 0 -32 C11 -22 11 -8 0 0 Z" fill="{c}"/>'
    return (f'<g fill="none" stroke="{c}" stroke-width="6" stroke-linecap="round"><path d="M212 184 C234 176 240 150 222 140 C208 134 198 148 208 158"/><path d="M203 64 C224 62 236 80 226 94 C216 104 202 96 208 84"/></g>'
            + feuille(228, 176, 80, .8) + feuille(236, 154, 25, .7) + feuille(222, 66, 40, .8) + feuille(230, 92, 130, .7)
            + ''.join(f'<circle cx="{x}" cy="{y}" r="6" fill="{baie}"/>' for x, y in [(208, 160), (210, 84)]))
def moineau():
    """L'oiseau de la première série, posé sur le bas de la lettre."""
    corps = pistes.LOGOS[0][4].split('/>', 1)[1].replace(VERT, NUIT)
    return f'<path d="M136 196 V214 M156 192 V212" stroke="#e58b4e" stroke-width="6" stroke-linecap="round"/><g transform="translate(66 64) scale(.7)">{corps}</g>'
trou = lambda f, c: f'<g style="--trou:{f}">{OR}{fond(f)}{c}</g>'
LOGOS = [
    ('A', 'copiste', 'Le copiste', 'Au pupitre, dans l’initiale dorée. Le plus proche de votre image.', trou(NUIT, initiale() + copiste())),
    ('B', 'copiste-parchemin', 'Le copiste, sur parchemin', 'La même scène sur fond clair, comme une page ancienne.', trou(PARCHEMIN, initiale() + copiste('#ffffff', '#c9ad74', ENCRE))),
    ('C', 'encrier', 'La plume dans l’encrier', 'La scène se réduit aux outils : plus simple, plus lisible en petit.', trou(BORDEAUX, initiale() + plume(138, 170, 12, .98) + encrier(138, 180, .98))),
    ('D', 'plume', 'La plume qui écrit', 'Une plume trace sa première ligne à l’intérieur de l’initiale.', trou(VERT, initiale() + f'<path d="M100 178 C112 168 118 186 130 176 S148 172 156 178" fill="none" stroke="{CREME}" stroke-width="6" stroke-linecap="round"/>' + plume(104, 172, 33, 1.02))),
    ('E', 'enluminure', 'L’enluminure', 'L’initiale pousse en rinceaux, comme dans un manuscrit, autour d’une plume.', trou(BLEU, f'<g transform="translate(4 13) scale(.9)">{initiale()}{rinceaux()}{plume(122, 188, 14, 1.08)}</g>')),
    ('F', 'moineau', 'Le moineau dans l’initiale', 'Le moineau de Catulle, posé dans la lettre. Son aile est une plume de stylo.', trou(NUIT, initiale() + moineau())),
]
if __name__ == '__main__':
    os.makedirs(D, exist_ok=True)
    for n, cle, _, _, c in LOGOS: open(f'{D}/{n}-{cle}.svg', 'w').write(pistes.svg(c) + '\n')
    pistes.LOGOS = LOGOS
    open(f'{D}/planche.html', 'w', encoding='utf-8').write(pistes.planche().replace('width="148" height="148"', 'width="230" height="230"').replace('minmax(min(100%,430px),1fr)', 'minmax(min(100%,460px),1fr)'))
