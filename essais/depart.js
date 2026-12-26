// Un lancement sur l'accueil avec des réglages déjà là. Voir essais/depart.sh.
(async () => {
  const { K, $, attendre, vrai, fin, note, dors } = outils(), cas = window.__partie;
  vrai(await attendre(() => $('#accueil'), 5000) && !K.etat().P, `INT-09 ${cas} : l’accueil s’affiche`);
  await dors(300);
  await note(`DIVISION ${K.prefs.division} ${K.prefs.recents.length} ${$('#avis')?.textContent ?? ''}`);
  if (cas === 'secours') {
    vrai(/panneaux ont repris leur place/.test($('#avis')?.textContent ?? ''), 'SUR-17 départ manqué : dit et réparé');
    vrai(
      K.prefs.division === 'non' && K.prefs.recents[0] === '/absent.catulla' && K.prefs.abrev.length === 1
      && !sessionStorage.length,
      'SUR-17 seule la place des panneaux est oubliée',
      K.prefs
    );
  }
  if (cas === 'fermer-plan') {
    // Deux volets, puis le plan par-dessus, puis quitter.
    await K.invoke('essai_dialogue', { reponse: `${window.__dossier}/Le dernier feu.catulla` });
    await K.lancer('projet_exemple');
    await attendre(() => K.etat().P && $('#arbre'));
    await dors(400);
    await K.lancer('diviser_cote');
    await dors(500);
    await K.lancer('plan_livre');
    vrai(await attendre(() => $('.gr-bloc')), 'PLA-08 le plan avant de quitter');
    await dors(500);
    await K.lancer('quitter');
    return;
  }
  if (cas === 'rouvrir-plan') {
    $('#accueil .rec').click();
    vrai(await attendre(() => K.etat().P && $('.gr-bloc')), 'PLA-08 Catulla relancé : le livre se rouvre sur son plan');
    vrai(document.querySelectorAll('.gr-bloc').length === 12, 'PLA-08 avec toutes ses scènes');
    K.lancer('plan_livre');
    vrai(
      await attendre(() => !document.body.classList.contains('en-plan') && K.volets.length === 2
        && K.volets.every(v => v.el.offsetParent) && $('#arbre .ligne')?.offsetParent),
      'PLA-08 et derrière lui, le classeur et les deux volets'
    );
  }
  if (cas === 'fermer') {
    // Le geste d'un vrai utilisateur : deux volets, puis quitter.
    await K.invoke('essai_dialogue', { reponse: `${window.__dossier}/Le dernier feu.catulla` });
    await K.lancer('projet_exemple');
    await attendre(() => K.etat().P && $('#arbre'));
    await dors(400);
    await K.lancer('diviser_cote');
    await dors(700);
    vrai(K.volets.length === 2 && K.prefs.division === 'cote', 'VUE-01 deux volets avant de quitter');
    await K.lancer('quitter');
    return;
  }
  if (cas === 'rouvrir') {
    $('#accueil .rec').click();
    await attendre(() => K.etat().P && $('#arbre'));
    await dors(700);
    vrai(
      K.volets.length === 2 && K.volets.every(v => v.el.isConnected),
      'VUE-01 les deux volets reviennent avec le projet'
    );
  }
  await fin();
})();
