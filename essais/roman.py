#!/usr/bin/env python3
"""Lancé par roman.sh. perte SORTIE_TUÉE SORTIE_RELUE INSTANT : ce que la coupure a coûté.
livres DOSSIER PROJET : le livre compilé, dans ses sept sorties, contre ce que contiennent les fichiers du projet."""
import html, json, os, re, subprocess, sys, unicodedata, zipfile
rates = 0
def ok(nom, vrai, detail=''):
    global rates
    rates += not vrai
    print('ok   ' if vrai else 'ÉCHEC', nom, '' if vrai else f'→ {str(detail)[:500]}')
if sys.argv[1] == 'perte':
    a, b = (open(p, errors='replace').read() for p in sys.argv[2:4])
    t = [(int(x), int(n)) for x, n in re.findall(r'^T (\d+) mot(\d+)', a, re.M)]
    d = re.search(r'^DERNIER mot(\d+)', b, re.M)
    der = int(d[1]) if d else -1
    perdu = [x for x, n in t if n > der]
    s = (int(sys.argv[4]) - perdu[0]) / 1000 if perdu else 0
    ok(f'RMN-07 tué en pleine frappe : {len(t)} mots tapés, {s:.1f} s de travail perdu au plus', t and d and s < 4, (len(t), der))
    sys.exit(rates > 0)
D, projet = sys.argv[2], sys.argv[3]
def lire(p): return json.load(open(p, encoding='utf-8'))
def docs(p): return {f[:-5]: lire(f'{p}/documents/{f}') for f in os.listdir(f'{p}/documents') if f.endswith('.json')}
def brut(b, notes=None):
    if b['type'] == 'note':
        if notes is not None: notes.append(''.join(brut(x) for x in b.get('content', [])))
        return '\x01'
    return b.get('text', '') + ''.join(brut(x, notes) for x in b.get('content', []))
def mots(t): return re.findall(r'[^\W_]+', unicodedata.normalize('NFKC', t).replace('\u00ad', ''))
def lettres(t): return ''.join(mots(t))  # Un mot coupé en fin de ligne dans un PDF se recolle : seules comptent les lettres et leur ordre.
m, l = lire(f'{projet}/projet.json'), docs(projet)
o = docs(f'{D}/Les Marées.catulla')
ok(f'PRJ-15 le projet rendu est le même, sur {len(o)} documents', set(o) == set(l) and all(o[i][k] == l[i][k] for i in o for k in ('contenu', 'notes', 'titre', 'synopsis')), (len(o), len(l)))
paras, notes, exclus = [], [], []
def suivre(n):
    d = l[n['id']]
    dedans = d['inclureCompilation']
    (paras if dedans else exclus).extend(x for x in [brut(b, notes if dedans else None) for b in d['contenu']] if x.strip())
    for e in n.get('enfants', []): suivre(e)
def jeter(n):
    exclus.extend(brut(b) for b in l[n['id']]['contenu'])
    for e in n.get('enfants', []): jeter(e)
for n in m['arbre']:
    if n['id'] == m['racines']['manuscrit']: suivre(n)
    if n['id'] == m['racines']['corbeille']: jeter(n)
total = sum(len(mots(p)) for p in paras)
ok(f'RMN-10 le manuscrit : {len(paras)} paragraphes, {total} mots, {len(notes)} notes', total > 78000 and len(notes) == 6, notes)
def nu(x): return html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'<(br|/p|/h\d|/li|w:br|/w:p|w:tab|/text:p|/text:h|text:line-break|text:tab)\b[^>]*>', ' ', x)))
def texte(s):
    f = f'{D}/livre.{s}'
    if s == 'epub':
        z = zipfile.ZipFile(f)
        pages = re.findall(r'idref="(p\d+|notes)"', z.read('OEBPS/livre.opf').decode())
        return ' '.join(nu(re.search('<body.*</body>', z.read(f'OEBPS/{n}.xhtml').decode(), re.S)[0]) for n in pages)
    if s == 'docx':
        z = zipfile.ZipFile(f)
        return nu(z.read('word/document.xml').decode()) + ' ' + ' '.join(nu(z.read(n).decode()) for n in z.namelist() if n.endswith('notes.xml'))
    if s == 'odt':
        # Une note y est écrite à l'endroit de son appel : on la lit à la fin, comme ailleurs.
        x = zipfile.ZipFile(f).read('content.xml').decode().replace('<text:s/>', ' ')
        sorties = re.findall(r'<text:note [^>]*>.*?</text:note>', x, re.S)
        return nu(re.sub(r'<text:note [^>]*>.*?</text:note>', '', x, flags=re.S)) + ' ' + ' '.join(nu(n) for n in sorties)
    if s == 'html': return nu(re.search('<body.*</body>', open(f, encoding='utf-8').read(), re.S)[0])
    # Le corps de la page seulement : ni titre courant ni folio.
    if s == 'pdf': return subprocess.run(['pdftotext', '-x', '0', '-y', '68', '-W', '595', '-H', '706', f, '-'], capture_output=True, text=True).stdout
    t = open(f, encoding='utf-8').read()
    return re.sub(r'\\(.)', r'\1', t) if s == 'md' else t
# Une scène réunie à une autre est à la fois dans le livre et dans la corbeille.
dedans = {lettres(p) for p in paras}
exclus = [x for x in (lettres(x) for x in exclus) if len(x) > 100 and x not in dedans]
ok('RMN-10 des textes jetés et exclus à ne pas retrouver', len(exclus) > 10, len(exclus))
for s in ['txt', 'md', 'epub', 'docx', 'odt', 'html', 'pdf']:
    if not os.path.isfile(f'{D}/livre.{s}'):
        ok(f'RMN-10 {s} présent', False)
        continue
    v = texte(s)
    t, n_mots = lettres(v), len(mots(v))
    place, perdu = 0, None
    for p in paras:
        # Entre les deux morceaux d'un paragraphe qui porte une note, il n'y a que l'appel.
        for k, x in enumerate(p.split('\x01')):
            c = lettres(x)
            i = t.find(c, place)
            if i < 0 or (k and i - place > 4):
                perdu = p
                break
            place = i + len(c)
        if perdu: break
    ok(f'RMN-10 {s} : chaque paragraphe, dans l’ordre', perdu is None, perdu)
    ok(f'RMN-10 {s} : les notes y sont', all(lettres(n) in t for n in notes), notes)
    ok(f'RMN-10 {s} : ni scène jetée, ni scène exclue, ni commentaire', not any(x in t for x in exclus) and 'secretaverifier' not in t, [x[:60] for x in exclus if x in t])
    ok(f'RMN-10 {s} : rien de trop', n_mots - total < 400, n_mots - total)
sys.exit(rates > 0)
