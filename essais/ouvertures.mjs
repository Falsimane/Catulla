// Les présentations que fait l'écran, sans l'écran : le vrai code de l'interface applique chaque ouverture à la présentation donnée.
// usage : node --experimental-strip-types essais/ouvertures.mjs FORMAT.json DOSSIER
import { readFileSync, writeFileSync } from 'node:fs';
import * as O from '../interface/src/ouvertures.ts';
const [, , source, dossier] = process.argv, base = JSON.parse(readFileSync(source, 'utf8'));
const signes = ['blanc', 'asterisque', 'trois', 'asterisme', 'losange', 'fleuron', 'vague', 'trois'];
O.MODELES.forEach((nom, i) => {
  const f = structuredClone(base), m = O.chapitreDe(f);
  f.id = nom;
  f.nom = nom;
  Object.assign(f.texte, { police: 'EB Garamond', corps: 11.5 });
  for (const x of O.groupe(f, m)) O.appliquer(x, nom, f.texte.corps, true);
  O.poserSigne(f, signes[i]);
  f.entetes.haut = { ...O.bandeDe(f.entetes, true), italique: true, filet: true };
  O.ecrireBande(f.entetes, true, true, { gauche: 'livre', droite: 'chapitre', place: 'dehors' });
  f.numerique = {
    polices: i % 2 === 0, ouvre: i % 3 ? 'chapitre' : 'couverture',
    css: 'p.corps { color: #123456 }\nh2 { background: url(https://exemple.fr/x.png) }' + (nom === 'seul' ? '\nbody { color: red' : '')
  };
  if (O.modeleDe(m, f.texte.corps) !== nom) throw new Error(`${nom} ne se reconnaît pas`);
  writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(f));
});
process.stdout.write(O.MODELES.join(' '));
