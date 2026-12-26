// Opérations pures sur l'arborescence : chacune renvoie un nouvel arbre.
export interface Noeud { id: string; enfants?: Noeud[]; origine?: { parent: string; rang: number } }
export type Arbre = Noeud[];
export interface Place { parent: string; rang: number }
export const enfants = (n: Noeud) => n.enfants ?? [];
export function trouver(a: Arbre, id: string): Noeud | undefined {
  for (const n of a) {
    const x = n.id === id ? n : trouver(enfants(n), id);
    if (x) return x;
  }
}
export function place(a: Arbre, id: string, parent = ''): Place | undefined {
  for (let i = 0; i < a.length; i++) {
    if (a[i].id === id) return { parent, rang: i };
    const x = place(enfants(a[i]), id, a[i].id);
    if (x) return x;
  }
}
export function ancetres(a: Arbre, id: string): string[] {
  const v: string[] = [];
  for (let p = place(a, id); p?.parent; p = place(a, p.parent)) v.unshift(p.parent);
  return v;
}
export function aplatir(a: Arbre, ouvert: (id: string) => boolean = () => true, niveau = 0): {
  id: string;
  niveau: number
}[] {
  return a.flatMap(n => [{ id: n.id, niveau }, ...(ouvert(n.id) ? aplatir(enfants(n), ouvert, niveau + 1) : [])]);
}
export const descendants = (n: Noeud): string[] => [n.id, ...enfants(n).flatMap(descendants)];
/** Sélection sans les éléments dont un ancêtre est déjà choisi, dans l'ordre de l'arbre. */
export function sommets(a: Arbre, ids: Iterable<string>): string[] {
  const s = new Set(ids);
  return aplatir(a).map(x => x.id).filter(i => s.has(i) && !ancetres(a, i).some(p => s.has(p)));
}
/** `id` vide : le premier niveau. */
const modifier = (a: Arbre, id: string, f: (v: Noeud[]) => Noeud[]): Arbre => id === ''
  ? f(a)
  : a.map(n => n.id === id ? {
    ...n,
    enfants: f(enfants(n))
  } : { ...n, enfants: modifier(enfants(n), id, f) });
export function retirer(a: Arbre, ids: Set<string>): Arbre {
  return a.filter(n => !ids.has(n.id)).map(n => ({ ...n, enfants: retirer(enfants(n), ids) }));
}
export const fils = (a: Arbre, id: string): Noeud[] => id === '' ? a : enfants(trouver(a, id) ?? { id: '' });
export const inserer = (a: Arbre, vers: Place, n: Noeud[]): Arbre => modifier(a, vers.parent, v => [
  ...v.slice(0, vers.rang),
  ...n,
  ...v.slice(vers.rang)
]);
/** Déplace des éléments. `null` si c'est impossible : racine fixe, ou vers soi-même. */
export function deplacer(a: Arbre, ids: Iterable<string>, vers: Place, fixes: string[]): Arbre | null {
  const l = sommets(a, ids); if (!l.length || l.some(i => fixes.includes(i))) return null;
  if (vers.parent !== '' && !trouver(a, vers.parent)) return null;
  if (l.some(i => descendants(trouver(a, i)!).includes(vers.parent))) return null;
  const avant = fils(a, vers.parent).slice(0, vers.rang).filter(n => l.includes(n.id)).length;
  const lot = l.map(i => { const { origine: _, ...n } = trouver(a, i)!; return n; });
  return inserer(retirer(a, new Set(l)), { parent: vers.parent, rang: vers.rang - avant }, lot);
}
export type Sens = 'haut' | 'bas' | 'gauche' | 'droite';
export function pousser(a: Arbre, ids: Iterable<string>, sens: Sens, fixes: string[]): Arbre | null {
  const l = sommets(a, ids); if (!l.length) return null;
  const p = place(a, l[0])!, f = place(a, l.at(-1)!)!;
  if (l.some(i => fixes.includes(i) || place(a, i)!.parent !== p.parent)) return null;
  const freres = fils(a, p.parent);
  if (sens === 'haut') return p.rang ? deplacer(a, l, { parent: p.parent, rang: p.rang - 1 }, fixes) : null;
  if (sens === 'bas')
    return f.rang < freres.length - 1 ? deplacer(a, l, { parent: p.parent, rang: f.rang + 2 }, fixes) : null;
  if (sens === 'gauche') {
    if (p.parent === '') return null;
    const g = place(a, p.parent)!;
    return deplacer(a, l, { parent: g.parent, rang: g.rang + 1 }, fixes);
  }
  const c = freres[p.rang - 1]; return c ? deplacer(a, l, { parent: c.id, rang: enfants(c).length }, fixes) : null;
}
export function jeter(a: Arbre, ids: Iterable<string>, corbeille: string, fixes: string[]): Arbre | null {
  const l = sommets(a, ids).filter(i => !fixes.includes(i) && !ancetres(a, i).includes(corbeille));
  if (!l.length) return null;
  const o = new Map(l.map(i => [i, place(a, i)!]));
  const b = deplacer(a, l, { parent: corbeille, rang: 0 }, fixes);
  return b && modifier(b, corbeille, v => v.map(n => o.has(n.id) ? { ...n, origine: o.get(n.id) } : n));
}
export function restaurer(a: Arbre, id: string, corbeille: string, repli: string, fixes: string[]): Arbre | null {
  const o = trouver(a, id)?.origine;
  const ok = o && (o.parent === '' || (trouver(
    a,
    o.parent
  ) && !ancetres(a, o.parent).includes(corbeille) && o.parent !== corbeille));
  const p = ok ? o : { parent: repli, rang: Infinity };
  return deplacer(a, [id], { parent: p.parent, rang: Math.min(p.rang, fils(a, p.parent).length) }, fixes);
}
/** Donne à ces enfants d'un même élément l'ordre voulu ; les autres et les traits gardent leur rang. */
export function ordonner(a: Arbre, parent: string, ids: string[]): Arbre | null {
  const l = fils(a, parent), s = new Set(ids), v = ids.flatMap(i => l.find(n => n.id === i) ?? []);
  if (v.length !== s.size) return null;
  let k = 0;
  const neuf = l.map(n => s.has(n.id) ? v[k++] : n);
  return neuf.every((n, i) => n === l[i]) ? null : modifier(a, parent, () => neuf);
}
/** Trie des éléments voisins. Un trait ne bouge pas : il sépare des groupes triés chacun de leur côté. */
export function trier(
  a: Arbre,
  ids: string[],
  comparer: (x: string, y: string) => number,
  trait: (id: string) => boolean
): Arbre | null {
  const p = ids.length ? place(a, ids[0]) : undefined;
  if (!p) return null;
  const s = new Set(ids), v: string[] = [];
  let groupe: string[] = [];
  const vider = () => { v.push(...groupe.sort(comparer)); groupe = []; };
  for (const n of fils(a, p.parent)) { if (trait(n.id)) vider(); else if (s.has(n.id)) groupe.push(n.id); }
  vider();
  return v.length ? ordonner(a, p.parent, v) : null;
}
/** Où créer : dans un dossier ou une racine choisis, sinon juste après l'élément. */
export function placeNouveau(
  a: Arbre,
  sel: string | undefined,
  conteneur: (id: string) => boolean,
  repli: string
): Place {
  if (!sel || !trouver(a, sel)) return { parent: repli, rang: fils(a, repli).length };
  if (conteneur(sel)) return { parent: sel, rang: fils(a, sel).length };
  const p = place(a, sel)!; return { parent: p.parent, rang: p.rang + 1 };
}
/** Réunit une sélection dans un nouveau dossier, posé à la place du premier élément. */
export function grouper(a: Arbre, ids: Iterable<string>, dossier: string, fixes: string[]): Arbre | null {
  const l = sommets(a, ids); if (!l.length || l.some(i => fixes.includes(i))) return null;
  return deplacer(inserer(a, place(a, l[0])!, [{ id: dossier }]), l, { parent: dossier, rang: 0 }, fixes);
}
/** Sort les enfants d'un dossier à sa place ; le dossier vidé part à la corbeille. */
export function degrouper(a: Arbre, id: string, corbeille: string, fixes: string[]): Arbre | null {
  const n = trouver(a, id);
  if (!n || fixes.includes(id) || !enfants(n).length || ancetres(a, id).includes(corbeille)) return null;
  const b = deplacer(a, enfants(n).map(x => x.id), place(a, id)!, fixes); return b && jeter(b, [id], corbeille, fixes);
}
/** Fusion : le premier garde sa place, les autres vont à la corbeille, leurs enfants non choisis rejoignent le premier. */
export function fusionner(a: Arbre, ids: string[], corbeille: string, fixes: string[]): Arbre | null {
  const s = new Set(ids), l = aplatir(a).map(x => x.id).filter(i => s.has(i));
  if (l.length < 2 || l.some(i => fixes.includes(i) || ancetres(a, i).includes(corbeille))) return null;
  const [un, ...reste] = l; let b: Arbre | null = a;
  for (const i of reste) for (const e of fils(b!, i).map(x => x.id)) if (!s.has(e)) {
    b = deplacer(b!, [e], { parent: un, rang: fils(b!, un).length }, fixes);
    if (!b) return null;
  }
  for (const i of reste) { b = jeter(b!, [i], corbeille, fixes); if (!b) return null; } return b;
}
