#!/bin/bash
# Ce que l'écran montre vraiment : GNOME sans écran, carte graphique, fenêtre agrandie, vraies photos. Un cliché du moteur (`essai_cliche`)
# redessine la page, et ne voit donc pas ce qui manque à l'écran. GNOME seulement.
# usage : essais/ecran.sh   L'essai écrit « photo NOM x y l h » ; la réponse, dans NOM.txt, est le nombre de points foncés à cet endroit.
cd "$(dirname "$0")/.." || exit 1
if [ -z "${DEDANS:-}" ]; then
  W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; export DEDANS=1 W S=catulla-e$$ BUS=${DBUS_SESSION_BUS_ADDRESS:-}
  dbus-run-session -- essais/ecran.sh 2>/dev/null; exit $?
fi
D=${SORTIE:-$PWD/essais/sortie/ecran}; mkdir -p "$D"; rm -f "$D"/e-*.txt "$D"/e-*.png
gnome-shell --headless --unsafe-mode --wayland --no-x11 --virtual-monitor 1920x1080 --wayland-display="$S" > /dev/null 2>&1 & G=$!
for _ in $(seq 100); do [ -S "$XDG_RUNTIME_DIR/$S" ] && break; sleep .1; done; sleep 2
ev() { gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell --method org.gnome.Shell.Eval "const w=global.get_window_actors().map(a=>a.meta_window).find(w=>w.title&&w.title.includes('Catulla')); $1"; }
photo() {
  gdbus call --session --dest org.gnome.Shell.Screenshot --object-path /org/gnome/Shell/Screenshot \
    --method org.gnome.Shell.Screenshot.Screenshot false false "$D/$1.png" > /dev/null
  read -r X Y <<< "$(ev 'const r=w.get_frame_rect(); [r.x,r.y].join(" ")' | grep -oE '[0-9]+ [0-9]+')"
  python3 - "$D/$1" "$X" "$Y" "${@:2}" <<'E'
import os, sys
from PIL import Image
nom, (x0, y0, x, y, l, h) = sys.argv[1], map(int, sys.argv[2:])
vue = Image.open(nom + '.png').convert('L').crop((x0 + x, y0 + y, x0 + x + l, y0 + y + h))
with open(nom + '.part', 'w') as f: f.write(str(sum(vue.histogram()[:128])))
os.replace(nom + '.part', nom + '.txt')
E
}
DBUS_SESSION_BUS_ADDRESS=$BUS WAYLAND_DISPLAY=$S ECRAN=wayland SORTIE=$D DUREE=${DUREE:-80} DEDANS='' stdbuf -oL essais/lancer.sh essais/ecran.js > >(
  while read -r mot reste; do
    case $mot in
      agrandir) ev 'Main.overview.hide(); w.maximize(3); 1' > /dev/null ;;
      # shellcheck disable=SC2086
      photo) photo $reste ;;
      *) echo "$mot $reste" ;;
    esac
  done) 2>/dev/null
c=$?; sleep .3; kill $G; wait $G 2>/dev/null; exit $c
