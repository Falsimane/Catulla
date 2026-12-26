// Chercher et remplacer dans le texte affiché : ce que le clavier donne, le défilement, les notes, le remplacement.
(async () => {
  const { K, $, $$, vrai, egal, attendre, touche, taper, dors, para, cliche, fin, CT } = outils(), MAJ = 1,
    E = () => K.etat(), ed = () => K.actif().ed, vue = () => ed().vue, compte = () => $('#trouver small').textContent,
    sel = () => { const { from, to } = vue().state.selection; return vue().state.doc.textBetween(from, to); },
    bouton = x => $$('#trouver button').find(b => b.textContent === x || b.title.startsWith(x)),
    coche = async (i, v) => {
      const c = $$('#trouver input[type=checkbox]')[i];
      if (c.checked !== v) c.click();
      await dors(40);
    },
    visible = () => {
      const c = vue().coordsAtPos(vue().state.selection.from), z = ed().zone.getBoundingClientRect();
      return c.top >= z.top && c.bottom <= z.bottom;
    },
    chercher = async q => {
      await touche('f', CT);
      await dors(40);
      if (q === '') await touche('BackSpace'); else if (/^[\x20-\x7e]*$/.test(q)) await taper(q); else {
        K.q1.value = q;
        K.q1.dispatchEvent(new Event('input'));
      }
      await dors(60);
      return compte();
    },
    neuf = async (nom, blocs) => {
      K.lancer('nouveau_texte');
      await attendre(() => $('#arbre input'));
      await taper(nom);
      await touche('Return');
      await dors(120);
      const id = E().courant;
      ed().remplacer(id, blocs);
      vue().focus();
      await touche('Home', CT);
      return id;
    }, texte = () => ed().texte(E().courant);
  await attendre(() => E().P);
  const N = '\u00a0',
    F = '\u202f', vides = n => Array.from({ length: n }, (_, i) => para('Une ligne de plus, la ' + i + '.')),
    mots = (t, marks) => ({ type: 'text', text: t, ...(marks ? { marks: marks.map(type => ({ type })) } : {}) });
  try {
    const a = await neuf('Longue', [
      para(`Il dit «${N}bonjour${N}» puis l’eau monta. Le cœur bat, quoi${F}? Ah…`), ...vides(60),
      para('Elle dit “bonjour” encore, Étienne.'), ...vides(60),
      para('Un "bonjour" droit, l\'eau, Ou bien où, ou alors.')
    ]);
    // — Ce que le clavier donne —
    egal(await chercher('"bonjour"'), '1 sur 3', 'REC-03 guillemets tapés au clavier');
    egal(sel(), `«${N}bonjour${N}»`, 'REC-03 le mot et ses guillemets sont pris');
    for (const [q, n] of [
      [
        "l'eau", 2
      ], ['« bonjour »', 3], ['coeur', 1], ['quoi?', 1], ['quoi ?', 1], ['etienne', 1], ['Ah...', 1], ['l’eau', 2]
    ]) egal((await chercher(q)).split(' sur ')[1], String(n), `REC-03 « ${q} »`);
    // — Défilement —
    await chercher('bonjour');
    const z = ed().zone, haut = z.scrollTop;
    await touche('Return');
    await dors(60);
    const milieu = z.scrollTop;
    vrai(milieu > haut + 400 && visible(), 'REC-03 Entrée descend jusqu’au mot', [haut, milieu]);
    egal([
      compte(),
      document.activeElement === K.q1
    ], ['2 sur 3', true], 'REC-03 rang affiché, clavier resté dans le champ');
    await touche('Return');
    await dors(60);
    vrai(z.scrollTop > milieu + 400 && visible(), 'REC-03 encore plus bas');
    await touche('Return');
    await dors(60);
    vrai(z.scrollTop < 200 && visible(), 'REC-03 après le dernier, la page remonte au premier', z.scrollTop);
    egal(compte(), '1 sur 3 · repris au début', 'REC-03 le retour au début est dit');
    await touche('Return', MAJ);
    await dors(60);
    vrai(visible() && z.scrollTop > milieu, 'REC-03 Maj+Entrée remonte');
    egal(compte(), '3 sur 3 · repris à la fin', 'REC-03 le retour à la fin est dit');
    z.scrollTop = 0;
    await dors(40);
    await touche('Return', MAJ);
    await dors(60);
    vrai(visible(), 'REC-03 la page déplacée à la main revient au mot');
    bouton('Suivant').click();
    await dors(60);
    vrai(visible() && compte() === '3 sur 3', 'REC-03 boutons', compte());
    egal($$('.trouvaille.courante').map(x => x.textContent).join(''), 'bonjour', 'REC-03 un seul mot en avant');
    egal($$('.trouvaille').length >= 3, true, 'REC-03 les autres teintés');
    // Un mot déjà sous les yeux ne fait pas bouger la page.
    await chercher('ligne');
    await touche('Return');
    const y = z.scrollTop;
    await touche('Return');
    await dors(40);
    egal(z.scrollTop, y, 'REC-03 mot déjà visible : la page ne bouge pas');
    // Le premier trouvé suit le curseur.
    await touche('Escape');
    await touche('End', CT);
    await chercher('dit');
    egal(compte(), '1 sur 2', 'REC-03 rien après le curseur : on repart du début');
    await touche('Escape');
    vrai(
      vue().hasFocus() && $('#trouver').hidden && !$('.trouvaille'),
      'REC-03 Échap rend le texte, les teintes s’en vont'
    );
    egal(sel(), 'dit', 'REC-03 le curseur est sur le mot trouvé');
    // — Options et absence —
    await chercher('ou');
    const sansAccent = compte();
    await coche(2, true);
    const avec = compte();
    await coche(1, true);
    egal([
      sansAccent,
      avec,
      compte()
    ], ['1 sur 6', '1 sur 5', '1 sur 2'], 'REC-03 accents, puis mot entier');
    await coche(0, true);
    egal(compte(), '1 sur 1', 'REC-03 puis casse');
    for (const i of [0, 1, 2]) await coche(i, false);
    egal(await chercher('zzz'), 'Aucun', 'REC-03 rien trouvé');
    vrai(!bouton('Chercher dans tout le projet').hidden && bouton('Suivant').disabled, 'REC-03 proposer le projet');
    await touche('Return');
    egal(compte(), 'Aucun', 'REC-03 Entrée sans résultat');
    bouton('Chercher dans tout le projet').click();
    await attendre(() => K.qProjet.value);
    egal([K.qProjet.value, document.activeElement === K.qProjet], ['zzz', true], 'REC-01 la demande passe au projet');
    await touche('Escape');
    await cliche('chercher-rien');
    // — Le texte change pendant que la barre est ouverte —
    vue().focus();
    await chercher('bonjour');
    vue().focus();
    await touche('End', CT);
    await taper(' bonjour');
    await dors(400);
    vrai(compte().startsWith('4 '), 'REC-03 le compte suit la frappe', compte());
    await touche('Escape');
    // — Notes —
    await neuf('Notes', [{
      type: 'paragraphe',
      attrs: { style: 'corps' },
      content: [
        mots('Avant marin'),
        { type: 'note', content: [mots('Le marin, et le marin breton.')] },
        mots(', après marin.')
      ]
    }, ...vides(50)]);
    egal(await chercher('marin'), '1 sur 4', 'REC-03 notes comprises');
    await touche('Return');
    egal([
      compte(),
      !!$('.appel.trouvaille.courante')
    ], ['2 sur 4 · dans une note', true], 'REC-03 une note se montre par son appel');
    await touche('Return');
    egal(compte(), '3 sur 4 · dans une note', 'REC-03 deux fois dans la même note');
    await touche('Return');
    egal(compte(), '4 sur 4', 'REC-03 puis la suite du texte');
    // — Remplacer —
    await touche('h', CT);
    await dors(60);
    vrai(
      !$('.tr-par').hidden && $$('#trouver input[type=checkbox]')[2].checked,
      'REC-03 remplacer : les accents comptent'
    );
    K.q2.value = 'pêcheur $1 $&';
    K.q2.focus();
    await touche('Return');
    await dors(60);
    vrai(texte().includes('après pêcheur $1 $&.'), 'REC-03 remplacer celui-ci, signes compris', texte().slice(0, 90));
    egal(compte(), '1 sur 3 · repris au début', 'REC-03 puis aller au suivant');
    K.q2.value = 'matelot';
    bouton('Tous').click();
    await dors(80);
    const contenu = JSON.stringify(ed().contenu(E().courant));
    vrai(
      !contenu.includes('marin') && contenu.includes('Le matelot, et le matelot breton.'),
      'REC-03 tout remplacer, notes comprises',
      contenu.slice(0, 300)
    );
    egal([
      compte(),
      $('#trouver').classList.contains('rien')
    ], ['4 remplacements', false], 'REC-03 compte après remplacement');
    $$('#avis button').at(-1).click();
    await dors(80);
    vrai(
      JSON.stringify(ed().contenu(E().courant)).includes('Le marin, et le marin breton.')
      && texte().includes('pêcheur'),
      'REC-03 annulé d’un coup, sans défaire le remplacement d’avant'
    );
    await touche('Escape');
    await neuf('Mise en forme', [{
      type: 'paragraphe', attrs: { style: 'corps' },
      content: [mots('Soleil', ['italique']), mots(` et soleil, «${N}non${N}». Où ou où.`)]
    }]);
    K.prefs.theme = 'clair';
    await chercher('soleil');
    await touche('h', CT);
    K.q2.value = 'lune';
    bouton('Tous').click();
    await dors(60);
    egal(ed().contenu(E().courant)[0].content[0], mots('Lune', ['italique']), 'REC-03 majuscule et italique gardées');
    K.q1.value = '"non"';
    K.q2.value = '"oui, l\'eau"';
    K.q1.dispatchEvent(new Event('input'));
    bouton('Tous').click();
    await dors(60);
    vrai(texte().includes(`et lune, «${N}oui, l’eau${N}».`), 'REC-03 typographie du texte remplacé', texte());
    K.q1.value = 'ou';
    K.q2.value = 'et';
    K.q1.dispatchEvent(new Event('input'));
    bouton('Tous').click();
    await dors(60);
    vrai(texte().endsWith('Où et où.'), 'REC-03 « ou » n’emporte pas « où »', texte());
    await cliche('chercher-remplacer');
    await touche('Escape');
    // — D'un document à l'autre —
    await K.enregistrer();
    await K.ouvrir(a);
    await dors(120);
    vrai(!$('.trouvaille') && $('#trouver').hidden, 'REC-03 rien ne reste de la recherche d’avant');
    await touche('f', CT + MAJ);
    await dors(60);
    K.qProjet.value = '';
    await taper('bonjour');
    await dors(200);
    await touche('Return');
    await attendre(() => $('.res[aria-current]') && !$('#trouver').hidden);
    egal([
      compte(),
      document.activeElement === K.qProjet
    ], ['1 sur 4', true], 'REC-01 Entrée ouvre le premier résultat');
    await touche('Return');
    await dors(80);
    vrai(compte() === '2 sur 4' && visible(), 'REC-01 Entrée encore : l’endroit suivant, sous les yeux', compte());
    K.qProjet.value = '"puis l\'eau"';
    await K.chercher();
    $('.res').click();
    await dors(200);
    egal([K.q1.value, compte()], ["puis l'eau", '1 sur 1'], 'REC-01 phrase entre guillemets');
    await touche('Escape');
    // — Deux volets, lecture d'un dossier entier —
    K.lancer('diviser_cote');
    await dors(300);
    vue().focus();
    await chercher('bonjour');
    const el = K.actif().el;
    vrai(el.contains($('#trouver')), 'REC-03 la barre est dans le volet actif');
    await cliche('chercher-volets');
    await touche('Escape');
    K.lancer('un_volet');
    await dors(200);
    await K.ouvrir(E().P.manifeste.racines.manuscrit);
    await dors(300);
    vue().focus();
    await touche('Home', CT);
    const total = await chercher('bonjour');
    for (let i = 0; i < 3; i++) await touche('Return');
    vrai(visible() && Number(total.split(' ').at(-1)) >= 4, 'REC-03 manuscrit entier', total);
    await cliche('chercher-manuscrit');
    await touche('Escape');
    // — Un passage ouvert depuis Ctrl+P —
    await coche(1, false);
    const lu = ed().texte(a);
    await touche('p', CT);
    await attendre(() => $('.palette input'));
    await taper('bonjour');
    const passage = await attendre(() => $$('.palette .choixp').find(x => x.dataset.choix === 't' + a));
    passage.click();
    await attendre(() => E().courant === a && !$('#trouver').hidden);
    await dors(150);
    vrai(document.activeElement === K.q1 && compte() === '1 sur 4', 'INT-01 le clavier attend dans la barre', compte());
    await touche('Return');
    egal([compte(), texte()], ['2 sur 4', lu], 'INT-01 Entrée va au suivant, sans effacer le mot trouvé');
    await touche('Escape');
    // — Réglages d'une recherche venue du projet : rendus en fermant —
    K.qProjet.value = '"bonjour"';
    await K.chercher();
    $$('.res').find(x => x.dataset.id === a).click();
    await dors(200);
    const pendant = $$('#trouver input[type=checkbox]')[1].checked;
    vue().focus();
    await touche('Escape');
    egal([
      pendant,
      $$('#trouver input[type=checkbox]')[1].checked
    ], [true, false], 'REC-01 mot entier, pour cette recherche');
    // — Machine à écrire —
    K.prefs.machine = true;
    vue().focus();
    await touche('Home', CT);
    await chercher('bonjour');
    await touche('Return');
    await dors(60);
    vrai(visible(), 'REC-03 en défilement machine à écrire');
    K.prefs.machine = false;
    await touche('Escape');
    // — Lecture seule : on cherche, rien ne change —
    E().P.rapport.lectureSeule = true;
    const intact = texte();
    vue().focus();
    await chercher('bonjour');
    await touche('h', CT);
    vrai($('.tr-plus').hidden && $('.tr-par').hidden, 'REC-03 lecture seule : rien pour remplacer');
    bouton('Tous').click();
    bouton('Celui-ci').click();
    egal(texte(), intact, 'REC-03 lecture seule : le texte ne change pas');
    E().P.rapport.lectureSeule = false;
    await touche('Escape');
    // — Collage démesuré —
    vue().focus();
    await touche('f', CT);
    K.q1.value = 'bonjour '.repeat(5000);
    K.q1.dispatchEvent(new Event('input'));
    egal(compte(), 'Aucun', 'REC-03 collage démesuré');
    await touche('Escape');
    // — Trop à la fois : rien ne change, et c'est dit —
    await neuf('Trop', [para('e '.repeat(8100).trim())]);
    await chercher('e');
    await touche('h', CT);
    K.q2.value = 'i';
    bouton('Tous').click();
    await dors(60);
    vrai(
      !texte().includes('i') && $('#avis').textContent.includes('Trop de passages'),
      'REC-03 trop de remplacements : refusé, et dit'
    );
    await touche('Escape');
    await K.ouvrir(a);
    await dors(120);
    // — Volets étroits, thème clair —
    document.documentElement.dataset.theme = 'clair';
    K.lancer('diviser_cote');
    K.lancer('inspecteur');
    await dors(300);
    vue().focus();
    await chercher('bonjour');
    await touche('h', CT);
    await cliche('chercher-etroit');
    const barre = $('#trouver');
    vrai(barre.scrollWidth <= barre.clientWidth, 'REC-03 rien ne déborde dans un volet étroit', [
      barre.scrollWidth, barre.clientWidth
    ]);
    K.q1.value = 'zzz';
    K.q1.dispatchEvent(new Event('input'));
    await cliche('chercher-etroit-rien');
    K.lancer('un_volet');
    await dors(200);
    vue().focus();
    await chercher('bonjour');
    vrai(barre.scrollWidth <= barre.clientWidth, 'REC-03 rien ne déborde à largeur moyenne', [
      barre.scrollWidth, barre.clientWidth
    ]);
    await cliche('chercher-clair');
    await touche('Escape');
  } catch (e) { vrai(false, 'chercher', String(e) + (e.stack ?? '')); }
  await fin();
})();
