// Écran de compilation, sur toute la fenêtre : la sortie en haut, le contenu à gauche, le livre au centre, la présentation à droite.
// On clique dans le livre sur ce que l'on veut changer : ses réglages paraissent à droite (`presentation.ts`).
import { invoke } from './api.ts';
import { avis, cadre, confirmer, demander, h, menu, type Entree } from './dom.ts';
import { boutonsFenetre } from './fenetre.ts';
import { pic } from './icones.ts';
import { assurer, dansCorbeille, fiches, lecture, liste, nomDe, S, temoigner } from './etat.ts';
import {
  defaut, demande, miseEnPageDe, nomFichier, reprendre, SORTIES, type Apercu, type Bilan, type Format,
  type Montree, type Pages
} from './compilation.ts';
import * as O from './ouvertures.ts';
import * as R from './presentation.ts';
import { colonne } from './contenu.ts';
import { feuilleter } from './feuilleter.ts';
import type { Dessins } from './miniature.ts';
import { reglerProjet } from './inspecteur.ts';
import { collections, documentsDe } from './collections.ts';
import { importerMedias } from './dialogues.ts';
import { retailler } from './illustrations.ts';
import type { TailleImage } from './schema.ts';
import { erreur, t } from './textes.ts';

const T = t as (c: string, v?: Record<string, string | number>) => string;
/** Formats d'image que lisent toutes les liseuses. */
const COUVRE: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml'
};
/** Où mène un avertissement. */
const REMEDES: Record<string, R.Nom | 'contenu'> = {
  type_sans_mise_en_page: 'sortes',
  sans_auteur: 'livre',
  couverture_absente: 'fichier',
  remplacement_invalide: 'remplacements',
  css_invalide: 'fichier',
  css_ecarte: 'fichier',
  police_dehors: 'fichier',
  image_floue: 'image',
  livre_vide: 'contenu',
  medias_ignores: 'contenu'
};
const agir = async (f: () => Promise<void>) => { try { await f(); } catch (e) { avis(erreur(e)); } };

export async function compiler(selection: string[]): Promise<void> {
  if (!S.P || !await assurer()) return;
  let formats: Format[], variables: string[], familles: string[], dessins: Dessins;
  try {
    const [r, p] = await Promise.all([
      invoke<{ formats: Format[]; variables: string[]; dessins: Dessins }>('formats'),
      invoke<{ familles: string[] }>('polices', { police: 'serif' }).catch(() => ({ familles: [] }))
    ]);
    ({ formats, variables, dessins } = r);
    familles = p.familles;
  } catch (e) { avis(erreur(e)); return; }
  const P = S.P, m = P.manifeste, c = reprendre(m.reglages.compilation, i => fiches.has(i) && !dansCorbeille(i)),
    avant = JSON.stringify(c), types = () => liste('typesSection');
  // Une présentation personnelle absente de cet ordinateur est reprise de la copie gardée par le projet.
  for (const f of Object.values(c.copies)) if (!formats.some(x => x.id === f.id)) formats.push(f);
  for (const s of SORTIES) if (!formats.some(f => f.id === c.formats[s])) c.formats[s] = defaut().formats[s];
  O.verser(c, formats, types());
  const vivants = selection.filter(i => fiches.has(i));
  if (c.contenu.quoi === 'selection') {
    if (vivants.length) c.contenu.ids = vivants; else c.contenu.quoi = 'manuscrit';
  }
  // Les collections sont relues à l'ouverture : une recherche enregistrée a pu changer depuis.
  const colls = new Map<string, string[]>();
  try { for (const x of collections()) colls.set(x.id, await documentsDe(x)); } catch (e) { avis(erreur(e)); }
  if (c.contenu.quoi === 'collection') {
    const l = colls.get(c.contenu.collection ?? '');
    if (l) c.contenu.ids = l; else c.contenu = { ...c.contenu, quoi: 'manuscrit', ids: [], collection: undefined };
  }
  let images: Montree[] = [], suivre = false;
  let page: R.Page = { nom: 'tout' }, occupe = false, modifie = false, ferme = false, pages: Pages | null = null;
  const base = () => formats.find(f => f.id === c.formats[c.sortie])!, format = () => c.retouches[base().id] ?? base();

  // ——— Changer la présentation : une copie propre au projet, que l'on peut défaire, enregistrer ou abandonner ———
  interface Pas {
    id: string;
    f: Format | undefined;
    choix?: string;
    image?: { doc: string; rang: number; taille: TailleImage }
  }
  let faits: Pas[] = [], defaits: Pas[] = [], dernier = 0, dernierOu = '';
  const poser = (id: string, f: Format | undefined) => {
    const b = formats.find(x => x.id === id);
    if (f && b && !O.pareils(f, b)) c.retouches[id] = f; else delete c.retouches[id];
  };
  function regler(g: (f: Format) => void, redessine = true) {
    const { id } = base(),
      la = c.retouches[id], f = structuredClone(la ?? base()), ici = repere(document.activeElement ?? document.body);
    g(f);
    // Une frappe, ou la même touche pressée de suite, se défait d'un coup.
    if (Date.now() - dernier > 900 || dernierOu !== ici || !faits.length) faits.push({ id, f: la });
    if (faits.length > 200) faits.shift();
    [dernier, dernierOu, defaits] = [Date.now(), ici, []];
    poser(id, f);
    change(redessine);
  }
  /** La taille d'une image est dans son texte : elle s'y change, et l'aperçu la suit si elle change de page. */
  const tailler = (doc: string, rang: number, taille: TailleImage) => agir(async () => {
    if (!await retailler(doc, rang, taille)) return;
    images = images.map(x => x.doc === doc && x.rang === rang ? { ...x, taille } : x);
    suivre = true;
    change();
  });
  function defaire(de: Pas[], vers: Pas[]) {
    const x = de.pop();
    if (!x) return;
    if (x.image) {
      const { doc, rang, taille } = x.image, la = images.find(y => y.doc === doc && y.rang === rang);
      if (la) vers.push({ ...x, image: { doc, rang, taille: la.taille } });
      void tailler(doc, rang, taille);
      return;
    }
    if (x.choix) {
      vers.push({ ...x, choix: c.formats[c.sortie] });
      garder_ = vue.document();
      c.formats[c.sortie] = x.choix;
      dernier = 0;
      change();
      return;
    }
    vers.push({ id: x.id, f: c.retouches[x.id] });
    poser(x.id, x.f);
    dernier = 0;
    change();
  }
  const change = (redessine = true) => {
    modifie = true;
    if (redessine) peindre(); else garde();
    rafraichir();
    compter();
  };

  // ——— Le livre, au centre ———
  const vue = feuilleter({
    redemander: () => rafraichir(0),
    choisir: p => aller(R.pageDe(atelier, p)),
    nom: R.nomPrise,
    marges: () => page.nom === 'page' ? format().page : null,
    lignes: () => page.nom === 'texte' && c.sortie === 'pdf' && !!format().texte.grille,
    tourner: () => montrerDocument()
  });
  let minuterie = 0, enCours = false, encore = false, garder_ = '', premiere = true;
  const rafraichir = (ms = 160) => {
    clearTimeout(minuterie);
    // Dès maintenant, ce que l'on voit n'est plus à jour.
    vue.zone.setAttribute('aria-busy', 'true');
    minuterie = window.setTimeout(() => { minuterie = 0; void peindreApercu(); }, ms);
  };
  const couvertures = new Map<string, Promise<string>>(), couverture = async () => {
    const i = c.couverture, ext = i && fiches.get(i)?.fichier?.ext;
    if (c.sortie !== 'epub' || !i || !ext || !COUVRE[ext]) return '';
    if (!couvertures.has(i))
      couvertures.set(i, invoke<ArrayBuffer>('media', { id: i }).then(o => URL.createObjectURL(new Blob([o], {
        type: COUVRE[ext]
      }))).catch(() => ''));
    return couvertures.get(i)!;
  };
  /** Un seul rendu à la fois : ce qui change pendant qu'il travaille se rend juste après. */
  async function peindreApercu() {
    if (enCours) { encore = true; return; }
    enCours = true;
    try {
      do {
        encore = false;
        const sortie = c.sortie, f = format(), [a, couv] = await Promise.all([
          invoke<Apercu>('compiler_apercu', {
            demande: demande(c),
            format: f,
            vue: { ici: vue.debut(), pages }
          }), couverture()
        ]);
        if (ferme) return;
        if (encore) continue;
        dessinerAlertes(a.bilan);
        const autres = !O.pareils(a.images, images);
        images = a.images;
        if (autres && (page.nom === 'image' || page.nom === 'tout')) peindre();
        etat.textContent = a.genre === 'vide' ? '' : t('co_etat', { n: a.bilan.sections, mots: a.bilan.mots });
        await vue.poser(a, sortie, f, pages, couv);
        if (ferme) return;
        // On s'installe sur le premier chapitre, puis sur le texte que l'on regardait si la sortie change.
        const vise = premiere ? premierChapitre() : garder_;
        if (vise) vue.voir(vise);
        premiere = false;
        garder_ = '';
        if (suivre && page.nom === 'image') void vue.viser(R.priseDe(atelier, page));
        suivre = false;
      } while (encore);
    } catch (e) {
      if (!ferme) { vue.dire(erreur(e)); alertes.replaceChildren(); }
    } finally {
      enCours = false;
      if (!minuterie && !encore) vue.zone.removeAttribute('aria-busy');
    }
    if (encore) void peindreApercu();
  }
  const premierChapitre = () => {
    const ch = O.chapitreDe(format());
    for (const v of gauche_.visites()) if (fiches.get(v.id)!.inclureCompilation) {
      const y = types().find(x => x.id === v.type);
      if (y && miseEnPageDe(format(), y.id, y.nom) === ch) return v.id;
    }
    return '';
  };
  // Le livre imprimé se compose en entier, à part, une fois les réglages posés : c'est ce qui donne ses numéros de page.
  let minuterieC = 0, comptage = false, aCompter = false;
  function compter(ms = 700) {
    clearTimeout(minuterieC);
    if (!R.pagine(atelier)) { pages = null; return; }
    minuterieC = window.setTimeout(async () => {
      if (comptage) { aCompter = true; return; }
      comptage = true;
      aCompter = false;
      const p = await invoke<Pages>('compiler_pages', { demande: demande(c), format: format() }).catch(() => null);
      comptage = false;
      if (ferme) return;
      if (aCompter) { compter(0); return; }
      if (!R.pagine(atelier)) return;
      const change = !O.pareils(p, pages);
      pages = p?.total ? p : null;
      vue.compter(pages);
      if (page.nom === 'page') peindre();
      // Les folios de l'extrait et de la table se lisent dans ce compte.
      if (change && pages) rafraichir(0);
    }, ms);
  }
  function dessinerAlertes(b: Bilan) {
    const par = new Map<string, Bilan['alertes']>();
    for (const a of b.alertes) par.set(a.code, [...(par.get(a.code) ?? []), a]);
    const lignes: HTMLElement[] = [];
    for (const [code, l] of par) {
      for (const a of l.slice(0, 3))
        lignes.push(h('p', {
          'data-code': code
        }, '⚠ ', T(`al_${code}`, {
          d: a.detail,
          n: code === 'medias_ignores' ? Number(a.detail) : a.n
        }), REMEDES[code] && h('button', { type: 'button', onclick: () => voir(REMEDES[code]) }, t('al_voir'))));
      if (l.length > 3) lignes.push(h('p', {}, t('al_autres', { n: l.length - 3 })));
    }
    alertes.replaceChildren(...lignes);
    bCompiler.disabled = occupe || par.has('livre_vide');
  }
  /** Mène au réglage dont parle un avertissement. */
  function voir(o: R.Nom | 'contenu') {
    if (o !== 'contenu') aller(o === 'image' ? R.pageFloue(atelier) : { nom: o });
    const doc = o === 'image' && R.texteDeLImage(atelier, page);
    if (doc && !vue.tient(doc)) { suivre = true; vue.voir(doc); }
    (o === 'contenu' ? docus : corps).querySelector<HTMLElement>('input,select,button')?.focus();
  }

  // ——— Présentation ———
  const comptes = () => {
    const n = new Map<string, number>();
    for (const v of gauche_.visites())
      if (fiches.get(v.id)!.inclureCompilation) n.set(v.type, (n.get(v.type) ?? 0) + 1);
    const an = c.annexes[c.sortie];
    if ((an?.liminaires || an?.finales) && types().some(x => x.id === 'liminaire'))
      n.set('liminaire', (n.get('liminaire') ?? 0) + 1);
    return n;
  }, exemple = (type: string) => {
    for (const v of gauche_.visites()) if (v.type === type) return nomDe(v.id)[0];
    return '';
  };
  const atelier: R.Atelier = {
    c,
    format,
    presentations: () => formats.map(f => c.retouches[f.id] ?? f),
    choisir: id => choisir(id),
    regler,
    change,
    aller,
    familles,
    variables,
    dessins,
    comptes,
    lecture: lecture(),
    page: () => page, pages: () => pages?.total ?? null, images: () => images,
    retailler: (i, taille) => {
      if (i.rang === null) return;
      const { doc, rang } = i;
      faits.push({ id: base().id, f: undefined, image: { doc, rang, taille: i.taille } });
      [dernier, defaits] = [0, []];
      void tailler(doc, rang, taille);
    }, projet: { titre: m.titre, auteur: m.auteur },
    get types() { return types(); },
    async image() {
      let u = '';
      await agir(async () => {
        const [chemin] = await invoke<string[]>('choisir_fichiers', { titre: t('si_image'), media: true });
        if (chemin) u = await invoke<string>('ornement_lire', { chemin });
      });
      if (!u) return null;
      const k = 'i' + Math.random().toString(36).slice(2, 10);
      // L'image attend l'ornement qui la montre : le noyau retire celles que rien ne montre.
      const { id } = base(), f = structuredClone(format());
      c.retouches[id] = { ...f, images: { ...f.images, [k]: u } };
      return `image:${k}`;
    },
    couverture: {
      get noms() {
        return [...fiches.values()].filter(f => COUVRE[f.fichier?.ext ?? ''] && !dansCorbeille(f.id)).map(f => [
          f.id,
          nomDe(f.id)[0]
        ] as const);
      },
      choisir: () => void agir(async () => {
        const x = await invoke<string[]>('choisir_fichiers', { titre: t('li_image'), media: true });
        const [i] = x.length ? await importerMedias(x.slice(0, 1)) : [];
        if (i && COUVRE[fiches.get(i)?.fichier?.ext ?? '']) c.couverture = i; else if (i) avis(t('li_image_non', {
          r: nomDe(m.racines.recherche)[0]
        }), 8000);
        change();
      })
    }
  };
  function aller(p: R.Page) {
    // Une sorte de texte est toujours choisie : la première qui sert.
    if (p.nom === 'sortes' && !p.quoi) {
      const n = comptes();
      p = { ...p, quoi: (types().find(x => n.get(x.id)) ?? types()[0])?.id };
    }
    const autre = p.nom !== page.nom || p.quoi !== page.quoi || p.mep !== page.mep, vieux = page.nom;
    page = p;
    peindre();
    if (!autre) return;
    corps.scrollTop = 0;
    const champ = R.champDe(p);
    if (champ) corps.querySelector<HTMLElement>(`[name=${champ}]`)?.focus();
    else if (vieux !== p.nom && droite.contains(document.activeElement) === false) corps.querySelector<HTMLElement>(
      'input,select,button'
    )?.focus({ preventScroll: true });
    void vue.viser(R.priseDe(atelier, p), p.nom !== 'ouvertures' && (p.nom !== 'livre' || !!p.quoi));
  }
  const nouvelleSorte = () => agir(async () => {
    const nom = await demander(t('se_nouvelle'));
    if (!nom) return;
    if (types().some(x => x.nom.toLowerCase() === nom.toLowerCase())) { avis(t('se_deja', { n: nom })); return; }
    const y = { id: 'ts-' + Math.random().toString(36).slice(2, 10), nom, couleur: '' };
    if (!await reglerProjet({ typesSection: [...types(), y] })) return;
    // Elle part de celle que l'on regardait.
    const de = types().find(x => x.id === page.quoi);
    regler(f => {
      const x = (de && miseEnPageDe(f, de.id, de.nom)) ?? O.chapitreDe(f);
      if (x) O.associer(f, y, x.id);
    }, false);
    aller({ nom: 'sortes', quoi: y.id });
  });

  // ——— Enregistrer, dupliquer, échanger ———
  const prendre = (id: string) => {
    garder_ = vue.document();
    c.formats[c.sortie] = id;
    [faits, defaits] = [[], []];
    change();
  }, choisir = (id: string) => {
    const choix = c.formats[c.sortie];
    if (id === choix) return;
    faits.push({ id: choix, f: undefined, choix });
    [dernier, defaits] = [0, []];
    garder_ = vue.document();
    c.formats[c.sortie] = id;
    change();
  }, ajouter = (f: Format) => { formats = [...formats.filter(x => x.id !== f.id), f]; },
    ecrire = (f: Format) => agir(async () => {
      const { id } = base(), g = await invoke<Format>('format_enregistrer', { format: f });
      ajouter(g);
      for (const s of SORTIES) if (c.formats[s] === id) c.formats[s] = g.id;
      delete c.retouches[id];
      [faits, defaits] = [[], []];
      change();
      avis(t('fo_enregistree', { n: g.nom }));
    }), sousUnNom = async () => {
      const b = base(), nom = await demander(t('fo_nom'), b.integre ? t('fo_copie', { n: b.nom }) : b.nom);
      if (nom) await ecrire({ ...format(), id: '', integre: false, nom });
    };
  /** Un menu sous un bouton. */
  const derouler = (b: HTMLElement, l: (Entree | '-')[]) => {
    const r = b.getBoundingClientRect();
    menu(r.left, r.bottom + 4, l, undefined, b);
  };
  const enregistrer = (e: Event) => {
    const b = base();
    if (b.integre) { void sousUnNom(); return; }
    derouler(e.currentTarget as HTMLElement, [
      {
        nom: t('fo_maj', { n: b.nom }),
        faire: () => void ecrire(format())
      }, { nom: t('fo_sous'), faire: () => void sousUnNom() }
    ]);
  }, revenir = () => {
    const { id } = base(), f = c.retouches[id];
    if (!f) return;
    faits.push({ id, f });
    dernier = 0;
    poser(id, undefined);
    change();
    avis(t('fo_revenue'), 8000, { nom: t('annuler'), faire: () => { if (!ferme) { poser(id, f); change(); } } });
  }, gerer = (e: Event) => {
    const f = format(), b = base();
    derouler(e.currentTarget as HTMLElement, [
      {
        nom: t('fo_dupliquer'), faire: () => void agir(async () => {
          const g = await invoke<Format>('format_enregistrer', {
            format: { ...f, id: '', integre: false, nom: t('fo_copie', { n: b.nom }) }
          });
          ajouter(g);
          prendre(g.id);
        })
      },
      {
        nom: t('renommer'), off: b.integre, faire: () => void agir(async () => {
          const nom = await demander(t('fo_nom'), b.nom);
          if (!nom || nom === b.nom) return;
          ajouter(await invoke<Format>('format_enregistrer', { format: { ...b, nom } }));
          if (c.retouches[b.id]) c.retouches[b.id].nom = nom;
          change();
        })
      }, '-',
      {
        nom: t('fo_importer'), faire: () => void agir(async () => {
          const chemin = await invoke<string | null>('dialogue', { genre: 'format', titre: t('fo_importer'), nom: '' });
          if (!chemin) return;
          const g = await invoke<Format>('format_importer', { chemin });
          ajouter(g);
          prendre(g.id);
        })
      },
      {
        nom: t('fo_exporter'), faire: () => void agir(async () => {
          const chemin = await invoke<string | null>('dialogue', {
            genre: 'nouveau',
            titre: t('fo_exporter'),
            nom: `${b.nom}.catulla-format`
          });
          if (chemin) { await invoke('format_exporter', { format: f, chemin }); avis(t('copie_faite')); }
        })
      }, '-',
      {
        nom: t('fo_supprimer'), off: b.integre, faire: () => void agir(async () => {
          if (!await confirmer(t('fo_supprimer_oui', { n: b.nom }), 'supprimer')) return;
          await invoke('format_supprimer', { id: b.id }).catch(e => {
            if ((e as { code?: string }).code !== 'introuvable') throw e;
          });
          formats = formats.filter(x => x.id !== b.id);
          delete c.copies[b.id];
          delete c.retouches[b.id];
          for (const s of SORTIES) if (c.formats[s] === b.id) c.formats[s] = defaut().formats[s];
          prendre(c.formats[c.sortie]);
        })
      }
    ]);
  };

  // ——— Dessiner ———
  const gauche = h('section', { class: 'cote', 'aria-label': t('oc_contenu') }),
    droite = h('section', { class: 'cote reglage', 'aria-label': t('co_format') }),
    docus = h('div', { class: 'corps' }), corps = h('div', { class: 'corps' }), bas = h('div', { class: 'garde' }),
    cartes = h('div', { class: 'cartes', hidden: true }),
    aideCartes = h('p', { class: 'pied', hidden: true }, t('se_cliquez')),
    bCompiler = h('button', { type: 'button', class: 'fort', onclick: () => void produire() }),
    alertes = h('div', { class: 'alertes', role: 'status', 'aria-live': 'polite' }),
    etat = h('p', { class: 'note etat' }),
    gauche_ = colonne({
      c, m, vivants, colls, types, change, voir: id => {
        if (page.nom === 'sortes') aller({ nom: 'tout' });
        if (!vue.voir(id)) avis(t('co_dehors'));
      }
    });
  function montrerDocument() {
    const i = vue.document();
    for (const x of docus.querySelectorAll<HTMLElement>('.docu')) {
      const la = x.dataset.id === i;
      if (la && !x.classList.contains('ici')) x.scrollIntoView({ block: 'nearest' });
      x.classList.toggle('ici', la);
    }
  }
  // Un réaffichage garde le focus sur le même champ : on règle au clavier sans repartir du début.
  const CHAMPS = 'input,select,textarea,button', repere = (e: Element) => [
    e.tagName, e.getAttribute('name'), ...[
      '[data-cle]', '[data-id]', '[data-tuile]', '[data-rubrique]', '[data-sorte]'
    ].map(
      s => Object.values(e.closest<HTMLElement>(s)?.dataset ?? {}).join()
    )
  ].join('|');
  const garde = () => {
    const b = base(), r = !!c.retouches[b.id];
    bas.hidden = !r;
    if (r) bas.replaceChildren(h('span', {}, t('fo_modifiee', { n: b.nom })), h('button', {
      type: 'button', 'data-cle': 'fo_enregistrer', title: t('fo_aide'), onclick: enregistrer
    }, t('fo_enregistrer')), h('button', {
      type: 'button',
      class: 'rond',
      'data-cle': 'fo_revenir',
      'aria-label': t('fo_revenir'),
      title: t('fo_revenir'),
      onclick: revenir
    }, pic('retablir', 16)));
  };
  function peindre() {
    const a = document.activeElement,
      zones = [gauche, droite, cartes], dans = a && zones.some(z => z.contains(a)) ? repere(a) : '',
      memes = (r: string) => zones.flatMap(z => [
        ...z.querySelectorAll<HTMLElement>(CHAMPS)
      ]).filter(e => repere(e) === r),
      rang = dans ? memes(dans).indexOf(a as HTMLElement) : -1,
      hauts = [docus.scrollTop, corps.scrollTop, cartes.scrollTop];
    const [quoi, documents, annexes] = gauche_.contenu();
    docus.replaceChildren(...documents);
    gauche.replaceChildren(h('div', {
      class: 'titrecol'
    }, h('h3', {}, t('oc_contenu')), quoi[0]), docus, etat, h('div', { class: 'piedcol' }, ...annexes));
    const parent = R.parentDe(page);
    corps.replaceChildren(...R.corpsDe(atelier, page));
    corps.dataset.page = page.nom;
    bCompiler.replaceChildren(pic('exporter', 18), T(`lancer_${c.sortie}`));
    droite.replaceChildren(page.nom === 'tout' ? h('div', {
      class: 'titrecol'
    }, h('h3', {}, t('co_format')), h('button', {
      type: 'button',
      class: 'rond',
      'data-cle': 'fo_gerer',
      'aria-label': t('fo_gerer'),
      title: t('fo_gerer'),
      'aria-haspopup': 'menu',
      onclick: gerer
    }, pic('points', 17))) : h('div', { class: 'titrecol sous' }, h('button', {
      type: 'button', class: 'rond', 'data-cle': 'co_retour',
      'aria-label': parent.nom === 'tout' ? t('co_toute') : R.titreDe(atelier, parent),
      title: parent.nom === 'tout' ? t('co_toute') : R.titreDe(atelier, parent), onclick: () => aller(parent)
    }, pic('gauche', 17)), h('h3', {}, R.titreDe(atelier, page))), corps, h('div', {
      class: 'lancer'
    }, bas, bCompiler));
    garde();
    const enCartes = page.nom === 'sortes';
    if (enCartes) cartes.replaceChildren(...R.cartes(atelier, page, exemple, () => void nouvelleSorte()));
    for (const x of [cartes, aideCartes]) x.hidden = !enCartes;
    for (const x of [vue.zone, vue.pied]) x.hidden = enCartes;
    if (dans) memes(dans)[rang]?.focus({ preventScroll: true });
    [docus.scrollTop, corps.scrollTop, cartes.scrollTop] = hauts;
    montrerDocument();
    vue.marquer();
  }

  // ——— Compiler ———
  const garder = async () => {
    c.copies = Object.fromEntries(formats.filter(x => !x.integre && SORTIES.some(s => c.formats[s] === x.id)).map(x => [
      x.id,
      x
    ]));
    for (const k of Object.keys(c.retouches)) if (!formats.some(f => f.id === k)) delete c.retouches[k];
    if (!lecture() && S.P === P && modifie && JSON.stringify(c) !== avant) await reglerProjet({ compilation: c });
  };
  const produire = () => agir(async () => {
    if (occupe) return;
    const nom = nomFichier(c.livre.titre || m.titre, c.sortie);
    let chemin = await invoke<string | null>('dialogue', { genre: 'nouveau', titre: t('compiler'), nom });
    if (!chemin) return;
    if (!/\.[a-z0-9]{2,5}$/i.test(chemin)) chemin += `.${c.sortie}`;
    occupe = true; bCompiler.disabled = true; bCompiler.textContent = t('co_encours');
    try {
      if (!await assurer()) return;
      await invoke<Bilan>('compiler', { demande: demande(c), format: format(), chemin });
      modifie = true;
      temoigner('livre_produit');
      d.dispatchEvent(new Event('fermer'));
      avis(t('co_fait', { n: chemin.split('/').at(-1)! }), 12000, {
        nom: t('co_ouvrir'),
        faire: () => void agir(() => invoke('ouvrir_compile', { chemin }))
      });
    } finally {
      occupe = false;
      bCompiler.disabled = false;
      bCompiler.replaceChildren(pic('exporter', 18), T(`lancer_${c.sortie}`));
    }
  });
  let d!: HTMLDialogElement;
  const fini = cadre<null>(t('compiler').replace('…', ''), 'compiler', (fin, x) => {
    d = x;
    return h('form', {
      onsubmit: (e: Event) => e.preventDefault(), onkeydown: (e: KeyboardEvent) => {
        const k = e.key.toLowerCase(),
          saisie = (e.target as Element).matches('input:not([type=checkbox],[type=radio],[role=spinbutton]),textarea');
        if (saisie || !(e.ctrlKey || e.metaKey) || e.altKey || !['z', 'y'].includes(k)) return;
        e.preventDefault();
        e.stopPropagation();
        if (k === 'z' && !e.shiftKey) defaire(faits, defaits); else defaire(defaits, faits);
      }
    }, h('div', {
      class: 'bandeau'
    }, h('div', {}, h('button', {
      type: 'button',
      class: 'retour',
      'data-cle': 'fermer',
      title: `${t('fermer')} (${t('touche_echap')})`,
      'aria-label': t('fermer'),
      onclick: () => fin(null)
    }, pic('gauche', 17), h('span', {}, m.titre)), h('h2', {}, t('compiler').replace('…', ''))),
      h('div', {
        class: 'sorties',
        role: 'radiogroup',
        'aria-label': t('co_fichier')
      }, h('span', {
        class: 'dequoi',
        'aria-hidden': 'true'
      }, t('co_fichier_mot')), ...SORTIES.map(s => h('label', {
        'data-sortie': s,
        title: T(`so_${s}_aide`)
      }, h('input', {
        type: 'radio', name: 'sortie', checked: s === c.sortie, 'aria-label': T(`so_${s}`), onchange: () => {
          garder_ = vue.document();
          c.sortie = s;
          pages = null;
          [faits, defaits] = [[], []];
          // Une page de réglages qui n'existe pas pour cette sortie laisse la place à la liste.
          if (!R.existe(atelier, page)) page = { nom: 'tout' };
          change();
        }
      }), T(`sc_${s}`), h('small', {}, '.' + s)))), h('div', {}, boutonsFenetre())), h('div', {
        class: 'compil'
      }, gauche, h('div', { class: 'milieu' }, vue.zone, cartes, alertes, vue.pied, aideCartes), droite));
  });
  peindre();
  d.querySelector<HTMLElement>('[name=sortie]:checked')?.focus();
  rafraichir(0);
  compter(1200);
  await fini;
  ferme = true;
  clearTimeout(minuterie);
  clearTimeout(minuterieC);
  vue.fermer();
  for (const u of couvertures.values()) void u.then(x => { if (x) URL.revokeObjectURL(x); });
  await garder();
}
