#!/bin/bash
# usage : essais/ensemble.sh x|w suite…   Lance plusieurs suites à la fois, sous X11 (x) ou Wayland (w), puis montre bilans et échecs.
# Rend une erreur si une suite échoue ou ne va pas à son terme.
cd "$(dirname "$0")/.." || exit 1
genre=$1; shift
if [ "$genre" = w ]; then lanceur=essais/wayland.sh; export BUS_VRAI=$DBUS_SESSION_BUS_ADDRESS; else lanceur=essais/lancer.sh; fi
racine=$PWD/essais/sortie; mkdir -p "$racine"
for suite in "$@"; do
  # « suite:part » ne joue qu'une part d'une suite longue : les parts tournent ensemble.
  case $suite in *:*) p=${suite#*:} ;; *) p=${PARTIE:-} ;; esac
  PARTIE=$p SORTIE="$racine/$genre-$suite" "$lanceur" "essais/${suite%%:*}.js" > "$racine/$genre-$suite.txt" 2>&1 &
done
wait; code=0
for suite in "$@"; do
  echo "== $genre $suite : $(grep -a BILAN "$racine/$genre-$suite.txt" || echo 'AUCUN BILAN')"
  grep -aE '^ÉCHEC|TypeError|panicked' "$racine/$genre-$suite.txt" | cut -c1-900
  grep -qa 'BILAN .* 0 échoués' "$racine/$genre-$suite.txt" || code=1
done
exit $code
