// Essais entre projets : copier ailleurs, reprendre un projet entier, favoris, exemple. Puis ce qui mène à un document, le livre seul, fiches à découper.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, para, planter, remplir, cliche, boite, fort, fin, partie, pret, rac, fiche, fils, texte } = outils();
  await pret();
  const ici = K.etat().P.chemin,
    dossier = window.__dossier, avisDit = () => $$('#avis span').map(x => x.textContent).join(' / '),
    choisir = (x, v) => { x.value = v; x.dispatchEvent(new Event('change', { bubbles: true })); },
    lien = (id, t) => ({ type: 'text', text: t, marks: [{ type: 'lien', attrs: { href: 'catulla:' + id } }] }),
    lire = async c => JSON.parse(await invoke('essai_lire', { chemin: c })), noms = l => l.map(i => fiche(i).titre),
    lignes = () => $$('#arbre [data-id] .t').map(x => x.textContent);
  const [perso, idee] = await planter(rac().recherche, [
    ['Marthe', { icone: 'personnage', synopsis: 'Gardienne du phare.', contenu: [para('Née en 1902.')] }],
    ['Idée', { contenu: [para('Relire Marthe.')] }]
  ]);
  const [ch, port, pluie, chute] = await planter(rac().manuscrit, [
    ['Première partie', {}, [
      [
        'Le port',
        {
          synopsis: 'Marthe arrive.',
          etiquette: 'et-neuve',
          contenu: [
            {
              type: 'paragraphe',
              attrs: { style: 'corps' },
              content: [{ type: 'text', text: 'Voici ' }, lien(perso, 'Marthe'), { type: 'text', text: '.' }]
            }
          ]
        }
      ],
      ['La pluie', { synopsis: 'Il pleut.', contenu: [para('Il pleut.')] }]
    ]],
    ['Chute', { inclureCompilation: false, contenu: [para('Coupée.')] }]
  ]);
  const autre = `${dossier}/Autre livre.catulla`;

  await partie('LIE-02', async () => {
    await K.reglerProjet({ etiquettes: [{ id: 'et-neuve', nom: 'Point de vue', couleur: '#aa3355' }] });
    const { AL } = outils();
    await K.ouvrir(perso);
    await touche('1', AL);
    await planter(idee, [
      ['Note liée', { contenu: [{ type: 'paragraphe', attrs: { style: 'corps' }, content: [lien(perso, 'elle')] }] }]
    ]);
    vrai(await attendre(() => $('[data-c=renvois] .renvoi')), 'LIE-02 les renvois paraissent');
    egal($$('[data-c=renvois] .renvoi span').map(x => x.textContent), [
      'Note liée'
    ], 'LIE-02 la fiche ne répète pas ce que « Dans le livre » dit déjà');
    await K.ouvrir(port);
    K.lancer('i_fiche');
    await planter(idee, [
      [
        'Vers le port',
        { contenu: [{ type: 'paragraphe', attrs: { style: 'corps' }, content: [lien(port, 'là'), lien(port, 'ici')] }] }
      ]
    ]);
    // L'inspecteur se redessine à l'image suivante : la ligne du document d'avant peut encore s'y lire.
    vrai(
      await attendre(() => $('[data-c=renvois]:not([hidden]) .renvoi')?.textContent.startsWith('Vers')),
      'LIE-02 un texte du manuscrit aussi'
    );
    egal($('[data-c=renvois] .renvoi').textContent, 'Vers le port2 liens', 'LIE-02 deux liens');
    await cliche('renvois');
    $('[data-c=renvois] .renvoi').click();
    await dors(400);
    const v = K.actif().sel[0];
    egal(fiche(v).titre, 'Vers le port', 'LIE-02 un clic y mène');
    await K.operer(() => ({ nom: 'jeter', arbre: A.deplacer(S.arbre, [v], { parent: rac().corbeille, rang: 0 }, []) }));
    await K.ouvrir(port);
    vrai(await attendre(() => $('[data-c=renvois]').hidden), 'LIE-02 un document jeté n’y est plus');
    await K.ouvrir(ch);
    K.actif().regarder('texte');
    await dors(400);
  });

  await partie('CLA-20', async () => {
    const dl = () => Object.fromEntries($$('#cote dl dt').map(x => [x.textContent, x.nextElementSibling.textContent]));
    K.reveler(ch);
    S.contexte = 'classeur';
    await K.ouvrir(ch);
    K.actif().regarder('liege');
    K.actif().focus();
    await attendre(() => dl()['Sous-documents']);
    egal(dl()['Sous-documents'], '2', 'CLA-20 deux sous-documents');
    await K.operer(() => ({ nom: 'deplacer', arbre: A.deplacer(S.arbre, [chute], { parent: ch, rang: 2 }, []) }));
    vrai(await attendre(() => dl()['Sous-documents'] === '3'), 'CLA-20 juste après un déplacement', dl());
    await K.annulerOp();
    vrai(await attendre(() => dl()['Sous-documents'] === '2'), 'CLA-20 et après une annulation', dl());
  });

  await partie('NAV-10', async () => {
    S.ouverts.add(ch);
    vrai(lignes().includes('Chute'), 'NAV-10 au départ, tout est montré');
    K.lancer('seuls_compiles');
    await dors(120);
    vrai(
      !lignes().includes('Chute') && lignes().includes('Le port') && lignes().includes('Marthe') && !$('.brin').hidden,
      'NAV-10 les documents exclus se cachent, la recherche reste',
      lignes()
    );
    await cliche('livre-seul');
    K.reveler(chute);
    await dors(120);
    vrai(
      lignes().includes('Chute') && $('.brin').hidden,
      'NAV-10 aller vers un document caché ramène tout le classeur',
      lignes()
    );
    K.lancer('seuls_compiles');
    await dors(80);
    $('.brin').click();
    await dors(80);
    vrai(
      lignes().includes('Chute') && fiche(chute).inclureCompilation === false,
      'NAV-10 un clic ramène tout, rien n’a changé'
    );
  });

  await partie('NOT-05', async () => {
    const [n] = await planter(rac().manuscrit, [['Annotée', {
      contenu: [{
        type: 'paragraphe',
        attrs: { style: 'corps' },
        content: [
          {
            type: 'text',
            text: 'Un passage',
            marks: [{ type: 'commentaire', attrs: { id: 'c1', texte: 'Une longue remarque. '.repeat(12) } }]
          },
          { type: 'note', content: [{ type: 'text', text: 'Une note assez longue. '.repeat(12) }] }
        ]
      }]
    }]]);
    await K.ouvrir(n);
    K.lancer('i_notes');
    await attendre(() => $$('#cote .inst').length === 2);
    const h = () => $$('#cote .inst').map(x => Math.round(x.getBoundingClientRect().height));
    const avant = h();
    $('#cote [data-c=replier]').click();
    await dors(100);
    vrai(h().every((x, i) => x < 40 && avant[i] > 80), 'NOT-05 commentaire et note réduits à une ligne', [avant, h()]);
    await cliche('notes-reduites');
    $('#cote [data-c=replier]').click();
    await dors(100);
    egal(h(), avant, 'NOT-05 montrés de nouveau en entier');
    K.lancer('i_fiche');
  });

  await partie('CLA-14', async () => {
    await K.ouvrir(ch);
    K.reveler(ch);
    S.choix = new Set([ch]);
    S.ancre = ch;
    S.contexte = 'classeur';
    await invoke('essai_dialogue', { reponse: autre });
    K.lancer('envoyer_projet');
    await boite();
    vrai(
      /Première partie.*et ses 2 sous-documents/.test($('dialog p').textContent),
      'CLA-14 ce qui part est dit',
      $('dialog p').textContent
    );
    choisir($('dialog [name=projet]'), '#neuf');
    await cliche('copier-ailleurs');
    await fort();
    vrai(
      await attendre(() => /documents copiés/.test($('dialog')?.textContent ?? ''), 8000),
      'CLA-14 bilan',
      $('dialog')?.textContent ?? avisDit()
    );
    const b = $('dialog').textContent;
    vrai(
      /Point de vue/.test(b) && /1 lien ou signet menait/.test(b),
      'CLA-14 étiquette créée et lien perdu, annoncés',
      b
    );
    await cliche('copie-bilan');
    await fort();
    const p = await lire(`${autre}/projet.json`), ids = l => l.flatMap(x => [x.id, ...ids(x.enfants ?? [])]);
    const deux = ids(p.arbre), miens = new Set(A.aplatir(S.arbre).map(x => x.id));
    vrai(deux.length >= 7 && !deux.some(i => miens.has(i)), 'CLA-14 aucun identifiant en commun', deux.length);
    egal([
      p.titre,
      p.reglages.etiquettes.some(e => e.nom === 'Point de vue')
    ], ['Autre livre', true], 'CLA-14 le projet neuf porte son nom et l’étiquette');
    egal(noms(fils(ch)), ['Le port', 'La pluie'], 'CLA-14 l’original ne change pas');
    // Une seconde fois, vers le même projet, sans rien créer.
    S.choix = new Set([pluie]);
    S.ancre = pluie;
    S.contexte = 'classeur';
    await planter(rac().recherche, []);
    K.lancer('envoyer_projet');
    await boite();
    vrai(
      $$('dialog [name=projet] option').some(o => o.textContent === 'Autre livre'),
      'CLA-14 le projet neuf est dans la liste'
    );
    choisir(
      $('dialog [name=projet]'),
      $$('dialog [name=projet] option').find(o => o.textContent === 'Autre livre').value
    );
    choisir($('dialog [name=ou]'), 'recherche');
    await fort();
    vrai(await attendre(() => /1 document copié dans/.test(avisDit()), 8000), 'CLA-14 vers un projet connu', avisDit());
    await invoke('essai_dialogue', { reponse: ici });
    K.lancer('envoyer_projet');
    await boite();
    choisir($('dialog [name=projet]'), '#autre');
    await fort();
    vrai(await attendre(() => /projet ouvert ici/.test(avisDit()), 5000), 'CLA-14 pas vers lui-même', avisDit());
  });

  await partie('PRJ-17', async () => {
    const avant = A.aplatir(S.arbre).length;
    K.lancer('reprendre_projet');
    await boite();
    choisir(
      $('dialog [name=projet]'),
      $$('dialog [name=projet] option').find(o => o.textContent === 'Autre livre').value
    );
    await cliche('reprendre');
    await fort();
    vrai(
      await attendre(() => /repris de/.test($('dialog')?.textContent ?? ''), 8000),
      'PRJ-17 bilan',
      $('dialog')?.textContent ?? avisDit()
    );
    await cliche('reprise-bilan');
    await fort();
    const l = A.aplatir(S.arbre).map(x => x.id);
    vrai(new Set(l).size === l.length && l.length > avant + 3, 'PRJ-17 aucun identifiant en double', [l.length, avant]);
    const d = fils(rac().manuscrit).at(-1);
    egal([
      fiche(d).titre,
      noms(fils(d)).slice(-1),
      noms(fils(fils(d).at(-1)))
    ], ['Autre livre', ['Première partie'], ['Le port', 'La pluie']], 'PRJ-17 le manuscrit dans un dossier à son nom');
    await K.ouvrir(fils(fils(d).at(-1))[1]);
    egal(texte(K.actif().sel[0]), 'Il pleut.', 'PRJ-17 le texte est là');
    vrai(noms(fils(fils(rac().recherche).at(-1))).includes('La pluie'), 'PRJ-17 la recherche aussi');
    S.contexte = 'classeur';
    await K.annulerOp();
    await dors(400);
    egal(A.aplatir(S.arbre).length, avant, 'PRJ-17 une seule annulation défait tout');
    vrai(/reprise d’un projet/.test(avisDit()), 'PRJ-17 l’annulation est nommée', avisDit());
  });

  await partie('IPR-02', async () => {
    await K.ouvrir(port);
    S.contexte = 'texte';
    for (const [mise, par, attendu] of [['#fiches', '2', /page/], ['#plan', '', /1 page envoyée/]]) {
      const f = `${dossier}/histoire${par}.pdf`, m = $$('#avis span').length;
      await invoke('essai_dialogue', { reponse: f });
      K.lancer('imprimer');
      await boite();
      choisir($('dialog [name=quoi]'), 'manuscrit');
      choisir($('dialog [name=mise]'), mise);
      vrai(
        $('dialog [name=titres]').closest('label').hidden
        && $('dialog [name=parFeuille]').closest('label').hidden === !par,
        `IPR-02 ${mise} : seuls ses réglages`
      );
      if (par) { choisir($('dialog [name=parFeuille]'), par); await cliche('imprimer-fiches'); }
      await fort();
      vrai(
        await attendre(() => $$('#avis span').length > m && attendu.test(avisDit()), 9000),
        `IPR-02 ${mise} imprimé`,
        avisDit()
      );
      vrai((await invoke('essai_dialogue', { reponse: null })) !== null, `IPR-02 ${mise} remis à la boîte du bureau`);
    }
    egal([K.prefs.impression.mise, K.prefs.impression.parFeuille], ['#plan', 2], 'IPR-02 choix gardés');
    K.prefs.impression.mise = 'epreuve';
  });

  await partie('PRJ-03', async () => {
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    await dors(200);
    const l = () => $$('#accueil .rec b').map(x => x.textContent);
    egal(l().slice(0, 2), ['Essai', 'Autre livre'], 'PRJ-03 derniers projets');
    $$('#accueil .favori')[1].click();
    vrai(await attendre(() => l()[0] === 'Autre livre'), 'PRJ-03 un favori passe en tête', l());
    egal([
      $('.favori').getAttribute('aria-pressed'),
      document.activeElement === $('.favori')
    ], ['true', true], 'PRJ-03 étoile pleine, clavier gardé');
    await cliche('favoris');
    K.prefs.recents = [ici, ...Array.from({ length: 11 }, (_, i) => `/tmp/absent-${i}.catulla`)];
    $$('#accueil .rec').find(x => x.title === ici).click();
    await attendre(() => K.etat().P && $('#arbre'));
    await dors(400);
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    await dors(200);
    vrai(
      l()[0] === 'Autre livre' && K.prefs.recents.length === 12 && !K.prefs.recents.includes(autre),
      'PRJ-03 resté après beaucoup d’autres ouvertures',
      l().slice(0, 3)
    );
    egal(l(), ['Autre livre', 'Essai'], 'PRJ-03 un projet introuvable ne se montre pas à l’accueil');
    // Un dossier parti pendant que l'accueil est ouvert.
    const parti = `${window.__dossier}/Parti.catulla`;
    await invoke('creer_projet', { chemin: parti, titre: 'Parti' });
    await invoke('fermer_projet', { garder: 1, vers: null });
    K.prefs.recents = [ici, parti];
    K.prefs.favoris = [autre, parti];
    $$('#accueil .favori')[1].click();
    await attendre(() => l().includes('Parti'));
    vrai(l().includes('Parti'), 'PRJ-03 encore là : il se montre', l());
    await invoke('essai_deplacer', { de: parti, vers: `${window.__dossier}/Ailleurs.catulla` });
    $$('#accueil .rec').find(x => x.title === parti).click();
    vrai(
      await attendre(() => $('#accueil') && !l().includes('Parti')),
      'PRJ-03 parti : un clic le retire de l’écran',
      l()
    );
    vrai(/n’est plus à cet endroit/.test(avisDit()) && ![...K.prefs.recents, ...K.prefs.favoris].includes(parti),
      'PRJ-03 c’est dit, et la liste l’oublie', [avisDit(), K.prefs.recents, K.prefs.favoris]);
    K.prefs.favoris = [autre];
    K.prefs.recents = [ici];
    $('.favori').click();
    vrai(await attendre(() => !K.prefs.favoris.length && l().length === 1), 'PRJ-03 l’étoile se retire', l());
  });

  await partie('PRF-08', async () => {
    const c = `${dossier}/Le dernier feu.catulla`;
    await invoke('essai_dialogue', { reponse: c });
    $('#accueil [data-c=projet_exemple]').click();
    vrai(
      await attendre(() => K.etat().P?.chemin.endsWith('Le dernier feu.catulla') && $('#arbre'), 9000),
      'PRF-08 l’exemple s’ouvre depuis l’accueil',
      avisDit()
    );
    await dors(500);
    const l = A.aplatir(S.arbre).map(x => fiche(x.id).titre);
    vrai([
      'Visite du projet', '1. Le classeur et les scènes', '7. Le livre fini', 'Jeanne Morvan'
    ].every(x => l.includes(x)), 'PRF-08 une visite et une nouvelle entière', l);
    // Chaque lien du guide mène quelque part.
    const guide = A.aplatir(S.arbre).map(x => x.id).find(i => fiche(i).titre === 'Visite du projet');
    const d = await invoke('lire_plusieurs', { ids: A.descendants(A.trouver(S.arbre, guide)) }),
      cibles = [...JSON.stringify(d).matchAll(/catulla:([0-9a-f-]{36})/g)].map(m => m[1]);
    vrai(cibles.length > 6 && cibles.every(i => K.fiches.has(i)), 'PRF-08 aucun lien mort', cibles.length);
    // Ce que la visite annonce est là : versions, fiches, collections, révision, corbeille.
    const g = S.P.manifeste.reglages;
    vrai(S.avecInst.size >= 3 && g.collections.length === 2 && g.revisions.length === 1 && g.but.mots > 0,
      'PRF-08 versions, collections, passe et objectif', [S.avecInst.size, g.collections, g.revisions, g.but]);
    vrai(
      /Classeur/.test($('#collection').textContent),
      'NAV collections à portée dès l’ouverture',
      $('#collection').outerHTML
    );
    vrai(A.fils(S.arbre, S.P.manifeste.racines.corbeille).length === 1, 'PRF-08 une scène coupée dans la corbeille');
    K.reveler(guide);
    await K.ouvrir(guide);
    K.actif().regarder('texte');
    await dors(400);
    await cliche('exemple');
  });
  await partie('EDT-13', async () => {
    const mots = ['Mots', { contenu: [para('La zorglubia dort ici.')] }],
      souligne = () => $$('.faute').some(x => x.textContent === 'zorglubia'),
      depart = K.etat().P.chemin, voisin = `${dossier}/Mots appris.catulla`,
      aller = async c => {
        K.lancer('fermer_projet');
        await attendre(() => $('#accueil .favori'));
        await dors(200);
        if (c === voisin) {
          await invoke('creer_projet', { chemin: c, titre: 'Mots appris' });
          await invoke('apprendre', { mot: 'zorglubia' });
          await invoke('fermer_projet', { garder: 1, vers: null });
        }
        K.prefs.recents = [depart, voisin];
        $('#accueil .favori').click();
        (await attendre(() => $$('#accueil .rec').find(x => x.title === c))).click();
        await attendre(() => K.etat().P?.chemin === c && $('#arbre'));
        await dors(400);
      };
    const [m] = await planter(rac().manuscrit, [mots]);
    await K.ouvrir(m);
    vrai(await attendre(souligne, 8000), 'EDT-13 mot inconnu ici : souligné');
    await aller(voisin);
    const [n] = await planter(rac().manuscrit, [mots, ['Autre', { contenu: [para('Une xyzzette.')] }]]);
    await K.ouvrir(n);
    await dors(1500);
    vrai(!souligne(), 'EDT-13 appris dans cet autre projet : accepté');
    await aller(depart);
    await K.ouvrir(m);
    vrai(await attendre(souligne, 8000), 'EDT-13 de retour au premier : souligné de nouveau');
  });
  void note; void remplir; void ch;
  await fin();
})();
