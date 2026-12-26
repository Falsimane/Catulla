// Texte continu : 50 000 mots en 50 documents, deux volets, puis tout le manuscrit. Une ligne « M id marque » par document pour continu.py.
(async () => {
  const { K, A, S, invoke, dors, note, vrai, attendre, fin, partie, $ } = outils();
  await attendre(() => K.etat().P && K.actif().ed.ids.length, 20000);
  await dors(1200);
  const p95 = l => {
    l.sort((a, b) => a - b);
    return l[Math.ceil(l.length * .95) - 1].toFixed(1);
  }, image = () => new Promise(r => requestAnimationFrame(() => {
    const c = new MessageChannel();
    c.port1.onmessage = r;
    c.port2.postMessage(0);
  }));
  const frappe = async (t, m = 0) => {
    const v = K.actif().ed;
    let fait;
    const p = new Promise(r => { fait = r; });
    v.frappe = () => fait();
    const x = await Promise.race([
      Promise.all([
        invoke('essai_touche', { t, m }),
        p.then(image).then(() => performance.timeOrigin + performance.now())
      ]),
      dors(2000)
    ]);
    v.frappe = null;
    await dors(25);
    return x ? x[1] - x[0] : 2000;
  };
  await partie('continu', async () => {
    const ids = [...K.fiches.values()].filter(f => f.genre === 'texte').map(f => f.id), l50 = ids.slice(0, 50);
    let t = performance.now();
    await K.ouvrir(l50);
    await image();
    await note(
      `affichage de 50 documents : ${Math.round(performance.now() - t)} ms, ${K.actif().ed.compte().mots} mots`
    );
    vrai(K.actif().ed.ids.length === 50, 'SCR-01 50 documents à la suite');
    const v = K.actif().ed;
    v.vue.focus();
    await dors(1500);
    let l = [];
    const ordre = l50.map((_, i) => l50[i * 17 % 50]);
    for (const [k, id] of ordre.entries()) {
      const n = v.sections.get(id).node.content.size,
        marque = 'q' + String.fromCharCode(97 + Math.floor(k / 26)) + String.fromCharCode(97 + k % 26);
      v.aller({ doc: id, pos: 3 + (k * 7919) % (n - 4) });
      await dors(15);
      for (const c of marque) l.push(await frappe(c));
      await note(`M ${id} ${marque}`);
    }
    await note(`frappe, vue continue : ${p95(l)} ms (${l.length} touches)`);
    vrai(await K.enregistrer(), 'SCR-01 tout est enregistré');
    const s = 'la pluie tombait ';
    K.lancer('diviser_cote');
    await attendre(() => K.volets[1]?.ed.ids.length);
    await K.ouvrir(l50, { volet: K.volets[1] });
    K.volets[1].focus();
    await dors(1500);
    l = [];
    for (let i = 0; i < 60; i++) l.push(await frappe(s[i % s.length]));
    await note(`frappe, même vue continue dans deux volets : ${p95(l)} ms`);
    vrai(
      K.volets[0].ed.vue.dom.textContent === K.volets[1].ed.vue.dom.textContent,
      'NAV-01 deux volets de 50 000 mots identiques après 60 touches'
    );
    for (let i = 0; i < 60; i++) await frappe('BackSpace');
    K.lancer('un_volet');
    await dors(300);
    l = [];
    K.lancer('i_fiche');
    await dors(400);
    const y = $('#synopsis');
    y.focus();
    for (let i = 0; i < 40; i++) {
      const a = performance.now();
      y.value += 'a';
      y.dispatchEvent(new Event('input'));
      await image();
      l.push(performance.now() - a);
      await dors(20);
    }
    await note(`frappe dans le synopsis : ${p95(l)} ms`);
    { // La même frappe, avec tout le projet dans une collection affichée.
      S.P.manifeste = await invoke('regler', {
        reglages: {
          collections: [
            {
              id: 'co-tout',
              nom: 'Tout',
              couleur: '#228844',
              ids: A.aplatir(S.arbre).map(x => x.id).filter(i => !Object.values(S.P.manifeste.racines).includes(i))
            }
          ]
        }
      });
      K.noter(K.etat().courant, {});
      await dors(300);
      $('#collection .choixcoll').click();
      await dors(100);
      [...document.querySelectorAll('.menu button')].at(-1).click();
      await dors(400);
      const n = document.querySelectorAll('#listecoll .ligne').length;
      l = [];
      y.focus();
      for (let i = 0; i < 40; i++) {
        const a = performance.now();
        y.value += 'a';
        y.dispatchEvent(new Event('input'));
        await image();
        l.push(performance.now() - a);
        await dors(20);
      }
      await note(`frappe dans le synopsis, collection de ${n} documents affichée : ${p95(l)} ms`);
      K.lancer('reveler');
      await dors(300);
      S.P.manifeste = await invoke('regler', { reglages: { collections: [] } });
    }
    y.value = ''; y.dispatchEvent(new Event('input')); K.lancer('inspecteur');
    for (const m of ['liege', 'plan']) {
      await K.ouvrir(ids[3]);
      K.actif().prefs.mode = m;
      await dors(300);
      t = performance.now();
      await K.ouvrir(K.etat().P.manifeste.racines.manuscrit);
      await image();
      await note(
        `affichage du manuscrit en ${m} : ${Math.round(performance.now() - t)} ms, ${K.actif().ordre().length} éléments`
      );
    }
    await K.ouvrir(ids[3]);
    K.actif().prefs.mode = 'texte';
    await dors(300);
    t = performance.now();
    await K.ouvrir(K.etat().P.manifeste.racines.manuscrit);
    await K.actif().regarder('texte');
    await image();
    await note(
      `affichage de tout le manuscrit : ${Math.round(
        performance.now() - t
      )} ms, ${K.actif().ed.ids.length} documents, ${K.actif().ed.compte().mots} mots`
    );
    K.actif().focus();
    await dors(3000);
    l = [];
    for (let i = 0; i < 40; i++) l.push(await frappe(s[i % s.length]));
    await note(`frappe, tout le manuscrit : ${p95(l)} ms`);
    for (let i = 0; i < 40; i++) await frappe('BackSpace');
    await K.enregistrer();
    await K.ouvrir(ids[3]);
    await dors(900);
  }); await fin();
})();
