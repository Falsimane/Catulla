// Mesures sur la vraie application, projet de 300 000 mots. 95e centile.
(async () => {
  const K = window.catulla,
    { invoke, ed } = K, dors = ms => new Promise(r => setTimeout(r, ms)), note = m => invoke('essai_note', { m });
  const p95 = l => {
    l.sort((a, b) => a - b);
    return l[Math.min(l.length - 1, Math.ceil(l.length * .95) - 1)].toFixed(1);
  }, image = () => new Promise(r => requestAnimationFrame(() => {
    const c = new MessageChannel();
    c.port1.onmessage = r;
    c.port2.postMessage(0);
  }));
  try {
    while (!ed.ids.length) await dors(5);
    await image();
    await note(
      `ouverture jusqu'au texte affiché : ${Date.now() - window.__t0} ms ; index reconstruit : ${K.etat()
        .P.rapport.indexReconstruit} ; migré : ${K.etat().P.rapport.migre} ; documents : ${K.fiches.size}`
    );
    const ids = [...K.fiches.values()].filter(f => f.genre === 'texte').map(f => f.id); await dors(1500);
    let l = [];
    for (let i = 0; i < 100; i++) {
      const t = performance.now();
      await K.ouvrir(ids[(i * 37) % ids.length]);
      await image();
      l.push(performance.now() - t);
      await dors(20);
    }
    await note(`changement de document : ${p95(l)} ms`);
    l = [];
    const mots = ['maison', 'le', 'pierre', '"la mer"', 'xyzabc', 'nuit', 'vent', 'port', 'él', 'jour'];
    let n = 0;
    for (let i = 0; i < 50; i++) {
      const t = performance.now();
      K.qProjet.value = mots[i % 10];
      n += await K.chercher();
      await image();
      l.push(performance.now() - t);
    }
    K.qProjet.value = '';
    await K.chercher();
    await note(`recherche : ${p95(l)} ms (${n} résultats cumulés)`);
    await K.ouvrir(ids[10]);
    ed.vue.focus();
    await dors(800);
    l = [];
    let fait;
    ed.frappe = () => fait?.();
    const s = 'la pluie tombait sur le port, et rien ne bougeait. ';
    for (let i = 0; i < 200; i++) {
      const p = new Promise(r => { fait = r; });
      const t = await Promise.race([
        Promise.all([
          invoke('essai_touche', { t: s[i % s.length], m: 0 }),
          p.then(image).then(() => performance.timeOrigin + performance.now())
        ]),
        dors(2000)
      ]);
      if (t) l.push(t[1] - t[0]);
      await dors(35);
    }
    await note(`frappe : ${p95(l)} ms (${l.length}/200 touches ; document de ${ed.compte().mots} mots)`);
    await K.enregistrer(); await note('échec d’enregistrement : ' + (K.etat().echec || 'aucun'));
  } catch (e) { await note('ÉCHEC ' + e + e.stack); }
  await invoke('essai_fin', { code: 0 });
})();
