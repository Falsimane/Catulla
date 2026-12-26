// Dessins originaux, tracés pour Catulla : icônes de documents sur une grille de 16, commandes sur une grille de 20.
import type { Fiche } from './api.ts';
const NS = 'http://www.w3.org/2000/svg';
export const ICONES: Record<string, string> = {
  personnage: 'M8 2.2a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4zM2.8 14c.4-3.2 2.4-4.8 5.2-4.8s4.8 1.600 5.200 4.800z',
  groupe: 'M5.500 3.200a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10.800 4.200a1.700 1.700 0 1 1 0 3.400M1.500 13c.300-2.700 1.800-4 4-4s3.700 1.300 4 4zM10.500 9.200c2.200-.1 3.700 1.200 4 3.800',
  lieu: 'M8 14.500C5 10.800 3.500 8.500 3.500 6.300a4.500 4.500 0 0 1 9 0c0 2.200-1.500 4.500-4.500 8.200zM8 4.900a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3',
  maison: 'M2 8l6-5.500L14 8M3.700 7v6.500h8.600V7M6.700 13.500V9.700h2.600v3.800',
  idee: 'M8 1.800a4.300 4.300 0 0 1 2.300 7.900c-.5.4-.6.9-.6 1.500H6.300c0-.6-.1-1.100-.6-1.500A4.300 4.300 0 0 1 8 1.800zM6.500 13h3M7 14.600h2',
  horloge: 'M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2zM8 4.800V8l2.300 1.600',
  objet: 'M2.500 5L8 2.200 13.500 5v6L8 13.800 2.500 11zM2.500 5L8 7.800 13.500 5M8 7.800v6',
  coeur: 'M8 13.500C3.800 10.300 2 8.200 2 5.900a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 2.300-1.800 4.400-6 7.600z',
  etoile: 'M8 1.800l1.900 4 4.300.6-3.100 3 .8 4.300L8 11.600l-3.900 2.100.8-4.300-3.100-3 4.300-.6z',
  drapeau: 'M3.500 14.500V2M3.500 2.800c3-1.600 5 1.500 9 0v6c-4 1.500-6-1.600-9 0',
  cle: 'M5 8.300a2.800 2.800 0 1 1 0 .1zM7.800 8.300h6.500v2.500M11.800 8.300v2',
  loupe: 'M7 2.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zM10.300 10.300L14 14',
  musique: 'M6 12.300V3.500l7-1.300v8.600M4.300 10.700a1.700 1.700 0 1 1 0 3.300 1.700 1.700 0 0 1 0-3.300zM11.300 9.200a1.700 1.700 0 1 1 0 3.300 1.700 1.700 0 0 1 0-3.300',
  carte: 'M2 4l4-1.500 4 1.500 4-1.500V12l-4 1.500L6 12l-4 1.500zM6 2.500V12M10 4v9.500',
  engrenage: 'M8 5.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM8 1.500v2.300M8 12.200v2.300M1.500 8h2.300M12.200 8h2.300M3.400 3.400L5 5M11 11l1.600 1.600M12.600 3.400L11 5M5 11l-1.600 1.600',
  livre: 'M8 4C6.500 2.800 4.500 2.500 2 2.700v10c2.500-.2 4.500.1 6 1.300 1.500-1.200 3.500-1.500 6-1.300v-10C11.500 2.500 9.500 2.800 8 4zM8 4v10',
  bulle: 'M2 3h12v8H7.500L4.500 14v-3H2z',
  plume: 'M13.500 2.500C8 3 5 6 4.300 11.200L2.500 13.800M4.300 11.200c4.500.3 8-2.200 9.200-8.700M6 9.300l4-3.500',
};
/** Commandes et genres de documents, grille de 20. */
const TRACES = {
  menu: 'M3.5 6h13M3.5 10h13M3.5 14h13',
  classeur: 'M5.25 3.75h9.5a2.5 2.5 0 0 1 2.5 2.5v7.5a2.5 2.5 0 0 1-2.5 2.5h-9.5a2.5 2.5 0 0 1-2.5-2.5v-7.5a2.5 2.5 0 0 1 2.5-2.5zM8 3.75v12.5',
  inspecteur: 'M5.25 3.75h9.5a2.5 2.5 0 0 1 2.5 2.5v7.5a2.5 2.5 0 0 1-2.5 2.5h-9.5a2.5 2.5 0 0 1-2.5-2.5v-7.5a2.5 2.5 0 0 1 2.5-2.5zM12 3.75v12.5',
  diviser: 'M5.25 3.75h9.5a2.5 2.5 0 0 1 2.5 2.5v7.5a2.5 2.5 0 0 1-2.5 2.5h-9.5a2.5 2.5 0 0 1-2.5-2.5v-7.5a2.5 2.5 0 0 1 2.5-2.5zM10 3.75v12.5',
  chercher: 'M9 3.75a5.25 5.25 0 1 1 0 10.5 5.25 5.25 0 0 1 0-10.5zM12.9 12.9l3.6 3.6',
  plus: 'M10 4.5v11M4.5 10h11',
  bas: 'M6 8l4 4 4-4',
  haut: 'M6 12l4-4 4 4',
  moins: 'M5 10h10',
  droite: 'M8 6l4 4-4 4',
  gauche: 'M12 6l-4 4 4 4',
  texte: 'M4 5h12M4 8.33h12M4 11.66h12M4 15h7',
  liege: 'M3.5 4h5.5v5H3.5zM11 4h5.5v5H11zM3.5 11h5.5v5H3.5zM11 11h5.5v5H11z',
  plan: 'M3.5 5h1.5M8 5h8.5M5.5 10H7M10 10h6.5M5.5 15H7M10 15h6.5',
  livre: 'M10 5.2C8.4 4 6.2 3.7 3.5 3.9v11.2c2.7-.2 4.9.1 6.5 1.3 1.6-1.2 3.8-1.5 6.5-1.3V3.9C13.8 3.7 11.6 4 10 5.2zM10 5.2v11.2',
  dossier: 'M2.75 6c0-.8.7-1.5 1.5-1.5h3.3l1.7 2h6.5c.8 0 1.5.7 1.5 1.5v6.5c0 .8-.7 1.5-1.5 1.5H4.25c-.8 0-1.5-.7-1.5-1.5z',
  page: 'M5 3.25h6.5L15 6.75v10H5zM7.5 10h5M7.5 13h5',
  vide: 'M5 3.25h6.5L15 6.75v10H5z',
  corbeille: 'M4 5.5h12M8 5.5V3.75h4V5.5M5.5 5.5l.7 11h7.6l.7-11',
  fermer: 'M5.5 5.5l9 9M14.5 5.5l-9 9',
  reduire: 'M5.5 12.5h9',
  agrandir: 'M5.75 5.75h8.5v8.5h-8.5z',
  coche: 'M4.5 10.5l3.5 3.5 7.5-8',
  lien: 'M8.2 11.8l3.6-3.6M9.2 6.6l1.5-1.5a3 3 0 0 1 4.2 4.2l-1.5 1.5M10.8 13.4l-1.5 1.5a3 3 0 0 1-4.2-4.2l1.5-1.5',
  scinder: 'M4 3.5V7.5h12V3.5M4 16.5v-4h12v4M2.5 10h2M7 10h2M11.5 10h2M16 10h1.5',
  note: 'M4 4.5h12M4 7.5h12M4 10.5h7M4 14h5M4 16.5h9',
  bulle: 'M3.5 4h13v9.5h-7L6 16.750V13.5H3.5zM7 7.500h6M7 10h4',
  surligner: 'M6.500 12.200l6.700-7.700 3 2.600-6.700 7.700-3.700.8zM3.500 17h13M12 5.900l3 2.600',
  plusieursdocs: 'M7.5 3.250h5.500l3.500 3.500V13.500h-9zM4 6.500v10h8.500',
  liste: 'M4 5.500h.1M7.500 5.500H16M4 10h.1M7.500 10H16M4 14.500h.1M7.500 14.500H16',
  filtre: 'M3.500 4.500h13L11.750 10.500V15.500L8.250 16.500V10.500z',
  image: 'M3 4.5h14v11H3zM3.5 14l4-4 3 3 2-2 4 4M12.7 7.5h.1',
  horloge: 'M10 3.25a6.75 6.75 0 1 1 0 13.5 6.75 6.75 0 0 1 0-13.5zM10 6.25V10l2.7 1.7',
  focus: 'M4 7.5V4h3.5M12.5 4H16v3.5M16 12.5V16h-3.5M7.5 16H4v-3.5',
  personnage: 'M10 3.75a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM4.25 16.5c.5-3.2 2.7-4.8 5.75-4.8s5.25 1.6 5.75 4.8',
  reglages: 'M4 6.5h6.5M14.5 6.5H16M4 13.5h1.5M9.5 13.5H16M12.5 4.75a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5zM7.5 11.75a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5z',
  exporter: 'M10 12V3.5M6.5 6.5L10 3.2l3.5 3.3M4 11.5v4.75h12V11.5',
  importer: 'M10 3.5V12M6.5 8.8l3.5 3.3 3.5-3.3M4 11.5v4.75h12V11.5',
  ouvrir: 'M7 4H4v12h12v-3M11 4h5v5M16 4l-7 7',
  cadenas: 'M5.25 9h9.500v7.250H5.250zM7 9V6.750a3 3 0 0 1 6 0V9M10 12v1.500',
  signet: 'M6 3.500h8v13l-4-3-4 3z',
  suivi: 'M3.500 4h6.500v12H3.500zM12.500 10h5M15 7.500l2.500 2.500L15 12.500',
  oeil: 'M2.750 10C4.500 6.700 7 5 10 5s5.500 1.700 7.250 5c-1.750 3.300-4.250 5-7.250 5s-5.500-1.700-7.250-5zM10 7.750a2.250 2.250 0 1 1 0 4.500 2.250 2.250 0 0 1 0-4.500z',
  epingle: 'M7 3.500h6M8 3.500v5l-2.500 3h9L12 8.500v-5M10 11.500v5',
  detacher: 'M4 7.500h9v9H4zM7 7.500v-4h9v9h-3',
  etiquette: 'M3.500 4.500v5l7 7 6-6-7-7h-5zM6.700 7.200h.1',
  ecrire: 'M4 16l.8-3.300L13.500 4l2.500 2.500-8.700 8.700zM12 5.500L14.500 8',
  copier: 'M7.500 7.500h9v9h-9zM12.500 7.500v-4h-9v9h4',
  lire: 'M7 4.500v11l8.500-5.500z',
  pause: 'M7 5v10M13 5v10',
  etoile: 'M10 3.250l2.100 4.400 4.800.6-3.500 3.300.9 4.800-4.300-2.400-4.300 2.400.9-4.800-3.500-3.300 4.800-.6z',
  plusieurs: 'M5 10h.01M10 10h.01M15 10h.01',
};
export type Trace = keyof typeof TRACES;
type Chemin = [d: string, plein?: boolean]; const cache = new Map<string, SVGSVGElement>();
export function dessin(chemins: Chemin[], grille = 16, taille = 17, trait = 1.2): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({
    viewBox: `0 0 ${grille} ${grille}`,
    width: taille,
    height: taille,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': trait,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
    'aria-hidden': 'true'
  }))
    s.setAttribute(k, String(v));
  for (const [d, plein] of chemins) {
    const x = document.createElementNS(NS, 'path');
    x.setAttribute('d', d);
    if (plein) x.setAttribute('fill', 'currentColor');
    s.append(x);
  }
  return s;
}
/** Copie d'un dessin déjà fait : le classeur en pose des centaines. */
const copie = (cle: string, faire: () => SVGSVGElement) => {
  let s = cache.get(cle);
  if (!s) cache.set(cle, s = faire());
  return s.cloneNode(true) as SVGSVGElement;
};
export const pic = (n: Trace, taille = 18): SVGSVGElement => copie(`${n}/${taille}`, () => dessin([
  [TRACES[n]]
], 20, taille, n === 'plusieurs' ? 2.4 : 1.5));
const PAGE = TRACES.vide, COIN: Chemin = ['M13.5 12.5h4.5v5.5h-4.5z', true];
/** Contour : vide ; un trait : synopsis ; des lignes : texte ; coin plein : instantané. Une icône choisie remplace le contour. */
export function icone(f: Fiche, inst: boolean): SVGSVGElement {
  const etat = f.genre + (f.vide ? '' : ' texte') + (f.synopsis ? ' synopsis' : '') + (inst ? ' inst' : '') + (f.icone
    ? ' ' + f.icone
    : '');
  return copie(etat, () => {
    const choisie = f.icone && ICONES[f.icone],
      l: Chemin[] = choisie ? [
        [choisie]
      ] : f.genre === 'media' ? [
        [TRACES.image]
      ] : f.genre === 'dossier' ? [
        [TRACES.dossier],
        ...(f.vide ? [] : [['M6.5 11.5h7'] as Chemin])
      ] : f.vide ? [[PAGE], ...(f.synopsis ? [['M7.5 11h5'] as Chemin] : [])] : [[TRACES.page]];
    const s = choisie ? dessin(inst ? [
      ...l,
      ['M11 10.5h3.5V15H11z', true]
    ] : l) : dessin(inst ? [...l, COIN] : l, 20, 17, 1.4);
    s.dataset.etat = etat;
    return s;
  });
}
/** La marque de Catulla. */
export function marque(taille = 76): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({
    viewBox: '0 0 256 256',
    width: taille,
    height: taille,
    role: 'img',
    'aria-label': 'Catulla'
  }))
    s.setAttribute(k, String(v));
  for (const [b, a] of [
    ['rect', { x: 12, y: 12, width: 232, height: 232, rx: 52, fill: '#2f4842' }],
    [
      'path',
      {
        d: 'M172 88.5a64 64 0 1 0 0 79',
        fill: 'none',
        stroke: '#f3ead8',
        'stroke-width': 22,
        'stroke-linecap': 'round'
      }
    ],
    [
      'path',
      {
        d: 'M204 128H122M139 113l-17 15 17 15',
        fill: 'none',
        stroke: '#d9895b',
        'stroke-width': 12,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }
    ]
  ] as const) {
    const x = document.createElementNS(NS, b);
    for (const [k, v] of Object.entries(a)) x.setAttribute(k, String(v));
    s.append(x);
  }
  return s;
}
