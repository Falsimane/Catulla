// Collections : listes rangées à la main, ou recherches toujours à jour. Elles désignent des documents sans les déplacer.
import * as A from './arbre.ts';
import { invoke, type Collection, type Filtre, type Recherche, type Trouvaille } from './api.ts';
import { champsLibres, direChamp } from './champs.ts';
import { avis, boite, champ, confirmer, h, menu, type Entree } from './dom.ts';
import {
  dansCorbeille, dire, estRacine, estTrait, fiches, lecture, liste, nomDe, quand, racines, S,
  valeur
} from './etat.ts';
import { rond } from './fenetre.ts';
import { accorde, basculer, deplacerDans, type Contexte } from './filtres.ts';
import { icone, pic } from './icones.ts';
import { reglerProjet } from './inspecteur.ts';
import { typeResolu } from './compilation.ts';
import { TEINTES } from './dialogues.ts';
import { menuDocs } from './classeur.ts';
import { dansModeles } from './modeles.ts';
import { t } from './textes.ts';
export interface HoteColl {
  ouvrir(ids: string[]): Promise<unknown>;
  ensemble(ids: string[]): Promise<unknown>;
  courant(): string;
  ecrire(): void;
  chercher(r: Recherche, id: string): void;
  accorder(): void
}
/** Une collection que personne n'a créée : les textes d'une étiquette ou d'un statut. */
type Montree = Collection & { liste?: 'etiquettes' | 'statuts' };
let H: HoteColl, montree = ''; export const brancherCollections = (x: HoteColl) => { H = x; };
export const collections = (): Collection[] => S.P?.manifeste.reglages.collections ?? [],
  montrees = () => toutes().find(c => c.id === montree);
/** Chaque étiquette et chaque statut du projet, y compris ceux que l'utilisateur a créés. */
const parValeur = (): Montree[] => ([['etiquettes', 'etiquette'], ['statuts', 'statut']] as const).flatMap(([l, c]) =>
  liste(l).map(v => ({
    id: `${c}:${v.id}`,
    nom: v.nom,
    couleur: v.couleur ?? '',
    ids: [],
    liste: l,
    recherche: { q: '', portees: [], manuscrit: false, accents: false, filtres: [{ c, v: [v.id] }] }
  })));
const toutes = (): Montree[] => [...parValeur(), ...collections()];
/** Recherches, étiquettes et statuts qui trouvent au moins un document : les autres ne se proposent pas. */
let garnies = new Set<string>();
/** Une recherche enregistrée qui ne fait que redire une étiquette ou un statut, sous le même nom : inutile de la proposer deux fois. */
const redite = (c: Collection, l: Montree[]) => {
  const r = c.recherche;
  return !!r && !r.q.trim() && r.filtres.length === 1 && r.filtres[0].v.length === 1
    && l.some(v => v.nom === c.nom && v.id === `${r.filtres[0].c}:${r.filtres[0].v[0]}`);
};
/** Celles que le classeur propose : les étiquettes et les statuts portés par un texte, les listes faites à la main, les recherches qui
 * trouvent quelque chose, et celle que l'on regarde. */
export const proposees = (): Montree[] => {
  const vue = (c: Montree) => garnies.has(c.id) || c.id === montree, l = parValeur().filter(vue);
  return [...l, ...collections().filter(c => c.id === montree || ((!c.recherche || vue(c)) && !redite(c, l)))];
};
const ecrire = (l: Collection[]) => reglerProjet({ collections: l }),
  changer = (id: string, c: Partial<Collection>) => ecrire(collections().map(x => x.id === id ? { ...x, ...c } : x));

// ——— Recherche ———
export const contexte = (): Contexte => ({
  type: id => typeResolu(
    S.arbre,
    racines().manuscrit,
    id,
    i => fiches.get(i),
    liste('typesSection'),
    S.P!.manifeste.reglages.structure ?? {}
  ),
  motsCles: liste('motsCles'),
  champs: champsLibres()
});
/** Mots et critères ensemble. Sans mots, tous les documents hors corbeille, dans l'ordre du classeur. */
export async function executer(r: Recherche, tout = r.filtres.length > 0): Promise<Trouvaille[]> {
  const x = contexte(), garde = (i: string) => accorde(fiches.get(i)!, r.filtres, x);
  if (r.q.trim())
    return (await invoke<Trouvaille[]>('chercher', {
      q: r.q.trim(),
      options: { accents: r.accents, manuscrit: r.manuscrit, portees: r.portees, tout }
    })).filter(y => fiches.has(y.id) && !estTrait(y.id) && garde(y.id));
  if (!r.filtres.length) return [];
  return A.aplatir(r.manuscrit
    ? A.fils(S.arbre, racines().manuscrit)
    : S.arbre.filter(n => n.id !== racines().corbeille)).map(n => n.id).filter(i => !estRacine(i)
      && !estTrait(i)
      && garde(i)).map(id => ({
        id,
        extrait: fiches.get(id)!.synopsis || (fiches.get(id)!.titre ? fiches.get(id)!.extrait : '')
      }));
}
interface Critere { c: string; nom: string; valeurs: () => { id: string; nom: string; couleur?: string }[] }
const criteres = (): Critere[] => [
  ...([
    ['etiquette', 'etiquettes'], ['statut', 'statuts'], ['typeSection', 'typesSection'],
    ['motsCles', 'motsCles']
  ] as const).map(([c, l]) => ({
    c,
    nom: t(c === 'typeSection' ? 'c_type' : `c_${c}`),
    valeurs: () => [
      ...liste(l),
      ...(c === 'typeSection' ? [] : [{ id: '', nom: t(c === 'etiquette' ? 'aucune' : 'aucun') }])
    ]
  })),
  { c: 'inclus', nom: t('c_inclure'), valeurs: () => ouiNon() },
  ...champsLibres().map(k => ({
    c: k.id,
    nom: k.nom,
    valeurs: () => k.genre === 'case' ? ouiNon() : k.genre === 'liste' ? [
      ...(k.options ?? []),
      { id: '', nom: t('aucun') }
    ] : [
      ...[
        ...new Set([...fiches.values()].map(f => String(f.champs?.[k.id] ?? '')))
      ].filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr')).slice(0, 40).map(v => ({
        id: v,
        nom: direChamp(k, v)
      })),
      { id: '', nom: t('aucun') }
    ]
  }))
];
const ouiNon = () => [{ id: 'oui', nom: t('cp_oui') }, { id: 'non', nom: t('cp_non') }];
export const menuFiltres = (l: Filtre[], maj: (l: Filtre[]) => void): (Entree | '-')[] =>
  criteres().filter(k => k.valeurs().length > 1).map(k => ({
    nom: k.nom,
    faire() { },
    sous: () => k.valeurs().map(v => ({
      nom: v.nom,
      ...(v.couleur ? { couleur: v.couleur } : {}),
      coche: !!l.find(x => x.c === k.c)?.v.includes(v.id),
      faire: () => maj(basculer(l, k.c, v.id))
    }))
  }));
/** Critères actifs, chacun retirable d'un clic. */
export const pucesFiltres = (l: Filtre[], maj: (l: Filtre[]) => void): Node[] => {
  const c = criteres();
  return l.flatMap(k => {
    const q = c.find(x => x.c === k.c), vs = q?.valeurs() ?? [];
    return k.v.map(v => {
      const n = `${q?.nom ?? '?'} : ${vs.find(x => x.id === v)?.nom ?? '?'}`;
      return h('button', {
        type: 'button',
        class: 'etiq',
        'data-filtre': `${k.c}=${v}`,
        title: t('retirer', { n }),
        onclick: () => maj(basculer(l, k.c, v))
      }, h('span', {}, n), pic('fermer', 12));
    });
  });
};

// ——— Colonne du classeur ———
export const elColl = h('div', { id: 'collection', hidden: true }),
  elListe = h('div', { id: 'listecoll', role: 'listbox', tabIndex: 0, hidden: true, 'aria-label': t('collections') });
let vus: string[] = [], ancre = '', demande = 0;
const membres = (c: Collection) => c.recherche ? vus : c.ids.filter(i => fiches.has(i) && !dansCorbeille(i));
export const idsMontres = () => { const c = montrees(); return c ? membres(c) : []; };
export function montrerCollection(id: string) {
  if (montree === id && !id) return;
  montree = toutes().some(c => c.id === id) ? id : '';
  vus = [];
  ancre = '';
  H.accorder();
  dessiner();
  void suivre(0);
}
/** Documents d'une collection, même si elle n'est pas montrée. */
export const documentsDe = async (c: Montree) => (c.recherche
  ? (await executer(c.recherche, true)).map(x => x.id)
  : c.ids).filter(i => fiches.has(i) && !dansCorbeille(i) && !(c.liste && dansModeles(i)));
/** Une recherche enregistrée se refait quand une fiche change ou qu'un texte vient d'être écrit. */
let attente = 0;
function suivre(ms = 200): Promise<void> {
  clearTimeout(attente);
  const c = montrees();
  if (!c?.recherche) return Promise.resolve();
  return new Promise(ok => {
    attente = window.setTimeout(async () => {
      const n = ++demande;
      try {
        const l = await documentsDe(c);
        if (n === demande && montree === c.id && l.join() !== vus.join()) { vus = l; dessiner(); }
      } catch { /* La liste précédente reste. */ }
      ok();
    }, ms);
  });
}
let pesee = 0;
/** Revoit, après une pause, quelles recherches trouvent quelque chose. */
export function peser(ms = 300) {
  clearTimeout(pesee);
  pesee = window.setTimeout(async () => {
    const P = S.P, l = toutes().filter(c => c.recherche), oui = new Set<string>();
    if (!P) return;
    // Une recherche qui échoue garde ce qu'on savait d'elle.
    for (const c of l) if (await documentsDe(c).then(x => x.length > 0, () => garnies.has(c.id))) oui.add(c.id);
    if (S.P?.manifeste.id !== P.manifeste.id) return;
    if (oui.size === garnies.size && [...oui].every(i => garnies.has(i))) return;
    garnies = oui;
    dessiner();
  }, ms);
}
quand('arbre', () => { if (S.P) { dessiner(); void suivre(); peser(); } });
quand('pied', () => {
  if (montrees()?.recherche?.q) void suivre();
  if (collections().some(c => c.recherche?.q)) peser(1000);
});
quand('mots', () => {
  if (montree) for (const x of elListe.querySelectorAll<HTMLElement>('.ligne')) {
    const v = nb(x.dataset.id!), n = x.lastElementChild!;
    if (n.textContent !== v) n.textContent = v;
  }
});
quand('courant', () => teinter());
quand('choix', () => teinter());
const teinter = () => {
  const c = H?.courant();
  for (const x of elListe.querySelectorAll<HTMLElement>('.ligne')) {
    const oui = S.choix.has(x.dataset.id!);
    x.classList.toggle('choisi', oui);
    x.classList.toggle('courant', x.dataset.id === c);
    x.setAttribute('aria-selected', String(oui));
  }
};
const nb = (id: string) => { const n = fiches.get(id)?.mots; return n ? n.toLocaleString('fr-FR') : ''; };
let dessine = '';
/** À l'ouverture d'un projet : ce que trouvaient les recherches du précédent ne vaut plus. */
export function reprendreCollections() { garnies = new Set(); dessiner(); peser(0); }
export function dessiner() {
  if (!S.P) return;
  const c = montrees(), l = proposees();
  if (montree && !c) { montree = ''; H.accorder(); }
  const choix = h('button', {
    type: 'button', class: 'choixcoll', title: t('collections'), 'aria-haspopup': 'true', onclick: () => {
      const r = choix.getBoundingClientRect();
      menu(r.left, r.bottom + 4, entrees());
    }
  }, c?.couleur ? h('i', {
    class: 'puce',
    style: `background:${c.couleur}`
  }) : pic(c ? 'filtre' : 'classeur', 15), h('span', {}, c?.nom ?? t('classeur')), pic('bas', 13));
  elColl.replaceChildren(choix, ...(c ? [
    rond(t('ouvrir_ensemble'), 'plusieursdocs', () => void H.ensemble(membres(c))),
    c.liste ? rond(t('collection_quitter'), 'fermer', () => montrerCollection(''))
      : rond(t('collection_menu'), 'plusieurs', () => {
        const r = elColl.lastElementChild!.getBoundingClientRect();
        menu(r.left, r.bottom + 4, gestes(c));
      })
  ] : []));
  elColl.hidden = !l.length || elColl.classList.contains('range');
  if (!c) { elListe.replaceChildren(); dessine = ''; return; }
  // Écrire un synopsis change une fiche à chaque touche : la liste ne se redessine que si l'une de ses lignes change.
  const m = membres(c), empreinte = c.id + m.map(id => {
    const f = fiches.get(id)!, e = valeur('etiquettes', f.etiquette);
    return [
      id,
      ...nomDe(id),
      e?.couleur,
      e?.nom,
      f.genre,
      f.icone,
      f.vide,
      !f.synopsis,
      S.avecInst.has(id)
    ].join('\u0001');
  }).join('\u0002');
  if (empreinte === dessine) { teinter(); return; }
  dessine = empreinte;
  const foc = document.activeElement === elListe, y = elListe.scrollTop;
  elListe.replaceChildren(...m.map(id => {
    const f = fiches.get(id)!, e = valeur('etiquettes', f.etiquette), [n, sans] = nomDe(id);
    return h('div', {
      class: 'ligne' + (sans ? ' sans' : ''),
      role: 'option',
      'data-id': id
    }, icone(f, S.avecInst.has(id)), h('span', {
      class: 't',
      title: n
    }, n), e?.couleur && h('i', { class: 'puce', style: `background:${e.couleur}`, title: e.nom }), h('span', {
      class: 'n'
    }, nb(id)));
  }), ...(m.length ? [] : [h('p', { class: 'note' }, t(c.recherche ? 'aucun_resultat' : 'collection_vide'))]));
  elListe.scrollTop = y;
  if (foc) elListe.focus();
  teinter();
}
/** Le classeur, puis les étiquettes, les statuts et les collections, un trait entre chaque. */
const entrees = (): (Entree | '-')[] => {
  const l = proposees();
  return [
    { nom: t('classeur'), coche: !montree, faire: () => montrerCollection('') },
    ...(['etiquettes', 'statuts', undefined] as const).flatMap((x): (Entree | '-')[] => {
      const g = l.filter(c => c.liste === x);
      return g.length ? ['-', ...g.map(c => ({
        nom: c.nom,
        ...(c.couleur ? { couleur: c.couleur } : {}),
        coche: c.id === montree,
        faire: () => montrerCollection(c.id)
      }))] : [];
    })
  ];
};
const gestes = (c: Collection): (Entree | '-')[] => [
  { nom: t('ouvrir_ensemble'), off: !membres(c).length, faire: () => void H.ensemble(membres(c)) },
  '-',
  {
    nom: t('collection_renommer'), off: lecture(), faire: async () => {
      const r = await decrire(c.nom, c.couleur);
      if (r) await changer(c.id, r);
    }
  },
  ...(c.recherche ? [{ nom: t('collection_modifier'), off: lecture(), faire: () => H.chercher(c.recherche!, c.id) }, {
    nom: t('collection_figer'), off: lecture(), faire: async () => {
      const ids = membres(c);
      if (await ecrire(collections().map(x => x.id === c.id ? { id: x.id, nom: x.nom, couleur: x.couleur, ids } : x)))
        avis(t('collection_figee', { n: ids.length }));
    }
  }] : []),
  '-',
  {
    nom: t('collection_supprimer'), off: lecture(), faire: async () => {
      if (await confirmer(t('collection_supprimer_oui', {
        n: c.nom
      }), 'supprimer') && await ecrire(collections().filter(x => x.id !== c.id)))
        montrerCollection('');
    }
  }
];
async function decrire(nom: string, couleur: string): Promise<{ nom: string; couleur: string } | null> {
  const n = h('input', { type: 'text', name: 'nom', value: nom }),
    k = h('input', { type: 'color', name: 'couleur', value: couleur });
  setTimeout(() => n.select());
  return await boite(t('collection'), [
    champ('nom', n),
    champ('couleur', k)
  ], [
    { cle: 'annuler_dialogue', valeur: () => null },
    { cle: 'valider', valeur: () => n.value.trim() ? { nom: n.value.trim(), couleur: k.value } : null, fort: true }
  ]);
}
const teinte = () => TEINTES[collections().length % TEINTES.length];
/** Nouvelle collection : des documents choisis, ou une recherche. */
export async function creerCollection(ids: string[], recherche?: Recherche): Promise<string | null> {
  const r = await decrire(recherche?.q ?? '', teinte());
  if (!r) return null;
  const id = 'co-' + Math.random().toString(36).slice(2, 10);
  if (!await ecrire([...collections(), { id, ...r, ids, ...(recherche ? { recherche } : {}) }])) return null;
  montrerCollection(id);
  return id;
}
export const reprendreRecherche = (id: string, recherche: Recherche) => changer(id, { recherche });
export async function ajouterA(id: string, ids: string[]) {
  const c = collections().find(x => x.id === id);
  if (!c) return;
  const n = ids.filter(i => !c.ids.includes(i) && !estRacine(i));
  if (await changer(id, { ids: [...c.ids.filter(i => fiches.has(i)), ...n] }))
    avis(t('collection_ajoute', { n: n.length, c: c.nom }), 3000);
}
async function retirer(ids: string[]) {
  const c = montrees();
  if (!c || c.recherche || lecture()) return;
  const avant = c.ids;
  if (await changer(c.id, { ids: avant.filter(i => !ids.includes(i)) }))
    avis(t('collection_retire', { n: ids.length }), 5000, {
      nom: t('annuler'),
      faire: () => void changer(c.id, { ids: avant })
    });
}
/** Pour le menu contextuel d'un document, où qu'il soit montré. */
export const entreesDocs = (ids: string[]): Entree[] => [
  {
    nom: t('collection_ajouter'),
    off: lecture() || !ids.length,
    faire() { },
    sous: () => [
      ...collections().filter(c => !c.recherche).map(c => ({
        nom: c.nom,
        couleur: c.couleur,
        faire: () => void ajouterA(c.id, ids)
      })),
      ...(collections().some(c => !c.recherche) ? ['-' as const] : []),
      { nom: t('collection_nouvelle'), faire: () => void creerCollection(ids) }
    ]
  },
  ...(montrees() && !montrees()!.recherche && !elListe.hidden ? [
    { nom: t('collection_oter'), off: lecture(), faire: () => void retirer(ids) }
  ] : [])
];

const aller = (id: string) => {
  S.contexte = 'classeur';
  ancre = id;
  S.choix = new Set([id]);
  S.ancre = id;
  dire('choix');
  void H.ouvrir([id]);
  elListe.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
};
const ranger = async (id: string, rang: number) => {
  const c = montrees();
  if (!c || c.recherche || lecture()) return;
  const l = deplacerDans(membres(c), id, rang);
  if (l.join() !== membres(c).join()) await changer(c.id, { ids: l });
};
elListe.addEventListener('focus', () => { S.contexte = 'classeur'; });
elListe.addEventListener('keydown', e => {
  const l = idsMontres(), i = l.indexOf(ancre || S.ancre), k = e.key;
  if (e.altKey) return;
  let ok = true;
  if (e.ctrlKey && (k === 'ArrowUp' || k === 'ArrowDown')) {
    if (i >= 0) void ranger(l[i], k === 'ArrowUp' ? i - 1 : i + 2);
  } else if (e.ctrlKey) ok = false; else if (k === 'ArrowDown' || k === 'ArrowUp') {
    const n = l[Math.max(0, Math.min(l.length - 1, i < 0 ? 0 : i + (k === 'ArrowDown' ? 1 : -1)))];
    if (n) aller(n);
  } else if (k === 'Enter') H.ecrire(); else if (k === 'Delete') { if (i >= 0) void retirer([l[i]]); } else ok = false;
  if (ok) { e.preventDefault(); e.stopPropagation(); }
});
elListe.addEventListener('pointerdown', e => {
  const x = (e.target as Element).closest<HTMLElement>('.ligne');
  if (!x || e.button !== 0) return;
  e.preventDefault();
  elListe.focus();
  const id = x.dataset.id!, y = e.clientY;
  let rang = -1, tire = false;
  const net = () => elListe.querySelectorAll('.avant,.apres').forEach(q => q.classList.remove('avant', 'apres')),
    libre = !montrees()?.recherche && !lecture();
  const bouge = (m: PointerEvent) => {
    if (!libre || (!tire && Math.abs(m.clientY - y) < 6)) return;
    tire = true;
    net();
    const r = elListe.getBoundingClientRect();
    if (m.clientY < r.top + 20) elListe.scrollTop -= 12;
    if (m.clientY > r.bottom - 20) elListe.scrollTop += 12;
    const l = [...elListe.querySelectorAll<HTMLElement>('.ligne')];
    rang = l.findIndex(q => { const b = q.getBoundingClientRect(); return m.clientY < b.top + b.height / 2; });
    if (rang < 0) { rang = l.length; l.at(-1)?.classList.add('apres'); } else l[rang].classList.add('avant');
  };
  const fin = () => {
    removeEventListener('pointermove', bouge);
    removeEventListener('pointerup', fin);
    removeEventListener('pointercancel', fin);
    net();
    if (!tire) aller(id); else if (rang >= 0) void ranger(id, rang);
  };
  addEventListener('pointermove', bouge);
  addEventListener('pointerup', fin);
  addEventListener('pointercancel', fin);
});
elListe.addEventListener('contextmenu', e => {
  e.preventDefault();
  const x = (e.target as Element).closest<HTMLElement>('.ligne');
  if (!x) return;
  S.contexte = 'classeur';
  S.choix = new Set([x.dataset.id!]);
  S.ancre = ancre = x.dataset.id!;
  dire('choix');
  menuDocs(e.clientX, e.clientY);
});
