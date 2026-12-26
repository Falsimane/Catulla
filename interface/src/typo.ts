// Typographie française : corrections à la frappe et nettoyage d'un texte. Aucune dépendance.
export const INSEC = '\u00a0', FINE = '\u202f';
export interface Regles {
  espaces: boolean;
  guillemets: boolean;
  apostrophes: boolean;
  dialogues: boolean;
  tirets: boolean;
  suspension: boolean
}
export const REGLES: Regles = {
  espaces: true,
  guillemets: true,
  apostrophes: true,
  dialogues: true,
  tirets: true,
  suspension: true
};
/** Remplace les `efface` caractères qui précèdent le curseur par `insere`. */
export interface Correction { efface: number; insere: string }
const FIN = /[\ufffc\p{L}\p{N}»”’"')\]…%°.!?*]$/u;
const URL_EN_COURS = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.|mailto:)\S*$|\S+@\S*$/i;

/** Guillemets restés ouverts, du plus ancien au plus récent. */
function ouverts(t: string): string[] {
  const p: string[] = [];
  for (const c of t) {
    if (c === '«' || c === '“') p.push(c); else if (c === '»' && p.at(-1) === '«' || c === '”' && p.at(-1) === '“')
      p.pop();
  }
  return p;
}
/** `t` : texte du paragraphe jusqu'au curseur, dernier caractère frappé compris. */
export function corriger(t: string, r: Regles = REGLES): Correction | null {
  const c = t.at(-1), av = t.slice(0, -1);
  if (!c) return null;
  // Heure et adresse : l'espace mise devant « : » était de trop, la suite de la frappe le révèle.
  if (r.espaces && /\d\u00a0:\d$/.test(t)) return { efface: 3, insere: ':' + c };
  if (r.espaces && /\p{L}\u00a0:\/$/u.test(t)) return { efface: 3, insere: ':/' };
  if (URL_EN_COURS.test(t)) return null;
  if (r.espaces && ':;!?'.includes(c)) {
    if (c === ':' && /(?:^|\s)(?:https?|ftp|file|mailto)$/i.test(av)) return null;
    const m = /[ \u00a0\u202f]*$/.exec(av)![0],
      base = av.slice(0, av.length - m.length), veut = c === ':' ? INSEC : FINE;
    if (!base || !FIN.test(base) || (!m && /[!?]$/.test(base)) || (/\($/.test(base)) || m === veut) return null;
    return { efface: m.length + 1, insere: veut + c };
  }
  if (r.guillemets && (c === '"' || c === '«' || c === '»' || c === '“' || c === '”')) return guillemet(av, c);
  if (r.guillemets && c === ' ') {
    // Espace frappée par habitude après « ou “ : déjà posée ou superflue.
    if (/«\u00a0 $/.test(t) || /“ $/.test(t)) return { efface: 1, insere: '' };
  }
  if (r.apostrophes && c === "'") return /\d$/.test(av) ? null : { efface: 1, insere: '’' };
  if (r.suspension && t.endsWith('...') && !t.endsWith('....')) return { efface: 3, insere: '…' };
  if (c === ' ') {
    if (r.dialogues && /^(?:-|--|–|—) $/.test(t)) return { efface: t.length, insere: '—' + INSEC };
    if (r.tirets) {
      const m = /(?:^|\s)(--|---) $/.exec(t);
      if (m) return { efface: m[1].length + 1, insere: (m[1] === '--' ? '–' : '—') + ' ' };
    }
  }
  return null;
}
function guillemet(av: string, c: string): Correction | null {
  const p = ouverts(av), m = /[ \u00a0\u202f]*$/.exec(av)![0], base = av.slice(0, av.length - m.length);
  const ouvre = c === '«' || c === '“' || (c === '"' && (!base || /[\s(\[—–«“’]$/.test(av)));
  if (ouvre) {
    if (c === '“' || (c === '"' && p.includes('«'))) return c === '“' ? null : { efface: 1, insere: '“' };
    return { efface: 1, insere: '«' + INSEC };
  }
  if (c === '”' || (c === '"' && p.at(-1) === '“'))
    return c === '”' && !m ? null : { efface: 1 + (c === '”' ? m.length : 0), insere: '”' };
  if (m === INSEC && c === '»') return null;
  return { efface: m.length + 1, insere: INSEC + '»' };
}

// Zones intouchables : adresses, courriels, heures, code entre accents graves.
const PROTEGE = /`[^`\n]*`|(?:[a-z][a-z0-9+.-]*:\/\/|www\.|mailto:)[^\s«»“”]*[^\s«»“”.,;:!?)]|\S+@\S+\.\p{L}+|\d{1,2}:\d{2}(?::\d{2})?/giu;
/** Met un paragraphe aux normes. Idempotent : on applique les règles jusqu'à un texte stable, sinon on ne touche à rien. */
export function nettoyer(texte: string, r: Regles = REGLES): string {
  let t = texte;
  for (let i = 0; i < 10; i++) { const s = passe(t, r); if (s === t) return t; t = s; }
  return texte;
}
/** Espaces en trop d'un texte importé : doublées, en tête, ou avant une virgule, un point, une fermeture. */
export const superflues = (t: string): string => t.replace(/^[ \t]+/, '').replace(/[ \t]{2,}/g, ' ').replace(
  /(?<=\S)[ \t]+(?=[,)\]]|\.(?![.\d]))/g,
  ''
);
function passe(texte: string, r: Regles): string {
  const garde: string[] = [];
  // Chaque zone protégée devient un caractère privé, impossible à confondre avec du texte.
  let t = texte.replace(/[\ue000-\uf8ff]/g, x => {
    garde.push(x);
    return String.fromCharCode(0xe000 + Math.min(garde.length - 1, 0x18ff));
  });
  if (garde.length > 0x1000) return texte;
  t = t.replace(PROTEGE, x => {
    garde.push(x);
    return garde.length > 0x18ff ? x : String.fromCharCode(0xe000 + garde.length - 1);
  });
  if (garde.length > 0x18ff) return texte;
  if (r.suspension) t = t.replace(/(?<!\.)\.{3}(?!\.)/g, '…');
  if (r.apostrophes) t = t.replace(/(?<=\p{L})'(?=[\p{L}«“"\ue000-\uf8ff])/gu, '’');
  if (r.dialogues) t = t.replace(/^[ \u00a0\u202f]*(?:--|[-–—])[ \u00a0\u202f]+(?=\S)/, '—' + INSEC);
  if (r.tirets) t = t.replace(/(?<=\s)---(?=\s)/g, '—').replace(/(?<=\s)--(?=\s)/g, '–');
  if (r.guillemets) {
    let s = '';
    for (const c of t) {
      if (c !== '"') { s += c; continue; }
      const p = ouverts(s),
        ouvre = !s
          || /[\s(\[—–«“’]$/.test(s)
          && !(p.length && /[ \u00a0\u202f]$/.test(s) && !/[«“][ \u00a0\u202f]$/.test(s) && resteFermant(
            s,
            p
          ));
      s += ouvre ? (p.includes('«') ? '“' : '«') : p.at(-1) === '“' ? '”' : '»';
    }
    t = s.replace(/«[ \u00a0\u202f]*(?=\S)/g, '«' + INSEC).replace(/(?<=\S)[ \u00a0\u202f]*»/g, INSEC + '»');
  }
  if (r.espaces)
    t = t.replace(
      /(?<=[\p{L}\p{N}»”’"')\]…%°.*\ue000-\uf8ff])[ \u00a0\u202f]*([:;!?])/gu,
      (_, c) => (c === ':' ? INSEC : FINE) + c
    ).replace(
      /(?<=[!?])[ \u00a0\u202f]+(?=[!?])/g,
      ''
    );
  return t.replace(/[\ue000-\uf8ff]/g, x => garde[x.charCodeAt(0) - 0xe000] ?? x);
}
/** Un guillemet droit précédé d'une espace ferme s'il en reste un seul d'ouvert et que du texte le sépare. */
function resteFermant(s: string, p: string[]) { return p.length > 1 && s.lastIndexOf(p.at(-1)!) < s.length - 2; }
