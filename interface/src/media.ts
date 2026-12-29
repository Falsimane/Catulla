// Images et PDF, affichés dans un volet. Le lecteur de PDF n'est chargé qu'au premier PDF.
import { invoke } from './api.ts';
import { fiches } from './etat.ts';
import { rond } from './fenetre.ts';
import { h, pinceau } from './dom.ts';
import { erreur, t } from './textes.ts';
interface Page {
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: object): { promise: Promise<void>; cancel(): void }
}
interface Pdf { numPages: number; getPage(n: number): Promise<Page>; destroy(): Promise<void> }
interface Lecteur { lire(o: Uint8Array): Promise<Pdf> }
const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  bmp: 'image/bmp'
};
export class Media {
  el = h('div', { class: 'media', tabIndex: 0 });
  id = '';
  private url = '';
  private pdf: Pdf | null = null;
  private zoom = 1;
  private pages: { el: HTMLElement; page: Page | null; rendu: number; tache: { cancel(): void } | null }[] = [];
  private vues = new Set<number>();
  private oeil: IntersectionObserver | null = null;
  private img: HTMLImageElement | null = null;
  pret = Promise.resolve();
  numero = h('span', { class: 'pageno' });
  reglages = h('div', {
    class: 'reglages'
  }, this.numero, rond(
    t('zoom_moins'),
    'moins',
    () => this.zoomer(-1),
    16
  ), rond(t('ajuster'), 'agrandir', () => this.zoomer(0), 16), rond(t('zoom_plus'), 'plus', () => this.zoomer(1), 16));
  constructor() { this.el.addEventListener('scroll', () => this.numeroter()); }
  fermer() {
    this.oeil?.disconnect();
    this.oeil = null;
    void this.pdf?.destroy();
    this.pdf = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = '';
    this.img = null;
    this.pages = [];
    this.vues.clear();
    this.id = '';
    this.el.replaceChildren();
    this.numero.textContent = '';
  }
  montrer(id: string) {
    if (this.id === id) return this.pret;
    this.fermer();
    this.id = id;
    this.zoom = 1;
    return this.pret = this.charger(id).catch(e => {
      if (this.id === id) this.el.replaceChildren(h('p', { class: 'note' }, erreur(e)));
    });
  }
  private async charger(id: string) {
    const f = fiches.get(id)!, o = new Uint8Array(await invoke<ArrayBuffer>('media', { id }));
    if (this.id !== id) return;
    if (f.fichier!.ext !== 'pdf') {
      this.url = URL.createObjectURL(new Blob([o], { type: TYPES[f.fichier!.ext] }));
      this.img = h('img', { src: this.url, alt: f.titre });
      this.el.replaceChildren(this.img);
      await this.img.decode().catch(() => { throw { code: 'media_illisible' }; });
      this.dimensionner();
      return;
    }
    const m = await import(new URL('pdf.js', document.baseURI).href) as Lecteur,
      d = await m.lire(o).catch(() => { throw { code: 'media_illisible' }; });
    if (this.id !== id) { void d.destroy(); return; }
    this.pdf = d;
    const un = await d.getPage(1);
    if (this.id !== id) return;
    this.pages = Array.from({
      length: d.numPages
    }, (_, i) => ({ el: h('div', { class: 'page', 'data-page': i + 1 }), page: i ? null : un, rendu: 0, tache: null }));
    this.el.replaceChildren(...this.pages.map(p => p.el));
    this.dimensionner();
    this.oeil = new IntersectionObserver(l => {
      for (const e of l) {
        const i = Number((e.target as HTMLElement).dataset.page) - 1;
        if (e.isIntersecting) {
          this.vues.add(i);
          void this.peindre(i);
        } else {
          this.vues.delete(i);
          const p = this.pages[i];
          p.tache?.cancel();
          p.tache = null;
          p.rendu = 0;
          p.el.replaceChildren();
        }
      }
    }, { root: this.el, rootMargin: '600px 0px' });
    this.pages.forEach(p => this.oeil!.observe(p.el));
    this.numeroter();
  }
  private echelle(p: Page) {
    return Math.max(.1, (this.el.clientWidth - 48) / p.getViewport({ scale: 1 }).width) * this.zoom;
  }
  private dimensionner() {
    if (this.img) {
      const n = this.img.naturalWidth || 600;
      this.img.style.width = Math.min(n, this.el.clientWidth - 48) * this.zoom + 'px';
      return;
    }
    const un = this.pages[0]?.page;
    if (!un) return;
    for (const p of this.pages) {
      const g = p.page ?? un, v = g.getViewport({ scale: this.echelle(g) });
      p.el.style.width = v.width + 'px';
      p.el.style.height = v.height + 'px';
    }
  }
  private async peindre(i: number) {
    const p = this.pages[i], pdf = this.pdf;
    if (!p || !pdf) return;
    p.page ??= await pdf.getPage(i + 1);
    if (this.pdf !== pdf || !this.vues.has(i)) return;
    const e = this.echelle(p.page);
    if (p.rendu === e) return;
    p.rendu = e;
    p.tache?.cancel();
    const v = p.page.getViewport({ scale: e }),
      d = Math.min(2, devicePixelRatio || 1),
      c = h('canvas', { width: Math.floor(v.width * d), height: Math.floor(v.height * d) });
    p.el.style.width = v.width + 'px';
    p.el.style.height = v.height + 'px';
    const r = p.page.render({
      canvas: c,
      canvasContext: pinceau(c),
      viewport: p.page.getViewport({ scale: e * d })
    });
    p.tache = r;
    try {
      await r.promise;
      if (p.rendu === e) { p.el.replaceChildren(c); p.el.dataset.peint = '1'; }
    } catch { /* rendu interrompu par un zoom ou un défilement */ }
  }
  zoomer(s: number) {
    const r = this.el.scrollHeight ? this.el.scrollTop / this.el.scrollHeight : 0;
    this.zoom = s ? Math.min(5, Math.max(.25, this.zoom * (s > 0 ? 1.25 : .8))) : 1;
    this.dimensionner();
    this.el.scrollTop = r * this.el.scrollHeight;
    for (const i of this.vues) void this.peindre(i);
  }
  redimensionner() { if (!this.id) return; this.dimensionner(); for (const i of this.vues) void this.peindre(i); }
  private numeroter() {
    if (!this.pages.length) return;
    const y = this.el.scrollTop + this.el.clientHeight / 3;
    let i = this.pages.findIndex(p => p.el.offsetTop + p.el.offsetHeight > y);
    if (i < 0) i = this.pages.length - 1;
    this.numero.textContent = t('page_sur', { p: i + 1, n: this.pages.length });
  }
}
