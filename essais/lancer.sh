#!/bin/bash
# Le serveur X choisit son numéro : tiré au hasard, deux essais parallèles pouvaient partager un écran et s'arrêter ensemble.
# usage : essais/lancer.sh script.js [projet]   Écran virtuel X11, dossiers personnels isolés. ECRAN=wayland|x11 : vrai bureau.
set -u; R=$(cd "$(dirname "$0")/.." && pwd); T=$(mktemp -d); G=${GARDE:-$T}; mkdir -p "$G"; : "${SORTIE:=$R/essais/sortie}"; mkdir -p "$SORTIE"; P=${2:-}
if [ -z "$P" ]; then P=$T/Essai.catulla; "$R/target/release/neuf" "$P" "$T/c"; fi
[ -f "$R/essais/corpus/portrait.png" ] || python3 "$R/essais/corpus.py" "$R/essais/corpus"
[ -d "$R/essais/corpus/Marée.scriv" ] || python3 "$R/essais/scriv.py" "$R/essais/corpus/Marée.scriv"
{ echo "window.__sortie='$SORTIE';window.__racine='$R';window.__dossier='$G';window.__partie='${PARTIE:-}';window.__voix='$T/voix.txt';"; cat "$R/essais/outils.js" "$R/essais/collage.js" "$1"; } > "$T/s.js"
export XDG_CONFIG_HOME=$G/c XDG_CACHE_HOME=$G/k XDG_DATA_HOME=$G/d CATULLA_ESSAI=$T/s.js
# Les polices livrées, comme si le paquet était installé.
mkdir -p "$G/d/fonts"; ln -sfn "$R/polices" "$G/d/fonts/catulla"
# Faux navigateur : il note l'adresse reçue au lieu de l'ouvrir. Aucun essai ne touche au vrai.
mkdir -p "$G/d/applications" "$G/c"; printf '#!/bin/bash\nmkdir -p "%s/lien/$(printf %%s "$1" | tr -c "a-zA-Z0-9" _)"\ntouch "%s/lien/$(printf %%s "$1" | tr -c "a-zA-Z0-9" _)/projet.json"\n' "$G" "$G" > "$G/navigateur.sh"; chmod +x "$G/navigateur.sh"
printf '[Desktop Entry]\nType=Application\nName=Essai\nExec=%s/navigateur.sh %%u\nMimeType=x-scheme-handler/http;x-scheme-handler/https;x-scheme-handler/mailto;\n' "$G" > "$G/d/applications/essai-navigateur.desktop"
printf '[Default Applications]\nx-scheme-handler/http=essai-navigateur.desktop\nx-scheme-handler/https=essai-navigateur.desktop\nx-scheme-handler/mailto=essai-navigateur.desktop\n' > "$G/c/mimeapps.list"
if [ -z "${ECRAN:-}" ]; then LD_LIBRARY_PATH=$R/outils/sys/usr/lib/x86_64-linux-gnu PATH=$R/outils/sys/usr/bin:$PATH "$R/outils/sys/usr/bin/Xvfb" -displayfd 5 -screen 0 1280x860x24 -nolisten tcp 5> "$T/ecran" >/dev/null 2>&1 & X=$!; for _ in $(seq 100); do [ -s "$T/ecran" ] && break; sleep .1; done; N=$(cat "$T/ecran"); [ -z "${ECRAN:-}" ] && { export DISPLAY=:$N GDK_BACKEND=x11; unset WAYLAND_DISPLAY; }; else export GDK_BACKEND=$ECRAN; X=; fi
# Un essai qui écoute parle à un faux service ; les autres n'en ont aucun. Rien ne va aux haut-parleurs.
unset SPEECHD_ADDRESS; VX=; if grep -q __voix "$1"; then python3 "$R/essais/voix.py" "$T/voix.sock" "$T/voix.txt" & VX=$!; export SPEECHD_ADDRESS=unix_socket:$T/voix.sock; fi
sed -i "1s/^/window.__t0=$(date +%s%3N);/" "$T/s.js"
timeout "${DUREE:-90}" "$R/target/release/catulla" "$P" 2> "$T/err"; c=$?
grep -vE 'libEGL|MESA|dconf|Gtk-WARNING|^$' "$T/err" | head -20; [ -n "$X" ] && kill $X; [ -n "$VX" ] && kill $VX; rm -rf "$T"; exit $c
