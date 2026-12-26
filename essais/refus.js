// Le dossier des textes refuse l'écriture, et un autre programme change un fichier. Lancé par essais/refus.sh.
(async () => {
  const { K, planter, rac, para, dors, touche, fin, partie, pret, invoke, vrai, egal, attendre, note, $, CT } = outils();
  await pret();
  const D = window.__dossier, avis = () => $('#avis')?.textContent ?? '';
  const [a, b] = await planter(rac().manuscrit, [
    ['Un', { contenu: [para('Debut.')] }], ['Deux', { contenu: [para('Deuxieme.')] }]
  ]);
  const dit = i => K.actif().ed.texte(i).trim(), existe = nom => invoke('existe', { chemin: `${D}/${nom}` }),
    versions = i => invoke('instantanes', { id: i });
  await partie('changé ailleurs', async () => {
    await K.ouvrir(b);
    await K.enregistrer();
    await note(`CHANGE ${b}`);
    await attendre(() => existe('change'), 20000);
    dispatchEvent(new Event('focus'));
    vrai(await attendre(() => dit(b) === 'VENU D’AILLEURS'), 'SUR-19 le texte changé ailleurs est repris', dit(b));
    vrai(/versions/.test(avis()), 'SUR-19 c’est dit, et où retrouver l’ancien', avis());
    egal((await versions(b)).length, 1, 'SUR-19 ce qu’il y avait ici est gardé en version');
  });
  // L'écran de compilation s'ouvre avant la panne : c'est là que le livre partait sans le dernier texte.
  await K.ouvrir(a);
  K.actif().focus();
  await dors(200);
  await touche('e', CT);
  const pret2 = await attendre(() => $('dialog .fort') && !$('dialog .fort').disabled, 9000);
  vrai(pret2, 'SUR-20 écran de compilation ouvert', $('dialog')?.textContent.slice(0, 300));
  await note('REFUSE');
  await attendre(() => existe('refuse'), 20000);
  const v = K.actif().ed.vue;
  v.dispatch(v.state.tr.insertText('frais ', v.state.selection.from));
  await partie('compiler', async () => {
    await invoke('essai_dialogue', { reponse: `${D}/livre.docx` });
    $('dialog .fort').click();
    vrai(await attendre(() => /Rien n’a été fait/.test(avis())), 'SUR-20 compiler : c’est dit', avis());
    vrai(!await existe('livre.docx'), 'SUR-20 aucun livre sans les dernières corrections');
    $('dialog')?.dispatchEvent(new Event('fermer'));
    await dors(200);
  });
  await partie('sauvegarder', async () => {
    const n = (await invoke('sauvegardes')).length;
    await K.sauvegarderEnMarche(true);
    vrai(/sans votre dernier texte/.test(avis()), 'SUR-20 sauvegarde : ce qui manque est dit', avis());
    vrai((await invoke('sauvegardes')).length > n, 'SUR-20 le reste du projet est quand même sauvegardé');
  });
  await partie('opération', async () => {
    const n = K.fiches.size;
    K.lancer('nouveau_dossier');
    vrai(await attendre(() => /Rien n’a été fait/.test(avis())), 'SUR-20 opération : c’est dit', avis());
    egal(K.fiches.size, n, 'SUR-20 et rien n’a changé');
  });
  await partie('changé ailleurs, texte non enregistré', async () => {
    await note(`SECOND ${a}`);
    await attendre(() => existe('second'), 20000);
    dispatchEvent(new Event('focus'));
    await dors(900);
    egal(dit(a), 'frais Debut.', 'SUR-19 un texte pas encore enregistré n’est pas remplacé');
    await note('RENDS');
    await attendre(() => existe('rendu'), 20000);
    vrai(await attendre(() => !K.sales.size, 20000), 'SUR-19 il s’enregistre au retour');
    egal(dit(a), 'frais Debut.', 'SUR-19 le même à l’écran');
    egal((await versions(a)).length, 1, 'SUR-19 et le texte venu d’ailleurs est gardé en version');
  });
  await fin();
})();
