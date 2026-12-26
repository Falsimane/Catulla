// Accents par touches mortes, dans chaque endroit où l'on écrit. Lancé par essais/accents.sh, une fois par méthode de saisie.
(async () => {
  const { K, S, planter, rac, para, dors, touche, fin, partie, pret, invoke, boite, vrai, egal, attendre, clic, $, fiche } = outils();
  await pret();
  const ed = () => K.actif().ed, dit = i => ed().texte(i), MORTES = {
    ê: ['dead_circumflex', 'e'],
    î: ['dead_circumflex', 'i'],
    ô: ['dead_circumflex', 'o'],
    û: ['dead_circumflex', 'u'],
    ë: ['dead_diaeresis', 'e'],
    ï: ['dead_diaeresis', 'i'],
    Ê: ['dead_circumflex', 'E']
  };
  /** Tape comme un clavier français : les accents circonflexes et trémas en deux touches. */
  const ecrire = async s => {
    for (const c of s) for (const t of MORTES[c] ?? [c === ' ' ? 'space' : c]) { await touche(t); await dors(12); }
    await dors(120);
  };
  const [a, b, c] = await planter(rac().manuscrit, [
    ['Un', { contenu: [para('')] }],
    ['Deux', { contenu: [para('Fin.')] }],
    ['Trois', { contenu: [para('Marthe attend.')] }]
  ]);
  const bout = async i => {
    await K.ouvrir(i);
    const v = ed().vue, T = v.state.selection.constructor;
    v.dispatch(v.state.tr.setSelection(T.atEnd(v.state.doc)));
    K.actif().focus();
    await dors(100);
  };

  await partie('texte', async () => {
    await bout(a);
    await ecrire('La forêt où Noël naît, bientôt sûre.');
    egal(dit(a).trim(), 'La forêt où Noël naît, bientôt sûre.', 'EDT-29 accents par touches mortes');
    await touche('Return');
    await ecrire('Être haïe');
    egal(dit(a).split('\n').pop(), 'Être haïe', 'EDT-29 en tête de paragraphe, avec une majuscule');
    await K.enregistrer();
    const d = (await invoke('lire_plusieurs', { ids: [a] }))[0];
    egal(d.contenu.length, 2, 'EDT-29 deux paragraphes sur le disque');
    egal(d.contenu[1].content.map(x => x.text).join(''), 'Être haïe', 'EDT-29 enregistrés tels quels');
  });
  await partie('annuler', async () => {
    const avant = dit(a);
    await dors(700);
    await ecrire(' même');
    egal(dit(a), avant + ' même', 'EDT-29 à la suite');
    for (let i = 0; i < 8 && dit(a) !== avant; i++) { K.lancer('annuler'); await dors(60); }
    egal(dit(a), avant, 'EDT-29 annulé sans reste');
  });
  await partie('sélection', async () => {
    await bout(b);
    const v = ed().vue, T = v.state.selection.constructor;
    v.dispatch(v.state.tr.setSelection(T.create(v.state.doc, 2, 5)));
    await ecrire('Fête');
    egal(dit(b).trim(), 'Fête.', 'EDT-29 remplace la sélection');
  });
  await partie('révision', async () => {
    await bout(c);
    await ecrire(' Même là.');
    egal(dit(c).trim(), 'Marthe attend. Même là.', 'EDT-29 après un point, avec les noms proposés');
  });
  await partie('champs', async () => {
    K.lancer('i_fiche');
    await attendre(() => $('#synopsis')?.checkVisibility());
    $('#synopsis').focus();
    await dors(100);
    await ecrire('Rêve naïf');
    egal($('#synopsis').value, 'Rêve naïf', 'EDT-29 dans le synopsis');
    await touche('F2');
    const x = await attendre(() => $('#arbre input'));
    vrai(x, 'EDT-29 titre en cours');
    if (x) {
      x.select();
      await ecrire('Tempête');
      await touche('Return');
      await dors(250);
      egal(fiche(S.ancre).titre, 'Tempête', 'EDT-29 dans un titre');
    }
    K.lancer('aller_a');
    await boite();
    await dors(80);
    await ecrire('tempête');
    egal($('.palette input').value, 'tempête', 'EDT-29 dans la recherche');
    $('dialog').dispatchEvent(new Event('fermer'));
    await dors(80);
  });
  void clic;
  await fin();
})();
