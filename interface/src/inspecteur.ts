// L'inspecteur : tout ce qui concerne le document courant hors de son texte.
import * as A from './arbre.ts';
import { invoke, type Citation, type Inst, type Manifeste, type Renvoi } from './api.ts';
import { estFiche, menuDossier, modelePour } from './modeles.ts';
import { avis, boite, confirmer, demander, h, inter, jauge, type Enfant } from './dom.ts';
import {
  S, aEcrire, dansManuscrit, dire, ecritures, enFile, enregistrer, estRacine, estTrait, fiches, lecture,
  liste, modifier, nomDe, noter, quand, valeur
} from './etat.ts';
import { Editeur, type Hote } from './editeur.ts';
import { mettre } from './liege.ts';
import { menuValeurs, progres, texteObjectif } from './plan.ts';
import { notesDe, ouvrirNote } from './notes.ts';
import { commentairesDoc, ouvrirCommentaire } from './commentaires.ts';
import { TextSelection } from 'prosemirror-state';
import { appliquer, garderPrefs, largeurCote, prefs, type Onglet } from './preferences.ts';
import { schema, section, type Bloc } from './schema.ts';
import { comparerInstantane } from './comparer.ts';
import { typeResolu } from './compilation.ts';
import { champsLibres, direChamp, menuOptions, poserChamp } from './champs.ts';
import { erreur, t, type Cle } from './textes.ts';
import { DOMSerializer } from 'prosemirror-model';
import { montrerImages } from './illustrations.ts';
import { icone, pic } from './icones.ts';
import type { Volet } from './volet.ts';
import { montrerAcote, quitterAcote } from './acote.ts';
import { retablirVersion } from './versions.ts';
import { choisirImage, poserPortrait, recevoirImage, retirerImage } from './images.ts';
export interface HoteInsp {
  courant(): string;
  volet(): Volet;
  lancer(c: string): void;
  editeur(cle: string): Omit<Hote, 'cle'>;
  objectif(id: string): void;
  aller(id: string, mot: string): void;
  reglagesProjet(l: string): void
}
let H: HoteInsp, edNotes: Editeur, doc = '', instChoisi = '';
export const ONGLETS: Onglet[] = ['fiche', 'notes', 'instantanes', 'signets'];
export const cote = h('div', { id: 'cote', hidden: true });
const onglets = h('div', { class: 'onglets', role: 'tablist' }),
  corps = h('div', { class: 'corps' }), zoneNotes = h('div', { class: 'zone znotes cadre' });
/** Portrait d'une fiche, image d'une scène : proposé pour une fiche, montré dès qu'il existe. */
const cadreImage = h('div', { class: 'cadreportrait' }),
  bImage = h('button', { type: 'button', class: 'bord', 'data-c': 'image', onclick: () => void choisirImage([doc]) }),
  bSansImage = h('button', {
    type: 'button',
    class: 'bord',
    'data-c': 'image_retirer',
    title: t('im_retirer'),
    'aria-label': t('im_retirer'),
    onclick: () => void retirerImage([doc])
  }, pic('corbeille', 15)),
  zoneImage = h('div', { class: 'imagefiche' }, cadreImage, h('div', {}, bImage, bSansImage));
recevoirImage(zoneImage, () => [doc]);
function imager(id: string) {
  const f = fiches.get(id)!, a = !!f.image;
  zoneImage.hidden = f.genre === 'media' || (!a && (!estFiche(id) || lecture()));
  zoneImage.classList.toggle('pleine', a);
  poserPortrait(cadreImage, f);
  const n = t(a ? 'im_changer' : 'im_choisir');
  if (bImage.textContent !== n) bImage.replaceChildren(...(a ? [] : [pic('image', 16)]), n);
  bImage.hidden = lecture();
  bSansImage.hidden = !a || lecture();
}
const nom = h('div', { class: 'nomdoc' }),
  props = h('div', { class: 'bloc' }),
  pour = h('p', { class: 'note', hidden: true }),
  syn = h('textarea', {
    id: 'synopsis', class: 'cadre', 'aria-label': t('synopsis'), rows: 4, oninput: () => {
      if (doc) noter(doc, { synopsis: syn.value });
    }
  });
const compil = h('div', { class: 'bloc compil-doc' }); let compilOuverte = false;
const bloc = (c: Cle, ...e: Enfant[]) => h('div', { class: 'bloc' }, h('h3', {}, t(c)), ...e),
  cite = h('div', { class: 'bloc cite', hidden: true }),
  mene = h('div', { class: 'bloc cite', 'data-c': 'renvois', hidden: true }),
  fiche = [pour, zoneImage, bloc('synopsis', syn), cite, props, bloc('notes_travail', zoneNotes), mene, compil],
  details = h('dl');
export const date = (d: number) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'medium' });
export function brancherInspecteur(x: HoteInsp) {
  H = x;
  edNotes = new Editeur(zoneNotes, { cle: 'notes', ...x.editeur('notes') });
  cote.append(onglets, nom, corps);
}
export const editeurNotes = () => edNotes;
/** Ouvre l'onglet demandé, y place le clavier ; le même ordre, onglet déjà affiché, referme. */
export function montrerOnglet(o: Onglet, bascule = false, foyer = !bascule) {
  if (bascule && !cote.hidden && prefs.onglet === o) { fermerInsp(); return; }
  const large = largeurCote();
  prefs.onglet = o;
  if (largeurCote() !== large) void appliquer();
  prefs.inspecteurVisible = true;
  cote.hidden = false;
  document.body.classList.add('annexe');
  garderPrefs();
  doc = '';
  suivre();
  if (foyer) focusInsp();
}
export function fermerInsp() {
  prefs.inspecteurVisible = false;
  const dedans = cote.contains(document.activeElement);
  cote.hidden = true;
  garderPrefs();
  if (dedans) H.volet().focus();
}
export function focusInsp() {
  requestAnimationFrame(() => (prefs.onglet === 'fiche'
    ? syn
    : corps.querySelector<HTMLElement>('.inst,.ref')
    ?? corps.querySelector<HTMLElement>('button:not(:disabled)'))?.focus());
}
cote.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.defaultPrevented) {
    e.stopPropagation();
    H.volet().focus();
  }
});
let attente = 0;
const suivre = () => {
  if (cote.hidden || !S.P) return;
  attente ||= requestAnimationFrame(() => { attente = 0; void dessiner(); });
};
quand('courant', suivre);
quand('arbre', suivre);
quand('mots', suivre);
quand('choix', suivre);
quand('inst', () => { if (prefs.onglet === 'instantanes') suivre(); });
export const suivreInsp = suivre;
async function dessiner() {
  if (!S.P) return;
  const id = H.courant(), neuf = id !== doc;
  if (neuf && document.activeElement === syn) syn.blur();
  doc = fiches.has(id) ? id : '';
  const o = prefs.onglet, f = fiches.get(doc);
  const nn = f ? nbNotes(doc) : 0;
  if (f && S.avecInst.has(doc) && compteInst.id !== doc) void invoke<Inst[]>('instantanes', { id: doc }).then(l => {
    compteInst = { id, n: l.length };
    suivre();
  }).catch(() => { });
  const ni = !f || !S.avecInst.has(doc) ? 0 : compteInst.id === doc ? compteInst.n : 0;
  onglets.replaceChildren(...ONGLETS.map((x, i) => h('button', {
    type: 'button',
    role: 'tab',
    'aria-selected': x === o,
    'data-onglet': x,
    'data-n': i + 1,
    title: `${t(`i_${x}` as Cle)} (Alt+${i + 1})`,
    onclick: () => montrerOnglet(x)
  }, t(`on_${x}` as Cle), ((n: number) => n ? h('small', {}, String(n)) : null)(x === 'notes'
    ? nn
    : x === 'instantanes' ? ni : x === 'signets' ? f?.signets?.length ?? 0 : 0))));
  nom.replaceChildren(...(f ? [
    estRacine(doc) || lecture() ? icone(f, S.avecInst.has(doc)) : h('button', {
      type: 'button',
      'data-champ': 'icone',
      title: t('choisir_icone'),
      'aria-label': t('choisir_icone'),
      onclick: () => H.lancer('choisir_icone')
    }, icone(f, S.avecInst.has(doc))),
    h('span', {}, nomDe(doc)[0])
  ] : [t('aucun_document')]));
  if (!f) { corps.replaceChildren(); return; }
  if (o !== 'signets') quitterAcote();
  if (o === 'fiche') {
    if (corps.firstChild !== pour) corps.replaceChildren(...fiche, details);
    syn.readOnly = lecture();
    if (neuf) syn.value = f.synopsis; else mettre(syn, f.synopsis);
    imager(doc);
    proprietes(doc);
    citer(doc);
    renvoyer(doc);
    if (edNotes.ids[0] !== 'notes:' + doc) await edNotes.montrer(['notes:' + doc]);
  }
  else if (o === 'notes') notesBas(doc); else if (o === 'signets') montrerAcote(
    doc,
    corps
  ); else await instantanes(doc);
}
let compteInst = { id: '', n: 0 }; quand('inst', () => { compteInst = { id: '', n: 0 }; suivre(); });
/** Notes de bas de page du document, quand un volet montre son texte. */
const nbNotes = (id: string) => {
  const v = H.volet();
  return v.vue === 'texte' && v.ed.ids.includes(id)
    ? notesDe(v.ed.vue.state.doc, id).length + commentairesDoc(v.ed.vue.state.doc, id).length
    : 0;
};
/** Documents visés : la sélection si elle contient le document courant, sinon lui seul. */
const vises = (id: string) => S.contexte !== 'texte' && S.choix.has(id) && S.choix.size > 1 ? [
  ...S.choix
].filter(i => fiches.has(i)) : [
  id
];
let cleProps = '', idProps = '';
/** Rebâtit les propriétés ; le bouton ou le champ qui avait le clavier le retrouve, et une saisie en cours n'est pas perdue. */
function proprietes(id: string) {
  // Un champ en cours de frappe garde sa saisie ; s'il faut changer de document, elle est d'abord notée.
  const tape = document.activeElement as HTMLElement | null;
  if (tape?.classList.contains('champlibre') && props.contains(tape)) { if (id === idProps) return; tape.blur(); }
  idProps = id;
  const f = fiches.get(id)!,
    off = lecture(),
    l = vises(id),
    ici = document.activeElement as HTMLElement | null,
    foyer = props.contains(ici) || compil.contains(ici) ? ici!.dataset.champ ?? '' : '',
    saisie = props.querySelector<HTMLInputElement>('.motcle')?.value ?? '',
    part = progres(f), obj = texteObjectif(f.objectif), noeud = A.trouver(S.arbre, id),
    sous = noeud ? A.descendants(noeud).filter(i => i !== id && !estTrait(i)).length : 0;
  if (!foyer && props.childElementCount && cleProps === (cleProps = JSON.stringify([
    id,
    l,
    off,
    f,
    (['etiquettes', 'statuts', 'typesSection', 'motsCles'] as const).map(liste),
    S.P!.manifeste.reglages.structure,
    champsLibres(),
    A.place(S.arbre, id),
    sous,
    modelePour(id)
  ])))
    return;
  const ligne = (c: string, titre: Cle, faire: (e: Event) => void, ...v: Enfant[]) => h('button', {
    type: 'button',
    'data-champ': c,
    disabled: off,
    onclick: faire
  }, h('span', {}, t(titre)), h('b', {}, ...v)),
    bouton = (k: 'etiquettes' | 'statuts' | 'typesSection', c: 'etiquette' | 'statut' | 'typeSection', titre: Cle) => {
      const v = valeur(k, f[c]),
        deduit = c === 'typeSection' && !v
          ? valeur(
            'typesSection',
            typeResolu(
              S.arbre,
              S.P!.manifeste.racines.manuscrit,
              id,
              i => fiches.get(i),
              liste('typesSection'),
              S.P!.manifeste.reglages.structure ?? {}
            )
          )?.nom ?? '—'
          : '',
        b = ligne(c, titre, e => menuValeurs(e, k, c, l), v?.couleur && h('i', {
          class: 'puce',
          style: `background:${v.couleur}`
        }), h('span', {
          class: v ? '' : 'deduit'
        }, v?.nom ?? (deduit || t(c === 'etiquette' ? 'aucune' : 'aucun'))), pic('bas', 13));
      if (deduit) b.title = t('selon_structure_de', { n: deduit });
      return b;
    };
  const mc = liste('motsCles').filter(m => !f.motsCles.includes(m.id)), aj = h('input', {
    type: 'text',
    class: 'motcle',
    'data-champ': 'motsCles',
    placeholder: t('ajouter_mot_cle'),
    'aria-label': t('ajouter_mot_cle'),
    disabled: off,
    list: 'motscles',
    value: saisie,
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' && aj.value.trim()) {
        e.preventDefault();
        const v = aj.value.trim();
        aj.value = '';
        void ajouterMotCle(l, v);
      }
    }
  });
  // Le champ d'un mot-clé n'apparaît qu'au moment d'en ajouter un.
  aj.hidden = !saisie && foyer !== 'motsCles';
  aj.addEventListener('blur', () => { if (!aj.value.trim()) { aj.hidden = true; plusMc.hidden = false; } });
  const plusMc = h('button', {
    type: 'button',
    class: 'plusmc',
    'data-champ': 'plusmc',
    title: t('ajouter_mot_cle'),
    'aria-label': t('ajouter_mot_cle'),
    hidden: off || !aj.hidden,
    onclick: () => {
      aj.hidden = false;
      plusMc.hidden = true;
      aj.focus();
    }
  }, pic('plus', 14), ...(f.motsCles.length ? [] : [t('c_motsCles')]));
  const modele = f.genre === 'dossier' ? modelePour(id) : null;
  pour.hidden = l.length < 2;
  pour.textContent = t('pour_n', { n: l.length });
  props.replaceChildren(h('div', {
    class: 'props'
  }, bouton('etiquettes', 'etiquette', 'c_etiquette'), bouton('statuts', 'statut', 'c_statut'),
    ligne('objectif', 'c_objectif', () => H.objectif(id), h('span', {
      class: obj ? '' : 'deduit'
    }, obj ? t('objectif_sur', {
      n: f.mots,
      q: obj
    }) : t('aucun')), pic('bas', 13)), part && jauge(part[0], part[1] ? 'trop' : '', Math.floor(part[0] * 100) + ' %'),
    f.genre === 'dossier' && id !== S.P!.manifeste.racines.corbeille && id !== S.P!.manifeste.racines.modeles ? ligne(
      'modeleEnfants',
      'c_modele_enfants',
      e => menuDossier(e, l),
      h('span', {
        class: modele ? '' : 'deduit'
      }, modele ? nomDe(modele)[0] : t('mo_vide')),
      pic('bas', 13)
    ) : null),
    h('div', { class: 'puces' }, ...f.motsCles.map(m => {
      const v = valeur('motsCles', m);
      return v && h('span', {
        class: 'etiq'
      }, v.couleur && h('i', { class: 'puce', style: `background:${v.couleur}` }), v.nom, h('button', {
        type: 'button',
        'data-champ': 'mc-' + m,
        'aria-label': t('retirer', { n: v.nom }),
        disabled: off,
        onclick: () => void modifier(l, x => ({ motsCles: x.motsCles.filter(y => y !== m) }), 'motsCles')
      }, pic('fermer', 12)));
    }), plusMc, aj, h('datalist', { id: 'motscles' }, ...mc.map(m => h('option', { value: m.nom })))),
    champsLibres().length ? h('div', {
      class: 'bloc',
      style: 'margin-top:10px'
    }, h('h3', {}, t('l_champs')), h('div', { class: 'props' }, ...champsLibres().map(c => {
      const v = f.champs?.[c.id];
      if (c.genre === 'case')
        return h('label', {}, h('span', {}, c.nom), inter({
          'data-champ': c.id,
          checked: v === true,
          disabled: off,
          onchange: (e: Event) => void poserChamp(l, c.id, (e.target as HTMLInputElement).checked)
        }));
      if (c.genre === 'liste')
        return h('button', {
          type: 'button',
          'data-champ': c.id,
          disabled: off,
          onclick: (e: Event) => menuOptions(e, c, l, v)
        }, h('span', {}, c.nom), h('b', {}, h('span', {
          class: direChamp(c, v) ? '' : 'deduit'
        }, direChamp(c, v) || t('aucun')), pic('bas', 13)));
      const x = h('input', {
        type: c.genre === 'date' ? 'date' : 'text',
        class: 'champlibre' + (c.genre === 'date' && !v ? ' vide' : ''),
        'data-champ': c.id,
        value: String(v ?? ''),
        disabled: off,
        onchange: () => {
          const w = x.value.trim();
          if (l.length > 1 || w !== String(fiches.get(id)?.champs?.[c.id] ?? '')) void poserChamp(l, c.id, w);
        },
        onkeydown: (e: KeyboardEvent) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            x.blur();
          } else if (e.key === 'Escape') { e.stopPropagation(); x.value = String(v ?? ''); x.blur(); }
        }
      });
      return h('label', {}, h('span', {}, c.nom), x);
    }))) : '');
  const type = valeur(
    'typesSection',
    f.typeSection
  )?.nom ?? valeur(
    'typesSection',
    typeResolu(
      S.arbre,
      S.P!.manifeste.racines.manuscrit,
      id,
      i => fiches.get(i),
      liste('typesSection'),
      S.P!.manifeste.reglages.structure ?? {}
    )
  )?.nom ?? '—';
  compil.replaceChildren(h('button', {
    type: 'button', class: 'pliure', 'data-champ': 'compil', 'aria-expanded': String(compilOuverte), onclick: () => {
      compilOuverte = !compilOuverte;
      (compil.lastChild as HTMLElement).hidden = !compilOuverte;
      compil.firstElementChild!.setAttribute('aria-expanded', String(compilOuverte));
    }
  }, h(
    'span',
    {},
    t('c_compilation')
  ), h('small', {}, t(!dansManuscrit(id) ? 'compil_dehors' : f.inclureCompilation ? 'compil_oui' : 'compil_non', {
    n: type
  })), pic('droite', 13)),
    h('div', {
      class: 'props',
      hidden: !compilOuverte
    }, bouton('typesSection', 'typeSection', 'c_type'), h('label', {}, h('span', {}, t('inclure')), inter({
      name: 'inclure',
      'data-champ': 'inclure',
      checked: f.inclureCompilation,
      disabled: off,
      onchange: (e: Event) => void modifier(l, () => ({
        inclureCompilation: (e.target as HTMLInputElement).checked
      }), 'inclure')
    }))));
  details.replaceChildren(...[
    ['c_mots', f.mots.toLocaleString('fr-FR')],
    ['c_signes', f.signes.toLocaleString('fr-FR')],
    ...(sous ? [['c_sous', sous.toLocaleString('fr-FR')]] : []),
    ['c_cree', date(f.cree)],
    ['c_modifie', date(f.modifie)],
    ...(f.fichier ? [['c_fichier', f.fichier.nom]] : [])
  ].flatMap(([k, v]) => [h('dt', {}, t(k as Cle)), h('dd', {}, v)]));
  if (foyer)
    (props.querySelector<HTMLElement>(`[data-champ="${foyer}"]`)
      ?? compil.querySelector<HTMLElement>(`[data-champ="${foyer}"]`)
      ?? plusMc).focus({
        preventScroll: true
      });
}
// Ce que le livre dit d'une fiche. Le compte se refait quand un texte vient d'être écrit, jamais pendant la frappe.
let cleCite = '', attenteCite = 0, tourCite = 0;
const noms = h('input', {
  type: 'text', name: 'autresNoms', placeholder: t('autres_noms_aide'), 'aria-label': t('autres_noms'), oninput: () => {
    if (doc) noter(doc, { autresNoms: noms.value });
  }
}),
  citees = h('div', { class: 'insts' });
cite.append(h('h3', {}, t('cite_titre')), h('label', {
  class: 'nomsfiche'
}, h('span', {}, t('autres_noms')), noms), citees);
function citer(id: string) {
  const f = fiches.get(id)!, oui = estFiche(id);
  cite.hidden = !oui;
  if (!oui) { cleCite = ''; return; }
  noms.readOnly = lecture();
  if (document.activeElement !== noms || !cleCite.startsWith(id)) noms.value = f.autresNoms ?? '';
  const cle = [id, f.titre, f.autresNoms ?? '', ecritures()].join('|'), autre = !cleCite.startsWith(id);
  if (cle === cleCite) return;
  cleCite = cle;
  if (autre) citees.replaceChildren();
  clearTimeout(attenteCite);
  attenteCite = window.setTimeout(async () => {
    const n = ++tourCite;
    try {
      if (aEcrire()) await enregistrer();
      const l = await invoke<Citation[]>('citations', { id });
      if (n !== tourCite || doc !== id) return;
      const total = l.reduce((a, x) => a + x.n + x.liens, 0);
      citees.replaceChildren(h('p', {
        class: 'note',
        role: 'status'
      }, l.length ? t('cite_compte', {
        n: total,
        d: l.length
      }) : t('cite_nulle')), ...l.filter(x => fiches.has(x.id)).map(x => {
        const mot = /\x01([^\x02]*)\x02/.exec(x.extrait)?.[1] ?? '', aller = () => H.aller(x.id, mot);
        return h('div', {
          class: 'inst citee', tabIndex: 0, 'data-doc': x.id, onclick: aller, onkeydown: (e: KeyboardEvent) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              aller();
            }
          }
        }, h(
          'b',
          {},
          nomDe(x.id)[0],
          h('small', {}, x.n + x.liens > 1 ? String(x.n + x.liens) : '')
        ), h(
          'span',
          {},
          ...(x.extrait
            ? x.extrait.split(/(\x01[^\x02]*\x02)/).map(s => s.startsWith('\x01') ? h('mark', {}, s.slice(1, -1)) : s)
            : [
              t('cite_lien')
            ])
        ));
      }));
    } catch { /* une recherche impossible ne gêne pas la fiche */ }
  }, autre ? 40 : 600);
}
// Ce qui mène à ce document : liens posés dans un texte ou une note, et signets. Refait comme les citations, jamais à la frappe.
let cleMene = '', attenteMene = 0, tourMene = 0;
function renvoyer(id: string) {
  const cle = [id, ecritures(), S.annuler ?? '', fiches.size].join('|'), autre = !cleMene.startsWith(id);
  if (cle === cleMene) return;
  cleMene = cle;
  if (autre) mene.hidden = true;
  clearTimeout(attenteMene);
  attenteMene = window.setTimeout(async () => {
    const n = ++tourMene;
    try {
      if (aEcrire()) await enregistrer();
      // Une fiche dit déjà, plus haut, quels textes du manuscrit mènent à elle.
      const l = (await invoke<Renvoi[]>('renvois', { id })).filter(x => fiches.has(x.id)
        && (!estFiche(id) || x.signet || !dansManuscrit(x.id)));
      if (n !== tourMene || doc !== id) return;
      mene.hidden = !l.length;
      mene.replaceChildren(h('h3', {}, t('renvois')), h('div', { class: 'insts' }, ...l.map(x => h('button', {
        type: 'button', class: 'renvoi', 'data-doc': x.id, onclick: () => H.aller(x.id, '')
      }, icone(fiches.get(x.id)!, false), h('span', {}, nomDe(x.id)[0]), h('small', {}, [
        x.liens ? t('rv_liens', { n: x.liens }) : '',
        x.signet ? t('rv_signet') : ''
      ].filter(Boolean).join(', '))))));
    } catch { /* la fiche reste utile sans ses renvois */ }
  }, autre ? 60 : 600);
}
/** Un mot-clé inconnu est créé dans le projet, puis posé. */
export async function ajouterMotCle(ids: string[], nomM: string) {
  let v = liste('motsCles').find(m => m.nom.toLocaleLowerCase('fr') === nomM.toLocaleLowerCase('fr'));
  if (!v) {
    v = { id: 'mc-' + Math.random().toString(36).slice(2, 10), nom: nomM, couleur: '' };
    if (!await reglerProjet({ motsCles: [...liste('motsCles'), v] })) return;
  }
  const id = v.id;
  await modifier(ids, f => ({ motsCles: f.motsCles.includes(id) ? f.motsCles : [...f.motsCles, id] }), 'motsCles');
  suivreForce();
}
const suivreForce = () => { doc = ''; suivre(); };
export async function reglerProjet(r: object): Promise<boolean> {
  try {
    const m = await enFile(() => invoke<Manifeste>('regler', { reglages: r }));
    S.P!.manifeste = { ...m, arbre: S.arbre };
    dire('arbre', 'pied');
    return true;
  } catch (e) { avis(erreur(e)); return false; }
}
function notesBas(id: string) {
  const v = H.volet(),
    ici = v.vue === 'texte' && v.ed.ids.includes(id),
    l = ici ? notesDe(v.ed.vue.state.doc, id) : [],
    cs = ici ? commentairesDoc(v.ed.vue.state.doc, id) : [], media = fiches.get(id)?.genre === 'media';
  const item = (cl: string, faire: () => void, a: Record<string, unknown>, ...e: Enfant[]) => h('div', {
    class: 'inst ' + cl, tabIndex: 0, ...a, onclick: faire, onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        faire();
      }
    }
  }, ...e), passage = (de: number, a: number) => {
    const x = v.ed.vue.state.doc.textBetween(de, a, ' ', ' ').trim();
    return x.length > 90 ? x.slice(0, 88) + '…' : x;
  };
  if (!ici && !media) { corps.replaceChildren(h('p', { class: 'note' }, t('notes_ouvrir'))); return; }
  const geste = (c: 'commenter' | 'note') => h('button', {
    type: 'button',
    class: 'bord',
    'data-c': c,
    disabled: !ici || lecture(),
    onclick: () => H.lancer(c)
  }, pic('plus', 14), t(c === 'note' ? 'note_court' : 'commentaire')),
    titre = (c: Cle, b: Node) => h('div', { class: 'titrebloc' }, h('h3', {}, t(c)), b);
  // Replié, chaque commentaire et chaque note tient sur une ligne : on parcourt d'un regard un long chapitre annoté.
  corps.classList.toggle('courtes', prefs.notesCourtes);
  const plier = h('button', {
    type: 'button', class: 'pliure', 'data-c': 'replier', 'aria-expanded': !prefs.notesCourtes, onclick: () => {
      prefs.notesCourtes = !prefs.notesCourtes;
      garderPrefs();
      notesBas(id);
      corps.querySelector<HTMLElement>('.pliure')?.focus();
    }
  }, h('span', {}, t(prefs.notesCourtes ? 'nt_deplier' : 'nt_replier')), pic('droite', 13));
  corps.replaceChildren(cs.length + l.length ? plier : '', titre('commentaires', geste('commenter')), h('div', {
    class: 'insts'
  }, ...(cs.length ? cs.map(c => item('commente', () => {
    const s = v.ed.vue.state;
    v.ed.vue.dispatch(s.tr.setSelection(TextSelection.create(s.doc, Math.min(c.de + 1, c.a))).scrollIntoView());
    v.ed.vue.focus();
    ouvrirCommentaire(v.ed.vue, c, !lecture());
  }, { 'data-comm': c.id }, h('q', {}, passage(c.de, c.a)), h('span', {}, c.texte || t('commentaire_vide')))) : [
    h('p', { class: 'note' }, t('aucun_commentaire'))
  ])),
    titre('i_bas', geste('note')), h('div', {
      class: 'insts'
    }, ...(l.length
      ? l.map((n, i) => item(
        'notebas',
        () => ouvrirNote(v.ed.vue, n.pos),
        {},
        h('b', {}, `${i + 1}. `),
        n.texte || t('note_vide')
      ))
      : [
        h('p', { class: 'note' }, t('aucune_note'))
      ])));
}
async function instantanes(id: string) {
  let l: Inst[] = [];
  try { l = await invoke('instantanes', { id }); } catch (e) { avis(erreur(e)); }
  if (id !== doc || prefs.onglet !== 'instantanes') return;
  if (compteInst.id !== id || compteInst.n !== l.length) { compteInst = { id, n: l.length }; suivre(); }
  if (!l.some(i => i.id === instChoisi)) instChoisi = '';
  const agir = async (f: () => Promise<unknown>) => {
    try { await enFile(f); } catch (e) { avis(erreur(e)); }
    await instantanes(id);
  }, x = l.find(i => i.id === instChoisi), off = !x || lecture();
  corps.replaceChildren(h('button', {
    class: 'bord',
    onclick: () => H.lancer('prendre'),
    disabled: lecture()
  }, t('prendre')), h('button', {
    class: 'bord',
    'data-c': 'versions',
    onclick: () => H.lancer('versions_projet')
  }, t('versions_projet')), ...(l.length ? [] : [h('p', { class: 'note' }, t('aucun_instantane'))]),
    h('div', { class: 'insts' }, ...l.map(i => h('div', {
      class: 'inst' + (i.id === instChoisi ? ' choisi' : ''), tabIndex: 0, 'data-inst': i.id, onclick: () => {
        instChoisi = i.id;
        void instantanes(id);
      }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { instChoisi = i.id; void instantanes(id); } }
    }, i.titre || t('sans_nom'), h('small', {}, date(i.date))))),
    h('div', { class: 'actions' }, h('button', {
      class: 'bord', disabled: !x, onclick: async () => {
        const c = await invoke<Bloc[]>('lire_instantane', { doc: id, id: x!.id });
        const d = h('div', { class: 'ProseMirror', style: 'padding:0;max-width:520px' });
        d.append(DOMSerializer.fromSchema(schema).serializeFragment(section('apercu', c).content));
        montrerImages(d);
        await boite(`${x!.titre || t('sans_nom')} · ${t('apercu')}`, [
          d
        ], [{ cle: 'fermer', valeur: () => null, fort: true }]);
      }
    }, t('apercu').split(' ')[0]), h('button', {
      class: 'bord',
      'data-c': 'comparer',
      disabled: !x,
      onclick: () => void comparerInstantane(id, l, x!.id)
    }, t('comparer')),
      h('button', {
        class: 'bord',
        disabled: off,
        onclick: () => void retablirVersion(id, x!.id)
      }, t('restaurer_inst')),
      h('button', {
        class: 'bord', disabled: off, onclick: async () => {
          const v = await demander(t('nom_instantane'), x!.titre);
          if (v != null) await agir(() => invoke('renommer_instantane', { doc: id, id: x!.id, titre: v }));
        }
      }, t('renommer')),
      h('button', {
        class: 'bord', disabled: off, onclick: async () => {
          if (await confirmer(t('confirmer_suppr_inst'), 'supprimer')) {
            await agir(() => invoke('supprimer_instantane', { doc: id, id: x!.id }));
            if (l.length === 1) { S.avecInst.delete(id); dire('arbre'); }
          }
        }
      }, t('supprimer'))));
}
/** Texte restauré : dans l'éditeur qui l'affiche, Ctrl+Z revient en arrière ; ailleurs, simple mise à jour. */

