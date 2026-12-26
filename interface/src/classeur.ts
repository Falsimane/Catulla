// Le classeur : l'arborescence du projet.
import * as A from './arbre.ts';
import {
  comptes, dansCorbeille, dansManuscrit, dire, estRacine, estTrait, fiches, fixes, lecture, nomDe, noter, poser,
  quand, racines, S, valeur
} from './etat.ts';
import { h, menu, type Entree } from './dom.ts';
import { icone, pic, type Trace } from './icones.ts';
import { recevoir, saisir, viserLigne } from './glisser.ts';
import { t, type Cle } from './textes.ts';
import { prefs } from './preferences.ts';
export interface HoteClasseur {
  ouvrir(ids: string[], expres?: boolean): Promise<unknown>;
  ecrire(): void;
  courant(): string;
  entree(c: string): Entree;
  lancer(c: string): void;
  retenir(): void;
  collections(ids: string[]): Entree[]
}
let H: HoteClasseur; export const brancherClasseur = (x: HoteClasseur) => { H = x; };
export const elArbre = h('div', {
  id: 'arbre',
  role: 'tree',
  tabIndex: 0,
  'aria-label': t('classeur'),
  'aria-multiselectable': 'true'
});
/** Branche montrée seule ; vide : tout le classeur. Le reste du projet ne change pas. */
let branche = ''; const dedans = (i: string) => !branche || i === branche || A.ancetres(S.arbre, i).includes(branche);
const nomBranche = h('span', {});
export const elBranche = h('button', {
  type: 'button', id: 'branche', hidden: true, title: t('classeur_entier'), onclick: () => {
    montrerBranche('');
    elArbre.focus();
  }
}, pic('gauche', 15), nomBranche, pic('fermer', 13));
export const brancheMontree = () => branche, oublierBranche = () => { branche = ''; montrerCompiles(false); };
/** Le livre tel qu'il sera : dans le manuscrit, les documents écartés de la compilation se cachent. Rien ne change dans le projet. */
let livreSeul = false;
export const elCompiles = h('button', {
  type: 'button', class: 'brin', hidden: true, title: t('classeur_entier'), onclick: () => {
    montrerCompiles(false);
    elArbre.focus();
  }
}, pic('livre', 15), h('span', {}, t('seuls_compiles_court')), pic('fermer', 13));
export const compilesMontres = () => livreSeul;
export function montrerCompiles(oui: boolean) {
  if (livreSeul === oui) return;
  livreSeul = oui;
  dessinerArbre();
}
/** Un document écarté reste montré s'il mène à un document retenu. */
const retenu = (n: A.Noeud): boolean => !!fiches.get(n.id)?.inclureCompilation || !!n.enfants?.some(retenu);
const duLivre = (l: A.Noeud[]): A.Noeud[] => l.filter(n => estTrait(n.id) || retenu(n)).map(n => n.enfants ? {
  ...n,
  enfants: duLivre(n.enfants)
} : n);
export function montrerBranche(id: string) {
  branche = id;
  dessinerArbre();
  if (id) elArbre.scrollTop = 0; else ligne(S.ancre)?.scrollIntoView({ block: 'nearest' });
}
/** Ce que l'on choisit doit se voir : hors de la branche, tout le classeur revient. */
const sortir = (i: string) => {
  if (dedans(i) && !cache(i)) return;
  if (!dedans(i)) branche = '';
  if (cache(i)) livreSeul = false;
  dessinerArbre();
};
const cache = (i: string) => {
  const n = livreSeul && dansManuscrit(i) && !estRacine(i) && !estTrait(i) ? A.trouver(S.arbre, i) : null;
  return !!n && !retenu(n);
};
const visibles = () => {
  const n = branche ? A.trouver(S.arbre, branche) : null,
    haut = n ? [n] : S.arbre,
    l = !livreSeul ? haut : haut.map(x => x.enfants && dansManuscrit(x.id) ? { ...x, enfants: duLivre(x.enfants) } : x);
  return A.aplatir(l, i => i === branche || S.ouverts.has(i));
},
  ligne = (id: string) => elArbre.querySelector<HTMLElement>(`[data-id="${id}"]`),
  aEnfants = (i: string) => A.fils(S.arbre, i).length > 0;
/** Lignes affichées, dans l'ordre : ce que chacune montre (`cle`), et son compte de mots. */
let lignes: { id: string; cle: string; el: HTMLElement; n: HTMLElement }[] = [];
const ecrireNb = (n: HTMLElement, v: string) => { if (n.textContent !== v) n.textContent = v; };
const nb = (n?: number) => n ? n.toLocaleString('fr-FR') : '';
/** Derrière le plan, le classeur ne se voit pas : il se refait quand on en sort (`cadrer`, `cloisons.ts`). */
const derriere = () => document.body.classList.contains('en-plan');
export function dessinerArbre() {
  if (!S.P || derriere() || elArbre.querySelector('input')) return;
  if (branche && (!fiches.has(branche) || dansCorbeille(branche))) branche = '';
  elBranche.hidden = !branche || elArbre.hidden;
  elCompiles.hidden = !livreSeul || elArbre.hidden;
  if (branche) nomBranche.textContent = nomDe(branche)[0];
  const foc = document.activeElement === elArbre, y = elArbre.scrollTop, m = comptes(), corbeille = racines().corbeille;
  // Écrire un synopsis passe ici à chaque touche : une ligne qui n'a pas changé est gardée telle quelle.
  const avant = new Map(lignes.map(x => [x.id, x])), montrees = lignes;
  lignes = visibles().map(({ id, niveau }) => {
    const f = fiches.get(id)!,
      [nom] = nomDe(id),
      enf = aEnfants(id),
      o = S.ouverts.has(id),
      et = valeur('etiquettes', f.etiquette),
      retrait = 7 + Math.max(0, niveau - 1) * 15,
      cle = [
        niveau, enf, o, nom, f.titre, f.genre, f.icone, f.vide, !f.synopsis, S.avecInst.has(id), et?.couleur, et?.nom,
        prefs.teinter
      ].join('\u0001'),
      deja = avant.get(id);
    if (deja?.cle === cle) { ecrireNb(deja.n, nb(m.get(id))); return deja; }
    const n = h('span', { class: 'n' }, nb(m.get(id)));
    return {
      id,
      cle,
      n,
      el: h('div', {
        role: 'treeitem',
        'aria-level': niveau + 1,
        'aria-expanded': enf ? o : null,
        'data-id': id,
        'data-teinte': prefs.teinter && et?.couleur ? '' : null,
        style: (niveau
          ? `padding-left:${retrait}px;--retrait:${retrait + 19}px`
          : '--retrait:7px') + (prefs.teinter && et?.couleur ? `;--etiquette:${et.couleur}` : '')
      }, h('span', {
        class: 'pli' + (enf ? o ? ' a o' : ' a' : '')
      }), id === corbeille
        ? pic('corbeille', 17)
        : estRacine(id) || f.genre === 'separateur' ? null : icone(f, S.avecInst.has(id)), h('span', {
          class: 't',
          title: f.genre === 'separateur' ? f.titre : nom
        }, f.genre === 'separateur' ? f.titre : nom), et?.couleur && h('i', {
          class: 'puce',
          style: `background:${et.couleur}`,
          title: et.nom
        }), n)
    };
  });
  if (lignes.length === montrees.length && lignes.every((x, i) => x === montrees[i])) { teinter(); return; }
  elArbre.replaceChildren(...lignes.map(x => x.el)); teinter(); elArbre.scrollTop = y; if (foc) elArbre.focus();
}
function teinter() {
  const cour = H.courant(), corbeille = racines().corbeille;
  for (const { id, el } of lignes) {
    const oui = S.choix.has(id),
      haut = el.getAttribute('aria-level')!,
      c = 'ligne' + (haut === '1' ? ' racine' : haut === '2' ? ' haut' : '') + (id === corbeille
        ? ' corbeille'
        : '') + (oui
          ? ' choisi'
          : '') + (id === cour
            ? ' courant'
            : '') + (estTrait(id)
              ? ' trait' + (fiches.get(id)!.titre ? '' : ' muet')
              : nomDe(id)[1] ? ' sans' : '');
    if (el.className !== c) el.className = c;
    el.setAttribute('aria-selected', String(oui));
  }
}
/** La sélection change : les lignes restent, sauf si un dossier s'est ouvert. */
const marquer = () => {
  if (!S.P || derriere()) return;
  const v = visibles();
  if (v.length !== lignes.length || v.some((x, i) => x.id !== lignes[i].id)) dessinerArbre(); else teinter();
};
quand('arbre', dessinerArbre);
quand('choix', marquer);
quand('courant', marquer);
quand('mots', () => {
  const m = comptes();
  for (const x of lignes) ecrireNb(x.n, nb(m.get(x.id)));
});
export function choisir(id: string, mode: 'seul' | 'bascule' | 'plage' = 'seul', montrer = true) {
  S.contexte = 'classeur'; sortir(id);
  if (mode === 'plage' && S.ancre) {
    const v = visibles().map(x => x.id), a = v.indexOf(S.ancre), b = v.indexOf(id);
    S.choix = new Set(v.slice(Math.min(a, b), Math.max(a, b) + 1));
  }
  else {
    if (mode === 'bascule') {
      if (S.choix.has(id)) S.choix.delete(id); else S.choix.add(id);
    } else S.choix = new Set([id]);
    S.ancre = id;
  }
  dire('choix'); if (montrer) ligne(id)?.scrollIntoView({ block: 'nearest' });
}
export function plier(id: string, ouvrir = !S.ouverts.has(id)) {
  if (ouvrir) S.ouverts.add(id); else S.ouverts.delete(id);
  dessinerArbre();
  H.retenir();
}
export function plierTout(n: number) {
  S.ouverts = new Set(A.aplatir(S.arbre).filter(x => x.niveau < n).map(x => x.id));
  dessinerArbre();
  H.retenir();
}
export const niveauChoisi = () => A.aplatir(S.arbre).find(x => x.id === S.ancre)?.niveau ?? 0;
/** Déplie les ancêtres et sélectionne : « où suis-je ? » */
export function reveler(id: string) {
  A.ancetres(S.arbre, id).forEach(i => S.ouverts.add(i));
  choisir(id);
  ligne(id)?.scrollIntoView({ block: 'center' });
}
export function renommer(id: string, puisEcrire = false) {
  if (lecture()) return;
  sortir(id);
  A.ancetres(S.arbre, id).forEach(i => S.ouverts.add(i));
  dessinerArbre();
  const l = ligne(id);
  if (!l) return;
  l.scrollIntoView({ block: 'nearest' });
  let fini = false;
  const i = h('input', { type: 'text', value: fiches.get(id)!.titre, 'aria-label': t('renommer') });
  const fin = (garder: boolean, clavier: boolean) => {
    if (fini) return;
    fini = true;
    const v = i.value.trim();
    i.remove();
    // Cette ligne a perdu son titre au profit du champ : elle est à refaire.
    lignes = lignes.filter(x => x.id !== id);
    if (garder && fiches.has(id) && v !== fiches.get(id)!.titre) noter(id, { titre: v }); else dessinerArbre();
    if (clavier) { if (puisEcrire) H.ecrire(); else elArbre.focus(); }
  };
  i.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); fin(true, true); } else if (e.key === 'Escape') fin(false, true);
  });
  i.addEventListener('blur', () => fin(true, false));
  l.querySelector('.t')!.replaceWith(i);
  i.focus();
  i.select();
}
elArbre.addEventListener('focus', () => { S.contexte = 'classeur'; });
elArbre.addEventListener('keydown', e => {
  if (e.target !== elArbre) return;
  const v = visibles().map(x => x.id), i = v.indexOf(S.ancre), k = e.key, cmd = e.ctrlKey || e.metaKey;
  let ok = true;
  if (cmd && k.startsWith('Arrow')) {
    const l = [...S.choix],
      sens = ({
        ArrowUp: 'haut',
        ArrowDown: 'bas',
        ArrowLeft: 'gauche',
        ArrowRight: 'droite'
      } as const)[k as 'ArrowUp'];
    void poser(() => A.pousser(S.arbre, l, sens, fixes())).then(() => {
      A.ancetres(S.arbre, S.ancre).forEach(x => S.ouverts.add(x));
      if (!dedans(S.ancre)) branche = '';
      dessinerArbre();
    });
  }
  else if (cmd && k.toLowerCase() === 'z') H.lancer(e.shiftKey
    ? 'retablir'
    : 'annuler'); else if (cmd && k.toLowerCase() === 'y') H.lancer('retablir');
  else if (cmd && k.toLowerCase() === 'a') { S.choix = new Set(v); dire('choix'); }
  else if (cmd) ok = false;
  else if (k === 'ArrowDown' || k === 'ArrowUp') {
    const n = v[Math.min(v.length - 1, Math.max(0, i + (k === 'ArrowDown' ? 1 : -1)))];
    if (e.shiftKey) {
      S.choix.add(n);
      S.ancre = n;
      dire('choix');
      ligne(n)?.scrollIntoView({ block: 'nearest' });
    } else { choisir(n); void H.ouvrir([n]); }
  }
  else if (k === 'ArrowRight') { if (!S.ouverts.has(S.ancre)) plier(S.ancre, true); } else if (k === 'ArrowLeft') {
    if (S.ouverts.has(S.ancre) && aEnfants(S.ancre)) plier(S.ancre, false); else {
      const p = A.place(S.arbre, S.ancre)?.parent;
      if (p && S.ancre !== branche) choisir(p);
    }
  }
  else if (k === 'Enter') {
    void H.ouvrir(S.choix.size > 1 ? A.sommets(S.arbre, S.choix) : [S.ancre], true).then(() => H.ecrire());
  } else if (k === 'F2') renommer(S.ancre); else if (k === 'Delete') H.lancer('jeter'); else ok = false;
  if (ok) { e.preventDefault(); e.stopPropagation(); }
});
elArbre.addEventListener('pointerdown', e => {
  const l = (e.target as Element).closest<HTMLElement>('.ligne');
  if (!l || e.button !== 0 || (e.target as Element).tagName === 'INPUT') return;
  const id = l.dataset.id!;
  e.preventDefault();
  elArbre.focus();
  if ((e.target as Element).closest('.pli') && aEnfants(id)) { plier(id); return; }
  if (e.ctrlKey || e.shiftKey) {
    choisir(id, e.shiftKey ? 'plage' : 'bascule');
    if (S.choix.size > 1) void H.ouvrir(A.sommets(S.arbre, S.choix));
    return;
  }
  if (!S.choix.has(id)) choisir(id); saisir(e, () => { choisir(id); void H.ouvrir([id]); });
});
recevoir({
  el: elArbre, viser: (_x, y, s) => {
    const l = s.closest<HTMLElement>('.ligne');
    if (!l) return null;
    const id = l.dataset.id!;
    const ouvert = S.ouverts.has(id);
    return viserLigne(id, l, y, ouvert, id === branche);
  }
});
elArbre.addEventListener('dblclick', e => {
  const l = (e.target as Element).closest<HTMLElement>('.ligne');
  if (l && !(e.target as Element).closest('.pli')) renommer(l.dataset.id!);
});
/** Menu d'un ou de plusieurs documents : ce qui sert chaque jour au premier plan, le reste rangé par affaire. */
export function menuDocs(x: number, y: number) {
  const l = [...S.choix], dans = l.some(dansCorbeille), pere = l.some(aEnfants), vus = l.filter(i => !estRacine(i));
  const e = (c: string, dessin?: Trace): Entree => ({ ...H.entree(c), ...(dessin ? { dessin: pic(dessin, 17) } : {}) });
  /** Une entrée qui ne servirait à rien ici ne paraît pas. */
  const utiles = (cs: string[]) => cs.map(c => e(c)).filter(k => !k.off),
    groupe = (nom: Cle, dessin: Trace, sous: (Entree | '-')[]): Entree[] => sous.some(k => k !== '-') ? [
      { nom: t(nom), faire() { }, dessin: pic(dessin, 17), sous: () => nets(sous) }
    ] : [];
  const nets = (m: (Entree | '-')[]) => m.filter((k, i) => k !== '-'
    || (i > 0 && i < m.length - 1 && m[i - 1] !== '-'));
  const deplis = pere ? ['deplier', 'replier', 'replier_niveau'].map(c => e(c)) : [];
  if (dans) {
    menu(x, y, nets([
      e('restaurer', 'importer'),
      e('supprimer_def', 'corbeille'),
      e('vider'),
      '-',
      e('ouvrir_autre', 'ouvrir'),
      e('exporter', 'exporter'),
      '-',
      ...deplis
    ]));
    return;
  }
  const etiquettes = H.entree('etiqueter'), statuts = H.entree('statuer');
  menu(x, y, nets([
    ...groupe('g_nouveau', 'plus', [
      e('nouveau_texte'),
      e('nouveau_dossier'),
      e('nouveau_modele'),
      e('nouveau_trait')
    ]), e('renommer', 'ecrire'),
    ...groupe('g_marquer', 'etiquette', [...(etiquettes.sous?.() ?? []), '-', ...(statuts.sous?.() ?? [])]), '-',
    e('deplacer_vers', 'dossier'), e('dupliquer', 'copier'), ...groupe('g_decouper', 'scinder', [
      ...utiles(['scinder', 'scinder_titre']),
      '-',
      ...utiles(['fusionner', 'grouper', 'degrouper']),
      '-',
      ...utiles(['synopsis_du_texte', 'texte_du_synopsis'])
    ]), '-',
    e(
      'ouvrir_autre',
      'ouvrir'
    ), e('garder_cote', 'epingle'), e(l.length > 1 || pere ? 'prendre_selection' : 'prendre', 'horloge'), '-',
    ...groupe('g_autres', 'plusieurs', [
      ...utiles(['choisir_icone', 'image_choisir', 'image_retirer', 'convertir', 'modele_enfants', 'faire_modele']),
      '-',
      ...utiles(['copier_vers', 'trier', ...(pere ? ['dupliquer_seul'] : [])]),
      '-',
      ...utiles(['isoler_branche', 'detacher', 'signet_projet']),
      ...(vus.length ? H.collections(vus) : []),
      '-',
      ...utiles(['exporter']),
      '-',
      ...deplis
    ]),
    e('jeter', 'corbeille'),
  ]));
}
elArbre.addEventListener('contextmenu', e => {
  e.preventDefault();
  const l = (e.target as Element).closest<HTMLElement>('.ligne');
  if (!l) return;
  if (!S.choix.has(l.dataset.id!)) choisir(l.dataset.id!);
  S.contexte = 'classeur';
  menuDocs(e.clientX, e.clientY);
});
export const menuClasseur = () => {
  const l = ligne(S.ancre), r = l?.getBoundingClientRect();
  if (r) menuDocs(r.left + 40, r.bottom);
};

