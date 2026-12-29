#!/bin/bash
# Un dossier qui refuse l'écriture, un fichier changé par un autre programme. Tout se passe dans un dossier d'essai, laissé dans /tmp.
cd "$(dirname "$0")/.." || exit 1
W=$(mktemp -d); [ -d "$W" ] || exit 1
P="$W/P.catulla"; O="$W/o.txt"; G="$W/g"; target/release/neuf "$P" "$W/c"
attendre() { for _ in $(seq 400); do grep -aq "^$1" "$O" 2>/dev/null && return; sleep .1; done; }
changer() {
  python3 - "$P/documents/$(grep -a "^$1 " "$O" | cut -d' ' -f2).json" <<'P'
import json, sys
v = json.load(open(sys.argv[1]))
v['contenu'][0]['content'] = [{'type': 'text', 'text': 'VENU D’AILLEURS'}]
json.dump(v, open(sys.argv[1], 'w'))
P
}
# L'ordre des textes, retourné par un autre programme.
retourner() {
  python3 - "$P/projet.json" <<'P'
import json, sys
v = json.load(open(sys.argv[1]))
v['arbre'][0]['enfants'].reverse()
json.dump(v, open(sys.argv[1], 'w'))
P
}
GARDE="$G" "${LANCE:-essais/lancer.sh}" essais/refus.js "$P" > "$O" 2>&1 & j=$!
attendre CHANGE; changer CHANGE; touch "$G/change"
attendre CLASSEUR1; retourner; touch "$G/classeur1"
attendre CLASSEUR2; retourner; touch "$G/classeur2"
attendre REFUSE; chmod a-w "$P/documents"; touch "$G/refuse"
attendre SECOND; changer SECOND; touch "$G/second"
attendre RENDS; chmod u+w "$P/documents"; touch "$G/rendu"
wait $j; code=$?; grep -aE '^(ok|ÉCHEC|BILAN|@)' "$O" | cut -c1-400; exit $code
