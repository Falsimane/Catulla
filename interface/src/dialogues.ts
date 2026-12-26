// Boîtes de dialogue de la structure : accès rapide, remplacement partout, import, réglages du projet, objectifs.
import * as A from './arbre.ts';
import {
  invoke, type But, type ChampLibre, type Complet, type Lecture, type Liste, type Operation,
  type Valeur
} from './api.ts';
import { avis, boite, confirmer, champ, h } from './dom.ts';
import {
  annulerOp, dansCorbeille, dansManuscrit, assurer, enregistrer, fiches, groupe, lecture, liste, modifier,
  nomDe, operer, racines, S, uuid
} from './etat.ts';
import { appliquer, CHAMPS, nettoyages, remplacements, type Edition, type Source } from './editions.ts';
import { decouper, nombre, texteBlocs, type Piece } from './decoupe.ts';
import { feuillets, joursRestants, minutes, quota, total } from './buts.ts';
import { compter } from './compte.ts';
import { classer, plier } from './filtre.ts';
import { ICONES, dessin, icone } from './icones.ts';
import { reglerProjet } from './inspecteur.ts';
import { prefs } from './preferences.ts';
import { lienPermis } from './schema.ts';
import { erreur, t, type Cle } from './textes.ts';
const dans = (n: Node) => n as HTMLElement,
  fermerBoite = (e: Element) => e.closest('dialog')?.dispatchEvent(new Event('fermer'));
/** Accès rapide : quelques lettres d'un titre, Entrée. */
export async function allerA(ids: string[], titre: Cle, valider: Cle = 'ouvrir'): Promise<string | null> {
  const q = h('input', {
    type: 'search',
    placeholder: t('aller_aide'),
    'aria-label': t('aller_aide'),
    style: 'width:100%'
  }),
    z = h('div', { class: 'choix', role: 'listbox' });
  let l: string[] = [], n = 0, pris: string | null = null;
  const noms = ids.map(i => [i, plier(nomDe(i)[0])] as const);
  const peindre = () => {
    z.replaceChildren(...l.map((i, k) => {
      const p = A.ancetres(S.arbre, i).map(x => nomDe(x)[0]).join(' › ');
      return h('div', {
        class: 'ligne' + (k === n ? ' choisi' : ''), role: 'option', 'aria-selected': k === n, onclick: () => {
          pris = i;
          fermerBoite(z);
        }
      }, icone(fiches.get(i)!, false), h('span', { class: 't' }, nomDe(i)[0]), h('small', {}, p));
    }));
    z.children[n]?.scrollIntoView({ block: 'nearest' });
  };
  const filtrer = () => {
    l = classer(noms, plier(q.value.trim()).split(/\s+/).filter(Boolean)).slice(0, 60);
    n = 0;
    peindre();
  };
  q.addEventListener('input', filtrer);
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      n = Math.min(l.length - 1, Math.max(0, n + (e.key === 'ArrowDown' ? 1 : -1)));
      peindre();
    }
  });
  filtrer();
  const r = await boite<string | null>(t(titre).replace('…', ''), [
    q, z
  ], [
    { cle: 'annuler_dialogue', valeur: () => null },
    { cle: valider, valeur: () => l[n] ?? null, fort: true }
  ], 'large');
  return pris ?? r;
}
const sources = async (ids: string[]): Promise<Source[]> => {
  if (!await assurer()) return [];
  const m = new Map((await invoke<Complet[]>('lire_plusieurs', { ids })).map(d => [d.id, d]));
  return ids.map(i => m.get(i)!);
};
/** Aperçu commun : chaque modification se coche ou se refuse. */
class Apercu {
  l: Edition[] = [];
  oui = new Set<Edition>();
  el = h('div', { class: 'apercu', tabIndex: 0 });
  bilan = h('p', { class: 'note', role: 'status' });
  private vus = 0;
  /** `garder` : même recherche, les refus déjà faits restent. */
  montrer(l: Edition[], vide: string, garder = false) {
    const cle = (e: Edition) => [e.doc, e.champ, e.de, e.a].join(),
      non = new Set(garder ? this.l.filter(e => !this.oui.has(e)).map(cle) : []);
    this.l = l;
    this.oui = new Set(l.filter(e => !non.has(cle(e))));
    this.vus = 0;
    this.el.replaceChildren();
    this.suite();
    if (!l.length) this.el.append(h('p', { class: 'note' }, vide));
    this.compter();
  }
  private suite() {
    this.el.querySelector('.suite')?.remove(); let doc = this.vus ? this.l[this.vus - 1].doc : '';
    for (const e of this.l.slice(this.vus, this.vus + 300)) {
      if (e.doc !== doc) {
        doc = e.doc;
        const d = doc;
        this.el.append(h('label', { class: 'docu' }, h('input', {
          type: 'checkbox', checked: this.l.some(y => y.doc === d && this.oui.has(y)), onchange: (x: Event) => {
            const v = (x.target as HTMLInputElement).checked;
            for (const y of this.l) if (y.doc === d) { if (v) this.oui.add(y); else this.oui.delete(y); }
            this.el.querySelectorAll<HTMLInputElement>(`input[data-doc="${d}"]`).forEach(c => { c.checked = v; });
            this.compter();
          }
        }), ' ', nomDe(d)[0]));
      }
      this.el.append(h('label', { class: 'occ' }, h('input', {
        type: 'checkbox', checked: this.oui.has(e), 'data-doc': e.doc, onchange: (x: Event) => {
          if ((x.target as HTMLInputElement).checked) this.oui.add(e); else this.oui.delete(e);
          this.compter();
        }
      }), h(
        'span',
        {},
        e.champ !== 'contenu' && h('small', {}, t(`p_${e.champ}` as Cle) + ' : '),
        (e.avant.length > 38 ? '…' : '') + e.avant,
        h('del', {}, visible(e.trouve)),
        h('ins', {}, visible(e.texte)),
        e.apres + (e.apres.length > 38 ? '…' : '')
      )));
    }
    this.vus = Math.min(this.l.length, this.vus + 300);
    if (this.vus < this.l.length)
      this.el.append(h('button', {
        type: 'button',
        class: 'suite bord',
        onclick: () => this.suite()
      }, t('afficher_suite', { n: this.l.length - this.vus })));
  }
  compter() {
    this.bilan.textContent = this.l.length ? t('coches', {
      n: this.oui.size,
      total: this.l.length,
      d: new Set([...this.oui].map(e => e.doc)).size
    }) : '';
    const b = this.el.closest('dialog')?.querySelector<HTMLButtonElement>('button.fort');
    if (b) b.disabled = !this.oui.size;
  }
}
/** Les espaces insécables, sinon invisibles, se montrent dans l'aperçu. */
const visible = (s: string) => s.replace(/\u00a0/g, '°').replace(/\u202f/g, '⌄').replace(/ /g, '·');
const perimetre = (p: string, choix: string[]) => {
  const l = p === 'choix'
    ? choix.flatMap(i => A.descendants(A.trouver(S.arbre, i)!))
    : A.aplatir(S.arbre).map(x => x.id).filter(i => p === 'projet' || dansManuscrit(i));
  return [...new Set(l)].filter(i => !dansCorbeille(i));
};
const choixPerimetre = (defaut: string, change: () => void) => h('select', {
  name: 'perimetre',
  onchange: change
}, ...(['manuscrit', 'projet', 'choix'] as const).map(p => h('option', {
  value: p,
  selected: p === defaut
}, t(`per_${p}`))));
async function faireEditions(nom: string, src: Source[], a: Apercu, garde: Cle) {
  const m = appliquer(src, [...a.oui]);
  if (!m.length) return;
  const n = a.oui.size, e = await operer(() => ({ nom, modifs: m as Operation['modifs'], instantaneAvant: t(garde) }));
  if (e)
    avis(t('remplaces', { n }) + ' ' + t('instantanes_pris', { n: m.length }), 9000, {
      nom: t('annuler'),
      faire: () => void annulerOp()
    });
}
export async function remplacerPartout(choix: string[], depart = '') {
  const q = h('input', { type: 'text', name: 'cherche', value: depart, autofocus: true }),
    r = h('input', { type: 'text', name: 'remplace' }),
    casse = h('input', { type: 'checkbox', name: 'casse', checked: true }),
    mot = h('input', { type: 'checkbox', name: 'mot', checked: true }),
    per = choixPerimetre('manuscrit', () => void relire()),
    a = new Apercu(),
    ch = CHAMPS.map(c => [c, h('input', { type: 'checkbox', name: 'c_' + c, checked: true })] as const);
  let src: Source[] = [], att = 0, n = 0, vu = '', pose = '';
  const calculer = () => {
    pose = q.value + '\n' + r.value;
    const c = ch.filter(x => x[1].checked).map(x => x[0]),
      k = JSON.stringify([q.value, casse.checked, mot.checked, per.value]), garder = k === vu;
    vu = k;
    a.montrer(remplacements(src, {
      cherche: q.value,
      remplace: r.value,
      casse: casse.checked,
      mot: mot.checked,
      accents: true
    }, c, prefs.typo), q.value ? t('aucun_resultat') : '', garder);
  }, relire = async () => {
    const k = ++n, s = await sources(perimetre(per.value, choix));
    if (k === n) { src = s; calculer(); }
  };
  for (const x of [q, r]) x.addEventListener('input', () => {
    clearTimeout(att);
    att = window.setTimeout(calculer, 150);
  });
  for (const x of [casse, mot, ...ch.map(c => c[1])]) x.addEventListener('change', calculer);
  await relire();
  setTimeout(() => a.compter());
  const ok = await boite(t('remplacer_partout').replace('…', ''), [
    h('div', { class: 'deux' }, champ('rechercher', q), champ('remplacer_par', r)),
    h('div', {
      class: 'options'
    }, h(
      'label',
      {},
      casse,
      ' ',
      t('casse')
    ), h(
      'label',
      {},
      mot,
      ' ',
      t('mot_entier')
    ), h('label', {}, t('perimetre'), ' ', per), ...ch.map(([c, x]) => h('label', {}, x, ' ', t(`p_${c}` as Cle)))),
    a.el,
    a.bilan,
    h('p', { class: 'note' }, t('remplacer_aide'))
  ], [
    { cle: 'annuler_dialogue', valeur: () => false },
    { cle: 'remplacer_coches', valeur: () => true, fort: true }
  ], 'large');
  if (ok) {
    clearTimeout(att);
    if (q.value + '\n' + r.value !== pose) calculer();
    await faireEditions('remplacer', src, a, 'avant_remplacement');
  }
}
export async function nettoyerTypo(choix: string[], depart = 'choix') {
  const per = choixPerimetre(choix.length ? depart : 'manuscrit', () => void relire()), a = new Apercu();
  let src: Source[] = [], n = 0;
  const relire = async () => {
    const k = ++n, s = await sources(perimetre(per.value, choix));
    if (k === n) { src = s; a.montrer(nettoyages(src, prefs.typo), t('rien_a_nettoyer')); }
  };
  await relire();
  setTimeout(() => a.compter());
  if (await boite(t('nettoyer').replace('…', ''), [
    h('div', { class: 'options' }, h('label', {}, t('perimetre'), ' ', per)),
    a.el,
    a.bilan,
    h('p', { class: 'note' }, t('nettoyer_aide'))
  ], [
    { cle: 'annuler_dialogue', valeur: () => false },
    { cle: 'appliquer_coches', valeur: () => true, fort: true }
  ], 'large'))
    await faireEditions('nettoyer', src, a, 'avant_nettoyage');
}
const MEDIAS = /\.(png|jpe?g|gif|webp|svg|bmp|pdf)$/i, sansExt = (n: string) => n.replace(/\.[^.]+$/, '');
/** Images et PDF : toujours hors du manuscrit. */
export async function importerMedias(chemins: string[], sel?: string): Promise<string[]> {
  const l: { id: string; nom: string; ext: string }[] = [];
  for (const chemin of chemins) {
    const id = uuid();
    try {
      l.push({ id, ...await invoke<{ nom: string; ext: string }>('importer_media', { chemin, id }) });
    } catch (e) { avis(`${chemin.split('/').pop()} : ${erreur(e)}`, 9000); }
  }
  const e = l.length ? await operer(() => ({
    nom: 'importer',
    arbre: A.inserer(S.arbre, placeMedias(sel), l.map(x => ({ id: x.id }))),
    nouveaux: l.map(x => ({
      id: x.id,
      champs: { genre: 'media', titre: sansExt(x.nom), fichier: { nom: x.nom, ext: x.ext }, inclureCompilation: false }
    }))
  })) : null;
  return e ? l.map(x => x.id) : [];
}
const placeMedias = (sel?: string): A.Place => A.placeNouveau(
  S.arbre,
  sel && !dansManuscrit(sel) && !dansCorbeille(sel) ? sel : racines().recherche,
  groupe,
  racines().recherche
);
export async function importer(chemins: string[], sel?: string): Promise<string[]> {
  const medias = chemins.filter(c => MEDIAS.test(c)),
    textes = chemins.filter(c => !MEDIAS.test(c)),
    lus: { chemin: string; l: Lecture }[] = [], faits = medias.length ? await importerMedias(medias, sel) : [];
  for (const chemin of textes) try {
    lus.push({ chemin, l: await invoke<Lecture>('import_lire', { chemin }) });
  } catch (e) { avis(`${chemin.split('/').pop()} : ${erreur(e)}`, 9000); }
  if (!lus.length) return faits;
  const haut = Math.min(9, ...lus.flatMap(x => x.l.niveaux.filter(Boolean))),
    avecTitres = haut < 9,
    niv = h('select', {
      name: 'niveau'
    }, h('option', {
      value: '0'
    }, t('imp_pas')), ...[0, 1, 2].filter(() => avecTitres).map(d => h('option', {
      value: String(haut + d),
      selected: d === 0
    }, t('imp_niveau', { n: d + 1 })))),
    sc = h('input', {
      type: 'checkbox',
      name: 'scenes',
      checked: lus.some(x => x.l.blocs.some(b => b.type === 'separateur'))
    }),
    typo = h('input', { type: 'checkbox', name: 'typo' }),
    img = h('input', { type: 'checkbox', name: 'images', checked: true }),
    z = h('div', { class: 'apercu', tabIndex: 0 }), bilan = h('p', { class: 'note', role: 'status' });
  let pieces: Piece[] = [];
  const nomP = (p: Piece) => p.titre || texteBlocs(p.contenu).trim().split('\n')[0].slice(0, 60) || t('untitled'),
    peindre = () => {
      pieces = lus.flatMap(({ l }) => {
        const p = decouper(l.blocs, l.niveaux, Number(niv.value), sc.checked);
        if (!p.length) return [{ titre: l.titre, contenu: [], enfants: [] }];
        if (p.length === 1) { if (!p[0].titre) p[0].titre = l.titre; return p; }
        return lus.length > 1 ? [{ titre: l.titre, contenu: [], enfants: p }] : p;
      });
      const v: HTMLElement[] = [], va = (l: Piece[], n: number) => {
        for (const p of l) {
          if (v.length < 500)
            v.push(h('div', {
              class: 'ligne',
              style: `padding-left:${8 + n * 18}px`
            }, h('span', {
              class: 't' + (p.titre ? '' : ' sans')
            }, nomP(p)), h('small', {}, t('mots', { n: compter(texteBlocs(p.contenu)).mots }))));
          va(p.enfants, n + 1);
        }
      };
      va(pieces, 0);
      const nb = nombre(pieces);
      if (nb > 500) v.push(h('p', { class: 'note' }, t('et_autres', { n: nb - 500 })));
      z.replaceChildren(...v);
      bilan.textContent = t('imp_bilan', { n: nb });
    }; for (const x of [niv, sc]) x.addEventListener('change', peindre); peindre();
  const images = lus.flatMap(x => x.l.images.map(i => ({ ...i, chemin: x.chemin }))),
    notes = lus.flatMap(x => x.l.avis).reduce(
      (m, a) => m.set(a.code, (m.get(a.code) ?? 0) + a.n),
      new Map<string, number>()
    );
  if (!await boite(t('importer').replace('…', ''), [
    h('div', {
      class: 'options'
    }, h(
      'label',
      {},
      t('imp_decouper'),
      ' ',
      niv
    ), h(
      'label',
      {},
      sc,
      ' ',
      t('imp_scenes')
    ), h('label', {}, typo, ' ', t('imp_typo')), images.length ? h('label', {}, img, ' ', t('imp_images', {
      n: images.length,
      r: nomDe(racines().recherche)[0]
    })) : ''),
    z,
    bilan,
    ...[...notes].map(([c, n]) => h('p', { class: 'note' }, '• ' + (t(`a_${c}` as Cle, { n }) || c)))
  ], [
    { cle: 'annuler_dialogue', valeur: () => false },
    { cle: 'importer_ok', valeur: () => true, fort: true }
  ], 'large'))
    return faits;
  const nouveaux: NonNullable<Operation['nouveaux']> = [], noeuds = (l: Piece[]): A.Arbre => l.map(p => {
    const id = uuid();
    nouveaux.push({
      id,
      champs: { genre: p.enfants.length ? 'dossier' : 'texte', titre: p.titre, contenu: p.contenu }
    });
    return { id, ...(p.enfants.length ? { enfants: noeuds(p.enfants) } : {}) };
  }), a = noeuds(pieces), im: A.Arbre = [], textesIds = nouveaux.map(n => n.id);
  if (img.checked) for (const i of images) {
    const id = uuid();
    try {
      await invoke('import_image', { chemin: i.chemin, cle: i.cle, id, ext: i.ext });
      nouveaux.push({
        id,
        champs: {
          genre: 'media',
          titre: sansExt(i.nom),
          fichier: { nom: i.nom, ext: i.ext },
          inclureCompilation: false
        }
      });
      im.push({ id });
    } catch (e) { avis(`${i.nom} : ${erreur(e)}`, 9000); }
  }
  const e = await operer(() => {
    const p = A.placeNouveau(S.arbre, sel && !dansCorbeille(sel) ? sel : undefined, groupe, racines().manuscrit);
    if (p.parent) S.ouverts.add(p.parent);
    let x = A.inserer(S.arbre, p, a);
    if (im.length) x = A.inserer(x, { parent: racines().recherche, rang: A.fils(x, racines().recherche).length }, im);
    return { nom: 'importer', arbre: x, nouveaux };
  });
  if (!e) return faits;
  avis(t('importes', { n: textesIds.length }), 9000, { nom: t('annuler'), faire: () => void annulerOp() });
  if (typo.checked) await nettoyerTypo(a.map(n => n.id));
  return [...a.map(n => n.id), ...faits];
}
const LISTES: Liste[] = ['etiquettes', 'statuts', 'motsCles', 'typesSection'],
  CHAMP: Record<Liste, 'etiquette' | 'statut' | 'motsCles' | 'typeSection'> = {
    etiquettes: 'etiquette',
    statuts: 'statut',
    motsCles: 'motsCles',
    typesSection: 'typeSection'
  };
export const TEINTES = [
  '#b5483a', '#c9822b', '#b59a2a', '#5f8f3f', '#2f7f78', '#3f6fa8', '#7557a3', '#a84f80',
  '#7a6a58'
];
/** Réglages propres au projet. Retirer une valeur utilisée demande par quoi la remplacer. */
export async function reglagesProjet(
  onglet: Liste | 'projet' | 'champs' = 'projet',
  voir: (nom: string) => void = () => { }
) {
  const m = S.P!.manifeste,
    L = structuredClone(Object.fromEntries(LISTES.map(k => [k, liste(k)]))) as Record<Liste, Valeur[]>,
    rempl = new Map<string, string | null>(),
    titre = h('input', { type: 'text', name: 'titre', value: m.titre }),
    auteur = h('input', { type: 'text', name: 'auteur', value: m.auteur });
  let o: Liste | 'projet' | 'champs' = onglet;
  let F = structuredClone(m.reglages.champs ?? []);
  const st = { dossiers: ['', '', ''], textes: ['', '', ''] };
  for (const k of ['dossiers', 'textes'] as const) st[k] = st[k].map((_, i) => m.reglages.structure?.[k]?.[i] ?? '');
  const tetes = h('div', { class: 'onglets' }), z = h('div', { class: 'liste' });
  const usage = (k: Liste, id: string) => [
    ...fiches.values()
  ].filter(f => k === 'motsCles' ? f.motsCles.includes(id) : f[CHAMP[k] as 'statut'] === id).length,
    profondeur = (v: Valeur): number => {
      const p = L.motsCles.find(x => x.id === v.parent);
      return p ? 1 + profondeur(p) : 0;
    }, sous = (id: string): string[] => L.motsCles.filter(x => x.parent === id).flatMap(x => [x.id, ...sous(x.id)]);
  const ordonner = () => {
    const v: Valeur[] = [], va = (p?: string) => {
      for (const x of L.motsCles.filter(y => (y.parent || undefined) === p)) {
        v.push(x);
        va(x.id);
      }
    };
    va();
    for (const x of L.motsCles) if (!v.includes(x)) { delete x.parent; v.push(x); }
    L.motsCles = v;
  };
  const neufId = (p: string) => p + Math.random().toString(36).slice(2, 10),
    usageChamp = (id: string, v?: string) => [...fiches.values()].filter(f => {
      const x = f.champs?.[id];
      return v == null ? x != null && x !== '' : x === v;
    }).length, foyerDernier = (s: string) => {
      const l = z.querySelectorAll<HTMLElement>(s);
      l[l.length - 1]?.focus();
    };
  const peindreChamps = () => z.replaceChildren(h('p', { class: 'note' }, t('champs_aide')), ...F.map((c, i) => {
    const u = usageChamp(c.id), bouge = (d: number) => {
      [F[i], F[i + d]] = [F[i + d], F[i]];
      peindre();
    };
    return h('div', { class: 'defchamp', 'data-id': c.id }, h('div', { class: 'item' }, h('input', {
      type: 'text',
      value: c.nom,
      name: 'nomchamp',
      placeholder: t('nom'),
      'aria-label': t('nom'),
      oninput: (e: Event) => {
        c.nom = (e.target as HTMLInputElement).value;
      }
    }), h('select', {
      name: 'genre',
      'aria-label': t('champ_genre'),
      disabled: u > 0,
      title: u ? t('champ_genre_fixe') : '',
      onchange: (e: Event) => {
        c.genre = (e.target as HTMLSelectElement).value as ChampLibre['genre'];
        if (c.genre === 'liste') c.options ??= [{ id: neufId('o-'), nom: '' }];
        peindre();
      }
    }, ...(['texte', 'liste', 'case', 'date'] as const).map(g => h('option', {
      value: g,
      selected: g === c.genre
    }, t(`ge_${g}`)))),
      h('small', {
        title: t('utilisations')
      }, String(u)), h('button', {
        type: 'button',
        disabled: !i,
        'aria-label': t('monter'),
        onclick: () => bouge(-1)
      }, '↑'), h('button', {
        type: 'button',
        disabled: i === F.length - 1,
        'aria-label': t('descendre'),
        onclick: () => bouge(1)
      }, '↓'), h('button', {
        type: 'button', class: 'oter', 'aria-label': t('retirer', { n: c.nom }), onclick: async () => {
          if (u && !await confirmer(t('champ_retirer', { n: u, c: c.nom }), 'supprimer')) return;
          F = F.filter(x => x !== c);
          peindre();
        }
      }, '×')),
      ...(c.genre !== 'liste' ? [] : [
        h('div', { class: 'options' }, ...(c.options ??= []).map(v => h('span', { class: 'etiq' }, h('input', {
          type: 'text',
          value: v.nom,
          name: 'option',
          placeholder: t('champ_valeur'),
          'aria-label': t('champ_valeur'),
          oninput: (e: Event) => {
            v.nom = (e.target as HTMLInputElement).value;
          }
        }), h('button', {
          type: 'button', 'aria-label': t('retirer', { n: v.nom }), onclick: async () => {
            const n = usageChamp(c.id, v.id);
            if (n && !await confirmer(t('champ_retirer', { n, c: v.nom }), 'supprimer')) return;
            c.options = c.options!.filter(x => x !== v);
            peindre();
          }
        }, '×'))), h('button', {
          type: 'button', class: 'bord', 'data-c': 'option', onclick: () => {
            c.options!.push({ id: neufId('o-'), nom: '' });
            peindre();
            z.querySelectorAll<HTMLElement>(`[data-id="${c.id}"] [name=option]`)[c.options!.length - 1]?.focus();
          }
        }, t('champ_valeur_plus')))
      ]));
  }), h('button', {
    type: 'button', class: 'bord ajouter', onclick: () => {
      F.push({ id: neufId('ch-'), nom: '', genre: 'texte' });
      peindre();
      foyerDernier('[name=nomchamp]');
    }
  }, t('ajouter')));
  const peindre = () => {
    tetes.replaceChildren(...(['projet', ...LISTES, 'champs'] as const).map(k => h('button', {
      type: 'button', role: 'tab', 'aria-selected': k === o, 'data-onglet': k, onclick: () => {
        o = k;
        peindre();
      }
    }, t(`l_${k}` as Cle))));
    if (o === 'projet') {
      z.replaceChildren(champ('titre_projet', titre), champ('auteur', auteur), h('p', {
        class: 'note'
      }, t('projet_aide')));
      return;
    }
    if (o === 'champs') { peindreChamps(); return; }
    const k = o;
    if (k === 'motsCles') ordonner();
    const l = L[k];
    z.replaceChildren(...l.map((v, i) => {
      const u = usage(k, v.id),
        freres = k === 'motsCles' ? l.filter(x => x.parent === v.parent) : l,
        j = freres.indexOf(v), bouge = (d: number) => {
          const w = freres[j + d], a = l.indexOf(w);
          l[i] = w;
          l[a] = v;
          peindre();
        };
      return h('div', {
        class: 'item',
        'data-id': v.id,
        style: k === 'motsCles' ? `padding-left:${profondeur(v) * 20}px` : ''
      }, k !== 'typesSection' && k !== 'statuts' && h('input', {
        type: 'color', value: v.couleur || '#999999', 'aria-label': t('couleur'), oninput: (e: Event) => {
          v.couleur = (e.target as HTMLInputElement).value;
        }
      }), h('input', {
        type: 'text', value: v.nom, 'aria-label': t('nom'), oninput: (e: Event) => {
          v.nom = (e.target as HTMLInputElement).value;
        }
      }),
        k === 'motsCles' && h('select', {
          'aria-label': t('sous_mot'), onchange: (e: Event) => {
            const p = (e.target as HTMLSelectElement).value;
            if (p) v.parent = p; else delete v.parent;
            peindre();
          }
        }, h('option', {
          value: ''
        }, t('sans_parent')), ...l.filter(x => x !== v && !sous(v.id).includes(x.id)).map(x => h('option', {
          value: x.id,
          selected: x.id === v.parent
        }, t('dans', { n: x.nom })))),
        k === 'motsCles' && u ? h('button', {
          type: 'button', title: t('voir_docs'), onclick: (e: Event) => {
            fermerBoite(dans(e.target as Node));
            voir(v.nom);
          }
        }, String(u)) : h('small', { title: t('utilisations') }, String(u)), h('button', {
          type: 'button',
          disabled: !j,
          'aria-label': t('monter'),
          onclick: () => bouge(-1)
        }, '↑'), h('button', {
          type: 'button',
          disabled: j === freres.length - 1,
          'aria-label': t('descendre'),
          onclick: () => bouge(1)
        }, '↓'),
        h('button', {
          type: 'button', 'aria-label': t('retirer', { n: v.nom }), class: 'oter', onclick: async () => {
            if (u) {
              const s = h('select', {
                name: 'remplacant'
              }, h('option', {
                value: ''
              }, t('aucun')), ...l.filter(x => x !== v).map(x => h('option', { value: x.id }, x.nom)));
              if (!await boite(t('retirer', { n: v.nom }), [
                h('p', {}, t('retirer_utilise', { n: u })),
                champ('remplacer_par', s)
              ], [
                { cle: 'annuler_dialogue', valeur: () => false },
                { cle: 'supprimer', valeur: () => true, fort: true }
              ]))
                return;
              rempl.set(v.id, s.value || null);
            }
            if (k === 'motsCles') for (const x of l) if (x.parent === v.id) {
              if (v.parent) x.parent = v.parent; else delete x.parent;
            }
            l.splice(l.indexOf(v), 1);
            peindre();
          }
        }, '×'));
    }),
      h('button', {
        type: 'button', class: 'bord ajouter', onclick: () => {
          l.push({
            id: k.slice(0, 2) + '-' + Math.random().toString(36).slice(2, 10),
            nom: '',
            ...(k === 'etiquettes' || k === 'motsCles' ? { couleur: TEINTES[l.length % TEINTES.length] } : {})
          });
          peindre();
          z.querySelectorAll<HTMLElement>('input[type=text]')[l.length - 1]?.focus();
        }
      }, t('ajouter')),
      ...(k !== 'typesSection' ? [] : [
        h('h3', {}, t('st_titre')),
        h('p', { class: 'note' }, t('st_aide')),
        ...(['dossiers', 'textes'] as const).map(g => h('div', {
          class: 'niveaux'
        }, h(
          'span',
          {},
          t(`st_${g}`)
        ), ...st[g].map((v, i) => h('label', {}, h('small', {}, t(i < 2 ? 'st_niveau' : 'st_suite', {
          n: i + 1
        })), h('select', {
          name: `st-${g}-${i}`, onchange: (e: Event) => {
            st[g][i] = (e.target as HTMLSelectElement).value;
          }
        }, h('option', {
          value: ''
        }, t('st_auto')), ...l.filter(x => x.nom.trim()).map(x => h('option', {
          value: x.id,
          selected: x.id === v
        }, x.nom)))))))
      ]));
  }; peindre();
  if (!await boite(t('reglages_projet').replace('…', ''), [
    tetes, z
  ], [
    { cle: 'annuler_dialogue', valeur: () => false },
    { cle: 'valider', valeur: () => true, fort: true }
  ], 'large') || lecture())
    return;
  // Les documents d'abord : une coupure entre les deux laisse au pire une valeur inutilisée.
  const fin = (id: string | null): string | null => {
    const vus = new Set<string>();
    while (id && rempl.has(id) && !vus.has(id)) { vus.add(id); id = rempl.get(id)!; }
    return id && vus.has(id) ? null : id;
  };
  const touches = [
    ...fiches.values()
  ].filter(f => [f.statut, f.etiquette, f.typeSection, ...f.motsCles].some(x => x && rempl.has(x))).map(f => f.id);
  if (touches.length && !await modifier(touches, f => ({
    statut: fin(f.statut),
    etiquette: fin(f.etiquette),
    typeSection: fin(f.typeSection),
    motsCles: [...new Set(f.motsCles.map(fin).filter((x): x is string => !!x))]
  }), 'reglages'))
    return;
  for (const k of LISTES) L[k] = L[k].filter(v => v.nom.trim()).map(v => ({ ...v, nom: v.nom.trim() }));
  F = F.filter(c => c.nom.trim()).map(c => ({
    id: c.id,
    nom: c.nom.trim(),
    genre: c.genre,
    ...(c.genre === 'liste' ? {
      options: (c.options ?? []).filter(v => v.nom.trim()).map(v => ({ id: v.id, nom: v.nom.trim() }))
    } : {})
  }));
  if (await reglerProjet({
    ...L,
    champs: F,
    structure: { dossiers: st.dossiers.map(x => fin(x) ?? ''), textes: st.textes.map(x => fin(x) ?? '') },
    titre: titre.value.trim() || m.titre,
    auteur: auteur.value.trim()
  }))
    void invoke('titre', { texte: `${S.P!.manifeste.titre} — Catulla` });
}
/** Total du manuscrit : documents inclus dans la compilation. */
/** Un seul parcours de l'arbre : le pied de page l'appelle souvent. */
const compiles = () => [
  ...new Set(A.descendants(A.trouver(S.arbre, S.P!.manifeste.racines.manuscrit)!))
].map(i => fiches.get(i)!).filter(f => f?.inclureCompilation);
export const totalManuscrit = () => total(compiles());
const entier = (s: string) => Math.min(1e8, Math.max(0, parseInt(s.replace(/\D/g, ''), 10) || 0));
export async function objectifs(jour: string, fait: number) {
  const b: But = S.P!.manifeste.reglages.but ?? {},
    ip = (v: number | undefined, name: string) => h('input', {
      type: 'text',
      inputMode: 'numeric',
      value: v ? v.toLocaleString('fr-FR') : '',
      name
    }),
    mots = ip(b.mots, 'mots'),
    ech = h('input', { type: 'date', name: 'echeance', value: b.echeance ?? '' }),
    ses = ip(b.session, 'session'),
    heure = h('select', {
      name: 'heure'
    }, ...Array.from({
      length: 24
    }, (_, i) => h('option', { value: String(i), selected: i === (b.heure ?? 0) }, `${i} h`))),
    sup = h('input', { type: 'checkbox', name: 'suppressions', checked: b.suppressions !== false }),
    etat = h('p', { class: 'note', role: 'status' });
  const lire = (): But => ({
    mots: entier(mots.value) || undefined,
    echeance: ech.value || undefined,
    session: entier(ses.value) || undefined,
    heure: Number(heure.value),
    suppressions: sup.checked
  }),
    maj = () => {
      const x = lire(), tot = totalManuscrit().mots, q = quota(x, tot, fait, jour), j = joursRestants(jour, x.echeance);
      etat.textContent = [
        t('but_fait', { n: tot }),
        x.mots ? t('but_reste', { n: Math.max(0, x.mots - tot) }) : '',
        q != null ? t('but_quota', { n: q, j: j! }) : j != null && j < 1 ? t('but_passe') : ''
      ].filter(Boolean).join(' ');
    };
  for (const x of [mots, ech, ses, heure, sup]) x.addEventListener('input', maj);
  maj();
  if (await boite(t('objectifs').replace('…', ''), [
    h('fieldset', {}, h('legend', {}, t('but_projet')), champ('but_mots', mots), champ('but_echeance', ech)),
    h(
      'fieldset',
      {},
      h('legend', {}, t('but_session')),
      champ('but_session_mots', ses),
      champ('but_heure', heure),
      champ('but_suppressions', sup)
    ),
    etat
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }]))
    await reglerProjet({ but: lire() });
}
export async function objectifDoc(id: string) {
  const o = fiches.get(id)?.objectif,
    mn = h('input', {
      type: 'text',
      inputMode: 'numeric',
      name: 'min',
      value: o?.min ? o.min.toLocaleString('fr-FR') : ''
    }),
    mx = h('input', {
      type: 'text',
      inputMode: 'numeric',
      name: 'max',
      value: o?.max ? o.max.toLocaleString('fr-FR') : ''
    });
  if (!await boite(t('objectif_doc'), [
    champ('obj_min', mn),
    champ('obj_max', mx),
    h('p', { class: 'note' }, t('obj_aide'))
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }]))
    return;
  let a = entier(mn.value), b = entier(mx.value);
  if (a && b && a > b) [a, b] = [b, a];
  const x = a || b ? { ...(a ? { min: a } : {}), ...(b ? { max: b } : {}) } : null;
  await modifier([id], () => ({ objectif: x }), 'objectif');
}
export async function statistiques(choix: string[]) {
  await enregistrer();
  const d = choix.flatMap(i => A.descendants(A.trouver(S.arbre, i)!)),
    l = [
      ['stat_manuscrit', totalManuscrit(), compiles().filter(f => !f.vide).length],
      ['stat_choix', total([...new Set(d)].map(i => fiches.get(i)!)), new Set(d.filter(i => !fiches.get(i)!.vide)).size]
    ] as const,
    n = (x: number) => x.toLocaleString('fr-FR');
  await boite(t('statistiques').replace('…', ''), [
    h('table', {
      class: 'stats'
    }, h('tr', {}, h('th'), ...l.map(x => h('th', {}, t(x[0])))), ...([
      ['stat_docs', x => n(x[2])],
      ['c_mots', x => n(x[1].mots)],
      ['c_signes', x => n(x[1].signes)],
      ['stat_feuillets', x => n(feuillets(x[1].signes))],
      ['stat_lecture', x => {
        const m = minutes(x[1].mots);
        return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
      }]
    ] as [Cle, (x: (typeof l)[number]) => string][]).map(([k, f]) => h('tr', {
      'data-k': k
    }, h('td', {}, t(k)), ...l.map(x => h('td', {}, f(x)))))),
    h('p', { class: 'note' }, t('stat_aide'))
  ], [
    { cle: 'fermer', valeur: () => null, fort: true }
  ]);
}
export async function choisirIcone(ids: string[]) {
  let v: string | null = null, fait = false;
  const z = h('div', { class: 'grille' }, ...['', ...Object.keys(ICONES)].map(k => h('button', {
    type: 'button',
    'data-icone': k,
    title: t((k ? `ic_${k}` : 'icone_defaut') as Cle),
    'aria-label': t((k ? `ic_${k}` : 'icone_defaut') as Cle),
    onclick: (e: Event) => {
      v = k || null;
      fait = true;
      fermerBoite(dans(e.target as Node));
    }
  }, k ? dessin([[ICONES[k]]], 16, 20) : '∅')));
  await boite(t('choisir_icone').replace('…', ''), [z], [{ cle: 'annuler_dialogue', valeur: () => null }]);
  if (fait) await modifier(ids, () => ({ icone: v }), 'icone');
}
export async function demanderLien(href: string): Promise<string | null | undefined> {
  const i = h('input', { type: 'text', value: href || 'https://', style: 'width:100%', 'aria-label': t('adresse') });
  setTimeout(() => i.select());
  const r = await boite<string>(t('lien').replace('…', ''), [
    i,
    h('p', { class: 'note' }, t('lien_aide'))
  ], [
    { cle: 'annuler_dialogue', valeur: () => '\0' },
    ...(href ? [{ cle: 'lien_retirer' as Cle, valeur: () => '' }] : []),
    { cle: 'valider', valeur: () => i.value.trim(), fort: true }
  ]);
  if (r == null || r === '\0') return undefined;
  if (!r) return null;
  const a = /^[a-z]+:/i.test(r) ? r : /^[^\s@/]+@[^\s@/]+$/.test(r) ? 'mailto:' + r : 'https://' + r;
  if (!lienPermis(a)) { avis(t('e_lien_refuse')); return undefined; }
  return a;
}

