#!/bin/bash
# Sûreté sur l'application entière : kill -9 en pleine frappe (KILLS fois), disque plein, fermeture normale.
cd "$(dirname "$0")/.."; W=$(mktemp -d -p essais); trap 'rm -rf "$W"' EXIT; export GARDE=$PWD/$W/g; mkdir -p $W/g/c; P=$W/P.catulla
target/release/neuf $P $W/g/c
for i in $(seq ${KILLS:-4}); do
  (PARTIE=tuer essais/lancer.sh essais/surete.js $P > $W/t.txt 2>&1) & J=$!
  sleep $((4 + i % 3)).$((RANDOM % 10)); pkill -9 -f "^$PWD/target/release/catulla $P\$"; F=$(date +%s%3N); wait $J 2>/dev/null
  cp -r $P $W/apres; PARTIE=relire essais/lancer.sh essais/surete.js $P > $W/r.txt 2>&1; python3 essais/surete.py $W/t.txt $W/apres $W/r.txt $F; rm -r $W/apres
done
cp -r $P $W/Q.catulla
GARDE=$PWD/$W/h unshare -rm bash -c "mkdir -p $W/vol; mount -t tmpfs -o size=3M tmpfs $W/vol; cp -r $W/Q.catulla $W/vol/Q.catulla; dd if=/dev/zero of=$W/vol/bourre bs=1k count=\$((\$(df --output=avail $W/vol | tail -1) - 200)) status=none
PARTIE=plein essais/lancer.sh essais/surete.js $W/vol/Q.catulla | while read -r l; do echo \"     \$l\"; [ \"\$l\" = PRET ] && { ls -l $W/vol/Q.catulla/documents | wc -l; rm $W/vol/bourre; }; done; python3 -c \"
import json,glob
v=[json.load(open(f)) for f in glob.glob('$W/vol/Q.catulla/documents/*.json')]; print('ok    PRJ-09 texte enregistré une fois la place libérée' if any(len(json.dumps(x))>300000 for x in v) else 'ÉCHEC PRJ-09')\""
PARTIE=fermer essais/lancer.sh essais/surete.js $P; echo "     code de sortie $?"
[ $(find $W/g/d -name '*.zip' | wc -l) = 1 ] && grep -rlq '"fin"' $P/documents && echo "ok    PRJ-13 fermeture : texte enregistré, archive faite" || echo "ÉCHEC PRJ-13"
