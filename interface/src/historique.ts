// Historique d'écriture : ce qui se tape est cumulé en mémoire, puis envoyé au projet de temps en temps ; l'écran le montre.
import { invoke } from './api.ts';
import { avis, boite, h } from './dom.ts';
import { dansManuscrit, enFile, lecture, S } from './etat.ts';
import { totalManuscrit } from './dialogues.ts';
import {
  csv, cumuler, graduer, parJours, parMois, remettre, resumer, reunirAttente, serie, type Attente,
  type Barre, type Jours, type Portee
} from './suivi.ts';
import { erreur, t, type Cle } from './textes.ts';
let attente: Attente = new Map(), minuterie = 0;
/** Appelé à la frappe : une addition en mémoire, rien d'autre. */
export function noterEcrit(jour: string, doc: string, d: number) {
  cumuler(attente, jour, doc, d);
  if (!minuterie) minuterie = window.setTimeout(() => void viderHistorique(), 8000);
}
/** Envoie au projet ce qui attend. En cas d'échec, tout reste en attente jusqu'à la fois suivante. */
export async function viderHistorique(): Promise<void> {
  clearTimeout(minuterie);
  minuterie = 0;
  if (!attente.size || !S.P || lecture()) return;
  const l = attente;
  attente = new Map();
  try {
    await enFile(() => invoke('noter_historique', { jours: reunirAttente(l, dansManuscrit, totalManuscrit().mots) }));
  } catch {
    remettre(attente, l);
    minuterie = window.setTimeout(() => void viderHistorique(), 30000);
  }
}
export function oublierHistorique() { attente = new Map(); clearTimeout(minuterie); minuterie = 0; }

const base = (c: string) => c.split('/').pop()!,
  nb = (n: number) => n.toLocaleString('fr-FR').replace('-', '−'),
  signe = (n: number) => (n > 0 ? '+' : '') + nb(n), SVG = 'http://www.w3.org/2000/svg';
const s = (nom: string, a: Record<string, string | number>, ...enfants: (Element | string)[]) => {
  const e = document.createElementNS(SVG, nom);
  for (const k in a) e.setAttribute(k, String(a[k]));
  e.append(...enfants);
  return e;
};
const dateDe = (c: string, long = false) => c.length === 7 ? new Date(c + '-15T12:00:00').toLocaleDateString('fr-FR', {
  month: long ? 'long' : 'short',
  year: 'numeric'
}) : new Date(c + 'T12:00:00').toLocaleDateString('fr-FR', long ? {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
} : { day: 'numeric', month: 'short' });
/** Barres depuis zéro : au-dessus, des mots gagnés ; au-dessous, plus de mots retirés qu'écrits. */
function graphique(l: Barre[], objectif: number | null): HTMLElement {
  const L = 700,
    H = 230,
    G = 52,
    D = 8,
    HA = 14,
    B = 26,
    tr = graduer([...l.map(x => x.gain), objectif ?? 0]),
    haut = tr[tr.length - 1],
    bas = tr[0],
    y = (v: number) => HA + (haut - v) / (haut - bas) * (H - HA - B),
    pas = (L - G - D) / l.length,
    large = Math.min(24, Math.max(3, pas - 4)),
    bulle = h('div', { class: 'bullebarre', hidden: true }),
    svg = s('svg', { viewBox: `0 0 ${L} ${H}`, role: 'group', 'aria-label': t('hi_graphique') });
  for (const v of tr)
    svg.append(s('line', {
      x1: G,
      x2: L - D,
      y1: y(v),
      y2: y(v),
      class: v ? 'grille' : 'base'
    }), s('text', { x: G - 8, y: y(v) + 4, class: 'axe', 'text-anchor': 'end' }, nb(v)));
  const saut = l.length > 14 ? 5 : l.length > 7 ? 2 : 1, mieux = resumer(l).mieux;
  l.forEach((x, i) => {
    const cx = G + pas * (i + .5),
      g = x.gain,
      hb = Math.max(g ? 2 : 0, Math.abs(y(0) - y(g))),
      r = Math.min(4, hb, large / 2),
      x0 = cx - large / 2, x1 = cx + large / 2, z = y(0), k = g > 0 ? -1 : 1, f = z + k * hb;
    const zone = s('g', {
      class: 'barre',
      tabindex: 0,
      role: 'img',
      'data-jour': x.cle,
      'aria-label': `${dateDe(x.cle, true)} : ${signe(g)} ${t('hi_mots')}`
    }, s('rect', { x: G + pas * i, y: HA, width: pas, height: H - HA - B, class: 'touche' }));
    if (g)
      zone.append(s('path', {
        d: `M${x0} ${z}V${f - k * r}Q${x0} ${f} ${x0 + r} ${f}H${x1 - r}Q${x1} ${f} ${x1} ${f - k * r}V${z}Z`,
        class: 'plein'
      }));
    if (mieux === x && g > 0)
      zone.append(s('text', {
        x: Math.min(cx, L - D - 14),
        y: f - 5,
        class: 'pointe',
        'text-anchor': 'middle'
      }, nb(g)));
    svg.append(zone);
    if ((l.length - 1 - i) % saut === 0)
      svg.append(s('text', {
        x: Math.min(cx, L - D - 18),
        y: H - 7,
        class: 'axe',
        'text-anchor': 'middle'
      }, dateDe(x.cle)));
    const montrer = () => {
      bulle.replaceChildren(
        h('b', {}, dateDe(x.cle, true)),
        h('span', {}, x.vide ? t('hi_rien') : `${signe(g)} ${t('hi_mots')}`),
        ...(x.vide ? [] : [
          h('small', {}, t('hi_detail', { e: nb(x.ecrits), r: nb(x.retires) }))
        ]),
        ...(objectif ? [h('small', {}, t('hi_objectif', { n: nb(objectif) }))] : [])
      );
      bulle.hidden = false;
      const p = cx / L * 100;
      bulle.style.left = p + '%';
      bulle.style.transform = `translateX(${p > 75 ? '-100%' : p < 25 ? '0' : '-50%'})`;
    }, cacher = () => { bulle.hidden = true; };
    zone.addEventListener('mouseenter', montrer);
    zone.addEventListener('focus', montrer);
    zone.addEventListener('mouseleave', cacher);
    zone.addEventListener('blur', cacher);
  });
  if (objectif)
    svg.append(s('line', {
      x1: G,
      x2: L - D,
      y1: y(objectif),
      y2: y(objectif),
      class: 'vise'
    }), s('text', { x: G + 4, y: y(objectif) - 5, class: 'pointe' }, t('hi_objectif', { n: nb(objectif) })));
  return h('div', { class: 'graphe' }, svg as unknown as HTMLElement, bulle);
}
export async function historique(jour: string) {
  await viderHistorique();
  let tout: Jours;
  try { tout = await invoke<Jours>('historique'); } catch (e) { avis(erreur(e)); return; }
  let duree: 'jours' | 'mois' = 'jours', portee: Portee = 'manuscrit';
  const corps = h('div', { class: 'histo' }), seance = S.P?.manifeste.reglages.but?.session ?? null;
  const choix = <T extends string>(nom: string, l: [T, Cle][], lu: () => T, mettre: (v: T) => void) => h('div', {
    class: 'groupe',
    role: 'radiogroup',
    'aria-label': t(nom as Cle)
  }, ...l.map(([v, c]) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': lu() === v, 'data-cle': c, onclick: () => {
      mettre(v);
      peindre(c);
    }
  }, t(c)))),
    tuile = (cle: Cle, v: string, sous = '') => h('div', {
      class: 'tuile',
      'data-k': cle
    }, h('span', {}, t(cle)), h('strong', {}, v), h('small', {}, sous));
  function peindre(viser?: string) {
    const l = duree === 'jours' ? parJours(tout, jour, 30, portee) : parMois(tout, jour, 12, portee),
      auj = parJours(tout, jour, 1, portee)[0],
      jours30 = duree === 'jours' ? l : parJours(tout, jour, 366, portee),
      { moyenne, mieux } = resumer(jours30), n = serie(tout, jour, portee), lignes = l.filter(x => !x.vide).reverse();
    corps.replaceChildren(h('div', {
      class: 'filtres'
    }, choix('hi_duree', [['jours', 'hi_jours'], ['mois', 'hi_mois']], () => duree, v => {
      duree = v;
    }), choix('hi_portee', [['manuscrit', 'hi_manuscrit'], ['tout', 'hi_tout']], () => portee, v => {
      portee = v;
    }), h('button', {
      type: 'button',
      class: 'bord',
      'data-cle': 'hi_exporter',
      disabled: !Object.keys(tout).length,
      onclick: () => void exporter()
    }, t('hi_exporter'))),
      h('div', {
        class: 'tuiles'
      }, tuile('hi_aujourdhui', signe(auj.gain), auj.vide ? '' : t('hi_detail', {
        e: nb(auj.ecrits),
        r: nb(auj.retires)
      })), tuile('hi_serie', t('hi_n_jours', {
        n
      })), tuile(
        'hi_moyenne',
        moyenne == null ? '—' : signe(moyenne),
        t('hi_moyenne_aide')
      ), tuile('hi_mieux', mieux ? signe(mieux.gain) : '—', mieux ? dateDe(mieux.cle) : '')),
      ...(Object.keys(tout).length ? [
        h('p', { class: 'note' }, t(duree === 'jours' ? 'hi_titre_jours' : 'hi_titre_mois')),
        graphique(l, duree === 'jours' ? seance : null),
        h('details', {}, h('summary', {}, t('hi_tableau')), h('div', {
          class: 'defile'
        }, h('table', {
          class: 'stats'
        }, h('tr', {}, ...([
          'hi_date', 'hi_ecrits', 'hi_retires', 'hi_gain', 'hi_total'
        ] as const).map(c => h('th', {}, t(c)))), ...lignes.map(x => h('tr', {
          'data-jour': x.cle
        }, h(
          'td',
          {},
          dateDe(x.cle, true)
        ), h(
          'td',
          {},
          nb(x.ecrits)
        ), h('td', {}, nb(x.retires)), h('td', {}, signe(x.gain)), h('td', {}, nb(x.total ?? 0)))))))
      ] : [h('p', { class: 'note rien' }, t('hi_vide'))]));
    if (viser) corps.querySelector<HTMLElement>(`[data-cle=${viser}]`)?.focus();
  }
  const exporter = async () => {
    const c = await invoke<string | null>('dialogue', {
      genre: 'nouveau',
      titre: t('hi_exporter'),
      nom: `${S.P!.manifeste.titre || 'Catulla'} - ${t('historique')}.csv`
    });
    if (!c) return;
    const chemin = /\.csv$/i.test(c) ? c : c + '.csv';
    try {
      await invoke('exporter_csv', {
        chemin,
        texte: csv(tout, ([
          'hi_date', 'hi_ecrits', 'hi_retires', 'hi_gain', 'hi_c_autres_e', 'hi_c_autres_r',
          'hi_c_autres_g', 'hi_total'
        ] as const).map(k => t(k)))
      });
      avis(t('hi_exporte', { n: base(chemin) }));
    } catch (e) { avis(erreur(e)); }
  };
  peindre();
  await boite(t('historique'), [
    corps,
    h('p', { class: 'note' }, t('hi_aide'))
  ], [{ cle: 'fermer', valeur: () => null, fort: true }], 'large');
}
