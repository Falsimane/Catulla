(async () => {
  const K = window.catulla, d = ms => new Promise(r => setTimeout(r, ms));
  while (!K.ed.ids.length) await d(4);
  await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  const ms = Date.now() - window.__t0;
  await K.invoke('essai_note', { m: `ouverture ${ms} ms, index reconstruit ${K.etat().P.rapport.indexReconstruit}` });
  await K.invoke('essai_fin', { code: 0 });
})();
