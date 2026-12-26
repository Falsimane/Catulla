// Étape 1 : taper sans arrêt ; le lanceur tue le programme (kill -9). Étape 2 : relire. Étape 3 : disque plein. Étape 4 : fermeture normale.
(async () => {
  const K = window.catulla,
    { invoke, ed } = K,
    dors = ms => new Promise(r => setTimeout(r, ms)), note = m => invoke('essai_note', { m }), E = window.__partie;
  while (!K.etat().P) await dors(20); await dors(300);
  if (E === 'tuer') {
    K.lancer('nouveau_texte');
    await dors(300);
    ed.vue.focus();
    await note(`D ${K.etat().courant}`);
    for (let i = 0; ; i++) {
      for (const c of `m${i} `) await invoke('essai_touche', { t: c, m: 0 });
      await dors(40);
      const m = ed.texte(K.etat().courant).trim().split(' ').pop();
      await note(`T ${Date.now()} ${m}`);
    }
  }
  if (E === 'relire') {
    await note(`RELU ${K.etat().courant} ${JSON.stringify(ed.texte(K.etat().courant))}`);
    await invoke('essai_fin', { code: 0 });
  }
  if (E === 'plein') {
    K.lancer('nouveau_texte');
    await dors(400);
    ed.vue.focus();
    ed.vue.dispatch(ed.vue.state.tr.insertText('mot '.repeat(100000)));
    await dors(2500);
    await note('PLEIN ' + document.querySelector('#etat.mal')?.textContent);
    await note('PRET');
    for (let i = 0; i < 200 && (K.sales.size || document.querySelector('#etat.mal')); i++) await dors(100);
    await note('REPRIS ' + (K.sales.size === 0) + ' ' + document.querySelector('#etat').textContent);
    await invoke('essai_fin', { code: 0 });
  }
  if (E === 'fermer') {
    K.lancer('nouveau_texte');
    await dors(300);
    ed.vue.focus();
    for (const c of 'fin') await invoke('essai_touche', { t: c, m: 0 });
    await dors(60);
    await invoke('essai_fermer');
  }
})();
