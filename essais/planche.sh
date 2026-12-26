#!/bin/bash
# Compile le livre d'essai et dessine une planche de ses pages. usage : planche.sh FORMAT [colonnes] [finesse] [sortie=pdf|docx|odt]
cd "$(dirname "$0")/.."; D=${LIVRE:-essais/sortie/livre}; F=$1; S=${4:-pdf}; O=$D/$F-$S; rm -rf "$O"; mkdir -p "$O"
target/release/examples/compiler $D/Livre.catulla "$F" ${DEMANDE:-$D/demande.json} "$O" $S
if [ $S != pdf ]; then soffice "-env:UserInstallation=file://$PWD/$O/lo" --headless --convert-to pdf --outdir "$O" "$O/livre.$S" > /dev/null 2>&1; fi
pdftoppm -r "${3:-50}" -png "$O/livre.pdf" "$O/pg"; montage "$O"/pg*.png -tile "${2:-7}x" -geometry +4+4 -background '#bbb' "$D/$F-$S.png"; rm -rf "$O/lo"
