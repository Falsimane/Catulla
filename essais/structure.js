// Essais 1b : classeur, texte continu, scinder et fusionner, volets, navigation, menus.
(async () => {
  const { K, A, S, invoke, $, $$, dors, vrai, egal, attendre, touche, taper, clic, para, planter, remplir, bouton, boite, fort, fin, partie, pret, rac, fiche, rang, fils, texte, CT, AL, MA } = outils();
  await pret();
  const ligne = i => $(`#arbre [data-id="${i}"]`),
    lire = i => invoke('lire', { id: i }), ed = () => K.actif().ed, aller = async (i, pos = 1) => {
      await K.ouvrir(i, { pos });
      K.actif().focus();
      await dors(60);
    },
    brut = b => b.map(x => (x.content ?? []).map(y => y.text ?? '').join('')).join('\n'),
    actif = () => document.activeElement, dernierId = () => A.aplatir(S.arbre).map(x => x.id);

  await partie('CLA', async () => {
    K.choisir(rac().manuscrit);
    K.lancer('nouveau_haut');
    await attendre(() => $('#arbre input'));
    await taper('Structure');
    await touche('Return');
    await dors(150);
    const st = dernierId().find(i => fiche(i).titre === 'Structure');
    egal([rang(st)?.parent, fiche(st)?.genre], ['', 'dossier'], 'CLA-26 dossier créé au premier niveau');
    const [dedans] = await planter(st, [['Plan', { contenu: [para('un deux trois')] }]]);
    await K.enregistrer();
    K.lancer('statistiques');
    await boite();
    const mots = () => $('tr[data-k=c_mots] td:nth-child(2)').textContent;
    egal(mots(), '0', 'CLA-26 ne compte pas dans le manuscrit');
    await fort();
    const r0 = rang(st).rang;
    K.choisir(st);
    $('#arbre').focus();
    await touche('Up', CT);
    await dors(200);
    vrai(rang(st).rang === r0 - 1 && rang(st).parent === '', 'CLA-26 se déplace au premier niveau', rang(st));
    K.lancer('jeter');
    await dors(200);
    vrai(A.ancetres(S.arbre, st)[0] === rac().corbeille, 'CLA-26 va à la corbeille');
    K.choisir(st);
    K.lancer('restaurer');
    await dors(200);
    vrai(rang(st)?.parent === '' && fils(st)[0] === dedans, 'CLA-26 revient au premier niveau', rang(st));

    K.choisir(st);
    K.lancer('choisir_icone');
    await boite();
    $('dialog [data-icone=loupe]').click();
    await dors(200);
    const dessin = () => $('svg', ligne(st)).innerHTML, d1 = dessin();
    vrai(fiche(st).icone === 'loupe', 'CLA-18 icône posée', fiche(st).icone);
    K.lancer('choisir_icone');
    await boite();
    $('dialog [data-icone=""]').click();
    await dors(200);
    vrai(!fiche(st).icone && dessin() !== d1, 'CLA-18 icône par défaut rendue');

    const [d, a, b] = await planter(rac().manuscrit, [
      [
        'Chapitre',
        { synopsis: 'S' },
        [['A', { contenu: [para('texte a')], motsCles: [] }], ['B', { contenu: [para('texte b')] }]]
      ]
    ]);
    K.choisir(d);
    K.lancer('dupliquer');
    await dors(250);
    const c = S.ancre, [a2, b2] = fils(c);
    vrai(c !== d && a2 && b2 && ![a, b].includes(a2), 'CLA-10 nouveaux identifiants');
    egal([
      await lire(a2),
      await lire(b2),
      fiche(c).synopsis
    ], [await lire(a), await lire(b), 'S'], 'CLA-10 contenu égal');
    egal(fils(d), [a, b], 'CLA-10 original intact');
    egal(rang(c).rang, rang(d).rang + 1, 'CLA-10 copie placée juste après');
    K.choisir(d);
    K.lancer('dupliquer_seul');
    await dors(250);
    egal(fils(S.ancre), [], 'CLA-10 sans les sous-documents');
    await K.annulerOp();
    await K.annulerOp();
    vrai(!fiche(c), 'CLA-10 annulable');

    const ids = await planter(d, [['C', {}], ['D', {}]]), av = fils(d);
    K.choisir(b);
    K.choisir(ids[0], 'bascule');
    K.lancer('grouper');
    await attendre(() => $('#arbre input'));
    await touche('Escape');
    await dors(150);
    const g = rang(b).parent;
    vrai(g !== d && rang(g).parent === d, 'CLA-11 groupés dans un dossier');
    egal(fils(g), [b, ids[0]], 'CLA-11 ordre gardé');
    K.choisir(g);
    K.lancer('degrouper');
    await dors(250);
    egal(fils(d), av, 'CLA-11 dégrouper rend l’ordre initial');

    K.choisir(a);
    K.lancer('convertir');
    await dors(200);
    vrai(fiche(a).genre === 'dossier' && brut(await lire(a)) === 'texte a', 'CLA-16 devient dossier, texte gardé');
    K.lancer('convertir');
    await dors(200);
    vrai(fiche(a).genre === 'texte' && brut(await lire(a)) === 'texte a', 'CLA-16 aller-retour sans perte');

    K.lancer('replier');
    remplir(K.qProjet, 'texte b');
    await attendre(() => $('.res'));
    $('.res').click();
    await dors(300);
    vrai(!ligne(b) || $('#arbre').hidden, 'CLA-09 classeur replié avant');
    K.actif().focus();
    await touche('r', CT | AL);
    await dors(200);
    vrai(
      !$('#arbre').hidden && ligne(b)?.classList.contains('choisi') && S.ouverts.has(d),
      'CLA-09 ancêtres dépliés, élément sélectionné'
    );
  });

  await partie('SCR', async () => {
    const [d, ...s] = await planter(rac().manuscrit, [
      [
        'Continu',
        {},
        [
          'un', 'deux', 'trois', 'quatre', 'cinq', 'six'
        ].map(n => [n, { contenu: [para(`Texte ${n}.`), para(`Fin ${n}.`)] }])
      ]
    ]);
    K.lancer('deplier');
    await aller(d);
    const v = ed();
    egal(v.ids, [d, ...s], 'SCR-01 le dossier et ses scènes, à la suite');
    const tete = $(`section[data-id="${s[1]}"] header input`, K.actif().zone);
    vrai(tete.offsetHeight > 0 && tete.value === 'deux', 'SCR-02 titre visible entre les textes');
    remplir(tete, 'Deuxième', 'change');
    await dors(100);
    vrai(ligne(s[1])?.querySelector('.t').textContent === 'Deuxième', 'SCR-02 renommer ici renomme dans le classeur');
    const doc = JSON.stringify(v.vue.state.doc.toJSON());
    v.aller({ doc: s[2], pos: 1 });
    v.vue.focus();
    await touche('BackSpace');
    vrai(JSON.stringify(v.vue.state.doc.toJSON()) === doc, 'SCR-03 retour arrière en tête : rien ne bouge');
    v.aller({ doc: s[2], pos: 1e6 });
    await touche('Delete');
    vrai(JSON.stringify(v.vue.state.doc.toJSON()) === doc, 'SCR-03 Suppr en fin : rien ne bouge');
    const p = v.sections.get(s[2]).pos(), q = v.sections.get(s[3]).pos(), Sel = v.vue.state.selection.constructor;
    v.vue.dispatch(v.vue.state.tr.setSelection(Sel.create(v.vue.state.doc, p + 5, q + 5)));
    await touche('BackSpace');
    await dors(50);
    egal([
      v.vue.state.doc.childCount,
      texte(s[2]),
      texte(s[3])
    ], [7, 'Tex', 'te quatre.\nFin quatre.'], 'SCR-03 effacer à cheval : chacun perd sa part, les deux restent');
    await touche('z', CT);
    await dors(80);
    egal(JSON.stringify(v.vue.state.doc.toJSON()), doc, 'SCR-03 Ctrl+Z rend tout');
    v.aller({ doc: s[0], pos: 1 });
    await K.enregistrer();
    await dors(60);
    egal(
      $('#compte').textContent.split(' ·')[0].replace(/\D/g, ''),
      String(s.reduce((n, i) => n + fiche(i).mots, 0)),
      'SCR-06 le compteur est la somme des documents'
    );

    const e = [s[4], s[0], s[5], s[2], s[3]];
    K.choisir(e[0]);
    for (const i of e.slice(1)) await clic(ligne(i), { ctrlKey: true });
    await dors(200);
    egal(ed().ids, [s[0], s[2], s[3], s[4], s[5]], 'SCR-04 sélection éparse dans l’ordre du manuscrit');
    remplir(K.qProjet, '"Fin"');
    await attendre(() => $('.ensemble'));
    $('.ensemble').click();
    await dors(300);
    egal(ed().ids, s, 'SCR-04 résultats ouverts ensemble');
    remplir(K.qProjet, '');
    await dors(100);

    await aller(d);
    await touche('g', CT);
    await boite();
    await taper('cin');
    await touche('Return');
    await dors(200);
    vrai(ed().courant() === s[4], 'SCR-05 aller à un document de la vue', fiche(ed().courant())?.titre);
    ed().aller({ doc: s[3], pos: 9 });
    const c = ed().curseur();
    K.lancer('isoler');
    await dors(250);
    vrai(
      ed().ids.join() === s[3] && JSON.stringify(ed().curseur()) === JSON.stringify(c),
      'SCR-05 isolé, curseur gardé',
      ed().curseur()
    );
    K.lancer('elargir');
    await dors(250);
    vrai(
      ed().ids.length === 7 && JSON.stringify(ed().curseur()) === JSON.stringify(c),
      'SCR-05 élargi, curseur gardé',
      ed().curseur()
    );
  });

  await partie('SCINDER', async () => {
    S.P.manifeste = await invoke('regler', {
      reglages: {
        etiquettes: [{ id: 'e1', nom: 'Marthe', couleur: '#b5483a' }],
        motsCles: [{ id: 'm1', nom: 'eau', couleur: '' }, { id: 'm2', nom: 'feu', couleur: '' }]
      }
    });
    const [x, y] = await planter(rac().manuscrit, [
      [
        'Long',
        {
          contenu: [para('Alpha beta.'), para('Gamma Delta suite.'), para('Omega.')],
          synopsis: 'Résumé',
          notes: [para('note a')],
          etiquette: 'e1',
          statut: 'st-1',
          motsCles: ['m1']
        }
      ],
      ['Autre', { contenu: [para('Suite.')], synopsis: 'Deux', notes: [para('note b')], motsCles: ['m2', 'm1'] }]
    ]);
    await K.prendre('avant', [x]);
    await K.prendre('second', [y]);
    const o = await lire(x), f0 = JSON.stringify(fiche(x));
    await aller(x, 14);
    await touche('k', CT | MA);
    await dors(350);
    const n = ed().courant();
    vrai(n !== x && rang(n).rang === rang(x).rang + 1, 'SCR-07 la suite devient le document suivant');
    egal([
      brut(await lire(x)),
      brut(await lire(n))
    ], ['Alpha beta.', 'Gamma Delta suite.\nOmega.'], 'SCR-07 texte coupé au curseur');
    const dx = (await invoke('lire_plusieurs', { ids: [x, n] }));
    egal([
      dx[0].synopsis,
      brut(dx[0].notes),
      (await invoke('instantanes', { id: x })).length,
      dx[1].synopsis,
      dx[1].notes.length,
      (await invoke('instantanes', { id: n })).length
    ], ['Résumé', 'note a', 1, '', 0, 0], 'SCR-07 synopsis, notes et instantanés restent au premier');
    egal([
      fiche(n).etiquette,
      fiche(n).statut,
      fiche(n).motsCles
    ], ['e1', 'st-1', ['m1']], 'SCR-07 étiquette, statut et mots-clés copiés');
    await touche('z', CT);
    await dors(400);
    vrai(!fiche(n) && !rang(n), 'SCR-09 Ctrl+Z annule la scission');
    egal(await lire(x), o, 'SCR-09 texte rétabli');
    const f1 = fiche(x);
    vrai(JSON.stringify({
      ...f1,
      modifie: 0
    }) === JSON.stringify({
      ...JSON.parse(f0),
      modifie: 0
    }), 'SCR-09 métadonnées rétablies', f0 + ' ≠ ' + JSON.stringify(f1));
    await touche('y', CT);
    await dors(400);
    vrai(!!fiche(n), 'SCR-09 Ctrl+Y refait la scission, même identifiant');
    await K.annulerOp();
    await dors(150);
    await aller(x, 14);
    for (let i = 0; i < 11; i++) await touche('Right', MA);
    await touche('k', CT | AL);
    await dors(350);
    const m = ed().courant();
    egal([
      fiche(m)?.titre,
      brut(await lire(x)),
      brut(await lire(m)).trim()
    ], ['Gamma Delta', 'Alpha beta.', 'suite.\nOmega.'], 'SCR-07 sélection devenue titre');
    await K.annulerOp();
    await dors(150);

    const oy = await lire(y);
    K.choisir(y);
    K.choisir(x, 'bascule');
    $('#arbre').focus();
    await touche('m', CT | MA);
    await dors(450);
    const [z] = await invoke('lire_plusieurs', { ids: [x] });
    egal([
      brut(z.contenu),
      z.synopsis,
      brut(z.notes),
      z.motsCles
    ], [
      'Alpha beta.\nGamma Delta suite.\nOmega.\nSuite.', 'Résumé\n\nDeux', 'note a\nnote b',
      ['m1', 'm2']
    ], 'SCR-08 textes, synopsis, notes, mots-clés réunis dans l’ordre');
    egal((await invoke('instantanes', { id: x })).map(i => i.titre).sort(), [
      'avant', 'second'
    ], 'SCR-08 instantanés réunis');
    vrai(A.ancetres(S.arbre, y).includes(rac().corbeille), 'SCR-08 l’autre document est à la corbeille');
    $('#arbre').focus();
    await touche('z', CT);
    await dors(400);
    egal([await lire(x), await lire(y), fiche(x).motsCles], [o, oy, ['m1']], 'SCR-09 Ctrl+Z annule la fusion');
    vrai(rang(y)?.rang === rang(x).rang + 1, 'SCR-09 place rétablie', rang(y));
    await aller(x, 3);
    await taper('zz');
    K.lancer('scinder');
    await dors(350);
    await taper('q');
    await touche('z', CT);
    await dors(100);
    const k = ed().courant();
    vrai(k !== x, 'SCR-09 la frappe d’après s’annule avant la scission');
    await touche('z', CT);
    await dors(400);
    vrai(
      !fiche(k) && brut(await lire(x)).startsWith('Azzlpha'),
      'SCR-09 puis la scission, sans toucher à la frappe d’avant',
      brut(await lire(x))
    );
    ed().vue.focus();
    await touche('z', CT);
    await K.enregistrer();
    await dors(100);
    egal(brut(await lire(x)), 'Alpha beta.\nGamma Delta suite.\nOmega.', 'SCR-09 puis la frappe d’avant');
  });

  await partie('NAV', async () => {
    const [d, a, b, vide, c] = await planter(rac().manuscrit, [
      [
        'Suite',
        {},
        [
          ['Aube', { contenu: [para('Aube.')] }],
          ['Brume', { contenu: [para('Brume.')] }],
          ['Vide', { genre: 'dossier' }, [['Crépuscule', { contenu: [para('Fin.')] }]]]
        ]
      ]
    ]);
    K.lancer('deplier');
    await aller(a);
    await touche('Page_Down', CT);
    await dors(200);
    egal(K.actif().courant(), b, 'NAV-13 document suivant');
    await touche('Page_Down', CT);
    await dors(200);
    egal(K.actif().courant(), c, 'NAV-13 un dossier sans texte est sauté');
    await touche('Page_Down', CT);
    await dors(200);
    egal(K.actif().courant(), c, 'NAV-13 s’arrête à la fin');
    await touche('Page_Up', CT);
    await dors(200);
    egal(K.actif().courant(), b, 'NAV-13 document précédent');
    void vide;
    void d;
    const premier = A.descendants(A.trouver(
      S.arbre,
      rac().manuscrit
    )).find(i => fiche(i).genre !== 'dossier' || !fiche(i).vide);
    await aller(premier);
    await touche('Page_Up', CT);
    await dors(150);
    egal(K.actif().courant(), premier, 'NAV-13 s’arrête au début');

    const t = K.actif().titre;
    await aller(a);
    await aller(b);
    await aller(c);
    await touche('Left', AL);
    await dors(200);
    egal([K.actif().courant(), t.value], [b, 'Brume'], 'EDT-22 précédent');
    await touche('Left', AL);
    await dors(200);
    egal(K.actif().courant(), a, 'EDT-22 encore précédent');
    await touche('Right', AL);
    await dors(200);
    egal(K.actif().courant(), b, 'EDT-22 suivant');
    remplir(t, 'Brouillard', 'change');
    await dors(150);
    vrai(
      fiche(b).titre === 'Brouillard' && ligne(b)?.textContent.includes('Brouillard'),
      'EDT-22 titre modifiable en tête'
    );

    await touche('p', CT);
    await boite();
    await taper('cre');
    await touche('Return');
    await dors(250);
    egal(K.actif().courant(), c, 'NAV-08 Ctrl+P, trois lettres sans accent, Entrée');
    vrai(ed().vue.hasFocus(), 'NAV-08 prêt à écrire');

    await aller(b);
    await touche('v', CT | AL);
    await attendre(() => K.volets[1]?.ed.ids.length);
    const [g, h] = K.volets;
    egal(h.ed.ids, [b], 'NAV-01 second volet, même document');
    g.focus();
    g.ed.aller({ doc: b, pos: 1 });
    await taper('gauche');
    vrai(
      h.ed.vue.dom.textContent.includes('gaucheBrume.'),
      'NAV-01 la frappe paraît aussitôt dans l’autre volet',
      h.ed.vue.dom.textContent
    );
    await touche('F6');
    vrai(K.actif() === h && h.ed.vue.hasFocus(), 'NAV-01 F6 change de volet');
    h.ed.aller({ doc: b, pos: 1e6 });
    await taper('droite');
    vrai(
      g.ed.vue.dom.textContent.trim() === h.ed.vue.dom.textContent.trim()
      && g.ed.vue.dom.textContent.includes('droite'),
      'NAV-01 et dans l’autre sens'
    );
    await touche('z', CT);
    await dors(60);
    vrai(
      g.ed.texte(b).includes('gauche') && !g.ed.texte(b).includes('droite'),
      'NAV-01 annuler ne défait que la frappe de ce volet',
      g.ed.texte(b)
    );
    await K.enregistrer();
    egal(brut(await lire(b)), g.ed.texte(b).trim(), 'NAV-01 une seule version écrite');
    await K.ouvrir(c);
    await K.ouvrir(a);
    g.focus();
    const avant = g.passe.length;
    h.focus();
    await dors(40);
    await touche('Left', AL);
    await dors(200);
    egal([
      h.courant(),
      g.courant(),
      g.passe.length
    ], [c, b, avant], 'NAV-02 l’historique de l’autre volet ne bouge pas');
    K.choisir(d);
    await K.ouvrir(d);
    await h.regarder('liege');
    egal([h.vue, g.vue], ['liege', 'texte'], 'NAV-02 chaque volet a sa vue');
    await K.ouvrir(b);
    K.lancer('un_volet');
    await dors(200);
    vrai($$('.volet').length === 1 && K.actif() === g, 'NAV-01 retour à un seul volet');
    K.lancer('diviser_dessous');
    await dors(300);
    const r = $$('.volet').map(x => x.getBoundingClientRect());
    vrai(r.length === 2 && r[1].top >= r[0].bottom && r[0].height > 100, 'NAV-01 volets superposés');
    K.lancer('un_volet');
    await dors(150);
  });

  await partie('EDT', async () => {
    const [x] = await planter(rac().manuscrit, [['Casse', { contenu: [para('été œuvre straße')] }]]),
      tout = async () => {
        ed().vue.focus();
        await touche('a', CT);
      };
    await aller(x);
    await tout();
    K.lancer('majuscules');
    await dors(80);
    egal(texte(x).trim(), 'ÉTÉ ŒUVRE STRASSE', 'EDT-20 majuscules');
    await tout();
    K.lancer('minuscules');
    await dors(50);
    egal(texte(x).trim(), 'été œuvre strasse', 'EDT-20 minuscules');
    await tout();
    K.lancer('initiales');
    await dors(50);
    egal(texte(x).trim(), 'Été Œuvre Strasse', 'EDT-20 initiales');
    await tout();
    K.lancer('capitales');
    await dors(50);
    vrai(
      JSON.stringify(ed().contenu(x)).includes('capitales') && texte(x).trim() === 'Été Œuvre Strasse',
      'EDT-20 petites capitales : le texte reste'
    );
    const [y] = await planter(rac().manuscrit, [
      [
        'Style',
        {
          contenu: [
            {
              type: 'paragraphe',
              attrs: { style: 'citation' },
              content: [{ type: 'text', text: 'a ' }, { type: 'text', text: 'italique', marks: [{ type: 'italique' }] }]
            },
            para('titre', 'titre')
          ]
        }
      ]
    ]);
    await aller(y);
    await tout();
    K.lancer('defaut');
    await dors(80);
    const c = ed().contenu(y);
    vrai(
      c.every(b => b.attrs.style === 'corps') && c[0].content[1].marks[0].type === 'italique',
      'EDT-11 styles remis au corps, italique gardé',
      c
    );
    const [z] = await planter(rac().manuscrit, [['Lien', { contenu: [para('voir la source ici')] }]]);
    await aller(z, 10);
    for (let i = 0; i < 6; i++) await touche('Right', MA);
    await touche('k', CT);
    await boite();
    remplir($('dialog input'), 'exemple.fr/page?a=1');
    await fort();
    const a = $('a[href]', K.actif().zone);
    egal([a?.textContent, a?.getAttribute('href')], ['source', 'https://exemple.fr/page?a=1'], 'EDT-18 lien posé');
    a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    vrai(await attendre(() => invoke('existe', {
      chemin: window.__dossier + '/lien/https___exemple_fr_page_a_1'
    })), 'EDT-18 Ctrl+clic ouvre le navigateur');
    ed().aller({ doc: z, pos: 11 });
    const cur = ed().vue.state.selection.head, places = [];
    for (let i = 0; i < 12; i++) {
      if (i % 2) {
        K.lancer('lien');
        await boite();
        $('dialog').dispatchEvent(new Event('fermer'));
      } else { await touche('F10'); await attendre(() => $('.menu')); await touche('Escape'); }
      await dors(i * 5);
      places.push(ed().vue.state.selection.head);
    }
    egal(places.filter(x => x !== cur), [], 'EDT-18 fermer une boîte ou un menu ne déplace pas le curseur');
    K.lancer('lien');
    await boite();
    remplir($('dialog input'), 'javascript:alert(1)');
    await fort();
    egal(
      $('a[href]', K.actif().zone)?.getAttribute('href'),
      'https://exemple.fr/page?a=1',
      'EDT-18 adresse dangereuse refusée'
    );
    K.lancer('lien');
    await boite();
    $('dialog [data-cle=lien_retirer]').click();
    await dors(100);
    vrai(!$('a[href]', K.actif().zone) && texte(z).trim() === 'voir la source ici', 'EDT-18 lien retiré, texte gardé');
  });

  await partie('PRF-13', async () => {
    const dans = ['espaces', ...K.MENUS.flatMap(m => K.rangees(m[1]).map(x => x[0])), ...K.DIRECTES],
      C = Object.keys(K.C);
    egal(C.filter(c => !dans.includes(c)), [], 'PRF-13 chaque commande est dans un menu');
    egal(dans.filter(c => !K.C[c]), [], 'PRF-13 aucun menu sans commande');
    const t = C.map(c => K.C[c].touche).filter(Boolean);
    egal(t.filter((x, i) => t.indexOf(x) !== i), [], 'PRF-13 aucun raccourci en double');
    const nt = (key, code, m = {}) => K.nomTouche({
      key,
      code,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      ...m
    }),
      c = { ctrlKey: true };
    egal([
      nt('-', 'Digit6', c),
      nt('(', 'Digit5', c),
      nt('5', 'Digit5', { ...c, shiftKey: true }),
      nt('&', 'Digit1', { altKey: true }),
      nt('-', 'Digit6', { ...c, altKey: true }),
      nt('+', 'Equal', { ...c, shiftKey: true }),
      nt('PageDown', 'PageDown', c)
    ], [
      'Ctrl+-', 'Ctrl+5', 'Ctrl+Maj+5', 'Alt+1', 'Ctrl+Alt+6', 'Ctrl++', 'Ctrl+PgSuiv'
    ], 'PRF-13 raccourcis justes sur un clavier AZERTY');
    const nom = b => b.querySelector('span').textContent,
      fleche = k => actif().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    K.actif().focus();
    await touche('F10');
    await dors(40);
    const haut = $$('button', $('.menu'));
    egal([
      haut.length,
      haut.at(-1) && nom(haut.at(-1)),
      actif() === haut[0]
    ], [
      K.MENUS.length + K.DIRECTES.length,
      'Quitter',
      true
    ], 'PRF-13 un seul bouton de menu, ses rubriques, préférences et sortie');
    let vues = 0;
    for (let i = 0; i < K.MENUS.length; i++) {
      if (i) await touche('Down');
      const de = actif();
      await touche('Right');
      await dors(30);
      const m = $$('.menu')[1],
        b = m ? $$('button', m) : [],
        attendus = K.MENUS[i][1].filter(c => c !== '-').length,
        off = b.filter(x => x.disabled).length;
      if (de === haut[i] && b.length === attendus && b.every(nom)) vues++;
      const atteints = new Set();
      for (let k = 0; k < b.length - off; k++) { atteints.add(actif()); fleche('ArrowDown'); }
      if (atteints.size !== b.length - off) vues = -99;
      await touche('Left');
      if ($$('.menu').length !== 1 || actif() !== de) vues = -999;
    }
    // Chaque sous-menu s'ouvre au clavier et montre toutes ses commandes.
    let sous = 0, bons = 0;
    const rates = [];
    for (let i = 0; i < K.MENUS.length; i++) {
      haut[i].focus();
      fleche('ArrowRight');
      await dors(20);
      const entrees = $$('button', $$('.menu')[1]), l = K.MENUS[i][1].filter(c => c !== '-');
      for (const [k, g] of l.entries()) {
        if (typeof g === 'string' || entrees[k].disabled) continue;
        sous++;
        entrees[k].focus();
        fleche('ArrowRight');
        await dors(20);
        const n = $$('.menu')[2] ? $$('button', $$('.menu')[2]).length : 0,
          m = K.C[g.nom] ? 4 : g.l.filter(c => c !== '-').length;
        if (n >= m && actif().closest('.menu') === $$('.menu')[2]) bons++;
        else rates.push(` ${g.nom} : ${n} entrées pour ${m}`);
        fleche('ArrowLeft');
        if (actif() !== entrees[k]) bons = -999;
      }
      fleche('ArrowLeft');
    }
    vrai(sous > 14, 'PRF-13 des sous-menus à parcourir', sous);
    egal(bons, sous, 'PRF-13 chaque sous-menu s’ouvre et se referme au clavier');
    egal(rates, [], 'PRF-13 aucun sous-menu incomplet');
    egal(vues, K.MENUS.length, 'PRF-13 menus parcourus au clavier, chaque entrée atteinte');
    await touche('Escape');
    await dors(60);
    vrai(!$('.menu') && ed().vue.hasFocus(), 'PRF-13 Échap rend le curseur au texte');
    const n = fils(rac().manuscrit).length;
    await touche('F10');
    for (let i = 0; i < K.MENUS.findIndex(m => m[0] === 'm_documents'); i++) await touche('Down');
    await touche('Right');
    await touche('Return');
    await dors(300);
    vrai(dernierId().length > n && $('#arbre input'), 'PRF-13 commande lancée au clavier seul');
    await touche('Escape');
    await touche('F1', 4);
    await boite();
    vrai($$('dialog kbd').length === C.filter(c => K.C[c].touche).length, 'PRF-13 aide des raccourcis complète');
    await fort();
    void bouton;
  });
  await fin();
})();
