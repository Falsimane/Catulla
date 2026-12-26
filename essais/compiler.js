// Écran de compilation, dans la vraie fenêtre. Seule la boîte « enregistrer » du bureau est remplacée : les fichiers sont réellement écrits, puis relus.
(async () => {
  const { K, A, S, planter, rac, para, cliche, dors, touche, fin, partie, pret, invoke, boite, remplir, vrai, egal, attendre, bouton, $, $$, fils, fiche, texte, note, CT } = outils();
  await pret();
  const viser = x => invoke('essai_dialogue', { reponse: x }); await viser(null);
  const D = window.__dossier,
    dlg = () => $('dialog.compiler'), vue = () => $('.vue', dlg()).shadowRoot, calme = async () => {
      await dors(300);
      return attendre(() => dlg() && !$('.vue', dlg()).hasAttribute('aria-busy') && vue().childElementCount > 1, 12000);
    }, ouvrir = async () => {
      K.lancer('compiler');
      await attendre(dlg);
      return calme();
    }, fermer = async () => { $('[data-cle=fermer]', dlg()).click(); await attendre(() => !dlg()); await dors(250); };
  const sortie = async s => {
    $(`[data-sortie=${s}] input`, dlg()).click();
    await calme();
  }, onglet = async o => {
    const e = $(`[data-onglet=${o}]`, dlg());
    if (e.tagName !== 'DETAILS') e.click(); else if (!e.open) $('summary', e).click();
    await dors(60);
  }, champ = n => $(`.compil [name=${n}]`, dlg()), choisir = async (n, v) => {
    remplir(champ(n), v, 'change');
    await calme();
  }, coche = async n => { champ(n).click(); await calme(); };
  const produire = async (nom) => {
    await viser(`${D}/${nom}`);
    $('.fort', dlg()).click();
    const ok = await attendre(() => !dlg(), 20000);
    await dors(300);
    return ok;
  },
    relire = nom => invoke('import_lire', { chemin: `${D}/${nom}` }),
    brut = l => l.blocs.map(b => (b.content ?? []).map(x => x.text ?? (x.type.startsWith('saut')
      ? '\n'
      : null) ?? (x.type === 'note'
        ? `[${x.content.map(y => y.text).join('')}]`
        : '')).join('')).join('\n');
  const avecNote = (a, n, b) => ({
    type: 'paragraphe',
    attrs: { style: 'corps' },
    content: [
      { type: 'text', text: a },
      { type: 'note', content: [{ type: 'text', text: n }] },
      { type: 'text', text: b, marks: [{ type: 'italique' }] }
    ]
  });
  let ids, annexe, structure;
  await partie('préparation', async () => {
    await K.modifier(fils(rac().manuscrit), () => ({ inclureCompilation: false }));
    S.P.manifeste = await invoke('regler', { reglages: { titre: 'Le Port', auteur: 'Ada Exemple' } });
    ids = await planter(rac().manuscrit, [
      [
        'L’arrivée',
        {},
        [
          [
            'Le bateau',
            {
              contenu: [avecNote('Marthe attendait le bateau', 'Un trois-mâts.', ' depuis l’aube.')],
              synopsis: 'Marthe attend.',
              notes: [para('NOTE DE TRAVAIL')]
            }
          ],
          ['Le quai', { contenu: [para('Le quai était désert.')] }],
          ['Écarté', { contenu: [para('TEXTE ÉCARTÉ')], inclureCompilation: false }]
        ]
      ],
      ['Le départ', {}, [['La malle', { contenu: [para('La malle pesait lourd.')] }]]]
    ]);
    [
      annexe
    ] = await planter(rac().recherche, [['Pages d’ouverture', {}, [['Dédicace', { contenu: [para('À ma mère.')] }]]]]);
    [structure] = await planter('', [['Structure', {}, [['Idées', { contenu: [para('HORS MANUSCRIT')] }]]]]);
    vrai(A.place(S.arbre, structure).parent === '', 'CLA-26 dossier de premier niveau');
  });
  await partie('CMP-05 au plus simple', async () => {
    const tt = Object.entries(K.C).filter(([, x]) => x.touche).map(([, x]) => x.touche);
    egal(tt.filter((x, i) => tt.indexOf(x) !== i), [], 'aucun raccourci en double');
    await touche('e', CT);
    vrai(await attendre(dlg), 'CMP-05 ouvert au clavier');
    vrai(await calme() && $$('canvas', vue()).length >= 3, 'CMP-05 aperçu en pages', $$('canvas', vue()).length);
    await cliche('c-docx');
    const encre = c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++;
      return n;
    };
    vrai($$('canvas', vue()).every(c => encre(c) > 40), 'CMP-05 chaque page porte du texte');
    egal([
      $('[name=sortie]:checked', dlg()).closest('label').dataset.sortie,
      $('[name=format]:checked', dlg()).closest('label').dataset.format
    ], ['docx', 'manuscrit-fr'], 'CMP-28 manuscrit français par défaut');
    vrai(!$('.alertes', dlg()).textContent, 'CMP-36 aucun avertissement sans raison', $('.alertes', dlg()).textContent);
    vrai(await produire('simple.docx'), 'CMP-05 DOCX écrit par le bouton seul');
    egal((await viser(null)).at(-1), 'Le Port.docx', 'CMP-05 nom proposé');
    const l = await relire('simple.docx'), t = brut(l);
    await note('     ' + JSON.stringify(t).slice(0, 300));
    vrai(
      /Chapitre 1.L’arrivée\nMarthe attendait/s.test(t) && t.includes('Chapitre 2'),
      'CMP-02 chapitres titrés et numérotés',
      t
    );
    vrai(
      JSON.stringify(l.blocs).includes('"italique"') && t.includes('[Un trois-mâts.]'),
      'NOT-01 note liée et italique dans le DOCX',
      t
    );
    vrai(
      !t.includes('NOTE DE TRAVAIL') && !t.includes('Marthe attend.'),
      'INS-03 notes de document et synopsis absents'
    );
    vrai(!t.includes('TEXTE ÉCARTÉ'), 'INS-07 document exclu absent');
    vrai(!t.includes('HORS MANUSCRIT') && !t.includes('Structure'), 'CLA-26 premier niveau jamais compilé');
    vrai(await attendre(() => $('#avis button')), 'CMP-05 ouverture proposée');
    await ouvrir();
    await sortie('epub');
    vrai(
      $('.livre h2', vue())?.textContent.includes('L’arrivée'),
      'CMP-05 aperçu du livre numérique',
      vue().textContent.slice(-300)
    );
    vrai($$('aside.note', vue()).length === 1, 'CMP-21 note visible dans l’aperçu');
    await cliche('c-epub');
    vrai(await produire('simple.epub'), 'CMP-05 EPUB écrit');
    await ouvrir();
    await sortie('pdf');
    vrai(await produire('simple.pdf'), 'CMP-02 PDF écrit');
    await ouvrir();
    await sortie('txt');
    vrai($('pre', vue()).textContent.includes('Le quai était désert.'), 'CMP-05 aperçu du texte brut');
    vrai(await produire('simple.txt'), 'CMP-02 texte écrit');
    await ouvrir();
    await sortie('md');
    vrai(await produire('simple.md'), 'CMP-02 Markdown écrit');
    const n = s => brut(s).replace(/\[[^\]]*\]/g, '').match(/\p{L}+/gu).filter(m => m !== 'Notes');
    egal(n(await relire('simple.md')).slice(-9), n(l).slice(-9), 'CMP-01 même fin en Markdown et en DOCX');
  });
  await partie('ODT, page web', async () => {
    await ouvrir();
    await sortie('odt');
    vrai(
      $$('canvas', vue()).length >= 3 && $('[data-format=manuscrit-fr] input', dlg()).checked,
      'CMP-03 ODT : aperçu en pages, manuscrit par défaut'
    );
    vrai(await produire('libre.odt'), 'CMP-03 ODT écrit');
    const l = await relire('libre.odt'), t = brut(l);
    vrai(
      /Chapitre 1.L’arrivée\nMarthe attendait/s.test(t)
      && t.includes('[Un trois-mâts.]')
      && JSON.stringify(l.blocs).includes('"italique"'),
      'CMP-03 ODT relu : titres, note, italique',
      t.slice(0, 400)
    );
    await ouvrir();
    await sortie('html');
    vrai($('.livre h2', vue())?.textContent.includes('L’arrivée'), 'CMP-03 page web : aperçu');
    vrai(await produire('page.html'), 'CMP-03 page web écrite');
    await ouvrir();
    await sortie('txt');
    $('[data-onglet=options]', dlg()).open = true;
    await choisir('accents', 'souligne');
    await coche('guillemetsDroits');
    vrai(
      $('pre', vue()).textContent.includes("L'arrivée") && !$('pre', vue()).textContent.includes('’'),
      'CMP-33 guillemets et apostrophes droits',
      $('pre', vue()).textContent.slice(0, 200)
    );
    await sortie('epub');
    vrai($('.livre u', vue()) && !$('.livre em,.livre i', vue()), 'CMP-33 italique changé en souligné');
    $('[data-onglet=options]', dlg()).open = true;
    await choisir('accents', 'ecrits');
    await coche('guillemetsDroits');
    vrai(
      $('.livre em,.livre i', vue()) && vue().textContent.includes('L’arrivée'),
      'CMP-33 et retour au texte d’origine'
    );
    await sortie('md');
    await fermer();
  });
  await partie('contenu', async () => {
    await ouvrir();
    vrai($('[data-sortie=md] input', dlg()).checked, 'CMP-36 réglages retrouvés');
    await sortie('txt');
    const [a, b1, b2, , d] = ids;
    $(`.docu[data-id="${b2}"] input`, dlg()).click();
    await calme();
    vrai(
      !vue().textContent.includes('Le quai était désert') && !fiche(b2).inclureCompilation,
      'INS-07 case décochée dans l’écran'
    );
    $(`.docu[data-id="${b2}"] input`, dlg()).click();
    await calme();
    vrai(vue().textContent.includes('Le quai était désert'), 'INS-07 et recochée');
    remplir($(`.docu[data-id="${d}"] select`, dlg()), 'chapitre-nu', 'change');
    await calme();
    vrai(
      /\n\nLe départ\n/.test(vue().textContent) && !vue().textContent.includes('Chapitre 2'),
      'CLA-25 type choisi à la main',
      vue().textContent
    );
    remplir($(`.docu[data-id="${d}"] select`, dlg()), '', 'change');
    await calme();
    vrai(vue().textContent.includes('Chapitre 2'), 'CLA-25 retour au type automatique');
    await choisir('liminaires', annexe);
    vrai(vue().textContent.includes('À ma mère.'), 'CMP-13 pages liminaires');
    await sortie('epub');
    vrai(!vue().textContent.includes('À ma mère.'), 'CMP-13 propres à chaque sortie');
    await sortie('txt');
    await cliche('c-contenu');
    await choisir('quoi', 'element');
    await choisir('element', d);
    let t = vue().textContent;
    vrai(t.includes('Chapitre 2') && !t.includes('L’arrivée'), 'CMP-24 un chapitre, numéro du livre', t);
    await coche('aPart');
    t = vue().textContent;
    vrai(t.includes('Chapitre 1') && t.includes('À ma mère.'), 'CMP-24 à part, repris à 1', t);
    await coche('aPart');
    await choisir('quoi', 'manuscrit');
    await fermer();
    K.choisir(ids[1]);
    $('#arbre').focus();
    S.contexte = 'classeur';
    await ouvrir();
    await choisir('quoi', 'selection');
    t = vue().textContent;
    vrai(t.includes('Marthe attendait') && !t.includes('Le quai était'), 'CMP-24 la sélection du classeur', t);
    await choisir('quoi', 'manuscrit');
    await fermer();
    void a;
    void b1;
  });
  await partie('structure', async () => {
    const [a, b1, b2, , d] = ids;
    await ouvrir();
    await sortie('txt');
    await fermer();
    await K.poser(() => A.deplacer(S.arbre, [b2], { parent: d, rang: 0 }, Object.values(rac())));
    await dors(200);
    await ouvrir();
    let t = vue().textContent;
    vrai(
      t.indexOf('Chapitre 2') < t.indexOf('Le quai était') && t.indexOf('Le quai était') < t.indexOf('La malle'),
      'VUE-03 un déplacement change le livre',
      t
    );
    await fermer();
    await K.annulerOp();
    await dors(200);
    await K.poser(() => A.deplacer(S.arbre, [d], { parent: a, rang: 0 }, Object.values(rac())));
    await dors(200);
    await ouvrir();
    t = vue().textContent;
    vrai(
      t.includes('PREMIÈRE PARTIE\nL’ARRIVÉE') && t.includes('Chapitre 1\nLe départ'),
      'CLA-25 déplacement réévalué : le dossier devient une partie',
      t
    );
    await fermer();
    await K.annulerOp();
    await dors(200);
    void b1;
    K.lancer('reglages_projet');
    await attendre(() => $('dialog'));
    $('dialog [data-onglet=typesSection]').click();
    await dors(60);
    remplir($('dialog [name=st-dossiers-0]'), 'chapitre-nu', 'change');
    await cliche('c-types');
    $('dialog .fort').click();
    await dors(400);
    await ouvrir();
    t = vue().textContent;
    vrai(!t.includes('Chapitre 1') && t.includes('L’arrivée'), 'CLA-25 type selon le niveau, réglé pour le projet', t);
    await fermer();
    S.P.manifeste = await invoke('regler', { reglages: { structure: null } });
  });
  await partie('sections, livre, options', async () => {
    await ouvrir();
    await sortie('txt');
    await onglet('sections');
    await cliche('c-sections');
    remplir($('[data-type=scene] select', dlg()), 'scene-titree', 'change');
    await calme();
    vrai(
      vue().textContent.includes('Le bateau\n') && vue().textContent.includes('Le quai\n'),
      'CMP-06 l’association change tout le livre',
      vue().textContent
    );
    remplir($('[data-type=scene] select', dlg()), '', 'change');
    await calme();
    $('[data-format=synopsis] input', dlg()).click();
    await calme();
    vrai(
      vue().textContent.includes('Marthe attend.') && !vue().textContent.includes('Marthe attendait'),
      'CMP-07 synopsis du même projet',
      vue().textContent
    );
    $('[data-format=manuscrit-fr] input', dlg()).click();
    await calme();
    await onglet('livre');
    remplir(champ('titre'), 'Autre titre');
    remplir(champ('coordonnees'), 'Rue des Essais');
    await calme();
    vrai(
      vue().textContent.includes('Autre titre') && vue().textContent.includes('Rue des Essais'),
      'CMP-19 fiche du livre'
    );
    await cliche('c-livre');
    remplir(champ('titre'), '');
    await calme();
    await onglet('options');
    bouton('Ajouter un remplacement', dlg()).click();
    await dors(50);
    remplir(champ('re_de'), 'Marthe');
    remplir(champ('re_par'), 'Jeanne');
    await calme();
    vrai(vue().textContent.includes('Jeanne attendait') && JSON.stringify(await invoke('lire', {
      id: ids[1]
    })).includes('Marthe'), 'CMP-16 remplacement, source intacte');
    await choisir('notes', 'sans');
    vrai(!vue().textContent.includes('trois-mâts'), 'CMP-23 notes retirées');
    await choisir('notes', '');
    await cliche('c-options');
    champ('table').focus();
    remplir(champ('table'), 'true', 'change');
    await calme();
    remplir(champ('table'), '', 'change');
    await calme();
    egal(document.activeElement.name, 'table', 'focus gardé');
    $('.rempl .oter', dlg()).click();
    await calme();
    await K.modifier([ids[1]], () => ({ contenu: [para('{titer} arrive.')] }));
    await fermer();
    await ouvrir();
    vrai(
      $('.alertes', dlg()).textContent.includes('{titer}'),
      'CMP-15 variable inconnue signalée avant l’export',
      $('.alertes', dlg()).textContent
    );
    await fermer();
    await K.annulerOp();
    await dors(150);
    await K.modifier(ids, () => ({ inclureCompilation: false }));
    await ouvrir();
    vrai(
      $('.fort', dlg()).disabled && $('.alertes', dlg()).textContent.includes('Rien à compiler'),
      'CMP-36 rien à compiler : dit, et bouton éteint',
      $('.alertes', dlg()).textContent
    );
    await fermer();
    await K.annulerOp();
    await dors(150);
  });
  await partie('formats', async () => {
    await ouvrir();
    await sortie('pdf');
    const n = $$('[data-format]', dlg()).length;
    bouton('Modifier', dlg()).click();
    await dors(100);
    vrai($('.vue', dlg()).scrollTop > 100, 'aperçu placé sur le texte');
    remplir($('.cote [name=nom]', dlg()), 'Mon poche');
    await choisir('papier', 'pa_poche');
    await cliche('c-format');
    await onglet('texte');
    egal(
      [champ('te_police').value, champ('te_titres').value, $('optgroup option', champ('te_police')).value],
      ['Times New Roman', '', 'EB Garamond'],
      'PRF-14 à la compilation aussi, Garamond en tête'
    );
    remplir(champ('te_police'), 'EB Garamond', 'change');
    await calme();
    await cliche('c-format-garamond');
    remplir(champ('te_police'), 'Liberation Sans', 'change');
    remplir(champ('corps'), '9', 'change');
    await calme();
    await onglet('sections');
    await choisir('mep', 'chapitre');
    remplir(champ('prefixe'), 'Escale {n:Mot}\n');
    await calme();
    await cliche('c-format-sections');
    await onglet('entetes');
    await cliche('c-format-entetes');
    vrai($$('.variables code', dlg()).length > 20, 'CMP-15 variables listées');
    await onglet('suite');
    await coche('active');
    bouton('Garder', dlg()).click();
    await calme();
    vrai(
      $$(
        '[data-format]',
        dlg()
      ).length === n + 1 && $('[name=format]:checked', dlg()).closest('label').textContent.includes('Mon poche'),
      'CMP-26 format créé depuis un format livré'
    );
    vrai(await produire('poche.pdf'), 'CMP-26 compilé avec ce format');
    const f = Object.values(S.P.manifeste.reglages.compilation.copies);
    egal([f.length, f[0]?.nom, f[0]?.page.largeur], [1, 'Mon poche', 108], 'CMP-26 copie gardée par le projet');
    egal((await invoke('formats')).formats.at(-1).nom, 'Mon poche', 'CMP-26 disponible pour tous les projets');
    await ouvrir();
    await viser(`${D}/poche.catulla-format`);
    await onglet('formats');
    bouton('Exporter…', dlg()).click();
    await dors(300);
    bouton('Importer…', dlg()).click();
    await calme();
    const l = (await invoke('formats')).formats.filter(x => x.nom === 'Mon poche');
    vrai(l.length === 2 && JSON.stringify({
      ...l[0],
      id: ''
    }) === JSON.stringify({ ...l[1], id: '' }), 'CMP-27 aller-retour identique', l.length);
    bouton('Supprimer…', dlg()).click();
    await attendre(() => $$('dialog').length === 2);
    $$('dialog')[1].querySelector('.fort').click();
    await calme();
    vrai((await invoke('formats')).formats.filter(x => x.nom === 'Mon poche').length === 1, 'CMP-26 supprimé');
    await sortie('txt');
    $(`[data-format="${l.find(x => $(`[data-format="${x.id}"]`, dlg())).id}"] input`, dlg()).click();
    await calme();
    vrai(vue().textContent.includes('Escale Un'), 'CMP-10 « Un, Deux, Trois »', vue().textContent.slice(0, 300));
    await fermer();
    for (const x of (await invoke('formats')).formats.filter(x => !x.integre))
      await invoke('format_supprimer', { id: x.id });
    await ouvrir();
    vrai(
      $$(
        '[data-format]',
        dlg()
      ).some(x => x.textContent.includes('Mon poche')) && vue().textContent.includes('Escale Un'),
      'CMP-26 format absent : repris de la copie du projet'
    );
    await fermer();
  });
  await partie('couverture et formats personnels', async () => {
    await ouvrir();
    await sortie('epub');
    await onglet('livre');
    await invoke('essai_dialogue', { reponse: window.__racine + '/essais/corpus/carte.png' });
    bouton('Choisir une image…', dlg()).click();
    await attendre(() => champ('couverture').value);
    await calme();
    const im = champ('couverture').value;
    vrai(fiche(im)?.genre === 'media' && !$('.alertes', dlg()).textContent, 'CMP-20 couverture choisie dans l’écran', [
      im,
      $('.alertes', dlg()).textContent
    ]);
    vrai(await produire('couvert.epub'), 'CMP-20 EPUB écrit avec sa couverture');
    await ouvrir();
    await onglet('livre');
    egal(champ('couverture').value, im, 'CMP-20 couverture retrouvée');
    await choisir('couverture', '');
    const l = () => invoke('formats').then(r => r.formats.filter(x => !x.integre));
    $('[data-format=livre] input', dlg()).click();
    await calme();
    await onglet('formats');
    bouton('Dupliquer', dlg()).click();
    await attendre(async () => (await l()).length === 1);
    await calme();
    const [f] = await l();
    egal([f.nom, f.page.largeur], ['Livre imprimé (copie)', 140], 'CMP-26 dupliqué');
    bouton('Modifier', dlg()).click();
    await dors(80);
    await choisir('papier', 'pa_a5');
    bouton('Garder', dlg()).click();
    await attendre(async () => (await l())[0].page.largeur === 148);
    egal((await l()).map(x => [x.id, x.page.largeur]), [[f.id, 148]], 'CMP-26 format personnel modifié sur place');
    await calme();
    bouton('Supprimer…', dlg()).click();
    await attendre(() => $$('dialog').length === 2);
    $$('dialog')[1].querySelector('.fort').click();
    await attendre(async () => !(await l()).length);
    await calme();
    egal(
      $('[name=format]:checked', dlg()).closest('label').dataset.format,
      'numerique',
      'CMP-26 supprimé : retour au format livré'
    );
    await fermer();
  });
  await partie('format non gardé', async () => {
    await ouvrir();
    await sortie('pdf');
    $('[data-format=manuscrit-fr] input', dlg()).click();
    await calme();
    bouton('Modifier', dlg()).click();
    await dors(80);
    champ('papier').focus();
    remplir(champ('papier'), 'pa_a5', 'change');
    await calme();
    egal(document.activeElement.name, 'papier', 'focus gardé après réaffichage');
    $('[data-cle=fermer]', dlg()).click();
    await attendre(() => !dlg() && $('dialog'));
    vrai($('dialog').textContent.includes('Manuscrit (copie)'), 'fermer sans garder le format : question posée');
    $$('dialog button').find(b => !b.classList.contains('fort')).click();
    await dors(300);
    vrai(!(await invoke('formats')).formats.some(x => x.nom === 'Manuscrit (copie)'), 'refusé : rien n’est écrit');
  });
  await partie('PRF-02', async () => {
    await ouvrir();
    await sortie('txt');
    await produire('a.txt');
    const p = { police: K.prefs.police, taille: K.prefs.taille, interligne: K.prefs.interligne };
    Object.assign(K.prefs, { police: 'Liberation Mono', taille: 30, interligne: 2.4 });
    await ouvrir();
    await produire('b.txt');
    await sortieDocx('b.docx');
    Object.assign(K.prefs, p);
    await sortieDocx('a.docx');
    egal((await relire('a.txt')).blocs, (await relire('b.txt')).blocs, 'PRF-02 même texte');
    egal(
      (await relire('a.docx')).blocs,
      (await relire('b.docx')).blocs,
      'PRF-02 réglages d’écran sans effet sur le livre'
    );
  });
  async function sortieDocx(nom) { await ouvrir(); await sortie('docx'); await produire(nom); }
  await partie('erreurs', async () => {
    await ouvrir();
    await sortie('txt');
    await viser(`${D}/absent/x.txt`);
    $('.fort', dlg()).click();
    await dors(500);
    vrai(
      dlg() && /introuvable/.test($('#avis')?.textContent ?? '') && !$('.fort', dlg()).disabled,
      'écriture impossible : message, l’écran reste ouvert',
      $('#avis')?.textContent
    );
    await viser(null);
    $('.fort', dlg()).click();
    await dors(300);
    vrai(!!dlg(), 'renoncer au nom garde l’écran ouvert');
    await touche('Escape');
    await dors(300);
    vrai(!dlg(), 'Échap ferme');
    vrai(await invoke('compiler', {
      demande: {},
      format: (await invoke('formats')).formats[0],
      chemin: S.P.chemin + '/x.docx'
    }).then(() => false, e => e.code === 'dans_le_projet'), 'jamais écrit dans le projet');
    vrai(await invoke('ouvrir_compile', {
      chemin: '/etc/hostname'
    }).then(() => false, e => e.code === 'fichier_refuse'), 'seul un fichier compilé peut être ouvert');
  });
  await partie('type nouveau', async () => {
    const [a, b1] = ids, avant = structuredClone(S.P.manifeste.reglages.typesSection);
    S.P.manifeste = await invoke('regler', {
      reglages: { typesSection: [...avant, { id: 't-lettre', nom: 'Lettre' }] }
    });
    await K.modifier([b1], () => ({ typeSection: 't-lettre' }));
    await ouvrir();
    await sortie('txt');
    $('[data-format=manuscrit-fr] input', dlg()).click();
    await calme();
    const al = () => $('.alertes [data-code=type_sans_mise_en_page]', dlg());
    vrai(
      al()?.textContent.includes('« Lettre »'),
      'CMP-36 type sans mise en page signalé',
      $('.alertes', dlg()).textContent
    );
    $('[data-onglet=sections]', dlg()).open = false;
    $('button', al()).click();
    await dors(80);
    vrai(
      $(
        '[data-type=t-lettre] select',
        dlg()
      ).checkVisibility() && $('[data-onglet=sections]', dlg()).contains(document.activeElement),
      'CMP-36 « Voir » mène au réglage'
    );
    remplir($('[data-type=t-lettre] select', dlg()), 'scene', 'change');
    await calme();
    vrai(!al(), 'CMP-36 avertissement levé une fois réglé');
    await fermer();
    await K.annulerOp();
    await dors(150);
    S.P.manifeste = await invoke('regler', { reglages: { typesSection: avant } });
    K.choisir(a);
    await K.ouvrir([b1]);
    if (!$('[data-champ=typeSection]')) K.lancer('i_fiche');
    const champType = () => { const c = $('[data-champ=typeSection]'); return c && [$('b', c).textContent, c.title]; };
    if (!await attendre(champType, 800)) { K.lancer('inspecteur'); await attendre(champType, 800); }
    egal(champType(), ['Scène', 'Selon la structure : Scène'], 'CLA-25 type déduit montré dans l’inspecteur');
  });
  await partie('petite fenêtre', async () => {
    for (const [l, h] of [[1100, 700], [980, 640], [640, 420]]) {
      await invoke('essai_taille', { l, h });
      await dors(500);
      await ouvrir();
      await cliche(`c-${l}`);
      const z = $('.sorties', dlg()).getBoundingClientRect(),
        f = $('.bandeau > :last-child', dlg()).getBoundingClientRect();
      vrai($$('.sorties label', dlg()).every(x => {
        const c = x.getBoundingClientRect();
        return c.left >= 0 && c.right <= f.left + 1;
      }) && f.right <= l, `${l} × ${h} : les sept sorties et le bouton de fermeture visibles`, [
        z.left,
        z.right,
        f.left,
        f.right
      ]);
      const b = $('.fort', dlg()).getBoundingClientRect(),
        v = $('.vue', dlg()).getBoundingClientRect(), r = $('.reglage', dlg()).getBoundingClientRect();
      vrai(innerWidth === l && b.right <= l && b.bottom <= h && b.height > 20, `${l} × ${h} : bouton visible`, [
        innerWidth,
        b.right,
        b.bottom
      ]);
      vrai(
        v.width > 200 && v.height > 110 && r.height > 110 && r.right <= l,
        `${l} × ${h} : aperçu et réglages utilisables`,
        [
          v.width,
          v.height,
          r.height,
          r.right
        ]
      );
      await fermer();
    }
    await invoke('essai_taille', { l: 1280, h: 860 });
  });
  void texte; await fin();
})();
