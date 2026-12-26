// Le dossier du projet disparaît (disque débranché) ou se ferme à l'écriture pendant que l'on tape, puis revient. Lancé par essais/pannes.sh.
(async () => {
  const { K, S, dors, touche, taper, fin, pret, vrai, egal, attendre, note, invoke, boite, renoncer, $ } = outils();
  await pret();
  const E = window.__partie;
  K.lancer('nouveau_texte');
  await dors(400);
  const id = K.actif().courant(), ed = K.actif().ed;
  K.actif().focus();
  await taper('avant ');
  vrai(await K.enregistrer(), 'enregistré avant la panne');
  await note('PRET');
  const mal = await attendre(async () => { await taper('pendant '); return $('#etat.mal'); }, 25000);
  vrai(mal, `SUR-12 ${E} : la panne se voit au pied de la fenêtre`, $('#etat')?.textContent);
  await note('DIT ' + $('#etat').textContent);
  await taper('encore ');
  vrai(K.sales.has(id), `SUR-12 ${E} : le texte reste à enregistrer`);
  // Une opération refusée ne change rien à l'écran.
  const arbre = JSON.stringify(S.arbre);
  K.lancer('nouveau_dossier');
  await dors(600);
  egal(JSON.stringify(S.arbre), arbre, `SUR-12 ${E} : créer un dossier est refusé, le classeur ne bouge pas`);
  // Fermer quand même : le texte non enregistré est d'abord mis à l'abri, et l'on peut encore renoncer.
  K.lancer('fermer_projet');
  const q = await boite();
  vrai(
    /secours\/.*\.txt/.test(q?.textContent),
    `SUR-13 ${E} : fermer pendant la panne dit où le texte est gardé`,
    q?.textContent
  );
  await note('BOITE ' + q?.textContent.replace(/\n/g, ' '));
  await renoncer();
  await dors(300);
  vrai(S.P && K.sales.has(id), `SUR-13 ${E} : annuler, le projet reste ouvert`);
  await note('RENDS');
  vrai(
    await attendre(() => !K.sales.size && !$('#etat.mal'), 20000),
    `SUR-12 ${E} : tout s’enregistre seul au retour`,
    $('#etat').textContent
  );
  K.actif().focus();
  await taper('apres');
  await K.enregistrer();
  const vu = ed.texte(id), d = (await invoke('lire_plusieurs', { ids: [id] }))[0];
  egal(
    d.contenu.map(b => (b.content ?? []).map(x => x.text).join('')).join('\n'),
    vu,
    `SUR-12 ${E} : même texte à l’écran et sur le disque`
  );
  vrai(/avant pendant .*encore .*apres/.test(vu), `SUR-12 ${E} : rien ne manque`, vu);
  await note('TEXTE ' + vu);
  void touche;
  await fin();
})();
