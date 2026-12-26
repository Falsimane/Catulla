#!/bin/bash
# Accents par touches mortes, par chacune des méthodes de saisie du bureau. Rien ne touche au vrai IBus : service, bus et dossiers à part.
cd "$(dirname "$0")/.." || exit 1
echo "— GTK seul (X11)"; GTK_IM_MODULE=gtk-im-context-simple essais/lancer.sh essais/accents.js | grep -aE 'ÉCHEC|BILAN'
echo "— GNOME sous Wayland"; BUS_VRAI=${BUS_VRAI:-$DBUS_SESSION_BUS_ADDRESS} essais/wayland.sh essais/accents.js 2>&1 | grep -aE 'ÉCHEC|BILAN'
