// Sauvegarder, rendre, copier ailleurs, enregistrer sous : les parcours entiers, par les commandes. Seules les boîtes du bureau sont remplacées.
(async () => {
  const { K, A, S, planter, rac, para, dors, taper, touche, fin, partie, pret, invoke, boite, vrai, egal, attendre, $, $$, fils, fiche, fort } = outils();
  await pret();
  const D = window.__dossier, viser = (reponse, suite) => invoke('essai_dialogue', { reponse, suite }),
    avis = () => $('#avis')?.textContent ?? '',
    texte = async i => (await invoke('lire_plusieurs', { ids: [i] }))[0].contenu
      .map(b => (b.content ?? []).map(x => x.text).join('')).join('\n');
  const [a, b] = await planter(rac().manuscrit, [
    ['Un', { contenu: [para('Premier état.')], synopsis: 'Résumé' }], ['Deux', { contenu: [para('Deuxième texte.')] }]
  ]);
  const chemin = S.P.chemin, ident = S.P.manifeste.id;

  await partie('à la main', async () => {
    await viser(`${D}/Copie de travail`);
    K.lancer('sauvegarder_vers');
    vrai(await attendre(() => /copie|sauvegarde/i.test(avis())), 'PRJ-14 archive faite où l’on veut', avis());
    egal((await viser(null)).at(-1), S.P.manifeste.titre + '.zip', 'PRJ-14 nom proposé');
    await invoke('restaurer_sauvegarde', { archive: `${D}/Copie de travail.zip`, cible: `${D}/Vérifié.catulla` });
    vrai(await invoke('existe', { chemin: `${D}/Vérifié.catulla` }), 'PRJ-14 archive entière, extension ajoutée');
  });
  await partie('chaque heure', async () => {
    const nb = async () => (await invoke('sauvegardes')).length, vraie = Date.now;
    const n = await nb();
    await K.sauvegarderEnMarche();
    egal(await nb(), n, 'PRJ-13 pas avant une heure');
    Date.now = () => vraie() + 61 * 60e3;
    await K.sauvegarderEnMarche();
    egal(await nb(), n + 1, 'PRJ-13 une sauvegarde après une heure de travail');
    Date.now = () => vraie() + 130 * 60e3;
    await K.sauvegarderEnMarche();
    egal(await nb(), n + 1, 'PRJ-13 aucune si rien n’a changé');
    Date.now = vraie;
  });
  await partie('ailleurs', async () => {
    K.lancer('preferences');
    await boite();
    $('dialog [data-page=fichiers]').click();
    await dors(60);
    await viser(`${D}/Clé absente`);
    $('dialog [data-c=ailleurs]').click();
    await attendre(() => $('dialog .ailleurs small').textContent.includes('Clé absente'));
    egal(K.prefs.ailleurs, `${D}/Clé absente`, 'PRJ-14 autre disque choisi dans les préférences');
    await fort();
    await K.sauvegarderEnMarche(true);
    vrai(/pas là/.test(avis()), 'PRJ-14 clé débranchée : c’est dit', avis());
    vrai(!await invoke('essai_present', { chemin: `${D}/Clé absente` }), 'PRJ-14 rien n’est créé à sa place');
    K.lancer('preferences');
    await boite();
    $('dialog [data-page=fichiers]').click();
    await dors(60);
    $('dialog [data-c=ailleurs_non]').click();
    egal(K.prefs.ailleurs, '', 'PRJ-14 ne plus copier ailleurs');
    await fort();
  });
  await partie('rendre', async () => {
    await K.sauvegarderEnMarche(true);
    await K.ouvrir(a);
    K.actif().focus();
    await taper('regret ');
    await K.enregistrer();
    vrai((await texte(a)).includes('regret'), 'PRJ-15 texte changé après la sauvegarde');
    // La liste fait d'abord une sauvegarde de l'état présent : la précédente est la deuxième.
    K.lancer('afficher_sauvegardes');
    await boite();
    await dors(100);
    const l = $$('dialog input[type=radio]');
    vrai(l.length >= 2, 'PRJ-15 sauvegardes datées', l.length);
    l[1].click();
    await viser(chemin);
    await fort();
    vrai(await attendre(() => /existe déjà/.test(avis())), 'PRJ-15 jamais par-dessus un projet', avis());
    vrai(S.P.chemin === chemin && (await texte(a)).includes('regret'), 'PRJ-15 le projet ouvert n’est pas touché');
    K.lancer('afficher_sauvegardes');
    await boite();
    await dors(100);
    $$('dialog input[type=radio]')[1].click();
    await viser(`${D}/Rendu`);
    await fort();
    vrai(
      await attendre(() => S.P?.chemin.endsWith('Rendu.catulla') && K.actif().ed.ids.length, 9000),
      'PRJ-15 rendue dans un projet neuf, ouvert aussitôt',
      avis()
    );
    await dors(300);
    egal([
      await texte(a),
      fiche(a).synopsis,
      await texte(b)
    ], ['Premier état.', 'Résumé', 'Deuxième texte.'], 'PRJ-15 textes d’avant');
  });
  await partie('enregistrer sous', async () => {
    await viser(`${D}/Autre tome`);
    K.lancer('enregistrer_sous');
    vrai(
      await attendre(() => S.P?.chemin.endsWith('Autre tome.catulla') && K.actif().ed.ids.length, 9000),
      'PRJ-12 la copie s’ouvre'
    );
    await dors(300);
    vrai(S.P.manifeste.id !== ident && await texte(a) === 'Premier état.', 'PRJ-12 copie entière, projet à part');
  });
  await partie('affichage remis à neuf', async () => {
    const avant = JSON.stringify([S.arbre, await invoke('lire_plusieurs', { ids: A.aplatir(S.arbre).map(x => x.id) })]);
    K.lancer('diviser_cote');
    await dors(200);
    K.lancer('v_plan');
    K.lancer('inspecteur');
    await dors(200);
    K.lancer('reinitialiser');
    await dors(300);
    if ($('dialog')) { await fort(); await dors(300); }
    await K.enregistrer();
    egal(JSON.stringify([
      S.arbre,
      await invoke('lire_plusieurs', { ids: A.aplatir(S.arbre).map(x => x.id) })
    ]) === avant, true, 'NAV-12 aucun document touché');
    vrai(
      $('#classeur').checkVisibility() && K.volets.filter(v => v.el.checkVisibility()).length === 1,
      'NAV-12 classeur visible, un seul volet'
    );
  });
  void touche;
  void fils;
  await fin();
})();
