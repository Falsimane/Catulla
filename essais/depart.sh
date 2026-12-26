#!/bin/bash
# Lancer Catulla sur l'accueil avec des réglages retenus ou abîmés : jamais de fenêtre vide.
# usage : essais/depart.sh   (LANCE=essais/wayland.sh pour Wayland)
cd "$(dirname "$0")/.." || exit 1
W=$(mktemp -d -p "$PWD/essais"); trap 'rm -rf "$W"' EXIT; L=${LANCE:-essais/lancer.sh}; ko=0; export BUS_VRAI=${BUS_VRAI:-${DBUS_SESSION_BUS_ADDRESS:-}}
voir() { # NOM [préférences] : une session neuve, ou celle du dossier W/NOM si elle existe déjà
  local d=$W/${3:-$1}; mkdir -p "$d/c/catulla"; [ -n "${2:-}" ] && printf '%s' "$2" > "$d/c/catulla/preferences.json"
  GARDE=$d DUREE=15 PARTIE=$1 $L essais/depart.js - > "$W/$1.txt" 2>&1
  if ! grep -q '^ok ' "$W/$1.txt" || grep -qE '^ÉCHEC' "$W/$1.txt"; then echo "ÉCHEC INT-09 $1 : $(grep -vE '^ok' "$W/$1.txt" | head -3 | tr '\n' ' ')$(tail -1 "$d/d/catulla/journal.txt" 2>/dev/null | cut -c1-200)"; return 1; fi
  grep '^ok ' "$W/$1.txt" | grep -v 'SUR aucune'
}
CATULLA_DEPART_MANQUE=1 voir secours '{"apparence":3,"division":"cote","recents":["/absent.catulla"],"abrev":[["qqn","quelqu’un"]]}' || ko=1
suivi='{"suivi":true,"mode":"liege"}'
voir fermer && voir rouvrir '' fermer || ko=1
voir fermer-plan && voir rouvrir-plan '' fermer-plan || ko=1
P=()
essai() { voir "$1" "$2" & P+=($!); [ ${#P[@]} -ge 4 ] && attends; }
attends() { for p in "${P[@]}"; do wait "$p" || ko=1; done; P=(); }
essai cote '{"apparence":3,"division":"cote","volets":['"$suivi"',{}]}'
essai dessous '{"apparence":3,"division":"dessous","inspecteurVisible":true,"onglet":"notes"}'
essai signets '{"apparence":3,"inspecteurVisible":true,"onglet":"signets","classeurVisible":false}'
essai versions '{"apparence":3,"inspecteurVisible":true,"onglet":"instantanes","barreMenus":true,"theme":"sombre"}'
essai inconnus '{"apparence":3,"division":"xyz","onglet":"xyz","theme":"xyz","cible":"xyz","aspect":"xyz"}'
essai absurdes '{"apparence":3,"division":4,"volets":[null,7],"ratio":"a","espaces":[null,3,{"nom":"x"}],"colonnes":[null],"projets":[],"focus":null,"recents":[1,null]}'
essai vides '{"apparence":3,"volets":[],"typo":{},"focus":{},"favoris":["/absent.catulla"],"recents":["/absent.catulla"]}'
essai ancien '{"apparence":1,"division":"cote","rouvrir":true}'
attends
[ $ko = 0 ] && echo "BILAN départ : tout s'ouvre" || { echo "BILAN départ : ÉCHEC"; exit 1; }
