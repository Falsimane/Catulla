#!/bin/bash
# Refait les captures du README (docs/images/) et du manuel (interface/manuel/) avec le projet d'exemple.
# usage : essais/captures.sh   Écran virtuel, dossiers isolés.
cd "$(dirname "$0")/.." || exit 1
mkdir -p docs/images; SORTIE=$PWD/docs/images essais/lancer.sh essais/captures.js
cp docs/images/ecrire.png docs/images/liege.png docs/images/plan.png docs/images/compiler.png interface/manuel/
