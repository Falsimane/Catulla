#!/bin/bash
# Compile l'application avec les outils d'essai.
set -e; cd "$(dirname "$0")/.."; . outils/env.sh; T=$(mktemp); npm run -s types > "$T" 2>&1 || { cat "$T"; rm "$T"; exit 1; }; rm "$T"; npm run build 2>&1 | grep -iE 'error|erreur' || true; touch src-tauri/build.rs; cargo build --release -j 6 -p coeur -p catulla --features catulla/essais 2>&1 | grep -E '^(error|warning)' -A9 | head -40 || true
