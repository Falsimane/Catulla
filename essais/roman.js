// Un roman entier, du projet neuf au livre compilé. Lancé par essais/roman.sh, en trois fois : ecrire, reviser (tué en pleine frappe), finir.
(async () => {
  const { K, A, S, planter, rac, dors, touche, taper, fin, partie, invoke, boite, remplir, vrai, egal, attendre, note, $, $$, fils, fiche, fort, CT } = outils();
  const D = window.__dossier, E = window.__partie, CHAP = 24, SCENES = 3, PARAS = 11, ed = () => K.actif().ed;
  // Le texte se calcule : chaque étape sait donc, sans le lire nulle part, ce que le livre doit contenir.
  const noms = [
    'la grève', 'le môle', 'l’étang', 'une lettre', 'sa sœur', 'la forêt', 'cet hôtel', 'le phare',
    'l’œuvre', 'un été', 'la tempête', 'son frère'
  ],
    verbes = ['regardait', 'cherchait', 'oubliait', 'traversait', 'reconnaissait', 'espérait', 'redoutait', 'quittait'],
    suites = [
      'sans un mot', 'à la tombée du jour', 'comme naguère', 'malgré le froid',
      'où tout avait commencé', 'dès l’aube', 'peut-être pour la dernière fois'
    ];
  const paragraphe = (c, s, p) => {
    let x = c * 7919 + s * 104729 + p * 1299709 + 17;
    const un = l => { x = x * 1103515245 + 12345 & 0x7fffffff; return l[(x >> 8) % l.length]; };
    const phrases = Array.from({ length: 9 }, () =>
      `${un([
        'Marthe', 'Noël', 'Elle', 'Il', 'Le garçon'
      ])} ${un(verbes)} ${un(noms)}, ${un(suites)}, et ${un(noms)} ${un(verbes)} ${un(noms)}.`);
    const t = phrases.join(' ');
    return p % 4 === 2
      ? `— Tu crois ? demanda Marthe. ${t}`
      : p % 5 === 3 ? `« Reviens », disait-il. ${t}` : `[${c}.${s}.${p}] ${t}`;
  };
  const scene = (c, s) => Array.from({ length: PARAS }, (_, p) => paragraphe(c, s, p));
  const lignes = l => l.map(b => (b.content ?? []).map(x => x.text ?? '').join(''));
  const lire = async i => (await invoke('lire_plusieurs', { ids: [i] }))[0];
  const viser = (reponse, suite) => invoke('essai_dialogue', { reponse, suite });
  const chapitres = () => fils(rac().manuscrit);
  const debut = async i => {
    await K.ouvrir(i);
    K.actif().focus();
    const v = ed().vue;
    v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.atStart(v.state.doc)));
    await dors(30);
    return v;
  };
  if (E === 'ecrire') await attendre(
    () => K.etat().P,
    9000
  ); else await attendre(() => K.etat().P && K.actif().ed.ids.length, 9000);
  await dors(300);

  if (E === 'ecrire') {
    await partie('créer', async () => {
      await viser(`${D}/Les Marées.catulla`);
      K.lancer('nouveau_projet');
      await boite();
      await dors(300);
      $('dialog [data-modele=nu]').click();
      await fort();
      vrai(
        await attendre(() => S.P?.chemin.endsWith('Les Marées.catulla') && ed().ids.length, 8000),
        'PRJ-01 projet créé par la boîte du bureau'
      );
      await dors(300);
    });
    await partie('écrire', async () => {
      const deja = chapitres();
      await planter(rac().manuscrit, Array.from({ length: CHAP }, (_, c) => [
        `Chapitre des ${c + 1} vents`, {}, Array.from({ length: SCENES }, (_, s) => [`Scène ${c}.${s}`, {}])
      ]));
      if (deja.length) await K.poser(() => A.jeter(S.arbre, deja, rac().corbeille, Object.values(rac())));
      for (const [c, ch] of chapitres().entries()) for (const [s, i] of fils(ch).entries()) {
        const v = await debut(i), l = scene(c, s);
        for (const [p, t] of l.entries()) {
          if (p) await touche('Return');
          v.dispatch(v.state.tr.insertText(t));
          await dors(4);
        }
      }
      vrai(await K.enregistrer(), 'RMN-01 tout est enregistré', S.echec);
      let faux = 0, mots = 0;
      for (const [c, ch] of chapitres().entries()) for (const [s, i] of fils(ch).entries()) {
        if (JSON.stringify(lignes((await lire(i)).contenu)) !== JSON.stringify(scene(c, s))) faux++;
        mots += fiche(i).mots;
      }
      egal(faux, 0, `RMN-01 ${CHAP * SCENES} scènes écrites, ${mots} mots, identiques sur le disque`);
      vrai(mots > 80000, 'RMN-01 la longueur d’un roman', mots);
    });
    await fin();
  }

  if (E === 'reviser') {
    const ch = chapitres(), sc = (c, s) => fils(ch[c])[s];
    await partie('relu', async () => {
      let faux = 0;
      for (const [c, x] of ch.entries()) for (const [s, i] of fils(x).entries())
        if (JSON.stringify(lignes((await lire(i)).contenu)) !== JSON.stringify(scene(c, s))) faux++;
      egal([ch.length, faux], [CHAP, 0], 'RMN-02 rouvert le lendemain : rien n’a bougé');
    });
    await partie('notes et commentaires', async () => {
      for (let c = 0; c < 6; c++) {
        await debut(sc(c, 0));
        const v = ed().vue;
        v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.create(
          v.state.doc,
          2 + v.state.doc.child(0).child(0).content.size
        )));
        K.lancer('note');
        await dors(150);
        await taper(`remarque numero ${c}`);
        await touche('Escape');
        await dors(60);
        await debut(sc(c, 1));
        for (let i = 0; i < 5; i++) await touche('Right', 1);
        K.lancer('commenter');
        await attendre(() => $('#comm textarea'));
        await taper('secret a verifier');
        await touche('Return', CT);
        await dors(60);
      }
      await K.enregistrer();
      const l = await Promise.all([0, 1, 2, 3, 4, 5].map(c => lire(sc(c, 0))));
      egal(
        l.filter(d => JSON.stringify(d.contenu).includes('remarque numero')).length,
        6,
        'RMN-03 six notes de bas de page'
      );
    });
    await partie('versions', async () => {
      await invoke('prendre_instantanes', {
        ids: A.descendants(A.trouver(S.arbre, rac().manuscrit)),
        titre: 'Premier jet'
      });
      vrai((await invoke('versions')).length >= CHAP * SCENES, 'RMN-04 une version de tout le premier jet');
    });
    await partie('renommer un personnage', async () => {
      K.lancer('remplacer_partout');
      await boite();
      remplir($('dialog input[name=cherche]'), 'Marthe');
      remplir($('dialog input[name=remplace]'), 'Solène');
      await dors(1500);
      const dit = $('dialog .apercu + p').textContent;
      await fort();
      await attendre(() => !$('dialog'), 9000);
      await dors(600);
      const l = await invoke('lire_plusieurs', { ids: ch.flatMap(c => fils(c)) }),
        t = JSON.stringify(l.map(d => d.contenu));
      vrai(
        !t.includes('Marthe') && (t.match(/Solène/g) ?? []).length > 1000,
        `RMN-05 Marthe devient Solène partout (${dit})`
      );
    });
    await partie('remanier', async () => {
      const [a, b] = [ch[2], ch[5]], x = fils(a)[1];
      await K.poser(() => A.deplacer(S.arbre, [x], { parent: b, rang: 0 }, Object.values(rac())));
      egal(fils(b)[0], x, 'RMN-06 une scène change de chapitre');
      await K.poser(() => A.deplacer(S.arbre, [ch[20]], { parent: rac().manuscrit, rang: 3 }, Object.values(rac())));
      egal(chapitres()[3], ch[20], 'RMN-06 un chapitre remonte');
      const v = await debut(sc(7, 0));
      let pos = 0, n = 0;
      v.state.doc.descendants((y, p) => { if (y.isTextblock && ++n === 5) pos = p + 1; return !y.isTextblock; });
      v.dispatch(v.state.tr.setSelection(v.state.selection.constructor.create(v.state.doc, pos)));
      K.lancer('scinder');
      await attendre(() => fils(ch[7]).length === SCENES + 1);
      egal(fils(ch[7]).length, SCENES + 1, 'RMN-06 une scène coupée en deux');
      K.choisir(sc(9, 0));
      K.choisir(sc(9, 1), 'bascule');
      S.contexte = 'arbre';
      K.lancer('fusionner');
      await attendre(() => fils(ch[9]).length === SCENES - 1);
      egal(fils(ch[9]).length, SCENES - 1, 'RMN-06 deux scènes réunies');
      await K.poser(() => A.jeter(S.arbre, [sc(11, 2)], rac().corbeille, Object.values(rac())));
      await K.modifier([sc(12, 1)], () => ({ inclureCompilation: false }));
      await K.enregistrer();
    });
    await partie('sauvegarder en travaillant', async () => {
      K.prefs.ailleurs = `${D}/Clé`;
      K.lancer('afficher_sauvegardes');
      await boite();
      const n = $$('dialog input[type=radio]').length;
      vrai(n >= 1, 'PRJ-14 sauvegarde faite sans fermer', $('dialog')?.textContent);
      $('dialog .bas .bord').click();
      await dors(200);
    });
    await vrai(!K.imprevus.length, 'SUR aucune erreur imprévue', K.imprevus);
    await debut(sc(15, 2));
    await note('PRET');
    for (let i = 0; ; i++) {
      await taper(`mot${i} `);
      await note(`T ${Date.now()} mot${i}`);
    }
  }

  if (E === 'finir') {
    await partie('après la coupure', async () => {
      const l = await invoke('lire_plusieurs', { ids: A.descendants(A.trouver(S.arbre, rac().manuscrit)) }),
        t = JSON.stringify(l);
      await note('DERNIER ' + (t.match(/mot\d+ /g) ?? []).at(-1));
      vrai(!t.includes('Marthe') && l.length > CHAP * SCENES, 'RMN-07 rouvert après la coupure', l.length);
    });
    await partie('fermer', async () => {
      K.prefs.ailleurs = `${D}/Clé`;
      K.lancer('fermer_projet');
      vrai(await attendre(() => !S.P && $('#accueil .rec'), 15000), 'RMN-08 fermé, sauvegardé ici et sur la clé');
      vrai(
        !/disque/.test(($('#avis')?.textContent ?? '')),
        'PRJ-14 copie sur l’autre disque sans plainte',
        ($('#avis')?.textContent ?? '')
      );
    });
    await fin();
  }

  if (E.startsWith('compiler')) {
    await partie('restaurer', async () => {
      await viser(E.slice(9), [`${D}/Rendu.catulla`]);
      K.lancer('restaurer_sauvegarde');
      vrai(
        await attendre(() => S.P?.chemin.endsWith('Rendu.catulla') && ed().ids.length, 12000),
        'PRJ-15 sauvegarde de la clé rendue dans un projet neuf'
      );
      await dors(500);
      vrai(chapitres().length === CHAP, 'PRJ-15 tous les chapitres');
    });
    await partie('compiler', async () => {
      const dlg = () => $('dialog.compiler'), calme = async () => {
        await dors(300);
        return attendre(
          () => dlg() && !$('.vue', dlg()).hasAttribute('aria-busy') && $(
            '.vue',
            dlg()
          ).shadowRoot.childElementCount > 1,
          25000
        );
      };
      for (const s of ['docx', 'odt', 'epub', 'pdf', 'html', 'md', 'txt']) {
        K.lancer('compiler');
        await attendre(dlg);
        await calme();
        $(`[data-sortie=${s}] input`, dlg()).click();
        await calme();
        const f = $('[data-format=manuscrit-fr] input', dlg());
        if (!f.checked) { f.click(); await calme(); }
        const o = $('[data-onglet=options]', dlg());
        if (!o.open) { $('summary', o).click(); await dors(60); }
        const p = $('.compil [name=notes]', dlg());
        if (p && p.value !== 'fin') { remplir(p, 'fin', 'change'); await calme(); }
        await viser(`${D}/livre.${s}`);
        $('.fort', dlg()).click();
        vrai(await attendre(() => !dlg(), 40000), `RMN-09 ${s} écrit`);
        await dors(200);
      }
    });
    await fin();
  }
})();
