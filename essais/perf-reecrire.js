// Frappe avec une passe de révision allumée, puis avec chaque aspect de « Relire » : 1 000 mots et 50 000 mots. 95e centile, seuil 30 ms.
(async () => {
  const { K, dors, note, vrai, attendre, fin, partie, $, $$, invoke, boite, fort, planter, rac } = outils();
  await attendre(() => K.etat().P && K.actif().ed.ids.length, 20000);
  await dors(1200);
  const p95 = l => {
    l.sort((a, b) => a - b);
    return l[Math.ceil(l.length * .95) - 1];
  }, image = () => new Promise(r => requestAnimationFrame(() => {
    const c = new MessageChannel();
    c.port1.onmessage = r;
    c.port2.postMessage(0);
  }));
  const frappe = async t => {
    const v = K.actif().ed;
    let fait;
    const p = new Promise(r => { fait = r; });
    v.frappe = () => fait();
    const x = await Promise.race([
      Promise.all([
        invoke('essai_touche', { t, m: /[A-Z]/.test(t) ? 1 : 0 }),
        p.then(image).then(() => performance.timeOrigin + performance.now())
      ]),
      dors(2000)
    ]);
    v.frappe = null;
    await dors(35);
    return x ? x[1] - x[0] : 2000;
  };
  const PHRASE = 'la pluie tombait, et rien ne bougeait. ', mesure = async (nom, n, s = PHRASE) => {
    const l = [];
    for (let i = 0; i < n; i++) l.push(await frappe(s[i % s.length]));
    const v = p95(l);
    await note(`frappe, ${nom} : ${v.toFixed(1)} ms`);
    return v;
  };
  await partie('noms', async () => {
    const S = 'Al Be Mar Jea Pi Lou Cor Ann ';
    await planter(rac().recherche, [['Trois cents noms', {}, Array.from({ length: 300 }, (_, i) => [
      `${[
        'Albane', 'Berthe', 'Marthe', 'Jeanne', 'Pierre', 'Louise', 'Corentin', 'Anna'
      ][i % 8]} Nom${String.fromCharCode(97 + i % 26, 97 + (i * 7) % 26)}`,
      { icone: 'personnage' }
    ])]]);
    const ids = [...K.fiches.values()].filter(f => f.genre === 'texte' && !f.icone).map(f => f.id);
    for (const [quoi, l] of [['1 000 mots', [ids[10]]], ['50 000 mots', ids.slice(0, 50)]]) {
      await K.ouvrir(l);
      K.actif().ed.aller({ doc: l[0], pos: 40 });
      // Au bord d'un mot : au milieu, rien ne se propose, à dessein.
      const { vue } = K.actif().ed;
      let x = vue.state.selection.head;
      while (/\S/.test(vue.state.doc.textBetween(x, x + 1))) x++;
      vue.dispatch(vue.state.tr.setSelection(vue.state.selection.constructor.create(vue.state.doc, x)));
      K.actif().ed.vue.focus();
      await dors(900);
      let vus = 0;
      const o = new MutationObserver(() => { if ($('#noms')) vus++; });
      o.observe(document.body, { childList: true });
      vrai(await mesure(`${quoi}, noms proposés`, 87, S) < 30, `OBJ-07 ${quoi} sous le seuil`);
      o.disconnect();
      vrai(vus > 4, 'OBJ-07 des noms ont bien été proposés', vus);
    }
  });
  await partie('réécrire', async () => {
    const ids = [...K.fiches.values()].filter(f => f.genre === 'texte' && !f.icone).map(f => f.id);
    for (const [quoi, l, n] of [['1 000 mots', [ids[10]], 60], ['50 000 mots', ids.slice(0, 50), 50]]) {
      await K.ouvrir(l); K.actif().ed.aller({ doc: l[0], pos: 40 }); K.actif().ed.vue.focus(); await dors(900);
      if (!(K.etat().P.manifeste.reglages.revisions ?? []).length) {
        K.lancer('colorer');
        await boite();
        await fort();
        await attendre(() => !$('dialog'));
        await dors(300);
        K.actif().ed.vue.focus();
      }
      vrai(await mesure(`${quoi}, passe allumée`, n) < 30, `NOT-08 ${quoi} sous le seuil`);
      K.lancer('relire'); await dors(700);
      for (const a of $$('[data-aspect]').map(x => x.dataset.aspect).filter(Boolean).filter((x, i, t) =>
        t.indexOf(x) === i)) {
        $(`button[data-aspect=${a}]`).click();
        await dors(900);
        K.actif().ed.vue.focus();
        vrai(await mesure(`${quoi}, passe et ${a}`, 30) < 30, `REC-09 ${a}, ${quoi} sous le seuil`);
      }
      K.lancer('relire'); await dors(400);
    }
    await K.enregistrer();
  });
  await fin();
})();
