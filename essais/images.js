// Essais des images posées dans un texte : les choisir, les régler, les légender, les déplacer, les retrouver.
(async () => {
  const { K, S, invoke, $, $$, dors, vrai, egal, attendre, touche, taper, para, planter, cliche, boite, renoncer, fin, partie, pret, rac, texte, CT, MA } = outils();
  await pret();
  const v0 = K.volets[0],
    ed = () => v0.ed,
    corps = `${window.__racine}/essais/corpus`,
    bouton = n => $$('dialog button').find(b => b.textContent.trim() === n),
    entree = n => $$('.menu button').find(b => b.querySelector('span')?.textContent === n),
    figures = () => $$('figure.image', ed().vue.dom),
    figure = (i = 0) => figures()[i],
    barre = () => $('.barreimage>div', ed().vue.dom),
    geste = n => [...barre().querySelectorAll('button')].find(b => (b.textContent || b.title).trim() === n),
    choisie = () => $$('figure.choisie', ed().vue.dom).length,
    avisDit = () => $$('#avis span').map(x => x.textContent).join('|'),
    lu = async id => (await invoke('lire_plusieurs', { ids: [id] }))[0].contenu,
    genres = l => l.map(b => b.type === 'image'
      ? `[${(b.content ?? []).map(x => x.text ?? '/').join('')}]`
      : (b.content ?? []).map(x => x.text ?? '').join('')),
    ici = async id => { await K.enregistrer(); return genres(await lu(id)); },
    curseur = (i, o = 0) => {
      const d = ed().vue.state.doc;
      let p = 1;
      for (let k = 0; k < i; k++) p += d.child(0).child(k).nodeSize;
      ed().aller({ doc: ed().ids[0], pos: p + 1 + o });
      ed().vue.focus();
    },
    pointer = async (x, type = 'mousedown', b = 0) => {
      const r = x.getBoundingClientRect(), o = {
        bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: b
      };
      x.dispatchEvent(new MouseEvent(type, o));
      if (type === 'mousedown') {
        x.dispatchEvent(new MouseEvent('mouseup', o));
        x.dispatchEvent(new MouseEvent('click', o));
      }
      await dors(90);
    },
    // Une photo de fantaisie : assez de couleurs pour que le JPEG soit le bon choix.
    dessin = (l, h, type = 'image/png', bruit = false) => {
      const c = document.createElement('canvas');
      c.width = l;
      c.height = h;
      const x = c.getContext('2d');
      if (bruit) {
        const d = x.createImageData(l, h);
        for (let i = 0; i < d.data.length; i += 4) {
          d.data[i] = (i * 7919) % 251;
          d.data[i + 1] = (i * 104729) % 241;
          d.data[i + 2] = (i >> 6) % 256;
          d.data[i + 3] = 255;
        }
        x.putImageData(d, 0, 0);
      } else {
        x.fillStyle = '#d9c9a0';
        x.fillRect(0, 0, l, h);
        x.strokeStyle = '#334';
        x.strokeRect(20, 20, l - 40, h - 40);
      }
      return new Promise(r => c.toBlob(r, type, .9));
    },
    fichier = async (n, l, h, type, bruit) => new File([await dessin(l, h, type, bruit)], n, { type }),
    porter = (type, l, x, y) => {
      const d = new DataTransfer();
      for (const f of l) d.items.add(f);
      return type === 'paste'
        ? new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: d })
        : new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: d, clientX: x, clientY: y });
    };
  const [scene, suite, vide] = await planter(rac().manuscrit, [
    ['Le port', { contenu: [para('Marthe déplia le papier.'), para('Un plan du quai.'), para('Elle le replia.')] }],
    ['Le hangar', { contenu: [para('La pluie.')] }],
    ['Page seule']
  ]);

  await partie('IMG-01', async () => {
    await K.ouvrir(scene);
    curseur(1, 3);
    await invoke('essai_dialogue', { reponse: null });
    K.lancer('image_inserer');
    await dors(300);
    vrai(
      !$('dialog[open]') && !figures().length,
      'IMG-01 projet sans image : la boîte de l’ordinateur vient seule, et l’on peut renoncer'
    );
    await invoke('essai_dialogue', { reponse: `${corps}/portrait.png` });
    K.lancer('image_inserer');
    await attendre(() => figures().length);
    await attendre(() => figure()?.querySelector('img')?.naturalWidth);
    egal(await ici(scene), [
      'Marthe déplia le papier.', 'Un plan du quai.', '[]', 'Elle le replia.'
    ], 'IMG-01 posée entre deux paragraphes');
    const a = (await lu(scene))[2].attrs, i = figure().querySelector('img');
    vrai(
      a.ext === 'png' && a.taille === 'moyenne' && a.l === i.naturalWidth && a.h === i.naturalHeight,
      'IMG-01 ses dimensions sont gardées',
      a
    );
    vrai(choisie() === 1 && barre(), 'IMG-01 choisie, sa barre paraît');
    // Entière à l'écran, large ou haute, à toutes les tailles : jamais coupée ni étirée.
    const entiere = () => {
      const x = figure().querySelector('img'), b = x.getBoundingClientRect(), r = x.naturalWidth / x.naturalHeight;
      return Math.abs(b.width / b.height / r - 1) < .02 && getComputedStyle(x).objectFit !== 'cover'
        ? '' : [b.width, b.height, r].join(' ');
    };
    const coupees = [];
    for (const nom of ['Petite', 'Moyenne', 'Grande', 'Pleine page', 'Moyenne']) {
      const g = [...barre().querySelectorAll('.groupe button')].find(x => x.textContent === nom);
      if (!g) { coupees.push(`${nom} ?`); continue; }
      g.click();
      await dors(80);
      coupees.push(entiere());
    }
    egal(coupees, ['', '', '', '', ''], 'IMG-01 montrée entière, à toutes les tailles');
    egal([...barre().querySelectorAll('button')].map(b => b.textContent || b.title), [
      'Petite', 'Moyenne', 'Grande', 'Pleine page', 'Description…', 'Remplacer…', 'Retirer l’image'
    ], 'IMG-01 ce que la barre propose');
    vrai($('#flottante').hidden, 'IMG-01 la barre des mots reste cachée');
    const r = barre().getBoundingClientRect(),
      f = figure().getBoundingClientRect(), z = ed().zone.getBoundingClientRect();
    vrai(
      r.bottom < figure().querySelector('img').getBoundingClientRect().top && r.left >= z.left && r.right <= z.right,
      'IMG-01 la barre est au-dessus, dans le volet',
      [
        r, z
      ]
    );
    vrai(
      Math.abs(f.width / ed().vue.dom.querySelector('section').clientWidth - .6) < .02,
      'IMG-01 six dixièmes de la ligne'
    );
    await cliche('images-barre');
  });

  await partie('IMG-02', async () => {
    // Ce qui se tape va dans la légende ; l'image ne se remplace pas par une lettre.
    await taper('le ');
    await taper('port');
    egal(await ici(scene), [
      'Marthe déplia le papier.', 'Un plan du quai.', '[le port]', 'Elle le replia.'
    ], 'IMG-02 la frappe va dans la légende');
    vrai(!choisie() && !barre(), 'IMG-02 la barre s’en va');
    await touche('Return');
    await taper('suite');
    egal(await ici(scene), [
      'Marthe déplia le papier.', 'Un plan du quai.', '[le port]', 'suite', 'Elle le replia.'
    ], 'IMG-02 Entrée : le texte reprend dessous');
    for (let i = 0; i < 5; i++) await touche('BackSpace');
    await touche('BackSpace');
    vrai(choisie() === 1, 'IMG-02 au bord, la touche choisit l’image');
    egal(await ici(scene), [
      'Marthe déplia le papier.', 'Un plan du quai.', '[le port]', 'Elle le replia.'
    ], 'IMG-02 sans l’effacer');
    await touche('BackSpace');
    egal(await ici(scene), [
      'Marthe déplia le papier.', 'Un plan du quai.', 'Elle le replia.'
    ], 'IMG-02 une seconde pression l’efface');
    K.lancer('annuler');
    await dors(80);
    egal((await ici(scene))[2], '[le port]', 'IMG-02 et Annuler la rend, légende comprise');
    curseur(2, 0);
    K.lancer('note');
    await dors(80);
    vrai(/légende/.test(avisDit()) && !$('#bulle'), 'IMG-02 pas de note dans une légende, et c’est dit');
    curseur(2, 3);
    K.lancer('italique');
    await taper('x');
    await K.enregistrer();
    vrai(
      (await lu(scene))[2].content.some(x => x.text === 'x' && x.marks?.[0].type === 'italique'),
      'IMG-02 italique dans la légende'
    );
    K.lancer('annuler');
    await dors(60);
  });

  await partie('IMG-03', async () => {
    await pointer(figure().querySelector('img'));
    vrai(choisie() === 1, 'IMG-03 un clic la choisit');
    for (const [n, t, l] of [
      ['Petite', 'petite', .35], ['Grande', 'grande', 1], ['Pleine page', 'page', 1],
      ['Moyenne', 'moyenne', .6]
    ]) {
      geste(n).click();
      await dors(60);
      const f = figure();
      vrai(f.dataset.taille === t && geste(n).getAttribute('aria-pressed') === 'true' && choisie() === 1
        && Math.abs(f.clientWidth / f.parentElement.clientWidth - l) < .02, `IMG-03 ${n.toLowerCase()}`);
    }
    geste('Description…').click();
    await boite();
    const z = $('dialog textarea');
    z.value = 'Un quai,\n une grue.';
    bouton('Valider').click();
    await dors(120);
    await K.enregistrer();
    egal((await lu(scene))[2].attrs.desc, 'Un quai, une grue.', 'IMG-03 description');
    egal(figure().querySelector('img').alt, 'Un quai, une grue.', 'IMG-03 lue par un lecteur d’écran');
    vrai(choisie() === 1, 'IMG-03 l’image reste choisie après la boîte');
    // Au clavier : de l'image à sa barre, et retour.
    await touche('Tab');
    vrai(document.activeElement === geste('Petite'), 'IMG-03 Tabulation mène à la barre');
    await touche('Right');
    vrai(document.activeElement === geste('Moyenne'), 'IMG-03 les flèches y circulent');
    await touche('Escape');
    vrai(ed().vue.hasFocus() && choisie() === 1, 'IMG-03 Échap en sort');
    await pointer(figure().querySelector('img'), 'contextmenu', 2);
    egal($$('.menu button span').map(x => x.textContent), [
      'Petite', 'Moyenne', 'Grande', 'Pleine page', 'Description…', 'Remplacer…', 'Retirer l’image'
    ], 'IMG-03 clic droit : les mêmes réglages');
    entree('Petite').click();
    await dors(60);
    egal(figure().dataset.taille, 'petite', 'IMG-03 réglée par le menu');
    // Deux volets : la même image, le même réglage.
    K.lancer('diviser_cote');
    await dors(300);
    const autre = K.volets[1];
    await K.ouvrir(scene, autre);
    await dors(200);
    geste('Moyenne')?.click();
    await pointer(figure().querySelector('img'));
    geste('Grande').click();
    await dors(100);
    egal($('figure.image', autre.ed.vue.dom)?.dataset.taille, 'grande', 'IMG-03 l’autre volet suit');
    K.lancer('un_volet');
    await dors(200);
  });

  await partie('IMG-04', async () => {
    // Glisser des fichiers dans le texte : une petite image, puis une grande photo.
    await K.ouvrir(suite);
    await dors(100);
    const p = $$('p', ed().vue.dom)[0], r = p.getBoundingClientRect();
    p.dispatchEvent(porter('drop', [
      await fichier('photo.jpg', 4200, 2100, 'image/jpeg', true)
    ], r.left + 20, r.bottom - 3));
    await attendre(() => figures().length, 9000);
    egal(await ici(suite), ['La pluie.', '[]', ''], 'IMG-04 glissée sous le paragraphe, et de quoi écrire dessous');
    const a = (await lu(suite))[1].attrs;
    egal([a.l, a.h, a.ext], [3000, 1500, 'jpg'], 'IMG-04 une photo immense est réduite');
    const q = $$('p', ed().vue.dom)[0], t = q.getBoundingClientRect();
    q.dispatchEvent(porter('drop', [
      await fichier('a.png', 60, 40, 'image/png'),
      await fichier('b.png', 80, 40, 'image/png')
    ], t.left + 20, t.top + 2));
    await attendre(() => figures().length === 3, 6000);
    egal((await ici(suite)).slice(0, 3), ['[]', '[]', 'La pluie.'], 'IMG-04 deux fichiers, au-dessus');
    egal((await lu(suite)).slice(0, 2).map(b => b.attrs.l), [60, 80], 'IMG-04 dans leur ordre');
    const sans = new File(['bonjour'], 'x.txt', { type: 'text/plain' }), n = figures().length;
    $$('p', ed().vue.dom)[0].dispatchEvent(porter('drop', [sans], t.left + 20, t.top + 2));
    await dors(200);
    vrai(figures().length === n, 'IMG-04 un autre fichier n’entre pas');
    // Coller une capture d'écran.
    curseur(2, 9);
    ed().vue.dom.dispatchEvent(porter('paste', [await fichier('capture.png', 90, 50, 'image/png')]));
    await attendre(() => figures().length === 4, 6000);
    egal((await ici(suite)).slice(2, 4), ['La pluie.', '[]'], 'IMG-04 collée');
    // Une photo tenue debout : l'appareil l'enregistre couchée, avec une note. Elle entre droite, et sans la note.
    const o = new Uint8Array(await (await dessin(120, 60, 'image/jpeg')).arrayBuffer()), exif = [
      0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6,
      0, 0, 0, 0, 0, 0
    ];
    await K.ouvrir(vide);
    await dors(100);
    ed().vue.dom.dispatchEvent(porter('paste', [
      new File([o.slice(0, 2), new Uint8Array(exif), o.slice(2)], 'debout.jpg', { type: 'image/jpeg' })
    ]));
    await attendre(() => figures().length === 1, 6000);
    await K.enregistrer();
    const debout = (await lu(vide))[0].attrs,
      garde = new TextDecoder('latin1').decode(await invoke('image', { id: debout.src, ext: debout.ext }));
    egal([
      debout.l,
      debout.h,
      /Exif/.test(garde)
    ], [60, 120, false], 'IMG-04 une photo debout entre droite, sans les notes de l’appareil');
    K.lancer('annuler');
    await dors(80);
    await K.ouvrir(suite);
    await dors(100);
    // La même image deux fois : un seul fichier.
    curseur(2, 9);
    ed().vue.dom.dispatchEvent(porter('paste', [await fichier('encore.png', 90, 50, 'image/png')]));
    await attendre(() => figures().length === 5, 6000);
    await K.enregistrer();
    const l = (await lu(suite)).filter(b => b.type === 'image').map(b => b.attrs);
    egal(l.filter(x => x.l === 90).map(x => x.src === l.find(y => y.l === 90).src), [
      true,
      true
    ], 'IMG-04 la même image ne prend qu’un fichier');
  });

  await partie('IMG-05', async () => {
    await K.ouvrir(vide);
    await dors(80);
    await invoke('essai_dialogue', { reponse: null });
    K.lancer('image_inserer');
    await boite();
    await attendre(() => $$('.imagette canvas').some(c => c.getContext('2d').getImageData(180, 120, 1, 1).data[3]));
    await cliche('images-boite');
    const noms = $$('.imagette .nom').map(x => x.textContent);
    vrai(
      noms.length === 5 && noms[0] === 'le port' && noms.includes('Le hangar'),
      'IMG-05 les images du projet, nommées par leur légende ou leur document',
      noms
    );
    $$('.imagette')[0].focus();
    await touche('Right');
    egal($$('.imagette').map(x => x.getAttribute('aria-pressed')).indexOf('true'), 1, 'IMG-05 les flèches choisissent');
    $$('.imagette')[0].click();
    bouton('Insérer').click();
    await attendre(() => figures().length, 6000);
    await dors(100);
    egal(await ici(vide), ['[]', ''], 'IMG-05 à la place du paragraphe vide');
    egal((await lu(vide))[0].attrs.src, (await lu(scene))[2].attrs.src, 'IMG-05 le même fichier sert aux deux textes');
    // La remplacer garde sa légende et sa taille.
    await taper('carte');
    await pointer(figure().querySelector('img'));
    geste('Petite').click();
    geste('Remplacer…').click();
    await boite();
    egal($('dialog h2').textContent, 'Remplacer l’image', 'IMG-05 remplacer : la même boîte');
    $$('.imagette').at(-1).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await attendre(() => !$('dialog[open]'));
    await dors(400);
    await K.enregistrer();
    const b = (await lu(vide))[0];
    vrai(
      b.attrs.src !== (await lu(scene))[2].attrs.src && b.attrs.taille === 'petite' && b.content[0].text === 'carte',
      'IMG-05 légende et taille gardées',
      b
    );
    geste('Retirer l’image').click();
    await dors(100);
    egal(await ici(vide), [''], 'IMG-05 retirée');
    vrai(ed().vue.hasFocus(), 'IMG-05 le clavier reste au texte');
    K.lancer('image_inserer');
    await boite();
    await renoncer();
    egal(await ici(vide), [''], 'IMG-05 renoncer ne change rien');
  });

  await partie('IMG-06', async () => {
    await K.ouvrir(scene);
    await dors(80);
    // Couper et coller : l'image suit, réglages compris.
    await pointer(figure().querySelector('img'));
    const src = (await lu(scene))[2].attrs, d = new DataTransfer();
    ed().vue.dom.dispatchEvent(new ClipboardEvent('cut', { bubbles: true, cancelable: true, clipboardData: d }));
    await dors(80);
    egal((await ici(scene)).length, 3, 'IMG-06 coupée');
    curseur(0, 0);
    ed().vue.dom.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: d }));
    await dors(120);
    egal((await ici(scene))[0], '[le port]', 'IMG-06 collée ailleurs');
    egal((await lu(scene))[0].attrs, src, 'IMG-06 avec ses réglages');
    await pointer(figure().querySelector('img'));
    K.lancer('para_bas');
    await dors(80);
    egal((await ici(scene)).slice(0, 2), ['Marthe déplia le papier.', '[le port]'], 'IMG-06 descend d’un paragraphe');
    // Venue d'un autre projet, seule sa légende entre.
    const e = new DataTransfer();
    e.setData('text/html', d.getData('text/html').replace(/data-projet="[^"]*"/, 'data-projet="ailleurs"'));
    curseur(0, 24);
    await dors(600);
    ed().vue.dom.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: e }));
    await dors(120);
    vrai(
      figures().length === 1 && /le port/.test((await ici(scene))[0] + (await ici(scene))[1]),
      'IMG-06 d’un autre projet : la légende seule',
      await ici(scene)
    );
    K.lancer('annuler');
    await dors(80);
    // Une version gardée la montre, et la rend.
    K.lancer('prendre');
    await dors(400);
    curseur(1, 0);
    await pointer(figure().querySelector('img'));
    geste('Retirer l’image').click();
    await dors(80);
    K.lancer('instantanes');
    await dors(300);
    $$('.insts .inst')[0].click();
    await dors(250);
    $$('#cote .actions button').find(b => /Aperçu/.test(b.textContent)).click();
    await boite();
    await attendre(() => $('dialog figure.image img')?.naturalWidth);
    vrai(
      $('dialog figure.image img')?.naturalWidth > 0 && $('dialog figcaption').textContent === 'le port',
      'IMG-06 une version montre l’image'
    );
    $('dialog .fort').click();
    await dors(150);
    $$('#cote .actions button').find(b => /Rétablir|Restaurer/.test(b.textContent)).click();
    await dors(300);
    if ($('dialog[open]')) { $('dialog .fort').click(); await dors(300); }
    vrai(figures().length === 1, 'IMG-06 et la rend');
    // Diviser ici, le curseur dans la légende : l'image reste entière, d'un seul côté.
    curseur(1, 2);
    K.lancer('scinder');
    await dors(400);
    const l = K.A.fils(S.arbre, rac().manuscrit).map(n => n.id), i = l.indexOf(scene);
    egal([await ici(scene), genres(await lu(l[i + 1]))], [
      ['Marthe déplia le papier.', '[le port]'], ['Un plan du quai.', 'Elle le replia.']
    ], 'IMG-06 diviser passe sous l’image');
    K.lancer('annuler');
    await dors(300);
  });

  await partie('IMG-07', async () => {
    // Le projet dit qu'il contient des images, et tout se retrouve à la réouverture.
    await K.enregistrer();
    egal(S.P.manifeste.format, 5, 'IMG-07 le format affiché est celui de l’ouverture');
    await K.chercher('port');
    await dors(200);
    vrai(JSON.stringify(await invoke('chercher', {
      q: 'port',
      options: {}
    }).catch(e => e)).includes(scene), 'IMG-07 la légende se cherche');
    const c = S.P.chemin;
    K.lancer('fermer_projet');
    await attendre(() => !S.P);
    await invoke('essai_dialogue', { reponse: c });
    K.lancer('ouvrir_projet');
    await attendre(() => S.P);
    await dors(300);
    egal(S.P.manifeste.format, 6, 'IMG-07 le projet se dit illustré');
    await K.ouvrir(scene);
    await attendre(() => figure()?.querySelector('img')?.naturalWidth);
    vrai(figure()?.querySelector('img')?.naturalWidth > 0, 'IMG-07 l’image est là');
  });
  await partie('IMG-08 image lente', async () => {
    const coller = l => ed().vue.dom.dispatchEvent(porter('paste', l)),
      grande = async n => fichier(n, 4200, 3000, 'image/jpeg', true),
      [un, deux, trois] = await planter(rac().manuscrit, [
        ['Quitté', { contenu: [para('Premier.'), para('Deuxième.')], notes: [para('Une note.')] }],
        ['Rejoint', { contenu: [para('Autre texte.')] }],
        ['Effacé', { contenu: [para('Ce texte va partir.')] }]
      ]), f = await grande('a.jpg'), g = await grande('b.jpg');
    // Collée dans un texte que l'on quitte aussitôt.
    await K.ouvrir(un);
    curseur(0, 3);
    coller([f, g]);
    await dors(30);
    await K.ouvrir(deux);
    vrai(await attendre(async () => genres(await lu(un)).filter(x => x === '[]').length === 2, 20000),
      'IMG-08 deux photos collées, le texte quitté : elles y vont quand même', genres(await lu(un)));
    egal(genres(await lu(un)), ['Premier.', '[]', '[]', 'Deuxième.'], 'IMG-08 à leur place, dans l’ordre');
    egal(await ici(deux), ['Autre texte.'], 'IMG-08 rien dans le texte ouvert entre-temps');
    vrai(avisDit().includes('« Quitté »'), 'IMG-08 Catulla dit où elles sont', avisDit());
    await K.annulerOp();
    await dors(300);
    egal(genres(await lu(un)).filter(x => x === '[]').length, 1, 'IMG-08 et cela s’annule');
    // On écrit au-dessus pendant que l'image se prépare : elle garde sa place, le curseur aussi.
    await K.ouvrir(deux);
    curseur(0, 12);
    coller([f]);
    await dors(30);
    curseur(0, 0);
    await taper('Avant. ');
    vrai(await attendre(() => figures().length === 1, 20000), 'IMG-08 posée');
    await taper('Puis. ');
    egal(await ici(deux), ['Avant. Puis. Autre texte.', '[]', ''], 'IMG-08 elle ne prend pas le curseur à qui écrit');
    // Le texte est parti à la corbeille, puis effacé.
    await K.ouvrir(trois);
    curseur(0, 2);
    coller([f]);
    await dors(30);
    await K.ouvrir(deux);
    K.choisir(trois);
    K.lancer('jeter');
    await dors(200);
    K.choisir(trois);
    K.lancer('supprimer_def');
    await boite();
    $('dialog .fort').click();
    await attendre(() => !K.fiches.has(trois));
    await dors(2500);
    egal((await ici(deux)).filter(x => x === '[]').length, 1, 'IMG-08 texte supprimé : rien ne tombe ailleurs');
    vrai(avisDit().includes('n’est plus dans le projet'), 'IMG-08 et c’est dit', avisDit());
  });
  await fin();
})();
