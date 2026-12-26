#!/bin/bash
# usage : essais/wayland.sh script.js [projet]   GNOME sans écran, isolé du bureau de l'utilisateur.
# BUS_VRAI=$DBUS_SESSION_BUS_ADDRESS : garder l'écran virtuel mais parler au portail du vrai bureau. Celui de la session d'essai attend 25 s un trousseau absent, ce qui fausse l'ouverture.
cd "$(dirname "$0")/.."; S=catulla-$$; export XDG_RUNTIME_DIR_VRAI=$XDG_RUNTIME_DIR
dbus-run-session -- bash -c "gnome-shell --headless --wayland --no-x11 --virtual-monitor 1280x860 --wayland-display=$S >/dev/null 2>&1 & G=\$!; for i in \$(seq 100); do [ -S \$XDG_RUNTIME_DIR/$S ] && break; sleep .1; done; sleep 2; ${BUS_VRAI:+DBUS_SESSION_BUS_ADDRESS=$BUS_VRAI} WAYLAND_DISPLAY=$S ECRAN=wayland essais/lancer.sh $(printf '%q ' "$@"); c=\$?; kill \$G; wait \$G 2>/dev/null; exit \$c"
