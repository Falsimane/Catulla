"""Relire les fichiers compilés : ce que partagent compilation.py et ouvertures.py."""
import html, json, os, re, subprocess, sys, unicodedata, zipfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = f'{R}/target/release/examples/compiler'; compte = {'bons': 0, 'rates': 0}
def ok(nom, vrai, detail=''):
    if vrai: compte['bons'] += 1; print('ok  ', nom)
    else: compte['rates'] += 1; print('RATÉ', nom, '—', str(detail)[:700])
def bilan(): print(f'\n{compte["bons"]} réussis, {compte["rates"]} ratés'); return compte['rates'] > 0
def sh(*a, **k): return subprocess.run(a, capture_output=True, text=True, **k)
def polices_livrees(D): os.makedirs(f'{D}/donnees/fonts'); os.symlink(f'{R}/polices', f'{D}/donnees/fonts/catulla'); os.environ['XDG_DATA_HOME'] = f'{D}/donnees'  # comme si le paquet était installé
def atelier(D):
    """Le livre d'essai dans D ; rend sa demande, ses identifiants et de quoi le compiler."""
    sh(sys.executable, f'{R}/essais/livre.py', D); base = json.load(open(f'{D}/demande.json')); n = [0]
    def compiler(fmt, sorties='docx,odt,epub,pdf,html,md,txt', format_=None, **k):
        n[0] += 1; o = f'{D}/c{n[0]}'; os.makedirs(o); json.dump({**base, **k}, open(f'{o}/d.json', 'w'))
        if format_: json.dump(format_, open(f'{o}/f.catulla-format', 'w')); fmt = f'{o}/f.catulla-format'
        r = sh(B, f'{D}/Livre.catulla', fmt, f'{o}/d.json', o, sorties); assert r.returncode == 0 and 'ÉCHEC' not in r.stdout, r.stdout + r.stderr
        open(f'{o}/dit.txt', 'w').write(r.stdout); return o
    return json.load(open(f'{D}/ids.json')), compiler
def epubcheck(o): r = sh(f'{R}/essais/epubcheck.sh', f'{o}/livre.epub'); x = r.stdout + r.stderr; return r.returncode == 0 and re.search(r': 0 [^/\n]+/ 0 [^/\n]+/ 0 ', x) is not None, x[-600:]  # « 0 fatale / 0 erreur / 0 avertissement », dans la langue de l'ordinateur
def libre(o, vers='pdf', de='docx'): lo = f'{o}/lo-{de}'; os.makedirs(lo, exist_ok=True); sh('soffice', f'-env:UserInstallation=file://{o}/profil-{de}-{vers[:4]}', '--headless', '--convert-to', vers, '--outdir', lo, f'{o}/livre.{de}', timeout=100); return f'{lo}/livre.{vers.split(":")[0]}'
def nu(x): return html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'<(br|/p|/h\d|/li|w:br|/w:p|w:tab|/text:p|/text:h|text:line-break|text:tab)\b[^>]*>', ' ', x)))
def fichiers(z): return [z.read(f'OEBPS/{n}').decode() for n in re.findall(r'idref="(p\d+)"', z.read('OEBPS/livre.opf').decode()) for n in [n + '.xhtml']]
def texte(o, s, page=(210, 297, 25)):
    if s == 'epub': z = zipfile.ZipFile(f'{o}/livre.epub'); return ' '.join(nu(re.search('<body.*</body>', c, re.S)[0]) for c in fichiers(z))
    if s == 'docx': z = zipfile.ZipFile(f'{o}/livre.docx'); return nu(z.read('word/document.xml').decode()) + ' ' + ' '.join(nu(z.read(n).decode()) for n in z.namelist() if n.endswith('notes.xml'))
    if s == 'odt': return nu(re.sub(r'<office:annotation .*?</office:annotation>', '', zipfile.ZipFile(f'{o}/livre.odt').read('content.xml').decode().replace('<text:s/>', ' '), flags=re.S))
    if s == 'html': return nu(re.search('<body.*</body>', open(f'{o}/livre.html').read(), re.S)[0])
    if s == 'pdf': l, h, m = [int(x * 72 / 25.4) for x in page]; return sh('pdftotext', '-x', '0', '-y', str(m - 3), '-W', str(l), '-H', str(h - 2 * m + 6), f'{o}/livre.pdf', '-').stdout
    t = open(f'{o}/livre.{s}').read(); return re.sub(r'\\(.)', r'\1', re.sub(r'\]\(https?[^)]*\)|\]\{lang=[^}]*\}|^---\n.*?\n---\n|</?(?:u|sub|sup)>', '', t, flags=re.S)) if s == 'md' else t
def mots(t): return re.findall(r'\w+', unicodedata.normalize('NFKC', t).casefold().replace('\u00ad', ''))
