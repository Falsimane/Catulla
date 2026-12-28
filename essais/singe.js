// Gestes au hasard, longtemps : après chacun, tous les mots du projet sont relus sur le disque. Aucun ne doit manquer, ni l'affichage mentir.
// usage : PARTIE=GRAINE[:GESTES[:plan]] essais/lancer.sh essais/singe.js   Une graine rejoue la même suite de gestes. « plan » : surtout le plan.
(async () => {
  const { K, A, S, planter, rac, para, dors, pointeur, touche, fin, pret, invoke, vrai, note, $, $$ } = outils();
  await pret();
  const [g, n] = (window.__partie || '1').split(':').map(Number),
    N = n || 250, surtout = /:plan$/.test(window.__partie);
  let etat = g * 2654435761 >>> 0;
  const alea = k => {
    etat ^= etat << 13;
    etat >>>= 0;
    etat ^= etat >>> 17;
    etat ^= etat << 5;
    etat >>>= 0;
    return etat % k;
  }, un = l => l[alea(l.length)];
  let mot = 0;
  const neuf = () => `q${++mot}z`, phrase = k => Array.from({ length: k }, neuf).join(' ');
  await planter(rac().manuscrit, Array.from({ length: 3 }, (_, i) => [
    `Partie ${i}`,
    {},
    Array.from({ length: 4 }, (_, j) => [
      `Scène ${i}.${j}`,
      {
        contenu: [para(phrase(6)), para(phrase(9)), para(phrase(3))],
        notes: [para(phrase(2))],
        synopsis: phrase(2)
      }
    ])
  ]));

  const texteDe = b => (b.text ?? '') + (b.content ?? []).map(texteDe).join('') + (b.attrs?.contenu
    ? b.attrs.contenu.map(texteDe).join(' ')
    : ''),
    blocs = l => l.map(texteDe).join('\n');
  /** Tout ce que le disque contient, corbeille comprise. */
  const lire = async () => {
    // Sous forte charge, une touche peut arriver pendant la relecture : le document est alors de nouveau à écrire, et l'on relit.
    for (let i = 0; ; i++) {
      const r = await lireUneFois();
      await dors(8);
      if (!K.sales.size || i > 40) return r;
    }
  };
  const lireUneFois = async () => {
    if (!await K.enregistrer()) throw Error('enregistrement refusé : ' + S.echec);
    const ids = A.aplatir(S.arbre).map(x => x.id), l = await invoke('lire_plusieurs', { ids });
    return {
      ids,
      docs: new Map(l.map(d => [d.id, blocs(d.contenu)])),
      mots: l.flatMap(d => (blocs(d.contenu) + ' ' + blocs(d.notes) + ' ' + d.synopsis).match(/q\d+z/g) ?? []).sort()
    };
  };
  /** Mots des versions gardées : un texte retouché après une opération annulée s'y retrouve. */
  const dansVersions = async () => {
    const l = await invoke('versions'), s = new Set();
    for (const v of l)
      for (const x of blocs(await invoke('lire_instantane', { doc: v.doc, id: v.id })).match(/q\d+z/g) ?? []) s.add(x);
    return s;
  };
  const absents = async (a, b) => {
    const la = new Set(b), l = [...new Set(a)].filter(x => !la.has(x));
    if (!l.length) return l;
    const v = await dansVersions();
    return l.filter(x => !v.has(x));
  };
  const moins = (a, b) => {
    const m = new Map();
    for (const x of b) m.set(x, (m.get(x) ?? 0) + 1);
    return a.filter(x => { const k = m.get(x) ?? 0; if (k) m.set(x, k - 1); return !k; });
  };
  const egaux = (a, b) => !moins(a.mots, b.mots).length && !moins(b.mots, a.mots).length;
  const ids = (o = {}) => A.aplatir(S.arbre).map(x => x.id).filter(i => {
    const h = A.ancetres(S.arbre, i)[0] ?? i, r = rac();
    return !Object.values(r).includes(i) && (o.jete ? h === r.corbeille : h === r.manuscrit || h === r.recherche);
  });
  const calme = async () => { await K.operer(() => null); await K.enregistrer(); await dors(8); };
  const cmd = async c => { await K.C[c].faire(); await calme(); };
  const fermerTout = () => {
    $$('dialog').forEach(d => d.dispatchEvent(new Event('fermer')));
    $('.menu')?.fin?.();
    const s = $('#arbre input');
    s?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  };
  const texte = async () => {
    const v = K.actif();
    if (v.vue !== 'texte') await v.regarder('texte');
    if (!v.ed.ids.length) await K.ouvrir(un([...ids(), rac().manuscrit]));
    v.focus();
    S.contexte = 'texte';
    return K.actif().ed;
  };
  /** Une sélection de texte, même quand c'est une image qui est choisie. */
  const choixTexte = e => Object.getPrototypeOf(e.vue.state.selection.constructor).atStart(e.vue.state.doc).constructor;
  /** Une place au hasard dans le texte affiché. */
  const poserCurseur = async (long = 0) => {
    const e = await texte(), d = e.vue.state.doc, p = [];
    d.descendants((x, q) => { if (x.isTextblock) p.push([q + 1, q + 1 + x.content.size]); return !x.isTextblock; });
    const [a, b] = un(p), de = a + alea(b - a + 1), T = choixTexte(e);
    const fin = long ? Math.min(d.content.size - 2, de + alea(long)) : de;
    e.vue.dispatch(e.vue.state.tr.setSelection(T.between(d.resolve(de), d.resolve(fin))));
    e.vue.focus();
    return e;
  };
  const prendre = async (k, o) => {
    const l = ids(o);
    if (!l.length) return false;
    const p = Array.from({ length: k }, () => un(l));
    K.choisir(p[0]);
    for (const i of p.slice(1)) if (!S.choix.has(i)) K.choisir(i, 'bascule');
    S.contexte = 'arbre';
    return true;
  };
  const points = await new Promise(r => {
    const c = document.createElement('canvas');
    c.width = 60;
    c.height = 40;
    c.toBlob(r, 'image/png');
  }), depot = await invoke('deposer_image', new Uint8Array(await points.arrayBuffer())),
    TAILLES = ['petite', 'moyenne', 'grande', 'page'];
  // Chaque geste dit ce qu'il a le droit de changer : rien, un ajout, un retrait, ou des copies.
  const gestes = {
    taper: [14, 'ajout', async () => {
      const e = await poserCurseur();
      for (const c of ` ${neuf()} `) await touche(c);
      return e;
    }],
    resumer: [4, 'ajout', async () => {
      const l = ids();
      if (!l.length) return;
      const i = un(l);
      K.noter(i, { synopsis: `${K.fiches.get(i).synopsis} ${neuf()}`.trim() });
    }],
    image: [5, 'ajout', async () => {
      const e = await texte(), d = e.vue.state.doc, l = [], { image } = e.vue.state.schema.nodes;
      d.forEach((s, p) => s.forEach((b, q) => { if (b.isTextblock) l.push(p + 1 + q + b.nodeSize); }));
      if (!l.length) return;
      const legende = alea(3) ? [e.vue.state.schema.text(neuf())] : [];
      e.vue.dispatch(e.vue.state.tr.insert(un(l), image.create({
        src: depot.id, ext: depot.ext, taille: un(TAILLES), desc: 'x', l: 60, h: 40
      }, legende)));
    }],
    retailler: [3, 'rien', async () => {
      const e = await texte(), l = [];
      e.vue.state.doc.descendants((x, q) => { if (x.type.name === 'image') l.push(q); return !x.isTextblock; });
      if (l.length) e.vue.dispatch(e.vue.state.tr.setNodeAttribute(un(l), 'taille', un(TAILLES)));
    }],
    alinea: [5, 'rien', async () => {
      const e = await texte(), d = e.vue.state.doc, p = [];
      d.descendants((x, q) => {
        if (x.isTextblock) for (const m of x.textContent.matchAll(/ /g)) p.push(q + 2 + m.index);
        return !x.isTextblock;
      });
      if (!p.length) return;
      e.vue.dispatch(e.vue.state.tr.setSelection(choixTexte(e).create(d, un(p))));
      await touche('Return');
    }],
    couper: [5, 'retrait', async () => { await poserCurseur(60); await touche('BackSpace'); }],
    coudre: [4, 'colle', async () => {
      const e = await texte(), l = [];
      e.vue.state.doc.descendants((x, q) => { if (x.isTextblock) l.push(q + 1); return !x.isTextblock; });
      e.vue.dispatch(e.vue.state.tr.setSelection(choixTexte(e).create(e.vue.state.doc, un(l))));
      await touche('BackSpace');
    }],
    // Balayer à la souris, parfois hors du texte ou de la fenêtre, et parfois sans lâcher où l'on croit.
    balayer: [6, 'rien', async () => {
      const e = await texte(), r = e.zone.getBoundingClientRect(), hasard = () => [
        r.left - 60 + alea(r.width + 120), r.top - 70 + alea(r.height + 140)
      ];
      e.vue.dispatch(e.vue.state.tr.setSelection(choixTexte(e).near(e.vue.state.doc.resolve(1))));
      let p = [r.left + r.width * (30 + alea(40)) / 100, r.top + r.height * (10 + alea(80)) / 100];
      await pointeur('va', ...p, false);
      await pointeur('appui', ...p);
      for (let k = 1 + alea(5); k > 0; k--) await pointeur('va', ...(p = hasard()));
      if (alea(4) === 0) await dors(120);
      await pointeur('lache', ...p, true);
      if (e.balayage.tenu) throw Error('la souris tient encore le texte');
    }],
    gras: [3, 'rien', async () => { await poserCurseur(40); await cmd('gras'); }],
    style: [3, 'rien', async () => { await poserCurseur(40); await cmd(un(['citation', 'titre', 'corps', 'vers'])); }],
    ouvrir: [8, 'rien', async () => { await K.ouvrir(un([...ids(), rac().manuscrit])); }],
    volet: [3, 'rien', async () => { await cmd(un(['diviser_cote', 'diviser_dessous', 'un_volet', 'autre_volet'])); }],
    plan: [surtout ? 90 : 8, 'rien', async () => {
      const deja = K.actif().vue === 'graphe';
      if (!deja) await cmd('plan_livre');
      const v = K.actif();
      if (v.vue !== 'graphe') return;
      if (alea(6) === 0) $(`[data-mode=${v.graphe.mode === 'recit' ? 'graphe' : 'recit'}]`).click();
      if (v.graphe.mode === 'recit') { if (alea(2)) $('[data-mode=graphe]').click(); else return; }
      await dors(4);
      const l = $$('.gr-bloc');
      if (!l.length) return;
      const b = un(l), i = b.dataset.id, c = un(l).dataset.id;
      K.choisir(i);
      S.contexte = 'vue';
      $('.gr-vue').focus();
      const quoi = un([
        'scene', 'avancer', 'reculer', 'colonne', 'oter', 'nommer', 'jeter', 'fleche', 'fleche',
        'delier', 'qui', 'zoom'
      ]);
      suite.push(quoi);
      if (quoi === 'scene' && l.length < 40) { await touche('Tab'); await dors(20); await touche('Return'); }
      if (quoi === 'avancer') await touche('Left', 4);
      if (quoi === 'reculer') await touche('Right', 4);
      if (quoi === 'colonne' && $$('.gr-noms .nom').length < 6) {
        $('[data-c=colonne]').click();
        await calme();
        await touche('Return');
      }
      if (quoi === 'oter') un([...$$('.gr-noms .oter'), null])?.click();
      if (quoi === 'nommer') { await touche('F2'); await dors(10); await touche('n'); await touche('Return'); }
      if (quoi === 'jeter' && l.length > 3) await touche('Delete');
      if (quoi === 'fleche') await v.graphe.relier(i, c);
      if (quoi === 'delier') {
        const f = un([...$$('.gr-fleche .prise'), null]);
        f?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await dors(10);
        $('[data-c=delier]')?.click();
      }
      if (quoi === 'qui') $('[data-qui]')?.click();
      if (quoi === 'zoom') await touche(un(['0', 'minus']), 4);
      await calme();
      $('.volante')?.querySelector('input')?.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true
      }));
      if (alea(3) === 0) await cmd('plan_livre');
    }],
    // La barre reste parfois ouverte : les gestes suivants se font avec elle.
    chercher: [7, 'rien', async () => {
      const e = await texte(), m = un(e.vue.state.doc.textContent.match(/q\d+z/g) ?? ['rien']);
      await K.C.trouver.faire();
      K.q1.value = un([m, 'q1', `"${m}"`, m + ' ']);
      K.q1.dispatchEvent(new Event('input'));
      for (let k = alea(4); k > 0; k--) await touche('Return', un([0, 0, 1]));
      if (alea(3)) await touche('Escape');
    }],
    remplacer: [5, 'remplace', async () => {
      const e = await texte(), m = un(e.vue.state.doc.textContent.match(/q\d+z/g) ?? ['rien']);
      await touche('h', 4);
      K.q1.value = m;
      K.q2.value = neuf();
      K.q1.dispatchEvent(new Event('input'));
      un($$('.tr-agir button')).click();
      if (alea(3)) await touche('Escape');
    }],
    vue: [4, 'rien', async () => { await cmd(un(['v_texte', 'v_liege', 'v_plan', 'v_texte'])); }],
    scinder: [6, 'scission', async () => {
      const e = await texte(), l = [];
      e.vue.state.doc.descendants((x, q) => {
        if (x.isTextblock) for (const m of x.textContent.matchAll(/ /g)) l.push(q + 2 + m.index);
        return !x.isTextblock;
      });
      if (!l.length) return;
      e.vue.dispatch(e.vue.state.tr.setSelection(
        choixTexte(e).create(e.vue.state.doc, un(l))
      ));
      await cmd('scinder');
    }],
    fusionner: [6, 'copies', async () => { if (await prendre(2)) await cmd('fusionner'); }],
    dupliquer: [2, 'copies', async () => { if (ids().length < 60 && await prendre(1)) await cmd('dupliquer'); }],
    grouper: [4, 'rien', async () => { if (await prendre(1 + alea(3))) await cmd('grouper'); }],
    degrouper: [3, 'rien', async () => { if (await prendre(1)) await cmd('degrouper'); }],
    convertir: [2, 'rien', async () => { if (await prendre(1)) await cmd('convertir'); }],
    jeter: [5, 'rien', async () => { if (await prendre(1 + alea(2))) await cmd('jeter'); }],
    restaurer: [6, 'rien', async () => { if (await prendre(1, { jete: true })) await cmd('restaurer'); }],
    deplacer: [7, 'rien', async () => {
      const l = ids();
      if (!l.length) return;
      const i = un(l), cible = un([...l, rac().manuscrit]);
      if (i === cible || A.descendants(A.trouver(S.arbre, i)).includes(cible)) return;
      await K.poser(() => A.deplacer(S.arbre, [i], {
        parent: cible,
        rang: alea(1 + A.fils(S.arbre, cible).length)
      }, Object.values(rac())));
    }],
    nouveau: [3, 'rien', async () => {
      if (ids().length > 60) return;
      if (!await prendre(1)) K.choisir(rac().manuscrit);
      await cmd(un(['nouveau_texte', 'nouveau_dossier']));
    }],
    version: [2, 'rien', async () => { await texte(); await cmd('prendre'); }],
    annuler: [16, 'histoire', async () => {
      S.contexte = un(['texte', 'arbre']);
      if (S.contexte === 'texte') await texte();
      await cmd('annuler');
    }],
    retablir: [8, 'histoire', async () => { await cmd('retablir'); }]
  };
  const urne = Object.entries(gestes).flatMap(([k, [p]]) => Array(p).fill(k)), suite = [], maux = [];
  let avant = await lire();
  // Tout mot jamais effacé exprès doit rester quelque part : document, corbeille, ou version gardée.
  for (let i = 0; i < N && maux.length < 3; i++) {
    const k = un(urne), droit = gestes[k][1];
    suite.push(k);
    let mal = '';
    try {
      const op = S.annuler;
      await gestes[k][2]();
      await dors(4);
      fermerTout();
      await calme();
      const apres = await lire(), perdus = moins(avant.mots, apres.mots), venus = moins(apres.mots, avant.mots);
      if (['rien', 'scission', 'colle'].includes(droit) && (perdus.length || venus.length)) {
        // Deux mots collés bout à bout restent lisibles : l'expression les sépare encore.
        mal = `perdus ${perdus.slice(0, 5)} ; venus ${venus.slice(0, 5)}`;
      }
      if (droit === 'remplace'
        && (perdus.length !== venus.length || new Set(perdus).size > 1 || new Set(venus).size > 1))
        mal = `remplacer : perdus ${perdus} ; venus ${venus}`;
      if (droit === 'ajout' && (perdus.length > 1 || venus.length > 2)) mal = `perdus ${perdus} ; venus ${venus}`;
      // Couper du milieu d'un mot au milieu d'un autre en fait un troisième.
      if (droit === 'retrait' && venus.length > 1) mal = `venus ${venus}`;
      // Annuler une création retire les documents restés tels quels : c'est ce qui est demandé.
      if (k === 'annuler' && S.contexte === 'arbre' && op !== 'creer') {
        const l = await absents(avant.mots, apres.mots);
        if (l.length) mal = `annulation : ni dans le livre ni dans une version ${l.slice(0, 6)}`;
      }
      if (droit === 'copies' && perdus.length) mal = `perdus ${perdus}`;
      // L'écran, dans chaque volet, dit la même chose que le disque.
      for (const v of K.volets) {
        if (!v.ed.vue || !v.el.isConnected || v.vue !== 'texte') continue;
        v.ed.vue.state.doc.forEach(s => {
          const x = apres.docs.get(s.attrs.id), y = texteDe({ content: [] }) + blocs(s.toJSON().content ?? []);
          if (x === undefined) mal ||= `affiché mais disparu : ${s.attrs.id}`;
          else if (x !== y)
            mal ||= `écran ≠ disque dans ${s.attrs.id} : ${JSON.stringify(y.slice(
              0,
              80
            ))} / ${JSON.stringify(x.slice(0, 80))}`;
        });
      }
      // Le plan montre toutes les scènes, dans l'ordre du livre, et aucune flèche dans le vide.
      const w = K.actif();
      if (w.vue === 'graphe' && w.el.isConnected) {
        const l = w.graphe.ids(),
          feuilles = A.descendants(A.trouver(S.arbre, rac().manuscrit)).filter(x => K.fiches.get(x)?.genre === 'texte'),
          vu = l.filter(x => K.fiches.get(x)?.genre === 'texte');
        if (vu.join() !== feuilles.join())
          mal ||= `plan ≠ livre : ${vu.length} scènes montrées, ${feuilles.length} dans le livre`;
        const e = w.graphe.mode === 'recit' ? $$('.gr-page section[data-id]') : $$('.gr-bloc');
        if (e.map(x => x.dataset.id).join() !== l.join())
          mal ||= `plan ≠ écran : ${e.length} montrées, ${l.length} attendues`;
        if (w.graphe.mode !== 'recit' && w.graphe.d?.traits.some(x => !l.includes(x.de) || !l.includes(x.vers)))
          mal ||= 'une flèche dans le vide';
      }
      const vus = A.aplatir(S.arbre).map(x => x.id);
      if (new Set(vus).size !== vus.length) mal ||= 'un document deux fois dans le classeur';
      if (vus.some(x => !K.fiches.has(x))) mal ||= 'un document sans fiche';
      if ([...K.fiches.keys()].some(x => !vus.includes(x))) mal ||= 'une fiche hors du classeur';
      if (K.imprevus.length) {
        mal ||= 'erreur imprévue : ' + K.imprevus.join(' | ').slice(0, 300);
        K.imprevus.length = 0;
      }
      const dit = $$('#avis span').map(x => x.textContent).join('|');
      if (/introuvable|échec|impossible|Erreur/i.test(dit)) mal ||= 'avis : ' + dit;
      avant = apres;
    } catch (e) { mal = `exception ${e?.message ?? JSON.stringify(e)}`; }
    if (mal) {
      maux.push(mal);
      await note(`MAL graine ${g} geste ${i} (${suite.slice(-6).join(' > ')}) : ${mal}`);
      avant = await lire().catch(() => avant);
    }
  }
  vrai(!maux.length, `SUR-11 ${suite.length} gestes au hasard, graine ${g}, aucun mot perdu`);

  // Annuler jusqu'au bout, puis tout rétablir : on retombe sur le même livre.
  const la = await lire();
  let recul = 0;
  S.contexte = 'arbre';
  while (S.annuler && recul < 40) { await K.annulerOp(); recul++; }
  for (let i = 0; i < recul; i++) await K.C.retablir.faire();
  await calme();
  const perte = await absents(la.mots, (await lire()).mots);
  vrai(
    !perte.length,
    `SUR-11 ${recul} annulations puis autant de reprises : tout est dans le livre ou une version`,
    perte
  );
  const der = await lire();
  vrai(der.ids.length === new Set(der.ids).size, 'SUR-11 classeur sain après annulations en série');

  // Fermer, rouvrir : le disque rend la même chose, dans le même ordre.
  const chemin = S.P.chemin, arbre = JSON.stringify(S.arbre);
  K.lancer('fermer_projet');
  for (let i = 0; i < 200 && S.P; i++) await dors(25);
  await dors(200);
  $$('.rec').find(x => x.title === chemin)?.click();
  for (let i = 0; i < 300 && !S.P; i++) await dors(25);
  await dors(300);
  const relu = await lire();
  vrai(JSON.stringify(S.arbre) === arbre, 'SUR-11 rouvert : même classeur');
  vrai(egaux(der, relu), 'SUR-11 rouvert : mêmes textes', moins(der.mots, relu.mots));
  await fin();
})().catch(async e => {
  await window.catulla.invoke('essai_note', { m: 'ÉCHEC singe ' + (e?.stack ?? e) });
  await window.catulla.invoke('essai_fin', { code: 1 });
});
