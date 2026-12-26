// Ce qui ne devrait jamais arriver : le texte reste, l'application aussi.
void (async () => {
  const { bilan, K, A, S, invoke, $, $$, dors, note, vrai, egal, attendre, taper, para, uuid, planter, cliche, fin, partie, pret, rac, texte } = window.outils();
  const T = window.__TAURI__.core.invoke, demarrage = await invoke('demarrage');
  const avis = () => $('#avis')?.textContent ?? '';
  // Second passage : le moteur vient d'être relancé par l'application.
  if (demarrage.repris) {
    vrai(
      localStorage.getItem('essai-ko') === '0',
      'SUR premier passage : aucun échec',
      localStorage.getItem('essai-ko')
    );
    await partie('relance', async () => {
      await attendre(() => K.S.P && K.ed.ids.length);
      await dors(400);
      egal(K.S.P?.chemin, demarrage.repris, 'SUR moteur arrêté : le projet est rouvert');
      vrai(/relancé/.test(avis()), 'SUR moteur arrêté : c’est dit', avis());
      const id = [...K.fiches.values()].find(f => f.titre === 'Avant la chute')?.id;
      vrai(!!id && /phrase gardée/.test(JSON.stringify(await invoke('lire', {
        id
      }))), 'SUR moteur arrêté : le texte enregistré est là');
      await K.ouvrir(id);
      K.ed.vue.focus();
      await taper('Encore. ');
      vrai(await K.enregistrer(), 'SUR moteur arrêté : on écrit et on enregistre');
      vrai(/Encore\./.test(JSON.stringify(await invoke('lire', { id }))), 'SUR moteur arrêté : la suite est écrite');
    });
    return fin();
  }
  await pret();
  const man = rac().manuscrit;
  const [id] = await planter(man, [['Avant la chute']]);
  await K.ouvrir(id);
  await partie('panique', async () => {
    K.ed.vue.focus();
    await taper('Une phrase');
    let e = null;
    try { await T('essai_panique'); } catch (x) { e = x; }
    egal(e?.code, 'interne', 'SUR commande en panique : une erreur revient, l’attente ne dure pas');
    await taper(' gardée.');
    vrai(await K.enregistrer(), 'SUR après une panique : on enregistre encore', S.echec);
    vrai(/Une phrase gardée\./.test(JSON.stringify(await invoke('lire', {
      id
    }))), 'SUR après une panique : rien n’est perdu');
    egal((await invoke('chercher', {
      q: 'gardée',
      options: {}
    })).length, 1, 'SUR après une panique : la recherche répond');
    const c = await invoke('journal');
    vrai(!!c, 'SUR la panique est notée au journal');
  });
  await partie('contenu inconnu', async () => {
    const drole = [
      { type: 'tableau', content: [{ type: 'paragraphe', content: [{ type: 'text', text: 'Dans une case.' }] }] },
      {
        type: 'paragraphe', content: [
          { type: 'text', text: 'Un mot ', marks: [{ type: 'clignotant' }] }, { type: 'text', text: '' },
          { type: 'text', text: 'penché', marks: [{ type: 'italique' }, { type: 'gras' }, { type: 'gras' }] }]
      }];
    const [autre] = await planter(man, [['Venu d’ailleurs', { contenu: drole }]]);
    await K.ouvrir(autre);
    egal(
      K.ed.vue.state.doc.textContent,
      'Dans une case.Un mot penché',
      'SUR contenu inconnu : le document s’ouvre, tout le texte est là'
    );
    vrai(/pas été reconnue/.test(avis()), 'SUR contenu inconnu : c’est dit', avis());
    vrai(
      !!$('#centre .ProseMirror strong em, #centre .ProseMirror em strong'),
      'SUR contenu inconnu : la mise en forme connue reste'
    );
    egal((await invoke('instantanes', {
      id: autre
    })).length, 0, 'SUR contenu inconnu : rien n’est écrit tant qu’on ne touche à rien');
    K.ed.vue.focus();
    await taper('x');
    await K.enregistrer();
    const l = await invoke('instantanes', { id: autre });
    egal(l.length, 1, 'SUR contenu inconnu : l’original est gardé avant la première écriture');
    egal(await invoke('lire_instantane', {
      doc: autre,
      id: l[0].id
    }), drole, 'SUR contenu inconnu : l’original est entier');
    await taper('y');
    await K.enregistrer();
    egal((await invoke('instantanes', { id: autre })).length, 1, 'SUR contenu inconnu : une seule fois');
  });
  await partie('un document refusé', async () => {
    // Un document que le noyau refuse n'empêche pas les autres de s'enregistrer.
    const [a, b] = await planter(man, [['A', { contenu: [para('a')] }], ['B', { contenu: [para('b')] }]]);
    K.noter(a, { statut: 3 });
    K.noter(b, { synopsis: 'écrit quand même' });
    vrai(!await K.enregistrer(), 'SUR document refusé : l’échec est dit');
    vrai(
      !!S.echec && $('#etat').className === 'mal' || await attendre(() => $('#etat').className === 'mal', 1500),
      'SUR document refusé : l’échec se voit'
    );
    egal((await invoke('lire_plusieurs', {
      ids: [b]
    }))[0].synopsis, 'écrit quand même', 'SUR document refusé : les autres sont écrits');
    K.noter(a, { statut: null });
    vrai(await K.enregistrer() && !S.echec, 'SUR document refusé : corrigé, tout s’enregistre');
  });
  await partie('navigation', async () => {
    const ici = location.href, dt = new DataTransfer();
    dt.items.add(new File(['x'], 'photo.txt', { type: 'text/plain' }));
    const e = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt });
    $('#classeur').dispatchEvent(e);
    vrai(e.defaultPrevented, 'SUR fichier lâché sur la fenêtre : la page reste');
    vrai(/Importer/.test(avis()), 'SUR fichier lâché : on dit comment l’ajouter', avis());
    location.href = 'https://exemple.org/';
    await dors(300);
    location.href = 'file:///etc/hostname';
    await dors(300);
    egal(location.href, ici, 'SUR la page ne peut aller à aucune autre adresse');
    vrai(!!$('#classeur'), 'SUR la page est toujours là');
  });
  await partie('fichiers à lancer', async () => {
    const d = window.__dossier, essai = async c => {
      try {
        await T('ouvrir_fichier', { chemin: c });
        return 'ouvert';
      } catch (x) { return x.code; }
    };
    for (const c of ['/bin/true', '/bin/sh', 'relatif.txt'])
      egal(await essai(c), 'fichier_risque', `SUR ${c} n’est pas lancé`);
    egal(await essai(d + '/navigateur.sh'), 'fichier_risque', 'SUR un script n’est pas lancé');
    egal(await essai(d + '/absent.txt'), 'introuvable', 'SUR un fichier absent est dit absent');
  });
  await partie('disparu', async () => {
    const [x] = await planter(rac().recherche, [['Passage', { contenu: [para('Bref.')] }]]);
    await K.enregistrer();
    // L'annulation retire le document ; pendant ce temps, une vue le demande encore.
    const fini = K.annulerOp(), r = [];
    for (let k = 0; k < 12; k++) { r.push(K.volets[0].ed.h.charger([x])); await dors(1); }
    await fini;
    r.push(K.volets[0].ed.h.charger([x]));
    vrai((await Promise.all(r)).at(-1) === null, 'SUR un document retiré pendant sa lecture ne montre rien');
    await dors(200);
    vrai(!/introuvable/.test(avis()), 'SUR et n’inquiète pas pour rien', avis());
  });
  await partie('touche pendant l’écriture', async () => {
    const id = K.actif().courant();
    let n = 0;
    for (let i = 0; i < 12; i++) {
      K.sales.add(id);
      const p = K.enregistrer();
      // Le document redevient à écrire pendant que le noyau travaille.
      setTimeout(() => K.sales.add(id));
      await Promise.resolve().then(() => K.sales.add(id));
      if (await p) n++;
    }
    vrai(n === 12 && !S.echec && !K.sales.size, 'SUR une touche pendant l’écriture n’est pas un échec', [n, S.echec]);
  });
  await partie('chute', async () => {
    await K.enregistrer();
    localStorage.setItem('essai-ko', String(bilan.ko));
    await dors(900);
    await T('essai_chute');
    await dors(8000);
    vrai(false, 'SUR moteur arrêté : relancé');
    await fin();
  });
})();
