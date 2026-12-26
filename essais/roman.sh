#!/bin/bash
# Un roman de plus de 80 000 mots, du projet neuf au livre : écrit, remanié, coupé par kill -9, sauvegardé sur un « autre disque », rendu, compilé, comparé.
# usage : essais/roman.sh   (LANCE=essais/wayland.sh pour Wayland ; GARDER=1 conserve les fichiers)
cd "$(dirname "$0")/.." || exit 1
R=$PWD; W=$(mktemp -d -p "$R/essais"); [ -d "$W" ] || exit 1
[ -n "${GARDER:-}" ] && echo "gardé : $W" || trap 'rm -rf "$W"' EXIT
export GARDE=$W DUREE=${DUREE:-170}; mkdir -p "$W/c" "$W/Clé"; P="$W/Les Marées.catulla"; L=${LANCE:-essais/lancer.sh}
voir() { grep -aE '^(ok|ÉCHEC|BILAN|TypeError|DERNIER)|panicked' "$1" | cut -c1-600; }
"$R/target/release/neuf" "$W/Vide.catulla" "$W/c"
PARTIE=ecrire $L essais/roman.js "$W/Vide.catulla" > "$W/1.txt" 2>&1; voir "$W/1.txt"
(PARTIE=reviser $L essais/roman.js "$P" > "$W/2.txt" 2>&1) & J=$!
for _ in $(seq 1200); do grep -aq '^PRET' "$W/2.txt" 2>/dev/null && break; kill -0 $J 2>/dev/null || break; sleep .1; done
sleep 7; pkill -9 -f "^$R/target/release/catulla $P\$"; F=$(date +%s%3N); wait $J 2>/dev/null; voir "$W/2.txt"
PARTIE=finir $L essais/roman.js "$P" > "$W/3.txt" 2>&1; voir "$W/3.txt"
python3 essais/roman.py perte "$W/2.txt" "$W/3.txt" "$F"
Z=$(find "$W/Clé" -name '*.zip' | sort | tail -1)
[ -n "$Z" ] && echo "ok    PRJ-14 archive sur l’autre disque" || echo "ÉCHEC PRJ-14 rien sur l’autre disque"
PARTIE="compiler:$Z" $L essais/roman.js "$P" > "$W/4.txt" 2>&1; voir "$W/4.txt"
python3 essais/roman.py livres "$W" "$W/Rendu.catulla"
essais/epubcheck.sh "$W/livre.epub" > "$W/e.txt" 2>&1
if [ -s "$W/livre.epub" ] && ! grep -qE 'ERROR|WARNING' "$W/e.txt"; then echo "ok    CMP-04 EPUB sans défaut"; else echo "ÉCHEC CMP-04 EPUB"; head -5 "$W/e.txt"; fi
