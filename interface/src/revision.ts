// Passes de révision : une couleur par relecture, posée sur ce que l'on écrit. Elle reste dans le projet et ne sort jamais dans un livre.
import { TextSelection } from 'prosemirror-state';
import { Transform } from 'prosemirror-transform';
import * as A from './arbre.ts';
import { invoke, type Complet, type Inst, type Passe } from './api.ts';
import { avis, attendreBoite, boite, champ, h, inter, volante } from './dom.ts';
import type { Editeur } from './editeur.ts';
import {
  dansCorbeille, dansManuscrit, dire, enFile, assurer, fiches, lecture, nomDe, operer, quand,
  S, sansTexte
} from './etat.ts';
import { reglerProjet } from './inspecteur.ts';
import { pic } from './icones.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { passesConnues, schema, section } from './schema.ts';
import { comparerInstantane } from './comparer.ts';
import { erreur, t, type Cle } from './textes.ts';
export const COULEURS = ['r1', 'r2', 'r3', 'r4', 'r5'] as const;
interface Part { passe: string; doc: string; mots: number }
interface HotePasse {
  ed(): Editeur;
  texte(): boolean;
  courant(): string;
  ouvrir(id: string): Promise<unknown>;
  lancer(c: string): void
}
let H: HotePasse;
const css = h('style', { id: 'passes' });
document.head.append(css);
let lue: unknown = null, active: string | null = null;
export const passes = (): Passe[] => S.P?.manifeste.reglages.revisions ?? [];
const passeDe = (id: string | undefined) => passes().find(p => p.id === id);
const choix = () => S.P ? prefs.projets[S.P.chemin]?.revision : undefined;
const retenir = (r: { passe: string; actif: boolean }) => {
  const c = S.P!.chemin;
  prefs.projets[c] = { ...prefs.projets[c], revision: r };
  garderPrefs();
  accorder();
};
/** Passe qui colore la frappe ; lue à chaque touche, tenue à jour ailleurs. */
export const passeActive = () => active;
/** Passe choisie, qu'elle colore ou non. */
export const passeChoisie = (): Passe | undefined => passeDe(choix()?.passe)
  ?? passes().at(-1);
function accorder() {
  const l = passes(), c = choix();
  active = c?.actif && !lecture() ? passeDe(c.passe)?.id ?? null : null;
  if (l !== lue) {
    lue = l;
    passesConnues.clear();
    for (const p of l) passesConnues.add(p.id);
    css.textContent = l.map(p =>
      `.rev[data-passe="${CSS.escape(p.id)}"]{color:var(--${(COULEURS as readonly string[]).includes(p.couleur)
        ? p.couleur
        : 'r1'})}`).join('\n');
  }
  const p = passeDe(c?.passe);
  chip.hidden = !l.length;
  chip.classList.toggle('eteint', !active);
  chip.replaceChildren(point(p?.couleur ?? 'r1'), h('span', {}, active ? p!.nom : t('revision')), pic('bas', 13));
  chip.title = active ? t('rv_en_cours', { n: p!.nom }) : t('revision');
}
const point = (c: string, cl = '') => h('i', { class: 'puce ' + cl, style: `background:var(--${c})` });
export const chip = h('button', {
  id: 'passe',
  type: 'button',
  hidden: true,
  'aria-haspopup': 'dialog',
  onclick: () => montrer()
});
export function brancherRevision(x: HotePasse) { H = x; quand('arbre', accorder); }
export const reprendreRevision = () => { lue = null; if (S.P) accorder(); else { active = null; chip.hidden = true; } };
export const basculerPasse = async () => {
  const p = passeChoisie();
  if (!p) { await nouvellePasse(); return; }
  retenir({ passe: p.id, actif: !active });
  avis(t(active ? 'rv_allume' : 'rv_eteint', { n: p.nom }), 2500);
};
/** `null` : le texte n'a pas pu s'enregistrer, et ce que l'on compterait serait faux. */
const parts = async (): Promise<Part[] | null> => {
  if (!await assurer()) return null;
  return (await invoke<Part[]>('revisions')).filter(x => fiches.has(x.doc) && !dansCorbeille(x.doc));
};
const nb = (n: number) => t('mots', { n });

function montrer() {
  const comptes = new Map<string, HTMLElement>(),
    entree = (nom: string, faire: () => void, touche = '', icone?: Node, off = false) => h('button', {
      type: 'button', class: 'ligne', disabled: off, onclick: () => {
        fin();
        faire();
      }
    }, icone, h('span', {}, nom), touche && h('kbd', {}, touche)), off = lecture();
  const inter1 = inter({
    name: 'colorer', checked: !!active, disabled: off, onchange: () => {
      const p = passeChoisie();
      if (p) retenir({ passe: p.id, actif: inter1.checked });
      peindre();
    }
  }), z = h('div', { class: 'passes', role: 'radiogroup', 'aria-label': t('revision') });
  const peindre = () => {
    const c = passeChoisie();
    z.replaceChildren(...passes().map(p => {
      const m = comptes.get(p.id) ?? h('small', {}, '…');
      comptes.set(p.id, m);
      return h('div', { class: 'passe' }, h('button', {
        type: 'button',
        class: 'ligne',
        role: 'radio',
        'aria-checked': String(p.id === c?.id),
        'data-passe': p.id,
        disabled: off,
        onclick: () => {
          retenir({ passe: p.id, actif: true });
          inter1.checked = true;
          peindre();
          z.querySelector<HTMLElement>(`[data-passe="${p.id}"]`)?.focus();
        }
      }, h('i', {
        class: 'choisie'
      }, p.id === c?.id ? pic('coche', 15) : ''), point(p.couleur, 'grande'), h('span', {}, p.nom), m), h('button', {
        type: 'button',
        class: 'rond',
        title: t('rv_modifier'),
        'aria-label': `${t('rv_modifier')} ${p.nom}`,
        disabled: off,
        onclick: () => {
          fin();
          void modifierPasse(p.id);
        }
      }, pic('plusieurs', 16)));
    }));
  };
  peindre();
  const fin = volante(chip, t('revision'), 'revision', [
    h('label', { class: 'tete' }, h('span', {}, t('colorer')), inter1),
    h('hr'),
    z,
    entree(t('passe_nouvelle'), () => void nouvellePasse(), '', pic('plus', 16), off),
    h('hr'),
    entree(t('passe_suivante'), () => H.lancer('passe_suivante'), 'F9'),
    entree(t('passe_comparer'), () => H.lancer('passe_comparer')),
    entree(t('passe_effacer'), () => H.lancer('passe_effacer'), '', undefined, off)
  ]);
  void parts().then(l => {
    if (!l) return;
    for (const [i, e] of comptes) e.textContent = nb(l.reduce((n, x) => n + (x.passe === i ? x.mots : 0), 0));
  }).catch(e => avis(erreur(e)));
}
/** Nom, couleur ; pour une passe neuve, une version de chaque texte est gardée si l'on veut. */
async function demanderPasse(p: Passe | null): Promise<{
  nom: string;
  couleur: string;
  garder: boolean;
  oter?: boolean
} | null> {
  const prises = new Set(passes().map(x => x.couleur)),
    rang = passes().length,
    noms = ['rv_jet_2', 'rv_jet_3', 'rv_jet_4'] as Cle[],
    propose = noms.slice(rang).map(k => t(k)).find(n => !passes().some(x => x.nom === n)) ?? t('rv_passe_n', {
      n: rang + 1
    });
  const nom = h('input', { type: 'text', name: 'nom', value: p?.nom ?? propose, maxLength: 40, autofocus: true }),
    couleur = p?.couleur ?? COULEURS.find(c => !prises.has(c)) ?? 'r2',
    garder = inter({ name: 'garder', checked: true }),
    teintes = h('div', {
      class: 'teintes',
      role: 'radiogroup',
      'aria-label': t('rv_couleur')
    }, ...COULEURS.map(c => h('label', {
      title: t(`rv_${c}` as Cle)
    }, h('input', {
      type: 'radio',
      name: 'couleur',
      value: c,
      checked: c === couleur,
      'aria-label': t(`rv_${c}` as Cle)
    }), h('i', { style: `background:var(--${c})` }))));
  setTimeout(() => nom.select());
  const l = p ? await parts() : [];
  if (!l) return null;
  const mots = p ? l.filter(x => x.passe === p.id).reduce((n, x) => n + x.mots, 0) : 0,
    lire = (oter = false) => ({
      nom: nom.value.trim() || p?.nom || propose,
      couleur: teintes.querySelector<HTMLInputElement>(':checked')?.value ?? couleur,
      garder: garder.checked,
      oter
    });
  return boite(t(p ? 'rv_modifier' : 'passe_nouvelle').replace('…', ''), [
    champ('nom', nom),
    champ('rv_couleur', teintes),
    p ? h('p', { class: 'note' }, mots ? t('rv_encore', { n: mots }) : t('rv_vide')) : champ('rv_garder', garder),
    ...(p ? [] : [h('p', { class: 'note' }, t('rv_garder_aide'))])
  ], [
    ...(p && !mots ? [{ cle: 'rv_oter' as Cle, valeur: () => lire(true) }] : []),
    { cle: 'annuler_dialogue', valeur: () => null },
    { cle: 'valider', valeur: () => lire(), fort: true }
  ]);
}
const textesManuscrit = () => A.aplatir(S.arbre).map(x => x.id).filter(i => dansManuscrit(i)
  && !sansTexte(i)
  && !fiches.get(i)?.vide);
export async function nouvellePasse() {
  const r = await demanderPasse(null);
  if (!r) return;
  const id = 'rv-' + Math.random().toString(36).slice(2, 10), avant = t('rv_avant', { n: r.nom });
  if (r.garder && !await assurer()) return;
  if (r.garder) {
    const l = textesManuscrit();
    if (l.length) {
      const fin = attendreBoite(t('rv_prises'));
      try {
        await enFile(() => invoke('prendre_instantanes', { ids: l, titre: avant }));
        l.forEach(i => S.avecInst.add(i));
        dire('arbre', 'inst');
      } catch (e) { fin(); avis(erreur(e), 9000); return; }
      fin();
      avis(t('instantanes_pris', { n: l.length }), 3000);
    }
  }
  if (await reglerProjet({
    revisions: [...passes(), { id, nom: r.nom, couleur: r.couleur, date: Date.now(), ...(r.garder ? { avant } : {}) }]
  }))
    retenir({ passe: id, actif: true });
}
async function modifierPasse(id: string) {
  const p = passeDe(id);
  if (!p) return;
  const r = await demanderPasse(p);
  if (!r) return;
  await reglerProjet({
    revisions: r.oter ? passes().filter(x => x.id !== id) : passes().map(x => x.id === id ? {
      ...x,
      nom: r.nom,
      couleur: r.couleur
    } : x)
  });
}

/** Débuts des passages d'une passe dans ce que montre l'éditeur ; `doc` : un seul document. */
function passages(e: Editeur, passe: string): [number, number][] {
  const l: [number, number][] = [];
  e.vue.state.doc.descendants((n, p) => {
    if (n.isText && n.marks.some(m => m.type === schema.marks.revision && m.attrs.passe === passe)) {
      const d = l.at(-1);
      if (d && d[1] === p) d[1] = p + n.nodeSize; else l.push([p, p + n.nodeSize]);
    }
    return n.type !== schema.nodes.note;
  });
  return l;
}
/** Passage voisin de la passe choisie ; s'il n'y en a plus ici, on ouvre le document suivant qui en porte. */
export async function allerPasse(sens: -1 | 1) {
  const p = passeChoisie();
  if (!p) { avis(t('rv_aucune')); return; }
  const poser = ([de, a]: [number, number]) => {
    const v = H.ed().vue;
    v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, de, a)).scrollIntoView());
    H.ed().versCurseur();
    v.focus();
  };
  if (H.texte()) {
    const s = H.ed().vue.state.selection,
      l = passages(H.ed(), p.id),
      x = sens > 0 ? l.find(q => q[0] >= s.to && q[0] > s.from) ?? null : [
        ...l
      ].reverse().find(q => q[1] <= s.from) ?? null;
    if (x) { poser(x); return; }
  }
  const colores = await parts();
  if (!colores) return;
  const ici = H.texte() ? new Set(H.ed().ids) : new Set<string>(),
    avec = new Set(colores.filter(x => x.passe === p.id).map(x => x.doc)),
    ordre = A.aplatir(S.arbre).map(x => x.id).filter(i => avec.has(i));
  if (!ordre.length) { avis(t('rv_rien', { n: p.nom })); return; }
  const tous = A.aplatir(S.arbre).map(x => x.id),
    k = tous.indexOf(H.courant()),
    dehors = ordre.filter(i => !ici.has(i)),
    but = sens > 0 ? dehors.find(i => tous.indexOf(i) > k) ?? dehors[0] : [
      ...dehors
    ].reverse().find(i => tous.indexOf(i) < k) ?? dehors.at(-1);
  if (but) await H.ouvrir(but);
  const l = passages(H.ed(), p.id);
  if (l.length) poser(sens > 0 ? l[0] : l.at(-1)!);
}
/** Le texte d'aujourd'hui face à la version prise en commençant la passe. */
export async function comparerPasse() {
  const p = passeChoisie(), id = H.courant();
  if (!p || !fiches.has(id)) { avis(t('rv_aucune')); return; }
  const l = await invoke<Inst[]>('instantanes', { id }), x = p.avant ? l.find(i => i.titre === p.avant) : undefined;
  if (!x) { avis(t('rv_sans_version', { d: nomDe(id)[0], n: p.nom }), 7000); return; }
  await comparerInstantane(id, l, x.id);
}
/** Retire des couleurs ; le texte ne change pas, et l'opération s'annule. */
export async function effacerCouleurs() {
  const l = passes();
  if (!l.length) { avis(t('rv_aucune')); return; }
  const c = H.courant(),
    quelle = h('select', {
      name: 'passe'
    }, ...l.map(p => h('option', { value: p.id }, p.nom)), ...(l.length > 1 ? [
      h('option', { value: '' }, t('rv_toutes'))
    ] : [])),
    ou = h('select', {
      name: 'ou'
    }, ...(fiches.has(c) && !sansTexte(c) ? [h('option', { value: 'doc' }, nomDe(c)[0])] : []), h('option', {
      value: 'projet'
    }, t('per_projet')));
  quelle.value = passeChoisie()!.id;
  if (!await boite(t('passe_effacer').replace('…', ''), [
    champ('rv_quelle', quelle),
    champ('perimetre', ou),
    h('p', { class: 'note' }, t('rv_effacer_aide'))
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'rv_effacer_ok', valeur: () => true, fort: true }]))
    return;
  const e = await operer(async () => {
    const seul = quelle.value,
      touche = [
        ...new Set((await invoke<Part[]>('revisions')).filter(x => (!seul || x.passe === seul)
          && (ou.value === 'projet' || x.doc === c)
          && fiches.has(x.doc)).map(x => x.doc))
      ];
    if (!touche.length) { avis(t('rv_rien', { n: seul ? passeDe(seul)!.nom : t('revision') })); return null; }
    return {
      nom: 'couleurs',
      modifs: (await invoke<Complet[]>('lire_plusieurs', { ids: touche })).map(d => ({
        id: d.id,
        champs: { contenu: sansPasse(d.contenu, seul) }
      }))
    };
  }); if (e) avis(t('rv_retirees', { n: e.fiches.length }), 6000);
}
/** Contenu sans les marques d'une passe, ou d'aucune (`''` : toutes). */
export function sansPasse(contenu: Complet['contenu'], passe: string): Complet['contenu'] {
  const s = section('x', contenu), tr = new Transform(schema.node('doc', null, [s])), m = schema.marks.revision;
  tr.removeMark(0, tr.doc.content.size, passe ? m.create({ passe }) : m);
  return tr.doc.firstChild!.content.toJSON() as Complet['contenu'];
}
