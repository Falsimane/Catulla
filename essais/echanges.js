// Essais 1b : import, export, images et PDF, recherche par portée, remplacement partout, notes, nettoyage, collage.
(async () => {
  const { K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, touche, taper, para, planter, remplir, boite, fort, renoncer, fin, partie, pret, rac, fiche, rang, fils, texte, CT, AL, MA } = outils();
  await pret();
  const lire = i => invoke('lire', { id: i }),
    ed = () => K.actif().ed,
    brut = b => b.map(x => (x.content ?? []).map(y => y.text ?? '').join('')).join('\n'),
    C = n => `${window.__racine}/essais/corpus/${n}`, aller = async (i, pos = 1) => {
      await K.ouvrir(i, { pos });
      await K.actif().regarder('texte');
      K.actif().focus();
      await dors(60);
    }, change = x => x.dispatchEvent(new Event('change', { bubbles: true }));
  const appel = (t = '') => ({ type: 'note', ...(t ? { content: [{ type: 'text', text: t }] } : {}) }),
    avecNote = (a, n, b) => ({
      type: 'paragraphe',
      attrs: { style: 'corps' },
      content: [{ type: 'text', text: a }, appel(n), { type: 'text', text: b }]
    });

  await partie('IMP textes', async () => {
    const p = K.importer([C('roman.md')], rac().manuscrit);
    await boite();
    const l = () => $$('dialog .apercu .ligne').map(x => [
      x.querySelector('.t').textContent,
      parseInt(x.style.paddingLeft)
    ]);
    const sc = $('dialog input[name=scenes]');
    vrai(sc.checked && l().some(x => x[0].startsWith('Le quai')), 'IMP-03 séparateurs de scène repérés', l());
    sc.checked = false;
    change(sc);
    egal(l().map(x => x[0]), ['Première partie', 'Seconde partie'], 'IMP-03 aperçu : découpé au premier niveau');
    const n = $('dialog select[name=niveau]');
    n.value = '2';
    change(n);
    const v = l();
    egal(v.map(x => x[0]).filter(x => /partie|gare|départ|retour/.test(x)), [
      'Première partie', 'La gare', 'Le départ', 'Seconde partie', 'Le retour'
    ], 'IMP-03 découpé jusqu’au deuxième niveau');
    vrai(
      v[1][1] > v[0][1] && $('dialog [role=status]').textContent.includes(String(v.length)),
      'IMP-03 arborescence et bilan visibles avant l’import',
      v
    );
    const av = A.aplatir(S.arbre).length;
    await fort();
    await dors(300);
    const ids = await p;
    egal(ids.map(i => fiche(i).titre), ['Première partie', 'Seconde partie'], 'IMP-03 arborescence créée');
    egal(A.aplatir(S.arbre).length - av, v.length, 'IMP-03 autant de documents qu’annoncé');
    const gare = fils(ids[0])[0], c = JSON.stringify(await lire(gare));
    vrai(
      c.includes('"italique"') && c.includes('"note"') && c.includes('Le train de '),
      'IMP-02 Markdown : italique et note repris',
      c
    );
    await K.annulerOp(); vrai(A.aplatir(S.arbre).length === av && !fiche(ids[0]), 'IMP-03 import annulable d’un coup');
    const q = K.importer([C('ancien.txt')], rac().manuscrit);
    await boite();
    vrai($('dialog').textContent.includes('encodage'), 'IMP-02 ancien encodage signalé');
    await fort();
    const [t] = await q;
    await dors(150);
    vrai(
      brut(await lire(t)).includes('« tapée » en été : œuvre inachevée.'),
      'IMP-02 texte ancien lu juste',
      brut(await lire(t))
    );
    const rt = K.importer([`${window.__racine}/coeur/tests/corpus/libreoffice.rtf`], rac().manuscrit),
      avantR = fils(rac().recherche).length;
    await boite();
    await fort();
    await dors(500);
    const xr = JSON.stringify(await Promise.all((await rt).flatMap(i => A.descendants(A.trouver(
      S.arbre,
      i
    ))).map(lire)));
    vrai(
      xr.includes('"italique"') && xr.includes('"note"') && xr.includes('peut-être'),
      'IMP-04 RTF : italiques et notes repris',
      xr.slice(0, 400)
    );
    vrai(fils(rac().recherche).length > avantR, 'IMP-04 RTF : image rangée dans Recherche');
    const doc = K.importer([`${window.__racine}/coeur/tests/corpus/libreoffice.docx`], rac().manuscrit);
    await boite();
    const img = $('dialog input[name=images]'), r = fils(rac().recherche).length;
    await fort();
    await dors(500);
    const d = await doc,
      tous = d.flatMap(i => A.descendants(A.trouver(S.arbre, i))),
      x = JSON.stringify(await Promise.all(tous.map(lire)));
    vrai(
      d.length && x.includes('"italique"') && x.includes('"note"'),
      'IMP-01 DOCX : italiques et notes repris',
      x.slice(0, 400)
    );
    vrai(!img || fils(rac().recherche).length > r, 'IMP-01 images rangées dans Recherche');
    vrai(img, 'IMP-01 le témoin contient bien une image');
    const od = K.importer([`${window.__racine}/coeur/tests/corpus/relu.odt`], rac().manuscrit);
    await boite();
    vrai(
      /commentaires? repris/.test($('dialog').textContent),
      'IMP-04 ODT : commentaires annoncés',
      $('dialog').textContent.slice(0, 500)
    );
    const sco = $('dialog input[name=scenes]');
    vrai(sco?.checked, 'IMP-04 ODT : ligne blanche entre deux scènes reconnue');
    sco.checked = false;
    change(sco);
    await fort();
    await dors(400);
    const xo = JSON.stringify(await Promise.all((await od).flatMap(i => A.descendants(A.trouver(
      S.arbre,
      i
    ))).map(lire)));
    vrai(
      xo.includes('"commentaire"') && xo.includes('"separateur"'),
      'IMP-04 ODT : commentaires et séparateurs repris',
      xo.slice(0, 500)
    );
    const lo = K.importer([`${window.__racine}/coeur/tests/corpus/libreoffice.odt`], rac().manuscrit);
    await boite();
    await fort();
    await dors(500);
    const xl = JSON.stringify(await Promise.all((await lo).flatMap(i => A.descendants(A.trouver(
      S.arbre,
      i
    ))).map(lire)));
    vrai(
      xl.includes('"italique"') && xl.includes('"note"') && xl.includes('peut-être'),
      'IMP-04 ODT : italiques et notes repris',
      xl.slice(0, 400)
    );
  });

  await partie('IMP médias', async () => {
    const [im, pdf] = await K.importer([C('carte.png'), C('deux-cents.pdf')], rac().manuscrit);
    await dors(200);
    vrai(
      rang(im).parent === rac().recherche && rang(pdf).parent === rac().recherche && !fiche(pdf).inclureCompilation,
      'IMP-05 toujours rangés hors du manuscrit'
    );
    await K.ouvrir(im);
    await attendre(() => $('.media img')?.naturalWidth);
    egal([K.actif().vue, $('.media img')?.naturalWidth], ['media', 320], 'IMP-05 image affichée');
    const t = performance.now();
    await K.ouvrir(pdf);
    const m = K.actif().media;
    vrai(await attendre(() => $('.page[data-peint]'), 8000), 'IMP-05 PDF affiché', $('.media').textContent);
    await note(`     première page en ${Math.round(performance.now() - t)} ms`);
    egal([$$('.page').length, $('.pageno').textContent], [200, 'Page 1 sur 200'], 'IMP-05 200 pages');
    const encre = c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 16) if (d[i] < 128) n++;
      return n;
    };
    vrai(encre($('.page canvas')) > 200, 'IMP-05 texte réellement dessiné', encre($('.page canvas')));
    m.el.scrollTop = $('.page[data-page="150"]').offsetTop;
    vrai(
      await attendre(() => $('.page[data-page="150"][data-peint] canvas'), 6000),
      'IMP-05 défilement jusqu’à la page 150'
    );
    await dors(100);
    egal($('.pageno').textContent, 'Page 150 sur 200', 'IMP-05 numéro de page suivi');
    vrai(
      $$('.page canvas').length < 12,
      'IMP-05 seules les pages proches gardent leur image',
      $$('.page canvas').length
    );
    const w = $('.page').offsetWidth;
    K.lancer('zoom_plus');
    await dors(600);
    vrai(
      $('.page').offsetWidth > w * 1.2
      && $('.pageno').textContent === 'Page 150 sur 200'
      && $('.page[data-page="150"] canvas'),
      'IMP-05 zoom : même page',
      $('.pageno').textContent
    );
    K.lancer('zoom_normal');
    await dors(200);
    await aller(rac().manuscrit);
    const [z] = await planter(rac().manuscrit, [['À côté', { contenu: [para('texte')] }]]);
    await aller(z);
    K.choisir(pdf);
    K.lancer('ouvrir_autre');
    await attendre(() => K.volets[1]?.vue === 'media' && $('.page canvas'));
    egal([K.volets[0].vue, K.volets[1].vue], ['texte', 'media'], 'IMP-05 source dans un volet, texte dans l’autre');
    K.lancer('un_volet');
    await dors(150);
    const n = fils(rac().recherche).length;
    const e = await K.importer([C('abime.pdf')], rac().recherche);
    await dors(150);
    if (e.length) {
      await K.ouvrir(e[0]);
      vrai(await attendre(() => $('.media .note'), 5000), 'IMP-05 fichier abîmé : message, pas de blocage');
    } else vrai(fils(rac().recherche).length === n, 'IMP-05 fichier abîmé refusé à l’import');
  });

  await partie('IMP-11', async () => {
    const [d, a] = await planter(rac().manuscrit, [
      ['Exporté', { contenu: [para('chapeau')] }, [['Scène 1', { contenu: [avecNote('Avant', 'la note', ' après.')] }]]]
    ]);
    const ch = `${window.__dossier}/export`;
    const n = await invoke('exporter', { ids: [d], chemin: ch });
    vrai(n >= 2, 'IMP-11 fichiers écrits', n);
    const f = await invoke('import_lire', { chemin: `${ch}/01 - Exporté/01 - Scène 1.md` }).catch(e => e);
    vrai(JSON.stringify(f).includes('la note'), 'IMP-11 arborescence lisible, relue par l’import', f);
    void a;
  });

  await partie('REC', async () => {
    S.P.manifeste = await invoke('regler', { reglages: { motsCles: [{ id: 'k1', nom: 'zibeline', couleur: '' }] } });
    const [d, t, x, s, n, m] = await planter(rac().manuscrit, [
      [
        'Portées',
        {},
        [
          ['zibeline titre', {}],
          ['x', { contenu: [para('la zibeline court')] }],
          ['s', { synopsis: 'une zibeline' }],
          ['n', { notes: [para('note zibeline')] }],
          ['m', { motsCles: ['k1'] }]
        ]
      ]
    ]);
    const [h] = await planter(rac().recherche, [['hors', { contenu: [para('zibeline ailleurs')] }]]);
    const c = async o => (await invoke('chercher', { q: 'zibeline', options: o })).map(r => r.id).sort(),
      tri = l => l.sort();
    egal(await c({}), tri([t, x, s, n, m, h]), 'REC-02 partout');
    for (const [p, a] of [['titre', [t]], ['texte', [x, h]], ['synopsis', [s]], ['notes', [n]], ['motsCles', [m]]])
      egal(await c({ portees: [p] }), tri(a), `REC-02 portée ${p}`);
    egal(await c({ manuscrit: true }), tri([t, x, s, n, m]), 'REC-02 manuscrit seulement');
    remplir(K.qProjet, 'zibeline');
    await attendre(() => $$('.res').length === 6);
    $('.q button').click();
    await dors(50);
    $$('.menu button').find(b => b.textContent.includes('Synopsis')).click();
    await attendre(() => $$('.res').length === 1);
    egal($$('.res').map(r => r.dataset.id), [s], 'REC-02 portée choisie au menu');
    $('.q button').click();
    await dors(50);
    $$('.menu button').find(b => b.textContent.includes('Partout')).click();
    remplir(K.qProjet, '');
    await dors(80);
    void d;

    const [p, a, b, e] = await planter(rac().manuscrit, [
      [
        'Remplacer',
        {},
        [
          [
            'Marthe',
            {
              contenu: [avecNote('Marthe entra. marthe', 'dit Marthe', ' et Marthes.'), para('Marthe sortit.')],
              synopsis: 'Marthe arrive',
              notes: [para('âge de Marthe')]
            }
          ],
          ['B', { contenu: [para('Rien.'), para('Marthe !')] }],
          ['C', { contenu: [para('Sans elle.')] }]
        ]
      ]
    ]);
    await K.enregistrer();
    const o = await Promise.all([a, b, e].map(lire));
    K.lancer('remplacer_partout');
    await boite();
    remplir($('dialog input[name=cherche]'), 'Marthe');
    await dors(300);
    egal(
      $$('.occ').length,
      7,
      'REC-04 toutes les occurrences montrées, mots entiers et casse',
      $$('.occ').map(q => q.textContent)
    );
    $$('.occ input')[3].click();
    remplir($('dialog input[name=remplace]'), 'Jeanne');
    await dors(300);
    vrai(
      !$$('.occ input')[3].checked && $('dialog .apercu + p').textContent.startsWith('6 sur 7'),
      'REC-04 occurrence refusée, le refus tient',
      $('dialog .apercu + p').textContent
    );
    const refus = $$('.occ')[3].textContent;
    await fort();
    await dors(500);
    const T = async () => JSON.stringify(await invoke('lire_plusieurs', { ids: [a, b] })) + fiche(a).titre,
      u = await T();
    vrai(
      (u.match(/Marthe(?!s)/g) ?? []).length === 1 && u.includes('Marthes') && u.includes('marthe'),
      'REC-04 tout est remplacé, sauf le refus',
      refus + ' / ' + u.slice(0, 600)
    );
    vrai(
      u.includes('dit Jeanne') && fiche(a).synopsis === 'Jeanne arrive',
      'REC-04 notes de bas de page et synopsis compris'
    );
    const i = await Promise.all([a, b, e].map(q => invoke('instantanes', { id: q })));
    egal(i.map(q => q.length), [1, 1, 0], 'SNP-07 un instantané de chaque document touché, aucun des autres');
    await K.annulerOp();
    await dors(200);
    egal(await Promise.all([a, b, e].map(lire)), o, 'REC-04 annulé d’un coup');
    vrai(fiche(a).titre === 'Marthe' && fiche(a).synopsis === 'Marthe arrive', 'REC-04 titre et synopsis aussi');
    void p;
  });

  await partie('TYP-08', async () => {
    const [d, a, b] = await planter(rac().manuscrit, [
      [
        'Nettoyer',
        {},
        [
          ['A', { contenu: [para('Il dit "non" ! Puis... rien , enfin -- quoi ?'), para('  Deux  espaces.')] }],
          ['B', { contenu: [para('Voir https://a.fr/x?y=1 à 12:30.'), para('if (a ? b : c);', 'code')] }]
        ]
      ]
    ]);
    await K.enregistrer();
    const o = await Promise.all([a, b].map(lire));
    K.choisir(d);
    await K.ouvrir(d);
    $('#arbre').focus();
    K.lancer('nettoyer');
    await boite();
    const n = $$('.occ').length;
    vrai(n > 5 && $$('.occ input').length === n, 'TYP-08 chaque changement visible et refusable', n);
    vrai($$('.docu').length === 1, 'TYP-08 adresse, heure et code non touchés', $$('.docu').map(x => x.textContent));
    const avant = $$('.occ').map(x => x.textContent);
    $$('.occ input')[0].click();
    await fort();
    await dors(400);
    const t = brut(await lire(a));
    vrai(t !== brut(o[0]) && t.includes('…') && t.includes('\u202f!'), 'TYP-08 corrections faites', t);
    K.lancer('nettoyer');
    await boite();
    egal($$('.occ').map(x => x.textContent.slice(0, 12)), [
      avant[0].slice(0, 12)
    ], 'TYP-08 seul le refus reste à proposer');
    await renoncer();
    await K.annulerOp();
    await dors(150);
    egal(await Promise.all([a, b].map(lire)), o, 'TYP-08 tout s’annule d’un coup');
  });

  await partie('NOT-01', async () => {
    const [a, b] = await planter(rac().manuscrit, [
      ['Notes A', { contenu: [para('Premier mot. Second.')] }],
      ['Notes B', { contenu: [avecNote('Bout', 'note de B', '.')] }]
    ]);
    await aller(a, 14);
    await touche('f', CT | AL);
    await attendre(() => $('#bulle .ProseMirror'));
    await dors(60);
    await taper('voir le');
    await touche('i', CT);
    await taper('registre');
    await touche('Return');
    await dors(80);
    vrai(!$('#bulle') && ed().vue.hasFocus(), 'NOT-01 note écrite au clavier, retour au texte');
    await taper('x');
    const c = ed().contenu(a), nt = c[0].content.find(x => x.type === 'note');
    vrai(nt && brut([
      nt
    ]) === 'voir leregistre'
      && nt.content[1].marks[0].type === 'italique', 'NOT-01 note dans le texte, avec son italique', nt);
    egal(ed().texte(a).trim(), 'Premier mot.x Second.', 'NOT-01 hors du texte courant');
    await K.enregistrer();
    egal([await lire(a), fiche(a).mots], [c, 3], 'NOT-01 enregistrée, hors du compte');
    K.lancer('i_notes');
    await dors(200);
    egal($$('.notebas').map(x => x.textContent), ['1. voir leregistre'], 'NOT-01 liste des notes');
    $('.notebas').click();
    await dors(80);
    vrai($('#bulle'), 'NOT-01 ouverte depuis la liste');
    await touche('Escape');
    await dors(50);
    await K.prendre('avec note', [a]);
    const inst = (await invoke('instantanes', { id: a }))[0];
    egal(await invoke('lire_instantane', { doc: a, id: inst.id }), c, 'NOT-01 conservée par l’instantané');
    ed().aller({ doc: a, pos: 6 });
    K.lancer('scinder');
    await dors(350);
    const s = ed().courant();
    vrai(s !== a && JSON.stringify(await lire(s)).includes('registre'), 'NOT-01 conservée par la scission');
    await K.annulerOp();
    await dors(150);
    K.choisir(a);
    K.choisir(b, 'bascule');
    $('#arbre').focus();
    K.lancer('fusionner');
    await dors(400);
    const f = JSON.stringify(await lire(a));
    vrai(f.includes('registre') && f.includes('note de B'), 'NOT-01 conservées par la fusion');
    await aller(a);
    const ap = $$('.appel', K.actif().zone).map(x => getComputedStyle(x, '::before').content);
    vrai(ap.length === 2, 'NOT-01 appels numérotés à la suite', ap);
    await K.annulerOp();
    await dors(100);
    ed().vue.focus();
    void MA;
  });

  await partie('EDT-07', async () => {
    const [a] = await planter(rac().manuscrit, [['Collage', {}]]);
    await aller(a);
    const net = () => JSON.stringify(ed().contenu(a)), vide = async () => {
      await touche('a', CT);
      await touche('BackSpace');
    }, sale = /Liberation|Arial|font|color|#[0-9a-f]{6}|px|margin|<|MsoNormal/i;
    ed().vue.pasteHTML(window.__collage.libreoffice);
    await dors(60);
    let c = net();
    vrai(
      !sale.test(c) && c.includes('"titre"') && c.includes('"italique"') && c.includes('"gras"'),
      'EDT-07 LibreOffice : titre, italique et gras gardés, polices retirées',
      c
    );
    await vide();
    ed().vue.pasteHTML(window.__collage.navigateur);
    await dors(60);
    c = net();
    vrai(
      !sale.test(c)
      && c.includes('"italique"')
      && c.includes('"lien"')
      && !c.includes('alert')
      && !c.includes('javascript'),
      'EDT-07 navigateur : italique et lien gardés, scripts retirés',
      c
    );
    await vide();
    ed().vue.pasteText('ligne *une*\nligne deux');
    await dors(60);
    egal([
      brut(ed().contenu(a)),
      /marks/.test(net())
    ], ['ligne *une*\nligne deux', false], 'EDT-07 sans mise en forme : le texte seul');
  });
  await fin();
})();
