(async () => {
  const K = window.catulla, d = ms => new Promise(r => setTimeout(r, ms));
  while (!K.etat().P) await d(20);
  const n = () => document.documentElement.dataset.theme;
  const t = Date.now();
  let v = '';
  while (Date.now() - t < Number(window.__partie || 1500)) {
    if (n() !== v) { v = n(); await K.invoke('essai_note', { m: 'thème ' + v + ' à ' + (Date.now() - t) + ' ms' }); }
    await d(50);
  }
  await K.invoke('essai_fin', { code: 0 });
})();
