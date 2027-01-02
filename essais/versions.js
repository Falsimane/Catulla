// Essais de la boîte des versions gardées : occasions, comparaison, lecture dans un volet, rétablissement, ménage.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, clic, para, planter, remplir, cliche, boite, fort, renoncer, fin, partie, pret, rac, fiche, texte, CT } = outils();
  await pret();
  const groupes = () => $$('.vg b').map(x => x.textContent),
    lignes = () => $$('.v b').map(x => x.firstChild.textContent),
    ligne = n => $$('.v').find(x => x.querySelector('b').firstChild.textContent === n), ouvrir = async () => {
      K.lancer('versions_projet');
      await boite();
      await dors(250);
    }, portee = async p => {
      $(`[data-portee=${p}]`).click();
      await dors(200);
    }, bout = c => $(`dialog [data-c=${c}]`), clore = async () => {
      $('.boitev .haut .rond').click();
      await dors(100);
    }, n = async id => (await invoke('instantanes', { id })).length;
  const l0 = await planter(rac().manuscrit, [
    [
      'Première partie',
      {},
      [
        'Le hangar', 'La pluie', 'Une visite', 'Le registre', 'Au large', 'Le retour', 'La clef'
      ].map(t => [t, { contenu: [para(`${t} : il faisait noir et le bois était neuf.`), para('Marthe attendit.')] }])
    ],
    ['Épilogue', { contenu: [para('Rien ne bouge.')] }]
  ]),
    [ch, a, b, c, d, e, f, g, seul] = l0;

  await partie('SNP-06', async () => {
    await K.ouvrir(seul);
    await ouvrir();
    vrai(
      !lignes().length
      && /garde l’état d’un texte/.test($('.vl').textContent)
      && bout('ve_retablir').disabled
      && bout('ve_lire').disabled,
      'SNP-06 projet sans version : expliqué'
    );
    await clore();
    for (const x of [a, b, c, d, e, f, g])
      await invoke('prendre_instantane', { id: x, titre: 'Avant le deuxième jet' });
    await K.ouvrir(a);
    K.volets[0].focus();
    await touche('End', CT);
    await taper(' Elle compta jusqu’à dix.');
    await K.prendre('Avant coupe');
    for (const x of [b, c]) await invoke('prendre_instantane', { id: x, titre: 'Avant remplacement' });
    K.volets[0].focus();
    await touche('End', CT);
    await taper(' Puis elle entra.');
    await ouvrir();
    egal([
      $('[data-portee=document]').getAttribute('aria-checked'),
      lignes().length
    ], ['true', 2], 'SNP-06 s’ouvre sur le document affiché');
    await portee('projet');
    egal([...groupes()].sort(), [
      'Avant le deuxième jet', 'Avant remplacement', 'Prises à la main'
    ], 'SNP-06 rangées par occasion');
    vrai(
      /7 documents/.test($('.vl').textContent) && /2, automatiques/.test($('.vl').textContent),
      'SNP-06 nombre et origine'
    );
    const av = lignes().length, s = $('.suite');
    egal(s?.textContent, 'Voir les 3 autres', 'SNP-06 longue occasion repliée');
    s.click();
    await dors(100);
    egal([lignes().length, !!$('.suite')], [av + 3, false], 'SNP-06 dépliée');
    remplir($('dialog [name=version]'), 'pluie');
    await dors(200);
    egal([...new Set(lignes())], ['La pluie'], 'SNP-06 cherchée par titre');
    remplir($('dialog [name=version]'), 'deuxieme hang');
    await dors(200);
    egal(lignes(), ['Le hangar'], 'SNP-06 par titre et nom, sans accents');
    vrai(
      /mots ajoutés/.test($('.tetev [role=status]').textContent) && $('.vt ins') && /compta/.test($('.vt').textContent),
      'SNP-06 comparée au texte actuel',
      $('.tetev').textContent
    );
    await cliche('versions');
    remplir($('dialog [name=version]'), 'zzz');
    await dors(150);
    vrai(
      !lignes().length && /Rien|Aucun/i.test($('.vl').textContent) && bout('ve_lire').disabled,
      'SNP-06 rien trouvé',
      $('.vl').textContent
    );
    remplir($('dialog [name=version]'), '');
    await dors(150);
    // Clavier.
    $('.v.choisi').focus();
    await touche('Home');
    await dors(120);
    const p = $('.v.choisi').dataset.v;
    await touche('Down');
    await dors(120);
    vrai($('.v.choisi').dataset.v !== p && document.activeElement === $('.v.choisi'), 'SNP-06 flèches');
    await touche('space');
    await dors(80);
    vrai($('.v.choisi input').checked && !bout('ve_oter').hidden, 'SNP-06 Espace coche');
    await touche('space');
    await dors(80);
    vrai(bout('ve_oter').hidden, 'SNP-06 et décoche');
    // Lire dans l'autre volet.
    ligne('Le registre').click();
    await dors(200);
    bout('ve_lire').click();
    // L'autre volet s'ouvre, puis lit la version sur le disque : on attend son texte, pas une durée.
    await attendre(() => /bois était neuf/.test(K.volets[1]?.surface?.textContent ?? ''));
    const v1 = K.volets[1];
    vrai(
      K.prefs.division !== 'non'
      && v1?.vue === 'version'
      && v1.sel[0] === d
      && /Lecture seule/.test(v1.el.querySelector('.bande.lue').textContent)
      && /bois était neuf/.test(v1.surface.textContent),
      'SNP-06 lue dans l’autre volet'
    );
    vrai(
      !v1.surface.querySelector('[contenteditable=true]') && K.volets[0].sel[0] === a,
      'SNP-06 le texte reste en face'
    );
    v1.focus();
    await dors(60);
    await taper('xyz');
    await K.enregistrer();
    vrai(!/xyz/.test(JSON.stringify(await invoke('lire', { id: d }))), 'SNP-06 la frappe n’y change rien');
    await cliche('version-lue');
    v1.el.querySelector('[data-c=ve_revenir]').click();
    await dors(300);
    vrai(v1.vue === 'texte' && v1.sel[0] === d && !v1.zone.hidden, 'SNP-06 retour au texte');
    K.lancer('un_volet');
    await dors(200);
  });
  await partie('SNP-06 rétablir', async () => {
    await K.ouvrir(a);
    await dors(100);
    const avant = K.volets[0].zone.textContent, nb = await n(a);
    await ouvrir();
    await portee('document');
    $$('.v').at(-1).click();
    await dors(250);
    bout('ve_retablir').click();
    await attendre(() => $$('dialog').length === 2);
    $$('dialog').at(-1).querySelector('.fort').click();
    await attendre(() => !$('dialog'));
    await dors(300);
    vrai(
      !/compta/.test(K.volets[0].zone.textContent) && await n(a) === nb + 1,
      'SNP-06 version rétablie, texte remplacé gardé'
    );
    K.volets[0].focus();
    await touche('z', CT);
    await dors(150);
    egal(K.volets[0].zone.textContent, avant, 'SNP-06 annulable par Ctrl+Z');
    await K.enregistrer();
    await K.ouvrir(seul);
    await ouvrir();
    await portee('projet');
    $$('.v').find(x => x.dataset.v.startsWith(b)).click();
    await dors(250);
    vrai(
      bout('ve_retablir').disabled && /identiques/.test($('.tetev').textContent),
      'SNP-06 version identique : rien à rétablir'
    );
    await clore();
  });
  await partie('SNP-06 ménage', async () => {
    await K.ouvrir(seul);
    await ouvrir();
    await portee('projet');
    $('[data-groupe="auto:Avant remplacement"]').click();
    await dors(100);
    egal(bout('ve_oter').textContent, 'Supprimer les 2 cochées…', 'SNP-06 occasion cochée d’un coup');
    const total = async () => (await invoke('versions')).length, avant = await total();
    bout('ve_oter').click();
    await attendre(() => $$('dialog').length === 2);
    vrai(
      $$('dialog').at(-1).matches('.grave') && document.activeElement.textContent === 'Annuler',
      'SNP-06 question sans retour, clavier sur Annuler'
    );
    document.activeElement.click();
    await dors(150);
    egal([await total(), $$('.v input:checked').length], [avant, 2], 'SNP-06 renoncer ne supprime rien');
    bout('ve_oter').click();
    await attendre(() => $$('dialog').length === 2);
    $$('dialog').at(-1).querySelector('.fort').click();
    await attendre(() => $$('dialog').length === 1);
    await dors(300);
    egal([
      await total(),
      groupes().includes('Avant remplacement'),
      bout('ve_oter').hidden
    ], [avant - 2, false, true], 'SNP-06 supprimées');
    vrai(/bois était neuf/.test(JSON.stringify(await invoke('lire', { id: c }))), 'SNP-06 les textes ne bougent pas');
    if (!$$('.v').some(x => x.dataset.v.startsWith(f))) $('.suite')?.click();
    await dors(100);
    $$('.v').find(x => x.dataset.v.startsWith(f)).querySelector('input').click();
    await dors(60);
    egal([
      bout('ve_oter').textContent,
      $('[data-groupe^="Avant le deuxième"]').indeterminate
    ], ['Supprimer la version cochée…', true], 'SNP-06 une seule : au singulier, occasion à demi cochée');
    await clore();
    K.lancer('aller_a');
    await boite();
    remplir($('dialog input'), 'instantane');
    await dors(200);
    vrai(/Toutes les versions/.test($('dialog').textContent), 'NAV-12 « instantané » trouve les versions');
    $('dialog').dispatchEvent(new Event('fermer'));
    await dors(100);
    K.choisir(d);
    K.lancer('jeter');
    await dors(150);
    await ouvrir();
    await portee('projet');
    if ($('.suite')) $('.suite').click();
    await dors(100);
    vrai(lignes().includes('Le registre') && /corbeille/i.test($('.vl').textContent), 'SNP-06 document jeté : dit');
    await clore();
  });
  await fin();
})();
