// Réglages de l'écran de compilation : choix, pas à pas, interrupteurs, couleurs. Chacun montre sa valeur et rend la nouvelle ; aucun ne sait ce qu'il règle.
import { choixPolices, h, inter } from './dom.ts';
import { pic } from './icones.ts';
import { COULEURS } from './ouvertures.ts';
import { t } from './textes.ts';

export type Paire = readonly [string, string];
export interface Bornes { min: number; max: number; pas: number; unite?: string }

export const rang = (nom: string, e: Node, bloc = false) => h('div', {
  class: 'reg' + (bloc ? ' long' : '')
}, h('span', {}, nom), e);
export const trait = () => h('hr', {});
export const sous = (x: string) => h('h4', {}, x);
export const note = (x: string) => h('p', { class: 'note' }, x);
export const lien = (nom: string, cle: string, faire: () => void, off = false) => h('button', {
  type: 'button', class: 'lien', 'data-cle': cle, disabled: off, onclick: faire
}, nom);

export const liste = (nom: string, v: string, l: readonly Paire[], f: (v: string) => void, cle: string) => h('select', {
  name: cle, 'aria-label': nom, onchange: (e: Event) => f((e.target as HTMLSelectElement).value)
}, ...l.map(([a, b]) => h('option', { value: a, selected: a === v }, b)));
export const choix = (nom: string, v: string, l: readonly Paire[], f: (v: string) => void, cle: string) =>
  rang(nom, liste(nom, v, l, f, cle));
export const police = (nom: string, v: string, familles: string[], f: (v: string) => void, cle: string, vide?: string) =>
  rang(nom, h('select', {
    name: cle, 'aria-label': nom, onchange: (e: Event) => f((e.target as HTMLSelectElement).value)
  }, ...choixPolices(v, familles, vide)));
export const oui = (nom: string, v: boolean, f: (v: boolean) => void, cle: string, off = false) => h('label', {
  class: 'reg'
}, h('span', {}, nom), inter({
  name: cle, checked: v, disabled: off, onchange: (e: Event) => f((e.target as HTMLInputElement).checked)
}));

const ecrit = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 2, useGrouping: false });
/** Moins, la valeur, plus. La valeur se tape aussi, et les flèches du clavier la changent. */
export function pas(nom: string, v: number, o: Bornes, f: (v: number) => void, cle: string): HTMLElement {
  const va = (x: number) => {
    const y = Math.min(o.max, Math.max(o.min, Math.round(x * 100) / 100));
    if (Number.isFinite(y) && y !== v) f(y); else i.value = ecrit(v);
  },
    i = h('input', {
      type: 'text',
      name: cle,
      inputMode: 'decimal',
      role: 'spinbutton',
      autocomplete: 'off',
      'aria-label': nom,
      'aria-valuenow': String(v),
      'aria-valuemin': String(o.min),
      'aria-valuemax': String(o.max),
      value: ecrit(v),
      style: `width:${Math.max(2, ecrit(v).length) + .8}ch`,
      onfocus: () => i.select(),
      onchange: () => va(i.value.trim() ? Number(i.value.replace(',', '.').replace(/[^\d.-]/g, '')) : NaN),
      onkeydown: (e: KeyboardEvent) => {
        const s = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
        if (s) {
          e.preventDefault();
          va(v + s * o.pas);
        } else if (e.key === 'Enter') { e.preventDefault(); i.blur(); i.focus(); }
      }
    }),
    b = (s: 1 | -1) => h('button', {
      type: 'button',
      'data-cle': cle + (s > 0 ? '+' : '-'),
      'aria-label': t(s > 0 ? 'mn_plus' : 'mn_moins', { n: nom }),
      disabled: s > 0 ? v >= o.max : v <= o.min,
      onclick: () => va(v + s * o.pas)
    }, pic(s > 0 ? 'plus' : 'moins', 14));
  return rang(nom, h('span', { class: 'pas' }, b(-1), h('span', {
    class: 'valeur', onclick: () => i.focus()
  }, i, o.unite ? h('small', {}, '\u00a0' + o.unite) : ''), b(1)));
}

export const texte = (nom: string, v: string, f: (v: string) => void, cle: string, o: {
  aide?: string;
  long?: boolean
} = {}) => {
  const saisi = (e: Event) => f((e.target as HTMLInputElement).value), a = {
    name: cle, value: v, placeholder: o.aide ?? '', 'aria-label': nom, oninput: saisi
  };
  return rang(nom, o.long ? h('textarea', { rows: 2, ...a }) : h('input', { type: 'text', ...a }), o.long);
};

/** Un choix parmi quelques-uns, tous visibles. */
export const groupe = (nom: string, v: string, l: readonly (readonly [string, string, Parameters<typeof pic>[0]?])[], f: (
  v: string
) => void, cle: string) => h('span', { class: 'choixde', role: 'group', 'aria-label': nom }, ...l.map(([k, n, i]) => h(
  'button',
  {
    type: 'button', 'data-cle': `${cle}:${k}`, 'aria-pressed': String(k === v), 'aria-label': i ? n : null,
    title: i ? n : null, onclick: () => { if (k !== v) f(k); }
  },
  i ? pic(i, 16) : n
)));
export const place = (nom: string, v: string, f: (v: string) => void, cle: string) => rang(nom, groupe(nom, v, [
  ['gauche', t('mn_gauche'), 'agauche'], ['centre', t('mn_centre'), 'acentre'], ['droite', t('mn_droite'), 'adroite']
], f, cle));
export const graisse = (gras: boolean, italique: boolean, f: (x: {
  gras?: boolean;
  italique?: boolean
}) => void, cle: string) => {
  const b = (k: 'gras' | 'italique', v: boolean) => h('button', {
    type: 'button', class: k, 'data-cle': `${cle}:${k}`, 'aria-pressed': String(v), 'aria-label': t(k), title: t(k),
    onclick: () => f({ [k]: !v })
  }, k === 'gras' ? 'G' : 'I');
  return rang(t('mn_graisse'), h('span', {
    class: 'graisse',
    role: 'group',
    'aria-label': t('mn_graisse')
  }, b('gras', gras), b(
    'italique',
    italique
  )));
};
export function couleur(nom: string, v: string, f: (v: string) => void, cle: string): HTMLElement {
  const noms = ['mn_noir', 'mn_gris', 'mn_bleu', 'mn_rouge', 'mn_vert'] as const, autre = !COULEURS.includes(v as '');
  return rang(nom, h('span', {
    class: 'couleurs',
    role: 'group',
    'aria-label': nom
  }, ...COULEURS.map((c, i) => h('button', {
    type: 'button',
    'data-cle': `${cle}:${c}`,
    'aria-pressed': String(c === v),
    'aria-label': t(noms[i]),
    title: t(noms[i]),
    style: `--c:${c || '#161616'}`, onclick: () => { if (c !== v) f(c); }
  })), h('label', { class: autre ? 'autre choisie' : 'autre', title: t('mn_autre') }, h('input', {
    type: 'color', name: cle, value: v || '#161616', 'aria-label': t('mn_autre'),
    onchange: (e: Event) => f((e.target as HTMLInputElement).value)
  }))));
}
/** Les éléments voisins : tout s'atteint aussi au clavier, sans viser dans la page. */
export const puces = (l: readonly Paire[], v: string, f: (v: string) => void) => h('div', {
  class: 'elements', role: 'group', 'aria-label': t('co_elements')
}, ...l.map(([k, n]) => h('button', {
  type: 'button', 'data-cle': `puce:${k}`, 'aria-pressed': String(k === v), onclick: () => { if (k !== v) f(k); }
}, n)));
export const tuiles = (nom: string, classe: string, l: {
  cle: string;
  nom: string;
  dessin: Node;
  aide?: string
}[], v: string, f: (
  v: string
) => void) => h('div', { class: 'vignettes ' + classe, role: 'group', 'aria-label': nom }, ...l.map(x => h('button', {
  type: 'button', 'data-tuile': x.cle, 'aria-pressed': String(x.cle === v), title: x.aide, onclick: () => f(x.cle)
}, h('span', { class: 'dessin', 'aria-hidden': 'true' }, x.dessin), h('span', { class: 'nom' }, x.nom))));
