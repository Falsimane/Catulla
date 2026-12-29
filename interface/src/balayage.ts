// Balayer le texte à la souris, comme dans un traitement de texte. ProseMirror suit le pointeur ; mais hors de la zone, il vise le
// texte caché derrière le bandeau, y fait sauter la page à chaque mouvement, et recommence de lui-même. Ici, le pointeur qu'il voit
// ne quitte jamais le texte visible, et c'est une horloge qui fait défiler, jamais la souris.
import type { EditorView } from 'prosemirror-view';
/** En deçà, un clic qui tremble reste un clic. */
const SEUIL = 4;
/** Au-delà, ProseMirror renonce à déplacer les mots choisis et recommence une sélection. */
const DEPLACE = 8;
/** Bande où l'on défile quand la zone touche le bord de l'écran : le pointeur ne peut pas en sortir. */
const BANDE = 22;
/** Le vide de chaque côté des lignes : rester dedans évite les poignées qui débordent sur le bord. */
const RETRAIT = 18;
/** Largeur laissée à la barre de défilement, qui flotte sur le texte. */
const ASCENSEUR = 16;
/** Points par seconde selon la distance au bord : deux lignes au ras du bord, une trentaine au plus. */
export const vitesse = (d: number) => d === 0 ? 0 : Math.sign(d) * Math.min(900, 60 + Math.abs(d) * 6);
export interface Cadre { gauche: number; droite: number; haut: number; bas: number }
/** Le point du texte visible le plus proche du pointeur, et de combien celui-ci dépasse en hauteur. */
export function borner(x: number, y: number, c: Cadre): { x: number; y: number; ecart: number } {
  const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  return {
    x: entre(x, c.gauche, Math.max(c.gauche, c.droite)),
    y: entre(y, c.haut, Math.max(c.haut, c.bas)),
    ecart: y < c.haut ? y - c.haut : y > c.bas ? y - c.bas : 0
  };
}
export class Balayage {
  /** Bouton enfoncé : ni ProseMirror ni la machine à écrire ne font défiler. */
  tenu = false;
  private parti = false;
  private appui: MouseEvent | null = null;
  private x = 0;
  private y = 0;
  private tour = 0;
  private avant = 0;
  private reste = 0;
  private defilante: HTMLElement;
  private zone: HTMLElement;
  private vue: () => EditorView;
  constructor(zone: HTMLElement, vue: () => EditorView) {
    this.zone = this.defilante = zone;
    this.vue = vue;
  }
  /** Appui dans le texte, avant que ProseMirror ne le voie. */
  debuter(e: MouseEvent) {
    this.finir();
    const v = this.vue();
    // Un clic droit donnerait le clavier au texte par WebKit seul, sans passer par `sansSauter`.
    if (v.editable && !v.hasFocus()) v.focus();
    if (e.button !== 0 || !v.editable) return;
    this.tenu = true;
    this.parti = false;
    this.appui = e;
    [this.x, this.y] = [e.clientX, e.clientY];
    this.defilante = this.quiDefile();
    const f = this.fenetre();
    f.addEventListener('mousemove', this.bouger, true);
    // Après ProseMirror, qui finit la sélection au même moment.
    f.addEventListener('mouseup', this.finir);
    f.addEventListener('dragstart', this.finir, true);
    f.addEventListener('blur', this.finir);
  }
  /** Appui à côté du texte : il vaut pour la ligne qui se trouve à cette hauteur. */
  depuisMarge(e: MouseEvent) {
    const v = this.vue();
    e.preventDefault();
    v.focus();
    if (e.button !== 0 || e.clientX > this.zone.getBoundingClientRect().right - ASCENSEUR) return;
    this.defilante = this.quiDefile();
    this.envoyer('mousedown', v.dom, borner(e.clientX, e.clientY, this.cadre()), e);
  }
  /** Le texte prend le clavier sans bouger. WebKit y pose d'abord un curseur à lui et défile jusqu'à lui, même avec `preventScroll` : après
   * un choix dans le classeur, le premier clic jetait la page tout en bas. */
  sansSauter(dom: HTMLElement) {
    dom.focus = o => {
      const l = [this.zone, this.quiDefile()].map(e => [e, e.scrollTop] as const);
      HTMLElement.prototype.focus.call(dom, o);
      for (const [e, y] of l) if (e.scrollTop !== y) e.scrollTop = y;
    };
  }
  private fenetre() { return this.zone.ownerDocument.defaultView ?? window; }
  /** Les notes de l'inspecteur n'ont pas leur propre défilement : c'est le panneau qui défile. */
  private quiDefile() {
    for (let e: HTMLElement | null = this.zone; e; e = e.parentElement)
      if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(this.fenetre().getComputedStyle(e).overflowY))
        return e;
    return this.zone;
  }
  private cadre(): Cadre {
    const z = this.zone.getBoundingClientRect(), d = this.defilante.getBoundingClientRect(),
      t = this.vue().dom.getBoundingClientRect();
    return {
      gauche: Math.max(t.left, z.left) + RETRAIT,
      droite: Math.min(t.right, z.right) - RETRAIT,
      haut: Math.max(z.top, d.top, BANDE) + 1,
      bas: Math.min(z.bottom, d.bottom, this.fenetre().innerHeight - BANDE) - 1
    };
  }
  private envoyer(type: string, a: EventTarget, p: { x: number; y: number }, e?: MouseEvent) {
    a.dispatchEvent(new MouseEvent(type, {
      bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 0, buttons: 1, detail: e?.detail ?? 0,
      shiftKey: e?.shiftKey, ctrlKey: e?.ctrlKey
    }));
  }
  private bouger = (e: MouseEvent) => {
    if (!e.isTrusted) return;
    if (!(e.buttons & 1)) { this.finir(); return; }
    const d = Math.hypot(e.clientX - this.x, e.clientY - this.y);
    if (!this.parti) {
      // Appui sur des mots déjà choisis : au moteur de les emporter, s'il le veut.
      if (!this.appui?.defaultPrevented) { if (d <= DEPLACE) return; } else if (d < SEUIL) {
        e.stopImmediatePropagation();
        return;
      }
      this.parti = true;
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    [this.x, this.y] = [e.clientX, e.clientY];
    if (this.suivre() && !this.tour) {
      this.avant = performance.now();
      this.reste = 0;
      this.tour = this.fenetre().requestAnimationFrame(this.defiler);
    }
  };
  /** Mène la sélection au plus près du pointeur ; rend de combien il dépasse. */
  private suivre(): number {
    const c = this.cadre(), p = borner(this.x, this.y, c), x = this.libre(p, c);
    if (x !== null) this.envoyer('mousemove', this.zone.ownerDocument, { x, y: p.y });
    return p.ecart;
  }
  /** Là où quelque chose recouvre le texte (un avis, une poignée), ProseMirror rendrait la fin du document : viser à côté. */
  private libre(p: { x: number; y: number }, c: Cadre): number | null {
    const d = this.zone.ownerDocument, texte = this.vue().dom, bords = [c.gauche, c.droite];
    if (p.x * 2 > c.gauche + c.droite) bords.reverse();
    return [p.x, ...bords].find(x => texte.contains(d.elementFromPoint(x, p.y))) ?? null;
  }
  private defiler = (t: number) => {
    this.tour = 0;
    const ecart = this.tenu ? borner(this.x, this.y, this.cadre()).ecart : 0;
    if (!ecart) return;
    this.reste += vitesse(ecart) * Math.max(0, Math.min(50, t - this.avant)) / 1000;
    this.avant = t;
    const n = Math.trunc(this.reste), y = this.defilante.scrollTop;
    this.reste -= n;
    if (n) this.defilante.scrollTop += n;
    if (this.defilante.scrollTop !== y) this.suivre();
    this.tour = this.fenetre().requestAnimationFrame(this.defiler);
  };
  finir = () => {
    if (!this.tenu) return;
    this.tenu = false;
    this.appui = null;
    const f = this.fenetre();
    if (this.tour) f.cancelAnimationFrame(this.tour);
    this.tour = 0;
    f.removeEventListener('mousemove', this.bouger, true);
    f.removeEventListener('mouseup', this.finir);
    f.removeEventListener('dragstart', this.finir, true);
    f.removeEventListener('blur', this.finir);
  };
}
