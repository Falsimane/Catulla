import { REGLES, type Regles } from './typo.ts';
import { invoke } from './api.ts';
import { boite, choixPolices, h, inter } from './dom.ts';
import { pic, type Trace } from './icones.ts';
import { t, type Cle } from './textes.ts';
import { THEMES } from './dispositions.ts';
import { DEFAUT, fusion, sansRangement, type Prefs } from './defauts.ts';
export {
  DEFAUT, type Prefs, type Division, type Onglet, type EtatProjet, type EtatVolet,
  type VoletPrefs, type Cible
} from './defauts.ts';
export let prefs: Prefs = structuredClone(DEFAUT);
export async function chargerPrefs(neuf = false) {
  const v = await invoke<Record<string, unknown>>('lire_preferences');
  prefs = fusion(neuf ? sansRangement(v) : v);
}
/** Écriture différée, jamais repoussée : une frappe continue ne doit pas l'empêcher. */
let attente = 0; export const garderPrefs = () => { attente ||= window.setTimeout(ecrirePrefs, 400); };
export async function ecrirePrefs() {
  clearTimeout(attente);
  attente = 0;
  try { await invoke('ecrire_preferences', { v: prefs }); } catch (e) { console.error(e); }
}
let fine = '', bureau: boolean | null = null;
/** Demande au bureau s'il est en sombre ; sans réponse, on garde l'avis du moteur. */
export async function suivreBureau() {
  try { bureau = await invoke<boolean | null>('bureau_sombre'); } catch { bureau = null; }
  await appliquer();
}
/** Racines qui portent le thème et les mesures du texte : la fenêtre principale, puis les fenêtres détachées. */
export const racines = new Set<HTMLElement>([document.documentElement]);
/** « À côté » montre des textes : il a sa propre largeur. */
export const largeurCote = (): 'inspecteur' | 'acote' => prefs.onglet === 'signets' ? 'acote' : 'inspecteur';
export async function appliquer() {
  const r = document.documentElement;
  const enFocus = document.body.classList.contains('focus'),
    F = prefs.focus,
    force = enFocus && F.fond !== 'atelier' ? F.fond === 'sombre' || F.fond === 'nuit' ? 'sombre' : 'clair' : null;
  document.body.classList.toggle('barre', prefs.barreMenus);
  document.body.dataset.fond = enFocus ? F.fond : '';
  document.body.classList.toggle('net', enFocus && !F.pale);
  r.dataset.theme = force
    ? force
    : prefs.theme === 'auto'
      ? (bureau ?? matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair')
      : prefs.theme;
  const police = prefs.police.replace(/["\\;{}]/g, '');
  if (fine !== police) {
    fine = police;
    r.style.setProperty('--police', `"${police}",serif`);
    try {
      const x = await invoke<{ fine: boolean }>('polices', { police });
      if (!x.fine && fine === police) r.style.setProperty('--police', `"Catulla Fine","${police}",serif`);
    } catch { /* le moteur choisira une police de repli */ }
  }
  for (const [k, v] of Object.entries({
    '--taille': prefs.taille + 'px',
    '--zoom': prefs.zoom,
    '--largeur': prefs.largeur,
    '--interligne': prefs.interligne,
    '--f-largeur': F.largeur,
    '--f-zoom': prefs.zoom * F.taille / 100,
    '--l-classeur': (prefs.classeurVisible ? prefs.classeur : 0) + 'px',
    '--l-inspecteur': prefs[largeurCote()] + 'px'
  }))
    r.style.setProperty(k, String(v));
  for (const x of racines) if (x !== r) { x.dataset.theme = r.dataset.theme; x.style.cssText = r.style.cssText; }
}
type Reglette = 'taille' | 'largeur' | 'interligne' | 'delai' | 'garder';
const PAGES: [string, Trace, Cle][] = [
  ['ecran', 'texte', 'p_ecran'], ['typo', 'page', 'p_typo'], ['focus', 'focus', 'p_focus'],
  ['ortho', 'coche', 'p_ortho_court'], ['fichiers', 'horloge', 'p_fichiers']
];
let page = 'ecran';
/** Signes d'une ligne pleine, mesurés avec la police choisie. */
function signesParLigne(largeur = prefs.largeur): number {
  const c = document.createElement('canvas').getContext('2d')!, x = t('p_essai');
  c.font = `100px "${prefs.police.replace(/["\\]/g, '')}", serif`;
  return Math.round(largeur * 100 / (c.measureText(x).width / x.length));
}
export async function dialoguePrefs(change: () => void) {
  const { familles } = await invoke<{ familles: string[] }>('polices', { police: prefs.police });
  const avant = structuredClone(prefs), dires: (() => void)[] = [], maj = () => {
    void appliquer();
    change();
    dires.forEach(f => f());
  };
  const champ = (c: Cle, e: HTMLElement) => h('label', { class: 'champ' }, h('span', {}, t(c)), e);
  const glis = (k: Reglette, min: number, max: number, pas: number, dit: (v: number) => string) => {
    const o = h('output', {}),
      i = h('input', {
        type: 'range',
        min,
        max,
        step: pas,
        value: String(prefs[k]),
        name: k,
        oninput: () => regler(),
        onchange: () => regler()
      }),
      regler = () => {
        prefs[k] = Math.min(max, Math.max(min, Number(i.value) || DEFAUT[k]));
        maj();
      };
    dires.push(() => { o.textContent = dit(prefs[k]); });
    return h('span', { class: 'glis' }, i, o);
  };
  const liste = (v: string, o: [string, string][], f: (v: string) => void, nom: string) => h('select', {
    name: nom, onchange: (e: Event) => {
      f((e.target as HTMLSelectElement).value);
      maj();
    }
  }, ...o.map(([a, b]) => h('option', { value: a, selected: a === v }, b)));
  const coche = (v: boolean, f: (v: boolean) => void, nom: string) => inter({
    checked: v, name: nom, onchange: (e: Event) => {
      f((e.target as HTMLInputElement).checked);
      maj();
    }
  });
  const theme = () => h('div', {
    class: 'segments',
    role: 'group',
    'aria-label': t('p_theme')
  }, ...(['auto', ...THEMES] as const).map(x => {
    const b = h('button', { type: 'button', 'data-theme': x, onclick: () => { prefs.theme = x; maj(); } }, t(x));
    dires.push(() => b.setAttribute('aria-pressed', String(prefs.theme === x)));
    return b;
  }));
  /** Une ligne par abréviation ; celle que l'on laisse vide disparaît à la fermeture. */
  const abreviations = () => {
    const z = h('div', { class: 'abrevs' }), peindre = (foyer = -1) => {
      z.replaceChildren(...prefs.abrev.map((x, i) => h('div', { class: 'abrev' }, h('input', {
        type: 'text',
        name: `ab-de-${i}`,
        value: x[0],
        placeholder: t('ab_de'),
        'aria-label': t('ab_de'),
        oninput: (e: Event) => {
          x[0] = (e.target as HTMLInputElement).value.trim();
        }
      }), h('span', {}, '→'), h('input', {
        type: 'text',
        name: `ab-en-${i}`,
        value: x[1],
        placeholder: t('ab_en'),
        'aria-label': t('ab_en'),
        oninput: (e: Event) => {
          x[1] = (e.target as HTMLInputElement).value;
        }
      }), h('button', {
        type: 'button',
        class: 'rond',
        title: t('retirer', { n: x[0] }),
        'aria-label': t('retirer', { n: x[0] }),
        onclick: () => {
          prefs.abrev.splice(i, 1);
          peindre();
        }
      }, pic('fermer', 14)))), h('button', {
        type: 'button', class: 'bord', 'data-c': 'ab_ajouter', onclick: () => {
          prefs.abrev.push(['', '']);
          peindre(prefs.abrev.length - 1);
        }
      }, pic('plus', 14), t('ab_ajouter')));
      if (foyer >= 0) z.querySelector<HTMLElement>(`[name=ab-de-${foyer}]`)?.focus();
    };
    peindre();
    return z;
  };
  /** Un autre disque, une clé, un dossier synchronisé : là où une panne de l'ordinateur n'emporte pas tout. */
  const dossierAilleurs = () => {
    const z = h('div', { class: 'champ ailleurs' }), peindre = () => z.replaceChildren(
      h('span', {}, t('p_ailleurs'), h('small', {}, prefs.ailleurs || t('p_ailleurs_non'))),
      h('span', { class: 'glis' }, h('button', {
        type: 'button', class: 'bord', 'data-c': 'ailleurs', onclick: async () => {
          const d = await invoke<string | null>('dialogue', { genre: 'dossier', titre: t('p_ailleurs'), nom: '' });
          if (d) { prefs.ailleurs = d; maj(); peindre(); }
        }
      }, t('choisir_dossier')), prefs.ailleurs ? h('button', {
        type: 'button', class: 'rond', 'data-c': 'ailleurs_non', title: t('p_ailleurs_fin'),
        'aria-label': t('p_ailleurs_fin'), onclick: () => { prefs.ailleurs = ''; maj(); peindre(); }
      }, pic('fermer', 14)) : null)
    );
    peindre();
    return z;
  };
  const nb = (n: number) => n.toLocaleString('fr-FR'),
    fond = h('div', { class: 'fond' }), corps: Record<string, () => Node[]> = {
      ecran: () => [
        h('div', { class: 'champ' }, h('span', {}, t('p_theme')), theme()),
        champ('p_barre', coche(prefs.barreMenus, v => { prefs.barreMenus = v; }, 'barreMenus')),
        champ('p_police', h('select', {
          name: 'police', onchange: (e: Event) => {
            prefs.police = (e.target as HTMLSelectElement).value;
            maj();
          }
        }, ...choixPolices(prefs.police, familles))),
        champ('p_taille', glis('taille', 10, 40, 1, n => t('p_points', { n }))),
        champ('p_largeur', glis('largeur', 20, 80, 1, () => t('p_signes', { n: signesParLigne() }))),
        champ('p_interligne', glis('interligne', 1, 3, .1, nb)),
        h('div', {
          class: 'essai'
        }, t('p_essai'))
      ],
      typo: () => [...(Object.keys(REGLES) as (keyof Regles)[]).map(k => champ(`t_${k}`, coche(prefs.typo[k], v => {
        prefs.typo[k] = v;
      }, k))), h('p', {
        class: 'note'
      }, t('p_typo_aide')), h('h3', {}, t('ab_titre')), champ('ab_actives', coche(prefs.abreger, v => {
        prefs.abreger = v;
      }, 'abreger')), abreviations(), h('p', { class: 'note' }, t('ab_aide'))],
      focus: () => {
        const F = prefs.focus,
          gl = (k: 'largeur' | 'taille', min: number, max: number, pas: number, dit: () => string) => {
            const o = h('output', {}), i = h('input', {
              type: 'range', min, max, step: pas, value: String(F[k]), name: 'focus-' + k, oninput: () => {
                F[k] = Math.min(max, Math.max(min, Number(i.value) || DEFAUT.focus[k]));
                maj();
              }
            });
            dires.push(() => { o.textContent = dit(); });
            return h('span', { class: 'glis' }, i, o);
          };
        return [champ('p_f_pale', coche(F.pale, v => {
          F.pale = v;
        }, 'focus-pale')), champ('p_f_machine', coche(F.machine, v => {
          F.machine = v;
        }, 'focus-machine')), champ('p_largeur', gl('largeur', 20, 80, 1, () => t('p_signes', {
          n: signesParLigne(F.largeur)
        }))), champ(
          'p_taille',
          gl('taille', 80, 200, 5, () => F.taille + '\u00a0%')
        ), champ('p_f_fond', liste(F.fond, ([
          'atelier', 'clair', 'sombre', 'papier', 'nuit'
        ] as const).map(x => [
          x,
          t(`p_f_${x}`)
        ] as [string, string]), v => {
          F.fond = v as typeof F.fond;
        }, 'focus-fond')), h('p', { class: 'note' }, t('p_f_aide'))];
      },
      ortho: () => [champ('p_ortho_oui', coche(prefs.ortho, v => {
        prefs.ortho = v;
      }, 'ortho')), h('p', { class: 'note' }, t('p_ortho_aide'))],
      fichiers: () => [
        champ('p_delai', glis('delai', .5, 30, .5, n => t('p_secondes', { n }))),
        champ('p_garder', glis('garder', 1, 100, 1, nb)),
        dossierAilleurs(),
        h('p', { class: 'note' }, t('p_sauve_aide')),
        champ('p_rouvrir', coche(prefs.rouvrir, v => {
          prefs.rouvrir = v;
        }, 'rouvrir')),
        champ('p_inst_sauve', coche(prefs.instSauve, v => { prefs.instSauve = v; }, 'instSauve'))
      ]
    };
  const pages = h('nav', {
    class: 'pages',
    role: 'tablist'
  }, h('strong', {}, t('preferences').replace('…', '')), ...PAGES.map(([k, i, c]) => h('button', {
    type: 'button',
    role: 'tab',
    'data-page': k,
    onclick: () => tourner(k)
  }, pic(i, 18), t(c)))),
    tourner = (k: string) => {
      page = k;
      dires.length = 0;
      fond.replaceChildren(...corps[k]());
      fond.scrollTop = 0;
      pages.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.page === k)));
      dires.forEach(f => f());
    };
  tourner(page);
  const r = await boite<'ok' | 'defaut'>(t('preferences').replace('…', ''), [
    pages, fond
  ], [{ cle: 'p_defaut', valeur: () => 'defaut' }, { cle: 'p_termine', valeur: () => 'ok', fort: true }], 'prefs');
  // Sur place : les volets gardent une référence à leurs réglages.
  if (r === 'defaut') {
    const d = structuredClone(DEFAUT), { volets, ...reste } = d;
    Object.assign(prefs, reste, {
      abrev: avant.abrev,
      recents: avant.recents,
      favoris: avant.favoris,
      projets: avant.projets,
      division: avant.division,
      classeurVisible: avant.classeurVisible,
      inspecteurVisible: avant.inspecteurVisible
    });
    volets.forEach((v, i) => Object.assign(prefs.volets[i], v));
  }
  prefs.abrev = prefs.abrev.filter(([a, b]) => a && b); maj(); await ecrirePrefs();
}
