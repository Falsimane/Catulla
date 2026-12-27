// Les images du texte dans l'écran de compilation : les voir, les désigner, les régler, et retrouver leur taille dans le texte.
(async () => {
  const { K, S, planter, rac, para, cliche, dors, touche, fin, partie, pret, invoke, vrai, egal, attendre, $, $$, fils, boite, remplir } = outils();
  await pret();
  const dlg = () => $('dialog.compiler'), vue = () => $('.vue', dlg()).shadowRoot, calme = async () => {
    await dors(320);
    return attendre(() => dlg() && !$('.vue', dlg()).hasAttribute('aria-busy') && vue().childElementCount > 1, 12000);
  },
    sortie = async s => { $(`[data-sortie=${s}] input`, dlg()).click(); await calme(); },
    champ = n => $(`.compil [name=${n}]`, dlg()), coche = async n => { champ(n).click(); await calme(); },
    titre = () => $('.reglage h3', dlg()).textContent,
    taille = () => $('[data-cle^="tailleImage"][aria-pressed=true]', dlg())?.textContent,
    tailler = async t => {
      const b = () => $(`[data-cle="tailleImage:${t}"]`, dlg());
      b().click();
      await attendre(() => b()?.getAttribute('aria-pressed') === 'true');
      await calme();
    },
    accueil = async () => { $('[data-cle=co_retour]', dlg())?.click(); await dors(60); },
    alertes = () => $$('.alertes p', dlg()).map(x => x.dataset.code),
    images = () => $$('article:not([hidden]) figure.image img', vue()),
    lu = async id => (await invoke('lire_plusieurs', {
      ids: [id]
    }))[0].contenu.filter(b => b.type === 'image').map(b => b.attrs.taille),
    dessin = (l, h, f) => {
      const c = document.createElement('canvas');
      c.width = l;
      c.height = h;
      const x = c.getContext('2d');
      x.fillStyle = '#e9dfc4';
      x.fillRect(0, 0, l, h);
      f(x, l, h);
      return new Promise(r => c.toBlob(r, 'image/png'));
    },
    port = (x, l, h) => {
      x.lineWidth = l / 160;
      x.strokeStyle = '#3b4a55';
      for (let i = 0; i < 7; i++) {
        x.beginPath();
        x.moveTo(0, h * (.55 + i * .06));
        x.bezierCurveTo(l * .3, h * (.5 + i * .06), l * .6, h * (.62 + i * .06), l, h * (.55 + i * .06));
        x.stroke();
      }
      x.strokeRect(l * .2, h * .2, l * .22, h * .3);
      x.strokeRect(l * .5, h * .14, l * .3, h * .36);
    },
    poser = async (b, t, legende) => {
      const x = await invoke('deposer_image', new Uint8Array(await b.arrayBuffer()));
      return {
        type: 'image', attrs: { src: x.id, ext: x.ext, taille: t, desc: 'Une vue', l: 1, h: 1 },
        content: legende ? [{ type: 'text', text: legende }] : []
      };
    },
    long = n => Array.from({
      length: n
    }, (_, i) => para(`${i
      + 1}. La pluie tombait depuis le matin sur les toits de zinc, et personne, dans la petite salle, ne songeait à partir. Marthe regardait la baie sans rien dire.`));
  let un, deux;
  await partie('préparation', async () => {
    await K.modifier(fils(rac().manuscrit), () => ({ inclureCompilation: false }));
    const fine = await poser(await dessin(1500, 1000, port), 'moyenne', 'Le port, tel que le notaire l’avait dessiné.'),
      carte = await poser(await dessin(1200, 1750, port), 'page', 'La baie'),
      petite = await poser(await dessin(240, 150, port), 'grande');
    [un, deux] = await planter(rac().manuscrit, [
      [
        'Marée basse',
        { contenu: [carte, ...long(3), fine, ...long(5)] }
      ], ['Le hangar', { contenu: [...long(3), petite, ...long(4)] }]
    ]);
    vrai(await K.enregistrer(), 'préparation : les images sont dans les textes');
  });
  await partie('IMG-10', async () => {
    K.lancer('compiler');
    await attendre(dlg);
    await calme();
    await sortie('epub');
    egal(
      $('[data-rubrique=image] small', dlg())?.textContent,
      '3 dans le livre',
      'IMG-10 la liste des réglages dit combien d’images'
    );
    // La carte en pleine page ouvre le livre ; le chapitre suit.
    await attendre(() => $$('figure.image img', vue()).every(x => x.src));
    egal($$('figure.image', vue()).length, 3, 'IMG-10 le livre numérique montre les trois images');
    for (let i = 0; i < 4 && !images().some(x => x.closest('.moyenne')); i++) {
      $('[data-cle=co_avance]', dlg()).click();
      await dors(150);
    }
    const im = $('article:not([hidden]) figure.moyenne img', vue());
    await attendre(() => im.naturalWidth);
    vrai(im.naturalWidth === 1500 && im.getBoundingClientRect().height > 40, 'IMG-10 elle est lue, à ses proportions');
    im.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }));
    await calme();
    egal([titre(), taille()], ['Image', 'Moyenne'], 'IMG-10 un clic ouvre ses réglages, à sa taille');
    vrai(!$('.nettete', dlg()) && !champ('gris'), 'IMG-10 sur une liseuse, rien sur le papier');
    egal($$('.choisi', vue()).length, 1, 'IMG-10 l’image est entourée');
    const c = $('.choisi', vue()).getBoundingClientRect(), r = im.getBoundingClientRect();
    vrai(
      Math.abs(c.height - r.height - 8) < 6 && Math.abs(c.width - r.width - 10) < 8,
      `IMG-10 le cadre suit l’image, sans sa légende ${Math.round(
        c.width
      )}×${Math.round(c.height)} / ${Math.round(r.width)}×${Math.round(r.height)}`
    );
    await cliche('image-epub');
  });
  await partie('IMG-11', async () => {
    const large = () => $(
      'article:not([hidden]) figure:is(.petite,.moyenne,.grande) img',
      vue()
    )?.getBoundingClientRect().width ?? 0,
      avant = large();
    await tailler('petite');
    egal([taille(), await lu(un)], ['Petite', ['page', 'petite']], 'IMG-11 la taille choisie ici est celle du texte');
    vrai(
      large() < avant * .75 && large() > 20,
      `IMG-11 et le livre la montre (${Math.round(avant)} → ${Math.round(large())})`
    );
    egal($$('.choisi', vue()).length, 1, 'IMG-11 elle reste entourée');
    dlg().querySelector('form').dispatchEvent(new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      bubbles: true,
      cancelable: true
    }));
    await calme();
    egal([taille(), await lu(un)], ['Moyenne', ['page', 'moyenne']], 'IMG-11 Ctrl+Z la rend');
    dlg().querySelector('form').dispatchEvent(new KeyboardEvent('keydown', {
      key: 'y',
      ctrlKey: true,
      bubbles: true,
      cancelable: true
    }));
    await calme();
    egal((await lu(un))[1], 'petite', 'IMG-11 Ctrl+Y la remet');
    await tailler('moyenne');
  });
  await partie('IMG-12', async () => {
    const legende = () => $('article:not([hidden]) figcaption', vue());
    vrai(!!legende(), 'IMG-12 la légende est là');
    await coche('filet');
    vrai(
      parseFloat(getComputedStyle($('article:not([hidden]) figure.moyenne img', vue())).borderTopWidth) > 0,
      'IMG-12 filet autour'
    );
    $('[data-cle="graisse:italique"]', dlg()).click();
    await calme();
    egal(getComputedStyle(legende()).fontStyle, 'normal', 'IMG-12 légendes droites');
    $('[data-cle="place:gauche"]', dlg()).click();
    await calme();
    egal(getComputedStyle(legende()).textAlign, 'left', 'IMG-12 légendes à gauche');
    await coche('legendes');
    vrai(!legende() && !champ('taille'), 'IMG-12 sans légendes, plus rien à régler pour elles');
    vrai($('.garde', dlg()) && !$('.garde', dlg()).hidden, 'IMG-12 la présentation se dit modifiée');
    await coche('legendes');
    await coche('filet');
    $('[data-cle="graisse:italique"]', dlg()).click();
    await calme();
    $('[data-cle="place:centre"]', dlg()).click();
    await calme();
    vrai($('.garde', dlg()).hidden, 'IMG-12 tout remis comme avant, elle ne l’est plus');
  });
  await partie('IMG-13', async () => {
    await sortie('pdf');
    await accueil();
    const s = $('.compil [name=format]', dlg());
    remplir(s, 'livre', 'change');
    await calme();
    await attendre(() => $('.ou', dlg()).textContent.includes('sur'), 15000);
    egal(alertes().filter(x => x?.startsWith('image')), ['image_floue'], 'IMG-13 l’image trop petite est signalée');
    $('.alertes [data-code=image_floue] button', dlg()).click();
    await calme();
    vrai(await attendre(() => $$('.choisi', vue()).length === 1, 5000), 'IMG-13 « Voir » montre cette image, entourée');
    egal([titre(), taille()], ['Image', 'Grande'], 'IMG-13 et ouvre ses réglages');
    vrai($('.nettete.juste', dlg())?.textContent.includes('netteté'), 'IMG-13 et dit pourquoi');
    await cliche('image-floue');
    await tailler('petite');
    vrai(!!$('.nettete', dlg()), 'IMG-13 la netteté se redit après le changement');
    egal(await lu(deux), ['petite'], 'IMG-13 dans le texte aussi');
    // La carte, en face du premier chapitre.
    await accueil();
    $(`[data-voir="${un}"]`, dlg()).click();
    await calme();
    $('[data-rubrique=image]', dlg()).click();
    await calme();
    await attendre(() => $$('.choisi', vue()).length, 5000);
    const p = vue().querySelectorAll('[data-page]').length;
    egal(p, 2, 'IMG-13 deux pages en regard');
    await cliche('image-pdf');
    const zone = $('.choisi', vue()).getBoundingClientRect();
    vue().querySelector('[data-page]').dispatchEvent(new MouseEvent('click', {
      bubbles: true,
      composed: true,
      cancelable: true,
      clientX: zone.left + zone.width / 2,
      clientY: zone.top + zone.height / 2
    }));
    await calme();
    egal([titre(), taille()], ['Image', 'Pleine page'], 'IMG-13 un clic sur la carte ouvre ses réglages');
    vrai($('.nettete', dlg()) && !$('.nettete.juste', dlg()), 'IMG-13 assez fine pour le papier');
    await coche('gris');
    await cliche('image-gris');
    // Elle change de taille, donc de page : l'aperçu la suit.
    await tailler('moyenne');
    await attendre(() => $$('.choisi', vue()).length, 5000);
    egal([taille(), $$('.choisi', vue()).length], ['Moyenne', 1], 'IMG-13 changée de taille, elle reste sous les yeux');
    await tailler('page');
  });
  await partie('LIG-01', async () => {
    // Lignes face à face : l'interrupteur, les repères à l'écran, et rien d'autre qui change.
    await accueil();
    $('[data-rubrique=page]', dlg()).click();
    await calme();
    egal($$('.portee', vue()).length, 0, 'LIG-01 pas de repères tant qu’on règle la page');
    $('[data-cle="puce:texte"]', dlg()).click();
    await calme();
    vrai(champ('grille').checked, 'LIG-01 le livre imprimé a ses lignes face à face');
    const n = $$('.portee', vue()).length;
    vrai(n > 40, `LIG-01 les repères se montrent sur les deux pages (${n})`);
    await cliche('lignes');
    await coche('grille');
    egal($$('.portee', vue()).length, 0, 'LIG-01 éteint, plus de repères');
    await coche('grille');
    await sortie('docx');
    vrai(!champ('grille'), 'LIG-01 le réglage est propre au PDF');
    await sortie('pdf');
  });
  await partie('SER-01', async () => {
    await accueil();
    await sortie('epub');
    $('[data-rubrique=livre]', dlg()).click();
    await calme();
    const tomes = () => $('.tomes', dlg()), ligne = s => $(`[data-e="${s}"]`, vue())?.textContent;
    vrai(tomes().hidden, 'SER-01 sans série, ni tome ni interrupteur');
    champ('serie').focus();
    await remplir(champ('serie'), 'Les Gares');
    await calme();
    vrai(!tomes().hidden, 'SER-01 le tome paraît dès qu’une série est nommée');
    egal(document.activeElement, champ('serie'), 'SER-01 on tape sans perdre le champ');
    egal([ligne('pt-serie'), ligne('pt-tome')], ['Les Gares', 'Tome 1'], 'SER-01 la page de titre la montre');
    await remplir(champ('tome'), '2');
    champ('tome').dispatchEvent(new Event('change', { bubbles: true }));
    await calme();
    egal(ligne('pt-tome'), 'Tome 2', 'SER-01 le numéro suit');
    await cliche('serie');
    $('[data-e="pt-tome"]', vue()).click();
    await calme();
    egal(document.activeElement, champ('serie'), 'SER-01 cliquer la ligne dans le livre mène à son champ');
    await coche('seriePage');
    egal(ligne('pt-serie'), undefined, 'SER-01 éteint, la page de titre n’en dit rien');
    egal(champ('serie').value, 'Les Gares', 'SER-01 mais le livre la garde');
    await coche('seriePage');
    await remplir(champ('serie'), '');
    await calme();
    vrai(tomes().hidden && !ligne('pt-tome'), 'SER-01 effacée, tout s’en va');
    await remplir(champ('serie'), 'Les Gares');
    await calme();
    await sortie('pdf');
  });
  await partie('IMG-14', async () => {
    for (const s of ['docx', 'odt', 'html', 'md', 'txt']) {
      await accueil();
      await sortie(s);
      const l = alertes();
      vrai(
        !$(
          '.alertes',
          dlg()
        ).textContent.includes('undefined') && !$('.vue', dlg()).shadowRoot.textContent.includes('introuvable'),
        `IMG-14 ${s} s’affiche`
      );
      egal(l.includes('images_hors'), s === 'md' || s === 'txt', `IMG-14 ${s} : dit si les images restent dehors`);
      egal(
        !!$('[data-rubrique=image]', dlg()) || titre() === 'Image' || titre() === 'Images',
        s !== 'md' && s !== 'txt',
        `IMG-14 ${s} : réglages des images ${s === 'md' || s === 'txt' ? 'absents' : 'présents'}`
      );
    }
    $('[data-cle=fermer]', dlg()).click();
    await attendre(() => !dlg());
    const { serie, tome } = await attendre(() => S.P.manifeste.reglages.compilation?.livre);
    egal([serie, tome], ['Les Gares', 2], 'SER-01 la série est enregistrée avec le projet');
    await K.ouvrir(un);
    await attendre(() => $$('figure.image').length === 2);
    egal($$('figure.image').map(x => x.dataset.taille), [
      'page', 'moyenne'
    ], 'IMG-14 le texte ouvert montre les tailles choisies ici');
  });
  await fin();
})();
