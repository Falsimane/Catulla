// Didacticiel, manuel et accueil : chaque étape est faite par de vrais gestes, et aucune ne se valide toute seule.
// Quatre parts, à jouer ensemble : essais/ensemble.sh x didacticiel:ecrire didacticiel:relire didacticiel:livre didacticiel:manuel
(async () => {
  const {
    K, A, S, $, $$, dors, touche, taper, clic, glisser, remplir, cliche, bouton, attendre, vrai, egal, fin, partie, pret, invoke,
    fiche, CT, AL, MA
  } = outils();
  await pret();
  const X = c => S.P.manifeste.reglages.exercice[c], ed = () => K.actif().ed,
    ligne = c => $(`#arbre [data-id="${X(c) ?? c}"]`), titre = () => $('#didac h3')?.textContent ?? '',
    ouvrir = async c => { K.reveler(X(c)); await K.ouvrir(X(c)); K.actif().focus(); await dors(150); },
    choisirMots = async (c, mot) => {
      const v = ed().vue, T = v.state.selection.constructor;
      let p = -1;
      v.state.doc.descendants((n, q) => {
        if (p < 0 && n.isText && n.text.includes(mot)) p = q + n.text.indexOf(mot);
      });
      v.dispatch(v.state.tr.setSelection(T.create(v.state.doc, p, p + mot.length)));
      K.actif().focus();
      await dors(80);
    },
    auBout = async () => {
      const v = ed().vue;
      v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.atEnd(v.state.doc)));
      K.actif().focus();
      await dors(80);
    },
    // Ce que désigne le halo, à sa position près.
    montre = e => {
      const a = $('#didac .halo'), b = e?.getBoundingClientRect(), r = a?.getBoundingClientRect();
      return !!b && !a.hidden && Math.abs(r.left + 8 - b.left) < 6 && Math.abs(r.top + 8 - b.top) < 6;
    };
  const vues = [], part = window.__partie || 'ecrire', vaut = (p, nom, f) => part === p ? partie(nom, f) : null;
  const etape = async (id, geste, o = {}) => {
    const n = K.prefs.didacticiel.etape;
    if (n !== id) { await vrai(false, `didacticiel ${id} : étape attendue`, n); return; }
    vues.push(id);
    await dors(560);
    const seule = $('#didac .reussie'), sansGeste = !seule;
    if (o.halo) vrai(await attendre(() => montre(o.halo()), 1500), `didacticiel ${id} : le halo montre où`, titre());
    const c = $('#didac .guide').getBoundingClientRect(), h = $('#didac .halo'), r = h.getBoundingClientRect();
    if (!h.hidden && (r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom))
      vrai(false, `didacticiel ${id} : la carte ne couvre pas ce qu’elle montre`);
    if (o.cliche) await cliche('d-' + id);
    await geste();
    const fait = await attendre(() => $('#didac .reussie'), 3500);
    vrai(sansGeste && fait, `didacticiel ${id} : ne se valide qu’une fois faite`, { sansGeste, fait: !!fait });
    if (o.apres) await cliche('d-' + id + '-fait');
    $('#didac :is(.suivre,.passer)').click();
    await dors(120);
    await o.ensuite?.();
  };
  const chapitres = { ecrire: ['ecrire', 20], relire: ['fiches', 12], livre: ['livre', 6] };
  const quitter = () => $$('dialog').at(-1)?.dispatchEvent(new Event('fermer'));

  if (part !== 'manuel') await partie('accueil', async () => {
    await K.lancer('fermer_projet');
    await attendre(() => $('#accueil .decouvrir'));
    vrai($$('#accueil .decouvrir:not(.grand) button').length === 3, 'accueil : trois façons de découvrir');
    K.prefs.recents = [];
    await K.lancer('didacticiel');
    await attendre(() => $('dialog.depart'));
    egal($$('dialog.depart .chapitres button').length, 8, 'didacticiel : huit chapitres au choix');
    if (part === 'ecrire') await cliche('d-entree');
    if (part === 'ecrire') $('dialog.depart [data-cle=commencer]').click();
    else $(`dialog.depart [data-chap=${chapitres[part][0]}]`).click();
    vrai(
      await attendre(() => $('#didac .guide') && S.P?.chemin.includes('didacticiel'), 8000),
      'didacticiel : le projet d’exercice s’ouvre'
    );
    vrai(!K.prefs.recents.length, 'didacticiel : absent des projets récents', K.prefs.recents);
    await dors(400);
  });

  await vaut('ecrire', 'écrire', async () => {
    await etape('ouvrir', () => clic(ligne('page')), { halo: () => ligne('page'), cliche: true, apres: true });
    await etape('taper', async () => {
      K.actif().focus();
      await taper('le train est parti sans elle et la valise aussi mais personne ne pleure ');
    });
    await etape('dialogue', () => taper('"bonjour" '), { cliche: true });
    await etape('italique', async () => { await choisirMots('page', 'valise'); await touche('i', CT); },
      { halo: () => $('#bandeau button') });
    await etape('annuler', () => touche('z', CT));
    await etape('focus', async () => {
      await touche('F11');
      await dors(400);
      await cliche('d-focus-dedans');
      vrai(!$('#didac .reussie'), 'didacticiel focus : attend que l’on en sorte');
      await touche('F11');
    });
  });
  await vaut('ecrire', 'ranger', async () => {
    await etape('creer', async () => {
      await K.lancer('nouveau_texte');
      await dors(400);
      await taper('la pendule');
      await touche('Return');
    }, { halo: () => $('[data-aide=nouveau_texte]') });
    await etape('deplacer', () => glisser(ligne('perdue'), ligne('depart'), .5, .5), {
      halo: () => ligne('perdue'),
      cliche: true
    });
    await etape('ensemble', () => clic(ligne('depart')));
    await etape('scinder', async () => {
      await ouvrir('deux');
      const v = ed().vue;
      let p = -1;
      v.state.doc.descendants((n, q) => { if (n.isTextblock && n.textContent.startsWith('La gare')) p = q + 1; });
      v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.create(v.state.doc, p)));
      K.actif().focus();
      await dors(600);
      await touche('F10');
      await dors(500);
      vrai(
        montre($$('.menu button').find(b => /Documents/.test(b.textContent))),
        'didacticiel scinder : le halo suit le menu'
      );
      await cliche('d-menu');
      await touche('Escape');
      await touche('k', CT | MA);
    }, { halo: () => ligne('deux') });
    await etape('jeter', async () => {
      await clic(ligne('trop'));
      $('#arbre').focus();
      await touche('Delete');
      await dors(500);
      vrai(!$('#didac .reussie'), 'didacticiel jeter : attend que l’on reprenne la page');
      S.ouverts.add(S.P.manifeste.racines.corbeille);
      K.reveler(X('trop'));
      K.choisir(X('trop'));
      await dors(300);
      await K.lancer('restaurer');
    });
  });
  await vaut('ecrire', 'de haut', async () => {
    await etape('liege', async () => {
      await clic(ligne('depart'));
      await touche('2', CT);
    }, { halo: () => $$('[data-c=v_liege]')[0] });
    await etape('synopsis', async () => {
      const x = $('.liege .fiche textarea');
      x.focus();
      remplir(x, 'Un nouveau résumé.');
      x.blur();
    }, { halo: () => $('.liege .fiche textarea'), cliche: true });
    await etape('etiquette', async () => {
      await clic($('.liege .fiche'));
      await K.lancer('etiqueter');
      await attendre(() => $('dialog select[name=parmi]'));
      const s = $('dialog select[name=parmi]');
      s.value = [...s.options].find(x => x.textContent === 'Martin').value;
      s.dispatchEvent(new Event('change', { bubbles: true }));
      $('dialog .bas .fort').click();
      await dors(200);
    });
    await etape('plan', () => touche('3', CT));
    await etape('texte', () => touche('1', CT));
    await etape('schema', async () => {
      $('#vue').click();
      await dors(300);
      await cliche('d-schema-menu');
      $$('.menu button').find(b => b.textContent.startsWith('Plan')).click();
      await attendre(() => $('.gr-bloc'));
    }, { halo: () => $('#vue'), apres: true });
    await etape('suite', async () => {
      await clic($$('.gr-bloc')[1]);
      await touche('Tab');
      await dors(200);
      vrai(!$('#didac .reussie'), 'didacticiel suite : une scène sans nom ne compte pas encore');
      await taper('la valise rouge');
      await touche('Return');
    }, { halo: () => $('.gr-bloc'), cliche: true });
    await etape('fleche', async () => {
      const a = $('.gr-bloc.choisi .gr-tirer').getBoundingClientRect(), l = $$('.gr-bloc'),
        k = l.findIndex(b => b.classList.contains('choisi')), c = l[k + 2] ?? l[k - 2], b = c.getBoundingClientRect();
      const va = (e, t, x, y) => e.dispatchEvent(new PointerEvent(t, {
        bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 1, isPrimary: true
      }));
      va($('.gr-bloc.choisi .gr-tirer'), 'pointerdown', a.left + 5, a.top + 5);
      va(document.body, 'pointermove', a.left + 40, a.top + 20);
      va(document.body, 'pointermove', b.left + 40, b.top + 20);
      va(document.body, 'pointerup', b.left + 40, b.top + 20);
      await dors(300);
    }, { halo: () => $('.gr-bloc.choisi .gr-tirer'), cliche: true });
    await etape('retour', async () => {
      await touche('b', CT | MA);
      await dors(300);
    }, { halo: () => $('#vue') });
  });
  await vaut('relire', 'fiches', async () => {
    await etape('alma', async () => {
      K.reveler(X('alma'));
      await clic(ligne('alma'));
      await K.lancer('i_fiche');
    }, { apres: true });
    await etape('modele', async () => {
      await clic(ligne('personnages'));
      await K.lancer('nouveau_texte');
      await dors(400);
      await taper('victor');
      await touche('Return');
    });
    await etape('noms', async () => {
      await ouvrir('page');
      await auBout();
      await taper(' Alm');
      await attendre(() => $('#noms,.noms,.completer'), 800);
      await touche('Tab');
    }, { cliche: true });
    await etape('cote', async () => { await clic(ligne('alma')); await K.lancer('garder_cote'); });
  });
  await vaut('relire', 'relire', async () => {
    await etape('commenter', async () => {
      await ouvrir('quai');
      await choisirMots('quai', 'wagon poli');
      await K.lancer('commenter');
      await dors(400);
      vrai(!$('#didac .reussie'), 'didacticiel commenter : un commentaire vide ne compte pas');
      await taper('a garder');
      await touche('Return', CT);
      await dors(200);
      if ($('#didac .guide:not(.reussie)')) K.actif().focus();
    });
    await etape('prendre', () => touche('5', CT), {
      halo: () => $('[data-c=prendre],[data-aide=prendre]') ?? $('#bandeau button')
    });
    await etape('comparer', async () => {
      await ouvrir('quai');
      await auBout();
      await taper(' Et poli.');
      await K.lancer('instantanes');
      await attendre(() => $('.inst[data-inst]'));
      $('.inst[data-inst]').click();
      await attendre(() => $('[data-c=comparer]:not(:disabled)'));
      $('[data-c=comparer]').click();
      await dors(500);
    }, { apres: true, ensuite: quitter });
    await etape('relire', async () => {
      await dors(200);
      K.actif().focus();
      await touche('F7');
      await attendre(() => $('[data-aspect=repetitions]'));
      $$('button[data-aspect=repetitions]')[0].click();
    }, { apres: true });
    K.actif().relire.montrer(null);
    await etape('passe', async () => {
      await K.lancer('passe_nouvelle');
      await attendre(() => $('dialog .fort'));
      await cliche('d-passe-boite');
      $('dialog .bas .fort').click();
      await attendre(() => !$('dialog'));
      await dors(500);
      vrai(!$('#didac .reussie'), 'didacticiel passe : attend que l’on écrive');
      await auBout();
      await taper(' encore');
    });
  });
  await vaut('relire', 'chercher', async () => {
    await etape('palette', async () => {
      await touche('p', CT);
      await attendre(() => $('dialog.palette input'));
      await taper('bureau');
      await dors(400);
      await touche('Return');
    }, { halo: () => $('#agir') });
    await etape('partout', async () => {
      await touche('f', CT | MA);
      await dors(150);
      await taper('valise');
      await dors(500);
    }, { apres: true });
    await etape('remplacer', async () => {
      await K.lancer('remplacer_partout');
      await attendre(() => $('dialog input[type=text]'));
      const [q, r] = $$('dialog input[type=text]');
      remplir(q, 'Martin');
      remplir(r, 'Victor');
      await attendre(() => $('dialog .bas .fort:not(:disabled)'));
      await dors(700);
      await cliche('d-remplacer');
      $('dialog .bas .fort').click();
      await dors(600);
    });
  });
  await vaut('livre', 'le livre', async () => {
    await etape('objectif', async () => {
      await K.lancer('objectifs');
      await attendre(() => $('dialog input'));
      await cliche('d-objectif');
      remplir($('dialog input'), '500');
      remplir($('dialog input'), '500', 'change');
      $('dialog .bas .fort').click();
      await dors(300);
    });
    await etape('compiler', async () => {
      $('#compiler').click();
      await attendre(() => $('dialog.compiler'));
      await dors(900);
    },
      { halo: () => $('#compiler'), apres: true });
    await etape('produire', async () => {
      await invoke('essai_dialogue', { reponse: `${window.__dossier}/Livre.epub` });
      $('[data-sortie=epub] input').click();
      await dors(600);
      $$('dialog.compiler button.fort').at(-1).click();
      await dors(1500);
    }, { halo: () => $$('dialog.compiler button.fort')[0], cliche: true, apres: true });
  });
  await vaut('livre', 'garder', async () => {
    await etape('sauvegardes', async () => {
      await K.lancer('afficher_sauvegardes');
      await dors(600);
    }, { apres: true, ensuite: quitter });
    await etape('confort', async () => {
      await K.lancer('preferences');
      await attendre(() => $('dialog.prefs input[type=range]'));
      remplir($('dialog.prefs input[type=range]'), '20');
      await dors(300);
    }, { apres: true, ensuite: quitter });
    await etape('manuel', async () => {
      await touche('F1');
      await attendre(() => $('dialog.manuel'));
      await dors(300);
    }, { apres: true });
    vrai(
      await attendre(() => $('dialog.depart') && !$('#didac')),
      'didacticiel : une conclusion, puis la carte s’en va'
    );
    await cliche('d-fin');
    quitter();
  });

  if (part !== 'manuel') {
    egal(vues.length, chapitres[part][1], 'didacticiel : aucune étape oubliée par cet essai');
    egal(
      vues.filter(x => !K.prefs.didacticiel.faites.includes(x)),
      [],
      'didacticiel : les étapes faites sont retenues'
    );
  }
  await vaut('livre', 'reprise', async () => {
    const un = S.P.manifeste.id;
    await K.lancer('didacticiel');
    await attendre(() => $('dialog.depart'));
    egal($$('dialog.depart .chapitres .faite').length, 2, 'didacticiel : les chapitres faits sont cochés');
    $('dialog.depart [data-chap=relire]').click();
    vrai(await attendre(() => /Se laisser un mot/.test(titre())), 'didacticiel : un chapitre se refait', titre());
    vrai(S.P.manifeste.id === un, 'didacticiel : le projet d’exercice est repris tel quel');
    $('#didac header .rond').click();
    await dors(100);
    vrai($('#didac .reduite') && !$('#didac h3'), 'didacticiel : la carte se réduit');
    $$('#didac header .rond')[1].click();
    await dors(100);
    vrai(!$('#didac'), 'didacticiel : on le quitte quand on veut');
    await K.lancer('didacticiel');
    await attendre(() => $('dialog.depart [data-cle=zero]'));
    $('dialog.depart [data-cle=zero]').click();
    await attendre(() => $$('dialog').length === 2);
    $$('dialog').at(-1).querySelector('.fort').click();
    vrai(
      await attendre(() => $('#didac') && S.P && S.P.manifeste.id !== un, 6000),
      'didacticiel : tout recommencer refait le projet à neuf'
    );
    egal(K.prefs.didacticiel.faites, [], 'didacticiel : et remet les chapitres à zéro');
    await K.lancer('fermer_projet');
    vrai(await attendre(() => $('#accueil') && !$('#didac')), 'didacticiel : la carte part avec le projet');
    await cliche('d-accueil');
    vrai($('#accueil .decouvrir.grand'), 'accueil : la découverte en grand quand rien n’existe');
  });

  await vaut('manuel', 'manuel', async () => {
    await touche('F1');
    await attendre(() => $('dialog.manuel'));
    const ch = () => $$('dialog.manuel nav button');
    egal(ch().length, 21, 'manuel : ses chapitres et la liste des commandes');
    let vides = 0;
    for (const n of ch().map(b => b.dataset.chap)) {
      $(`dialog.manuel nav [data-chap=${n}]`).click();
      if ($('dialog.manuel article').textContent.length < 200) vides++;
      for (const i of $$('dialog.manuel img')) if (!await attendre(() => i.complete && i.naturalWidth)) vides++;
    }
    egal(vides, 0, 'manuel : chaque chapitre a son texte et ses images');
    egal($$('dialog.manuel .rangee div').length > 150, true, 'manuel : toutes les commandes y sont');
    ch()[0].click();
    await cliche('m-premier');
    ch().find(b => b.dataset.chap === 'compiler').click();
    await cliche('m-compiler');
    remplir($('dialog.manuel input'), 'adverbe');
    await dors(100);
    vrai($$('dialog.manuel .passage').length >= 1, 'manuel : la recherche trouve un passage');
    await cliche('m-recherche');
    $('dialog.manuel .passage').click();
    await dors(100);
    vrai($('dialog.manuel .trouve') && !$('dialog.manuel input').value, 'manuel : et y mène');
    remplir($('dialog.manuel input'), 'zzzz');
    vrai(
      !$('dialog.manuel .passage') && /Rien à ce sujet/.test($('dialog.manuel article').textContent),
      'manuel : rien trouvé se dit'
    );
    remplir($('dialog.manuel input'), '');
    ch().find(b => b.dataset.chap === 'relire').click();
    $('dialog.manuel .exercer').click();
    vrai(
      await attendre(() => $('#didac') && !$('dialog') && /Se laisser un mot/.test(titre()), 8000),
      'manuel : un chapitre mène à ses exercices',
      titre()
    );
  });
  void A; void fiche; void AL; void bouton;
  await fin();
})();
