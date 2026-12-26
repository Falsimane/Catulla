// Ce que la nouvelle interface ajoute : rechercher ou agir, barre flottante, bandeau, volets que l'on ferme, comptes du classeur, mode focus.
(async () => {
  const { K, A, S, planter, rac, para, cliche, dors, touche, taper, fin, partie, pret, invoke, boite, remplir, vrai, egal, attendre, clic, $, $$, fils, fiche, CT, MA } = outils();
  await pret();
  const ed = () => K.actif().ed,
    sel = () => ed().vue.state.selection,
    choix = () => $$('.palette .choixp').map(x => x.dataset.choix),
    vise = () => $('.palette .choixp.choisi')?.dataset.choix, saisir = async s => {
      remplir($('.palette input'), s);
      await attendre(() => !$('.palette') || [
        ...$$('.palette h3')
      ].some(h => h.textContent === 'Dans les textes'), 900);
    }, ferme = async () => {
      await touche('Escape');
      await dors(80);
    }, ligne = i => $(`#arbre [data-id="${i}"]`), compte = i => $('.n', ligne(i))?.textContent ?? '';
  let part, a, b, c, d;
  await partie('préparation', async () => {
    [
      part, a, b, c
    ] = await planter(rac().manuscrit, [
      [
        'Première partie',
        {},
        [
          ['Le port', { contenu: [para('Marthe descendit au port avec la clé du notaire.')], synopsis: 'Arrivée.' }],
          ['Écluse', { contenu: [para('Un deux trois.'), para('Quatre cinq.')] }],
          ['Le hangar', { contenu: [para('La porte céda au second essai.')], inclureCompilation: false }]
        ]
      ]
    ]);
    [d] = await planter(rac().corbeille, [['Le port jeté', { contenu: [para('port port')] }]]);
    K.lancer('deplier');
    await K.ouvrir(a);
    await dors(200);
  });
  await partie('rechercher ou agir', async () => {
    K.actif().focus();
    await touche('p', CT);
    vrai(
      await attendre(() => $('dialog.palette')) && document.activeElement === $('.palette input'),
      'INT-01 ouverte au clavier, prête à la saisie'
    );
    vrai(
      choix().some(x => x === 'acompiler') && vise() === choix()[0],
      'INT-01 documents récents et actions avant toute saisie',
      choix()
    );
    await saisir('port');
    let l = choix();
    vrai(l[0] === 'd' + a && l.includes('t' + a), 'INT-01 documents d’abord, puis passages', l);
    vrai(!l.includes('d' + d) && !l.includes('t' + d), 'INT-01 la corbeille reste à l’écart');
    vrai(l.includes('aimporter') && l.includes('tout'), 'INT-01 actions et suite des résultats', l);
    vrai($$('.palette mark').some(m => m.textContent === 'port'), 'INT-01 lettres trouvées marquées');
    await cliche('i-agir');
    await touche('Down');
    egal(vise(), l[1], 'INT-01 flèche bas');
    await touche('Up');
    await touche('Up');
    egal(vise(), l.at(-1), 'INT-01 la liste tourne');
    await ferme();
    vrai(!$('dialog') && ed().vue.hasFocus(), 'INT-01 Échap rend la main au texte');
    await touche('p', CT);
    await boite();
    await saisir('ecl');
    await touche('Return');
    await dors(250);
    egal(K.actif().courant(), b, 'INT-01 document ouvert, accents ignorés');
    vrai(ed().vue.hasFocus() && S.choix.has(b), 'INT-01 prêt à écrire, montré dans le classeur');
    await touche('p', CT);
    await boite();
    await saisir('notaire');
    egal(vise(), 't' + a, 'INT-01 mot du texte seul : le passage est proposé');
    await touche('Return');
    await dors(350);
    egal([
      K.actif().courant(),
      ed().vue.state.doc.textBetween(sel().from, sel().to)
    ], [a, 'notaire'], 'INT-01 ouvert sur le passage');
    K.lancer('trouver');
    await touche('Escape');
    await touche('p', CT);
    await boite();
    await saisir('ecluse');
    await touche('Return', CT);
    await attendre(() => K.volets[1]?.ed.ids[0] === b);
    await dors(150);
    egal([
      K.prefs.division,
      K.volets[0].courant(),
      K.volets[1].courant()
    ], ['cote', a, b], 'INT-01 Ctrl+Entrée : dans l’autre volet');
    await touche('p', CT);
    await boite();
    await saisir('statist');
    await touche('Return');
    vrai(await attendre(() => $('dialog .stats')), 'INT-01 action lancée');
    await touche('Escape');
    await dors(80);
    await touche('p', CT);
    await boite();
    await saisir('port');
    $('[data-choix=tout]').click();
    await dors(300);
    vrai(
      !$('.q').hidden && K.qProjet.value === 'port' && $$('.res').length > 1,
      'INT-01 tous les résultats dans le classeur'
    );
    await touche('Escape');
    await dors(120);
    vrai($('.q').hidden && !$('#arbre').hidden, 'INT-01 Échap referme la recherche');
    await touche('p', CT);
    await boite();
    await saisir('zzqx');
    vrai(!choix().length && $('.palette .note'), 'INT-01 rien trouvé : dit');
    await touche('Return');
    vrai($('dialog'), 'INT-01 Entrée sans choix ne ferme rien');
    await ferme();
  });
  await partie('fermer un volet', async () => {
    const [v0, v1] = K.volets;
    vrai(K.prefs.division === 'cote', 'INT-02 deux volets ouverts');
    v1.focus();
    $('.entete button[aria-label="Fermer ce volet"]', v0.el).click();
    await dors(350);
    egal([
      K.prefs.division,
      K.actif() === K.volets[0],
      K.volets[0].courant(),
      $$('.volet').length
    ], ['non', true, b, 1], 'INT-02 fermer le premier garde le second');
    vrai(ed().vue.hasFocus(), 'INT-02 prêt à écrire');
    $('.entete button[aria-label="Deux volets"]', K.volets[0].el).click();
    await dors(300);
    egal([K.prefs.division, $$('.volet').length], ['cote', 2], 'INT-02 diviser depuis l’en-tête');
    await K.volets[1].ouvrir([c]);
    $('.entete button[aria-label="Fermer ce volet"]', K.volets[1].el).click();
    await dors(250);
    egal([K.prefs.division, K.actif().courant()], ['non', b], 'INT-02 fermer le second garde le premier');
  });
  await partie('barre flottante', async () => {
    const f = $('#flottante'), vue = () => !f.hidden && f.style.visibility !== 'hidden';
    await K.ouvrir(b);
    K.actif().focus();
    await touche('End', CT);
    for (let i = 0; i < 6; i++) await touche('Left', MA);
    vrai(await attendre(vue, 1500), 'INT-03 paraît sur une sélection');
    const r = f.getBoundingClientRect(), z = ed().zone.getBoundingClientRect(), y = ed().vue.coordsAtPos(sel().from);
    vrai(
      r.left >= 0 && r.right <= innerWidth && r.top >= z.top && (r.bottom <= y.top || r.top >= y.bottom),
      'INT-03 dans le volet, sans couvrir les mots',
      [
        r.top,
        r.bottom,
        y.top,
        y.bottom
      ]
    );
    await cliche('i-barre');
    const avant = [sel().from, sel().to], g = $('[data-c=gras]', f);
    g.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    g.click();
    await dors(80);
    vrai(
      JSON.stringify(ed().contenu(b)).includes('"gras"') && ed().vue.hasFocus(),
      'INT-03 gras posé, le texte garde le clavier'
    );
    egal([sel().from, sel().to], avant, 'INT-03 sélection conservée');
    await touche('Escape');
    await dors(60);
    vrai(!vue() && !sel().empty, 'INT-03 Échap la renvoie');
    await dors(400);
    vrai(!vue(), 'INT-03 et elle ne revient pas seule');
    await touche('Left', MA);
    vrai(await attendre(vue, 1500), 'INT-03 nouvelle sélection : elle revient');
    await touche('End');
    await dors(60);
    vrai(!vue(), 'INT-03 partie avec la sélection');
    await touche('a', CT);
    await attendre(vue, 1500);
    await touche('z', CT);
    await touche('End', CT);
    await taper('x');
    await dors(300);
    vrai(!vue(), 'INT-03 absente pendant la frappe');
    await touche('BackSpace');
    await touche('a', CT);
    await attendre(vue, 1500);
    await touche('p', CT);
    await boite();
    vrai(!vue(), 'INT-03 jamais sur une boîte');
    await ferme();
    await touche('End', CT);
    await K.actif().regarder('liege');
    await dors(300);
    vrai(!vue(), 'INT-03 dans le texte seulement');
    await K.actif().regarder('texte');
  });
  await partie('comptes du classeur', async () => {
    egal([
      compte(a),
      compte(b),
      compte(c),
      compte(part)
    ], ['9', '5', '6', '14'], 'INT-04 mots de chaque document, total sans les exclus');
    await K.ouvrir(b);
    K.actif().focus();
    await touche('End', CT);
    await taper(' six sept');
    const el = ligne(b);
    await K.enregistrer();
    await dors(200);
    egal([compte(b), compte(part), compte(rac().manuscrit)], ['7', '16', '16'], 'INT-04 à jour après l’enregistrement');
    vrai(ligne(b) === el, 'INT-04 sans redessiner le classeur');
  });
  await partie('titres du texte continu', async () => {
    await K.modifier([a], () => ({ statut: 'st-2' }));
    K.lancer('regler');
    const S1 = await invoke('regler', { reglages: { etiquettes: [{ id: 'e1', nom: 'Marthe', couleur: '#a8442f' }] } });
    S.P.manifeste = S1;
    await K.modifier([a], () => ({ etiquette: 'e1' }));
    K.prefs.inspecteurVisible && K.lancer('inspecteur');
    await K.ouvrir(part);
    await dors(300);
    const t = $(`section[data-id="${a}"] header`);
    egal([
      $('input', t).value,
      $('.puce', t)?.style.backgroundColor,
      !!$('small', t)?.textContent
    ], ['Le port', 'rgb(168, 68, 47)', true], 'INT-05 titre, étiquette et statut près du texte');
    const p = $(`section[data-id="${a}"] p`).getBoundingClientRect(), h = t.getBoundingClientRect();
    vrai(h.right <= p.left && Math.abs(h.top - p.top) < 14, 'INT-05 dans la marge quand la place le permet', [
      h.right,
      p.left,
      h.top,
      p.top
    ]);
    remplir($('input', t), 'Le vieux port', 'change');
    await dors(200);
    egal([
      fiche(a).titre,
      $('.t', ligne(a)).textContent
    ], ['Le vieux port', 'Le vieux port'], 'INT-05 renommé depuis la marge');
    await K.annulerOp();
    K.lancer('inspecteur');
    await dors(300);
    const h2 = $(`section[data-id="${a}"] header`).getBoundingClientRect(),
      p2 = $(`section[data-id="${a}"] p`).getBoundingClientRect();
    vrai(h2.bottom <= p2.top + 2 && h2.left >= p2.left - 4, 'INT-05 au-dessus du texte si le volet est étroit', [
      h2.bottom,
      p2.top
    ]);
    K.lancer('inspecteur');
    await dors(150);
  });
  await partie('espaces insécables', async () => {
    // WebKit coupe aux insécables d'une zone modifiable : un guillemet finissait seul en bout de ligne.
    const [i] = await planter(rac().manuscrit, [['Insécables', {
      contenu: [
        para('elle disait toujours, sans y penser, «\u00a0bonjour\u00a0» puis «\u00a0pourquoi\u202f?\u00a0» en passant')
      ]
    }]]);
    await K.ouvrir(i);
    await dors(300);
    const p = [...document.querySelectorAll('.ProseMirror p')].find(x => x.textContent.includes('pourquoi')),
      n = p.firstChild, zone = p.closest('.ProseMirror'), r = document.createRange(), mal = [], y = k => {
        r.setStart(n, k);
        r.setEnd(n, k + 1);
        return [...r.getClientRects()].at(-1).top;
      }, w0 = zone.style.width;
    for (let l = 240; l < 760; l += 8) {
      zone.style.width = l + 'px';
      for (const m of n.data.matchAll(/[\u00a0\u202f]/g))
        if (Math.abs(y(m.index - 1) - y(m.index + 1)) > 8) mal.push(l);
    }
    zone.style.width = w0;
    egal(mal, [], 'TYP une espace insécable ne se coupe jamais à l’écran');
  });
  await partie('mode focus', async () => {
    await K.ouvrir(b);
    K.actif().focus();
    await touche('Home', CT);
    K.lancer('focus');
    await dors(500);
    const ici = () => $$('.surface p.ici, .ProseMirror p.ici').map(x => x.textContent);
    egal(ici(), ['Un deux trois.'], 'INT-06 paragraphe en cours distingué');
    await touche('Down');
    await dors(60);
    vrai(ici().length === 1 && ici()[0].startsWith('Quatre'), 'INT-06 suit le curseur', ici());
    const pale = getComputedStyle($('.ProseMirror section p:not(.ici)')).color;
    vrai(pale !== getComputedStyle($('p.ici')).color, 'INT-06 le reste est pâli');
    vrai(
      $('#sobre').offsetParent !== null
      && $('#sobre').textContent.includes('Écluse')
      && $('#pied').offsetParent === null,
      'INT-06 pied discret'
    );
    K.lancer('focus');
    await dors(400);
    egal(ici(), [], 'INT-06 rien de pâli hors du mode focus');
  });
  await partie('bandeau', async () => {
    egal($$('#bandeau .fenetre button').map(x => x.getAttribute('aria-label')), [
      'Réduire la fenêtre', 'Agrandir la fenêtre', 'Fermer la fenêtre'
    ], 'INT-07 boutons de la fenêtre');
    vrai(
      $$('#app button,#app input,#app select').filter(x => x.checkVisibility()).every(x => (x.textContent.trim()
        || x.getAttribute('aria-label')
        || x.title)),
      'PRF-10 chaque bouton a un nom',
      $$('#app button').filter(x => x.checkVisibility()
        && !(x.textContent.trim() || x.getAttribute('aria-label') || x.title)).map(x => x.outerHTML.slice(
          0,
          80
        ))
    );
    $('#projet').click();
    await dors(60);
    vrai($$('.menu button').some(x => x.textContent.startsWith('Réglages du projet')), 'INT-07 menu du projet');
    await touche('Escape');
    const m = $('#bandeau button[aria-label^=Menu]');
    await dors(300);
    m.click();
    await dors(60);
    vrai($('.menu') && m.getAttribute('aria-expanded') === 'true', 'INT-07 menu ouvert à la souris');
    m.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    m.click();
    await dors(60);
    vrai(!$('.menu') && m.getAttribute('aria-expanded') === 'false', 'INT-07 un second clic le ferme');
    const appui = b => { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); };
    appui(m);
    await dors(60);
    appui($('#projet'));
    await dors(60);
    vrai(
      $$('.menu button').some(x => x.textContent.startsWith('Réglages du projet'))
      && m.getAttribute('aria-expanded') === 'false',
      'INT-07 d’un menu à l’autre en un seul clic'
    );
    appui($('#projet'));
    await dors(60);
    vrai(!$('.menu'), 'INT-07 le nom du projet ferme aussi son menu');
    appui($('#projet'));
    await dors(60);
    vrai($('.menu'), 'INT-07 et le rouvre aussitôt');
    await touche('Escape');
    await K.ouvrir(a);
    await K.ouvrir(part);
    await dors(100);
    await K.ouvrir(a);
    const ch = $('.volet .chemin [data-chemin]:not(:last-child)', document) ?? $(`[data-chemin="${part}"]`);
    egal(ch?.dataset.chemin, part, 'INT-08 le chemin nomme le dossier');
    ch.click();
    await dors(250);
    egal(K.actif().sel, [part], 'INT-08 et y mène');
    await K.enregistrer();
    vrai($('#etat').textContent === 'Enregistré', 'INT-07 état de l’enregistrement au bandeau', $('#etat').textContent);
    for (const [l, h] of [[980, 640], [760, 480]]) {
      await invoke('essai_taille', { l, h });
      await dors(450);
      await cliche(`i-${l}`);
      const hors = $$('#bandeau button,.entete button,#pied button').filter(x => x.checkVisibility()).map(x => [
        x,
        x.getBoundingClientRect()
      ]).filter(([, r]) => r.right > l + 1 || r.bottom > h + 1 || r.width < 8).map(([x]) => x.title || x.textContent),
        t = ed().zone.getBoundingClientRect();
      vrai(!hors.length && t.width > 280, `${l} × ${h} : tout est à portée`, [hors, t.width]);
    }
    await invoke('essai_taille', { l: 1280, h: 860 });
    await dors(300);
  });
  await partie('accueil', async () => {
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    await dors(300);
    vrai(
      $$('#accueil .rec').length === 1 && $('.rec .quand').textContent === 'Aujourd’hui' && !$('.rec').disabled,
      'INT-09 projet récent et sa date',
      $('#accueil').textContent
    );
    vrai(
      $$('#accueil .gestes button').length === 4 && $('#bandeau .fenetre'),
      'INT-09 quatre gestes, fenêtre maniable'
    );
    await cliche('accueil');
    await touche('F10');
    await dors(50);
    vrai($('.menu'), 'INT-09 menu à portée');
    await touche('Escape');
    $('.rec').click();
    vrai(await attendre(() => $('#arbre')), 'INT-09 rouvert d’un clic');
    await dors(500);
  });
  await partie('INT-MENUS', async () => {
    const menus = () => $$('.menu'),
      noms = m => $$('button', m).map(x => x.querySelector('span').firstChild.textContent),
      entree = n => $$('button', menus().at(-1)).find(x => x.querySelector('span').firstChild.textContent === n),
      souris = (x, type) => x.dispatchEvent(new PointerEvent(type, { bubbles: true })),
      appui = x => { souris(x, 'pointerdown'); x.click(); }, fleche = k => document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
      );
    await K.ouvrir(a);
    K.actif().focus();
    await touche('F10');
    await dors(60);
    const champ = $('.menu .quoi input');
    vrai(champ && document.activeElement !== champ, 'INT-11 un champ en tête du menu ; les flèches servent encore');
    for (const x of 'invi') await touche(x);
    await dors(60);
    egal([document.activeElement === champ, champ.value], [true, 'invi'], 'INT-11 taper suffit pour chercher');
    egal(noms(menus()[0])[0], 'Caractères invisibles', 'INT-11 la commande cherchée est la première');
    await cliche('menu-cherche');
    egal($('.menu .vise small')?.textContent, 'Affichage', 'INT-11 elle dit où elle se range');
    const etait = K.prefs.invisibles;
    await touche('Return');
    await dors(100);
    egal([K.prefs.invisibles, !$('.menu'), ed().vue.hasFocus()], [!etait, true, true], 'INT-11 Entrée la lance');
    K.lancer('invisibles');
    await touche('F10');
    await dors(40);
    remplir($('.menu .quoi input'), 'copier vers');
    await dors(40);
    egal(
      $('.menu .vise small')?.textContent,
      'Documents › Déplacer, copier, trier',
      'INT-11 le sous-menu est nommé aussi'
    );
    remplir($('.menu .quoi input'), 'zzzz');
    await dors(40);
    vrai($('.menu .note') && !$$('.menu button').length, 'INT-11 rien de trouvé : c’est dit');
    $('.menu .quoi input').focus();
    await touche('Escape');
    await dors(40);
    vrai(noms(menus()[0]).includes('Fichier'), 'INT-11 Échap efface la recherche');
    await touche('Escape');
    await dors(40);
    vrai(!$('.menu'), 'INT-11 puis ferme le menu');

    // Clic droit dans le texte.
    const p = $('.ProseMirror p', K.actif().el), r = p.getBoundingClientRect();
    p.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: r.left + 30,
      clientY: r.top + 8
    }));
    await attendre(() => $('.menu'));
    const l = noms(menus()[0]);
    vrai(
      l.length <= 14 && l.includes('Copier') && l.includes('Insérer') && !l.includes('Lien web…'),
      'INT-12 clic droit court',
      l.join()
    );
    entree('Insérer').click();
    await dors(60);
    const m2 = noms(menus()[1]);
    vrai(m2.includes('Lien web…') && m2.includes('Séparateur de scène'), 'INT-12 le reste à un pas');
    await cliche('menu-clic');
    menus()[0].fin();

    // Barre de menus, en option.
    vrai(!$('#menus').checkVisibility(), 'INT-13 pas de barre au départ');
    const haut = $('#classeur').getBoundingClientRect().top;
    K.lancer('preferences');
    await boite();
    $('dialog [data-page=ecran]').click();
    $('dialog [name=barreMenus]').click();
    await dors(60);
    vrai($('#menus').checkVisibility(), 'INT-13 montrée par les préférences');
    $('dialog .fort').click();
    await dors(150);
    const bs = $$('#menus button');
    egal(bs.map(x => x.textContent), [
      'Fichier', 'Édition', 'Insertion', 'Affichage', 'Aller', 'Réécriture', 'Projet', 'Documents', 'Format', 'Aide'
    ], 'INT-13 toutes les rubriques');
    const top = $('#classeur').getBoundingClientRect().top;
    vrai(
      top >= haut + 20
      && $('#pied').getBoundingClientRect().bottom <= innerHeight + 1
      && bs[0].getBoundingClientRect().bottom <= top + 1,
      'INT-13 elle ne recouvre rien',
      [haut, top]
    );
    appui(bs[8]);
    await dors(60);
    vrai(entree('Gras') && bs[8].getAttribute('aria-expanded') === 'true', 'INT-13 un clic ouvre Format');
    entree('Style de paragraphe').click();
    await dors(60);
    await cliche('menu-barre');
    bs[7].dispatchEvent(new PointerEvent('pointerenter'));
    await dors(60);
    vrai(
      menus().length === 1 && entree('Fusionner') && bs[8].getAttribute('aria-expanded') === 'false',
      'INT-13 la souris passe d’un menu à l’autre'
    );
    fleche('ArrowLeft');
    await dors(40);
    vrai(entree('Réglages du projet…'), 'INT-13 la flèche gauche aussi');
    fleche('ArrowRight');
    await dors(40);
    vrai(entree('Fusionner'), 'INT-13 et la droite');
    appui(bs[7]);
    await dors(60);
    vrai(!$('.menu'), 'INT-13 un second clic le ferme');
    K.lancer('focus');
    await dors(120);
    vrai(!$('#menus').checkVisibility(), 'INT-13 absente du mode focus');
    K.lancer('focus');
    await dors(120);
    K.lancer('preferences');
    await boite();
    $('dialog [name=barreMenus]').click();
    $('dialog .fort').click();
    await dors(120);
    egal([
      $('#menus').checkVisibility(),
      $('#classeur').getBoundingClientRect().top
    ], [false, haut], 'INT-13 retirée, tout revient en place');
  });
  // Polices des romans imprimés en tête de liste, livrées avec Catulla.
  await partie('polices', async () => {
    K.lancer('preferences');
    await boite();
    $('dialog [data-page=ecran]').click();
    const s = $('dialog select[name=police]'), g = $$('optgroup', s), avant = K.prefs.police;
    egal(g.map(x => x.label), ['Polices des romans imprimés', 'Toutes les autres'], 'PRF-14 deux groupes');
    egal($$('option', g[0]).map(x => x.value).filter(x => /^(EB|Crimson Pro|TeX|Baskervv)/.test(x)), [
      'EB Garamond', 'Crimson Pro', 'TeX Gyre Pagella', 'Baskervville'
    ], 'PRF-14 les quatre polices livrées, Garamond d’abord');
    vrai(/Garamond/.test($('option', g[0]).value), 'PRF-14 un Garamond en tête', $('option', g[0]).value);
    egal([
      s.value,
      $$('option', s).filter(x => x.value === avant).length
    ], [avant, 1], 'PRF-14 la police réglée, une fois');
    vrai(
      s.selectedIndex === 0,
      'PRF-14 la liste s’ouvre en haut, pas au milieu de milliers de polices',
      s.selectedIndex
    );
    const large = p => {
      const c = document.createElement('canvas').getContext('2d');
      c.font = p;
      return c.measureText('Longtemps, je me suis couché de bonne heure.').width;
    }, repli = large('100px serif'), l = [];
    for (const p of ['EB Garamond', 'Crimson Pro', 'TeX Gyre Pagella', 'Baskervville']) {
      remplir(s, p, 'change');
      await dors(150);
      l.push([p, Math.round(large(`100px "${p}",serif`)), Math.round(large(`italic 100px "${p}",serif`))]);
      if (p === 'EB Garamond') await cliche('polices-garamond');
    }
    vrai(new Set(l.map(x => x[1])).size === 4 && l.every(x => x[1] !== Math.round(repli) && x[1] !== x[2]),
      'PRF-14 quatre dessins différents, romain et italique', { l, repli });
    remplir(s, 'EB Garamond', 'change');
    await dors(200);
    vrai(
      /EB Garamond/.test(getComputedStyle($('dialog .essai')).fontFamily),
      'PRF-02 l’exemple suit la police choisie'
    );
    await cliche('polices-exemple');
    $('dialog .fort').click();
    await dors(300);
    vrai(
      getComputedStyle($('.ProseMirror')).fontFamily.includes('EB Garamond')
      && getComputedStyle($('.ProseMirror')).fontFamily.includes('Catulla Fine'),
      'PRF-14 le texte en Garamond, avec ses espaces fines',
      getComputedStyle($('.ProseMirror')).fontFamily
    );
    await cliche('polices-texte');
  });
  void A; void clic; void fils; void MA; await fin();
})();
