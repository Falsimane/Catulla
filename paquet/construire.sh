#!/bin/bash
# Construit paquet/catulla_VERSION_amd64.deb, sans les outils d'essai.
set -e; cd "$(dirname "$0")/.."; . outils/env.sh; npm run -s types; npm run -s build; touch src-tauri/build.rs
# Compilé à part (target/paquet) : le programme d'essai reste en place. Aucun chemin de cet ordinateur ne doit entrer dans le paquet.
# Les bibliothèques de Rust sont souvent rangées dans le dossier personnel, hors du projet : il est masqué aussi, et la dernière règle l'emporte.
export CARGO_TARGET_DIR=$PWD/target/paquet
CARGO_ENCODED_RUSTFLAGS=$(printf -- '--remap-path-prefix=%s=/maison\037--remap-path-prefix=%s=/catulla' "$HOME" "$PWD"); export CARGO_ENCODED_RUSTFLAGS
C="-ffile-prefix-map=$HOME=/maison -ffile-prefix-map=$PWD=/catulla"; case $HOME$PWD in *" "*) ;; *) export CFLAGS="$C" CXXFLAGS="$C" ;; esac
# Toutes les bibliothèques d'abord, celles des essais comprises : la liste des licences les demande, la construction ne les télécharge pas.
cargo fetch --locked --target x86_64-unknown-linux-gnu
P=$CARGO_TARGET_DIR/release/catulla; cargo build --release -j 6 -p catulla
if grep -qa essai_touche "$P"; then echo "outils d'essai présents dans le programme : arrêt"; exit 1; fi
if grep -qaF -e "$PWD" -e "$HOME/" "$P"; then echo "chemin personnel présent dans le programme : arrêt"; exit 1; fi
# Construit sur un système plus récent que Debian 13, le programme ne s'y ouvrirait pas.
G=$(grep -aoE 'GLIBC_2\.[0-9]+' "$P" | cut -d. -f2 | sort -n | tail -1)
if [ "${G:-99}" -gt 41 ]; then echo "le programme demande glibc 2.$G, Debian 13 a la 2.41 : arrêt"; exit 1; fi
V=$(sed -n 's/^version *= *"\(.*\)"/\1/p' src-tauri/Cargo.toml | head -1); R=$(mktemp -d); trap 'rm -rf "$R"' EXIT; chmod 755 "$R"
install -Dm755 -s "$P" "$R/usr/bin/catulla"; install -Dm644 paquet/catulla.desktop "$R/usr/share/applications/catulla.desktop"
for t in 16 24 32; do install -Dm644 src-tauri/icons/petite-$t.png "$R/usr/share/icons/hicolor/${t}x$t/apps/catulla.png"; done
install -Dm644 src-tauri/icons/icon.svg "$R/usr/share/icons/hicolor/scalable/apps/catulla.svg"; install -Dm644 src-tauri/icons/icon.png "$R/usr/share/icons/hicolor/256x256/apps/catulla.png"
# Polices libres, sans changement : le système les voit toutes, LibreOffice aussi. Leurs licences vont avec la documentation.
for f in polices/*.otf polices/*.ttf; do install -Dm644 "$f" "$R/usr/share/fonts/catulla/$(basename "$f")"; done
for f in polices/*.txt; do install -Dm644 "$f" "$R/usr/share/doc/catulla/polices/$(basename "$f")"; done
for f in $(cd dist/pdf && find . -name "LICENSE*" | sed "s|^\./||"); do install -Dm644 "dist/pdf/$f" "$R/usr/share/doc/catulla/pdfjs/$(echo "$f" | tr / -)"; done
python3 paquet/licences.py "$R/usr/share/doc/catulla/licences.txt.gz"; chmod 644 "$R/usr/share/doc/catulla/licences.txt.gz"
mkdir -p "$R/DEBIAN"; cat > "$R/DEBIAN/control" <<C
Package: catulla
Version: $V
Architecture: amd64
Maintainer: Catulla <catulla@localhost>
Installed-Size: $(du -sk "$R/usr" | cut -f1)
Depends: libc6, libgtk-3-0t64 | libgtk-3-0, libwebkit2gtk-4.1-0, hunspell-fr | hunspell-fr-classical | hunspell-fr-comprehensive
Recommends: xdg-desktop-portal, fonts-liberation, speech-dispatcher, speech-dispatcher-espeak-ng
Section: editors
Priority: optional
Description: Logiciel d'écriture longue
 Classeur, texte continu, tableau de liège, plan, notes de bas de page,
 typographie française, versions, révision, recherche, noms proposés à la
 frappe, écoute du texte, impression des fiches, import DOCX, ODT, RTF,
 Markdown et Scrivener, compilation en DOCX, ODT, EPUB, PDF, HTML, Markdown
 et texte. Livré avec quatre polices libres : EB Garamond, Crimson Pro,
 TeX Gyre Pagella et Baskervville.
 Fonctionne entièrement hors ligne.
C
dpkg-deb --root-owner-group -b "$R" "paquet/catulla_${V}_amd64.deb"
