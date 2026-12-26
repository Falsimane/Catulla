#!/bin/bash
# La vraie boîte d'impression du bureau, dans un écran virtuel : « Imprimer dans un fichier », puis une plage de pages. Aucune imprimante réelle : CUPS est injoignable et le dossier personnel est jetable.
cd "$(dirname "$0")/.." || exit 1; R=$PWD; W=$(mktemp -d); mkdir -p "$W/perso" "$R/essais/sortie/impression"; ko=0
vrai() { if [ "$2" = 1 ]; then echo "ok    IPR-01 $1"; else echo "ÉCHEC IPR-01 $1 → ${3:-}"; ko=1; fi; }
cat > "$W/i.js" <<'E'
(async () => {
  const { K, S, $, $$, dors, note, vrai, attendre, para, planter, boite, fort, fin, pret, rac } = outils(); await pret(); const dit = () => $$('#avis span').map(x => x.textContent).join('|');
  const [d] = await planter(rac().manuscrit, [['Epreuve longue', { contenu: Array.from({ length: 160 }, (_, i) => para(`Paragraphe ${i + 1}. ` + 'La mer monte et la digue tient encore. '.repeat(4))) }]]); await K.ouvrir(d);
  for (const [n, m] of [['toutes les pages', /^\d+ pages envoyées/], ['pages 2-3', /^2 pages envoyées/]]) { $$('#avis div').forEach(x => x.remove()); S.contexte = 'texte'; K.lancer('imprimer'); await boite(); await fort(); vrai(await attendre(() => m.test(dit()), 14000), `IPR-01 imprimé dans un fichier : ${n}`, dit()); await dors(300); }
  $$('#avis div').forEach(x => x.remove()); S.contexte = 'texte'; K.lancer('imprimer'); await boite(); await fort(); await dors(3500); vrai(!dit() && !$('dialog'), 'IPR-01 renoncer : rien ne part', dit()); await fin();
})();
E
X() { LD_LIBRARY_PATH=$R/outils/sys/usr/lib/x86_64-linux-gnu PATH=$R/outils/sys/usr/bin:$PATH exec "$R/outils/sys/usr/bin/Xvfb" -displayfd 5 -screen 0 1280x860x24 -nolisten tcp; }
(X) 5> "$W/ecran" > /dev/null 2>&1 & XV=$!; for _ in $(seq 100); do [ -s "$W/ecran" ] && break; sleep .1; done; DISPLAY=:$(cat "$W/ecran"); export DISPLAY; unset WAYLAND_DISPLAY
HOME=$W/perso CUPS_SERVER=127.0.0.1:1 ECRAN=x11 DUREE=70 SORTIE=$R/essais/sortie/impression essais/lancer.sh "$W/i.js" > "$W/j" 2>&1 & P=$!
fenetre() { for _ in $(seq 150); do F=$(xdotool search --onlyvisible --name '^Epreuve longue$' 2>/dev/null | tail -1); [ -n "$F" ] && return 0; sleep .1; done; return 1; }
clic() { xdotool mousemove --window "$F" "$1" "$2"; sleep .15; xdotool click 1; sleep .25; }
partie() { for _ in $(seq 60); do xdotool search --onlyvisible --name '^Epreuve longue$' > /dev/null 2>&1 || return 0; sleep .1; done; return 1; }
fenetre; vrai "boîte du bureau ouverte, au nom du document" $((! $?)); sleep 1.2; xdotool windowfocus "$F"; clic 120 88; sleep .5; import -window "$F" "$R/essais/sortie/impression/boite.png"; xdotool key --window "$F" Return; partie; vrai "boîte refermée" $((! $?)); A=$(find "$W/perso" -name '*.pdf' | head -1)
n=0; for _ in $(seq 60); do n=$(pdfinfo "$A" 2>/dev/null | awk '/^Pages/{print $2}'); [ "${n:-0}" -gt 3 ] && break; sleep .1; A=$(find "$W/perso" -name '*.pdf' | head -1); done; vrai "PDF complet, format A4 ($n pages)" $(( ${n:-0} > 3 )) "$(ls -R "$W/perso")"; mv "$A" "$W/tout.pdf"
fenetre; sleep 1.2; xdotool windowfocus "$F"; clic 36 429; clic 190 429; xdotool key 2 minus 3; sleep .4; import -window "$F" "$R/essais/sortie/impression/plage.png"; xdotool key Return; partie; for _ in $(seq 60); do A=$(find "$W/perso" -name '*.pdf' | head -1); n=$(pdfinfo "$A" 2>/dev/null | awk '/^Pages/{print $2}'); [ -n "$n" ] && break; sleep .1; done
vrai "le fichier porte le nom du document" $([ "$(basename "$A")" = "Epreuve longue.pdf" ] && echo 1 || echo 0) "$A"; vrai "plage 2-3 : deux pages, les bonnes" $(( ${n:-0} == 2 )) "$n"; [ "${n:-0}" = 2 ] && { a=$(pdftotext -f 2 -l 3 "$W/tout.pdf" - | md5sum); b=$(pdftotext "$A" - | md5sum); vrai "mêmes pages que dans l'impression complète" $([ "$a" = "$b" ] && echo 1 || echo 0); }
fenetre; sleep .6; xdotool windowfocus "$F"; xdotool key Escape; wait $P; grep -aE '^ok|ÉCHEC|BILAN|panick' "$W/j"; grep -qa 'BILAN.* 0 échoués' "$W/j" || ko=1; vrai "aucun fichier provisoire laissé" $([ -z "$(find "$W" -name 'impression-*.pdf')" ] && echo 1 || echo 0); kill $XV; rm -rf "$W"; exit $ko
