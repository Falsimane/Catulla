// Gestes au hasard dans l'écran de compilation. PARTIE=GRAINE:GESTES ; une graine rejoue la même suite.
(async () => {
  const { K, A, S, $, $$, dors, attendre, vrai, fin, partie, pret, invoke, note, cliche } = outils(),
    { planter, rac, para } = outils();
  await pret();
  const [graine, gestes] = (window.__partie || '1:160').split(':').map(Number);
  let g = graine * 7919 + 13;
  const hasard = n => { g = (g * 1103515245 + 12345) % 2147483648; return Math.floor(g / 2147483648 * n); },
    un = l => l[hasard(l.length)];
  await partie('gestes au hasard', async () => {
    await invoke('essai_dialogue', { reponse: window.__dossier + '/Le dernier feu.catulla' });
    await K.lancer('projet_exemple');
    await attendre(() => K.etat().P?.chemin.endsWith('Le dernier feu.catulla') && $('#arbre'), 9000);
    await dors(500);
    // Le hasard règle aussi des images : la carte de l'exemple, et deux autres dans un chapitre.
    const points = await new Promise(r => {
      const c = document.createElement('canvas');
      c.width = 300;
      c.height = 200;
      c.toBlob(r, 'image/png');
    }), { id: src, ext } = await invoke('deposer_image', new Uint8Array(await points.arrayBuffer())),
      image = (taille, t) => ({
        type: 'image', attrs: { src, ext, taille, desc: '', l: 300, h: 200 }, content: [{ type: 'text', text: t }]
      });
    await planter(rac().manuscrit, [
      ['Illustré', { contenu: [image('page', 'Une'), para('Un texte.'), image('petite', 'Deux'), para('Fin.')] }]
    ]);
    const dlg = () => $('dialog.compiler'), vue = () => $('.vue', dlg()),
      calme = () => attendre(() => dlg() && !vue().hasAttribute('aria-busy'), 15000),
      lus = async () => JSON.stringify(await Promise.all(A.aplatir(S.arbre).map(x => invoke('lire', {
        id: x.id
      }).then(d => d.contenu).catch(() => 0)))).replace(/"taille":"\w+"/g, ''),
      textes = await lus();
    // Une boîte de fichiers du bureau ne s'ouvre jamais ici : elle répond « annuler ».
    await invoke('essai_dialogue', { reponse: null });
    K.lancer('compiler');
    await attendre(dlg);
    await calme();
    const change = e => e.dispatchEvent(new Event('change', { bubbles: true })), suite = [];
    const valeurs = [
      '', '0', '-5', '3', '12', '400', '1e9', 'abc', '{n}', '{titre} — {n:ROMAIN}', '« é » & <b>',
      '\n', '\\', '#x$', '%'
    ];
    let lents = 0, arrets = 0;
    for (let k = 0; k < gestes; k++) {
      if (!dlg()) { K.lancer('compiler'); await attendre(dlg); await calme(); }
      // Une question par-dessus : la remplir, puis répondre au hasard.
      const boites = $$('dialog');
      if (boites.length > 1) {
        const b = boites.at(-1), i = b.querySelector('input');
        if (i) { i.value = 'Essai ' + hasard(5); i.dispatchEvent(new Event('input', { bubbles: true })); }
        un([...b.querySelectorAll('button')]).click();
        await dors(40);
        continue;
      }
      if ($('.menu')) {
        const l = $$('.menu button:not(:disabled)');
        (hasard(3) ? un(l) : l[0])?.click();
        await dors(40);
        document.querySelector('.menu')?.fin?.();
        continue;
      }
      const r = hasard(20), d = dlg();
      if (r < 2) {
        const x = un([...$$('[data-sortie] input', d)]);
        suite.push('sortie ' + x.closest('[data-sortie]').dataset.sortie);
        x.click();
      } else if (r < 5) {
        // Dans le livre lui-même.
        const l = [...vue().shadowRoot.querySelectorAll('article:not([hidden]) [data-e], canvas, pre')],
          e = l.length && un(l);
        if (e) {
          const b = e.getBoundingClientRect(),
            x = b.left + b.width * hasard(100) / 100, y = b.top + b.height * hasard(100) / 100;
          suite.push('page ' + (e.dataset.e || e.tagName));
          (vue().shadowRoot.elementFromPoint(x, y) ?? e).dispatchEvent(
            new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, clientX: x, clientY: y })
          );
        }
      } else if (r < 7) {
        const e = un([
          ...$$('.docu button, .docu input, [data-cle=co_avance], [data-cle=co_recule]', d)
        ].filter(x => !x.disabled));
        suite.push('gauche ' + (e.dataset.cle || e.closest('.docu')?.textContent.slice(0, 20)));
        e.click();
      } else if (r < 8) {
        suite.push('annuler');
        document.activeElement?.blur?.();
        $('form', d).dispatchEvent(
          new KeyboardEvent('keydown', { key: hasard(3) ? 'z' : 'y', ctrlKey: true, bubbles: true, cancelable: true })
        );
      } else {
        const l = [
          ...$$('.reglage button, .reglage input, .reglage select, .reglage textarea, .docu select', d)
        ].filter(x =>
          !x.disabled && x.checkVisibility()), e = l.length && un(l);
        if (!e) continue;
        suite.push((e.name
          || e.dataset.cle
          || e.dataset.tuile
          || e.dataset.rubrique
          || e.dataset.sorte
          || e.textContent).slice(
            0,
            30
          ));
        if (e.tagName === 'SELECT') {
          const o = [...e.options].filter(x => x.value !== '+');
          if (o.length) { e.value = un(o).value; suite.push('= ' + e.value); change(e); }
        } else if (e.matches('input:not([type=checkbox],[type=radio],[type=color]), textarea')) {
          e.value = un(valeurs);
          suite.push('= ' + e.value);
          e.dispatchEvent(new Event('input', { bubbles: true }));
          change(e);
        } else e.click();
      }
      await dors(hasard(4) ? 15 : 260);
      if (k % 12 === 11 && dlg()) {
        const t = performance.now(), ok = await calme();
        if (!ok) { arrets++; await note('geste bloqué : ' + suite.slice(-12).join(' | ')); }
        if (performance.now() - t > 3000) lents++;
        const x = dlg() && vue().shadowRoot.textContent;
        if (dlg() && /Erreur|erreur interne|composition/i.test($(
          'p',
          vue().shadowRoot
        )?.textContent ?? '') && x.length < 400) {
          arrets++;
          await note('aperçu refusé : ' + x + ' après ' + suite.slice(-14).join(' | '));
        }
      }
    }
    for (const b of $$('dialog').slice(1)) b.dispatchEvent(new Event('fermer'));
    await dors(100);
    if (!dlg()) { K.lancer('compiler'); await attendre(dlg); }
    await calme();
    await cliche('singe-' + graine);
    vrai(!arrets && !lents, `CMP-05 graine ${graine} : ${gestes} gestes au hasard, l’aperçu suit toujours`, [
      arrets, lents
    ]);
    // Tout doit encore se compiler, avec les réglages où le hasard l'a laissé.
    const c = structuredClone(S.P.manifeste.reglages.compilation ?? {}), formats = (await invoke('formats')).formats,
      vus = [...Object.values(c.retouches ?? {}), ...formats], rates = [];
    for (const [i, f] of vus.slice(0, 8).entries())
      for (const s of ['epub', 'pdf', 'docx', 'odt', 'html', 'md', 'txt']) {
        await invoke('compiler', {
          demande: { sortie: s, livre: { titre: 'Hasard', serie: 'Au <hasard>', tome: i } },
          format: f,
          chemin: `${window.__sortie}/hasard-${i}.${s}`
        }).catch(e => rates.push([f.nom, s, e.code ?? e, e.detail]));
      }
    vrai(
      !rates.length,
      `CMP-02 graine ${graine} : sept fichiers par présentation, quels que soient les réglages`,
      rates.slice(0, 4)
    );
    $('[data-cle=fermer]', dlg())?.click();
    await attendre(() => !dlg(), 4000);
    await K.enregistrer();
    vrai(
      await lus() === textes,
      `CMP-02 graine ${graine} : les textes n’ont pas bougé`
    );
  });
  await fin();
})();
