// Le plan du livre, dessiné : une case par scène, une flèche de l'une à l'autre. Déplacer une case déplace la scène dans le livre.
import { avis, type Entree, h, menu, volante } from './dom.ts';
import { allerA } from './dialogues.ts';
import { dire, fiches, lecture, modifier, nomDe, quand, S, uuid } from './etat.ts';
import { recevoir, saisir } from './glisser.ts';
import { pic } from './icones.ts';
import { choisirVue, modeDe } from './liege.ts';
import { Recit } from './recit.ts';
import {
  ajouter, aTrouver, changer, commencer, deplacer, distribution, enColonnes, type Gens, nomAttente, nomScene, ordreDe,
  presenter, presenterNeuf, relierScenes, relirePresents, trame, type Vers
} from './scenes.ts';
import { t } from './textes.ts';
import { type Dessin, LARGE, parRangee, type Pose, RANGEE, TITRE, tracer, type Trait } from './tracer.ts';
import {
  delier, type Lien, lienDe, MOT_MAX, nommerColonne, nommerLien, retirerColonne, separer, type Trame
} from './trame.ts';
import type { Volet } from './volet.ts';

const NS = 'http://www.w3.org/2000/svg', VUS = 5, NET = .7, BAS = 92;
const svg = (b: string, a: Record<string, string>, ...e: Node[]) => {
  const x = document.createElementNS(NS, b);
  for (const [k, v] of Object.entries(a)) x.setAttribute(k, v);
  x.append(...e);
  return x;
};
let regle: CanvasRenderingContext2D | null = null;
/** Largeur d'un mot posé sur une flèche. */
const largeurMot = (m: string) => {
  regle ??= document.createElement('canvas').getContext('2d')!;
  regle.font = `italic 13px ${getComputedStyle(document.body).fontFamily}`;
  return Math.min(150, Math.ceil(regle.measureText(m).width) + 12);
};
const pointe = ([x0, y0]: readonly number[], [x, y]: readonly number[]) => {
  const dx = Math.sign(x - x0), dy = Math.sign(y - y0), p = (u: number, v: number) => `${x + u} ${y + v}`;
  return `M${p(dx * 4, dy * 4)}L${p(-dx * 6 - dy * 5, -dy * 6 - dx * 5)}L${p(-dx * 6 + dy * 5, -dy * 6 + dx * 5)}Z`;
};

export class Graphe {
  private monde = h('div', { class: 'gr-monde' });
  private toile = h('div', { class: 'gr-toile' }, this.monde);
  vue = h('div', { class: 'gr-vue', tabIndex: 0, role: 'listbox', 'aria-label': t('plan_livre') }, this.toile);
  private noms = h('div', { class: 'gr-noms' });
  private bNeuve = h('button', {
    type: 'button',
    class: 'bord gr-ajout',
    'data-c': 'colonne',
    title: t('gr_colonne_aide'),
    onclick: () => void this.colonne()
  }, pic('diviser', 16), t('gr_colonne'));
  private modes = h('div', { class: 'groupe gr-modes', role: 'group', 'aria-label': t('plan_livre') },
    ...(['graphe', 'recit'] as const).map(m => h('button', {
      type: 'button', 'data-mode': m, title: t(`gr_${m}_aide`), onclick: () => this.montrer(m)
    }, pic(m === 'graphe' ? 'graphe' : 'texte', 16), h('span', {}, t(`gr_${m}`)))));
  private qui = '';
  private bande = h('div', { class: 'gr-qui', role: 'status', hidden: true });
  private note = h('p', { class: 'gr-note' });
  private bAjout = h('button', {
    type: 'button', class: 'bord gr-ajout', 'data-c': 'ajouter', onclick: () => this.suivante()
  }, pic('plus', 16), t('gr_ajouter'));
  private pct = h('button', { type: 'button', title: t('gr_taille_vraie'), onclick: () => this.zoomer(0) });
  private zoom = h('div', { class: 'gr-zoom' },
    h('button', { type: 'button', 'data-c': 'tout', onclick: () => this.tout() }, t('gr_tout')),
    h('button', { type: 'button', 'aria-label': t('zoom_moins'), onclick: () => this.zoomer(-1) }, pic('moins', 15)),
    this.pct,
    h('button', { type: 'button', 'aria-label': t('zoom_plus'), onclick: () => this.zoomer(1) }, pic('plus', 15)));
  private saisie = h('textarea', {
    class: 'gr-saisie', rows: 2, hidden: true, 'aria-label': t('titre_doc'), placeholder: t('gr_nom_scene'),
    onkeydown: (e: KeyboardEvent) => this.touche(e), onblur: () => this.valider()
  });
  private debut = this.neuf();
  private recit = new Recit({
    gens: (i, a) => this.presence(i, a),
    mot: (de, vers, a) => this.mot(de, vers, a),
    ouvrir: i => void this.v.h.aller(i)
  });
  el = h('div', { class: 'gr-plan' },
    h('div', { class: 'gr-tete' }, this.noms, this.bande),
    h('div', { class: 'gr-corps' }, this.vue, this.recit.el, this.debut, this.modes,
      h('div', { class: 'gr-bas' }, h('div', {}, this.bAjout, this.bNeuve), this.note), this.zoom));
  mode: 'graphe' | 'recit' = 'graphe';
  private z = 1;
  /** Tant que l'auteur n'a pas choisi d'échelle, le livre se met tout seul à la taille de la fenêtre. */
  private ajuste = true;
  private par = 0;
  private cle = '';
  private d: Dessin | null = null;
  private tr: Trame = { colonnes: [], liens: [], presents: {} };
  private gens = new Map<string, Gens[]>();
  private tous: Gens[] = [];
  private vise = -1;
  private outil = h('div', { class: 'gr-outil', hidden: true });

  constructor(readonly v: Volet) {
    this.vue.append(this.outil);
    this.monde.after(this.saisie);
    this.el.addEventListener('focusin', () => { S.contexte = 'vue'; });
    this.vue.addEventListener('keydown', e => { if (e.target === this.vue) this.clavier(e); });
    // Annuler vaut partout dans le plan, même quand la case où l'on était vient de partir ; un champ entamé garde le sien.
    addEventListener('keydown', e => {
      const x = e.target as Element, k = e.key.toLowerCase();
      if (v.vue !== 'graphe' || !S.P || !(e.ctrlKey || e.metaKey) || e.altKey || !['z', 'y'].includes(k)
        || x.closest('dialog,.volante,.menu') || (x.matches('input,textarea') && (x as HTMLInputElement).value)) return;
      e.preventDefault();
      S.contexte = 'vue';
      v.h.lancer(k === 'y' || e.shiftKey ? 'retablir' : 'annuler');
    });
    this.vue.addEventListener('scroll', () => this.placerNoms());
    this.vue.addEventListener('wheel', e => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      this.echelle(this.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX, e.clientY);
    }, { passive: false });
    this.vue.addEventListener('pointerdown', e => this.presser(e));
    this.vue.addEventListener('dblclick', e => {
      const x = e.target as Element, b = x.closest<HTMLElement>('.gr-bloc');
      clearTimeout(this.lent);
      if (x.closest('button,textarea,.gr-fleche,.gr-outil')) return;
      if (b) void v.h.aller(b.dataset.id!); else this.poserLa(this.viser(e.clientX, e.clientY));
    });
    this.vue.addEventListener('contextmenu', e => {
      const b = (e.target as Element).closest<HTMLElement>('.gr-bloc');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      if (!S.choix.has(b.dataset.id!)) this.choisir(b.dataset.id!);
      this.menu(b.dataset.id!, e.clientX, e.clientY);
    });
    this.monde.addEventListener('pointerover', e => {
      const f = (e.target as Element).closest<SVGElement>('.gr-fleche');
      if (f && !document.body.classList.contains('tire')) this.survoler(Number(f.dataset.k));
    });
    this.monde.addEventListener('pointerout', e => {
      if ((e.target as Element).closest('.gr-fleche')) this.quitterFleche();
    });
    this.outil.addEventListener('pointerenter', () => clearTimeout(this.part));
    this.outil.addEventListener('pointerleave', () => this.quitterFleche());
    recevoir({
      el: this.vue, viser: (x, y) => {
        const c = this.viser(x, y, S.choix);
        return c && {
          place: { parent: '', rang: 0 }, el: c.el, classe: c.classe,
          faire: () => void deplacer(this.ids().filter(i => S.choix.has(i)), c.vers)
        };
      }
    });
    new ResizeObserver(() => { if (this.d && this.vue.clientWidth) this.dessiner(); }).observe(this.vue);
    quand('arbre', () => this.relire(700));
  }

  // ——— Ce que l'on voit ———
  ids(): string[] { return S.P ? ordreDe(trame()) : []; }
  focus() {
    if (!this.debut.hidden) this.debut.querySelector('textarea')!.focus();
    else if (this.mode === 'recit') this.recit.focus();
    else this.vue.focus({ preventScroll: true });
  }
  montrer(m: 'graphe' | 'recit') {
    this.mode = m;
    this.dessiner();
    if (m === 'recit') this.recit.montrer(S.ancre); else this.suivre();
    this.focus();
    this.v.h.change();
  }
  /** À l'ouverture : tout le livre, et personne de mis en avant. On sait déjà qui est où, sauf si la lecture du livre se fait attendre. */
  async ouvrir() {
    this.ajuste = true;
    this.par = 0;
    this.qui = '';
    await Promise.race([relirePresents().catch(() => { }), new Promise(r => setTimeout(r, 400))]);
    this.relire(500);
  }
  private attente = 0;
  private relire(ms: number) {
    clearTimeout(this.attente);
    this.attente = window.setTimeout(() => {
      if (S.P && this.v.vue === 'graphe') void relirePresents().then(oui => {
        if (oui && S.P) this.dessiner();
      }, () => { });
    }, ms);
  }
  /** Rang de la scène choisie : si elle part, la suivante prend sa place. */
  private rang = -1;
  dessiner() {
    // Une phrase s'écrit dans le récit : rien d'autre n'a changé.
    if (!S.P || this.recit.tape) return;
    this.tr = trame();
    const { tous, de } = distribution(this.tr), l = ordreDe(this.tr), recit = this.mode === 'recit', off = lecture();
    this.gens = de;
    this.tous = tous;
    if (this.rang >= 0
      && l.length
      && S.contexte === 'vue'
      && !l.includes(S.ancre)
      && S.choix.has(S.ancre)
      && fiches.has(S.ancre)) {
      S.ancre = l[Math.min(this.rang, l.length - 1)];
      S.choix = new Set([S.ancre]);
    }
    this.rang = l.indexOf(S.ancre);
    if (this.qui && !tous.some(g => g.id === this.qui)) this.qui = '';
    this.el.classList.toggle('recit', recit);
    for (const b of this.modes.children)
      b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.mode === this.mode));
    this.bNeuve.hidden = off || recit || !l.length;
    this.bAjout.hidden = off || !l.length;
    const vide = !l.length && !off, dedans = this.vue.contains(document.activeElement);
    this.debut.hidden = !vide;
    this.vue.hidden = vide;
    if (vide && dedans) this.debut.querySelector('textarea')!.focus();
    this.zoom.hidden = !l.length;
    if (recit) { this.recit.dessiner(this.tr, de); this.nommerColonnes(); return; }
    this.composer(l);
    this.peindre();
  }
  /** Ne refait le dessin que si une scène, un nom, une flèche ou la fenêtre a changé. */
  private composer(l: string[]) {
    const haut = (n: number) => TITRE + (n ? 18 + RANGEE * Math.min(n, VUS) : 0), W = this.vue.clientWidth || 1200,
      H = (this.vue.clientHeight || 700) - BAS,
      cases = this.tr.colonnes.map(c => c.scenes.map(id => ({ id, h: haut(this.gens.get(id)!.length) }))),
      liens = this.tr.liens.map(x => ({ de: x.de, vers: x.vers, large: x.mot ? largeurMot(x.mot) + 14 : 0 }));
    if (this.ajuste) this.par = parRangee(cases, W, H, this.par, NET);
    const cle = JSON.stringify([
      cases, this.tr.liens, this.par, lecture(), l.map(i => [
        nomScene(i),
        aTrouver(i),
        this.gens.get(i)!.map(g => g.court)
      ])
    ]);
    if (cle !== this.cle || !this.d) {
      this.cle = cle;
      this.d = tracer({ cases, liens, par: this.par });
      this.batir(l);
    }
    if (this.ajuste) this.z = Math.max(NET, Math.min(1, W / this.d.l, H / this.d.h));
    this.etaler();
  }
  private batir(l: string[]) {
    const d = this.d!, off = lecture();
    this.outil.hidden = true;
    this.vise = -1;
    const traits = d.traits.map((x, k) => svg('g', { class: 'gr-fleche', 'data-k': String(k) },
      svg('path', { class: 'prise', d: x.d }), svg('path', { class: 'trait', d: x.d }),
      svg('path', { class: 'pointe', d: pointe(x.points.at(-2)!, x.points.at(-1)!) })));
    const toile = svg('svg', { width: String(d.l), height: String(d.h), 'aria-hidden': 'true' }, ...traits);
    this.monde.replaceChildren(
      ...d.colonnes.slice(1).map(c => h('i', { class: 'gr-trait', style: `left:${c.trait}px` })),
      toile as unknown as HTMLElement,
      ...d.traits.flatMap((x, k) => {
        const m = lienDe(this.tr, x.de, x.vers)?.mot;
        return m ? [h('button', {
          type: 'button', class: 'gr-mot', tabIndex: -1, 'data-k': k, style: `left:${x.mx}px;top:${x.my}px`, title: m,
          onpointerenter: () => this.survoler(k), onpointerleave: () => this.quitterFleche(),
          onclick: (e: Event) => this.mot(x.de, x.vers, e.currentTarget as HTMLElement)
        }, m)] : [];
      }),
      ...d.colonnes.flatMap((c, k) => this.tr.colonnes[k].scenes.length || off ? [] : [h('button', {
        type: 'button', class: 'gr-place', 'data-colonne': k, tabIndex: -1,
        style: `left:${c.x}px;top:10px;width:${LARGE}px;height:${TITRE}px`, 'aria-label': t('gr_ajouter'),
        title: t('gr_ajouter'), onclick: () => this.poserLa({ vers: { colonne: k } })
      }, pic('plus', 17))]),
      ...l.map(i => this.bloc(i, d.poses.get(i)!, off))
    );
  }
  private bloc(i: string, p: Pose, off: boolean) {
    const g = this.gens.get(i)!, vus = g.length > VUS ? g.slice(0, VUS - 1) : g, reste = g.length - vus.length,
      nom = nomScene(i), chapitre = this.chapitre(i), vide = aTrouver(i);
    return h('div', {
      class: 'gr-bloc' + (vide ? ' a-trouver' : fiches.get(i)!.titre ? '' : ' sans-titre'),
      role: 'option',
      'data-id': i,
      style: `left:${p.x}px;top:${p.y}px;width:${LARGE}px;min-height:${p.h}px`,
      'aria-label': g.length ? t('gr_bloc', { n: nom, l: g.map(x => x.nom).join(', ') }) : nom,
      title: chapitre ? `${nom}\n${chapitre}` : nom
    }, h('div', {
      class: 'gr-titre'
    }, h('span', {}, nom)), g.length ? h('ul', {}, ...vus.map(x => h('li', {}, h('button', {
      type: 'button',
      tabIndex: -1,
      'data-qui': x.id,
      title: t('gr_suivre', { n: x.nom }),
      onclick: () => this.suivreGens(x.id)
    }, h('i'), h('span', {}, x.court)))), reste ? h('li', { class: 'autres' }, h('button', {
      type: 'button', tabIndex: -1, title: g.slice(VUS - 1).map(x => x.nom).join(', '),
      onclick: (e: Event) => this.presence(i, e.currentTarget as HTMLElement)
    }, t('gr_autres', { n: reste }))) : null) : null, off ? null : h('button', {
      type: 'button', class: 'gr-tirer', tabIndex: -1, 'aria-label': t('gr_tirer'), title: t('gr_tirer')
    }), off ? null : h('button', {
      type: 'button', class: 'gr-gens', tabIndex: -1, 'aria-label': t('gr_personnages'), title: t('gr_personnages'),
      onclick: (e: Event) => this.presence(i, e.currentTarget as HTMLElement)
    }, pic('personnage', 13)));
  }
  private chapitre(i: string) {
    const p = this.parent(i);
    return p ? nomDe(p)[0] : '';
  }
  private parent(i: string) {
    let r = '';
    const va = (l: typeof S.arbre, p: string) => {
      for (const n of l) {
        if (n.id === i) r = p;
        va(n.enfants ?? [], n.id);
      }
    };
    va(S.arbre, '');
    return r && r !== S.P!.manifeste.racines.manuscrit ? r : '';
  }
  /** Où est posé le dessin dans la fenêtre : au milieu s'il est plus petit qu'elle. */
  private dx = 0;
  private etaler() {
    const d = this.d!, W = this.vue.clientWidth, H = this.vue.clientHeight, w = d.l * this.z;
    this.dx = Math.max(0, Math.round((W - w) / 2));
    this.toile.style.width = Math.max(W, Math.ceil(w)) + 'px';
    this.toile.style.height = Math.max(H, Math.ceil(d.h * this.z + BAS)) + 'px';
    this.monde.style.transform = `translate(${this.dx}px,0) scale(${this.z})`;
    this.monde.style.setProperty('--z', String(this.z));
    this.monde.style.width = d.l + 'px';
    this.monde.style.height = Math.max(d.h, H / this.z) + 'px';
    this.pct.textContent = Math.round(this.z * 100) + ' %';
    this.nommerColonnes();
    this.poserSaisie();
  }
  /** Ce qui est choisi, survolé ou suivi : des classes, jamais un nouveau dessin. */
  private peindre() {
    const f = this.d && this.vise >= 0 ? this.d.traits[this.vise] : null, qui = this.qui,
      la = (i: string) => !qui || this.gens.get(i)!.some(g => g.id === qui), l = ordreDe(this.tr);
    for (const b of this.monde.querySelectorAll<HTMLElement>('.gr-bloc')) {
      const i = b.dataset.id!, oui = S.choix.has(i);
      b.classList.toggle('choisi', oui);
      b.setAttribute('aria-selected', String(oui));
      b.classList.toggle('loin', f ? i !== f.de && i !== f.vers : !la(i));
      b.classList.toggle('bout', !!f && (i === f.de || i === f.vers));
      for (const x of b.querySelectorAll<HTMLElement>('[data-qui]')) x.classList.toggle('vu', x.dataset.qui === qui);
    }
    for (const x of this.monde.querySelectorAll<HTMLElement | SVGElement>('.gr-fleche,.gr-mot')) {
      const k = Number(x.dataset.k), y = this.d!.traits[k];
      x.classList.toggle('vive', k === this.vise);
      x.classList.toggle('loin', f ? k !== this.vise : !la(y.de) || !la(y.vers));
    }
    const g = this.tous.find(x => x.id === qui), n = qui ? l.filter(la).length : 0;
    this.bande.hidden = !g;
    if (g)
      this.bande.replaceChildren(h('span', {}, h('i', {
        class: 'avant'
      }, t('gr_personnage')), h('b', {}, g.nom)), h('button', {
        type: 'button',
        'aria-label': t('gr_revoir'),
        title: t('gr_revoir'),
        onclick: () => { this.suivreGens(''); this.focus(); }
      }, pic('fermer', 13)), h('span', {}, t('gr_scenes', { n, m: l.length })));
    this.placerBande();
    // La ligne du bas dit d'où part et où mène la flèche survolée : posé près d'elle, ce texte cacherait des scènes.
    this.note.classList.toggle('vive', !!f);
    this.note.textContent = f ? t('gr_lien', {
      a: nomScene(f.de),
      b: nomScene(f.vers)
    }) : lecture() || !l.length ? '' : t(S.choix.size && l.some(i => S.choix.has(i))
      ? 'gr_note_choisie'
      : l.length > 1 ? 'gr_note' : 'gr_note_une');
  }
  suivreGens(i: string) { this.qui = this.qui === i ? '' : i; this.peindre(); }

  // ——— Les colonnes : un nom, écrit par l'auteur ———
  private nommerColonnes() {
    const c = enColonnes(this.tr) && this.mode === 'graphe' ? this.tr.colonnes : [],
      cle = JSON.stringify(c.map(x => [x.id, x.nom]));
    if (this.noms.dataset.cle !== cle) {
      this.noms.dataset.cle = cle;
      this.noms.replaceChildren(...c.map(x => h('div', { 'data-colonne': x.id }, h('button', {
        type: 'button',
        class: 'nom',
        title: t('gr_colonne_nommer'),
        disabled: lecture(),
        onclick: () => this.nommerColonne(x.id)
      }, x.nom || t('gr_colonne')), lecture() ? null : h('button', {
        type: 'button', class: 'oter', 'aria-label': t('gr_colonne_oter'), title: t('gr_colonne_oter'),
        onclick: () => void changer('plan_colonne', p => retirerColonne(p, x.id))
      }, pic('fermer', 12)))));
    }
    this.placerNoms();
  }
  private placerNoms() {
    if (!this.d) return;
    const x0 = this.dx - this.vue.scrollLeft;
    [...this.noms.children].forEach((e, k) => {
      const c = this.d!.colonnes[k], s = this.d!.colonnes[k + 1];
      if (c) Object.assign((e as HTMLElement).style, {
        left: Math.round(x0 + c.x * this.z) + 'px',
        maxWidth: Math.round(((s ? s.x : this.d!.l + 40) - c.x) * this.z - 16) + 'px'
      });
    });
    this.placerBande();
  }
  /** Le personnage suivi se dit dans le premier vide assez large entre les noms de colonnes, en partant de la droite ; serré, sans son mot. */
  private placerBande() {
    if (this.bande.hidden) return;
    const W = this.noms.parentElement!.clientWidth,
      n = [...this.noms.children].map(e => e as HTMLElement).map(e => [
        e.offsetLeft, e.offsetLeft + (e.firstElementChild as HTMLElement).offsetWidth
      ]),
      place = () => {
        const l = this.bande.offsetWidth;
        for (let k = n.length - 1; k >= 0; k--) {
          const fin = k === n.length - 1 ? W - 12 : n[k + 1][0] - 14;
          if (fin - n[k][1] >= l + 6) return W - fin;
        }
        return n.length ? -1 : 12;
      };
    this.bande.classList.remove('serree');
    let droite = place();
    if (droite < 0) { this.bande.classList.add('serree'); droite = place(); }
    this.bande.style.right = Math.max(12, droite) + 'px';
  }
  private nommerColonne(id: string) {
    const b = this.noms.querySelector<HTMLElement>(`[data-colonne="${id}"]`),
      nom = this.tr.colonnes.find(c => c.id === id)?.nom;
    if (!b || nom === undefined || lecture()) return;
    let fait = false;
    const fin = (oui: boolean) => {
      if (fait) return;
      fait = true;
      this.noms.dataset.cle = '';
      const n = i.value.trim();
      if (oui && n && n !== nom) void changer('plan_colonne', p => nommerColonne(p, id, n)).then(() => this.dessiner());
      else this.nommerColonnes();
    }, i = h('input', {
      type: 'text', value: nom, maxLength: 60, 'aria-label': t('gr_colonne_nommer'), onblur: () => fin(true),
      onkeydown: (e: KeyboardEvent) => {
        e.stopPropagation();
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        e.preventDefault();
        fin(e.key === 'Enter');
        this.focus();
      }
    });
    b.replaceChildren(i);
    i.focus();
    i.select();
  }
  /** Commence une colonne à la scène choisie ; sans choix, en ajoute une vide au bout. */
  async colonne() {
    const id = uuid(), l = this.ids(), s = S.choix.size === 1 && l.includes(S.ancre) ? S.ancre : null;
    if (!await changer('plan_colonne', p => separer(p, id, s, nomAttente))) return;
    this.dessiner();
    this.nommerColonne(id);
  }

  // ——— Une flèche : la suivre, la nommer, glisser une scène entre ses deux bouts ———
  private part = 0;
  private quitterFleche() {
    clearTimeout(this.part);
    // Le panneau de la flèche est ouvert : elle reste en vue tant qu'on s'occupe d'elle.
    this.part = window.setTimeout(() => {
      if (document.querySelector('.volante.gr-lien')) this.quitterFleche(); else this.survoler(-1);
    }, 160);
  }
  private survoler(k: number) {
    clearTimeout(this.part);
    if (k === this.vise || !this.d || (k >= 0 && document.querySelector('.volante'))) return;
    this.vise = k;
    const x: Trait | undefined = this.d.traits[k];
    this.outil.hidden = !x;
    if (x) {
      const l = lienDe(this.tr, x.de, x.vers), b = h('button', {
        type: 'button',
        tabIndex: -1,
        class: 'gr-entre',
        'aria-label': t('gr_entre'),
        title: t('gr_entre'),
        hidden: lecture(),
        onclick: () => this.poserLa({ vers: { apres: x.de } }, { de: x.de, a: x.vers })
      }, pic('plus', 14));
      this.outil.classList.toggle('dessous', !!l?.mot);
      this.outil.replaceChildren(b);
      this.outil.style.left = this.dx + x.mx * this.z + 'px';
      this.outil.style.top = x.my * this.z + 'px';
    }
    this.peindre();
  }
  /** Le mot d'une flèche. « Donc » et « mais » sont proposés, rien n'est jamais déduit. */
  private mot(de: string, vers: string, ancre: HTMLElement) {
    const l = lienDe(this.tr, de, vers);
    if (!l || lecture()) return;
    const i = h('input', {
      type: 'text',
      value: l.mot ?? '',
      maxLength: MOT_MAX,
      placeholder: t('gr_mot'),
      'aria-label': t('gr_mot'),
      autofocus: true,
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); dit(i.value); } }
    }), fin = volante(ancre, t('gr_lien', { a: nomScene(de), b: nomScene(vers) }), 'gr-lien', [
      h('p', {}, t('gr_lien', { a: nomScene(de), b: nomScene(vers) })),
      h('div', { class: 'gr-dire' }, i, ...(['gr_donc', 'gr_mais'] as const).map(c => h('button', {
        type: 'button', class: 'bord', onclick: () => dit(t(c))
      }, t(c)))),
      h('button', {
        type: 'button', class: 'ligne', 'data-c': 'delier',
        onclick: () => { fin(); void changer('plan_lien', p => delier(p, de, vers)); this.focus(); }
      }, pic('corbeille', 16), h('span', {}, t('gr_delier')))
    ]), dit = (m: string) => {
      fin();
      this.focus();
      void changer('plan_lien', p => nommerLien(p, de, vers, m));
    };
    i.select();
  }

  // ——— Qui est là ———
  private presence(i: string, ancre: HTMLElement) {
    const off = lecture(), z = h('div', { class: 'gr-liste' }), peindre = () => {
      const la = new Set((distribution(trame()).de.get(i) ?? []).map(g => g.id));
      z.replaceChildren(...distribution(trame()).tous.map(g => h('label', { class: 'ligne' }, h('input', {
        type: 'checkbox', checked: la.has(g.id), disabled: off, 'data-qui': g.id,
        onchange: (e: Event) => void presenter(i, g.id, (e.target as HTMLInputElement).checked)
      }), h('span', {}, g.nom))));
    }, neuf = h('input', {
      type: 'text', maxLength: 60, placeholder: t('gr_personnage_neuf'), 'aria-label': t('gr_personnage_neuf'),
      onkeydown: (e: KeyboardEvent) => {
        const n = neuf.value.trim();
        if (e.key !== 'Enter' || !n) return;
        e.preventDefault();
        neuf.value = '';
        const deja = this.tous.find(g => [
          g.nom,
          g.court
        ].some(x => x.toLocaleLowerCase('fr') === n.toLocaleLowerCase('fr')));
        void (deja ? presenter(i, deja.id, true) : presenterNeuf(i, n)).then(() => {
          peindre();
          neuf.scrollIntoView();
        });
      }
    });
    peindre();
    volante(ancre, t('gr_presents', { n: nomScene(i) }), 'gr-presents', [
      h('p', {}, t('gr_presents', { n: nomScene(i) })), z, off ? null : neuf
    ]);
    if (!this.tous.length) neuf.focus();
  }

  // ——— Ajouter, nommer ———
  /** Crée une scène, reliée ou non, et attend son nom. */
  private poserLa(c: { vers: Vers } | null, lie: {
    de?: string;
    a?: string;
    seule?: boolean
  } = {}, titrer?: { id: string; titre: string }) {
    if (lecture()) return;
    const id = uuid();
    this.attendre(id);
    void ajouter({ id, ...c?.vers, ...lie, titrer }).then(e => {
      if (!e) { this.rendre(); return; }
      if (this.mode === 'recit') { this.dessiner(); this.recit.montrer(id, true); return; }
      this.choisir(id);
    });
  }
  /** La scène d'après : reliée à celle qui est choisie, ou à la dernière. */
  suivante() {
    const l = this.ids(),
      i = this.mode === 'recit' ? this.recit.courante() : l.includes(S.ancre) && S.choix.has(S.ancre) ? S.ancre : '',
      de = i || l.at(-1);
    this.poserLa(de ? { vers: { apres: de } } : null, i ? { de } : {});
  }
  private nommee = '';
  private attendre(id: string) {
    if (this.mode === 'recit') return;
    this.nommee = id;
    this.saisie.value = '';
    this.saisie.hidden = false;
    this.poserSaisie();
    this.saisie.focus({ preventScroll: true });
  }
  editerTitre(id: string) {
    if (lecture() || !fiches.has(id)) return;
    if (this.mode === 'recit') { this.recit.montrer(id, true); return; }
    this.valider();
    this.attendre(id);
    this.saisie.value = fiches.get(id)!.titre;
    this.saisie.select();
  }
  private poserSaisie() {
    const p = this.d?.poses.get(this.nommee);
    // La case n'existe pas encore : la frappe est déjà reçue, elle se posera dessus.
    this.saisie.classList.toggle('attend', !p);
    if (p) Object.assign(this.saisie.style, {
      left: this.dx + p.x * this.z + 'px', top: p.y * this.z + 'px', width: LARGE + 'px', height: TITRE + 'px',
      transform: `scale(${this.z})`
    });
  }
  private rendre() { this.nommee = ''; this.saisie.hidden = true; }
  private valider() {
    const id = this.nommee, titre = this.saisie.value.replace(/\s+/g, ' ').trim();
    if (!id) return;
    this.rendre();
    void modifier([id], f => ({ titre: titre || f.titre }), 'renommer', f => !!titre && f.titre !== titre);
  }
  private touche(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); this.valider(); this.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); this.rendre(); this.focus(); }
    else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const id = this.nommee, titre = this.saisie.value.replace(/\s+/g, ' ').trim();
      // Le nom et la scène suivante partent ensemble : ce qui se tape ensuite va déjà dans la nouvelle.
      this.poserLa({ vers: { apres: id } }, { de: id }, titre ? { id, titre } : undefined);
    }
  }
  /** Rien d'écrit encore : le début, la fin, et une flèche entre les deux. */
  private neuf() {
    const champ = (c: 'gr_debut' | 'gr_fin') => h('textarea', {
      rows: 2, placeholder: t(`${c}_aide`), 'aria-label': t(c), 'data-c': c, onkeydown: (e: KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (c === 'gr_debut') b.focus(); else void va();
      }
    }), a = champ('gr_debut'), b = champ('gr_fin'), va = async () => {
      const [x, y] = [a, b].map(c => c.value.replace(/\s+/g, ' ').trim());
      if (!x && !y) { a.focus(); return; }
      a.value = b.value = '';
      if (await commencer(x, y)) this.focus();
    };
    return h('div', { class: 'gr-debut', hidden: true }, h('div', {}, h('label', {}, h('span', {}, t('gr_debut')), a),
      h('i', { 'aria-hidden': 'true' }), h('label', {}, h('span', {}, t('gr_fin')), b)),
      h('button', {
        type: 'button',
        class: 'fort',
        'data-c': 'commencer',
        onclick: () => void va()
      }, t('gr_commencer')),
      h('p', {}, t('gr_commencer_aide')));
  }

  async chercher() {
    const i = await allerA(this.ids(), 'gr_chercher', 'gr_montrer');
    if (!i) return;
    if (this.mode === 'recit') this.recit.montrer(i, true); else { this.choisir(i); this.focus(); }
  }

  // ——— Choisir, déplacer, relier ———
  private choisir(id: string) { choisirVue(id, 'seul', this.ids()); this.suivre(); }
  /** Fait défiler jusqu'à la scène choisie. */
  suivre() {
    const p = this.d?.poses.get(S.ancre), z = this.z, v = this.vue;
    if (!p) return;
    const x = this.dx + p.x * z, y = p.y * z, w = LARGE * z, k = p.h * z;
    if (x < v.scrollLeft + 12) v.scrollLeft = x - 40;
    else if (x + w > v.scrollLeft + v.clientWidth - 12) v.scrollLeft = x + w - v.clientWidth + 40;
    if (y < v.scrollTop + 6) v.scrollTop = y - 20;
    else if (y + k > v.scrollTop + v.clientHeight - BAS) v.scrollTop = y + k - v.clientHeight + BAS + 16;
  }
  private lent = 0;
  private presser(e: PointerEvent) {
    const x = e.target as Element, b = x.closest<HTMLElement>('.gr-bloc'), f = x.closest<SVGElement>('.gr-fleche');
    clearTimeout(this.lent);
    if (e.button || x.closest('textarea,.gr-outil,.gr-mot,.gr-place')) return;
    if (x.closest('.gr-tirer')) { this.tirer(e, b!.dataset.id!); return; }
    if (b) {
      if (x.closest('.gr-gens,.autres')) return;
      const id = b.dataset.id!, m = modeDe(e), nom = x.closest<HTMLElement>('[data-qui]'),
        seul = S.choix.size === 1 && S.choix.has(id) && document.activeElement === this.vue;
      e.preventDefault();
      this.focus();
      if (nom) return;
      if (m !== 'seul' || !S.choix.has(id)) choisirVue(id, m, this.ids()); else S.ancre = id;
      if (m === 'seul') saisir(e, () => {
        choisirVue(id, 'seul', this.ids());
        // Un clic de plus sur le nom d'une scène déjà choisie le modifie ; un double clic ouvre la scène.
        if ((seul || aTrouver(id)) && x.closest('.gr-titre'))
          this.lent = window.setTimeout(() => this.editerTitre(id), aTrouver(id) ? 0 : 330);
      });
      return;
    }
    e.preventDefault();
    this.focus();
    if (f) {
      const k = this.d!.traits[Number(f.dataset.k)];
      addEventListener('pointerup', () => {
        this.survoler(Number(f.dataset.k));
        this.mot(k.de, k.vers, this.outil);
      }, { once: true });
      return;
    }
    this.parcourir(e);
  }
  /** Dans le vide : tirer fait défiler, cliquer fait tout revoir. */
  private parcourir(e: PointerEvent) {
    const v = this.vue, x = v.scrollLeft + e.clientX, y = v.scrollTop + e.clientY;
    let bouge = false;
    const va = (m: PointerEvent) => {
      if (!bouge && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 4) return;
      bouge = true;
      v.classList.add('saisie');
      v.scrollTo(x - m.clientX, y - m.clientY);
    }, fin = () => {
      removeEventListener('pointermove', va);
      removeEventListener('pointerup', fin);
      removeEventListener('pointercancel', fin);
      v.classList.remove('saisie');
      if (!bouge) this.renoncer();
    };
    addEventListener('pointermove', va);
    addEventListener('pointerup', fin);
    addEventListener('pointercancel', fin);
  }
  /** Échap, ou un clic dans le vide : d'abord tout revoir, ensuite ne rien choisir. */
  private renoncer(): boolean {
    if (this.qui) { this.suivreGens(''); return true; }
    if (!S.choix.size) return false;
    S.choix = new Set();
    S.ancre = '';
    dire('choix');
    return true;
  }
  /** Tirer du bord d'une case : vers une autre, une flèche ; dans le vide, une scène neuve au bout ; sans bouger, la scène d'après. */
  private tirer(e: PointerEvent, de: string) {
    e.preventDefault();
    this.focus();
    const p = this.d!.poses.get(de)!, x0 = p.x + LARGE, y0 = p.y + TITRE / 2, l = svg('path', { class: 'gr-fil' }),
      s = this.monde.querySelector('svg')!;
    let vers: HTMLElement | null = null,
      bouge = false, marque: HTMLElement | null = null, c: ReturnType<Graphe['viser']> = null;
    const net = () => {
      vers?.classList.remove('cible');
      marque?.classList.remove('avant', 'apres', 'dans');
      vers = marque = null;
    };
    const va = (m: PointerEvent) => {
      if (!bouge && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return;
      if (!bouge) { bouge = true; s.append(l); document.body.classList.add('tire'); }
      const [x, y] = this.point(m.clientX, m.clientY), d = Math.max(30, Math.abs(x - x0) / 2);
      l.setAttribute('d', `M${x0} ${y0}C${x0 + d} ${y0} ${x - d} ${y} ${x} ${y}`);
      net();
      const b = document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>('.gr-bloc') ?? null;
      c = null;
      if (b && b.dataset.id !== de) { vers = b; b.classList.add('cible'); }
      else if (!b && this.vue.contains(document.elementFromPoint(m.clientX, m.clientY))) {
        c = this.viser(m.clientX, m.clientY);
        if (c) { marque = c.el; marque.classList.add(c.classe); }
      }
    }, fin = (annule: boolean) => {
      removeEventListener('pointermove', va);
      removeEventListener('pointerup', leve);
      removeEventListener('pointercancel', perdu);
      removeEventListener('keydown', echap, true);
      document.body.classList.remove('tire');
      l.remove();
      const b = vers?.dataset.id, ici = c;
      net();
      if (annule) return;
      if (!bouge) { this.choisir(de); this.suivante(); }
      else if (b) void this.relier(de, b);
      else if (ici) {
        const suit = ici.vers.apres === de
          || (!!ici.vers.avant && this.ids()[this.ids().indexOf(de) + 1] === ici.vers.avant);
        this.poserLa(ici, { de, seule: !suit });
      }
    }, leve = () => fin(false), perdu = () => fin(true), echap = (k: KeyboardEvent) => {
      if (k.key === 'Escape') { k.stopPropagation(); k.preventDefault(); fin(true); }
    };
    addEventListener('pointermove', va);
    addEventListener('pointerup', leve);
    addEventListener('pointercancel', perdu);
    addEventListener('keydown', echap, true);
  }
  private async relier(de: string, vers: string) {
    if (lienDe(this.tr, de, vers)) { avis(t('gr_deja'), 2500); return; }
    await relierScenes(de, vers);
  }
  /** Un point de la fenêtre, dans le dessin. */
  private point(x: number, y: number): [number, number] {
    const b = this.toile.getBoundingClientRect();
    return [(x - b.left - this.dx) / this.z, (y - b.top) / this.z];
  }
  /** La place la plus proche : avant ou après une case, ou dans une colonne vide. */
  private viser(cx: number, cy: number, sauf = new Set<string>()): {
    vers: Vers;
    el: HTMLElement;
    classe: 'avant' | 'apres' | 'dans'
  } | null {
    const d = this.d;
    if (!d) return null;
    const [x, y] = this.point(cx, cy), K = this.tr.colonnes.length;
    let k = 0;
    while (k < K - 1 && x > (d.colonnes[k].x + d.colonnes[k].l + d.colonnes[k + 1].x) / 2) k++;
    const l = this.tr.colonnes[k]?.scenes ?? [],
      el = (i: string) => this.monde.querySelector<HTMLElement>(`[data-id="${i}"]`)!;
    if (!l.length) {
      const p = this.monde.querySelector<HTMLElement>(`.gr-place[data-colonne="${k}"]`);
      return p && { vers: { colonne: k }, el: p, classe: 'dans' };
    }
    const loin = (p: Pose) => {
      const dy = y < p.y ? p.y - y : y > p.y + p.h ? y - p.y - p.h : 0;
      return dy * 40 + Math.abs(x - p.x - LARGE / 2);
    }, i = l.reduce((a, b) => loin(d.poses.get(b)!) < loin(d.poses.get(a)!) ? b : a), p = d.poses.get(i)!,
      pile = this.par === 1, dernier = i === l.at(-1), apres = pile
        ? y > p.y + p.h / 2
        : x > p.x + LARGE / 2 || (dernier && y > p.y + p.h);
    if (sauf.has(i)) return null;
    return {
      vers: apres ? { apres: i, colonne: k } : { avant: i, colonne: k },
      el: el(i),
      classe: apres ? 'apres' : 'avant'
    };
  }

  // ——— Clavier et menu : tout ce que fait la souris ———
  private clavier(e: KeyboardEvent) {
    const l = this.ids(),
      i = l.indexOf(S.ancre), k = e.key, cmd = e.ctrlKey || e.metaKey, un = i >= 0 && S.choix.has(S.ancre);
    let ok = true;
    const col = (x: string) => this.tr.colonnes.findIndex(c => c.scenes.includes(x)), va = (x?: string) => {
      if (x) { choisirVue(x, e.shiftKey ? 'plage' : 'seul', l); this.suivre(); }
    };
    if (cmd && k === 'ArrowRight' && un && !lecture()) {
      const s = l[i + 1], c = col(S.ancre);
      if (s) void deplacer([S.ancre], col(s) === c ? { apres: s } : { avant: s });
      else if (c < this.tr.colonnes.length - 1) void deplacer([S.ancre], { colonne: c + 1 });
    } else if (cmd && k === 'ArrowLeft' && un && !lecture()) {
      const s = l[i - 1], c = col(S.ancre);
      if (s) void deplacer([S.ancre], col(s) === c ? { avant: s } : { apres: s });
      else if (c > 0) void deplacer([S.ancre], { colonne: c - 1 });
    } else if (cmd && k.toLowerCase() === 'a') { S.choix = new Set(l); S.ancre ||= l[0] ?? ''; dire('choix'); }
    else if (cmd || e.altKey) ok = false;
    else if (k === 'ArrowRight') va(l[i < 0 ? 0 : Math.min(l.length - 1, i + 1)]);
    else if (k === 'ArrowLeft') va(l[Math.max(0, i - 1)]);
    else if (k === 'ArrowDown' || k === 'ArrowUp') va(un ? this.autreRang(k === 'ArrowDown' ? 1 : -1) : l[0]);
    else if (k === 'Home') va(l[0]);
    else if (k === 'End') va(l.at(-1));
    else if (k === 'Tab' && !e.shiftKey && un && !lecture()) this.suivante();
    else if (k === 'Enter' && un) void this.v.h.aller(S.ancre);
    else if (k === 'F2' && un) this.editerTitre(S.ancre);
    else if (k === 'Delete' && un) this.v.h.lancer('jeter');
    else if (k === 'Escape') ok = this.renoncer();
    else ok = false;
    if (ok) { e.preventDefault(); e.stopPropagation(); }
  }
  private autreRang(sens: number) {
    const d = this.d, p = d?.poses.get(S.ancre);
    if (!d || !p) return;
    const l = [...d.poses].filter(([, q]) => q.colonne === p.colonne && (q.rang - p.rang) * sens > 0);
    return l.sort(([, a], [, b]) => Math.abs(a.rang - p.rang) - Math.abs(b.rang - p.rang)
      || Math.abs(a.g - p.g) - Math.abs(b.g - p.g))[0]?.[0];
  }
  private menu(id: string, x: number, y: number) {
    const un = S.choix.size < 2,
      off = lecture() || !un, bloc = () => this.monde.querySelector<HTMLElement>(`[data-id="${id}"]`)!,
      l = this.tr.liens.filter(x => x.de === id || x.vers === id),
      premiere = this.tr.colonnes.some(c => c.scenes[0] === id),
      dit = (x: Lien): Entree => ({
        nom: t('gr_lien', { a: nomScene(x.de), b: nomScene(x.vers) }),
        ou: x.mot,
        faire: () => this.mot(x.de, x.vers, bloc())
      });
    menu(x, y, [
      { nom: t('ouvrir'), touche: 'Entrée', dessin: pic('ouvrir', 16), off: !un, faire: () => void this.v.h.aller(id) },
      { nom: t('renommer'), touche: 'F2', dessin: pic('ecrire', 16), off, faire: () => this.editerTitre(id) },
      { nom: t('gr_personnages'), dessin: pic('personnage', 16), off: !un, faire: () => this.presence(id, bloc()) },
      '-',
      {
        nom: t('gr_ajouter_apres'), touche: 'Tab', dessin: pic('plus', 16), off, faire: () => {
          this.choisir(id);
          this.suivante();
        }
      },
      {
        nom: t('gr_relier_a'), dessin: pic('graphe', 16), off: off || this.ids().length < 2, faire: async () => {
          const v = await allerA(this.ids().filter(i => i !== id), 'gr_relier_a', 'gr_relier');
          if (v) await this.relier(id, v);
        }
      },
      ...(l.length ? [
        { nom: t('gr_fleches'), dessin: pic('lien', 16), off, faire() { }, sous: () => l.map(dit) }
      ] : []),
      {
        nom: t('gr_colonne_ici'), dessin: pic('diviser', 16), off: off || premiere, faire: () => {
          this.choisir(id);
          void this.colonne();
        }
      },
      '-',
      {
        nom: t('jeter'),
        touche: 'Suppr',
        dessin: pic('corbeille', 16),
        off: lecture(),
        faire: () => this.v.h.lancer('jeter')
      }
    ]);
  }

  // ——— Échelle ———
  /** Le point visé reste sous la souris. */
  private echelle(z: number, cx?: number, cy?: number) {
    const v = this.vue, b = v.getBoundingClientRect(), x = cx ?? b.left + b.width / 2, y = cy ?? b.top + b.height / 2,
      [px, py] = this.point(x, y);
    this.ajuste = false;
    this.z = Math.min(2, Math.max(.2, z));
    this.etaler();
    v.scrollLeft = this.dx + px * this.z - (x - b.left);
    v.scrollTop = py * this.z - (y - b.top);
    this.placerNoms();
  }
  zoomer(s: number) { this.echelle(s ? Math.round((this.z + s * .1) * 10) / 10 : 1); }
  /** Tout le livre, si petit soit-il. */
  tout() {
    this.ajuste = true;
    this.dessiner();
    this.z = Math.max(.12, Math.min(1, this.vue.clientWidth / this.d!.l, (this.vue.clientHeight - BAS) / this.d!.h));
    this.ajuste = false;
    this.etaler();
    this.vue.scrollTo(0, 0);
    this.focus();
  }
}
