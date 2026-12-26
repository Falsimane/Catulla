#!/usr/bin/env python3
"""Images du projet d'exemple : le phare, deux portraits, une carte. Dessins originaux, écrits dans coeur/src/exemple/. usage : maquette/exemple.py"""
import math, pathlib, random, cairo, gi
gi.require_version('Rsvg', '2.0')
from gi.repository import Rsvg
D = pathlib.Path(__file__).resolve().parent.parent / 'coeur/src/exemple'
NUIT, MER, BRUME, FEU, PIERRE, OR = '#17293a', '#1f3d4f', '#3b5a68', '#f6cf7a', '#e9dfcb', '#c9822b'
random.seed(7)
def png(corps, l, h, nom):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {l} {h}" width="{l}" height="{h}">{corps}</svg>'
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, l, h); v = Rsvg.Rectangle(); v.x = v.y = 0; v.width = l; v.height = h
    Rsvg.Handle.new_from_data(svg.encode()).render_document(cairo.Context(s), v); s.write_to_png(str(D / nom))
def houle(y, l, n, c, o=1):
    p = f'M0 {y}'; pas = l / n
    for i in range(n): p += f'q{pas/2:.1f} {-6 if i % 2 else 6} {pas:.1f} 0'
    return f'<path d="{p}" fill="none" stroke="{c}" stroke-width="2" opacity="{o}"/>'
def phare():
    c = f'<rect width="480" height="360" fill="{NUIT}"/>'
    for _ in range(46): c += f'<circle cx="{random.randint(0,480)}" cy="{random.randint(0,170)}" r="{random.choice([.7,1,1.3])}" fill="{PIERRE}" opacity=".5"/>'
    c += f'<path d="M318 92L0 30V150Z" fill="{FEU}" opacity=".38"/><path d="M318 92L0 62V118Z" fill="{FEU}" opacity=".4"/>'
    c += f'<rect y="262" width="480" height="98" fill="{MER}"/>' + ''.join(houle(278 + i * 15, 480, 12 - i, BRUME, .9 - i * .1) for i in range(6))
    c += '<path d="M236 272q30-26 66-22q70-14 118 22z" fill="#0f1a24"/>'
    c += f'<path d="M300 254L308 116H330L338 254Z" fill="{PIERRE}"/><path d="M319 116H330L338 254H319Z" fill="#cdbf a4"/>'.replace('#cdbf a4', '#cdbfa4')
    c += f'<path d="M305 168h28.400l1.300 22H303.700z" fill="{OR}"/><rect x="302" y="108" width="34" height="8" rx="2" fill="#0f1a24"/><rect x="309" y="82" width="20" height="26" fill="{FEU}"/>'
    c += '<path d="M306 82L319 66L332 82Z" fill="#0f1a24"/><path d="M319 82V108M309 95h20" stroke="#0f1a24" stroke-width="1.500"/>'
    c += f'<path d="M340 254V230L362 216L386 230V254Z" fill="#cdbfa4"/><path d="M335 232L362 213L391 232" fill="none" stroke="#0f1a24" stroke-width="5"/><rect x="356" y="234" width="10" height="11" fill="{FEU}"/>'
    c += ''.join(f'<ellipse cx="{232-i*26}" cy="{274+i*9}" rx="{9+i}" ry="{3+i*.4}" fill="#0f1a24"/>' for i in range(8))
    png(c, 480, 360, 'phare.png')
def jeanne():
    c = f'<rect width="360" height="360" fill="#d9e3e0"/><circle cx="262" cy="96" r="58" fill="{FEU}" opacity=".55"/><rect y="250" width="360" height="110" fill="#b7c9c9"/>' + houle(268, 360, 8, '#8ea9ab') + houle(290, 360, 7, '#8ea9ab')
    c += '<path d="M108 150q-8-88 72-90q82 2 74 92q2 46-14 66H122q-16-22-14-68z" fill="#4a2c22"/>'
    c += '<path d="M156 214h48v54h-48z" fill="#d79f7c"/><path d="M136 146q0-48 45-48q45 0 45 50q0 74-45 80q-45-8-45-82z" fill="#e8b591"/>'
    c += '<path d="M128 152q2-66 60-68q46 4 46 62q-22-8-38-34q-26 30-68 40z" fill="#4a2c22"/>'
    c += '<path d="M154 156q8-6 16 0M192 156q8-6 16 0" stroke="#4a2c22" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M181 160l-5 22h9" stroke="#b97f5f" stroke-width="2.500" fill="none"/><path d="M168 200q13 6 26 0" stroke="#9c4f43" stroke-width="3.500" fill="none" stroke-linecap="round"/>'
    c += '<circle cx="162" cy="160" r="15" fill="none" stroke="#2b3b40" stroke-width="2.500"/><circle cx="200" cy="160" r="15" fill="none" stroke="#2b3b40" stroke-width="2.500"/><path d="M177 159h8" stroke="#2b3b40" stroke-width="2.500"/>'
    c += f'<path d="M58 360q6-84 92-104l31 40l31-40q86 20 92 104z" fill="#23505e"/><path d="M150 252l31 46l31-46l14 14l-45 66l-45-66z" fill="{OR}"/>'
    png(c, 360, 360, 'jeanne.png')
def yves():
    c = f'<rect width="360" height="360" fill="{NUIT}"/><path d="M360 60L120 0H360Z" fill="{FEU}" opacity=".3"/><rect y="262" width="360" height="98" fill="{MER}"/>' + houle(282, 360, 8, BRUME) + houle(304, 360, 7, BRUME)
    c += '<path d="M136 150q0-50 45-50q45 0 45 50q0 76-45 84q-45-8-45-84z" fill="#d9a585"/>'
    c += '<path d="M130 158q8 26 24 26q27-14 54 0q16 0 24-26q8 92-51 104q-59-12-51-104z" fill="#e6e3da"/><path d="M160 196q21-12 42 0q-21 14-42 0z" fill="#f4f1e8"/>'
    c += '<path d="M152 154q9-7 18 0M192 154q9-7 18 0" stroke="#3d2b24" stroke-width="3.500" fill="none" stroke-linecap="round"/><path d="M148 142q12-8 24-3M190 139q12-5 24 3" stroke="#e6e3da" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M181 158l-6 24h11" stroke="#a9745a" stroke-width="2.500" fill="none"/>'
    c += '<path d="M126 132q-4-62 56-62q58 2 54 62q-54-22-110 0z" fill="#101c28"/><path d="M118 138q62-28 126 0q-2 10-10 10q-54-22-106 0q-8 0-10-10z" fill="#22384a"/>'
    c += '<path d="M52 360q8-80 88-100q41 34 82 0q80 20 88 100z" fill="#2c4a5c"/><path d="M140 260q41 34 82 0l6 20q-47 34-94 0z" fill="#22384a"/>'
    c += ''.join(f'<path d="M181 {300+i*18}v10" stroke="{OR}" stroke-width="5" stroke-linecap="round"/>' for i in range(3))
    png(c, 360, 360, 'yves.png')
def carte():
    t = lambda x, y, s, z=17, a='', i='italic': f'<text x="{x}" y="{y}" font-family="Literata,Noto Serif,serif" font-style="{i}" font-size="{z}" fill="#3c4a4a" {a}>{s}</text>'
    c = '<rect width="900" height="600" fill="#eee6d3"/><rect x="18" y="18" width="864" height="564" fill="#dfe8e4" stroke="#3c4a4a" stroke-width="2"/>'
    cote = 'M19 19H470q-30 60 10 96q44 34 6 82q-20 40 34 58q46 20 14 58q-44 26-90 18q-70 30-96 84q-36 72-118 78q-90 12-211 88V19z'
    c += ''.join(f'<path d="{cote}" fill="none" stroke="#8fa9a6" stroke-width="{w}" opacity="{o}"/>' for w, o in ((44, .25), (26, .35), (12, .5)))
    c += '<path d="M0 0H900V600H0zM18 18V582H882V18z" fill="#eee6d3"/><rect x="18" y="18" width="864" height="564" fill="none" stroke="#3c4a4a" stroke-width="2"/>'
    c += f'<path d="{cote}" fill="#f4ecd8" stroke="#3c4a4a" stroke-width="2.500"/>'
    c += '<path d="M520 288L742 356" stroke="#3c4a4a" stroke-width="7" stroke-dasharray="3 9" stroke-linecap="round"/>'
    c += '<path d="M722 346q14-24 46-16q32 2 26 30q-14 26-46 20q-34-4-26-34z" fill="#f4ecd8" stroke="#3c4a4a" stroke-width="2.500"/><path d="M752 356l4-34h8l4 34z" fill="#b3372b"/><circle cx="760" cy="314" r="7" fill="#c9822b"/>'
    c += '<path d="M506 284v-14l10-8l10 8v14z" fill="#fff" stroke="#3c4a4a" stroke-width="2"/>'
    c += ''.join(f'<rect x="{x}" y="{y}" width="15" height="12" fill="#cdbfa4" stroke="#3c4a4a"/>' for x, y in ((214,300),(238,292),(228,322),(256,316),(204,330),(270,298)))
    c += '<path d="M280 322Q400 260 506 280" fill="none" stroke="#a08a63" stroke-width="3"/>'
    c += '<path d="M316 486C440 580 660 560 850 470C870 380 850 260 800 250C740 236 660 250 640 300" fill="none" stroke="#2b5fa3" stroke-width="2.500" stroke-dasharray="10 7"/>'
    c += ''.join(f'<path d="M{x} {y}l5 9h-10z" fill="#3c4a4a"/>' for x, y in ((690,282),(706,300),(668,316),(820,330),(812,396),(700,410),(728,424),(780,420)))
    c += t(188, 278, 'Le bourg') + t(392, 250, 'La pointe') + t(566, 344, 'La chaussée', 15, 'transform="rotate(17 566 344)"') + t(712, 462, 'Le phare', 19) + t(500, 522, 'Route de L’Obstinée', 15) + t(640, 130, 'La mer', 34, 'opacity=".55" letter-spacing="6"')
    c += '<g transform="translate(820 88)" stroke="#3c4a4a" stroke-width="2" fill="none"><circle r="30"/><path d="M0-42L7 0L0 42L-7 0Z" fill="#c9822b"/><path d="M-38 0H38"/></g>' + t(813, 38, 'N', 16, '', 'normal')
    png(c, 900, 600, 'carte.png')
phare(); jeanne(); yves(); carte()
