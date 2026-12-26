// Longue séance sur le projet témoin : ouvrir, taper, changer de vue, sans arrêt. Lancé par essais/endurance.sh, qui relève la mémoire.
(async () => {
  const { K, A, S, rac, dors, touche, fin, pret, vrai, note } = outils();
  await pret();
  const l = A.descendants(A.trouver(S.arbre, rac().manuscrit)).filter(i => K.fiches.get(i).mots > 300),
    bout = Date.now() + Number(window.__partie || 60) * 1000, temps = [];
  let n = 0;
  await note('TOUR 0');
  while (Date.now() < bout) {
    await K.ouvrir(l[(n * 37) % l.length]);
    K.actif().focus();
    for (const c of 'mot ') {
      const t = performance.now();
      await K.invoke('essai_touche', { t: c, m: 0 });
      await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
      temps.push(performance.now() - t);
    }
    if (n % 25 === 24) {
      K.lancer(['v_liege', 'v_plan', 'diviser_cote', 'un_volet'][(n / 25 | 0) % 4]);
      await dors(150);
      if (K.actif().vue !== 'texte') await K.actif().regarder('texte');
    }
    if (n % 60 === 59) await K.ouvrir(A.fils(S.arbre, rac().manuscrit)[n % A.fils(S.arbre, rac().manuscrit).length]);
    if (++n % 100 === 0) await note(`TOUR ${n}`);
  }
  const m = a => a.sort((x, y) => x - y)[a.length / 2 | 0], k = temps.length / 5 | 0,
    [d, f] = [m(temps.slice(0, k)), m(temps.slice(-k))];
  await note(
    `     ${n} documents ouverts, ${temps.length} frappes, médiane ${d.toFixed(
      1
    )} ms au début, ${f.toFixed(1)} ms à la fin`
  );
  vrai(f < d * 1.3 + 2, 'SUR-14 la frappe ne ralentit pas au fil de la séance', [d, f]);
  vrai(await K.enregistrer(), 'SUR-14 tout est enregistré');
  void touche;
  await fin();
})();
