// Captures du README, sur le projet d'exemple. Voir essais/captures.sh.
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
  await voir("L'arrivée", 'texte');
  await cliche('ecrire');
  await voir('La marée basse', 'liege');
  await cliche('liege');
  await theme('sombre');
  await voir("L'arrivée", 'texte');
  await cliche('sombre');
  await fin();
})();
