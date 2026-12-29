// Petites pages dessinées à l'écran : une ouverture de chapitre, une sorte de texte. Tout est en cadratins : la même pièce sert à toutes les tailles.
import { miseEnPageDe, type Aligne, type Casse, type Element, type Format, type MiseEnPage } from './compilation.ts';
import { h } from './dom.ts';
import { chapitreDe, elementDe, lignes, lireNumero, numeroEcrit, signeDe, TEXTES, type Signe } from './ouvertures.ts';
import { t } from './textes.ts';

const COTES: Record<Aligne, string> = { gauche: 'left', centre: 'center', droite: 'right', justifie: 'justify' },
  LETTRES: Record<Casse, string> = {
    normale: '', majuscules: 'text-transform:uppercase', petitesCapitales: 'font-variant:small-caps'
  },
  em = (x: number) => `${Math.round(x * 100) / 100}em`;
export type Dessins = Record<string, string>;
/** Un ornement de Catulla, ou une image de la présentation. */
export function dessiner(dessin: string, f: Format, dessins: Dessins, taille = 100): HTMLElement {
  const x = h('span', { class: 'orne', style: `font-size:${taille}%` });
  if (dessin.startsWith('image:')) {
    const u = f.images?.[dessin.slice(6)];
    if (u) x.append(h('img', { src: u, alt: '' }));
  } else x.innerHTML = dessins[dessin] ?? '';
  return x;
}
/** Ce qui sépare deux scènes, tel qu'on le verra. */
export function signe(s: Signe, dessin: string, texte: string, f: Format, dessins: Dessins): Node {
  return s === 'blanc' ? h('span', {}, '\u00a0') : s === 'autre' || TEXTES[s]
    ? h('span', {}, TEXTES[s] ?? texte)
    : dessiner(dessin || s, f, dessins);
}
function ligne(e: Element, corps: number, texte: string): HTMLElement {
  return h('div', {
    style: [
      `font-size:${em(e.taille / corps)}`, `text-align:${COTES[e.aligne]}`, `font-weight:${e.gras ? 700 : 400}`,
      e.italique && 'font-style:italic', LETTRES[e.casse], e.ecart && `letter-spacing:${e.ecart / 100}em`,
      e.couleur && `color:${e.couleur}`, e.police && `font-family:"${e.police.replace(/["\\]/g, '')}"`,
      e.apres && `margin-bottom:${em(e.apres / e.taille)}`
    ].filter(Boolean).join(';')
  }, texte);
}
/** Le haut d'un chapitre. `haut` borne l'espace laissé au-dessus : une vignette est plus courte qu'une page. */
export function ouverture(m: MiseEnPage, f: Format, dessins: Dessins, titre: string, haut = 40): HTMLElement {
  const corps = f.texte.corps, c = lireNumero(m), l: Node[] = [], o = m.ornement, pose = (p: string) => {
    if (o?.place === p) l.push(h('div', {
      style: `text-align:${COTES[o.aligne]};margin-bottom:${em(o.apres / corps)}${o.couleur
        ? `;color:${o.couleur}`
        : ''}`
    }, dessiner(o.dessin, f, dessins, o.taille)));
  }, filet = (x: MiseEnPage['filetHaut'], bas: boolean) => {
    if (x) l.push(h('div', {
      style: `width:${x.longueur}%;border-top:${Math.max(
        1,
        x.epaisseur * .8
      )}px solid ${x.couleur || 'currentColor'};margin:${bas
        ? `${em(x.espace / corps)} 0 0`
        : `0 0 ${em(x.espace / corps)}`};margin-${m.aspect.aligne === 'gauche' ? 'right' : m.aspect.aligne === 'droite'
          ? 'left'
          : 'inline'}:auto`
    }));
  };
  pose('haut');
  filet(m.filetHaut, false);
  for (const r of lignes(m)) {
    const dans = r === 'titre' && c?.place === 'ligne' ? numeroEcrit(c) + ' ' : '';
    l.push(ligne(
      elementDe(m, r),
      corps,
      r === 'numero' ? c ? numeroEcrit(c) : m.prefixe.replace(/\{[^}]*\}/g, '1').trim() : r === 'suite'
        ? m.suffixe.replace(/\{[^}]*\}/g, '…').trim()
        : dans + (m.titre ? titre : '')
    ));
    if (r === 'numero') pose('numero');
    if (r === 'titre') pose('titre');
  }
  filet(m.filetBas, true);
  return h('div', {
    style: `padding:${em(Math.min(haut, m.saut === 'aucun' ? 0 : m.blancs * f.texte.interligne * 1.15))} 0 ${l.length
      ? em(m.aspect.apres / corps)
      : 0}`
  }, ...l);
}
/** Quelques lignes de texte ; la première prend la lettrine et les petites capitales de la mise en page. */
export function alineas(n: number, m: MiseEnPage | null, f: Format, depart = 0): Node[] {
  const c = m?.corps, style = [
    c?.italique
    && 'font-style:italic', c?.gras && 'font-weight:700', c?.taille && `font-size:${em(c.taille / f.texte.corps)}`,
    c?.aligne && `text-align:${COTES[c.aligne]}`, c?.retrait && `margin:0 ${em(c.retrait / f.texte.corps * 2.83)}`
  ].filter(Boolean).join(';');
  return [0, 1, 2, 3].slice(0, n).map(i => {
    const x = t(`mi_${(i + depart) % 4 + 1}` as 'mi_1'),
      tete = i === 0 && !depart && m, grand = tete ? m.lettrine ?? 0 : 0,
      mots = x.slice(grand ? 1 : 0).split(' '), p = tete ? grand ? Math.max(m.premiersMots, 0) : m.premiersMots : 0;
    return h('p', {
      style: `${style}${tete && (grand || !m.alineaPremier) ? '' : ';text-indent:1.4em'}`
    }, grand ? h('span', { class: 'grande', style: `font-size:${em(grand * 1.15)}` }, x[0]) : '', p ? h('span', {
      style: 'font-variant:small-caps'
    }, mots.slice(0, p).join(' ') + ' ') : '', mots.slice(p).join(' '));
  });
}
/** Une sorte de texte, comme elle s'ouvrira dans le livre. */
export function carte(m: MiseEnPage | undefined, f: Format, dessins: Dessins, titre: string): Node[] {
  if (!m) return alineas(4, null, f);
  const r: Node[] = [];
  if (m.titre || m.prefixe || m.ornement || m.filetHaut || m.filetBas) r.push(ouverture(m, f, dessins, titre, 6));
  if (m.synopsis) r.push(h('p', { style: 'font-style:italic' }, t('mi_4')));
  if (!m.texte) return r;
  if (m.saut !== 'aucun' || m.titre) return [...r, ...alineas(4, m, f)];
  return [...r, ...alineas(1, m, f, 1), h('div', { class: 'entre' }, ...(m.entre === 'rien' ? [] : [m.entre === 'blanc'
    ? '\u00a0'
    : signe(signeDe(m.separateur, m.dessin), m.dessin ?? '', m.separateur, f, dessins)])), ...alineas(2, m, f, 2)];
}
/** Une page de chapitre en miniature, dans les proportions du vrai papier. Tracée en grand puis réduite : aucun texte n'est trop petit pour le moteur. */
export function feuillet(f: Format, dessins: Dessins, haut: number): HTMLElement {
  const p = f.page, c = f.texte.corps * .3528, m = chapitreDe(f), titre = t('mi_titre'), nom = (x: string) => x.replace(
    /["\\]/g,
    ''
  ), bande = (v: string[], place: string) => h('div', { class: 'surlisiere', style: place }, ...v.map(x => h(
    'span',
    {},
    x.replace(/\{pages?\}/g, '1').replace(/\{[^}]*\}/g, titre)
  ))), e = f.entetes, contenu: Node[] = [];
  // Les titres ont parfois leur police.
  const tete = (x: MiseEnPage) => h('div', {
    style: f.policeTitres ? `font-family:"${nom(f.policeTitres)}",sans-serif` : ''
  }, ouverture(x, f, dessins, titre));
  if (m) contenu.push(tete(m));
  if (m?.synopsis) contenu.push(h('p', { style: 'font-style:italic' }, t('mi_4')));
  if (!m || m.texte) for (let i = 0; i < 20; i += 4) contenu.push(...alineas(4, m ?? null, f, i));
  else {
    // Un synopsis : des titres et des résumés, sans le texte.
    const s = miseEnPageDe(f, 'scene', 'scene');
    for (let i = 1; s && i < 4; i++) contenu.push(tete(s), h('p', {}, t(`mi_${i}` as 'mi_1')));
  }
  return h('span', {
    class: 'maquettine', style: `width:${Math.round(haut * p.largeur / p.hauteur)}px;height:${haut}px`
  }, h('span', {
    class: 'grandeur', style: [
      `width:${em(p.largeur / c)}`, `height:${em(p.hauteur / c)}`,
      `padding:${[p.haut, p.exterieur, p.bas, p.interieur].map(x => em(x / c)).join(' ')}`,
      `transform:scale(${haut * c / p.hauteur / 10})`, `line-height:${f.texte.interligne * 1.15}`,
      `text-align:${f.texte.justifie ? 'justify' : 'left'}`, `font-family:"${nom(f.texte.police)}",Garamond,serif`
    ].join(';')
  }, h('span', { class: 'texte' }, ...contenu), e.debutSansTete ? '' : bande(e.tete, `top:${em(p.haut * .5 / c)}`),
    bande(e.pied, `bottom:${em(p.bas * .45 / c)}`)));
}
