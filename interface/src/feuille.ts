// Styles du projet : feuille appliquée à l'écran, boîte « Styles », recherche des passages d'un style.
import * as A from './arbre.ts';
import { invoke, type Complet } from './api.ts';
import { avis, boite, champ, h, inter, type Entree } from './dom.ts';
import type { Editeur } from './editeur.ts';
import {
  annulerOp, dansCorbeille, dansManuscrit, assurer, fiches, lecture, nomDe, operer, quand, S
} from './etat.ts';
import { carCourant, styleCourant } from './greffons.ts';
import { reglerProjet } from './inspecteur.ts';
import { carPerso, projetOuvert, stylesPerso, STYLES_PARA, type Bloc, type StylePara } from './schema.ts';
import {
  FORMES, passagesForme, type Forme, declarations, denombrer, depart, estInterne, feuilleCss,
  lireStyles, memeNom, passages, restyler, reunir, type Allure, type Choix, type Passage,
  type StyleProjet
} from './styles.ts';
import { erreur, t, type Cle } from './textes.ts';

// ——— Feuille en vigueur ———
let lue: unknown, tenus: StyleProjet[] = [];
const css = h('style', { id: 'styles-projet' }), suivis: (() => void)[] = [];
document.head.append(css);
export const styles = () => tenus, quandStyles = (f: () => void) => void suivis.push(f);
/** Suit les réglages du projet : rien à refaire tant que la liste n'a pas changé. */
export function appliquerStyles() {
  projetOuvert.id = S.P?.manifeste.id ?? '';
  const v = S.P?.manifeste.reglages.styles;
  if (v === lue) return;
  lue = v;
  tenus = lireStyles(v);
  stylesPerso.clear();
  carPerso.clear();
  for (const s of tenus)
    if (s.caractere) carPerso.add(s.id); else if (!estInterne(s.id)) stylesPerso.set(s.id, s.base ?? 'corps');
  css.textContent = feuilleCss(tenus);
  suivis.forEach(f => f());
}
quand('arbre', appliquerStyles);
export const nomStyle = (id: string): string => estInterne(id)
  ? t(id)
  : tenus.find(s => s.id === id)?.nom ?? t('sy_retire');
const paragraphes = (l = tenus) => l.filter(s => !s.caractere && !estInterne(s.id)),
  caracteres = (l = tenus) => l.filter(s => s.caractere);
/** Styles du projet dans un menu, après ceux de Catulla. */
export function entreesStyles(ed: Editeur, off: boolean): (Entree | '-')[] {
  const e = ed.vue.state, p = paragraphes(), c = caracteres(), ici = styleCourant(e), mot = carCourant(e);
  return [
    ...p.map(s => ({ nom: s.nom!, coche: ici === s.id, off, faire: () => ed.style(s.id) })),
    ...(c.length ? [
      '-' as const,
      ...c.map(s => ({ nom: s.nom!, coche: mot === s.id, off, faire: () => ed.caractere(mot === s.id ? null : s.id) }))
    ] : [])
  ];
}

// ——— Réglages d'une allure : partagés avec les formats de compilation ———
const NOMBRES = [
  ['taille', 40, 400, 5], ['alinea', 0, 12, .1], ['gauche', 0, 20, .1], ['droite', 0, 20, .1],
  ['avant', 0, 10, .1], ['apres', 0, 10, .1]
] as const,
  OUI = ['gras', 'italique', 'capitales', 'souligne'] as const,
  POLICES = ['texte', 'titres', 'fixe'] as const,
  ALIGNES = ['gauche', 'centre', 'droite', 'justifie'] as const, T = (c: string) => t(c as Cle);
/** `d` : valeurs dont part le style. Sans elles, un champ vide veut dire « ne rien changer ». */
export function champsAllure(a: Allure, d: Required<Allure> | null, caractere: boolean, change: () => void): Node[] {
  const poser = <K extends keyof Allure>(k: K, v: Allure[K] | undefined) => {
    if (v === undefined || (d && v === d[k])) delete a[k]; else a[k] = v;
    change();
  };
  const nombre = ([k, min, max, pas]: (typeof NOMBRES)[number]) => {
    const lu = (x: HTMLInputElement) => {
      const s = x.value.trim().replace(',', '.');
      return s === '' || !Number.isFinite(Number(s)) ? undefined : Number(s);
    }, x = h('input', {
      type: 'number',
      name: k,
      min,
      max,
      step: pas,
      value: String(a[k] ?? d?.[k] ?? ''),
      placeholder: d ? '' : '—',
      oninput: () => {
        const v = lu(x);
        if (v !== undefined && v >= min && v <= max) poser(k, v);
      },
      onchange: () => {
        const v = lu(x);
        poser(k, v === undefined ? undefined : Math.min(max, Math.max(min, v)));
        x.value = String(a[k] ?? d?.[k] ?? '');
      }
    });
    return champ(`sy_${k}` as Cle, x);
  };
  const choix = <K extends 'police' | 'aligne'>(k: K, l: readonly string[], prefixe: string) => {
    const s = h('select', {
      name: k,
      onchange: () => poser(k, (s.value || undefined) as Allure[K])
    }, ...(d ? [] : [
      h('option', { value: '' }, t('sy_inchange'))
    ]), ...l.map(v => h('option', { value: v }, T(prefixe + v))));
    s.value = a[k] ?? d?.[k] ?? '';
    return champ(`sy_${k}` as Cle, s);
  };
  const oui = (k: (typeof OUI)[number]) => {
    if (d)
      return champ(k, inter({
        name: k,
        checked: a[k] ?? d[k],
        onchange: (e: Event) => poser(k, (e.target as HTMLInputElement).checked)
      }));
    const s = h('select', {
      name: k,
      onchange: () => poser(k, s.value ? s.value === 'oui' : undefined)
    }, h('option', {
      value: ''
    }, t('sy_inchange')), h('option', { value: 'oui' }, t('cp_oui')), h('option', { value: 'non' }, t('cp_non')));
    s.value = a[k] == null ? '' : a[k] ? 'oui' : 'non';
    return champ(k, s);
  };
  return [
    choix('police', POLICES, 'sy_p_'),
    nombre(NOMBRES[0]),
    ...OUI.map(oui),
    ...(caractere ? [] : [choix('aligne', ALIGNES, 'ag_'), ...NOMBRES.slice(1).map(nombre)])
  ];
}

// ——— Boîte « Styles » ———
const neufId = () => 's-' + Math.random().toString(36).slice(2, 10);
const lireTout = async () => {
  const ids = [...fiches.keys()].filter(i => !['media', 'separateur'].includes(fiches.get(i)!.genre));
  return ids.length ? invoke<Complet[]>('lire_plusieurs', { ids }) : [];
};
const optionsVers = (l: StyleProjet[], s: StyleProjet) => s.caractere ? [
  h('option', { value: '' }, t('sy_sans')),
  ...caracteres(l).filter(x => x.id !== s.id).map(x => h('option', { value: x.id }, x.nom!))
] : [
  ...STYLES_PARA.filter(x => x !== s.id).map(x => h('option', { value: x }, t(x))),
  ...paragraphes(l).filter(x => x.id !== s.id).map(x => h('option', { value: x.id }, x.nom!))
];
export async function editerStyles(depuis = '') {
  if (!S.P || lecture() || !await assurer()) return;
  let l = structuredClone(tenus), id = estInterne(depuis) || l.some(s => s.id === depuis) ? depuis : 'corps';
  const retraits = new Map<string, string>();
  let docs: Complet[] = [];
  const usages = new Map<string, number>();
  const cour = (): StyleProjet => {
    let s = l.find(x => x.id === id);
    if (!s) { s = { id, allure: {} }; l.push(s); }
    return s;
  }, nomIci = (s: StyleProjet) => estInterne(s.id) ? t(s.id) : s.nom || t('sy_sans_nom');
  const gauche = h('div', {
    class: 'choix styles',
    role: 'listbox',
    tabIndex: 0,
    'aria-label': t('styles_projet'),
    onkeydown: (e: KeyboardEvent) => {
      const v = [...gauche.querySelectorAll<HTMLElement>('[role=option]')],
        i = v.findIndex(x => x.dataset.style === id),
        j = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1;
      if (!v[j]) return;
      e.preventDefault();
      id = v[j].dataset.style!;
      peindre();
      gauche.querySelector('.choisi')?.scrollIntoView({ block: 'nearest' });
    }
  }), droite = h('div', { class: 'allure' }), essai = h('div', { class: 'apercu-style', 'aria-hidden': 'true' });
  const ligne = (i: string, nom: string) => h('div', {
    class: 'ligne' + (i === id ? ' choisi' : ''),
    role: 'option',
    'aria-selected': i === id,
    'data-style': i,
    onclick: () => {
      id = i;
      peindre();
    }
  }, h('span', {}, nom), usages.get(i) ? h('small', {
    title: t('sy_usages', { n: usages.get(i)! })
  }, usages.get(i)!.toLocaleString('fr-FR')) : null);
  const lister = () => gauche.replaceChildren(
    h('h4', {}, t('sy_paragraphes')),
    ...STYLES_PARA.map(s => ligne(s, t(s))),
    ...paragraphes(l).map(s => ligne(s.id, nomIci(s))),
    h('h4', {}, t('sy_caracteres')),
    ...(caracteres(l).length ? caracteres(l).map(s => ligne(s.id, nomIci(s))) : [
      h('p', { class: 'note' }, t('sy_aucun_car'))
    ])
  );
  /** Le style entre deux paragraphes de corps : ses retraits et ses espaces se voient. */
  const montrer = () => {
    const s = cour(),
      corps = declarations({ ...depart({ id: 'corps', allure: {} }, l), ...l.find(x => x.id === 'corps')?.allure }),
      plein = declarations({ ...depart(s, l), ...s.allure }),
      un = (x: Cle, st: string, ...e: Node[]) => h('p', { style: st }, ...(e.length ? e : [t(x)]));
    essai.replaceChildren(
      un('sy_essai_a', corps),
      s.caractere ? un('sy_essai_b', corps, h('span', {}, t('sy_essai_avant')), h('span', {
        style: declarations(s.allure)
      }, t('sy_essai_mots')), h('span', {}, t('sy_essai_apres'))) : un('sy_essai_b', plein),
      un('sy_essai_c', corps)
    );
  };
  function peindre() {
    lister();
    const s = cour(), interne = estInterne(s.id), nom = h('input', {
      type: 'text', name: 'nom', value: s.nom ?? '', oninput: () => {
        s.nom = nom.value.trim();
        const x = gauche.querySelector('.choisi span');
        if (x) x.textContent = nomIci(s);
      }
    }), base = h('select', {
      name: 'base', onchange: () => {
        s.base = base.value as StylePara;
        peindre();
      }
    }, ...STYLES_PARA.map(x => h('option', { value: x, selected: x === s.base }, t(x))));
    droite.replaceChildren(...(interne ? [
      h('h3', {}, t(s.id as Cle))
    ] : [
      champ('nom', nom),
      ...(s.caractere ? [] : [champ('sy_base', base)])
    ]), ...champsAllure(s.allure, depart(s, l), !!s.caractere, montrer), ...(s.id === 'corps' ? [
      h('p', { class: 'note' }, t('sy_corps_livre'))
    ] : []),
      h('div', { class: 'actions' }, interne ? h('button', {
        type: 'button', class: 'bord', 'data-cle': 'sy_origine', onclick: () => {
          s.allure = {};
          peindre();
        }
      }, t('sy_origine')) : h('button', {
        type: 'button',
        class: 'bord',
        'data-cle': 'sy_supprimer',
        onclick: () => void retirer(s)
      }, t('sy_supprimer'))));
    montrer();
  }
  async function retirer(s: StyleProjet) {
    const n = usages.get(s.id) ?? 0;
    let vers = s.caractere ? '' : s.base ?? 'corps';
    if (n) {
      const x = h('select', { name: 'vers' }, ...optionsVers(l, s));
      x.value = vers;
      if (!await boite(t('sy_supprimer_titre', { n: nomIci(s) }), [
        h('p', {}, t('sy_supprimer_aide', { n })),
        x
      ], [{ cle: 'annuler_dialogue', valeur: () => false }, {
        cle: 'sy_supprimer', valeur: () => {
          vers = x.value;
          return true;
        }, fort: true
      }], 'question')) return;
      usages.set(vers, (usages.get(vers) ?? 0) + n);
    }
    for (const [k, v] of retraits) if (v === s.id) retraits.set(k, vers);
    retraits.set(s.id, vers);
    l = l.filter(x => x !== s);
    id = vers || 'corps';
    peindre();
  }
  const neuf = (caractere: boolean) => {
    const s = cour(),
      n: StyleProjet = caractere ? {
        id: neufId(),
        nom: '',
        caractere: true,
        allure: s.caractere ? { ...s.allure } : { italique: true }
      } : {
        id: neufId(),
        nom: '',
        base: s.caractere ? 'corps' : estInterne(s.id) ? s.id : s.base,
        allure: s.caractere || estInterne(s.id) ? {} : { ...s.allure }
      };
    let i = 1;
    const nomme = () => t(caractere ? 'sy_neuf_car' : 'sy_neuf_par') + (i > 1 ? ` ${i}` : '');
    while (l.some(x => x.nom === nomme())) i++;
    n.nom = nomme();
    l.push(n);
    id = n.id;
    peindre();
    gauche.querySelector('.choisi')?.scrollIntoView({ block: 'nearest' });
    const x = droite.querySelector<HTMLInputElement>('[name=nom]');
    x?.focus();
    x?.select();
  };
  /** Styles d'un autre projet ; chaque nom déjà pris demande une décision. */
  async function reprendre() {
    const c = await invoke<string | null>('dialogue', { genre: 'dossier', titre: t('sy_reprendre'), nom: '' });
    if (!c) return;
    let v: StyleProjet[];
    try { v = lireStyles(await invoke<unknown>('styles_de', { chemin: c })); } catch (e) { avis(erreur(e)); return; }
    if (!v.length) { avis(t('sy_rien_a_reprendre')); return; }
    const pris = new Map(v.map(s => [s, inter({ checked: true, 'aria-label': nomIci(s) })])),
      que = new Map(v.map(s => [
        s,
        l.some(x => memeNom(x, s) && (!estInterne(x.id) || Object.keys(x.allure).length > 0)) ? h('select', {
          'aria-label': t('sy_conflit', { n: nomIci(s) })
        }, ...([
          'garder',
          'remplacer',
          ...(estInterne(s.id) ? [] : ['deux'])
        ]).map(x => h('option', { value: x }, T(`sy_${x}`)))) : null
      ]));
    const ok = await boite(t('sy_reprendre_titre'), [
      h('p', { class: 'note' }, t('sy_reprendre_aide')),
      h('div', {
        class: 'liste reprise'
      }, ...v.map(s => h('div', {
        class: 'item',
        'data-style': s.id
      }, h('span', {}, nomIci(s)), que.get(s), pris.get(s)!)))
    ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'sy_reprendre_oui', valeur: () => true, fort: true }]);
    if (!ok) return;
    l = reunir(l, v.filter(s => pris.get(s)!.checked), s => (que.get(s)?.value ?? 'remplacer') as Choix, neufId);
    if (!l.some(s => s.id === id)) id = 'corps';
    peindre();
  }
  const geste = (c: Cle, f: () => void) => h('button', {
    type: 'button',
    class: 'bord',
    'data-cle': c,
    onclick: f
  }, t(c));
  peindre();
  void lireTout().then(d => {
    docs = d;
    for (const x of d) { denombrer(x.contenu, usages); denombrer(x.notes, usages); }
    for (const [de, vers] of retraits) {
      usages.set(vers, (usages.get(vers) ?? 0) + (usages.get(de) ?? 0));
      usages.delete(de);
    }
    lister();
  }).catch(e => avis(erreur(e)));
  const ok = await boite(t('styles_projet').replace('…', ''), [
    h('div', {
      class: 'styles-boite'
    }, h('div', {}, gauche, h('div', {
      class: 'actions'
    }, geste(
      'sy_ajouter_par',
      () => neuf(false)
    ), geste('sy_ajouter_car', () => neuf(true)), geste('sy_reprendre', () => void reprendre()))), droite, essai)
  ], [
    { cle: 'annuler_dialogue', valeur: () => false },
    { cle: 'valider', valeur: () => true, fort: true }
  ], 'large styles');
  if (!ok) return;
  l = l.filter(s => !estInterne(s.id) || Object.keys(s.allure).length);
  for (const s of l) if (!estInterne(s.id)) {
    const n = s.nom || t('sy_sans_nom');
    let i = 1;
    const nom = () => i > 1 ? `${n} ${i}` : n;
    while (l.some(x => x !== s && !estInterne(x.id) && memeNom(x, { ...s, nom: nom() }))) i++;
    s.nom = nom();
  }
  const partis = [...retraits].filter(([i]) => tenus.some(s => s.id === i));
  if (partis.length) {
    const e = await operer(async () => {
      docs = await lireTout();
      const modifs = docs.flatMap(d => {
        const c = changer(d.contenu, partis), n = changer(d.notes, partis);
        return c || n ? [{ id: d.id, champs: { ...(c ? { contenu: c } : {}), ...(n ? { notes: n } : {}) } }] : [];
      });
      return modifs.length ? { nom: 'styles', modifs } : null;
    });
    if (!e && S.echec) return;
  }
  if (JSON.stringify(l) !== JSON.stringify(tenus)) await reglerProjet({ styles: l });
}
const changer = (b: Bloc[], l: [string, string][]): Bloc[] | null => {
  let x: Bloc[] | null = null;
  for (const [de, vers] of l) x = restyler(x ?? b, de, vers) ?? x;
  return x;
};

// ——— Passages d'un style ———
export interface HoteStyles {
  courant(): string;
  aller(doc: string, pos: number, fin: number, notes: boolean): Promise<void>
}
const MONTRES = 400;
const nomForme = (f: Forme) => t(([
  'surligne', 'commentaire', 'langue', 'lien', 'note'
].includes(f) ? 'fm_' + f : f) as Cle);
/** Tous les passages d'un style ou d'une mise en forme, où l'on veut ; un clic y mène, un autre style peut leur être donné ensemble. */
export async function chercherStyle(H: HoteStyles, depuis = '') {
  if (!S.P || !await assurer()) return;
  const cour = H.courant();
  let docs: Complet[];
  try { docs = await lireTout(); } catch (e) { avis(erreur(e)); return; }
  const rang = new Map(A.aplatir(S.arbre).map((x, i) => [x.id, i]));
  docs = docs.filter(d => rang.has(d.id) && !dansCorbeille(d.id)).sort((a, b) => rang.get(a.id)! - rang.get(b.id)!);
  const usages = new Map<string, number>();
  for (const d of docs) { denombrer(d.contenu, usages); denombrer(d.notes, usages); }
  const tous = [...STYLES_PARA, ...paragraphes().map(s => s.id), ...caracteres().map(s => s.id)],
    perdus = [...usages.keys()].filter(i => !tous.includes(i)),
    nommer = (i: string) => `${nomStyle(i)} (${(usages.get(i) ?? 0).toLocaleString('fr-FR')})`,
    option = (i: string) => h('option', { value: i }, nommer(i));
  const quel = h('select', {
    name: 'style', autofocus: true, 'aria-label': t('style'), onchange: () => {
      exclus.clear();
      cibler();
      lister();
    }
  }, h('optgroup', {
    label: t('sy_paragraphes')
  }, ...tous.filter(i => !carPerso.has(i)).map(option)), ...(carPerso.size ? [
    h('optgroup', { label: t('sy_caracteres') }, ...tous.filter(i => carPerso.has(i)).map(option))
  ] : []), h('optgroup', {
    label: t('sy_formes')
  }, ...FORMES.map(f => [
    f,
    docs.reduce((n, d) => n + passagesForme(d.contenu, f).length + passagesForme(d.notes, f).length, 0)
  ] as const).map(([f, n]) => h('option', {
    value: 'forme:' + f
  }, `${nomForme(f)} (${n.toLocaleString('fr-FR')})`))), ...(perdus.length ? [
    h('optgroup', {
      label: t('sy_retires')
    }, ...perdus.map((i, k) => h('option', { value: i }, `${t('sy_retire')} ${k + 1} (${usages.get(i)})`)))
  ] : []));
  const forme = () => quel.value.startsWith('forme:') ? quel.value.slice(6) as Forme : null, trouver = (b: Bloc[]) => {
    const f = forme();
    return f ? passagesForme(b, f) : passages(b, quel.value);
  };
  quel.value = tous.includes(depuis) && depuis !== 'corps'
    ? depuis
    : tous.find(i => i !== 'corps' && usages.get(i)) ?? 'titre';
  const ou = h('select', {
    name: 'ou', 'aria-label': t('portee'), onchange: () => {
      exclus.clear();
      lister();
    }
  }, h('option', {
    value: 'manuscrit'
  }, t('po_manuscrit')), ...(cour ? [h('option', { value: 'document' }, t('po_document'))] : []), h('option', {
    value: 'projet'
  }, t('po_projet')));
  const exclus = new Set<string>(),
    z = h('div', { class: 'choix passages', tabIndex: 0 }),
    etat = h('p', { class: 'note', role: 'status' }),
    vers = h('select', { name: 'vers', 'aria-label': t('sy_changer_en') });
  type P = Passage & { doc: string; notes: boolean };
  let l: P[] = [];
  const cle = (p: { doc: string; notes: boolean; pos: number }) => `${p.doc}|${p.notes ? 'n' : 'c'}|${p.pos}`;
  const estCar = (i: string) => !!forme()
    || carPerso.has(i)
    || (!tous.includes(i) && docs.every(d => !d.contenu.some(b => (b.attrs as {
      style?: string
    })?.style === i) && !d.notes.some(b => (b.attrs as { style?: string })?.style === i)));
  const cibler = () => {
    const i = quel.value;
    vers.hidden = !!forme();
    const b = vers.closest('form')?.querySelector<HTMLButtonElement>('.bas .fort');
    if (b) b.hidden = b.disabled = !!forme();
    vers.replaceChildren(h('option', {
      value: '-'
    }, t('sy_changer_en')), ...optionsVers(tenus, { id: i, caractere: estCar(i), allure: {} }));
  },
    compterChoix = () => {
      etat.textContent = l.length ? forme() ? t('sy_formes_n', {
        n: l.length
      }) + (l.length > MONTRES ? ' ' + t('sy_premiers', { n: MONTRES }) : '') : t('sy_trouves', {
        n: l.length,
        c: l.length - exclus.size
      }) + (l.length > MONTRES ? ' ' + t('sy_premiers', { n: MONTRES }) : '') : t('sy_aucun_passage');
    };
  function lister() {
    l = docs.filter(d => ou.value === 'projet' || (ou.value === 'document'
      ? d.id === cour
      : dansManuscrit(d.id))).flatMap(d => [
        ...trouver(d.contenu).map(p => ({ ...p, doc: d.id, notes: false })),
        ...trouver(d.notes).map(p => ({ ...p, doc: d.id, notes: true }))
      ]);
    let doc = '';
    const v: Node[] = [];
    for (const p of l.slice(0, MONTRES)) {
      if (p.doc !== doc) v.push(h('div', { class: 'docu' }, nomDe(doc = p.doc)[0]));
      const k = cle(p),
        court = (s: string, fin: boolean) => s.length <= 40 ? s : fin ? '…' + s.slice(-38) : s.slice(0, 38) + '…';
      v.push(h('div', { class: 'occ', 'data-pos': p.pos }, h('input', {
        type: 'checkbox',
        checked: !exclus.has(k),
        'aria-label': t('sy_choisir'),
        disabled: lecture(),
        hidden: !!forme(),
        onchange: (e: Event) => {
          if ((e.target as HTMLInputElement).checked) exclus.delete(k); else exclus.add(k);
          compterChoix();
        }
      }), h('button', {
        type: 'button', title: t('sy_y_aller'), onclick: (e: Event) => {
          (e.target as Element).closest('dialog')!.dispatchEvent(new Event('fermer'));
          void H.aller(p.doc, p.pos, p.fin, p.notes);
        }
      }, p.notes && h('small', {}, t('pr_notes') + ' · '), court(
        p.avant,
        true
      ), estCar(quel.value) ? h('b', {}, p.texte) : p.texte.slice(0, 160) || t('note_vide'), court(p.apres, false))));
    }
    z.replaceChildren(...v); z.scrollTop = 0; compterChoix();
  }
  cibler();
  lister();
  const r = await boite(t('style_chercher').replace('…', ''), [
    h('div', { class: 'deux-champs' }, quel, ou),
    z,
    etat,
    ...(lecture() ? [] : [vers])
  ], [
    { cle: 'fermer', valeur: () => false },
    ...(lecture() ? [] : [
      { cle: 'sy_changer' as Cle, valeur: () => vers.value !== '-' && l.length > exclus.size, fort: true }
    ])
  ], 'large');
  if (!r || forme()) return;
  const de = quel.value, cible = vers.value, touches = new Set(l.map(p => p.doc));
  let n = 0;
  const nom = nomStyle(cible || 'corps'), e = await operer(async () => {
    const d = await invoke<Complet[]>('lire_plusieurs', { ids: [...touches] }),
      dedans = (doc: string, notes: boolean) => (p: Passage) => !exclus.has(cle({ doc, notes, pos: p.pos })) && !!++n;
    const modifs = d.flatMap(x => {
      const c = restyler(x.contenu, de, cible, dedans(x.id, false)),
        k = restyler(x.notes, de, cible, dedans(x.id, true));
      return c || k ? [{ id: x.id, champs: { ...(c ? { contenu: c } : {}), ...(k ? { notes: k } : {}) } }] : [];
    });
    return modifs.length ? { nom: 'styler', modifs } : null;
  });
  if (e)
    avis(cible ? t('sy_changes', { n, s: nom }) : t('sy_otes', { n }), 6000, {
      nom: t('annuler'),
      faire: () => void annulerOp()
    });
}
