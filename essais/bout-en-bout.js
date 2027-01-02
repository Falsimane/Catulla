// Essais dans la fenêtre réelle, avec de vraies touches GTK. Lancés par essais/lancer.sh.
(async () => {
  const K = window.catulla,
    { A, invoke, ed } = K,
    $ = s => document.querySelector(s), dors = ms => new Promise(r => setTimeout(r, ms)), S = 1, CT = 4, AL = 8;
  let ok = 0, ko = 0; const note = m => invoke('essai_note', { m });
  const vrai = (c, m, d = '') => {
    c ? ok++ : ko++;
    return note((c ? 'ok   ' : 'ÉCHEC ') + m + (c ? '' : ' → ' + (typeof d === 'string' ? d : JSON.stringify(d))));
  };
  const trie = v => Array.isArray(v)
    ? v.map(trie)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [
      k,
      trie(v[k])
    ])) : v;
  const egal = (a, b, m) => vrai(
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
  }, taper = async s => { for (const c of s) await touche(c, /[A-Z]/.test(c) ? S : 0); await dors(60); };
  const E = () => K.etat(),
    rac = () => E().P.manifeste.racines,
    texte = () => ed.texte(E().courant), rang = i => A.place(E().arbre, i), titre = i => K.fiches.get(i).titre;
  const lig = i => $(`#arbre [data-id="${i}"]`),
    souris = (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      clientX: x,
      clientY: y,
      button: 0,
      ...o
    }));
  const glisser = async (de, vers, f) => {
    const a = lig(de).getBoundingClientRect(), b = lig(vers).getBoundingClientRect();
    souris(lig(de).querySelector('.t'), 'pointerdown', a.left + 60, a.top + 12);
    souris(document.body, 'pointermove', a.left + 60, a.top + 30);
    const x = b.left + 60, y = b.top + b.height * f;
    souris(document.body, 'pointermove', x, y);
    souris(document.body, 'pointerup', x, y);
    await dors(150);
  };
  const creer = async (nom, dossier) => {
    K.lancer(dossier ? 'nouveau_dossier' : 'nouveau_texte');
    await attendre(() => $('#arbre input'));
    await taper(nom);
    await touche('Return');
    await dors(80);
    return E().courant;
  };
  const partie = window.__partie ?? 'tout', D = invoke;
  try {
    await attendre(() => ed.ids.length); await dors(300);
    // — Classeur —
    egal(E().arbre.map(n => titre(n.id)), ['Manuscrit', 'Recherche', 'Modèles', 'Corbeille'], 'CLA-02 quatre racines');
    K.choisir(rac().manuscrit);
    const c1 = await creer('Chapitre un', true);
    vrai(titre(c1) === 'Chapitre un', 'CLA-03/04 dossier créé et nommé au clavier', titre(c1));
    const a = await creer('Alpha'), b = await creer('Beta');
    egal(rang(b), { parent: c1, rang: 1 }, 'CLA-03 placé après la sélection');
    K.choisir(rac().manuscrit);
    const c2 = await creer('Chapitre deux', true);
    const g = await creer('Gamma');
    await glisser(a, g, .9);
    egal([rang(a).parent, rang(a).rang], [c2, 1], 'CLA-05 glisser après un élément');
    $('#arbre').focus();
    await touche('z', CT);
    await dors(150);
    egal(rang(a), { parent: c1, rang: 0 }, 'CLA-05 déplacement annulé');
    await touche('y', CT);
    await dors(150);
    egal(rang(a).parent, c2, 'CLA-05 rétabli');
    await touche('z', CT);
    await dors(150);
    K.choisir(a);
    K.choisir(g, 'bascule');
    await glisser(g, rac().recherche, .5);
    egal([
      rang(a).parent,
      rang(g).parent
    ], [rac().recherche, rac().recherche], 'CLA-06 sélection disjointe déplacée en bloc');
    $('#arbre').focus();
    await touche('z', CT);
    await dors(150);
    K.choisir(b);
    $('#arbre').focus();
    await touche('Up', CT);
    await dors(150);
    egal(rang(b).rang, 0, 'CLA-05 déplacement au clavier');
    await touche('z', CT);
    await dors(150);
    K.choisir(rac().manuscrit);
    await glisser(rac().manuscrit, rac().recherche, .5);
    egal(E().arbre[0].id, rac().manuscrit, 'CLA-02 racine non déplaçable');
    K.choisir(b);
    $('#arbre').focus();
    await touche('Delete');
    await dors(150);
    egal(rang(b).parent, rac().corbeille, 'CLA-19 mis à la corbeille');
    K.choisir(b);
    K.lancer('restaurer');
    await dors(200);
    egal(rang(b), { parent: c1, rang: 1 }, 'CLA-19 restauré à sa place');
    K.choisir(c1);
    K.lancer('replier');
    vrai(!lig(a), 'CLA-07 replié');
    K.lancer('deplier');
    vrai(!!lig(a), 'CLA-07 déplié');
    // — Frappe et typographie —
    await K.ouvrir(a);
    ed.vue.focus();
    await taper('- Quoi? dit-elle.');
    egal(texte(), '—\u00a0Quoi\u202f? dit-elle.', 'TYP-01/04 dialogue et espace fine à la frappe');
    await touche('Return');
    await taper('"Oui"');
    egal(texte().split('\n')[1], '«\u00a0Oui\u00a0»', 'TYP-03 guillemets');
    await touche('Return');
    await taper('Non!');
    await touche('z', CT);
    egal(texte().split('\n')[2], 'Non!', 'TYP-06 premier Ctrl+Z retire la correction');
    await touche('z', CT);
    vrai(!texte().split('\n')[2]?.includes('!'), 'TYP-06 second Ctrl+Z retire la frappe', texte());
    await touche('a', CT);
    await touche('BackSpace');
    egal([texte(), ed.ids, K.fiches.has(a)], ['', [a], true], 'Tout effacer garde le document (défaut du prototype)');
    await taper('Le vieux marin');
    vrai(await K.enregistrer() && !E().echec, 'Enregistrement après tout effacer', E().echec);
    await touche('Return');
    K.lancer('code');
    await dors(60);
    await taper('a ? b');
    egal(texte().split('\n')[1], 'a ? b', 'TYP-07 code intact');
    await touche('Return');
    K.lancer('corps');
    await dors(60);
    ed.langue('en');
    await taper(' Really?');
    vrai(texte().endsWith(' Really?'), 'TYP-07 langue étrangère intacte', texte());
    ed.langue(null);
    // — Styles, marques —
    await K.ouvrir(b);
    ed.vue.focus();
    await touche('i', CT);
    await taper('ital');
    await touche('i', CT);
    await taper('ique');
    K.lancer('citation');
    await dors(50);
    await K.enregistrer();
    const brut = await invoke('lire', { id: b });
    egal(brut, [
      {
        type: 'paragraphe',
        attrs: { style: 'citation' },
        content: [{ type: 'text', marks: [{ type: 'italique' }], text: 'ital' }, { type: 'text', text: 'ique' }]
      }
    ], 'EDT-02/03/04 styles sémantiques sur le disque');
    vrai(!/font|size|color/i.test(JSON.stringify(brut)), 'EDT-03 aucune mise en forme en dur');
    const dt = new DataTransfer();
    dt.setData(
      'text/html',
      '<h2 style="color:red">T</h2><p style="font-family:Arial;font-size:30px"><b>gras</b> <span style="color:blue">bleu</span></p>'
    );
    ed.vue.pasteHTML(dt.getData('text/html'));
    await K.enregistrer();
    vrai(
      !/Arial|red|blue|30px/.test(JSON.stringify(ed.contenu(b))) && /gras/.test(JSON.stringify(ed.contenu(b))),
      'Collage : polices et couleurs ignorées',
      ed.contenu(b)
    );
    // — Annulation par document —
    await K.ouvrir(a);
    const ta = texte();
    await K.ouvrir(b);
    const tb = texte();
    ed.vue.focus();
    await touche('z', CT);
    vrai(texte() !== tb, 'EDT-01 annulation dans B');
    await K.ouvrir(a);
    egal(texte(), ta, 'EDT-01 A inchangé');
    ed.vue.focus();
    await touche('z', CT);
    vrai(texte() !== ta, 'EDT-01 historique de A gardé après changement');
    await touche('y', CT);
    // — Compteur —
    await K.ouvrir(g);
    ed.vue.focus();
    await taper("L'arbre est la. Oui?");
    await dors(120);
    vrai($('#compte').textContent.startsWith('4 mots'), 'EDT-22 compteur pendant la frappe', $('#compte').textContent);
    await touche('a', CT);
    await dors(80);
    vrai($('#compte').textContent.startsWith('Sélection'), 'EDT-22 compteur de sélection', $('#compte').textContent);
    await touche('End', CT);
    // — Correcteur —
    await taper(' pierrres mot ');
    vrai(await attendre(() => [
      ...document.querySelectorAll('.faute')
    ].some(x => x.textContent === 'pierrres')), 'EDT-13 faute soulignée', $('.ProseMirror').innerHTML.slice(0, 300));
    vrai((await invoke('suggerer', { mot: 'pierrres' })).includes('pierres'), 'EDT-13 suggestion');
    const f = [...document.querySelectorAll('.faute')].find(x => x.textContent === 'pierrres'),
      rf = f.getBoundingClientRect();
    f.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: rf.left + 10,
      clientY: rf.top + 5
    }));
    await attendre(() => $('.menu'));
    await invoke('essai_cliche', { nom: window.__sortie + '/menu.png' });
    [...document.querySelectorAll('.menu button')].find(x => x.textContent.includes('dictionnaire')).click();
    vrai(await attendre(() => ![
      ...document.querySelectorAll('.faute')
    ].some(x => x.textContent === 'pierrres')), 'EDT-13 mot ajouté au dictionnaire du projet');
    // — Instantanés —
    await K.prendre('Avant coupe');
    ed.vue.focus();
    await touche('a', CT);
    await touche('BackSpace');
    await taper('Coupe.');
    K.lancer('instantanes');
    await attendre(() => $('.inst'));
    $('.inst').click();
    await dors(150);
    [...document.querySelectorAll('#cote button')].find(x => x.textContent === 'Rétablir').click();
    await attendre(() => $('dialog'));
    $('dialog .fort').click();
    vrai(await attendre(() => texte().includes('pierrres')), 'SNP-03 instantané restauré', texte());
    vrai(await attendre(() => document.querySelectorAll('.inst').length === 2), 'SNP-03 état remplacé gardé');
    ed.vue.focus();
    await touche('z', CT);
    egal(texte(), 'Coupe.', 'SNP-03 restauration annulable');
    await touche('y', CT);
    await invoke('essai_cliche', { nom: window.__sortie + '/instantanes.png' });
    K.lancer('instantanes');
    // — Recherche —
    await K.enregistrer();
    K.qProjet.value = 'vieux';
    const n = await K.chercher();
    egal(n, 1, 'REC-01 recherche dans le projet');
    if (n !== 1)
      await note('texte de A : ' + ed.texte(a) + ' / disque : ' + JSON.stringify(await invoke('lire', { id: a })));
    $('.res').click();
    await dors(300);
    egal(E().courant, a, 'REC-01 résultat ouvert');
    vrai(!!$('.trouvaille.courante'), 'REC-01 terme surligné');
    K.qProjet.value = '';
    await K.chercher();
    K.q1.value = 'marin';
    K.q2.value = 'pêcheur';
    K.q1.dispatchEvent(new Event('input'));
    [...document.querySelectorAll('#trouver button')].find(x => x.textContent === 'Tous').click();
    await dors(80);
    vrai(texte().includes('vieux pêcheur'), 'REC-03 remplacement', texte());
    ed.vue.focus();
    await touche('z', CT);
    vrai(texte().includes('vieux marin'), 'REC-03 remplacement annulé', texte());
    await touche('Escape');
    ed.vue.focus();
    await touche('End', CT);
    await touche('Return');
    await taper('Marin marine marin éléphant');
    const trouve = async (q, casse, mot) => {
      K.q1.value = q;
      const [c, m] = document.querySelectorAll('#trouver input[type=checkbox]');
      K.lancer('trouver');
      await dors(40);
      K.q1.value = q;
      c.checked = casse;
      m.checked = mot;
      K.q1.dispatchEvent(new Event('input'));
      await dors(40);
      return $('#trouver small').textContent;
    };
    egal([
      await trouve('marin', false, false),
      await trouve('marin', true, false),
      await trouve('marin', true, true)
    ], ['1 sur 4', '1 sur 3', '1 sur 2'], 'REC-03 casse et mot entier');
    await trouve('', false, false);
    await K.enregistrer();
    egal([
      (await invoke('chercher', { q: 'elephant', options: { accents: false } })).length,
      (await invoke('chercher', { q: 'elephant', options: { accents: true } })).length,
      (await invoke('chercher', { q: 'éléphant', options: { accents: true } })).length
    ], [1, 0, 1], 'REC-01 accents au choix');
    K.choisir(rac().recherche);
    K.lancer('renommer');
    await dors(60);
    const ri = $('#arbre input');
    ri.value = 'Documentation';
    await touche('Return');
    await dors(120);
    egal(titre(rac().recherche), 'Documentation', 'CLA-02 racine renommée');
    {
      const c = E().P.chemin + '-copie.catulla';
      await invoke('enregistrer_sous', { chemin: c });
      vrai(await invoke('existe', { chemin: c }), 'PRJ-12 enregistrer sous');
      let refus = '';
      try { await invoke('enregistrer_sous', { chemin: c }); } catch (e) { refus = e.code; }
      egal(refus, 'existe_deja', 'PRJ-12 aucun écrasement');
    }
    // — Affichage —
    K.lancer('invisibles');
    await K.ouvrir(g);
    await dors(80);
    vrai(!!$('.invisible[data-s="⌄"]') && !!$('.finpar'), 'EDT-18 caractères invisibles');
    K.lancer('invisibles');
    await dors(50);
    vrai(!$('.invisible'), 'EDT-18 désactivés');
    const px = () => parseFloat(getComputedStyle($('.ProseMirror')).fontSize), p0 = px();
    K.lancer('zoom_plus');
    vrai(px() > p0, 'EDT-12 zoom');
    K.lancer('zoom_normal');
    K.lancer('focus');
    await dors(400);
    vrai(
      $('#classeur').offsetParent === null && innerWidth >= screen.width - 2,
      'FOC-01 plein écran',
      innerWidth + '/' + screen.width
    );
    const cur = ed.vue.state.selection.head;
    K.lancer('focus');
    await dors(300);
    egal(ed.vue.state.selection.head, cur, 'FOC-01 curseur conservé');
    K.lancer('machine');
    await K.ouvrir(b);
    ed.vue.focus();
    await touche('End', CT);
    for (let i = 0; i < 22; i++) await touche('Return');
    const y = () => ed.vue.coordsAtPos(ed.vue.state.selection.head).top;
    const y1 = y();
    await touche('Return');
    await touche('Return');
    vrai(Math.abs(y() - y1) < 3, 'FOC-04 ligne active stable', y1 + ' → ' + y());
    K.lancer('machine');
    K.lancer('preferences');
    await attendre(() => $('dialog'));
    $('dialog [data-theme=sombre]').click();
    vrai(
      document.documentElement.dataset.theme === 'sombre'
      && $('dialog [data-theme=sombre]').getAttribute('aria-pressed') === 'true',
      'PRF-03 thème sombre'
    );
    egal(
      [...document.querySelectorAll('dialog button[data-theme]')].map(x => x.textContent),
      ['Comme le bureau', 'Clair', 'Sépia', 'Anthracite', 'Sombre'],
      'PRF-03 les thèmes proposés'
    );
    // La couleur que la fenêtre montre vraiment, pas seulement le nom du thème.
    const vues = {};
    for (const x of ['clair', 'sepia', 'anthracite', 'sombre']) {
      $(`dialog [data-theme=${x}]`).click();
      await dors(120);
      vues[x] = [
        getComputedStyle(document.body).color,
        getComputedStyle(document.querySelector('.volet')).backgroundColor,
        getComputedStyle(document.documentElement).colorScheme
      ];
      await invoke('essai_cliche', { nom: `${window.__sortie}/theme-${x}.png` });
    }
    egal([vues.sepia, vues.anthracite], [
      ['rgb(59, 48, 37)', 'rgb(246, 238, 221)', 'light'], ['rgb(220, 211, 197)', 'rgb(42, 39, 37)', 'dark']
    ], 'PRF-03 Sépia et Anthracite à l’écran');
    vrai(new Set(Object.values(vues).map(String)).size === 4, 'PRF-03 quatre thèmes différents', JSON.stringify(vues));
    for (const [l, h] of [[760, 480], [640, 420]]) {
      await invoke('essai_taille', { l, h });
      await dors(400);
      const d = $('dialog').getBoundingClientRect(), mot = document.createRange();
      // Le mot « Thème », pas sa boîte : les boutons l'ont recouvert.
      mot.selectNodeContents($('dialog .segments').previousElementSibling);
      const hors = [...document.querySelectorAll('dialog button[data-theme]')].map(x => [x, x.getBoundingClientRect()])
        .filter(([, r]) => r.left < mot.getBoundingClientRect().right
          || r.right > d.right
          || r.width < 30).map(([x]) => x.textContent);
      await invoke('essai_cliche', { nom: `${window.__sortie}/theme-${l}.png` });
      vrai(!hors.length, `PRF-03 thèmes à portée, ${l} × ${h}`, String(hors));
    }
    await invoke('essai_taille', { l: 1280, h: 860 });
    await dors(300);
    const ta2 = $('dialog input[name=taille]');
    ta2.value = '22';
    ta2.dispatchEvent(new Event('change'));
    vrai(px() === 22, 'PRF-02 taille', String(px()));
    await dors(500);
    await invoke('essai_cliche', { nom: window.__sortie + '/preferences.png' });
    await dors(250);
    [...document.querySelectorAll('dialog button')].find(x => x.textContent === 'Valeurs par défaut').click();
    await dors(200);
    vrai(px() === 18 && E().P != null, 'PRF-01 valeurs par défaut');
    await K.ouvrir(b);
    ed.vue.focus();
    await touche('End', CT);
    await touche('Return');
    await taper('fin');
    const plein = ed.texte(b);
    await touche('a', CT);
    await touche('Escape');
    await touche('Escape');
    egal(ed.texte(b), plein, 'EDT-02 Échap sur plusieurs paragraphes ne touche pas au texte');
    K.lancer('preferences');
    await attendre(() => $('dialog'));
    await touche('Escape');
    await dors(100);
    egal(ed.texte(b), plein, 'EDT-02 ni en refermant une boîte');
    await touche('End', CT);
    // — Pied, retrait de style, presse-papiers, menu au clavier —
    await K.ouvrir(b);
    await dors(60);
    vrai($('#objectif').hidden, 'EDT-23 pied sans objectif tant qu’il n’y en a pas');
    K.lancer('i_fiche');
    await attendre(() => $('#cote input[name=inclure]'));
    $('#cote input[name=inclure]').click();
    await dors(120);
    $('#cote [data-champ=objectif]').click();
    await attendre(() => $('dialog input'));
    $('dialog input').value = '1 200';
    $('dialog .fort').click();
    await dors(150);
    vrai(
      K.fiches.get(b).inclureCompilation === false
      && K.fiches.get(b).objectif?.min === 1200
      && /1.200/.test($('#objectif').textContent)
      && !$('#objectif').hidden,
      'EDT-23 objectif et inclusion',
      $('#pied').textContent
    );
    K.lancer('inspecteur');
    await dors(100);
    ed.vue.focus();
    await touche('a', CT);
    await touche('BackSpace');
    K.lancer('citation');
    for (const m of ['gras', 'italique', 'souligne', 'barre', 'exposant', 'capitales']) { K.lancer(m); }
    await taper('marques');
    await touche('a', CT);
    const av = JSON.stringify(ed.contenu(b));
    vrai([
      'gras', 'italique', 'souligne', 'barre', 'exposant', 'capitales'
    ].every(m => av.includes(m)), 'EDT-04 marques et style cumulés', av);
    const html = ed.vue.serializeForClipboard(ed.vue.state.selection.content()).dom.innerHTML;
    await touche('BackSpace');
    ed.vue.pasteHTML(html);
    egal(ed.contenu(b), JSON.parse(av), 'EDT-02 aller-retour par le presse-papiers');
    await K.enregistrer();
    egal(await invoke('lire', { id: b }), JSON.parse(av), 'EDT-02 aller-retour disque');
    await touche('a', CT);
    K.lancer('effacer');
    egal(ed.contenu(b), [
      { type: 'paragraphe', attrs: { style: 'corps' }, content: [{ type: 'text', text: 'marques' }] }
    ], 'EDT-04 styles retirés');
    await touche('a', CT);
    await touche('BackSpace');
    await taper('zzxqy');
    await touche('Left');
    await attendre(() => $('.faute'));
    await touche('F10', S);
    vrai(
      await attendre(() => $('.menu')) && $('.menu').textContent.includes('dictionnaire'),
      'EDT-14 menu ouvert au clavier, avec la faute',
      $('.menu')?.textContent
    );
    await touche('Escape');
    vrai(!$('.menu'), 'EDT-14 menu fermé par Échap');
    const poli = (await invoke('polices', { police: 'Noto Serif' })).familles;
    let sans = null, avec = null;
    for (const p of poli) {
      if (sans && avec) break;
      const x = await invoke('polices', { police: p });
      if (x.fine) avec ??= p; else sans ??= p;
    }
    await note(`     police avec U+202F : ${avec} ; sans : ${sans}`);
    if (sans) {
      K.lancer('preferences');
      await attendre(() => $('dialog .fort'));
      const sp = $('dialog select[name=police]');
      sp.value = sans;
      sp.dispatchEvent(new Event('change'));
      $('dialog .fort').click();
      await dors(400);
      vrai(
        document.documentElement.style.getPropertyValue('--police').includes('Catulla Fine'),
        'TYP-02 repli actif pour une police sans U+202F'
      );
      ed.vue.focus();
      await touche('a', CT);
      await taper('Oui? Non!');
      await dors(100);
      const r = document.createRange(), n = $('.ProseMirror p').firstChild;
      const noeud = document.createTreeWalker($('.ProseMirror'), 4);
      let q;
      while ((q = noeud.nextNode())) {
        const i = q.data.indexOf('\u202f');
        if (i >= 0) { r.setStart(q, i); r.setEnd(q, i + 1); break; }
      }
      const w = r.getBoundingClientRect().width, em = px();
      vrai(w > 0 && w < em * .4, 'TYP-02 largeur d’une espace fine, pas d’un carré', w + ' px pour ' + em);
      await invoke('essai_cliche', { nom: window.__sortie + '/fine.png' });
      await dors(200);
    }
    {
      const pr = await invoke('lire_preferences');
      vrai(pr.taille === 18 && pr.recents.length > 0, 'PRF-01 réglages écrits, récents gardés', pr);
    }
    K.lancer('deplier');
    const clic = async (i, o = {}) => {
      const r = lig(i).getBoundingClientRect(), x = r.left + 60, y = r.top + 12;
      souris(lig(i).querySelector('.t'), 'pointerdown', x, y, o);
      souris(document.body, 'pointerup', x, y, o);
      await dors(120);
    };
    await clic(c1);
    await clic(c2, { shiftKey: true });
    egal([...E().choix].length, 4, 'CLA-06 plage avec Maj');
    await clic(b, { ctrlKey: true });
    vrai(!E().choix.has(b) && E().choix.size === 3, 'CLA-06 retrait avec Ctrl');
    await K.ouvrir(g);
    K.lancer('instantanes');
    await attendre(() => document.querySelectorAll('.inst').length === 2);
    const bt = n => [...document.querySelectorAll('#cote button')].find(x => x.textContent === n);
    $('.inst').click();
    await dors(150);
    bt('Aperçu').click();
    await attendre(() => $('dialog'));
    vrai($('dialog').textContent.includes('Coupe.'), 'SNP-02 lecture d’un instantané', $('dialog').textContent);
    $('dialog .fort').click();
    await dors(60);
    bt('Supprimer').click();
    await attendre(() => $('dialog'));
    $('dialog .bord').click();
    await dors(120);
    egal(document.querySelectorAll('.inst').length, 2, 'SNP-02 suppression annulable');
    bt('Supprimer').click();
    await attendre(() => $('dialog'));
    $('dialog .fort').click();
    vrai(await attendre(() => document.querySelectorAll('.inst').length === 1), 'SNP-02 supprimé après confirmation');
    K.lancer('instantanes');
    K.choisir(g);
    K.lancer('jeter');
    await dors(150);
    K.lancer('vider');
    await attendre(() => $('dialog'));
    $('dialog .bord').click();
    await dors(120);
    vrai(K.fiches.has(g), 'CLA-19 vidage refusé : rien de perdu');
    K.lancer('vider');
    await attendre(() => $('dialog'));
    $('dialog .fort').click();
    vrai(
      await attendre(() => !K.fiches.has(g)) && await attendre(() => E().courant !== g),
      'CLA-19 corbeille vidée, document affiché changé'
    );
    let abs = '';
    try { await invoke('lire', { id: g }); } catch (e) { abs = e.code; }
    egal(abs, 'introuvable', 'CLA-19 document supprimé');
    await dors(1300);
    egal([K.sales.size, E().echec], [0, ''], 'CLA-19 aucun enregistrement fantôme');
    K.lancer('reinitialiser');
    await K.ouvrir(a);
    await dors(200);
    await invoke('essai_cliche', { nom: window.__sortie + '/atelier.png' });
    await dors(300);
    await K.enregistrer();
  } catch (e) { ko++; await note('ÉCHEC exception ' + e + '\n' + e.stack); }
  await note(`BILAN ${ok} réussis, ${ko} échoués`); await invoke('essai_fin', { code: ko ? 1 : 0 });
})();
