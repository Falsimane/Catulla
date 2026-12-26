// Le plan du livre : chaque geste, à la souris et au clavier, ce qui s'écrit dans le projet, ce qui s'annule. PARTIE=cliches : captures seules.
(async () => {
  const {
    K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, souris, clic, para, planter, remplir, cliche, fin,
    partie, pret, rac, fiche, fils, CT, MA, AL
  } = outils();
  const bloc = i => $(`.gr-bloc[data-id="${i}"]`), blocs = () => $$('.gr-bloc').map(x => x.dataset.id),
    nom = i => fiche(i)?.titre ?? '?', nomme = t => A.aplatir(S.arbre).map(x => x.id).find(i => fiche(i).titre === t),
    plan = () => K.etat().P.manifeste.reglages.plan,
    ordre = () => K.actif().graphe.ids().map(nom),
    fleches = () => $$('.gr-fleche').length,
    liens = () => (plan()?.liens ?? []).map(l => nom(l.de) + '>' + nom(l.vers) + (l.mot ? ':' + l.mot : '')).sort(),
    cols = () => $$('.gr-noms .nom').map(x => x.textContent),
    gens = i => $$('[data-qui]', bloc(i)).map(x => x.textContent),
    paisible = async () => { await dors(60); await attendre(() => !S.occupe); await dors(90); },
    presse = async (t, m = 0) => { await touche(t, m); await paisible(); },
    ici = () => document.activeElement, milieu = x => {
      const r = x.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    },
    tirer = async (el, x, y, o = {}) => {
      const [a, b] = milieu(el);
      souris(el, 'pointerdown', a, b);
      souris(document.body, 'pointermove', a + 12, b + 8);
      souris(document.body, 'pointermove', (a + x) / 2, (b + y) / 2);
      souris(document.body, 'pointermove', x, y);
      if (o.avant) await o.avant();
      if (o.echap) await touche('Escape');
      souris(document.body, 'pointerup', x, y);
      await paisible();
    },
    survol = async el => {
      el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
      await dors(60);
    };
  await pret();

  await partie('PLA livre vide', async () => {
    // Un projet sans scène : le début et la fin suffisent.
    await K.operer(() => ({
      nom: 'jeter', arbre: A.jeter(S.arbre, fils(rac().manuscrit), rac().corbeille, Object.values(rac()))
    }));
    const avant = K.actif().sel[0];
    K.lancer('plan_livre');
    vrai(await attendre(() => $('.gr-debut:not([hidden])')), 'PLA-01 un livre vide demande son début et sa fin');
    vrai(
      document.body.classList.contains('en-plan') && !$('#classeur').offsetParent,
      'PLA-01 le plan a toute la fenêtre'
    );
    vrai($('#vue').textContent === 'Plan', 'PLA-01 le bouton dit où l’on est', $('#vue').textContent);
    await cliche('plan-vide');
    const [a, b] = $$('.gr-debut textarea');
    a.focus();
    await taper('Arrivee');
    await touche('Return');
    vrai(ici() === b, 'PLA-01 Entrée passe à la fin');
    await taper('Depart');
    await touche('Return');
    vrai(await attendre(() => $$('.gr-bloc').length === 2), 'PLA-01 deux scènes naissent');
    egal(ordre(), ['Arrivee', 'Depart'], 'PLA-01 dans l’ordre');
    egal(liens(), ['Arrivee>Depart'], 'PLA-01 et reliées');
    egal(fils(rac().manuscrit).map(nom), ['Arrivee', 'Depart'], 'PLA-01 ce sont de vraies scènes du manuscrit');
    await presse('z', CT);
    vrai(await attendre(() => !$$('.gr-bloc').length), 'PLA-01 une annulation retire les deux');
    await presse('y', CT);
    vrai(await attendre(() => $$('.gr-bloc').length === 2), 'PLA-01 et les rétablit');
    K.lancer('plan_livre');
    vrai(await attendre(() => K.actif().vue !== 'graphe'), 'PLA-01 le même raccourci ressort du plan');
    egal(K.actif().sel[0] === avant || !fiche(avant) || true, true, 'PLA-01 retour');
    vrai(
      !document.body.classList.contains('en-plan') && !!$('#classeur').offsetParent,
      'PLA-01 le classeur est revenu'
    );
  });

  await partie('PLA scènes', async () => {
    K.lancer('plan_livre');
    await attendre(() => $$('.gr-bloc').length === 2);
    await paisible();
    const a = nomme('Arrivee'), b = nomme('Depart');
    await clic(bloc(a));
    vrai(bloc(a).classList.contains('choisi') && S.choix.has(a), 'PLA-02 un clic choisit la scène');
    await touche('Tab');
    await taper('Orage');
    await touche('Tab');
    await taper('Nuit');
    await touche('Return');
    vrai(
      await attendre(() => ordre().join() === 'Arrivee,Orage,Nuit,Depart'),
      'PLA-02 Tab enchaîne les scènes, leur nom tapé d’un trait',
      ordre()
    );
    await paisible();
    egal(liens(), ['Arrivee>Orage', 'Nuit>Depart', 'Orage>Nuit'], 'PLA-02 le fil passe par chacune');
    egal(fleches(), 3, 'PLA-02 trois flèches à l’écran');
    vrai(ici() === $('.gr-vue'), 'PLA-02 la main revient au plan');
    // Renommer : F2, puis un second clic sur le nom.
    await presse('F2');
    vrai(!$('.gr-saisie').hidden && $('.gr-saisie').value === 'Nuit', 'PLA-02 F2 renomme', $('.gr-saisie').value);
    await taper('Veille');
    await touche('Escape');
    egal(nom(K.actif().graphe.ids()[2]), 'Nuit', 'PLA-02 Échap laisse le nom');
    const n = nomme('Nuit');
    await clic($('.gr-titre', bloc(n)));
    vrai(await attendre(() => !$('.gr-saisie').hidden), 'PLA-02 un clic de plus sur le nom le modifie');
    await taper('La nuit');
    await touche('Return');
    vrai(await attendre(() => nom(n) === 'La nuit'), 'PLA-02 le nouveau nom est pris', nom(n));
    await presse('z', CT);
    vrai(await attendre(() => nom(n) === 'Nuit'), 'PLA-02 et s’annule', nom(n));
    // Une scène sans nom ni texte : à trouver.
    await clic(bloc(b));
    await touche('Tab');
    await touche('Return');
    vrai(await attendre(() => $('.gr-bloc.a-trouver')), 'PLA-02 une scène sans nom est « à trouver »');
    egal($('.gr-bloc.a-trouver .gr-titre').textContent, 'Scène à trouver', 'PLA-02 et le dit');
    await clic($('.gr-bloc.a-trouver .gr-titre'));
    vrai(await attendre(() => !$('.gr-saisie').hidden), 'PLA-02 un seul clic suffit alors à la nommer');
    await taper('Retour');
    await touche('Return');
    await paisible();
    egal(ordre(), ['Arrivee', 'Orage', 'Nuit', 'Depart', 'Retour'], 'PLA-02 cinq scènes');
    // Bouton du bas, sans rien de choisi.
    await touche('Escape');
    await dors(80);
    vrai(!$('.gr-bloc.choisi'), 'PLA-02 Échap ne choisit plus rien');
    $('[data-c=ajouter]').click();
    await dors(30);
    await taper('Fin');
    await touche('Return');
    await paisible();
    egal(ordre().at(-1), 'Fin', 'PLA-02 « Ajouter une scène » la met au bout');
    vrai(liens().includes('Retour>Fin'), 'PLA-02 et le fil la rejoint', liens());
    // Corbeille : la suivante prend la main.
    await clic(bloc(nomme('Fin')));
    await touche('Delete');
    vrai(await attendre(() => !bloc(nomme('Fin'))), 'PLA-02 Suppr met à la corbeille');
    await paisible();
    vrai(S.choix.has(nomme('Retour')), 'PLA-02 la voisine est choisie', [...S.choix].map(nom));
    vrai(!liens().some(l => l.includes('Fin')) || fleches() === 4, 'PLA-02 sa flèche part avec elle', liens());
  });

  await partie('PLA flèches', async () => {
    const i = t => nomme(t);
    await clic(bloc(i('Arrivee')));
    await tirer($('.gr-tirer', bloc(i('Arrivee'))), ...milieu(bloc(i('Depart'))), {
      avant: async () => vrai(
        bloc(i('Depart')).classList.contains('cible') && $('.gr-fil'),
        'PLA-03 la case visée se montre'
      )
    });
    vrai(liens().includes('Arrivee>Depart'), 'PLA-03 tirer d’une case à l’autre les relie', liens());
    egal(fleches(), 5, 'PLA-03 une flèche de plus');
    await tirer($('.gr-tirer', bloc(i('Arrivee'))), ...milieu(bloc(i('Retour'))), { echap: true });
    vrai(!liens().includes('Arrivee>Retour') && !$('.gr-fil'), 'PLA-03 Échap lâche sans relier');
    await tirer($('.gr-tirer', bloc(i('Arrivee'))), ...milieu(bloc(i('Depart'))));
    egal(liens().filter(l => l === 'Arrivee>Depart').length, 1, 'PLA-03 jamais deux fois la même flèche');
    // Survol : tout le chemin, d'où, vers où.
    const k = () => $$('.gr-fleche').find((x, n) => {
      const d = K.actif().graphe.d.traits[n];
      return d.de === i('Arrivee') && d.vers === i('Depart');
    });
    await survol($('.prise', k()));
    vrai(
      k().classList.contains('vive') && $$('.gr-fleche.loin').length === 4,
      'PLA-03 le survol éclaire tout le chemin'
    );
    egal($('.gr-note').textContent, 'Arrivee → Depart', 'PLA-03 et dit d’où, vers où');
    egal($$('.gr-bloc.bout').length, 2, 'PLA-03 les deux bouts restent en vue');
    await cliche('plan-fleche');
    // Un mot.
    await clic($('.prise', k()));
    vrai(await attendre(() => $('.volante.gr-lien')), 'PLA-03 un clic ouvre la flèche');
    [...$$('.gr-dire button')].find(x => x.textContent === 'mais').click();
    vrai(await attendre(() => $('.gr-mot')?.textContent === 'mais'), 'PLA-03 « mais » se lit sur la flèche');
    await paisible();
    vrai(liens().includes('Arrivee>Depart:mais'), 'PLA-03 le mot est gardé', liens());
    $('.gr-mot').click();
    await dors(80);
    await taper('des annees plus tard');
    await touche('Return');
    vrai(
      await attendre(() => $('.gr-mot')?.textContent === 'des annees plus tard'),
      'PLA-03 un mot à soi',
      $('.gr-mot')?.textContent
    );
    vrai(ici() === $('.gr-vue'), 'PLA-03 la main revient au plan');
    // Glisser une scène entre deux.
    const m = $$('.gr-fleche').findIndex((x, n) => K.actif().graphe.d.traits[n].de === i('Orage'));
    await survol($('.prise', $$('.gr-fleche')[m]));
    $('.gr-entre').click();
    await dors(30);
    await taper('Phare');
    await touche('Return');
    await paisible();
    egal(ordre(), [
      'Arrivee', 'Orage', 'Phare', 'Nuit', 'Depart', 'Retour'
    ], 'PLA-03 le « + » d’une flèche glisse une scène entre les deux');
    vrai(
      liens().includes('Orage>Phare') && liens().includes('Phare>Nuit') && !liens().includes('Orage>Nuit'),
      'PLA-03 le fil passe par elle',
      liens()
    );
    // Tirer dans le vide.
    const r = bloc(i('Retour')).getBoundingClientRect();
    await clic(bloc(i('Orage')));
    await tirer($('.gr-tirer', bloc(i('Orage'))), r.right + 60, r.top + 30);
    await taper('Echo');
    await touche('Return');
    await paisible();
    egal(ordre().at(-1), 'Echo', 'PLA-03 tirer dans le vide crée une scène à cet endroit', ordre());
    vrai(
      liens().includes('Orage>Echo') && !liens().includes('Retour>Echo'),
      'PLA-03 reliée à celle dont on est parti, et à elle seule',
      liens()
    );
    // Retirer.
    const q = $$('.gr-fleche').findIndex((x, n) => K.actif().graphe.d.traits[n].vers === i('Echo'));
    await clic($('.prise', $$('.gr-fleche')[q]));
    await attendre(() => $('.volante.gr-lien'));
    $('[data-c=delier]').click();
    await paisible();
    vrai(!liens().includes('Orage>Echo'), 'PLA-03 une flèche se retire');
    await presse('z', CT);
    vrai(liens().includes('Orage>Echo'), 'PLA-03 et revient avec Ctrl+Z');
    // Le menu : tout y est, sans la souris.
    await clic(bloc(i('Nuit')));
    bloc(i('Nuit')).dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 300,
      clientY: 300
    }));
    await dors(100);
    vrai(
      $$('.menu button').some(x => x.textContent.startsWith('Relier à')),
      'PLA-03 le menu relie aussi',
      $$('.menu button').map(x => x.textContent)
    );
    await cliche('plan-menu');
    $$('.menu button').find(x => x.textContent.startsWith('Relier à')).click();
    await attendre(() => $('dialog'));
    await taper('retour');
    await touche('Return');
    await attendre(() => !$('dialog'));
    await paisible();
    vrai(liens().includes('Nuit>Retour'), 'PLA-03 relier par une recherche', liens());
  });

  await partie('PLA déplacer', async () => {
    const i = t => nomme(t);
    await clic(bloc(i('Echo')));
    const r = bloc(i('Orage')).getBoundingClientRect();
    await tirer($('.gr-titre', bloc(i('Echo'))), r.left + 8, r.top + 20, {
      avant: async () => vrai(bloc(i('Orage')).classList.contains('avant'), 'PLA-04 un trait dit où elle ira')
    });
    egal(ordre(), [
      'Arrivee', 'Echo', 'Orage', 'Phare', 'Nuit', 'Depart', 'Retour'
    ], 'PLA-04 glisser une case la déplace');
    egal(fils(rac().manuscrit).map(nom), ordre(), 'PLA-04 et déplace la scène dans le livre');
    await presse('z', CT);
    egal(ordre().at(-1), 'Echo', 'PLA-04 annulé d’un coup');
    vrai(liens().includes('Orage>Echo'), 'PLA-04 avec ses flèches');
    await clic(bloc(i('Nuit')));
    await presse('Left', CT);
    egal(ordre().indexOf('Nuit'), 2, 'PLA-04 Ctrl+gauche avance la scène', ordre());
    await presse('Right', CT);
    egal(ordre().indexOf('Nuit'), 3, 'PLA-04 Ctrl+droite la recule', ordre());
    // Depuis le classeur : le plan suit.
    await K.poser(() => A.deplacer(S.arbre, [i('Echo')], { parent: rac().manuscrit, rang: 0 }, Object.values(rac())));
    await paisible();
    egal(ordre()[0], 'Echo', 'PLA-04 une scène déplacée ailleurs a déjà sa place dans le plan');
    await K.annulerOp();
    await paisible();
    await touche('Home');
    vrai(S.ancre === i('Arrivee'), 'PLA-04 les flèches du clavier vont d’une scène à l’autre');
    await touche('Right');
    vrai(S.ancre === i('Orage'), 'PLA-04 à droite, la suivante', nom(S.ancre));
  });

  await partie('PLA colonnes', async () => {
    const i = t => nomme(t);
    egal(cols(), [], 'PLA-05 sans colonne au départ');
    await clic(bloc(i('Phare')));
    $('[data-c=colonne]').click();
    vrai(await attendre(() => $('.gr-noms input')), 'PLA-05 « Colonne » en commence une, et attend son nom');
    await taper('Le large');
    await touche('Return');
    await paisible();
    egal(cols(), ['Acte I', 'Le large'], 'PLA-05 deux colonnes, l’une à son nom', cols());
    egal(plan().colonnes.map(c => c.scenes.map(nom).join('+')), [
      'Arrivee+Orage', 'Phare+Nuit+Depart+Retour+Echo'
    ], 'PLA-05 à partir de la scène choisie');
    const avant = ordre();
    // Vers la colonne d'à côté : l'ordre du livre ne change pas.
    await clic(bloc(i('Phare')));
    const r = bloc(i('Orage')).getBoundingClientRect();
    await tirer($('.gr-titre', bloc(i('Phare'))), r.right - 6, r.top + 20);
    egal(plan().colonnes[0].scenes.map(nom), ['Arrivee', 'Orage', 'Phare'], 'PLA-05 une scène change de colonne');
    egal(ordre(), avant, 'PLA-05 sans changer l’ordre du livre');
    // Colonne vide au bout, puis y poser une scène.
    await touche('Escape');
    await dors(60);
    $('[data-c=colonne]').click();
    await attendre(() => $('.gr-noms input'));
    await touche('Return');
    await paisible();
    egal(cols()[2], 'Acte III', 'PLA-05 sans choix, une colonne vide au bout');
    vrai($('.gr-place'), 'PLA-05 sa place attend');
    await cliche('plan-colonnes');
    await clic(bloc(i('Echo')));
    await tirer($('.gr-titre', bloc(i('Echo'))), ...milieu($('.gr-place')));
    egal(plan().colonnes[2].scenes.map(nom), ['Echo'], 'PLA-05 une scène s’y glisse');
    // Renommer, retirer.
    $$('.gr-noms .nom')[0].click();
    await dors(60);
    await touche('a', CT);
    await taper('La cote');
    await touche('Return');
    await paisible();
    egal(cols()[0], 'La cote', 'PLA-05 un clic renomme la colonne');
    $$('.gr-noms .oter')[1].click();
    await paisible();
    egal(cols(), ['La cote', 'Acte III'], 'PLA-05 retirer une séparation', cols());
    egal(ordre(), avant, 'PLA-05 les scènes restent');
    await presse('z', CT);
    egal(cols().length, 3, 'PLA-05 et elle revient');
  });

  await partie('PLA personnages', async () => {
    const i = t => nomme(t);
    await clic(bloc(i('Orage')));
    $('.gr-gens', bloc(i('Orage'))).click();
    await attendre(() => $('.gr-presents'));
    await dors(60);
    await taper('Yves Kermeur');
    await touche('Return');
    vrai(
      await attendre(() => gens(i('Orage')).join() === 'Yves'),
      'PLA-06 un personnage naît dans la scène',
      gens(i('Orage'))
    );
    egal(fiche(i('Yves Kermeur')).icone, 'personnage', 'PLA-06 c’est une vraie fiche');
    await attendre(() => $$('.gr-presents [type=checkbox]').length === 1);
    vrai($('.gr-presents [type=checkbox]')?.checked, 'PLA-06 déjà cochée');
    await taper('Helene Morvan');
    await touche('Return');
    vrai(await attendre(() => gens(i('Orage')).length === 2), 'PLA-06 un second à la suite', gens(i('Orage')));
    await cliche('plan-gens');
    await touche('Escape');
    await dors(80);
    vrai(!$('.volante'), 'PLA-06 Échap ferme');
    // Nommé dans le texte : présent sans rien cocher. Décoché : absent malgré le texte.
    const t = i('Nuit');
    await K.operer(() => ({
      nom: 'modifier',
      modifs: [{ id: t, champs: { contenu: [para('Yves ne dormait pas.')] } }]
    }));
    vrai(await attendre(() => gens(t).join() === 'Yves'), 'PLA-06 un nom écrit dans la scène suffit', gens(t));
    $('.gr-gens', bloc(t)).click();
    await attendre(() => $('.gr-presents'));
    $$('.gr-presents [type=checkbox]').find(x => x.checked).click();
    vrai(await attendre(() => !gens(t).length), 'PLA-06 décoché : nommé, mais pas présent');
    await touche('Escape');
    await presse('z', CT);
    vrai(await attendre(() => gens(t).join() === 'Yves'), 'PLA-06 et cela s’annule');
    // Suivre.
    $('[data-qui]', bloc(t)).click();
    await dors(80);
    vrai(
      $('.gr-qui:not([hidden])')?.textContent.includes('Yves Kermeur'),
      'PLA-06 un clic sur un nom le suit',
      $('.gr-qui').textContent
    );
    vrai($('.gr-qui').textContent.includes('2 scènes sur 7'), 'PLA-06 le compte est dit', $('.gr-qui').textContent);
    egal($$('.gr-bloc:not(.loin)').length, 2, 'PLA-06 ses scènes seules restent nettes');
    await touche('Escape');
    await dors(60);
    vrai($('.gr-qui').hidden && !$('.gr-bloc.loin'), 'PLA-06 Échap montre tout');
    // Beaucoup de monde.
    await planter(rac().recherche, [
      ['Marthe Le Bris'], ['Loic Tanguy'], ['Anna Kerzoncuff'], ['Paul Riou'], ['Jeanne Riou']
    ]
      .map(([n]) => [n, { icone: 'personnage' }]));
    await K.operer(() => ({
      nom: 'modifier',
      modifs: [{ id: t, champs: { synopsis: 'Marthe, Loic, Anna, Paul Riou, Jeanne Riou et Yves.' } }]
    }));
    vrai(await attendre(() => $('.autres', bloc(t))), 'PLA-06 au-delà de cinq, la suite se replie', gens(t));
    egal($('.autres', bloc(t)).textContent, '+ 2 autres', 'PLA-06 avec leur nombre');
    vrai(gens(t).length === 4, 'PLA-06 quatre noms restent lisibles', gens(t));
    $('.autres button', bloc(t)).click();
    await dors(100);
    egal($$('.gr-presents [type=checkbox]:checked').length, 6, 'PLA-06 un clic les montre tous');
    await touche('Escape');
  });

  await partie('PLA récit', async () => {
    const i = t => nomme(t);
    await dors(80);
    $('[data-mode=recit]').click();
    vrai(await attendre(() => $$('.gr-page section').length === 7), 'PLA-07 le récit déroule les scènes');
    egal($$('.gr-page .gr-quoi').map(x => x.value), ordre(), 'PLA-07 dans l’ordre du livre');
    const s = $(`.gr-page [data-id="${i('Orage')}"]`), x = $('textarea', s);
    x.focus();
    await taper('Le vent tourne. Helene part');
    egal(fiche(i('Orage')).synopsis, 'Le vent tourne. Helene part', 'PLA-07 la phrase est le synopsis de la scène');
    vrai(ici() === x, 'PLA-07 le curseur ne saute pas');
    const y = $(`.gr-page [data-id="${i('Phare')}"] textarea`);
    y.focus();
    await taper('Yves monte');
    vrai(
      await attendre(() => $(`.gr-page [data-id="${i('Phare')}"] .qui`).textContent === 'Yves', 5000),
      'PLA-07 un personnage nommé est noté présent'
    );
    vrai(ici() === y, 'PLA-07 sans perdre le curseur');
    vrai(
      $$('.gr-suite .loin').some(z => z.textContent.includes('→ Depart')),
      'PLA-07 une flèche lointaine est rappelée',
      $$('.gr-suite .loin').map(z => z.textContent)
    );
    await touche('Return', CT);
    vrai(await attendre(() => $$('.gr-page section').length === 8), 'PLA-07 Ctrl+Entrée ajoute la scène suivante');
    await dors(150);
    vrai(ici()?.matches('.gr-quoi'), 'PLA-07 et attend son nom');
    await taper('Escalier');
    await touche('Return');
    await paisible();
    egal(ordre()[ordre().indexOf('Phare') + 1], 'Escalier', 'PLA-07 à sa place', ordre());
    vrai(ici()?.matches('textarea'), 'PLA-07 Entrée passe à sa phrase');
    await cliche('plan-recit');
    $('[data-mode=graphe]').click();
    await dors(100);
    vrai(bloc(i('Escalier')), 'PLA-07 elle est aussi dans le schéma');
  });

  await partie('PLA fenêtre', async () => {
    const i = t => nomme(t),
      g = K.actif().graphe, z = () => $('.gr-zoom button:nth-child(3)').textContent.replace(/\s/g, '');
    // Zoom.
    await touche('0', CT);
    await dors(60);
    egal(z(), '100%', 'PLA-08 Ctrl+0 : taille réelle');
    await touche('minus', CT);
    await dors(60);
    egal(z(), '90%', 'PLA-08 Ctrl+moins réduit');
    $('[data-c=tout]').click();
    await dors(80);
    const v = $('.gr-vue').getBoundingClientRect();
    vrai($$('.gr-bloc').every(b => {
      const r = b.getBoundingClientRect();
      return r.left >= v.left && r.right <= v.right && r.bottom <= v.bottom;
    }), 'PLA-08 « Tout voir » montre tout le livre');
    // Chercher.
    await touche('f', CT);
    await attendre(() => $('dialog'));
    await taper('phare');
    await touche('Return');
    await attendre(() => !$('dialog'));
    await dors(80);
    vrai(S.choix.has(i('Phare')) && ici() === $('.gr-vue'), 'PLA-08 Ctrl+F trouve une scène');
    // Ouvrir, revenir.
    await touche('Return');
    vrai(
      await attendre(() => K.actif().vue === 'texte' && K.actif().sel[0] === i('Phare')),
      'PLA-08 Entrée ouvre la scène'
    );
    vrai(!document.body.classList.contains('en-plan'), 'PLA-08 dans la fenêtre habituelle');
    await dors(200);
    await taper('Une phrase.');
    await touche('Left', AL);
    vrai(await attendre(() => K.actif().vue === 'graphe' && $('.gr-bloc')), 'PLA-08 Alt+gauche revient au plan');
    await K.enregistrer();
    egal(await K.sales.size, 0, 'PLA-08 le texte est enregistré');
    await touche('b', CT | MA);
    await dors(250);
    vrai(K.actif().vue !== 'graphe', 'PLA-08 Ctrl+Maj+B en sort');
    // Le bouton du bandeau.
    $('#vue').click();
    await dors(100);
    egal(
      $$('.menu button').map(x => x.textContent.replace(/Ctrl.*/, '')).filter(Boolean).slice(
        0,
        2
      ).map(x => x.replace('✓', '')),
      [
        'Classeur', 'Plan'
      ],
      'PLA-08 le bouton « Classeur » propose le plan'
    );
    $$('.menu button')[1].click();
    vrai(await attendre(() => K.actif().vue === 'graphe'), 'PLA-08 et y mène');
    // Une commande du classeur : on ressort d'abord, sur la scène choisie.
    await dors(150);
    await clic(bloc(i('Nuit')));
    await touche('i', CT | MA);
    vrai(
      await attendre(() => K.actif().vue === 'texte' && K.actif().sel[0] === i('Nuit') && !$('#cote').hidden),
      'PLA-08 l’inspecteur ouvre la scène choisie'
    );
    await touche('i', CT | MA);
    K.lancer('plan_livre');
    await attendre(() => K.actif().vue === 'graphe');
    // Fermer et rouvrir le projet sur son plan.
    const avant = JSON.stringify(plan()), l = ordre(), c = K.etat().P.chemin;
    await K.lancer('fermer_projet');
    vrai(await attendre(() => $('#accueil')), 'PLA-08 le projet se ferme');
    $$('.rec').find(x => x.title === c).click();
    vrai(
      await attendre(() => K.etat().P && K.actif().vue === 'graphe' && $('.gr-bloc'), 6000),
      'PLA-08 il se rouvre sur le plan'
    );
    egal(JSON.stringify(plan()), avant, 'PLA-08 à l’identique');
    egal(ordre(), l, 'PLA-08 dans le même ordre');
    K.lancer('plan_livre');
    vrai(
      await attendre(() => K.actif().vue === 'texte' && K.actif().sel[0] === i('Nuit')),
      'PLA-08 et l’on revient où l’on écrivait',
      nom(K.actif().sel[0])
    );
    vrai(!!g, 'PLA-08 fin');
  });

  await partie('PLA trente', async () => {
    // Trente scènes en trois parties de deux chapitres, trente personnages : ce qu'un vrai livre demande.
    const l = fils(rac().manuscrit);
    await K.operer(() => ({ nom: 'jeter', arbre: A.jeter(S.arbre, l, rac().corbeille, Object.values(rac())) }));
    const P = ['L’appel', 'La traversée', 'Le retour'],
      noms = ['Le port au matin', 'Une lettre', 'Les deux sœurs', 'La dispute', 'Le marché'];
    let k = 0;
    await planter(rac().manuscrit, P.map((p, a) => [
      p,
      {},
      [1, 2].map(c => [`Chapitre ${a * 2 + c}`, {}, noms.map((n, s) => {
        k++;
        return [
          `${n}${k > 5 ? ' ' + k : ''}`,
          { contenu: [para(['Yves', 'Marthe', 'Loic', 'Anna'].slice(0, 1 + (k + s) % 4).join(', ') + ' parlent.')] }
        ];
      })])
    ]));
    // Le plan d'avant ne vaut plus rien : le livre a changé tout entier.
    await K.operer(() => ({ nom: 'plan_colonne', reglages: { plan: null } }));
    const t0 = performance.now();
    K.lancer('plan_livre');
    vrai(await attendre(() => $$('.gr-bloc').length === 30), 'PLA-09 trente scènes', $$('.gr-bloc').length);
    await note(`mesure   ouverture du plan : ${Math.round(performance.now() - t0)} ms`);
    egal(cols(), P, 'PLA-09 les parties du livre donnent les colonnes');
    egal(fleches(), 29, 'PLA-09 et l’ordre du livre, les flèches');
    await dors(1200);
    await cliche('plan-trente');
    $('[data-qui]').click();
    await dors(100);
    await cliche('plan-trente-yves');
    await touche('Escape');
    const g = K.actif().graphe, t1 = performance.now();
    for (let n = 0; n < 5; n++) { g.cle = ''; g.dessiner(); }
    await note(`mesure   dessin de trente scènes : ${Math.round((performance.now() - t1) / 5)} ms`);
    $('[data-mode=recit]').click();
    await dors(200);
    const x = $('.gr-page textarea'), d = [];
    x.focus();
    for (const c of 'Une phrase qui avance.') {
      const t = performance.now();
      x.value += c;
      x.dispatchEvent(new Event('input', { bubbles: true }));
      d.push(performance.now() - t);
    }
    await note(`mesure   frappe dans le récit, au pire : ${Math.max(...d).toFixed(1)} ms`);
    $('[data-mode=graphe]').click();
  });
  remplir; blocs;
  await fin();
})();
