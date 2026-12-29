#!/bin/bash
# Compile l'application avec les outils d'essai. Rend une erreur si quelque chose ne se construit pas : sinon, les essais joueraient l'ancien programme.
set -e; cd "$(dirname "$0")/.."; . outils/env.sh; T=$(mktemp); trap 'rm -f "$T"' EXIT
npm run -s types > "$T" 2>&1 || { cat "$T"; exit 1; }
npm run build > "$T" 2>&1 || { cat "$T"; exit 1; }
touch src-tauri/build.rs
cargo build --release -j 6 -p coeur -p catulla --features catulla/essais > "$T" 2>&1 || bilan=1
grep -E '^(error|warning)' -A9 "$T" | head -40 || true
exit "${bilan:-0}"
