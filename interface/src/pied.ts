// Le pied de page : style, comptes, séance, objectifs, zoom. Tout s'y met à jour après l'image.
import { aEcrire, fiches, lecture, nomDe, quand, S } from './etat.ts';
import { ajouterSession, jourDe, quota, total } from './buts.ts';
import { appliquer, garderPrefs, prefs } from './preferences.ts';
import { noterEcrit } from './historique.ts';
import { h, jauge } from './dom.ts';
import { t } from './textes.ts';
import { courant, ed, poste, volets } from './poste.ts';
import { enFocus, lancer } from './commandes.ts';
import { objectifDoc, totalManuscrit } from './dialogues.ts';
import { nomStyle, quandStyles, styles } from './feuille.ts';
import { STYLES_PARA } from './schema.ts';
import { styleCourant } from './greffons.ts';
import { accorderEspace } from './espaces.ts';
import { pic } from './icones.ts';
import { texteObjectif } from './plan.ts';
import { bClasseur, bInspecteur } from './atelier.ts';
import { cote } from './inspecteur.ts';

// ——— Séance et pied ———
export const but = () => S.P?.manifeste.reglages.but ?? {}, jour = () => jourDe(new Date(), but().heure ?? 0);
export const seance = () => {
  const s = S.P && prefs.projets[S.P.chemin]?.session;
  return s && s.jour === jour() ? s.mots : 0;
};
export function ecrit(d: number, parts: [string, number][]) {
  if (!S.P) return;
  const j = jour();
  for (const [i, k] of parts) noterEcrit(j, i, k);
  if (!d) return;
  const c = S.P.chemin;
  prefs.projets[c] = {
    ...prefs.projets[c],
    session: { jour: jour(), mots: ajouterSession(seance(), d, but().suppressions !== false) }
  };
  garderPrefs();
}
export const elStyle = h('select', {
  id: 'style',
  title: t('style'),
  'aria-label': t('style'),
  onchange: () => ed().style(elStyle.value)
}),
  elEtat = h('span', { id: 'etat', role: 'status' }),
  elNom = h('span', { id: 'nomcourant' }),
  elCompte = h('span', { id: 'compte' }),
  elZoom = h('button', { id: 'zoom', title: t('zoom_normal'), onclick: () => zoomer(0) }),
  elSeance = h('button', { id: 'seance', title: t('objectifs'), onclick: () => lancer('objectifs') }),
  elLivre = h('button', { id: 'livre', class: 'barrepied', title: t('objectifs'), onclick: () => lancer('objectifs') }),
  elObjectif = h('button', {
    id: 'objectif', title: t('objectif_doc'), onclick: () => {
      const c = courant();
      if (c && !lecture()) void objectifDoc(c);
    }
  }), elSobre = h('div', { id: 'sobre' }), nbr = (n: number) => n.toLocaleString('fr-FR');
// Le bas de l'écran en mode focus.
elSobre.append(h('span'), h('span'), h('span', {
  class: 'vide'
}), h('button', {
  'data-c': 'inspecteur',
  onmousedown: (e: Event) => e.preventDefault(),
  onclick: () => lancer('inspecteur')
}, t('focus_notes'), h('kbd', {}, 'Ctrl+Maj+I')), h('button', {
  onmousedown: (e: Event) => e.preventDefault(),
  onclick: () => lancer('focus')
}, t('focus_quitter'), h('kbd', {}, 'F11')));
/** Styles proposés au pied : ceux de Catulla, puis ceux du projet. Un style supprimé ailleurs reste lisible. */
const remplirStyles = () => {
  const l = styles().filter(s => s.nom && !s.caractere);
  elStyle.replaceChildren(...STYLES_PARA.map(s => h('option', { value: s }, t(s))), ...(l.length ? [
    h('optgroup', { label: t('sy_du_projet') }, ...l.map(s => h('option', { value: s.id }, s.nom!)))
  ] : []));
  pied();
};
const montrerStyle = () => {
  const s = styleCourant(ed().vue.state) ?? '';
  if (s && ![...elStyle.options].some(o => o.value === s))
    elStyle.append(h('option', { value: s, hidden: true }, nomStyle(s)));
  elStyle.value = s;
};
const ecrire = (x: HTMLElement, ...e: (Node | string)[]) => {
  const k = e.map(y => typeof y === 'string' ? y : (y as HTMLElement).outerHTML).join('|');
  if (x.dataset.vu !== k) { x.dataset.vu = k; x.replaceChildren(...e); }
};
/** Après l'image : la lettre tapée s'affiche d'abord, les compteurs ensuite. */
let imagePied = 0;
export const pied = () => {
  imagePied ||= requestAnimationFrame(() => {
    setTimeout(() => {
      imagePied = 0;
      if (!S.P || !poste.actif) return;
      accorderEspace();
      const txt = poste.actif.vue === 'texte',
        c = txt ? ed().compte() : total(poste.actif.ordre().map(i => fiches.get(i)!)),
        s = txt ? ed().selection() : null,
        f = (x: { mots: number; signes: number }) => `${t('mots', { n: x.mots })} · ${t('signes', { n: x.signes })}`;
      elCompte.textContent = poste.actif.vue === 'version' ? t('mots', {
        n: poste.actif.lue.version?.mots ?? 0
      }) : poste.actif.vue === 'media' ? '' : (s ? t('selection') + f(s) + '  /  ' : '') + f(c);
      const etat = lecture() ? t('lecture_seule') : S.echec ? t('echec', {
        e: S.echec
      }) : t(aEcrire() ? 'en_cours' : 'enregistre');
      elEtat.className = S.echec ? 'mal' : '';
      elEtat.title = etat;
      ecrire(elEtat, S.echec || lecture() ? '' : pic(aEcrire() ? 'horloge' : 'coche', 14), h('span', {}, etat));
      const id = courant(),
        fi = fiches.get(id), nom = id ? nomDe(id)[0] : t('n_documents', { n: poste.actif.sel.length });
      elNom.textContent = !txt || ed().ids.length < 2
        ? nom
        : fiches.get(poste.actif.sel[0]) && poste.actif.sel.length === 1
          ? nomDe(poste.actif.sel[0])[0]
          : t('n_documents', {
            n: ed().ids.length
          });
      const o = fi?.objectif,
        b = o?.min || o?.max, m = txt && ed().ids.length === 1 && ed().ids[0] === id ? c.mots : fi?.mots ?? 0;
      elObjectif.hidden = !b;
      if (b)
        ecrire(
          elObjectif,
          t('objectif_mots'),
          jauge(m / b, o!.max && m > o!.max ? 'trop' : ''),
          `${nbr(m)} / ${texteObjectif(o!)}`
        );
      elObjectif.className = o?.max && m > o.max ? 'mal' : b && m >= b ? 'bien' : '';
      const n = seance(),
        b2 = but(),
        tout = b2.mots ? totalManuscrit().mots : 0,
        q = b2.session ?? (b2.mots && b2.echeance ? quota(b2, tout, n, jour()) : null);
      ecrire(elSeance, t('seance_titre') + (q ? '' : '\u00a0: '), ...(q ? [
        jauge(n / q, 'jour')
      ] : []), q != null ? `${nbr(n)} / ${nbr(q)}` : nbr(n));
      elSeance.className = q && n >= q ? 'bien' : '';
      elLivre.hidden = !b2.mots;
      if (b2.mots) ecrire(elLivre, t('stat_manuscrit'), jauge(tout / b2.mots), `${nbr(tout)} / ${nbr(b2.mots)}`);
      if (enFocus)
        ecrire(elSobre.children[1] as HTMLElement, ...(q ? [jauge(n / q, 'jour')] : []), t('du_jour', { n }));
      (elSobre.firstChild as HTMLElement).textContent = nom;
      elZoom.textContent = Math.round(prefs.zoom * 100) + '\u00a0%';
      montrerStyle();
      elStyle.disabled = !txt;
      for (const [b, oui] of [[bClasseur, prefs.classeurVisible], [bInspecteur, !cote.hidden]] as const)
        b.setAttribute('aria-pressed', String(oui));
    });
  });
};
quand('pied', pied); remplirStyles(); quandStyles(remplirStyles);
export function zoomer(s: number) {
  if (poste.actif.vue === 'media') { poste.actif.media.zoomer(s); return; }
  prefs.zoom = s ? Math.min(3, Math.max(.5, Math.round((prefs.zoom + s * .1) * 10) / 10)) : 1;
  void appliquer();
  volets.forEach(v => v.mesurer());
  garderPrefs();
  pied();
}
