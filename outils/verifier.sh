#!/bin/bash
# Tous les contrôles rapides, ensemble : types, imports inutiles, ordre de chargement, mise en page, essais sans fenêtre.
# usage : outils/verifier.sh   Silencieux si tout va bien ; sinon montre ce qui échoue et rend 1.
cd "$(dirname "$0")/.." || exit 1
. outils/env.sh
sorties=$(mktemp -d); noms=(); taches=()
lancer() { local nom=$1; shift; "$@" > "$sorties/$nom" 2>&1 & taches+=($!); noms+=("$nom"); }
lancer types node node_modules/typescript/bin/tsc --noEmit -p interface --noUnusedLocals
lancer ordre node outils/ordre.mjs
lancer mise-en-page node outils/ranger.mjs --verifier
lancer mise-en-page-rust node outils/ranger-rust.mjs --verifier
lancer manuel node --experimental-strip-types --no-warnings outils/manuel.mjs --verifier
lancer interface npm test
lancer coeur cargo test --offline -p coeur --release
bilan=0
for i in "${!taches[@]}"; do
  if wait "${taches[$i]}"; then echo "bien    ${noms[$i]}"
  else bilan=1; echo "ÉCHEC   ${noms[$i]}"; grep -aE 'error|not ok|FAILED|panicked|trop tôt|à ranger|lit ' "$sorties/${noms[$i]}" | head -20; fi
done
rm -r "$sorties"
exit $bilan
