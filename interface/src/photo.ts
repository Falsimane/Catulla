// Ce qu'un fichier d'image porte en plus de l'image. Pur, essayé à part.

/** Vrai s'il faut le récrire avant de le garder : il porte des réglages de l'appareil (et parfois le lieu de la photo), il est tourné sur le
 * côté par une simple note, ou ses couleurs sont celles d'une presse, que les liseuses ne savent pas rendre. */
export function aRecrire(o: Uint8Array): boolean {
  const lettres = (p: number, n: number) => String.fromCharCode(...o.subarray(p, p + n)),
    mot = (p: number) => (o[p] << 8 | o[p + 1]) >>> 0;
  if (lettres(1, 3) === 'PNG') {
    for (let p = 8; p + 12 <= o.length;) {
      const long = mot(p) * 65536 + mot(p + 2), nom = lettres(p + 4, 4);
      if (nom === 'eXIf') return true;
      if (nom === 'IDAT' || nom === 'IEND') return false;
      p += long + 12;
    }
    return false;
  }
  if (o[0] !== 0xff || o[1] !== 0xd8) return true;
  for (let p = 2; p + 4 <= o.length;) {
    if (o[p] !== 0xff) return true;
    const m = o[p + 1];
    if (m === 0xff) { p++; continue; }
    if (m === 0xda || m === 0xd9) return false;
    if (m === 0xe1 && /^(Exif|http)/.test(lettres(p + 4, 4))) return true;
    // Début d'image : le nombre de couleurs vient après la précision et les deux dimensions.
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m) && o[p + 9] > 3) return true;
    p += 2 + mot(p + 2);
  }
  return true;
}
/** Taille à laquelle une image se garde : jamais agrandie, sauf un dessin sans dimension propre. */
export function tailleGardee(l: number, h: number, cote: number, dessin = false): [number, number] {
  const k = dessin ? cote / Math.max(l, h) : Math.min(1, cote / Math.max(l, h));
  return [Math.max(1, Math.round(l * k)), Math.max(1, Math.round(h * k))];
}
