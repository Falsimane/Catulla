// Boîte de comparaison : un instantané face au texte actuel ou à un autre instantané.
import { invoke, type Inst } from './api.ts';
import { comparer, type Bilan, type Para } from './comparaison.ts';
import { avis, boite, h, inter } from './dom.ts';
import { enregistrer, nomDe } from './etat.ts';
import { erreur, t } from './textes.ts';
import type { Bloc } from './schema.ts';
const dateDe = (d: number) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
/** Paragraphes ; les suites inchangées se replient en une ligne, qui se déplie. */
export function dessinerBilan(z: HTMLElement, b: Bilan, seuls: boolean) {
  const para = (p: Para) => h('p', {
    class: 'cp',
    'data-g': p.g
  }, ...p.morceaux.map(m => m.g === '=' ? m.t : h(m.g === '+' ? 'ins' : 'del', {}, m.t)), p.g === 'forme' && h(
    'small',
    {},
    t('cmp_forme')
  )),
    l: Node[] = [];
  for (let i = 0; i < b.paras.length;) {
    let j = i;
    while (j < b.paras.length && b.paras[j].g === '=') j++;
    const n = j - i;
    if (seuls && n > 2) {
      const reste = b.paras.slice(i, j),
        pli: HTMLButtonElement = h('button', {
          type: 'button',
          class: 'pli-egal',
          onclick: () => pli.replaceWith(...reste.map(para))
        }, t('cmp_egaux', { n }));
      l.push(pli);
      i = j;
    } else if (n) { l.push(...b.paras.slice(i, j).map(para)); i = j; } else l.push(para(b.paras[i++]));
  }
  z.replaceChildren(...l);
}
export async function comparerInstantane(id: string, l: Inst[], choisi: string) {
  if (!await enregistrer()) return;
  const nom = (i: Inst) => `${i.titre || t('sans_nom')} · ${dateDe(i.date)}`,
    options = () => l.map(i => h('option', { value: i.id }, nom(i))),
    de = h('select', { name: 'de', 'aria-label': t('cmp_de') }, ...options()),
    a = h('select', { name: 'a', 'aria-label': t('cmp_a') }, h('option', { value: '' }, t('cmp_actuel')), ...options()),
    seuls = inter({ name: 'seuls', checked: true }),
    z = h('div', { class: 'comparaison', tabIndex: 0 }), etat = h('p', { class: 'note', role: 'status' });
  de.value = choisi;
  const lus = new Map<string, Promise<Bloc[]>>(), lire = (i: string) => {
    if (!lus.has(i))
      lus.set(i, i ? invoke<Bloc[]>('lire_instantane', { doc: id, id: i }) : invoke<Bloc[]>('lire', { id }));
    return lus.get(i)!;
  };
  let b: Bilan | null = null;
  const peindre = () => {
    if (!b) return;
    dessinerBilan(z, b, seuls.checked);
    etat.textContent = b.touches ? t('cmp_bilan', { p: b.touches, a: b.ajoutes, r: b.retires }) : t('cmp_pareil');
  }, faire = async () => {
    try {
      const [x, y] = await Promise.all([lire(de.value), lire(a.value)]);
      b = comparer(x, y);
      peindre();
      z.scrollTop = 0;
    } catch (e) { avis(erreur(e)); }
  };
  for (const x of [de, a]) x.addEventListener('change', () => void faire());
  seuls.addEventListener('change', peindre);
  await faire();
  await boite(t('cmp_titre', { n: nomDe(id)[0] }), [
    h('div', {
      class: 'options cmp'
    }, h(
      'label',
      {},
      t('cmp_de'),
      ' ',
      de
    ), h('label', {}, t('cmp_a'), ' ', a), h('label', {}, seuls, ' ', t('cmp_seuls'))),
    etat,
    z
  ], [{ cle: 'fermer', valeur: () => null, fort: true }], 'large');
}
