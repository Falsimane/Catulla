// Essais des signets, des volets, de la frappe assistée, de la recherche par mise en forme, des répétitions et de l'impression.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, souris, clic, para, planter, remplir, cliche, boite, fort, renoncer, fin, partie, pret, rac, rang, fiche, fils, CT, AL, MA } = outils();
  await pret();
  const reg = () => S.P.manifeste.reglages,
    change = x => x.dispatchEvent(new Event('change', { bubbles: true })), choisir = (x, v) => {
      x.value = v;
      change(x);
    },
    entree = n => $$('.menu').at(-1) && [
      ...$$('.menu').at(-1).querySelectorAll('button')
    ].find(b => b.querySelector('span')?.textContent === n),
    v0 = K.volets[0], off = c => !!K.C[c].off?.(), dossier = window.__dossier;
  const aller = async (i, o = {}) => {
    K.choisir(i);
    await dors(40);
    await clic($(`#arbre .ligne[data-id="${i}"]`), o);
    await dors(150);
  },
    avisDit = () => $$('#avis span').map(x => x.textContent).join('|'),
    corps = () => $('#cote .corps'),
    signets = () => $$('.signet').map(x => x.querySelector('span').textContent), dit = i => {
      const n = v0.ed.vue.state.doc;
      let r = '';
      n.forEach(s => { if (s.attrs.id === i) s.forEach(p => { r += p.textContent + '\n'; }); });
      return r.replace(/\n$/, '');
    };
  const TS = v0.ed.vue.state.selection.constructor, finDe = async i => {
    await K.ouvrir(i);
    const v = K.actif().ed.vue;
    let p = 0;
    v.state.doc.descendants((n, q) => { if (n.isTextblock) p = q + 1 + n.content.size; });
    v.dispatch(v.state.tr.setSelection(TS.create(v.state.doc, p)));
    v.focus();
    await dors(120);
  };

  const [port, sauve, fic, tante, vide, frappe] = await planter(rac().manuscrit, [
    [
      'Le port',
      {
        contenu: [
          para('Marthe arrive au port. Marthe regarde la mer.'),
          {
            type: 'paragraphe',
            attrs: { style: 'corps' },
            content: [
              { type: 'text', text: 'Elle lit ' },
              { type: 'text', marks: [{ type: 'italique' }], text: 'La Vague' },
              { type: 'text', text: ' en attendant.' }
            ]
          }
        ]
      }
    ],
    ['Le sauvetage', { contenu: [para('La mer monte, la mer gronde.')] }],
    ['Fiche de Marthe', { synopsis: 'Quarante ans, têtue.', contenu: [para('Née au port en 1961.')] }],
    ['Lettre de la tante', { contenu: [para('Ma chère enfant.')] }],
    ['À supprimer'],
    ['Frappe', { contenu: [para('')] }]
  ]);

  await partie('NAV-04', async () => {
    await K.ouvrir(port);
    K.lancer('diviser_cote');
    await dors(300);
    const v1 = K.volets[1], bouton = v => v.el.querySelector('[data-c=verrouiller]');
    await v0.focus();
    vrai(!bouton(v0).hidden && !off('verrouiller'), 'NAV-04 bouton de verrou avec deux volets');
    bouton(v0).click();
    await dors(80);
    vrai(v0.verrou && bouton(v0).getAttribute('aria-pressed') === 'true', 'NAV-04 verrouillé');
    await aller(sauve);
    vrai(v0.sel[0] === port && v1.sel[0] === sauve, 'NAV-04 le classeur ouvre dans l’autre volet', [
      v0.sel[0] === port,
      v1.sel[0] === sauve
    ].join());
    await cliche('verrou');
    vrai(K.prefs.projets[S.P.chemin].volets[0].verrou === true, 'NAV-04 gardé pour la prochaine ouverture');
    bouton(v1).click();
    await aller(tante);
    vrai(
      v0.sel[0] === port && v1.sel[0] === sauve && /verrouillés/.test(avisDit()),
      'NAV-04 deux verrous : rien ne bouge, et c’est dit'
    );
    v0.focus();
    await dors(60);
    K.lancer('doc_suiv');
    await dors(200);
    vrai(v0.sel[0] === sauve, 'NAV-04 avancer dans le volet reste possible');
    K.lancer('retour');
    await dors(200);
    bouton(v0).click();
    bouton(v1).click();
    await dors(60);
    vrai(!v0.verrou && !v1.verrou, 'NAV-04 déverrouillés');
    // Où mène un clic dans le classeur.
    const cible = async n => { K.C.cible_clic.sous().find(x => x.nom === n).faire(); await dors(40); };
    hv(v0);
    function hv(v) { v.focus(); }
    await dors(80);
    await cible('Dans l’autre volet');
    await aller(tante);
    vrai(
      v1.sel[0] === tante && v0.sel[0] === port && K.actif() === v0,
      'NAV-03 clic vers l’autre volet, sans quitter le sien'
    );
    await cible('Toujours dans le second volet');
    await aller(sauve);
    vrai(v1.sel[0] === sauve && v0.sel[0] === port, 'NAV-03 toujours le second volet');
    await cible('Rien : il choisit seulement');
    await aller(tante);
    vrai(v0.sel[0] === port && v1.sel[0] === sauve && S.choix.has(tante), 'NAV-03 le clic choisit sans ouvrir');
    $('#arbre').focus();
    await touche('Return');
    await dors(250);
    vrai(K.actif().sel[0] === tante, 'NAV-03 Entrée ouvre quand même');
    await cible('Dans le volet actif');
    K.lancer('un_volet');
    await dors(150);
    vrai(off('verrouiller') && !v0.verrou, 'NAV-03 un seul volet : pas de verrou');
    await aller(port);
    vrai(v0.sel[0] === port, 'NAV-03 retour au réglage d’origine');
  });
  await partie('NAV-05', async () => {
    const v = v0;
    K.choisir(rac().manuscrit);
    await K.ouvrir(rac().manuscrit);
    await v.regarder('liege');
    await dors(150);
    K.lancer('diviser_cote');
    await dors(300);
    const v1 = K.volets[1];
    await v1.regarder('texte');
    await v.focus();
    await dors(100);
    K.lancer('suivre_fiche');
    await dors(80);
    vrai(v.prefs.suivi && v.el.querySelector('.entete [aria-pressed=true]'), 'NAV-05 bouton du liège enfoncé');
    const f = i => v.el.querySelector(`.fiche[data-id="${i}"] .ico`);
    await clic(f(sauve));
    await dors(350);
    vrai(v1.sel[0] === sauve && v.sel[0] === rac().manuscrit && K.actif() === v && (() => {
      const b = v.el.getBoundingClientRect(),
        f = v.el.querySelector('.entete').lastElementChild.getBoundingClientRect();
      return f.width > 0 && f.right <= b.right;
    })(), 'NAV-05 la fiche choisie s’ouvre à côté, le liège garde la main');
    await cliche('suivi');
    await touche('Right');
    await dors(350);
    vrai(v1.sel[0] === fic, 'NAV-05 et suit les flèches');
    v1.verrou = true;
    await clic(f(tante));
    await dors(350);
    vrai(v1.sel[0] === fic, 'NAV-05 un volet verrouillé ne suit pas');
    v1.verrou = false;
    K.lancer('suivre_fiche');
    await clic(f(port));
    await dors(300);
    vrai(v1.sel[0] === fic, 'NAV-05 désactivé');
    await v.regarder('texte');
    K.lancer('un_volet');
    await dors(150);
  });

  await partie('TYP-10', async () => {
    K.prefs.abrev = [['mm', 'Marthe Morvan'], ['pdt', 'pendant'], ['qq', 'quelqu’un']];
    await finDe(frappe);
    await taper('Avec mm ');
    egal(dit(frappe), 'Avec Marthe Morvan ', 'TYP-10 développée à l’espace');
    await touche('z', CT);
    egal(dit(frappe).trimEnd(), 'Avec mm', 'TYP-10 Ctrl+Z rend l’abréviation');
    await taper(' et Pdt');
    await touche('comma');
    egal(dit(frappe).slice(-12), ' et Pendant,', 'TYP-10 à la ponctuation, majuscule gardée', dit(frappe));
    await taper(' qq');
    await touche('Return');
    await taper('comm ');
    egal(dit(frappe).split('\n').slice(-2), [
      dit(frappe).split('\n').at(-2),
      'comm '
    ], 'TYP-10 au milieu d’un mot : rien');
    vrai(dit(frappe).split('\n').at(-2).endsWith('quelqu’un'), 'TYP-10 à la ligne', dit(frappe));
    K.prefs.abreger = false;
    await taper('mm ');
    vrai(dit(frappe).endsWith('mm '), 'TYP-10 désactivées');
    K.prefs.abreger = true;
    K.lancer('preferences');
    await boite();
    const page = $$('dialog .pages button').find(b => /ypo/.test(b.textContent));
    page?.click();
    await dors(80);
    vrai($$('.abrev').length === 3, 'TYP-10 liste dans les préférences');
    $('[data-c=ab_ajouter]').click();
    await dors(40);
    vrai(document.activeElement.name === 'ab-de-3', 'TYP-10 nouvelle ligne sous le curseur');
    remplir($('[name=ab-de-3]'), 'cad');
    remplir($('[name=ab-en-3]'), 'c’est-à-dire');
    $('[data-c=ab_ajouter]').click();
    await cliche('abreviations');
    await fort();
    egal(K.prefs.abrev.length, 4, 'TYP-10 ligne laissée vide : oubliée');
  });
  await partie('EDT-21', async () => {
    await finDe(frappe);
    const avant = dit(frappe);
    K.lancer('caracteres');
    await boite();
    $('dialog [data-signe="—"]').click();
    $('dialog [data-signe="É"]').click();
    await dors(60);
    egal(dit(frappe), avant + '—É', 'EDT-21 signes posés au curseur, la boîte reste');
    vrai(
      $('dialog fieldset [data-signe="É"]') === $$('dialog .signes')[0].firstChild,
      'EDT-21 derniers utilisés en tête'
    );
    await cliche('caracteres');
    await fort();
    vrai(K.actif().ed.vue.hasFocus(), 'EDT-21 retour au texte');
    const d = K.C.inserer_date.sous();
    vrai(d.length === 5 && /\d{4}$/.test(d[0].nom), 'EDT-21 formes de date', d.map(x => x.nom).join(' ; '));
    d[0].faire();
    await dors(60);
    vrai(dit(frappe).endsWith(d[0].nom), 'EDT-21 date insérée');
    const pose = dit(frappe);
    K.actif().ed.vue.focus();
    await touche('z', CT);
    await dors(80);
    egal(dit(frappe), pose.slice(0, -d[0].nom.length), 'EDT-21 un seul Ctrl+Z la retire');
  });
  await partie('REC-08', async () => {
    await K.ouvrir(tante);
    K.lancer('style_chercher');
    await boite();
    await dors(150);
    const q = $('dialog [name=style]');
    vrai([
      ...q.options
    ].some(o => o.value === 'forme:italique'
      && /\(1\)/.test(o.textContent)), 'REC-08 mises en forme proposées, comptées');
    choisir(q, 'forme:italique');
    await dors(60);
    vrai(
      $$('dialog .occ').length === 1
      && $('dialog .occ b').textContent === 'La Vague'
      && $('dialog .occ input').hidden
      && $('dialog [name=vers]').hidden
      && $('dialog .fort').hidden,
      'REC-08 passage trouvé'
    );
    await cliche('formes');
    $('dialog .occ button').click();
    await dors(400);
    const s = K.actif().ed.vue.state;
    vrai(
      K.actif().sel[0] === port && s.doc.textBetween(s.selection.from, s.selection.to) === 'La Vague',
      'REC-08 un clic y mène'
    );
  });
  await partie('OBJ-06', async () => {
    K.choisir(port);
    K.lancer('frequences');
    await boite();
    await dors(150);
    const mots = () => $$('dialog .mot').map(b => [b.dataset.mot, Number(b.querySelector('b').textContent)]);
    vrai(
      mots()[0][0] === 'mer' && mots()[0][1] === 3,
      'OBJ-06 le mot le plus répété en tête, mots-outils écartés',
      mots().slice(0, 4).join(' ')
    );
    $('dialog [name=outils]').click();
    await dors(40);
    vrai(mots().some(m => m[0] === 'la'), 'OBJ-06 mots-outils à la demande');
    $('dialog [name=outils]').click();
    choisir($('dialog [name=ou]'), 'choix');
    await dors(200);
    vrai(
      mots().find(m => m[0] === 'Marthe')?.[1] === 2 && !mots().some(m => m[0] === 'gronde'),
      'OBJ-06 dans le document choisi seulement',
      mots().join(' ')
    );
    await cliche('repetitions');
    remplir($('dialog [name=mot]'), 'REGARDE');
    await dors(40);
    egal(mots(), [['regarde', 1]], 'OBJ-06 filtre');
    choisir($('dialog [name=ou]'), 'manuscrit');
    await dors(150);
    remplir($('dialog [name=mot]'), 'mer');
    await dors(40);
    $('dialog .mot').click();
    await attendre(() => $$('#resultats .res').length === 2);
    egal($$('#resultats .res').map(x => x.dataset.id).sort(), [port, sauve].sort(), 'OBJ-06 un clic montre où');
    K.qProjet.focus();
    await touche('Escape');
    await dors(80);
    vrai(!$('.q button.actif'), 'OBJ-06 la recherche retrouve ses réglages en se fermant');
  });
  await partie('IPR-01', async () => {
    await K.ouvrir(port);
    S.contexte = 'texte';
    const f = `${dossier}/epreuve.pdf`;
    await invoke('essai_dialogue', { reponse: f });
    K.lancer('imprimer');
    await boite();
    egal([
      $('dialog [name=quoi]').value,
      $('dialog [name=mise]').value
    ], ['document', 'epreuve'], 'IPR-01 le document ouvert, en épreuve de relecture');
    await cliche('imprimer');
    await fort();
    vrai(await attendre(() => /1 page envoyée/.test(avisDit()), 9000), 'IPR-01 document imprimé', avisDit());
    K.lancer('imprimer');
    await boite();
    choisir($('dialog [name=quoi]'), 'manuscrit');
    await fort();
    vrai(
      await attendre(
        () => $$('#avis span').some(x => /pages? envoyées?/.test(x.textContent) && !/^1 page/.test(x.textContent))
          || avisDit().split('envoyée').length > 2,
        9000
      ),
      'IPR-01 tout le manuscrit',
      avisDit()
    );
    egal(K.prefs.impression.quoi, 'manuscrit', 'IPR-01 choix gardés');
    await invoke('essai_dialogue', { reponse: null });
    const n = $$('#avis span').length;
    K.lancer('imprimer');
    await boite();
    await fort();
    await dors(600);
    vrai($$('#avis span').length <= n && !/échoué/.test(avisDit()), 'IPR-01 renoncer dans la boîte du bureau : rien');
    const [seul] = await planter(rac().recherche, [['Note de recherche', { contenu: [para('Les phares bretons.')] }]]);
    await K.ouvrir(seul);
    S.contexte = 'texte';
    await invoke('essai_dialogue', { reponse: `${dossier}/recherche.pdf` });
    K.lancer('imprimer');
    await boite();
    choisir($('dialog [name=quoi]'), 'document');
    const m = avisDit().split('1 page envoyée').length;
    await fort();
    vrai(
      await attendre(() => avisDit().split('1 page envoyée').length > m, 9000),
      'IPR-01 un document hors du manuscrit s’imprime aussi',
      avisDit()
    );
  });
  await fin();
})();
