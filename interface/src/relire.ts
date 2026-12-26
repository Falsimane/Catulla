// Relire : un seul aspect du texte garde son encre, le reste s'efface. Rien n'est écrit dans le document.
import { Plugin, PluginKey, TextSelection } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { Node } from 'prosemirror-model';
import { invoke } from './api.ts';
import { h } from './dom.ts';
import { rond } from './fenetre.ts';
import { ASPECTS, enMent, relever, signes, temoins, type Aspect } from './passages.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { plat } from './schema.ts';
import { t } from './textes.ts';
/** Relevé d'un document, places comptées depuis son début ; un document inchangé n'est relu qu'une fois par aspect. */
interface Releve { traits: [number, number][]; arrets: number[]; n: number; signes: number; total: number }
interface Etat { cle: string; deco: DecorationSet; vus: Map<string, Node> }
const VIDE: Etat = { cle: '', deco: DecorationSet.empty, vus: new Map() },
  cleRelire = new PluginKey<Etat>('relire'), tenants = new WeakMap<EditorView, Relire>();
export const relire = () => new Plugin<Etat>({
  key: cleRelire,
  state: {
    init: () => VIDE, apply(tr, v) {
      const m = tr.getMeta(cleRelire) as Etat | undefined;
      return m ?? (tr.docChanged && v.cle ? { ...v, deco: v.deco.map(tr.mapping, tr.doc) } : v);
    }
  },
  props: { decorations: s => cleRelire.getState(s)!.deco },
/* Changer de document change d'état, donc de greffons : ProseMirror refait la vue sans passer par `update`. */ view: v => {
    tenants.get(v)?.reprendre();
    return { update(v, avant) { if (v.state.doc !== avant.doc) tenants.get(v)?.reprendre(); } };
  }
});
const SEUILS = [30, 40, 60], ECART = 50;
let outils: Set<string> | null = null, dico = true;
const adverbe = new Map<string, boolean>();
/** Sans dictionnaire, ces noms courants ne passent pas pour des adverbes. */
const NOMS = new Set(
  'moment bâtiment appartement mouvement événement évènement sentiment vêtement logement jugement argument document instrument élément aliment médicament monument testament régiment châtiment département gouvernement enterrement commencement changement ciment froment ferment segment fragment serment tourment clément dément supplément complément compartiment campement hurlement gémissement tremblement étonnement'.split(
    ' '
  )
);
export class Relire {
  aspect: Aspect | null = null;
  private relus = new WeakMap<Node, Map<string, Releve>>();
  private attente = 0;
  private tour = 0;
  private puces = h('div', {
    class: 'puces',
    role: 'group',
    'aria-label': t('relire')
  }, ...ASPECTS.map(a => h('button', {
    type: 'button',
    'data-aspect': a,
    onmousedown: (e: Event) => e.preventDefault(),
    onclick: () => this.montrer(a)
  }, t(`rl_${a}`))));
  private compte = h('span', { class: 'compte', role: 'status' });
  private seuil = h('select', {
    name: 'seuil', 'aria-label': t('rl_seuil'), hidden: true, onchange: () => {
      prefs.phrase = Number(this.seuil.value);
      garderPrefs();
      this.reprendre(0);
    }
  }, ...SEUILS.map(n => h('option', { value: String(n) }, t('rl_mots', { n }))));
  bouton = rond(t('relire') + ' (F7)', 'oeil', () => this.basculer()); el: HTMLElement;
  constructor(readonly vue: EditorView, readonly zone: HTMLElement) {
    this.el = h('div', {
      class: 'relecture', role: 'toolbar', 'aria-label': t('relire'), hidden: true, onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          this.montrer(null);
          vue.focus();
        }
      }
    }, this.puces, this.seuil, this.compte, rond(
      t('rl_precedent'),
      'haut',
      () => this.aller(-1)
    ), rond(t('rl_suivant'), 'bas', () => this.aller(1)), rond(t('fermer'), 'fermer', () => {
      this.montrer(null);
      vue.focus();
    }, 16));
    this.bouton.dataset.c = 'relire';
    tenants.set(vue, this);
  }
  basculer() { this.montrer(this.aspect ? null : prefs.aspect); if (!this.aspect) this.vue.focus(); }
  montrer(a: Aspect | null) {
    this.aspect = a;
    if (a && prefs.aspect !== a) { prefs.aspect = a; garderPrefs(); }
    this.el.hidden = !a;
    this.bouton.setAttribute('aria-pressed', String(!!a));
    this.zone.classList.toggle('relire', !!a);
    this.zone.dataset.aspect = a ?? '';
    this.seuil.hidden = a !== 'longues';
    this.seuil.value = String(SEUILS.includes(prefs.phrase) ? prefs.phrase : 40);
    for (const b of this.puces.children)
      b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.aspect === a));
    this.reprendre(0);
  }
  /** Après une pause de frappe : seuls les documents retouchés sont relus. */
  reprendre(ms = 300) {
    if (!this.aspect && !cleRelire.getState(this.vue.state)?.cle) return;
    clearTimeout(this.attente);
    this.attente = window.setTimeout(() => void this.faire(), ms);
  }
  private paras(s: Node): [number, string][] {
    const l: [number, string][] = [];
    s.forEach((b, p) => { if (b.isTextblock) l.push([p + 2, plat(b)]); });
    return l;
  }
  /** Ce qu'il faut savoir avant de relire : les mots-outils, ou ce que le dictionnaire dit des mots en -ment. */
  private async preparer(a: Aspect, l: Node[]) {
    if (a === 'repetitions') outils ??= new Set(await invoke<string[]>('mots_outils')); if (a !== 'adverbes') return;
    const neufs = [
      ...new Set(l.flatMap(s => this.paras(s).flatMap(([, x]) => enMent(x))))
    ].filter(m => !adverbe.has(m));
    if (!neufs.length) return;
    if (adverbe.size === 0) dico = await invoke<boolean>('correcteur_present');
    if (!dico) { for (const m of neufs) adverbe.set(m, !NOMS.has(m)); return; }
    const inconnus = new Set(await invoke<string[]>('verifier', { mots: neufs.flatMap(temoins) }));
    for (const m of neufs) adverbe.set(m, temoins(m).every(x => inconnus.has(x)));
  }
  private lire(s: Node, a: Aspect, cle: string): Releve {
    let m = this.relus.get(s);
    if (!m) this.relus.set(s, m = new Map());
    const deja = m.get(cle);
    if (deja) return deja;
    const p = this.paras(s), r: Releve = { traits: [], arrets: [], n: 0, signes: 0, total: 0 };
    relever(a, p.map(x => x[1]), {
      seuil: prefs.phrase,
      ecart: ECART,
      outils: outils ?? new Set(),
      adverbe: x => adverbe.get(x) ?? false
    }).forEach((x, i) => {
      const [d, t] = p[i];
      for (const [de, a] of x.traits) r.traits.push([d + de, d + a]);
      for (const y of x.arrets) r.arrets.push(d + y);
      r.n += x.n;
      r.signes += signes(t, x.traits);
      r.total += signes(t);
    });
    m.set(cle, r);
    return r;
  }
  private async faire() {
    const a = this.aspect, n = ++this.tour, vue = this.vue;
    if (!a) { if (cleRelire.getState(vue.state)?.cle) vue.dispatch(vue.state.tr.setMeta(cleRelire, VIDE)); return; }
    const doc = vue.state.doc, l: [Node, number][] = [];
    doc.forEach((s, p) => void l.push([s, p]));
    try { await this.preparer(a, l.map(x => x[0])); } catch { return; }
    if (n !== this.tour) return;
    if (vue.state.doc !== doc) return this.reprendre();
    const cle = `${a}/${a === 'longues' ? prefs.phrase : ''}`,
      avant = cleRelire.getState(vue.state)!, garde = avant.cle === cle;
    let deco = garde ? avant.deco : DecorationSet.empty;
    const vus = new Map<string, Node>(), neuves: Decoration[] = [];
    for (const [s, p] of l) {
      vus.set(s.attrs.id, s);
      if (garde && avant.vus.get(s.attrs.id) === s) continue;
      if (garde) deco = deco.remove(deco.find(p, p + s.nodeSize));
      for (const [de, x] of this.lire(s, a, cle).traits) neuves.push(Decoration.inline(p + de, p + x, { class: 'vu' }));
    }
    vue.dispatch(vue.state.tr.setMeta(cleRelire, {
      cle,
      vus,
      deco: garde ? deco.add(doc, neuves) : DecorationSet.create(doc, neuves)
    }));
    this.compter(l.map(([s]) => this.lire(s, a, cle)), a);
  }
  private compter(l: Releve[], a: Aspect) {
    const n = l.reduce((x, r) => x + r.n, 0),
      total = l.reduce((x, r) => x + r.total, 0),
      part = total ? Math.round(l.reduce((x, r) => x + r.signes, 0) / total * 100) : 0;
    this.compte.textContent = n ? t(`rl_n_${a}`, { n, p: part, m: prefs.phrase }) : t('rl_rien');
  }
  /** Passage voisin du curseur ; après le dernier, on repart du premier. */
  aller(sens: -1 | 1) {
    if (!this.aspect) return;
    const { doc, selection: { head } } = this.vue.state,
      l: number[] = [], cle = `${this.aspect}/${this.aspect === 'longues' ? prefs.phrase : ''}`;
    doc.forEach((s, p) => { for (const x of this.lire(s, this.aspect!, cle).arrets) l.push(p + x); });
    if (!l.length) return;
    const p = sens > 0 ? l.find(x => x > head) ?? l[0] : [...l].reverse().find(x => x < head) ?? l.at(-1)!;
    this.vue.dispatch(this.vue.state.tr.setSelection(TextSelection.create(doc, p)).scrollIntoView());
    const y = this.vue.coordsAtPos(p), z = this.zone.getBoundingClientRect();
    if (y.top < z.top + 40 || y.bottom > z.bottom - 60) this.zone.scrollTop += y.top - (z.top + z.height * .35);
    this.vue.focus();
  }
}
