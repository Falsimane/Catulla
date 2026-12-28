// Bouton « Affichage » du liège et du plan : les réglages de la vue, et ce qu'elle montre.
// Le filtre ne change ni la sélection ni l'ordre ; il tombe quand le volet montre autre chose.
import type { Filtre } from './api.ts';
import { contexte, menuFiltres, pucesFiltres } from './collections.ts';
import { h, menu } from './dom.ts';
import { fiches, liste, nomDe, S } from './etat.ts';
import { accorde, basculer } from './filtres.ts';
import { plier } from './filtre.ts';
import { pic } from './icones.ts';
import { t } from './textes.ts';
import type { Volet } from './volet.ts';

/** Ce qu'une vue confie au bouton : ses réglages, et tous ses documents, filtre mis à part. */
export interface Affichable { options: HTMLElement[]; tous(): string[] }

export class Affichage {
  private mots = '';
  private criteres: Filtre[] = [];
  private vue: Affichable | null = null;
  private champ = h('input', {
    type: 'search', name: 'filtrer', placeholder: t('filtrer_mot'), 'aria-label': t('filtrer_mot'),
    oninput: () => { this.mots = this.champ.value; this.v.dessiner(); },
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.ouvrir(false);
        this.defiltrer();
        this.v.focus();
      }
      else if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); this.ouvrir(false); this.v.focus(); }
    },
  });
  private valeurs = h('div', { class: 'valeurs' });
  private autres: HTMLButtonElement = h('button', {
    type: 'button', name: 'criteres', onclick: () => {
      const r = this.autres.getBoundingClientRect();
      menu(r.left, r.bottom + 2, menuFiltres(this.criteres, l => this.poser(l)));
    }
  }, t('filtrer_par'), pic('bas', 13));
  private options = h('div', { class: 'options' });
  private cadre = h('div', {
    class: 'panneau affichage',
    role: 'dialog',
    'aria-label': t('affichage'),
    hidden: true
  }, this.options, h('h4', {}, t('filtrer')), this.valeurs, h('div', { class: 'parmot' }, this.champ, this.autres));
  private bouton = h('button', {
    type: 'button',
    'data-c': 'affichage',
    title: t('affichage'),
    'aria-label': t('affichage'),
    'aria-expanded': 'false',
    onmousedown: (e: Event) => e.preventDefault(),
    onclick: () => this.ouvrir(Boolean(this.cadre.hidden))
  }, pic('reglages', 16), h('span', {}, t('affichage')));
  private compte = h('small', { role: 'status' });
  el = h('div', { class: 'reglages' }, this.bouton, this.cadre);
  /** Sous l'en-tête : combien de fiches répondent, et de quoi retirer chaque critère. */
  puces = h('div', { class: 'puces filtres', hidden: true });

  constructor(private readonly v: Volet) {
    this.cadre.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); this.ouvrir(false); this.bouton.focus(); }
    });
  }
  get actif() { return !!this.mots.trim() || this.criteres.length > 0; }

  montrer(vue: Affichable) {
    if (this.vue !== vue) {
      this.vue = vue;
      this.options.replaceChildren(...vue.options);
      this.ouvrir(false);
    }
  }
  viser() { this.ouvrir(true); this.champ.focus(); this.champ.select(); }
  /** Oublie le filtre sans redessiner : le volet va montrer autre chose. */
  oublier() { this.mots = this.champ.value = ''; this.criteres = []; this.ouvrir(false); }
  defiltrer() { this.mots = this.champ.value = ''; this.criteres = []; this.v.dessiner(); }
  private poser(l: Filtre[]) { this.criteres = l; this.v.dessiner(); }

  /** Garde ce qui répond au filtre. Une fiche en cours de saisie reste, même si elle n'y répond plus. */
  garder(l: string[]): string[] {
    if (!this.actif) return l;
    const mots = plier(this.mots).split(/\s+/).filter(Boolean),
      x = contexte(),
      saisie = document.activeElement?.closest<HTMLElement>('.liege [data-id],.plan [data-id]')?.dataset.id;
    return l.filter(i => {
      if (i === saisie) return true;
      const f = fiches.get(i)!, s = plier(`${nomDe(i)[0]} ${f.synopsis}`);
      return mots.every(k => s.includes(k)) && accorde(f, this.criteres, x);
    });
  }

  /** À chaque dessin de la vue. */
  dire(montres: number) {
    const oui = !!this.vue && this.actif;
    this.bouton.classList.toggle('actif', oui);
    this.puces.hidden = !oui;
    if (!this.cadre.hidden) this.proposer();
    if (!oui) return;
    this.compte.textContent = t('filtre_compte', { n: montres, m: this.vue!.tous().length });
    const mots = this.mots.trim() ? [h('button', {
      type: 'button',
      class: 'etiq',
      'data-filtre': 'mots',
      title: t('retirer', { n: this.mots.trim() }),
      onclick: () => {
        this.mots = this.champ.value = '';
        this.v.dessiner();
      }
    }, h('span', {}, `« ${this.mots.trim()} »`), pic('fermer', 12))] : [];
    this.puces.replaceChildren(this.compte, ...mots, ...pucesFiltres(this.criteres, l => this.poser(l)));
  }
  /** Les étiquettes et les statuts portés par ces documents, à un clic ; le reste derrière « Autre critère ». */
  private proposer() {
    const l = this.vue!.tous().map(i => fiches.get(i)!),
      foyer = this.valeurs.contains(document.activeElement)
        ? (document.activeElement as HTMLElement).dataset.valeur
        : undefined;
    const puces = (['etiquette', 'statut'] as const).flatMap(c => {
      const la = new Set(l.map(f => f[c] ?? ''));
      return liste(c === 'etiquette'
        ? 'etiquettes'
        : 'statuts').filter(x => la.has(x.id) || this.criteres.some(k => k.c === c && k.v.includes(x.id))).map(x => h(
          'button',
          {
            type: 'button',
            'data-valeur': `${c}=${x.id}`,
            'aria-pressed': String(!!this.criteres.find(k => k.c === c)?.v.includes(x.id)),
            onclick: () => this.poser(basculer(this.criteres, c, x.id))
          },
          c === 'etiquette' && h('i', {
            class: 'puce',
            style: `background:${x.couleur || 'var(--doux)'}`
          }),
          h('span', {}, x.nom)
        ));
    });
    this.valeurs.replaceChildren(...puces);
    this.valeurs.hidden = !puces.length;
    if (foyer) this.valeurs.querySelector<HTMLElement>(`[data-valeur="${CSS.escape(foyer)}"]`)?.focus();
  }

  private dehors = (e: Event) => {
    const x = e.target as Element;
    if (!this.el.contains(x) && !x.closest?.('.menu,dialog')) this.ouvrir(false);
  };
  ouvrir(oui: boolean) {
    if (!oui && this.cadre.hidden) return;
    this.cadre.hidden = !oui;
    this.bouton.setAttribute('aria-expanded', String(oui));
    removeEventListener('pointerdown', this.dehors, true);
    if (!oui || !S.P) return;
    this.v.h.activer(this.v);
    this.proposer();
    addEventListener('pointerdown', this.dehors, true);
    const r = this.bouton.getBoundingClientRect();
    this.cadre.style.top = r.bottom + 6 + 'px';
    this.cadre.style.maxHeight = innerHeight - r.bottom - 14 + 'px';
    this.cadre.style.left = Math.max(
      6,
      Math.min(r.right - this.cadre.offsetWidth, innerWidth - this.cadre.offsetWidth - 6)
    ) + 'px';
    this.cadre.querySelector<HTMLElement>('button[aria-checked=true],input')?.focus();
  }
}
/** Une ligne du panneau : son nom, puis de quoi le régler. */
export const rangee = (nom: string, ...e: Node[]) => h('div', { class: 'champ' }, h('span', {}, nom), ...e);
/** Choix exclusif, en boutons accolés. */
export function segments<T extends string>(nom: string, l: [T, string][], choisir: (v: T) => void) {
  const b = l.map(([v, n]) => h('button', {
    type: 'button',
    role: 'radio',
    'data-valeur': v,
    onclick: () => choisir(v)
  }, n)),
    el = h('div', { class: 'groupe', role: 'radiogroup', 'aria-label': nom }, ...b);
  el.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0,
      i = b.indexOf(document.activeElement as HTMLButtonElement);
    if (!d || i < 0) return;
    e.preventDefault();
    const n = b[(i + d + b.length) % b.length];
    n.focus();
    n.click();
  });
  return {
    el, dire: (v: T) => b.forEach(x => {
      const oui = x.dataset.valeur === v;
      x.setAttribute('aria-checked', String(oui));
      x.tabIndex = oui ? 0 : -1;
    })
  };
}
