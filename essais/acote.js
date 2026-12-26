// Essais des références gardées à côté du texte, de leur fenêtre détachée, et des portraits.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, souris, clic, para, planter, remplir, cliche, boite, fort, renoncer, fin, partie, pret, rac, fiche, fils, texte, CT, AL, MA } = outils();
  await pret();
  const reg = () => S.P.manifeste.reglages,
    v0 = K.volets[0],
    dossier = window.__dossier,
    refs = () => $$('.ref:not(.plus)').map(x => x.querySelector('span').textContent),
    ref = n => $$('.ref').find(x => x.querySelector('span')?.textContent === n),
    entree = n => $$('.menu button').find(b => b.querySelector('span')?.textContent === n),
    cartes = () => $$('.pile-ac .carteac').map(x => x.getAttribute('aria-label')),
    carte = n => $$('.carteac').find(x => x.getAttribute('aria-label') === n),
    avisDit = () => $$('#avis span').map(x => x.textContent).join('|'),
    gardes = () => (K.prefs.projets[S.P.chemin].acote ?? []).map(g => g.id);
  const plus = async (nom, projet) => {
    $('[data-c=ac_ajouter]').click();
    await dors(60);
    if (projet) {
      entree('Pour tout le projet').click();
      await dors(60);
      $$('.menu').at(-1).querySelectorAll('button')[[
        'Un document du projet…', 'Une adresse web ou un courriel…', 'Un fichier de cet ordinateur…'
      ].indexOf(nom)].click();
    } else entree(nom).click();
    await dors(80);
  }, clicDroit = async (x, n) => {
    x.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 700, clientY: 200 }));
    await dors(50);
    if (n) { entree(n).click(); await dors(150); }
  };
  const image = async (l, h, couleur, type = 'image/png') => {
    const c = document.createElement('canvas');
    c.width = l;
    c.height = h;
    const x = c.getContext('2d');
    if (couleur) { x.fillStyle = couleur; x.fillRect(0, 0, l, h); }
    return new Promise(r => c.toBlob(r, type));
  };
  const [fic] = await planter(rac().recherche, [
    [
      'Fiche de Marthe',
      { synopsis: 'Quarante ans, têtue.', icone: 'personnage', contenu: [para('Née au port en 1961.')] }
    ]
  ]),
    [port, sauve, tante, vide] = await planter(rac().manuscrit, [
      ['Le port', { contenu: [para('Marthe arrive au port. Elle regarde la mer.')] }],
      ['Le sauvetage', { contenu: [para('La mer monte.')] }],
      ['Lettre de la tante', { contenu: [para('Ma chère enfant.')] }],
      ['À supprimer']
    ]);

  await partie('INS-11', async () => {
    await K.ouvrir(port);
    K.lancer('i_signets');
    await dors(150);
    vrai(
      $('#cote [aria-selected=true]').textContent.startsWith('À côté')
      && !refs().length
      && /reste sous vos yeux/.test($('#cote .corps').textContent),
      'INS-11 volet vide, expliqué'
    );
    await plus('Un document du projet…');
    await boite();
    remplir($('dialog input'), 'fiche de marthe');
    await dors(80);
    await fort();
    await dors(400);
    egal(fiche(port).signets, [{ genre: 'doc', cible: fic }], 'INS-11 document ajouté');
    egal(cartes(), ['Fiche de Marthe'], 'INS-11 et montré aussitôt');
    vrai(
      /têtue/.test(carte('Fiche de Marthe').querySelector('.resume').textContent)
      && /Née au port/.test(carte('Fiche de Marthe').querySelector('.ProseMirror').textContent),
      'INS-11 résumé et texte'
    );
    await plus('Une adresse web ou un courriel…');
    await boite();
    remplir($('dialog input'), 'fr.wikipedia.org/wiki/Phare');
    await fort();
    await dors(150);
    egal(fiche(port).signets[1], {
      genre: 'lien',
      cible: 'https://fr.wikipedia.org/wiki/Phare'
    }, 'INS-11 adresse complétée');
    await plus('Une adresse web ou un courriel…');
    await boite();
    remplir($('dialog input'), 'javascript:alert(1)');
    await fort();
    await dors(100);
    egal(fiche(port).signets.length, 2, 'INS-11 adresse dangereuse refusée');
    await invoke('essai_dialogue', { reponse: `${dossier}/carte du port.pdf` });
    await plus('Un fichier de cet ordinateur…');
    await dors(150);
    egal(refs(), [
      'Fiche de Marthe', 'fr.wikipedia.org/wiki/Phare', 'carte du port.pdf'
    ], 'INS-11 les trois sortes, nommées clairement');
    vrai(/3/.test($('#cote [aria-selected=true] small')?.textContent ?? ''), 'INS-11 nombre sur l’onglet');
    ref('carte du port.pdf').focus();
    await touche('Up', AL);
    await dors(150);
    egal(refs()[1], 'carte du port.pdf', 'INS-11 ordre changé au clavier');
    vrai(document.activeElement === ref('carte du port.pdf'), 'INS-11 le clavier reste sur la pastille');
    await K.annulerOp();
    await dors(150);
    egal(refs()[2], 'carte du port.pdf', 'INS-11 annulable');
    K.choisir(sauve);
    K.lancer('signet_projet');
    await dors(200);
    egal(reg().signets, [{ genre: 'doc', cible: sauve }], 'INS-11 référence du projet');
    await K.ouvrir(tante);
    await dors(150);
    egal(refs(), ['Le sauvetage', 'Fiche de Marthe'], 'INS-11 visible depuis un autre document, avec ce qui est gardé');
    await clicDroit(ref('Le sauvetage'));
    vrai(entree('Pour tout le projet').getAttribute('aria-checked') === 'true', 'INS-11 le menu dit sa portée');
    entree('Pour tout le projet').click();
    await dors(200);
    egal([reg().signets, fiche(tante).signets], [[], [{ genre: 'doc', cible: sauve }]], 'INS-11 du projet au document');
    ref('Le sauvetage').focus();
    await touche('Delete');
    await dors(150);
    egal([
      fiche(tante).signets ?? [],
      K.fiches.has(sauve)
    ], [[], true], 'INS-11 Suppr retire la référence, pas le document');
    await K.ouvrir(port);
    await dors(100);
    await K.modifier([port], f => ({ signets: [...f.signets, { genre: 'doc', cible: vide }] }), 'signets');
    K.choisir(vide);
    K.lancer('jeter');
    await dors(200);
    vrai(/corbeille/i.test(ref('À supprimer').textContent), 'INS-11 cible jetée : dit');
    K.choisir(vide);
    K.lancer('supprimer_def');
    await boite();
    await fort();
    await attendre(() => !K.fiches.has(vide));
    await K.ouvrir(port);
    await dors(200);
    vrai(
      $$('.ref')[3].matches('.mort') && /supprimé/i.test($$('.ref')[3].textContent),
      'INS-11 cible supprimée : signalée, sans erreur'
    );
    let r = '';
    try { await invoke('ouvrir_fichier', { chemin: '/usr/bin/env' }); } catch (e) { r = e.code; }
    egal(r, 'fichier_risque', 'INS-11 un programme n’est jamais lancé');
    $$('.ref')[3].focus();
    await touche('Delete');
    await dors(150);
    await K.enregistrer();
    egal((await invoke('lire_plusieurs', { ids: [port] }))[0].signets.length, 3, 'INS-11 enregistré dans le document');
  });
  await partie('INS-10', async () => {
    egal(cartes(), ['Fiche de Marthe'], 'INS-10 une carte ouverte');
    await K.ouvrir(sauve);
    await dors(150);
    egal([
      cartes(),
      refs()
    ], [['Fiche de Marthe'], ['Fiche de Marthe']], 'INS-10 la fiche reste quand on change de texte');
    K.lancer('diviser_cote');
    await dors(250);
    await K.volets[1].focus();
    await K.volets[1].ouvrir([tante]);
    await dors(150);
    egal(cartes(), ['Fiche de Marthe'], 'INS-10 ni quand on change de volet');
    K.lancer('un_volet');
    await dors(150);
    K.choisir(sauve);
    K.lancer('garder_cote');
    await dors(300);
    egal(cartes(), ['Fiche de Marthe', 'Le sauvetage'], 'NAV-06 « Garder à côté »');
    vrai(fiche(sauve).signets === undefined || !fiche(sauve).signets.length, 'NAV-06 sans poser de référence');
    $('.ref[data-ref$="' + fic + '"]').click();
    await dors(100);
    egal(cartes(), ['Le sauvetage'], 'NAV-06 une pastille referme sa carte');
    $('.ref[data-ref$="' + sauve + '"]').click();
    await dors(100);
    egal([cartes(), refs()], [[], []], 'NAV-06 tout refermé');
  });
  await partie('NAV-06', async () => {
    await K.ouvrir(port);
    K.choisir(fic);
    K.lancer('garder_cote');
    K.choisir(tante);
    K.lancer('garder_cote');
    await K.ouvrir(port);
    K.lancer('diviser_cote');
    await dors(250);
    await K.volets[1].ouvrir([sauve]);
    await v0.focus();
    await dors(200);
    vrai(
      v0.sel[0] === port && K.volets[1].sel[0] === sauve && cartes().length === 2,
      'NAV-06 quatre documents sous les yeux'
    );
    const ed = n => carte(n).querySelector('.ProseMirror');
    ed('Lettre de la tante').focus();
    await dors(60);
    await touche('End', CT);
    await taper(' Adieu.');
    vrai(
      /Adieu/.test(ed('Lettre de la tante').textContent),
      'NAV-06 le texte se corrige dans la carte',
      ed('Lettre de la tante').textContent
    );
    await K.volets[1].ouvrir([tante]);
    await dors(150);
    vrai(/Adieu/.test(K.volets[1].zone.textContent), 'NAV-06 le volet montre la correction');
    await K.volets[1].focus();
    await dors(50);
    await touche('End', CT);
    await taper(' Ta tante.');
    vrai(/Ta tante/.test(ed('Lettre de la tante').textContent), 'NAV-06 et l’inverse');
    await K.enregistrer();
    vrai(/Adieu. Ta tante/.test(JSON.stringify(await invoke('lire', { id: tante }))), 'NAV-06 enregistré une fois');
    await v0.focus();
    await cliche('acote');
    const b = carte('Fiche de Marthe').querySelector('.bordac'), y = b.getBoundingClientRect();
    souris(b, 'pointerdown', y.left + 40, y.top + 3);
    souris(document.body, 'pointermove', y.left + 40, y.top - 57);
    souris(document.body, 'pointerup', y.left + 40, y.top - 57);
    await dors(100);
    let h0 = carte('Fiche de Marthe').offsetHeight;
    const attendu = Math.round(K.prefs.projets[S.P.chemin].acote[0].h);
    vrai(Math.abs(h0 - attendu) < 2, 'NAV-06 hauteur réglée et retenue', [h0, attendu].join());
    {
      const c = carte('Fiche de Marthe'), z = c.querySelector('.bordac'), r = z.getBoundingClientRect();
      souris(z, 'pointerdown', r.left + 40, r.top + 3);
      souris(document.body, 'pointermove', r.left + 40, r.top - 900);
      souris(document.body, 'pointerup', r.left + 40, r.top - 900);
      await dors(80);
      egal([
        c.offsetHeight,
        K.prefs.projets[S.P.chemin].acote[0].h
      ], [140, 140], 'NAV-06 plancher atteint, et c’est lui qui est retenu');
      h0 = c.offsetHeight;
    }
    // Fermer puis rouvrir le projet.
    await K.enregistrer();
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    $('.rec').click();
    await pret();
    await dors(500);
    egal(cartes(), ['Fiche de Marthe', 'Lettre de la tante'], 'NAV-06 retrouvées à la réouverture');
    vrai(Math.abs(carte('Fiche de Marthe').offsetHeight - h0) < 2, 'NAV-06 à la même hauteur');
    K.lancer('un_volet');
    await dors(150);
    await K.ouvrir(port);
  });
  await partie('NAV-07', async () => {
    carte('Fiche de Marthe').querySelector('[data-c=ac_detacher]').click();
    await dors(900);
    egal([await invoke('essai_satellites'), cartes()], [1, ['Lettre de la tante']], 'NAV-07 sa propre fenêtre');
    vrai(
      refs().includes('Fiche de Marthe') && ref('Fiche de Marthe').getAttribute('aria-pressed') === 'true',
      'NAV-07 la pastille reste enfoncée'
    );
    await invoke('essai_satellites', { nom: window.__sortie + '/satellite.png' });
    await dors(300);
    await K.ouvrir(fic);
    await v0.focus();
    await dors(100);
    await touche('End', CT);
    await taper(' Morte en 1999.');
    const viv = [...K.vivants].find(v => v.cle.startsWith('acote:' + fic));
    vrai(
      viv?.vue && viv.vue.dom.ownerDocument !== document && /1999/.test(viv.vue.dom.textContent),
      'NAV-07 ce qui s’écrit ici s’y voit'
    );
    viv.vue.dispatch(viv.vue.state.tr.insertText(' Fin.', viv.vue.state.doc.content.size - 2));
    await dors(80);
    vrai(/Fin\./.test(v0.zone.textContent), 'NAV-07 et ce qui s’y écrit se voit ici');
    const w = viv.vue.dom.ownerDocument.defaultView;
    {
      const x = w.document.createElement('script');
      x.textContent = 'window.passe = 1';
      w.document.body.append(x);
      await dors(50);
      x.remove();
      w.location.href = 'https://exemple.invalid/';
      await dors(300);
      vrai(
        w.passe === undefined && w.location.href === 'about:blank' && viv.vue.dom.isConnected,
        'NAV-07 aucun script ajouté ne s’y exécute, aucune adresse ne s’y ouvre',
        [
          w.passe,
          w.location.href
        ].join()
      );
      vrai(w.document.documentElement.dataset.theme === document.documentElement.dataset.theme, 'NAV-07 même thème');
    }
    vrai(w.document.title === 'Fiche de Marthe', 'NAV-07 son nom en titre');
    await invoke('essai_croix');
    await dors(700);
    egal([
      await invoke('essai_satellites'),
      cartes()
    ], [0, ['Fiche de Marthe', 'Lettre de la tante']], 'NAV-07 fermée par sa croix, la carte revient');
    vrai(
      /1999/.test(carte('Fiche de Marthe').textContent) && carte('Fiche de Marthe').ownerDocument === document,
      'NAV-07 avec son texte'
    );
    K.choisir(fic);
    K.lancer('detacher');
    await dors(700);
    egal(await invoke('essai_satellites'), 1, 'NAV-07 par le menu');
    ref('Fiche de Marthe').click();
    await dors(400);
    egal([
      await invoke('essai_satellites'),
      cartes()
    ], [0, ['Lettre de la tante']], 'NAV-07 la pastille ferme aussi la fenêtre');
    K.lancer('detacher');
    await dors(700);
    await K.enregistrer();
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    await dors(400);
    egal(await invoke('essai_satellites'), 0, 'NAV-07 fermer le projet ferme ses fenêtres');
    $('.rec').click();
    await pret();
    await dors(400);
    egal(cartes(), ['Lettre de la tante', 'Fiche de Marthe'], 'NAV-07 le document reste gardé');
  });
  await partie('VUE-09', async () => {
    const grande = `${window.__racine}/essais/corpus/portrait.png`;
    K.lancer('i_fiche');
    await K.ouvrir(fic);
    await dors(150);
    vrai(
      !$('#cote .imagefiche img') && /image/i.test($('#cote [data-c=image]').textContent),
      'VUE-09 sans image : un bouton pour en choisir une'
    );
    await invoke('essai_dialogue', { reponse: grande });
    $('#cote [data-c=image]').click();
    await attendre(() => $('#cote .imagefiche img')?.naturalWidth);
    const x = $('#cote .imagefiche img');
    vrai(x.naturalWidth === 1200 && x.naturalHeight === 900, 'VUE-09 grande photo réduite à 1 200 points', [
      x?.naturalWidth,
      x?.naturalHeight
    ].join());
    const i1 = fiche(fic).image;
    vrai(i1.ext === 'jpg', 'VUE-09 photo opaque rangée en JPEG', i1.ext);
    await cliche('portrait');
    K.lancer('garder_cote');
    await dors(400);
    vrai(carte('Fiche de Marthe')?.querySelector('.synac img')?.naturalWidth === 1200, 'VUE-09 et montrée à côté');
    K.lancer('i_fiche');
    await dors(100);
    await K.annulerOp();
    await dors(200);
    vrai(!fiche(fic).image && !$('#cote .imagefiche img'), 'VUE-09 annulable');
    K.lancer('retablir');
    S.contexte = 'classeur';
    K.lancer('retablir');
    await attendre(() => fiche(fic).image);
    await dors(200);
    vrai($('#cote .imagefiche img')?.naturalWidth === 1200, 'VUE-09 rétablie');
    await invoke('essai_dialogue', { reponse: `${window.__racine}/essais/corpus/faux.png` });
    $('#cote [data-c=image]').click();
    await dors(250);
    vrai(
      fiche(fic).image.id === i1.id && /illisible/i.test(avisDit()),
      'VUE-09 un faux PNG est refusé, l’image reste',
      avisDit()
    );
    const dt = new DataTransfer();
    dt.items.add(new File([await image(80, 60)], 'cadre.png', { type: 'image/png' }));
    $('#cote .imagefiche').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    await attendre(() => fiche(fic).image?.id !== i1.id);
    vrai(
      fiche(fic).image.ext === 'png' && (await attendre(() => $('#cote .imagefiche img')?.naturalWidth === 80)),
      'VUE-09 une image glissée la remplace, telle quelle si elle est petite'
    );
    await K.enregistrer();
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    $('.rec').click();
    await pret();
    await dors(300);
    K.lancer('i_fiche');
    await dors(200);
    vrai(await attendre(() => $('#cote .imagefiche img')?.naturalWidth === 80), 'VUE-09 retrouvée à la réouverture');
    $('#cote [data-c=image_retirer]').click();
    await dors(200);
    vrai(!fiche(fic).image && !$('#cote .imagefiche img'), 'VUE-09 retirée');
  });
  await partie('VUE-09', async () => {
    const f = i => $(`#centre .fiche[data-id="${i}"]`),
      bas = i => f(i).querySelector('.compte').textContent,
      pan = () => $('.volet.actif [data-c=affichage]').click(),
      [gens, marthe, paul, lieu] = await planter(rac().recherche, [
        [
          'Personnages',
          {},
          [
            ['Marthe', { synopsis: 'Quarante ans, têtue.', icone: 'personnage' }],
            ['Le douanier', { autresNoms: 'Yann' }],
            ['Personne']
          ]
        ]
      ]);
    await invoke('essai_dialogue', { reponse: `${window.__racine}/essais/corpus/portrait.png` });
    K.choisir(marthe);
    K.lancer('image_choisir');
    await attendre(() => fiche(marthe).image);
    K.choisir(gens);
    await K.ouvrir(gens);
    await K.volets[0].regarder('liege');
    await attendre(() => f(marthe)?.querySelector('.photo img')?.naturalWidth);
    const p = f(marthe).querySelector('.photo').getBoundingClientRect(),
      ti = f(marthe).querySelector('.titre').getBoundingClientRect();
    vrai(p.right <= ti.left && p.width > 60, 'VUE-09 portrait à gauche du nom', [p.right, ti.left, p.width].join());
    vrai(!f(paul).matches('.imagee'), 'VUE-09 sans image, la fiche ne change pas');
    await attendre(() => /scène/.test(bas(marthe)));
    egal([bas(marthe), bas(lieu)], ['1 scène', 'Dans aucune scène'], 'VUE-09 nombre de scènes où paraît chacun');
    await K.modifier([port], () => ({}), 'x').catch(() => 0);
    await K.ouvrir(sauve);
    K.volets[0].focus();
    await touche('End', CT);
    await taper(' Yann et Marthe rament.');
    await K.enregistrer();
    K.choisir(gens);
    await K.ouvrir(gens);
    await attendre(() => bas(marthe) === '2 scènes');
    egal([bas(marthe), bas(paul)], ['2 scènes', '1 scène'], 'VUE-09 le compte suit le livre, autres noms compris');
    await cliche('personnages');
    pan();
    await dors(80);
    await cliche('affichage');
    $('.volet.actif [name=images]').click();
    await dors(100);
    vrai(
      !f(marthe).querySelector('.photo img') && !f(marthe).matches('.imagee'),
      'VUE-09 images masquées à la demande'
    );
    $('.volet.actif [name=images]').click();
    await touche('Escape');
    await dors(60);
    vrai(
      $('.volet.actif .panneau').hidden && document.activeElement.dataset.c === 'affichage',
      'VUE-09 Échap referme, le clavier revient au bouton'
    );
    const r = $('.volet.actif .panneau');
    pan();
    await dors(60);
    const q = r.getBoundingClientRect();
    vrai(q.left >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, 'VUE-09 le panneau tient dans la fenêtre');
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await dors(40);
    vrai(r.hidden, 'VUE-09 un clic ailleurs le ferme');
    await K.annulerOp();
    const m = fiche(marthe).image;
    K.choisir(marthe);
    K.lancer('dupliquer');
    await dors(300);
    const copie = fils(gens).find(i => i !== marthe && fiche(i).titre.startsWith('Marthe'));
    egal(fiche(copie)?.image, m, 'VUE-09 une copie garde l’image');
  });
  await fin();
})();
