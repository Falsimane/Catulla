// Le dossier des textes refuse l'écriture, et un autre programme change un fichier. Lancé par essais/refus.sh.
(async () => {
  const { K, A, S, $$, planter, rac, para, dors, touche, fin, partie, pret, invoke, vrai, egal, attendre, note, $, CT } = outils();
  await pret();
  const D = window.__dossier, avis = () => $('#avis')?.textContent ?? '';
  const [a, b] = await planter(rac().manuscrit, [
    ['Un', { contenu: [para('Debut.')] }], ['Deux', { contenu: [para('Deuxieme.')] }]
  ]);
  const dit = i => K.actif().ed.texte(i).trim(), existe = nom => invoke('essai_present', { chemin: `${D}/${nom}` }),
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
  await partie('classeur changé ailleurs', async () => {
    const ordre = () => (S.P ? A.fils(S.arbre, rac().manuscrit) : []).map(n => n.id), avant = ordre(),
      disque = async () => JSON.parse(await invoke('essai_lire', {
        chemin: `${S.P.chemin}/projet.json`
      })).arbre[0].enfants.map(n => n.id),
      bouton = n => $$('dialog button').find(x => x.textContent === n);
    await note('CLASSEUR1');
    await attendre(() => existe('classeur1'), 20000);
    dispatchEvent(new Event('focus'));
    vrai(await attendre(() => bouton('Prendre l’autre')), 'SUR-24 classeur changé ailleurs : la question est posée');
    egal(ordre(), avant, 'SUR-24 rien ne bouge avant la réponse');
    bouton('Prendre l’autre').click();
    vrai(await attendre(() => ordre().join() === [...avant].reverse().join()), 'SUR-24 l’autre est repris', ordre());
    await dors(500);
    await K.ouvrir(b);
    egal(dit(b), 'VENU D’AILLEURS', 'SUR-24 les textes sont là');
    const la = ordre();
    await note('CLASSEUR2');
    await attendre(() => existe('classeur2'), 20000);
    dispatchEvent(new Event('focus'));
    (await attendre(() => bouton('Garder le mien'))).click();
    vrai(
      await attendre(async () => (await disque()).join() === la.join()),
      'SUR-24 le mien remplace l’autre',
      await disque()
    );
    egal(ordre(), la, 'SUR-24 et rien ne change à l’écran');
    dispatchEvent(new Event('focus'));
    await dors(600);
    vrai(!$('dialog'), 'SUR-24 la question ne revient pas');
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
