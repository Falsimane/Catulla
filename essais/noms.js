// Essais des noms et de la voix : noms proposés pendant la frappe, liste du projet, générateur, lecture à voix haute.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, para, planter, remplir, cliche, boite, fort, renoncer, fin, partie, pret, rac, fiche, fils, texte, CT, MA } = outils();
  await pret();
  const ed = () => K.actif().ed, bulle = () => $$('#noms .ligne span').map(x => x.textContent),
    attend = async () => (await attendre(() => $('#noms'), 700)) && bulle(),
    seul = () => { const l = fils(rac().manuscrit).at(-1); return l; },
    choisir = (x, v) => { x.value = v; x.dispatchEvent(new Event('change', { bubbles: true })); };
  const [persos, jean, emeline, phare, note1] = await planter(rac().recherche, [
    ['Personnages', {}, [
      ['Jean Valjean', { icone: 'personnage', autresNoms: 'Madeleine' }],
      ['Émeline', { icone: 'personnage' }]
    ]],
    ['Le phare', { icone: 'lieu' }],
    ['Jeudi, à faire', {}]
  ]);
  void note1; void phare; void seul;
  const [scene] = await planter(rac().manuscrit, [['Scène', { contenu: [para('')] }]]);
  await K.ouvrir(scene);
  await dors(200);
  ed().vue.focus();

  await partie('OBJ-07', async () => {
    await taper('Alors Je');
    egal(await attend(), ['Jean', 'Jean Valjean'], 'OBJ-07 deux lettres : les noms des fiches');
    const c = ed().vue.coordsAtPos(ed().vue.state.selection.head), r = $('#noms').getBoundingClientRect();
    vrai(r.top >= c.bottom && r.top < c.bottom + 20 && Math.abs(r.left - c.left) < 60, 'OBJ-07 sous le curseur', [
      r.top,
      c.bottom
    ]);
    await cliche('noms');
    await touche('Down');
    await dors(40);
    egal($('#noms [aria-selected=true] span').textContent, 'Jean Valjean', 'OBJ-07 les flèches choisissent');
    await touche('Tab');
    await dors(60);
    egal(texte(scene), 'Alors Jean Valjean', 'OBJ-07 Tab écrit le nom');
    vrai(!$('#noms') && ed().vue.hasFocus(), 'OBJ-07 la liste se ferme, le clavier reste au texte');
    await touche('z', CT);
    await dors(60);
    egal(texte(scene), 'Alors Je', 'OBJ-07 Ctrl+Z rend ce qui avait été tapé');
    await touche('y', CT);
    await taper(' et E');
    vrai(!$('#noms'), 'OBJ-07 une lettre ne suffit pas');
    await taper('me');
    egal(await attend(), ['Émeline'], 'OBJ-07 sans accent, le nom accentué');
    await touche('Escape');
    await dors(40);
    vrai(!$('#noms') && !document.querySelector('dialog'), 'OBJ-07 Échap renvoie la proposition');
    await taper('l');
    await attend();
    await touche('Return');
    await dors(80);
    egal(texte(scene), 'Alors Jean Valjean et Emel\n', 'OBJ-07 Entrée finit le paragraphe sans rien compléter');
    await taper('je');
    await dors(120);
    vrai(!$('#noms'), 'OBJ-07 une minuscule ne propose rien');
    await touche('Return');
    await taper('Ma');
    egal(await attend(), ['Madeleine'], 'OBJ-07 les autres noms aussi');
    $('#noms .ligne').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    await dors(80);
    vrai(texte(scene).endsWith('Madeleine') && ed().vue.hasFocus(), 'OBJ-07 un clic l’écrit', texte(scene));
    await touche('Return');
    await taper('Ma');
    await attend();
    await K.ouvrir(jean);
    await dors(150);
    vrai(!$('#noms'), 'OBJ-07 la liste ne survit pas au changement de document');
    await K.ouvrir(scene);
    await dors(150);
  });

  await partie('liste', async () => {
    K.lancer('noms_livre');
    await boite();
    vrai(/Jean Valjean/.test($('[data-c=des-fiches]').textContent), 'OBJ-07 la boîte rappelle les noms des fiches');
    remplir($('dialog [name=noms]'), 'Port-Salut\nMontfermeil\n\nPort-Salut\n');
    await cliche('noms-du-livre');
    await fort();
    await dors(200);
    egal(K.etat().P.manifeste.reglages.noms, [
      'Port-Salut', 'Montfermeil'
    ], 'OBJ-07 liste propre au projet, sans doublon');
    ed().vue.focus();
    await touche('Return');
    await taper('Po');
    egal(await attend(), ['Port-Salut'], 'OBJ-07 la liste du projet est proposée');
    await touche('Tab');
    K.lancer('noms_livre');
    await boite();
    $('dialog [name=proposer]').click();
    await fort();
    ed().vue.focus();
    await touche('Return');
    await taper('Po');
    await dors(200);
    vrai(!$('#noms') && !K.prefs.noms, 'OBJ-07 les propositions se coupent');
    K.prefs.noms = true;
  });

  await partie('OBJ-08', async () => {
    ed().vue.focus();
    await touche('Return');
    K.lancer('trouver_nom');
    await boite();
    await dors(60);
    const noms = () => $$('.tirage button').map(x => x.textContent);
    vrai(noms().length === 12 && new Set(noms()).size === 12, 'OBJ-08 douze noms', noms());
    vrai(
      noms().every(x => !/^[JEÉÈ]/.test(x)) && /E, J|É, J|J, É/.test($('dialog [role=status]').textContent),
      'OBJ-08 initiales de Jean et d’Émeline évitées',
      [
        noms(),
        $('dialog [role=status]').textContent
      ]
    );
    await cliche('trouver-un-nom');
    const avant = noms().join();
    $('dialog [data-c=encore]').click();
    vrai(noms().join() !== avant, 'OBJ-08 d’autres noms');
    choisir($('dialog [name=origine]'), 'bretagne');
    choisir($('dialog [name=genre]'), 'f');
    remplir($('dialog [name=initiale]'), 'y');
    egal(noms().map(x => x.split(' ')[0]).sort(), ['Youna', 'Yuna'], 'OBJ-08 origine, genre et initiale');
    remplir($('dialog [name=initiale]'), 'x');
    vrai(
      !noms().length && $('dialog .fort').disabled && /Aucun nom/.test($('dialog [role=status]').textContent),
      'OBJ-08 rien ne répond : c’est dit'
    );
    remplir($('dialog [name=initiale]'), 'y');
    $('dialog [name=famille]').click();
    const n = noms()[1];
    $$('.tirage button')[1].click();
    await fort();
    await dors(120);
    vrai(texte(scene).endsWith('\n' + n), 'OBJ-08 écrit dans le texte', [texte(scene), n]);
    K.lancer('trouver_nom');
    await boite();
    egal($('dialog [name=origine]').value, 'bretagne', 'OBJ-08 choix gardés');
    const m = noms()[0];
    $('dialog [data-cle=gn_fiche]').click();
    await dors(400);
    const id = fils(persos).at(-1);
    egal([
      fils(persos).length,
      fiche(id).titre,
      fiche(id).icone
    ], [3, m, 'personnage'], 'OBJ-08 une fiche, à côté des autres personnages');
    vrai(K.etat().P && S.annuler, 'OBJ-08 la fiche s’annule');
    await K.annulerOp();
  });

  const dit = async () => (await invoke('essai_lire', { chemin: window.__voix })).split('\n').filter(Boolean),
    phrases = async () => (await dit()).filter(x => x.startsWith('DIT ')).map(x => x.slice(4));
  await partie('EDT-28', async () => {
    const [a, b] = await planter(rac().manuscrit, [
      ['Un', { contenu: [para('La mer monte. Le vent tombe !'), para('Marthe dit : « Reste. » Elle part.')] }],
      ['Deux', { contenu: [para('Une phrase très longue qui ne finit pas. Puis la suite.')] }]
    ]);
    await K.ouvrir([a, b]);
    await dors(300);
    ed().aller({ doc: a, pos: 1 });
    ed().vue.focus();
    await touche('F7', MA);
    vrai(await attendre(() => $('.ecoute')), 'EDT-28 Maj+F7 ouvre la lecture');
    vrai(await attendre(async () => (await phrases()).length > 4), 'EDT-28 les phrases se suivent', await phrases());
    const l = (await phrases()).map(x => x.replace(/[\u00a0\u202f]/g, ' '));
    egal(l.slice(0, 5), [
      'La mer monte.', 'Le vent tombe !', 'Marthe dit : « Reste. »', 'Elle part.',
      'Une phrase très longue qui ne finit pas.'
    ], 'EDT-28 une phrase après l’autre, d’un document au suivant');
    egal(
      $$('.ProseMirror .dite').map(x => x.textContent).join(''),
      'Une phrase très longue qui ne finit pas.',
      'EDT-28 la phrase lue est marquée'
    );
    egal($$('.ecoute [name=timbre] option').map(x => x.textContent), [
      'Voix du bureau', 'Denise', 'Paul'
    ], 'EDT-28 voix françaises du poste');
    await cliche('ecouter');
    $$('.ecoute button')[1].click();
    vrai(
      await attendre(async () => (await dit()).at(-1) === 'TAIRE'),
      'EDT-28 la pause fait taire la voix',
      (await dit()).slice(-3)
    );
    egal([
      $$('.ProseMirror .dite').length,
      $('.ecoute [role=status]').textContent
    ], [1, 'En pause'], 'EDT-28 la place est gardée');
    $$('.ecoute button')[0].click();
    await dors(200);
    egal($('.ProseMirror .dite').textContent, 'Elle part.', 'EDT-28 phrase précédente, toujours en pause');
    $$('.ecoute button')[2].click();
    await dors(150);
    $$('.ecoute button')[2].click();
    await dors(200);
    egal($('.ProseMirror .dite').textContent, 'Puis la suite.', 'EDT-28 phrases suivantes');
    choisir($('.ecoute [name=timbre]'), 'Denise');
    choisir($('.ecoute [name=vitesse]'), '30');
    const n = (await phrases()).length;
    $$('.ecoute button')[1].click();
    vrai(await attendre(() => !$('.ecoute')), 'EDT-28 la fin du texte ferme la lecture');
    egal((await phrases()).slice(n), ['Puis la suite.'], 'EDT-28 reprise là où l’on était');
    const d = await dit();
    vrai(
      d.some(x => /SYNTHESIS_VOICE Denise/.test(x)) && d.some(x => /RATE 30/.test(x)),
      'EDT-28 voix et vitesse choisies',
      d.slice(-9)
    );
    vrai(!$('.ProseMirror .dite') && !K.etat().P.rapport.lectureSeule, 'EDT-28 aucune trace dans le texte');
    // Une sélection ne lit qu'elle.
    const v = ed().vue, T = v.state.selection.constructor, p = ed().vue.state.doc.child(0);
    void p;
    v.dispatch(v.state.tr.setSelection(T.create(
      v.state.doc,
      2 + 'La mer monte. '.length,
      2 + 'La mer monte. Le vent tombe !'.length
    )));
    const k = (await phrases()).length;
    K.lancer('ecouter');
    await attendre(() => $('.ecoute'));
    vrai(await attendre(() => !$('.ecoute')), 'EDT-28 la sélection lue, tout s’arrête');
    egal((await phrases()).slice(k).map(x => x.replace(/[\u00a0\u202f]/g, ' ')), [
      'Le vent tombe !'
    ], 'EDT-28 une sélection ne lit qu’elle');
    // Corriger pendant la lecture.
    ed().aller({ doc: b, pos: 1 });
    K.lancer('ecouter');
    await attendre(() => $('.ProseMirror .dite'));
    v.dispatch(v.state.tr.insertText('Oui. ', v.state.doc.child(0).nodeSize + 2));
    await dors(80);
    egal(
      $$('.ProseMirror .dite').map(x => x.textContent).join(''),
      'Une phrase très longue qui ne finit pas.',
      'EDT-28 on peut écrire pendant la lecture'
    );
    await K.ouvrir(scene);
    vrai(
      await attendre(() => !$('.ecoute')) && await attendre(async () => (await dit()).at(-1) === 'TAIRE'),
      'EDT-28 changer de document fait taire la voix',
      (await dit()).slice(-2)
    );
    await K.ouvrir(b);
    ed().aller({ doc: b, pos: 8 });
    K.lancer('ecouter');
    await attendre(() => $('.ProseMirror .dite'));
    K.lancer('v_liege');
    K.lancer('fermer_projet');
    vrai(
      await attendre(() => $('#accueil')) && (await dit()).at(-1) === 'TAIRE',
      'EDT-28 fermer le projet fait taire la voix'
    );
  });
  void A; void note; void renoncer; void emeline;
  await fin();
})();
