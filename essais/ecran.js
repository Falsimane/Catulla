// Ce que l'écran montre vraiment, photographié par `essais/ecran.sh` : une page déjà dessinée, retirée puis remontrée, ne revient pas blanche.
(async () => {
  const { K, S, $, planter, rac, para, dors, fin, pret, partie, vrai, note, attendre, fils, invoke } = outils();
  await pret();
  await note('agrandir');
  vrai(await attendre(() => innerWidth > 1800), 'fenêtre agrandie', innerWidth);
  await dors(400);
  let n = 0;
  /** Points foncés que l'écran montre à la place de cet élément. */
  const encre = async quoi => {
    await dors(350);
    const nom = `e-${++n}`,
      r = quoi().getBoundingClientRect(), haut = Math.max(0, r.top), bas = Math.min(innerHeight, r.bottom);
    await note(`photo ${nom} ${[r.left, haut, r.width, bas - haut].map(x => Math.round(x)).join(' ')}`);
    let x = '';
    for (let i = 0; i < 100 && !x; i++) {
      await dors(50);
      x = await invoke('essai_lire', { chemin: `${window.__sortie}/${nom}.txt` }).catch(() => '');
    }
    return Number(x || -1);
  };
  await partie('aperçu de la compilation', async () => {
    await K.modifier(fils(rac().manuscrit), () => ({ inclureCompilation: false }));
    S.P.manifeste = await invoke('regler', { reglages: { titre: 'Le Port', auteur: 'Ada Exemple' } });
    const phrase = 'Marthe attendait le bateau depuis l’aube, au bout de la jetée. ';
    await planter(rac().manuscrit, [1, 2, 3, 4].map(i => [
      `Chapitre ${i}`, {}, [[`Scène ${i}`, { contenu: Array.from({ length: 5 }, () => para(phrase.repeat(6))) }]]
    ]));
    K.lancer('compiler');
    const dlg = () => $('dialog.compiler'), vue = () => $('.vue', dlg()).shadowRoot,
      toiles = () => [...vue().querySelectorAll('canvas')], calme = async () => {
        await dors(250);
        return attendre(() => dlg() && !$('.vue', dlg()).hasAttribute('aria-busy') && toiles().length === 2
          // Le compte des pages du livre entier arrive après elles, et les repose.
          && / sur \d+$/.test($('.ou', dlg()).textContent), 12000);
      };
    await attendre(dlg);
    for (const s of ['pdf', 'docx', 'odt']) {
      $(`[data-sortie=${s}] input`, dlg()).click();
      await calme();
      const montre = async () => [await encre(() => toiles()[0]), await encre(() => toiles()[1])],
        va = async sens => { $(`[data-cle=co_${sens}]`, dlg()).click(); await calme(); return montre(); },
        a = await montre(), b = await va('avance');
      vrai([...a, ...b].every(x => x > 60), `CMP-05 ${s} : les pages se voient à l’écran`, [a, b]);
      const c = [await va('recule'), await va('avance'), await va('recule')];
      vrai(String(c) === String([a, b, a]), `CMP-05 ${s} : une page revue est la même, à l’écran aussi`, [a, b, ...c]);
    }
    $('[data-cle=fermer]', dlg()).click();
    await attendre(() => !dlg());
  });
  await partie('liste et image', async () => {
    const doc = fils(rac().manuscrit)[0];
    await K.ouvrir(doc);
    await K.volets[0].regarder('plan');
    await dors(300);
    const zone = () => $('.rang textarea');
    zone().focus();
    // Le mot « Synopsis » en gris, et rien d'autre : une barre de défilement y serait une longue traînée claire.
    vrai(zone().offsetWidth === zone().clientWidth && zone().offsetHeight === zone().clientHeight
      && zone().scrollWidth <= zone().clientWidth, 'VUE-10 pas de barre dans le synopsis');
    await encre(() => $('.volet'));
    await K.volets[0].regarder('texte');
  });
  await partie('PDF de la Recherche', async () => {
    const [pdf] = await K.importer([`${window.__racine}/essais/corpus/deux-cents.pdf`], rac().recherche);
    await K.ouvrir(pdf);
    const page = () => attendre(() => $('.page[data-peint] canvas'), 8000);
    vrai(await page(), 'IMP-05 PDF affiché');
    const avant = await encre(() => $('.media'));
    await K.ouvrir(fils(rac().manuscrit)[0]);
    await dors(500);
    await K.ouvrir(pdf);
    await page();
    const apres = await encre(() => $('.media'));
    vrai(avant > 60 && apres === avant, 'IMP-05 un PDF que l’on retrouve se voit à l’écran', [avant, apres]);
  });
  await fin();
})();
