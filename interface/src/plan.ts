// Plan : la hiérarchie en lignes, avec titre et synopsis modifiables et des colonnes au choix.
import * as A from './arbre.ts';
import {
  comptes, conteneur, dansCorbeille, dansManuscrit, enfantsDe, estTrait, fiches, lecture, liste,
  modifier, nomDe, S, valeur
} from './etat.ts';
import { boite, h, jauge, menu, type Entree } from './dom.ts';
import { icone, pic } from './icones.ts';
import { recevoir, saisir, viserLigne } from './glisser.ts';
import { menuDocs } from './classeur.ts';
import { champSynopsis, champTitre, choisirVue, clavierVue, mettre, modeDe } from './liege.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { t, type Cle } from './textes.ts';
import type { Volet } from './volet.ts';
import type { ChampLibre, Fiche, Liste, Objectif } from './api.ts';
import { champLibre, champsLibres, direChamp, menuOptions, poserChamp } from './champs.ts';
export const COLONNES = [
  'etiquette', 'statut', 'type', 'motsCles', 'mots', 'signes', 'objectif', 'progression',
  'inclure', 'cree', 'modifie'
] as const;
export type Colonne = (typeof COLONNES)[number];
/** Colonnes communes à tous les projets, puis les champs de celui-ci. */
const connues = (): string[] => [...COLONNES, ...champsLibres().map(c => c.id)],
  nomColonne = (c: string) => champLibre(c)?.nom ?? t(`c_${c}` as Cle);
const nb = (n: number) => n.toLocaleString('fr-FR'),
  jour = (d: number) => d ? new Date(d).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }) : '';
export const texteObjectif = (o: Objectif | null) => !o
  ? ''
  : o.min && o.max ? `${nb(o.min)}–${nb(o.max)}` : o.max ? `≤ ${nb(o.max)}` : o.min ? nb(o.min) : '';
/** Part atteinte de l'objectif, et s'il est dépassé. */
export const progres = (f: Pick<Fiche, 'mots' | 'objectif'>): [number, boolean] | null => {
  const o = f.objectif, b = o?.min || o?.max;
  return b ? [f.mots / b, !!o!.max && f.mots > o!.max] : null;
};
/** Menu de valeurs pour étiquette, statut ou type ; agit sur les documents donnés. */
export function menuValeurs(e: Event, k: Liste, champ: 'etiquette' | 'statut' | 'typeSection', ids: string[]) {
  const r = (e.currentTarget as Element).getBoundingClientRect();
  menu(r.left, r.bottom + 2, entreesValeurs(k, champ, ids));
}
/** Ouvre les réglages du projet à cette liste. */
let ouvrirListe: (k: Liste) => void = () => { };
export const brancherListes = (f: typeof ouvrirListe) => { ouvrirListe = f; };
/** Une valeur commune à tous les documents choisis est cochée ; s'ils diffèrent, aucune ne l'est. */
export function entreesValeurs(
  k: Liste,
  champ: 'etiquette' | 'statut' | 'typeSection',
  ids: string[]
): (Entree | '-')[] {
  const vs = new Set(ids.map(i => fiches.get(i)?.[champ] ?? '')),
    cour = vs.size === 1 ? [...vs][0] : null,
    mettreV = (v: string | null) => void modifier(ids, () => ({ [champ]: v }), champ);
  return [
    {
      nom: t(champ === 'typeSection'
        ? 'selon_structure'
        : champ === 'etiquette' ? 'rail_sans_etiquette' : 'rail_sans_statut'),
      coche: cour === '',
      faire: () => mettreV(null)
    },
    '-',
    ...liste(k).map(v => ({
      nom: v.nom,
      coche: v.id === cour,
      ...(v.couleur != null ? { couleur: v.couleur } : {}),
      faire: () => mettreV(v.id)
    })),
    '-',
    {
      nom: t(k === 'etiquettes' ? 'modifier_etiquettes' : k === 'statuts' ? 'modifier_statuts' : 'modifier_types'),
      faire: () => ouvrirListe(k)
    }
  ];
}
export class Plan {
  el = h('div', {
    class: 'plan',
    tabIndex: 0,
    role: 'treegrid',
    'aria-label': t('v_plan'),
    'aria-multiselectable': 'true'
  });
  private lignes = new Map<string, HTMLElement>();
  private tete = h('div', { class: 'rang tete', role: 'row' });
  private total = h('div', { class: 'rang total', role: 'row' });
  replies = new Set<string>();
  /** Tri d'affichage : la colonne, et le sens. Le manuscrit ne change pas. */
  tri: {
    c: string;
    sens: 1 | -1
  } | null = null;
  private colonnesVues = h('div', { class: 'grille' });
  private ordreCols = h('button', {
    type: 'button', class: 'bord', 'data-c': 'colonnes', onclick: () => {
      this.v.filtre.ouvrir(false);
      void this.colonnes();
    }
  }, t('v_colonnes'));
  /** Montrés par le bouton « Affichage » du volet. */
  options = [h('h4', {}, t('colonnes_court')), this.colonnesVues, h('div', { class: 'suites' }, this.ordreCols)];
  private cocher(c: string, oui: boolean) {
    prefs.colonnes = oui ? [...prefs.colonnes, c] : prefs.colonnes.filter(x => x !== c);
    garderPrefs();
    this.v.h.redessiner();
    this.colonnesVues.querySelector<HTMLElement>(`[name="col-${CSS.escape(c)}"]`)?.focus();
  }
  tous() {
    return (this.v.sel.length === 1
      ? A.aplatir(A.fils(S.arbre, this.v.sel[0])).map(x => x.id)
      : this.v.sel).filter(i => fiches.has(i) && !estTrait(i));
  }
  constructor(readonly v: Volet) {
    this.el.append(this.tete); this.el.addEventListener('focusin', () => { S.contexte = 'vue'; });
    this.el.addEventListener('keydown', e => {
      if (!(e.target as Element).matches('input,textarea')
        && !e.ctrlKey
        && !e.altKey
        && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        && S.ancre) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'ArrowLeft') this.replies.add(S.ancre); else this.replies.delete(S.ancre);
        this.dessiner();
        return;
      }
      clavierVue(v, e, this.rangs().map(x => x.id), { bas: 1, droite: 0 });
    });
    this.el.addEventListener('pointerdown', e => {
      const x = e.target as Element, l = x.closest<HTMLElement>('.rang[data-id]');
      if (!l || e.button !== 0 || x.closest('button')) return;
      const id = l.dataset.id!, o = () => this.rangs().map(r => r.id), m = modeDe(e);
      if (x.closest('.pli')) {
        if (this.replies.has(id)) this.replies.delete(id); else this.replies.add(id);
        this.dessiner();
        return;
      }
      if (x.matches('input,textarea')) {
        if (!S.choix.has(id) || S.choix.size > 1) choisirVue(id, 'seul', o());
        return;
      }
      e.preventDefault();
      this.el.focus();
      if (m !== 'seul' || !S.choix.has(id)) choisirVue(id, m, o()); else { S.contexte = 'vue'; S.ancre = id; }
      if (m === 'seul') saisir(e, () => choisirVue(id, 'seul', o()));
    });
    this.el.addEventListener('dblclick', e => {
      const x = e.target as Element, l = x.closest<HTMLElement>('.rang[data-id]');
      if (l && !x.matches('input,textarea') && !x.closest('button,.pli')) void v.h.ouvrir([l.dataset.id!]);
    });
    this.el.addEventListener('contextmenu', e => {
      const x = e.target as Element, l = x.closest<HTMLElement>('.rang[data-id]');
      if (x.closest('.tete')) { e.preventDefault(); e.stopPropagation(); void this.colonnes(); return; }
      if (!l || x.matches('input,textarea')) return;
      e.preventDefault();
      e.stopPropagation();
      if (!S.choix.has(l.dataset.id!)) choisirVue(l.dataset.id!, 'seul', []);
      menuDocs(e.clientX, e.clientY);
    });
    recevoir({
      el: this.el, viser: (_x, y, s) => {
        if (this.tri) return null;
        const l = s.closest<HTMLElement>('.rang[data-id]');
        return l ? viserLigne(l.dataset.id!, l, y, !this.replies.has(l.dataset.id!)) : v.sel.length === 1 ? {
          place: { parent: v.sel[0], rang: enfantsDe(v.sel[0]).length },
          el: this.el,
          classe: 'dans'
        } : null;
      }
    });
  }
  /** Filtré ou trié, le plan devient une liste : replier un dossier ne doit rien cacher de ce qui est cherché. */
  rangs() {
    const l = this.v.sel,
      un = l.length === 1,
      filtre = this.v.filtre.actif || !!this.tri,
      o = (i: string) => filtre || !this.replies.has(i),
      tous = (un ? A.aplatir(A.fils(S.arbre, l[0]), o) : l.filter(i => fiches.has(i)).map(id => ({
        id,
        niveau: 0
      }))).filter(x => !estTrait(x.id));
    if (!filtre) return tous;
    const g = new Set(this.v.filtre.garder(tous.map(x => x.id)));
    const r = tous.filter(x => g.has(x.id)).map(x => ({ id: x.id, niveau: 0 }));
    return this.tri ? this.trie(r) : r;
  }
  /** Valeur d'une colonne pour le tri ; rien si la case est vide, et une case vide va toujours à la fin. */
  private cle(c: string, f: Fiche): number | string | null {
    const rang = (k: Liste, v: string | null) => {
      const n = liste(k).findIndex(x => x.id === v);
      return n < 0 ? null : n;
    }, k = champLibre(c);
    if (k) {
      const v = f.champs?.[k.id];
      return typeof v === 'boolean'
        ? (v ? 0 : null)
        : k.genre === 'liste'
          ? ((n: number) => n < 0 ? null : n)((k.options ?? []).findIndex(o => o.id === v))
          : v || null;
    }
    switch (c) {
      case 'titre': return nomDe(f.id)[0];
      case 'etiquette': return rang('etiquettes', f.etiquette);
      case 'statut': return rang('statuts', f.statut);
      case 'type': return rang('typesSection', f.typeSection);
      case 'motsCles': return f.motsCles.map(i => valeur('motsCles', i)?.nom).filter(Boolean).join(', ') || null;
      case 'mots': return f.mots;
      case 'signes': return f.signes;
      case 'objectif': return f.objectif?.min || f.objectif?.max || null;
      case 'progression': return progres(f)?.[0] ?? null;
      case 'inclure': return f.inclureCompilation ? 0 : 1;
      case 'cree': return f.cree || null;
      case 'modifie': return f.modifie || null;
      default: return null;
    }
  }
  /** Un dossier sans texte à lui n'a pas sa place dans une liste triée. Une ligne en cours de saisie ne saute pas sous le clavier : l'ordre se refait en la quittant. */
  private trie(r: { id: string; niveau: number }[]) {
    const { c, sens } = this.tri!, l = r.filter(x => {
      const f = fiches.get(x.id)!;
      return !(f.genre === 'dossier' && f.vide);
    }), m = new Map(l.map(x => [x.id, this.cle(c, fiches.get(x.id)!)])), v = l.sort((a, b) => {
      const p = m.get(a.id)!, q = m.get(b.id)!;
      if (p == null || q == null) return p == null ? (q == null ? 0 : 1) : -1;
      return sens * (typeof p === 'string' || typeof q === 'string' ? String(p).localeCompare(String(q), 'fr', {
        numeric: true
      }) : p - q);
    });
    if (this.lignes.size
      && document.activeElement?.closest('.rang[data-id]')
      && this.el.contains(document.activeElement)) {
      const o = [
        ...this.lignes.keys()
      ].sort((a, b) => this.lignes.get(a)!.compareDocumentPosition(this.lignes.get(b)!) & 4 ? -1 : 1);
      if (o.length === v.length && v.every(x => this.lignes.has(x.id))) return o.map(id => ({ id, niveau: 0 }));
    }
    return v;
  }
  /** Croissant, décroissant, puis l'ordre du classeur. */
  private trierPar(c: string) {
    this.tri = this.tri?.c !== c ? { c, sens: 1 } : this.tri.sens === 1 ? { c, sens: -1 } : null;
    this.el.scrollTop = 0;
    this.v.dessiner();
    this.el.querySelector<HTMLElement>(`.tete [data-tri="${c}"]`)?.focus();
  }
  private champ(c: ChampLibre, f: Fiche): Node | string {
    const v = f.champs?.[c.id],
      ids = () => S.choix.has(f.id) ? [
        ...S.choix
      ] : [f.id]; // Au moment du geste : choisir des rangs ne redessine pas le plan.
    if (c.genre === 'case')
      return h('input', {
        type: 'checkbox',
        checked: v === true,
        disabled: lecture(),
        'aria-label': c.nom,
        onchange: (e: Event) => void poserChamp(ids(), c.id, (e.target as HTMLInputElement).checked)
      });
    return c.genre === 'liste' ? h('button', {
      class: 'val',
      title: c.nom,
      disabled: lecture(),
      onclick: (e: Event) => menuOptions(e, c, ids(), v)
    }, direChamp(c, v) || '—') : direChamp(c, v);
  }
  private cellule(c: Colonne, f: Fiche): Node | string {
    const k = champLibre(c); if (k) return this.champ(k, f);
    const choix = (k: Liste, champ: 'etiquette' | 'statut' | 'typeSection') => {
      const v = valeur(k, f[champ]);
      return h('button', {
        class: 'val',
        title: t(`c_${c}` as Cle),
        onclick: (e: Event) => menuValeurs(e, k, champ, S.choix.has(f.id) ? [...S.choix] : [f.id])
      }, v?.couleur && h('i', { class: 'puce', style: `background:${v.couleur}` }), v?.nom ?? '—');
    };
    switch (c) {
      case 'etiquette': return choix('etiquettes', 'etiquette');
      case 'statut': return choix('statuts', 'statut');
      case 'type': return choix('typesSection', 'typeSection');
      case 'motsCles': return f.motsCles.map(i => valeur('motsCles', i)?.nom).filter(Boolean).join(', ');
      case 'mots': return nb(f.mots);
      case 'signes': return nb(f.signes);
      case 'objectif': return texteObjectif(f.objectif);
      case 'progression': {
        const p = progres(f);
        const pc = p ? Math.floor(p[0] * 100) + '\u00a0%' : '';
        return p ? h('span', { class: 'part' }, jauge(p[0], p[1] ? 'trop' : p[0] >= 1 ? 'plein' : '', pc), pc) : '';
      }
      case 'inclure': return h('input', {
        type: 'checkbox',
        checked: f.inclureCompilation,
        'aria-label': t('inclure'),
        onchange: (e: Event) => void modifier(S.choix.has(f.id) ? [
          ...S.choix
        ] : [f.id], () => ({ inclureCompilation: (e.target as HTMLInputElement).checked }), 'inclure')
      });
      case 'cree': return jour(f.cree); case 'modifie': return jour(f.modifie);
    }
  }
  dessiner() {
    const ok = connues(),
      cols = prefs.colonnes.filter((c): c is Colonne => ok.includes(c)),
      l = this.rangs(), sortir = () => this.el.focus(), y = this.el.scrollTop;
    const large: Partial<Record<Colonne, string>> = {
      motsCles: '150px',
      mots: '64px',
      signes: '76px',
      inclure: '56px',
      progression: '112px',
      statut: '104px'
    };
    this.el.style.setProperty('--colonnes', ['minmax(230px,1fr)', ...cols.map(c => large[c] ?? '118px')].join(' '));
    const foyer = (document.activeElement as HTMLElement | null)?.dataset?.tri, enTete = (c: string, nom: string) => {
      const s = this.tri?.c === c ? this.tri.sens : 0;
      return h('span', {
        role: 'columnheader',
        ...(c === 'titre' ? {} : { 'data-col': c }),
        'aria-sort': s ? s > 0 ? 'ascending' : 'descending' : 'none'
      }, h('button', {
        type: 'button',
        'data-tri': c,
        title: t('tri_colonne', { n: nom }),
        onclick: () => this.trierPar(c)
      }, h('span', {}, nom), s ? pic(s > 0 ? 'haut' : 'bas', 12) : null));
    };
    this.tete.replaceChildren(enTete('titre', t('titre_synopsis')), ...cols.map(c => enTete(c, nomColonne(c))));
    if (foyer && this.v.el.contains(this.el)) this.tete.querySelector<HTMLElement>(`[data-tri="${foyer}"]`)?.focus();
    this.colonnesVues.replaceChildren(...ok.map(c => h('label', {}, h('input', {
      type: 'checkbox',
      name: `col-${c}`,
      checked: prefs.colonnes.includes(c),
      onchange: (e: Event) => this.cocher(c, (e.target as HTMLInputElement).checked)
    }), nomColonne(c))));
    const vus = new Set(l.map(x => x.id));
    for (const [i, e] of this.lignes) if (!vus.has(i)) { e.remove(); this.lignes.delete(i); }
    l.forEach(({ id, niveau }, n) => {
      const f = fiches.get(id)!, enf = enfantsDe(id).length > 0 && !this.tri; let r = this.lignes.get(id);
      if (!r) {
        r = h('div', {
          class: 'rang',
          role: 'row',
          'data-id': id
        }, h('div', {
          class: 'sujet'
        }, h('span', {
          class: 'pli'
        }), h('span', { class: 'ico' }), h('div', {}, champTitre(id, sortir), h('div', {
          class: 'etire',
          oninput: (e: Event) => {
            const x = e.target as HTMLTextAreaElement;
            x.parentElement!.dataset.texte = x.value;
          },
          // Une classe plutôt que `:focus` : passer un instant à une autre fenêtre ne doit pas replier ce que l'on écrit.
          onfocusin: (e: Event) => (e.target as Element).parentElement!.classList.add('deplie'),
          onfocusout: (e: Event) => {
            if (document.activeElement !== e.target) (e.target as Element).parentElement!.classList.remove('deplie');
          }
        }, champSynopsis(id, sortir)))));
        this.lignes.set(id, r);
      }
      if (this.el.children[n + 1] !== r) this.el.insertBefore(r, this.el.children[n + 1] ?? null);
      r.className = 'rang' + (S.choix.has(id) ? ' choisi' : '') + (conteneur(id) ? ' dossier' : '');
      r.setAttribute('aria-level', String(niveau + 1));
      r.setAttribute('aria-selected', String(S.choix.has(id)));
      (r.firstChild as HTMLElement).style.paddingLeft = niveau * 22 + 'px';
      r.querySelector('.pli')!.className = 'pli' + (enf ? this.replies.has(id) ? ' a' : ' a o' : '');
      r.querySelector('.ico')!.replaceChildren(icone(f, S.avecInst.has(id)));
      const ti = r.querySelector<HTMLInputElement>('.titre')!, sy = r.querySelector('textarea')!;
      mettre(ti, f.titre);
      ti.placeholder = nomDe(id)[0];
      mettre(sy, f.synopsis);
      sy.rows = 1;
      if (sy.parentElement!.dataset.texte !== sy.value) sy.parentElement!.dataset.texte = sy.value;
      while (r.children.length > 1) r.lastChild!.remove();
      r.append(...cols.map(c => h('div', { class: 'case', role: 'gridcell', 'data-col': c }, this.cellule(c, f))));
    });
    // Total du dossier affiché, comme dans le classeur.
    const un = this.v.sel.length === 1 && !this.v.filtre.actif ? this.v.sel[0] : '',
      som = (k: 'mots' | 'signes') => un && dansManuscrit(un) && k === 'mots'
        ? comptes().get(un) ?? 0
        : (un ? A.descendants(A.trouver(S.arbre, un)!) : l.map(x => x.id)).reduce(
          (n, i) => n + (fiches.get(i)?.[k] ?? 0),
          0
        );
    this.total.hidden = !l.length;
    if (l.length) {
      this.total.replaceChildren(h('span', {}, un ? nomDe(un)[0] : t('total_plan')), ...cols.map(c => h('span', {
        'data-col': c
      }, c === 'mots' || c === 'signes' ? nb(som(c)) : '')));
      if (this.el.lastElementChild !== this.total) this.el.append(this.total);
    }
    this.el.querySelector('.rien')?.remove();
    if (!l.length)
      this.el.append(h('p', {
        class: 'rien note'
      }, t(this.v.filtre.actif
        ? 'aucun_resultat'
        : this.v.sel.length === 1 && dansCorbeille(this.v.sel[0]) ? 'liege_vide_simple' : 'liege_vide')));
    this.el.scrollTop = y;
  }
  /** Choix et ordre des colonnes. */
  async colonnes() {
    const ok = connues(), ailleurs = prefs.colonnes.filter(c => !ok.includes(c));
    let l: [string, boolean][] = [
      ...prefs.colonnes.filter(c => ok.includes(c)).map(c => [c, true] as [string, boolean]),
      ...ok.filter(c => !prefs.colonnes.includes(c)).map(c => [c, false] as [string, boolean])
    ];
    const zone = h('div', { class: 'liste' });
    const peindre = () => zone.replaceChildren(...l.map(([c, oui], i) => h('div', {
      class: 'item',
      'data-col': c
    }, h('label', {}, h('input', {
      type: 'checkbox', checked: oui, onchange: () => {
        l[i][1] = !l[i][1];
      }
    }), ' ', nomColonne(c)), h('button', {
      type: 'button', disabled: !i, 'aria-label': t('monter'), onclick: () => {
        l = [...l.slice(0, i - 1), l[i], l[i - 1], ...l.slice(i + 1)];
        peindre();
      }
    }, '↑'), h('button', {
      type: 'button', disabled: i === l.length - 1, 'aria-label': t('descendre'), onclick: () => {
        l = [...l.slice(0, i), l[i + 1], l[i], ...l.slice(i + 2)];
        peindre();
      }
    }, '↓'))));
    peindre();
    if (await boite(t('v_colonnes').replace('…', ''), [
      zone
    ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }])) {
      prefs.colonnes = [...l.filter(x => x[1]).map(x => x[0]), ...ailleurs];
      garderPrefs();
      this.v.h.redessiner();
    }
  }
}
