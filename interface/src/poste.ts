// Le poste de travail : les volets, celui où l'on écrit, et les documents que vise une commande.
import type { Volet } from './volet.ts';
import { S } from './etat.ts';
import * as A from './arbre.ts';

export const app = document.getElementById('app')!;
export const volets: Volet[] = [];
/** Volet où l'on écrit. Un objet, pour que chaque module voie toujours le bon. */
export const poste = {} as { actif: Volet };
export const ed = () => poste.actif.ed, courant = () => poste.actif?.courant() ?? '';
/** Documents visés par une commande : celui où l'on écrit, sinon la sélection. */
export const choisis = (): string[] => S.contexte === 'texte' ? [
  courant()
].filter(Boolean) : A.sommets(S.arbre, S.choix);
