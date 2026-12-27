// Clichés de chaque vue, pour contrôle à l'œil. PARTIE : textes, structure, boites ou fenetre ; vide : tout.
(async () => {
  const { K, S, planter, rac, para, cliche, dors, touche, fin, partie, pret, invoke, boite, renoncer, fort, remplir, $, fils } = outils(),
    veut = p => !window.__partie || window.__partie === p, theme = async x => {
      K.prefs.theme = x;
      document.documentElement.dataset.theme = x;
      await dors(80);
    };
  await pret();
  await theme('clair');
  const PLUIE = [
    'La pluie tombait depuis trois jours quand Marthe descendit au port. Les bateaux ne sortaient plus. On les avait serrés contre le quai, bord à bord, et leurs coques se cognaient doucement, avec un bruit de vaisselle qu’on range.',
    'Elle avait gardé la clé dans sa poche. Une clé plate, sans étiquette, que le notaire lui avait remise avec l’air de s’excuser.',
    '—\u00a0Vous cherchez quelqu’un\u202f?',
    'L’homme se tenait sous l’auvent de la douane. Il avait parlé sans lever les yeux de son registre.',
    '—\u00a0Un hangar, dit Marthe. Le dernier, après la grue.'
  ];
  const HANGAR = [
    'La porte céda au deuxième essai. À l’intérieur, l’obscurité sentait le goudron et la pomme. Marthe attendit que ses yeux s’habituent, puis elle vit la caisse.',
    'On l’avait posée au milieu du sol, à l’endroit exact où l’on aurait mis une table.',
    'Elle en fit le tour deux fois. Le bois était neuf, le cadenas aussi. Quelqu’un était venu ici avant l’hiver, et ce quelqu’un avait balayé en partant.'
  ],
    c = (synopsis, l, x = {}) => ({ synopsis, contenu: l.map(y => para(y)), ...x });
  S.P.manifeste = await invoke('regler', {
    reglages: {
      etiquettes: [
        { id: 'e1', nom: 'Marthe', couleur: '#a8442f' },
        { id: 'e2', nom: 'Le douanier', couleur: '#35628f' }
      ],
      motsCles: [
        { id: 'm1', nom: 'clé', couleur: '' },
        { id: 'm2', nom: 'hangar', couleur: '' },
        { id: 'm3', nom: 'caisse', couleur: '' }
      ],
      but: { mots: 60000, session: 1000 }
    }
  });
  const [p1, port] = await planter(rac().manuscrit, [
    [
      'Première partie',
      {},
      [
        [
          'Le port',
          { synopsis: 'Marthe découvre ce que sa tante lui a laissé.' },
          [
            [
              'La pluie',
              c('Marthe arrive au port avec la clé du notaire. Le douanier l’observe.', PLUIE, {
                etiquette: 'e1',
                statut: 'st-3',
                objectif: { min: 80 }
              })
            ],
            [
              'Le hangar',
              c('Marthe ouvre le hangar et trouve la caisse. Elle n’ose pas encore y toucher.', HANGAR, {
                etiquette: 'e1',
                statut: 'st-2',
                objectif: { min: 120 },
                motsCles: ['m1', 'm2', 'm3'],
                notes: [para('D’où vient l’odeur de pomme\u202f?')]
              })
            ],
            [
              'Une visite',
              c('Le douanier passe la voir. Il dit qu’il ne voit rien, et regarde la caisse.', PLUIE, {
                etiquette: 'e2',
                statut: 'st-2',
                icone: 'loupe'
              }),
              [['Détail', c('La lampe.', HANGAR)]]
            ],
            [
              'Le registre',
              c('Une ligne a été grattée dans le registre du mois de novembre.', HANGAR, {
                etiquette: 'e2',
                objectif: { max: 40 }
              })
            ],
            [
              'La grue',
              c('Marthe monte dans la cabine et voit le port d’en haut pour la première fois.', [], { statut: 'st-1' })
            ]
          ]
        ],
        [
          'La caisse',
          {},
          [
            ['Le cadenas', c('Il faut une seconde clé.', HANGAR)],
            ['Ce que disait la lettre', c('Trois pages, dont une blanche.', PLUIE)]
          ]
        ]
      ]
    ],
    ['Deuxième partie', {}, [['Au large', c('Traversée.', PLUIE)], ['', c('', HANGAR)]]]
  ]);
  const [pluie, hangar, visite] = fils(port);
  void p1;
  void visite;
  K.lancer('deplier');
  K.choisir(port);
  await K.ouvrir(port);
  await dors(300);
  if (veut('textes')) await partie('textes', async () => {
    K.lancer('i_fiche');
    const v = K.actif().ed;
    v.aller({ doc: hangar, pos: 1 });
    K.actif().focus();
    await dors(100);
    for (let i = 0; i < 32; i++) await touche('Right', 1);
    await dors(400);
    await cliche('v-continu');
    await theme('sombre');
    await cliche('v-continu-sombre');
    await theme('clair');
    await touche('Right');
    K.lancer('inspecteur');
    await dors(200);
    await cliche('v-continu-large');
    v.aller({ doc: pluie, pos: 1 });
    await K.ouvrir(hangar); await dors(200); K.lancer('invisibles'); await cliche('v-seul'); K.lancer('invisibles');
    const [n] = await planter(rac().recherche, [
      [
        'Notes',
        {
          contenu: [
            {
              type: 'paragraphe',
              attrs: { style: 'corps' },
              content: [
                { type: 'text', text: PLUIE[0] },
                { type: 'note', content: [{ type: 'text', text: 'Registre du port, 1912, feuillet 14.' }] },
                { type: 'text', text: ' ' + PLUIE[1] },
                { type: 'note', content: [{ type: 'text', text: 'Idem.' }] }
              ]
            }
          ]
        }
      ]
    ]);
    await K.ouvrir(n);
    await dors(200);
    await K.prendre('Avant coupe');
    await dors(300);
    K.lancer('i_notes');
    await dors(200);
    $('.notebas').click();
    await cliche('v-note');
    await touche('Escape');
    K.lancer('instantanes');
    await cliche('v-instantanes');
    K.lancer('inspecteur');
    await K.ouvrir(hangar);
    K.actif().ed.aller({ doc: hangar, pos: 420 });
    await dors(200);
    K.lancer('focus');
    await dors(300);
    await cliche('v-focus');
    await theme('sombre');
    await cliche('v-focus-sombre');
    K.lancer('focus');
    await dors(200);
  });
  if (veut('structure')) await partie('structure', async () => {
    K.lancer('v_liege');
    await dors(200);
    K.lancer('i_fiche');
    await dors(200);
    await cliche('v-liege');
    K.lancer('inspecteur');
    await theme('sombre');
    await cliche('v-liege-sombre');
    K.choisir(p1);
    await K.ouvrir(p1);
    K.lancer('v_plan');
    await dors(200);
    await cliche('v-plan-sombre');
    await theme('clair');
    await cliche('v-plan');
    await K.ouvrir(port);
    K.lancer('v_liege');
    K.lancer('diviser_cote');
    await dors(300);
    await K.volets[1].regarder('texte');
    await dors(300);
    await cliche('v-volets');
    const [pdf] = await K.importer([`${window.__racine}/essais/corpus/deux-cents.pdf`], rac().recherche);
    K.volets[1].focus();
    await K.ouvrir(pdf);
    await dors(900);
    await cliche('v-pdf');
    K.lancer('un_volet');
    K.qProjet.value = 'clé';
    await K.chercher();
    await cliche('v-resultats');
    K.lancer('fermer_projet');
    await dors(700);
    await cliche('v-accueil');
    await theme('sombre');
    await cliche('v-accueil-sombre');
  });
  if (veut('boites')) await partie('boites', async () => {
    await touche('p', 4);
    await boite();
    await cliche('v-agir-vide');
    await K.enregistrer();
    remplir($('.palette input'), 'port');
    await dors(400);
    await cliche('v-agir');
    await theme('sombre');
    await cliche('v-agir-sombre');
    await theme('clair');
    $('dialog').dispatchEvent(new Event('fermer'));
    await dors(80);
    await touche('F10');
    await dors(100);
    for (let i = 0; i < 6; i++) await touche('Down');
    await touche('Right');
    await cliche('v-menu');
    K.volets[0] && [...document.querySelectorAll('.menu')].at(-1).querySelectorAll('button[aria-haspopup]')[2].click();
    await dors(80);
    await cliche('v-menu-sous');
    await touche('Left');
    await touche('Escape');
    await touche('Escape');
    $('#projet').click();
    await cliche('v-menu-projet');
    await touche('Escape');
    K.lancer('preferences');
    await boite();
    await cliche('v-preferences');
    $('[data-page=typo]').click();
    await theme('sombre');
    await cliche('v-preferences-typo');
    await theme('clair');
    await fort();
    await theme('clair');
    K.lancer('remplacer_partout');
    await boite();
    remplir($('dialog input[name=cherche]'), 'Marthe');
    remplir($('dialog input[name=remplace]'), 'Jeanne');
    await dors(400);
    await cliche('v-remplacer');
    await renoncer();
    K.lancer('reglages_projet');
    await boite();
    $('dialog [data-onglet=typesSection]').click();
    await cliche('v-reglages');
    await renoncer();
    K.lancer('objectifs');
    await boite();
    await cliche('v-objectifs');
    await renoncer();
    K.lancer('statistiques');
    await boite();
    await cliche('v-stats');
    await fort();
    K.lancer('raccourcis');
    await boite();
    await cliche('v-raccourcis');
    await fort();
    K.lancer('choisir_icone');
    await boite();
    await cliche('v-icones');
    $('dialog').dispatchEvent(new Event('fermer'));
    const im = K.importer([`${window.__racine}/coeur/tests/corpus/libreoffice.docx`], rac().manuscrit);
    await boite();
    await cliche('v-import');
    await renoncer();
    await im;
    K.lancer('jeter');
    await cliche('v-avis');
    await K.annulerOp();
  });
  if (veut('nouveau')) await partie('nouveau', async () => {
    const droit = async i => {
      K.choisir(i);
      const l = $(`#arbre [data-id="${i}"]`), r = l.getBoundingClientRect();
      l.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: r.left + 90,
        clientY: r.top + 12
      }));
      await dors(120);
    }, entree = n => [...document.querySelectorAll('.menu button')].find(b => b.textContent.startsWith(n)).click();
    await droit(pluie);
    await cliche('v-contexte');
    entree('Étiquette et statut');
    await dors(120);
    await cliche('v-contexte-marquer');
    await touche('Escape');
    await touche('Escape');
    await droit(port);
    entree('Autres actions');
    await dors(120);
    await cliche('v-contexte-autres');
    await touche('Escape');
    await touche('Escape');
    K.choisir(port);
    await K.ouvrir(port);
    K.lancer('v_liege');
    await dors(200);
    $('.volet.actif [data-c=affichage]').click();
    await dors(100);
    await cliche('v-affichage');
    $('.volet.actif .valeurs button').click();
    await touche('Escape');
    await dors(150);
    await cliche('v-affichage-filtre');
    K.lancer('diviser_cote');
    await dors(300);
    K.volets[0].focus();
    $('.volet.actif [data-c=affichage]').click();
    await dors(100);
    await cliche('v-affichage-etroit');
    await touche('Escape');
    K.volets[0].affichage.defiltrer();
    K.lancer('un_volet');
    K.lancer('v_plan');
    await dors(200);
    $('.volet.actif [data-c=affichage]').click();
    await dors(100);
    await cliche('v-affichage-plan');
    await touche('Escape');
    K.lancer('v_texte');
    await dors(200);
    $('#espace').click();
    await dors(120);
    await cliche('v-espaces');
    await touche('Escape');
    await K.prendre('Avant coupe').catch(() => 0);
    K.lancer('versions_projet');
    await boite();
    await dors(300);
    await cliche('v-versions');
    $('dialog').dispatchEvent(new Event('fermer'));
    await dors(100);
    K.lancer('relire');
    await dors(500);
    await cliche('v-relire');
  });
  if (veut('compiler')) await partie('compiler', async () => {
    await K.enregistrer();
    K.lancer('compiler');
    await boite();
    await dors(1500);
    await cliche('v-compiler');
    await theme('sombre');
    await cliche('v-compiler-sombre');
    await theme('clair');
    $('dialog [data-sortie=pdf] input')?.click();
    await dors(1500);
    await cliche('v-compiler-pdf');
    for (const r of ['ouvertures', 'page', 'sortes']) {
      $(`[data-rubrique=${r}]`).click();
      await dors(1200);
      await cliche(`v-compiler-${r}`);
      $('[data-cle=co_retour]').click();
      await dors(200);
    }
  });
  await fin();
})();
