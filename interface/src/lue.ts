// Une version gardée, lue dans un volet : même mise en page que le texte, et rien ne s'y écrit.
import { DOMSerializer } from 'prosemirror-model';
import type { Version } from './api.ts';
import { h } from './dom.ts';
import { lecture } from './etat.ts';
import { pic } from './icones.ts';
import { montrerImages } from './illustrations.ts';
import { schema, section, type Bloc } from './schema.ts';
import { t } from './textes.ts';
import { jourDit } from './versions.ts';

export class Lue {
  version: Version | null = null;
  reglages = h('span');
  private corps = h('div', { class: 'ProseMirror', 'aria-readonly': 'true' });
  private bande = h('div', { class: 'bande lue' });
  el = h('div', {
    class: 'versionlue',
    tabIndex: 0,
    role: 'document'
  }, this.bande, h('div', { class: 'zone' }, this.corps));
  /** `fermer` : revenir au texte ; `retablir` : le remplacer par cette version. */
  poser(v: Version, c: Bloc[], fermer: () => void, retablir: () => void) {
    this.version = v;
    const geste = (k: 've_revenir' | 've_retablir', faire: () => void) => h('button', {
      type: 'button',
      class: 'bord',
      'data-c': k,
      onclick: faire
    }, t(k)),
      dit = t('ve_lue', { n: v.titre || t('sans_nom'), d: jourDit(v.date) });
    this.el.setAttribute('aria-label', dit);
    this.corps.replaceChildren(DOMSerializer.fromSchema(schema).serializeFragment(section(v.doc, c).content));
    montrerImages(this.corps);
    this.bande.replaceChildren(pic('horloge', 17), h('span', {}, dit), ...(lecture() ? [] : [
      geste('ve_retablir', retablir)
    ]), geste('ve_revenir', fermer));
  }
}
