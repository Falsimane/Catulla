// Balayer le texte à la souris : vraie souris GTK, page suivie à chaque pas. Rien ne doit sauter, ni partir tout seul.
(async () => {
  const { K, A, S, $, planter, rac, para, dors, fin, pret, partie, vrai, egal, pointeur, touche, attendre, note, invoke } = outils();
  await pret();
  const phrase = (k, n) => Array.from({ length: n }, (_, i) => `mot${k}x${i}`).join(' ');
  await planter(rac().manuscrit, [
    ['Long', {
      contenu: Array.from({ length: 80 }, (_, i) => para(phrase(i, i % 5 ? 45 : 4))),
      notes: Array.from({ length: 30 }, (_, i) => para(phrase('n' + i, 20)))
    }],
    ['Un', { contenu: Array.from({ length: 6 }, (_, i) => para(phrase('a' + i, 30))) }],
    ['Deux', { contenu: Array.from({ length: 6 }, (_, i) => para(phrase('b' + i, 30))) }]
  ]);
  const doc = n => A.aplatir(S.arbre).map(x => x.id).find(i => K.fiches.get(i)?.titre === n);
  let e, z, r, mx, my;
  const sel = () => e.vue.state.selection, defile = () => Math.round(z.scrollTop);
  /** Hauteur, à l'écran, du bout que tient la souris. */
  const bout = () => e.vue.coordsAtPos(sel().head);
  const visible = () => { const c = bout(); return c.bottom > r.top - 9 && c.top < r.bottom + 9; };
  const caser = () => {
    z = e.zone;
    r = z.getBoundingClientRect();
    const t = e.vue.dom.getBoundingClientRect();
    [mx, my] = [Math.round((t.left + t.right) / 2), Math.round((r.top + r.bottom) / 2)];
  };
  const montrer = async (quoi, haut) => {
    await K.ouvrir(quoi);
    e = K.actif().ed;
    await dors(200);
    caser();
    await poser(haut);
  };
  /** Aucun mot choisi : un appui sur des mots choisis les emporterait. */
  const poser = async haut => {
    e.vue.dispatch(e.vue.state.tr.setSelection(sel().constructor.near(e.vue.state.doc.resolve(3))));
    z.scrollTop = haut;
    await dors(90);
  };
  /** Le signe qui suit la sélection : rien, ou une espace, quand elle finit avec un mot. */
  const suivant = () => e.vue.state.doc.textBetween(sel().to, Math.min(sel().to + 1, e.vue.state.doc.content.size));
  const presser = async (x = mx, y = my) => { await pointeur('va', x, y, false); await pointeur('appui', x, y); };
  const mener = async (x, y, n = 6) => {
    const [x0, y0] = mener.la;
    for (let i = 1; i <= n; i++) await pointeur('va', x0 + (x - x0) * i / n, y0 + (y - y0) * i / n);
    mener.la = [x, y];
  };
  const lacher = async () => { await pointeur('lache', ...mener.la, true); await dors(60); };
  const saisir = async (haut, x = mx, y = my) => { await poser(haut); mener.la = [x, y]; await presser(x, y); };

  await partie('dans le texte', async () => {
    await montrer(doc('Long'), 2500);
    await saisir(2500);
    const la = sel().head;
    await pointeur('va', mx + 2, my + 1);
    await pointeur('va', mx - 2, my - 1);
    await lacher();
    vrai(sel().empty && defile() === 2500, 'EDT-30 un clic qui tremble reste un clic', [sel().from, sel().to]);
    vrai(Math.abs(sel().head - la) < 2, 'EDT-30 le curseur est où l’on a cliqué');
    await saisir(2500);
    await mener(mx + 60, my);
    const l1 = bout().top;
    egal([sel().from, defile()], [sel().anchor, 2500], 'EDT-30 vers la droite : la sélection part de l’appui');
    await mener(mx + 60, my + 62);
    vrai(
      bout().top - l1 > 25 && bout().top - l1 < 95 && defile() === 2500,
      'EDT-30 deux lignes plus bas, pas davantage',
      bout().top - l1
    );
    await lacher();
    vrai(!sel().empty && defile() === 2500, 'EDT-30 la sélection reste une fois le bouton lâché');
    // Le temps qu'un second appui ne compte plus pour un double-clic.
    await dors(700);
    await poser(2500);
    await pointeur('appui', mx, my);
    await pointeur('lache', mx, my, true);
    const ancre = sel().head;
    vrai(sel().empty, 'EDT-30 un clic seul pose le curseur');
    await dors(700);
    egal(ancre, sel().head, 'EDT-30 et il n’en bouge plus');
  });

  await partie('mots et paragraphes entiers', async () => {
    const choisi = () => e.vue.state.doc.textBetween(sel().from, sel().to, '|');
    for (const [nom, fois] of [['double', 2], ['triple', 3]]) {
      await poser(2500);
      await dors(700);
      for (let k = 0; k < fois; k++) {
        await presser();
        if (k < fois - 1) await pointeur('lache', mx, my, true);
      }
      const seul = choisi(), de = sel().from;
      vrai(
        fois === 2 ? /^mot\d+x\d+$/.test(seul) : seul.split(' ').length === 45,
        `EDT-30 ${nom}-clic`,
        seul.slice(0, 40)
      );
      mener.la = [mx, my];
      await mener(mx + 60, my + 160);
      const long = choisi();
      vrai(
        sel().from === de
        && long.length > seul.length
        && /x\d+$/.test(long)
        && /^\W?$/.test(suivant())
        && defile() === 2500,
        `EDT-30 ${nom}-clic puis glisser : des ${fois === 2 ? 'mots' : 'paragraphes'} entiers`,
        long.slice(-30)
      );
      await lacher();
    }
    const m = sel().from + 20;
    await dors(700);
    await presser();
    await pointeur('lache', mx, my, true);
    await dors(80);
    vrai(sel().empty, 'EDT-30 un clic sur des mots choisis les relâche', [sel().from - m, sel().to - m]);
  });

  await partie('dans les marges', async () => {
    await saisir(2500);
    const y0 = bout().top;
    await mener(r.left + 12, my);
    const g = sel().head;
    vrai(Math.abs(bout().top - y0) < 40, 'EDT-30 dans la marge gauche : même ligne', bout().top - y0);
    await mener(r.left + 12, my - 150);
    vrai(sel().head < g - 60 && defile() === 2500, 'EDT-30 en remontant dans la marge, la sélection suit', [
      g,
      sel().head
    ]);
    vrai(Math.abs(bout().top - (my - 150)) < 45, 'EDT-30 elle suit à la hauteur de la souris', bout().top - my + 150);
    await mener(r.right - 30, my + 150, 10);
    vrai(
      Math.abs(bout().top - (my + 150)) < 45 && defile() === 2500,
      'EDT-30 dans la marge droite aussi',
      bout().top - my - 150
    );
    await mener(60, my + 90);
    vrai(Math.abs(bout().top - (my + 90)) < 45 && defile() === 2500, 'EDT-30 par-dessus le classeur aussi');
    await lacher();
    // Partir de la marge.
    const texte = e.vue.dom.getBoundingClientRect();
    if (texte.left - r.left > 20) {
      await saisir(2500, r.left + 14, my);
      vrai(
        sel().empty && Math.abs(bout().top - my) < 45,
        'EDT-30 un clic dans la marge va à sa ligne',
        bout().top - my
      );
      await mener(r.left + 14, my + 100);
      vrai(!sel().empty && Math.abs(bout().top - my - 100) < 45, 'EDT-30 balayer depuis la marge prend les lignes');
      await lacher();
    } else vrai(false, 'EDT-30 la marge manque à l’essai', [texte.left, r.left]);
  });

  /** Points par seconde, souris immobile à cet endroit. */
  const allure = async (y, ms) => {
    await mener(mx, y, 5);
    await dors(60);
    const a = z.scrollTop, t = performance.now();
    await dors(ms);
    return (z.scrollTop - a) / (performance.now() - t) * 1000;
  };
  await partie('au-delà des bords', async () => {
    for (const [nom, dehors, sens] of [['haut', d => r.top - d, -1], ['bas', d => r.bottom + d, 1]]) {
      await saisir(3000);
      await mener(mx, dehors(-20));
      vrai(defile() === 3000, `EDT-30 ${nom} : près du bord, rien ne défile`, defile());
      const lent = await allure(dehors(8), 350) * sens, vif = await allure(dehors(34), 350) * sens;
      vrai(lent > 40 && lent < 220, `EDT-30 ${nom} : au ras du bord, quelques lignes par seconde`, Math.round(lent));
      vrai(vif > lent * 1.3 && vif < 480, `EDT-30 ${nom} : plus loin, plus vite, sans s’emballer`, [
        Math.round(lent),
        Math.round(vif)
      ]);
      // Vingt petits mouvements : ce n'est pas la souris qui fait avancer la page.
      const a = z.scrollTop, t = performance.now();
      for (let i = 0; i < 20; i++) await pointeur('va', mx + i % 2, dehors(34));
      const v = Math.abs(z.scrollTop - a) / (performance.now() - t) * 1000;
      vrai(v < 480, `EDT-30 ${nom} : remuer la souris n’accélère rien`, Math.round(v));
      vrai(visible(), `EDT-30 ${nom} : le bout de la sélection reste à l’écran`, bout().top);
      await mener(mx, my);
      await dors(60);
      const b = defile();
      await dors(250);
      vrai(defile() === b && Math.abs(bout().top - my) < 45, `EDT-30 ${nom} : revenu dans le texte, tout s’arrête`, [
        b,
        defile()
      ]);
      await mener(mx, dehors(34));
      await lacher();
      const c = defile();
      await dors(300);
      egal(defile(), c, `EDT-30 ${nom} : bouton lâché dehors, tout s’arrête`);
    }
    await saisir(3000);
    await mener(mx, 4);
    await dors(900);
    vrai(defile() > 1500, 'EDT-30 tout en haut de la fenêtre, une seconde : la page reste lisible', defile());
    await lacher();
  });

  await partie('dans une suite de textes', async () => {
    await montrer(rac().manuscrit, 1500);
    await saisir(1500);
    await mener(mx, 4, 8);
    for (let i = 0; i < 8; i++) await pointeur('va', mx + i % 2, 4);
    await dors(1000);
    vrai(defile() > 200 && sel().head > 200, 'EDT-30 la page ne part pas au début du livre', [defile(), sel().head]);
    vrai(visible(), 'EDT-30 le bout de la sélection reste à l’écran');
    await lacher();
    const bas = z.scrollHeight - z.clientHeight - 900;
    await saisir(bas);
    await mener(mx, r.bottom + 20);
    await dors(500);
    vrai(sel().head > sel().anchor && defile() < bas + 400, 'EDT-30 vers le bas non plus', [bas, defile()]);
    await lacher();
  });

  await partie('sur ce qui n’est pas une ligne', async () => {
    const points = await new Promise(q => {
      const c = document.createElement('canvas');
      c.width = 300;
      c.height = 120;
      c.toBlob(q, 'image/png');
    }), { id: src, ext } = await invoke('deposer_image', new Uint8Array(await points.arrayBuffer())),
      mixte = k => [
        para(phrase(k, 40)), para(''), para(
          '* * *',
          'centre'
        ), para('Un titre', 'titre'), para(phrase(k + 'c', 25), 'citation'),
        {
          type: 'image',
          attrs: { src, ext, taille: 'petite', desc: '', l: 300, h: 120 },
          content: [{ type: 'text', text: 'Légende' }]
        },
        para(phrase(k + 'd', 30))
      ];
    await planter(rac().recherche, [['Mixte', {}, [1, 2, 3].map(i => [`Partie ${i}`, { contenu: mixte('m' + i) }])]]);
    await montrer(doc('Mixte'), 120);
    // Du haut en bas, sur trois colonnes : le bout de la sélection est toujours dans ce que la souris survole.
    for (const [nom, x] of [['à gauche', r.left + 6], ['au milieu', mx], ['à droite', r.right - 4]]) {
      await saisir(120, mx, r.top + 60);
      let pire = 0, ou = 0;
      for (let y = r.top + 70; y < r.bottom - 10; y += 22) {
        await pointeur('va', x, y);
        // Le paragraphe où se trouve ce bout, ou l'image avec sa légende.
        const p = e.vue.domAtPos(sel().head).node,
          c = (p.closest ? p : p.parentElement).closest('p,figure').getBoundingClientRect(),
          d = y < c.top ? c.top - y : y > c.bottom ? y - c.bottom : 0;
        if (d > pire) [pire, ou] = [d, y];
      }
      mener.la = [x, r.bottom - 10];
      await lacher();
      vrai(pire < 40 && defile() === 120, `EDT-30 images, titres et vides, ${nom} : aucun saut`, [
        Math.round(pire),
        Math.round(ou)
      ]);
    }
    // Un avis posé sur le texte.
    await saisir(120, mx, my - 100);
    const voile = document.createElement('div');
    voile.style.cssText = `position:fixed;z-index:99;left:${mx - 90}px;top:${my
      + 20}px;width:180px;height:60px;background:#888`;
    document.body.append(voile);
    await mener(mx, my + 50);
    vrai(
      Math.abs(bout().top - my - 50) < 150,
      'EDT-30 un avis posé sur le texte ne fait pas sauter la sélection',
      bout().top - my
    );
    voile.remove();
    await lacher();
  });
  await partie('deux volets, machine à écrire', async () => {
    await montrer(doc('Long'), 1200);
    await K.C.diviser_cote.faire();
    await dors(300);
    await K.ouvrir(doc('Long'));
    await dors(200);
    e = K.actif().ed;
    caser();
    const autre = K.volets.find(v => v.el.isConnected && v.ed !== e).ed, y = autre.zone.scrollTop,
      q = autre.zone.getBoundingClientRect();
    await saisir(1200);
    await mener((q.left + q.right) / 2, my + 40);
    vrai(
      !sel().empty && defile() === 1200 && autre.zone.scrollTop === y,
      'EDT-30 passer sur l’autre volet n’y change rien'
    );
    vrai(Math.abs(bout().top - my - 40) < 45, 'EDT-30 la sélection suit la hauteur de la souris', bout().top - my);
    await lacher();
    await K.C.un_volet.faire();
    await montrer(doc('Long'), 2000);
    K.prefs.machine = true;
    await saisir(2000, mx, r.top + 90);
    egal(defile(), 2000, 'FOC-04 un clic ne déplace pas la page sous la souris');
    await mener(mx + 30, r.top + 90);
    vrai(
      sel().to - sel().from < 30 && defile() === 2000,
      'FOC-04 un petit geste choisit peu de texte',
      sel().to - sel().from
    );
    await lacher();
    await poser(2000);
    await presser(mx, r.top + 90);
    mener.la = [mx, r.top + 90];
    await lacher();
    await touche('a');
    vrai(
      await attendre(() => Math.abs(bout().top - (r.top + r.height * .45)) < 40),
      'FOC-04 à la première touche, la ligne revient au milieu',
      bout().top
    );
    K.prefs.machine = false;
  });

  await partie('plein écran et notes', async () => {
    K.lancer('focus');
    await dors(500);
    e = K.actif().ed;
    caser();
    await saisir(2500);
    if (r.top < 22) {
      const v = -await allure(3, 400);
      vrai(v > 40 && v < 700, 'EDT-30 plein écran : le bord même fait défiler', Math.round(v));
    } else await note(`plein écran : zone à ${r.top}`);
    await lacher();
    K.lancer('focus');
    await dors(400);
    if ($('#cote').hidden) { K.lancer('inspecteur'); await dors(300); }
    await montrer(doc('Long'), 0);
    const zn = await attendre(() => $('.znotes .ProseMirror')), c = $('.znotes');
    c.scrollIntoView({ block: 'center' });
    await dors(150);
    const b = c.getBoundingClientRect(), txt = () => getSelection().toString().length;
    await pointeur('va', b.left + 60, b.top + 30, false);
    await pointeur('appui', b.left + 60, b.top + 30);
    mener.la = [b.left + 60, b.top + 30];
    await mener(b.left + 90, b.top + 75);
    vrai(
      txt() > 5 && txt() < 400 && zn.contains(document.activeElement),
      'EDT-30 dans les notes de l’inspecteur aussi',
      txt()
    );
    await lacher();
  });
  await partie('premier clic', async () => {
    // Le clavier est ailleurs, là où un vrai clic l'a laissé : le premier clic dans le texte ne doit pas faire bouger la page.
    const cliquer = async (x, y) => {
      await pointeur('va', x, y, false);
      await pointeur('appui', x, y);
      await pointeur('lache', x, y, true);
    }, classeur = async n => {
      K.reveler(doc(n));
      await dors(60);
      const b = $(`#arbre [data-id="${doc(n)}"]`).getBoundingClientRect();
      await cliquer(b.left + 60, b.top + b.height / 2);
      await attendre(() => K.actif().ed.ids.join() === doc(n));
      await dors(350);
      e = K.actif().ed;
      caser();
    }, essayer = async (nom, haut, x = mx, y = my, sauf) => {
      if (haut !== null) { z.scrollTop = haut; await dors(120); }
      const y0 = defile(), vise = e.vue.posAtCoords({ left: Math.max(x, r.left + 200), top: y })?.pos;
      vrai(!e.vue.hasFocus(), `EDT-31 ${nom} : le clavier était ailleurs`);
      await cliquer(x, y);
      await dors(250);
      vrai(Math.abs(defile() - y0) < 2 && e.vue.hasFocus(), `EDT-31 ${nom} : la page ne bouge pas`, [y0, defile()]);
      if (!sauf)
        vrai(Math.abs(sel().head - vise) < 3, `EDT-31 ${nom} : le curseur est au mot visé`, [vise, sel().head]);
    };
    await classeur('Long');
    await essayer('texte choisi dans le classeur', null);
    await classeur('Un');
    await classeur('Long');
    await essayer('molette puis clic', 2500);
    e.vue.dispatch(
      e.vue.state.tr.setSelection(sel().constructor.near(e.vue.state.doc.resolve(e.vue.state.doc.content.size - 2)))
    );
    z.scrollTop = 1200;
    await classeur('Un');
    await classeur('Long');
    await essayer('curseur laissé à la fin', null);
    await classeur('Long');
    await essayer('marge', 1800, r.left + 12, my, true);
    const q = $('#classeur .q input').getBoundingClientRect();
    await cliquer(q.left + 40, q.top + q.height / 2);
    await essayer('depuis la recherche', 900);
    await classeur('Long');
    K.actif().focus();
    await dors(200);
    vrai(e.vue.hasFocus() && defile() === 900, 'EDT-31 le clavier rendu au texte : la page ne bouge pas', defile());
  });
  await fin();
})();
