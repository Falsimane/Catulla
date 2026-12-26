// Espaces de travail : une disposition de la fenêtre, reprise d'un geste. Elle range les panneaux et les volets, jamais les documents.
import { avis, boite, cadre, champ, confirmer, h, inter, volante, type Entree } from './dom.ts';
import { correspond, espacesDe, type Disposition, type Espace } from './dispositions.ts';
import { rond } from './fenetre.ts';
import { pic } from './icones.ts';
import { appliquer, garderPrefs, prefs } from './preferences.ts';
import { t, type Cle } from './textes.ts';

export interface HoteEspaces { poser(d: Disposition): Promise<void>; lire(): Disposition }
let H: HoteEspaces; export const brancherEspaces = (x: HoteEspaces) => { H = x; accorderEspace(); };

export const nomEspace = (e: Espace) => e.fourni ? t(`espace_${e.fourni}` as Cle) : e.nom;
const detail = (e: Espace) => e.fourni ? t(`es_${e.fourni}` as Cle) : [
  t('es_votre'),
  e.theme && t(e.theme).toLowerCase()
].filter(Boolean).join(', ');
const touche = (i: number) => i < 4 ? `Maj+F${i + 1}` : '';
/** Celui dont la fenêtre a encore la disposition ; aucun dès que l'on change un panneau. */
export const espaceCourant = () => H && espacesDe(prefs.espaces).find(e => correspond(e, H.lire(), prefs.theme));
export async function prendreEspace(rang: number) {
  const e = espacesDe(prefs.espaces)[rang];
  if (!e) { avis(t('es_aucun')); return; }
  if (e.theme && prefs.theme !== e.theme) { prefs.theme = e.theme; void appliquer(); }
  await H.poser(e);
  garderPrefs();
  accorderEspace();
}

/** La disposition se lit avant son nom : panneaux, volets, et ce que chacun montre. */
export function vignette(e: Disposition): SVGElement {
  const r = (x: number, y: number, l: number, ht: number, c: string) =>
    `<rect class="${c}" x="${x}" y="${y}" width="${l}" height="${ht}" rx="2"/>`,
    corps = (m: string, x: number, y: number, l: number, ht: number) => {
      let s = r(x, y, l, ht, 'feuille');
      if (m === 'liege') for (let j = 0; j * 11 + 10 < ht - 3; j++)
        for (let i = 0; i * 13 + 13 < l; i++)
          s += r(x + 3 + i * 13, y + 4 + j * 11, 10, 8, 'fiche'); else for (let j = 0; j * 5 + 6 < ht - 3; j++)
        s += r(x + 5, y + 6 + j * 5, (l - 10) * (m === 'plan' ? 1 : j % 3 === 2 ? .6 : 1), 1.6, 'trait');
      return s;
    };
  const g = e.classeur ? 19 : 3, d = e.cote ? 53 : 69, l = d - g;
  let s = (e.classeur ? r(3, 6, 14, 36, 'rail') : '') + (e.cote ? r(55, 6, 14, 36, 'rail') : '');
  if (e.division === 'cote') {
    const a = Math.round((l - 2) * e.ratio);
    s += corps(e.modes[0], g, 6, a, 36) + corps(e.modes[1], g + a + 2, 6, l - a - 2, 36);
  } else if (e.division === 'dessous') {
    const a = Math.round(34 * e.ratio);
    s += corps(e.modes[0], g, 6, l, a) + corps(e.modes[1], g, 8 + a, l, 34 - a);
  } else s += corps(e.modes[0], g, 6, l, 36);
  const x = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  x.setAttribute('viewBox', '0 0 72 48');
  x.setAttribute('width', '72');
  x.setAttribute('height', '48');
  x.setAttribute('aria-hidden', 'true');
  x.classList.add('vignette');
  x.innerHTML = s;
  return x;
}

const nomBouton = h('span');
export const boutonEspace = h('button', {
  id: 'espace',
  type: 'button',
  title: t('espaces'),
  'aria-haspopup': 'true',
  'aria-expanded': 'false',
  onclick: () => ouvrirEspaces()
}, nomBouton, pic('bas', 14));
export function accorderEspace() {
  const e = espaceCourant(), n = e ? nomEspace(e) : t('es_autre');
  if (nomBouton.textContent !== n) nomBouton.textContent = n;
}
export function ouvrirEspaces() {
  const ici = espaceCourant(), choix = (e: Espace, i: number) => {
    const c = !!ici && nomEspace(e) === nomEspace(ici);
    return h('button', {
      type: 'button',
      class: 'espace',
      'data-espace': e.fourni ?? e.nom,
      'aria-pressed': String(c),
      autofocus: c,
      onclick: () => {
        fin();
        void prendreEspace(i);
      }
    }, vignette(e), h('span', {}, h('b', {}, nomEspace(e)), h('small', {}, detail(e))), h('kbd', {}, touche(i)));
  };
  const ligne = (c: 'garder_espace' | 'gerer_espaces', i: 'plus' | 'reglages', faire: () => void) => h('button', {
    type: 'button', class: 'ligne', 'data-c': c, onclick: () => {
      fin();
      faire();
    }
  }, pic(i, 16), h('span', {}, t(c)));
  const fin = volante(boutonEspace, t('espaces'), 'espaces', [
    ...espacesDe(prefs.espaces).map(choix),
    h('hr'),
    ligne('garder_espace', 'plus', () => void garderEspace()),
    prefs.espaces.length > 0 && ligne('gerer_espaces', 'reglages', () => void gererEspaces())
  ]);
}
export const entreesEspaces = (): (Entree | '-')[] => {
  const ici = espaceCourant();
  return [
    ...espacesDe(prefs.espaces).map((e, i): Entree => ({
      nom: nomEspace(e),
      touche: touche(i),
      coche: !!ici && nomEspace(ici) === nomEspace(e),
      faire: () => void prendreEspace(i)
    })),
    '-',
    { nom: t('garder_espace'), faire: () => void garderEspace() },
    { nom: t('gerer_espaces'), off: !prefs.espaces.length, faire: () => void gererEspaces() }
  ];
};

export async function garderEspace() {
  const nom = h('input', {
    type: 'text',
    name: 'nom',
    placeholder: t('es_exemple'),
    maxLength: 40,
    autofocus: true,
    oninput: () => libre()
  }),
    theme = inter({ name: 'theme' }), dit = h('p', { class: 'note', role: 'status' }), d = H.lire();
  const pris = () => espacesDe(prefs.espaces).some(e => nomEspace(e).toLowerCase() === nom.value.trim().toLowerCase()),
    libre = () => {
      const v = nom.value.trim();
      dit.textContent = v && pris() ? t('es_pris') : '';
      const b = nom.closest('dialog')?.querySelector<HTMLButtonElement>('button.fort');
      if (b) b.disabled = !v || pris();
    };
  setTimeout(libre);
  const corps: HTMLElement[] = [
    h('div', { class: 'apercuespace' }, vignette(d), h('p', { class: 'note' }, t('es_aide'))),
    champ('es_nom', nom),
    ...(prefs.theme === 'auto' ? [] : [champ('es_theme', theme)]),
    dit
  ];
  if (await boite<boolean>(t('garder_espace').replace('…', ''), corps, [
    { cle: 'annuler_dialogue', valeur: () => false },
    { cle: 'valider', valeur: () => true, fort: true }
  ]) !== true || !nom.value.trim() || pris())
    return;
  prefs.espaces.push({
    nom: nom.value.trim(),
    ...d,
    ...(theme.checked && prefs.theme !== 'auto' ? { theme: prefs.theme } : {})
  });
  garderPrefs();
  accorderEspace();
  avis(t('es_garde', { n: nom.value.trim() }), 3000);
}
/** Les vôtres seulement : ceux de Catulla restent, pour que Maj+F1 à F3 mènent toujours au même endroit. */
export async function gererEspaces() {
  const l = prefs.espaces.map(e => ({ ...e })), z = h('div', { class: 'gererespaces' });
  await cadre<null>(t('gerer_espaces').replace('…', ''), 'large', fin => {
    const peindre = () => z.replaceChildren(...(l.length ? l.map((e, i) => h('div', {
      class: 'champ'
    }, h('span', { class: 'rangee' }, vignette(e), h('input', {
      type: 'text',
      name: `espace-${i}`,
      value: e.nom,
      maxLength: 40,
      'aria-label': t('es_nom'),
      oninput: (x: Event) => {
        e.nom = (x.target as HTMLInputElement).value;
      }
    })), h('span', { class: 'rangee' }, h('button', {
      type: 'button', class: 'bord', 'data-c': 'es_reprendre', onclick: () => {
        Object.assign(e, H.lire());
        peindre();
      }
    }, t('es_reprendre')), rond(t('retirer', { n: e.nom }), 'corbeille', () => void (async () => {
      if (await confirmer(t('es_retirer', { n: e.nom }), 'retirer_oui')) {
        l.splice(i, 1);
        peindre();
      }
    })(), 16)))) : [h('p', { class: 'note' }, t('es_aucun'))]));
    peindre();
    return h('form', {
      onsubmit: (e: Event) => {
        e.preventDefault();
        prefs.espaces = l.filter(x => x.nom.trim()).map(x => ({ ...x, nom: x.nom.trim() }));
        garderPrefs();
        accorderEspace();
        fin(null);
      }
    }, h('h2', {}, t('gerer_espaces').replace('…', '')), h('div', {
      class: 'dedans'
    }, z), h('div', {
      class: 'bas'
    }, h('button', {
      type: 'button',
      class: 'bord',
      onclick: () => fin(null)
    }, t('annuler_dialogue')), h('button', { type: 'submit', class: 'fort' }, t('valider'))));
  });
}
