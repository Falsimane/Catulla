// Captures du README et du manuel, sur le projet d'exemple. Voir essais/captures.sh.
(async () => {
  const { K, S, A, fiche, $, cliche, dors, attendre, vrai, fin, pret, invoke } = outils();
  const theme = async x => {
    K.prefs.theme = x;
    document.documentElement.dataset.theme = x;
    await dors(150);
  };
  await pret();
  await invoke('essai_dialogue', { reponse: `${window.__dossier}/Le dernier feu.catulla` });
  await K.lancer('projet_exemple');
  vrai(
    await attendre(() => K.etat().P?.chemin.endsWith('Le dernier feu.catulla') && $('#arbre'), 9000),
    'captures : l’exemple est ouvert'
  );
  await dors(600);
  const nomme = t => A.aplatir(S.arbre).map(x => x.id).find(i => fiche(i).titre === t);
  const voir = async (titre, vue) => {
    K.reveler(nomme(titre));
    await K.ouvrir(nomme(titre));
    K.actif().regarder(vue);
    await dors(500);
  };
  // Les avis de l'ouverture cacheraient le texte.
  await attendre(() => !$('#avis')?.children.length, 12000);
  await theme('clair');
  await voir('L’arrivée', 'texte');
  await cliche('ecrire');
  await voir('La marée basse', 'liege');
  await cliche('liege');
  K.lancer('plan_livre');
  await attendre(() => $('.gr-bloc'));
  await dors(900);
  await cliche('plan');
  K.lancer('plan_livre');
  await attendre(() => !$('.en-plan'));
  K.lancer('compiler');
  await attendre(() => $('dialog.compiler'));
  const c = $('dialog.compiler'), vue = $('.vue', c), pret_ = async () => {
    await dors(500);
    await attendre(() => !vue.hasAttribute('aria-busy'));
    await dors(400);
  };
  await pret_();
  $('[data-sortie=pdf] input').click();
  await pret_();
  $('[name=format]', c).value = 'livre';
  $('[name=format]', c).dispatchEvent(new Event('change', { bubbles: true }));
  await pret_();
  $('[data-rubrique=ouvertures]', c).click();
  await dors(200);
  $('[data-tuile=ornement]', c).click();
  await pret_();
  $('[data-cle=co_avance]', c).click();
  await pret_();
  $('[data-cle=co_recule]', c).click();
  await pret_();
  document.activeElement.blur();
  await attendre(() => / sur /.test($('.ou', c).textContent));
  await cliche('compiler');
  $('dialog.compiler').dispatchEvent(new Event('fermer'));
  await dors(400);
  await K.lancer('i_fiche');
  await voir('Jeanne Morvan', 'texte');
  await cliche('fiche');
  await K.lancer('inspecteur');
  await theme('sombre');
  await voir('L’arrivée', 'texte');
  await cliche('sombre');
  await fin();
})();
