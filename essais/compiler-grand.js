// Compilation du projet témoin de 300 000 mots par l'écran : délai de l'aperçu, de chaque sortie, et frappe pendant le rendu.
(async () => {
  const { K, S, dors, touche, taper, fin, partie, pret, invoke, remplir, vrai, attendre, bouton, note, rac, fils, cliche, $, $$ } = outils();
  await pret();
  const D = window.__dossier,
    dlg = () => $('dialog.compiler'), vue = () => $('.vue', dlg()).shadowRoot, ms = async f => {
      const t = performance.now();
      await f();
      return Math.round(performance.now() - t);
    }, p95 = l => l.sort((a, b) => a - b)[Math.floor(l.length * .95)];
  const calme = () => attendre(
    () => dlg() && !$('.vue', dlg()).hasAttribute('aria-busy') && vue().childElementCount > 1,
    20000
  ),
    change = async f => ms(async () => {
      f();
      await attendre(() => $('.vue', dlg()).hasAttribute('aria-busy'), 3000);
      await calme();
    });
  await partie('écran', async () => {
    await note(`M premier aperçu (DOCX) ${await ms(async () => {
      K.lancer('compiler');
      await attendre(dlg);
      await dors(20);
      await calme();
    })} ms`);
    for (const s of ['epub', 'pdf', 'txt', 'md', 'docx'])
      await note(`M aperçu ${s} ${await change(() => $(
        `[data-sortie=${s}] input`,
        dlg()
      ).click())} ms (dont 220 d’attente voulue)`);
    await note(`M lignes ${$$('.docu', dlg()).length} ; ${$('.etat', dlg()).textContent}`);
    await note(`M case décochée ${await change(() => $$('.docu input', dlg())[3].click())} ms`);
    await change(() => $$('.docu input', dlg())[3].click());
    const aller = async (s, r) => {
      await change(() => $(`[data-sortie=${s}] input`, dlg()).click());
      $(`[data-rubrique=${r}]`, dlg()).click();
      await dors(300);
    }, revenir = () => $('[data-cle=co_retour]', dlg()).click();
    await aller('epub', 'ouvertures');
    await note(`M ouverture changée (EPUB) ${await change(() => $('[data-tuile=ornement]', dlg()).click())} ms`);
    revenir();
    await aller('pdf', 'page');
    const pages = () => parseInt($('.nbpages b', dlg()).textContent.replace(/[^0-9]/g, ''), 10);
    await note(`M nombre de pages ${await ms(() => attendre(() => pages() > 100, 40000))} ms : ${pages()}`);
    await note(`M marge changée (PDF) ${await change(() => remplir($('[name=haut]', dlg()), '30', 'change'))} ms`);
    revenir();
    await dors(200);
    const d = $$('.docu button', dlg());
    await note(`M aller au dernier texte (PDF) ${await change(() => d.at(-1).click())} ms`);
    $('[data-cle=fo_revenir]', dlg())?.click();
    await calme();
    await cliche('grand');
    for (const s of ['epub', 'docx', 'pdf', 'md', 'txt']) {
      if (!dlg()) { K.lancer('compiler'); await attendre(dlg); }
      await calme();
      if (!$(`[data-sortie=${s}] input`, dlg()).checked)
        await change(() => $(`[data-sortie=${s}] input`, dlg()).click());
      await invoke('essai_dialogue', { reponse: `${D}/grand.${s}` });
      const t = await ms(async () => { $('.fort', dlg()).click(); await attendre(() => !dlg(), 40000); });
      await note(`M compilation ${s} ${t} ms`);
      vrai(t < 10000, `CMP-04 ${s} en moins de 10 s`, t);
    }
  });
  await partie('frappe pendant la compilation', async () => {
    const id = fils(fils(rac().manuscrit)[0])[0];
    await K.ouvrir([id]);
    await dors(800);
    const f = (await invoke('formats')).formats[0], ed = K.ed;
    ed.vue.focus();
    let fait;
    ed.frappe = () => fait?.();
    const s = 'la pluie tombait sur le port. ', image = () => new Promise(r => requestAnimationFrame(() => {
      const c = new MessageChannel();
      c.port1.onmessage = r;
      c.port2.postMessage(0);
    }));
    const frapper = async encore => {
      const l = [];
      for (let i = 0; encore(i); i++) {
        const p = new Promise(r => { fait = r; }),
          t = await Promise.race([
            Promise.all([
              invoke('essai_touche', { t: s[i % s.length], m: 0 }),
              p.then(image).then(() => performance.timeOrigin + performance.now())
            ]),
            dors(3000)
          ]);
        l.push(t ? t[1] - t[0] : 3000);
        await dors(35);
      }
      return l;
    };
    const seul = await frapper(i => i < 80);
    await note(`M frappe seule : p95 ${Math.round(p95(seul))} ms`);
    let fini = false;
    const rendu = (async () => {
      for (let i = 0; i < 2; i++)
        await invoke('compiler', {
          demande: { sortie: 'pdf', livre: { titre: `Tour ${i}` } },
          format: f,
          chemin: `${D}/fond.pdf`
        });
      fini = true;
    })();
    const l = await frapper(() => !fini);
    await rendu;
    await note(
      `M frappe pendant un rendu PDF : ${l.length} touches, p95 ${Math.round(
        p95(l)
      )} ms, pire ${Math.round(Math.max(...l))} ms`
    );
    vrai(l.length > 20 && await K.enregistrer(), 'frappe et enregistrement pendant le rendu');
  });
  void S; void taper; void remplir; void bouton; await fin();
})();
