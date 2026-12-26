#!/bin/bash
# Fermer, rouvrir, modifier de l'extérieur, ouvrir deux fois.
cd "$(dirname "$0")/.."; W=$(mktemp -d -p essais); trap 'rm -rf "$W"' EXIT; export GARDE=$PWD/$W/g; mkdir -p $W/g/c; P=$PWD/$W/P.catulla; target/release/neuf $P $W/g/c
PARTIE=un essais/lancer.sh essais/reouverture.js $P > $W/un & J=$!
until grep -q PRET $W/un; do sleep .1; kill -0 $J 2>/dev/null || break; done
GARDE=$PWD/$W/g2 PARTIE=second essais/lancer.sh essais/reouverture.js $P
python3 - "$P" "$(sed -n 's/^PRET //p' $W/un)" <<'P'
import json,sys
f=f'{sys.argv[1]}/documents/{sys.argv[2]}.json'; d=json.load(open(f)); d['contenu']=[{"type":"paragraphe","attrs":{"style":"corps"},"content":[{"type":"text","text":"Changé dehors."}]}]; json.dump(d,open(f,'w'))
P
wait $J; grep -v ETAT $W/un; PARTIE=deux essais/lancer.sh essais/reouverture.js - > $W/deux
if [ -s $W/deux ] && [ "$(grep ETAT $W/un)" = "$(grep ETAT $W/deux)" ]; then echo "ok    PRJ-02 CLA-01 CLA-07 EDT-12 rouvert depuis l'accueil : même document, curseur, plis, zoom"; else echo "ÉCHEC PRJ-02"; diff $W/un $W/deux; fi; grep "INT-09" $W/deux
