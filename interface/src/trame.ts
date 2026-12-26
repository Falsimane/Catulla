// Le plan du livre : ses scènes dans l'ordre du manuscrit, rangées en colonnes, reliées par des flèches. Pur : ni état ni document.
/** Une seule colonne sans nom : le plan n'en montre aucune. */
export interface Colonne { id: string; nom: string; scenes: string[] }
export interface Lien { de: string; vers: string; mot?: string }
export interface Trame {
  colonnes: Colonne[];
  liens: Lien[];
  /** Ce que l'auteur a coché ou décoché : scène, fiche. Le reste se lit dans le texte. */
  presents: Record<string, Record<string, boolean>>
}
export const MOT_MAX = 40, NOM_MAX = 60;
export const ordreDe = (t: Trame): string[] => t.colonnes.flatMap(c => c.scenes);
export const enColonnes = (t: Trame) => t.colonnes.length > 1 || !!t.colonnes[0]?.nom;
const memes = (l: Lien, de: string, vers: string) => l.de === de && l.vers === vers;
export const lienDe = (t: Trame, de: string, vers: string) => t.liens.find(l => memes(l, de, vers));

/** Le plan vient d'un fichier : tout y est vérifié, et ce qui n'a pas de sens est laissé de côté. */
export function lireTrame(x: unknown): Trame | null {
  const objet = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v)
    ? v as Record<string, unknown>
    : {},
    suite = (v: unknown): unknown[] => Array.isArray(v) ? v : [],
    dit = (v: unknown, n: number) => typeof v === 'string' ? v.slice(0, n) : '';
  const o = objet(x), vues = new Set<string>(), noms = new Set<string>();
  const colonnes = suite(o.colonnes).map(objet).flatMap((c): Colonne[] => {
    const id = dit(c.id, 60);
    if (!id || noms.has(id)) return [];
    noms.add(id);
    const scenes = suite(c.scenes).filter((i): i is string => typeof i === 'string' && !vues.has(i) && !!vues.add(i));
    return [{ id, nom: dit(c.nom, NOM_MAX), scenes }];
  });
  if (!colonnes.length) return null;
  const faits = new Set<string>(), liens = suite(o.liens).map(objet).flatMap((l): Lien[] => {
    const de = dit(l.de, 60), vers = dit(l.vers, 60), mot = dit(l.mot, MOT_MAX).trim(), cle = `${de}>${vers}`;
    if (!vues.has(de) || !vues.has(vers) || de === vers || faits.has(cle)) return [];
    faits.add(cle);
    return [{ de, vers, ...(mot ? { mot } : {}) }];
  });
  const presents = Object.fromEntries(Object.entries(objet(o.presents)).map(([i, v]) => [
    i, Object.fromEntries(Object.entries(objet(v)).filter((e): e is [string, boolean] => typeof e[1] === 'boolean'))
  ]));
  return { colonnes, liens, presents };
}
/** Plan d'un livre qui n'en a pas encore : ses scènes à la suite, chacune reliée à la suivante. */
export const premiereTrame = (colonnes: Colonne[]): Trame => {
  const l = colonnes.flatMap(c => c.scenes);
  return { colonnes, liens: l.slice(1).map((vers, k) => ({ de: l[k], vers })), presents: {} };
};

/** Chaque scène garde sa colonne, sauf si l'ordre du livre l'en empêche : la minorité suit alors ses voisines. `vise` : colonne imposée. */
export function repartir(colonnes: Colonne[], ordre: string[], vise = new Map<string, number>()): Colonne[] {
  const de = new Map(colonnes.flatMap((c, k) => c.scenes.map((i): [string, number] => [i, k]))),
    K = colonnes.length, venues: number[][] = [];
  let cout = new Array<number>(K).fill(0);
  for (const [n, i] of ordre.entries()) {
    const sien = vise.get(i) ?? de.get(i), poids = vise.has(i) ? ordre.length + 1 : 1, d: number[] = [];
    let mieux = 0;
    cout = cout.map((_, k) => {
      if (n && cout[k] < cout[mieux]) mieux = k;
      d.push(n ? mieux : k);
      return (n ? cout[mieux] : 0) + (sien === undefined || sien === k ? 0 : poids);
    });
    venues.push(d);
  }
  const ou = new Array<number>(ordre.length);
  let k = cout.indexOf(Math.min(...cout));
  for (let n = ordre.length - 1; n >= 0; n--) { ou[n] = k; k = venues[n][k]; }
  return colonnes.map((c, k) => ({ ...c, scenes: ordre.filter((_, n) => ou[n] === k) }));
}
/** Le fil suit l'ordre du livre : une scène glissée entre deux autres s'y insère, une scène partie le laisse se refermer. Les flèches qui sautent
 * plus loin sont à l'auteur : elles ne bougent pas. Une scène à l'écart du fil y reste ; `seules` : celles qui y naissent. */
export function renouer(liens: Lien[], avant: string[], apres: string[], seules = new Set<string>()): Lien[] {
  const lies = new Set(liens.map(l => `${l.de}>${l.vers}`)),
    lie = (a: string | undefined, b: string | undefined) => !!a && !!b && lies.has(`${a}>${b}`),
    suivantes = (l: string[]) => new Map(l.slice(1).map((x, k): [string, string] => [l[k], x])),
    suite = suivantes(avant), prec = new Map([...suite].map(([a, b]): [string, string] => [b, a])),
    la = new Set(apres), etait = new Set(avant), ecart = new Set(avant.length < 2 ? [] : avant.filter(i =>
      !lie(prec.get(i), i) && !lie(i, suite.get(i)))),
    fil = apres.filter(i => !seules.has(i) && !ecart.has(i)), suiteN = suivantes(fil),
    rang = new Map(fil.map((i, k): [string, number] => [i, k]));
  // Le fil sortait-il d'ici, entrait-il là ? Au bout du livre, il va jusqu'où il allait.
  const sort = (a: string) => !etait.has(a) || (suite.has(a)
    ? lie(a, suite.get(a))
    : !prec.has(a) || lie(prec.get(a), a)),
    entre = (b: string) => !etait.has(b) || (prec.has(b) ? lie(prec.get(b), b) : !suite.has(b) || lie(b, suite.get(b)));
  const mots = new Map<string, string>(), garde = liens.filter(l => {
    if (!la.has(l.de) || !la.has(l.vers)) return false;
    if (suite.get(l.de) !== l.vers || suiteN.get(l.de) === l.vers) return true;
    const a = rang.get(l.de)!, b = rang.get(l.vers)!;
    if (b > a && fil.slice(a + 1, b).every(i => !etait.has(i))) {
      if (l.mot) mots.set(l.de, l.mot);
      return false;
    }
    return !!l.mot;
  }), faits = new Set(garde.map(l => `${l.de}>${l.vers}`));
  for (const [a, b] of suiteN) {
    if (faits.has(`${a}>${b}`) || faits.has(`${b}>${a}`) || suite.get(a) === b || !sort(a) || !entre(b)) continue;
    const mot = mots.get(a);
    garde.push({ de: a, vers: b, ...(mot ? { mot } : {}) });
  }
  return garde;
}
/** Le plan tel qu'il est après un changement du manuscrit, d'où qu'il vienne. */
export function accorder(
  t: Trame,
  ordre: string[],
  o: { vise?: Map<string, number>; seules?: Set<string> } = {}
): Trame {
  const avant = ordreDe(t);
  if (!o.vise && avant.length === ordre.length && avant.every((i, k) => i === ordre[k])) return t;
  return { ...t, colonnes: repartir(t.colonnes, ordre, o.vise), liens: renouer(t.liens, avant, ordre, o.seules) };
}

// ——— Gestes de l'auteur. Chacun rend un nouveau plan, ou `null` s'il n'y a rien à faire ———
export const relier = (t: Trame, de: string, vers: string): Trame | null => de === vers || lienDe(t, de, vers)
  ? null
  : { ...t, liens: [...t.liens.filter(l => !memes(l, vers, de)), { de, vers }] };
export const delier = (t: Trame, de: string, vers: string): Trame | null => lienDe(t, de, vers)
  ? { ...t, liens: t.liens.filter(l => !memes(l, de, vers)) }
  : null;
export function nommerLien(t: Trame, de: string, vers: string, mot: string): Trame | null {
  const l = lienDe(t, de, vers), m = mot.trim().slice(0, MOT_MAX);
  if (!l || (l.mot ?? '') === m) return null;
  return { ...t, liens: t.liens.map(x => x === l ? { de, vers, ...(m ? { mot: m } : {}) } : x) };
}
/** Commence une colonne à cette scène, ou en ajoute une vide à la fin. `nommer` donne un nom d'attente à celles qui n'en ont pas. */
export function separer(t: Trame, id: string, scene: string | null, nommer: (n: number) => string): Trame {
  const k = scene ? t.colonnes.findIndex(c => c.scenes.includes(scene)) : -1,
    r = k < 0 ? 0 : t.colonnes[k].scenes.indexOf(scene!);
  const l = k < 0 || !r ? [...t.colonnes, { id, nom: '', scenes: [] }] : t.colonnes.flatMap((c, j) => j !== k ? [c] : [
    { ...c, scenes: c.scenes.slice(0, r) }, { id, nom: '', scenes: c.scenes.slice(r) }
  ]);
  return { ...t, colonnes: l.map((c, j) => c.nom ? c : { ...c, nom: nommer(j + 1) }) };
}
export const nommerColonne = (t: Trame, id: string, nom: string): Trame | null => {
  const n = nom.trim().slice(0, NOM_MAX), c = t.colonnes.find(c => c.id === id);
  return !c || !n || c.nom === n ? null : { ...t, colonnes: t.colonnes.map(x => x === c ? { ...x, nom: n } : x) };
};
/** Retire une séparation ; les scènes rejoignent la colonne d'avant. La dernière qui reste perd son nom. */
export function retirerColonne(t: Trame, id: string): Trame | null {
  const k = t.colonnes.findIndex(c => c.id === id);
  if (k < 0) return null;
  if (t.colonnes.length === 1) return { ...t, colonnes: [{ ...t.colonnes[0], nom: '' }] };
  const v = k ? k - 1 : 1, c = t.colonnes[k], u = t.colonnes[v],
    scenes = k ? [...u.scenes, ...c.scenes] : [...c.scenes, ...u.scenes];
  return { ...t, colonnes: t.colonnes.flatMap((x, j) => j === k ? [] : j === v ? [{ ...x, scenes }] : [x]) };
}
/** `oui` indéfini : l'auteur s'en remet au texte. */
export function marquer(t: Trame, scene: string, fiche: string, oui: boolean | undefined): Trame {
  const { [fiche]: _, ...reste } = t.presents[scene] ?? {}, l = oui === undefined ? reste : { ...reste, [fiche]: oui },
    { [scene]: __, ...autres } = t.presents;
  return { ...t, presents: Object.keys(l).length ? { ...autres, [scene]: l } : autres };
}
/** Les personnages d'une scène, dans l'ordre des fiches : ceux que le texte nomme, corrigés par l'auteur. */
export const presentsDe = (t: Trame, scene: string, nommes: readonly string[], fiches: readonly string[]): string[] =>
  fiches.filter(f => t.presents[scene]?.[f] ?? nommes.includes(f));

const PARTICULES = /^(?:l[ea]s?|un|une|des|du|de|d|l|mon|ma|m|mr|mme|mlle|monsieur|madame|mademoiselle|docteur|dr|père|mère|frère|sœur|oncle|tante|saint|sainte|maître|abbé)$/i;
/** Un prénom suffit quand personne d'autre ne le porte : « Jeanne Morvan » se lit « Jeanne ». */
export function nomsCourts(noms: readonly string[]): string[] {
  const premiers = noms.map(n => n.trim().split(/[\s'’.]+/)[0]);
  return noms.map((n, k) => {
    const p = premiers[k];
    return /\s/.test(n.trim()) && p.length > 1 && !PARTICULES.test(p) && premiers.filter(x => x === p).length === 1
      ? p
      : n.trim();
  });
}
/** I, II, III… pour les noms d'attente des colonnes. */
export const romain = (n: number): string => ([
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
] as [number, string][]).reduce(([r, s], [v, x]): [number, string] => [r % v, s + x.repeat(r / v | 0)], [n, ''])[1];
