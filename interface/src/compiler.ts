// Écran de compilation, sur toute la fenêtre : la sortie en haut, le contenu à gauche, l'aperçu au centre, la présentation à droite. Le format se modifie ici aussi, l'aperçu sous les yeux.
import { champsAllure, styles } from './feuille.ts';
import { STYLES_PARA } from './schema.ts';
import type { Allure } from './styles.ts';
import * as A from './arbre.ts';
import { invoke } from './api.ts';
import { avis, cadre, champ, confirmer, h, inter } from './dom.ts';
import { boutonsFenetre } from './fenetre.ts';
import { pic } from './icones.ts';
import { sansTexte, assurer, fiches, dansCorbeille, lecture, liste, modifier, nomDe, S, temoigner } from './etat.ts';
import {
  defaut, demande, LIVRE, miseEnPageDe, nomFichier, reprendre, SORTIES, typeSelon, type Apercu,
  type Bilan, type Format, type MiseEnPage, type Remplacement, type Trois
} from './compilation.ts';
import { reglerProjet } from './inspecteur.ts';
import { collections, documentsDe } from './collections.ts';
import { importerMedias } from './dialogues.ts';
import { erreur, t, type Cle } from './textes.ts';
type Lecteur = typeof import('./pdf.ts');
type Pdf = Awaited<ReturnType<Lecteur['lire']>>;
const T = t as (c: string, v?: Record<string, string | number>) => string;
const PAPIERS: [Cle, number, number][] = [
  ['pa_a4', 210, 297], ['pa_letter', 215.9, 279.4], ['pa_a5', 148, 210], ['pa_livre', 140, 205],
  ['pa_poche', 108, 177]
];
type Repli = 'livre' | 'sections' | 'options' | 'formats';
type OngletF = 'page' | 'texte' | 'sections' | 'entetes' | 'suite';
const ouverts = new Set<Repli>();
/** Petite page qui montre l'allure d'un format : longueurs de lignes, en pour cent. */
function vignette(f: Format): HTMLElement {
  const l = !f.misesEnPage.some(m => m.texte) ? [
    45, 90, 0, 50, 80, 0, 40, 95
  ] : f.texte.interligne > 1.8 ? [
    50, 0, 0, 100, 0, 100, 0, 90, 0, 100
  ] : f.page.visAVis ? [
    0, 40, 0, 100, 100, 100, 100, 90, 100, 100
  ] : f.texte.alinea ? [60, 0, 100, 100, 100, 80, 100, 100, 70] : [55, 100, 100, 100, 70];
  return h('span', {
    class: 'mini',
    'aria-hidden': 'true',
    style: `width:${Math.round(Math.min(40, Math.max(26, 46 * f.page.largeur / f.page.hauteur)))}px`
  }, ...l.map(x => h('i', { style: `width:${x}%` })));
}

export async function compiler(selection: string[]): Promise<void> {
  if (!S.P || !await assurer()) return;
  let formats: Format[], variables: string[], familles: string[];
  try {
    const [r, p] = await Promise.all([
      invoke<{ formats: Format[]; variables: string[] }>('formats'),
      invoke<{ familles: string[] }>('polices', { police: 'serif' }).catch(() => ({ familles: [] }))
    ]);
    formats = r.formats;
    variables = r.variables;
    familles = p.familles;
  } catch (e) { avis(erreur(e)); return; }
  const P = S.P,
    m = P.manifeste,
    c = reprendre(m.reglages.compilation, i => fiches.has(i) && !dansCorbeille(i)), avant = JSON.stringify(c);
  let ongletF: OngletF = 'page', edite: Format | null = null, origine = '', mep = '', occupe = false;
  // Un format personnel absent de cet ordinateur est repris de la copie gardée par le projet.
  for (const f of Object.values(c.copies)) if (!formats.some(x => x.id === f.id)) formats.push(f);
  for (const s of SORTIES) if (!formats.some(f => f.id === c.formats[s])) c.formats[s] = defaut().formats[s];
  const vivants = selection.filter(i => fiches.has(i));
  if (c.contenu.quoi === 'selection') {
    if (vivants.length) c.contenu.ids = vivants; else c.contenu.quoi = 'manuscrit';
  }
  // Les collections sont relues à l'ouverture : une recherche enregistrée a pu changer depuis.
  const colls = new Map<string, string[]>();
  try { for (const x of collections()) colls.set(x.id, await documentsDe(x)); } catch (e) { avis(erreur(e)); }
  if (c.contenu.quoi === 'collection') {
    const l = colls.get(c.contenu.collection ?? '');
    if (l) c.contenu.ids = l; else c.contenu = { ...c.contenu, quoi: 'manuscrit', ids: [], collection: undefined };
  }
  const format = () => edite ?? formats.find(f => f.id === c.formats[c.sortie])!,
    types = () => liste('typesSection'),
    nomType = (id: string) => types().find(v => v.id === id)?.nom ?? id,
    choix = () => c.associations[c.formats[c.sortie]] ??= {};
  const gauche = h('section', { class: 'cote', 'aria-label': t('oc_contenu') }),
    droite = h('section', { class: 'cote reglage', 'aria-label': t('co_format') }),
    docus = h('div', { class: 'corps' }),
    corps = h('div', { class: 'corps' }),
    bCompiler = h('button', { type: 'button', class: 'fort', onclick: () => void produire() }),
    zone = h('div', { class: 'vue', tabIndex: 0, 'aria-label': t('co_apercu') }),
    alertes = h('div', { class: 'alertes', role: 'status', 'aria-live': 'polite' }),
    etat = h('p', { class: 'note' }), racine = zone.attachShadow({ mode: 'open' });

  const traitement = () => c.sortie === 'docx'
    || c.sortie === 'odt'; // Word et LibreOffice : pages qui peuvent bouger, commentaires natifs.

  // ——— Aperçu ———
  let tour = 0, minuterie = 0, pdf: Pdf | null = null;
  const rafraichir = (ms = 220) => {
    clearTimeout(minuterie);
    minuterie = window.setTimeout(() => void peindreApercu(), ms);
  };
  racine.addEventListener('click', e => { if ((e.target as Element).closest('a')) e.preventDefault(); });
  async function peindreApercu() {
    const n = ++tour; zone.setAttribute('aria-busy', 'true');
    try {
      const a = await invoke<Apercu>('compiler_apercu', { demande: demande(c), format: format() });
      if (n !== tour) return;
      dessinerAlertes(a.bilan);
      etat.textContent = a.genre === 'vide' ? '' : t(traitement() ? 'co_etat_docx' : 'co_etat', {
        n: a.bilan.sections,
        mots: a.bilan.mots
      });
      const haut = zone.scrollTop, style = (css: string) => h('style', {}, css);
      if (a.genre === 'vide') racine.replaceChildren(
        style('p{font:14px system-ui;padding:24px;text-align:center;opacity:.7}'),
        h('p', {}, t('co_vide'))
      );
      else if (a.genre === 'texte') racine.replaceChildren(
        style(
          'pre{white-space:pre-wrap;margin:18px auto;max-width:560px;width:calc(100% - 48px);box-sizing:border-box;padding:20px 26px;background:#fff;color:#222;font:13px/1.5 monospace;box-shadow:0 1px 5px #0004}'
        ),
        h('pre', {}, a.texte)
      );
      else if (a.genre === 'html') {
        const d = h('div', { class: 'livre' });
        d.innerHTML = a.texte;
        racine.replaceChildren(
          style(`${a.css.replace(
            /^body\{[^}]*\}/,
            ''
          )}.livre{font:16px/1.4 "Liberation Serif",serif;color:#222}article{width:420px;max-width:92%;min-height:280px;margin:18px auto;padding:26px 30px;background:#fff;box-shadow:0 1px 5px #0004;overflow-wrap:break-word}a{color:inherit}`),
          d
        );
      }
      else await dessinerPages(new Uint8Array(a.pages), n);
      if (n === tour) zone.scrollTop = haut;
    } catch (e) {
      if (n === tour) {
        racine.replaceChildren(h('p', { style: 'padding:24px;text-align:center' }, erreur(e)));
        alertes.replaceChildren();
      }
    }
    if (n === tour) zone.removeAttribute('aria-busy');
  }
  async function dessinerPages(o: Uint8Array, n: number) {
    const l = await import(new URL('pdf.js', document.baseURI).href) as Lecteur, d = await l.lire(o);
    if (n !== tour) { void d.destroy(); return; }
    const vieux = pdf;
    pdf = d;
    const deux = zone.clientWidth > 740 && d.numPages > 1,
      large = Math.min(560, deux ? (zone.clientWidth - 70) / 2 : zone.clientWidth - 48),
      vide = deux && (edite ?? format()).page.visAVis ? [h('i', { style: `width:${large}px` })] : [],
      pages: HTMLCanvasElement[] = [], dpr = devicePixelRatio || 1;
    const poser = () => racine.replaceChildren(
      h(
        'style',
        {},
        `div{display:flex;flex-wrap:wrap;justify-content:center;gap:18px;padding:18px 0;max-width:${deux
          ? large * 2 + 40
          : large + 20}px;margin:auto}canvas{display:block;background:#fff;box-shadow:0 6px 22px #0003}`
      ),
      h('div', {}, ...vide, ...pages)
    );
    for (let i = 1; i <= d.numPages; i++) {
      const p = await d.getPage(i);
      if (n !== tour) break;
      const v = p.getViewport({ scale: large / p.getViewport({ scale: 1 }).width }),
        k = h('canvas', {
          width: Math.round(v.width * dpr),
          height: Math.round(v.height * dpr),
          style: `width:${v.width}px;height:${v.height}px`
        });
      await p.render({
        canvas: k,
        canvasContext: k.getContext('2d')!,
        viewport: v,
        transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0]
      }).promise.catch(() => { });
      if (n !== tour) break;
      pages.push(k);
      if (i === Math.min(2, d.numPages)) poser(); else if (i > 2) racine.querySelector('div')!.append(k);
    }
    void vieux?.destroy();
  }
  /** Quitte la page de titre pour la première page de texte : c'est elle que change un format. */
  function montrerTexte() {
    if (zone.scrollTop) return; const pages = [...racine.querySelectorAll<HTMLElement>('canvas,article')];
    const pleine = (e: HTMLElement) => {
      if (!(e instanceof HTMLCanvasElement)) return !!e.querySelector('h1,h2');
      const d = e.getContext('2d')!.getImageData(0, 0, e.width, e.height).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 128) return true;
      return false;
    };
    const p = pages.slice(1).find(pleine);
    if (p) zone.scrollTop += p.getBoundingClientRect().top - zone.getBoundingClientRect().top - 12;
  }
  function dessinerAlertes(b: Bilan) {
    const par = new Map<string, Bilan['alertes']>();
    for (const a of b.alertes) par.set(a.code, [...(par.get(a.code) ?? []), a]);
    const lignes: HTMLElement[] = [];
    const aller: Record<string, Repli | 'contenu'> = {
      type_sans_mise_en_page: 'sections',
      sans_auteur: 'livre',
      couverture_absente: 'livre',
      remplacement_invalide: 'options',
      livre_vide: 'contenu',
      medias_ignores: 'contenu'
    };
    for (const [code, l] of par) {
      for (const a of l.slice(0, 3))
        lignes.push(h('p', {
          'data-code': code
        }, '⚠ ', T(`al_${code}`, {
          d: a.detail,
          n: code === 'medias_ignores' ? Number(a.detail) : a.n
        }), aller[code] && !edite && h('button', { type: 'button', onclick: () => voir(aller[code]) }, t('al_voir'))));
      if (l.length > 3) lignes.push(h('p', {}, t('al_autres', { n: l.length - 3 })));
    }
    alertes.replaceChildren(...lignes); bCompiler.disabled = occupe || par.has('livre_vide');
  }
  /** Mène au réglage dont parle un avertissement. */
  function voir(o: Repli | 'contenu') {
    const z = o === 'contenu' ? docus : corps.querySelector<HTMLDetailsElement>(`[data-onglet=${o}]`);
    if (z instanceof HTMLDetailsElement) z.open = true;
    z?.scrollIntoView({ block: 'nearest' });
    z?.querySelector<HTMLElement>('input,select')?.focus();
  }

  // ——— Champs liés à un objet ———
  type Cles<O, V> = { [K in keyof O]: O[K] extends V ? K : never }[keyof O] & string;
  let modifie = false;
  const change = (tout = false) => { modifie = true; if (tout) peindre(); rafraichir(); };
  const mot = <O>(nom: Cle, o: O, k: Cles<O, string>, long = false, aide = '') => champ(
    nom,
    h(long ? 'textarea' : 'input', {
      name: k,
      value: o[k] as string,
      placeholder: aide,
      ...(long ? { rows: 2 } : { type: 'text' }),
      oninput: (e: Event) => {
        (o as Record<string, unknown>)[k] = (e.target as HTMLInputElement).value;
        change();
      }
    })
  );
  const nombre = <O>(nom: Cle, o: O, k: Cles<O, number>, min: number, max: number, pas: number, tout = false) => champ(
    nom,
    h('input', {
      type: 'number',
      name: k,
      min,
      max,
      step: pas,
      value: String(Number(Number(o[k]).toFixed(3))),
      onchange: (e: Event) => {
        const x = e.target as HTMLInputElement,
          v = Math.min(max, Math.max(min, Number(x.value.replace(',', '.')) || 0));
        (o as Record<string, unknown>)[k] = v;
        x.value = String(v);
        change(tout);
      }
    })
  );
  const coche = <O>(nom: Cle, o: O, k: Cles<O, boolean>, tout = false, inverse = false) => h('label', {
    class: 'coche'
  }, h('input', {
    type: 'checkbox', name: k, checked: !!o[k] !== inverse, onchange: (e: Event) => {
      (o as Record<string, unknown>)[k] = (e.target as HTMLInputElement).checked !== inverse;
      change(tout);
    }
  }), t(nom));
  const bascule = <O>(nom: Cle, o: O, k: Cles<O, boolean>, tout = false, inverse = false) => champ(nom, inter({
    name: k, checked: !!o[k] !== inverse, onchange: (e: Event) => {
      (o as Record<string, unknown>)[k] = (e.target as HTMLInputElement).checked !== inverse;
      change(tout);
    }
  }));
  const listeDe = (v: string, l: (readonly [string, string])[], f: (v: string) => void, cle: string, tout = false, dit = '') =>
    h(
      'select',
      {
        name: cle, 'aria-label': dit || null, onchange: (e: Event) => {
          f((e.target as HTMLSelectElement).value);
          change(tout);
        }
      },
      ...l.map(([a, b]) => h('option', { value: a, selected: a === v }, b))
    );
  const parmi = (nom: Cle
    | string, v: string, l: (readonly [string, string])[], f: (v: string) => void, cle = '', tout = false, brut = false) =>
    champ(
      nom,
      listeDe(v, l, f, cle || String(nom), tout),
      brut
    );
  const un = <O>(nom: Cle, o: O, k: keyof O & string, l: readonly string[], prefixe: string, tout = false) => parmi(
    nom,
    String(o[k]),
    l.map(x => [
      x,
      T(prefixe + x)
    ] as const),
    v => {
      (o as Record<string, unknown>)[k] = v;
    },
    k,
    tout
  ),
    titre = (x: Cle) => h('h4', {}, t(x)),
    note = (x: Cle, v = {}) => h('p', { class: 'note' }, t(x, v)),
    bouton = (x: Cle, f: () => void, off = false) => h('button', {
      type: 'button',
      class: 'bord',
      'data-cle': x,
      disabled: off,
      onclick: f
    }, t(x));

  // ——— Droite : la présentation ———
  const resume = (f: Format) => t('co_resume', {
    l: Math.round(f.page.largeur),
    h: Math.round(f.page.hauteur),
    police: f.texte.police,
    corps: f.texte.corps.toLocaleString('fr-FR')
  }),
    prendre = (id: string) => { c.formats[c.sortie] = id; };
  const replier = (k: Repli, sous: string, ...e: Node[]) => h('details', {
    class: 'repli', 'data-onglet': k, open: ouverts.has(k), ontoggle: (x: Event) => {
      if ((x.target as HTMLDetailsElement).open) ouverts.add(k); else ouverts.delete(k);
    }
  }, h(
    'summary',
    {},
    h('span', {}, h('b', {}, T(`rp_${k}`)), h('small', {}, sous)),
    pic('droite', 15)
  ), h('div', {}, ...e));
  function modifierFormat() {
    const f = format();
    edite = structuredClone(f);
    if (f.integre) { edite.id = ''; edite.integre = false; edite.nom = t('fo_copie', { n: f.nom }); }
    origine = JSON.stringify(edite);
    mep = edite.misesEnPage[0]?.id ?? '';
    ongletF = 'page';
    peindre();
    montrerTexte();
  }
  function presentation(): Node[] {
    const f = format(), o = c.options;
    return [
      h('div', {
        role: 'radiogroup',
        'aria-label': t('co_format')
      }, ...formats.map(x => h('label', { class: 'pres', 'data-format': x.id }, h('input', {
        type: 'radio', name: 'format', checked: x.id === f.id, onchange: () => {
          prendre(x.id);
          change(true);
        }
      }), vignette(x), h('span', {}, h('b', {}, x.nom), h('small', {}, x.integre ? T(`fo_${x.id}`) : resume(x)))))),
      h('div', {
        class: 'rangs'
      }, bascule(
        'ft_page_titre',
        o,
        'sansPageDeTitre',
        false,
        true
      ), parmi('cp_table', o.table == null ? '' : String(o.table), [
        ['', t('cp_selon')], ['true', t('cp_oui')], ['false', t('cp_non')]
      ], v => {
        o.table = v ? v === 'true' : null;
      }, 'table'), parmi('cp_notes', o.sansNotes ? 'sans' : o.notes ?? '', [
        ['', t('cp_selon')], ['page', T('no_page')], ['chapitre', T('no_chapitre')],
        ['fin', T('no_fin')], ['sans', t('cp_sans_notes')]
      ], v => {
        o.sansNotes = v === 'sans';
        o.notes = v && v !== 'sans' ? v as 'page' : null;
      }, 'notes')),
      replier(
        'livre',
        t('rp_livre_aide'),
        ...livre()
      ),
      replier(
        'sections',
        types().slice(0, 3).map(v => v.nom).join(', '),
        ...sections()
      ),
      replier('options', t('rp_options_aide'), ...options()),
      replier('formats', t('rp_formats_aide'), h('div', {
        class: 'actions'
      }, bouton('fo_dupliquer', () => void agir(async () => ajouter(await invoke<Format>('format_enregistrer', {
        format: { ...f, id: '', nom: t('fo_copie', { n: f.nom }) }
      })))),
        bouton('fo_importer', () => void agir(async () => {
          const chemin = await invoke<string | null>('dialogue', { genre: 'format', titre: t('fo_importer'), nom: '' });
          if (chemin) ajouter(await invoke<Format>('format_importer', { chemin }));
        })), bouton('fo_exporter', () => void agir(async () => {
          const x = await invoke<string | null>('dialogue', {
            genre: 'nouveau',
            titre: t('fo_exporter'),
            nom: `${f.nom}.catulla-format`
          });
          if (x) { await invoke('format_exporter', { format: f, chemin: x }); avis(t('copie_faite')); }
        })),
        bouton('fo_supprimer', () => void agir(async () => {
          if (!await confirmer(t('fo_supprimer_oui', { n: f.nom }), 'supprimer')) return;
          await invoke('format_supprimer', { id: f.id }).catch(e => {
            if ((e as { code?: string }).code !== 'introuvable') throw e;
          });
          formats = formats.filter(x => x !== f);
          delete c.copies[f.id];
          for (const s of SORTIES) if (c.formats[s] === f.id) c.formats[s] = defaut().formats[s];
          change(true);
        }), f.integre)))
    ];
  }
  const agir = async (f: () => Promise<void>) => { try { await f(); } catch (e) { avis(erreur(e)); } },
    ajouter = (f: Format) => {
      formats = [...formats.filter(x => x.id !== f.id), f];
      prendre(f.id);
      change(true);
    };
  const garderFormat = () => agir(async () => {
    const f = await invoke<Format>('format_enregistrer', { format: edite }), de = c.formats[c.sortie];
    if (f.id !== de && c.associations[de]) c.associations[f.id] ??= { ...c.associations[de] };
    edite = null;
    ajouter(f);
  });

  // Un réaffichage garde le focus sur le même champ : on règle au clavier sans repartir du début.
  const CHAMPS = 'input,select,textarea,button',
    repere = (e: Element) => [
      e.tagName,
      e.getAttribute('name'),
      ...[
        '[data-cle]', '[data-onglet]', '[data-id]', '[data-type]', '[data-sortie]', '[data-format]'
      ].map(s => Object.values(e.closest<HTMLElement>(s)?.dataset ?? {}).join())
    ].join('|');
  function peindre() {
    const a = document.activeElement,
      dans = a && (gauche.contains(a) || droite.contains(a)) ? repere(a) : '',
      memes = (r: string) => [
        gauche, droite
      ].flatMap(z => [...z.querySelectorAll<HTMLElement>(CHAMPS)]).filter(e => repere(e) === r),
      rang = dans ? memes(dans).indexOf(a as HTMLElement) : -1,
      hauts = [docus.scrollTop, corps.scrollTop],
      colonne = (x: Cle, e: Node) => h('div', { class: 'titrecol' }, h('h3', {}, t(x)), e);
    const [quoi, documents, annexes] = contenu();
    docus.replaceChildren(...documents);
    gauche.replaceChildren(colonne('oc_contenu', quoi[0]), docus, h('div', { class: 'piedcol' }, ...annexes));
    if (edite) {
      corps.replaceChildren(...{
        page: fPage,
        texte: fTexte,
        sections: fSections,
        entetes: fEntetes,
        suite: fSuite
      }[ongletF](edite));
      droite.replaceChildren(h('div', {
        class: 'titrecol'
      }, h('h3', {}, t('fo_modifier'))), mot('nom', edite, 'nom'), h('div', {
        class: 'onglets',
        role: 'tablist'
      }, ...(['page', 'texte', 'sections', 'entetes', 'suite'] as const).map(k => h('button', {
        type: 'button', role: 'tab', 'aria-selected': k === ongletF, 'data-onglet': k, onclick: () => {
          ongletF = k;
          peindre();
          corps.scrollTop = 0;
        }
      }, T(`of_${k}`)))), corps, h('div', { class: 'finir' }, bouton('fo_abandonner', () => {
        edite = null;
        peindre();
        rafraichir(0);
      }), h('button', {
        type: 'button',
        class: 'fort',
        'data-cle': 'fo_garder',
        title: t('fo_aide'),
        onclick: () => void garderFormat()
      }, t('fo_garder'))));
    }
    else {
      corps.replaceChildren(...presentation());
      bCompiler.replaceChildren(pic('exporter', 18), T(`lancer_${c.sortie}`));
      droite.replaceChildren(colonne('co_format', bouton('fo_modifier_', modifierFormat)), corps, h('div', {
        class: 'lancer'
      }, bCompiler));
    }
    if (dans) memes(dans)[rang]?.focus({ preventScroll: true }); docus.scrollTop = hauts[0]; corps.scrollTop = hauts[1];
  }
  /** Parcours du manuscrit : ce qui est visé par le choix, avec le niveau et le type de chacun. */
  function* visites(): Generator<{ id: string; niveau: number; type: string }> {
    const q = c.contenu,
      vus = new Set(q.ids),
      st = m.reglages.structure ?? {},
      typeDe = (n: A.Noeud, niveau: number) => typeSelon(
        fiches.get(n.id)!,
        niveau,
        () => (n.enfants ?? []).some(x => fiches.get(x.id)?.genre === 'dossier'),
        types(),
        st
      );
    // Même parcours que `collection` dans livre.rs.
    if (q.quoi === 'collection') {
      const places = new Map<string, [A.Noeud, number]>(), reperer = (l: A.Noeud[], n: number) => {
        for (const e of l) {
          places.set(e.id, [e, n]);
          reperer(e.enfants ?? [], n + 1);
        }
      };
      reperer(A.fils(S.arbre, m.racines.manuscrit), 1);
      const poser = function*(e: A.Noeud, n: number, tete: boolean): Generator<{
        id: string;
        niveau: number;
        type: string
      }> {
        const f = fiches.get(e.id);
        if (!f || (!tete && vus.has(e.id))) return;
        if (!sansTexte(e.id)) yield { id: e.id, niveau: n, type: typeDe(e, n) };
        if (q.sousDocuments) for (const x of e.enfants ?? []) yield* poser(x, n + 1, false);
      };
      for (const i of vus) { const p = places.get(i); if (p) yield* poser(p[0], p[1], true); }
      return;
    }
    function* va(l: A.Noeud[], niveau: number, dedans: boolean): Generator<{
      id: string;
      niveau: number;
      type: string
    }> {
      for (const n of l) {
        const f = fiches.get(n.id), vise = vus.has(n.id);
        if (!f) continue;
        const e = n.enfants ?? [];
        if (!sansTexte(n.id) && (q.quoi === 'manuscrit' || dedans || vise))
          yield { id: n.id, niveau, type: typeDe(n, niveau) };
        yield* va(e, niveau + 1, dedans || (vise && (q.quoi !== 'selection' || q.sousDocuments)));
      }
    }
    yield* va(A.fils(S.arbre, m.racines.manuscrit), 1, vus.has(m.racines.manuscrit));
  }
  const dossiers = (): [string, string][] => {
    const r: [string, string][] = [], va = (l: A.Noeud[], p: number) => {
      for (const n of l) {
        if (n.id === m.racines.manuscrit || n.id === m.racines.corbeille || n.id === m.racines.modeles) continue;
        const f = fiches.get(n.id);
        if (f?.genre === 'dossier' && n.id !== m.racines.recherche) r.push([n.id, '\u2003'.repeat(p) + nomDe(n.id)[0]]);
        va(n.enfants ?? [], f?.genre === 'dossier' && n.id !== m.racines.recherche ? p + 1 : p);
      }
    };
    va(S.arbre, 0);
    return r;
  };
  /** Ce qu'il faut compiler, les documents, puis ce qui les encadre. */
  function contenu(): [Node[], Node[], Node[]] {
    const q = c.contenu, el: [string, string][] = [];
    if (q.quoi === 'element') {
      const va = (l: A.Noeud[], p: number) => {
        for (const n of l) if (!sansTexte(n.id)) {
          el.push([n.id, '\u2003'.repeat(p) + nomDe(n.id)[0]]);
          va(n.enfants ?? [], p + 1);
        }
      };
      va(A.fils(S.arbre, m.racines.manuscrit), 0);
    }
    const an = c.annexes[c.sortie] ??= {},
      d = dossiers(), entier = q.quoi === 'manuscrit' || q.quoi === 'collection' || q.aPart, off = lecture();
    const lignes = [...visites()].map(({ id, niveau, type }) => {
      const f = fiches.get(id)!;
      return h('div', {
        class: 'docu' + (niveau === 1 ? ' gros' : ''),
        'data-id': id,
        style: `padding-left:${6 + (niveau - 1) * 17}px`
      }, h('label', {}, h('input', {
        type: 'checkbox', checked: f.inclureCompilation, disabled: off, onchange: async (e: Event) => {
          const x = (e.target as HTMLInputElement).checked;
          await modifier([id], () => ({ inclureCompilation: x }));
          rafraichir(0);
        }
      }), h('span', { title: nomDe(id)[0] }, nomDe(id)[0])),
        h('select', {
          disabled: off, 'aria-label': t('c_type'), onchange: async (e: Event) => {
            const x = (e.target as HTMLSelectElement).value;
            await modifier([id], () => ({ typeSection: x || null }));
            change(true);
          }
        }, h('option', {
          value: '',
          selected: !f.typeSection
        }, f.typeSection ? t('selon_structure') : t('co_auto', {
          n: nomType(type)
        })), ...types().map(v => h('option', { value: v.id, selected: v.id === f.typeSection }, v.nom))));
    });
    return [
      [
        listeDe(q.quoi === 'collection' ? q.collection! : q.quoi, [
          ...([
            'manuscrit',
            'element',
            ...(vivants.length ? ['selection'] : [])
          ]).map(x => [x, T(`qu_${x}`, { n: vivants.length })] as [string, string]),
          ...collections().filter(x => colls.has(x.id)).map(x => [
            x.id,
            t('qu_collection', { n: x.nom })
          ] as [string, string])
        ], v => {
          delete q.collection;
          if (colls.has(v)) { q.quoi = 'collection'; q.collection = v; q.ids = colls.get(v)!; return; }
          q.quoi = v as 'manuscrit';
          q.ids = v === 'selection' ? vivants : v === 'element' ? [
            vivants.find(i => A.ancetres(S.arbre, i).includes(m.racines.manuscrit)) ?? A.fils(
              S.arbre,
              m.racines.manuscrit
            )[0]?.id
          ].filter(Boolean) : [];
        }, 'quoi', true, t('co_quoi'))
      ],
      [...(q.quoi === 'element' ? [parmi('co_element', q.ids[0] ?? '', el, v => {
        q.ids = [v];
      }, 'element', true), bascule(
        'co_conteneur',
        q,
        'conteneur',
        true
      )] : []), ...(q.quoi === 'selection' || q.quoi === 'collection' ? [
        bascule('co_sous', q, 'sousDocuments', true)
      ] : []), ...(q.quoi === 'collection' ? [
        note('co_collection_aide')
      ] : q.quoi !== 'manuscrit' ? [bascule('co_apart', q, 'aPart', true), note('co_apart_aide')] : []), h('div', {
        class: 'docus',
        title: t('co_docs_aide')
      }, ...lignes)],
      entier ? [parmi('co_avant', an.liminaires ?? '', [['', t('co_aucun')], ...d], v => {
        an.liminaires = v || undefined;
      }, 'liminaires'), parmi('co_apres', an.finales ?? '', [['', t('co_aucun')], ...d], v => {
        an.finales = v || undefined;
      }, 'finales')].map(e => {
        e.title = t('co_annexes_aide', { s: T(`so_${c.sortie}`) });
        return e;
      }) : []
    ];
  }
  function sections(): Node[] {
    const n = new Map<string, number>();
    for (const v of visites()) if (fiches.get(v.id)!.inclureCompilation) n.set(v.type, (n.get(v.type) ?? 0) + 1);
    if (c.annexes[c.sortie]?.liminaires || c.annexes[c.sortie]?.finales) n.set('liminaire', n.get('liminaire') ?? 0);
    const f = format();
    return [note('se_aide'), ...types().map(v => {
      const du = miseEnPageDe(f, v.id, v.nom), ch = choix();
      return h('div', {
        class: n.has(v.id) ? '' : 'sans',
        'data-type': v.id
      }, parmi(n.get(v.id) ? `${v.nom} (${n.get(v.id)})` : v.nom, ch[v.id] ?? '', [
        ['', du ? t('se_format', { n: du.nom }) : t('se_rien')],
        ...f.misesEnPage.map(x => [x.id, x.nom] as const)
      ], x => {
        if (x) ch[v.id] = x; else delete ch[v.id];
      }, 'mep', false, true));
    }), note('se_types')];
  }
  /** Formats d'image que lisent toutes les liseuses. */
  const couvre = (i: string) => ['png', 'jpg', 'jpeg', 'gif', 'svg'].includes(fiches.get(i)?.fichier?.ext ?? '');
  function livre(): Node[] {
    const l = c.livre,
      aides: Partial<Record<typeof LIVRE[number], string>> = {
        titre: m.titre,
        auteur: m.auteur,
        titreCourt: l.titre || m.titre,
        date: '2026',
        sujets: t('li_sujets_aide'),
        isbn: '978-…'
      },
      images = [...fiches.values()].filter(f => couvre(f.id) && !dansCorbeille(f.id));
    return [
      ...LIVRE.map(k => mot(`li_${k}`, l, k, k === 'coordonnees' || k === 'description', aides[k])),
      parmi('li_couverture', c.couverture ?? '', [
        ['', t('co_aucune')],
        ...images.map(f => [f.id, nomDe(f.id)[0]] as const)
      ], v => {
        c.couverture = v || null;
      }, 'couverture'),
      h('div', { class: 'actions' }, bouton('li_image', () => void agir(async () => {
        const x = await invoke<string[]>('choisir_fichiers', { titre: t('li_image'), media: true });
        if (!x.length) return;
        const [i] = await importerMedias(x.slice(0, 1));
        if (i && couvre(i)) {
          c.couverture = i;
          change(true);
        } else if (i) avis(t('li_image_non', { r: nomDe(m.racines.recherche)[0] }), 8000);
      }), lecture())),
      note('li_aide')
    ];
  }
  const remplacements = (l: Remplacement[]): Node[] => [...l.map((r, i) => h('div', { class: 'rempl' }, h('input', {
    type: 'checkbox', checked: r.actif, 'aria-label': t('re_actif'), onchange: (e: Event) => {
      r.actif = (e.target as HTMLInputElement).checked;
      change();
    }
  }), h('input', {
    type: 'text',
    name: 're_de',
    value: r.de,
    placeholder: t('re_de'),
    'aria-label': t('re_de'),
    oninput: (e: Event) => {
      r.de = (e.target as HTMLInputElement).value;
      change();
    }
  }), h('input', {
    type: 'text',
    name: 're_par',
    value: r.par,
    placeholder: t('re_par'),
    'aria-label': t('re_par'),
    oninput: (e: Event) => {
      r.par = (e.target as HTMLInputElement).value;
      change();
    }
  }), h('button', {
    type: 'button', class: 'oter', 'aria-label': t('retirer', { n: r.de }), onclick: () => {
      l.splice(i, 1);
      change(true);
    }
  }, pic('fermer', 14)),
    h('div', {
      class: 'fins'
    }, coche('re_casse', r, 'casse'), coche('re_mot', r, 'motEntier'), coche('re_regex', r, 'regex')))), h('div', {
      class: 'actions'
    }, bouton('re_ajouter', () => {
      l.push({ actif: true, de: '', par: '', casse: true, motEntier: false, regex: false });
      peindre();
      [...corps.querySelectorAll<HTMLElement>('[name=re_de]')].at(-1)?.focus();
    }))];
  function options(): Node[] {
    const o = c.options;
    return [
      un('cp_barre', o, 'barre', ['garder', 'supprimer', 'normal'], 'ba_'),
      parmi('cp_accents', o.souligneEnItalique ? 'italique' : o.italiqueEnSouligne ? 'souligne' : 'ecrits', ([
        'ecrits', 'italique', 'souligne'
      ] as const).map(x => [
        x,
        t(`ac_${x}`)
      ] as const), v => {
        o.souligneEnItalique = v === 'italique';
        o.italiqueEnSouligne = v === 'souligne';
      }, 'accents'),
      bascule('cp_droits', o, 'guillemetsDroits'),
      bascule('cp_liens', o, 'sansLiens'),
      ...(traitement() ? [
        bascule('cp_commentaires', o, 'commentaires')
      ] : []),
      titre('re_titre'),
      note('re_aide'),
      ...remplacements(c.remplacements)
    ];
  }

  // ——— Modifier un format ———
  function fPage(f: Format): Node[] {
    const p = f.page,
      cle = PAPIERS.find(x => Math.abs(x[1] - p.largeur) < .2 && Math.abs(x[2] - p.hauteur) < .2)?.[0] ?? '';
    return [parmi('pa_papier', cle, [...PAPIERS.map(x => [x[0], t(x[0])] as const), ['', t('pa_libre')]], v => {
      const x = PAPIERS.find(y => y[0] === v);
      if (x) [p.largeur, p.hauteur] = [x[1], x[2]];
    }, 'papier', true), nombre(
      'pa_largeur',
      p,
      'largeur',
      60,
      1000,
      .1,
      true
    ), nombre('pa_hauteur', p, 'hauteur', 80, 1400, .1, true),
    titre('pa_marges'), bascule(
      'pa_vis',
      p,
      'visAVis',
      true
    ), nombre(
      'pa_haut',
      p,
      'haut',
      0,
      200,
      .5
    ), nombre(
      'pa_bas',
      p,
      'bas',
      0,
      200,
      .5
    ), nombre(
      p.visAVis ? 'pa_int' : 'pa_gauche',
      p,
      'interieur',
      0,
      200,
      .5
    ), nombre(p.visAVis ? 'pa_ext' : 'pa_droite', p, 'exterieur', 0, 200, .5), note('pa_epub')];
  }
  const fonte = (nom: Cle, v: string, f: (v: string) => void, vide = false) => {
    const id = `polices-${nom}`;
    return h('div', {}, champ(nom, h('input', {
      type: 'text', name: nom, value: v, list: id, placeholder: vide ? t('te_comme') : '', onchange: (e: Event) => {
        f((e.target as HTMLInputElement).value.trim());
        change();
      }
    })), h('datalist', { id }, ...familles.map(x => h('option', { value: x }))));
  };
  function fTexte(f: Format): Node[] {
    const x = f.texte;
    return [fonte('te_police', x.police, v => {
      x.police = v || 'Times New Roman';
    }), fonte('te_titres', f.policeTitres, v => {
      f.policeTitres = v;
    }, true), nombre(
      'te_corps',
      x,
      'corps',
      5,
      48,
      .5
    ), nombre(
      'te_interligne',
      x,
      'interligne',
      .8,
      4,
      .05
    ), nombre(
      'te_alinea',
      x,
      'alinea',
      0,
      60,
      .5
    ), nombre(
      'te_apres',
      x,
      'apres',
      0,
      72,
      .5
    ), bascule(
      'te_justifie',
      x,
      'justifie'
    ), bascule(
      'te_cesure',
      x,
      'cesure'
    ), mot('te_separateur', f, 'separateur'), mot('te_fin', f, 'fin'), note('te_aide'), ...fStyles(f)];
  }
  /** Styles redéfinis dans ce format seulement ; un style du projet y est désigné par son nom, comme dans tous les projets. */
  let styleIci = 'citation'; function fStyles(f: Format): Node[] {
    const l = f.styles ??= {},
      connus: [string, string][] = [
        ...STYLES_PARA.filter(s => s !== 'corps').map(s => [s, t(s)] as [string, string]),
        ...styles().filter(s => s.nom).map(s => [s.nom!.toLowerCase(), s.nom!] as [string, string])
      ];
    for (const k of Object.keys(l)) if (!connus.some(x => x[0] === k)) connus.push([k, t('fy_ailleurs', { n: k })]);
    if (!connus.some(x => x[0] === styleIci)) styleIci = 'citation';
    const a: Allure = { ...l[styleIci] }, car = !!styles().find(s => s.caractere && s.nom?.toLowerCase() === styleIci);
    return [
      titre('fy_titre'),
      note('fy_aide'),
      parmi('style', styleIci, connus.map(([k, n]) => [k, l[k] ? n + ' •' : n] as const), v => {
        styleIci = v;
        peindre();
      }, 'styleFormat'),
      ...champsAllure(a, null, car, () => {
        if (Object.keys(a).length) l[styleIci] = { ...a }; else delete l[styleIci];
        const o = corps.querySelector<HTMLSelectElement>('[name=styleFormat]')?.selectedOptions[0],
          b = corps.querySelector<HTMLButtonElement>('[data-cle=fy_comme]');
        if (o) o.textContent = o.textContent!.replace(/ •$/, '') + (l[styleIci] ? ' •' : '');
        if (b) b.disabled = !l[styleIci];
        change();
      }),
      h('div', { class: 'actions' }, bouton('fy_comme', () => { delete l[styleIci]; change(true); }, !l[styleIci]))
    ];
  }
  function fSections(f: Format): Node[] {
    const l = f.misesEnPage,
      x = l.find(y => y.id === mep) ?? l[0],
      ids: [string, string][] = l.map(y => [y.id, y.nom]), aligne = ['gauche', 'centre', 'droite', 'justifie'] as const;
    const haut: Node[] = [
      titre('fs_types'),
      ...types().map(v => parmi(v.nom, miseEnPageDe(f, v.id, v.nom)?.id ?? '', [['', t('se_rien')], ...ids], y => {
        for (const k of [v.id, v.nom.toLowerCase()]) if (y) f.associations[k] = y; else delete f.associations[k];
      }, 'assoc', false, true)),
      titre('fs_mep')
    ];
    if (!x) return haut;
    const neuve = (d: Partial<MiseEnPage>) => {
      const y: MiseEnPage = { ...structuredClone(x), id: 'mep-' + Math.random().toString(36).slice(2, 10), ...d };
      l.splice(l.indexOf(x) + 1, 0, y);
      mep = y.id;
      change(true);
    };
    return [...haut, h('div', { class: 'deux-champs' }, h('select', {
      name: 'mep', 'aria-label': t('fs_mep'), onchange: (e: Event) => {
        mep = (e.target as HTMLSelectElement).value;
        peindre();
      }
    }, ...ids.map(([a, b]) => h('option', { value: a, selected: a === x.id }, b))), bouton('fo_dupliquer', () => neuve({
      nom: t('fo_copie', { n: x.nom })
    })), bouton('supprimer', () => {
      l.splice(l.indexOf(x), 1);
      for (const [k, v] of Object.entries(f.associations)) if (v === x.id) delete f.associations[k];
      mep = l[0].id;
      change(true);
    }, l.length < 2)),
    mot('nom', x, 'nom'), titre('fs_imprimer'), h('div', {
      class: 'fins'
    }, ...([
      'titre', 'texte', 'synopsis', 'notes', 'metadonnees'
    ] as const).map(k => coche(`fs_${k}`, x, k, true))), titre('fs_titre'), mot(
      'fs_prefixe',
      x,
      'prefixe',
      true
    ), mot('fs_suffixe', x, 'suffixe', true), note('fs_nombres', {
      a: '{n}',
      b: '{n:ROMAIN}',
      c: '{n:Mot}',
      d: '{n:ordinal}',
      e: '{n:lettre}'
    }), bascule('fs_reprise', x, 'reprise'), un('fs_casse', x, 'casse', [
      'normale', 'majuscules', 'petitesCapitales'
    ], 'ca_'), parmi('fs_niveau', String(x.niveau), [
      0, 1, 2, 3, 4, 5, 6
    ].map(n => [String(n), n ? t('fs_rang', { n }) : t('fs_hors_table')] as const), v => {
      x.niveau = Number(v);
    }, 'niveau'),
    nombre('te_corps', x.aspect, 'taille', 5, 96, .5), h('div', {
      class: 'fins'
    }, coche('gras', x.aspect, 'gras'), coche('italique', x.aspect, 'italique')), un(
      'fs_aligne',
      x.aspect,
      'aligne',
      aligne,
      'ag_'
    ), nombre('fs_avant', x.aspect, 'avant', 0, 400, 1), nombre('fs_apres', x.aspect, 'apres', 0, 400, 1),
    titre('fs_debut'), un('fs_saut', x, 'saut', [
      'aucun', 'page', 'belle'
    ], 'sa_', true), ...(x.saut === 'aucun' ? [
      un('fs_entre', x, 'entre', ['rien', 'blanc', 'texte'], 'en_', true),
      ...(x.entre === 'texte' ? [mot('fs_separateur', x, 'separateur')] : [])
    ] : [
      nombre('fs_blancs', x, 'blancs', 0, 40, 1)
    ]), nombre('fs_mots', x, 'premiersMots', 0, 20, 1), bascule('fs_alinea', x, 'alineaPremier'),
    titre('fs_corps'), nombre(
      'fs_taille',
      x.corps,
      'taille',
      0,
      48,
      .5
    ), bascule('italique', x.corps, 'italique'), parmi('fs_aligne', x.corps.aligne ?? '', [
      ['', t('te_comme')],
      ...aligne.map(a => [a, T(`ag_${a}`)] as const)
    ], v => {
      x.corps.aligne = (v || null) as null;
    }, 'corpsAligne')];
  }
  function fEntetes(f: Format): Node[] {
    const e = f.entetes,
      trois = (nom: Cle, v: Trois) => h('div', {
        class: 'trois'
      }, h('span', {}, t(nom)), ...[0, 1, 2].map(i => h('input', {
        type: 'text',
        value: v[i],
        'aria-label': `${t(nom)}, ${T(`ag_${['gauche', 'centre', 'droite'][i]}`)}`,
        placeholder: T(`ag_${['gauche', 'centre', 'droite'][i]}`),
        oninput: (x: Event) => {
          v[i] = (x.target as HTMLInputElement).value;
          change();
        }
      })));
    return [
      ...(f.page.visAVis ? [
        trois('et_tete_i', e.tete),
        trois('et_tete_p', e.tetePaire),
        trois('et_pied_i', e.pied),
        trois('et_pied_p', e.piedPaire)
      ] : [trois('et_tete', e.tete), trois('et_pied', e.pied)]),
      nombre('te_corps', e, 'taille', 5, 24, .5),
      bascule('et_debut', e, 'debutSansTete'),
      un('et_liminaires', e, 'liminaires', ['sans', 'romain', 'suite'], 'fl_'),
      titre('va_titre'),
      note('va_aide', { a: '{page}', b: '{chapitre}' }),
      h('p', { class: 'variables' }, ...variables.flatMap(v => [h('code', {}, `{${v}}`), ' ']))
    ];
  }
  const fSuite = (f: Format): Node[] => [
    un('ft_page_titre', f, 'pageDeTitre', ['aucune', 'manuscrit', 'soumission', 'livre'], 'pt_'),
    un('cp_notes', f, 'notes', ['page', 'chapitre', 'fin'], 'no_'),
    titre('cp_table'),
    bascule('ta_active', f.table, 'active'),
    mot('ta_titre', f.table, 'titre'),
    nombre('ta_niveaux', f.table, 'niveaux', 1, 6, 1),
    bascule('ta_fin', f.table, 'fin'),
    titre('re_titre'),
    note('re_format'),
    ...remplacements(f.remplacements)
  ];

  // ——— Compiler ———
  const garder = async () => {
    c.copies = Object.fromEntries(formats.filter(x => !x.integre && SORTIES.some(s => c.formats[s] === x.id)).map(x => [
      x.id,
      x
    ]));
    if (!lecture() && S.P === P && modifie && JSON.stringify(c) !== avant) await reglerProjet({ compilation: c });
  };
  const produire = () => agir(async () => {
    if (occupe) return;
    if (edite) await garderFormat();
    if (edite) return;
    const nom = nomFichier(c.livre.titre || m.titre, c.sortie);
    let chemin = await invoke<string | null>('dialogue', { genre: 'nouveau', titre: t('compiler'), nom });
    if (!chemin) return;
    if (!/\.[a-z0-9]{2,5}$/i.test(chemin)) chemin += `.${c.sortie}`;
    occupe = true; bCompiler.disabled = true; bCompiler.textContent = t('co_encours');
    try {
      if (!await assurer()) return;
      await invoke<Bilan>('compiler', { demande: demande(c), format: format(), chemin });
      modifie = true;
      temoigner('livre_produit');
      d.dispatchEvent(new Event('fermer'));
      avis(t('co_fait', { n: chemin.split('/').at(-1)! }), 12000, {
        nom: t('co_ouvrir'),
        faire: () => void agir(() => invoke('ouvrir_compile', { chemin }))
      });
    } finally {
      occupe = false;
      bCompiler.disabled = false;
      bCompiler.replaceChildren(pic('exporter', 18), T(`lancer_${c.sortie}`));
    }
  });
  let d!: HTMLDialogElement;
  const fini = cadre<null>(t('compiler').replace('…', ''), 'compiler', (fin, x) => {
    d = x;
    return h('form', {
      onsubmit: (e: Event) => e.preventDefault()
    }, h('div', {
      class: 'bandeau'
    }, h('div', {}, h('button', {
      type: 'button',
      class: 'retour',
      'data-cle': 'fermer',
      title: `${t('fermer')} (${t('touche_echap')})`,
      'aria-label': t('fermer'),
      onclick: () => fin(null)
    }, pic('gauche', 17), h('span', {}, m.titre)), h('h2', {}, t('compiler').replace('…', ''))),
      h('div', {
        class: 'sorties',
        role: 'radiogroup',
        'aria-label': t('co_produire')
      }, ...SORTIES.map(s => h('label', { 'data-sortie': s, title: T(`so_${s}_aide`) }, h('input', {
        type: 'radio', name: 'sortie', checked: s === c.sortie, 'aria-label': T(`so_${s}`), onchange: () => {
          c.sortie = s;
          change(true);
        }
      }), T(`sc_${s}`), h('small', {}, '.' + s)))), h('div', {}, boutonsFenetre())), h('div', {
        class: 'compil'
      }, gauche, h('div', { class: 'milieu' }, zone, etat, alertes), droite));
  });
  peindre();
  d.querySelector<HTMLElement>('[name=sortie]:checked')?.focus();
  rafraichir(0);
  await fini;
  if (edite && JSON.stringify(edite) !== origine && await confirmer(t('fo_garder_oui', {
    n: (edite as Format).nom
  }), 'fo_garder'))
    await garderFormat();
  clearTimeout(minuterie);
  tour++;
  void (pdf as Pdf | null)?.destroy();
  await garder();
}
