// Essais des espaces de travail : ceux de Catulla, les vôtres, leur menu, leurs raccourcis, leur retour après réouverture.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, clic, para, planter, remplir, cliche, boite, fort, renoncer, fin, partie, pret, rac, fiche, texte, CT, MA } = outils();
  await pret();
  const etat = () => {
    const p = K.prefs;
    return [
      p.classeurVisible,
      $('#cote').hidden ? '' : p.onglet,
      p.division,
      K.volets.slice(0, p.division === 'non' ? 1 : 2).map(v => v.vue)
    ];
  }, nom = () => $('#espace span').textContent, ouvrir = async () => {
    $('#espace').click();
    await dors(80);
  }, prendre = async c => { await ouvrir(); $(`[data-espace="${c}"]`).click(); await dors(450); };
  const [ch, a, b, vide] = await planter(rac().manuscrit, [
    [
      'Première partie',
      {},
      [['Le port', { contenu: [para('Marthe arrive.')] }], ['La pluie', { contenu: [para('Il pleut.')] }]]
    ],
    ['Épilogue', { contenu: [para('Fin.')] }]
  ]);

  await partie('NAV-09', async () => {
    await K.ouvrir(b);
    K.volets[0].focus();
    await dors(150);
    await ouvrir();
    egal($$('.espace b').map(x => x.textContent), ['Écrire', 'Construire', 'Relire'], 'NAV-09 trois espaces fournis');
    vrai(
      $$('.espace .vignette rect').length > 20 && !$('[data-c=gerer_espaces]'),
      'NAV-09 vignettes, rien à gérer d’abord'
    );
    await cliche('espaces');
    await touche('Escape');
    await dors(60);
    vrai(!$('.volante'), 'NAV-09 Échap ferme');
    await prendre('ecrire');
    egal([etat(), nom()], [[true, 'fiche', 'non', ['texte']], 'Écrire'], 'NAV-09 Écrire');
    vrai(K.volets[0].ed.vue.hasFocus() && K.volets[0].sel[0] === b, 'NAV-09 le document reste, le curseur aussi');
    await touche('F2', MA);
    await dors(500);
    egal([etat(), nom()], [[true, '', 'cote', ['liege', 'texte']], 'Construire'], 'NAV-09 Construire par Maj+F2');
    vrai(K.volets[0].sel[0] === ch && K.volets[1].sel[0] === b, 'NAV-09 son dossier en fiches, son texte à côté');
    await cliche('construire');
    $(`.volet[data-volet="0"] [data-id="${a}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await dors(350);
    if (K.volets[1].sel[0] !== a) {
      const x = $(`.volet[data-volet="0"] [data-id="${a}"]`);
      for (const g of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
        x.dispatchEvent(new MouseEvent(g, { bubbles: true }));
      await dors(350);
    }
    egal(K.volets[1].sel[0], a, 'NAV-09 la fiche choisie s’ouvre à côté');
    K.volets[1].focus();
    await dors(60);
    await touche('F3', MA);
    await dors(500);
    egal([etat(), nom()], [[false, 'notes', 'non', ['texte']], 'Relire'], 'NAV-09 Relire par Maj+F3');
    egal(K.volets[0].sel[0], a, 'NAV-09 sur le texte que l’on avait sous les yeux');
    K.lancer('classeur');
    await dors(200);
    egal(nom(), 'Disposition', 'NAV-09 une disposition changée ne porte plus le nom');
    await ouvrir();
    vrai(!$('.espace[aria-pressed=true]'), 'NAV-09 ni la marque');
    await touche('Escape');
    await prendre('relire');
    await K.ouvrir(ch);
    await dors(150);
    await prendre('construire');
    vrai(
      K.volets[0].sel[0] === ch
      && K.volets[0].vue === 'liege'
      && K.volets[1].vue === 'texte'
      && K.volets[1].sel[0] === a,
      'NAV-09 depuis un dossier : ses fiches, et son premier texte',
      [
        K.volets[0].vue,
        K.volets[1].sel[0]
      ].join()
    );
    await prendre('ecrire');
  });
  await partie('NAV-09 les vôtres', async () => {
    await K.ouvrir(a);
    K.lancer('diviser_dessous');
    await dors(250);
    K.lancer('classeur');
    await dors(100);
    K.prefs.theme = 'clair';
    K.lancer('garder_espace');
    await boite();
    await dors(60);
    vrai($('dialog .fort').disabled, 'NAV-09 un nom est demandé');
    remplir($('dialog [name=nom]'), 'écrire');
    await dors(60);
    vrai($('dialog .fort').disabled && /déjà pris/.test($('dialog').textContent), 'NAV-09 nom déjà pris');
    remplir($('dialog [name=nom]'), 'Le soir');
    $('dialog [name=theme]').click();
    await dors(60);
    await cliche('garder-espace');
    await fort();
    await dors(200);
    egal(nom(), 'Le soir', 'NAV-09 gardée sous son nom');
    egal(K.prefs.espaces[0], {
      nom: 'Le soir',
      classeur: false,
      cote: 'fiche',
      division: 'dessous',
      ratio: K.prefs.ratio,
      modes: ['texte', 'texte'],
      suivi: false,
      theme: 'clair'
    }, 'NAV-09 ce qui est retenu');
    K.prefs.theme = 'sombre';
    await prendre('ecrire');
    egal(K.prefs.theme, 'sombre', 'NAV-09 les espaces fournis ne touchent pas au thème');
    await touche('F4', MA);
    await dors(500);
    egal([
      etat()[2],
      K.prefs.theme,
      nom()
    ], ['dessous', 'clair', 'Le soir'], 'NAV-09 Maj+F4 ramène le premier des vôtres');
    vrai(document.documentElement.dataset.theme === 'clair', 'NAV-09 thème appliqué');
    K.lancer('aller_a');
    await boite();
    remplir($('dialog input'), 'construire');
    await dors(150);
    vrai(/Maj\+F2/.test($('dialog').textContent), 'NAV-09 trouvé par « Rechercher ou agir »');
    await touche('Escape');
    await dors(80);
    await K.enregistrer();
    await dors(500);
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    $('.rec').click();
    await pret();
    await dors(400);
    egal(nom(), 'Le soir', 'NAV-09 retrouvée à la réouverture');
    await prendre('ecrire');
    await ouvrir();
    $('[data-c=gerer_espaces]').click();
    await boite();
    await dors(80);
    remplir($('dialog [name=espace-0]'), 'La nuit');
    $('dialog [data-c=es_reprendre]').click();
    await dors(60);
    egal($('dialog [name=espace-0]').value, 'La nuit', 'NAV-09 renommée');
    await fort();
    await dors(150);
    egal([
      K.prefs.espaces[0].nom,
      K.prefs.espaces[0].classeur,
      K.prefs.espaces[0].division
    ], ['La nuit', true, 'non'], 'NAV-09 mise à jour');
    K.lancer('gerer_espaces');
    await boite();
    await dors(60);
    $('dialog .champ .rond').click();
    await attendre(() => $$('dialog').length === 2);
    $$('dialog').at(-1).querySelector('.fort').click();
    await dors(150);
    vrai(
      /Aucun espace/.test($('dialog').textContent) && K.prefs.espaces.length === 1,
      'NAV-09 rien n’est retiré avant de valider'
    );
    await fort();
    await dors(100);
    egal(K.prefs.espaces, [], 'NAV-09 retirée');
    await touche('F4', MA);
    await dors(150);
    egal(etat()[2], 'non', 'NAV-09 raccourci sans espace : sans effet');
    K.prefs.espaces = [{ nom: 'Abîmé', modes: 4, cote: 'x', ratio: 'z' }, null, 7];
    await ouvrir();
    egal($$('.espace').length, 4, 'NAV-09 préférence abîmée : réparée ou écartée');
    $('[data-espace="Abîmé"]').click();
    await dors(300);
    vrai(K.volets[0].vue === 'texte', 'NAV-09 et utilisable');
    K.prefs.espaces = [];
  });
  await fin();
})();
