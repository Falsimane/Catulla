// Essais de la phase 2 : champs du projet, filtres, collections, comparaison d'instantanés.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, para, planter, remplir, bouton, cliche, boite, fort, fin, partie, pret, rac, fiche, fils, CT, AL, MA } = outils();
  await pret();
  const reg = () => S.P.manifeste.reglages,
    change = x => x.dispatchEvent(new Event('change', { bubbles: true })),
    entree = n => $$('.menu').at(-1) && [
      ...$$('.menu').at(-1).querySelectorAll('button')
    ].find(b => b.querySelector('span').textContent === n),
    lignes = () => $$('#listecoll .ligne').map(l => l.querySelector('.t').textContent),
    res = () => $$('#resultats .res').map(r => r.dataset.id);
  const souris = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0
  })),
    appui = async el => {
      const r = el.getBoundingClientRect();
      souris(el, 'pointerdown', r.left + 40, r.top + 8);
      souris(document.body, 'pointerup', r.left + 40, r.top + 8);
      await dors(200);
    };
  let d, l;

  await partie('INS-08', async () => {
    [
      d,
      ...l
    ] = await planter(rac().manuscrit, [
      [
        'Champs',
        {},
        [
          ['Un', { contenu: [para('Paul marche.')] }],
          ['Deux', { contenu: [para('Marthe attend.')] }],
          ['Trois', { contenu: [para('Paul revient.')] }],
          ['Quatre', {}]
        ]
      ]
    ]);
    K.lancer('reglages_projet');
    await boite();
    $('dialog [data-onglet=champs]').click();
    await dors(60);
    const neuf = async (nom, genre) => {
      $('dialog .ajouter').click();
      await dors(40);
      const n = $$('dialog [name=nomchamp]').at(-1);
      remplir(n, nom);
      if (genre) { const g = $$('dialog [name=genre]').at(-1); g.value = genre; change(g); await dors(40); }
    };
    await neuf('Lieu');
    await neuf('Arc', 'liste');
    remplir($$('dialog [name=option]').at(-1), 'Paix');
    $$('dialog [data-c=option]').at(-1).click();
    await dors(40);
    remplir($$('dialog [name=option]').at(-1), 'Guerre');
    await neuf('Vérifié', 'case');
    await neuf('Jour', 'date');
    await neuf('');
    await cliche('champs-reglages');
    await fort();
    await attendre(() => reg().champs?.length);
    egal(reg().champs.map(c => [c.nom, c.genre, c.options?.map(o => o.nom)]), [
      ['Lieu', 'texte', undefined], ['Arc', 'liste', ['Paix', 'Guerre']],
      ['Vérifié', 'case', undefined], ['Jour', 'date', undefined]
    ], 'INS-08 quatre genres de champ créés ; un nom vide est ignoré');
    const [lieu, arc, vu, jour] = reg().champs.map(c => c.id), P = c => $(`#cote [data-champ="${c}"]`);
    await K.ouvrir(l[0]);
    K.lancer('i_fiche');
    await attendre(() => P(lieu));
    P(lieu).focus();
    await taper('Brest');
    K.noter(l[1], { synopsis: 'ailleurs' });
    await dors(200);
    vrai(
      document.activeElement === P(lieu) && P(lieu).value === 'Brest',
      'INS-08 une saisie en cours survit au redessin'
    );
    await touche('Return');
    await dors(100);
    egal(fiche(l[0]).champs?.[lieu], 'Brest', 'INS-08 texte noté');
    P(arc).click();
    await dors(60);
    entree('Guerre').click();
    await dors(350);
    P(vu).click();
    await dors(350);
    remplir(P(jour), '1923-05-01');
    change(P(jour));
    await dors(100);
    await K.enregistrer();
    const o = reg().champs[1].options[1].id;
    egal((await invoke('lire_plusieurs', { ids: [l[0]] }))[0].champs ?? fiche(l[0]).champs, {
      [lieu]: 'Brest',
      [arc]: o,
      [vu]: true,
      [jour]: '1923-05-01'
    }, 'INS-08 quatre valeurs enregistrées');
    await cliche('champs-fiche');
    P(lieu).focus();
    await taper(' port');
    await K.ouvrir(l[1]);
    await dors(250);
    egal([
      fiche(l[0]).champs[lieu],
      fiche(l[1]).champs?.[lieu] ?? ''
    ], ['Brest port', ''], 'INS-08 changer de document pendant la frappe note la saisie au bon endroit');
    await K.annulerOp();
    await dors(200);
    egal(fiche(l[0]).champs, {
      [lieu]: 'Brest',
      [arc]: o,
      [vu]: true,
      [jour]: '1923-05-01'
    }, 'INS-08 annuler ne défait que le dernier champ changé');
    S.contexte = 'classeur';
    K.lancer('retablir');
    await dors(300);
    await K.ouvrir(d);
    K.lancer('v_plan');
    await dors(150);
    S.contexte = 'vue';
    $('.volet [data-c=affichage]').click();
    await dors(60);
    $('.volet [data-c=colonnes]').click();
    await boite();
    for (const c of [lieu, arc, vu, jour]) $(`dialog [data-col="${c}"] input`).click();
    await fort();
    await dors(200);
    const cases = [
      ...$(`.rang[data-id="${l[0]}"]`).querySelectorAll('.case')
    ].filter(c => c.dataset.col.startsWith('ch-')).map(c => c.querySelector('input')
      ? c.querySelector('input').checked
      : c.textContent);
    egal(cases, ['Brest port', 'Guerre', true, '1 mai 1923'], 'INS-08 colonnes du plan');
    vrai($(`.rang.tete [data-col="${arc}"]`).textContent === 'Arc', 'INS-08 colonnes à leur nom');
    K.choisir(l[1]);
    S.choix = new Set([l[1], l[2]]);
    S.contexte = 'vue';
    $(`.rang[data-id="${l[1]}"] [data-col="${arc}"] button`).click();
    await dors(60);
    entree('Paix').click();
    await dors(350);
    egal([l[1], l[2], l[3]].map(i => fiche(i).champs?.[arc] ?? ''), [
      reg().champs[1].options[0].id,
      reg().champs[1].options[0].id,
      ''
    ], 'INS-08 plusieurs documents d’un coup');
    await cliche('champs-plan');
    const pl = $('.rang.tete').parentElement;
    pl.scrollLeft = 9999;
    await dors(100);
    vrai(
      pl.scrollWidth <= pl.clientWidth + 1 || pl.scrollLeft > 0,
      'INS-08 les colonnes en trop se rejoignent par défilement',
      [
        pl.scrollWidth,
        pl.clientWidth,
        pl.className
      ]
    );
    await cliche('champs-plan2');
    K.lancer('reglages_projet');
    await boite();
    $('dialog [data-onglet=champs]').click();
    await dors(60);
    vrai(
      $$('dialog [name=genre]')[0].disabled && !$('dialog .defchamp .oter').disabled,
      'INS-08 un champ utilisé garde son genre'
    );
    $$('dialog .defchamp .oter')[3].click();
    await attendre(() => $$('dialog').length === 2);
    vrai(
      $$('dialog')[1].textContent.includes('1 document utilise « Jour »'),
      'INS-08 retirer un champ utilisé prévient',
      $$('dialog')[1].textContent
    );
    $$('dialog')[1].querySelector('.bas .bord').click();
    await dors(80);
    vrai($$('dialog .defchamp').length === 4, 'INS-08 renoncer garde le champ');
    $('dialog .bas .bord').click();
    await dors(100);
  });

  await partie('REC-07 filtres', async () => {
    S.P.manifeste = await invoke('regler', {
      reglages: {
        etiquettes: [
          { id: 'paul', nom: 'Paul', couleur: '#cc3333' },
          { id: 'marthe', nom: 'Marthe', couleur: '#3355cc' }
        ],
        statuts: [{ id: 'revoir', nom: 'À revoir' }, { id: 'relu', nom: 'Relu' }]
      }
    });
    await K.modifier([l[0], l[2]], () => ({ etiquette: 'paul', statut: 'revoir' }));
    await K.modifier([l[1]], () => ({ etiquette: 'marthe', statut: 'revoir' }));
    K.lancer('chercher_projet');
    await dors(80);
    const filtre = async (c, v) => {
      $('.q button').click();
      await dors(60);
      entree(c).click();
      await dors(60);
      entree(v).click();
      await dors(250);
    };
    await filtre('Étiquette', 'Paul');
    egal(res(), [l[0], l[2]], 'REC-07 filtrer par étiquette, sans aucun mot');
    await filtre('Arc', 'Guerre');
    egal(res(), [l[0]], 'INS-08 filtrer par champ, en plus');
    egal($$('.filtres .etiq').map(x => x.textContent), [
      'Étiquette : Paul', 'Arc : Guerre'
    ], 'REC-07 critères visibles');
    $$('.filtres .etiq')[1].click();
    await dors(200);
    egal(res(), [l[0], l[2]], 'REC-07 un critère se retire d’un clic');
    await filtre('Vérifié', 'Oui');
    egal(res(), [l[0]], 'INS-08 filtrer par case');
    await filtre('Vérifié', 'Oui');
    await filtre('Lieu', 'Brest port');
    egal(res(), [l[0]], 'INS-08 filtrer par texte');
    await filtre('Lieu', 'Brest port');
    await filtre('Jour', '1 mai 1923');
    egal(res(), [l[0]], 'INS-08 filtrer par date');
    await filtre('Jour', '1 mai 1923');
    remplir(K.qProjet, 'revient');
    await dors(250);
    egal(res(), [l[2]], 'REC-07 mots et critères ensemble');
    remplir(K.qProjet, '');
    await dors(200);
    await filtre('Statut', 'À revoir');
    await cliche('filtres');
  });

  await partie('REC-07', async () => {
    $('#resultats .garder').click();
    await boite();
    remplir($('dialog input[name=nom]'), 'Paul à revoir');
    await fort();
    vrai(
      await attendre(() => !$('#listecoll').hidden && lignes().length === 2),
      'REC-07 recherche gardée en collection',
      lignes()
    );
    egal(lignes(), ['Un', 'Trois'], 'REC-07 dans l’ordre du classeur');
    vrai(
      $('#arbre').hidden && $('.q').hidden && $('#collection').textContent.includes('Paul à revoir'),
      'REC-07 la collection prend la place du classeur'
    );
    await cliche('collection-dynamique');
    await K.modifier([l[0]], () => ({ statut: 'relu' }));
    vrai(await attendre(() => lignes().join() === 'Trois'), 'REC-07 changer un statut met la liste à jour', lignes());
    await K.modifier([l[0]], () => ({ statut: 'revoir' }));
    await attendre(() => lignes().length === 2);
    const plus = () => $$('#collection button').at(-1).click();
    plus();
    await dors(60);
    entree('Modifier la recherche…').click();
    await dors(250);
    egal([$$('.filtres .etiq').length, res().length], [2, 2], 'REC-07 la recherche revient pour être corrigée');
    remplir(K.qProjet, 'marche');
    await dors(250);
    vrai($('#resultats .garder').textContent === 'Mettre à jour la recherche', 'REC-07 mise à jour proposée');
    $('#resultats .garder').click();
    vrai(
      await attendre(() => !$('#listecoll').hidden && lignes().join() === 'Un'),
      'REC-07 recherche corrigée',
      lignes()
    );
    egal(reg().collections.length, 1, 'REC-07 toujours une seule collection');
    await K.ouvrir(l[2]);
    await K.actif().regarder('texte');
    K.actif().ed.aller({ doc: l[2], pos: 2 });
    K.actif().focus();
    await dors(60);
    await taper('marche ');
    await K.enregistrer();
    vrai(await attendre(() => lignes().length === 2, 3000), 'REC-07 un texte réécrit rejoint la liste', lignes());
    plus();
    await dors(60);
    entree('Convertir en liste fixe').click();
    await dors(250);
    vrai(!reg().collections[0].recherche && reg().collections[0].ids.length === 2, 'REC-07 conversion en liste fixe');
    await K.modifier([l[0]], () => ({ statut: 'relu' }));
    await dors(350);
    egal(lignes().length, 2, 'REC-07 la liste fixe ne bouge plus');
  });

  await partie('REC-06', async () => {
    K.lancer('reveler');
    await dors(100);
    vrai(!$('#arbre').hidden && $('#listecoll').hidden, 'REC-06 retour au classeur');
    K.choisir(l[3]);
    $(`#arbre [data-id="${l[3]}"]`).dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 60,
      clientY: 200
    }));
    await dors(80);
    entree('Autres actions').click();
    await dors(80);
    entree('Ajouter à une collection').click();
    await dors(80);
    entree('Paul à revoir').click();
    await dors(250);
    egal(reg().collections[0].ids.length, 3, 'REC-06 ajouté par le menu du document');
    $('#collection .choixcoll').click();
    await dors(60);
    entree('Paul à revoir').click();
    await dors(150);
    egal(lignes(), ['Un', 'Trois', 'Quatre'], 'REC-06 ouverte depuis la colonne');
    const avant = JSON.stringify(S.arbre),
      rangs = $$('#listecoll .ligne'), a = rangs[2].getBoundingClientRect(), b = rangs[0].getBoundingClientRect();
    souris(rangs[2], 'pointerdown', a.left + 30, a.top + 10);
    souris(document.body, 'pointermove', b.left + 30, b.top + 20);
    souris(document.body, 'pointermove', b.left + 30, b.top + 3);
    await dors(30);
    vrai($('#listecoll .avant'), 'REC-06 le point de chute se voit');
    souris(document.body, 'pointerup', b.left + 30, b.top + 3);
    await dors(300);
    egal(lignes(), ['Quatre', 'Un', 'Trois'], 'REC-06 réordonnée à la souris');
    await appui($$('#listecoll .ligne')[0]);
    egal(K.etat().courant, l[3], 'REC-06 un clic ouvre le document');
    $('#listecoll').focus();
    await touche('Down', CT);
    await dors(300);
    egal(lignes(), ['Un', 'Quatre', 'Trois'], 'REC-06 réordonnée au clavier');
    vrai(JSON.stringify(S.arbre) === avant, 'REC-06 le manuscrit n’a pas bougé');
    $$('#collection button').at(-2).click();
    await dors(350);
    const v = K.actif();
    await v.regarder('texte');
    await dors(200);
    egal(v.ed.ids, [l[0], l[3], l[2]], 'REC-06 lue à la suite, dans son ordre à elle');
    K.lancer('v_liege');
    await dors(250);
    egal($$('.fiche').map(f => f.dataset.id), [l[0], l[3], l[2]], 'REC-06 en fiches aussi, dans le même ordre');
    await cliche('collection-liege');
    K.lancer('v_texte');
    await dors(150);
    await appui($$('#listecoll .ligne')[1]);
    $('#listecoll').focus();
    await touche('Delete');
    await dors(300);
    vrai(
      lignes().join() === 'Un,Trois' && fiche(l[3]) && !A.ancetres(S.arbre, l[3]).includes(rac().corbeille),
      'REC-06 Suppr retire de la collection, pas du projet',
      lignes()
    );
    $('#avis button').click();
    await dors(300);
    egal(lignes(), ['Un', 'Quatre', 'Trois'], 'REC-06 retrait annulable');
    await K.poser(() => A.jeter(S.arbre, [l[3]], rac().corbeille, Object.values(rac())));
    await dors(300);
    egal(lignes(), ['Un', 'Trois'], 'REC-06 un document jeté n’y paraît plus');
    await K.annulerOp();
    await dors(300);
    egal(lignes(), ['Un', 'Quatre', 'Trois'], 'REC-06 il y revient avec lui');
    K.lancer('nouveau_texte');
    await dors(300);
    vrai(!$('#arbre').hidden && $('#arbre input'), 'REC-06 créer un document ramène au classeur, prêt à nommer');
    await touche('Escape');
    await dors(100);
    $('#collection .choixcoll').click();
    await dors(60);
    entree('Paul à revoir').click();
    await dors(100);
    $$('#collection button').at(-1).click();
    await dors(60);
    entree('Supprimer la collection…').click();
    await boite();
    await fort();
    await dors(250);
    vrai(
      !reg().collections.length
      && $('#collection .choixcoll').textContent === 'Classeur'
      && !$('#arbre').hidden
      && fiche(l[0]),
      'REC-06 supprimée, les documents restent'
    );
  });
  await partie('REC-07 recherche sans résultat', async () => {
    const montre = () => !$('#collection').hidden, noms = async () => {
      $('#collection .choixcoll').click();
      await dors(60);
      const x = $$('.menu button').map(b => b.textContent.trim());
      await touche('Escape');
      await dors(60);
      return x;
    }, avant = fiche(l[0]).statut, regler = async c => {
      S.P.manifeste = await invoke('regler', { reglages: { collections: c } });
    };
    await regler([
      {
        id: 'c-vide', nom: 'À revoir', couleur: '#c9822b', ids: [], recherche: {
          q: '', portees: [], manuscrit: true, accents: false, filtres: [{ c: 'statut', v: ['revoir'] }]
        }
      }
    ]);
    await K.modifier([...K.fiches.keys()], () => ({ statut: null, etiquette: null }));
    await dors(700);
    vrai(!montre(), 'REC-07 rien à revoir : rien au-dessus du classeur');
    await K.modifier([l[0]], () => ({ statut: 'revoir' }));
    vrai(await attendre(montre), 'REC-07 un document marqué : la recherche se propose');
    vrai((await noms()).some(x => x.includes('À revoir')), 'REC-07 et se trouve dans le menu');
    $('#collection .choixcoll').click();
    await dors(60);
    entree('À revoir').click();
    vrai(await attendre(() => lignes().length === 1), 'REC-07 on la regarde');
    await K.modifier([l[0]], () => ({ statut: null }));
    await dors(700);
    vrai(montre() && !lignes().length, 'REC-07 vidée pendant qu’on la regarde : elle reste');
    $('#collection .choixcoll').click();
    await dors(60);
    entree('Classeur').click();
    await dors(200);
    vrai(!montre() && !$('#arbre').hidden, 'REC-07 de retour au classeur, elle s’efface');
    await regler([...reg().collections, { id: 'c-main', nom: 'À la main', couleur: '#357', ids: [] }]);
    await K.modifier([l[1]], () => ({ statut: 'relu' }));
    await dors(500);
    const n = await noms();
    vrai(montre() && n.some(x => x.includes('À la main')) && !n.some(x => x.includes('À revoir')),
      'REC-06 une liste faite à la main reste proposée, même vide', n);
    await regler([]);
    await K.modifier([l[0]], () => ({ statut: avant }));
  });
  await partie('REC-10 étiquettes et statuts', async () => {
    const pas = () => dors(700),
      ouvrirMenu = async () => { $('#collection .choixcoll').click(); await dors(60); },
      noms = async () => {
        await ouvrirMenu();
        const x = $$('.menu button').map(y => y.querySelector('span').textContent);
        await touche('Escape');
        await dors(60);
        return x;
      }, voir = async n => { await ouvrirMenu(); entree(n).click(); await dors(250); },
      montres = () => $$('#listecoll .ligne').map(x => x.dataset.id), garde = reg().collections;
    await K.modifier([...K.fiches.keys()], () => ({ statut: null, etiquette: null }));
    S.P.manifeste = await invoke('regler', {
      reglages: {
        collections: [{
          id: 'co-a-revoir', nom: 'À revoir', couleur: '#c9822b', ids: [], recherche: {
            q: '', portees: [], manuscrit: true, accents: false, filtres: [{ c: 'statut', v: ['revoir'] }]
          }
        }, { id: 'c-main', nom: 'À la main', couleur: '#357', ids: [l[2]] }],
        etiquettes: [...reg().etiquettes, { id: 'et-neuve', nom: 'Le secret de Zoé', couleur: '#aa3355' }],
        statuts: [...reg().statuts, { id: 'st-neuf', nom: 'À faire lire à Paul' }]
      }
    });
    await pas();
    egal(await noms(), ['Classeur', 'À la main'], 'REC-10 rien n’est marqué : aucune étiquette proposée');
    await K.modifier([l[0], l[1]], () => ({ etiquette: 'et-neuve' }));
    await K.modifier([l[1]], () => ({ statut: 'st-neuf' }));
    await pas();
    egal(await noms(), ['Classeur', 'Le secret de Zoé', 'À faire lire à Paul', 'À la main'],
      'REC-10 une étiquette et un statut créés par l’auteur se proposent');
    await voir('Le secret de Zoé');
    egal(montres().sort(), [l[0], l[1]].sort(), 'REC-10 seuls ses textes restent');
    vrai($('#collection .choixcoll .puce'), 'REC-10 avec sa couleur');
    await cliche('filtre-etiquette');
    await voir('À faire lire à Paul');
    egal(montres(), [l[1]], 'REC-10 de même pour le statut');
    await K.modifier([l[0]], () => ({ statut: 'st-neuf' }));
    vrai(await attendre(() => lignes().length === 2), 'REC-10 la liste suit');
    $$('#collection button').at(-1).click();
    await dors(200);
    vrai(!$('#arbre').hidden && $('#listecoll').hidden, 'REC-10 la croix ramène au classeur entier');
    // « À revoir » est un statut comme les autres : une seule ligne, même si le projet a la recherche du même nom.
    await K.modifier([l[2]], () => ({ statut: 'revoir' }));
    await pas();
    egal((await noms()).filter(x => x === 'À revoir').length, 1, 'REC-10 « À revoir » une seule fois');
    await K.modifier([...K.fiches.keys()], () => ({ statut: null, etiquette: null }));
    await pas();
    egal(await noms(), ['Classeur', 'À la main'], 'REC-10 plus rien de marqué : tout s’efface');
    // Un modèle de document et un texte jeté ne comptent pas.
    const [md] = await planter(rac().modeles, [['Fiche', { etiquette: 'et-neuve' }]]);
    await pas();
    egal(await noms(), ['Classeur', 'À la main'], 'REC-10 un modèle ne compte pas');
    await K.modifier([md], () => ({ etiquette: null }));
    S.P.manifeste = await invoke('regler', { reglages: { collections: garde } });
  });
  await partie('CMP-25', async () => {
    const D = window.__dossier, dlg = () => $('dialog.compiler'), calme = async () => {
      await dors(300);
      return attendre(
        () => dlg() && !$('.vue', dlg()).hasAttribute('aria-busy') && $('.vue', dlg()).shadowRoot.childElementCount > 0,
        12000
      );
    }, choisir = async (n, v) => {
      remplir($(`.compil [name=${n}]`, dlg()), v, 'change');
      await calme();
    }, coches = () => $$('dialog .docu').map(x => x.dataset.id);
    const [ch, a, b, c, e] = await planter(rac().manuscrit, [
      [
        'Livre',
        {},
        [
          ['A', { contenu: [para('Texte A.')], etiquette: 'paul', statut: 'relu' }],
          ['B', { contenu: [para('Texte B.')], etiquette: 'marthe', statut: 'relu' }],
          ['C', { contenu: [para('Texte C.')], etiquette: 'paul', statut: 'relu' }],
          ['E', { contenu: [para('Texte E.')], etiquette: 'paul', statut: 'revoir' }]
        ]
      ]
    ]);
    const [hors] = await planter(rac().recherche, [['Hors', { contenu: [para('Texte hors.')] }]]);
    S.P.manifeste = await invoke('regler', {
      reglages: {
        titre: 'Essai',
        auteur: 'Ada Exemple',
        collections: [
          { id: 'co-man', nom: 'À la main', couleur: '#884422', ids: [c, a, hors] },
          {
            id: 'co-dyn',
            nom: 'Paul relu',
            couleur: '#228844',
            ids: [],
            recherche: {
              q: '',
              portees: [],
              manuscrit: false,
              accents: false,
              filtres: [{ c: 'etiquette', v: ['paul'] }, { c: 'statut', v: ['relu'] }]
            }
          }
        ]
      }
    });
    await K.modifier(l, () => ({ statut: null }));
    K.lancer('compiler');
    await attendre(dlg);
    await calme();
    $('[data-sortie=txt] input', dlg()).click();
    await calme();
    vrai([
      ...$('.compil [name=quoi]', dlg()).options
    ].some(o => o.textContent === 'Collection « Paul relu »'), 'CMP-25 les collections sont proposées');
    await choisir('quoi', 'co-man');
    egal(coches(), [c, a], 'CMP-25 documents dans l’ordre de la collection');
    vrai(
      $('.alertes', dlg()).textContent.includes('1 document de la collection est rangé hors du manuscrit'),
      'CMP-25 un document hors du manuscrit est signalé',
      $('.alertes', dlg()).textContent
    );
    await cliche('compiler-collection');
    const produire = async n => {
      await invoke('essai_dialogue', { reponse: `${D}/${n}` });
      $('.fort', dlg()).click();
      await attendre(() => !dlg(), 20000);
      await dors(300);
      const l = await invoke('import_lire', { chemin: `${D}/${n}` });
      return l.blocs.map(x => (x.content ?? []).map(y => y.text ?? '').join('')).join(' ');
    };
    let s = await produire('main.txt');
    vrai(
      s.indexOf('Texte C.') >= 0 && s.indexOf('Texte C.') < s.indexOf('Texte A.') && !/Texte (B|E|hors)/.test(s),
      'CMP-25 fichier dans l’ordre de la collection, et rien d’autre',
      s
    );
    K.lancer('compiler');
    await attendre(dlg);
    await calme();
    egal($('.compil [name=quoi]', dlg()).value, 'co-man', 'CMP-25 le choix est retenu');
    await choisir('quoi', 'co-dyn');
    egal(coches(), [a, c], 'CMP-25 filtre étiquette et statut');
    s = await produire('filtre.txt');
    vrai(
      /Texte A\..*Texte C\./.test(s) && !/Texte (B|E|hors)/.test(s),
      'CMP-25 fichier filtré par étiquette et statut',
      s
    );
    await K.modifier([e], () => ({ statut: 'relu' }));
    K.lancer('compiler');
    await attendre(dlg);
    await calme();
    egal(coches(), [a, c, e], 'CMP-25 la recherche est refaite à l’ouverture');
    $('[data-cle=fermer]', dlg()).click();
    await attendre(() => !dlg());
    await dors(250);
    S.P.manifeste = await invoke('regler', { reglages: { collections: [] } });
    K.lancer('compiler');
    await attendre(dlg);
    await calme();
    egal(
      $('.compil [name=quoi]', dlg()).value,
      'manuscrit',
      'CMP-25 collection supprimée : retour au manuscrit entier'
    );
    $('[data-cle=fermer]', dlg()).click();
    await attendre(() => !dlg());
  });

  await partie('SNP-04', async () => {
    const [a] = await planter(rac().manuscrit, [
      [
        'Versions',
        {
          contenu: [
            para('Le train entra en gare.'),
            ...Array.from({ length: 6 }, (_, i) => para(`Ligne ${i} sans changement.`)),
            para('Paul descendit le premier.'),
            para('Fin.')
          ]
        }
      ]
    ]);
    await K.prendre('Premier jet', [a]);
    await K.enregistrer();
    await K.modifier([
      a
    ], () => ({
      contenu: [
        para('Le vieux train entra en gare.'),
        ...Array.from({ length: 6 }, (_, i) => para(`Ligne ${i} sans changement.`)),
        para('Fin.', 'titre'),
        para('Marthe attendait sur le quai.')
      ]
    }));
    await K.prendre('Second jet', [a]);
    await K.ouvrir(a);
    K.lancer('instantanes');
    await attendre(() => $$('.inst').length === 2);
    $$('.inst').find(x => x.textContent.includes('Premier jet')).click();
    await dors(150);
    $('#cote [data-c=comparer]').click();
    await attendre(() => $('dialog .cp'));
    const lu = () => $$('dialog .comparaison > *').map(p => (p.dataset.g ?? 'pli') + ' ' + [
      ...p.childNodes
    ].map(n => n.nodeName === 'INS'
      ? `{+${n.textContent}}`
      : n.nodeName === 'DEL' ? `{-${n.textContent}}` : n.nodeName === 'SMALL' ? '' : n.textContent).join(''));
    egal(lu(), [
      '~ Le{+ vieux} train entra en gare.', 'pli 6 paragraphes inchangés',
      '- {-Paul descendit le premier.}', 'forme Fin.', '+ {+Marthe attendait sur le quai.}'
    ], 'SNP-04 ajouts, retraits et mise en forme, par mot et par paragraphe');
    vrai(
      $('dialog [role=status]').textContent.startsWith('4 paragraphes touchés : 6 mots ajoutés, 4 mots retirés'),
      'SNP-04 bilan chiffré',
      $('dialog [role=status]').textContent
    );
    await cliche('comparaison');
    $('dialog .pli-egal').click();
    await dors(60);
    egal($$('dialog .cp').length, 10, 'SNP-04 les passages repliés se déplient');
    const v = $('dialog select[name=a]');
    v.value = v.options[1].value;
    change(v);
    await dors(150);
    vrai([...v.options].length === 3 && $$('dialog .cp').length > 0, 'SNP-04 comparer deux instantanés entre eux');
    const d = $('dialog select[name=de]');
    d.value = v.value;
    change(d);
    await dors(150);
    egal(
      $('dialog [role=status]').textContent,
      'Les deux textes sont identiques.',
      'SNP-04 rien à signaler quand rien n’a changé'
    );
    await fort();
  });
  await fin();
})();
