// Le plan mis à l'épreuve : fichier abîmé, deux volets, verrous, lecture seule, toutes les commandes, très gros livre.
(async () => {
  const {
    K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, clic, para, planter, cliche, fin, partie,
    pret, rac, fiche, fils, CT, MA
  } = outils();
  const plan = () => K.etat().P.manifeste.reglages.plan, ordre = () => K.actif().graphe.ids().map(i => fiche(i)?.titre),
    paisible = async () => { await dors(60); await attendre(() => !S.occupe); await dors(60); },
    entrer = async () => {
      if (K.actif().vue !== 'graphe') K.lancer('plan_livre');
      return attendre(() => K.actif().vue === 'graphe');
    },
    sortir = async () => {
      if (K.actif().vue === 'graphe') K.lancer('plan_livre');
      return attendre(() => K.actif().vue !== 'graphe');
    };
  await pret();
  await K.operer(() => ({
    nom: 'jeter',
    arbre: A.jeter(S.arbre, fils(rac().manuscrit), rac().corbeille, Object.values(rac()))
  }));
  const l = await planter(rac().manuscrit, ['Un', 'Deux', 'Trois', 'Quatre'].map(x => [x, { contenu: [para(x)] }]));

  await partie('PLA abîmé', async () => {
    const [a, b, c] = l;
    const cas = [
      'texte', 12, [], [1, 2], true, {}, { colonnes: null }, { colonnes: 'x', liens: 3 }, { colonnes: [null, 4, 'x'] },
      {
        colonnes: [{ id: 'k', nom: 5, scenes: [a, a, 'inconnue', null, b] }],
        liens: [{ de: a, vers: 'inconnue' }, null, 7]
      },
      {
        colonnes: [{ id: 'k', nom: '<img src=x onerror=alert(1)>', scenes: [c, b, a] }],
        liens: [{ de: a, vers: a }, { de: a, vers: b, mot: '<b>x</b>' }]
      },
      { colonnes: [{ id: 'k', scenes: [a] }, { id: 'k', scenes: [b] }], presents: { [a]: { x: 'oui' }, y: null } },
      { colonnes: Array.from({ length: 40 }, (_, k) => ({ id: 'k' + k, nom: 'N'.repeat(500), scenes: [] })), liens: [] }
    ];
    for (const [k, x] of cas.entries()) {
      await K.operer(() => ({ nom: 'plan_colonne', reglages: { plan: x } }));
      await entrer();
      await dors(120);
      egal(ordre(), ['Un', 'Deux', 'Trois', 'Quatre'], `PLA-10 plan abîmé ${k + 1} : toutes les scènes, dans l’ordre`);
      vrai(
        $$('.gr-bloc').length === 4 && !$('.gr-plan img') && !$('.gr-plan b'),
        `PLA-10 plan abîmé ${k + 1} : à l’écran, sans rien exécuter`
      );
      await sortir();
    }
    await K.operer(() => ({ nom: 'plan_colonne', reglages: { plan: null } }));
    vrai(!K.imprevus.length, 'PLA-10 aucune erreur', K.imprevus.join(' | '));
  });

  await partie('PLA volets', async () => {
    await K.ouvrir(l[1]);
    K.lancer('diviser_cote');
    await attendre(() => K.volets.filter(v => v.el.isConnected).length === 2);
    await paisible();
    await K.ouvrir(l[2]);
    const vue = () => K.volets.map(v => v.vue + ':' + v.sel.map(i => fiche(i)?.titre).join('+')), avant = vue();
    await entrer();
    await dors(120);
    const v = K.actif(), autre = K.volets.find(x => x !== v);
    vrai(
      !autre.el.offsetParent && v.el.offsetWidth > innerWidth - 80,
      'PLA-11 le plan prend toute la fenêtre, même partagée'
    );
    await sortir();
    await dors(100);
    egal(vue(), avant, 'PLA-11 les deux volets reviennent comme ils étaient');
    // Volet verrouillé : le plan va dans l'autre.
    K.lancer('verrouiller');
    await dors(60);
    const verrouille = K.volets.find(x => x.verrou);
    if (verrouille) {
      await entrer();
      vrai(K.actif() !== verrouille && verrouille.vue !== 'graphe', 'PLA-11 un volet verrouillé garde son document');
      await sortir();
      verrouille.verrou = false;
      verrouille.dessiner();
    }
    K.lancer('un_volet');
    await paisible();
  });

  await partie('PLA commandes', async () => {
    // Chaque commande, lancée depuis le plan avec une scène choisie : rien ne casse, et le plan se retrouve.
    const jamais = new Set([
      'quitter', 'fermer_projet', 'imprimer', 'imprimer_fiches', 'nouveau_projet', 'plein', 'reduire',
      'agrandir'
    ]);
    let n = 0;
    for (const c of Object.keys(K.C)) {
      if (jamais.has(c) || /imprim|quitter|fermer_projet|didacticiel|projet_exemple|ecouter/.test(c)) continue;
      if (!K.etat().P) break;
      await entrer();
      if (!$$('.gr-bloc').length) break;
      K.choisir(K.actif().graphe.ids()[0]);
      S.contexte = 'vue';
      await invoke('essai_dialogue', { reponse: null });
      K.lancer(c);
      n++;
      await dors(70);
      for (let k = 0; k < 4 && ($('dialog') || $('.menu') || $('.volante') || $('.palette')); k++) {
        await touche('Escape');
        await dors(40);
      }
      $$('dialog').forEach(d => d.dispatchEvent(new Event('fermer')));
      await attendre(() => !S.occupe, 2000);
      const dit = $$('#avis span').map(x => x.textContent).join('|');
      if (K.imprevus.length || /erreur|impossible|introuvable/i.test(dit)) {
        vrai(false, `PLA-12 ${c}`, K.imprevus.join(' | ').slice(0, 300) + ' ' + dit);
        K.imprevus.length = 0;
        $$('#avis > div').forEach(x => x.remove());
      }
    }
    vrai(n > 100, `PLA-12 ${n} commandes lancées depuis le plan`);
    vrai(await entrer() && $$('.gr-bloc').length > 0, 'PLA-12 le plan est toujours là');
    egal($$('.gr-bloc').map(b => b.dataset.id), K.actif().graphe.ids(), 'PLA-12 et dit vrai');
    await sortir();
  });

  await partie('PLA lecture seule', async () => {
    // Un livre ouvert en lecture seule : le plan se regarde, et rien ne change.
    await entrer();
    const avant = JSON.stringify([S.arbre, plan()]), n = $$('.gr-bloc').length;
    K.etat().P.rapport.lectureSeule = true;
    await sortir();
    await entrer();
    await dors(100);
    vrai(
      !$('.gr-ajout:not([hidden])')?.offsetParent && !$$('.gr-entre').some(x => x.offsetParent),
      'PLA-14 lecture seule : aucun bouton pour ajouter'
    );
    await clic($('.gr-bloc'));
    for (const [t, m] of [['Tab', 0], ['F2', 0], ['Delete', 0], ['Right', CT]]) {
      await touche(t, m);
      await paisible();
    }
    vrai($$('.gr-bloc').length === n && !$('dialog'), 'PLA-14 aucune touche n’y change rien');
    $('[data-mode=recit]').click();
    await dors(80);
    vrai($$('.gr-page textarea').every(x => x.readOnly), 'PLA-14 le récit se lit, sans s’écrire');
    $('[data-mode=graphe]').click();
    K.etat().P.rapport.lectureSeule = false;
    egal(JSON.stringify([S.arbre, plan()]), avant, 'PLA-14 le livre est intact');
    await sortir();
  });

  await partie('PLA gros', async () => {
    const n = 300;
    await planter(rac().manuscrit, Array.from({ length: n }, (_, k) => [
      `Scène au nom plutôt long numéro ${k + 1}`, { contenu: [para(`Yves et Marthe, jour ${k}.`)] }
    ]));
    const t0 = performance.now();
    await entrer();
    await attendre(() => $$('.gr-bloc').length >= n);
    await note(`mesure   ouverture de ${$$('.gr-bloc').length} scènes : ${Math.round(performance.now() - t0)} ms`);
    await dors(300);
    await cliche('plan-300');
    const z = $('.gr-zoom button:nth-child(3)').textContent;
    await note('mesure   zoom à l’ouverture : ' + z);
    const t1 = performance.now();
    K.choisir(K.actif().graphe.ids()[150]);
    S.contexte = 'vue';
    $('.gr-vue').focus();
    await touche('Tab');
    await attendre(() => $('.gr-saisie') && !$('.gr-saisie').hidden && document.activeElement === $('.gr-saisie'));
    await note(`mesure   scène ajoutée au milieu : ${Math.round(performance.now() - t1)} ms`);
    await touche('Return');
    await paisible();
    $('[data-mode=recit]').click();
    vrai(
      await attendre(() => $$('.gr-page section[data-id]').length > n),
      'PLA-13 le récit de trois cents scènes s’affiche'
    );
    $('[data-mode=graphe]').click();
    await dors(60);
  });
  clic; taper; plan; CT; MA;
  await fin();
})();
