// Essais 1b : liège, plan, inspecteur, instantanés groupés, réglages du projet, objectifs.
(async () => {
  const { K, A, S, invoke, $, $$, dors, vrai, egal, attendre, touche, taper, glisser, clic, para, planter, remplir, boite, fort, renoncer, fin, partie, pret, rac, fiche, rang, fils, CT, AL, MA } = outils();
  await pret();
  const ligne = i => $(`#arbre [data-id="${i}"]`),
    v = () => K.actif(),
    carte = i => $(`.surface [data-id="${i}"]`),
    lire = i => invoke('lire', { id: i }),
    brut = b => b.map(x => (x.content ?? []).map(y => y.text ?? '').join('')).join('\n'), onglet = async n => {
      K.lancer(n);
      await dors(150);
    };
  const mots = n => [para(Array.from({ length: n }, () => 'mot').join(' '))];

  await partie('VUE', async () => {
    const [d, a, b, c] = await planter(rac().manuscrit, [
      [
        'Vues',
        {},
        [
          ['Alpha', { contenu: [para('un')], synopsis: 'sa' }],
          ['Beta', { contenu: [para('deux')] }],
          ['Gamma', { contenu: [para('trois')] }]
        ]
      ]
    ]);
    K.lancer('deplier');
    K.choisir(d);
    await K.ouvrir(d);
    v().focus();
    v().ed.aller({ doc: b, pos: 1 });
    await touche('2', CT);
    await dors(250);
    egal([v().vue, S.ancre], ['liege', b], 'VUE-01 Ctrl+2 : liège, la scène du curseur est choisie');
    await touche('3', CT);
    await dors(250);
    egal([v().vue, S.ancre], ['plan', b], 'VUE-01 Ctrl+3 : plan, même sélection');
    await touche('1', CT);
    await dors(250);
    egal([v().vue, v().ed.courant()], ['texte', b], 'VUE-01 Ctrl+1 : texte, au même document');
    await touche('2', CT);
    await dors(200);
    vrai(!carte(b).classList.contains('pile'), 'VUE-16 fiche simple');
    const [e] = await planter(b, [['Enfant', {}]]);
    await dors(150);
    vrai(
      carte(b).classList.contains('pile') && carte(b).textContent.includes('1 sous-document'),
      'VUE-16 aspect de pile dès qu’un enfant arrive'
    );
    await K.annulerOp();
    await dors(150);
    vrai(!carte(b).classList.contains('pile') && !fiche(e), 'VUE-16 et le perd avec lui');

    await onglet('i_fiche');
    await clic($('.ico', carte(a)));
    await dors(200);
    egal($('#synopsis').value, 'sa', 'VUE-02 la fiche choisie est dans l’inspecteur');
    const sy = $('textarea', carte(a));
    sy.focus();
    await dors(50);
    await touche('End', CT);
    await taper(' vu');
    egal([
      $('#synopsis').value,
      fiche(a).synopsis
    ], ['sa vu', 'sa vu'], 'VUE-02 synopsis tapé sur la fiche, lu dans l’inspecteur');
    await touche('Escape');
    await touche('F2');
    await taper('Alfa');
    await touche('Return');
    await dors(150);
    vrai(
      ligne(a).textContent.includes('Alfa') && $('.nomdoc').textContent.includes('Alfa'),
      'VUE-02 titre tapé sur la fiche, partout le même'
    );
    const is = $('#synopsis');
    is.focus();
    await dors(40);
    remplir(is, 'depuis le côté');
    await dors(80);
    egal($('textarea', carte(a)).value, 'depuis le côté', 'INS-02 synopsis de l’inspecteur vers la fiche');
    await touche('3', CT);
    await dors(250);
    egal($('textarea', carte(a)).value, 'depuis le côté', 'INS-02 et vers le plan');
    await K.enregistrer();
    egal((await invoke('lire_plusieurs', { ids: [a] }))[0].synopsis, 'depuis le côté', 'INS-02 écrit dans le projet');
    await touche('2', CT);
    await dors(200);

    await glisser($('.ico', carte(c)), carte(a), .1, .5);
    await dors(200);
    egal(fils(d), [c, a, b], 'VUE-03 fiche déplacée : le classeur suit');
    egal($$('.liege .fiche').map(x => x.dataset.id), [c, a, b], 'VUE-03 le liège aussi');
    await touche('1', CT);
    await dors(250);
    egal(v().ed.ids, [d, c, a, b], 'VUE-03 le texte continu aussi');
    v().focus();
    await touche('2', CT);
    await dors(200);
    v().liege.el.focus();
    await touche('z', CT);
    await dors(250);
    egal(fils(d), [a, b, c], 'VUE-03 Ctrl+Z rend l’ordre');
    K.choisir(d);
    await K.ouvrir(d);
    v().liege.el.focus();
    await touche('Right');
    await touche('Right');
    await dors(60);
    await touche('Right', CT);
    await dors(200);
    const o = fils(d);
    vrai(o.join() !== [a, b, c].join(), 'VUE-03 déplacée au clavier', o);
    await K.annulerOp();
    await dors(100);

    const r = $('input[name=taille_fiches]');
    remplir(r, '300');
    const nu = $('input[name=numeros]');
    nu.checked = true;
    nu.dispatchEvent(new Event('change'));
    await dors(80);
    egal($$('.fiche .num').map(x => x.textContent), ['1', '2', '3'], 'VUE-04 numéros');
    const pr = $('select[name=par_rangee]');
    pr.value = '3';
    pr.dispatchEvent(new Event('change'));
    await dors(100);
    const y = $$('.liege .fiche').map(x => Math.round(x.getBoundingClientRect().top));
    vrai(new Set(y).size === 1, 'VUE-04 trois par rangée', y);
    K.lancer('diviser_cote');
    await attendre(() => K.volets[1]?.sel.length);
    await K.volets[1].regarder('liege');
    await dors(200);
    egal([K.prefs.volets[0], K.prefs.volets[1]].map(p => [p.taille, p.colonnes, p.numeros]), [
      [300, 3, true], [240, 0, false]
    ], 'VUE-04 réglages propres à chaque volet');
    K.lancer('un_volet');
    await dors(150);

    await v().regarder('plan');
    await dors(150);
    $('.titre', carte(b)).focus();
    await dors(40);
    await touche('a', CT);
    await taper('Bis');
    await touche('Return');
    await dors(150);
    egal([fiche(b).titre, document.activeElement === v().plan.el], ['Bis', true], 'VUE-10 titre modifié sur place');
    remplir($('textarea', carte(b)), 'vu du plan');
    egal(fiche(b).synopsis, 'vu du plan', 'VUE-10 synopsis modifié sur place');
    {
      const sl = $('textarea', carte(b)), haut = () => sl.parentElement.getBoundingClientRect().height, ligne = haut();
      egal([sl.scrollWidth <= sl.clientWidth, sl.offsetWidth - sl.clientWidth, sl.offsetHeight - sl.clientHeight],
        [true, 0, 0], 'VUE-10 aucune barre dans le synopsis');
      // Sous Wayland, la fenêtre d'essai n'est pas au premier plan : le moteur ne dit pas que le champ prend ou perd le clavier.
      const foyer = quoi => {
        sl[quoi === 'focusin' ? 'focus' : 'blur']();
        if (!document.hasFocus()) sl.dispatchEvent(new FocusEvent(quoi, { bubbles: true }));
        return dors(60);
      };
      remplir(sl, 'Une phrase assez longue pour passer à la ligne. '.repeat(40));
      await foyer('focusout');
      const borne = haut();
      await foyer('focusin');
      vrai(borne > ligne * 3 && borne < ligne * 4.5 && haut() > borne * 1.5 && haut() >= sl.scrollHeight - 1,
        'VUE-10 un long synopsis tient en quatre lignes, et se déplie quand on y écrit', [ligne, borne, haut()]);
      const plein = haut();
      sl.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      egal(haut(), plein, 'VUE-10 il reste déplié si l’on passe à une autre fenêtre');
      remplir(sl, 'vu du plan');
      await dors(60);
      egal(haut(), ligne, 'VUE-10 un synopsis court tient sur une ligne');
    }
    await glisser($('.ico', carte(c)), carte(a), .5, .05);
    await dors(200);
    egal(fils(d), [c, a, b], 'VUE-10 ligne glissée : le manuscrit suit');
    await clic($('.ico', carte(a)));
    v().plan.el.focus();
    await touche('Right', CT);
    await dors(250);
    egal([
      rang(a).parent,
      $$('.rang[data-id]').map(x => x.getAttribute('aria-level'))
    ], [c, ['1', '2', '1']], 'VUE-10 ligne imbriquée au clavier');
    await K.annulerOp();
    await K.annulerOp();
    await dors(100);
    egal(fils(d), [a, b, c], 'VUE-10 annulé');

    $('.volet.actif [data-c=affichage]').click();
    await dors(60);
    $('.volet.actif [data-c=colonnes]').click();
    await boite();
    const it = n => $(`dialog [data-col=${n}]`);
    $('input', it('signes')).click();
    $('input', it('etiquette')).click();
    $$('button', it('mots'))[0].click();
    await fort();
    await dors(150);
    egal([
      K.prefs.colonnes,
      $$('.rang.tete [data-col]').map(x => x.dataset.col)
    ], [
      ['mots', 'statut', 'progression', 'signes'],
      ['mots', 'statut', 'progression', 'signes']
    ], 'VUE-11 colonnes ajoutées, retirées, ordonnées');
    egal($(`[data-id="${a}"] [data-col=mots]`).textContent, '1', 'VUE-11 valeurs affichées');
    await dors(500);
    egal((await invoke('lire_preferences')).colonnes, K.prefs.colonnes, 'VUE-11 conservées');
  });

  await partie('VUE-15', async () => {
    const [p, , x, , y] = await planter(rac().manuscrit, [
      ['Personnages', {}, [['Marthe', {}]]],
      ['Chapitre un', {}, [['S1', { contenu: [para('a')] }]]],
      ['Chapitre deux', {}, [['S2', { contenu: [para('b')] }]]]
    ]);
    const va = async i => { await K.ouvrir(i); await dors(120); return v().vue; };
    await va(x);
    await v().regarder('texte');
    await va(p);
    await v().regarder('liege');
    await dors(100);
    egal(await va(x), 'texte', 'VUE-15 un chapitre lu en texte rouvre en texte');
    egal(await va(p), 'liege', 'VUE-15 les personnages rouvrent en fiches');
    await va(x);
    await v().regarder('texte');
    egal(await va(y), 'texte', 'VUE-15 un dossier jamais réglé suit la vue en cours');
    await v().regarder('plan');
    egal([await va(p), await va(y), await va(x)], ['liege', 'plan', 'texte'], 'VUE-15 chacun la sienne');
    await v().naviguer(-1);
    await dors(120);
    egal([v().sel[0], v().vue], [y, 'plan'], 'VUE-15 le retour rend la vue d’alors');
    await dors(500);
    const g = (await invoke('lire_preferences')).projets[S.P.chemin].vues;
    egal([g[p], g[y], g[x]], ['liege', 'plan', 'texte'], 'VUE-15 retenu d’une séance à l’autre');
    await va(p);
    K.lancer('deux_volets');
    await dors(300);
    const [un, deux] = K.volets;
    await deux.ouvrir([p]);
    await deux.regarder('texte');
    await dors(150);
    egal([un.vue, deux.vue], ['liege', 'texte'], 'VUE-15 le même dossier en fiches et en texte, côte à côte');
    await K.modifier([p], () => ({ titre: 'Personnes' }));
    await planter(p, [['Paul', {}]]);
    await dors(200);
    egal([un.vue, deux.vue], ['liege', 'texte'], 'VUE-15 un ajout n’y change rien');
    K.lancer('un_volet');
    await dors(200);
    await K.ouvrir(rac().manuscrit);
    await v().regarder('texte');
  });

  await partie('INS', async () => {
    const [d, a, b, c] = await planter(rac().manuscrit, [
      [
        'Insp',
        {},
        [
          ['Un', { contenu: mots(5), synopsis: 'syn un' }],
          ['Deux', { contenu: mots(7), synopsis: 'syn deux' }],
          ['Trois', {}]
        ]
      ]
    ]);
    K.lancer('deplier');
    await K.ouvrir(a);
    await v().regarder('texte');
    v().focus();
    const noms = [];
    for (const [k, o] of [['1', 'fiche'], ['2', 'notes'], ['3', 'instantanes']]) {
      v().focus();
      await touche(k, AL);
      await dors(180);
      noms.push(K.prefs.onglet === o && $(`.onglets [data-onglet=${o}]`).getAttribute('aria-selected') === 'true');
      if (k !== '3') noms.push($('#cote').contains(document.activeElement));
    }
    egal(noms.filter(x => !x), [], 'INS-12 chaque onglet a son raccourci et prend le clavier', noms);
    v().focus();
    await touche('1', AL);
    await dors(120);
    await touche('Escape');
    await dors(60);
    vrai(v().ed.vue.hasFocus(), 'INS-12 Échap rend la main au texte');
    await touche('i', CT | MA);
    await dors(80);
    vrai($('#cote').hidden && v().ed.vue.hasFocus(), 'INS-01 fermé au clavier');
    await touche('i', CT | MA);
    await dors(150);
    vrai(!$('#cote').hidden && v().ed.vue.hasFocus(), 'INS-01 rouvert sans prendre le curseur');
    egal($('#synopsis').value, 'syn un', 'INS-01 document courant');
    K.lancer('diviser_cote');
    await attendre(() => K.volets[1]?.sel.length);
    K.volets[1].focus();
    await K.ouvrir(b);
    await dors(200);
    egal($('#synopsis').value, 'syn deux', 'INS-01 suit le volet actif');
    K.volets[0].focus();
    await dors(200);
    egal($('#synopsis').value, 'syn un', 'INS-01 et revient avec lui');
    K.lancer('un_volet');
    await dors(150);

    const zn = $('.znotes .ProseMirror'), w = fiche(a).mots;
    zn.focus();
    await dors(60);
    await taper('idee secrete');
    await K.enregistrer();
    await dors(80);
    const [x] = await invoke('lire_plusieurs', { ids: [a] });
    egal([
      brut(x.notes),
      brut(x.contenu).includes('idee'),
      fiche(a).mots
    ], ['idee secrete', false, w], 'INS-03 notes écrites à part, hors du texte et du compte');
    await K.ouvrir(b);
    await dors(200);
    egal(zn.textContent, '', 'INS-03 chaque document a les siennes');
    await K.ouvrir(a);
    await dors(200);
    egal($('.znotes .ProseMirror').textContent, 'idee secrete', 'INS-03 retrouvées');

    const regler = async (o, f) => {
      K.lancer('reglages_projet');
      await boite();
      $(`dialog [data-onglet=${o}]`).click();
      await f();
      await fort();
      await dors(250);
    }, ajoute = async n => {
      $('dialog .ajouter').click();
      const i = $$('dialog .item').at(-1).querySelector('input[type=text]');
      remplir(i, n);
    };
    await regler('etiquettes', async () => { await ajoute('Rouge'); await ajoute('Bleu'); });
    await regler('statuts', () => ajoute('Relu'));
    const E = () => S.P.manifeste.reglages.etiquettes, [r, bl] = E().slice(-2);
    egal([r.nom, bl.nom], ['Rouge', 'Bleu'], 'INS-05 listes modifiables');
    await onglet('i_fiche');
    $('#cote [data-champ=etiquette]').click();
    await dors(60);
    $$('.menu button').find(q => q.textContent.includes('Rouge')).click();
    await dors(200);
    egal(fiche(a).etiquette, r.id, 'INS-05 étiquette posée');
    vrai($('.puce', ligne(a)), 'INS-05 couleur visible dans le classeur');
    await K.modifier([b], () => ({ etiquette: r.id }), 'etiquette');
    const retirer = async nom => {
      const i = $$('dialog .item').find(q => q.querySelector('input[type=text]').value === nom);
      i.querySelector('.oter').click();
      await dors(100);
    };
    await regler('etiquettes', async () => {
      await retirer('Rouge');
      vrai(
        $$('dialog').length === 2 && $$('dialog')[1].textContent.includes('2 documents'),
        'INS-05 valeur utilisée : le remplacement est proposé'
      );
      const s = $('select[name=remplacant]');
      s.value = bl.id;
      $$('dialog')[1].querySelector('.fort').click();
      await dors(100);
    });
    egal([
      fiche(a).etiquette,
      fiche(b).etiquette,
      E().some(q => q.id === r.id)
    ], [bl.id, bl.id, false], 'INS-05 remplacée dans les documents');

    K.choisir(a);
    K.choisir(b, 'bascule');
    await dors(100);
    await K.ouvrir([a, b]);
    await dors(100);
    $('#arbre').focus();
    await onglet('i_fiche');
    vrai($('.motcle').hidden, 'INS-06 le champ attend qu’on le demande');
    $('.plusmc').click();
    const mc = $('.motcle');
    vrai(document.activeElement === mc, 'INS-06 « + » y place le clavier');
    remplir(mc, 'mer');
    await touche('Return');
    await dors(400);
    const M = () => S.P.manifeste.reglages.motsCles, id = M().at(-1)?.id;
    egal([fiche(a).motsCles, fiche(b).motsCles], [[id], [id]], 'INS-06 mot-clé créé et posé sur la sélection');
    await K.ouvrir(a);
    await dors(200);
    await regler('motsCles', async () => {
      remplir($$('dialog .item').at(-1).querySelector('input[type=text]'), 'océan');
      await ajoute('vague');
      const s = $$('dialog .item').at(-1).querySelector('select');
      s.value = id;
      s.dispatchEvent(new Event('change'));
    });
    egal([
      $('.etiq')?.textContent.replace('×', ''),
      M().find(q => q.nom === 'vague')?.parent,
      (await invoke('chercher', { q: 'océan', options: { portees: ['motsCles'] } })).map(q => q.id).sort()
    ], ['océan', id, [a, b].sort()], 'INS-06 renommé : tous les documents suivent, la recherche aussi');
    K.lancer('reglages_projet');
    await boite();
    $('dialog [data-onglet=motsCles]').click();
    $('dialog .item button[title]').click();
    await dors(400);
    egal($$('.res').map(q => q.dataset.id).sort(), [a, b].sort(), 'INS-06 documents d’un mot-clé retrouvés');
    remplir(K.qProjet, '');
    await dors(80);

    await onglet('i_fiche');
    const t = $('#cote dl').textContent;
    vrai(/Créé/.test(t) && /Modifié/.test(t) && /202\d/.test(t), 'INS-07 dates');
    $('#cote [data-champ=typeSection]').click();
    await dors(60);
    const mt = $$('.menu button');
    vrai(mt.length > 1, 'INS-07 types de section');
    mt.at(-2).click();
    await dors(200);
    vrai(!!fiche(a).typeSection, 'INS-07 type posé');
    vrai(
      /dans le livre/.test($('#cote [data-champ=compil]').textContent),
      'INS-07 la ligne repliée dit le type et l’inclusion'
    );
    const inc = $('#cote input[name=inclure]');
    inc.click();
    await dors(200);
    egal([
      fiche(a).inclureCompilation,
      $('#cote input[name=inclure]').checked
    ], [false, false], 'INS-07 exclu de la compilation, interrupteur d’accord');
    await K.annulerOp();
    await dors(100);
    await regler('projet', () => {
      remplir($('dialog input[name=titre]'), 'Mon roman');
      remplir($('dialog input[name=auteur]'), 'Moi');
    });
    egal([S.P.manifeste.titre, S.P.manifeste.auteur], ['Mon roman', 'Moi'], 'PRJ-18 titre et auteur du projet');
    void c;
    void d;
  });

  await partie('SNP', async () => {
    const l = Array.from({ length: 50 }, (_, i) => [`S${i}`, { contenu: mots(3) }]),
      [d, ...s] = await planter(rac().manuscrit, [['Cinquante', {}, l]]);
    K.choisir(d);
    await K.ouvrir(d);
    $('#arbre').focus();
    K.lancer('prendre_selection');
    await boite();
    vrai($('dialog').textContent.includes('51 documents'), 'SNP-05 nombre annoncé');
    remplir($('dialog input'), 'Version 1');
    await fort();
    await dors(900);
    const i = await Promise.all(s.map(q => invoke('instantanes', { id: q })));
    vrai(
      i.length === 50 && i.every(q => q.length === 1 && q[0].titre === 'Version 1'),
      'SNP-05 même titre sur 50 documents',
      i.filter(q => q.length !== 1).length
    );
    await K.ouvrir(s[0]);
    await v().regarder('texte');
    v().focus();
    await taper('a');
    await touche('s', CT);
    await dors(300);
    egal((await invoke('instantanes', { id: s[0] })).length, 1, 'SNP-07 par défaut, Ctrl+S n’en prend pas');
    K.prefs.instSauve = true;
    await taper('b');
    await touche('s', CT);
    await dors(400);
    const j = await invoke('instantanes', { id: s[0] });
    egal([
      j.length,
      (await invoke('instantanes', { id: s[1] })).length
    ], [2, 1], 'SNP-07 réglage actif : seulement les textes modifiés');
    await touche('s', CT);
    await dors(300);
    egal((await invoke('instantanes', { id: s[0] })).length, 2, 'SNP-07 rien de neuf, rien de pris');
    K.prefs.instSauve = false;
  });

  await partie('OBJ', async () => {
    const m = A.descendants(A.trouver(S.arbre, rac().manuscrit));
    await K.modifier(m, () => ({ inclureCompilation: false }));
    const [a, b] = await planter(rac().manuscrit, [['But', { contenu: mots(300) }], ['Reste', { contenu: mots(100) }]]);
    await K.enregistrer();
    await K.ouvrir(b);
    v().focus();
    const dans = n => {
      const x = new Date(Date.now() + n * 864e5);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    };
    const s0 = K.seance();
    K.lancer('objectifs');
    await boite();
    remplir($('dialog input[name=mots]'), '1 000');
    remplir($('dialog input[name=echeance]'), dans(3));
    const e = $('dialog [role=status]').textContent, q1 = Math.ceil((1000 - 400 + s0) / 4);
    vrai(e.includes('400') && e.includes(`${q1} par jour`) && e.includes('4 jours'), 'OBJ-01 quota calculé', e);
    remplir($('dialog input[name=echeance]'), dans(1));
    vrai(
      $('dialog [role=status]').textContent.includes(`${Math.ceil((600 + s0) / 2)} par jour`),
      'OBJ-01 recalculé avec l’échéance',
      $('dialog [role=status]').textContent
    );
    await fort();
    await dors(200);
    vrai($('#seance').textContent.includes('/'), 'OBJ-01 quota au pied', $('#seance').textContent);
    v().ed.aller({ doc: b, pos: 1 });
    await taper('aa bb cc ');
    await dors(80);
    egal(K.seance(), s0 + 3, 'OBJ-02 mots de la séance comptés');
    for (let i = 0; i < 3; i++) await touche('BackSpace');
    await dors(60);
    egal(K.seance(), s0 + 2, 'OBJ-02 suppression comptée');
    K.lancer('objectifs');
    await boite();
    const sup = $('dialog input[name=suppressions]');
    sup.click();
    remplir($('dialog input[name=session]'), '50');
    await fort();
    await dors(200);
    for (let i = 0; i < 3; i++) await touche('BackSpace');
    await dors(60);
    egal(K.seance(), s0 + 2, 'OBJ-02 suppression ignorée selon le réglage');
    vrai(
      /\/ 50/.test($('#seance').textContent.replace(/\u202f/g, ' ')),
      'OBJ-02 but de séance au pied',
      $('#seance').textContent
    );
    await K.ouvrir(a);
    await dors(100);
    await onglet('i_fiche');
    $('#cote [data-champ=objectif]').click();
    await boite();
    remplir($('dialog input[name=min]'), '200');
    remplir($('dialog input[name=max]'), '250');
    await fort();
    await dors(200);
    vrai(
      $('#objectif').textContent.includes('200–250') && $('#objectif').className === 'mal',
      'OBJ-03 fourchette dépassée, visible au pied',
      $('#objectif').textContent
    );
    K.prefs.colonnes = ['objectif', 'progression'];
    K.choisir(a);
    await K.ouvrir(rac().manuscrit);
    await v().regarder('plan');
    await dors(200);
    vrai(
      $(`[data-id="${a}"] [data-col=objectif]`).textContent === '200–250' && $(`[data-id="${a}"] .jauge.trop`),
      'OBJ-03 visible dans le plan'
    );
    await v().regarder('texte');
    K.choisir(a);
    $('#arbre').focus();
    K.lancer('statistiques');
    await boite();
    const n = k => $$(`tr[data-k=${k}] td`).map(x => x.textContent.replace(/\D/g, ''));
    const sg = Number(n('c_signes')[1]);
    egal([
      n('c_mots')[2],
      n('stat_docs').slice(1),
      n('stat_feuillets')[1]
    ], [
      '300',
      ['2', '1'],
      String(Math.ceil(sg / 150)).padStart(2, '0').replace(/0$/, '')
    ], 'OBJ-04 mots, documents, feuillets de 1 500 signes');
    vrai(
      Number(n('c_mots')[1]) >= 400 && Number(n('c_mots')[1]) < 410,
      'OBJ-04 seulement les documents à compiler',
      n('c_mots')
    );
    await fort();
    void renoncer;
  });
  await fin();
})();
