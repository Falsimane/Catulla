// Le même plan, écrit : chaque scène en une ou deux phrases, à la suite. On y lit le livre avant qu'il existe.
import { h } from './dom.ts';
import { fiches, lecture, modifier, noter, S, uuid } from './etat.ts';
import { mettre } from './liege.ts';
import { ajouter, aTrouver, enColonnes, type Gens, nomScene, ordreDe } from './scenes.ts';
import { t } from './textes.ts';
import { lienDe, type Trame } from './trame.ts';

export interface HoteRecit {
  gens(id: string, ancre: HTMLElement): void;
  mot(de: string, vers: string, ancre: HTMLElement): void;
  ouvrir(id: string): void
}
interface Passage { el: HTMLElement; titre: HTMLInputElement; quoi: HTMLTextAreaElement; suite: HTMLElement }
/** Un champ de texte prend la hauteur de ce qu'il contient. */
const deplier = (x: HTMLTextAreaElement) => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 'px'; };

export class Recit {
  private page = h('div', { class: 'gr-page' });
  el = h('div', { class: 'gr-recit', tabIndex: 0, 'aria-label': t('gr_recit') }, this.page);
  private passages = new Map<string, Passage>();
  private cle = '';
  /** Une phrase est en train de s'écrire : le reste du plan n'a pas à se redessiner. */
  tape = false;
  constructor(readonly h: HoteRecit) {
    // La page grandit à chaque ligne écrite : seule sa largeur oblige à remesurer toutes les scènes.
    let large = 0;
    new ResizeObserver(() => {
      if (this.page.clientWidth === large) return;
      large = this.page.clientWidth;
      for (const p of this.passages.values()) deplier(p.quoi);
    }).observe(this.page);
  }
  focus() { if (!this.el.contains(document.activeElement)) this.el.focus({ preventScroll: true }); }
  /** La scène où l'on écrit ; rien si l'on n'est nulle part. */
  courante() { return (document.activeElement?.closest('.gr-page [data-id]') as HTMLElement | null)?.dataset.id ?? ''; }
  montrer(id: string, nommer = false) {
    const p = this.passages.get(id);
    p?.el.scrollIntoView({ block: nommer ? 'center' : 'nearest' });
    if (nommer) { p?.titre.focus({ preventScroll: true }); p?.titre.select(); }
  }
  private passage(id: string): Passage {
    const titre = h('input', {
      type: 'text', class: 'gr-quoi', 'aria-label': t('titre_doc'), onchange: () => {
        const v = titre.value.trim();
        void modifier([id], () => ({ titre: v }), 'renommer', f => f.titre !== v);
      }, onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'Enter') { e.preventDefault(); if (e.ctrlKey) this.apres(id); else quoi.focus(); }
        else if (e.key === 'Escape') {
          titre.value = fiches.get(id)?.titre ?? '';
          this.el.focus({ preventScroll: true });
        }
      }
    }), quoi = h('textarea', {
      rows: 1, placeholder: t('gr_passe'), 'aria-label': t('synopsis'), oninput: () => {
        this.tape = true;
        noter(id, { synopsis: quoi.value });
        this.tape = false;
        deplier(quoi);
        section.classList.toggle('a-trouver', aTrouver(id));
      }, onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); this.apres(id); }
        else if (e.key === 'Escape') this.el.focus({ preventScroll: true });
      }
    }), suite = h('div', { class: 'gr-suite' }), section = h('section', {
      'data-id': id, onfocusin: () => { S.choix = new Set([id]); S.ancre = id; S.contexte = 'vue'; }
    }, titre, quoi, suite);
    return { titre, quoi, suite, el: section };
  }
  private apres(de: string) {
    if (lecture()) return;
    const id = uuid();
    (document.activeElement as HTMLElement | null)?.blur?.();
    void ajouter({ id, apres: de, de }).then(e => { if (e) this.montrer(id, true); });
  }
  dessiner(tr: Trame, gens: Map<string, Gens[]>) {
    const l = ordreDe(tr), rang = new Map(l.map((i, k): [string, number] => [i, k])),
      cle = JSON.stringify([tr.colonnes.map(c => [c.nom, c.scenes]), tr.liens, S.P!.manifeste.titre]);
    for (const i of this.passages.keys()) if (!rang.has(i)) this.passages.delete(i);
    for (const i of l) if (!this.passages.has(i)) this.passages.set(i, this.passage(i));
    // Les passages restent en place : retirer de la page celui où l'on écrit lui ferait perdre le curseur.
    if (cle !== this.cle) {
      this.cle = cle;
      const ici = document.activeElement as HTMLElement | null,
        dedans = !!ici && this.page.contains(ici), y = this.el.scrollTop,
        entre = (k: number) => {
          const m = k ? lienDe(tr, l[k - 1], l[k])?.mot : '';
          return m ? [h('button', {
            type: 'button',
            class: 'gr-donc',
            title: t('gr_mot'),
            onclick: (e: Event) => this.h.mot(l[k - 1], l[k], e.currentTarget as HTMLElement)
          }, m)] : [];
        };
      this.page.replaceChildren(h('h1', {}, S.P!.manifeste.titre), ...tr.colonnes.flatMap(c => [
        ...(enColonnes(tr) ? [h('h2', {}, c.nom || t('gr_colonne'))] : []),
        ...c.scenes.flatMap(i => [...entre(rang.get(i)!), this.passages.get(i)!.el])
      ]), ...(l.length ? [] : [h('p', { class: 'note' }, t('gr_recit_vide'))]));
      this.el.scrollTop = y;
      if (dedans) ici!.focus({ preventScroll: true });
    }
    for (const i of l) {
      const p = this.passages.get(i)!,
        f = fiches.get(i)!, qui = gens.get(i) ?? [], neuf = p.quoi.value !== f.synopsis || !p.quoi.style.height;
      mettre(p.titre, f.titre);
      p.titre.placeholder = nomScene(i);
      p.titre.readOnly = p.quoi.readOnly = lecture();
      p.el.classList.toggle('a-trouver', aTrouver(i));
      mettre(p.quoi, f.synopsis);
      if (neuf && this.el.clientWidth) deplier(p.quoi);
      // Une flèche qui saute des scènes annonce, promet ou répond : le récit la rappelle.
      const loin = tr.liens.filter(x => x.de === i && rang.get(x.vers) !== rang.get(i)! + 1),
        etat = JSON.stringify([qui.map(g => g.court), loin.map(x => [x.vers, x.mot, nomScene(x.vers)])]);
      if (p.suite.dataset.etat === etat) continue;
      p.suite.dataset.etat = etat;
      p.suite.replaceChildren(h('button', {
        type: 'button', class: 'qui' + (qui.length ? '' : ' vide'), title: t('gr_personnages'),
        onclick: (e: Event) => this.h.gens(i, e.currentTarget as HTMLElement)
      }, qui.length ? qui.map(g => g.court).join(', ') : t('gr_personnages')), ...loin.map(x => h('button', {
        type: 'button', class: 'loin', onclick: () => this.montrer(x.vers)
      }, `${x.mot ? x.mot + ' ' : ''}→ ${nomScene(x.vers)}`)));
    }
  }
}
