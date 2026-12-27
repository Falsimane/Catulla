#!/usr/bin/env python3
"""Les huit ouvertures toutes faites, dans de vrais fichiers : EPUBCheck, LibreOffice, poppler. usage : ouvertures.py (après avoir compilé l'exemple « compiler ») ; GARDER=1 conserve les fichiers."""
import collections, concurrent.futures as cf, json, os, re, shutil, sys, tempfile, zipfile
from lecture import *
D = tempfile.mkdtemp(dir=f'{R}/essais/sortie', prefix='ouv-'); polices_livrees(D); ids, compiler = atelier(D)
SORTIES = 'docx,odt,epub,pdf,html,txt'
def lettres(t): return ''.join(mots(t))
def suite(o, s):
    """Le texte d'une sortie, mis à plat. Une lettrine et une césure coupent les mots : on compare des lettres."""
    return lettres(texte(o, s, (140, 205, 19)))
def lire(o, z, n): return zipfile.ZipFile(f'{o}/livre.{z}').read(n).decode()
try:
    os.environ['SOURCE'] = '1'; o = compiler('livre', 'pdf'); os.makedirs(f'{D}/f'); r = sh('node', '--experimental-strip-types', '--no-warnings', f'{R}/essais/ouvertures.mjs', f'{o}/format.json', f'{D}/f'); assert r.returncode == 0, r.stderr; NOMS = r.stdout.split()
    with cf.ThreadPoolExecutor(5) as pool:
        faits = {n: compiler('', SORTIES, format_=json.load(open(f'{D}/f/{n}.json')), options={'sansNotes': True, 'sansLiens': True, 'table': False}) for n in NOMS}
        v = {n: pool.submit(epubcheck, o) for n, o in faits.items()}; w = {n: pool.submit(libre, o) for n, o in faits.items()}; l = {n: pool.submit(libre, o, 'pdf', 'odt') for n, o in faits.items()}
        for i, (n, o) in enumerate(faits.items()):
            f = json.load(open(f'{D}/f/{n}.json')); m = next(x for x in f['misesEnPage'] if x['id'] == 'chapitre'); lettrine, trait, orne = m.get('lettrine', 0) > 0, 'filetHaut' in m or 'filetBas' in m, 'ornement' in m; inclus = f['numerique']['polices']
            ok(f'{n} : EPUBCheck', *v[n].result())
            t = {s: suite(o, s) for s in SORTIES.split(',')}; a = t['txt']; faux = [s for s in ['docx', 'odt', 'epub', 'html'] if t[s] != a]; ok(f'{n} : le même texte dans cinq sorties', not faux and len(a) > 3000, [(s, next(((a[k - 20:k + 20], t[s][k - 20:k + 20]) for k in range(min(len(a), len(t[s]))) if a[k] != t[s][k]), (len(a), len(t[s])))) for s in faux])
            c, p = collections.Counter(a), collections.Counter(re.sub(r'\d', '', t['pdf'])); c = collections.Counter({k: x for k, x in c.items() if not k.isdigit()}); ok(f'{n} : pas une lettre perdue dans le PDF', not c - p, c - p)
            pol = sh('pdffonts', f'{o}/livre.pdf').stdout.split('\n')[2:-1]; ok(f'{n} : PDF composé dans la police choisie, incorporée', pol and all('yes yes yes' in x for x in pol) and any('EBGaramond' in x for x in pol), pol)
            z = zipfile.ZipFile(f'{o}/livre.epub'); noms = z.namelist(); css = ' '.join(z.read(x).decode() for x in noms if x.endswith('.css')); corps = ' '.join(fichiers(z)); nav = lire(o, 'epub', 'OEBPS/nav.xhtml'); opf = lire(o, 'epub', 'OEBPS/livre.opf')
            po = [x for x in noms if re.search(r'\.(otf|ttf)$', x)]; ok(f'{n} : polices {"dans" if inclus else "hors du"} livre numérique', bool(po) == inclus and css.count('@font-face') == len(po) and all(x.split('/')[-1] in opf for x in po), (po, css[:300]))
            ok(f'{n} : feuille ajoutée, sans rien qui aille chercher ailleurs', ('#123456' in css) == (n != 'seul') and 'exemple.fr' not in css and ('css_invalide' if n == 'seul' else 'css_ecarte') in open(f'{o}/dit.txt').read(), (css[-400:], open(f'{o}/dit.txt').read()))
            x = re.search(r'epub:type="bodymatter" href="([^"]+)"', nav); ok(f'{n} : le livre s’ouvre où l’on a dit', x and x[1].split('#')[0] in [y.split('/')[-1] for y in noms], nav[-400:])
            ok(f'{n} : la table garde un titre lisible, sans ornement', ('Départ' in nu(nav)) == (n != 'seul') and 'Prologue' in nu(nav) and '<svg' not in nav and '<img' not in nav, nav[:500])
            d, q = lire(o, 'docx', 'word/document.xml'), lire(o, 'odt', 'content.xml')
            ok(f'{n} : lettrine {"rendue" if lettrine else "absente"} partout', ('w:dropCap="drop"' in d, 'style:drop-cap ' in q + lire(o, 'odt', 'styles.xml'), 'class="lettrine' in corps) == (lettrine,) * 3, ('w:dropCap="drop"' in d, 'style:drop-cap ' in q, 'lettrine' in corps))
            ok(f'{n} : ornement {"rendu" if orne else "absent"} partout', ('<w:drawing' in d, 'data-e="ornement"' in corps or 'class="ornement"' in corps) == (orne or 'dessin' in f and bool(f['dessin']), orne), ('<w:drawing' in d, corps[:900]))
            if trait: ok(f'{n} : filets rendus partout', '<w:pBdr>' in d + lire(o, 'docx', 'word/styles.xml') and 'fo:border-' in q + lire(o, 'odt', 'styles.xml') and re.search(r'filet|border', css))
            ok(f'{n} : XML bien formé', all(sh('xmllint', '--noout', '-', input=y.read(k).decode()).returncode == 0 for y in (zipfile.ZipFile(f'{o}/livre.docx'), zipfile.ZipFile(f'{o}/livre.odt')) for k in y.namelist() if k.endswith(('.xml', '.rels'))))
            pages = {s: sum(bool(q.strip()) for q in sh('pdftotext', y, '-').stdout.split('\f')) for s, y in [('pdf', f'{o}/livre.pdf'), ('docx', w[n].result()), ('odt', l[n].result())]}; ok(f'{n} : LibreOffice ouvre Word et ODT, à peu près le même nombre de pages écrites {pages}', all(abs(y - pages['pdf']) <= 3 for y in pages.values()), pages)
            lo = sh('pdftotext', w[n].result(), '-').stdout; ok(f'{n} : rien de perdu une fois relu', not collections.Counter(k for k in a if not k.isdigit()) - collections.Counter(lettres(lo)), collections.Counter(k for k in a if not k.isdigit()) - collections.Counter(lettres(lo)))
finally: shutil.rmtree(D) if not os.environ.get('GARDER') else print(D)
sys.exit(bilan())
