#!/usr/bin/env python3
"""Rassemble les licences des bibliothèques embarquées dans le programme. usage : licences.py SORTIE.gz"""
import collections, gzip, json, os, re, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = json.loads(subprocess.run(['cargo', 'metadata', '--format-version', '1', '--offline', '--filter-platform', 'x86_64-unknown-linux-gnu'], cwd=R, capture_output=True, text=True, check=True).stdout)
libs = [(p['name'], p['version'], p.get('license') or 'voir le texte', p.get('repository') or '', os.path.dirname(p['manifest_path'])) for p in m['packages'] if p.get('source')]
for d, _, f in os.walk(f'{R}/node_modules'):
    if 'package.json' in f and re.search(r'node_modules/(prosemirror-[a-z]+|orderedmap|rope-sequence|w3c-keyname|pdfjs-dist)$', d):
        j = json.load(open(f'{d}/package.json')); r = j.get('repository') or ''; libs.append((j['name'], j['version'], j.get('license', ''), r.get('url', '') if isinstance(r, dict) else r, d))
textes = collections.defaultdict(list); sans = []
for nom, v, lic, _, d in sorted(libs):
    l = [f for f in sorted(os.listdir(d)) if re.match(r'(?i)(licen[cs]e|copying|notice|unlicense)', f) and os.path.isfile(f'{d}/{f}')]
    if not l: sans.append(f'{nom} {v} ({lic})')
    for f in l: textes[open(f'{d}/{f}', errors='replace').read().strip()].append(f'{nom} {v}')
o = ["Catulla contient les bibliothèques libres ci-dessous. Leur code source, non modifié, se trouve à l'adresse indiquée.\n"]
o += [f'{n} {v} : {l}  {u}' for n, v, l, u, _ in sorted(libs)]
if sans: o += ['\nSans fichier de licence dans leur archive ; la licence déclarée est celle indiquée plus haut :', ', '.join(sans)]
for t, l in sorted(textes.items(), key=lambda x: x[1]): o += ['\n' + '=' * 78, ', '.join(sorted(set(l))), '-' * 78, t]
with open(sys.argv[1], 'wb') as f, gzip.GzipFile('', 'wb', 9, f, 0) as g: g.write('\n'.join(o).encode())
print(f'{len(libs)} bibliothèques, {len(textes)} textes de licence, {len(sans)} sans texte')
