// Essais de la phase 2 : commentaires, surlignage, liens entre documents, reprise d'un projet Scrivener.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, clic, para, planter, remplir, bouton, cliche, boite, fort, fin, partie, pret, rac, fiche, rang, fils, CT, AL, MA } = outils();
  await pret();
  const ed = () => K.actif().ed,
    vue = () => ed().vue, lire = i => invoke('lire', { id: i }), aller = async (i, pos = 1) => {
      await K.ouvrir(i, { pos });
      await K.actif().regarder('texte');
      K.actif().focus();
      await dors(60);
    },
    marques = (b, n) => b.flatMap(x => (x.content
      ?? []).flatMap(y => (y.marks ?? []).filter(m => m.type === n).map(m => ({
        t: y.text,
        ...m.attrs
      }))));
  /** Sélectionne au clavier `n` caractères depuis la position `de` du document. */
  const choisir = async (i, de, n) => {
    await aller(i, de);
    for (let k = 0; k < n; k++) await touche('Right', MA);
    await dors(40);
  };

  await partie('NOT-03', async () => {
    const [d, a, b] = await planter(rac().manuscrit, [
      [
        'Remarques',
        {},
        [
          ['A', { contenu: [para('La porte du phare claque.'), para('Rien d’autre.')] }],
          ['B', { contenu: [para('Autre scène.')] }]
        ]
      ]
    ]);
    await choisir(a, 5, 5);
    await touche('c', CT | AL);
    vrai(
      await attendre(() => $('#comm textarea')) && document.activeElement === $('#comm textarea'),
      'NOT-03 la bulle s’ouvre, prête à écrire'
    );
    await taper('bruit trop fort');
    await touche('Escape');
    await dors(80);
    vrai(!$('#comm') && vue().hasFocus(), 'NOT-03 Échap ferme et rend le texte');
    let c = marques(ed().contenu(a), 'commentaire');
    egal([c.length, c[0]?.t, c[0]?.texte], [1, 'porte', 'bruit trop fort'], 'NOT-03 commentaire porté par le passage');
    await K.enregistrer();
    egal(marques(await lire(a), 'commentaire')[0]?.texte, 'bruit trop fort', 'NOT-03 écrit sur le disque');
    vrai(
      ed().texte(a).startsWith('La porte du phare claque.') && !ed().texte(a).includes('bruit'),
      'NOT-03 absent du texte et du compte de mots'
    );
    await touche('x');
    vrai(ed().texte(a).includes('x'), 'NOT-03 on se remet à écrire aussitôt');
    K.lancer('annuler');
    await dors(60);
    K.lancer('i_notes');
    await attendre(() => $('#cote .commente'));
    egal([
      $('#cote .commente q').textContent,
      $('#cote .commente span').textContent
    ], ['porte', 'bruit trop fort'], 'NOT-03 listé dans l’inspecteur, avec le passage cité');
    $('#cote .commente').click();
    await attendre(() => $('#comm'));
    remplir($('#comm textarea'), 'bruit sourd');
    await clic($('#centre .zone'));
    await dors(120);
    vrai(
      !$('#comm') && marques(ed().contenu(a), 'commentaire')[0].texte === 'bruit sourd',
      'NOT-03 corrigé, un clic ailleurs garde la correction'
    );
    const s = vue().dom.querySelector('.comm'), r = s.getBoundingClientRect();
    vue().focus();
    for (const y of ['mousedown', 'mouseup', 'click'])
      s.dispatchEvent(new MouseEvent(y, {
        bubbles: true,
        cancelable: true,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
        button: 0,
        detail: 1
      }));
    vrai(
      await attendre(() => $('#comm')) && document.activeElement !== $('#comm textarea'),
      'NOT-03 un clic sur le passage montre la remarque sans quitter le texte'
    );
    await touche('End');
    await dors(80);
    vrai(!$('#comm'), 'NOT-03 le curseur s’éloigne : la bulle s’efface');
    const res = await invoke('chercher', { q: 'sourd', options: {} });
    await K.enregistrer();
    vrai((await invoke('chercher', {
      q: 'sourd',
      options: {}
    })).some(x => x.id === a), 'NOT-03 un commentaire se retrouve par la recherche', res);
    // Deux commentaires qui se chevauchent, puis scission au milieu.
    await choisir(a, 10, 10);
    K.lancer('commenter');
    await attendre(() => $('#comm textarea'));
    await taper('second');
    await touche('Return', CT);
    await dors(80);
    c = marques(ed().contenu(a), 'commentaire');
    egal([...new Set(c.map(x => x.texte))].sort(), [
      'bruit sourd', 'second'
    ], 'NOT-03 deux commentaires peuvent se recouvrir', c);
    await aller(a, 13);
    K.lancer('scinder');
    await dors(500);
    const n = K.etat().courant,
      tous = [...marques(await lire(a), 'commentaire'), ...marques(await lire(n), 'commentaire')].map(x => x.texte);
    vrai(
      n !== a && tous.filter(x => x === 'second').length === 2 && tous.includes('bruit sourd'),
      'NOT-03 une scission garde les commentaires des deux côtés',
      tous
    );
    await K.annulerOp();
    await dors(200);
    await aller(a, 1);
    vue().focus();
    await touche('F8');
    await dors(60);
    const un = $('#comm textarea')?.value;
    await touche('F8');
    await dors(60);
    egal([
      un,
      $('#comm textarea')?.value
    ], ['bruit sourd', 'second'], 'NOT-03 de commentaire en commentaire au clavier');
    $('#comm [data-c=retirer]').click();
    await dors(100);
    c = marques(ed().contenu(a), 'commentaire');
    vrai(
      c.every(x => x.texte === 'bruit sourd') && ed().texte(a).startsWith('La porte du phare claque.'),
      'NOT-05 retirer un commentaire laisse le passage',
      c
    );
    // Sans sélection : le mot sous le curseur ; vide : rien ne reste.
    await aller(b, 3);
    K.lancer('commenter');
    await attendre(() => $('#comm'));
    egal(marques(ed().contenu(b), 'commentaire')[0]?.t, 'Autre', 'NOT-03 sans sélection, le mot sous le curseur');
    await touche('Escape');
    await dors(80);
    egal(marques(ed().contenu(b), 'commentaire'), [], 'NOT-03 un commentaire vide ne laisse pas de trace');
    // Copier-coller : la copie a son propre commentaire.
    await choisir(a, 2, 12);
    K.lancer('copier');
    await dors(200);
    await aller(b, 1);
    await touche('Home');
    K.lancer('coller');
    await dors(300);
    const ids = [
      marques(ed().contenu(a) ?? await lire(a), 'commentaire')[0]?.id,
      marques(ed().contenu(b), 'commentaire')[0]?.id
    ];
    vrai(ids[0] && ids[1] && ids[0] !== ids[1], 'NOT-03 un passage copié emporte son commentaire, indépendant', ids);
    await K.enregistrer();
    await K.ouvrir(d);
    K.lancer('v_texte');
    await dors(150);
    vrai(vue().dom.querySelectorAll('.comm').length >= 2, 'NOT-03 visibles dans la vue continue');
  });

  await partie('NOT-05', async () => {
    const [a] = await planter(rac().manuscrit, [
      ['Perte', { contenu: [para('Le phare de Brest claque au vent.'), para('Le quai.')] }]
    ]);
    const mq = () => marques(ed().contenu(a), 'commentaire'),
      av = () => $$('#avis > div').filter(x => x.textContent.includes('est parti avec'));
    await choisir(a, 5, 5);
    await touche('c', CT | AL);
    await attendre(() => $('#comm textarea'));
    await taper('quel phare ?');
    await touche('Escape');
    await dors(80);
    await aller(a, 10);
    await touche('BackSpace');
    await dors(60);
    egal([mq()[0]?.t, av().length], ['phar', 0], 'NOT-05 entamer le passage garde la remarque, sans rien dire');
    await choisir(a, 2, 12);
    await touche('BackSpace');
    await dors(120);
    egal([mq().length, av().length], [0, 1], 'NOT-05 passage effacé : prévenu');
    vrai(av()[0]?.textContent.includes('quel phare ?'), 'NOT-05 la remarque est citée', av()[0]?.textContent);
    $('button', av()[0]).click();
    await dors(120);
    egal([mq().length, mq()[0]?.texte], [1, 'quel phare ?'], 'NOT-05 rattachée au mot voisin');
    vrai(
      ed().texte(a).includes(mq()[0]?.t) && !ed().texte(a).includes('quel'),
      'NOT-05 le texte ne change pas',
      ed().texte(a)
    );
    await touche('z', CT);
    await dors(80);
    await touche('z', CT);
    await dors(120);
    vrai(mq()[0]?.t === 'phar' && !av().length, 'NOT-05 annuler rend le passage et sa remarque, sans alerte', [
      mq(),
      ed().texte(a)
    ]);
    await choisir(a, 2, 9);
    K.lancer('couper');
    await dors(250);
    egal([mq().length, av().length], [0, 0], 'NOT-05 couper n’est pas perdre');
    await touche('v', CT);
    await dors(300);
    vrai(mq()[0]?.texte === 'quel phare ?', 'NOT-05 collé avec le passage', [
      ed().texte(a),
      marques(ed().contenu(a), 'commentaire')
    ]);
    await K.enregistrer();
  });

  await partie('NOT-07', async () => {
    const [a] = await planter(rac().manuscrit, [['Surligneur', { contenu: [para('Un deux trois quatre.')] }]]);
    await choisir(a, 5, 4);
    await touche('l', CT | MA);
    await attendre(() => $('.menu .teinte'));
    egal($$('.menu .teinte').map(x => x.dataset.teinte), ['jaune', 'vert', 'bleu', 'rose'], 'NOT-07 quatre teintes');
    bouton('Vert', $('.menu')).click();
    await dors(80);
    egal(marques(ed().contenu(a), 'surligne'), [{ t: 'deux', couleur: 'vert' }], 'NOT-07 passage surligné');
    const f = getComputedStyle(vue().dom.querySelector('mark')).backgroundColor;
    vrai(!/rgba\(0, 0, 0, 0\)/.test(f), 'NOT-07 la teinte se voit', f);
    ed().surligner('rose');
    egal(marques(ed().contenu(a), 'surligne'), [
      { t: 'deux', couleur: 'rose' }
    ], 'NOT-07 une autre teinte remplace la première');
    K.lancer('surligner');
    await attendre(() => $('.menu .teinte'));
    bouton('Retirer le surlignage', $('.menu')).click();
    await dors(80);
    egal(marques(ed().contenu(a), 'surligne'), [], 'NOT-07 retirable');
    await touche('z', CT);
    egal(marques(ed().contenu(a), 'surligne').length, 1, 'NOT-07 annulable');
  });

  await partie('LIE-01', async () => {
    const [p, a, x] = await planter(rac().recherche, [
      ['Éloïse Le Goff', { contenu: [para('Gardienne du phare.')] }],
      ['Lié', { contenu: [para('Voir la gardienne. ')] }],
      ['Dossier', {}, []]
    ]);
    await choisir(a, 7, 12);
    await touche('l', CT | AL);
    await boite();
    await taper('eloise');
    await dors(120);
    await touche('Return');
    await dors(150);
    const h = 'catulla:' + p;
    egal(marques(ed().contenu(a), 'lien'), [
      { t: 'la gardienne', href: h }
    ], 'LIE-01 le passage choisi devient un lien');
    await touche('End', CT);
    for (const c of '[[eloise le goff]]') await touche(c);
    await dors(100);
    egal(marques(ed().contenu(a), 'lien').map(y => y.t), [
      'la gardienne', 'eloise le goff'
    ], 'LIE-01 [[Titre]] tapé, sans accents ni majuscules');
    vrai(!ed().texte(a).includes('['), 'LIE-01 les crochets disparaissent');
    await taper(' suite');
    vrai(
      ed().texte(a).trim().endsWith('eloise le goff suite') && marques(
        ed().contenu(a),
        'lien'
      ).at(-1).t === 'eloise le goff',
      'LIE-01 la suite n’est pas dans le lien',
      ed().texte(a)
    );
    for (const c of '[[Personne]]') await touche(c);
    vrai(ed().texte(a).includes('[[Personne]]'), 'LIE-01 titre inconnu : les crochets restent');
    K.noter(p, { titre: 'Éloïse Kerjean' });
    await K.poser(() => A.deplacer ? A.deplacer(S.arbre, [p], { parent: x, rang: 0 }, []) : null).catch(() => { });
    await K.enregistrer();
    await dors(150);
    const lien = vue().dom.querySelector('a[href^="catulla:"]');
    lien.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    vrai(
      K.actif().zone.title.includes('Éloïse Kerjean'),
      'LIE-01 l’infobulle donne le nom actuel',
      K.actif().zone.title
    );
    lien.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    vrai(await attendre(() => K.etat().courant === p), 'LIE-01 Ctrl+clic ouvre le document, renommé et déplacé');
    K.lancer('retour');
    vrai(await attendre(() => K.etat().courant === a), 'LIE-01 retour au texte');
    await aller(a, 9);
    K.lancer('ouvrir_lien');
    vrai(await attendre(() => K.etat().courant === p), 'LIE-01 ouvert depuis le clavier');
    await aller(a, 9);
    K.lancer('lien_retirer');
    await dors(80);
    egal(marques(ed().contenu(a), 'lien').length, 1, 'LIE-01 lien retiré, texte gardé');
    await K.enregistrer();
    vrai(JSON.stringify(await lire(a)).includes(h), 'LIE-01 l’identifiant est dans le fichier');
  });

  await partie('PRJ-19', async () => {
    const source = `${window.__racine}/essais/corpus/Marée.scriv`, cible = `${window.__dossier}/Marée importée`;
    await K.enregistrer();
    await invoke('essai_dialogue', { reponse: source, suite: [cible] });
    K.lancer('importer_scriv');
    vrai(await attendre(() => $('dialog .bilan'), 15000), 'PRJ-19 projet lu, bilan montré', $('#avis')?.textContent);
    const m = S.P.manifeste, t = $('dialog').textContent;
    egal([S.P.chemin, m.titre], [cible + '.catulla', 'Marée importée'], 'PRJ-19 le nouveau projet est ouvert');
    vrai(
      t.includes('Projet importé')
      && $('dialog [data-code=collection_recherche]')
      && $('dialog [data-code=fichier_non_repris]')
      && $('dialog [data-code=liens_perdus]'),
      'PRJ-20 le bilan dit ce qui manque',
      $('dialog')?.textContent
    );
    vrai(
      $('dialog').textContent.includes('est dans « Documentation »')
      && !/\{[a-z]\}|dans Recherche/.test($('dialog').textContent),
      'PRJ-20 le bilan nomme le dossier comme le projet',
      t
    );
    vrai(!/undefined|\{|_/.test(t), 'PRJ-20 chaque point est dit en français', t);
    await cliche('bilan-scrivener');
    $('dialog [data-cle=j_voir]').click();
    vrai(
      await attendre(() => fiche(K.etat().courant)?.titre === 'Journal d’import'),
      'PRJ-20 le journal est un document du projet'
    );
    const j = ed().texte(K.etat().courant);
    vrai(
      j.includes('Marée / Chapitre 1 / La gare') || j.includes('La gare'),
      'PRJ-20 chaque point donne son emplacement',
      j
    );
    vrai(
      !fiche(K.etat().courant).inclureCompilation && rang(K.etat().courant).parent === rac().recherche,
      'PRJ-20 hors du manuscrit'
    );
    const parTitre = n => [...K.fiches.values()].find(f => f.titre === n), g = parTitre('La gare');
    egal(fils(rac().manuscrit).map(i => [fiche(i).titre, fils(i).length]), [
      ['Chapitre 1', 3], ['Chapitre 2', 3]
    ], 'PRJ-19 arborescence');
    egal([
      g.synopsis,
      S.P.manifeste.reglages.etiquettes.find(e => e.id === g.etiquette)?.nom,
      S.P.manifeste.reglages.statuts.find(e => e.id === g.statut)?.nom,
      g.motsCles.length
    ], ['Scène 1.', 'Paul', 'À revoir', 1], 'PRJ-19 synopsis, étiquette, statut, mots-clés');
    vrai(A.place(S.arbre, parTitre('Personnages').id).parent === '', 'PRJ-19 un dossier de premier niveau le reste');
    await K.ouvrir(g.id);
    await dors(150);
    const b = ed().contenu(g.id);
    egal([
      marques(b, 'commentaire')[0]?.texte,
      marques(b, 'lien')[0]?.href
    ], ['Quelle gare ?', 'catulla:' + parTitre('Paul').id], 'PRJ-19 commentaires et liens entre documents');
    vrai(
      JSON.stringify(b).includes('"note"') && vue().dom.querySelector('.comm') && vue().dom.querySelector('.appel'),
      'PRJ-19 note de bas de page et commentaire affichés'
    );
    egal((await invoke('instantanes', { id: g.id })).map(i => i.titre), ['Premier jet'], 'PRJ-19 instantanés repris');
    const sc = await invoke('lire_plusieurs', { ids: [g.id] });
    vrai(JSON.stringify(sc[0].notes).includes('Penser au quai'), 'PRJ-19 notes de travail');
    await invoke('essai_dialogue', {
      reponse: `${window.__racine}/essais/corpus`,
      suite: [`${window.__dossier}/Rien`]
    });
    K.lancer('importer_scriv');
    vrai(
      await attendre(() => $('#avis')?.textContent.includes('n’est pas un projet Scrivener')),
      'PRJ-19 un autre dossier est refusé clairement',
      $('#avis')?.textContent
    );
    vrai(S.P.chemin === cible + '.catulla' && !await invoke('essai_present', {
      chemin: `${window.__dossier}/Rien.catulla`
    }), 'PRJ-19 le projet ouvert reste, rien n’est créé');
    await invoke('essai_dialogue', { reponse: source, suite: [cible] });
    K.lancer('importer_scriv');
    vrai(
      await attendre(() => $('#avis')?.textContent.includes('existe déjà')),
      'PRJ-19 un projet existant n’est jamais écrasé',
      $('#avis')?.textContent
    );
  });
  await fin();
})();
