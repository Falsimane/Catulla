# Après un kill -9 : ce que contient le fichier, ce que l'application rouvre, et l'âge de la première frappe perdue.
import json, sys, pathlib
journal, projet, relu, fin = sys.argv[1:5]; l = [x.split() for x in open(journal, errors='replace')]; ident = next((x[1] for x in l if x[0:1] == ['D']), None); mots = {int(x[2][1:]): int(x[1]) for x in l if len(x) == 3 and x[0] == 'T' and x[2][1:].isdigit()}
def texte(b): return b.get('text', '') + ''.join(texte(x) for x in b.get('content', []))
d = json.loads((pathlib.Path(projet) / 'documents' / f'{ident}.json').read_text()); t = '\n'.join(texte(b) for b in d['contenu']); entiers = t.split() if t.endswith(' ') else t.split()[:-1]
suite = entiers == [f'm{i}' for i in range(len(entiers))]; perdus = [h for n, h in mots.items() if n >= len(entiers)]; perte = int(fin) - min(perdus) if perdus else 0
r = next((x.rstrip('\n').split(' ', 2) for x in open(relu, errors='replace') if x.startswith('RELU ')), ['', '', '""']); ouvert = r[1] == ident and json.loads(r[2]) == t
print(('ok   ' if suite and entiers and perte < 2500 and ouvert else 'ÉCHEC') + f' PRJ-04/08 kill -9 : {len(mots)} mots tapés, {len(entiers)} dans le fichier, perte {perte} ms, suite intacte {suite}, rouvert au même endroit {ouvert}')
