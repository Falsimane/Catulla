// Tableau de liège : les enfants d'un document en fiches. Déplacer une fiche déplace le document.
import * as A from './arbre.ts';
import {
  annulerOp, dansCorbeille, dire, enfantsDe, estTrait, fiches, lecture, liste, nomDe, noter,
  poser, S, valeur
} from './etat.ts';
import { avis, h, jauge } from './dom.ts';
import { invoke } from './api.ts';
import { rangee, segments } from './affichage.ts';
import { poserPortrait } from './images.ts';
import { estFiche, modelePour } from './modeles.ts';
import { ecritures } from './etat.ts';
import { etager, parRangees } from './phrases.ts';
import { reglerProjet } from './inspecteur.ts';
import type { Champs } from './api.ts';
import { icone, pic } from './icones.ts';
import { recevoir, saisir } from './glisser.ts';
import { menuDocs } from './classeur.ts';
import { progres } from './plan.ts';
import { t } from './textes.ts';
import type { Volet } from './volet.ts';
import { garderPrefs } from './preferences.ts';
export function choisirVue(id: string, mode: 'seul' | 'bascule' | 'plage', ordre: string[]) {
  if (mode === 'plage' && ordre.includes(S.ancre)) {
    const a = ordre.indexOf(S.ancre), b = ordre.indexOf(id);
    S.choix = new Set(ordre.slice(Math.min(a, b), Math.max(a, b) + 1));
  }
  else {
    if (mode === 'bascule') {
      if (S.choix.has(id)) S.choix.delete(id); else S.choix.add(id);
    } else S.choix = new Set([id]);
    S.ancre = id;
  }
  S.contexte = 'vue'; dire('choix', 'courant');
}
export const modeDe = (e: MouseEvent | KeyboardEvent) => e.shiftKey
  ? 'plage' as const
  : e.ctrlKey ? 'bascule' as const : 'seul' as const;
/** Champ de titre et de synopsis communs aux fiches et aux lignes du plan ; Échap rend la main à la vue. */
export function champTitre(id: string, sortir: () => void) {
  const i = h('input', {
    type: 'text',
    class: 'titre',
    'aria-label': t('titre_doc'),
    readOnly: lecture(),
    onchange: () => { if (i.value.trim() !== fiches.get(id)?.titre) noter(id, { titre: i.value.trim() }); },
    onkeydown: (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        i.blur();
        sortir();
      } else if (e.key === 'Escape') { i.value = fiches.get(id)!.titre; i.blur(); sortir(); }
    }
  });
  return i;
}
export function champSynopsis(id: string, sortir: () => void) {
  const x = h('textarea', {
    'aria-label': t('synopsis'),
    placeholder: t('synopsis'),
    readOnly: lecture(),
    oninput: () => noter(id, { synopsis: x.value }),
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Escape') { x.blur(); sortir(); }
      e.stopPropagation();
    }
  });
  return x;
}
/** Ne réécrit pas un champ en cours de saisie. */
export const mettre = (x: HTMLInputElement | HTMLTextAreaElement, v: string) => {
  if (document.activeElement !== x && x.value !== v) x.value = v;
};
/** Flèches, Entrée, F2, Suppr : mêmes touches dans le liège et le plan. */
export function clavierVue(v: Volet, e: KeyboardEvent, ordre: string[], pas: { bas: number; droite: number }) {
  if ((e.target as Element).matches('input,textarea,select')) return;
  const k = e.key, i = ordre.indexOf(S.ancre), va = (d: number) => {
    const n = ordre[Math.min(ordre.length - 1, Math.max(0, i < 0 ? 0 : i + d))];
    if (n) {
      choisirVue(n, e.shiftKey ? 'plage' : 'seul', ordre);
      v.surface.querySelector(`[data-id="${n}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }, cmd = e.ctrlKey || e.metaKey;
  let ok = true;
  const c = ({
    ArrowDown: pas.bas,
    ArrowUp: -pas.bas,
    ArrowRight: pas.droite,
    ArrowLeft: -pas.droite
  } as Record<string, number>)[k];
  if (cmd && k.startsWith('Arrow')) v.h.pousser(({
    ArrowUp: 'haut',
    ArrowDown: 'bas',
    ArrowLeft: v.vue === 'liege' ? 'haut' : 'gauche',
    ArrowRight: v.vue === 'liege' ? 'bas' : 'droite'
  } as const)[k as 'ArrowUp']);
  else if (cmd && k.toLowerCase() === 'z') v.h.lancer(e.shiftKey
    ? 'retablir'
    : 'annuler'); else if (cmd
      && k.toLowerCase() === 'y') v.h.lancer('retablir'); else if (cmd && k.toLowerCase() === 'a') {
        S.choix = new Set(ordre);
        dire('choix');
      } else if (cmd || e.altKey) ok = false;
  else if (c) va(c); else if (k === 'Enter') {
    if (S.ancre) void v.h.ouvrir([S.ancre]);
  } else if (k === 'F2') v.editerTitre(
    S.ancre
  ); else if (k === 'Delete') v.h.lancer(
    'jeter'
  ); else if (k === ' ') v.surface.querySelector<HTMLElement>(
    `[data-id="${S.ancre}"] textarea`
  )?.focus(); else ok = false;
  if (ok) { e.preventDefault(); e.stopPropagation(); }
}
/** Encre noire ou blanche selon la clarté du fond choisi par l'auteur. */
export const encreSur = (c: string) => {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(c);
  if (!m) return '#fff';
  const [r, v, b] = m.slice(1).map(x => {
    const y = parseInt(x, 16) / 255;
    return y <= .04045 ? y / 12.92 : ((y + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * v + .0722 * b > .3 ? '#17211e' : '#fff';
};
/** Colonnes d'un rangement : une par valeur, puis celle des fiches qui n'en ont pas. */
interface Colonne { id: string; nom: string; couleur: string }
const ECART = 20;
export class Liege {
  el = h('div', {
    class: 'liege',
    tabIndex: 0,
    role: 'listbox',
    'aria-label': t('v_liege'),
    'aria-multiselectable': 'true'
  });
  private cartes = new Map<string, HTMLElement>();
  private rails: HTMLElement[] = [];
  private cols: Colonne[] = [];
  private pas = 0;
  private prise = { x: 0, y: 0, id: '' };
  private etendue = h('div', { class: 'etendue', 'aria-hidden': 'true' });
  private nomNeuve = h('span');
  private neuve = h('button', {
    type: 'button', class: 'neuve', onclick: () => {
      S.choix = new Set(this.v.sel);
      S.ancre = this.v.sel[0];
      S.contexte = 'vue';
      this.v.h.lancer('nouveau_texte');
    }
  }, pic('plus', 20), this.nomNeuve);
  // Réglages, montrés par le bouton « Affichage » du volet.
  private regler(p: Partial<Volet['prefs']>) { Object.assign(this.v.prefs, p); garderPrefs(); this.dessiner(); }
  private choixRange = segments(t('v_rangement'), [
    ['ordre', t('ra_ordre')], ['libre', t('ra_libre')], ['colonnes', t('ra_colonnes')]
  ], r => {
    this.el.scrollTo(0, 0);
    this.regler({ rangement: r === 'colonnes' ? this.colonne : r });
  });
  private colonne: 'etiquette' | 'statut' = 'etiquette';
  private choixColonne = segments(t('ra_une_colonne'), [
    ['etiquette', t('ra_etiquette')], ['statut', t('ra_statut')]
  ], r => {
    this.colonne = r;
    this.regler({ rangement: r });
  });
  private taille = h('input', {
    type: 'range',
    min: 160,
    max: 420,
    step: 10,
    name: 'taille_fiches',
    'aria-label': t('v_taille'),
    oninput: () => this.regler({ taille: Number(this.taille.value), colonnes: 0 })
  });
  private rangee = h('select', {
    name: 'par_rangee',
    'aria-label': t('v_par_rangee'),
    onchange: () => this.regler({ colonnes: Number(this.rangee.value) })
  }, ...[0, 1, 2, 3, 4, 5, 6, 8].map(n => h('option', { value: String(n) }, n ? String(n) : t('auto_court'))));
  private cases = (['onglet', 'images', 'tampon', 'pastilles', 'numeros', 'jauges'] as const).map(k => {
    const i = h('input', { type: 'checkbox', name: k, onchange: () => this.regler({ [k]: i.checked }) });
    return [k, i] as const;
  });
  private ranColonne = rangee(t('ra_une_colonne'), this.choixColonne.el);
  private ranRangee = rangee(t('v_par_rangee'), this.rangee);
  private appliquer = h('button', {
    type: 'button',
    class: 'bord',
    name: 'appliquer_ordre',
    title: t('libre_appliquer'),
    onclick: () => void this.ranger()
  }, t('libre_appliquer_court'));
  private replacer = h('button', {
    type: 'button',
    class: 'bord',
    name: 'replacer',
    onclick: () => void this.garderPlaces({})
  }, t('libre_replacer'));
  private gestes = h('div', { class: 'suites' }, this.appliquer, this.replacer);
  options = [
    rangee(t('v_rangement'), this.choixRange.el),
    this.ranColonne,
    this.gestes,
    rangee(t('v_taille'), this.taille),
    this.ranRangee,
    h('h4', {}, t('v_sur_fiche')),
    h('div', { class: 'grille' }, ...this.cases.map(([k, i]) => h('label', {}, i, t(`v_${k}`))))
  ];
  constructor(readonly v: Volet) {
    this.el.addEventListener('focusin', () => { S.contexte = 'vue'; });
    this.el.addEventListener('keydown', e => {
      const n = this.mode === 'ordre' ? getComputedStyle(this.el).gridTemplateColumns.split(' ').length : 1;
      clavierVue(v, e, this.ids(), { bas: n, droite: 1 });
    });
    this.el.addEventListener('pointerdown', e => {
      const x = e.target as Element, c = x.closest<HTMLElement>('.fiche');
      if (e.button !== 0 || x.closest('.neuve')) return;
      if (!c) { this.el.focus(); return; }
      const id = c.dataset.id!, m = modeDe(e), b = c.getBoundingClientRect();
      this.prise = { x: e.clientX - b.left, y: e.clientY - b.top, id };
      if (x.matches('input,textarea')) {
        if (!S.choix.has(id) || S.choix.size > 1) choisirVue(id, 'seul', this.ids());
        return;
      }
      e.preventDefault();
      this.el.focus();
      if (m !== 'seul' || !S.choix.has(id)) choisirVue(id, m, this.ids()); else { S.contexte = 'vue'; S.ancre = id; }
      if (m === 'seul') {
        saisir(e, () => choisirVue(id, 'seul', this.ids()));
        if (this.mode === 'libre') this.suivreGeste();
      }
    });
    this.el.addEventListener('dblclick', e => {
      const x = e.target as Element, c = x.closest<HTMLElement>('.fiche');
      if (c && !x.matches('input,textarea')) void v.h.ouvrir([c.dataset.id!]);
    });
    this.el.addEventListener('contextmenu', e => {
      const c = (e.target as Element).closest<HTMLElement>('.fiche');
      if (!c || (e.target as Element).matches('input,textarea')) return;
      e.preventDefault();
      e.stopPropagation();
      if (!S.choix.has(c.dataset.id!)) choisirVue(c.dataset.id!, 'seul', this.ids());
      menuDocs(e.clientX, e.clientY);
    });
    recevoir({
      el: this.el, viser: (x, y, s) => {
        const r = this.mode;
        if (r === 'libre') return this.viserLibre(x, y);
        if (r !== 'ordre') return this.viserRail(x, y);
        const c = s.closest<HTMLElement>('.fiche');
        if (!c) {
          const p = v.sel[0];
          return v.sel.length === 1 ? {
            place: { parent: p, rang: enfantsDe(p).length },
            el: this.el,
            classe: 'dans'
          } : null;
        }
        const p = A.place(S.arbre, c.dataset.id!)!, b = c.getBoundingClientRect(), ap = x > b.left + b.width / 2;
        return { place: { parent: p.parent, rang: p.rang + (ap ? 1 : 0) }, el: c, classe: ap ? 'apres' : 'avant' };
      }
    });
  }
  /** Un tableau libre appartient à un dossier : une sélection ou un filtre se montrent dans l'ordre. */
  get mode() {
    const r = this.v.prefs.rangement;
    return r === 'libre' && (this.v.sel.length !== 1 || this.v.filtre.actif) ? 'ordre' : r;
  }
  tous() {
    return (this.v.sel.length === 1 ? enfantsDe(this.v.sel[0]) : this.v.sel).filter(i => fiches.has(i) && !estTrait(i));
  }
  ids() { return this.v.filtre.garder(this.tous()); }

  // ——— Colonnes par étiquette ou par statut : le récit descend, chaque intrigue garde sa colonne ———
  private viserRail(x: number, y: number) {
    const k = this.rails.findIndex(r => {
      const b = r.getBoundingClientRect();
      return x >= b.left - ECART / 2 && x < b.right + ECART / 2;
    });
    if (k < 0) return null;
    const champ = this.mode as 'etiquette' | 'statut',
      id = this.cols[k].id,
      tire = [...S.choix].filter(i => fiches.has(i)), tous = this.ids(), un = this.v.sel.length === 1;
    const haut = y - this.prise.y + this.pas / 2,
      apres = un
        ? tous.find(i => !S.choix.has(i) && this.cartes.get(i)!.getBoundingClientRect().top > haut)
        : undefined,
      dedans = tire.every(i => tous.includes(i)),
      p = apres ? A.place(S.arbre, apres)! : un ? {
        parent: this.v.sel[0],
        rang: enfantsDe(this.v.sel[0]).length
      } : A.place(S.arbre, tire[0]);
    if (!p || (!un && !dedans)) return null;
    const champs: Champs = { [champ]: id || null };
    return {
      place: p,
      el: this.rails[k],
      classe: 'dans' as const,
      ...(tire.some(i => (fiches.get(i)![champ] ?? '') !== id) ? { champs } : {})
    };
  }
  private enRails(l: string[]) {
    const p = this.v.prefs,
      champ = this.mode as 'etiquette' | 'statut',
      k = champ === 'etiquette' ? 'etiquettes' as const : 'statuts' as const;
    this.cols = [
      ...liste(k).map(v => ({ id: v.id, nom: v.nom, couleur: v.couleur ?? '' })),
      { id: '', nom: t(champ === 'etiquette' ? 'rail_sans_etiquette' : 'rail_sans_statut'), couleur: '' }
    ];
    const col = (i: string) => {
      const c = this.cols.findIndex(x => x.id === (fiches.get(i)![champ] ?? ''));
      return c < 0 ? this.cols.length - 1 : c;
    },
      cs = l.map(col),
      rangs = etager(cs),
      n = this.cols.map((_, c) => cs.filter(x => x === c).length),
      haut = Math.round(p.taille * .76) + (p.onglet ? 24 : 8), fond = Math.max(3, ...rangs.map(r => r + 3));
    this.pas = Math.ceil((haut + 12) / 3);
    this.el.style.gridTemplateColumns = this.cols.map((_, c) => `${n[c]
      ? p.taille
      : Math.min(132, p.taille)}px`).join(' ');
    this.el.style.gridTemplateRows = '46px';
    this.el.style.gridAutoRows = this.pas + 'px';
    l.forEach((i, j) => { this.cartes.get(i)!.style.gridArea = `${rangs[j] + 2} / ${cs[j] + 1} / span 3 / span 1`; });
    this.rails = this.cols.map((c, j) => h('div', {
      class: 'rail',
      'data-rail': c.id,
      style: `grid-area:1 / ${j
        + 1} / ${fond + 2} / span 1;--etiquette:${c.couleur || 'var(--doux)'};--sur-etiquette:${c.couleur
          ? encreSur(c.couleur)
          : 'var(--feuille)'}`
    }, h('header', {}, h('b', { title: c.nom }, c.nom), h('small', {}, n[j] ? String(n[j]) : ''))));
    this.el.append(...this.rails);
  }

  // ——— Tableau libre : les places sont au projet, l'ordre du classeur ne change qu'à la demande ———
  private places(): Record<string, [number, number]> { return S.P!.manifeste.reglages.tableaux?.[this.v.sel[0]] ?? {}; }
  private poses = new Map<string, [number, number]>();
  private hauteur() { return Math.round(this.v.prefs.taille * .76) + (this.v.prefs.onglet ? 24 : 0); }
  /** Une fiche jamais posée attend sous les autres, dans l'ordre. */
  private enLibre(l: string[]) {
    const p = this.v.prefs,
      d = this.places(),
      H = this.hauteur(),
      par = Math.max(1, Math.floor(((this.el.clientWidth || 900) - 48 + ECART) / (p.taille + ECART))),
      posees = l.filter(i => d[i]), y0 = posees.length ? Math.max(...posees.map(i => d[i][1])) + H + ECART : 0;
    let k = 0;
    this.poses.clear();
    for (const i of l)
      this.poses.set(i, d[i] ?? [(k % par) * (p.taille + ECART), y0 + Math.floor(k++ / par) * (H + ECART)]);
    for (const [i, [x, y]] of this.poses)
      Object.assign(this.cartes.get(i)!.style, { left: x + 24 + 'px', top: y + 10 + 'px', width: p.taille + 'px' });
    const v = [...this.poses.values()];
    Object.assign(this.etendue.style, {
      left: Math.max(0, ...v.map(q => q[0])) + p.taille + 48 + 'px',
      top: Math.max(0, ...v.map(q => q[1])) + H + 60 + 'px'
    });
    this.el.append(this.etendue);
  }
  private async garderPlaces(d: Record<string, [number, number]>) {
    const tous = S.P!.manifeste.reglages.tableaux ?? {},
      vifs = Object.fromEntries(Object.entries({
        ...tous,
        [this.v.sel[0]]: d
      }).filter(([i, x]) => fiches.has(i) && Object.keys(x).length));
    await reglerProjet({ tableaux: vifs });
  }
  private ecart(x: number, y: number): [number, number] {
    const b = this.el.getBoundingClientRect(), [a, c] = this.poses.get(this.prise.id)!;
    return [
      x - this.prise.x - b.left + this.el.scrollLeft - 24 - a,
      y - this.prise.y - b.top + this.el.scrollTop - 10 - c
    ];
  }
  private viserLibre(x: number, y: number) {
    const mues = [...S.choix].filter(i => this.poses.has(i));
    if (!mues.length || !this.poses.has(this.prise.id) || !S.choix.has(this.prise.id))
      return {
        place: { parent: this.v.sel[0], rang: enfantsDe(this.v.sel[0]).length },
        el: this.el,
        classe: 'dans' as const
      };
    let [dx, dy] = this.ecart(x, y);
    dx = Math.max(dx, ...mues.map(i => -this.poses.get(i)![0]));
    dy = Math.max(dy, ...mues.map(i => -this.poses.get(i)![1]));
    for (const i of mues) this.cartes.get(i)!.style.transform = `translate(${dx}px,${dy}px)`;
    const c = this.cartes.get(this.prise.id)!;
    return {
      place: A.place(S.arbre, this.prise.id)!, el: c, classe: 'dans' as const, faire: () => {
        const d = Object.fromEntries(this.poses);
        for (const i of mues) d[i] = [Math.round(d[i][0] + dx), Math.round(d[i][1] + dy)];
        void this.garderPlaces(d);
      }
    };
  }
  /** Geste fini, annulé ou sorti du tableau : la fiche reprend sa place, l'ancienne ou la nouvelle. */
  private suivreGeste() {
    const net = () => {
      removeEventListener('pointerup', net);
      removeEventListener('pointercancel', net);
      for (const c of this.cartes.values()) c.style.transform = '';
    };
    addEventListener('pointerup', net);
    addEventListener('pointercancel', net);
  }
  private async ranger() {
    const l = this.ids(),
      ordre = parRangees(l.map(id => ({ id, x: this.poses.get(id)![0], y: this.poses.get(id)![1] })), this.hauteur());
    if (!A.ordonner(S.arbre, this.v.sel[0], ordre)) { avis(t('tri_deja'), 2500); return; }
    if (await poser(() => A.ordonner(S.arbre, this.v.sel[0], ordre), 'ordre_tableau'))
      avis(t('libre_range'), 6000, { nom: t('annuler'), faire: () => void annulerOp() });
  }

  // Une fiche de personnage ou de lieu dit dans combien de scènes elle paraît. Le compte vient après l'image, et se refait quand un texte a été écrit.
  private scenes = new Map<string, number>(); private cleScenes = ''; private attente = 0;
  private compter(l: string[]) {
    const ids = l.filter(estFiche);
    if (!ids.length) return;
    const cle = JSON.stringify([ecritures(), ids.map(i => [i, fiches.get(i)!.titre, fiches.get(i)!.autresNoms])]);
    if (cle === this.cleScenes) return;
    this.cleScenes = cle;
    clearTimeout(this.attente);
    this.attente = window.setTimeout(async () => {
      try {
        const n = await invoke<Record<string, number>>('presences', { ids });
        if (cle !== this.cleScenes) return;
        this.scenes = new Map(Object.entries(n));
        if (this.v.vue === 'liege') this.dessiner();
      } catch { /* sans ce compte, la fiche dit ses mots */ }
    }, this.scenes.size ? 700 : 60);
  }

  dessiner() {
    const l = this.ids(),
      p = this.v.prefs,
      r = this.mode,
      sortir = () => this.el.focus(),
      y = this.el.scrollTop, gx = this.el.scrollLeft, sur = r === 'etiquette' || !p.onglet;
    this.el.className = 'liege' + (r === 'libre' ? ' libre' : r === 'ordre' ? '' : ' rails');
    this.el.style.gridTemplateColumns = r !== 'ordre'
      ? ''
      : p.colonnes ? `repeat(${p.colonnes},minmax(0,1fr))` : `repeat(auto-fill,minmax(min(${p.taille}px,100%),1fr))`;
    this.el.style.gridTemplateRows = this.el.style.gridAutoRows = '';
    this.el.style.setProperty('--fiche', Math.round(p.taille * .76) + 'px');
    for (const x of this.rails) x.remove();
    this.rails = [];
    this.etendue.remove();
    for (const [i, e] of this.cartes) if (!l.includes(i)) { e.remove(); this.cartes.delete(i); }
    l.forEach((id, n) => {
      const f = fiches.get(id)!,
        enf = enfantsDe(id).length,
        et = valeur('etiquettes', f.etiquette),
        st = valeur('statuts', f.statut),
        av = p.jauges ? progres(f) : null,
        photo = p.images && !!f.image, mc = p.pastilles ? f.motsCles.flatMap(m => valeur('motsCles', m) ?? []) : [];
      let c = this.cartes.get(id);
      if (!c) {
        c = h('div', {
          class: 'fiche',
          role: 'option',
          'data-id': id
        }, h('div', {
          class: 'onglet'
        }), h('div', {
          class: 'carte'
        }, h('div', {
          class: 'photo',
          hidden: true
        }), h('div', {
          class: 'tampon',
          'aria-hidden': 'true'
        }), h('div', {
          class: 'haut'
        }, h('span', {
          class: 'num'
        }), h('span', { class: 'ico' }), champTitre(id, sortir)), champSynopsis(id, sortir), h('div', {
          class: 'mots-cles'
        }), h('div', { class: 'bas' }), h('span', { class: 'av' })));
        this.cartes.set(id, c);
      }
      if (this.el.children[n] !== c) this.el.insertBefore(c, this.el.children[n] ?? null);
      if (r === 'ordre') c.style.gridArea = '';
      if (r !== 'libre') c.style.left = c.style.top = c.style.width = '';
      c.className = 'fiche' + (S.choix.has(id) ? ' choisi' : '') + (enf ? ' pile' : '') + (f.inclureCompilation
        ? ''
        : ' hors') + (sur
          ? ' sans-onglet'
          : '') + (et && sur && r !== 'etiquette'
            ? ' marquee'
            : '') + (photo
              ? ' imagee'
              : '');
      poserPortrait(c.querySelector<HTMLElement>('.photo')!, f, photo);
      c.setAttribute('aria-selected', String(S.choix.has(id)));
      c.style.setProperty('--etiquette', et?.couleur || 'var(--doux)');
      c.style.setProperty('--sur-etiquette', et?.couleur ? encreSur(et.couleur) : 'var(--feuille)');
      c.querySelector('.onglet')!.replaceChildren(...(et && !sur ? [
        h('span', { title: et.nom }, h('b', {}, et.nom))
      ] : []));
      c.querySelector('.tampon')!.textContent = p.tampon && st ? st.nom : '';
      c.querySelector('.num')!.textContent = p.numeros ? String(n + 1) : '';
      c.querySelector('.ico')!.replaceChildren(icone(f, S.avecInst.has(id)));
      const ti = c.querySelector<HTMLInputElement>('.titre')!;
      mettre(ti, f.titre);
      ti.placeholder = nomDe(id)[0];
      mettre(c.querySelector('textarea')!, f.synopsis);
      c.querySelector('.mots-cles')!.replaceChildren(...mc.slice(0, 4).map(m => h('span', {
        title: m.nom
      }, m.couleur && h('i', { class: 'puce', style: `background:${m.couleur}` }), m.nom)), ...(mc.length > 4 ? [
        h('span', { title: mc.slice(4).map(m => m.nom).join(', ') }, `+${mc.length - 4}`)
      ] : []));
      c.querySelector('.bas')!.replaceChildren(h('span', {}, [
        p.tampon || r === 'statut' ? '' : st?.nom,
        enf ? t('sous_docs', { n: enf }) : ''
      ].filter(Boolean).join(' · ')), h('span', {
        class: 'compte'
      }, estFiche(id) && this.scenes.has(id) ? t(this.scenes.get(id) ? 'n_scenes' : 'n_scenes_0', {
        n: this.scenes.get(id)!
      }) : f.mots ? t('mots', { n: f.mots }) : ''));
      c.querySelector('.av')!.replaceChildren(...(av ? [
        jauge(av[0], av[1] ? 'trop' : '', Math.floor(av[0] * 100) + ' %')
      ] : []));
    });
    const mo = this.v.sel.length === 1 ? modelePour(this.v.sel[0]) : null,
      nn = mo ? t('nouvelle_de', { n: nomDe(mo)[0] }) : t('nouvelle_fiche');
    if (this.nomNeuve.textContent !== nn) this.nomNeuve.textContent = nn;
    this.neuve.hidden = r !== 'ordre' || this.v.sel.length !== 1 || lecture() || dansCorbeille(this.v.sel[0]);
    if (this.el.children[l.length] !== this.neuve) this.el.insertBefore(this.neuve, this.el.children[l.length] ?? null);
    if (r === 'libre') this.enLibre(l); else if (r !== 'ordre') this.enRails(l);
    this.el.querySelector('.rien')?.remove();
    if (!l.length)
      this.el.append(h('p', {
        class: 'rien note'
      }, t(this.v.filtre.actif
        ? 'aucun_resultat'
        : this.v.sel.length === 1 && dansCorbeille(this.v.sel[0]) ? 'liege_vide_simple' : 'liege_vide')));
    this.el.scrollTop = y;
    this.el.scrollLeft = gx;
    if (document.activeElement !== this.taille) this.taille.value = String(p.taille);
    this.rangee.value = String(p.colonnes);
    if (p.rangement === 'etiquette' || p.rangement === 'statut') this.colonne = p.rangement;
    this.choixRange.dire(p.rangement === 'ordre' || p.rangement === 'libre' ? p.rangement : 'colonnes');
    this.choixColonne.dire(this.colonne);
    this.ranRangee.hidden = r !== 'ordre';
    this.ranColonne.hidden = p.rangement === 'ordre' || p.rangement === 'libre';
    for (const [k, i] of this.cases) i.checked = p[k];
    this.gestes.hidden = r !== 'libre' || lecture();
    this.compter(l);
  }
}
