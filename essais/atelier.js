// Essais des outils d'atelier : styles du projet, modèles, historique d'écriture, séparateurs, filtre, mode focus.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, para, planter, remplir, bouton, cliche, boite, fort, fin, partie, pret, rac, rang, fiche, fils, CT, AL, MA } = outils();
  await pret();
  const reg = () => S.P.manifeste.reglages,
    change = x => x.dispatchEvent(new Event('change', { bubbles: true })), choisir = (x, v) => {
      x.value = v;
      change(x);
    },
    entree = n => $$('.menu').at(-1) && [
      ...$$('.menu').at(-1).querySelectorAll('button')
    ].find(b => b.querySelector('span').textContent === n),
    geste = c => $(`dialog [data-cle=${c}]`), der = () => $$('dialog').at(-1), css = e => getComputedStyle(e);
  const ferme = async () => {
    der()?.dispatchEvent(new Event('fermer'));
    await dors(80);
  }, valider = async () => { der().querySelector('.fort').click(); await dors(180); }, dossier = window.__dossier;
  const p0 = (style, ...c) => ({ type: 'paragraphe', attrs: { style }, content: c }),
    tx = (t, ...marks) => ({ type: 'text', text: t, ...(marks.length ? { marks } : {}) });

  let ch, un, deux, lettre, pensee;
  await partie('EDT-05', async () => {
    [
      ch, un, deux
    ] = await planter(rac().manuscrit, [
      [
        'Chapitre',
        {},
        [
          [
            'Un',
            {
              contenu: [
                para('Premier paragraphe du chapitre.'),
                para('Une phrase citée.', 'citation'),
                para('Suite du texte.')
              ]
            }
          ],
          [
            'Deux',
            { contenu: [para('Autre citation.', 'citation'), para('Fin.')], notes: [para('Note citée.', 'citation')] }
          ]
        ]
      ]
    ]);
    await K.ouvrir(un);
    const ed = K.volets[0].ed;
    ed.aller({ doc: un, pos: 2 });
    K.lancer('styles_projet');
    vrai(await boite(), 'EDT-05 boîte ouverte');
    vrai(await attendre(() => [
      ...der().querySelectorAll('[data-style=citation] small')
    ].some(s => s.textContent === '3')), 'EDT-05 nombre de passages de chaque style, notes comprises');
    $('dialog [data-style=citation]').click();
    const avant = $$('.apercu-style p')[1].style.marginLeft;
    remplir($('.allure [name=gauche]'), '5');
    vrai($$('.apercu-style p')[1].style.marginLeft === '5em' && avant === '2.2em', 'EDT-05 aperçu suivi à la frappe');
    vrai($('.allure [name=italique]').checked === false, 'EDT-05 valeurs de départ montrées');
    $('.allure [name=italique]').click();
    await cliche('styles');
    await valider();
    egal(reg().styles, [
      { id: 'citation', allure: { gauche: 5, italique: true } }
    ], 'EDT-05 le projet ne garde que ce qui change');
    const c = $$('.zone p[data-style=citation]')[0];
    vrai(
      css(c).fontStyle === 'italic' && Math.abs(parseFloat(css(c).marginLeft) - 5 * parseFloat(css(c).fontSize)) < 1,
      'EDT-05 redéfinir un style : les passages suivent',
      css(c).marginLeft
    );
    const sain = $$('.zone p[data-style=corps]')[0];
    vrai(css(sain).fontStyle === 'normal', 'EDT-05 les autres styles ne bougent pas');
    // Un style neuf, tiré de la citation.
    K.lancer('styles_projet');
    await boite();
    $('dialog [data-style=citation]').click();
    geste('sy_ajouter_par').click();
    vrai(
      document.activeElement.name === 'nom' && $('.allure [name=base]').value === 'citation',
      'EDT-05 nouveau style : part du style choisi, nom sous le curseur'
    );
    remplir($('.allure [name=nom]'), 'Lettre');
    $('.allure [name=gras]').click();
    geste('sy_ajouter_car').click();
    remplir($('.allure [name=nom]'), 'Pensée');
    vrai(
      !$('.allure [name=gauche]') && !$('.allure [name=base]') && $('.allure [name=italique]').checked,
      'EDT-05 style de mots : ni retrait ni alinéa'
    );
    await cliche('styles-mots');
    await valider();
    lettre = reg().styles.find(s => s.nom === 'Lettre').id;
    pensee = reg().styles.find(s => s.nom === 'Pensée').id;
    vrai([
      ...$('#style').options
    ].some(o => o.value === lettre && o.textContent === 'Lettre'), 'EDT-05 proposé au pied');
    ed.aller({ doc: un, pos: 2 });
    await dors(60);
    choisir($('#style'), lettre);
    await dors(80);
    const l = $('.zone p[data-style="' + lettre + '"]');
    vrai(
      l && css(l).fontWeight === '600' && css(l).fontStyle === 'italic' && parseFloat(css(l).marginLeft) > 40,
      'EDT-05 un style suit celui dont il part'
    );
    await attendre(() => $('#style').value === lettre);
    vrai($('#style').value === lettre, 'EDT-05 le pied nomme le style du projet');
    const { TextSelection } = { TextSelection: ed.vue.state.selection.constructor }, dernier = $$('.zone p').at(-1);
    const pos = ed.vue.posAtDOM(dernier, 0);
    ed.vue.dispatch(ed.vue.state.tr.setSelection(TextSelection.create(ed.vue.state.doc, pos, pos + 5)));
    ed.vue.focus();
    await attendre(() => !$('#flottante').hidden, 1500);
    $('#flottante [data-c=style]').click();
    await dors(60);
    vrai(
      entree('Lettre') && entree('Pensée') && entree('Styles…'),
      'EDT-05 styles du projet dans la barre près de la sélection'
    );
    entree('Pensée').click();
    await dors(80);
    const s = $('.zone span[data-car]');
    vrai(s?.textContent === 'Suite' && css(s).fontStyle === 'italic', 'EDT-05 style de mots posé');
    ed.vue.dispatch(ed.vue.state.tr.setSelection(TextSelection.create(ed.vue.state.doc, pos + 5)));
    await taper('x');
    vrai($('.zone span[data-car]').textContent === 'Suitex', 'EDT-05 la frappe continue dans le style');
    await touche('F10');
    await dors(60);
    entree('Format').click();
    await dors(150);
    entree('Style de paragraphe').click();
    await dors(150);
    vrai(entree('Lettre') && entree('Pensée'), 'EDT-05 styles du projet au menu Format');
    $$('.menu').at(-1).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await dors(50);
    $('.menu')?.fin?.();
    await dors(50);
    await K.enregistrer();
    const lu = await invoke('lire', { id: un });
    vrai(
      lu[0].attrs.style === lettre && lu[2].content[0].marks[0].attrs.id === pensee,
      'EDT-05 enregistré sous son identifiant'
    );
    vrai((await K.chercher(), true) && fiche(un).mots > 0, 'EDT-05 le document se compte comme avant');
  });
  await partie('EDT-06', async () => {
    await K.ouvrir(un);
    K.volets[0].ed.aller({ doc: un, pos: 2 });
    await dors(60);
    K.lancer('style_chercher');
    await boite();
    vrai($('dialog [name=style]').value === lettre, 'EDT-06 part du style sous le curseur');
    choisir($('dialog [name=style]'), 'citation');
    choisir($('dialog [name=ou]'), 'projet');
    egal($$('.passages .docu').map(x => x.textContent), ['Un', 'Deux'], 'EDT-06 passages rangés par document');
    vrai(
      $$('.passages .occ').length === 3 && /^3 passages, 3 choisis/.test($('dialog [role=status]').textContent),
      'EDT-06 tous les passages d’un style trouvés',
      $('dialog [role=status]').textContent
    );
    await cliche('style-chercher');
    $$('.passages .occ button')[1].click();
    await attendre(() => K.etat().courant === deux);
    await dors(200);
    const e = K.volets[0].ed.vue.state;
    vrai(
      !$('dialog') && K.etat().courant === deux && e.doc.textBetween(
        e.selection.from,
        e.selection.to
      ) === 'Autre citation.',
      'EDT-06 un clic y mène et le choisit',
      e.doc.textBetween(e.selection.from, e.selection.to)
    );
    K.lancer('style_chercher');
    await boite();
    vrai($('dialog [name=style]').value === 'citation', 'EDT-06 style du passage atteint');
    choisir($('dialog [name=ou]'), 'projet');
    $$('.passages .occ input')[0].click();
    vrai(/2 choisis/.test($('dialog [role=status]').textContent), 'EDT-06 un passage écarté');
    choisir($('dialog [name=vers]'), lettre);
    await valider();
    await attendre(() => K.volets[0].ed.vue.state.doc.firstChild.firstChild.attrs.style === lettre);
    const [a, b] = await invoke('lire_plusieurs', { ids: [un, deux] });
    egal([
      a.contenu[1].attrs.style,
      b.contenu[0].attrs.style,
      b.notes[0].attrs.style
    ], ['citation', lettre, lettre], 'EDT-06 les passages choisis changent, l’autre reste');
    await K.annulerOp();
    await dors(120);
    egal((await invoke('lire_plusieurs', {
      ids: [deux]
    }))[0].contenu[0].attrs.style, 'citation', 'EDT-06 annulable d’un coup');
    K.lancer('style_chercher');
    await boite();
    choisir($('dialog [name=style]'), pensee);
    vrai(
      $('.passages b')?.textContent === 'Suitex' && $('dialog [name=vers]').options[1].value === '',
      'EDT-06 styles de mots aussi'
    );
    await ferme();
  });
  await partie('EDT-05 suppression', async () => {
    await K.ouvrir(un);
    K.lancer('styles_projet');
    await boite();
    await attendre(() => $(`dialog [data-style="${lettre}"] small`));
    $(`dialog [data-style="${lettre}"]`).click();
    geste('sy_supprimer').click();
    await dors(100);
    vrai(
      $$('dialog').length === 2 && der().querySelector('[name=vers]').value === 'citation',
      'EDT-05 supprimer demande par quoi remplacer'
    );
    await valider();
    vrai(!$(`dialog [data-style="${lettre}"]`), 'EDT-05 retiré de la liste');
    await valider();
    await dors(200);
    egal((await invoke('lire', { id: un }))[0].attrs.style, 'citation', 'EDT-05 ses passages prennent l’autre style');
    vrai(!reg().styles.some(s => s.id === lettre) && ![
      ...$('#style').options
    ].some(o => o.value === lettre), 'EDT-05 plus proposé');
    await K.annulerOp();
    await dors(150);
    const p = $('.zone p');
    vrai(p.dataset.style === lettre && css(p).fontStyle === 'normal', 'EDT-05 un style absent se lit comme du corps');
    K.volets[0].ed.aller({ doc: un, pos: 2 });
    await attendre(() => $('#style').selectedOptions[0]?.textContent === 'Style retiré');
    vrai($('#style').selectedOptions[0]?.textContent === 'Style retiré', 'EDT-05 et le pied le dit');
    K.lancer('style_chercher');
    await boite();
    vrai([
      ...$('dialog [name=style]').querySelectorAll('optgroup')
    ].some(o => o.label === 'Styles retirés du projet'), 'EDT-06 styles retirés retrouvés');
    await ferme();
    K.volets[0].ed.style('corps');
    await K.enregistrer();
  });
  await partie('EDT-08', async () => {
    const autre = dossier + '/Autre.catulla';
    await invoke('enregistrer_sous', { chemin: autre });
    await K.modifier([un], () => ({}));
    const garde = structuredClone(reg().styles);
    // L'autre projet a gardé ses styles ; ici, « Pensée » change et un style s'ajoute.
    K.lancer('styles_projet');
    await boite();
    $(`dialog [data-style="${pensee}"]`).click();
    $('.allure [name=gras]').click();
    await valider();
    vrai(reg().styles.find(s => s.id === pensee).allure.gras === true, 'EDT-08 le projet a sa propre version');
    const lus = await invoke('styles_de', { chemin: autre });
    egal(lus, garde, 'EDT-08 styles de l’autre projet lus');
    vrai(await invoke('styles_de', {
      chemin: dossier
    }).then(() => false, e => e.code === 'pas_un_projet'), 'EDT-08 un dossier quelconque est refusé');
    await invoke('essai_dialogue', { reponse: autre });
    K.lancer('styles_projet');
    await boite();
    geste('sy_reprendre').click();
    vrai(await attendre(() => $$('dialog').length === 2), 'EDT-08 boîte de reprise');
    const lignes = [...der().querySelectorAll('.reprise .item')];
    egal(lignes.length, garde.length, 'EDT-08 tous les styles de l’autre projet');
    const q = lignes.find(x => x.dataset.style === pensee).querySelector('select');
    vrai(
      q && q.value === 'garder' && q.options.length === 3,
      'EDT-08 nom déjà pris : question posée, rien d’écrasé d’office'
    );
    choisir(q, 'deux');
    await cliche('styles-reprise');
    await valider();
    await valider();
    const ps = reg().styles.filter(s => /^Pensée/.test(s.nom ?? ''));
    egal(ps.map(s => [s.nom, !!s.allure.gras]), [['Pensée', true], ['Pensée 2', false]], 'EDT-08 garder les deux');
    vrai(ps[1].id !== pensee, 'EDT-08 identifiant neuf');
    K.lancer('styles_projet');
    await boite();
    await invoke('essai_dialogue', { reponse: autre });
    geste('sy_reprendre').click();
    await attendre(() => $$('dialog').length === 2);
    choisir([
      ...der().querySelectorAll('.reprise .item')
    ].find(x => x.dataset.style === pensee).querySelector('select'), 'remplacer');
    await valider();
    await valider();
    vrai(!reg().styles.find(s => s.id === pensee).allure.gras, 'EDT-08 remplacer : les passages d’ici suivent');
    await K.annulerOp?.();
  });
  const dlg = () => $('dialog.compiler'), vue = () => $('.vue', dlg()).shadowRoot, calme = async () => {
    await dors(300);
    return attendre(() => dlg() && !$('.vue', dlg()).hasAttribute('aria-busy') && vue().childElementCount > 1, 12000);
  }, ouvrirC = async () => {
    K.lancer('compiler');
    await attendre(dlg);
    return calme();
  }, fermerC = async () => {
    $('[data-cle=fermer]', dlg()).click();
    await attendre(() => !dlg());
    await dors(200);
  }, sortieC = async s => { $(`[data-sortie=${s}] input`, dlg()).click(); await calme(); };
  await partie('CMP-31', async () => {
    const [d] = await planter(rac().manuscrit, [
      ['Rendu', {}, [['Lettres', { contenu: [para('Avant.'), para('Citée au milieu.', 'citation'), para('Après.')] }]]]
    ]);
    await K.modifier(fils(rac().manuscrit).filter(i => i !== d), () => ({ inclureCompilation: false }));
    await ouvrirC();
    await sortieC('epub');
    const cit = () => [...vue().querySelectorAll('p')].find(p => p.textContent === 'Citée au milieu.'),
      marge = () => parseFloat(getComputedStyle(cit()).marginLeft) / parseFloat(getComputedStyle(cit()).fontSize),
      m0 = marge(), presente = () => $('[name=format]', dlg()), sainF = presente().value;
    $('[data-rubrique=texte]', dlg()).click();
    await dors(100);
    $('[data-cle=te_styles]', dlg()).click();
    await dors(100);
    choisir($('[name=styleFormat]', dlg()), 'citation');
    await dors(100);
    remplir($('.compil [name=gauche]', dlg()), '9');
    change($('.compil [name=gauche]', dlg()));
    await calme();
    vrai(Math.abs(marge() - 9) < .2, 'CMP-31 l’aperçu suit la retouche', [m0, marge()]);
    vrai([
      ...$('[name=styleFormat]', dlg()).options
    ].find(o => o.value === 'citation').textContent.endsWith('•'), 'CMP-31 style retouché repéré dans la liste');
    await cliche('format-styles');
    $('[data-cle=fo_enregistrer]', dlg()).click();
    await attendre(() => $$('dialog').length === 2);
    remplir($$('dialog')[1].querySelector('input'), 'Citations larges');
    $$('dialog')[1].querySelector('.fort').click();
    await attendre(async () => (await invoke('formats')).formats.some(x => x.nom === 'Citations larges'));
    for (let k = 0; k < 4 && !presente(); k++) { $('[data-cle=co_retour]', dlg()).click(); await dors(60); }
    await calme();
    const f = presente().value;
    vrai(f !== sainF, 'CMP-31 présentation à soi, la fournie reste intacte');
    choisir(presente(), sainF);
    await calme();
    vrai(Math.abs(marge() - m0) < .2, 'CMP-31 citation en retrait dans cette présentation seulement', marge());
    choisir(presente(), f);
    await calme();
    vrai(Math.abs(marge() - 9) < .2, 'CMP-31 retrouvée avec elle');
    await fermerC();
    K.choisir(fils(d)[0]);
    await K.ouvrir(fils(d)[0]);
    const e = $('.zone p[data-style=citation]');
    vrai(
      Math.abs(parseFloat(css(e).marginLeft) / parseFloat(css(e).fontSize) - 9) > 1,
      'CMP-31 l’éditeur ne change pas'
    );
  });
  await partie('CMP-22', async () => {
    const ed = K.volets[0].ed;
    ed.aller({ doc: ed.ids[0], pos: 2 });
    const st = ed.vue.state;
    ed.vue.dispatch(st.tr.setSelection(st.selection.constructor.create(st.doc, 2, 7)));
    ed.vue.focus();
    K.lancer('commenter');
    await dors(300);
    await taper('Revoir.');
    await dors(100);
    await touche('Escape');
    await dors(200);
    await K.enregistrer();
    const produire = async (nom, avec) => {
      await ouvrirC();
      await sortieC('docx');
      $('[data-rubrique=notes]', dlg()).click();
      await dors(80);
      const c = $('.compil [name=commentaires]', dlg());
      if (c.checked !== avec) c.click();
      await calme();
      await invoke('essai_dialogue', { reponse: `${dossier}/${nom}` });
      $('.fort', dlg()).click();
      await attendre(() => !dlg(), 20000);
      await dors(300);
      return invoke('import_lire', { chemin: `${dossier}/${nom}` });
    };
    const garde = () => /"commentaires":true/.test(JSON.stringify(reg().compilation)),
      a = await produire('avec.docx', true);
    vrai(a.blocs.length && garde(), 'CMP-22 copie de travail écrite, réglage retenu');
    const b = await produire('sans.docx', false);
    vrai(b.blocs.length && !garde() && !JSON.stringify(b).includes('Revoir.'), 'CMP-22 copie propre : rien ne sort');
  });
  await partie('VUE-14', async () => {
    S.P.manifeste = await invoke('regler', {
      reglages: { etiquettes: [{ id: 'e1', nom: 'Marthe', couleur: '#b5483a' }] }
    });
    const [d, a, b, c, sous, e] = await planter(rac().manuscrit, [
      [
        'Filtrer',
        {},
        [
          ['Alpha', { synopsis: 'Le départ du bateau', statut: 'st-2' }],
          ['Beta', { etiquette: 'e1', statut: 'st-2' }],
          ['Gamma', {}],
          ['Dossier', {}, [['Été', { etiquette: 'e1' }]]]
        ]
      ]
    ]);
    K.choisir(d);
    await K.ouvrir(d);
    K.lancer('v_liege');
    await dors(300);
    const v = K.volets[0],
      champ = () => $('.volet.actif [name=filtrer]'),
      compte = () => ($('.volet.actif > .puces.filtres').hidden
        ? ''
        : $('.volet.actif > .puces.filtres small').textContent),
      fichesVues = () => $$('.liege .fiche').map(x => x.dataset.id),
      rangs = () => $$('.plan .rang[data-id]').map(x => x.dataset.id);
    await touche('f', CT);
    await dors(80);
    vrai(document.activeElement === champ(), 'VUE-14 Ctrl+F dans le liège');
    remplir(champ(), 'BATEAU dep');
    await dors(100);
    egal([
      fichesVues(),
      compte()
    ], [[a], '1 fiche sur 4'], 'VUE-14 par texte, titre ou synopsis, sans accents ni ordre');
    remplir(champ(), 'zzz');
    await dors(100);
    egal([
      fichesVues(),
      compte(),
      $('.liege .rien')?.textContent
    ], [[], '0 fiche sur 4', 'Aucun résultat'], 'VUE-14 rien trouvé : le dit');
    remplir(champ(), '');
    await dors(100);
    egal([fichesVues().length, compte()], [4, ''], 'VUE-14 champ vidé : tout revient');
    $('.volet.actif [data-c=affichage]').click();
    await dors(60);
    egal($$('.volet.actif .valeurs button').map(x => x.dataset.valeur), [
      'etiquette=e1', 'statut=st-2'
    ], 'VUE-14 étiquettes et statuts présents proposés d’emblée');
    $('.volet.actif [data-valeur="etiquette=e1"]').click();
    await dors(120);
    egal(fichesVues(), [b], 'VUE-14 un clic suffit');
    $('.volet.actif .puces.filtres [data-filtre="etiquette=e1"]').click();
    await dors(120);
    egal([fichesVues().length, compte()], [4, ''], 'VUE-14 retiré par sa pastille');
    if ($('.volet.actif .panneau').hidden) $('.volet.actif [data-c=affichage]').click();
    await dors(60);
    $('.volet.actif [name=criteres]').click();
    await dors(120);
    await cliche('filtre-menu');
    entree('Statut')?.click();
    await dors(150);
    const st = reg().statuts.find(s => s.id === 'st-2').nom;
    entree(st)?.click();
    await dors(200);
    egal([fichesVues(), compte()], [[a, b], '2 fiches sur 4'], 'VUE-14 par statut');
    vrai($('.volet.actif .puces.filtres button'), 'VUE-14 critère affiché, retirable');
    $$('.menu').forEach(m => m.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await dors(100);
    await cliche('filtre-liege');
    K.lancer('i_fiche');
    await dors(200);
    await cliche('filtre-etroit');
    K.lancer('inspecteur');
    await dors(100);
    await K.modifier([a], () => ({ statut: 'st-1' }));
    await dors(150);
    egal([fichesVues(), compte()], [[b], '1 fiche sur 4'], 'VUE-14 suit les changements');
    K.lancer('v_plan');
    await dors(300);
    egal([rangs(), compte()], [[b], '1 fiche sur 5'], 'VUE-14 même filtre dans le plan, sous-documents compris');
    v.affichage.defiltrer();
    await dors(100);
    remplir(champ(), 'ete');
    await dors(100);
    egal([rangs(), compte()], [[e], '1 fiche sur 5'], 'VUE-14 trouvé à toute profondeur');
    await cliche('filtre-plan');
    $('.volet.actif .plan').focus();
    await touche('f', CT);
    await dors(80);
    await touche('Escape');
    await dors(120);
    vrai(rangs().length === 5 && document.activeElement.closest('.plan'), 'VUE-14 Échap ôte le filtre');
    remplir(champ(), 'ete');
    K.choisir(un);
    await K.ouvrir(un);
    await dors(150);
    K.choisir(d);
    await K.ouvrir(d);
    K.lancer('v_plan');
    await dors(200);
    vrai(champ().value === '' && rangs().length === 5, 'VUE-14 tombe quand le volet montre autre chose');
    K.lancer('v_texte');
    await dors(150);
  });
  await partie('EDT-15', async () => {
    const [d] = await planter(rac().manuscrit, [['Ordre', { contenu: [para('Un'), para('Deux'), para('Trois')] }]]);
    K.choisir(d);
    await K.ouvrir(d);
    const ed = K.volets[0].ed, lu = () => $$('#centre .zone section p').map(p => p.textContent);
    ed.aller({ doc: d, pos: 2 });
    K.volets[0].focus();
    await touche('Down', AL);
    await dors(80);
    egal(lu(), ['Deux', 'Un', 'Trois'], 'EDT-15 Alt+Bas');
    await taper('x');
    egal(lu(), ['Deux', 'xUn', 'Trois'], 'EDT-15 le curseur suit le paragraphe');
    await touche('Up', AL);
    await dors(80);
    egal(lu(), ['xUn', 'Deux', 'Trois'], 'EDT-15 Alt+Haut');
    await touche('z', CT);
    await dors(80);
    egal(lu(), ['Deux', 'xUn', 'Trois'], 'EDT-15 annulable');
    ed.tout?.();
    await touche('a', CT);
    await dors(60);
    K.lancer('trier_paras');
    await dors(80);
    egal(lu(), ['Deux', 'Trois', 'xUn'], 'EDT-15 trier');
    await touche('z', CT);
    await dors(80);
    egal(lu(), ['Deux', 'xUn', 'Trois'], 'EDT-15 tri annulable');
  });
  await partie('FOC', async () => {
    const [d] = await planter(rac().manuscrit, [
      ['Focus', { contenu: [para('Premier paragraphe.'), para('Second paragraphe.')] }]
    ]);
    K.choisir(d);
    await K.ouvrir(d);
    K.volets[0].ed.aller({ doc: d, pos: 2 });
    const F = K.prefs.focus,
      ps = () => $$('.zone section p'),
      larg = () => $('.zone .ProseMirror').getBoundingClientRect().width,
      avant = [larg(), css(ps()[0]).fontSize], fermee = $('#cote').hidden;
    K.lancer('focus');
    await dors(500);
    vrai(css(ps()[1]).color !== css(ps()[0]).color, 'FOC-06 paragraphe voisin estompé');
    await touche('F11');
    await dors(300);
    K.lancer('preferences');
    await boite();
    $('dialog [data-onglet=focus], dialog [data-page=focus]')?.click();
    await dors(120);
    vrai($('dialog [name=focus-pale]')?.checkVisibility(), 'FOC-02 page des préférences');
    $('dialog [name=focus-pale]').click();
    remplir($('dialog [name=focus-largeur]'), '48');
    choisir($('dialog [name=focus-fond]'), 'papier');
    await cliche('pref-focus');
    await ferme();
    await touche('Escape');
    await dors(150);
    egal([F.pale, F.largeur, F.fond], [false, 48, 'papier'], 'FOC-02 réglages retenus');
    K.volets[0].focus();
    K.lancer('focus');
    await dors(600);
    vrai(css(ps()[1]).color === css(ps()[0]).color, 'FOC-06 désactivable', [css(ps()[1]).color, css(ps()[0]).color]);
    vrai(
      larg() > avant[0] * 1.15 && css(document.body).backgroundColor === 'rgb(243, 234, 214)',
      'FOC-02 largeur et fond propres au mode focus',
      [
        avant[0],
        larg(),
        css(document.body).backgroundColor
      ]
    );
    vrai(!$('#cote').checkVisibility(), 'FOC-02 page seule au départ');
    $('#sobre [data-c=inspecteur]').click();
    await dors(250);
    vrai($('#cote').checkVisibility(), 'FOC-02 fiche et notes posées sur la page');
    await cliche('focus-papier');
    K.lancer('i_notes');
    await dors(200);
    K.lancer('inspecteur');
    await dors(200);
    vrai(!$('#cote').checkVisibility(), 'FOC-02 et rangées');
    K.lancer('inspecteur');
    await dors(150);
    await touche('F11');
    await dors(500);
    vrai(
      !document.body.classList.contains('focus')
      && $('#cote').hidden === fermee
      && Math.abs(larg() - avant[0]) < 2
      && css(ps()[0]).fontSize === avant[1]
      && css(document.body).backgroundColor !== 'rgb(243, 234, 214)',
      'FOC-02 au retour, tout est comme avant',
      [
        avant,
        larg(),
        $('#cote').hidden,
        fermee
      ]
    );
    Object.assign(F, { pale: true, largeur: 34, fond: 'atelier' });
  });
  await partie('OBJ-05', async () => {
    const vrai0 = window.Date,
      decale = n => {
        window.Date = class extends vrai0 {
          constructor(...a) { if (a.length) super(...a); else super(vrai0.now() + n * 864e5); }
          static now() { return vrai0.now() + n * 864e5; }
        };
      },
      hist = () => invoke('historique'), clef = n => {
        const d = new vrai0(vrai0.now() + n * 864e5);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(d.getDate()).padStart(2, '0')}`;
      }, ouvrirH = async () => { K.lancer('historique'); await boite(); await dors(150); };
    await K.enregistrer();
    await ouvrirH();
    const h0 = (await hist())[clef(0)] ?? { ecrits: 0, retires: 0, autresEcrits: 0, autresRetires: 0 };
    await fort();
    const [d, e] = await planter(rac().manuscrit, [['Jour un', {}], ['Jour deux', {}]]),
      [f] = await planter(rac().recherche, [['Une note', {}]]);
    K.choisir(d);
    await K.ouvrir(d);
    K.volets[0].focus();
    await taper('un deux trois quatre ');
    await K.enregistrer();
    await ouvrirH();
    let h = (await hist())[clef(0)];
    egal([h.ecrits - h0.ecrits, h.retires - h0.retires], [4, 0], 'OBJ-05 mots écrits comptés');
    await fort();
    const total = h.total;
    await K.operer(() => ({
      nom: 'deplacer',
      arbre: A.deplacer(S.arbre, [d], { parent: rac().recherche, rang: 0 }, Object.values(rac()))
    }));
    await K.enregistrer();
    await ouvrirH();
    h = (await hist())[clef(0)];
    egal(rang(d).parent, rac().recherche, 'OBJ-05 document sorti du manuscrit');
    egal([
      h.ecrits - h0.ecrits,
      h.autresEcrits - h0.autresEcrits
    ], [4, 0], 'OBJ-05 déplacer un document : aucun faux gain');
    await fort();
    await K.annulerOp();
    await dors(100);
    K.choisir(d);
    await K.ouvrir(d);
    K.volets[0].focus();
    await touche('a', CT);
    await touche('x', CT);
    await dors(150);
    K.choisir(e);
    await K.ouvrir(e);
    K.volets[0].focus();
    await touche('v', CT);
    await dors(300);
    await K.enregistrer();
    await ouvrirH();
    h = (await hist())[clef(0)];
    egal(h.ecrits - h.retires - (h0.ecrits - h0.retires), 4, 'OBJ-05 couper et coller : aucun faux gain');
    await fort();
    K.choisir(f);
    await K.ouvrir(f);
    K.volets[0].focus();
    await taper('hors du livre ');
    await K.enregistrer();
    decale(1);
    try {
      K.choisir(e);
      await K.ouvrir(e);
      K.volets[0].focus();
      await touche('End', CT);
      await taper(' lendemain matin ');
      await K.enregistrer();
      await ouvrirH();
      const t = await hist(), a = t[clef(0)], b = t[clef(1)];
      egal([
        a.autresEcrits - h0.autresEcrits,
        b?.ecrits
      ], [3, 2], 'OBJ-05 changement de jour : chacun ses mots, notes à part');
      egal(b.total, total + 2, 'OBJ-05 longueur du manuscrit retenue');
      egal([
        $('.tuile[data-k=hi_aujourdhui] strong').textContent,
        $('.tuile[data-k=hi_serie] strong').textContent
      ], ['+2', '2 jours'], 'OBJ-05 aujourd’hui et série');
      vrai($$('.graphe .barre').length === 30 && $$('.graphe .plein').length >= 2, 'OBJ-05 trente jours');
      const z = $$('.graphe .barre').at(-1);
      z.dispatchEvent(new MouseEvent('mouseenter'));
      await dors(60);
      vrai(
        !$('.bullebarre').hidden && $('.bullebarre').textContent.includes('2 écrits'),
        'OBJ-05 détail au survol',
        $('.bullebarre').textContent
      );
      await cliche('historique');
      $('dialog [data-cle=hi_tout]').click();
      await dors(60);
      $('.histo summary').click();
      await dors(60);
      egal($$('.histo tr[data-jour]').map(x => x.dataset.jour), [
        clef(1),
        clef(0)
      ], 'OBJ-05 tableau, le plus récent d’abord');
      vrai([
        ...$$('.histo tr[data-jour]')[1].children
      ].at(1).textContent === String(a.ecrits + a.autresEcrits), 'OBJ-05 tout le projet compté');
      $('dialog [data-cle=hi_mois]').click();
      await dors(60);
      egal($$('.graphe .barre').length, 12, 'OBJ-05 douze mois');
      await cliche('historique-mois');
      await invoke('essai_dialogue', { reponse: dossier + '/suivi' });
      $('dialog [data-cle=hi_exporter]').click();
      await dors(400);
      vrai($('#avis').textContent.includes('suivi.csv'), 'OBJ-05 export CSV', $('#avis').textContent);
      await fort();
    } finally { window.Date = vrai0; }
  });
  await fin();
})();
