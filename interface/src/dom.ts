import { t, type Cle } from './textes.ts';
import { pic } from './icones.ts';
import { enTete, nomPolice } from './polices.ts';
type Att = Record<string, unknown>; export type Enfant = Node | string | null | false | undefined;
/**
 * De quoi dessiner sur une toile que l'on garde. Sans cette option, WebKit la confie à la carte graphique et l'oublie quand elle
 * quitte la page : elle revient blanche à l'écran, alors que ses points se lisent toujours.
 */
export const pinceau = (k: HTMLCanvasElement) => k.getContext('2d', { willReadFrequently: true })!;
export function h<K extends keyof HTMLElementTagNameMap>(b: K, a: Att = {}, ...e: Enfant[]): HTMLElementTagNameMap[K] {
  const x = document.createElement(b);
  for (const [k, v] of Object.entries(a)) {
    if (k.startsWith('on')) x.addEventListener(
      k.slice(2),
      v as EventListener
    ); else if (k in x
      && k !== 'style'
      && k !== 'list') (x as unknown as Att)[k] = v; else if (v !== false && v != null)
      x.setAttribute(k, String(v));
  }
  x.append(...e.filter((n): n is Node | string => n != null && n !== false)); return x;
}
/** Choix d'une police : celles des romans imprimés, puis toutes les autres. Celle qui est réglée vient avant, même absente de l'ordinateur :
 * la liste s'ouvre sur elle, donc sur les polices des romans, et non au milieu de milliers d'autres. */
export function choixPolices(valeur: string, familles: string[], vide?: string): Enfant[] {
  const { tete, reste } = enTete(familles),
    o = (p: string, nom = nomPolice(p)) => h('option', { value: p, selected: p === valeur }, nom),
    groupe = (c: Cle, l: string[]) => l.length > 0 && h('optgroup', { label: t(c) }, ...l.map(p => o(p)));
  return [
    vide != null && o('', vide), valeur !== '' && !tete.includes(valeur) && o(valeur), groupe('po_livre', tete),
    groupe('po_autres', reste.filter(p => p !== valeur))
  ];
}
/** Rend de quoi retirer l'avis avant l'heure. */
export function avis(m: string, ms = 5000, action?: { nom: string; faire: () => void }): () => void {
  let z = document.getElementById('avis');
  if (!z) document.body.append(z = h('div', { id: 'avis', role: 'status', 'aria-live': 'polite' }));
  (document.querySelector('dialog.compiler[open]') ?? document.body).append(z);
  const d = h('div', {}, h('span', {}, m));
  if (action) d.append(h('button', { onclick: () => { d.remove(); action.faire(); } }, action.nom));
  z.append(d);
  setTimeout(() => d.remove(), ms);
  return () => d.remove();
}
/** Fait défiler la zone si l'endroit visé en est sorti : il revient au tiers haut. */
export function amener(zone: HTMLElement, vise: { top: number; bottom: number }, haut = 40, bas = 60) {
  const z = zone.getBoundingClientRect();
  if (vise.top < z.top + haut || vise.bottom > z.bottom - bas) zone.scrollTop += vise.top - (z.top + z.height * .35);
}
/** Rend le clavier. Un éditeur le reprend lui-même : sinon WebKit pose le curseur en tête de texte. */
export type Rendable = HTMLElement & { rendre?: () => void };
const rendreA = (e: Rendable | null) => { if (e?.rendre) e.rendre(); else e?.focus?.(); };
/** Boîte nue : `remplir` reçoit de quoi la fermer. Échap et l'événement « fermer » renoncent. */
export function cadre<T>(
  titre: string,
  classe: string,
  remplir: (fin: (v: T | null) => void, d: HTMLDialogElement) => Node
): Promise<T | null> {
  return new Promise(ok => {
    const avant = document.activeElement as HTMLElement | null,
      d = h('dialog', { 'aria-label': titre, class: classe }), fin = (v: T | null) => {
        if (!d.isConnected) return;
        d.close();
        const z = d.querySelector('#avis');
        if (z) document.body.append(z);
        d.remove();
        rendreA(avant);
        ok(v);
      };
    d.append(remplir(fin, d));
    d.addEventListener('cancel', e => { e.preventDefault(); fin(null); });
    d.addEventListener('fermer', () => fin(null));
    document.body.append(d);
    d.showModal();
    // Ce qui ne s'annule pas ne part pas d'un simple appui sur Entrée.
    (d.querySelector<HTMLElement>(d.classList.contains('grave')
      ? '.bas .bord'
      : '[autofocus]')
      ?? d.querySelector<HTMLElement>('.dedans input')
      ?? d.querySelector<HTMLElement>('input')
      ?? d.querySelector<HTMLElement>('.fort'))?.focus();
  });
}
/** `garder` : le bouton agit sans fermer la boîte. */
export interface Action<T> { cle: Cle; valeur: () => T; fort?: boolean; garder?: boolean }
export const boite = <T>(titre: string, corps: Node[], actions: Action<T>[], classe = ''): Promise<T | null> =>
  cadre<T>(
    titre,
    classe,
    (fin, d) => h('form', {
      onsubmit: (e: Event) => {
        e.preventDefault();
        const b = d.querySelector<HTMLButtonElement>('button.fort'), a = actions.find(x => x.fort);
        if (a && !b?.disabled) { const v = a.valeur(); if (!a.garder) fin(v); }
      }
    }, h('h2', {}, titre), h('div', { class: 'dedans' }, ...corps),
      h('div', { class: 'bas' }, ...actions.map(a => h('button', {
        type: a.fort ? 'submit' : 'button', class: a.fort ? 'fort' : 'bord', 'data-cle': a.cle, onclick: (e: Event) => {
          if (!a.fort) {
            e.preventDefault();
            fin(a.valeur());
          }
        }
      }, t(a.cle)))))
  );
/** Boîte sans bouton pendant un travail long. Rend de quoi la fermer. */
export function attendreBoite(m: string): () => void {
  let fin = () => { };
  void cadre<null>(m, 'question attente', (f, d) => {
    fin = () => f(null);
    d.addEventListener('cancel', e => { e.preventDefault(); e.stopImmediatePropagation(); });
    return h('div', {
      class: 'dedans',
      role: 'status',
      'aria-busy': 'true'
    }, h('p', {}, m), h('span', { class: 'jauge sansfin' }, h('i')));
  });
  return () => fin();
}
export const confirmer = async (m: string, cle: Cle = 'valider') => (await boite('Catulla', [
  h('p', {}, m)
], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle, valeur: () => true, fort: true }], 'question')) === true;
export async function demander(titre: string, valeur = ''): Promise<string | null> {
  const i = h('input', { type: 'text', value: valeur, style: 'width:100%' });
  setTimeout(() => i.select());
  return boite<string | null>(titre, [
    i
  ], [{ cle: 'annuler_dialogue', valeur: () => null }, { cle: 'valider', valeur: () => i.value.trim(), fort: true }]);
}
export const champ = (c: Cle | string, e: Node, brut = false) => h('label', {
  class: 'champ'
}, h('span', {}, brut ? c : t(c as Cle)), e);
/** Case à cocher dessinée en interrupteur. */
export const inter = (a: Att) => h('input', { type: 'checkbox', role: 'switch', class: 'inter', ...a });
/** Barre d'avancement ; `ton` : couleur propre à la séance ou au dépassement. */
export const jauge = (part: number, ton = '', titre = '') => h('span', {
  class: 'jauge ' + ton,
  title: titre
}, h('i', { style: `width:${Math.max(0, Math.min(100, part * 100))}%` }));
/** Panneau posé près d'un bouton : Échap, un clic ailleurs ou une seconde pression le ferment. Rend de quoi le fermer. */
let posee: { ancre: HTMLElement; fin: (rendre?: boolean) => void } | null = null;
export function volante(
  ancre: HTMLElement,
  titre: string,
  classe: string,
  corps: Enfant[]
): (rendre?: boolean) => void {
  const deja = posee?.ancre === ancre;
  posee?.fin(false);
  if (deja) return () => { };
  const avant = document.activeElement as HTMLElement | null,
    d = h('div', { class: 'volante ' + classe, role: 'dialog', 'aria-label': titre }, ...corps);
  const fin = (rendre = true) => {
    if (!d.isConnected) return;
    removeEventListener('pointerdown', dehors, true);
    removeEventListener('resize', partir);
    d.remove();
    posee = null;
    ancre.setAttribute('aria-expanded', 'false');
    if (rendre) rendreA(avant);
  }, partir = () => fin(false), dehors = (e: Event) => {
    const x = e.target as globalThis.Node;
    if (!d.contains(x) && !ancre.contains(x) && !(x as Element).closest?.('.menu,dialog')) fin(false);
  };
  d.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      fin();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if ((e.target as Element).matches('input[type=range],select,input[type=text],input[type=search]')) return;
      const l = [...d.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select')],
        i = l.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus();
    }
  });
  document.body.append(d);
  const r = ancre.getBoundingClientRect(),
    q = d.getBoundingClientRect(), dessous = r.bottom + 6 + q.height <= innerHeight - 4;
  d.style.left = Math.max(
    6,
    Math.min(r.left + q.width > innerWidth - 6 ? r.right - q.width : r.left, innerWidth - q.width - 6)
  ) + 'px';
  d.style.top = Math.max(6, dessous ? r.bottom + 6 : r.top - q.height - 6) + 'px';
  ancre.setAttribute('aria-expanded', 'true');
  posee = { ancre, fin };
  addEventListener('pointerdown', dehors, true);
  addEventListener('resize', partir);
  (d.querySelector<HTMLElement>('[autofocus],button:not(:disabled),input:not(:disabled),select'))?.focus({
    preventScroll: true
  });
  return fin;
}
export interface Entree {
  nom: string;
  /** Sous le nom, en petit : où la commande se range. */
  ou?: string;
  touche?: string;
  faire: () => void;
  off?: boolean;
  coche?: boolean;
  couleur?: string;
  dessin?: Node;
  sous?: () => (Entree | '-')[]
}
/** Appuyer sur le bouton d'un menu ouvert le ferme : le clic qui suit ne doit pas le rouvrir. Un autre bouton ouvre le sien. */
let referme: Element | null = null;
const boutonDuClic = () => window.event?.type === 'click' ? (window.event.target as Element).closest('button') : null;
type Menu = HTMLElement & { fin?: () => void }; type Item = HTMLButtonElement & { ouvrir?: (foyer: boolean) => void };
/** `chercher` pose un champ en tête du menu ; `voisin` passe au menu d'à côté, dans la barre de menus. */
interface Plus { chercher?: (q: string) => Entree[]; voisin?: (sens: number) => void }
/** Menu déroulant ou contextuel. Une entrée avec `sous` ouvre un second menu à côté : survol, clic, Entrée ou flèche droite. */
export function menu(
  x: number,
  y: number,
  l: (Entree | '-')[],
  ferme?: () => void,
  bouton: Element | null = boutonDuClic(),
  plus: Plus = {}
) {
  if (bouton && bouton === referme) { referme = null; return false; }
  referme = null;
  document.querySelector<Menu>('.menu')?.fin?.();
  const avant = document.activeElement as HTMLElement | null, piles: { m: Menu; de?: Item }[] = [];
  let attente = 0;
  const couper = (n: number) => {
    clearTimeout(attente);
    for (const p of piles.splice(n)) { p.m.remove(); p.de?.setAttribute('aria-expanded', 'false'); }
  }, fin = (rendre = true) => {
    couper(0);
    removeEventListener('pointerdown', dehors, true);
    ferme?.();
    if (rendre) rendreA(avant);
  }, dehors = (e: Event) => {
    if (piles.some(p => p.m.contains(e.target as Node))) return;
    fin(false);
    referme = bouton?.contains(e.target as Node) ? bouton : null;
    // Un appui relâché ailleurs ne donne aucun clic : ne rien retenir pour le suivant.
    if (referme) addEventListener('pointerup', () => setTimeout(() => { referme = null; }), { once: true });
  };
  const poser = (l: (Entree | '-')[], place: (r: DOMRect) => [number, number], foyer: boolean, de?: Item) => {
    const rang = piles.length,
      m = h('div', { class: 'menu', role: 'menu' }) as Menu;
    m.fin = () => fin();
    piles.push({ m, de });
    const dessiner = (l: (Entree | '-')[]) => {
      const coches = l.some(e => e !== '-' && e.coche !== undefined);
      return l.map(e => {
        if (e === '-') return h('hr');
        const b = h('button', {
          role: e.coche === undefined ? 'menuitem' : 'menuitemcheckbox',
          'aria-checked': e.coche ?? null,
          'aria-haspopup': e.sous ? 'true' : null,
          disabled: !!e.off,
          onclick: () => { if (b.ouvrir) b.ouvrir(true); else { fin(); e.faire(); } },
          onpointerenter: () => {
            clearTimeout(attente);
            attente = window.setTimeout(() => { if (b.ouvrir) b.ouvrir(false); else couper(rang + 1); }, 110);
          }
        }, coches && h('i', {}, e.coche ? '✓' : ''), e.dessin, e.couleur != null && h('i', {
          class: 'puce',
          style: `background:${e.couleur || 'transparent'}`
        }), h('span', {}, e.nom, e.ou ? h('small', {}, e.ou) : null), e.sous ? h('i', {
          class: 'fleche'
        }) : h('kbd', {}, e.touche ?? '')) as Item;
        if (e.sous) {
          const s = e.sous;
          b.setAttribute('aria-expanded', 'false');
          b.ouvrir = foyer => {
            if (piles[rang + 1]?.de === b) { clearTimeout(attente); if (foyer) premier(piles[rang + 1].m); return; }
            couper(rang + 1);
            b.setAttribute('aria-expanded', 'true');
            const r = b.getBoundingClientRect(), c = m.getBoundingClientRect();
            poser(s(), q => [
              c.right + q.width + 6 > innerWidth ? Math.max(4, c.left - q.width - 3) : c.right + 3,
              r.top - 7
            ], foyer, b);
          };
        }
        return b;
      });
    };
    const z = h('div', {}, ...dessiner(l)), champ = !rang && plus.chercher ? h('input', {
      type: 'text', placeholder: t('chercher_commande'), 'aria-label': t('chercher_commande'), autocomplete: 'off',
      oninput: () => trouver()
    }) : null, trouver = () => {
      const q = champ!.value.trim();
      couper(1);
      m.classList.toggle('cherche', !!q);
      const r = q ? plus.chercher!(q) : l;
      z.replaceChildren(...(r.length ? dessiner(r) : [h('p', { class: 'note' }, t('pl_rien'))]));
      if (q) z.querySelector('button:not(:disabled)')?.classList.add('vise');
      z.scrollTop = 0;
    };
    m.append(...(champ ? [h('label', { class: 'quoi' }, pic('chercher', 16), champ)] : []), z);
    m.addEventListener('keydown', e => {
      if (champ && e.target === champ) {
        e.stopPropagation();
        if (e.isComposing) return;
        const b = [...z.querySelectorAll<HTMLElement>('button:not(:disabled)')], q = !!champ.value.trim();
        if (e.key === 'Escape') { if (champ.value) { champ.value = ''; trouver(); } else fin(); }
        // Le premier trouvé est déjà visé : la flèche mène au suivant.
        else if (e.key === 'ArrowDown') (q ? b[1] ?? b[0] : b[0])?.focus();
        else if (e.key === 'ArrowUp') b.at(-1)?.focus();
        else if (e.key === 'Enter') { if (q) b[0]?.click(); }
        else return;
        e.preventDefault();
        return;
      }
      const b = [...m.querySelectorAll<Item>('button:not(:disabled)')],
        i = b.indexOf(document.activeElement as Item), va = (n: number) => {
          couper(rang + 1);
          b[(n + b.length) % b.length]?.focus();
        };
      e.stopPropagation();
      clearTimeout(attente);
      if (e.key === 'Escape' || (e.key === 'ArrowLeft' && rang)) {
        if (rang) {
          couper(rang);
          de!.focus();
        } else fin();
      } else if (e.key === 'ArrowUp' && champ && i <= 0) { couper(1); champ.focus(); }
      else if (plus.voisin
        && (e.key === 'ArrowLeft' || (e.key === 'ArrowRight' && !b[i]?.ouvrir))) plus.voisin(e.key === 'ArrowLeft'
          ? -1
          : 1);
      else if (champ && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        champ.focus();
        champ.value += e.key;
        trouver();
      } else if (e.key === 'ArrowDown') va(i + 1); else if (e.key === 'ArrowUp') va(i < 0
        ? b.length - 1
        : i - 1); else if (e.key === 'Home') va(
          0
        ); else if (e.key === 'End') va(b.length - 1); else if (e.key === 'ArrowRight'
          && b[i]?.ouvrir) b[i].ouvrir!(true); else if (e.key.length === 1 && !e.ctrlKey && e.key !== ' ') {
            const k = e.key.toLowerCase(),
              s = [
                ...b.slice(i + 1),
                ...b.slice(0, i + 1)
              ].find(z => z.querySelector('span')!.textContent!.toLowerCase().startsWith(k));
            s?.focus();
          } else if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
    });
    // Une boîte ouverte couvre toute la page : un menu y entre, sinon il resterait dessous.
    (document.querySelector('dialog[open]') ?? document.body).append(m);
    const r = m.getBoundingClientRect(), [px, py] = place(r);
    m.style.left = Math.max(4, Math.min(px, innerWidth - r.width - 4)) + 'px';
    m.style.top = Math.max(4, Math.min(py, innerHeight - r.height - 4)) + 'px';
    if (foyer) premier(m);
  }, premier = (m: Menu) => m.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
  poser(l, () => [x, y], true);
  addEventListener('pointerdown', dehors, true);
  return true;
}
