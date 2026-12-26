#!/bin/bash
# Refait les captures du README (docs/images/) avec le projet d'exemple : clair, liège, sombre.
# usage : essais/captures.sh   Écran virtuel, dossiers isolés.
cd "$(dirname "$0")/.." || exit 1
mkdir -p docs/images; SORTIE=$PWD/docs/images essais/lancer.sh essais/captures.js
