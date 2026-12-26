#!/usr/bin/env python3
"""Propositions de logo : un SVG par piste et une planche pour les comparer, dans maquette/pistes/. usage : maquette/pistes.py"""
import os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pistes')
VERT, NUIT, CREME, ABRICOT, MENTHE, PALE = '#1f5e4e', '#17453a', '#f7efdd', '#e58b4e', '#8acdb4', '#cfe3d9'
fond = lambda c: f'<rect x="8" y="8" width="240" height="240" rx="56" fill="{c}"/>'
def barre(x1, x2, y, c, h=18): return f'<rect x="{x1}" y="{y - h / 2}" width="{x2 - x1}" height="{h}" rx="{h / 2}" fill="{c}"/>'
def carte(angle, c, dedans=''):
    return f'<g transform="rotate({angle} 128 214)"><rect x="78" y="58" width="100" height="134" rx="13" fill="{c}"/>{dedans}</g>'
LOGOS = [
    ('1', 'moineau', 'Le moineau', 'Le poète Catulle a rendu célèbre le moineau de Lesbie. Son aile est une plume de stylo.', fond(VERT)
     + f'<path d="M194 84 L226 99 L192 113 Z" fill="{ABRICOT}"/>'
     + f'<path d="M34 170 L128 80 C138 66 150 60 163 60 C185 60 200 77 200 99 C200 157 162 200 110 200 C84 200 66 190 56 176 Z" fill="{CREME}"/>'
     + f'<g transform="translate(131 133) rotate(52)"><path d="M0 74 C-5 48 -27 28 -27 -2 C-27 -21 -15 -32 0 -32 C15 -32 27 -21 27 -2 C27 28 5 48 0 74 Z" fill="{VERT}"/>'
     + f'<path d="M0 60 V6" stroke="{CREME}" stroke-width="5" stroke-linecap="round"/><circle cy="0" r="8" fill="{CREME}"/></g>'
     + f'<circle cx="170" cy="92" r="8" fill="{NUIT}"/>'),
    ('2', 'lignes', 'Le C de lignes', 'Des lignes de texte dessinent un C. Le bout en couleur est la scène que l’on écrit.', fond(VERT)
     + barre(92, 176, 58, CREME, 20) + barre(62, 134, 86, CREME, 20) + barre(150, 204, 86, ABRICOT, 20) + barre(50, 104, 114, CREME, 20)
     + barre(50, 104, 142, CREME, 20) + barre(62, 204, 170, CREME, 20) + barre(92, 176, 198, CREME, 20)),
    ('3', 'lettre', 'La lettrine', 'Un C de livre imprimé, terminé par une goutte d’encre.', fond(CREME)
     + f'<path d="M196 86 C182 58 158 44 130 44 C82 44 48 80 48 128 C48 178 82 212 132 212 C166 212 192 194 206 164 L190 156 C178 180 160 193 138 193 C108 193 92 168 92 127 C92 86 108 62 136 62 C152 62 164 70 172 84 Z" fill="{VERT}"/>'
     + f'<circle cx="184" cy="92" r="23" fill="{ABRICOT}"/>'),
    ('4', 'signet', 'Le signet', 'Le ruban qui garde la page, marqué de l’initiale.', fond(NUIT)
     + f'<path d="M84 34 H172 A12 12 0 0 1 184 46 V212 A6 6 0 0 1 174 217 L128 182 L82 217 A6 6 0 0 1 72 212 V46 A12 12 0 0 1 84 34 Z" fill="{ABRICOT}"/>'
     + f'<path d="M151 82 A33 33 0 1 0 151 128" fill="none" stroke="{CREME}" stroke-width="17" stroke-linecap="round"/>'),
    ('5', 'fiches', 'Les fiches', 'Trois scènes que l’on range, comme sur le tableau de liège.', fond(VERT)
     + carte(-19, MENTHE) + carte(-3, PALE) + carte(14, CREME, barre(94, 128, 88, ABRICOT, 13) + barre(94, 162, 114, VERT, 9) + barre(94, 162, 134, VERT, 9) + barre(94, 142, 154, VERT, 9))),
    ('6', 'encrier', 'L’encrier', 'L’objet de l’écrivain, réduit à trois formes. Il reste de l’encre.', fond(VERT)
     + f'<rect x="92" y="40" width="72" height="30" rx="10" fill="{ABRICOT}"/><rect x="102" y="76" width="52" height="24" fill="{CREME}"/>'
     + f'<rect x="54" y="92" width="148" height="122" rx="34" fill="{CREME}"/>'
     + f'<path d="M70 146 C90 132 108 132 128 146 C148 160 166 160 186 146 V180 A18 18 0 0 1 168 198 H88 A18 18 0 0 1 70 180 Z" fill="{NUIT}"/>'),
]
svg = lambda c, t='': f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"{t}>{c}</svg>'
def planche():
    o = []
    for n, _, nom, dit, c in LOGOS:
        r = lambda s: svg(c, f' width="{s}" height="{s}"')
        o.append(f'<article><header>{r(148)}<div><h2>{n}. {nom}</h2><p>{dit}</p></div></header><div class="b">'
                 + ''.join(f'<div class="t {k}">{r(64)}{r(40)}{r(24)}{r(16)}<span>{r(34)}<b>Catulla</b></span></div>' for k in ('clair', 'sombre')) + '</div></article>')
    return ('<!doctype html><html lang="fr"><meta charset="utf-8"><title>Catulla : logos</title><style>*{box-sizing:border-box}body{margin:0;padding:28px;background:#eef1ef;color:#17211e;'
            'font:15px/1.45 "Noto Sans",sans-serif;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr));gap:20px}article{background:#fff;border-radius:18px;padding:20px}'
            'header{display:flex;gap:20px;align-items:center}header svg{flex:none}h2{margin:0 0 6px;font-size:20px}p{margin:0;color:#54625c}.b{display:grid;gap:8px;margin-top:16px}'
            '.t{display:flex;align-items:center;gap:16px;padding:10px 16px;border-radius:12px}.t>span{margin-left:auto;display:flex;align-items:center;gap:10px}.t b{font-size:22px}'
            '.clair{background:#e9edea}.sombre{background:#111514;color:#e4e9e6}</style>' + ''.join(o) + '</html>')
if __name__ == '__main__':
    os.makedirs(D, exist_ok=True)
    for n, cle, _, _, c in LOGOS: open(f'{D}/{n}-{cle}.svg', 'w').write(svg(c) + '\n')
    open(f'{D}/planche.html', 'w', encoding='utf-8').write(planche())
