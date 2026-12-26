// Toutes les versions gardées du projet : les retrouver par occasion, les comparer au texte, les lire, les rétablir, faire le ménage.
import * as A from './arbre.ts';
import { invoke, type Version } from './api.ts';
import { comparer, type Bilan } from './comparaison.ts';
import { dessinerBilan } from './comparer.ts';
import { avis, boite, cadre, confirmer, demander, h, inter, type Enfant } from './dom.ts';
import { dansCorbeille, dire, enFile, enregistrer, fiches, lecture, nomDe, S } from './etat.ts';
import { imposer } from './etats.ts';
import { rond } from './fenetre.ts';
import { plier } from './filtre.ts';
import { pic } from './icones.ts';
import { occasions, type Occasion } from './occasions.ts';
import type { Bloc } from './schema.ts';
import { erreur, t } from './textes.ts';

export interface HoteVersions {
  courant(): string;
  remplacer(id: string, c: Bloc[]): boolean;
  lire(v: Version, c: Bloc[]): Promise<void>
}
let H: HoteVersions; export const brancherVersions = (x: HoteVersions) => { H = x; };

/** Noms que Catulla donne aux versions qu'il prend de lui-même. */
const autos = () => new Set([
  t('avant_remplacement'),
  t('avant_nettoyage'),
  t('avant_restauration'),
  t('avant_annulation'),
  t('inst_sauve')
]);
export const jourDit = (d: number) => {
  const a = new Date(d), m = new Date();
  return a.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    ...(a.getFullYear() === m.getFullYear() ? {} : { year: 'numeric' })
  });
};
const heureDite = (d: number) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** Remet cette version dans le texte ; ce qu'elle remplace est gardé comme version. Dans l'éditeur qui l'affiche, Ctrl+Z revient en arrière. */
export async function retablirVersion(doc: string, id: string): Promise<boolean> {
  if (lecture() || !await confirmer(t('confirmer_restaurer'), 'restaurer_inst') || !await enregistrer()) return false;
  try {
    await enFile(() => invoke('restaurer_instantane', { doc, id, titre: t('avant_restauration') }));
    const c = await invoke<Bloc[]>('lire', { id: doc });
    if (!H.remplacer(doc, c)) imposer(doc, c); S.avecInst.add(doc); dire('inst', 'arbre'); return true;
  } catch (e) { avis(erreur(e)); return false; }
}

const REPLIEES = 4;
export async function gererVersions() {
  if (!await enregistrer()) return;
  let tout: Version[];
  try { tout = await invoke<Version[]>('versions'); } catch (e) { avis(erreur(e)); return; }
  const ici = H.courant(),
    noeud = ici ? A.trouver(S.arbre, ici) : null, proches = new Set(noeud ? A.descendants(noeud) : []);
  let partout = !tout.some(v => proches.has(v.doc)), choisie = '', bilan: Bilan | null = null, demande = 0;
  const coches = new Set<string>(), ouvertes = new Set<string>(), cle = (v: Version) => `${v.doc}/${v.id}`;
  await cadre<null>(t('versions'), 'versions', fin => {
    const q = h('input', {
      type: 'search',
      name: 'version',
      placeholder: t('ve_chercher'),
      'aria-label': t('ve_chercher'),
      oninput: () => peindre()
    });
    const portee = h('div', {
      class: 'groupe',
      role: 'radiogroup',
      'aria-label': t('ve_portee')
    }, ...([false, true] as const).map(p => h('button', {
      type: 'button', role: 'radio', 'data-portee': p ? 'projet' : 'document', onclick: () => {
        partout = p;
        peindre();
      }
    }, t(p ? 've_projet' : fiches.get(ici)?.genre === 'dossier' ? 've_dossier' : 've_document'))));
    const liste = h('div', { class: 'vl', role: 'listbox', 'aria-label': t('versions'), tabIndex: -1 }),
      nomDoc = h('strong'),
      sous = h('small'),
      seuls = inter({
        name: 'seuls',
        checked: true,
        'aria-label': t('cmp_seuls'),
        title: t('cmp_seuls'),
        onchange: () => dessiner()
      }),
      compte = h('small', { role: 'status' }),
      texte = h('div', { class: 'vt', tabIndex: 0 }), renommer = rond(t('renommer'), 'ecrire', () => void nommer(), 15);
    const oter = h('button', {
      type: 'button',
      class: 'bord ote',
      'data-c': 've_oter',
      onclick: () => void supprimer()
    }),
      lire = h('button', {
        type: 'button',
        class: 'bord',
        'data-c': 've_lire',
        onclick: () => void ouvrir()
      }, t('ve_lire')),
      rendre = h('button', {
        type: 'button',
        class: 'fort',
        'data-c': 've_retablir',
        onclick: () => void retablir()
      }, t('ve_retablir'));
    const vues = () => {
      const m = plier(q.value).split(/\s+/).filter(Boolean);
      return tout.filter(v => fiches.has(v.doc)
        && (partout || proches.has(v.doc))
        && (!m.length || (x => m.every(k => x.includes(k)))(plier(`${nomDe(v.doc)[0]} ${v.titre}`))));
    };
    const titreDe = (o: Occasion) => o.genre === 'main' ? t('ve_main') : o.titre,
      detail = (o: Occasion, v: Version) => o.genre === 'main' ? [
        v.titre,
        jourDit(v.date)
      ].filter(Boolean).join(', ') : o.genre === 'auto'
        ? `${jourDit(v.date)}, ${heureDite(v.date)}`
        : heureDite(v.date);
    /** Une case pour chaque version, et une par occasion pour les cocher ensemble. */
    const ligne = (o: Occasion, v: Version) => {
      const k = cle(v), c = h('input', {
        type: 'checkbox',
        checked: coches.has(k),
        tabIndex: -1,
        'aria-label': t('ve_cocher', { n: nomDe(v.doc)[0] }),
        onclick: (e: Event) => e.stopPropagation(),
        onchange: () => {
          if (c.checked) coches.add(k); else coches.delete(k);
          accorder();
        }
      });
      return h('div', {
        class: 'v' + (k === choisie ? ' choisi' : ''),
        role: 'option',
        'aria-selected': String(k === choisie),
        tabIndex: k === choisie ? 0 : -1,
        'data-v': k,
        onclick: () => {
          choisir(v);
        }, ondblclick: () => void ouvrir()
      }, c, h(
        'span',
        {},
        h('b', {}, nomDe(v.doc)[0], dansCorbeille(v.doc) && h('small', {}, ' ' + t('dans_corbeille'))),
        h('small', {}, detail(o, v))
      ), h('small', {}, t('mots', {
        n: v.mots
      })));
    };
    const bloc = (o: Occasion): Enfant[] => {
      const montrees = ouvertes.has(o.cle) || o.l.length <= REPLIEES + 1 ? o.l : o.l.slice(0, REPLIEES),
        c = h('input', {
          type: 'checkbox',
          tabIndex: -1,
          'data-groupe': o.cle,
          'aria-label': t('ve_cocher_tout', { n: titreDe(o) }),
          onchange: () => {
            for (const v of o.l) if (c.checked) coches.add(cle(v)); else coches.delete(cle(v));
            peindre();
          }
        });
      const n = o.l.filter(v => coches.has(cle(v))).length;
      c.checked = n === o.l.length;
      c.indeterminate = n > 0 && n < o.l.length;
      return [
        h('header', {
          class: 'vg'
        }, c, h('b', {
          title: titreDe(o)
        }, titreDe(o)), h('small', {}, o.genre === 'ensemble' ? t('ve_docs', {
          n: o.l.length,
          d: jourDit(o.date)
        }) : o.genre === 'auto' ? t('ve_autos', { n: o.l.length }) : String(o.l.length))),
        ...montrees.map(v => ligne(o, v)),
        montrees.length < o.l.length && h('button', {
          type: 'button', class: 'suite', 'data-suite': o.cle, onclick: () => {
            ouvertes.add(o.cle);
            peindre();
          }
        }, t('ve_autres', { n: o.l.length - montrees.length }), pic('bas', 13))
      ];
    };
    const accorder = () => {
      const n = coches.size;
      oter.hidden = !n || lecture();
      oter.replaceChildren(pic('corbeille', 16), t('ve_oter', { n }));
      const v = tout.find(x => cle(x) === choisie);
      lire.disabled = renommer.disabled = !v;
      renommer.hidden = !v || lecture();
      rendre.disabled = !v || lecture() || !bilan?.touches;
      for (const g of liste.querySelectorAll<HTMLInputElement>('[data-groupe]')) {
        const o = groupes.find(x => x.cle === g.dataset.groupe)!, m = o.l.filter(x => coches.has(cle(x))).length;
        g.checked = m === o.l.length;
        g.indeterminate = m > 0 && m < o.l.length;
      }
    };
    let groupes: Occasion[] = [];
    const peindre = () => {
      portee.querySelectorAll('button').forEach(b => b.setAttribute(
        'aria-checked',
        String((b.dataset.portee === 'projet') === partout)
      ));
      const l = vues(), y = liste.scrollTop, foyer = liste.contains(document.activeElement);
      groupes = occasions(l, autos());
      liste.replaceChildren(...(l.length ? groupes.flatMap(bloc).filter((x): x is Node => !!x) : [
        h('p', { class: 'note' }, t(tout.length ? 'aucun_resultat' : 've_vide'))
      ]));
      liste.scrollTop = y;
      if (!l.some(v => cle(v) === choisie)) {
        const p = groupes[0]?.l[0];
        if (p) void choisir(p, false); else {
          choisie = '';
          bilan = null;
          texte.replaceChildren();
          nomDoc.textContent = sous.textContent = compte.textContent = '';
        }
      }
      if (foyer) liste.querySelector<HTMLElement>('.v.choisi')?.focus();
      accorder();
    };
    const dessiner = () => {
      if (!bilan) return;
      dessinerBilan(texte, bilan, seuls.checked);
      compte.textContent = bilan.touches ? t('cmp_bilan', {
        p: bilan.touches,
        a: bilan.ajoutes,
        r: bilan.retires
      }) : t('cmp_pareil');
      accorder();
    };
    async function choisir(v: Version, foyer = true) {
      choisie = cle(v);
      for (const x of liste.querySelectorAll<HTMLElement>('.v')) {
        const oui = x.dataset.v === choisie;
        x.classList.toggle('choisi', oui);
        x.setAttribute('aria-selected', String(oui));
        x.tabIndex = oui ? 0 : -1;
        if (oui && foyer) x.focus();
      }
      nomDoc.textContent = nomDe(v.doc)[0];
      sous.textContent = t('ve_compare', { n: v.titre || t('sans_nom') });
      const n = ++demande;
      bilan = null;
      accorder();
      try {
        const [a, b] = await Promise.all([
          invoke<Bloc[]>('lire_instantane', { doc: v.doc, id: v.id }),
          invoke<Bloc[]>('lire', { id: v.doc })
        ]);
        if (n !== demande) return;
        bilan = comparer(a, b);
        dessiner();
        texte.scrollTop = 0;
      } catch (e) {
        if (n === demande) {
          texte.replaceChildren(h('p', { class: 'note' }, erreur(e)));
          compte.textContent = '';
        }
      }
    }
    const actuelle = () => tout.find(v => cle(v) === choisie), relire = async () => {
      tout = await invoke<Version[]>('versions');
      peindre();
    };
    async function nommer() {
      const v = actuelle();
      if (!v) return;
      const n = await demander(t('nom_instantane'), v.titre);
      if (n == null) return;
      try {
        await enFile(() => invoke('renommer_instantane', { doc: v.doc, id: v.id, titre: n }));
        await relire();
        sous.textContent = t('ve_compare', { n: n || t('sans_nom') });
        dire('inst');
      } catch (e) { avis(erreur(e)); }
    }
    async function ouvrir() {
      const v = actuelle();
      if (!v) return;
      try {
        const c = await invoke<Bloc[]>('lire_instantane', { doc: v.doc, id: v.id });
        fin(null);
        await H.lire(v, c);
      } catch (e) { avis(erreur(e)); }
    }
    async function retablir() {
      const v = actuelle();
      if (v && await retablirVersion(v.doc, v.id)) { fin(null); avis(t('ve_retablie', { n: nomDe(v.doc)[0] }), 4000); }
    }
    /** Sans retour : la question dit combien, et le clavier part sur Annuler. */
    async function supprimer() {
      const l = tout.filter(v => coches.has(cle(v)));
      if (!l.length || lecture()) return;
      if (await boite<boolean>('Catulla', [
        h('p', {}, t('ve_confirmer', { n: l.length })),
        h('p', { class: 'note' }, t('ve_confirmer_aide'))
      ], [
        { cle: 'annuler_dialogue', valeur: () => false },
        { cle: 'supprimer_oui', valeur: () => true, fort: true }
      ], 'question grave') !== true)
        return;
      try {
        await enFile(() => invoke('supprimer_versions', { l: l.map(v => [v.doc, v.id]) }));
        coches.clear();
        await relire();
        const restent = new Set(tout.map(v => v.doc));
        for (const v of l) if (!restent.has(v.doc)) S.avecInst.delete(v.doc);
        dire('inst', 'arbre');
        avis(t('ve_supprimees', { n: l.length }), 3000);
      } catch (e) { avis(erreur(e)); await relire(); }
    }
    liste.addEventListener('keydown', e => {
      const l = [...liste.querySelectorAll<HTMLElement>('.v')],
        i = l.findIndex(x => x.dataset.v === choisie), va = (n: number) => {
          const v = tout.find(x => cle(x) === l[Math.max(0, Math.min(l.length - 1, n))]?.dataset.v);
          if (v) void choisir(v);
        };
      if (e.key === 'ArrowDown') va(i
        + 1); else if (e.key === 'ArrowUp') va(
          i - 1
        ); else if (e.key === 'Home') va(
          0
        ); else if (e.key === 'End') va(
          l.length - 1
        ); else if (e.key === 'Enter') void ouvrir(); else if (e.key === ' ') l[i]?.querySelector<HTMLInputElement>(
          'input'
        )?.click(); else if (e.key === 'Delete') void supprimer(); else return;
      e.preventDefault();
    });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        liste.querySelector<HTMLElement>('.v.choisi')?.focus();
      }
    });
    requestAnimationFrame(peindre);
    setTimeout(() => (liste.querySelector<HTMLElement>('.v.choisi') ?? q).focus());
    return h('div', {
      class: 'boitev'
    }, h('div', {
      class: 'haut'
    }, h('h2', {}, t('versions')), h('label', {
      class: 'cherche'
    }, pic('chercher', 16), q), portee, h('span', {
      class: 'vide'
    }), rond(t('fermer'), 'fermer', () => fin(null), 16)), h('div', {
      class: 'milieu'
    }, liste, h('div', {
      class: 'droite'
    }, h('div', {
      class: 'tetev'
    }, nomDoc, sous, renommer, h('span', { class: 'vide' }), compte, seuls), texte)), h('div', {
      class: 'pieds'
    }, oter, h('span', { class: 'vide' }), lire, rendre));
  });
}
