// À droite de l'écran de compilation : tout ce qui se règle dans une présentation, une page de réglages à la fois.
// Une page ne garde rien : elle lit la présentation, et chaque geste passe par `regler`, qui en change une copie propre au projet.
import { champsAllure, styles } from './feuille.ts';
import { STYLES_PARA, TAILLES_IMAGE, type TailleImage } from './schema.ts';
import type { Allure } from './styles.ts';
import { h } from './dom.ts';
import { pic } from './icones.ts';
import * as M from './manettes.ts';
import { alineas, carte, dessiner, feuillet, ouverture, signe, type Dessins } from './miniature.ts';
import * as O from './ouvertures.ts';
import {
  ILLUSTRATIONS, LIVRE, miseEnPageDe, type Aligne, type Compilation, type Element, type Filet, type Format,
  type Illustrations, type MiseEnPage, type Montree, type PlaceNotes, type Remplacement, type Trois
} from './compilation.ts';
import type { Prise } from './feuilleter.ts';
import { t, type Cle } from './textes.ts';

const T = t as (c: string, v?: Record<string, string | number>) => string;
export type Nom = 'tout' | 'galerie' | 'livre' | 'ouvertures' | 'element' | 'scenes' | 'texte' | 'styles' | 'page'
  | 'sortes'
  | 'notes'
  | 'table' | 'fichier' | 'bandes' | 'composer' | 'remplacements' | 'image';
/** Une page de réglages. `quoi` : l'élément, la bande, le type ou l'image (`doc/rang`) choisis ; `mep` : la mise en page visée. */
export interface Page { nom: Nom; quoi?: string; mep?: string }
export interface Type { id: string; nom: string }
export interface Atelier {
  c: Compilation;
  format(): Format;
  /** Toutes les présentations, chacune avec les retouches que ce projet lui a faites. */
  presentations(): Format[];
  /** Donne une autre présentation à la sortie en cours. */
  choisir(id: string): void;
  /** Change la présentation en cours. `redessine` : le panneau se refait ; faux pendant une frappe. */
  regler(f: (f: Format) => void, redessine?: boolean): void;
  /** Un réglage du projet, hors présentation, a changé. */
  change(redessine?: boolean): void;
  aller(p: Page): void;
  page(): Page;
  image(): Promise<string | null>;
  couverture: { noms: M.Paire[]; choisir(): void };
  familles: string[];
  variables: string[];
  dessins: Dessins;
  types: Type[];
  /** Combien de textes de chaque type entrent dans le livre. */
  comptes(): Map<string, number>;
  pages(): number | null;
  /** Les images que le livre montre, d'après le dernier aperçu. */
  images(): Montree[];
  /** Change la taille d'une image dans son texte. */
  retailler(i: Montree, taille: TailleImage): void;
  projet: { titre: string; auteur: string };
  lecture: boolean
}
export const pagine = (a: Atelier) => ['pdf', 'docx', 'odt'].includes(a.c.sortie);
const numerique = (a: Atelier) => a.c.sortie === 'epub' || a.c.sortie === 'html',
  allure = (a: Atelier) => pagine(a) || numerique(a);
const pt = '\u202fpt'.trim(), pour = '%', mm = 'mm',
  CASSES: M.Paire[] = (['normale', 'petitesCapitales', 'majuscules'] as const).map(x => [x, t(`ca_${x}`)]),
  PAPIERS: [Cle, number, number][] = [
    [
      'pa_poche', 108, 177
    ], [
      'pa_petit', 129, 198
    ], ['pa_livre', 140, 205], ['pa_moyen', 152, 229], ['pa_grand', 155, 240], ['pa_a5', 148, 210], ['pa_a4', 210, 297],
    ['pa_letter', 215.9, 279.4]
  ];

/** Les lignes de la page de titre, et le champ que chacune montre. */
const TITRE: Record<string, typeof LIVRE[number]> = {
  'pt-titre': 'titre', 'pt-soustitre': 'sousTitre', 'pt-auteur': 'auteur', 'pt-auteur-haut': 'auteur',
  'pt-serie': 'serie', 'pt-tome': 'serie'
};
/** Le champ où mettre le clavier en arrivant sur une page. */
export const champDe = (p: Page) => p.nom === 'livre' && TITRE[p.quoi ?? ''] || '';
const adresseDe = (x: Montree | undefined) => x && x.rang !== null ? `${x.doc}/${x.rang}` : undefined;
/** L'image dont une page parle, et sa place parmi celles du livre. */
const imageDe = (a: Atelier, p: Page): [Montree | undefined, number] => {
  const i = p.quoi ? a.images().findIndex(x => adresseDe(x) === p.quoi) : -1;
  return [a.images()[i], i];
};
/** Le texte où se trouve l'image dont parle cette page. */
export const texteDeLImage = (a: Atelier, p: Page) => imageDe(a, p)[0]?.doc;
/** La première image qui manquera de netteté sur le papier. */
export const pageFloue = (a: Atelier): Page => ({ nom: 'image', quoi: adresseDe(a.images().find(x => !x.fine)) });
/** Où mène un clic dans la page. */
export function pageDe(a: Atelier, p: Prise): Page {
  const f = a.format(), mep = p.m ? f.misesEnPage[Number(p.m)]?.id : undefined;
  switch (p.e) {
    case 'numero':
    case 'titre':
    case 'suite':
    case 'ornement':
    case 'filets': return { nom: 'element', quoi: p.e, mep };
    case 'lettrine': return { nom: 'element', quoi: 'debut', mep };
    case 'separateur': return { nom: 'scenes' };
    case 'table': return { nom: numerique(a) ? 'fichier' : 'table' };
    case 'couverture': return { nom: 'fichier' };
    case 'tete': return { nom: 'bandes', quoi: 'haut' };
    case 'pied': return { nom: 'bandes', quoi: 'bas' };
    case 'page': return { nom: 'page' };
    case 'corps': return { nom: 'texte' };
    case 'appel': return { nom: 'notes' };
    case 'image':
    case 'legende': return { nom: 'image', quoi: adresseDe(a.images()[Number(p.m)]) };
    default: return p.e.startsWith('pt-') ? { nom: 'livre', quoi: p.e } : { nom: 'styles', quoi: p.e };
  }
}
/** Ce que l'aperçu montre, et entoure sauf pour les ouvertures toutes faites, pendant que cette page est ouverte. */
export function priseDe(a: Atelier, p: Page): Prise | null {
  const f = a.format(), rang = () => {
    const m = cible(f, p.mep), i = m ? f.misesEnPage.indexOf(m) : -1;
    return i < 0 ? '' : String(i);
  };
  if (p.nom === 'element')
    return p.quoi === 'espaces' ? null : { e: p.quoi === 'debut' ? 'lettrine' : p.quoi!, m: rang() };
  if (p.nom === 'livre') return f.pageDeTitre === 'aucune' ? null : { e: p.quoi ?? 'pt-titre', m: '' };
  if (p.nom === 'scenes') return { e: 'separateur', m: '' };
  if (p.nom === 'image') { const i = imageDe(a, p)[1]; return { e: 'image', m: i < 0 ? '' : String(i) }; }
  if (p.nom === 'bandes' && p.quoi !== 'debut') return { e: p.quoi === 'bas' ? 'pied' : 'tete', m: '' };
  if (p.nom === 'styles' && p.quoi) return { e: p.quoi, m: '' };
  if (p.nom === 'ouvertures') {
    const m = cible(f, p.mep), l = m ? O.lignes(m)[0] : undefined;
    return l ? { e: l, m: rang() } : null;
  }
  return p.nom === 'table' ? { e: 'table', m: '' } : null;
}
export const nomPrise = (p: Prise): string => T({
  numero: 'el_numero',
  titre: 'el_titre',
  suite: 'el_suite',
  ornement: 'el_ornement',
  filets: 'el_filets',
  lettrine: 'el_debut',
  image: 'ig_image', ...Object.fromEntries(Object.entries(TITRE).map(([k, v]) => [k, `li_${v}`])),
  separateur: 'pr_scenes', tete: 'bd_haut_nom', pied: 'bd_bas_nom', table: 'pr_table'
}[p.e] ?? p.e) || p.e;
const cible = (f: Format, mep?: string) => f.misesEnPage.find(m => m.id === mep) ?? O.chapitreDe(f);

// ——— En arrivant : tout ce qui se règle, avec sa valeur d'aujourd'hui ———
const joindre = (l: (string | false | null | undefined)[]) => l.filter(Boolean).join(', ');
export function rubriques(a: Atelier): Nom[] {
  return [
    'livre', 'ouvertures', 'scenes', ...(pagine(a) ? ['bandes', 'page'] as const : allure(a) ? ['texte'] as const : []),
    'sortes', ...(allure(a) && a.images().length ? [
      'image'
    ] as const : []), 'notes', ...(numerique(a) ? [] : ['table'] as const), 'remplacements',
    ...(numerique(a) ? ['fichier'] as const : [])
  ];
}
/** Cette page a-t-elle un sens pour la sortie choisie ? */
export const existe = (a: Atelier, p: Page): boolean => p.nom === 'tout'
  || p.nom === 'galerie'
  || p.nom === 'element'
  || (p.nom === 'styles' || p.nom === 'image') && allure(a)
  || p.nom === 'composer' && pagine(a) || p.nom === 'texte' && pagine(a) || rubriques(a).includes(p.nom);
const nomSigne = (s: O.Signe, texte: string) => s === 'autre' ? texte.trim() || t('co_aucun') : t(`si_${s}`);
function valeur(a: Atelier, n: Nom): string {
  const f = a.format(), c = a.c, m = O.chapitreDe(f), k = f.table;
  switch (n) {
    case 'livre': return joindre([c.livre.titre || a.projet.titre, c.livre.auteur || a.projet.auteur]);
    case 'ouvertures': {
      const x = m && O.modeleDe(m, f.texte.corps), n = m && O.lireNumero(m);
      return joindre([
        ...(x ? [
          t(`ou_${x}`)
        ] : [!!n && n.place !== 'rien' && O.numeroEcrit(n), !!m?.titre && t('el_titre').toLowerCase()]),
        !!m?.lettrine && t('ou_lettrine').toLowerCase()
      ]) || t('ou_perso');
    }
    case 'scenes': return nomSigne(O.signeEntre(f), O.scenesDe(f)[0]?.separateur ?? '');
    // Une liseuse met sa police, sauf celle qui voyage dans le livre ; la taille est toujours au lecteur.
    case 'texte': return joindre([
      a.c.sortie === 'epub' && !f.numerique?.polices ? t('te_liseuse') : f.texte.police,
      f.texte.justifie && t('te_justifie').toLowerCase()
    ]);
    case 'page': return joindre([
      `${Math.round(f.page.largeur)} × ${Math.round(f.page.hauteur)}\u00a0mm`,
      `${f.texte.police} ${f.texte.corps.toLocaleString('fr-FR')}`
    ]);
    case 'bandes': {
      const { tete, tetePaire, pied, piedPaire } = f.entetes,
        tous = [...tetePaire, ...tete, ...piedPaire, ...pied].join(' '),
        l = O.CONTENUS.filter(x => x !== 'rien'
          && (tous.includes(O.VARIABLES[x]) || x === 'livre' && tous.includes('{titre'))).map(x => t(`bd_${x}`));
      return l.length
        ? l.map((x, i) => i ? x.toLowerCase() : x).join(', ')
        : tous.trim() ? t('bd_compose') : t('co_aucun');
    }
    case 'sortes': {
      const n = a.comptes();
      return a.types.filter(x => n.get(x.id)).map(x => x.nom).join(', ') || t('co_aucune');
    }
    case 'image': return t('ig_combien', { n: a.images().length });
    case 'notes': return c.options.sansNotes ? t('cp_sans_notes') : t(`no_${f.notes}`);
    case 'table': return k.active ? t(k.fin ? 'ta_a_la_fin' : 'ta_au_debut') : t('co_aucune');
    case 'remplacements': {
      const n = [...c.remplacements, ...f.remplacements].filter(r => r.actif && r.de).length;
      return n ? t('re_combien', { n }) : t('co_aucun');
    }
    case 'fichier': {
      const x = joindre([
        !!c.couverture && t('co_couverture').toLowerCase(), k.active && t('pr_table').toLowerCase(),
        !!f.numerique?.polices && t('nu_incluses'), !!f.numerique?.css.trim() && t('nu_feuille')
      ]);
      return x ? x[0].toUpperCase() + x.slice(1) : t('nu_ordinaire');
    }
    default: return '';
  }
}
/** Les présentations livrées, dans l'ordre où la galerie les montre : des livres, puis des tirages de travail. */
export const LIVREES = {
  lire: ['numerique', 'classique', 'moderne', 'orne', 'poche', 'grands', 'livre'],
  envoyer: ['manuscrit-fr', 'manuscrit-us', 'epreuve', 'synopsis']
};
/** Une présentation en quelques mots : les nôtres ont leur phrase, les autres disent leur papier et leur police. */
const decrire = (f: Format) => f.integre
  ? T(`fd_${f.id}`)
  : `${Math.round(f.page.largeur)} × ${Math.round(f.page.hauteur)}\u00a0mm, ${f.texte.police}`;
function galerie(a: Atelier): Node[] {
  const l = a.presentations(), ici = a.format().id, groupe = (titre: Cle, v: Format[]) => v.length ? [
    h('h4', {}, t(titre)),
    M.tuiles(t(titre), 'presentations', v.map(f => ({
      cle: f.id, nom: f.nom, aide: decrire(f), dessin: feuillet(f, a.dessins, 94)
    })), ici, a.choisir)
  ] : [], nos = (ids: string[]) => ids.map(i => l.find(f => f.id === i)).filter(f => !!f);
  return [
    ...groupe('ga_lire', nos(LIVREES.lire)), ...groupe('ga_envoyer', nos(LIVREES.envoyer)),
    ...groupe('ga_miennes', l.filter(f => !f.integre))
  ];
}
/** La présentation choisie, en tête : ce que devient le livre, quel que soit le fichier. */
const choisie = (a: Atelier) => {
  const f = a.format();
  return h('button', {
    type: 'button', class: 'presentee', 'data-cle': 'co_changer',
    onclick: () => a.aller({ nom: 'galerie' })
  }, h('span', {
    'aria-hidden': 'true',
    'data-format': f.id
  }, feuillet(f, a.dessins, 98)), h('span', {}, h('b', {}, f.nom), h(
    'small',
    {},
    decrire(f)
  ), h('span', { class: 'changer' }, t('co_changer'))));
};
const tout = (a: Atelier): Node[] => [
  choisie(a),
  h('h4', {}, t('co_reglages')),
  h('div', { class: 'rubriques' }, ...rubriques(a).map(n => h('button', {
    type: 'button', class: 'rubrique', 'data-rubrique': n,
    onclick: () => a.aller(n === 'bandes' ? { nom: n, quoi: 'haut' } : { nom: n })
  }, h('span', {}, h('b', {}, T(`pr_${n}`)), h('small', {}, valeur(a, n))), pic('droite', 15))))
];

// ——— Titre et auteur ———
function livre(a: Atelier): Node[] {
  const l = a.c.livre, aides: Partial<Record<typeof LIVRE[number], string>> = {
    titre: a.projet.titre, auteur: a.projet.auteur, titreCourt: l.titre || a.projet.titre, date: '2026',
    sujets: t('li_sujets_aide'), isbn: '978-…'
  }, f = a.format();
  return [
    ...LIVRE.flatMap(k => {
      // Le tome et sa note ne paraissent qu'avec une série, sans refaire le champ que l'on tape.
      const serie = k !== 'serie' ? [] : [h('div', { class: 'tomes', hidden: !l.serie.trim() },
        M.pas(t('li_tome'), l.tome, { min: 1, max: 999, pas: 1 }, v => { l.tome = v; a.change(); }, 'tome'),
        M.oui(t('li_serie_page'), !l.serieCachee, v => { l.serieCachee = !v; a.change(); }, 'seriePage'),
        M.note(t('li_serie_aide')))];
      return [M.texte(t(`li_${k}`), l[k], v => {
        l[k] = v;
        for (const x of serie) x.hidden = !v.trim();
        a.change(false);
      }, k, { aide: aides[k], long: k === 'coordonnees' || k === 'description' }), ...serie];
    }),
    M.note(t('li_aide')), M.trait(),
    M.choix(t('ft_page_titre'), f.pageDeTitre, (['aucune', 'manuscrit', 'soumission', 'livre'] as const).map(x => [
      x,
      t(`pt_${x}`)
    ]), v => a.regler(f => { f.pageDeTitre = v as 'livre'; }), 'pageDeTitre'),
    M.texte(t('te_fin'), f.fin, v => a.regler(f => { f.fin = v; }, false), 'fin', { aide: t('te_fin_aide') })
  ];
}

// ——— Ouverture des chapitres ———
/** Un réglage d'ouverture vaut pour tout ce qui s'ouvre comme la mise en page visée. */
const ouvrir = (a: Atelier, mep: string | undefined, g: (m: MiseEnPage) => void, redessine = true) => a.regler(f => {
  const m = cible(f, mep);
  if (m) for (const x of O.groupe(f, m)) g(x);
}, redessine);
function ouvertures(a: Atelier, p: Page): Node[] {
  const f = a.format(), m = cible(f, p.mep);
  if (!m) return [M.note(t('ou_rien'))];
  const corps = f.texte.corps, actif = O.modeleDe(m, corps) ?? '';
  return [
    M.tuiles(t('pr_ouvertures'), 'ouvertures', O.MODELES.map(n => {
      const x = structuredClone(m);
      if (O.lireNumero(x)?.place === 'rien')
        O.ecrireNumero(x, { place: 'dessus', devant: '', forme: '', derriere: '' });
      O.appliquer(x, n, corps, false);
      return {
        cle: n, nom: t(`ou_${n}`),
        dessin: h('span', {}, ouverture(x, f, a.dessins, t('mi_titre'), 7), ...alineas(1, x, f))
      };
    }), actif, v => ouvrir(a, p.mep, x => O.appliquer(x, v as O.Modele, corps, pagine(a)))),
    M.rang(t('ou_lettre'), M.groupe(t('ou_lettre'), m.lettrine ? 'oui' : 'non', [
      ['non', t('ou_simple')], ['oui', t('ou_lettrine')]
    ], v => ouvrir(a, p.mep, x => { x.lettrine = v === 'oui' ? 3 : 0; }), 'lettrine')),
    M.trait(),
    M.lien(t('ou_detail'), 'ou_detail', () => a.aller({ nom: 'element', quoi: O.lignes(m)[0] ?? 'titre', mep: p.mep }))
  ];
}
let brut = false;
function element(a: Atelier, p: Page): Node[] {
  const f = a.format(), m = cible(f, p.mep), quoi = p.quoi ?? 'numero';
  if (!m) return [M.note(t('ou_rien'))];
  const ici = O.lignes(m), va = (g: (m: MiseEnPage) => void, redessine = true) => ouvrir(a, p.mep, g, redessine),
    // Le numéro et la présence du titre sont propres à chacun : un prologue n'en prend pas un parce que le chapitre change le sien.
    memes = (g: (m: MiseEnPage) => void, redessine = true) => {
      const k = O.cle([m.titre, m.prefixe, m.suffixe]);
      va(x => { if (x.id === m.id || O.cle([x.titre, x.prefixe, x.suffixe]) === k) g(x); }, redessine);
    };
  const l: M.Paire[] = [
    ['ornement', t('el_ornement')], ['filets', t('el_filets')], ['numero', t('el_numero')], ['titre', t('el_titre')],
    ...(ici.includes('suite') || quoi === 'suite' ? [['suite', t('el_suite')] as const] : []), ['debut', t('el_debut')],
    ['espaces', t('el_espaces')]
  ];
  return [
    M.puces(allure(a) ? l : l.filter(x => ['numero', 'titre'].includes(x[0])), quoi, v => a.aller({ ...p, quoi: v })),
    ...(quoi === 'numero'
      ? numero()
      : quoi === 'titre' ? titre() : quoi === 'suite' ? ligne('suite') : quoi === 'ornement'
        ? ornement()
        : quoi === 'filets' ? filets() : quoi === 'debut' ? debut() : espaces())
  ];
  function ligne(r: O.Role): Node[] {
    const e = O.elementDe(m!, r), pose = (x: Partial<Element>) => va(y => O.poserElement(y, r, x));
    if (!allure(a)) return [M.choix(t('fs_casse'), e.casse, CASSES, v => pose({ casse: v as 'normale' }), 'casse')];
    return [
      M.police(t('te_police'), e.police, a.familles, v => pose({ police: v }), 'police', t('el_police_titres')),
      M.pas(t('mn_taille'), e.taille, { min: 5, max: 144, pas: 1, unite: pt }, v => pose({ taille: v }), 'taille'),
      M.graisse(e.gras, e.italique, pose, 'graisse'),
      M.choix(t('fs_casse'), e.casse, CASSES, v => pose({ casse: v as 'normale' }), 'casse'),
      M.pas(t('mn_ecart'), e.ecart, { min: -10, max: 100, pas: 1, unite: pour }, v => pose({ ecart: v }), 'ecart'),
      M.place(t('mn_place'), e.aligne, v => pose({ aligne: v as Aligne }), 'aligne'),
      M.couleur(t('mn_couleur'), e.couleur, v => pose({ couleur: v }), 'couleur'),
      M.pas(t('mn_dessous'), e.apres, { min: 0, max: 200, pas: 1, unite: pt }, v => pose({ apres: v }), 'apres')
    ];
  }
  function numero(): Node[] {
    const c = O.lireNumero(m!),
      fin = [M.oui(t('fs_reprise'), m!.reprise, v => memes(x => { x.reprise = v; }), 'reprise')];
    if (!c || brut) return [
      M.texte(t('fs_prefixe'), m!.prefixe, v => memes(x => { x.prefixe = v; }, false), 'prefixe', { long: true }),
      M.texte(t('fs_suffixe'), m!.suffixe, v => memes(x => { x.suffixe = v; }, false), 'suffixe', { long: true }),
      M.note(t('fs_nombres', { a: '{n}', b: '{n:ROMAIN}', c: '{n:Mot}', d: '{n:ordinal}', e: '{n:lettre}' })),
      ...(c ? [M.lien(t('el_simple'), 'el_simple', () => { brut = false; a.aller(p); })] : []), M.trait(),
      ...(ici.includes('numero') ? ligne('numero') : []), M.trait(), ...fin
    ];
    const ecrit = (x: Partial<O.Compte>, redessine = true) => memes(y => {
      const d = O.lireNumero(y);
      if (d) O.ecrireNumero(y, { ...d, ...x });
    }, redessine);
    return [
      M.choix(t('el_compte'), c.place === 'rien' ? '-' : c.forme, [
        ['-', t('nb_aucun')],
        ...O.FORMES.map(x => [x, T(`nb_${x}`)] as const)
      ], v => v === '-' ? ecrit({
        place: 'rien'
      }) : ecrit({ place: c.place === 'rien' ? 'dessus' : c.place, forme: v }), 'compte'),
      ...(c.place === 'rien' ? [] : [
        M.texte(t('el_devant'), c.devant, v => ecrit({ devant: v.replace(/[{}\n]/g, '').trim() }, false), 'devant'),
        ...(c.derriere || /^ordinale?$/i.test(c.forme) ? [
          M.texte(t('el_derriere'), c.derriere, v => ecrit({
            derriere: v.replace(/[{}\n]/g, '').trim()
          }, false), 'derriere')
        ] : []),
        ...(m!.titre ? [
          M.choix(t('el_place'), c.place, (['dessus', 'ligne', 'dessous'] as const).map(x => [
            x,
            t(`el_${x}`)
          ]), v => ecrit({
            place: v as O.Place
          }), 'place')
        ] : []),
        M.trait(), ...(c.place === 'ligne' ? [M.note(t('el_meme_ligne'))] : ligne('numero')), M.trait(), ...fin
      ]),
      M.lien(t('el_brut'), 'el_brut', () => { brut = true; a.aller(p); })
    ];
  }
  function titre(): Node[] {
    return [
      M.oui(t('fs_titre_montrer'), m!.titre, v => memes(x => O.montrerTitre(x, v)), 'titre'),
      ...(m!.titre || O.lireNumero(m!)?.place === 'ligne' ? [M.trait(), ...ligne('titre')] : [])
    ];
  }
  function ornement(): Node[] {
    const o = m!.ornement, pose = (x: object) => va(y => {
      y.ornement = { ...(y.ornement ?? { ...O.NOUVEL_ORNEMENT, aligne: y.aspect.aligne }), ...x };
    });
    return [
      M.tuiles(t('el_ornement'), 'signaux', [
        { cle: '', nom: t('co_aucun'), dessin: h('span', {}, '\u00a0') },
        ...[
          'fleuron', 'losange', 'vague'
        ].map(d => ({ cle: d, nom: t(`si_${d}` as 'si_fleuron'), dessin: dessiner(d, f, a.dessins) })),
        ...Object.keys(f.images ?? {}).map(k => ({
          cle: `image:${k}`,
          nom: t('si_celle_ci'),
          dessin: dessiner(`image:${k}`, f, a.dessins)
        })),
        { cle: '+', nom: t('si_image'), dessin: pic('image', 20) }
      ], o?.dessin ?? '', v => {
        if (!v) va(y => {
          delete y.ornement;
        }); else if (v !== '+') pose({ dessin: v }); else void a.image().then(d => {
          if (d) pose({ dessin: d });
        });
      }),
      ...(o ? [
        M.choix(t('el_place'), o.place, (['haut', 'numero', 'titre'] as const).map(x => [
          x,
          t(`or_${x}`)
        ]), v => pose({ place: v }), 'place'),
        M.pas(t('mn_taille'), o.taille, {
          min: 30,
          max: 500,
          pas: 10,
          unite: pour
        }, v => pose({ taille: v }), 'taille'),
        M.place(t('mn_place'), o.aligne, v => pose({ aligne: v }), 'aligne'),
        ...(o.dessin.startsWith('image:') ? [] : [
          M.couleur(t('mn_couleur'), o.couleur, v => pose({ couleur: v }), 'couleur')
        ]),
        M.pas(t('mn_dessous'), o.apres, { min: 0, max: 200, pas: 1, unite: pt }, v => pose({ apres: v }), 'apres')
      ] : [])
    ];
  }
  function filets(): Node[] {
    return (['filetHaut', 'filetBas'] as const).flatMap((k, i) => {
      const x = m![k], pose = (v: Partial<Filet>) => va(y => { y[k] = { ...(y[k] ?? O.NOUVEAU_FILET), ...v }; });
      return [
        ...(i ? [M.trait()] : []),
        M.oui(t(i ? 'el_trait_bas' : 'el_trait_haut'), !!x, v => {
          if (v) pose({}); else va(y => { delete y[k]; });
        }, k),
        ...(x ? [
          M.pas(t('mn_longueur'), x.longueur, {
            min: 3,
            max: 100,
            pas: 5,
            unite: pour
          }, v => pose({ longueur: v }), k + 'Longueur'),
          M.pas(t('mn_epaisseur'), x.epaisseur, {
            min: .25,
            max: 8,
            pas: .25,
            unite: pt
          }, v => pose({ epaisseur: v }), k + 'Epaisseur'),
          M.pas(t('mn_distance'), x.espace, {
            min: 0,
            max: 100,
            pas: 1,
            unite: pt
          }, v => pose({ espace: v }), k + 'Espace'),
          M.couleur(t('mn_couleur'), x.couleur, v => pose({ couleur: v }), k + 'Couleur')
        ] : [])
      ];
    });
  }
  function debut(): Node[] {
    const n = m!.lettrine ?? 0;
    return [
      M.rang(t('ou_lettre'), M.groupe(t('ou_lettre'), n ? 'oui' : 'non', [
        ['non', t('ou_simple')], ['oui', t('ou_lettrine')]
      ], v => va(x => { x.lettrine = v === 'oui' ? 3 : 0; }), 'lettrine')),
      ...(n ? [M.pas(t('el_hauteur'), n, { min: 2, max: 6, pas: 1, unite: t('mn_lignes') }, v => va(x => {
        x.lettrine = v;
      }), 'hauteur')] : []),
      M.pas(t('fs_mots'), m!.premiersMots, { min: 0, max: 20, pas: 1, unite: t('mn_mots') }, v => va(x => {
        x.premiersMots = Math.round(v);
      }), 'premiersMots'),
      ...(n ? [] : [M.oui(t('fs_alinea'), m!.alineaPremier, v => va(x => { x.alineaPremier = v; }), 'alineaPremier')]),
      ...(numerique(a) && n ? [M.note(t('el_lettrine_aide'))] : [])
    ];
  }
  function espaces(): Node[] {
    return [
      m!.saut === 'aucun'
        ? M.pas(t('el_dessus_titre'), m!.aspect.avant, { min: 0, max: 400, pas: 2, unite: pt }, v => va(x => {
          x.aspect.avant = v;
        }), 'avant')
        : M.pas(t('el_dessus_titre'), m!.blancs, { min: 0, max: 40, pas: 1, unite: t('mn_lignes') }, v => va(x => {
          x.blancs = Math.round(v);
        }), 'blancs'),
      M.pas(t('el_avant_texte'), m!.aspect.apres, { min: 0, max: 400, pas: 2, unite: pt }, v => va(x => {
        x.aspect.apres = v;
      }), 'avantTexte'),
      M.trait(),
      M.choix(t('fs_saut'), m!.saut, sauts(a), v => va(x => { x.saut = v as 'page'; }), 'saut')
    ];
  }
}
const sauts = (a: Atelier): M.Paire[] => (pagine(a) ? [
  'aucun', 'page', 'belle'
] as const : ['aucun', 'page'] as const).map(x => [
  x,
  t(`sa_${x}`)
]);

// ——— Entre deux scènes ———
function scenes(a: Atelier): Node[] {
  const f = a.format(), s = O.signeEntre(f), m = O.scenesDe(f)[0],
    k = f.coupure ?? { taille: 100, espace: .5, lignesVides: false }, pose = (x: object) => a.regler(f => {
      f.coupure = { ...(f.coupure ?? { taille: 100, espace: .5, lignesVides: false }), ...x };
    }), dessine = !['blanc', 'autre'].includes(s) && !O.TEXTES[s],
    prendre = (v: O.Signe, main: boolean) => {
      const va = (d = '') => a.regler(f => main ? O.poserMain(f, v, d) : O.poserSigne(f, v, d));
      if (v === 'image') void a.image().then(d => { if (d) va(d); }); else va();
    };
  return [
    M.tuiles(t('pr_scenes'), 'signaux', O.SIGNES.map(x => ({
      cle: x, nom: t(`si_${x}`),
      dessin: x === 'image'
        ? s === 'image' ? signe(s, m?.dessin ?? '', '', f, a.dessins) : pic('image', 20)
        : signe(x, '', '', f, a.dessins)
    })), s, v => prendre(v as O.Signe, false)),
    M.texte(t('si_autre'), s === 'autre' ? m?.separateur ?? '' : '', v => a.regler(f => {
      O.poserSigne(f, v.trim() ? 'autre' : 'blanc', '', v);
    }, false), 'autreSigne', { aide: '~' }),
    ...(s === 'blanc' && allure(a) ? [M.choix(t('si_main'), O.signeMain(f), [
      ...(['asterisque', 'trois', 'asterisme', 'fleuron', 'losange', 'vague'] as const).map(x => [
        x,
        t(`si_${x}`)
      ] as const),
      ...(['autre', 'image'].includes(O.signeMain(f)) ? [
        [O.signeMain(f), nomSigne(O.signeMain(f), f.separateur)] as const
      ] : [])
    ], v => prendre(v as O.Signe, true), 'signeMain')] : []),
    ...(!allure(a) ? [] : [
      M.trait(),
      ...(s === 'blanc' && !f.dessin ? [] : [
        M.pas(t('mn_taille'), k.taille, { min: 30, max: 500, pas: 10, unite: pour }, v => pose({ taille: v }), 'taille')
      ]),
      ...(s === 'blanc' ? [] : [
        M.pas(t('si_autour'), k.espace, {
          min: 0,
          max: 8,
          pas: .5,
          unite: t('mn_lignes')
        }, v => pose({ espace: v }), 'espace')
      ]),
      M.oui(t('si_sans_retrait'), k.sansRetrait ?? (m ? !m.alineaPremier : false), v => pose({
        sansRetrait: v
      }), 'sansRetrait')
    ]),
    M.oui(t('si_vides'), k.lignesVides, v => pose({ lignesVides: v }), 'lignesVides'),
    M.note(t('si_vides_aide')),
    ...(dessine && !allure(a) ? [M.note(t('si_ecrit', { s: m?.separateur ?? '' }))] : [])
  ];
}

// ——— Page et texte ———
const volets = (a: Atelier, v: 'page' | 'texte') => pagine(a) ? [
  M.puces([['page', t('pa_page')], ['texte', t('pr_texte')]], v, n => a.aller({
    nom: n as 'page'
  }))
] : [];
function texte(a: Atelier): Node[] {
  const f = a.format(),
    x = f.texte, pose = (y: Partial<Format['texte']>) => a.regler(f => { Object.assign(f.texte, y); }),
    epub = a.c.sortie === 'epub', dedans = !epub || !!f.numerique?.polices,
    // Une police choisie voyage avec le livre numérique : sans son fichier, la liseuse mettrait la sienne.
    choisir = (g: (f: Format) => void, polices = true) => a.regler(f => {
      g(f);
      if (epub) f.numerique = { css: '', ouvre: 'chapitre', ...f.numerique, polices };
    });
  return [
    ...volets(a, 'texte'),
    M.police(
      t('te_police'),
      dedans ? x.police : '',
      a.familles,
      v => choisir(f => { if (v) f.texte.police = v; }, !!v),
      'te_police',
      epub ? t('te_liseuse') : undefined
    ),
    M.police(t('te_titres'), dedans ? f.policeTitres : '', a.familles, v => choisir(f => {
      f.policeTitres = v;
    }, dedans || !!v), 'te_titres', t('te_comme')),
    ...(numerique(a) ? [] : [
      M.pas(t('mn_taille'), x.corps, { min: 5, max: 48, pas: .5, unite: pt }, v => pose({ corps: v }), 'corps')
    ]),
    M.pas(t('te_interligne'), x.interligne, { min: .8, max: 4, pas: .05 }, v => pose({ interligne: v }), 'interligne'),
    M.pas(t('te_alinea'), x.alinea, { min: 0, max: 60, pas: .5, unite: mm }, v => pose({ alinea: v }), 'alinea'),
    M.pas(t('te_apres'), x.apres, { min: 0, max: 72, pas: 1, unite: pt }, v => pose({ apres: v }), 'apres'),
    M.trait(),
    M.oui(t('te_justifie'), x.justifie, v => pose({ justifie: v }), 'justifie'),
    M.oui(t('te_cesure'), x.cesure, v => pose({ cesure: v }), 'cesure'),
    M.note(t(epub ? 'nu_polices_aide' : 'te_aide')),
    ...(a.c.sortie !== 'pdf' ? [] : [
      M.trait(), M.oui(t('te_grille'), !!x.grille, v => a.regler(f => {
        if (v) f.texte.grille = true; else delete f.texte.grille;
      }), 'grille'),
      M.note(t('te_grille_aide'))
    ]),
    M.trait(), M.lien(t('te_styles'), 'te_styles', () => a.aller({ nom: 'styles', quoi: 'citation' }))
  ];
}
function page(a: Atelier): Node[] {
  const f = a.format(), p = f.page, pose = (x: Partial<Format['page']>) => a.regler(f => { Object.assign(f.page, x); }),
    k = PAPIERS.find(x => Math.abs(x[1] - p.largeur) < .2 && Math.abs(x[2] - p.hauteur) < .2)?.[0] ?? '',
    marge = (nom: Cle, c: 'haut' | 'bas' | 'interieur' | 'exterieur') => M.pas(t(nom), p[c], {
      min: 0, max: Math.floor(.4 * (c === 'haut' || c === 'bas' ? p.hauteur : p.largeur)), pas: 1, unite: mm
    }, v => pose({ [c]: v }), c), n = a.pages(), chapitres = f.misesEnPage.filter(m => m.saut !== 'aucun');
  return [
    ...volets(a, 'page'),
    M.choix(t('pa_papier'), k, [...PAPIERS.map(x => [x[0], t(x[0])] as const), ['', t('pa_libre')]], v => {
      const x = PAPIERS.find(y => y[0] === v);
      if (x) pose({ largeur: x[1], hauteur: x[2] }); else pose({ largeur: p.largeur + 1 });
    }, 'papier'),
    ...(k ? [] : [
      M.pas(t('pa_largeur'), p.largeur, {
        min: 60,
        max: 1000,
        pas: 1,
        unite: mm
      }, v => pose({ largeur: v }), 'largeur'),
      M.pas(t('pa_hauteur'), p.hauteur, { min: 80, max: 1400, pas: 1, unite: mm }, v => pose({ hauteur: v }), 'hauteur')
    ]),
    marge('pa_haut', 'haut'), marge('pa_bas', 'bas'), marge(p.visAVis ? 'pa_int' : 'pa_gauche', 'interieur'),
    marge(p.visAVis ? 'pa_ext' : 'pa_droite', 'exterieur'),
    M.oui(t('pa_vis'), p.visAVis, v => pose({ visAVis: v }), 'visAVis'),
    M.oui(t('pa_belle'), chapitres.length > 0 && chapitres.every(m => m.saut === 'belle'), v => a.regler(f => {
      for (const m of f.misesEnPage) if (m.saut !== 'aucun') m.saut = v ? 'belle' : 'page';
    }), 'belle', !chapitres.length),
    M.trait(),
    h('div', {
      class: 'nbpages',
      role: 'status'
    }, h('b', {}, n ? t('pa_pages', { n }) : t('pa_compte')), h('small', {}, t(a.c.sortie === 'pdf'
      ? 'pa_pages_aide'
      : 'pa_pages_word')))
  ];
}
/** Styles redéfinis dans cette présentation seulement ; un style du projet y est désigné par son nom, comme dans tous les projets. */
function feuille(a: Atelier, p: Page): Node[] {
  const f = a.format(), l = f.styles ?? {}, connus: [string, string][] = [
    ...STYLES_PARA.filter(s => s !== 'corps').map(s => [s, t(s)] as [string, string]),
    ...styles().filter(s => s.nom).map(s => [s.nom!.toLowerCase(), s.nom!] as [string, string])
  ];
  for (const k of Object.keys(l)) if (!connus.some(x => x[0] === k)) connus.push([k, t('fy_ailleurs', { n: k })]);
  const ici = connus.some(x => x[0] === p.quoi) ? p.quoi! : 'citation', x: Allure = { ...l[ici] },
    car = !!styles().find(s => s.caractere && s.nom?.toLowerCase() === ici);
  return [
    M.choix(t('style'), ici, connus.map(([k, n]) => [k, l[k] ? n + ' •' : n] as const), v => a.aller({
      ...p,
      quoi: v
    }), 'styleFormat'),
    M.note(t('fy_aide')),
    ...champsAllure(x, null, car, () => a.regler(f => {
      const s = f.styles ??= {};
      if (Object.keys(x).length) s[ici] = { ...x }; else delete s[ici];
      // La liste marque d'un point ce qui est redéfini ; les champs, eux, gardent le clavier.
      const o = document.querySelector<HTMLSelectElement>('.compil [name=styleFormat]')?.selectedOptions[0];
      if (o) o.textContent = connus.find(k => k[0] === ici)![1] + (s[ici] ? ' •' : '');
    }, false)),
    M.lien(t('fy_comme'), 'fy_comme', () => a.regler(f => { delete f.styles?.[ici]; }), !l[ici])
  ];
}

// ——— Sortes de texte ———
function sorte(a: Atelier, p: Page): Node[] {
  const f = a.format(), y = a.types.find(x => x.id === p.quoi) ?? a.types[0];
  if (!y) return [M.note(t('se_types'))];
  const m = miseEnPageDe(f, y.id, y.nom),
    de = m?.modele && f.misesEnPage.some(x => x.id === m.modele) ? m.modele : m?.id ?? '',
    neuf = () => 'mep-' + Math.random().toString(36).slice(2, 10),
    // La première retouche donne au type sa propre mise en page : celle qu'il partageait ne bouge pas.
    va = (g: (m: MiseEnPage, f: Format) => void) => a.regler(f => {
      const x = O.propre(f, y, a.types, neuf);
      if (x) g(x, f);
    }), ch = O.chapitreDe(f), c = m && O.lireNumero(m), corps = f.texte.corps;
  const tete = M.choix(t('se_comme'), de, [
    ...f.misesEnPage.filter(x => !x.modele || x.id === de).map(x => [x.id, x.nom] as const), ['', t('se_rien')]
  ], v => a.regler(f => {
    const vieille = miseEnPageDe(f, y.id, y.nom);
    O.associer(f, y, v);
    if (vieille?.modele && !Object.values(f.associations).includes(vieille.id))
      f.misesEnPage = f.misesEnPage.filter(x => x !== vieille);
  }), 'ressemble');
  if (!m) return [tete, M.note(t('se_nu'))];
  const montre = (k: 'texte' | 'synopsis' | 'notes' | 'metadonnees') => M.oui(t(`fs_${k}_montrer`), m[k], v => va(x => {
    x[k] = v;
  }), k);
  return [
    tete, ...(m.modele ? [
      M.note(t('se_reglee', { n: f.misesEnPage.find(x => x.id === de)?.nom ?? '' }))
    ] : []), M.trait(),
    M.oui(t('fs_titre_montrer'), m.titre, v => va(x => O.montrerTitre(x, v)), 'titre'),
    ...(c ? [M.oui(t('fs_numero_montrer'), c.place !== 'rien', v => va((x, f) => {
      const modele = O.chapitreDe(f), d = modele && modele !== x ? O.lireNumero(modele) : null;
      O.ecrireNumero(x, !v ? { place: 'rien', devant: '', forme: '', derriere: '' }
        : d && d.place !== 'rien' ? d : { place: 'dessus', devant: '', forme: '', derriere: '' });
    }), 'numero')] : []),
    montre('texte'), montre('synopsis'), montre('notes'), montre('metadonnees'), M.trait(),
    M.choix(t('fs_saut'), m.saut, sauts(a), v => va(x => { x.saut = v as 'page'; }), 'saut'),
    ...(m.saut === 'aucun' && !m.titre ? [M.choix(t('fs_entre'), m.entre === 'rien' ? 'rien' : 'signe', [
      ['signe', t('en_signe')], ['rien', t('en_rien')]
    ], v => va((x, f) => {
      const s = O.scenesDe(f)[0];
      x.entre = v === 'rien' ? 'rien' : s?.entre ?? 'blanc';
      if (s) { x.separateur = s.separateur; x.dessin = s.dessin; }
    }), 'entre')] : []),
    M.choix(t('fs_niveau'), String(m.niveau), [0, 1, 2, 3, 4, 5, 6].map(n => [
      String(n),
      n ? t('fs_rang', { n }) : t('fs_hors_table')
    ]), v => va(x => { x.niveau = Number(v); }), 'niveau'),
    ...(allure(a) && (m.titre || c && c.place !== 'rien') ? [
      ...(ch && m !== ch && m.saut !== 'aucun' && m.niveau === ch.niveau ? [
        M.oui(t('se_suit'), !m.aPart, v => va((x, f) => {
          const ch = O.chapitreDe(f)!;
          x.aPart = !v;
          if (v) for (const k of [
            'aspect', 'casse', 'intitule', 'ornement', 'filetHaut', 'filetBas', 'blancs', 'lettrine', 'premiersMots', 'alineaPremier'
          ] as const) Object.assign(x, { [k]: structuredClone(ch[k]) });
        }), 'suit')
      ] : []),
      M.lien(t('se_ouverture'), 'se_ouverture', () => a.aller({ nom: 'ouvertures', mep: m.id }))
    ] : []),
    ...(allure(a) && m.texte ? [
      M.trait(), M.sous(t('pr_texte')),
      M.graisse(!!m.corps.gras, m.corps.italique, v => va(x => { Object.assign(x.corps, v); }), 'graisse'),
      M.pas(t('mn_taille'), Math.round((m.corps.taille || corps) / corps * 100), {
        min: 50,
        max: 200,
        pas: 5,
        unite: pour
      }, v => va((x, f) => {
        x.corps.taille = v === 100 ? 0 : Math.round(f.texte.corps * v / 10) / 10;
      }), 'taille'),
      M.pas(t('se_retrait'), m.corps.retrait ?? 0, { min: 0, max: 40, pas: 1, unite: mm }, v => va(x => {
        x.corps.retrait = v;
      }), 'retrait'),
      M.choix(t('fs_aligne'), m.corps.aligne ?? '', [
        ['', t('te_comme')],
        ...(['justifie', 'gauche', 'centre', 'droite'] as const).map(x => [x, t(`ag_${x}`)] as const)
      ], v => va(x => { x.corps.aligne = (v || null) as Aligne | null; }), 'corpsAligne')
    ] : []),
    ...(ch && !m.aPart && m !== ch && O.groupe(f, ch).includes(m) ? [M.note(t('se_suit_aide'))] : []),
    M.trait(), M.note(t('se_types'))
  ];
}

// ——— Images du texte ———
function image(a: Atelier, p: Page): Node[] {
  const x: Illustrations = { ...ILLUSTRATIONS, ...a.format().illustrations }, [im] = imageDe(a, p),
    pose = (y: Partial<Illustrations>) => a.regler(f => {
      const z = { ...ILLUSTRATIONS, ...f.illustrations, ...y };
      if (O.pareils(z, ILLUSTRATIONS)) delete f.illustrations; else f.illustrations = z;
    });
  return [
    ...(im && !a.lecture ? [
      M.sous(t('ig_cette')),
      h('div', { class: 'seule' }, M.groupe(t('ig_taille'), im.taille, TAILLES_IMAGE.map(k => [k, t(`ig_${k}`)]), v => {
        a.retailler(im, v as TailleImage);
      }, 'tailleImage')),
      ...(!pagine(a) ? [] : [
        h('p', { class: im.fine ? 'nettete' : 'nettete juste', role: 'status' }, im.fine ? pic('coche', 15) : '⚠', h(
          'span', {}, t(im.fine ? 'ig_fine' : 'ig_floue')
        ))
      ]),
      M.trait()
    ] : []),
    M.sous(t('ig_toutes')),
    ...(pagine(a) ? [M.oui(t('ig_gris'), x.gris, v => pose({ gris: v }), 'gris')] : []),
    M.oui(t('ig_filet'), x.filet, v => pose({ filet: v }), 'filet'),
    M.pas(t('ig_espace'), x.espace, {
      min: 0, max: 8, pas: .5, unite: t('ig_lignes', { n: x.espace })
    }, v => pose({ espace: v }), 'espace'),
    M.trait(), M.sous(t('ig_legendes')),
    M.oui(t('ig_montrer'), x.legendes, v => pose({ legendes: v }), 'legendes'),
    ...(!x.legendes ? [] : [
      M.pas(t('mn_taille'), x.taille, { min: 40, max: 200, pas: 5, unite: pour }, v => pose({ taille: v }), 'taille'),
      M.graisse(x.gras, x.italique, pose, 'graisse'),
      M.place(t('mn_place'), x.aligne, v => pose({ aligne: v as Aligne }), 'place')
    ])
  ];
}

// ——— Notes, table, fichier numérique ———
function notes(a: Atelier): Node[] {
  const o = a.c.options;
  return [
    M.choix(t('no_ou'), o.sansNotes ? 'sans' : a.format().notes, [
      ['page', t('no_page')], ['chapitre', t('no_chapitre')], ['fin', t('no_fin')], ['sans', t('cp_sans_notes')]
    ], v => {
      o.sansNotes = v === 'sans';
      a.regler(f => { if (v !== 'sans') f.notes = v as PlaceNotes; });
    }, 'notes'),
    M.note(t(numerique(a) ? 'no_aide_epub' : 'no_aide')),
    ...(a.c.sortie === 'docx' || a.c.sortie === 'odt' ? [M.trait(), M.oui(t('cp_commentaires'), o.commentaires, v => {
      o.commentaires = v;
      a.change();
    }, 'commentaires')] : [])
  ];
}
function champsTable(a: Atelier, sorte_: boolean): Node[] {
  const k = a.format().table, pose = (x: Partial<Format['table']>, redessine = true) => a.regler(f => {
    Object.assign(f.table, x);
  }, redessine);
  return [
    M.texte(t('ta_titre'), k.titre, v => pose({ titre: v }, false), 'ta_titre'),
    M.choix(t('ta_niveaux'), String(Math.min(k.niveaux, 4)), [
      '1', '2', '3', '4'
    ].map(n => [n, t(`ta_rangs_${n}` as 'ta_rangs_1')]), v => pose({
      niveaux: v === '4' ? 6 : Number(v)
    }), 'niveaux'),
    M.oui(t('ta_gras'), !!k.gras, v => pose({ gras: v }), 'ta_gras'),
    M.choix(t(sorte_ ? 'ta_livre' : 'mn_place'), !k.active ? '' : k.fin ? 'fin' : 'debut', [
      ['', t(sorte_ ? 'cp_non' : 'co_aucune')], ['debut', t('ta_au_debut')], ['fin', t('ta_a_la_fin')]
    ], v => pose({ active: !!v, fin: v === 'fin' }), 'table')
  ];
}
function fichier(a: Atelier): Node[] {
  const f = a.format(),
    n = { polices: false, css: '', ouvre: 'chapitre' as const, ...f.numerique }, epub = a.c.sortie === 'epub',
    pose = (x: Partial<typeof n> | { ouvre: string }, redessine = true) => a.regler(f => {
      f.numerique = { polices: false, css: '', ouvre: 'chapitre', ...f.numerique, ...x } as Format['numerique'];
    }, redessine);
  return [
    ...(epub ? [
      M.choix(t('co_couverture'), a.c.couverture ?? '', [
        ['', t('co_aucune')],
        ...a.couverture.noms,
        ['+', t('li_image')]
      ], v => {
        if (v === '+') { a.couverture.choisir(); return; }
        a.c.couverture = v || null;
        a.change();
      }, 'couverture'),
      M.choix(t('nu_ouvre'), n.ouvre, (['chapitre', 'debut', 'couverture'] as const).map(x => [
        x,
        t(`nu_${x}`)
      ]), v => pose({
        ouvre: v
      }), 'ouvre'),
      M.trait()
    ] : []),
    M.sous(t('pr_table')), ...champsTable(a, epub), M.trait(), M.sous(t('nu_police')),
    M.oui(t('nu_polices'), n.polices, v => pose({ polices: v }), 'polices'), M.note(t('nu_polices_aide')), M.trait(),
    M.texte(t('nu_css'), n.css, v => pose({ css: v }, false), 'css', {
      long: true,
      aide: '.titre { color: #23404a; }'
    }),
    M.note(t('nu_css_aide'))
  ];
}

// ——— Haut et bas des pages ———
function bandes(a: Atelier, p: Page): Node[] {
  const f = a.format(), e = f.entetes, quoi = p.quoi ?? 'haut', haut = quoi === 'haut', vis = f.page.visAVis,
    chips = M.puces([
      ['haut', t('bd_haut')], ['bas', t('bd_bas')], ['debut', t('bd_debut')]
    ], quoi, v => a.aller({ ...p, quoi: v })),
    composer = M.lien(t('bd_composer'), 'bd_composer', () => a.aller({ nom: 'composer' }));
  if (quoi === 'debut')
    return [chips, M.choix(t('et_liminaires'), e.liminaires, (['sans', 'romain', 'suite'] as const).map(x => [
      x,
      t(`fl_${x}`)
    ]), v => a.regler(f => { f.entetes.liminaires = v as 'sans'; }), 'liminaires'), M.note(t('bd_debut_aide'))];
  const s = O.lireBande(e, haut, vis), b = O.bandeDe(e, haut), pose = (x: Partial<O.Simple>) => a.regler(f => {
    const vis = f.page.visAVis, la = O.lireBande(f.entetes, haut, vis);
    if (la) O.ecrireBande(f.entetes, haut, vis, { ...la, ...x });
  }), bande = (x: Parameters<typeof O.poserBande>[2]) => a.regler(f => O.poserBande(f.entetes, haut, x)),
    dit: M.Paire[] = O.CONTENUS.map(x => [x, t(`bd_${x}`)]),
    k = haut ? 'debutSansTete' as const : 'debutSansPied' as const;
  return [
    chips,
    ...(!s ? [M.note(t('bd_compose_aide'))] : vis ? [
      M.choix(t('bd_page_gauche'), s.gauche, dit, v => pose({ gauche: v as 'livre' }), 'gauche'),
      M.choix(t('bd_page_droite'), s.droite, dit, v => pose({ droite: v as 'livre' }), 'droite'),
      M.choix(t('mn_place'), s.place, (['centre', 'dehors', 'dedans', 'gauche', 'droite'] as const).map(x => [
        x,
        t(`bp_${x}`)
      ]), v => pose({
        place: v as 'centre'
      }), 'place')
    ] : [
      M.choix(t('bd_contenu'), s.droite, dit, v => pose({ droite: v as 'livre', gauche: v as 'livre' }), 'droite'),
      M.place(t('mn_place'), s.place, v => pose({ place: v as 'centre' }), 'place')
    ]),
    M.trait(),
    M.police(t('te_police'), b.police, a.familles, v => bande({ police: v }), 'police', t('te_comme')),
    M.pas(t('mn_taille'), b.taille, { min: 5, max: 24, pas: .5, unite: pt }, v => bande({ taille: v }), 'taille'),
    M.graisse(b.gras, b.italique, bande, 'graisse'),
    M.choix(t('fs_casse'), b.casse, CASSES, v => bande({ casse: v as 'normale' }), 'casse'),
    M.oui(t(haut ? 'bd_trait_dessous' : 'bd_trait_dessus'), b.filet, v => bande({ filet: v }), 'filet'),
    M.pas(t('bd_distance'), b.distance || Math.round((haut ? f.page.haut : f.page.bas) * 4) / 10, {
      min: 1, max: 60, pas: 1, unite: mm
    }, v => bande({ distance: v }), 'distance'),
    M.trait(),
    M.oui(t('bd_premiere'), !!e[k], v => a.regler(f => { f.entetes[k] = v; }), k),
    M.oui(t('bd_blanches'), !e.surBlanches, v => a.regler(f => { f.entetes.surBlanches = !v; }), 'surBlanches'),
    composer
  ];
}
function composer(a: Atelier): Node[] {
  const f = a.format(), l: [Cle, 'tete' | 'tetePaire' | 'pied' | 'piedPaire'][] = f.page.visAVis ? [
    ['et_tete_p', 'tetePaire'], ['et_tete_i', 'tete'], ['et_pied_p', 'piedPaire'], ['et_pied_i', 'pied']
  ] : [['et_tete', 'tete'], ['et_pied', 'pied']];
  return [
    ...l.map(([nom, k]) => h('div', {
      class: 'trois',
      role: 'group',
      'aria-label': t(nom)
    }, h('span', {}, t(nom)), ...[0, 1, 2].map(i => {
      const cote = t(`ag_${(['gauche', 'centre', 'droite'] as const)[i]}`);
      return h('input', {
        type: 'text', name: k, value: f.entetes[k][i].trim(), 'aria-label': `${t(nom)}, ${cote}`, placeholder: cote,
        oninput: (x: Event) => a.regler(f => {
          const v = [...f.entetes[k]] as Trois;
          v[i] = (x.target as HTMLInputElement).value;
          f.entetes[k] = v;
        }, false)
      });
    }))),
    M.sous(t('va_titre')), M.note(t('va_aide', { a: '{page}', b: '{chapitre}' })),
    h('p', { class: 'variables' }, ...a.variables.flatMap(v => [h('code', {}, `{${v}}`), ' ']))
  ];
}

// ——— Remplacements ———
function lignesRemplacement(
  l: Remplacement[],
  va: (g: (l: Remplacement[]) => void, redessine: boolean) => void,
  cle: string
): Node[] {
  const pose = (i: number, x: Partial<Remplacement>, redessine = false) => va(l => {
    Object.assign(l[i], x);
  }, redessine),
    coche = (i: number, k: 'casse' | 'motEntier' | 'regex', nom: Cle) => h('label', { class: 'coche' }, h('input', {
      type: 'checkbox',
      name: k,
      checked: l[i][k],
      onchange: (e: Event) => pose(i, { [k]: (e.target as HTMLInputElement).checked })
    }), t(nom)), champ = (i: number, k: 'de' | 'par') => h('input', {
      type: 'text', name: `re_${k}`, value: l[i][k], placeholder: t(`re_${k}`), 'aria-label': t(`re_${k}`),
      oninput: (e: Event) => pose(i, { [k]: (e.target as HTMLInputElement).value })
    });
  return [...l.map((r, i) => h('div', { class: 'rempl' }, h('input', {
    type: 'checkbox', checked: r.actif, 'aria-label': t('re_actif'),
    onchange: (e: Event) => pose(i, { actif: (e.target as HTMLInputElement).checked })
  }), champ(i, 'de'), champ(i, 'par'), h('button', {
    type: 'button',
    class: 'oter',
    'aria-label': t('retirer', { n: r.de }),
    onclick: () => va(l => { l.splice(i, 1); }, true)
  }, pic('fermer', 14)), h('div', {
    class: 'fins'
  }, coche(i, 'casse', 're_casse'), coche(i, 'motEntier', 're_mot'), coche(
    i,
    'regex',
    're_regex'
  )))), M.lien(t('re_ajouter'), cle, () => {
    va(l => { l.push({ actif: true, de: '', par: '', casse: true, motEntier: false, regex: false }); }, true);
    [...document.querySelectorAll<HTMLElement>(`[data-groupe=${cle}] [name=re_de]`)].at(-1)?.focus();
  })];
}
function remplacements(a: Atelier): Node[] {
  const o = a.c.options, f = a.format();
  return [
    M.note(t('re_aide')),
    h('div', { 'data-groupe': 're_projet' }, ...lignesRemplacement(a.c.remplacements, (g, r) => {
      g(a.c.remplacements);
      a.change(r);
    }, 're_projet')),
    M.trait(), M.sous(t('re_titre_format')), M.note(t('re_format')),
    h('div', {
      'data-groupe': 're_presentation'
    }, ...lignesRemplacement(f.remplacements, (g, r) => a.regler(f => g(f.remplacements), r), 're_presentation')),
    M.trait(), M.sous(t('re_propre')),
    M.choix(t('cp_barre'), o.barre, (['garder', 'supprimer', 'normal'] as const).map(x => [x, t(`ba_${x}`)]), v => {
      o.barre = v as 'garder';
      a.change();
    }, 'barre'),
    M.choix(t('cp_accents'), o.souligneEnItalique ? 'italique' : o.italiqueEnSouligne ? 'souligne' : 'ecrits', ([
      'ecrits', 'italique', 'souligne'
    ] as const).map(x => [x, t(`ac_${x}`)]), v => {
      o.souligneEnItalique = v === 'italique';
      o.italiqueEnSouligne = v === 'souligne';
      a.change();
    }, 'accents'),
    M.oui(t('cp_droits'), o.guillemetsDroits, v => { o.guillemetsDroits = v; a.change(); }, 'guillemetsDroits'),
    M.oui(t('cp_liens'), o.sansLiens, v => { o.sansLiens = v; a.change(); }, 'sansLiens')
  ];
}

/** Au centre, à la place de l'aperçu : chaque sorte de texte sur sa petite page. */
export function cartes(a: Atelier, p: Page, exemple: (type: string) => string, nouvelle: () => void): Node[] {
  const f = a.format(), n = a.comptes(), l = [...a.types].sort((x, y) => Number(!!n.get(y.id)) - Number(!!n.get(x.id)));
  return [...l.map(x => {
    const k = n.get(x.id) ?? 0;
    return h('button', {
      type: 'button',
      class: 'sorte' + (k ? '' : ' creuse'),
      'data-sorte': x.id,
      'aria-pressed': String(x.id === p.quoi),
      onclick: () => a.aller({ nom: 'sortes', quoi: x.id })
    }, h('span', { class: 'petite', 'aria-hidden': 'true', lang: 'fr' }, ...carte(
      miseEnPageDe(f, x.id, x.nom),
      f,
      a.dessins,
      exemple(x.id) || x.nom
    )), h('span', {
      class: 'legende'
    }, h('b', {}, x.nom), h('small', {}, k ? t('se_combien', { n: k }) : t('se_aucun'))));
  }), ...(a.lecture ? [] : [
    h('button', { type: 'button', class: 'sorte ajout', 'data-cle': 'se_nouvelle', onclick: nouvelle }, h('span', {
      class: 'petite'
    }, pic('plus', 22), t('se_nouvelle')))
  ])];
}

const PAGES: Record<Nom, (a: Atelier, p: Page) => Node[]> = {
  tout,
  galerie,
  livre,
  ouvertures,
  element,
  scenes,
  texte,
  styles: feuille,
  page,
  sortes: sorte,
  image,
  notes,
  table: a => champsTable(a, false),
  fichier, bandes, composer, remplacements
};
export const corpsDe = (a: Atelier, p: Page): Node[] => PAGES[p.nom](a, p);
/** Le nom de la page ouverte, et celle d'où l'on vient. */
export function titreDe(a: Atelier, p: Page): string {
  const f = a.format(), m = cible(f, p.mep), nom = m && m !== O.chapitreDe(f) ? m.nom : '';
  if (p.nom === 'element') {
    const e = t(`el_${p.quoi ?? 'numero'}` as 'el_numero');
    return nom ? `${e}, ${nom}` : p.quoi === 'numero' || p.quoi === 'titre' ? t(`el_${p.quoi}_chapitre`) : e;
  }
  if (p.nom === 'image') return t(imageDe(a, p)[0] ? 'ig_image' : 'pr_image');
  if (p.nom === 'ouvertures' && nom) return t('ou_de', { n: nom });
  return p.nom === 'sortes' ? a.types.find(x => x.id === p.quoi)?.nom ?? t('pr_sortes') : p.nom === 'texte' && pagine(a)
    ? t('pr_page')
    : T(`pr_${p.nom}`);
}
export const parentDe = (p: Page): Page => p.nom === 'composer' ? { nom: 'bandes', quoi: 'haut' } : p.nom === 'styles'
  ? { nom: 'texte' }
  : p.nom === 'element' ? { nom: 'ouvertures', mep: p.mep } : { nom: 'tout' };
