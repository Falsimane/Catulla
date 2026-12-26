#!/bin/bash
# Disque débranché, puis dossier protégé, pendant la frappe. Tout se passe dans un dossier d'essai.
cd "$(dirname "$0")/.." || exit 1
W=$(mktemp -d -p "$PWD/essais"); [ -d "$W" ] || exit 1
trap 'chmod -R u+w "$W"; rm -rf "$W"' EXIT
attendre() { for _ in $(seq 400); do grep -aq "^$1" "$2" 2>/dev/null && return; sleep .1; done; }
essai() { # nom, projet, commande de panne, commande de retour
  target/release/neuf "$2" "$W/c-$1"
  PARTIE=$1 GARDE="$W/g-$1" essais/lancer.sh essais/pannes.js "$2" > "$W/$1.txt" 2>&1 & local j=$!
  attendre PRET "$W/$1.txt"; eval "$3"; attendre RENDS "$W/$1.txt"
  [ "$1" = débranché ] && { [ -e "$2" ] && echo "ÉCHEC SUR-12 un faux projet a été créé à la place du vrai" || echo "ok    SUR-12 rien n’est créé à la place du projet absent"; }
  eval "$4"; wait $j
  grep -aE '^(ok|ÉCHEC|BILAN|DIT|BOITE)' "$W/$1.txt" | cut -c1-400
  grep -qs pendant "$W/g-$1"/d/catulla/secours/*.txt && echo "ok    SUR-13 texte non enregistré gardé en clair" || echo "ÉCHEC SUR-13 aucun fichier de secours"
  python3 - "$2" "$(grep -a '^TEXTE' "$W/$1.txt" | cut -c7-)" <<'P'
import glob, json, sys
v = [''.join(x.get('text', '') for b in json.load(open(f))['contenu'] for x in b.get('content', [])) for f in glob.glob(sys.argv[1] + '/documents/*.json')]
print('ok    SUR-12 relu dans le fichier' if sys.argv[2] in v else f'ÉCHEC SUR-12 fichier {v}')
P
}
mkdir "$W/disque"
A="$W/disque/A.catulla"; B="$W/B.catulla"
essai débranché "$A" 'mv "$W/disque" "$W/parti"' 'mv "$W/parti" "$W/disque"' > "$W/a" & essai protégé "$B" 'chmod -R a-w "$B"' 'chmod -R u+w "$B"' > "$W/b" & wait
cat "$W/a" "$W/b"
