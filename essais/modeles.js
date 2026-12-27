// Essais des modèles (documents, dossiers, fiches, projets), des traits du classeur et de la teinte.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, para, planter, remplir, cliche, boite, glisser, clic, fort, fin, partie, pret, rac, fiche, fils, rang, texte, CT, AL, MA } = outils();
  await pret();
  const change = x => x.dispatchEvent(new Event('change', { bubbles: true })),
    der = () => $$('dialog').at(-1),
    menuOuvert = () => $$('.menu').at(-1),
    entree = n => menuOuvert() && [
      ...menuOuvert().querySelectorAll('button')
    ].find(b => b.querySelector('span')?.textContent === n),
    geste = c => $(`dialog [data-cle=${c}]`), valider = async () => {
      der().querySelector('.fort').click();
      await dors(220);
    },
    ligne = i => $(`#arbre [data-id="${i}"]`),
    lire = i => invoke('lire_plusieurs', { ids: [i] }).then(l => l[0]),
    brut = b => b.map(x => (x.content ?? []).map(y => y.text ?? '').join('')).join('\n'),
    D = window.__dossier,
    dialogue = (...l) => invoke('essai_dialogue', { reponse: l[0], suite: l.slice(1) }), menuDe = async (nom, e) => {
      await touche('F10');
      await dors(60);
      entree(nom).click();
      await dors(150);
      const b = entree(e);
      b?.click();
      await dors(150);
      return b;
    };

  let ch, scene, mod;
  await partie('CLA-22', async () => {
    [
      ch, scene
    ] = await planter(rac().manuscrit, [
      [
        'Modélisé',
        {},
        [
          [
            'Scène type',
            {
              contenu: [para('Où est-on ?', 'soustitre'), para('')],
              notes: [para('Vérifier le point de vue.')],
              synopsis: 'Qui veut quoi ?',
              statut: 'st-1',
              objectif: { min: 800 },
              motsCles: []
            }
          ]
        ]
      ]
    ]);
    await K.ouvrir(scene);
    K.choisir(scene);
    K.lancer('nouveau_modele');
    await dors(200);
    vrai($('#avis button'), 'CLA-22 sans modèle, on propose les fiches');
    K.lancer('faire_modele');
    await attendre(() => fils(rac().modeles).length);
    mod = fils(rac().modeles)[0];
    vrai(
      fiche(mod).titre === 'Scène type' && fils(ch)[0] === scene,
      'CLA-22 copie parmi les modèles, original en place'
    );
    K.choisir(scene);
    const avant = fils(ch).length;
    K.lancer('nouveau_modele');
    await boite();
    vrai([
      ...$$('dialog .ligne, dialog [role=option]')
    ].some(x => x.textContent.includes('Scène type')), 'CLA-22 choix au clavier');
    await touche('Return');
    await attendre(() => fils(ch).length > avant);
    await dors(200);
    const n = fils(ch).find(i => i !== scene), d = await lire(n), s = await lire(scene);
    egal([
      brut(d.contenu),
      brut(d.notes),
      d.synopsis,
      d.statut,
      d.objectif
    ], [brut(s.contenu), brut(s.notes), s.synopsis, s.statut, s.objectif], 'CLA-22 texte, notes et métadonnées repris');
    vrai(
      d.id !== mod
      && K.etat().courant === n
      && document.activeElement?.closest('#arbre')
      && document.activeElement.value === 'Scène type',
      'CLA-22 ouvert, son titre prêt à changer',
      document.activeElement?.outerHTML
    );
    await taper('Neuve');
    await touche('Return');
    await dors(150);
    egal([fiche(n).titre, fiche(mod).titre], ['Neuve', 'Scène type'], 'CLA-22 le modèle ne bouge pas');
    await K.annulerOp();
    await dors(120);
    vrai(
      !fils(ch).includes(n) && fils(ch).length === avant && rang(n).parent === rac().corbeille,
      'CLA-22 annulable ; renommé depuis, il reste à la corbeille'
    );
    K.choisir(scene);
    await K.ouvrir(scene);
    await touche('F10');
    await dors(60);
    entree('Documents').click();
    await dors(150);
    entree('Autres créations').click();
    await dors(150);
    const b = entree('Nouveau depuis un modèle');
    b.focus();
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await dors(150);
    vrai(entree('Scène type') && entree('Page vide'), 'CLA-22 second menu : les modèles, la page vide');
    await cliche('menu-modeles');
    entree('Page vide').click();
    await dors(300);
    const v = fils(ch).find(i => i !== scene);
    vrai(v && fiche(v).vide && !fiche(v).synopsis, 'CLA-22 page vide', [fils(ch).length, fiche(v)]);
    await touche('Escape');
    await K.annulerOp();
    await dors(100);
  });
  await partie('CLA-23', async () => {
    K.choisir(ch);
    K.lancer('modele_enfants');
    await boite();
    const s = $('dialog [name=modele]');
    egal([...s.options].map(o => o.textContent), ['Aucun', 'Scène type'], 'CLA-23 choix du modèle');
    s.value = mod;
    await valider();
    egal(fiche(ch).modeleEnfants, mod, 'CLA-23 retenu par le dossier');
    K.choisir(ch);
    K.lancer('nouveau_texte');
    await dors(400);
    await touche('Return');
    await dors(150);
    const n = fils(ch).find(i => i !== scene);
    vrai(
      n && fiche(n).synopsis === 'Qui veut quoi ?' && brut((await lire(n)).contenu).startsWith('Où est-on'),
      'CLA-23 nouvel enfant : modèle appliqué'
    );
    const [sous] = await planter(ch, [['Sous-dossier', { genre: 'dossier' }]]);
    K.choisir(sous);
    K.lancer('nouveau_texte');
    await dors(400);
    await touche('Return');
    await dors(150);
    vrai(fiche(fils(sous)[0]).synopsis === 'Qui veut quoi ?', 'CLA-23 un dossier intérieur en hérite');
    K.choisir(ch);
    await K.ouvrir(ch);
    K.lancer('i_fiche');
    await dors(250);
    vrai(
      $('#cote [data-k=modeleEnfants], #cote [name=modeleEnfants]')
      || $('#cote').textContent.includes('Nouveaux documents'),
      'CLA-23 visible dans la fiche du dossier'
    );
    await cliche('fiche-dossier');
    K.choisir(mod);
    K.lancer('jeter');
    await dors(250);
    K.choisir(ch);
    K.lancer('nouveau_texte');
    await dors(400);
    await touche('Return');
    await dors(150);
    const vide = fils(ch).find(i => i !== scene && i !== n && i !== sous);
    vrai(vide && fiche(vide).vide && !fiche(vide).synopsis, 'CLA-23 modèle jeté : page vide, sans erreur');
    await K.annulerOp();
    await K.annulerOp();
    await dors(150);
    egal(fils(rac().modeles), [mod], 'CLA-23 modèle rendu');
  });
  await partie('CLA-24', async () => {
    K.lancer('poser_fiches');
    await attendre(() => fils(rac().modeles).length === 3);
    await dors(200);
    const noms = l => l.map(i => fiche(i).titre);
    egal(noms(fils(rac().modeles)), ['Scène type', 'Personnage', 'Lieu'], 'CLA-24 fiches types parmi les modèles');
    const dos = fils(rac().recherche).find(i => fiche(i).titre === 'Personnages');
    vrai(
      dos
      && fils(rac().recherche).some(i => fiche(i).titre === 'Lieux')
      && fiche(dos).modeleEnfants === fils(rac().modeles)[1],
      'CLA-24 dossiers reliés à leur fiche'
    );
    const n0 = K.fiches.size;
    K.lancer('poser_fiches');
    await dors(400);
    egal(K.fiches.size, n0, 'CLA-24 posées une seule fois');
    await K.modifier([fils(rac().modeles)[1]], () => ({ synopsis: 'Ma question à moi.' }));
    K.choisir(dos);
    K.lancer('nouveau_texte');
    await dors(450);
    await taper('Marthe Le Goff');
    await touche('Return');
    await dors(200);
    const m = fils(dos)[0];
    egal([
      fiche(m).titre,
      fiche(m).synopsis,
      fiche(m).icone
    ], ['Marthe Le Goff', 'Ma question à moi.', 'personnage'], 'CLA-24 fiche éditable : la suivante en tient compte');
    const lien = {
      type: 'paragraphe',
      attrs: { style: 'corps' },
      content: [{ type: 'text', text: 'son visage', marks: [{ type: 'lien', attrs: { href: 'catulla:' + m } }] }]
    };
    const [un, deux] = await planter(ch, [
      ['Quai', { contenu: [para('Marthe Le Goff attend. Marthe l’Aînée se tait. Marthes ne compte pas.')] }],
      ['Lien', { contenu: [lien] }]
    ]);
    K.choisir(m);
    await K.ouvrir(m);
    K.lancer('i_fiche');
    vrai(
      await attendre(() => $$('.citee').length === 2, 6000),
      'CLA-24 reliée au texte : passages et liens',
      $('.cite')?.textContent
    );
    remplir($('#cote [name=autresNoms]'), 'Marthe l\'Aînée');
    await attendre(() => $(`.citee[data-doc="${un}"] small`)?.textContent === '2', 6000);
    egal([
      $(`.citee[data-doc="${un}"] small`)?.textContent,
      $(`.citee[data-doc="${un}"] mark`)?.textContent
    ], ['2', 'Marthe Le Goff'], 'CLA-24 autres noms comptés, apostrophe droite ou courbe');
    await cliche('fiche-personnage');
    await K.enregistrer();
    egal((await lire(m)).autresNoms, 'Marthe l\'Aînée', 'CLA-24 autres noms enregistrés');
    $(`.citee[data-doc="${un}"]`).click();
    await attendre(() => K.etat().courant === un);
    await dors(250);
    vrai(K.etat().courant === un, 'CLA-24 un clic mène au passage');
    vrai($('.cite').hidden, 'CLA-24 rien pour une scène du manuscrit');
    K.volets[0].ed.aller({ doc: un, pos: 2 });
    K.volets[0].focus();
    await taper('Marthe Le Goff ');
    await K.enregistrer();
    K.choisir(m);
    await K.ouvrir(m);
    vrai(
      await attendre(() => $(`.citee[data-doc="${un}"] small`)?.textContent === '3', 6000),
      'CLA-24 le compte suit ce qui s’écrit',
      $('.cite')?.textContent
    );
  });
  await partie('CLA-27', async () => {
    K.choisir(scene);
    await K.ouvrir(scene);
    K.lancer('nouveau_trait');
    await dors(300);
    await taper('Acte II');
    await touche('Return');
    await dors(200);
    const tr = fils(ch).find(i => fiche(i).genre === 'separateur');
    vrai(
      tr
      && rang(tr).rang === rang(scene).rang + 1
      && ligne(tr).classList.contains('trait')
      && ligne(tr).textContent.includes('Acte II'),
      'CLA-27 trait nommé, sous le document choisi',
      ligne(tr)?.outerHTML
    );
    vrai(K.etat().courant === scene, 'CLA-27 il ne s’ouvre pas');
    await clic(ligne(tr));
    await dors(200);
    vrai(K.etat().courant === scene, 'CLA-27 même d’un clic');
    await cliche('traits');
    const avant = JSON.stringify(S.arbre);
    await glisser(ligne(scene), ligne(tr), .5, .5);
    await dors(250);
    egal(fils(tr), [], 'CLA-27 rien ne se range dedans');
    if (JSON.stringify(S.arbre) !== avant) await K.annulerOp();
    K.choisir(ch);
    await K.ouvrir(ch);
    await dors(200);
    vrai(!K.volets[0].ed.ids.includes(tr), 'CLA-27 absent de la vue continue');
    K.lancer('v_liege');
    await dors(250);
    vrai(!$(`.liege [data-id="${tr}"]`) && $(`.liege [data-id="${scene}"]`), 'CLA-27 absent du liège');
    K.lancer('v_plan');
    await dors(250);
    vrai(!$(`.plan [data-id="${tr}"]`) && $(`.plan [data-id="${scene}"]`), 'CLA-27 absent du plan');
    K.lancer('v_texte');
    await dors(200);
    K.lancer('compiler');
    await attendre(() => $('dialog.compiler'));
    const zone = () => $('dialog.compiler .vue'), calme = async () => {
      await dors(60);
      return attendre(() => !zone().hasAttribute('aria-busy') && zone().shadowRoot.childElementCount > 1, 12000);
    };
    await calme();
    $('[data-sortie=txt] input').click();
    await calme();
    const vue = zone().shadowRoot;
    vrai(
      vue.textContent.includes('Où est-on')
      && !vue.textContent.includes('Acte II')
      && !$(`dialog.compiler [data-id="${tr}"]`),
      'CLA-27 jamais compilé'
    );
    $('dialog.compiler [data-cle=fermer]').click();
    await attendre(() => !$('dialog'));
    await dors(200);
    K.choisir(tr);
    K.lancer('jeter');
    await dors(250);
    vrai(!fils(ch).includes(tr), 'CLA-27 se retire comme un document');
    await K.annulerOp();
    await dors(100);
  });
  await partie('CLA-21', async () => {
    S.P.manifeste = await invoke('regler', {
      reglages: {
        etiquettes: [{ id: 'e1', nom: 'Marthe', couleur: '#b5483a' }, { id: 'e2', nom: 'Jean', couleur: '#35628f' }]
      }
    });
    await K.modifier([scene], () => ({ etiquette: 'e1' }));
    await dors(150);
    vrai(!ligne(scene).hasAttribute('data-teinte'), 'CLA-21 éteinte au départ');
    K.lancer('teinter');
    await dors(150);
    const fond = () => getComputedStyle(ligne(scene)).backgroundColor, a = fond();
    vrai(
      ligne(scene).hasAttribute('data-teinte') && !/rgba?\(0, 0, 0, 0\)|transparent/.test(a),
      'CLA-21 ligne teintée',
      a
    );
    await cliche('teinte');
    K.lancer('reglages_projet');
    await boite();
    const onglet = $('dialog [data-onglet=etiquettes]');
    onglet?.click();
    await dors(80);
    const c = $$('dialog input[type=color]')[0];
    remplir(c, '#2f8f4f');
    change(c);
    await valider();
    await dors(250);
    vrai(fond() !== a, 'CLA-21 changer la couleur : le classeur suit', [a, fond()]);
    K.choisir(ch);
    await K.ouvrir(ch);
    K.lancer('v_plan');
    await dors(250);
    const puces = [
      ligne(scene),
      $(`.plan [data-id="${scene}"]`)
    ].map(x => x.querySelector('.puce') && getComputedStyle(x.querySelector('.puce')).backgroundColor);
    vrai(puces[0] === 'rgb(47, 143, 79)' && puces[1] === puces[0], 'CLA-21 le plan aussi', puces);
    K.lancer('v_texte');
    K.lancer('teinter');
    await dors(150);
    vrai(!ligne(scene).hasAttribute('data-teinte'), 'CLA-21 désactivable');
  });
  await partie('PRJ-16', async () => {
    await K.enregistrer();
    const arbreIci = n => n.map(x => [fiche(x.id).titre, fiche(x.id).genre, arbreIci(x.enfants ?? [])]),
      manus = () => arbreIci(S.arbre.find(n => n.id === rac().manuscrit).enfants),
      ici = manus(), regl = structuredClone(S.P.manifeste.reglages), idIci = S.P.manifeste.id;
    K.lancer('modele_projet');
    await boite();
    remplir($('dialog [name=nom]'), 'Ma série');
    remplir($('dialog [name=description]'), 'Trois tomes.');
    await valider();
    vrai(
      await attendre(() => $('#avis')?.textContent.includes('Ma série')),
      'PRJ-16 modèle enregistré',
      $('#avis')?.textContent
    );
    K.lancer('modele_projet');
    await boite();
    remplir($('dialog [name=nom]'), 'Ma série');
    remplir($('dialog [name=description]'), 'Quatre tomes.');
    $('dialog .fort').click();
    vrai(
      await attendre(() => $('dialog.question')?.textContent.includes('déjà')),
      'PRJ-16 réviser : demande avant de remplacer'
    );
    await valider();
    await dors(400);
    const l = (await invoke('modeles_lister')).filter(x => !x.fourni);
    egal(l.map(x => [x.nom, x.description]), [['Ma série', 'Quatre tomes.']], 'PRJ-16 modèle révisé');
    await dialogue(D + '/Copie.catulla-modele');
    K.lancer('nouveau_projet');
    await boite();
    await dors(300);
    egal($$('dialog [data-modele]').map(x => x.textContent), [
      'Projet vide', 'Roman', 'Recueil de nouvelles', 'Essai', 'Exemple à explorer', 'Ma série'
    ], 'PRJ-16 fournis, puis les siens');
    $('dialog [data-modele=roman]').click();
    await attendre(() => $$('.planmodele div').length > 5);
    await cliche('choix-roman');
    vrai(
      $('.modele').textContent.includes('Roman') && $$('.planmodele div').length > 10,
      'PRJ-16 aperçu de l’arborescence',
      $('.planmodele').textContent
    );
    $$('dialog [data-modele]').at(-1).click();
    vrai(await attendre(() => $('.planmodele').textContent.includes('Modélisé')), 'PRJ-16 aperçu du sien');
    await cliche('choix-sien');
    geste('mp_exporter').click();
    await dors(300);
    await dialogue(D + '/Copie.catulla-modele');
    geste('mp_importer').click();
    await dors(400);
    egal($$('dialog [data-modele]').slice(5).map(x => x.textContent), [
      'Ma série', 'Ma série 2'
    ], 'PRJ-16 exporté puis importé sous un autre nom');
    geste('mp_supprimer').click();
    await dors(150);
    await valider();
    await dors(250);
    egal($$('dialog [data-modele]').slice(5).map(x => x.textContent), ['Ma série'], 'PRJ-16 supprimé après accord');
    $$('dialog [data-modele]').at(-1).click();
    await dors(100);
    await dialogue(D + '/Tome 1.catulla');
    await valider();
    vrai(
      await attendre(() => S.P?.chemin.endsWith('Tome 1.catulla') && K.actif().ed.ids.length, 8000),
      'PRJ-16 projet créé depuis le modèle'
    );
    await dors(400);
    egal(manus(), ici, 'PRJ-16 arborescence reprise');
    const r = S.P.manifeste.reglages;
    egal([r.etiquettes, r.statuts], [regl.etiquettes, regl.statuts], 'PRJ-16 réglages repris');
    const sc = [
      ...K.fiches.values()
    ].find(f => f.titre === 'Scène type' && A.ancetres(S.arbre, f.id).includes(rac().manuscrit));
    vrai(sc && sc.vide && !sc.synopsis, 'PRJ-16 manuscrit vidé de ses textes, sauf demande contraire', sc);
    const relies = [...K.fiches.values()].filter(f => f.modeleEnfants);
    vrai(
      S.P.manifeste.id !== idIci && relies.length && relies.every(f => K.fiches.has(f.modeleEnfants)),
      'PRJ-16 un projet à part, dossiers toujours reliés à leur modèle',
      relies.length
    );
    vrai(await K.annulerOp() == null && fils(rac().corbeille).length === 0, 'PRJ-16 rien à annuler, corbeille vide');
    K.lancer('nouveau_projet');
    await boite();
    await dors(250);
    $('dialog [data-modele=essai]').click();
    await dialogue(D + '/Mon essai.catulla');
    await valider();
    vrai(
      await attendre(() => S.P?.chemin.endsWith('Mon essai.catulla') && K.fiches.size > 8, 8000),
      'PRJ-16 modèle fourni « Essai »'
    );
    await dors(300);
    await cliche('projet-essai');
    egal(S.P.manifeste.titre, 'Mon essai', 'PRJ-16 titre pris au fichier');
  });
  await fin();
})();
