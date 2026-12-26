#!/bin/bash
# Longue séance sur une copie du projet témoin. usage : essais/endurance.sh [SECONDES]   Mémoire relevée à chaque centaine de documents ouverts.
cd "$(dirname "$0")/.." || exit 1
W=$(mktemp -d -p "$PWD/essais"); [ -d "$W" ] || exit 1; trap 'rm -rf "$W"' EXIT
cp -r prototype/projet-temoin "$W/T.catulla"; S=${1:-60}
PARTIE=$S DUREE=$((S + 60)) essais/lancer.sh essais/endurance.js "$W/T.catulla" > "$W/s.txt" 2>&1 & J=$!
vu=
while kill -0 $J 2>/dev/null; do
  t=$(grep -a '^TOUR' "$W/s.txt" 2>/dev/null | tail -1)
  if [ -n "$t" ] && [ "$t" != "$vu" ]; then
    vu=$t; p=$(pgrep -f "^$PWD/target/release/catulla $W/T.catulla\$" | head -1)
    m=0; for q in $p $(pgrep -P "${p:-0}"; for c in $(pgrep -P "${p:-0}"); do pgrep -P "$c"; done); do
      r=$(awk '/^Pss:/ {print $2}' "/proc/$q/smaps_rollup" 2>/dev/null); m=$((m + ${r:-0})); done
    echo "     $t : $((m / 1024)) Mio"; echo "$((m / 1024))" >> "$W/m"
  fi
  sleep .3
done
grep -aE '^(ok|ÉCHEC|BILAN|     [0-9])' "$W/s.txt"
awk '{a[NR]=$1} END {n=NR; d=a[int(n*.4)+1]; f=a[n]; print (n > 3 && f < d * 1.25 ? "ok   " : "ÉCHEC"), "SUR-14 mémoire stable : " d " Mio aux deux cinquièmes, " f " à la fin"}' "$W/m"
