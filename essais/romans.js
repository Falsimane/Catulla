// Essais des outils du romancier : corbeille, tri, envoi ailleurs, branche isolée, synopsis, rangements du liège, tri du plan.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, souris, glisser, clic, para, planter, remplir, bouton, cliche, boite, fort, renoncer, fin, partie, pret, rac, rang, fiche, fils, CT, AL, MA } = outils();
  await pret();
  const reg = () => S.P.manifeste.reglages,
    change = x => x.dispatchEvent(new Event('change', { bubbles: true })), choisir = (x, v) => {
      x.value = v;
      change(x);
    },
    entree = n => $$('.menu').at(-1) && [
      ...$$('.menu').at(-1).querySelectorAll('button')
    ].find(b => b.querySelector('span')?.textContent === n),
    der = () => $$('dialog').at(-1), v0 = K.volets[0], E = c => K.C[c], off = c => !!E(c).off?.();
  const lignes = () => $$('#arbre .ligne').map(l => l.dataset.id), annuler = async () => {
    await K.annulerOp();
    await dors(150);
  },
    lire = async i => (await invoke('lire_plusieurs', { ids: [i] }))[0],
    dit = d => d.contenu.map(b => (b.content ?? []).map(x => x.text ?? '').join('')),
    avisDit = () => $$('#avis span').map(x => x.textContent).join('|'), multi = async l => {
      K.choisir(l[0]);
      for (const i of l.slice(1)) K.choisir(i, 'bascule');
      $('#arbre').focus();
      await dors(60);
    }, aller = async i => {
      K.choisir(i);
      await dors(40);
      await clic($(`#arbre .ligne[data-id="${i}"]`));
      await attendre(() => v0.sel[0] === i);
      await dors(120);
    }, parmi = async v => {
      await boite();
      const s = $('dialog [name=parmi]');
      s.value = [...s.options].find(o => o.textContent === v).value;
      await fort();
      await dors(120);
    };
  const EE = () => reg().etiquettes, ST = () => reg().statuts;

  await partie('CLA-19', async () => {
    const corb = rac().corbeille,
      [a, b, c, d, e, e1] = await planter(rac().manuscrit, [
        ['À jeter A', { contenu: [para('Texte jeté.')] }],
        ['À jeter B'],
        ['À jeter C'],
        ['Gardé'],
        ['Dossier jeté', {}, [['Dedans']]]
      ]);
    await K.ouvrir(a);
    await K.prendre('avant', [a]);
    K.choisir(d);
    vrai(off('supprimer_def') && off('restaurer'), 'CLA-19 hors de la corbeille : rien à supprimer définitivement');
    S.ouverts.add(corb);
    await multi([a, b, c, e]);
    K.lancer('jeter');
    await dors(250);
    egal(fils(corb).filter(i => [a, b, c, e].includes(i)).length, 4, 'CLA-19 quatre éléments à la corbeille');
    // La corbeille montre où l'on est, et ce que l'on peut y faire.
    await aller(corb);
    vrai(
      !$('#centre .bande').hidden
      && $('#centre .bande [data-c=vider]')
      && /5/.test($('#centre .bande span').textContent),
      'CLA-19 bandeau de la corbeille : nombre et vidage',
      $('#centre .bande').textContent
    );
    await cliche('corbeille');
    await aller(b);
    vrai(
      $('#centre .bande [data-c=restaurer]') && $('#centre .bande [data-c=supprimer_def]'),
      'CLA-19 bandeau d’un document jeté'
    );
    $('#centre .bande [data-c=supprimer_def]').click();
    await boite();
    vrai(
      document.activeElement.dataset.cle === 'annuler_dialogue'
      && /À jeter B/.test($('dialog p').textContent)
      && /versions/.test($('dialog').textContent),
      'CLA-19 la question nomme le document ; Entrée ne supprime pas'
    );
    await cliche('suppression');
    await touche('Return');
    await dors(150);
    vrai(!$('dialog') && K.fiches.has(b), 'CLA-19 refus : rien de perdu');
    const suivant = fils(corb)[fils(corb).indexOf(b) + 1];
    $('#centre .bande [data-c=supprimer_def]').click();
    await boite();
    await fort();
    await attendre(() => !K.fiches.has(b));
    vrai(
      !K.fiches.has(b) && !A.trouver(S.arbre, b) && K.fiches.has(a) && K.fiches.has(c),
      'CLA-19 un seul document supprimé définitivement'
    );
    egal([...S.choix], [suivant], 'CLA-19 le suivant est choisi');
    vrai(v0.sel[0] === suivant, 'CLA-19 et montré, sans quitter la corbeille');
    // Au clavier : Suppr dans la corbeille demande, puis supprime ; plusieurs à la fois, sous-documents compris.
    await multi([a, e]);
    $('#arbre').focus();
    await touche('Delete');
    await boite();
    vrai(
      /2 éléments/.test($('dialog p').textContent) && /1 sous-document/.test($('dialog p').textContent),
      'CLA-19 Suppr dans la corbeille : compte dit, sous-documents compris',
      $('dialog p').textContent
    );
    await fort();
    await attendre(() => !K.fiches.has(a));
    vrai([a, e, e1].every(i => !K.fiches.has(i)) && K.fiches.has(c), 'CLA-19 plusieurs supprimés ensemble');
    vrai(!(await invoke('instantanes', { id: a }).catch(() => [])).length, 'CLA-19 instantanés supprimés aussi');
    vrai(!S.annuler, 'CLA-19 l’annulation ne promet pas de les ramener');
    await K.enregistrer();
    let refus = '';
    try { await invoke('supprimer_documents', { ids: [d] }); } catch (x) { refus = x.code; }
    vrai(refus === 'hors_corbeille' && K.fiches.has(d), 'CLA-19 le noyau refuse hors de la corbeille', refus);
    K.choisir(c);
    K.lancer('restaurer');
    await dors(200);
    vrai(A.ancetres(S.arbre, c)[0] === rac().manuscrit, 'CLA-19 remis à sa place');
    K.choisir(c);
    K.lancer('jeter');
    await dors(150);
    await aller(corb);
    $('#centre .bande [data-c=vider]').click();
    await boite();
    await fort();
    await attendre(() => !fils(corb).length);
    vrai(
      !fils(corb).length && /vide/.test($('#centre .bande').textContent) && off('vider'),
      'CLA-19 corbeille vidée depuis le bandeau'
    );
    await aller(d);
    vrai($('#centre .bande').hidden, 'CLA-19 pas de bandeau hors de la corbeille');
    vrai(
      !K.volets.some(v => v.passe.some(x => x.sel.every(i => !K.fiches.has(i)))),
      'CLA-19 l’historique de navigation oublie les documents supprimés'
    );
  });

  S.P.manifeste = await invoke('regler', {
    reglages: {
      etiquettes: [
        ['e1', 'Marthe', '#b5483a'], ['e2', 'Paul', '#3355cc'], ['e3', 'Le port', '#2f7a4f']
      ].map(([id, nom, couleur]) => ({ id, nom, couleur }))
    }
  });
  let part, zoe, anna, mil, deux;
  await partie('CLA-12', async () => {
    [
      part, zoe, anna, mil, deux
    ] = await planter(rac().manuscrit, [
      [
        'Partie',
        {},
        [
          ['Zoé part', { contenu: [para('Un deux trois quatre cinq.')] }],
          ['Anna revient', { contenu: [para('Un.')] }],
          ['Milieu', { contenu: [para('Un deux trois.')] }]
        ]
      ],
      ['Deuxième']
    ]);
    K.choisir(part);
    vrai(!off('trier'), 'CLA-12 tri proposé pour un dossier');
    K.lancer('trier');
    await parmi('Titre, de A à Z');
    egal(fils(part), [anna, mil, zoe], 'CLA-12 sous-documents triés par titre');
    await annuler();
    egal(fils(part), [zoe, anna, mil], 'CLA-12 annulé');
    K.C.trier.sous().find(x => /Longueur/.test(x.nom)).faire();
    await dors(150);
    egal(fils(part), [anna, mil, zoe], 'CLA-12 par longueur');
    await annuler();
    await multi([zoe, anna]);
    K.C.trier.sous()[0].faire();
    await dors(150);
    egal(fils(part), [anna, zoe, mil], 'CLA-12 seulement les éléments choisis');
    K.C.trier.sous()[0].faire();
    await dors(80);
    vrai(/déjà/.test(avisDit()), 'CLA-12 déjà dans l’ordre : dit');
    await annuler();
    K.choisir(zoe);
    vrai(off('trier'), 'CLA-12 rien à trier sous une page seule');
  });
  await partie('CLA-13', async () => {
    K.choisir(zoe);
    const m = K.C.deplacer_vers.sous();
    vrai(
      m.some(x => x.nom === 'Recherche') && !m.some(x => x.nom === 'Zoé part'),
      'CLA-13 cibles proposées, jamais l’élément lui-même',
      m.map(x => x.nom).join()
    );
    m.find(x => x.nom === 'Recherche').faire();
    await dors(200);
    egal(rang(zoe).parent, rac().recherche, 'CLA-13 déplacé vers la recherche');
    vrai(/Zoé part/.test(avisDit()), 'CLA-13 le déplacement est dit');
    await annuler();
    egal(rang(zoe), { parent: part, rang: 0 }, 'CLA-13 annulé');
    K.choisir(zoe);
    K.lancer('deplacer_vers');
    await boite();
    remplir($('dialog input'), 'deuxième');
    await dors(80);
    await cliche('deplacer-vers');
    await fort();
    await dors(200);
    egal(rang(zoe).parent, deux, 'CLA-13 par la recherche d’un titre');
    vrai(
      K.C.deplacer_vers.sous === undefined || (K.choisir(anna), K.C.deplacer_vers.sous()[0].nom === 'Deuxième'),
      'CLA-13 dernière cible en tête'
    );
    await annuler();
    K.choisir(part);
    vrai(!K.C.deplacer_vers.sous().some(x => [
      'Partie', 'Zoé part'
    ].includes(x.nom)), 'CLA-13 jamais dans sa propre branche');
    K.C.copier_vers.sous().find(x => x.nom === 'Recherche').faire();
    await dors(250);
    const cop = fils(rac().recherche).at(-1);
    vrai(
      cop !== part && fiche(cop).titre === 'Partie' && fils(cop).length === 3 && fils(part).length === 3,
      'CLA-13 copie avec ses sous-documents, même titre'
    );
    egal(dit(await lire(fils(cop)[0])), ['Un deux trois quatre cinq.'], 'CLA-13 texte copié');
    await annuler();
    vrai(A.ancetres(S.arbre, cop)[0] !== rac().recherche, 'CLA-13 copie annulée');
  });
  await partie('CLA-08', async () => {
    K.choisir(part);
    K.lancer('isoler_branche');
    await dors(120);
    vrai(
      lignes()[0] === part && lignes().every(i => i === part || A.ancetres(
        S.arbre,
        i
      ).includes(part)) && !$('#branche').hidden && $('#branche').textContent === 'Partie',
      'CLA-08 la branche seule',
      lignes().length
    );
    await cliche('branche');
    K.choisir(anna);
    await dors(60);
    vrai(!$('#branche').hidden, 'CLA-08 choisir dedans la garde');
    K.choisir(deux);
    await dors(80);
    vrai($('#branche').hidden && lignes().includes(deux), 'CLA-08 choisir au-dehors ramène tout le classeur');
    K.choisir(part);
    K.lancer('isoler_branche');
    await dors(80);
    vrai(off('isoler_branche') && !off('classeur_entier'), 'CLA-08 commandes accordées');
    $('#branche').click();
    await dors(80);
    vrai($('#branche').hidden && lignes().includes(rac().recherche), 'CLA-08 retour au classeur entier');
    K.choisir(part);
    K.lancer('isoler_branche');
    await dors(80);
    K.choisir(part);
    K.lancer('jeter');
    await dors(200);
    vrai($('#branche').hidden, 'CLA-08 branche jetée : tout le classeur');
    await annuler();
    vrai(lignes().includes(part), 'CLA-08 rien de perdu');
  });
  await partie('INS-09', async () => {
    await multi([zoe, anna, mil]);
    const et = EE()[0], st = ST()[1];
    K.C.etiqueter.sous().find(x => x.nom === et.nom).faire();
    await dors(150);
    vrai([zoe, anna, mil].every(i => fiche(i).etiquette === et.id), 'INS-09 étiquette donnée à toute la sélection');
    await multi([zoe, anna]);
    K.lancer('statuer');
    await parmi(st.nom);
    vrai(
      fiche(zoe).statut === st.id && fiche(anna).statut === st.id && !fiche(mil).statut,
      'INS-09 statut par le clavier'
    );
    await annuler();
    await annuler();
    vrai(!fiche(zoe).etiquette && !fiche(zoe).statut, 'INS-09 annulé en une fois par geste');
  });
  await partie('menus', async () => {
    const ouvre = async i => {
      A.ancetres(S.arbre, i).forEach(x => S.ouverts.add(x));
      K.choisir(i);
      await K.poser(() => null).catch(() => 0);
      const l = $(`#arbre .ligne[data-id="${i}"]`), r = l.getBoundingClientRect();
      l.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: r.left + 50,
        clientY: r.top + 10
      }));
      await dors(80);
      const m = $('.menu');
      return m ? [...m.querySelectorAll('button')].map(b => b.querySelector('span').textContent) : [];
    }, clos = async () => { await touche('Escape'); await dors(60); };
    let n = await ouvre(zoe), m = $('.menu');
    egal(n, [
      'Nouveau', 'Renommer', 'Étiquette et statut', 'Déplacer vers…',
      'Dupliquer avec les sous-documents', 'Scinder, réunir, grouper', 'Ouvrir dans l’autre volet',
      'Garder à côté', 'Prendre une version', 'Autres actions', 'Mettre à la corbeille'
    ], 'CLA-13 menu court, le reste rangé par affaire');
    const sous = async g => {
      entree(g).click();
      await dors(80);
      const r = [...$$('.menu')[1].querySelectorAll('button')].map(b => b.querySelector('span').textContent);
      await touche('Left');
      await dors(40);
      return r;
    };
    const marques = await sous('Étiquette et statut');
    vrai(
      EE().every(x => marques.includes(x.nom))
      && ST().every(x => marques.includes(x.nom))
      && marques.includes('Modifier les étiquettes…')
      && marques.includes('Modifier les statuts…'),
      'CLA-13 étiquettes et statuts ensemble, modifiables de là',
      marques.join()
    );
    const plus = await sous('Autres actions');
    vrai(
      plus.includes('Choisir une icône…') && !plus.includes('Trier…') && !plus.includes('Tout déplier'),
      'CLA-13 rien qui ne serve pas à une page',
      plus.join()
    );
    const q = m.getBoundingClientRect();
    vrai(
      q.top >= 0
      && q.bottom <= innerHeight
      && (m.scrollHeight <= m.clientHeight + 1 || getComputedStyle(m).overflowY === 'auto')
      && m.lastElementChild.tagName !== 'HR',
      'CLA-13 il tient dans la fenêtre, ou y défile',
      [
        m.scrollHeight,
        m.clientHeight,
        innerHeight
      ].join()
    );
    entree('Déplacer vers…').click();
    await dors(80);
    vrai(!!entree('Recherche') && !!entree('Autre document…'), 'CLA-13 second menu des destinations');
    await clos();
    await clos();
    n = await ouvre(part);
    const pd = await sous('Autres actions'), dg = await sous('Scinder, réunir, grouper');
    vrai([
      'Trier…', 'Ne montrer que cette branche', 'Tout déplier'
    ].every(x => pd.includes(x)) && dg.includes('Dégrouper'), 'CLA-12 menu d’un dossier : trier, isoler, dégrouper', [
      pd, dg
    ].join('|'));
    await clos();
    K.choisir(mil);
    K.lancer('jeter');
    await dors(200);
    S.ouverts.add(rac().corbeille);
    n = await ouvre(mil);
    vrai([
      'Remettre à sa place', 'Supprimer définitivement…', 'Vider la corbeille…'
    ].every(x => n.includes(x))
      && !n.includes('Nouveau texte')
      && !n.includes('Mettre à la corbeille'), 'CLA-19 menu dans la corbeille', n.join());
    await clos();
    await annuler();
    vrai(fils(part).includes(mil), 'CLA-19 annulé');
  });
  await partie('IMP-14', async () => {
    await K.ouvrir(zoe);
    const ed = K.volets[0].ed, TS = ed.vue.state.selection.constructor;
    vrai(off('sel_deplacer'), 'IMP-14 sans sélection : rien à déplacer');
    ed.vue.dispatch(ed.vue.state.tr.setSelection(TS.create(ed.vue.state.doc, 2, 11)));
    ed.vue.focus();
    S.contexte = 'texte';
    vrai(
      !off('sel_deplacer') && !K.C.sel_deplacer.sous().some(x => x.nom === 'Zoé part'),
      'IMP-14 jamais vers lui-même'
    );
    K.C.sel_copier.sous();
    K.lancer('sel_copier');
    await boite();
    remplir($('dialog input'), 'milieu');
    await dors(80);
    await fort();
    await dors(250);
    egal(dit(await lire(mil)), ['Un deux trois.', 'Un deux t'], 'IMP-14 sélection copiée à la fin d’un autre document');
    egal(dit(await lire(zoe)), ['Un deux trois quatre cinq.'], 'IMP-14 l’original ne change pas');
    await annuler();
    egal(dit(await lire(mil)), ['Un deux trois.'], 'IMP-14 copie annulée');
    ed.vue.dispatch(ed.vue.state.tr.setSelection(TS.create(ed.vue.state.doc, 2, 11)));
    S.contexte = 'texte';
    K.C.sel_deplacer.sous().find(x => x.nom === 'Milieu').faire();
    await dors(300);
    await K.enregistrer();
    egal([
      dit(await lire(mil)),
      dit(await lire(zoe))
    ], [['Un deux trois.', 'Un deux t'], ['rois quatre cinq.']], 'IMP-14 sélection déplacée');
    vrai(
      $('#centre .zone').textContent.includes('rois quatre') && !$('#centre .zone').textContent.includes('Un deux'),
      'IMP-14 le texte affiché suit'
    );
    await annuler();
    await K.enregistrer();
    egal([
      dit(await lire(mil)),
      dit(await lire(zoe))
    ], [['Un deux trois.'], ['Un deux trois quatre cinq.']], 'IMP-14 une seule annulation pour les deux documents');
  });
  await partie('INS-04', async () => {
    K.choisir(zoe);
    K.lancer('synopsis_du_texte');
    await dors(200);
    egal(fiche(zoe).synopsis, 'Un deux trois quatre cinq.', 'INS-04 synopsis tiré du texte');
    await multi([zoe, anna]);
    await K.modifier([anna], () => ({ synopsis: 'Déjà écrit.' }), 'synopsis');
    K.lancer('synopsis_du_texte');
    await boite();
    vrai(/Anna revient/.test($('dialog').textContent), 'INS-04 un synopsis écrit n’est pas remplacé sans accord');
    await renoncer();
    egal(fiche(anna).synopsis, 'Déjà écrit.', 'INS-04 refus');
    K.lancer('synopsis_du_texte');
    await boite();
    $('dialog [data-cle=syn_ajouter]').click();
    await dors(200);
    egal(fiche(anna).synopsis, 'Déjà écrit.\nUn.', 'INS-04 ajouté à la suite');
    await annuler();
    K.choisir(anna);
    K.lancer('texte_du_synopsis');
    await dors(200);
    egal(dit(await lire(anna)), ['Un.', 'Déjà écrit.'], 'INS-04 synopsis copié dans le texte');
    await annuler();
    egal(dit(await lire(anna)), ['Un.'], 'INS-04 annulé');
    K.choisir(mil);
    vrai(off('texte_du_synopsis'), 'INS-04 sans synopsis : rien à copier');
  });

  await partie('VUE-07', async () => {
    const et = EE(),
      st = ST(),
      f = i => $(`#centre .fiche[data-id="${i}"]`), haut = i => f(i).getBoundingClientRect().top, regler = async v => {
        const g = v => $(`#centre .options [role=radio][data-valeur=${v}]`);
        if (v === 'etiquette' || v === 'statut') g('colonnes').click();
        g(v).click();
        await dors(150);
      };
    await K.modifier([zoe, mil], () => ({ etiquette: et[0].id }), 'etiquette');
    await K.modifier([anna], () => ({ etiquette: et[1].id, statut: st[0].id }), 'etiquette');
    await aller(part);
    await v0.regarder('liege');
    await dors(150);
    await regler('etiquette');
    const rail = id => $(`#centre [data-rail="${id}"]`);
    vrai(
      $$('#centre .rail').length === et.length + 1 && $('#centre .rail header b').textContent === et[0].nom,
      'VUE-07 une colonne par étiquette, et une sans'
    );
    const dans = (i, r) => {
      const a = f(i).getBoundingClientRect(), b = r.getBoundingClientRect();
      return a.left >= b.left && a.right <= b.right;
    };
    vrai(
      dans(zoe, rail(et[0].id)) && dans(anna, rail(et[1].id)) && dans(mil, rail(et[0].id)),
      'VUE-07 chaque fiche dans sa colonne'
    );
    vrai(haut(zoe) < haut(anna) && haut(anna) < haut(mil), 'VUE-07 le récit descend');
    vrai(
      f(mil).getBoundingClientRect().top >= f(zoe).getBoundingClientRect().bottom,
      'VUE-07 aucune fiche n’en couvre une autre'
    );
    await cliche('rails');
    const lui = (i, r, y) => {
      const b = rail(r).getBoundingClientRect(), a = f(i).getBoundingClientRect(), t = i => i;
      souris(f(i).querySelector('.ico'), 'pointerdown', a.left + 12, a.top + 12);
      souris(document.body, 'pointermove', a.left + 40, a.top + 40);
      souris(document.body, 'pointermove', b.left + 20, y);
      souris(document.body, 'pointerup', b.left + 20, y);
      return dors(250);
    };
    await lui(anna, et[2].id, haut(anna) + 12);
    egal([
      fiche(anna).etiquette,
      fils(part)
    ], [et[2].id, [zoe, anna, mil]], 'VUE-07 glisser vers une autre colonne change l’étiquette seule');
    await annuler();
    egal(fiche(anna).etiquette, et[1].id, 'VUE-07 annulé');
    await lui(zoe, et[0].id, f(mil).getBoundingClientRect().bottom + 30);
    egal([
      fiche(zoe).etiquette,
      fils(part)
    ], [et[0].id, [anna, mil, zoe]], 'VUE-07 glisser dans sa colonne change l’ordre seul');
    await annuler();
    egal(fils(part), [zoe, anna, mil], 'VUE-07 ordre annulé');
    await regler('statut');
    vrai(
      $$('#centre .rail').length === st.length + 1 && dans(anna, rail(st[0].id)) && dans(zoe, rail('')),
      'VUE-07 par statut'
    );
    await regler('ordre');
    vrai(!$('#centre .rail'), 'VUE-07 retour à l’ordre');
  });
  await partie('VUE-06', async () => {
    const f = i => $(`#centre .fiche[data-id="${i}"]`), regler = async v => {
      const g = v => $(`#centre .options [role=radio][data-valeur=${v}]`);
      if (v === 'etiquette' || v === 'statut') g('colonnes').click();
      g(v).click();
      await dors(150);
    };
    await regler('libre');
    vrai($('#centre .liege.libre') && !$('#centre .suites').hidden, 'VUE-06 tableau libre');
    const tire = async (i, dx, dy) => {
      const a = f(i).getBoundingClientRect();
      souris(f(i).querySelector('.ico'), 'pointerdown', a.left + 12, a.top + 12);
      souris(document.body, 'pointermove', a.left + 40, a.top + 40);
      souris(document.body, 'pointermove', a.left + 12 + dx, a.top + 12 + dy);
      souris(document.body, 'pointerup', a.left + 12 + dx, a.top + 12 + dy);
      await dors(250);
      return a;
    };
    const avant = await tire(zoe, 40, 260), apres = f(zoe).getBoundingClientRect();
    vrai(
      Math.abs(apres.left - avant.left - 40) < 3 && Math.abs(apres.top - avant.top - 260) < 3,
      'VUE-06 la fiche reste où on la pose',
      [
        apres.left - avant.left,
        apres.top - avant.top
      ].join()
    );
    egal(fils(part), [zoe, anna, mil], 'VUE-06 l’ordre du manuscrit ne change pas');
    vrai(reg().tableaux?.[part]?.[zoe], 'VUE-06 place gardée dans le projet');
    await cliche('libre');
    await v0.regarder('plan');
    await v0.regarder('liege');
    await dors(150);
    vrai(Math.abs(f(zoe).getBoundingClientRect().top - apres.top) < 3, 'VUE-06 place retrouvée');
    $('#centre [name=appliquer_ordre]').click();
    await dors(250);
    egal(fils(part), [anna, mil, zoe], 'VUE-06 ordre du tableau donné au classeur, à la demande');
    await annuler();
    egal(fils(part), [zoe, anna, mil], 'VUE-06 annulé');
    $('#centre [name=replacer]').click();
    await dors(200);
    vrai(!reg().tableaux?.[part], 'VUE-06 fiches rangées de nouveau');
    await regler('ordre');
  });
  await partie('VUE-05', async () => {
    const f = i => $(`#centre .fiche[data-id="${i}"]`);
    S.P.manifeste = await invoke('regler', {
      reglages: { motsCles: [{ id: 'mc1', nom: 'secret', couleur: '#aa7722' }] }
    });
    await K.modifier([zoe], () => ({ motsCles: ['mc1'] }), 'mots_cles');
    $('#centre [aria-expanded]').click();
    const c = n => $(`#centre [name=${n}]`);
    c('tampon').click();
    c('numeros').click();
    c('onglet').click();
    await dors(120);
    vrai(
      f(anna).querySelector('.tampon').textContent === ST()[0].nom
      && getComputedStyle(f(anna).querySelector('.tampon')).display !== 'none'
      && getComputedStyle(f(zoe).querySelector('.tampon')).display === 'none',
      'VUE-05 statut en tampon'
    );
    vrai(
      f(zoe).querySelector('.num').textContent === '1' && f(zoe).matches('.sans-onglet.marquee'),
      'VUE-05 numéros ; étiquette en filet plutôt qu’en onglet'
    );
    const mots = i => f(i).textContent.includes('secret'), avant = c('pastilles').checked;
    c('pastilles').click();
    await dors(80);
    const un = mots(zoe);
    c('pastilles').click();
    await dors(80);
    vrai(
      un !== avant && mots(zoe) === avant && !mots(anna),
      'VUE-05 pastilles de mots-clés, à part des autres réglages',
      [
        avant,
        un,
        mots(zoe)
      ].join()
    );
    await cliche('tampon');
    c('tampon').click();
    c('numeros').click();
    c('onglet').click();
    await touche('Escape');
    vrai(K.prefs.volets[0].onglet && !K.prefs.volets[0].tampon, 'VUE-05 réglages gardés');
  });
  await partie('VUE-12', async () => {
    await v0.regarder('plan');
    await dors(150);
    const ordre = () => $$('#centre .rang[data-id]').map(r => r.dataset.id), tete = c => $(`#centre [data-tri=${c}]`);
    egal(ordre(), [zoe, anna, mil], 'VUE-12 ordre du classeur');
    tete('titre').click();
    await dors(100);
    egal(ordre(), [anna, mil, zoe], 'VUE-12 trié par titre');
    vrai(tete('titre').parentElement.getAttribute('aria-sort') === 'ascending', 'VUE-12 sens annoncé');
    await cliche('plan-tri');
    tete('titre').click();
    await dors(100);
    egal(ordre(), [zoe, mil, anna], 'VUE-12 sens inverse');
    tete('titre').click();
    await dors(100);
    egal(ordre(), [zoe, anna, mil], 'VUE-12 troisième clic : l’ordre du classeur');
    tete('mots').click();
    await dors(100);
    egal(ordre(), [anna, mil, zoe], 'VUE-12 par nombre de mots');
    egal(fils(part), [zoe, anna, mil], 'VUE-12 le manuscrit ne bouge pas');
    tete('mots').click();
    tete('mots').click();
    await v0.regarder('texte');
  });
  await fin();
})();
