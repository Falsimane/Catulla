// L'aperçu de la compilation : le vrai livre, que l'on feuillette, et où chaque élément se laisse désigner d'un clic.
// Le noyau rend un extrait à la fois (`Vue`) ; ici, on le range en écrans : deux pages côte à côte, un téléphone, ou un texte qui défile.
import { h, pinceau } from './dom.ts';
import { pic } from './icones.ts';
import { adresse } from './images.ts';
import { groupe } from './manettes.ts';
import type { Apercu, Format, Pages, Sortie } from './compilation.ts';
import { t } from './textes.ts';

type Lecteur = typeof import('./pdf.ts');
type Pdf = Awaited<ReturnType<Lecteur['lire']>>;
interface Boite { x: number; y: number; l: number; h: number }
/** Ce que désigne un clic : l'élément, et le rang de sa mise en page dans la présentation. */
export interface Prise { e: string; m: string }
interface Endroit extends Prise, Boite { cle: string }
export interface Hote {
  /** Un autre morceau du livre est demandé. */
  redemander(): void;
  choisir(p: Prise): void;
  nom(p: Prise): string;
  /** Les marges à tracer sur les pages, quand on les règle. */
  marges(): Format['page'] | null;
  /** Faut-il montrer où tombent les lignes ? */
  lignes(): boolean;
  /** On vient de changer d'endroit. */
  tourner(): void
}
/** Où l'on veut arriver une fois l'extrait venu. */
interface But {
  page?: number;
  bout?: boolean;
  ecran?: number;
  doc?: string;
  /** Où l'on en est dans ce document, de 0 à 1 : un réglage qui change le nombre de pages garde l'endroit du texte. */
  part?: number;
}
/** Une adresse posée par le noyau dans une page : l'élément, et les documents qui commencent là. */
interface Adresse extends Prise { cle: string; docs: string[]; r: number[] }
const GOUT = 18,
  /** Interligne simple, en corps : le même que dans le noyau (`aspect.rs`). */
  SIMPLE = 1.15;
/** Ce qui se désigne mais ne s'entoure pas : tout le texte y passerait. */
const MUETS = new Set(['corps']);

export function feuilleter(H: Hote) {
  const zone = h('div', { class: 'vue', tabIndex: 0, 'aria-label': t('co_apercu') }),
    racine = zone.attachShadow({ mode: 'open' }),
    ou = h('span', { class: 'ou', 'aria-live': 'polite' }),
    recule = h('button', {
      type: 'button', class: 'rond', 'data-cle': 'co_recule', 'aria-label': t('co_recule'), title: t('co_recule'),
      onclick: () => tourner(-1)
    }, pic('gauche', 17)),
    avance = h('button', {
      type: 'button', class: 'rond', 'data-cle': 'co_avance', 'aria-label': t('co_avance'), title: t('co_avance'),
      onclick: () => tourner(1)
    }, pic('droite', 17)),
    ecranDe = h('span', { class: 'appareil' }), aide = h('span', { class: 'aide' }, t('co_cliquez')),
    pied = h('div', { class: 'pied' }, aide, h('span', { class: 'nav' }, recule, ou, avance), ecranDe);
  let a: Apercu | null = null,
    sortie: Sortie = 'epub', f: Format | null = null, pages: Pages | null = null, couverture = '',
    ici = 0,
    ecran = 0,
    but: But = {}, appareil: 'liseuse' | 'telephone' = 'liseuse', jeton = 0, tour = 0,
    // Le document demandé tant qu'on n'y est pas, et si un livre imprimé est en train d'arriver : c'est lui qui y mènera.
    enAttente = '', arrive = false, pdf: Pdf | null = null,
    feuilles: number[][] = [],
    plateau: HTMLElement | null = null,
    cadres = h('div', { class: 'cadres' }),
    marque: Prise | null = null, cherche: Prise | null = null, aRetrouver: Prise | null = null, enPose = 0,
    prises: Endroit[] = [], demande = '';
  const adresses = new Map<number, Promise<Adresse[]>>(), reperes = new Map<string, number>();
  const pagine = () => sortie === 'epub',
    peintes = new Map<number, { k: HTMLCanvasElement; prises: Endroit[] }>(),
    // La couverture passe avant la première partie, les notes de fin après la dernière.
    premier = () => couverture ? -1 : 0,
    dernier = () => !a ? 0 : a.fin === a.parties.length && a.genre === 'html'
      ? a.debut + racine.querySelectorAll('article:not(.couv)').length - 1
      : a.parties.length - 1;

  // ——— Tailles ———
  function tailles(ratio: number, max: number, deux: boolean) {
    const H = Math.max(200, zone.clientHeight - 36), L = Math.max(180, zone.clientWidth - 36);
    let ht = Math.min(H, max), l = ht * ratio;
    const double = deux && L >= 2 * Math.min(l, 250) + GOUT;
    l = Math.min(l, double ? (L - GOUT) / 2 : L);
    ht = l / ratio;
    return { l: Math.floor(l), h: Math.floor(ht), deux: double };
  }

  // ——— Ce qui se désigne ———
  function boites(e: Element): Boite[] {
    const z = plateau!.getBoundingClientRect(), r = document.createRange();
    // L'image seule : sa légende, posée dessous, se règle avec elle.
    const image = e.matches('figure') && e.querySelector('img');
    if (image) e = image;
    r.selectNodeContents(e);
    let l = [...r.getClientRects()].filter(x => x.width > 0 && x.height > 0);
    if (!l.length || !e.textContent?.trim() || e.matches('img') || e.querySelector('svg,img'))
      l = [e.getBoundingClientRect()];
    // Un paragraphe coupé entre deux pages fait deux cadres.
    const par: DOMRect[][] = [];
    for (const x of l) {
      const g = par.find(q => Math.abs(q[0].left - x.left) < z.width * .45);
      if (g) g.push(x); else par.push([x]);
    }
    return par.map(q => {
      const g = Math.min(...q.map(x => x.left)), haut = Math.min(...q.map(x => x.top));
      return {
        x: g - z.left, y: haut - z.top, l: Math.max(...q.map(x => x.right)) - g,
        h: Math.max(...q.map(x => x.bottom)) - haut
      };
    }).filter(b => b.x > -4 && b.x + b.l < z.width + 4 && b.y > -4 && b.y < Math.max(z.height, plateau!.scrollHeight));
  }
  const prise = (e: Element): Prise => ({
    e: (e as HTMLElement).dataset.e!, m: (e as HTMLElement).dataset.m ?? ''
  });
  function trouver(p: Prise): Boite[] {
    if (!plateau) return [];
    if (a?.genre === 'pages') return prises.filter(x => x.e === p.e && (!p.m || x.m === p.m));
    const l = racine.querySelectorAll(`article:not([hidden]) [data-e="${CSS.escape(p.e)}"]${p.m
      ? `[data-m="${CSS.escape(p.m)}"]`
      : ''}`);
    return [...l].flatMap(boites);
  }
  function sous(ev: MouseEvent): { p: Prise; cle: string; b: Boite[] } | null {
    if (!plateau) return null;
    if (a?.genre !== 'pages') {
      const e = (ev.composedPath()[0] as Element)?.closest?.('[data-e]');
      return e ? { p: prise(e), cle: '', b: MUETS.has(prise(e).e) ? [] : boites(e) } : null;
    }
    const z = plateau.getBoundingClientRect(), x = ev.clientX - z.left, y = ev.clientY - z.top,
      l = prises.filter(q => x >= q.x - 3 && x <= q.x + q.l + 3 && y >= q.y - 3 && y <= q.y + q.h + 3)
        .sort((q, r) => q.l * q.h - r.l * r.h), q = l[0];
    return q ? { p: q, cle: q.cle, b: MUETS.has(q.e) ? [] : prises.filter(r => r.cle === q.cle) } : null;
  }
  const cadre = (b: Boite, classe: string, ...e: Node[]) => h('div', {
    class: classe,
    style: `left:${b.x - 5}px;top:${b.y - 4}px;width:${b.l + 10}px;height:${b.h + 8}px`
  }, ...e);
  /** La place libre à gauche d'un cadre, dans sa page : l'étiquette ne mord pas sur la page voisine. */
  const dedans = (b: Boite) => {
    const l = a?.genre === 'pages' ? taille.l + (f?.page.visAVis ? 2 : GOUT) : Number(plateau?.dataset.pas) || Infinity;
    return b.x % l;
  };
  /** Entoure ce qui se règle à droite, et trace les marges quand on les règle. */
  function marquer() {
    cadres.replaceChildren(...marges(), ...lignes());
    if (!marque || MUETS.has(marque.e)) return;
    trouver(marque).forEach((b, i) => {
      const e = i ? [] : [
        h('span', { class: dedans(b) > H.nom(marque!).length * 7.5 + 30 ? 'nom' : 'nom dessus' }, H.nom(marque!))
      ];
      cadres.append(cadre(b, 'choisi', ...e));
    });
  }
  function marges(): Node[] {
    const p = a?.genre === 'pages' && H.marges();
    if (!p || !plateau) return [];
    const mm = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + '\u00a0mm';
    return [...plateau.querySelectorAll<HTMLElement>('[data-page]')].flatMap((k, i) => {
      const n = Number(k.dataset.page),
        e = k.offsetWidth / p.largeur, x = k.offsetLeft, y = k.offsetTop, l = k.offsetWidth,
        ht = k.offsetHeight, gauche = p.visAVis && n % 2 === 0, g = (gauche ? p.exterieur : p.interieur) * e,
        d = (gauche ? p.interieur : p.exterieur) * e, trait = (s: string) => h('i', { class: 'marge', style: s }),
        cote = (v: number, s: string) => h('b', { style: s }, mm(v));
      return [
        trait(`left:${x}px;width:${l}px;top:${y
          + p.haut * e}px`), trait(`left:${x}px;width:${l}px;top:${y + ht - p.bas * e}px`),
        trait(`left:${x + g}px;height:${ht}px;top:${y}px`), trait(`left:${x + l - d}px;height:${ht}px;top:${y}px`),
        ...(i ? [] : [
          cote(p.haut, `left:${x + l / 2}px;top:${y + p.haut * e / 2}px`),
          cote(p.bas, `left:${x + l / 2}px;top:${y + ht - p.bas * e / 2}px`),
          cote(gauche ? p.exterieur : p.interieur, `left:${x + g / 2}px;top:${y + ht * .45}px`),
          cote(gauche ? p.interieur : p.exterieur, `left:${x + l - d / 2}px;top:${y + ht * .55}px`)
        ])
      ];
    });
  }
  /** Les lignes communes à toutes les pages. À l'écran seulement : le noyau les compte (`Grille`, pdf.rs), rien ne s'imprime. */
  function lignes(): Node[] {
    if (a?.genre !== 'pages' || !f || !plateau || !H.lignes()) return [];
    const { page: p, texte: x } = f, mm = 25.4 / 72, pas = x.corps * x.interligne * SIMPLE * mm;
    return [...plateau.querySelectorAll<HTMLElement>('[data-page]')].flatMap(k => {
      const e = k.offsetWidth / p.largeur, l: Node[] = [];
      for (let y = p.haut + x.corps * mm * .82; y < p.hauteur - p.bas; y += pas)
        l.push(h('i', { class: 'portee', style: `left:${k.offsetLeft}px;width:${k.offsetWidth}px;top:${y * e}px` }));
      return l;
    });
  }
  let survole = '';
  racine.addEventListener('mousemove', ev => {
    const s = sous(ev as MouseEvent), k = s ? `${s.p.e}/${s.p.m}/${s.cle}/${s.b.map(b => Math.round(b.y)).join()}` : '';
    zone.classList.toggle('prend', !!s || a?.genre === 'pages');
    if (k === survole) return;
    survole = k;
    cadres.querySelectorAll('.survol').forEach(x => x.remove());
    for (const b of s?.b ?? []) cadres.append(cadre(b, 'survol'));
  });
  zone.addEventListener('mouseleave', () => {
    survole = '';
    cadres.querySelectorAll('.survol').forEach(x => x.remove());
  });
  racine.addEventListener('click', ev => {
    ev.preventDefault();
    const s = sous(ev as MouseEvent);
    if (s) H.choisir(s.p); else if (a?.genre === 'pages' && (ev.target as Element).closest('[data-page]')) H.choisir({
      e: 'page', m: ''
    });
  });

  // ——— Feuilleter ———
  const partieDe = (page: number) => pages ? Math.max(0, pages.debuts.findLastIndex(d => d <= page)) : a?.debut ?? 0,
    // Numéro, dans le livre entier, de la page `p` de l'extrait ; zéro s'il n'est pas connu.
    vraie = (p: number) => !a || !p ? 0 : a.debut === 0 ? p : pages && pages.debuts.length === a.parties.length
      ? pages.debuts[a.debut] + p - 1 - a.blanches
      : 0,
    article = () => racine.querySelector<HTMLElement>('article:not([hidden])');
  function colonnes(): number {
    const x = article(), g = Number(plateau?.dataset.pas);
    return x && g ? Math.max(1, Math.round((x.scrollWidth + Number(plateau!.dataset.gout)) / g)) : 1;
  }
  const ecrans = () => pagine() ? Math.ceil(colonnes() / Number(plateau?.dataset.par || 1)) : 1;
  function situer() {
    if (!a) return;
    const n = a.parties.length, un = (i: number) => i < 0 ? t('co_couverture') : i >= n ? t('co_notes_fin')
      : a!.parties[i].titre || t(i === 0 ? 'co_debut' : 'co_sans_titre');
    let s = un(ici);
    if (a.genre === 'pages') {
      const l = (feuilles[ecran] ?? []).filter(Boolean).map(vraie), total = pages?.total;
      if (l.length && l.every(Boolean))
        s = (l.length > 1 ? t('co_pages', { a: l[0], b: l[1] }) : t('co_page', { a: l[0] }))
          + (total ? ' ' + t('co_sur', { n: total }) : '');
    }
    ou.textContent = s;
    ou.title = s;
    recule.disabled = a.genre === 'pages' ? !ecran && !a.debut : ici <= premier() && !ecran;
    avance.disabled = a.genre === 'pages'
      ? ecran >= feuilles.length - 1 && a.fin >= n
      : ici >= dernier() && ecran >= ecrans() - 1;
    H.tourner();
  }
  function tourner(s: 1 | -1) {
    if (!a || a.genre === 'vide') return;
    demande = enAttente = '';
    if (a.genre === 'pages') {
      const k = ecran + s;
      if (k >= 0 && k < feuilles.length) {
        ecran = k;
        // Le livre qui arrive s'ouvrira là où l'on vient d'aller.
        if (arrive) but = tenir();
        void poserPages();
        return;
      }
      if (s > 0 && a.fin < a.parties.length) demander(a.fin, {});
      else if (s < 0 && a.debut > 0) {
        const p = vraie(a.blanches + 1) - 1;
        demander(p > 0 ? partieDe(p) : a.debut - 1, { page: p > 0 ? p : undefined });
      }
      return;
    }
    if (pagine() && ecran + s >= 0 && ecran + s < ecrans()) { ecran += s; decaler(); return; }
    const k = ici + s;
    if (k >= premier() && k <= dernier()) montrer(k, { bout: s < 0 });
  }
  function demander(i: number, b: But) { ici = i; but = b; H.redemander(); }
  function tenir(): But {
    const doc = a?.genre === 'pages' ? document_() : '', p = (feuilles[ecran] ?? []).filter(Boolean);
    if (!doc || !p.length || !reperes.has(doc)) return { ecran };
    const [de, a_] = etendue(doc);
    return p.at(-1)! < de ? { ecran } : { doc, part: a_ > de ? Math.max(0, Math.min(1, (p[0] - de) / (a_ - de))) : 0 };
  }
  /** Va à une partie du livre, déjà là ou non. */
  function montrer(i: number, b: But = {}) {
    if (!a) return;
    if (a.genre === 'pages') {
      const p = pages?.debuts[i];
      if (p && i >= a.debut && i < a.fin) {
        const k = feuilles.findIndex(l => l.some(x => vraie(x) === p));
        if (k >= 0) { ici = i; ecran = k; void poserPages(); return; }
      }
      demander(i, b);
    } else if (a.genre === 'html' && (i < 0 || i >= a.debut && i < Math.max(a.fin, dernier() + 1))) {
      ici = i;
      racine.querySelectorAll<HTMLElement>('article').forEach(x => { x.hidden = Number(x.dataset.rang) !== i; });
      ecran = b.bout ? ecrans() - 1 : b.ecran ?? 0;
      if (plateau) plateau.scrollTop = 0;
      decaler();
    } else if (a.genre === 'texte' && i >= a.debut && i < a.fin) {
      ici = i;
      versJalon(b.doc ?? (i > a.debut ? a.parties[i].docs[0] : ''));
    } else demander(i, b);
  }
  /** Écran, ou hauteur, où commence un document de la partie montrée. */
  function debutDe(e: Element): number {
    const x = e.getClientRects()[0] ?? e.getBoundingClientRect(), z = plateau!.getBoundingClientRect();
    return pagine()
      ? ecran + Math.floor((x.left - z.left + 2) / (Number(plateau!.dataset.pas) * Number(plateau!.dataset.par)))
      : x.top - z.top;
  }
  function placer(doc: string) {
    const e = article()?.querySelector(`[data-d~="${CSS.escape(doc)}"]`);
    if (!e || !plateau) return;
    if (pagine()) { ecran = debutDe(e); decaler(); } else plateau.parentElement!.scrollTop = debutDe(e) - 30;
  }
  /** Le document sous les yeux : celui que l'on a demandé, sinon le premier qui commence ici, sinon celui qui continue. */
  function document_(): string {
    if (!a) return '';
    let l: { id: string; ici: number }[] = [], haut = ecran, bas = ecran;
    if (a.genre === 'pages') {
      const p = (feuilles[ecran] ?? []).filter(Boolean);
      l = [...reperes].map(([id, n]) => ({ id, ici: n }));
      [haut, bas] = [p[0] ?? 0, p.at(-1) ?? 0];
    } else if (a.genre === 'html' && plateau) {
      l = [
        ...article()?.querySelectorAll<HTMLElement>('[data-d]') ?? []
      ].flatMap(e => e.dataset.d!.split(' ').map(id => ({
        id, ici: debutDe(e)
      })));
      if (!pagine())
        [haut, bas] = [plateau.parentElement!.scrollTop, plateau.parentElement!.scrollTop + zone.clientHeight * .7];
    }
    else if (a.genre === 'texte') {
      l = jalons().map(e => ({ id: e.dataset.d!, ici: auDessus(e) }));
      [haut, bas] = [zone.scrollTop, zone.scrollTop + zone.clientHeight * .7];
    }
    const la = l.filter(x => x.ici >= haut && x.ici <= bas);
    return (la.find(x => x.id === demande) ?? la[0] ?? l.filter(x => x.ici < haut).at(-1))?.id
      ?? a.parties[ici]?.docs[0]
      ?? '';
  }
  function decaler() {
    ecran = Math.min(ecran, ecrans() - 1);
    const x = article();
    if (x && pagine())
      x.style.transform = ecran
        ? `translateX(${-ecran * Number(plateau!.dataset.pas) * Number(plateau!.dataset.par)}px)`
        : '';
    plateau?.classList.toggle('seule', !!x?.classList.contains('couv'));
    marquer();
    situer();
  }
  zone.addEventListener('keydown', e => {
    const s = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
    if (!s || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    tourner(s);
  });
  let elan = 0, repos = 0;
  zone.addEventListener('wheel', e => {
    if (!pagine() && a?.genre !== 'pages') return;
    e.preventDefault();
    if (Date.now() < repos) return;
    elan += e.deltaY || e.deltaX;
    if (Math.abs(elan) < 60) return;
    tourner(elan > 0 ? 1 : -1);
    elan = 0;
    repos = Date.now() + 260;
  }, { passive: false });

  // ——— Dessiner ———
  const COMMUN = `:host{display:grid;place-items:center;overflow:hidden}
.plateau{position:relative;margin:auto}
.feuille{position:absolute;top:0;background:#fff;box-shadow:0 6px 22px rgba(0,0,0,.18)}
.cadres{position:absolute;inset:0;pointer-events:none;z-index:2}
.cadres div{position:absolute;border-radius:3px}
.choisi{outline:2px solid #1f5e4e}
.survol{outline:1.5px solid #1f5e4e;opacity:.55}
.nom,.cadres b{background:#1f5e4e;color:#fff;font:600 12px/1.4 "Hanken Grotesk","Noto Sans",system-ui,sans-serif;white-space:nowrap}
.nom{position:absolute;right:calc(100% + 9px);top:50%;transform:translateY(-50%);padding:3px 9px;border-radius:6px}
.nom.dessus{right:auto;left:0;top:auto;bottom:calc(100% + 6px);transform:none}
.cadres b{position:absolute;padding:2px 7px;border-radius:5px;transform:translate(-50%,-50%)}
.marge{position:absolute;border:0 dashed #1f5e4e;opacity:.7}
.portee{position:absolute;border-top:1px solid #1f5e4e;opacity:.33}
.marge[style*=width]{border-top-width:1px}.marge[style*=height]{border-left-width:1px}
:host(.prend){cursor:pointer}`;
  // Sans police dans le livre, une liseuse met la sienne, à empattements.
  const LISEUSE = '.livre{font-family:Literata,"Noto Serif",Georgia,serif}\n';
  function poserHtml() {
    if (!a) return;
    const tel = pagine() && appareil === 'telephone', style = h('style', {}), livre = h('div', { class: 'livre' });
    livre.innerHTML = a.texte;
    [...livre.querySelectorAll<HTMLElement>(':scope>article')].forEach((x, i) => {
      x.dataset.rang = String(a!.debut + i);
    });
    // Le noyau donne leurs dimensions : la page ne bouge pas quand elles arrivent.
    for (const x of livre.querySelectorAll<HTMLImageElement>('img[data-image]'))
      adresse(x.dataset.image!, x.dataset.ext!).then(u => { x.src = u; }, () => { });
    if (couverture)
      livre.prepend(h('article', {
        class: 'couv',
        'data-rang': '-1'
      }, h('img', { src: couverture, alt: '', 'data-e': 'couverture' })));
    if (pagine()) {
      const { l, h: ht, deux } = tailles(tel ? .52 : .654, tel ? 620 : 660, !tel),
        px = Math.round(l * (tel ? .075 : .115)),
        py = Math.round(ht * (tel ? .05 : .082)), cl = l - 2 * px, ch = ht - 2 * py, pas = l + GOUT;
      plateau = h('div', {
        class: 'plateau', 'data-pas': String(pas), 'data-gout': String(pas - cl), 'data-par': deux ? '2' : '1',
        style: `width:${deux ? 2 * l + GOUT : l}px;height:${ht}px`
      }, ...[0, ...(deux ? [pas] : [])].map(x => h('div', {
        class: 'feuille', style: `left:${x}px;width:${l}px;height:${ht}px;border-radius:${tel ? 22 : 6}px`
      })), h('div', { class: 'fenetre' }, livre), cadres);
      style.textContent = `${COMMUN}
.fenetre{position:absolute;inset:0;overflow:hidden;contain:strict}
.livre{margin:0!important;padding:0!important;max-width:none!important;font-size:${(tel
          ? l * .054
          : ht * .0236).toFixed(2)}px;color:#161616;background:none!important}
article{position:absolute;left:${px}px;top:${py}px;width:${cl}px;height:${ch}px;column-width:${cl}px;column-gap:${pas - cl}px;column-fill:auto;overflow-wrap:break-word}
article[hidden]{display:none}
article img{max-width:100%;max-height:${ch}px}
article.couv{left:0;top:0;width:${l}px;height:${ht}px;columns:auto}
article.couv img{width:100%;height:100%;max-height:none;object-fit:contain;background:#fff;display:block}
.plateau.seule .feuille+.feuille{display:none}
.plateau.seule .fenetre,.plateau.seule .feuille{transform:translateX(${deux ? (l + GOUT) / 2 : 0}px)}
.plateau.seule .cadres{display:none}
a{color:inherit;text-decoration:inherit}`;
    } else {
      const l = Math.min(700, zone.clientWidth - 36);
      plateau = h('div', { class: 'plateau defile' }, h('div', { class: 'feuillet' }, livre, cadres));
      style.textContent = `${COMMUN}
.defile{width:100%;height:100%;overflow:auto}
.feuillet{position:relative;width:${l}px;margin:18px auto;background:#fff;box-shadow:0 6px 22px rgba(0,0,0,.18);border-radius:4px}
.livre{margin:0!important;max-width:none!important;padding:44px 52px!important;font-size:16px;color:#161616;min-height:300px;overflow-wrap:break-word}
article[hidden]{display:none}
article img{max-width:100%}
a{color:inherit}`;
      // Les cadres se posent d'après la feuille, qui défile avec eux.
      plateau.dataset.pas = '';
    }
    racine.replaceChildren(h('style', {}, LISEUSE + a.css), style, plateau);
    if (!pagine()) plateau.addEventListener('scroll', () => H.tourner(), { passive: true });
    if (!pagine()) plateau = plateau.firstElementChild as HTMLElement;
    const i = Math.max(premier(), Math.min(ici, dernier())), { doc } = but;
    montrer(i, but);
    but = {};
    if (doc) placer(doc);
  }
  const jalons = () => [...racine.querySelectorAll<HTMLElement>('pre [data-d]')],
    auDessus = (e: Element) => e.getBoundingClientRect().top - zone.getBoundingClientRect().top + zone.scrollTop;
  function poserTexte(meme: boolean) {
    const haut = zone.scrollTop, docs = a!.parties.slice(a!.debut, a!.fin).flatMap(p => p.docs);
    plateau = null;
    racine.replaceChildren(
      h(
        'style',
        {},
        `:host{overflow:auto!important}pre{white-space:pre-wrap;margin:18px auto;max-width:640px;width:calc(100% - 36px);box-sizing:border-box;padding:26px 32px;background:#fff;color:#222;font:13px/1.55 monospace;box-shadow:0 6px 22px rgba(0,0,0,.18);border-radius:4px;overflow-wrap:break-word}`
      ),
      // Le noyau pose un jalon, entre deux signes privés, là où commence chaque document.
      h('pre', {}, ...a!.texte.split(/\uE001(\d+)\uE002/).map((x, i) => i % 2 ? h('i', {
        'data-d': docs[Number(x)]
      }) : x))
    );
    const { doc } = but;
    but = {};
    if (meme && !doc) {
      zone.scrollTop = haut;
      situer();
    } else versJalon(doc ?? (ici > a!.debut ? a!.parties[ici]?.docs[0] : ''));
  }
  function versJalon(doc?: string) {
    const e = doc && jalons().find(x => x.dataset.d === doc);
    zone.scrollTop = e ? auDessus(e) - 30 : 0;
    situer();
  }
  zone.addEventListener('scroll', () => {
    if (a?.genre !== 'texte') return;
    const i = a.parties.findIndex(p => p.docs.includes(document_()));
    if (i >= 0 && i !== ici) { ici = i; situer(); } else H.tourner();
  }, { passive: true });
  /** Les écrans de l'extrait : deux pages qui se font face, ou une seule. Zéro : pas de page de ce côté. */
  function ranger(n: number, deux: boolean) {
    const b = a!.blanches, l: number[][] = [], vis = !!f?.page.visAVis;
    if (!deux) for (let p = b + 1; p <= n; p++) l.push([p]);
    // Une page paire est à gauche : la première de l'extrait commence donc à droite, sauf après une page blanche.
    else for (let p = vis ? b && 2 : b + 1; p <= n; p += 2) l.push([p, p + 1 <= n ? p + 1 : 0]);
    feuilles = l.filter(x => x.some(Boolean));
  }
  /** Les adresses d'une page, sans la dessiner. */
  /** Un livre remplacé pendant qu'on le lisait ne répond plus : ce n'est pas une erreur, le suivant se dessine déjà. */
  function remplace(d: Pdf, e: unknown): null { if (d === pdf) throw e; return null; }
  function lire(d: Pdf, n: number): Promise<Adresse[]> {
    // Les adresses gardées sont celles du livre montré : un livre remplacé n'y met rien, il ne répondrait jamais.
    if (d !== pdf) return Promise.resolve([]);
    const la = adresses.get(n), x = la ?? d.getPage(n).then(p => p.getAnnotations()).then(l => l.flatMap(x => {
      const u = /^catulla:([^/]+)\/([^/]*)\/(\d+)(?:\/(.+))?$/.exec((x.unsafeUrl ?? x.url ?? '') as string);
      return u ? [{ e: u[1], m: u[2], cle: u[0], docs: u[4]?.split('+') ?? [], r: x.rect as number[] }] : [];
    })).catch(e => remplace(d, e) ?? []);
    if (!la) adresses.set(n, x);
    return x;
  }
  /** Où commence chaque document de l'extrait. */
  async function reperer(d: Pdf) {
    for (let n = 1; n <= d.numPages; n++) {
      const l = await lire(d, n);
      if (d !== pdf) return;
      for (const x of l) for (const i of x.docs) if (!reperes.has(i)) reperes.set(i, n);
    }
  }
  /** Première et dernière page d'un document. */
  function etendue(doc: string): [number, number] {
    const de = reperes.get(doc) ?? 0, apres = [...reperes.values()].filter(x => x > de);
    return [de, apres.length ? Math.min(...apres) - 1 : pdf?.numPages ?? de];
  }
  async function peindrePage(d: Pdf, n: number, l: number) {
    const la = peintes.get(n);
    if (la) return la;
    const p = await d.getPage(n),
      v = p.getViewport({ scale: l / p.getViewport({ scale: 1 }).width }), z = devicePixelRatio || 1,
      k = h('canvas', {
        width: Math.round(v.width * z), height: Math.round(v.height * z), 'data-page': String(n),
        style: `width:${v.width}px;height:${v.height}px`
      });
    const dessiner = () => p.render({
      canvas: k, canvasContext: pinceau(k), viewport: v, transform: z === 1 ? undefined : [z, 0, 0, z, 0, 0]
    }).promise.then(() => true, () => false);
    // Un dessin manqué se recommence une fois ; manqué encore, il ne se garde pas : la page se redessinera au prochain passage.
    const bonne = await dessiner() || (d === pdf && await dessiner());
    const par = new Map<string, Endroit>();
    for (const x of await lire(d, n)) {
      const [x1, y1, x2, y2] = x.r,
        points = [
          v.convertToViewportPoint(x1, y1),
          v.convertToViewportPoint(x1, y2),
          v.convertToViewportPoint(x2, y1),
          v.convertToViewportPoint(x2, y2)
        ],
        g = Math.min(...points.map(p => p[0])), t0 = Math.min(...points.map(p => p[1])),
        dr = Math.max(...points.map(p => p[0])), bas = Math.max(...points.map(p => p[1])),
        la = par.get(x.cle);
      if (!la) par.set(x.cle, { e: x.e, m: x.m, cle: x.cle, x: g, y: t0, l: dr - g, h: bas - t0 }); else {
        const r = Math.max(la.x + la.l, dr), b = Math.max(la.y + la.h, bas);
        la.x = Math.min(la.x, g);
        la.y = Math.min(la.y, t0);
        la.l = r - la.x;
        la.h = b - la.y;
      }
    }
    const r = { k, prises: [...par.values()] };
    // Ni la page d'un livre remplacé, ni celle préparée pour une fenêtre qui a changé de taille entre-temps.
    if (d === pdf && bonne && l === taille.l) peintes.set(n, r);
    return r;
  }
  let taille = { l: 0, h: 0, deux: false };
  async function poserPages() {
    // Un compte à part : montrer une autre page n'arrête pas un livre en train d'arriver.
    const d = pdf, n = ++tour;
    if (!d || !f) return;
    const l = feuilles[ecran] ?? [],
      r = await Promise.all(l.map(p => p ? peindrePage(d, p, taille.l) : null)).catch(e => remplace(d, e));
    if (!r || n !== tour || d !== pdf) return;
    const vis = f.page.visAVis, ecart = vis ? 2 : GOUT, large = l.length * taille.l + (l.length - 1) * ecart;
    prises = r.flatMap((x, i) => (x?.prises ?? []).map(q => ({ ...q, x: q.x + i * (taille.l + ecart) })));
    plateau = h('div', { class: 'plateau', style: `width:${large}px;height:${taille.h}px` }, ...r.map((x, i) => {
      if (x)
        x.k.style.cssText += `;position:absolute;top:0;left:${i * (taille.l
          + ecart)}px;background:#fff;box-shadow:0 6px 22px rgba(0,0,0,.18)`;
      return x?.k ?? '';
    }), cadres);
    racine.replaceChildren(h('style', {}, COMMUN), plateau);
    const p = vraie(l.find(Boolean) ?? 0);
    if (p && pages) ici = partieDe(p);
    marquer();
    situer();
    // La page suivante se prépare pendant qu'on regarde celle-ci.
    for (const q of feuilles[ecran + 1] ?? []) if (q && d === pdf) void peindrePage(d, q, taille.l).catch(() => { });
  }
  const tient = (id: string) => !!a && a.parties.slice(a.debut, a.fin).some(p => p.docs.includes(id));
  async function poserPdf(n: number) {
    arrive = true;
    const l = await import(new URL('pdf.js', document.baseURI).href) as Lecteur,
      d = await l.lire(new Uint8Array(a!.pages));
    if (n !== jeton) { void d.destroy(); return; }
    const vieux = pdf;
    pdf = d;
    for (const x of [peintes, adresses, reperes]) x.clear();
    void vieux?.destroy();
    disposer();
    if (but.doc || tient(enAttente)) {
      await reperer(d);
      if (n !== jeton) return;
    }
    if (tient(enAttente)) { but = { doc: enAttente }; enAttente = ''; }
    if (but.doc) {
      const [de, a_] = etendue(but.doc), k = de + Math.round((but.part ?? 0) * (a_ - de));
      ecran = Math.max(0, feuilles.findIndex(x => x.includes(k)));
    } else if (but.page) ecran = Math.max(0, feuilles.findIndex(x => x.some(p => vraie(p) === but.page)));
    else ecran = Math.min(but.ecran ?? 0, feuilles.length - 1);
    but = {};
    arrive = false;
    await poserPages();
    if (!reperes.size) void reperer(d).then(() => { if (d === pdf) H.tourner(); }).catch(() => { });
  }
  function disposer() {
    if (!f || !pdf) return;
    taille = tailles(f.page.largeur / f.page.hauteur, 760, pdf.numPages > 1);
    ranger(pdf.numPages, taille.deux);
  }
  const dire = (x: string) => {
    plateau = null;
    racine.replaceChildren(
      h(
        'style',
        {},
        ':host{display:grid;place-items:center}p{padding:24px;text-align:center;opacity:.75;max-width:420px}'
      ),
      h('p', {}, x)
    );
  };
  let large = 0, haute = 0, minuterie = 0;
  const veille = new ResizeObserver(() => {
    if (zone.clientWidth === large && zone.clientHeight === haute) return;
    [large, haute] = [zone.clientWidth, zone.clientHeight];
    clearTimeout(minuterie);
    minuterie = window.setTimeout(() => {
      if (a?.genre === 'html') { but = { ecran }; poserHtml(); } else if (a?.genre === 'pages') {
        const p = feuilles[ecran]?.find(Boolean) ?? 1;
        peintes.clear();
        disposer();
        ecran = Math.max(0, feuilles.findIndex(l => l.includes(p)));
        void poserPages();
      }
    }, 90);
  });
  veille.observe(zone);

  /** Rend faux si d'autres pages sont arrivées pendant qu'on cherchait. */
  async function mener(p: Prise): Promise<boolean> {
    if (!a || !plateau || trouver(p).length) return true;
    if (a.genre === 'html') {
      const e = racine.querySelector(`article:not(.couv) [data-e="${CSS.escape(p.e)}"]${p.m
        ? `[data-m="${CSS.escape(p.m)}"]`
        : ''}`),
        x = e?.closest<HTMLElement>('article');
      if (!x) return true;
      montrer(Number(x.dataset.rang));
      for (let k = 1; !trouver(p).length && k < ecrans(); k++) { ecran = k; decaler(); }
    } else if (pdf) {
      const d = pdf;
      for (let k = 0; k < feuilles.length; k++) for (const q of feuilles[k]) if (q) {
        const r = await lire(d, q);
        if (cherche !== p) return true;
        if (d !== pdf) return false;
        if (r.some(x => x.e === p.e && (!p.m || x.m === p.m))) { ecran = k; await poserPages(); return true; }
      }
    }
    return true;
  }
  /** Ce que l'on cherche pendant que le livre se refait se cherche encore une fois dans le nouveau. */
  async function viser(p: Prise | null, entourer = true) {
    marque = entourer ? p : null;
    cherche = aRetrouver = p;
    marquer();
    // La page de titre ouvre le livre : l'extrait montré peut commencer bien plus loin.
    if (p?.e.startsWith('pt-') && a?.debut) { demander(0, {}); return; }
    if (p && await mener(p) && !enPose && aRetrouver === p) aRetrouver = null;
  }

  return {
    zone,
    pied,
    /** La partie du livre qu'il faut rendre. */
    ici: () => Math.max(0, ici),
    /** L'extrait commence où l'on est, sauf si celui d'avant contenait déjà cet endroit : les pages gardent leur place. */
    debut: () => a && ici >= a.debut && ici < a.fin && but.page === undefined && !('bout' in but) && !but.doc
      ? a.debut
      : Math.max(0, ici),
    async poser(x: Apercu, s: Sortie, format: Format, p: Pages | null, couv: string) {
      const n = ++jeton, meme = !!a && a.debut === x.debut && s === sortie && a.genre === x.genre;
      if (meme && !Object.keys(but).length) but = tenir();
      if (s !== sortie && !meme) ecran = 0;
      a = x;
      arrive = false;
      if (x.genre !== 'pages' || !x.parties.some(p => p.docs.includes(enAttente))) enAttente = '';
      sortie = s;
      f = format;
      pages = p && p.debuts.length === x.parties.length ? p : null;
      couverture = couv && s === 'epub' && x.debut === 0 ? couv : '';
      if (ici < premier()) ici = premier();
      ecranDe.replaceChildren(...(s === 'epub' && x.genre === 'html' ? [groupe(t('co_appareil'), appareil, [
        ['liseuse', t('co_liseuse')], ['telephone', t('co_telephone')]
      ], v => {
        appareil = v as 'liseuse';
        but = {};
        poserHtml();
        for (const b of ecranDe.querySelectorAll('button'))
          b.setAttribute('aria-pressed', String(b.dataset.cle === `appareil:${v}`));
      }, 'appareil')] : []));
      aide.textContent = x.genre === 'texte' ? '' : t('co_cliquez');
      if (x.genre !== 'pages') { void pdf?.destroy(); pdf = null; peintes.clear(); }
      if (x.genre === 'vide') { dire(t('co_vide')); ou.textContent = ''; recule.disabled = avance.disabled = true; }
      else if (x.genre === 'texte') {
        ici = Math.max(x.debut, Math.min(ici, x.fin - 1));
        poserTexte(meme);
      } else if (x.genre === 'html') poserHtml(); else {
        enPose++;
        await poserPdf(n).finally(() => { enPose--; if (n === jeton) arrive = false; });
        const p = aRetrouver;
        aRetrouver = null;
        if (p && !enPose) await viser(p, marque === p);
      }
    },
    dire,
    /** Le compte des pages vient d'arriver ; l'extrait, lui, n'a pas changé. */
    compter(p: Pages | null) { pages = p && a && p.debuts.length === a.parties.length ? p : null; if (a) situer(); },
    /** Entoure cet élément. S'il n'est pas sous les yeux, mène au premier endroit de l'extrait où il se trouve. */
    viser,
    marquer,
    document: () => enAttente || document_(),
    /** L'extrait montré contient-il ce document en entier ? */
    tient,
    /** Mène à l'endroit où commence un document ; faux s'il n'est pas dans le livre. */
    voir(id: string): boolean {
      const i = a?.parties.findIndex(p => p.docs.includes(id)) ?? -1;
      if (!a || i < 0) return false;
      demande = id;
      if (a.genre === 'pages') enAttente = id;
      if (i < a.debut || i >= a.fin) demander(i, { doc: id }); else if (a.genre === 'html') {
        montrer(i);
        placer(id);
        situer();
      }
      else if (a.genre === 'pages' && pdf) {
        const d = pdf;
        void reperer(d).then(() => {
          if (d !== pdf || arrive || enAttente !== id) return;
          enAttente = '';
          const k = feuilles.findIndex(x => x.includes(reperes.get(id) ?? -1));
          if (k >= 0) { ecran = k; void poserPages(); }
        }, () => { enAttente = ''; });
      } else montrer(i, { doc: id });
      return true;
    },
    fermer() { jeton++; veille.disconnect(); clearTimeout(minuterie); void pdf?.destroy(); pdf = null; }
  };
}
