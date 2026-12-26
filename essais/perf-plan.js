// Le plan sur le projet témoin (300 000 mots, 300 scènes, vingt personnages) : ouverture, lecture des présences, frappe dans le récit.
(async () => {
  const K = window.catulla, { invoke } = K, dors = ms => new Promise(r => setTimeout(r, ms)),
    note = m => invoke('essai_note', { m }),
    $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)],
    image = () => new Promise(r => requestAnimationFrame(() => {
      const c = new MessageChannel();
      c.port1.onmessage = r;
      c.port2.postMessage(0);
    })), p95 = l => [...l].sort((a, b) => a - b)[Math.ceil(l.length * .95) - 1].toFixed(1);
  try {
    while (!K.ed.ids.length) await dors(5);
    await dors(1000);
    const noms = ['Marie', 'Pierre', 'Jean', 'Anne', 'Paul', 'Lucie', 'Hugo', 'Claire', 'Louis', 'Alice'],
      r = K.etat().P.manifeste.racines.recherche, nouveaux = Array.from({ length: 20 }, (_, k) => ({
        id: crypto.randomUUID(), champs: { genre: 'texte', titre: `${noms[k % 10]} Nom${k}`, icone: 'personnage' }
      })), ids = nouveaux.map(n => n.id);
    await K.operer(() => ({
      nom: 'creer',
      nouveaux,
      arbre: K.S.arbre.map(n => n.id === r ? { ...n, enfants: [...(n.enfants ?? []), ...ids.map(id => ({ id }))] } : n)
    }));
    let t = performance.now();
    await invoke('nommes', { ids, courts: ids.map(() => '') });
    await note(`plan, lecture des présences dans tout le livre : ${Math.round(performance.now() - t)} ms`);
    t = performance.now();
    K.lancer('plan_livre');
    while (!$('.gr-bloc')) await image();
    await image();
    await note(`plan, ouverture : ${Math.round(performance.now() - t)} ms (${$$('.gr-bloc').length} scènes)`);
    await dors(1200);
    $('[data-mode=recit]').click();
    await dors(600);
    const x = $$('.gr-page textarea')[150], l = [];
    x.focus();
    await dors(400);
    let fait;
    x.addEventListener('input', () => fait?.());
    const s = 'elle ouvre la lettre, et marie comprend enfin. ';
    for (let i = 0; i < 120; i++) {
      const p = new Promise(r => { fait = r; }), z = await Promise.race([
        Promise.all([
          invoke('essai_touche', {
            t: s[i % s.length] === ' '
              ? 'space'
              : s[i % s.length] === ',' ? 'comma' : s[i % s.length] === '.' ? 'period' : s[i % s.length],
            m: 0
          }),
          p.then(image).then(() => performance.timeOrigin + performance.now())
        ]),
        dors(2000)
      ]);
      if (z) l.push(z[1] - z[0]);
      await dors(35);
    }
    const pires = [...l].sort((a, b) => b - a).slice(0, 3).map(x => x.toFixed(0)).join(', ');
    await note(`plan, frappe dans le récit : ${p95(l)} ms (${l.length}/120 touches ; les pires : ${pires} ms)`);
    await K.enregistrer();
    await note('échec d’enregistrement : ' + (K.etat().echec || 'aucun'));
  } catch (e) { await note('ÉCHEC ' + e + e.stack); }
  await invoke('essai_fin', { code: 0 });
})();
