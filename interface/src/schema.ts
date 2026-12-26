import { Mark, Schema, type MarkSpec, type Node } from 'prosemirror-model';
import { ajouter, compter, type Compte } from './compte.ts';
export const STYLES_PARA = ['corps', 'titre', 'soustitre', 'citation', 'epigraphe', 'vers', 'centre', 'code'] as const;
export type StylePara = (typeof STYLES_PARA)[number];
/** Styles du projet ouvert, tenus par `feuille.ts` : ceux de paragraphe avec le style de Catulla dont ils partent, ceux de caractère. */
export const stylesPerso = new Map<string, StylePara>(), carPerso = new Set<string>();
/** Passes de révision du projet ouvert, tenues par `revision.ts` : un passage collé d'un autre projet perd sa couleur. */
export const passesConnues = new Set<string>();
/** Style de Catulla auquel un style se rattache ; un style inconnu se lit comme du corps. */
export const baseDe = (s: string): StylePara => stylesPerso.get(s) ?? ((STYLES_PARA as readonly string[]).includes(s)
  ? s as StylePara
  : 'corps');
/** Adresses web, courriels et documents du projet : rien d'autre ne fait un lien. */
export const lienPermis = (h: string | null) => /^((https?:\/\/|mailto:)\S+|catulla:[0-9a-f-]{36})$/i.test(h ?? '');
/** Document visé par un lien interne ; vide pour une adresse. */
export const docDuLien = (h: string | null | undefined) => /^catulla:([0-9a-f-]{36})$/i.exec(h ?? '')?.[1] ?? '';
export const TEINTES_SURLIGNE = ['jaune', 'vert', 'bleu', 'rose'] as const;
export type Teinte = (typeof TEINTES_SURLIGNE)[number];
const marque = (balise: string, autres: string[] = [], css: MarkSpec['parseDOM'] = []): MarkSpec => ({
  toDOM: () => [balise, 0],
  parseDOM: [balise, ...autres].map(tag => ({ tag }) as { tag: string }).concat(css as never)
});
/** Le schéma ne connaît que des styles nommés : police, taille et couleur collées sont ignorées. */
export const schema = new Schema({
  nodes: {
    doc: { content: 'section+' },
    section: {
      content: 'bloc+',
      attrs: { id: { default: null } },
      isolating: true,
      defining: true,
      toDOM: n => ['section', { 'data-id': n.attrs.id }, 0]
    },
    paragraphe: {
      group: 'bloc',
      content: 'inline*',
      attrs: { style: { default: 'corps' } },
      toDOM: n => ['p', { 'data-style': n.attrs.style }, 0],
      parseDOM: [
        {
          tag: 'p',
          getAttrs: d => ({
            style: stylesPerso.has(d.dataset.style ?? '') ? d.dataset.style : baseDe(d.dataset.style ?? '')
          })
        },
        {
          tag: 'h1,h2',
          attrs: { style: 'titre' }
        },
        { tag: 'h3,h4,h5,h6', attrs: { style: 'soustitre' } },
        { tag: 'blockquote p', attrs: { style: 'citation' }, priority: 60 },
        { tag: 'pre', attrs: { style: 'code' }, preserveWhitespace: 'full' }
      ]
    },
    separateur: { group: 'bloc', toDOM: () => ['hr'], parseDOM: [{ tag: 'hr' }] },
    text: { group: 'inline' },
    saut_ligne: {
      group: 'inline',
      inline: true,
      selectable: false,
      toDOM: () => ['br'],
      parseDOM: [{ tag: 'br' }],
      leafText: () => '\n'
    },
    // Note de bas de page : son texte voyage avec le paragraphe, donc avec chaque scission, fusion ou instantané.
    note: {
      group: 'inline',
      inline: true,
      atom: true,
      content: '(text | saut_ligne)*',
      toDOM: () => ['span', { class: 'note' }, 0],
      parseDOM: [{ tag: 'span.note' }]
    },
  },
  marks: {
    // Le commentaire voyage avec son passage : scission, fusion, instantané ou déplacement ne le perdent pas. Deux commentaires peuvent se recouvrir.
    commentaire: {
      attrs: { id: {}, texte: { default: '' }, date: { default: 0 } },
      inclusive: false,
      excludes: '',
      toDOM: m => [
        'span',
        { class: 'comm', 'data-comm': m.attrs.id, 'data-texte': m.attrs.texte, 'data-date': String(m.attrs.date) },
        0
      ],
      parseDOM: [
        {
          tag: 'span.comm[data-comm]',
          getAttrs: d => ({ id: d.dataset.comm, texte: d.dataset.texte ?? '', date: Number(d.dataset.date) || 0 })
        }
      ]
    },
    // Passe de révision : ce qui a été écrit pendant une relecture. Incluse, pour que la frappe la prolonge sans rien ajouter à la transaction.
    revision: {
      attrs: { passe: {} },
      inclusive: true,
      toDOM: m => ['span', { class: 'rev', 'data-passe': m.attrs.passe }, 0],
      parseDOM: [
        {
          tag: 'span.rev[data-passe]',
          getAttrs: d => passesConnues.has(d.dataset.passe ?? '') ? { passe: d.dataset.passe } : false
        }
      ]
    },
    surligne: {
      attrs: { couleur: { default: 'jaune' } },
      inclusive: false,
      toDOM: m => ['mark', { 'data-teinte': m.attrs.couleur }, 0],
      parseDOM: [
        {
          tag: 'mark',
          getAttrs: d => ({
            couleur: (TEINTES_SURLIGNE as readonly string[]).includes(d.dataset.teinte ?? '')
              ? d.dataset.teinte
              : 'jaune'
          })
        }
      ]
    },
    lien: {
      attrs: { href: {} },
      inclusive: false,
      toDOM: m => ['a', { href: m.attrs.href, title: docDuLien(m.attrs.href) ? null : m.attrs.href }, 0],
      parseDOM: [
        { tag: 'a[href]', getAttrs: d => lienPermis(d.getAttribute('href')) ? { href: d.getAttribute('href') } : false }
      ]
    },
    langue: {
      attrs: { code: {} },
      inclusive: true,
      toDOM: m => ['span', { lang: m.attrs.code, class: 'langue' }, 0],
      parseDOM: [{ tag: 'span.langue[lang]', getAttrs: d => ({ code: d.getAttribute('lang') }) }]
    },
    italique: marque('em', ['i'], [{ style: 'font-style=italic' }]),
    gras: marque('strong', [
      'b'
    ], [{ style: 'font-weight', getAttrs: v => /^(bold(er)?|[6-9]\d\d)$/.test(v as string) && null }]),
    souligne: marque('u'),
    barre: marque('s', ['del', 'strike']),
    exposant: { ...marque('sup'), excludes: 'exposant indice' },
    indice: { ...marque('sub'), excludes: 'exposant indice' },
    capitales: {
      toDOM: () => ['span', { class: 'capitales' }, 0],
      parseDOM: [{ tag: 'span.capitales' }, { style: 'font-variant=small-caps' }]
    },
    // Style de caractère du projet : un seul à la fois ; son allure vient de la feuille du projet.
    caractere: {
      attrs: { id: {} },
      toDOM: m => ['span', { 'data-car': m.attrs.id }, 0],
      parseDOM: [
        { tag: 'span[data-car]', getAttrs: d => carPerso.has(d.dataset.car ?? '') ? { id: d.dataset.car } : false }
      ]
    },
    code: marque('code'),
  },
});
export type Bloc = Record<string, unknown>;
/** Documents dont une partie n'a pas été reconnue. Leur fichier d'origine est gardé comme version avant d'être récrit. */
export const soignes = new Set<string>();
export function section(id: string, contenu: Bloc[]): Node {
  const noeud = (l: Bloc[]) => schema.nodeFromJSON({
    type: 'section',
    attrs: { id },
    content: l.length ? l : [{ type: 'paragraphe' }]
  });
  try {
    const n = noeud(contenu);
    n.check();
    return n;
  } catch {
    const { blocs, pertes } = assainir(contenu);
    if (pertes) soignes.add(id);
    return noeud(blocs);
  }
}
/** Contenu conforme au schéma, tiré d'un contenu qui ne l'est pas (fichier abîmé ou retouché ailleurs) : tout le texte est gardé. */
export function assainir(contenu: unknown): { blocs: Bloc[]; pertes: number } {
  let pertes = 0;
  const liste = (x: unknown): Bloc[] => {
    if (Array.isArray(x)) return x;
    if (x != null) pertes++;
    return [];
  };
  const marques = (x: unknown) => {
    let s: readonly Mark[] = Mark.none;
    for (const m of liste(x)) {
      try {
        const k = Mark.fromJSON(schema, m);
        if (k.type.name === 'lien' && !lienPermis(k.attrs.href)) pertes++; else s = k.addToSet(s);
      } catch { pertes++; }
    }
    return s.length ? { marks: s.map(k => k.toJSON()) } : {};
  };
  const ligne = (l: Bloc[], note = false): Bloc[] => l.flatMap(x => {
    if (x?.type === 'text' && typeof x.text === 'string')
      return x.text ? [{ type: 'text', text: x.text, ...marques(x.marks) }] : [];
    if (x?.type === 'saut_ligne') return [{ type: 'saut_ligne' }];
    if (x?.type === 'note' && !note) return [{ type: 'note', content: ligne(liste(x.content), true) }];
    pertes++;
    if (typeof x?.text === 'string' && x.text) return [{ type: 'text', text: x.text }];
    return ligne(liste(x?.content), note);
  });
  const bloc = (x: Bloc): Bloc[] => {
    if (x?.type === 'separateur') return [{ type: 'separateur' }];
    const l = liste(x?.content),
      dedans = l.some(y => y?.type === 'paragraphe' || Array.isArray(y?.content) && y.type !== 'note');
    if (dedans) { pertes++; return l.flatMap(bloc); }
    if (x?.type !== 'paragraphe') pertes++;
    const style = (x?.attrs as { style?: unknown } | undefined)?.style;
    // Un texte posé là où l'on attend un paragraphe.
    const c = ligne(typeof x?.text === 'string' ? [x] : l);
    return [
      {
        type: 'paragraphe',
        attrs: { style: typeof style === 'string' ? style : 'corps' },
        ...(c.length ? { content: c } : {})
      }
    ];
  };
  const blocs = liste(contenu).flatMap(bloc);
  return { blocs, pertes };
}
/** Texte d'un bloc où chaque position garde sa place : une note devient une suite de U+FFFC de même longueur. */
export function plat(n: Node, fin = n.content.size): string {
  let s = '';
  n.forEach(c => { s += c.isText ? c.text : c.type.name === 'saut_ligne' ? '\n' : '\ufffc'.repeat(c.nodeSize); });
  return s.slice(0, fin);
}
/** Texte sans les notes, pour les compteurs et les titres. */
export function texteDe(n: Node): string {
  const l: string[] = [];
  const bloc = (b: Node) => {
    let s = '';
    b.forEach(c => { if (c.isText) s += c.text; else if (c.type.name === 'saut_ligne') s += '\n'; });
    l.push(s);
  };
  if (n.inlineContent) bloc(n); else n.descendants(b => { if (b.isTextblock) { bloc(b); return false; } });
  return l.join('\n');
}
export const idsSections = (d: Node): string[] => {
  const v: string[] = [];
  d.forEach(s => void v.push(s.attrs.id));
  return v;
};
/** Compte d'un document ou d'une suite de documents ; chaque paragraphe inchangé n'est compté qu'une fois. */
const comptes = new WeakMap<Node, Compte>();
export function compteDe(n: Node): Compte {
  let c = comptes.get(n);
  if (c) return c;
  if (n.inlineContent) c = compter(texteDe(n)); else {
    c = { mots: 0, signes: 0, sansEspaces: 0 };
    n.forEach(x => { if (!x.isLeaf) c = ajouter(c!, compteDe(x)); });
  }
  comptes.set(n, c);
  return c;
}
