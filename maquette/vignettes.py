#!/usr/bin/env python3
"""L'icône de Catulla pour GitHub et la documentation, d'après src-tauri/icons/icon.svg. Écrit docs/icone/ :
catulla.svg ; catulla-512.png (README) ; avatar-500.png (carré plein : GitHub l'arrondit) ; apercu-social-1280x640.png."""
import io, os, re
import gi
gi.require_version('Rsvg', '2.0')
from gi.repository import Rsvg
import cairo
from PIL import Image, ImageDraw, ImageFont
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONE = open(f'{RACINE}/src-tauri/icons/icon.svg').read()
FOND = re.search(r'<rect[^>]*fill="(#\w+)"/>', ICONE)
def image(svg, cote):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, cote, cote); v = Rsvg.Rectangle(); v.x = v.y = 0; v.width = v.height = cote
    Rsvg.Handle.new_from_data(svg.encode()).render_document(cairo.Context(s), v)
    o = io.BytesIO(); s.write_to_png(o); return Image.open(io.BytesIO(o.getvalue())).convert('RGBA')
def pleine(k):
    """Le même dessin sans carré arrondi, réduit de `k` : rien ne se perd dans un cercle."""
    tete, reste = ICONE.replace(FOND[0], f'<rect width="256" height="256" fill="{FOND[1]}"/><g transform="translate(128 128) scale({k}) translate(-128 -128)">').rsplit('</svg>', 1)
    return tete + '</g></svg>' + reste
def police(nom, corps): return ImageFont.truetype(f'{RACINE}/polices/{nom}', corps)
if __name__ == '__main__':
    d = f'{RACINE}/docs/icone'; os.makedirs(d, exist_ok=True)
    open(f'{d}/catulla.svg', 'w').write(ICONE)
    image(ICONE, 512).save(f'{d}/catulla-512.png', optimize=True)
    image(pleine(.86), 500).convert('RGB').save(f'{d}/avatar-500.png', optimize=True)
    a = Image.new('RGB', (1280, 640), FOND[1]); t = ImageDraw.Draw(a)
    dessin = image(pleine(1), 440); a.paste(dessin, (90, 100), dessin)
    t.text((590, 205), 'Catulla', font=police('EBGaramond-Bold.otf', 140), fill='#f6ecd2')
    t.text((596, 385), 'Write novels and short stories', font=police('EBGaramond-Regular.otf', 45), fill='#e2ad45')
    t.text((596, 445), 'on Linux, entirely offline', font=police('EBGaramond-Regular.otf', 45), fill='#e2ad45')
    a.save(f'{d}/apercu-social-1280x640.png', optimize=True)
