// Signets : documents, adresses et fichiers gardés sous la main, pour un document ou pour tout le projet. `acote.ts` les montre.
import { invoke, type Signet } from './api.ts';
import * as A from './arbre.ts';
import { allerA } from './dialogues.ts';
import { avis, demander } from './dom.ts';
import { dansCorbeille, estTrait, fiches, modifier, nomDe, S } from './etat.ts';
import { reglerProjet } from './inspecteur.ts'; import { t } from './textes.ts';
export type Lieu = 'document' | 'projet';
export const duProjet = (): Signet[] => S.P?.manifeste.reglages.signets ?? [];
export const duDocument = (id: string): Signet[] => fiches.get(id)?.signets ?? [];
const lire = (o: Lieu, id: string) => o === 'projet' ? duProjet() : duDocument(id);
export const changerSignets = (o: Lieu, id: string, l: Signet[]) => o === 'projet' ? reglerProjet({
  signets: l
}) : modifier([id], () => ({ signets: l }), 'signets');
export function nomSignet(s: Signet): string {
  if (s.genre === 'doc') return s.titre || (fiches.has(s.cible) ? nomDe(s.cible)[0] : t('sg_mort'));
  return s.titre || (s.genre === 'fichier'
    ? s.cible.split('/').pop()!
    : s.cible.replace(/^(https?:\/\/|mailto:)/, '').replace(/\/$/, ''));
}
const memes = (a: Signet, b: Signet) => a.genre === b.genre && a.cible === b.cible;
/** Une même cible ne figure qu'une fois dans une liste. */
export async function ajouterSignets(o: Lieu, id: string, neufs: Signet[], annoncer = true): Promise<void> {
  const l = lire(o, id), v = neufs.filter(n => !l.some(x => memes(x, n)));
  if (!v.length) { avis(t('sg_deja'), 2500); return; }
  await changerSignets(o, id, [...l, ...v]);
  if (annoncer) avis(t('sg_ajoutes', { n: v.length }), 2500);
}
/** Demande la cible, l'ajoute, et rend le signet posé. */
export async function demanderSignet(o: Lieu, id: string, g: Signet['genre']): Promise<Signet | null> {
  const poser = async (cible: string): Promise<Signet> => {
    const s: Signet = { genre: g, cible };
    await ajouterSignets(o, id, [s]);
    return s;
  };
  if (g === 'doc') {
    const i = await allerA(
      A.aplatir(S.arbre).map(x => x.id).filter(i => i !== id && fiches.has(i) && !estTrait(i) && !dansCorbeille(i)),
      'sg_doc',
      'ajouter'
    );
    return i ? poser(i) : null;
  }
  if (g === 'fichier') {
    const c = await invoke<string | null>('dialogue', {
      genre: 'fichier',
      titre: t('sg_fichier').replace('…', ''),
      nom: ''
    });
    return c ? poser(c) : null;
  }
  let v = (await demander(t('sg_lien').replace('…', '')))?.trim();
  if (!v) return null;
  if (/^[^\s@/:]+@[^\s@/]+\.\w+$/.test(v)) v = 'mailto:' + v; else if (!/^[a-z][a-z\d+.-]*:/i.test(v))
    v = 'https://' + v;
  if (!/^(https?:\/\/|mailto:)\S+$/i.test(v)) { avis(t('e_lien_refuse')); return null; }
  return poser(v);
}
