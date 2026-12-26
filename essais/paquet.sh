#!/bin/bash
# Le paquet tel que livré : la version précédente fabrique un projet de son format, la nouvelle l'ouvre et le convertit.
# usage : essais/paquet.sh ancien.deb nouveau.deb   Écran virtuel, dossiers isolés, rien n'est installé.
set -u; cd "$(dirname "$0")/.."; R=$PWD; W=$(mktemp -d -p essais); W=$R/$W; O=$R/essais/sortie/paquet; mkdir -p "$O"
LD_LIBRARY_PATH=$R/outils/sys/usr/lib/x86_64-linux-gnu PATH=$R/outils/sys/usr/bin:$PATH "$R/outils/sys/usr/bin/Xvfb" -displayfd 5 -screen 0 1280x860x24 -nolisten tcp 5> "$W/ecran" >/dev/null 2>&1 & X=$!
trap 'kill $X 2>/dev/null; rm -rf "$W"' EXIT; trap exit TERM INT; for _ in $(seq 100); do [ -s "$W/ecran" ] && break; sleep .1; done; N=$(cat "$W/ecran"); unset WAYLAND_DISPLAY; export DISPLAY=:$N GDK_BACKEND=x11
dpkg-deb -x "$1" "$W/a"; dpkg-deb -x "$2" "$W/b"; cp -r prototype/projet-temoin "$W/T.catulla"
n=$(for f in "$W"/b/usr/share/fonts/catulla/*; do fc-scan --format '%{family}|%{style}\n' "$f"; done | sort -u | wc -l); l=$(ls "$W"/b/usr/share/doc/catulla/polices | wc -l); [ "$n $l" = "16 4" ] && echo "ok    16 polices et leurs 4 licences" || echo "ÉCHEC polices du paquet : $n, licences : $l"
tour() { export XDG_CONFIG_HOME=$W/$1c XDG_CACHE_HOME=$W/$1k XDG_DATA_HOME=$W/$1d; "$W/$1/usr/bin/catulla" "$W/T.catulla" >/dev/null 2> "$O/$1.err" & local p=$!; sleep "$2"; import -window root "$O/$1.png"; kill -0 $p && echo "ok    $1 lancé, toujours en marche après $2 s" || echo "ÉCHEC $1 arrêté"; kill $p; wait $p 2>/dev/null; echo "      format $(python3 -c "import json;print(json.load(open('$W/T.catulla/projet.json')).get('format'))") ; archives : $(ls "$XDG_DATA_HOME"/catulla/sauvegardes/* 2>/dev/null | grep -c zip)"; }
tour a 12; cp -r "$W/T.catulla/documents" "$W/avant"; tour b 12
python3 - "$W/avant" "$W/T.catulla/documents" <<'P'
import json, sys, pathlib
def t(b): return b.get('text', '') + ''.join(t(x) for x in b.get('content', []))
a, b = (pathlib.Path(x) for x in sys.argv[1:]); n = diff = manque = 0
for f in a.glob('*.json'):
    n += 1; g = b / f.name
    if not g.exists(): manque += 1; continue
    x, y = json.loads(f.read_text()), json.loads(g.read_text())
    diff += any(([t(p) for p in v['contenu']], v.get('titre'), v.get('synopsis')) != ([t(p) for p in w['contenu']], w.get('titre'), w.get('synopsis')) for v, w in [(x, y)])
print(('ok   ' if n > 300 and not diff and not manque else 'ÉCHEC') + f' conversion : {n} documents, {manque} manquants, {diff} dont le texte, le titre ou le synopsis a changé')
P
