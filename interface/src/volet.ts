// Un volet : un document, une suite de documents, un tableau, un plan ou un média, avec son propre historique.
import * as A from './arbre.ts';
import { dansCorbeille, dire, estRacine, fiches, groupe, lecture, nomDe, noter, S, sessionDe } from './etat.ts';
import { h, type Entree } from './dom.ts';
import { rond } from './fenetre.ts';
import { pic, type Trace } from './icones.ts';
import { Editeur, type Curseur, type Hote } from './editeur.ts';
import { Liege } from './liege.ts';
import { Plan } from './plan.ts';
import { Media } from './media.ts';
import { prefs, type VoletPrefs } from './preferences.ts';
import { t, type Cle } from './textes.ts';
import { Affichage } from './affichage.ts';
import { Relire } from './relire.ts';
import { Lue } from './lue.ts';
import { retablirVersion } from './versions.ts';
import type { Version } from './api.ts';
import type { Bloc } from './schema.ts';
import { Graphe } from './graphe.ts';
import type { Regard } from './dispositions.ts';
export type Vue = 'texte' | 'liege' | 'plan' | 'graphe' | 'media' | 'version';
export type Mode = Exclude<Vue, 'media' | 'version'>;
export interface HoteVolet {
  activer(v: Volet): void;
  lancer(c: string): void;
  entree(c: string): Entree;
  ouvrir(ids: string[], dans?: Volet): Promise<unknown>;
  /** Mène à un document, et y pose le curseur. */
  aller(id: string): Promise<void>;
  /** Le plan prend toute la fenêtre, et la rend. */
  cadrer(): void;
  pousser(s: A.Sens): void;
  redessiner(): void;
  change(): void;
  diviser(v: Volet): void;
  verrouiller(v: Volet): void;
  /** Regard choisi sur un dossier ; `m` le retient. */
  regardDe(id: string, m?: Regard): Regard | undefined;
  menuTexte(v: Volet, x: number, y: number, p?: number): void;
  editeur(cle: string): Omit<Hote, 'cle'>
}
export interface Etape { sel: string[]; mode: Mode; curseur?: Curseur; isole?: string[] }
/** Place du titre et de la marge à côté du texte, en vue continue. */
const MARGE = 214;
export class Volet {
  sel: string[] = [];
  vue: Vue = 'texte';
  passe: Etape[] = [];
  futur: Etape[] = [];
  isole: string[] | null = null;
  /** Garde ce qu'il montre : le classeur, la recherche et les liens s'ouvrent dans l'autre volet. */
  verrou = false;
  ed: Editeur;
  relire: Relire;
  liege: Liege;
  plan: Plan;
  media = new Media();
  private _graphe?: Graphe;
  /** Le plan du livre, construit la première fois qu'on y va. */
  get graphe() { return this._graphe ??= new Graphe(this); }
  /** Version gardée montrée à la place du texte, jusqu'à la prochaine ouverture. */
  lue = new Lue();
  prefs: VoletPrefs;
  private n = 0;
  zone = h('div', { class: 'zone' });
  surface = h('div', { class: 'surface' });
  outils = h('div', { class: 'outils' });
  titre = h('input', {
    type: 'text',
    class: 'titrevolet',
    'aria-label': t('titre_doc'),
    onchange: () => { if (this.sel.length === 1) noter(this.sel[0], { titre: this.titre.value.trim() }); },
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        this.titre.blur();
        this.focus();
      }
    }
  });
  private agir = (c: string) => { this.h.activer(this); this.h.lancer(c); };
  private bout = (c: Cle, i: Trace) => rond(t(c), i, () => this.agir(c));
  private regard = (c: 'v_texte' | 'v_liege' | 'v_plan', i: Trace) => h('button', {
    type: 'button',
    'data-c': c,
    'aria-label': t(c),
    onmousedown: (e: Event) => e.preventDefault(),
    onclick: () => this.agir(c)
  }, pic(i, 16), h('span', {}, t(c === 'v_liege' ? 'v_liege_court' : c)));
  boutons = {
    retour: this.bout('retour', 'gauche'),
    avance: this.bout('avance', 'droite'),
    v_texte: this.regard('v_texte', 'texte'),
    v_liege: this.regard('v_liege', 'liege'),
    v_plan: this.regard('v_plan', 'plan')
  };
  private chemin = h('div', { class: 'chemin' });
  private vuChemin = '';
  couper = rond(t('deux_volets'), 'diviser', () => this.h.diviser(this));
  fermer = rond(t('fermer_volet'), 'fermer', () => this.h.diviser(this), 16);
  private placeOeil = h('span', { class: 'oeil' });
  private bVerrou = h('button', {
    type: 'button',
    class: 'rond',
    'data-c': 'verrouiller',
    onclick: () => this.h.verrouiller(this)
  }, pic('cadenas', 17));
  private bSuivi = rond(t('suivre_fiche'), 'suivi', () => this.agir('suivre_fiche'));
  // Dans la corbeille : dire où l'on est, et ce que l'on peut y faire.
  private bande = h('div', { class: 'bande', hidden: true }); private vuBande = '';
  private border() {
    const s = this.sel,
      c = S.P?.manifeste.racines.corbeille ?? '',
      jete = s.length > 0 && s.every(dansCorbeille),
      tout = jete && s.includes(c),
      n = tout ? A.descendants(A.trouver(S.arbre, c)!).length - 1 : 0,
      off = lecture(), cle = jete ? [tout, n, s.length, off].join() : '';
    if (cle === this.vuBande) return;
    this.vuBande = cle;
    this.bande.hidden = !jete;
    if (!jete) return;
    const geste = (k: Cle, fort = false) => h('button', {
      type: 'button', class: 'bord' + (fort ? ' grave' : ''), 'data-c': k, disabled: off, onclick: () => {
        this.h.activer(this);
        S.choix = new Set(this.sel);
        S.ancre = this.sel[0];
        S.contexte = 'classeur';
        dire('choix');
        this.h.lancer(k);
      }
    }, t(k));
    this.bande.replaceChildren(pic('corbeille', 17), h('span', {}, tout ? n ? t('bande_corbeille', {
      n
    }) : t('bande_vide') : t(s.length > 1 ? 'bande_jetes' : 'bande_jete')), ...(tout ? n ? [
      geste('vider', true)
    ] : [] : [
      geste('restaurer'),
      geste('supprimer_def', true)
    ]));
  }
  tete = h('div', {
    class: 'entete'
  }, h('span', {
    class: 'nav'
  }, this.boutons.retour, this.boutons.avance), this.chemin, this.outils, h('span', {
    class: 'groupe',
    role: 'group'
  }, this.boutons.v_texte, this.boutons.v_liege, this.boutons.v_plan), this.placeOeil, this.bSuivi, this.bVerrou, this.couper, this.fermer);
  el: HTMLElement;
  /** Réglages de la vue et filtre du liège et du plan. */
  affichage = new Affichage(this); get filtre() { return this.affichage; }
  constructor(readonly rang: number, readonly h: HoteVolet) {
    this.prefs = prefs.volets[rang];
    this.chemin.append(this.titre);
    this.el = h_(rang, this.tete, this.bande, this.affichage.puces, this.zone, this.surface);
    this.ed = new Editeur(this.zone, { cle: 'v' + rang, ...h.editeur('v' + rang) });
    this.relire = new Relire(this.ed.vue, this.zone);
    this.placeOeil.append(this.relire.bouton);
    this.tete.after(this.relire.el);
    this.liege = new Liege(this);
    this.plan = new Plan(this);
    this.surface.hidden = true;
    this.el.addEventListener('focusin', () => h.activer(this));
    this.el.addEventListener('pointerdown', () => h.activer(this), true);
    this.zone.addEventListener('focusin', () => { S.contexte = 'texte'; });
    this.zone.addEventListener('contextmenu', e => {
      if ((e.target as Element).matches('input')) return;
      e.preventDefault();
      h.menuTexte(this, e.clientX, e.clientY, this.ed.vue.posAtCoords({ left: e.clientX, top: e.clientY })?.pos);
    });
    this.zone.addEventListener('mousedown', e => {
      if (e.target === this.zone && this.ed.ids.length) {
        e.preventDefault();
        this.ed.vue.focus();
      }
    });
    for (const [c, b] of Object.entries(this.boutons)) {
      const k = h.entree(c).touche;
      b.title = t(c as Cle) + (k ? ` (${k})` : '');
    }
    new ResizeObserver(() => this.mesurer()).observe(this.el);
  }
  /** Libellés, chemin et titres en marge selon la place disponible. */
  mesurer() {
    const l = this.el.clientWidth;
    if (!l) return;
    this.el.classList.toggle('moyen', l < 900);
    this.el.classList.toggle('court', l < 660);
    this.el.classList.toggle('etroit', l < 450);
    this.affichage.ouvrir(false);
    this.zone.classList.toggle('marge', l >= MARGE + prefs.taille * prefs.zoom * prefs.largeur * .92);
  }
  /** Fixé à l'ouverture : deux volets peuvent montrer le même dossier, l'un en fiches, l'autre en texte. */
  mode: Mode = 'texte';
  /** Document auquel s'appliquent en-tête, inspecteur et pied : celui du curseur, ou la fiche choisie. */
  courant(): string {
    if (this.vue === 'texte') return this.ed.courant();
    if (this.vue !== 'media'
      && this.vue !== 'version'
      && S.contexte === 'vue'
      && fiches.has(S.ancre)
      && S.ancre !== this.sel[0]
      && this.ordre().includes(S.ancre))
      return S.ancre;
    return this.sel.length === 1 ? this.sel[0] : '';
  }
  ordre(): string[] {
    return this.vue === 'liege'
      ? this.liege.ids()
      : this.vue === 'plan' ? this.plan.rangs().map(x => x.id) : this.vue === 'graphe' ? this.graphe.ids() : [];
  }
  ici(): Etape {
    return {
      sel: this.sel,
      mode: this.mode,
      curseur: this.vue === 'texte' && this.ed.ids.length ? this.ed.curseur() : undefined,
      isole: this.isole ?? undefined
    };
  }
  async ouvrir(sel: string[], o: {
    curseur?: Curseur;
    mode?: Mode;
    histoire?: boolean;
    isole?: string[]
  } = {}): Promise<boolean> {
    sel = sel.filter(i => fiches.has(i));
    if (!sel.length) return false;
    const mode = o.mode ?? (sel.length === 1 && groupe(sel[0])
      ? this.h.regardDe(sel[0])
      : undefined) ?? this.prefs.mode;
    if (this.sel.length
      && o.histoire !== false
      && (sel.join() !== this.sel.join() || (o.isole ?? []).join() !== (this.isole ?? []).join()
        || (mode === 'graphe') !== (this.mode === 'graphe'))) {
      this.passe.push(this.ici());
      if (this.passe.length > 100) this.passe.shift();
      this.futur.length = 0;
    }
    this.lue.version = null;
    this.mode = mode;
    if (sel.join() !== this.sel.join()) this.affichage.oublier();
    this.sel = sel;
    this.isole = o.isole ?? null;
    return this.montrer(o.curseur);
  }
  /** Lit une version gardée, en lecture seule, à la place du texte du document. */
  async lireVersion(v: Version, c: Bloc[]) {
    await this.ouvrir([v.doc]);
    const revenir = async () => { this.lue.version = null; await this.montrer(); this.focus(); };
    this.lue.poser(v, c, () => void revenir(), () => void retablirVersion(v.doc, v.id).then(async ok => {
      if (ok) await revenir();
    }));
    await this.montrer();
    this.lue.el.scrollTop = 0;
    this.focus();
  }
  private vueVoulue(): Vue {
    const s = this.sel;
    if (this.lue.version) return 'version';
    if (this.mode === 'graphe') return 'graphe';
    if (s.length === 1 && fiches.get(s[0])?.genre === 'media') return 'media';
    return s.length > 1 || groupe(s[0]) ? this.mode : 'texte';
  }
  private ids() { return this.isole?.filter(i => fiches.has(i)) ?? sessionDe(this.sel); }
  async montrer(curseur?: Curseur): Promise<boolean> {
    const n = ++this.n, v = this.vueVoulue();
    this.vue = v;
    this.h.cadrer();
    if (v === 'texte') {
      const ids = this.ids();
      if (!ids.length) {
        this.ed.vider();
      } else if (ids.join() !== this.ed.ids.join() || !this.ed.v) {
        if (!await this.ed.montrer(ids, curseur) || n !== this.n) return false;
      } else if (curseur) this.ed.aller(curseur);
    }
    if (v !== 'media') this.media.fermer();
    this.el.dataset.vue = v;
    this.zone.hidden = v !== 'texte';
    this.surface.hidden = v === 'texte';
    const x = v === 'liege'
      ? this.liege
      : v === 'plan'
        ? this.plan
        : v === 'media' ? this.media : v === 'version' ? this.lue : v === 'graphe' ? this.graphe : null;
    this.surface.replaceChildren(...(x ? [x.el] : []));
    if (x instanceof Liege || x instanceof Plan) this.affichage.montrer(x);
    this.outils.replaceChildren(...(!x || x instanceof Graphe ? [] : x instanceof Liege || x instanceof Plan ? [
      this.affichage.el
    ] : [x.reglages]));
    this.dessiner();
    if (v === 'media') void this.media.montrer(this.sel[0]);
    this.h.change();
    return true;
  }
  /** Suit l'arborescence : documents ajoutés, déplacés, retirés. */
  async suivre() {
    if (!S.P || !this.sel.length) return;
    const reste = this.sel.filter(i => fiches.has(i)), vifs = reste.filter(i => !dansCorbeille(i));
    this.sel = vifs.length && reste.length > 1 ? vifs : reste;
    if (!this.sel.length) {
      let e: Etape | undefined;
      do e = this.passe.pop(); while (e && !e.sel.some(i => fiches.has(i) && !dansCorbeille(i)));
      if (e) await this.ouvrir(e.sel, { histoire: false, mode: e.mode, curseur: e.curseur, isole: e.isole }); else {
        this.sel = [S.P.manifeste.racines.manuscrit];
        this.isole = null;
        await this.montrer();
      }
      return;
    }
    if (this.isole && !this.isole.some(i => fiches.has(i))) this.isole = null;
    if (this.lue.version && this.sel[0] !== this.lue.version.doc) this.lue.version = null;
    if (this.vueVoulue() !== this.vue) { await this.montrer(); return; }
    if (this.vue === 'texte') {
      const ids = this.ids();
      if (ids.length > 1 || this.ed.ids.length > 1) await this.ed.suivre(ids); else if (ids[0] !== this.ed.ids[0])
        await this.montrer();
      this.ed.nommer();
    }
    this.dessiner();
  }
  /** Où l'on est : les deux dossiers les plus proches, chacun ouvre le sien. */
  private situer() {
    const s = this.sel,
      a = s.length === 1 ? A.ancetres(S.arbre, s[0]) : [],
      l = a.length > 1 ? a.filter(i => !estRacine(i)).slice(-2) : a,
      noms = l.map(i => nomDe(i)[0]), cle = l.join() + noms.join('/');
    if (cle === this.vuChemin && this.chemin.childElementCount > 1) return;
    this.vuChemin = cle;
    for (const x of [...this.chemin.children]) if (x !== this.titre) x.remove();
    this.titre.before(...l.flatMap((i, k) => [h('button', {
      type: 'button', title: t('chemin', { n: noms[k] }), 'data-chemin': i, onclick: () => {
        this.h.activer(this);
        void this.h.ouvrir([i], this);
      }
    }, noms[k]), pic('droite', 13)]));
  }
  dessiner() {
    const s = this.sel, un = s.length === 1, deux = prefs.division !== 'non';
    this.situer();
    this.border();
    this.bVerrou.hidden = !deux;
    this.bVerrou.setAttribute('aria-pressed', String(this.verrou));
    this.bVerrou.title = t(this.verrou ? 'verrou_on' : 'verrouiller');
    this.bVerrou.setAttribute('aria-label', t('verrouiller'));
    this.placeOeil.hidden = this.vue !== 'texte';
    this.relire.el.hidden = !this.relire.aspect || this.vue !== 'texte';
    this.bSuivi.hidden = !deux || (this.vue !== 'liege' && this.vue !== 'plan');
    this.bSuivi.setAttribute('aria-pressed', String(this.prefs.suivi));
    if (document.activeElement !== this.titre) {
      this.titre.value = un ? fiches.get(s[0])?.titre ?? '' : '';
      this.titre.placeholder = un ? nomDe(s[0])[0] : s.length ? t('n_documents', { n: s.length }) : '';
    }
    this.titre.disabled = !un || lecture();
    if (this.vue === 'graphe') this.graphe.dessiner();
    if (this.vue === 'liege') this.liege.dessiner(); else if (this.vue === 'plan') this.plan.dessiner();
    if (this.vue === 'liege'
      || this.vue === 'plan') this.affichage.dire(this.ordre().length); else this.affichage.puces.hidden = true;
    this.boutons.retour.disabled = !this.passe.length;
    this.boutons.avance.disabled = !this.futur.length;
    for (const m of ['texte', 'liege', 'plan'] as const)
      this.boutons[`v_${m}`].setAttribute('aria-pressed', String(this.vue === m));
    this.couper.hidden = prefs.division !== 'non';
    this.fermer.hidden = !this.couper.hidden;
  }
  /** Change de regard sur la même matière ; la sélection passe d'une vue à l'autre. */
  async regarder(m: Regard) {
    const s = this.sel,
      cour = this.courant(),
      dedans = this.vue === 'texte' ? cour : S.choix.size && this.ordre().includes(S.ancre) ? S.ancre : '',
      ordre = this.isole?.length === s.length ? this.isole : undefined;
    this.prefs.mode = m; // L'ordre d'une collection survit au changement de vue.
    if (m !== 'texte') {
      let cible = s;
      if (s.length === 1 && !groupe(s[0])) { const p = A.place(S.arbre, s[0])?.parent; if (!p) return; cible = [p]; }
      if (cible.length === 1) this.h.regardDe(cible[0], m);
      const but = cible.length === 1 && dedans && dedans !== cible[0] ? this.monter(dedans, cible[0], m) : dedans;
      await this.ouvrir(cible, { mode: m, ...(cible === s ? { isole: ordre } : {}) });
      if (but && this.ordre().includes(but)) { S.choix = new Set([but]); S.ancre = but; }
      S.contexte = 'vue';
      this.h.redessiner();
      this.focus();
      this.surface.querySelector(`[data-id="${S.ancre}"]`)?.scrollIntoView({ block: 'nearest' });
    }
    else {
      if (s.length === 1 && groupe(s[0])) this.h.regardDe(s[0], m);
      await this.ouvrir(s, { mode: m, isole: ordre });
      if (dedans && this.ed.ids.includes(dedans) && this.ed.courant() !== dedans)
        this.ed.aller({ doc: dedans, pos: 1 });
      this.focus();
    }
  }
  /** Dans le liège, seule compte la fiche de premier niveau qui contient le document. */
  private monter(id: string, haut: string, m: Regard) {
    if (m === 'plan') return id;
    const l = [...A.ancetres(S.arbre, id), id];
    return l[l.indexOf(haut) + 1] ?? '';
  }
  async naviguer(sens: -1 | 1) {
    const [de, vers] = sens < 0 ? [this.passe, this.futur] : [this.futur, this.passe];
    let e: Etape | undefined;
    do e = de.pop(); while (e && !e.sel.some(i => fiches.has(i)));
    if (!e) { this.dessiner(); return; }
    vers.push(this.ici());
    await this.ouvrir(e.sel, { histoire: false, mode: e.mode, curseur: e.curseur, isole: e.isole });
  }
  editerTitre(id: string) {
    if (this.vue === 'graphe') { this.graphe.editerTitre(id); return; }
    const x = this.surface.querySelector<HTMLInputElement>(`[data-id="${id}"] .titre`);
    x?.focus();
    x?.select();
  }
  focus() {
    if (this.vue === 'texte') this.ed.vue.focus(); else if (this.vue === 'graphe') this.graphe.focus(); else (this.vue === 'liege'
      ? this.liege.el
      : this.vue === 'plan' ? this.plan.el : this.vue === 'version' ? this.lue.el : this.media.el).focus();
  }
  taille() { this.media.redimensionner(); }
}
const h_ = (rang: number, ...e: Node[]) => h('div', { class: 'volet', 'data-volet': rang }, ...e);
