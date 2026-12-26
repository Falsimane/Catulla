(async () => {
  const K = window.catulla,
    { A, invoke, ed } = K,
    dors = ms => new Promise(r => setTimeout(r, ms)),
    note = m => invoke('essai_note', { m }),
    E = window.__partie,
    $ = s => document.querySelector(s),
    vrai = (c, m, d = '') => note((c ? 'ok    ' : 'ÉCHEC ') + m + (c ? '' : ' → ' + d));
  const attendre = async (f, ms = 5000) => {
    const t = Date.now();
    while (Date.now() - t < ms) { const v = await f(); if (v) return v; await dors(25); }
    return false;
  };
  await dors(500);
  const etat = () => JSON.stringify({
    doc: K.etat().courant,
    cur: ed.vue.state.selection.head,
    plis: [...K.etat().ouverts].sort(),
    zoom: getComputedStyle($('.ProseMirror')).fontSize,
    arbre: K.etat().arbre
  });
  if (E === 'un') {
    K.choisir(K.etat().P.manifeste.racines.manuscrit);
    for (let i = 0; i < 6; i++) {
      K.lancer(i < 5 ? 'nouveau_dossier' : 'nouveau_texte');
      await dors(200);
      $('#arbre input')?.blur();
      await dors(80);
    }
    vrai(A.ancetres(K.etat().arbre, K.etat().courant).length === 6, 'CLA-01 six niveaux');
    ed.vue.focus();
    for (const c of 'Il pleuvait.') await invoke('essai_touche', { t: c, m: 0 });
    await dors(60);
    await K.enregistrer();
    await dors(60);
    vrai($(`#arbre [data-id="${K.etat().courant}"] .t`).textContent === 'Il pleuvait.', 'CLA-15 titre tiré du texte');
    vrai($(`#arbre [data-id="${K.etat().courant}"] svg`).dataset.etat === 'texte texte', 'CLA-17 icône avec texte');
    for (let i = 0; i < 4; i++) await invoke('essai_touche', { t: 'Left', m: 0 });
    K.lancer('zoom_plus');
    await dors(80);
    await note('PRET ' + K.etat().courant);
    vrai(await attendre(async () => {
      dispatchEvent(new Event('focus'));
      await dors(200);
      return ed.texte(K.etat().courant) === 'Changé dehors.';
    }, 25000), 'PRJ-07 modification externe rechargée au retour dans la fenêtre', ed.texte(K.etat().courant));
    const cur = ed.vue.state;
    ed.vue.dispatch(cur.tr.setSelection(cur.selection.constructor.create(cur.doc, 5)));
    await dors(2500);
    await note('ETAT ' + etat());
    K.lancer('quitter');
  }
  if (E === 'deux') {
    const r = await attendre(() => $('#accueil .rec'));
    await dors(300);
    vrai(
      r && !K.etat().P && !K.prefs.rouvrir,
      'INT-09 lancé sans argument : l’accueil, même si un projet était ouvert'
    );
    vrai(document.activeElement === r, 'INT-09 dernier projet sous la touche Entrée');
    await invoke('essai_cliche', { nom: window.__sortie + '/accueil.png' });
    await invoke('essai_touche', { t: 'Return', m: 0 });
    await attendre(() => K.etat().P);
    await dors(400);
    await note('ETAT ' + etat());
    await invoke('essai_fin', { code: 0 });
  }
  if (E === 'second') {
    const d = await attendre(() => $('dialog[open]'));
    vrai(d && /déjà ouvert/.test(d.textContent), 'PRJ-06 seconde ouverture signalée');
    if (d) {
      $('dialog .fort').click();
      await attendre(() => K.etat().P);
      await dors(200);
      vrai(
        K.etat().P?.rapport.lectureSeule && $('.ProseMirror').contentEditable === 'false',
        'PRJ-06 ouvert en lecture seule'
      );
      const reg = JSON.stringify(K.S.P.manifeste.reglages);
      K.lancer('compiler');
      await attendre(
        () => $('dialog.compiler')
          && !$('.vue').hasAttribute('aria-busy')
          && $('.vue').shadowRoot.childElementCount > 1,
        8000
      );
      $('dialog.compiler [data-sortie=txt] input').click();
      await dors(900);
      await invoke('essai_dialogue', { reponse: window.__dossier + '/lu.txt' });
      $('dialog.compiler .fort').click();
      const ecrit = await attendre(() => !$('dialog.compiler'), 6000);
      await dors(200);
      vrai(ecrit && (await invoke('import_lire', {
        chemin: window.__dossier + '/lu.txt'
      })).blocs.length > 0
        && JSON.stringify(
          K.S.P.manifeste.reglages
        ) === reg, 'CMP-02 projet en lecture seule compilé, réglages inchangés');
    }
    await invoke('essai_fin', { code: 0 });
  }
})();
