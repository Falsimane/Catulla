// Écran de compilation, dans la vraie fenêtre. Seule la boîte « enregistrer » du bureau est remplacée : les fichiers sont réellement écrits, puis relus.
(async () => {
  const { presentee, presenter: prendre, accueillir: accueil, K, A, S, planter, rac, para, cliche, dors, touche, fin, partie, pret, invoke, boite, remplir, vrai, egal, attendre, bouton, $, $$, fils, fiche, texte, note, CT } = outils();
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
  }, champ = n => $(`.compil [name=${n}]`, dlg()), choisir = async (n, v) => {
    remplir(champ(n), v, 'change');
    await calme();
  }, coche = async n => { champ(n).click(); await calme(); },
    // Une page de réglages s'ouvre depuis la liste de tout ce qui se règle.
    reglage = async (r, quoi) => {
      await accueil();
      $(`[data-rubrique=${r}]`, dlg()).click();
      await dors(60);
      if (quoi) { $(`[data-cle="${quoi}"]`, dlg()).click(); await dors(60); }
      await calme();
    }, tuile = async k => { $(`[data-tuile="${k}"]`, dlg()).click(); await calme(); }, presenter = async id => {
      await prendre(id);
      await calme();
    },
    valeur = r => $(`[data-rubrique=${r}] small`, dlg()).textContent, titre = () => $('.reglage h3', dlg()).textContent,
    choisi = () => $$('.choisi', vue()), gerer = async nom => {
      await accueil();
      $('[data-cle=fo_gerer]', dlg()).click();
      await dors(60);
      bouton(nom, $('.menu')).click();
    };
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
  // « compiler:fichiers », « compiler:ecran », « compiler:galerie » et « compiler:pages » jouent chacune sa part ; sans part, tout.
  const P = window.__partie, part = (p, nom, f) => !P || P === p ? partie(nom, f) : null;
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
  await part('fichiers', 'CMP-05 au plus simple', async () => {
    const tt = Object.entries(K.C).filter(([, x]) => x.touche).map(([, x]) => x.touche);
    egal(tt.filter((x, i) => tt.indexOf(x) !== i), [], 'aucun raccourci en double');
    await touche('e', CT);
    vrai(await attendre(dlg), 'CMP-05 ouvert au clavier');
    vrai(await calme() && $$('canvas', vue()).length === 2, 'CMP-05 aperçu en pages', $$('canvas', vue()).length);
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
      presentee()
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
  await part('fichiers', 'ODT, page web', async () => {
    await ouvrir();
    await sortie('odt');
    vrai(
      $$('canvas', vue()).length === 2 && presentee() === 'manuscrit-fr',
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
    await reglage('remplacements');
    await choisir('accents', 'souligne');
    await coche('guillemetsDroits');
    vrai(
      $('pre', vue()).textContent.includes("L'arrivée") && !$('pre', vue()).textContent.includes('’'),
      'CMP-33 guillemets et apostrophes droits',
      $('pre', vue()).textContent.slice(0, 200)
    );
    await sortie('epub');
    vrai($('.livre u', vue()) && !$('.livre em,.livre i', vue()), 'CMP-33 italique changé en souligné');
    await reglage('remplacements');
    await choisir('accents', 'ecrits');
    await coche('guillemetsDroits');
    vrai(
      $('.livre em,.livre i', vue()) && vue().textContent.includes('L’arrivée'),
      'CMP-33 et retour au texte d’origine'
    );
    await sortie('md');
    await fermer();
  });
  await part('fichiers', 'contenu', async () => {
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
  await part('fichiers', 'structure', async () => {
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
  await part('fichiers', 'sortes, livre, remplacements', async () => {
    await ouvrir();
    await sortie('txt');
    await reglage('sortes');
    await cliche('c-sortes');
    vrai(
      $$('[data-sorte]', dlg()).length >= 4 && !$('.vue', dlg()).checkVisibility(),
      'CMP-06 une petite page par sorte de texte'
    );
    $('[data-sorte=scene]', dlg()).click();
    await dors(60);
    await choisir('ressemble', 'scene-titree');
    vrai(
      vue().textContent.includes('Le bateau\n') && vue().textContent.includes('Le quai\n'),
      'CMP-06 l’association change tout le livre',
      vue().textContent
    );
    await choisir('ressemble', 'scene');
    egal(S.P.manifeste.reglages.compilation?.associations ?? {}, {}, 'CMP-06 plus rien hors de la présentation');
    await presenter('synopsis');
    vrai(
      vue().textContent.includes('Marthe attend.') && !vue().textContent.includes('Marthe attendait'),
      'CMP-07 synopsis du même projet',
      vue().textContent
    );
    await presenter('manuscrit-fr');
    vrai($('.garde', dlg()).hidden, 'CMP-26 revenue à l’origine, la présentation n’est plus « modifiée »');
    await reglage('livre');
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
    await reglage('remplacements', 're_projet');
    vrai(document.activeElement === champ('re_de'), 'CMP-16 le clavier est dans le remplacement neuf');
    remplir(champ('re_de'), 'Marthe');
    remplir(champ('re_par'), 'Jeanne');
    await calme();
    vrai(vue().textContent.includes('Jeanne attendait') && JSON.stringify(await invoke('lire', {
      id: ids[1]
    })).includes('Marthe'), 'CMP-16 remplacement, source intacte');
    await cliche('c-remplacements');
    await accueil();
    egal(valeur('remplacements'), '1 actif', 'la liste dit ce qui est réglé');
    await reglage('remplacements');
    $('.rempl .oter', dlg()).click();
    await reglage('notes');
    await choisir('notes', 'sans');
    vrai(!vue().textContent.includes('trois-mâts'), 'CMP-23 notes retirées');
    champ('notes').focus();
    await choisir('notes', 'page');
    egal(document.activeElement.name, 'notes', 'focus gardé');
    vrai(vue().textContent.includes('trois-mâts'), 'CMP-23 et remises');
    await reglage('table');
    await choisir('table', 'debut');
    vrai(vue().textContent.includes('Table des matières'), 'CMP-22 table au début');
    await choisir('table', '');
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
  await part('ecran', 'cliquer dans le livre', async () => {
    const clic = e => e.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }));
    await ouvrir();
    await sortie('epub');
    await presenter('numerique');
    clic($('article:not([hidden]) [data-e=numero]', vue()));
    await calme();
    egal([
      titre(),
      choisi().length
    ], ['Numéro du chapitre', 1], 'CMP-08 un clic sur le numéro ouvre ses réglages, et l’entoure');
    await choisir('compte', 'MOT');
    remplir(champ('devant'), 'Escale');
    await calme();
    egal(
      $('article:not([hidden]) [data-e=numero]', vue()).textContent.trim(),
      'Escale UN',
      'CMP-10 compte et mot devant'
    );
    await choisir('place', 'dessous');
    vrai(
      $('article:not([hidden]) .ouverture', vue()).textContent.trim().endsWith('UN'),
      'CMP-08 le numéro passe sous le titre'
    );
    $('[data-cle="taille+"]', dlg()).click();
    $('[data-cle="taille+"]', dlg()).click();
    await calme();
    egal([
      champ('taille').value,
      document.activeElement === document.body
    ], ['20', false], 'CMP-08 la taille monte d’un point par clic', champ('taille').value);
    await cliche('c-element');
    vrai(
      !$('.garde', dlg()).hidden && $('.garde', dlg()).textContent.includes('Sobre, modifiée'),
      'CMP-26 « modifiée »'
    );
    // Annuler, rétablir : une rafale se défait d'un coup.
    champ('taille').blur();
    const formulaire = $('form', dlg()),
      clavier = k => formulaire.dispatchEvent(new KeyboardEvent('keydown', {
        key: k,
        ctrlKey: true,
        bubbles: true,
        cancelable: true
      }));
    clavier('z');
    await calme();
    egal(champ('taille').value, '18', 'Ctrl+Z défait la dernière rafale');
    clavier('y');
    await calme();
    egal(champ('taille').value, '20', 'Ctrl+Y la refait');
    clic($('article:not([hidden]) [data-e=corps]', vue()));
    await calme();
    egal(titre(), 'Texte', 'CMP-08 un clic dans le texte ouvre « Texte »');
    egal(champ('te_police').value, '', 'sans police dans le livre : celle de la liseuse');
    await choisir('te_police', 'EB Garamond');
    vrai(
      getComputedStyle($('article:not([hidden]) p', vue())).fontFamily.includes('EB Garamond'),
      'CMP-08 la police choisie paraît dans la page'
    );
    await accueil();
    egal([
      valeur('texte'),
      valeur('fichier')
    ], ['EB Garamond, justifié', 'Table des matières, police incluse'], 'la liste suit');
    await reglage('ouvertures');
    egal($$('[data-tuile]', dlg()).length, 8, 'CMP-08 huit ouvertures toutes faites');
    await tuile('ornement');
    vrai(
      $('article:not([hidden]) [data-e=ornement] svg', vue()) && $('article:not([hidden]) .lettrine', vue()),
      'CMP-08 « Ornement » : un dessin et une lettrine'
    );
    egal($('[data-tuile=ornement]', dlg()).getAttribute('aria-pressed'), 'true', 'l’ouverture choisie est marquée');
    await cliche('c-ouverture');
    clic($('article:not([hidden]) [data-e=ornement]', vue()));
    await calme();
    egal(titre(), 'Ornement', 'CMP-08 un clic sur l’ornement');
    await tuile('losange');
    await viser(window.__racine + '/essais/corpus/carte.png');
    $('[data-tuile="+"]', dlg()).click();
    await attendre(() => $('article:not([hidden]) [data-e=ornement] img', vue()), 8000);
    vrai($('article:not([hidden]) [data-e=ornement] img', vue()), 'CMP-08 une image à soi pour ornement');
    await viser(null);
    $('[data-cle="puce:espaces"]', dlg()).click();
    await dors(40);
    remplir(champ('blancs'), '7', 'change');
    await calme();
    $('[data-cle="puce:debut"]', dlg()).click();
    await dors(40);
    $('[data-cle="lettrine:non"]', dlg()).click();
    await calme();
    vrai(!$('article:not([hidden]) .lettrine', vue()), 'CMP-08 sans lettrine');
    await reglage('scenes');
    await tuile('fleuron');
    vrai($('article:not([hidden]) [data-e=separateur] svg', vue()), 'CMP-08 un fleuron entre deux scènes');
    clic($('article:not([hidden]) [data-e=separateur]', vue()));
    await calme();
    egal(titre(), 'Entre deux scènes', 'CMP-08 un clic sur le fleuron');
    remplir(champ('autreSigne'), '~ ~');
    await calme();
    egal($('article:not([hidden]) [data-e=separateur]', vue()).textContent, '~ ~', 'CMP-08 un signe à soi');
    await tuile('vague');
    await reglage('fichier');
    remplir(champ('css'), 'p.corps { color: #123456 } ???');
    await calme();
    vrai(
      $('[data-code=css_invalide]', dlg()),
      'CMP-08 feuille fautive : dite, et laissée de côté',
      $('.alertes', dlg()).textContent
    );
    remplir(champ('css'), 'p.corps { color: #123456 }');
    await calme();
    vrai(!$('.alertes', dlg()).textContent, 'CMP-08 corrigée', $('.alertes', dlg()).textContent);
    egal(
      getComputedStyle($('article:not([hidden]) p.corps', vue())).color,
      'rgb(18, 52, 86)',
      'CMP-08 la feuille ajoutée se voit'
    );
    await cliche('c-fichier');
    vrai(await produire('orne.epub'), 'CMP-08 EPUB orné écrit');
    await ouvrir();
    await accueil();
    egal([
      valeur('scenes'),
      $('.garde', dlg()).hidden
    ], ['Vague', false], 'CMP-26 les réglages non enregistrés restent dans le projet');
    $('[data-cle=fo_revenir]', dlg()).click();
    await calme();
    egal([valeur('scenes'), $('.garde', dlg()).hidden], ['Blanc', true], 'CMP-26 retour à la présentation d’origine');
    bouton('Annuler', $('#avis')).click();
    await calme();
    egal(valeur('scenes'), 'Vague', 'CMP-26 et ce retour s’annule');
    $('[data-cle=fo_revenir]', dlg()).click();
    await calme();
    await fermer();
  });
  await part('pages', 'feuilleter', async () => {
    const [a, b1, b2, , d] = ids, ici = () => $('.docu.ici', dlg())?.dataset.id;
    await ouvrir();
    await sortie('epub');
    $(`.docu[data-id="${d}"] button`, dlg()).click();
    await calme();
    vrai(
      ici() === d && $('article:not([hidden])', vue()).textContent.includes('Le départ'),
      'un clic sur un chapitre y mène',
      ici()
    );
    egal($('.ou', dlg()).textContent.includes('Le départ'), true, 'le pied dit où l’on est');
    $(`.docu[data-id="${b2}"] button`, dlg()).click();
    await calme();
    egal(ici(), b2, 'un clic sur une scène la montre');
    $('[data-cle=co_recule]', dlg()).click();
    await calme();
    vrai(ici() !== b2, 'page précédente');
    $('.vue', dlg()).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await calme();
    egal(ici(), a, 'page suivante au clavier');
    $('[data-cle="appareil:telephone"]', dlg()).click();
    await calme();
    vrai($$('.feuille', vue()).length === 1, 'vu comme sur un téléphone');
    await cliche('c-telephone');
    $('[data-cle="appareil:liseuse"]', dlg()).click();
    await sortie('pdf');
    await attendre(() => / sur \d+$/.test($('.ou', dlg()).textContent), 9000);
    vrai(
      /^Pages? \d+( et \d+)? sur \d+$/.test($('.ou', dlg()).textContent),
      'CMP-05 numéros de page du livre entier',
      $('.ou', dlg()).textContent
    );
    $(`.docu[data-id="${d}"] button`, dlg()).click();
    await calme();
    await attendre(() => ici() === d, 3000);
    egal(ici(), d, 'dans le livre imprimé aussi');
    // Le même endroit se désigne en cliquant dans la page dessinée.
    await reglage('ouvertures', 'ou_detail');
    await attendre(() => choisi().length, 5000);
    const r = choisi()[0].getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    await accueil();
    vue().elementFromPoint(x, y).dispatchEvent(new MouseEvent('click', {
      bubbles: true,
      composed: true,
      clientX: x,
      clientY: y
    }));
    await calme();
    egal(titre(), 'Numéro du chapitre', 'CMP-08 un clic dans la page imprimée');
    await fermer();
    void b1;
  });
  await part('pages', 'fenêtre étirée', async () => {
    // La zone du livre change de taille pendant qu'un PDF arrive : c'est toujours le dernier livre qui se montre.
    await ouvrir();
    await sortie('pdf');
    await presenter('livre');
    await reglage('page', 'puce:texte');
    const empreinte = () => $$('canvas[data-page]', vue()).map(k => {
      const { data } = k.getContext('2d').getImageData(0, 0, k.width, k.height);
      let n = 0;
      for (let i = 0; i < data.length; i += 16) n = (n * 31 + data[i]) | 0;
      return n;
    }).join(), stable = async () => { await calme(); await dors(260); return empreinte(); };
    const petit = await stable(), rates = [];
    remplir(champ('corps'), '14', 'change');
    const grand = await stable();
    vrai(petit && grand && petit !== grand, 'fenêtre étirée : deux tailles de texte se distinguent');
    for (let k = 0; k < 14; k++) {
      const v = k % 2 ? '14' : '11';
      remplir(champ('corps'), v, 'change');
      await dors(60 + k * 25);
      const z = $('.vue', dlg());
      z.style.marginBottom = '1px';
      await dors(100);
      z.style.marginBottom = '';
      if (await stable() !== (v === '14' ? grand : petit)) rates.push(k);
    }
    egal(rates, [], 'fenêtre étirée pendant un rendu : le nouveau livre se montre toujours');
    // Un clic dans la liste, à n'importe quel moment d'un rendu, mène où l'on a demandé.
    const [a, , b2, , d] = ids, perdus = [];
    for (let k = 0; k < 16; k++) {
      const x = [a, d, b2][k % 3];
      remplir(champ('corps'), k % 2 ? '14' : '11', 'change');
      await dors(120 + k * 14);
      $(`.docu[data-id="${x}"] button`, dlg()).click();
      await stable();
      if ($('.docu.ici', dlg())?.dataset.id !== x) perdus.push(k);
    }
    egal(perdus, [], 'un clic pendant un rendu n’est jamais perdu');
    // Un dessin manqué ne reste pas à l'écran : la page se redessine quand on y revient.
    remplir(champ('corps'), '14', 'change');
    await calme();
    $(`.docu[data-id="${a}"] button`, dlg()).click();
    const bon = await stable(), P2 = CanvasRenderingContext2D.prototype, vrais = P2.save;
    remplir(champ('corps'), '11', 'change');
    await stable();
    let manques = 0;
    P2.save = () => { manques++; throw new Error('dessin refusé'); };
    try { remplir(champ('corps'), '14', 'change'); await stable(); } finally { P2.save = vrais; }
    vrai(manques > 1 && empreinte() !== bon, 'dessin manqué provoqué', manques);
    $(`.docu[data-id="${d}"] button`, dlg()).click();
    await stable();
    $(`.docu[data-id="${a}"] button`, dlg()).click();
    egal(await stable(), bon, 'dessin manqué : la page se redessine quand on y revient');
    await fermer();
  });
  await part('ecran', 'page, bandes', async () => {
    await ouvrir();
    await sortie('pdf');
    await presenter('livre');
    await reglage('page');
    const compte = async () => {
      await dors(900);
      await attendre(() => /^\d+ page/.test($('.nbpages b', dlg()).textContent), 12000);
      return parseInt($('.nbpages b', dlg()).textContent, 10);
    }, n = await compte();
    vrai(n > 3 && $$('.marge', vue()).length >= 4, 'CMP-12 marges tracées, pages comptées', [
      n,
      $$('.marge', vue()).length
    ]);
    await cliche('c-page');
    remplir(champ('haut'), '60', 'change');
    remplir(champ('bas'), '60', 'change');
    remplir(champ('corps') ?? champ('interieur'), '40', 'change');
    await calme();
    vrai(await compte() >= n, 'CMP-12 le compte suit les réglages');
    await choisir('papier', 'pa_poche');
    vrai($('.compil', dlg()).textContent.includes('108') || champ('papier').value === 'pa_poche', 'CMP-12 papier');
    await reglage('bandes');
    egal($$('.elements button', dlg()).length, 3, 'CMP-12 haut, bas, pages du début');
    await choisir('gauche', 'auteur');
    await choisir('droite', 'livre');
    await choisir('place', 'dehors');
    const e = () => S.P && $('[name=droite]', dlg()).value;
    egal([
      champ('gauche').value,
      e(),
      champ('place').value
    ], ['auteur', 'livre', 'dehors'], 'CMP-12 page de gauche, page de droite');
    champ('filet').click();
    await calme();
    await cliche('c-bandes');
    $('[data-cle=bd_composer]', dlg()).click();
    await dors(60);
    vrai(
      $$('.variables code', dlg()).length > 20 && $$('.trois input', dlg()).length === 12,
      'CMP-15 variables listées, douze places'
    );
    await cliche('c-composer');
    await accueil();
    $('[data-cle=fo_revenir]', dlg()).click();
    await calme();
    await fermer();
  });
  await part('galerie', 'galerie', async () => {
    await ouvrir();
    await sortie('pdf');
    await presenter('manuscrit-fr');
    const avec = f => S.P.manifeste.reglages.compilation?.formats?.[f], ouvreGalerie = async () => {
      await accueil();
      $('.presentee', dlg()).click();
      await dors(80);
    }, tuiles = () => $$('.presentations button', dlg()), { formats } = await invoke('formats'),
      livrees = formats.filter(f => f.integre);
    await ouvreGalerie();
    egal(titre(), 'Présentation', 'CMP-26 la carte ouvre la galerie');
    egal(
      tuiles().map(b => b.dataset.tuile).sort(),
      formats.map(f => f.id).sort(),
      'CMP-26 toutes les présentations y sont'
    );
    egal($$('.presentations [aria-pressed=true]', dlg()).map(b => b.dataset.tuile), [
      'manuscrit-fr'
    ], 'CMP-26 celle qui sert est marquée');
    vrai(
      tuiles().every(b => b.title && !b.title.startsWith('fd_')),
      'CMP-26 chacune dit ce qu’elle est',
      tuiles().map(b => b.title)
    );
    const faux = tuiles().filter(b => {
      const f = formats.find(x => x.id === b.dataset.tuile),
        r = $('.maquettine', b).getBoundingClientRect(), q = b.getBoundingClientRect();
      return Math.abs(r.width / r.height - f.page.largeur / f.page.hauteur) > .015
        || r.right > q.right
        || r.left < q.left;
    }).map(b => b.dataset.tuile);
    egal(faux, [], 'CMP-26 les miniatures ont la forme du papier, et tiennent dans leur case');
    // Aucun style d'ailleurs ne s'invite dans une miniature : ni fond, ni trait, ni ombre.
    const intrus = $$('.maquettine *', dlg()).filter(e => {
      const c = getComputedStyle(e);
      return !e.closest('svg') && (c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.boxShadow !== 'none'
        || c.color !== 'rgb(22, 22, 22)' && e.closest('.surlisiere'));
    }).map(e => e.className);
    egal(intrus, [], 'CMP-26 miniatures sans rien qui vienne d’un autre écran');
    await cliche('c-galerie');
    // Chaque livre livré, tel qu'il sort : sa page, et une ouverture que l'écran reconnaît.
    const ouvertures = {
      classique: 'classique',
      moderne: 'gauche',
      orne: 'ornement',
      poche: 'filets',
      grands: 'grand'
    },
      vus = [];
    for (const f of livrees) {
      await ouvreGalerie();
      $(`.presentations [data-tuile="${f.id}"]`, dlg()).click();
      await calme();
      const k = $('canvas', vue()), forme = k.width / k.height;
      if (Math.abs(forme - f.page.largeur / f.page.hauteur) > .015) vus.push([f.id, 'page', forme]);
      if ($('.presentations [aria-pressed=true]', dlg())?.dataset.tuile !== f.id) vus.push([f.id, 'marque']);
      if ($('.alertes', dlg()).textContent) vus.push([f.id, $('.alertes', dlg()).textContent]);
      await cliche(`c-presentation-${f.id}`);
      if (!ouvertures[f.id]) continue;
      await reglage('ouvertures');
      const m = $('.vignettes.ouvertures [aria-pressed=true]', dlg())?.dataset.tuile;
      if (m !== ouvertures[f.id]) vus.push([f.id, 'ouverture', m]);
    }
    egal(vus, [], 'CMP-26 chaque présentation donne sa page et son ouverture');
    await presenter('orne');
    await presenter('poche');
    await touche('z', CT);
    await calme();
    egal(presentee(), 'orne', 'CMP-26 Ctrl+Z rend la présentation d’avant');
    await touche('y', CT);
    await calme();
    egal(presentee(), 'poche', 'CMP-26 et Ctrl+Y la reprend');
    await presenter('orne');
    await sortie('docx');
    await presenter('manuscrit-us');
    await sortie('epub');
    egal(presentee(), 'numerique', 'CMP-26 la liseuse a la sienne');
    await reglage('ouvertures');
    await tuile('filets');
    await sortie('pdf');
    await accueil();
    egal(presentee(), 'orne', 'CMP-26 le PDF a gardé la sienne');
    await presenter('numerique');
    await reglage('ouvertures');
    egal(
      $('.vignettes.ouvertures [aria-pressed=true]', dlg())?.dataset.tuile,
      'filets',
      'CMP-26 réglée pour la liseuse, elle l’est aussi en PDF'
    );
    await accueil();
    $('[data-cle=fo_revenir]', dlg()).click();
    await calme();
    await presenter('orne');
    await fermer();
    egal([
      avec('pdf'),
      avec('docx'),
      avec('epub')
    ], ['orne', 'manuscrit-us', 'numerique'], 'CMP-26 retenues avec le livre');
    await ouvrir();
    await sortie('docx');
    await presenter('manuscrit-fr');
    await sortie('pdf');
    await presenter('manuscrit-fr');
    await fermer();
  });
  await part('galerie', 'présentations', async () => {
    const siennes = () => invoke('formats').then(r => r.formats.filter(x => !x.integre)), n = 'Mon poche';
    await ouvrir();
    await sortie('pdf');
    await presenter('manuscrit-fr');
    const combien = async () => {
      $('.presentee', dlg()).click();
      await dors(60);
      const k = $$('.presentations button', dlg()).length;
      await accueil();
      return k;
    }, nommee = () => $('.presentee b', dlg()).textContent, avant = await combien();
    await reglage('page');
    champ('papier').focus();
    await choisir('papier', 'pa_poche');
    egal(document.activeElement.name, 'papier', 'focus gardé après réaffichage');
    $('[data-cle="puce:texte"]', dlg()).click();
    await dors(60);
    egal(
      [champ('te_police').value, champ('te_titres').value, $('optgroup option', champ('te_police')).value],
      ['Times New Roman', '', 'EB Garamond'],
      'PRF-14 à la compilation aussi, Garamond en tête'
    );
    await choisir('te_police', 'Liberation Sans');
    remplir(champ('corps'), '9', 'change');
    await calme();
    await reglage('ouvertures', 'ou_detail');
    $('[data-cle=el_brut]', dlg()).click();
    await dors(40);
    remplir(champ('prefixe'), 'Escale {n:Mot}\n');
    await calme();
    await cliche('c-format');
    $('[data-cle=fo_enregistrer]', dlg()).click();
    await attendre(() => $$('dialog').length === 2);
    remplir($$('dialog')[1].querySelector('input'), n);
    $$('dialog')[1].querySelector('.fort').click();
    await attendre(async () => (await siennes()).length === 1);
    await accueil();
    await calme();
    egal(
      [
        await combien(),
        nommee(),
        $('.garde', dlg()).hidden
      ],
      [avant + 1, n, true],
      'CMP-26 présentation créée depuis une livrée'
    );
    vrai(await produire('poche.pdf'), 'CMP-26 compilé avec elle');
    const f = Object.values(S.P.manifeste.reglages.compilation.copies);
    egal([f.length, f[0]?.nom, f[0]?.page.largeur], [1, n, 108], 'CMP-26 copie gardée par le projet');
    egal((await siennes()).at(-1).nom, n, 'CMP-26 disponible pour tous les projets');
    await ouvrir();
    await reglage('page');
    await choisir('papier', 'pa_a5');
    $('[data-cle=fo_enregistrer]', dlg()).click();
    await dors(60);
    bouton(`Mettre à jour « ${n} »`, $('.menu')).click();
    await attendre(async () => (await siennes())[0].page.largeur === 148);
    egal((await siennes()).map(x => [x.nom, x.page.largeur]), [
      [n, 148]
    ], 'CMP-26 présentation personnelle modifiée sur place');
    await viser(`${D}/poche.catulla-format`);
    await gerer('Exporter…');
    await dors(300);
    await gerer('Importer…');
    await calme();
    const l = await siennes();
    vrai(l.length === 2 && JSON.stringify({
      ...l[0],
      id: ''
    }) === JSON.stringify({ ...l[1], id: '' }), 'CMP-27 aller-retour identique', l.length);
    await gerer('Supprimer…');
    await attendre(() => $$('dialog').length === 2);
    $$('dialog')[1].querySelector('.fort').click();
    await calme();
    egal((await siennes()).length, 1, 'CMP-26 supprimée');
    egal(presentee(), 'manuscrit-fr', 'CMP-26 retour à la présentation livrée');
    await sortie('txt');
    await presenter((await siennes())[0].id);
    vrai(vue().textContent.includes('Escale Un'), 'CMP-10 « Un, Deux, Trois »', vue().textContent.slice(0, 300));
    await fermer();
    for (const x of await siennes()) await invoke('format_supprimer', { id: x.id });
    await ouvrir();
    vrai(
      nommee() === n && vue().textContent.includes('Escale Un'),
      'CMP-26 présentation absente : reprise de la copie du projet'
    );
    await gerer('Dupliquer');
    await attendre(async () => (await siennes()).length === 1);
    await calme();
    egal((await siennes())[0].nom, `${n} (copie)`, 'CMP-26 dupliquée');
    await gerer('Renommer');
    await attendre(() => $$('dialog').length === 2);
    remplir($$('dialog')[1].querySelector('input'), 'Autre');
    $$('dialog')[1].querySelector('.fort').click();
    await attendre(async () => (await siennes())[0].nom === 'Autre');
    egal((await siennes())[0].nom, 'Autre', 'CMP-26 renommée');
    for (const x of await siennes()) await invoke('format_supprimer', { id: x.id });
    await presenter('manuscrit-fr');
    await fermer();
  });
  await part('galerie', 'sorte nouvelle', async () => {
    const [, b1] = ids, avant = structuredClone(S.P.manifeste.reglages.typesSection);
    await ouvrir();
    await sortie('epub');
    await presenter('numerique');
    await reglage('sortes');
    $('[data-sorte=scene]', dlg()).click();
    await dors(60);
    $('[data-cle=se_nouvelle]', dlg()).click();
    await attendre(() => $$('dialog').length === 2);
    remplir($$('dialog')[1].querySelector('input'), 'Lettre');
    $$('dialog')[1].querySelector('.fort').click();
    await attendre(() => titre() === 'Lettre');
    egal(champ('ressemble').value, 'scene', 'CMP-06 une sorte neuve part de celle que l’on regardait');
    const y = S.P.manifeste.reglages.typesSection.find(x => x.nom === 'Lettre').id;
    $('[data-cle="graisse:italique"]', dlg()).click();
    await dors(40);
    remplir(champ('retrait'), '12', 'change');
    await calme();
    vrai(
      $('.reglage .corps', dlg()).textContent.includes('puis réglée à part'),
      'CMP-06 elle a maintenant ses réglages'
    );
    remplir($(`.docu[data-id="${b1}"] select`, dlg()), y, 'change');
    await calme();
    egal($(`[data-sorte="${y}"] small`, dlg()).textContent, '1 texte', 'CMP-06 un texte la porte');
    await cliche('c-sorte');
    const p = [...vue().querySelectorAll('p.corps')].find(e => e.textContent.includes('Marthe attendait')),
      q = [...vue().querySelectorAll('p.corps')].find(e => e.textContent.includes('Le quai était'));
    egal([
      getComputedStyle(p).fontStyle,
      getComputedStyle(q).fontStyle
    ], ['italic', 'normal'], 'CMP-06 elle seule change');
    await accueil();
    $('[data-cle=fo_revenir]', dlg()).click();
    await calme();
    remplir($(`.docu[data-id="${b1}"] select`, dlg()), '', 'change');
    await calme();
    await fermer();
    S.P.manifeste = await invoke('regler', { reglages: { typesSection: avant } });
  });
  await part('galerie', 'couverture', async () => {
    await ouvrir();
    await sortie('epub');
    await reglage('fichier');
    await viser(window.__racine + '/essais/corpus/carte.png');
    remplir(champ('couverture'), '+', 'change');
    await attendre(() => !['', '+'].includes(champ('couverture').value));
    await calme();
    const im = champ('couverture').value;
    vrai(fiche(im)?.genre === 'media' && !$('.alertes', dlg()).textContent, 'CMP-20 couverture choisie dans l’écran', [
      im,
      $('.alertes', dlg()).textContent
    ]);
    for (let i = 0; i < 12 && !$('.couv:not([hidden])', vue()); i++) {
      $('[data-cle=co_recule]', dlg()).click();
      await dors(120);
    }
    vrai(
      $('.couv:not([hidden]) img', vue()) && $('.ou', dlg()).textContent === 'Couverture',
      'CMP-20 la couverture ouvre l’aperçu',
      $('.ou', dlg()).textContent
    );
    await cliche('c-couverture');
    vrai(await produire('couvert.epub'), 'CMP-20 EPUB écrit avec sa couverture');
    await ouvrir();
    await reglage('fichier');
    egal(champ('couverture').value, im, 'CMP-20 couverture retrouvée');
    await choisir('couverture', '');
    await fermer();
  });
  await part('fichiers', 'PRF-02', async () => {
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
  await part('fichiers', 'erreurs', async () => {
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
  await part('fichiers', 'type nouveau', async () => {
    const [a, b1] = ids, avant = structuredClone(S.P.manifeste.reglages.typesSection);
    S.P.manifeste = await invoke('regler', {
      reglages: { typesSection: [...avant, { id: 't-lettre', nom: 'Lettre' }] }
    });
    await K.modifier([b1], () => ({ typeSection: 't-lettre' }));
    await ouvrir();
    await sortie('txt');
    await presenter('manuscrit-fr');
    const al = () => $('.alertes [data-code=type_sans_mise_en_page]', dlg());
    vrai(
      al()?.textContent.includes('« Lettre »'),
      'CMP-36 type sans mise en page signalé',
      $('.alertes', dlg()).textContent
    );
    $('button', al()).click();
    await dors(80);
    vrai(
      $(
        '[data-sorte=t-lettre]',
        dlg()
      ).checkVisibility() && $('.reglage .corps', dlg()).contains(document.activeElement),
      'CMP-36 « Voir » mène au réglage'
    );
    $('[data-sorte=t-lettre]', dlg()).click();
    await dors(60);
    await choisir('ressemble', 'scene');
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
  await part('ecran', 'petite fenêtre', async () => {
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
