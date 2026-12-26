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
