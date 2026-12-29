import { patience, retenu } from './attente.ts';
import { Balayage } from './balayage.ts';
import { EditorState, TextSelection, type Command, type Transaction, type Plugin } from 'prosemirror-state';
import { EditorView, type NodeView } from 'prosemirror-view';
import { closeHistory, history, redo, redoDepth, undo, undoDepth } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import {
  baseKeymap, chainCommands, createParagraphNear, exitCode, liftEmptyBlock, toggleMark
} from 'prosemirror-commands';
import { Fragment, Slice, type Node } from 'prosemirror-model';
import {
  cliquerCommentaire, direPerdus, fermerCommentaire, perdus, renommerCommentaires,
  suivreCommentaire
} from './commentaires.ts';
import {
  aCheval, crochets, muettes, correcteur, deplacerParas, effacerParts, frontiere, garde, invisibles,
  mettreStyle, pale, plusieurs, toutSelectionner, typographie
} from './greffons.ts';
import { soignes, baseDe, compteDe, idsSections, schema, section, texteDe, type Bloc, type Teinte } from './schema.ts';
import type { Compte } from './compte.ts';
import { relire } from './relire.ts';
import { chercheur } from './occurrences.ts';
import { completer } from './completer.ts';
import { ecoute } from './ecouter.ts';
import { teindre } from './passe.ts';
import type { Regles } from './typo.ts';
import { accorder, menage, placeDe, propager, sectionDe, toucher, vivants, type Vivant } from './etats.ts';
import { insererNote, VueNote } from './notes.ts';
import {
  ancres, deposer, fichiersImages, imageChoisie, ranger, sousImage, toucheSurImage, versLegende, VueImage,
  type Illustration
} from './illustrations.ts';
import { amener, avis, h as el, type Rendable } from './dom.ts';
import { t } from './textes.ts';
export interface Hote {
  cle: string;
  regles(): Regles;
  abrev(): [string, string][];
  ortho(): boolean;
  invisibles(): boolean;
  pale(): boolean;
  machine(): boolean;
  lecture(): boolean;
  occupe(): boolean;
  verifier(m: string[]): Promise<string[]>;
  /** Rien quand un document demandé vient de quitter le projet : l'affichage suivra l'arborescence. */
  charger(ids: string[]): Promise<Map<string, Bloc[]> | null>;
  sale(id: string): boolean;
  change(id: string): void;
  ecrit(mots: number, parts: [string, number][]): void;
  bouge(): void;
  titre(id: string): Entete;
  titrer(id: string, titre: string): void;
  viser(titre: string): string | null;
  /** Noms à proposer pendant la frappe. */
  noms(): string[];
  /** Ce document contenait quelque chose que le schéma ne connaît pas. */
  soigne(id: string): void;
  /** Passe de révision qui colore la frappe. */
  passe(): string | null;
  annulerAvant(v: Vivant | null, prof: number, sens: 'annuler' | 'retablir'): boolean
}
/** En-tête d'un document dans la vue continue : titre, nom de repli, couleur d'étiquette, statut. */
export interface Entete { titre: string; repli: string; couleur: string; statut: string }
export interface Curseur { doc: string; pos: number }
/** Greffons qui vont et viennent selon l'affichage. */
const OPTIONS = { invisibles, pale } as const;
const M = schema.marks;
type NomMarque = Exclude<keyof typeof M, 'lien' | 'langue' | 'commentaire' | 'surligne' | 'caractere' | 'revision'>;
/** Après un titre ou un intertitre, on revient au corps ; dans du code, Entrée va à la ligne. */
const entree: Command = (s, dis) => {
  const { $from, empty } = s.selection as TextSelection;
  const st = baseDe($from.parent.attrs.style);
  if (aCheval(s)) { dis?.(effacerParts(s)); return true; }
  // Après une légende, le texte reprend sous l'image.
  if ($from.parent.type === schema.nodes.image) {
    const p = $from.after(), tr = s.tr.insert(p, schema.nodes.paragraphe.create());
    dis?.(tr.setSelection(TextSelection.create(tr.doc, p + 1)).scrollIntoView());
    return true;
  }
  if (!empty || $from.parent.type !== schema.nodes.paragraphe) return false;
  if (st === 'code') {
    dis?.(s.tr.replaceSelectionWith(schema.nodes.saut_ligne.create()).scrollIntoView());
    return true;
  }
  if (!['titre', 'soustitre', 'centre'].includes(st) || $from.parentOffset < $from.parent.content.size) return false;
  dis?.(s.tr.split($from.pos, 1, [{ type: schema.nodes.paragraphe, attrs: { style: 'corps' } }]).scrollIntoView());
  return true;
};
const separateur: Command = (s, dis) => {
  const { $to } = s.selection;
  if ($to.depth < 1) return false;
  const p = $to.depth < 2 ? $to.pos : $to.after(2), apres = s.doc.resolve(p).nodeAfter;
  const tr = s.tr.insert(p, apres ? [
    schema.nodes.separateur.create()
  ] : [schema.nodes.separateur.create(), schema.nodes.paragraphe.create()]);
  dis?.(tr.setSelection(TextSelection.near(tr.doc.resolve(p + 1))).scrollIntoView());
  return true;
};
/** Place demandée dans un document, sans jamais déborder sur le voisin. */
function placer(doc: Node, c: Curseur): TextSelection | null {
  const p = placeDe(doc, c.doc);
  if (!p) return null;
  const fin = p.pos + p.node.nodeSize - 1,
    x = Math.min(fin, p.pos + Math.max(1, c.pos)), s = TextSelection.near(doc.resolve(x));
  return (x === fin || s.from < p.pos || s.from > fin ? TextSelection.near(doc.resolve(fin), -1) : s) as TextSelection;
}
/** Un document dans la vue continue : son titre, modifiable, puis son texte. */
class VueSection implements NodeView {
  titre = el('input', {
    type: 'text',
    onchange: () => this.h.titrer(this.node.attrs.id, this.titre.value.trim()),
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        this.titre.blur();
        const p = this.pos();
        if (p != null) {
          this.vue.dispatch(this.vue.state.tr.setSelection(TextSelection.near(this.vue.state.doc.resolve(p + 1))));
          this.vue.focus();
        }
      }
    }
  });
  private nom = el('span', { class: 'nom', 'aria-hidden': 'true' });
  private point = el('i', { class: 'puce' });
  private statut = el('small');
  private vu = '';
  tete = el('header', {
    contentEditable: 'false'
  }, el('div', { class: 'tt' }, this.nom, this.titre), this.point, this.statut);
  contentDOM = el('div');
  dom: HTMLElement;
  constructor(
    public node: Node,
    readonly vue: EditorView,
    readonly pos: () => number | undefined,
    readonly h: Hote,
    readonly toutes: Map<string, VueSection>
  ) {
    this.dom = el('section', { 'data-id': node.attrs.id }, this.tete, this.contentDOM);
    toutes.set(node.attrs.id, this);
    this.nommer();
  }
  nommer() {
    if (document.activeElement === this.titre) return;
    const e = this.h.titre(this.node.attrs.id), k = JSON.stringify(e);
    if (k === this.vu && this.titre.value === e.titre) return;
    this.vu = k;
    this.titre.value = e.titre;
    this.titre.placeholder = e.repli;
    this.titre.setAttribute('aria-label', e.titre || e.repli);
    this.nom.textContent = e.titre || e.repli;
    this.point.hidden = !e.couleur;
    this.point.style.background = e.couleur;
    this.statut.textContent = e.statut;
  }
  update(n: Node) {
    if (n.type !== this.node.type || n.attrs.id !== this.node.attrs.id) return false;
    this.node = n;
    return true;
  }
  stopEvent(e: Event) { return this.tete.contains(e.target as HTMLElement); }
  ignoreMutation(m: { target: globalThis.Node; type: string }) {
    return this.tete.contains(m.target) || (m.type === 'attributes' && m.target === this.dom);
  }
  destroy() { if (this.toutes.get(this.node.attrs.id) === this) this.toutes.delete(this.node.attrs.id); }
}
export class Editeur {
  vue: EditorView;
  v: Vivant | null = null;
  ids: string[] = [];
  frappe: ((tr: Transaction) => void) | null = null;
  sections = new Map<string, VueSection>();
  private demande = 0;
  balayage: Balayage;
  constructor(readonly zone: HTMLElement, readonly h: Hote) {
    this.balayage = new Balayage(zone, () => this.vue);
    this.vue = new EditorView(zone, {
      state: this.vide(),
      editable: () => this.ids.length > 0 && !h.lecture(),
      attributes: { spellcheck: 'false', lang: 'fr', 'aria-multiline': 'true', role: 'textbox' },
      nodeViews: {
        section: (n, v, p) => new VueSection(n, v, p, h, this.sections),
        note: (n, v, p) => new VueNote(n, v, p, () => [
          patience(),
          muettes,
          typographie(() => h.regles(), () => h.abrev()),
          correcteur(m => h.verifier(m), () => h.ortho(), () => { })
        ]),
        image: (n, v, p) => new VueImage(n, v, p, () => h.lecture())
      },
      handleDOMEvents: { mousedown: (_v, e) => { this.balayage.debuter(e); return false; } },
      handleScrollToSelection: () => this.balayage.tenu,
      handleKeyDown: (v, e) => !retenu() && toucheSurImage(v, e),
      handleDrop: (v, e) => this.recevoir(v, e),
      transformPasted: s => renommerCommentaires(aplanir(s)),
      handleClick: (v, _p, e) => {
        if (e.button === 0 && !e.ctrlKey && !e.shiftKey) cliquerCommentaire(v);
        return false;
      },
      handleTextInput: (_v, _a, _b, x) => {
        if (retenu()) return false;
        if (versLegende(this.vue)) { this.vue.dispatch(this.vue.state.tr.insertText(x)); return true; }
        if (!aCheval(this.vue.state)) return false;
        const tr = effacerParts(this.vue.state);
        this.vue.dispatch(tr.insertText(x));
        return true;
      },
      handlePaste: (v, ev, sl) => {
        if (retenu()) return false;
        const f = fichiersImages(ev.clipboardData);
        if (f.length && !sl.content.textBetween(0, sl.content.size).trim()) {
          void deposer(v, f.map(x => () => ranger(x)));
          return true;
        }
        if (!sl.size) return false;
        sousImage(v);
        if (v.state.selection.$from.parent.type === schema.nodes.image && collerLegende(v, sl)) return true;
        if (aCheval(this.vue.state)) this.vue.dispatch(effacerParts(this.vue.state));
        const s = this.vue.state,
          { $from, empty } = s.selection, st = sl.openStart === 1 && sl.content.firstChild?.attrs.style;
        // Collé dans un paragraphe vide, un titre reste un titre.
        if (empty
          && st
          && st !== 'corps'
          && $from.parent.type === schema.nodes.paragraphe
          && !$from.parent.content.size
          && $from.parent.attrs.style === 'corps')
          this.vue.dispatch(s.tr.setNodeMarkup($from.before(), null, { style: st }));
        return false;
      },
      dispatchTransaction: tr => this.jouer(tr)
    }); (this.vue.dom as Rendable).rendre = () => this.vue.focus();
    this.balayage.sansSauter(this.vue.dom);
  }
  private jouer(tr: Transaction) {
    const distant = tr.getMeta('distant');
    if (tr.docChanged && !distant && this.h.occupe()) return;
    if (tr.getMeta('uiEvent') === 'cut' && aCheval(this.vue.state))
      tr = effacerParts(this.vue.state).setMeta('uiEvent', 'cut');
    if (!distant) teindre(tr, this.h.passe());
    const avant = this.vue.state.doc, e = this.vue.state.apply(tr);
    this.vue.updateState(e);
    if (this.v) this.v.etat = e;
    if (e.doc !== avant && !distant && this.v) {
      const deja = new Map<string, Node>();
      avant.forEach(s => void deja.set(s.attrs.id, s));
      const parts: [string, number][] = [];
      let d = 0;
      e.doc.forEach(s => {
        const a = deja.get(s.attrs.id);
        if (a !== s) {
          this.h.change(s.attrs.id);
          if (a && !s.attrs.id.startsWith('notes:')) {
            const k = compteDe(s).mots - compteDe(a).mots;
            if (k) { d += k; parts.push([s.attrs.id, k]); }
          }
        }
      });
      propager(this.v, tr);
      direPerdus(this.vue, perdus(tr));
      if (parts.length) this.h.ecrit(d, parts);
      this.frappe?.(tr);
    }
    if (tr.docChanged || tr.selectionSet) {
      suivreCommentaire(this.vue, tr.docChanged && !distant);
      this.h.bouge();
      // La page ne bouge pas sous la souris : la ligne revient au milieu à la première touche.
      if (this.h.machine() && !distant && !tr.getMeta('pointer')) this.centrer();
    }
  }
  private greffons(): Plugin[] {
    const h = this.h;
    return [
      patience(),
      garde,
      muettes,
      completer(() => h.noms(), () => h.regles().apostrophes),
      crochets(x => h.viser(x)),
      typographie(() => h.regles(), () => h.abrev()),
      correcteur(m => h.verifier(m), () => h.ortho(), () => { }),
      relire(),
      ecoute(),
      ancres(),
      ...(h.invisibles() ? [invisibles()] : []),
      ...(h.pale() ? [pale()] : []),
      chercheur(),
      history({ depth: 500 }),
      keymap({
        'Mod-z': () => this.annuler(),
        'Mod-y': () => this.retablir(),
        'Mod-Shift-z': () => this.retablir(),
        'Mod-a': toutSelectionner,
        'Mod-b': toggleMark(M.gras),
        'Mod-i': toggleMark(M.italique),
        'Mod-u': toggleMark(M.souligne),
        'Alt-ArrowUp': deplacerParas(-1),
        'Alt-ArrowDown': deplacerParas(1),
        Backspace: frontiere(-1),
        'Mod-Backspace': frontiere(-1),
        Delete: frontiere(1),
        'Mod-Delete': frontiere(1),
        Enter: chainCommands(entree, exitCode, createParagraphNear, liftEmptyBlock, baseKeymap.Enter),
        'Shift-Enter': (s, d) => {
          d?.(s.tr.replaceSelectionWith(schema.nodes.saut_ligne.create()).scrollIntoView());
          return true;
        }
      }),
      keymap(baseKeymap)
    ];
  }
  private etat(doc: Node) { return EditorState.create({ doc, plugins: this.greffons() }); }
  /** Documents réparés déjà signalés. */
  private dits = new Set<string>();
  private vide() { return this.etat(schema.node('doc', null, [section('vide', [])])); }
  /** Affiche un ou plusieurs documents. L'historique d'annulation de chaque vue est gardé pour la session. */
  async montrer(ids: string[], curseur?: Curseur): Promise<boolean> {
    fermerCommentaire();
    const n = ++this.demande,
      neufs = ids.filter(i => !sectionDe(i)),
      lus = neufs.length ? await this.h.charger(neufs) : new Map<string, Bloc[]>();
    if (!lus || n !== this.demande) return false;
    this.retenir(); const cle = `${this.h.cle}|${ids.join()}`; let v = [...vivants].find(x => x.cle === cle);
    if (!v)
      v = {
        cle,
        etat: this.etat(schema.node('doc', null, ids.map(i => sectionDe(i) ?? section(i, lus.get(i) ?? [])))),
        vue: null,
        defile: 0,
        usage: 0
      };
    if (curseur) { const x = placer(v.etat.doc, curseur); if (x) v.etat = v.etat.apply(v.etat.tr.setSelection(x)); }
    this.v = v;
    v.vue = this.vue;
    this.ids = ids;
    toucher(v);
    this.zone.classList.toggle('continu', ids.length > 1);
    this.vue.updateState(v.etat);
    this.rafraichir();
    this.zone.scrollTop = v.defile;
    if (curseur) this.versCurseur();
    menage(40, i => this.h.sale(i));
    this.h.bouge();
    for (const i of ids) if (soignes.has(i) && !this.dits.has(i)) { this.dits.add(i); this.h.soigne(i); }
    return true;
  }
  /** Accorde la vue continue à l'arborescence, sans perdre la place ni l'historique. */
  async suivre(ids: string[]) {
    if (!this.v || !ids.length || ids.join() === this.ids.join()) return;
    const neufs = ids.filter(i => !sectionDe(i)),
      n = this.demande, lus = neufs.length ? await this.h.charger(neufs) : new Map<string, Bloc[]>();
    if (!lus || n !== this.demande || !this.v) return;
    this.ids = ids;
    this.v.cle = `${this.h.cle}|${ids.join()}`;
    accorder(this.v, ids, i => sectionDe(i) ?? section(i, lus.get(i) ?? []));
    this.zone.classList.toggle('continu', ids.length > 1);
  }
  /** Amène le curseur en vue, au tiers haut de la fenêtre s'il en était sorti. */
  versCurseur() {
    amener(this.zone, this.vue.coordsAtPos(this.vue.state.selection.head), 10, 10);
  }
  retenir() { if (this.v) { this.v.defile = this.zone.scrollTop; this.v.vue = null; this.v = null; } }
  /** Fin de vie d'un éditeur passager ; son historique reste pour la session. */
  detruire() { this.demande++; this.retenir(); this.ids = []; this.vue.destroy(); }
  vider() {
    fermerCommentaire();
    this.demande++;
    this.retenir();
    this.ids = [];
    this.vue.updateState(this.vide());
    this.zone.classList.remove('continu');
    this.h.bouge();
  }
  nommer() { for (const s of this.sections.values()) s.nommer(); }
  courant(): string {
    const s = this.vue.state.selection.$from;
    return this.ids.length
      ? this.vue.state.doc.child(Math.min(s.index(0), this.vue.state.doc.childCount - 1)).attrs.id
      : '';
  }
  curseur(): Curseur {
    const id = this.courant(), p = id ? placeDe(this.vue.state.doc, id) : null;
    return { doc: id, pos: p ? Math.max(1, this.vue.state.selection.head - p.pos) : 1 };
  }
  aller(c: Curseur) {
    const s = this.vue.state, x = placer(s.doc, c);
    if (!x) return;
    this.vue.dispatch(s.tr.setSelection(x));
    const d = this.sections.get(c.doc)?.dom;
    if (d
      && c.pos <= 2) this.zone.scrollTop += d.getBoundingClientRect()
        .top - this.zone.getBoundingClientRect().top; else this.versCurseur();
  }
  /** Reprend les greffons après un changement de préférence, sans perdre l'historique du document affiché. */
  rafraichir() {
    let p = [...this.vue.state.plugins], neuf = false;
    for (const n of ['invisibles', 'pale'] as const) {
      const sans = p.filter(x => !(x as unknown as { key: string }).key.startsWith(n + '$')),
        a = sans.length < p.length;
      if (a !== this.h[n]()) { p = a ? sans : [...p, OPTIONS[n]()]; neuf = true; }
    }
    if (neuf) {
      const e = this.vue.state.reconfigure({ plugins: p });
      this.vue.updateState(e);
      if (this.v) this.v.etat = e;
    }
  }
  contenu(id: string): Bloc[] | null { return sectionDe(id)?.content.toJSON() ?? null; }
  texte(id: string): string { const n = sectionDe(id); return n ? texteDe(n) : ''; }
  /** Remplace le contenu d'un document affiché, en gardant la possibilité d'annuler. */
  remplacer(id: string, contenu: Bloc[]): boolean {
    const p = placeDe(this.vue.state.doc, id);
    if (!p || !this.ids.includes(id)) return false;
    this.vue.dispatch(closeHistory(this.vue.state.tr).replaceWith(
      p.pos + 1,
      p.pos + p.node.nodeSize - 1,
      section(id, contenu).content
    ).setMeta(
      'entier',
      true
    ));
    return true;
  }
  compte(): Compte { return compteDe(this.vue.state.doc); }
  selection(): Compte | null {
    const { from, to, empty } = this.vue.state.selection;
    return empty ? null : compteDe(this.vue.state.doc.cut(from, to));
  }
  /** Texte posé au curseur, avec la mise en forme du lieu. Une sélection qui couvre plusieurs documents n'est pas remplacée. */
  inserer(x: string) {
    versLegende(this.vue);
    const s = this.vue.state;
    this.vue.dispatch((plusieurs(s) ? s.tr.insertText(x, s.selection.to) : s.tr.insertText(x)).scrollIntoView());
  }
  faire(c: Command) { c(this.vue.state, this.vue.dispatch, this.vue); this.vue.focus(); }
  marque(n: NomMarque) { this.faire(toggleMark(M[n])); }
  style(s: string) { this.faire(mettreStyle(s)); }
  separateur() { this.faire(separateur); }
  note() {
    if (this.dansLegende()) avis(t('ig_sans_note')); else insererNote(this.vue.state, this.vue.dispatch, this.vue);
  }
  private dansLegende() {
    return !!imageChoisie(this.vue.state) || this.vue.state.selection.$to.parent.type === schema.nodes.image;
  }
  /** Pose l'image que l'on va choisir là où se trouve le curseur maintenant. */
  image(choisir: () => Promise<Illustration | null>) { return deposer(this.vue, [choisir]); }
  /** Des images glissées depuis le bureau tombent entre les deux paragraphes les plus proches. */
  private recevoir(v: EditorView, e: DragEvent): boolean {
    const f = fichiersImages(e.dataTransfer);
    if (!f.length) return false;
    e.preventDefault();
    if (retenu() || !v.editable) return true;
    const p = v.posAtCoords({ left: e.clientX, top: e.clientY });
    if (p) {
      const $p = v.state.doc.resolve(p.pos);
      if ($p.depth > 1) {
        // Dans la moitié haute d'un paragraphe, l'image passe devant.
        const r = (v.nodeDOM($p.before(2)) as HTMLElement | null)?.getBoundingClientRect(),
          avant = !!r && e.clientY < (r.top + r.bottom) / 2 && $p.node(2).type === schema.nodes.paragraphe;
        v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, avant ? $p.start(2) : $p.end(2))));
      }
    }
    v.focus();
    void deposer(v, f.map(x => () => ranger(x)));
    return true;
  }
  langue(code: string | null) {
    this.faire((s, d) => {
      const { from, to, empty } = s.selection, m = code ? M.langue.create({ code }) : null;
      d?.(empty
        ? (m ? s.tr.addStoredMark(m) : s.tr.removeStoredMark(M.langue))
        : m ? s.tr.addMark(from, to, m) : s.tr.removeMark(from, to, M.langue));
      return true;
    });
  }
  /** Style de caractère du projet ; `null` le retire. Sans sélection, vaut pour ce qui sera tapé. */
  caractere(id: string | null) {
    this.faire((s, d) => {
      const { from, to, empty } = s.selection, m = id ? M.caractere.create({ id }) : null;
      d?.(empty
        ? (m ? s.tr.addStoredMark(m) : s.tr.removeStoredMark(M.caractere))
        : m ? s.tr.addMark(from, to, m) : s.tr.removeMark(from, to, M.caractere));
      return true;
    });
  }
  /** Étendue du lien sous le curseur, sinon la sélection. */
  lien(): { de: number; a: number; href: string } {
    const { from, to, $from } = this.vue.state.selection,
      x = M.lien.isInSet($from.marks()) ?? ($from.nodeAfter ? M.lien.isInSet($from.nodeAfter.marks) : undefined);
    if (!x) return { de: from, a: to, href: '' };
    let p = $from.start(), de = from, a = to;
    $from.parent.forEach(n => {
      const f = p + n.nodeSize;
      if (x.isInSet(n.marks) && p <= from && f >= from) { de = p; a = f; }
      p = f;
    });
    return { de, a, href: x.attrs.href };
  }
  /** Surligne la sélection ; la même teinte une seconde fois, ou `null`, retire le surlignage. */
  surligner(c: Teinte | null) {
    this.faire((s, d) => {
      const { from, to, empty } = s.selection;
      if (empty) return false;
      const m = c && M.surligne.create({ couleur: c });
      let partout = !!m;
      if (m) s.doc.nodesBetween(from, to, n => { if (n.isText && !m.isInSet(n.marks)) partout = false; });
      d?.(m && !partout ? s.tr.addMark(from, to, m) : s.tr.removeMark(from, to, M.surligne));
      return true;
    });
  }
  lier(href: string | null, nom = href ?? '') {
    const { de, a } = this.lien();
    this.faire((s, d) => {
      let tr = s.tr;
      if (!href) tr.removeMark(de, a, M.lien); else if (de === a) tr.insert(de, schema.text(nom, M.lien.create({
        href
      }).addToSet(s.selection.$from.marks()))); else tr = tr.removeMark(de, a, M.lien).addMark(de, a, M.lien.create({
        href
      }));
      d?.(tr);
      return true;
    });
  }
  casse(f: (t: string, debut: boolean) => string) {
    this.faire((s, d) => {
      const tr = s.tr, { from, to } = s.selection;
      s.doc.nodesBetween(from, to, (n, p, par) => {
        if (!n.isText) return;
        const a = Math.max(from, p), b = Math.min(to, p + n.nodeSize);
        if (a >= b) return;
        const x = n.text!.slice(a - p, b - p),
          av = a > p ? n.text![a - p - 1] : s.doc.resolve(p).nodeBefore?.text?.at(-1),
          y = f(x, !av || !/[\p{L}\p{N}’']/u.test(av));
        void par;
        if (x !== y) tr.replaceWith(tr.mapping.map(a), tr.mapping.map(b), schema.text(y, n.marks));
      });
      if (tr.docChanged)
        d?.(tr.setSelection(TextSelection.between(
          tr.doc.resolve(tr.mapping.map(from, -1)),
          tr.doc.resolve(tr.mapping.map(to, 1))
        )));
      return true;
    });
  }
  /** Retire style de paragraphe et marques ; la langue, qui n'est pas une apparence, reste. */
  effacer() {
    this.sansStyle(Object.values(M).filter(m => m !== M.langue
      && m !== M.lien
      && m !== M.commentaire
      && m !== M.revision));
  }
  /** Style par défaut : tout redevient du corps ; italiques et autres accents du texte restent. */
  defaut() { this.sansStyle([]); }
  private sansStyle(l: (typeof M)[keyof typeof M][]) {
    this.faire((s, d) => {
      const { from, to } = s.selection, tr = s.tr;
      for (const m of l) { tr.removeMark(from, to, m); tr.removeStoredMark(m); }
      s.doc.nodesBetween(from, to, (n, p) => {
        if (n.type === schema.nodes.paragraphe && n.attrs.style !== 'corps')
          tr.setNodeMarkup(p, null, { style: 'corps' });
      });
      d?.(tr);
      return true;
    });
  }
  /** Coupe le document courant au curseur, ou avant la sélection quand elle doit servir de titre. */
  couper(titre: boolean): { id: string; avant: Bloc[]; apres: Bloc[]; titre: string } | null {
    const s = this.vue.state, { $from, from, to } = s.selection;
    if ($from.depth < 1 || plusieurs(s)) return null;
    // Une image et sa légende restent ensemble : la coupe passe dessous.
    if (titre && this.dansLegende()) return null;
    const id = this.courant(), sec = $from.node(1), p = $from.start(1),
      de = (this.dansLegende() ? $from.depth > 1 ? $from.after(2) : to : from) - p,
      nom = titre ? texteDe(s.doc.cut(from, to)).replace(/\s+/g, ' ').trim() : '';
    if (titre && !nom) return null;
    const net = (f: Fragment, bout: 'debut' | 'fin') => {
      let l: Node[] = [];
      f.forEach(n => void l.push(n));
      const vide = (n?: Node) => !!n && n.type === schema.nodes.paragraphe && !n.content.size;
      if (l.length > 1 && vide(bout === 'debut' ? l[0] : l.at(-1))) l = bout === 'debut' ? l.slice(1) : l.slice(0, -1);
      return l;
    };
    const a = net(sec.content.cut(0, de), 'fin'),
      b = net(sec.content.cut(titre ? to - p : de), 'debut'), json = (l: Node[]) => l.map(n => n.toJSON() as Bloc);
    return { id, avant: json(a), apres: json(b), titre: nom.slice(0, 200) };
  }
  centrer() {
    const c = this.vue.coordsAtPos(this.vue.state.selection.head), r = this.zone.getBoundingClientRect();
    this.zone.scrollTop += (c.top + c.bottom) / 2 - (r.top + r.height * .45);
  }
  annuler() {
    if (!this.h.annulerAvant(this.v, undoDepth(this.vue.state), 'annuler')) undo(this.vue.state, this.vue.dispatch);
    return true;
  }
  retablir() {
    if (!this.h.annulerAvant(this.v, redoDepth(this.vue.state), 'retablir')) redo(this.vue.state, this.vue.dispatch);
    return true;
  }
}
/** Dans une légende, un collage ne garde que son texte, d'un seul tenant. */
function collerLegende(v: EditorView, s: Slice): boolean {
  const l: Node[] = [];
  s.content.descendants(n => {
    if (n.isTextblock && l.length) l.push(schema.text(' '));
    if (n.type === schema.nodes.note) return false;
    if (n.isText || n.type === schema.nodes.saut_ligne) l.push(n);
    return true;
  });
  if (!l.length) return false;
  v.dispatch(v.state.tr.replaceSelection(new Slice(Fragment.from(l), 0, 0)).scrollIntoView().setMeta(
    'paste',
    true
  ).setMeta(
    'uiEvent', 'paste'
  ));
  return true;
}
/** Un collage pris sur plusieurs documents redevient une suite de paragraphes. */
export function aplanir(s: Slice): Slice {
  let oui = false;
  const l: Node[] = [];
  s.content.forEach(n => {
    if (n.type === schema.nodes.section) {
      oui = true;
      n.forEach(b => void l.push(b));
    } else l.push(n);
  });
  return oui ? new Slice(Fragment.from(l), Math.max(0, s.openStart - 1), Math.max(0, s.openEnd - 1)) : s;
}
export { idsSections };
