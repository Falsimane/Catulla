// Taper pendant une opération de structure : rien ne se perd, et la suite s'écrit là où l'opération a mené.
(async () => {
  const { K, S, planter, rac, para, dors, touche, fin, partie, pret, invoke, vrai, egal, attendre } = outils();
  await pret();
  const mots = 'Le vent tournait sur la digue et personne ne parlait. '.repeat(60), ed = () => K.actif().ed;
  const ids = await planter(rac().manuscrit, Array.from({ length: 200 }, (_, i) => [
    'D' + i, { contenu: [para(i < 6 ? '' : mots)] }
  ]));
  const bout = async i => {
    await K.ouvrir(i);
    const v = ed().vue, T = v.state.selection.constructor;
    v.dispatch(v.state.tr.setSelection(T.atEnd(v.state.doc)));
    K.actif().focus();
    await dors(120);
  };
  const grande = n => K.operer(() => ({
    nom: 'remplacer',
    modifs: ids.slice(6).map(id => ({ id, champs: { contenu: [para(mots + n)] } }))
  }));
  /** Lance l'opération, tape pendant qu'elle dure, et rend le nombre de touches parties avant sa fin. */
  const pendant = async (f, l) => {
    let fini = false, n = 0;
    const p = Promise.resolve(f()).then(() => { fini = true; });
    for (const t of l) {
      if (!fini) n++;
      await invoke('essai_touche', { t, m: 0 });
      await dors(8);
    }
    await p;
    await dors(500);
    return n;
  };
  const NOMS = { ' ': 'space', '\n': 'Return', '<': 'BackSpace' }, lettres = s => [...s].map(c => NOMS[c] ?? c);
  await partie('frappe', async () => {
    await bout(ids[0]);
    const s = 'elle attendait depuis une heure sur le quai', n = await pendant(() => grande('un'), lettres(s));
    vrai(n > 8, 'SUR-18 l’opération dure le temps de plusieurs touches', n);
    egal(ed().texte(ids[0]).trim(), s, 'SUR-18 rien ne se perd, l’ordre est gardé');
    await K.enregistrer();
    egal(
      (await invoke('lire_plusieurs', { ids: [ids[0]] }))[0].contenu.map(b => b.content?.[0].text),
      [s],
      'SUR-18 et c’est enregistré'
    );
  });
  await partie('touches', async () => {
    await bout(ids[1]);
    const n = await pendant(() => grande('deux'), lettres("l'eau montex<e\nfin"));
    vrai(n > 12, 'SUR-18 toutes ces touches tombent pendant l’opération', n);
    egal(ed().texte(ids[1]).trim(), 'l’eau montee\nfin', 'SUR-18 apostrophe, effacement et retour à la ligne aussi');
  });
  await partie('accents', async () => {
    await bout(ids[2]);
    const n = await pendant(() => grande('trois'), [
      'f', 'dead_circumflex', 'e', 't', 'e', 'space', 'b', 'dead_circumflex', 'a', 't', 'i'
    ]);
    egal(ed().texte(ids[2]).trim(), 'fête bâti', `SUR-18 accents en deux touches (${n} touches pendant l’opération)`);
  });
  await partie('collé', async () => {
    await bout(ids[3]);
    const p = grande('quatre'), d = new DataTransfer();
    d.setData('text/plain', 'Un passage collé.');
    vrai(await attendre(() => S.occupe, 500), 'SUR-18 opération en cours');
    ed().vue.dom.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
    await p;
    await dors(200);
    vrai(ed().texte(ids[3]).includes('Un passage collé.'), 'SUR-18 un collage aussi', ed().texte(ids[3]));
  });
  await partie('scinder', async () => {
    await bout(ids[4]);
    for (const c of 'avant') await touche(c);
    const avant = new Set(K.fiches.keys());
    await pendant(() => K.lancer('scinder'), lettres('suite'));
    const neuf = [...K.fiches.keys()].find(i => !avant.has(i));
    await K.enregistrer();
    const l = await invoke('lire_plusieurs', { ids: [ids[4], neuf] });
    egal(
      l.map(d => d.contenu.map(b => (b.content ?? []).map(x => x.text).join('')).join('')),
      ['avant', 'suite'],
      'SUR-18 après une scission, la suite s’écrit dans le nouveau document'
    );
  });
  await partie('créer', async () => {
    await bout(ids[5]);
    const avant = new Set(K.fiches.keys());
    await pendant(() => K.lancer('nouveau_texte'), lettres('port'));
    await touche('Return');
    await dors(300);
    const neuf = [...K.fiches.keys()].find(i => !avant.has(i));
    egal(
      [K.fiches.get(neuf)?.titre, ed().texte(neuf).trim(), ed().texte(ids[5]).trim()],
      ['port', '', ''],
      'SUR-18 après une création, dans le titre qui attend'
    );
  });
  await fin();
})();
