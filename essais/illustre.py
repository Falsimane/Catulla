#!/usr/bin/env python3
"""Des images dans le texte, dans de vrais fichiers : EPUBCheck, LibreOffice, poppler. usage : illustre.py (après avoir compilé l'exemple « compiler ») ; GARDER=1 conserve les fichiers."""
import concurrent.futures as cf, json, os, re, shutil, struct, sys, tempfile, uuid, zipfile, zlib
from lecture import *
D = tempfile.mkdtemp(dir=f'{R}/essais/sortie', prefix='ill-'); polices_livrees(D); ids, compiler = atelier(D); P = f'{D}/Livre.catulla'
def png(l, h, f):
    def b(k, o): return struct.pack('>I', len(o)) + k + o + struct.pack('>I', zlib.crc32(k + o))
    return b'\x89PNG\r\n\x1a\n' + b(b'IHDR', struct.pack('>IIBBBBB', l, h, 8, 2, 0, 0, 0)) + b(b'IDAT', zlib.compress(b''.join(b'\0' + bytes(v for x in range(l) for v in f(x, y)) for y in range(h)))) + b(b'IEND', b'')
def poser(octets, taille, legende='', desc=''):
    i = str(uuid.uuid4()); open(f'{P}/medias/image-{i}.png', 'wb').write(octets)
    return {'type': 'image', 'attrs': {'src': i, 'ext': 'png', 'taille': taille, 'desc': desc, 'l': 1, 'h': 1}, 'content': [{'type': 'text', 'text': legende}] if legende else []}
def ajouter(doc, place, *blocs): c = f'{P}/documents/{ids[doc]}.json'; d = json.load(open(c)); d['contenu'][place:place] = blocs; json.dump(d, open(c, 'w'), ensure_ascii=False)
def lire(o, z, n): return zipfile.ZipFile(f'{o}/livre.{z}').read(n).decode()
def tailles(pdf): return sorted(tuple(int(x) for x in l.split()[3:5]) for l in sh('pdfimages', '-list', pdf).stdout.split('\n')[2:] if l.split()[2:3] == ['image'])
carte = poser(png(900, 1300, lambda x, y: (40 + x // 9, 90 + y // 13, 120 if (x // 60 + y // 60) % 2 else 200)), 'page', 'La baie, telle que le notaire l’avait dessinée.', 'Une carte de la baie')
port, phare = poser(png(900, 600, lambda x, y: (200, x // 4, y // 3)), 'moyenne', 'Le port & l’île'), poser(png(60, 90, lambda x, y: (10, 200 - y, 160)), 'petite')
ajouter('quai', 0, carte); ajouter('quai', 3, port); ajouter('nuit', 1, phare, {**port, 'attrs': {**port['attrs'], 'taille': 'grande'}, 'content': []}); ajouter('nuit', 6, carte)
try:
    with cf.ThreadPoolExecutor(6) as pool:
        os.environ['SOURCE'] = '1'; f = pool.submit(compiler, 'livre'); n = pool.submit(compiler, 'numerique'); livre, num = f.result(), n.result(); fmt = json.load(open(f'{livre}/format.json')); fmt['illustrations'] = {'espace': 2, 'filet': True, 'gris': True, 'legendes': False, 'taille': 120, 'gras': True, 'italique': False, 'aligne': 'gauche'}; autre = compiler('', format_=fmt)
        faits = {'livre': livre, 'numérique': num, 'réglé': autre}; v = {k: pool.submit(epubcheck, o) for k, o in faits.items()}; w = {k: pool.submit(libre, o) for k, o in faits.items()}; l = {k: pool.submit(libre, o, 'pdf', 'odt') for k, o in faits.items()}
        for k, o in faits.items():
            ok(f'{k} : EPUBCheck', *v[k].result()); z = zipfile.ZipFile(f'{o}/livre.epub'); im = [x for x in z.namelist() if '/images/' in x]; corps = ' '.join(z.read(x).decode() for x in z.namelist() if x.endswith('.xhtml')); css = lire(o, 'epub', 'OEBPS/style.css')
            ok(f'{k} : trois images dans le livre numérique, cinq fois montrées', len(im) == 3 and corps.count('<figure class="image ') == 5, (im, corps.count('<figure')))
            ok(f'{k} : décrites, avec ou sans légende', 'alt="Une carte de la baie"' in corps and ('<figcaption>Le port &amp; l’île</figcaption>' in corps) == (k != 'réglé'), re.findall(r'<figure.*?</figure>', corps)[:3])
            ok(f'{k} : page web qui se suffit', open(f'{o}/livre.html').read().count('src="data:image/png;base64,') == 5)
            ok(f'{k} : XML bien formé', all(sh('xmllint', '--noout', '-', input=y.read(x).decode()).returncode == 0 for y in (zipfile.ZipFile(f'{o}/livre.docx'), zipfile.ZipFile(f'{o}/livre.odt')) for x in y.namelist() if x.endswith(('.xml', '.rels'))))
            pdfs = {'pdf': f'{o}/livre.pdf', 'docx': w[k].result(), 'odt': l[k].result()}; vues = {s: tailles(p) for s, p in pdfs.items()}
            ok(f'{k} : toutes les images dans le PDF', [x for x in vues['pdf'] if x[0] > 50] and set(vues['pdf']) >= {(900, 1300), (900, 600), (60, 90)}, vues['pdf'])
            for s in ('docx', 'odt'): ok(f'{k} : LibreOffice montre les images du {s}', len(vues[s]) >= 3, vues[s])
            pages = {s: sh('pdftotext', '-layout', p, '-').stdout.split('\f') for s, p in pdfs.items()}; plein = {s: sum(bool(x.strip()) for x in p) for s, p in pages.items()}; ok(f'{k} : à peu près autant de pages écrites {plein}', all(abs(x - plein['pdf']) <= 4 for x in plein.values()), plein)
        p = sh('pdftotext', '-layout', f'{livre}/livre.pdf', '-').stdout.split('\f'); c = [i + 1 for i, x in enumerate(p) if 'La baie, telle' in x]
        ok('livre : la carte à gauche, le chapitre en face', c and c[0] % 2 == 0 and p[c[0]].split()[:2] == ['1', 'Départ'], (c, p[c[0]][:200] if c else ''))
        ok('livre : une planche sans en-tête ni folio', all(p[i - 1].strip().replace('\n', ' ').split() == 'La baie, telle que le notaire l’avait dessinée.'.split() for i in c), [p[i - 1] for i in c])
        gris = sh('pdfimages', '-list', f'{autre}/livre.pdf').stdout; ok('réglé : en gris sur le papier', [x.split()[6] for x in gris.split('\n')[2:-1]] == ['1'] * 5, gris); ok('réglé : en couleur sur la liseuse', b'\x08\x02' in zipfile.ZipFile(f'{autre}/livre.epub').read([x for x in zipfile.ZipFile(f'{autre}/livre.epub').namelist() if '/images/' in x][0])[:30])
        ok('les légendes seules en texte, et le compilateur le dit', 'Le port & l’île' in open(f'{livre}/livre.txt').read() and '"images_hors"' in open(f'{livre}/dit.txt').read() and '"image_floue"' in open(f'{livre}/dit.txt').read(), open(f'{livre}/dit.txt').read()[-900:])
finally: shutil.rmtree(D) if not os.environ.get('GARDER') else print(D)
sys.exit(bilan())
