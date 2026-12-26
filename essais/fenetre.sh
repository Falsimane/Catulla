#!/bin/bash
# La fenêtre sans barre de titre, sous GNOME sans écran, avec une souris virtuelle : étirer, déplacer, agrandir, réduire, fermer. GNOME seulement.
cd "$(dirname "$0")/.."; R=$PWD
if [ -z "${DEDANS:-}" ]; then
  W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; S=catulla-f$$; printf '(async () => { const { fin, pret, dors } = outils(); await pret(); await dors(20000); await fin(); })();' > "$W/f.js"; export DEDANS=1 W S; BUS=${DBUS_SESSION_BUS_ADDRESS:-} dbus-run-session -- "$R/essais/fenetre.sh" 2>/dev/null; exit $?
fi
gnome-shell --headless --unsafe-mode --wayland --no-x11 --virtual-monitor 1600x1000 --wayland-display="$S" > "$W/gs" 2>&1 & G=$!; for _ in $(seq 100); do [ -S "$XDG_RUNTIME_DIR/$S" ] && break; sleep .1; done; sleep 2
(DBUS_SESSION_BUS_ADDRESS=$BUS WAYLAND_DISPLAY=$S ECRAN=wayland SORTIE=$W/s DEDANS= essais/lancer.sh "$W/f.js" > "$W/j" 2>&1) & P=$!
ev() { gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell --method org.gnome.Shell.Eval "$1"; }
F='const w=global.get_window_actors().map(a=>a.meta_window).find(w=>w.title&&w.title.includes("Catulla"));'
geo() { ev "$F const r=w.get_frame_rect(); [r.x,r.y,r.width,r.height,(w.is_maximized?w.is_maximized():w.get_maximized()?1:0)?1:0,w.minimized?1:0].join(\" \")" | grep -oE '[0-9]+( [0-9]+){5}'; }
bouge() { ev "global.vs.notify_absolute_motion(global.T(),$1,$2); 1" >/dev/null; sleep .06; }; bouton() { ev "global.vs.notify_button(global.T(),1,imports.gi.Clutter.ButtonState.$1); 1" >/dev/null; sleep .06; }; clic() { bouge "$1" "$2"; bouton PRESSED; bouton RELEASED; }
pos() { read -r X Y L H M N <<< "$(geo)"; }; ko=0; vrai() { if [ "$2" = 1 ]; then echo "ok    INT-07 $1"; else echo "ÉCHEC INT-07 $1 → $X $Y $L $H $M $N"; ko=1; fi; }; oui() { (( $1 )) && echo 1 || echo 0; }
for _ in $(seq 80); do [ -n "$(geo)" ] && break; sleep .15; done; ev "Main.overview.hide(); const C=imports.gi.Clutter; global.vs=C.get_default_backend().get_default_seat().create_virtual_device(C.InputDeviceType.POINTER_DEVICE); global.T=()=>imports.gi.GLib.get_monotonic_time(); 1" >/dev/null; sleep 2.5
pos; l=$L; h=$H; bouge $((X+L+1)) $((Y+H+1)); bouton PRESSED; bouge $((X+L-40)) $((Y+H-40)); bouge $((X+L-60)) $((Y+H-50)); bouton RELEASED; sleep .4; pos; vrai "étirée par le coin" "$(oui "L < l && H < h")"
x=$X; bouge $((X+L/2-240)) $((Y+20)); bouton PRESSED; for d in 5 20 60 100 140; do bouge $((X+L/2-240+d)) $((Y+20+d/2)); done; bouton RELEASED; sleep .5; l=$L; pos; vrai "déplacée par le bandeau" "$(oui "X > x + 80 && L == l")"
clic $((X+L/2-240)) $((Y+20)); clic $((X+L/2-240)) $((Y+20)); sleep .7; pos; vrai "agrandie d'un double clic" "$M"; clic $((X+L-61)) $((Y+27)); sleep .7; pos; vrai "rendue par le bouton" "$(oui "M == 0 && L == l")"
clic $((X+L-95)) $((Y+27)); sleep .7; pos; vrai "réduite par le bouton" "$N"; ev "$F w.unminimize(); w.activate(0); 1" >/dev/null; sleep .7; pos; clic $((X+L-27)) $((Y+27)); for _ in $(seq 20); do [ -z "$(geo)" ] && break; sleep .15; done; vrai "fermée par le bouton" "$([ -z "$(geo)" ] && echo 1 || echo 0)"
wait $P; kill $G; wait $G 2>/dev/null; exit $ko
