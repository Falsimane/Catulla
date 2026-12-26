// Rechercher ou agir : un seul champ pour ouvrir un document, retrouver un passage ou lancer une commande.
import * as A from './arbre.ts';
import { invoke, type Trouvaille } from './api.ts';
import { cadre, h, type Entree } from './dom.ts';
import { aEcrire, dansCorbeille, estTrait, enregistrer, fiches, nomDe, S } from './etat.ts';
import { classer, plier } from './filtre.ts';
import { icone, pic, type Trace } from './icones.ts';
import { SYNONYMES, t, type Cle } from './textes.ts';
export interface HotePalette {
  recents(): string[];
  actions(): (Entree & { cle: string; menu: string })[];
  ouvrir(id: string, autre: boolean, mot: string): void;
  tout(q: string): void
}
interface Choix {
  cle: string;
  dessin: Node;
  nom: Node[];
  sous: Node[];
  bout: string;
  classe: string;
  faire: (autre: boolean) => void
}
/** Actions proposées avant toute saisie, et dessin de quelques autres. */
const DEPART = ['nouveau_texte', 'nouveau_dossier', 'compiler', 'objectifs', 'statistiques', 'reglages_projet'],
  DESSINS: Record<string, Trace> = {
    nouveau_texte: 'plus',
    nouveau_projet: 'plus',
    nouveau_dossier: 'dossier',
    nouveau_haut: 'dossier',
    nouveau_modele: 'plus',
    ouvrir_projet: 'dossier',
    compiler: 'livre',
    importer: 'importer',
    importer_medias: 'importer',
    exporter: 'exporter',
    note: 'note',
    lien: 'lien',
    ouvrir_lien: 'ouvrir',
    scinder: 'scinder',
    scinder_titre: 'scinder',
    v_texte: 'texte',
    v_liege: 'liege',
    v_plan: 'plan',
    plan_livre: 'graphe',
    diviser_cote: 'diviser',
    diviser_dessous: 'diviser',
    classeur: 'classeur',
    inspecteur: 'inspecteur',
    focus: 'focus',
    jeter: 'corbeille',
    vider: 'corbeille',
    trouver: 'chercher',
    chercher_projet: 'chercher',
    remplacer_partout: 'chercher',
    restaurer_sauvegarde: 'horloge',
    afficher_sauvegardes: 'horloge',
    prendre: 'horloge',
    prendre_nomme: 'horloge',
    instantanes: 'horloge',
    versions_projet: 'horloge'
  };
/** Marque dans un nom les lettres cherchées, accents mis à part. */
function marquer(nom: string, mots: string[]): Node[] {
  const s = plier(nom);
  if (s.length !== nom.length) return [document.createTextNode(nom)];
  const oui = new Array<boolean>(nom.length).fill(false);
  for (const m of mots) { const i = s.indexOf(m); if (i >= 0) oui.fill(true, i, i + m.length); }
  const l: Node[] = [];
  for (let i = 0; i < nom.length;) {
    let j = i;
    while (j < nom.length && oui[j] === oui[i]) j++;
    const x = nom.slice(i, j);
    l.push(oui[i] ? h('mark', {}, x) : document.createTextNode(x));
    i = j;
  }
  return l;
}
const chemin = (i: string) => A.ancetres(S.arbre, i).map(x => nomDe(x)[0]).join(' › ');
export async function palette(H: HotePalette) {
  const ids = A.aplatir(S.arbre).map(x => x.id).filter(i => !dansCorbeille(i) && !estTrait(i)),
    noms = ids.map(i => [i, plier(nomDe(i)[0])] as const),
    actions = H.actions().map(a => [a, plier(`${a.nom} ${SYNONYMES[a.cle as Cle] ?? ''}`)] as const);
  let choix: Choix[] = [], ou = 0, n = 0, attente = 0, passages: { q: string; l: Trouvaille[] } = { q: '', l: [] };
  let suite: (() => void) | null = null;
  await cadre<null>(t('agir'), 'palette', fin => {
    const q = h('input', {
      type: 'text',
      placeholder: t('agir'),
      'aria-label': t('agir'),
      role: 'combobox',
      'aria-expanded': 'true',
      'aria-controls': 'trouves',
      autocomplete: 'off',
      autofocus: true
    }),
      z = h('div', { class: 'trouves', id: 'trouves', role: 'listbox' });
    const prendre = (c: Choix | undefined, autre: boolean) => {
      if (!c) return;
      suite = () => c.faire(autre);
      fin(null);
    };
    const doc = (i: string, mots: string[]): Choix => ({
      cle: 'd' + i,
      dessin: icone(fiches.get(i)!, false),
      nom: marquer(nomDe(i)[0], mots),
      sous: [document.createTextNode(chemin(i))],
      bout: '',
      classe: '',
      faire: autre => H.ouvrir(i, autre, '')
    });
    const action = (a: ReturnType<HotePalette['actions']>[number], mots: string[]): Choix => ({
      cle: 'a' + a.cle,
      dessin: pic(DESSINS[a.cle] ?? 'droite', 19),
      nom: marquer(a.nom, mots),
      sous: [document.createTextNode(a.menu)],
      bout: a.touche ?? '',
      classe: '',
      faire: () => a.faire()
    });
    const viser = (i: number, voir = true) => {
      ou = Math.max(0, Math.min(choix.length - 1, i));
      [...z.querySelectorAll<HTMLElement>('.choixp')].forEach((x, k) => {
        x.classList.toggle('choisi', k === ou);
        x.setAttribute('aria-selected', String(k === ou));
        if (k === ou) {
          q.setAttribute('aria-activedescendant', x.id);
          if (voir) x.scrollIntoView({ block: 'nearest' });
        }
      });
      if (!ou && voir) z.scrollTop = 0;
    };
    const peindre = (garder: boolean) => {
      const x = q.value.trim(),
        mots = plier(x).split(/\s+/).filter(Boolean),
        avant = garder ? choix[ou]?.cle : '', groupes: [string, Choix[]][] = [];
      if (!mots.length) {
        const r = H.recents().filter(i => fiches.has(i) && !dansCorbeille(i)).slice(0, 6);
        groupes.push([
          t(r.length ? 'pl_recents' : 'pl_docs'),
          (r.length ? r : ids.slice(0, 6)).map(i => doc(i, []))
        ], [t('pl_actions'), DEPART.flatMap(c => {
          const a = actions.find(y => y[0].cle === c);
          return a ? [action(a[0], [])] : [];
        })]);
      }
      else {
        groupes.push([t('pl_docs'), classer(noms, mots).slice(0, 8).map(i => doc(i, mots))]);
        if (passages.q)
          groupes.push([
            t('pl_textes'),
            [
              ...passages.l.slice(0, 5).map((p): Choix => ({
                cle: 't' + p.id,
                dessin: icone(fiches.get(p.id)!, false),
                nom: [document.createTextNode(nomDe(p.id)[0])],
                sous: p.extrait.split(/(\x01[^\x02]*\x02)/).map(s => s.startsWith('\x01')
                  ? h('mark', {}, s.slice(1, -1))
                  : document.createTextNode(s)),
                bout: '',
                classe: ' passage',
                faire: autre => H.ouvrir(p.id, autre, x)
              })),
              ...(passages.l.length ? [
                {
                  cle: 'tout',
                  dessin: pic('chercher', 19),
                  nom: [document.createTextNode(t('pl_tout'))],
                  sous: [],
                  bout: 'Ctrl+Maj+F',
                  classe: ' ligneseule',
                  faire: () => H.tout(x)
                }
              ] : [])
            ]
          ]);
        groupes.push([t('pl_actions'), classer(actions, mots).slice(0, 6).map(a => action(a, mots))]);
      }
      const pleins = groupes.filter(g => g[1].length);
      choix = pleins.flatMap(g => g[1]);
      let k = 0;
      z.replaceChildren(...pleins.flatMap(([titre, l]) => [h('h3', {}, titre), ...l.map(c => {
        const i = k++;
        return h('div', {
          class: 'choixp' + c.classe,
          id: 'choix-' + i,
          role: 'option',
          'data-choix': c.cle,
          onclick: (e: MouseEvent) => prendre(c, e.ctrlKey),
          onpointermove: () => {
            if (ou !== i) viser(i, false);
          }
        }, c.dessin, h(
          'span',
          {},
          h('b', {}, ...c.nom),
          c.sous.length ? h('small', {}, ...c.sous) : null
        ), h('kbd', {}, c.bout));
      })]), ...(choix.length ? [] : [h('p', { class: 'note' }, t('pl_rien'))]));
      const j = avant ? choix.findIndex(c => c.cle === avant) : 0; viser(j < 0 ? 0 : j, !garder);
    };
    const chercher = async () => {
      const x = q.value.trim(), k = ++n;
      if (x.length < 2) { passages = { q: '', l: [] }; return; }
      try {
        if (aEcrire()) await enregistrer();
        const l = await invoke<Trouvaille[]>('chercher', {
          q: x,
          options: { portees: ['texte', 'synopsis', 'notes', 'motsCles'] }
        });
        if (k !== n) return;
        passages = { q: x, l: l.filter(p => fiches.has(p.id) && !estTrait(p.id) && !dansCorbeille(p.id)) };
        peindre(true);
      } catch { /* une recherche impossible ne gêne ni les documents ni les actions */ }
    };
    q.addEventListener('input', () => {
      passages = { q: '', l: [] };
      peindre(false);
      clearTimeout(attente);
      attente = window.setTimeout(() => void chercher(), 110);
    });
    q.addEventListener('keydown', e => {
      const d = ({ ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6 } as Record<string, number>)[e.key];
      if (d) {
        e.preventDefault();
        viser(Math.abs(d) === 1 ? (ou + d + choix.length) % Math.max(1, choix.length) : ou + d);
      } else if (e.key === 'Enter') { e.preventDefault(); prendre(choix[ou], e.ctrlKey); }
    });
    peindre(false);
    return h('div', {}, h('div', {
      class: 'quoi'
    }, pic('chercher', 20), q, h('button', {
      type: 'button',
      'data-cle': 'fermer',
      onclick: () => fin(null)
    }, t('fermer'))), z, h('div', {
      class: 'aide'
    }, h('span', {}, t('pl_choisir')), h('span', {}, t('pl_ouvrir')), h('span', {}, t('pl_autre'))));
  });
  clearTimeout(attente); n = -1; (suite as (() => void) | null)?.();
}
