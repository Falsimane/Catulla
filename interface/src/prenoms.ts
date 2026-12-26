// Prénoms et noms de famille par origine et par époque, réunis pour Catulla. Des noms courants : aucun ne désigne quelqu'un.
export interface Noms { f: string; m: string; noms: string }
const FRANCE = 'Aubert Barbier Baudry Bellanger Berger Besson Blanchard Bonnet Boucher Bouvier Brunet Carlier Carpentier Chevalier Collet Cordier Coste Courtois Delmas Deschamps Dumont Dupuis Fabre Faure Fleury Fournier Gaillard Garnier Gauthier Gilbert Girard Guérin Guillot Hubert Jacquet Joly Lacroix Lambert Langlois Lebrun Leclerc Lefort Lemaire Leroux Maillard Marchand Marty Masson Mercier Meunier Morel Moulin Noël Pasquier Perret Picard Poirier Prévost Renaud Rivière Rolland Roussel Royer Sabatier Schneider Tessier Thibault Vasseur Verdier Vidal Weber';
export const ORIGINES = {
  fr_1900: {
    f: 'Adèle Adrienne Alphonsine Angèle Antoinette Augustine Berthe Blanche Célestine Clémence Clotilde Désirée Édith Émilienne Ernestine Eugénie Félicie Fernande Gabrielle Georgette Germaine Hélène Henriette Hortense Irma Jeanne Joséphine Juliette Léontine Louise Lucie Madeleine Marguerite Marthe Mathilde Octavie Odette Pauline Philomène Rosalie Simone Suzanne Valentine Victorine Yvonne Zélie',
    m: 'Achille Adolphe Albert Alexandre Alphonse Anatole Armand Arsène Auguste Aristide Barthélemy Célestin Clovis Désiré Edmond Émile Ernest Eugène Félicien Ferdinand Fernand Firmin Gaston Georges Gustave Hector Henri Hippolyte Honoré Isidore Jules Justin Léon Léopold Louis Lucien Marcel Marius Maurice Octave Paulin Raymond Théodore Théophile Victor Zéphirin',
    noms: FRANCE
  },
  fr_1950: {
    f: 'Agnès Andrée Annick Annie Arlette Bernadette Brigitte Catherine Chantal Christiane Claudine Colette Danielle Denise Dominique Éliane Évelyne Françoise Geneviève Ghislaine Ginette Huguette Jacqueline Jeannine Joëlle Josette Liliane Lucette Marie-Claude Martine Maryse Michèle Mireille Monique Mauricette Nicole Nadine Odile Paulette Régine Renée Solange Sylviane Thérèse Viviane Yvette',
    m: 'Alain André Bernard Christian Claude Daniel Denis Didier Dominique Edgar Étienne François Francis Gérard Gilbert Gilles Guy Hervé Hubert Jacques Jean Jean-Claude Jean-Pierre Joël Luc Marc Michel Noël Patrick Paul Philippe Pierre Raoul Régis René Robert Roger Roland Serge Thierry Ulysse Vincent Yves Yvon',
    noms: FRANCE
  },
  fr_1980: {
    f: 'Alexandra Alice Amélie Anaïs Aurélie Audrey Bénédicte Carole Caroline Céline Charlotte Claire Coralie Cécile Delphine Élodie Émilie Emmanuelle Estelle Fanny Florence Gaëlle Hélène Isabelle Jessica Julie Karine Laetitia Laure Lucile Magali Marion Mélanie Mylène Nathalie Noémie Ophélie Perrine Rachel Sandrine Séverine Sophie Stéphanie Vanessa Virginie',
    m: 'Adrien Alexis Antoine Arnaud Aurélien Bastien Benjamin Benoît Boris Cédric Christophe Cyril Damien David Édouard Emmanuel Éric Fabien Fabrice Florian Franck Frédéric Grégory Guillaume Jérémy Jérôme Jonathan Julien Kévin Laurent Ludovic Mathieu Maxime Mickaël Nicolas Olivier Pascal Quentin Rémi Romain Samuel Sébastien Stéphane Sylvain Thomas Xavier Yann',
    noms: FRANCE
  },
  fr_2010: {
    f: 'Agathe Alba Ambre Anouk Apolline Ava Capucine Chloé Clara Élise Emma Éva Faustine Garance Inès Iris Jade Jeanne Léa Lena Léonie Lina Livia Lola Lou Louise Lucie Maëlys Manon Margot Mila Nina Olivia Romane Rose Salomé Sasha Suzanne Théa Victoire Violette Yasmine Zoé',
    m: 'Aaron Adam Ange Arthur Augustin Axel Basile Camille Côme Eliott Enzo Ethan Félix Gabin Gabriel Hugo Ilyès Isaac Ismaël Jules Léandre Léo Liam Lino Lucas Maël Malo Marceau Marius Mathis Milo Naël Nathan Noah Noé Oscar Paul Raphaël Robin Sacha Soan Théo Timothée Tom Valentin Victor Zacharie',
    noms: FRANCE
  },
  medieval: {
    f: 'Aélis Aliénor Alix Ameline Aude Aveline Béatrix Bertrade Blanche Brunissende Clémence Constance Douce Ermengarde Ermeline Esclarmonde Eudeline Flore Gersende Gisèle Guillemette Guiraude Héloïse Hermine Hersent Hildegarde Isabeau Jehanne Laurence Mahaut Marsile Mathilde Mélisende Odeline Perrenelle Pétronille Richilde Sibylle Tiphaine Yolande Ysabel',
    m: 'Adhémar Amaury Anselme Arnoul Aubry Aymeric Baudouin Bérenger Bertrand Colin Enguerrand Étienne Eudes Foulques Gaucher Gautier Geoffroy Gilles Godefroy Guibert Guilhem Hugues Jehan Joscelin Lambert Mathurin Nivelon Odon Ogier Perceval Perrin Raoul Renaud Robin Roland Savary Simon Tancrède Thibaud Ulric Yvain',
    noms: 'd’Aigremont d’Arbois Beaufils Boislève de_Brienne le_Charron Chastelain de_Clairvaux Courtecuisse de_Craon le_Drapier d’Escorailles Fauconnier le_Febvre de_Gisors Grandjean de_Hautecombe Jourdain Langloys de_Louvières Malet de_Mareuil Maufras Mauvoisin le_Meunier de_Montfaucon Painlevé Pasquerel de_Rochefort le_Roux de_Sancerre Taillefer Tournemire de_Valcourt'
  },
  bretagne: {
    f: 'Aenor Aourell Armelle Azenor Bleuenn Brec’hed Enora Erell Gaïd Gwenaëlle Gwenn Haude Heodez Katell Kaourintin Lena Lenaïg Maëlenn Maiwenn Marivonne Morgane Mériadeg Nolwenn Oanez Rozenn Soazig Sterenn Tifenn Yuna Youna',
    m: 'Alan Aodren Brendan Brieuc Corentin Denez Divi Efflam Elouan Erwan Ewen Fañch Gireg Goulven Gurvan Gwenaël Gwendal Hervé Jakez Judikaël Kaelig Loïc Malo Maodez Mikael Morvan Nolann Padrig Ronan Tanguy Tudual Tugdual Yann Youenn',
    noms: 'Abgrall Bescond Bodénès Bozec Cariou Corre Coz Floc’h Gloaguen Goasguen Guéguen Guivarc’h Hascoët Hénaff Jaouen Jézéquel Kerbrat Kerboul Kerdoncuff Kermarrec Kervella Lagadec Le_Bihan Le_Braz Le_Dantec Le_Gall Le_Goff Le_Guen Madec Morvan Nédélec Omnès Pennec Quéméneur Riou Rohou Salaün Tanguy Troadec'
  },
  anglais: {
    f: 'Abigail Agatha Beatrice Bridget Charlotte Clara Constance Daisy Dorothy Edith Eleanor Eliza Emily Florence Frances Gwendolyn Harriet Hazel Imogen Ivy Jane Kathleen Lydia Mabel Margaret Mary Matilda Maud Nell Olive Pearl Philippa Ruth Sarah Sylvia Tabitha Ursula Violet Winifred',
    m: 'Alfred Ambrose Angus Archibald Barnaby Basil Cecil Charles Clive Desmond Douglas Edgar Edmund Edward Ernest Frederick George Gilbert Harold Henry Hugh Isaac Jack James Kenneth Lawrence Leonard Malcolm Nigel Oliver Oscar Percival Philip Quentin Ralph Reginald Rupert Sidney Simon Theodore Thomas Walter William',
    noms: 'Ackroyd Aldridge Ashworth Atkins Bancroft Barlow Blackwood Bradshaw Caldwell Chadwick Colby Crawley Dalton Davenport Ellison Fairfax Farrow Fletcher Garland Gibbs Hargreaves Hawthorne Holloway Ingram Kendall Langley Lockwood Marlow Mortimer Newbury Osborne Pembroke Prescott Radcliffe Rowley Sheffield Stanton Thorne Underwood Wakefield Whitaker Winslow'
  },
  italien: {
    f: 'Agata Alba Alessandra Amalia Beatrice Bianca Bruna Carlotta Chiara Cristina Donatella Elena Elisabetta Emilia Fiamma Fiorella Francesca Gemma Ginevra Giulia Ilaria Irene Letizia Lucia Luisa Marcella Margherita Marina Mirella Nives Ornella Paola Raffaella Rosalba Sabina Silvia Teresa Valeria Vittoria',
    m: 'Aldo Alessandro Andrea Angelo Antonio Bruno Carlo Cesare Claudio Corrado Dario Domenico Edoardo Emilio Enrico Fabio Filippo Franco Giacomo Giancarlo Gino Giordano Giuseppe Guido Leonardo Lorenzo Luca Marcello Massimo Matteo Nicola Orlando Paolo Pietro Raimondo Renato Riccardo Sandro Tommaso Umberto Vittorio',
    noms: 'Amato Baldini Barbieri Bellucci Benedetti Bianchi Caruso Cattaneo Colombo Conti Costa D’Angelo De_Luca De_Santis Esposito Fabbri Ferraro Fontana Gallo Gentile Giordano Grassi Leone Lombardi Longo Mancini Marchetti Mariani Moretti Neri Orlando Pagano Palumbo Parisi Rinaldi Romano Sala Santoro Serra Testa Valentini Vitale'
  },
  espagnol: {
    f: 'Adela Alba Amparo Ángeles Aurora Beatriz Blanca Carmen Catalina Clara Concepción Consuelo Dolores Elena Elvira Esperanza Estrella Eugenia Graciela Inés Isabel Jimena Josefa Leonor Lola Lucía Luz Marisol Mercedes Montserrat Nieves Paloma Pilar Raquel Remedios Rocío Rosario Soledad Teresa Ximena',
    m: 'Alejandro Alonso Álvaro Andrés Arturo Baltasar Benito Bernardo Carlos César Diego Domingo Emilio Enrique Esteban Federico Felipe Fermín Fernando Francisco Gonzalo Guillermo Gustavo Hernán Ignacio Íñigo Jaime Javier Joaquín Julián Lorenzo Manuel Marcos Mateo Nicolás Pablo Rafael Ramón Rodrigo Salvador Santiago Tomás Vicente',
    noms: 'Aguilar Alonso Arroyo Benítez Blanco Bravo Cabrera Calvo Campos Cano Castillo Cortés Crespo Delgado Domínguez Escudero Esteban Ferrer Flores Fuentes Gallego Garrido Herrera Iglesias Lozano Marín Medina Molina Moreno Navarro Ortega Pascual Peña Prieto Ramos Reyes Rojas Rubio Salazar Santana Serrano Soler Vargas Vega'
  },
  allemand: {
    f: 'Adelheid Agathe Anneliese Barbara Birgit Brigitte Charlotte Christa Clara Dorothea Edith Elfriede Elke Elsa Emma Erika Eva Frieda Gerda Gertrud Greta Hanna Hedwig Heike Helga Hilde Ilse Ingrid Irmgard Jutta Karin Käthe Lena Liesel Lotte Magda Margarete Marlene Monika Petra Renate Sabine Ursula Waltraud',
    m: 'Albrecht Alfred Anton August Bernd Bruno Conrad Dieter Dietrich Eberhard Emil Erich Ernst Franz Friedrich Fritz Georg Gerhard Günther Hans Heinrich Heinz Helmut Hermann Horst Joachim Johann Jürgen Karl Klaus Konrad Kurt Lothar Ludwig Manfred Otto Rainer Rolf Rudolf Siegfried Stefan Theodor Ulrich Volker Walter Werner Wilhelm Wolfgang',
    noms: 'Albrecht Bauer Baumann Becker Berger Böhm Brandt Braun Dietrich Engel Fischer Franke Friedrich Graf Hartmann Heinrich Hoffmann Jäger Kaiser Keller Klein Koch König Krämer Kraus Lehmann Lorenz Ludwig Maier Neumann Otto Pohl Richter Roth Sauer Schäfer Schreiber Schulz Seidel Sommer Stein Vogel Voigt Wagner Winkler Winter Wolf Ziegler'
  },
  arabe: {
    f: 'Aïcha Amal Amina Asma Chafia Dalila Djamila Dounia Fadila Farida Fatiha Fatma Ghania Habiba Hafsa Hanane Houria Imane Jamila Karima Khadija Latifa Leïla Malika Meriem Mouna Nabila Nadia Naïma Najat Nawal Nora Rachida Rim Safia Salima Samira Selma Souad Warda Yamina Yasmina Zahra Zineb Zohra',
    m: 'Abdallah Abdelkader Adel Ahmed Ali Amine Anis Aziz Bachir Bilal Brahim Driss Fares Farid Fouad Habib Hakim Hamid Hassan Hicham Idriss Ismaïl Jamal Kamel Karim Khaled Lakhdar Larbi Mahmoud Malik Mansour Mehdi Mourad Moussa Mustapha Nabil Nacer Omar Rachid Rachad Réda Saïd Salah Samir Slimane Tahar Tarek Walid Yacine Youssef Zakaria',
    noms: 'Abbas Aït_Ahmed Alaoui Amrani Bakri Belkacem Ben_Salah Ben_Youssef Benali Benamar Bensaïd Berrada Bouaziz Boudjemaa Bouzid Chaoui Cherif Daoud El_Amrani El_Fassi El_Idrissi Fekir Ghazi Haddad Hamdi Hamidi Jaziri Kaci Kadri Khelifi Lahlou Mansouri Meziane Naceri Nasri Ouali Rahmani Sahli Saïdi Slimani Tahiri Tazi Toumi Yahiaoui Ziani Zeroual'
  },
  russe: {
    f: 'Agafia Alexandra Alina Anastasia Anna Antonina Daria Ekaterina Elena Elizaveta Evdokia Evguenia Galina Irina Ksenia Larissa Lidia Lioudmila Maria Marina Nadejda Natalia Nina Olga Oxana Polina Raïssa Sofia Svetlana Taïssia Tamara Tatiana Tania Valentina Varvara Vera Yulia Zinaïda Zoïa',
    m: 'Alexandre Alexeï Anatoli Andreï Anton Arkadi Boris Denis Dimitri Egor Evgueni Fiodor Gleb Grigori Iakov Igor Ilia Iouri Ivan Kirill Konstantin Kouzma Leonid Lev Makar Maxime Mikhaïl Nikita Nikolaï Oleg Pavel Piotr Roman Rouslan Semion Sergueï Stepan Timofeï Vadim Valeri Vassili Viktor Vladimir Vsevolod',
    noms: 'Antonov Baranov Belov Bogdanov Bykov Danilov Egorov Fedorov Filippov Golovine Gorbounov Ilyine Karpov Kazakov Kisseliov Komarov Kouznetsov Kozlov Krylov Lebedev Makarov Markov Medvedev Melnikov Mironov Morozov Nikitine Orlov Pavlov Petrov Popov Romanov Safonov Semionov Sidorov Sokolov Soloviov Tarassov Titov Vinogradov Volkov Vorobiov Zaïtsev Zimine'
  },
  imaginaire: null,
} satisfies Record<string, Noms | null>;
export type Origine = keyof typeof ORIGINES;
/** Noms inventés, pour un monde qui n'existe pas. */
export const SYLLABES = {
  debut: 'al an ar bel ber bran cael cor dan dor el er fal fen gal gar hal hel il is jor kal ker lan lor mal mar mel mor nal ner or os per ral ran sel ser tal tar thal tor ul val var ver yl zan zel'.split(
    ' '
  ),
  milieu: 'a e i o ad al an ar da di do el en er ga i ia il in ir la li lo ma mi na ni or ra re ri ro sa si ta ti va vi'.split(
    ' '
  ),
  f: 'ade aël aine ane ée eline ella ène ia ide ielle ille ine is ise issa oé one ora une wen yne'.split(' '),
  m: 'ac adan aël an ard ian ic iel in ion is ius od on or oran os ric rin ros than us vec yn'.split(' '),
  famille: 'ambre bois bourg court dal dran fort garde lune mar mont nor noir pierre roc sombre tour val vent'.split(
    ' '
  )
};
