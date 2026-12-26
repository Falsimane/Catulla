# Compare les fichiers du projet avant et après : chaque marque est dans son document, à sa place, et nulle part ailleurs.
import json, sys, pathlib
avant, apres, journal = map(pathlib.Path, sys.argv[1:4]); m = dict(l.split()[1:3] for l in journal.read_text().splitlines() if l.startswith('M '))
def texte(b): return b.get('text', '') + ''.join(texte(x) for x in b.get('content', []))
lire = lambda d: {f.stem: '\n'.join(texte(b) for b in json.loads(f.read_text())['contenu']) for f in (d / 'documents').glob('*.json')}
a, b = lire(avant), lire(apres); faux = [i for i in b if i in m and not (b[i].count(m[i]) == a[i].count(m[i]) + 1 and any(b[i][:k] + b[i][k + 3:] == a[i] for k in range(len(b[i])) if b[i][k:k + 3] == m[i]))]; autres = [i for i in b if i not in m and b[i] != a.get(i)]
print(('ok   ' if len(m) == 50 and not faux and not autres and a.keys() == b.keys() else 'ÉCHEC') + f' SCR-01 fichiers relus sur le disque : {len(m) - len(faux)} marques sur 50 dans le bon document, {len(autres)} autre document changé')
