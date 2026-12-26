// Relire un seul aspect du texte : dialogues, narration, adverbes, phrases longues, répétitions proches. Pur, essayé à part.
// Un paragraphe est donné comme le rend `plat` (schema.ts) : chaque caractère y garde sa place, une note est une suite de U+FFFC.
export const ASPECTS = ['dialogues', 'narration', 'adverbes', 'longues', 'repetitions'] as const;
export type Aspect = (typeof ASPECTS)[number];
export type Trait = [de: number, a: number];
/** `traits` : ce qui reste en pleine encre ; `n` : répliques, adverbes, phrases ou mots trouvés ; `arrets` : débuts où mènent les flèches. */
export interface Releve { traits: Trait[]; arrets: number[]; n: number }
export interface Reglages {
  /** Mots d'une phrase longue. */
  seuil: number;
  /** Écart, en mots, sous lequel un retour s'entend. */
  ecart: number;
  outils: Set<string>;
  adverbe: (m: string) => boolean
}
const vide = (): Releve => ({ traits: [], arrets: [], n: 0 }), LETTRES = "[\\p{L}’'-]";

// ——— Dialogues ———
/** Verbes qui portent une incise : « dit Marthe », « murmura-t-elle ». */
const DIRE = 'dit|dis|dirent|disait|fit|firent|faisait|demanda|demandai|demandait|demande|répondit|répondis|répondait|répond|murmura|murmurai|murmure|murmurait|cria|criai|crie|criait|souffla|soufflai|souffle|lança|lançai|lance|lançait|ajouta|ajoutai|ajoute|reprit|repris|reprend|répliqua|répliquai|réplique|soupira|soupirai|soupire|chuchota|chuchotai|chuchote|grogna|grognai|grogne|gronda|gronde|insista|insistai|insiste|expliqua|expliquai|explique|continua|continuai|continue|poursuivit|poursuivis|poursuit|conclut|conclus|protesta|protestai|proteste|admit|admis|admet|avoua|avouai|avoue|précisa|précisai|précise|remarqua|remarquai|remarque|observa|observai|observe|objecta|objectai|objecte|coupa|coupai|coupe|interrompit|interrompis|bredouilla|bredouillai|bredouille|bégaya|bégayai|balbutia|balbutiai|marmonna|marmonnai|marmonne|hurla|hurlai|hurle|gémit|gémis|sanglota|sanglotai|ricana|ricanai|ricane|plaisanta|plaisantai|plaisante|commenta|commentai|constata|constatai|constate|déclara|déclarai|déclare|annonça|annonçai|annonce|affirma|affirmai|affirme|assura|assurai|assure|proposa|proposai|propose|suggéra|suggérai|suggère|ordonna|ordonnai|ordonne|supplia|suppliai|supplie|implora|implorai|rétorqua|rétorquai|rétorque|riposta|renchérit|acquiesça|acquiesçai|approuva|approuvai|opina|lâcha|lâchai|lâche|jeta|jetai|glissa|glissai|glisse|siffla|sifflai|articula|articulai|prononça|répéta|répétai|répète|corrigea|corrigeai|corrige|rectifia|songea|songeai|songe|pensa|pensai|pense|étonna|étonnai|étonne|enquit|exclama|exclamai|exclame|écria|écriai|écrie|indigna|excusa|excusai|emporta|inquiéta|tenta|hasarda|risqua|finit|commença|commençai|acheva|trancha|tranchai|confirma|confirmai|promit|promis|jura|jurai|mentit|mentis|nota|notai|note|voulut savoir';
const INCISE = new RegExp(
  `([,!?…»])([ \\u00a0\\u202f]+)((?:(?:me|te|se|nous|vous|lui|leur|en) |(?:m|t|s|l)[’'])*(?:${DIRE})(?:(?:-t)?-(?:je|tu|il|elle|on|nous|vous|ils|elles)(?!${LETTRES})| (?!qu[e’']|d[e’'] |à |pas |si )(?=[\\p{L}])))`,
  'gu'
);
/** Découpe une réplique : la voix d'un côté, l'incise de l'autre. Après « Oui, dit-il, », la voix reprend ; après « Non ! dit-il, », le geste continue. */
function voix(t: string, de: number, a: number): Trait[] {
  const s = t.slice(de, a), l: Trait[] = []; let p = 0; INCISE.lastIndex = 0;
  for (let m = INCISE.exec(s); m; m = INCISE.exec(s)) {
    const d = m.index + m[1].length + m[2].length,
      reste = s.slice(d + m[3].length),
      f = (m[1] === ',' ? /[,.!?…]/ : /[.!?…]/).exec(reste), fin = f ? d + m[3].length + f.index + 1 : s.length;
    if (d > p) l.push([de + p, de + m.index + m[1].length]);
    p = fin;
    while (/\s/.test(s[p] ?? '')) p++;
    INCISE.lastIndex = p;
  }
  if (p < s.length) l.push([de + p, a]); return l;
}
/** `ouvert` : une citation commencée plus haut court encore. */
export function dialogue(t: string, ouvert = false): Releve & { ouvert: boolean } {
  const r = vide(), debut = t.length - t.trimStart().length; if (debut === t.length) return { ...r, ouvert };
  if (!ouvert && /^(?:[—–]|- |-\u00a0)/.test(t.slice(debut))) {
    r.traits = voix(t, debut, t.trimEnd().length);
    r.arrets = [debut];
    r.n = 1;
    return { ...r, ouvert: false };
  }
  let p = 0; while (p <= t.length) {
    let d = p;
    if (!ouvert) { d = t.indexOf('«', p); if (d < 0) break; }
    const f = t.indexOf('»', d + 1), a = f < 0 ? t.trimEnd().length : f + 1, dans = t.slice(d, a);
    // Une citation parle si elle suit deux-points, ouvre le paragraphe, contient une phrase ou porte une incise ; un mot entre guillemets n'est pas une voix.
    const parle = ouvert || f < 0 || /:\s*$/.test(t.slice(
      0,
      d
    )) || (!t.slice(0, d).trim() && /[.!?…,]/.test(dans)) || /[.!?…,][\s\u00a0\u202f]*»$/.test(dans) || new RegExp(
      `^[,\\s]+(?:(?:me|te|se|nous|vous|lui|leur) |(?:m|t|s|l)[’'])*(?:${DIRE})(?!${LETTRES.replace('-', '')})`,
      'u'
    ).test(t.slice(a));
    if (parle && a > d) { r.traits.push(...voix(t, d, a)); r.arrets.push(d); r.n++; }
    ouvert = f < 0;
    if (f < 0) return { ...r, ouvert: true };
    p = a;
  }
  return { ...r, ouvert };
}
/** Le reste du paragraphe, blancs de bord ôtés. */
export function complement(t: string, l: Trait[]): Trait[] {
  const r: Trait[] = [];
  let p = 0;
  for (const [de, a] of [...l, [t.length, t.length] as Trait]) {
    const s = t.slice(p, de), x = p + (s.length - s.trimStart().length), y = p + s.trimEnd().length;
    if (y > x && /[\p{L}\p{N}]/u.test(t.slice(x, y))) r.push([x, y]);
    p = a;
  }
  return r;
}

// ——— Phrases ———
const FIN = /[.!?…]+[\s\u00a0\u202f]*[»”)]*/gu;
/** Phrases d'un paragraphe. Un point après une initiale ou une abréviation courante n'en finit pas. */
export function phrases(t: string): Trait[] {
  const r: Trait[] = [];
  let p = 0;
  const poser = (a: number) => {
    const s = t.slice(p, a), de = p + (s.length - s.trimStart().length), f = p + s.trimEnd().length;
    if (f > de) r.push([de, f]);
    p = a;
  };
  for (const m of t.matchAll(FIN)) {
    const a = m.index + m[0].length, suite = t.slice(a);
    if (suite && !/^\s*(?:[«“(—–]|\p{Lu}|\p{N})/u.test(suite)) continue;
    if (m[0].startsWith('.')
      && !m[0].startsWith('..')
      && /(?:^|[^\p{L}])(?:\p{Lu}|MM|Dr|Pr|Mgr|St|Ste|cf|p|chap|vol|av|apr|etc)$/u.test(t.slice(
        0,
        m.index
      )) && suite.trim())
      continue;
    poser(a);
  }
  poser(t.length); return r;
}
export const compterMots = (s: string): number => (s.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []).length;
export function longues(t: string, seuil: number): Releve {
  const l = phrases(t).filter(([de, a]) => compterMots(t.slice(de, a)) >= seuil);
  return { traits: l, arrets: l.map(x => x[0]), n: l.length };
}

// ——— Adverbes en -ment ———
const EN_MENT = /(?<!\p{L})\p{L}{2,}ment(?!\p{L})/gu, SAUF = new Set(['comment', 'autrement', 'notamment']);
/** Mots à soumettre au dictionnaire : un nom a un pluriel (« moments »), un verbe un singulier (« ils aiment, tu aimes »), un adverbe ni l'un ni l'autre. */
export const enMent = (t: string): string[] => [
  ...t.matchAll(EN_MENT)
].map(m => m[0].toLocaleLowerCase('fr')).filter(m => !SAUF.has(m));
export const temoins = (m: string): [string, string] => [m + 's', m.slice(0, -2) + 's'];
export function adverbes(t: string, oui: (m: string) => boolean): Releve {
  const l: Trait[] = [];
  for (const m of t.matchAll(EN_MENT)) {
    const b = m[0].toLocaleLowerCase('fr');
    if (!SAUF.has(b) && oui(b)) l.push([m.index, m.index + m[0].length]);
  }
  return { traits: l, arrets: l.map(x => x[0]), n: l.length };
}

// ——— Répétitions proches ———
const UN_MOT = /\p{L}+(?:-\p{L}+)*/gu;
/** Forme comparée : sans majuscule ni pluriel. */
const cleMot = (m: string) => {
  const b = m.toLocaleLowerCase('fr');
  return b.length > 4 ? b.replace(/[sx]$/, '') : b;
};
/** Mots pleins qui reviennent à moins de `ecart` mots, d'un paragraphe à l'autre compris. Les noms propres et les mots-outils n'en sont pas. */
export function repetitions(paras: string[], r: Pick<Reglages, 'ecart' | 'outils'>): Releve[] {
  interface Occ { p: number; de: number; a: number; i: number }
  const suite = new Map<string, Occ[]>(), propres = new Set<string>(), communs = new Set<string>();
  let i = 0;
  paras.forEach((t, p) => {
    for (const m of t.matchAll(UN_MOT)) {
      i++;
      const x = m[0], b = x.toLocaleLowerCase('fr'), k = cleMot(x), maj = x[0] !== b[0];
      if (maj && !/(?:^|[.!?…:«“—–])[\s\u00a0\u202f]*$/u.test(t.slice(0, m.index))) { propres.add(k); continue; }
      if (!maj) communs.add(k);
      if (x.length < 4 || r.outils.has(b) || r.outils.has(k)) continue;
      const l = suite.get(k);
      if (l) l.push({
        p,
        de: m.index,
        a: m.index + x.length,
        i
      }); else suite.set(k, [{ p, de: m.index, a: m.index + x.length, i }]);
    }
  });
  const s = paras.map(vide);
  for (const [k, l] of suite) {
    if (l.length < 2 || (propres.has(k) && !communs.has(k))) continue;
    l.forEach((o, j) => {
      if ((j && o.i - l[j - 1].i <= r.ecart) || (l[j + 1] && l[j + 1].i - o.i <= r.ecart))
        s[o.p].traits.push([o.de, o.a]);
    });
  }
  for (const x of s) {
    x.traits.sort((a, b) => a[0] - b[0]);
    x.arrets = x.traits.map(y => y[0]);
    x.n = x.traits.length;
  }
  return s;
}

/** Relevé de chaque paragraphe d'un document. */
export function relever(aspect: Aspect, paras: string[], r: Reglages): Releve[] {
  if (aspect === 'repetitions') return repetitions(paras, r);
  if (aspect === 'longues') return paras.map(t => longues(t, r.seuil));
  if (aspect === 'adverbes') return paras.map(t => adverbes(t, r.adverbe));
  let ouvert = false;
  return paras.map(t => {
    const d = dialogue(t, ouvert);
    ouvert = d.ouvert;
    if (aspect === 'dialogues') return { traits: d.traits, arrets: d.arrets, n: d.n };
    const c = complement(t, d.traits);
    return { traits: c, arrets: c.length ? [c[0][0]] : [], n: c.length ? 1 : 0 };
  });
}
/** Signes hors espaces retenus, et en tout : la part du dialogue se lit en pour cent. */
export const signes = (t: string, l?: Trait[]): number => {
  const n = (s: string) => s.replace(/[\s\ufffc]/g, '').length;
  return l ? l.reduce((x, [de, a]) => x + n(t.slice(de, a)), 0) : n(t);
};
