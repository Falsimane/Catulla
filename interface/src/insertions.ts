// Ce qui s'insère au curseur sans se trouver sur le clavier : signes, date et heure.
import { boite, h, type Entree } from './dom.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { t, type Cle } from './textes.ts';
const GROUPES: [Cle, string][] = [
  ['ca_ponctuation', '« » “ ” ‘ ’ „ … — – · • § ¶ † ‡ ′ ″ ⁂ ※'],
  ['ca_lettres', 'À Â Ä Æ Ç É È Ê Ë Î Ï Ô Ö Œ Ù Û Ü Ÿ à â ä æ ç é è ê ë î ï ô ö œ ù û ü ÿ á í ó ú ñ ã õ ß ø å š ž č ł'],
  ['ca_nombres', '½ ⅓ ¼ ¾ ⅔ ° ‰ × ÷ ± ≈ ≠ № ª º ¹ ² ³ € £ $ ¥'],
  ['ca_signes', '→ ← ↑ ↓ ↔ ✓ ✗ ♪ ♫ ♥ ★ ☆ ☀ ☾ ☞ ❦ © ® ™'],
  ['ca_grec', 'α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ ς τ υ φ χ ψ ω Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω']
];
const ESPACES: [string, Cle][] = [['\u00a0', 'ca_insecable'], ['\u202f', 'ca_fine'], ['\u2011', 'ca_trait']];
/** La boîte reste ouverte : on peut poser plusieurs signes de suite. Les derniers servis passent en tête. */
export async function caracteres(poser: (c: string) => void) {
  const bouton = (c: string, nom = '') => h('button', {
    type: 'button', class: 'bord' + (nom ? ' nomme' : ''), 'data-signe': c, title: nom || c, onclick: () => {
      poser(c);
      prefs.signes = [c, ...prefs.signes.filter(x => x !== c)].slice(0, 14);
      garderPrefs();
      derniers();
    }
  }, nom || c), nommer = (c: string) => {
    const e = ESPACES.find(x => x[0] === c);
    return bouton(c, e ? t(e[1]) : '');
  };
  const recents = h('div', { class: 'signes' }),
    rang = h('fieldset', {}, h('legend', {}, t('ca_derniers')), recents), derniers = () => {
      rang.hidden = !prefs.signes.length;
      recents.replaceChildren(...prefs.signes.map(nommer));
    };
  derniers();
  await boite(t('caracteres').replace('…', ''), [
    rang,
    h('fieldset', {}, h('legend', {}, t('ca_espaces')), h('div', {
      class: 'signes'
    }, ...ESPACES.map(([c]) => nommer(c)))),
    ...GROUPES.map(([k, l]) => h('fieldset', {}, h('legend', {}, t(k)), h('div', {
      class: 'signes'
    }, ...l.split(' ').map(c => bouton(c)))))
  ], [{ cle: 'fermer', valeur: () => null, fort: true }], 'large');
}
/** Formes d'une date, de la plus courte à la plus longue. Le premier du mois s'écrit « 1er ». */
export function dates(d = new Date()): string[] {
  const f = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('fr-FR', o).replace(/(^|\s)1(?=\s\p{L})/u, '$11er'),
    heure = `${d.getHours()}\u00a0h\u00a0${String(d.getMinutes()).padStart(2, '0')}`,
    long = f({ day: 'numeric', month: 'long', year: 'numeric' }),
    jour = f({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return [long, jour, f({ day: '2-digit', month: '2-digit', year: 'numeric' }), `${long}, ${heure}`, heure];
}
export const entreesDate = (poser: (c: string) => void): Entree[] => dates().map(x => ({
  nom: x,
  faire: () => poser(x)
}));
