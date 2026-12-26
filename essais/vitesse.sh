#!/bin/bash
# Mesures sur une copie du projet témoin de 300 000 mots. LANCE=essais/wayland.sh pour Wayland. Rien d'autre ne doit tourner.
cd "$(dirname "$0")/.."; W=$(mktemp -d -p essais); trap 'rm -rf "$W"' EXIT; trap exit TERM INT; export GARDE=$PWD/$W/g DUREE=100; L=${LANCE:-essais/lancer.sh}; P=$PWD/$W/T.catulla; cp -r prototype/projet-temoin $P
# Sans argument : tout. « continu » ou « seul » : une moitié, pour les sessions lentes à démarrer.
# « reecrire » : la frappe avec une passe de révision et la relecture.
[ "${1:-}" = reecrire ] && { $L essais/perf-reecrire.js $P; exit; }
[ "${1:-}" = plan ] && { $L essais/perf-plan.js $P; exit; }
# « chercher » : la barre de recherche, sur 50 000 et 300 000 mots.
[ "${1:-}" = chercher ] && { $L essais/perf-chercher.js $P; exit; }
[ "${1:-}" = seul ] || { $L essais/ouverture.js $P; cp -r $P $W/avant; $L essais/continu.js $P > $W/j; grep -v '^M ' $W/j; python3 essais/continu.py $W/avant $P $W/j; }
[ "${1:-}" = continu ] || { $L essais/ouverture.js $P; $L essais/perf.js $P; }
