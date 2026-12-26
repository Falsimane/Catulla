// Essais de la réécriture : relire un seul aspect, passes de révision en couleurs, gestion des versions.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, para, planter, remplir, cliche, boite, fort, renoncer, fin, partie, pret, rac, fiche, fils, texte, CT, MA } = outils();
  await pret();
  const N = '\u00a0', F = '\u202f', v0 = K.volets[0], ed = () => K.actif().ed;
  const vus = () => $$('.vu', K.actif().zone).map(x => x.textContent), choisir = (x, v) => {
    x.value = v;
    x.dispatchEvent(new Event('change', { bubbles: true }));
  }, aspect = async a => {
    $(`.relecture [data-aspect=${a}]`, K.actif().el).click();
    await dors(450);
  },
    compte = () => $('.relecture .compte', K.actif().el).textContent,
    avisDit = () => $$('#avis span').map(x => x.textContent).join('|');
  const [visite, hangar, lettre, vide] = await planter(rac().manuscrit, [
    [
      'Une visite',
      {
        contenu: [
          para(`—${N}Vous avez trouvé, dit-il.`),
          para('Il regardait lentement la caisse. Un moment passa. Les vagues forment des plis.'),
          para(`—${N}Oui, répondit Marthe. Partez.`)
        ]
      }
    ],
    [
      'Le hangar',
      { contenu: [para('La porte grinça. Marthe poussa la porte et entra.'), para('Elle referma doucement.')] }
    ],
    ['Lettre', { contenu: [para('Ma chère enfant.')] }],
    ['Vide']
  ]);

  await partie('REC-09', async () => {
    await K.ouvrir(visite);
    await dors(150);
    const avant = ed().contenu(visite);
    await touche('F7');
    await dors(450);
    vrai(
      !$(
        '.relecture',
        v0.el
      ).hidden && v0.zone.classList.contains('relire') && $('.oeil .rond').getAttribute('aria-pressed') === 'true',
      'REC-09 F7 ouvre la barre, l’œil est enfoncé'
    );
    egal(vus(), [`—${N}Vous avez trouvé,`, `—${N}Oui,`, 'Partez.'], 'REC-09 les dialogues seuls, sans les incises');
    vrai(/^2 répliques, \d+\u00a0% du texte$/.test(compte()), 'REC-09 compte et part du dialogue', compte());
    vrai(v0.ed.vue.hasFocus(), 'REC-09 le curseur reste dans le texte');
    const c = getComputedStyle, pale = $$('.ProseMirror p', v0.zone)[1];
    vrai(c(pale).color !== c($('.vu', v0.zone)).color, 'REC-09 le reste s’efface');
    await cliche('relire-dialogues');
    await aspect('narration');
    egal(vus()[0], 'dit-il.', 'REC-09 narration : ce qui n’est pas dit');
    await aspect('adverbes');
    egal(vus(), ['lentement'], 'REC-09 adverbes : ni « moment », ni « forment »');
    vrai(/^1 adverbe en -ment$/.test(compte()), 'REC-09 accord au singulier', compte());
    await cliche('relire-adverbes');
    await K.ouvrir(hangar);
    await dors(500);
    egal([vus(), compte()], [['doucement'], '1 adverbe en -ment'], 'REC-09 l’aspect suit d’un document à l’autre');
    await aspect('repetitions');
    egal(vus(), ['porte', 'porte'], 'REC-09 répétitions proches');
    v0.ed.vue.focus();
    await K.lancer('relire');
    await dors(400);
    vrai(
      $('.relecture', v0.el).hidden && !vus().length && !v0.zone.classList.contains('relire'),
      'REC-09 F7 referme, rien ne reste'
    );
    await K.lancer('relire');
    await dors(450);
    egal(vus().length, 2, 'REC-09 rouvre sur le dernier aspect');
    const q = v0.ed.vue.state;
    v0.ed.aller({ doc: hangar, pos: 1 });
    $$('.relecture .rond', v0.el)[1].click();
    await dors(80);
    const de = v0.ed.vue.state.selection.head;
    vrai(
      v0.ed.vue.state.doc.textBetween(de, de + 5) === 'porte',
      'REC-09 passage suivant',
      v0.ed.vue.state.doc.textBetween(de, de + 5)
    );
    $$('.relecture .rond', v0.el)[1].click();
    $$('.relecture .rond', v0.el)[1].click();
    await dors(60);
    egal(v0.ed.vue.state.selection.head, de, 'REC-09 après le dernier, le premier');
    void q;
    // Pendant la frappe : la relecture suit après une pause.
    v0.ed.aller({ doc: hangar, pos: 200 });
    await taper(' La grue tourne. Cette grue.');
    await dors(600);
    egal(vus(), ['porte', 'porte', 'grue', 'grue'], 'REC-09 mis à jour après la frappe');
    K.lancer('annuler');
    await dors(500);
    await aspect('longues');
    vrai(
      !$('.relecture select', v0.el).hidden && compte() === 'Rien à montrer ici',
      'REC-09 aucune phrase longue : c’est dit'
    );
    await K.ouvrir(rac().manuscrit);
    await K.actif().regarder('texte');
    await aspect('dialogues');
    egal(vus().length, 3, 'REC-09 vue continue');
    await K.actif().regarder('liege');
    await dors(150);
    vrai($('.relecture', v0.el).hidden && $('.oeil', v0.el).hidden, 'REC-09 absente du liège');
    await K.actif().regarder('texte');
    await dors(300);
    vrai(!$('.relecture', v0.el).hidden, 'REC-09 revient avec le texte');
    $('.relecture [data-aspect=dialogues]', v0.el).focus();
    await touche('Escape');
    await dors(300);
    vrai(!v0.relire.aspect && v0.ed.vue.hasFocus(), 'REC-09 Échap ferme et rend le texte');
    await K.ouvrir(visite);
    await K.enregistrer();
    egal(await invoke('lire', { id: visite }), avant, 'REC-09 rien n’est écrit dans le document');
  });

  const coul = i => {
    const r = [];
    ed().vue.state.doc.descendants(n => {
      if (n.isText) {
        const m = n.marks.find(x => x.type.name === 'revision');
        if (m) r.push([m.attrs.passe, n.text]);
      }
    });
    void i;
    return r;
  }, reg = () => S.P.manifeste.reglages.revisions ?? [], chip = () => $('#passe');
  await partie('NOT-08', async () => {
    await K.ouvrir(hangar);
    vrai(chip().hidden, 'NOT-08 rien au pied sans passe');
    K.lancer('colorer');
    await boite();
    egal($('dialog [name=nom]').value, 'Deuxième jet', 'NOT-08 première passe : nom proposé');
    await cliche('passe-nouvelle');
    await fort();
    await attendre(() => reg().length === 1);
    await attendre(() => !$('dialog'));
    await dors(150);
    const p1 = reg()[0].id;
    vrai(
      !chip().hidden && chip().textContent === 'Deuxième jet' && reg()[0].couleur === 'r1',
      'NOT-08 puce au pied',
      chip().textContent
    );
    egal((await invoke('instantanes', { id: hangar })).map(x => x.titre), [
      `Avant «${N}Deuxième jet${N}»`
    ], 'NOT-08 une version de chaque texte écrit est gardée');
    egal((await invoke('instantanes', { id: vide })).length, 0, 'NOT-08 pas des textes vides');
    ed().aller({ doc: hangar, pos: 200 });
    ed().vue.focus();
    await taper(' Puis rien.');
    egal(coul(), [[p1, ' Puis rien.']], 'NOT-08 la frappe se colore, d’un seul tenant');
    {
      const x = document.createElement('i');
      x.style.color = 'var(--r1)';
      document.body.append(x);
      vrai(getComputedStyle($('.rev')).color === getComputedStyle(x).color, 'NOT-08 en rouge');
      x.remove();
    }
    await touche('Return');
    await taper('Neuf.');
    egal(coul().at(-1), [p1, 'Neuf.'], 'NOT-08 paragraphe suivant aussi');
    K.lancer('annuler');
    await dors(60);
    K.lancer('retablir');
    await dors(60);
    egal(coul().at(-1)[0], p1, 'NOT-08 annuler, rétablir');
    ed().aller({ doc: hangar, pos: 4 });
    await taper('grande ');
    egal(coul()[0], [p1, 'grande '], 'NOT-08 au milieu d’un mot ancien');
    // La typographie automatique et le collage prennent la couleur ; déplacer un paragraphe, non.
    ed().aller({ doc: hangar, pos: 200 });
    await taper(' Quoi?');
    egal(coul().at(-1), [p1, `Neuf. Quoi${F}?`], 'NOT-08 corrections de frappe colorées aussi');
    ed().aller({ doc: hangar, pos: 3 });
    await touche('Down', 8);
    await dors(100);
    vrai(
      !coul().some(x => x[1].includes('porte grinça')),
      'NOT-08 un paragraphe déplacé garde ses couleurs d’avant',
      coul()
    );
    K.lancer('annuler');
    await dors(80);
    chip().click();
    await dors(250);
    vrai(
      $('.volante.revision') && /mots?$/.test($('.passe small').textContent) && $('.volante [name=colorer]').checked,
      'NOT-08 panneau : interrupteur, passe et mots',
      $('.passe small')?.textContent
    );
    await cliche('revision');
    $('.volante [name=colorer]').click();
    await dors(80);
    vrai(chip().classList.contains('eteint') && chip().textContent === 'Révision', 'NOT-08 mise en pause');
    await touche('Escape');
    await dors(60);
    vrai(!$('.volante'), 'NOT-08 Échap ferme le panneau');
    ed().vue.focus();
    const n = coul().length;
    ed().aller({ doc: hangar, pos: 7 });
    await taper('X');
    vrai(
      !coul().some(x => x[1].includes('X')),
      'NOT-08 en pause, une lettre tapée au milieu d’un passage coloré reste à l’encre',
      coul()
    );
    K.lancer('annuler');
    await dors(60);
    egal(coul().length, n, 'NOT-08 et rien d’autre ne bouge');
    chip().click();
    await dors(150);
    $$('.volante .ligne').find(b => /Nouvelle passe/.test(b.textContent)).click();
    await boite();
    egal([
      $('dialog [name=nom]').value,
      $('dialog [name=couleur]:checked').value
    ], ['Troisième jet', 'r2'], 'NOT-08 seconde passe : nom et couleur libres');
    $('dialog [name=garder]').click();
    await fort();
    await attendre(() => reg().length === 2);
    await dors(150);
    const p2 = reg()[1].id;
    egal((await invoke('instantanes', { id: hangar })).length, 1, 'NOT-08 versions facultatives');
    await K.ouvrir(lettre);
    ed().aller({ doc: lettre, pos: 200 });
    ed().vue.focus();
    await taper(' Adieu.');
    egal(coul(), [[p2, ' Adieu.']], 'NOT-08 la passe choisie colore');
    ed().vue.dispatch(ed().vue.state.tr.setSelection(ed().vue.state.selection.constructor.create(
      ed().vue.state.doc,
      2,
      4
    )));
    await taper('Ta');
    egal(coul()[0], [p2, 'Ta'], 'NOT-08 remplacer une sélection');
    K.lancer('note');
    await dors(200);
    await taper('une note');
    await touche('Escape');
    await dors(80);
    let dans = '';
    ed().vue.state.doc.descendants(x => {
      if (x.type.name === 'note') x.forEach(y => {
        dans += y.marks.some(m => m.type.name === 'revision') ? y.text : '';
      });
    });
    egal(dans, 'une note', 'NOT-08 une note de bas de page aussi');
    K.lancer('i_fiche');
    await dors(200);
    $('.znotes .ProseMirror').focus();
    await taper('mémo');
    await K.enregistrer();
    vrai(!JSON.stringify((await invoke('lire_plusieurs', {
      ids: [lettre]
    }))[0].notes).includes('revision'), 'NOT-08 jamais dans les notes de travail');
    K.lancer('inspecteur');
    await dors(100);
    // F9 : passage suivant, d'un document à l'autre.
    K.lancer('colorer');
    await dors(60);
    chip().click();
    await dors(200);
    $(`[data-passe=${CSS.escape(p1)}]`, $('.volante')).click();
    await dors(60);
    await touche('Escape');
    await K.ouvrir(visite);
    ed().vue.focus();
    await touche('F9');
    await dors(450);
    const sel = () => { const s = ed().vue.state; return s.doc.textBetween(s.selection.from, s.selection.to); };
    vrai(K.etat().courant === hangar && sel() === 'grande ', 'NOT-08 F9 mène au document suivant', sel());
    await touche('F9');
    await dors(80);
    egal(sel(), ' Puis rien.', 'NOT-08 puis au passage suivant');
    await touche('F9', MA);
    await dors(80);
    egal(sel(), 'grande ', 'NOT-08 Maj+F9 revient');
    K.lancer('passe_comparer');
    await boite();
    await dors(300);
    vrai(
      $('dialog [name=de]').selectedOptions[0].textContent.startsWith('Avant')
      && $$('dialog ins').some(x => x.textContent.includes('grande')),
      'NOT-08 comparaison avec l’état d’avant'
    );
    await cliche('passe-comparer');
    await fort();
    vrai(!/Mise en forme/.test(document.body.textContent), 'NOT-08 la couleur n’est pas une mise en forme');
    await K.enregistrer();
    await K.ouvrir(lettre);
    const r = await invoke('compiler_apercu', {
      demande: {
        sortie: 'html',
        contenu: { quoi: 'documents', ids: [lettre] },
        livre: {},
        associations: {},
        options: {}
      },
      format: (await invoke('formats')).formats[0]
    }).then(JSON.stringify).catch(e => 'ERREUR ' + JSON.stringify(e));
    vrai(r.includes('Adieu') && !/revision|rv-/.test(r), 'NOT-08 aucune trace dans un livre compilé', r.slice(0, 200));
    // Retirer les couleurs : ce document, puis tout le projet ; annulable.
    K.lancer('passe_effacer');
    await boite();
    choisir($('dialog [name=passe]'), '');
    await cliche('passe-effacer');
    await fort();
    await attendre(() => !coul().length);
    egal([coul().length, texte(lettre).includes('Adieu')], [0, true], 'NOT-08 couleurs retirées, texte intact');
    await K.annulerOp();
    await dors(200);
    vrai(coul().length > 0, 'NOT-08 annulable');
    K.lancer('passe_effacer');
    await boite();
    choisir($('dialog [name=passe]'), '');
    choisir($('dialog [name=ou]'), 'projet');
    await fort();
    await dors(400);
    egal(await invoke('revisions'), [], 'NOT-08 plus aucune couleur dans le projet');
    chip().click();
    await dors(200);
    $$('.passe .rond')[1].click();
    await boite();
    await dors(100);
    $('dialog [data-cle=rv_oter]').click();
    await dors(200);
    egal(reg().map(p => p.id), [p1], 'NOT-08 passe sans couleur : supprimée');
    await K.enregistrer();
    K.lancer('fermer_projet');
    await attendre(() => $('#accueil'));
    $('.rec').click();
    await pret();
    await dors(200);
    egal([reg().length, chip().textContent], [1, 'Deuxième jet'], 'NOT-08 retrouvée à la réouverture');
  });
  await fin();
})();
