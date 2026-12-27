// Portraits des fiches et images des cartes : lecture, réduction, pose et retrait.
import { invoke, type Fiche } from './api.ts';
import { avis, h } from './dom.ts';
import { enFile, fiches, lecture, modifier, nomDe } from './etat.ts';
import { erreur, t } from './textes.ts';

/** Au-delà de ce côté, l'image est réduite : un portrait n'a pas besoin de la taille d'une photo. */
const COTE = 1200,
  LOURD = 1.5e6;
export const GENRES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
  bmp: 'image/bmp'
};

const adresses = new Map<string, Promise<string>>();
/** Adresse d'une image du projet, portrait ou image d'un texte, lue une seule fois. */
export function adresse(id: string, ext: string): Promise<string> {
  let a = adresses.get(id);
  if (!a) {
    a = invoke<ArrayBuffer>('image', { id, ext }).then(o => URL.createObjectURL(new Blob([o], { type: GENRES[ext] })));
    a.catch(() => adresses.delete(id)); adresses.set(id, a);
  }
  return a;
}
export function oublierImages() {
  for (const a of adresses.values()) void a.then(u => URL.revokeObjectURL(u), () => { });
  adresses.clear();
}

/** L'image d'une fiche ; rien si elle n'en a pas. */
export function portrait(f: Fiche | undefined, classe = 'portrait'): HTMLImageElement | null {
  if (!f?.image) return null;
  const x = h('img', {
    class: classe,
    alt: t('im_de', { n: nomDe(f.id)[0] }),
    draggable: false,
    'data-image': f.image.id
  });
  adresse(f.image.id, f.image.ext).then(u => { x.src = u; }, () => { x.classList.add('manque'); });
  return x;
}
/** Change le portrait d'un élément déjà affiché, seulement s'il est différent : aucun clignotement au redessin. */
export function poserPortrait(z: HTMLElement, f: Fiche | undefined, montrer = true) {
  const la = z.querySelector<HTMLImageElement>('img')?.dataset.image ?? '', veut = montrer ? f?.image?.id ?? '' : '';
  if (la !== veut) z.replaceChildren(...(veut ? [portrait(f)!] : [])); z.hidden = !veut;
}

const enOctets = (c: HTMLCanvasElement, type: string) => new Promise<Blob>((ok, non) => c.toBlob(b => b ? ok(b) : non({
  code: 'media_illisible'
}), type, .9));
const transparente = (c: HTMLCanvasElement) => {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4 * 97) if (d[i] < 250) return true;
  return false;
};
/** Redessine une image. En PNG si elle a des transparences, ou si c'est un dessin au trait, que le JPEG salirait sans gagner de place. */
export async function peindre(i: CanvasImageSource, l: number, k: number): Promise<Blob> {
  const c = h('canvas', { width: l, height: k }), x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(i, 0, 0, l, k);
  const png = await enOctets(c, 'image/png');
  if (transparente(c)) return png;
  const jpeg = await enOctets(c, 'image/jpeg');
  return png.size <= jpeg.size * 1.5 ? png : jpeg;
}
/** Garde une image raisonnable telle quelle ; réduit les autres. */
export async function reduire(b: Blob): Promise<Blob> {
  const i = await createImageBitmap(b).catch(() => { throw { code: 'media_illisible' }; }),
    k = Math.min(1, COTE / Math.max(i.width, i.height));
  if (k === 1 && b.size < LOURD) { i.close(); return b; }
  const c = h('canvas', { width: Math.max(1, Math.round(i.width * k)), height: Math.max(1, Math.round(i.height * k)) }),
    x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); i.close();
  return enOctets(c, transparente(c) ? 'image/png' : 'image/jpeg');
}
export async function poserImage(ids: string[], b: Blob): Promise<void> {
  if (lecture() || !ids.length) return;
  try {
    const o = new Uint8Array(await (await reduire(b)).arrayBuffer()),
      image = await enFile(() => invoke<{ id: string; ext: string }>('deposer_image', o));
    await modifier(ids, () => ({ image }), 'image');
  } catch (e) { avis(erreur(e)); }
}
export async function choisirImage(ids: string[]): Promise<void> {
  const chemin = await invoke<string | null>('dialogue', {
    genre: 'image',
    titre: t('im_choisir').replace('…', ''),
    nom: ''
  });
  if (!chemin) return;
  try {
    await poserImage(ids, new Blob([await invoke<ArrayBuffer>('lire_image', { chemin })]));
  } catch (e) { avis(erreur(e)); }
}
export const retirerImage = (ids: string[]) => modifier(ids.filter(i => fiches.get(i)?.image), () => ({
  image: null
}), 'image');

/** Une image glissée depuis le gestionnaire de fichiers, ou depuis un navigateur. */
export function recevoirImage(z: HTMLElement, pour: () => string[]) {
  const oui = (e: DragEvent) => !lecture() && [...(e.dataTransfer?.items ?? [])].some(i => i.kind === 'file');
  z.addEventListener('dragover', e => { if (oui(e)) { e.preventDefault(); z.classList.add('vise'); } });
  z.addEventListener('dragleave', () => z.classList.remove('vise'));
  z.addEventListener('drop', e => {
    z.classList.remove('vise');
    if (!oui(e)) return;
    e.preventDefault();
    const f = [...e.dataTransfer!.files].find(x => x.type.startsWith('image/'));
    if (f) void poserImage(pour(), f); else avis(t('im_refus'));
  });
}
