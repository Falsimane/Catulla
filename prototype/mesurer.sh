#!/bin/sh
# usage : mesurer.sh wayland|x11 nom
cd "$(dirname "$0")"; mkdir -p resultats; export GDK_BACKEND=$1 BANC=1 SORTIE=$PWD/resultats/$2 T0=$(date +%s%3N)
exec timeout 170 src-tauri/target/release/prototype projet-temoin
