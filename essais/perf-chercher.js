// La recherche dans le texte sur le projet témoin : chaque lettre de la demande, Entrée, la frappe barre ouverte, tout remplacer.
(async () => {
  const { K, invoke, dors, note, attendre, fin, partie, $ } = outils();
  await attendre(() => K.etat().P && K.actif().ed.ids.length, 20000);
  await dors(1000);
  const p95 = l => [...l].sort((a, b) => a - b)[Math.ceil(l.length * .95) - 1].toFixed(1),
    image = () => new Promise(r => requestAnimationFrame(() => {
      const c = new MessageChannel();
      c.port1.onmessage = r;
      c.port2.postMessage(0);
    })), mesurer = async f => { const t = performance.now(); f(); await image(); return performance.now() - t; };
  const essayer = async nom => partie(nom, async () => {
    const e = K.actif().ed;
    e.vue.focus();
    K.lancer('trouver');
    let l = [], pire = ['', 0];
    for (const q of ['maison', 'le port', '"la mer"', 'e', 'nuit', "l'eau"]) for (let i = 1; i <= q.length; i++) {
      K.q1.value = q.slice(0, i);
      const d = await mesurer(() => K.q1.dispatchEvent(new Event('input')));
      l.push(d);
      if (d > pire[1]) pire = [q.slice(0, i) + ' : ' + $('#trouver small').textContent, d];
      await dors(15);
    }
    await note(`${nom}, une lettre dans le champ : ${p95(l)} ms ; pire ${pire[1].toFixed(0)} ms (${pire[0]})`);
    for (const q of ['maison', 'e']) {
      K.q1.value = q;
      K.q1.dispatchEvent(new Event('input'));
      await dors(200);
      l = [];
      const b = $('.tr-fleches button:last-child');
      for (let i = 0; i < 40; i++) { l.push(await mesurer(() => b.click())); await dors(10); }
      await note(`${nom}, occurrence suivante de « ${q} » : ${p95(l)} ms (${$('#trouver small').textContent})`);
    }
    e.vue.focus();
    l = [];
    let fait;
    e.frappe = () => fait?.();
    for (const c of 'la pluie tombait sur le port, et rien ne bougeait. la pluie encore. ') {
      const p = new Promise(r => { fait = r; }), t = await Promise.race([
        Promise.all([
          invoke('essai_touche', { t: c, m: 0 }), p.then(image).then(() => performance.timeOrigin + performance.now())
        ]),
        dors(2000)
      ]);
      if (t) l.push(t[1] - t[0]);
      await dors(35);
    }
    e.frappe = null;
    await note(`${nom}, frappe dans le texte, « e » teinté : ${p95(l)} ms`);
  });
  const ids = [...K.fiches.values()].filter(f => f.genre === 'texte').map(f => f.id);
  await K.ouvrir(ids.slice(0, 50));
  await dors(500);
  await essayer('50 000 mots');
  await partie('tout remplacer', async () => {
    const e = K.actif().ed;
    K.lancer('trouver');
    K.q1.value = 'port';
    K.q2.value = 'havre';
    K.q1.dispatchEvent(new Event('input'));
    const n = $('#trouver small').textContent, b = [...document.querySelectorAll('.tr-agir button')].at(-1),
      t = await mesurer(() => b.click()), t2 = await mesurer(() => e.annuler());
    await note(`50 000 mots, tout remplacer (${n}) : ${t.toFixed(0)} ms ; annuler : ${t2.toFixed(0)} ms`);
  });
  await K.ouvrir(K.etat().P.manifeste.racines.manuscrit);
  await dors(1500);
  await essayer('manuscrit entier');
  await fin();
})();
