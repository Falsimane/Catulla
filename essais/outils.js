// Outils communs aux essais dans la fenêtre. Placés en tête du script par lancer.sh.
window.outils = () => {
  const K = window.catulla,
    { A, S, invoke } = K,
    $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)], dors = ms => new Promise(r => setTimeout(r, ms));
  const bilan = { ok: 0, ko: 0 }, note = m => invoke('essai_note', { m });
  const vrai = (c, m, d = '') => {
    c ? bilan.ok++ : bilan.ko++;
    return note((c ? 'ok   ' : 'ÉCHEC ') + m + (c ? '' : ' → ' + (typeof d === 'string' ? d : JSON.stringify(d))));
  };
  const trie = v => Array.isArray(v)
    ? v.map(trie)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [
      k,
      trie(v[k])
    ])) : v,
    egal = (a, b, m) => vrai(
      JSON.stringify(trie(a)) === JSON.stringify(trie(b)),
      m,
      JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)
    );
  const attendre = async (f, ms = 4000) => {
    const t = Date.now();
    while (Date.now() - t < ms) { const v = await f(); if (v) return v; await dors(25); }
    return false;
  };
  const touche = async (t, m = 0) => {
    await invoke('essai_touche', { t, m });
    await dors(28);
  }, taper = async s => { for (const c of s) await touche(c, /[A-Z]/.test(c) ? 1 : 0); await dors(60); };
  const souris = (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
    ...o
  }));
  /** Vraie souris, vue par le moteur comme celle de l'utilisateur : appui, va, lache. */
  const pointeur = async (quoi, x, y, tenu = quoi === 'va') => {
    await invoke('essai_souris', { quoi, x, y, tenu });
    await dors(16);
  };
  const glisser = async (de, vers, fx, fy) => {
    const a = de.getBoundingClientRect(), b = vers.getBoundingClientRect();
    souris(de, 'pointerdown', a.left + 8, a.top + 8);
    souris(document.body, 'pointermove', a.left + 30, a.top + 30);
    const x = b.left + b.width * fx, y = b.top + b.height * fy;
    souris(document.body, 'pointermove', x, y);
    souris(document.body, 'pointerup', x, y);
    await dors(200);
  };
  const clic = async (el, o = {}) => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    souris(el, 'pointerdown', x, y, o);
    souris(document.body, 'pointerup', x, y, o);
    await dors(120);
  };
  const para = (t, style = 'corps') => ({
    type: 'paragraphe',
    attrs: { style },
    ...(t ? { content: [{ type: 'text', text: t }] } : {})
  }),
    hexa = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join(''),
    uuid = () => `${hexa(4)}-${hexa(2)}-4${hexa(2).slice(1)}-a${hexa(2).slice(1)}-${hexa(6)}`;
  /** Crée d'un coup une arborescence : [titre, champs, enfants]. Renvoie les identifiants dans l'ordre. */
  const planter = async (parent, l) => {
    const ids = [], nouveaux = [], n = x => x.map(([titre, champs = {}, enfants = []]) => {
      const id = uuid();
      ids.push(id);
      nouveaux.push({ id, champs: { titre, genre: enfants.length ? 'dossier' : 'texte', ...champs } });
      return { id, enfants: n(enfants) };
    });
    const a = n(l);
    await K.operer(() => ({
      nom: 'creer',
      arbre: A.inserer(S.arbre, { parent, rang: A.fils(S.arbre, parent).length }, a),
      nouveaux
    }));
    return ids;
  };
  const remplir = (x, v, type = 'input') => {
    x.value = v;
    x.dispatchEvent(new Event(type, { bubbles: true }));
  }, cliche = async nom => {
    await dors(250);
    await invoke('essai_cliche', { nom: window.__sortie + '/' + nom + '.png' });
    await dors(300);
  }, bouton = (texte, r = document) => $$('button', r).find(b => b.textContent.trim() === texte);
  const boite = () => attendre(() => $('dialog')), fort = async () => {
    $('dialog .fort').click();
    await dors(150);
  }, renoncer = async () => { $('dialog .bas .bord').click(); await dors(100); };
  const fin = async () => {
    await vrai(!K.imprevus.length, 'SUR aucune erreur imprévue pendant l’essai', K.imprevus);
    await note(`BILAN ${bilan.ok} réussis, ${bilan.ko} échoués`);
    await invoke('essai_fin', { code: bilan.ko ? 1 : 0 });
  }, partie = async (nom, f) => {
    try { await f(); } catch (e) {
      bilan.ko++;
      await note(`ÉCHEC exception (${nom}) ${e}\n${e.stack}`);
      $$('dialog').forEach(d => d.dispatchEvent(new Event('fermer')));
    }
  };
  const pret = async () => { await attendre(() => K.etat().P && K.actif().ed.ids.length); await dors(300); };
  /** À la compilation : la présentation qui sert, et une autre prise dans la galerie. On finit sur la liste des réglages. */
  const cote = q => $('dialog.compiler ' + q), presentee = () => cote('.presentee [data-format]')?.dataset.format,
    accueillir = async () => {
      for (let i = 0; i < 5 && cote('[data-cle=co_retour]'); i++) {
        cote('[data-cle=co_retour]').click();
        await dors(40);
      }
    }, presenter = async id => {
      await accueillir();
      cote('.presentee').click();
      await dors(60);
      cote(`.presentations [data-tuile="${id}"]`).click();
      await accueillir();
    };
  return {
    presentee,
    presenter,
    accueillir,
    bilan,
    K,
    A,
    S,
    invoke,
    $,
    $$,
    dors,
    note,
    vrai,
    egal,
    attendre,
    touche,
    taper,
    souris,
    glisser,
    pointeur,
    clic,
    para,
    uuid,
    planter,
    remplir,
    cliche,
    bouton,
    fort,
    renoncer,
    boite,
    fin,
    partie,
    pret,
    rac: () => K.etat().P.manifeste.racines,
    fiche: i => K.fiches.get(i),
    rang: i => A.place(S.arbre, i),
    fils: i => A.fils(S.arbre, i).map(n => n.id),
    texte: i => K.ed.texte(i),
    CT: 4,
    AL: 8,
    MA: 1
  };
};
