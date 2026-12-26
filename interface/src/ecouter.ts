// Écouter son texte : une phrase après l'autre, marquée pendant qu'elle est lue. La voix est celle du bureau, sans réseau.
import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { Node } from 'prosemirror-model';
import { invoke } from './api.ts';
import { avis, h } from './dom.ts';
import { rond } from './fenetre.ts';
import { pic } from './icones.ts';
import { phrases } from './passages.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { baseDe, plat } from './schema.ts';
import { erreur, t } from './textes.ts';
type Place = { de: number; a: number };
/** La phrase lue suit son texte : on peut corriger pendant la lecture. */
const cle = new PluginKey<Place | null>('ecoute');
export const ecoute = () => new Plugin<Place | null>({
  key: cle,
  state: {
    init: () => null, apply(tr, v) {
      const m = tr.getMeta(cle) as { p: Place | null } | undefined;
      if (m) return m.p;
      return v && tr.docChanged ? { de: tr.mapping.map(v.de, 1), a: tr.mapping.map(v.a, -1) } : v;
    }
  },
  props: {
    decorations: s => {
      const p = cle.getState(s);
      return p && p.a > p.de ? DecorationSet.create(s.doc, [Decoration.inline(p.de, p.a, { class: 'dite' })]) : null;
    }
  },
  // Un autre document prend la place : la lecture de celui-ci n'a plus lieu d'être.
  view: v => { if (v === vue && !cle.getState(v.state)) setTimeout(() => void cesser()); return {}; }
});
interface Phrase extends Place { texte: string }
/** Phrases d'un paragraphe commencé à `p`. Les notes ne se lisent pas ; un passage en caractères fixes non plus. */
function phrasesDe(n: Node, p: number): Phrase[] {
  if (baseDe(n.attrs.style) === 'code') return [];
  const s = plat(n);
  return phrases(s).map(([de, a]) => ({
    de: p + 1 + de,
    a: p + 1 + a,
    texte: s.slice(de, a).replace(/\ufffc+/g, '').replace(/\s+/g, ' ').trim()
  })).filter(x => /[\p{L}\p{N}]/u.test(x.texte));
}
/** Première phrase qui finit après `pos`, ou dernière qui commence avant. */
export function phraseVers(doc: Node, pos: number, sens: 1 | -1): Phrase | null {
  let r: Phrase | null = null;
  doc.descendants((n, p) => {
    if (r && sens > 0) return false;
    if (!n.isTextblock) return true;
    if (sens > 0 ? p + n.nodeSize <= pos : p >= pos) return false;
    for (const x of phrasesDe(n, p)) {
      if (sens > 0) { if (x.a > pos) { r = x; break; } } else if (x.de < pos) r = x;
    }
    return false;
  });
  return r;
}
let vue: EditorView | null = null, zone: HTMLElement | null = null, tour = 0, lit = false, fin = Infinity;
const place = () => vue && !vue.isDestroyed ? cle.getState(vue.state) ?? null : null;
const montrer = (p: Place | null) => {
  if (vue && !vue.isDestroyed) vue.dispatch(vue.state.tr.setMeta(cle, { p }).setMeta('addToHistory', false));
};
const bPause = rond(t('ec_pause'), 'pause', () => void (lit ? pause() : reprendre())),
  compte = h('span', { class: 'compte', role: 'status' }),
  timbre = h('select', {
    name: 'timbre', 'aria-label': t('ec_voix'), title: t('ec_voix'), onchange: () => {
      prefs.voix.timbre = timbre.value;
      garderPrefs();
      if (lit) void reprendre();
    }
  }),
  vitesse = h('input', {
    type: 'range', name: 'vitesse', min: '-60', max: '60', step: '10', 'aria-label': t('ec_vitesse'),
    title: t('ec_vitesse'), onchange: () => {
      prefs.voix.vitesse = Number(vitesse.value) || 0;
      garderPrefs();
      if (lit) void reprendre();
    }
  });
const barre = h('div', {
  class: 'relecture ecoute', role: 'toolbar', 'aria-label': t('ecouter'), onkeydown: (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); void cesser(); }
  }
}, rond(t('ec_precedente'), 'haut', () => void sauter(-1)), bPause, rond(t('ec_suivante'), 'bas', () => void sauter(1)),
  compte, h('label', {}, h('span', {}, t('ec_vitesse')), vitesse), timbre,
  rond(t('ec_cesser'), 'fermer', () => void cesser(), 16));
export const enLecture = () => !!vue;
function peindre() {
  bPause.replaceChildren(pic(lit ? 'pause' : 'lire'));
  bPause.title = bPause.ariaLabel = t(lit ? 'ec_pause' : 'ec_reprendre');
  compte.textContent = t(lit ? 'ec_lit' : 'ec_en_pause');
}
/** Garde la phrase lue dans la page, sans déplacer le curseur. */
function suivre(p: Place) {
  if (!vue || !zone) return;
  const c = vue.coordsAtPos(p.de), r = zone.getBoundingClientRect();
  if (c.top < r.top + 30 || c.bottom > r.bottom - 90)
    zone.scrollBy({ top: c.top - r.top - r.height * .35, behavior: 'smooth' });
}
async function lire(depart: number) {
  const k = ++tour, v = vue!;
  lit = true;
  peindre();
  try {
    await invoke('voix_commencer', { langue: 'fr', vitesse: prefs.voix.vitesse, timbre: prefs.voix.timbre });
    let pos = depart;
    for (; ;) {
      if (k !== tour) return;
      const p = phraseVers(v.state.doc, pos, 1);
      if (!p || p.de >= fin) { await cesser(); return; }
      montrer({ de: p.de, a: p.a });
      suivre(p);
      const oui = await invoke<boolean>('voix_dire', { texte: p.texte });
      if (k !== tour) return;
      // Le volet montre autre chose, ou la voix s'est tue d'elle-même.
      const ici = place();
      if (!oui || !ici) { await cesser(); return; }
      pos = ici.a;
    }
  } catch (e) {
    if (k === tour) { avis(erreur(e), 12_000); await cesser(); }
  }
}
async function pause() {
  tour++;
  lit = false;
  peindre();
  await invoke('voix_taire').catch(() => { });
}
async function reprendre() { const p = place(); await pause(); if (p) await lire(p.de); else await cesser(); }
async function sauter(sens: 1 | -1) {
  const p = place();
  if (!p || !vue) { await cesser(); return; }
  const n = phraseVers(vue.state.doc, sens > 0 ? p.a : p.de, sens);
  const jouait = lit;
  await pause();
  if (!n) return;
  if (jouait) await lire(n.de); else { montrer(n); suivre(n); }
}
export async function cesser() {
  if (!vue) return;
  tour++;
  lit = false;
  montrer(null);
  barre.remove();
  const v = vue;
  vue = zone = null;
  await invoke('voix_taire').catch(() => { });
  if (!v.isDestroyed && barre.contains(document.activeElement)) v.focus();
}
/** Le volet s'est fermé, ou montre des fiches : on ne lit pas un texte qu'on ne voit plus. */
export const veiller = () => { if (vue && (!barre.isConnected || zone?.hidden)) void cesser(); };
/** Lit la sélection, sinon depuis la phrase du curseur jusqu'à la fin de ce qui est affiché. Une seconde demande arrête. */
export async function ecouter(v: EditorView, z: HTMLElement, tete: HTMLElement) {
  if (vue) { const meme = vue === v; await cesser(); if (meme) return; }
  const s = v.state.selection;
  if (!phraseVers(v.state.doc, s.from, 1)) { avis(t('ec_rien')); return; }
  let l: { nom: string; langue: string }[];
  try { l = await invoke('voix_timbres', { langue: 'fr' }); } catch (e) { avis(erreur(e), 12_000); return; }
  timbre.replaceChildren(h('option', { value: '' }, t('ec_voix_defaut')), ...l.slice(0, 60).map(x => h('option', {
    value: x.nom
  }, x.nom.replace(/_/g, ' '))));
  timbre.value = l.some(x => x.nom === prefs.voix.timbre) ? prefs.voix.timbre : '';
  timbre.hidden = !l.length;
  vitesse.value = String(prefs.voix.vitesse);
  vue = v;
  zone = z;
  fin = s.empty ? Infinity : s.to;
  tete.after(barre);
  await lire(s.empty ? Math.max(0, s.from - 1) : s.from);
}
