/* Règles du 100 %. w = poids en %, n = objectif, tot = total, s = durée sur place estimée (secondes),
   ch = chapitre où ça se débloque, man = compteur saisi à la main. */
const REQ = [
  { k: 'story', c: 'Histoire et braquages', t: 'Histoire principale', w: 50, n: 100, man: 1, story: 1, h: 'Règle ton chapitre ici ou dans les réglages du trajet. Les 50 % sont complets au générique de fin.' },
  { k: 'optional', c: 'Histoire et braquages', t: 'Missions facultatives', w: 6, n: 100, man: 1, h: 'Icônes violettes, et noires à lettres roses. Livraisons de Moses et Randy, labos et défis de pêche comptent aussi.' },
  { k: 'gang', c: 'Histoire et braquages', t: 'Opérations de gangs', w: 3, n: 39, s: 420, h: 'Il faut ramasser tous les objets de valeur clés de chaque lieu.' },
  { k: 'bank', c: 'Histoire et braquages', t: 'Banques', w: 2, n: 22, s: 240, ch: 3, h: 'Après « Enquête de solvabilité » (chapitre 3). Caisse et coffre à vider. Une grande banque exige aussi sa chambre forte.' },
  { k: 'vault', c: 'Histoire et braquages', t: 'Chambres fortes', w: 2, n: 8, ch: 4, from: 'bank', h: 'Dans les 8 grandes banques, après « That\'s Where The Money Is » (chapitre 4). Cocher une grande banque compte aussi sa chambre forte.' },
  { k: 'payday', c: 'Histoire et braquages', t: 'Prêteurs sur salaire', w: 2, n: 7, s: 180, ch: 3, h: 'Après « Enquête de solvabilité » (chapitre 3). Prends l\'argent du guichet et le coffre à l\'arrière.' },
  { k: 'smash', c: 'Histoire et braquages', t: 'Smash \'n\' Grabs', w: 2, n: 34, tot: 35, s: 180, ch: 2, h: 'Prêteurs sur gages dès le chapitre 2, bijouteries au chapitre 3. Vide aussi le coffre du fond.' },
  { k: 'store', c: 'Histoire et braquages', t: 'Commerces braqués', w: 2, n: 50, tot: 109, s: 90, h: 'Le jeu compte les lieux braqués entièrement : vide la caisse, puis le coffre de l\'arrière-boutique s\'il y en a un. Supérettes, débits de boisson et fast-foods comptent.' },
  { k: 'narco', c: 'Histoire et braquages', t: 'Stupéfiants revendus', w: 2, n: 100000, man: 1, money: 1, h: 'Se remplit avec les gangs et les flamants de blanche.' },
  { k: 'jewel', c: 'Histoire et braquages', t: 'Bijoux revendus', w: 2, n: 100000, man: 1, money: 1, h: 'Se remplit avec les bijouteries.' },
  { k: 'bills', c: 'Histoire et braquages', t: 'Billets marqués revendus', w: 2, n: 250000, man: 1, money: 1, h: 'Se remplit avec les banques et les prêteurs sur salaire.' },
  { k: 'cars', c: 'Histoire et braquages', t: 'Véhicules revendus', w: 2, n: 200000, man: 1, money: 1, h: 'La liste de Randy paie le mieux.' },
  { k: 'kenton', c: 'Exploration', t: 'Épaves de Kenton', w: 1, n: 5, tot: 7, s: 60, sets: 'kenton', h: 'Compte par épave complète. Rapporte ensuite les trésors à Kenton.' },
  { k: 'card', c: 'Exploration', t: 'Séries de cartes', w: 1, n: 15, tot: 18, s: 40, sets: 'card', h: 'Compte par série complète. Mieux vaut finir le chapitre 3 avant : certaines portes et conteneurs sont fermés.' },
  { k: 'waink', c: 'Exploration', t: 'Emplacements WAiNK', w: 1, n: 100, tot: 108, s: 20, h: 'À pied, scanne avec le téléphone.' },
  { k: 'underwater', c: 'Exploration', t: 'Découvertes sous-marines', w: 1, n: 33, s: 120, wet: 1, h: 'Prends un bateau et une tenue de plongée.' },
  { k: 'magazine', c: 'Exploration', t: 'Magazines, livres et BD', w: 1, n: 30, tot: 34, s: 40, h: 'Un seul exemplaire de chaque titre suffit : cocher l\'un retire ses doubles de l\'itinéraire.' },
  { k: 'meditation', c: 'Exploration', t: 'Méditations', w: 1, n: 15, tot: 18, s: 240, u: 2, h: '8 lieux en plein air comptent double, une fois avec Jason et une fois avec Lucia. La séance chez Jason et l\'ascension comptent pour 1 chacune.' },
  { k: 'flamingo', c: 'Exploration', t: 'Flamants de blanche', w: 1, n: 100, tot: 125, s: 15, h: 'Bec noir et blanc. Ceux au bec jaune sont de simples décorations.' },
  { k: 'playlist', c: 'Exploration', t: 'Playlists uniques', w: 1, n: 2, s: 25, sets: 'playlist', h: 'Les 4 affiches de La Perle, et une seule au Vault.' },
  { k: 'style', c: 'Exploration', t: 'Styles découverts', w: 1, n: 70, tot: 79, s: 45, h: '45 magazines à scanner et 34 montres à ramasser.' },
  { k: 'race', c: 'Activités', t: 'Courses gagnées', w: 1, n: 30, tot: 40, s: 240 },
  { k: 'medal', c: 'Activités', t: 'Défis de course en or', w: 1, n: 10, tot: 13, s: 200, h: 'Seule la médaille d\'or compte.' },
  { k: 'range', c: 'Activités', t: 'Médailles d\'or de tir', w: 1, n: 42, man: 1, s: 600, h: 'Deux stands, Griffin et Rodgers Ranch. Saisis ici tes médailles d\'or.' },
  { k: 'game', c: 'Activités', t: 'Jeux vidéo joués', w: 1, n: 4, man: 1, s: 60, one: 1, h: 'Trois sur la console de la planque, et « Bang For Your Buck » sur une borne d\'arcade. Les lancer suffit.' },
  { k: 'pool', c: 'Activités', t: 'Adversaires de billard', w: 1, n: 5, tot: 7, s: 360 },
  { k: 'golf', c: 'Activités', t: 'Mini-golfs joués', w: 1, n: 2, tot: 3, s: 480 },
  { k: 'hoop', c: 'Activités', t: 'Paniers de basket', w: 1, n: 90, tot: 100, s: 35 },
  { k: 'drone', c: 'Activités', t: 'Contre-la-montre en drone', w: 1, n: 42, s: 150, h: 'Trois par lieu. Bats le temps des deux premiers pour ouvrir le troisième, qu\'il suffit de finir.' },
  { k: 'stunt', c: 'Activités', t: 'Cascades', w: 1, n: 300, tot: 397, s: 25, h: 'Sauts, passages sous les ponts, vols entre immeubles et base-jumps. Les ponts sont les plus rapides, en hélico.' },
  { k: 'challenge', c: 'Activités', t: 'Défis', w: 1, n: 70, tot: 80, man: 1, h: 'Menu Progression, puis Défis. À garder pour la fin : beaucoup se font tout seuls.' },
  { k: 'bret', c: 'Activités', t: 'Listes de chasse de Bret', w: 1, n: 15, s: 900, ch: 2, h: 'Avec Jason seulement. Zones approximatives : Bret marque les vraies zones dans le jeu.' },
  { k: 'vehicle', c: 'Découverte', t: 'Modèles de véhicules scannés', w: 1, n: 200, tot: 277, man: 1, h: 'Scanne le trafic dès le début. Les véhicules remarquables de la carte ne comptent pas ici.' },
  { k: 'weapon', c: 'Découverte', t: 'Armes standard', w: 1, n: 50, tot: 66, man: 1, h: 'Tenir une arme une fois suffit. Tu peux les acheter chez Ammu-Nation.' },
  { k: 'animal', c: 'Découverte', t: 'Animaux étudiés', w: 1, n: 100, tot: 255, man: 1, h: 'Aux jumelles, sans les chasser. Chaque race de chien et de chat compte.' },
];
const CARDSETS = { 'Vice City Flamingos': 24, 'Vice City Narcos': 24, 'Vice City Manatees': 24, 'Vice City Club De Futbol': 30, 'Liberty City Swingers': 24, 'Liberty City Penetrators': 24, 'Liberty City Wrath': 24, 'Los Santos Corkers': 24, 'Los Santos Panic': 24, 'Los Santos Pounders': 24, 'Backyard Wrestling': 12, 'Americas Next Top Hooker': 24, 'Delights': 18, 'Jack Of Hearts': 36, 'Nine1nine': 36, 'Legends Of Ratface': 36, 'Right Wing': 36, 'Ed Comics': 36 };
// noms des séries dans le menu Progression
const SETFR = { 'Vice City Club De Futbol': 'Vice City Club de Fútbol', 'Backyard Wrestling': 'Catch amateur', 'Americas Next Top Hooker': 'America\'s Next Top Hooker', 'Delights': 'Artistes du Delights', 'Jack Of Hearts': 'Danseuses du Jack of Hearts', 'Nine1nine': 'Danseuses du Nine1nine', 'Legends Of Ratface': 'Les légendes de Ratface', 'Right Wing': 'Right Wing : les héros de l\'Amérique', 'Ed Comics': 'Univers ED Comics' };
// page Statistiques, « Progression à 100 % » : libellé de chaque ligne, compteur (le total affiché est l'objectif)
const LINES = [['Tâches facultatives terminées', 'optional'], ['Opérations de gang terminées', 'gang'], ['Braquages de banque terminés entièrement', 'bank'], ['Braquages de bureaux de prêt terminés entièrement', 'payday'], ['Vols par effraction terminés entièrement', 'smash'], ['Braquages terminés entièrement', 'store'],
  ['Stupéfiants vendus', 'narco'], ['Bijoux vendus', 'jewel'], ['Billets marqués vendus', 'bills'], ['Chambres fortes forcées', 'vault'], ['Véhicules vendus', 'cars'], ['Emplacements de WAiNK scannés', 'waink'], ['Découvertes sous-marines', 'underwater'], ['Magazines, livres et BD trouvés', 'magazine'],
  ['Lieux de méditation terminés', 'meditation'], ['Flamants de blanche détruits', 'flamingo'], ['Styles découverts', 'style'], ['Courses uniques remportées', 'race'], ['Défis de courses - médailles d\'or', 'medal'], ['Stand de tir - médailles d\'or', 'range'], ['Jeux vidéo joués', 'game'], ['Adversaires vaincus au billard', 'pool'],
  ['Parcours de mini-golf utilisés', 'golf'], ['Paniers de basket-ball', 'hoop'], ['Contre-la-montre en drone terminés', 'drone'], ['Cascades effectuées', 'stunt'], ['Défis réussis', 'challenge'], ['Listes de chasse de Bret', 'bret'], ['Version de base de véhicules', 'vehicle'], ['Armes réglementaires', 'weapon'], ['Animaux', 'animal']];
// pages du menu Progression lues en photo : titre à l'écran, compteur, totaux affichés, ligne à prendre, chambres fortes
const PAGES = [['Points d\'intérêt', 'waink', [31]], ['Curiosités', 'waink', [35]], ['Sculptures', 'waink', [23]], ['Découvertes sous-marines', 'underwater', [33]], ['Magazines, livres et BD', 'magazine', [27]], ['Flamants de blanche', 'flamingo', [125]],
  ['Méditations', 'meditation', [18]], ['Styles découverts', 'style', [13, 15, 17, 34], 'sum'], ['Basket-ball', 'hoop', [100]], ['Billard', 'pool', [7]], ['Hit \'n\' Run VC', 'race', [9], 'low'], ['Animal Crackers', 'race', [8], 'low'], ['Thrillbilly Mud Club', 'race', [8], 'low'], ['Boone Speedway', 'race', [2], 'low'],
  ['Cascades', 'stunt', [130], 'end'], ['Sous les ponts', 'stunt', [202], 'end'], ['Vols sur la tranche', 'stunt', [40], 'end'], ['Base-jumps', 'stunt', [25], 'end'],
  ['Kingfishers', 'gang', [3], 'low'], ['Kolt & Associates', 'gang', [5], 'low'], ['M7', 'gang', [2], 'low'], ['La Polilla Negra', 'gang', [2], 'low'], ['Final Chapter', 'gang', [4], 'low'], ['San4San', 'gang', [5], 'low'], ['PTT Youngin$', 'gang', [2], 'low'], ['Les Guardia Brothers', 'gang', [3], 'low'], ['Criminels', 'gang', [13], 'low'],
  ['Supérettes', 'store', [72]], ['Débits de boisson', 'store', [14]], ['Fast-foods', 'store', [23]], ['Prêteurs sur gages', 'smash', [15]], ['Bijouteries', 'smash', [20]], ['Prêteurs sur salaire', 'payday', [7]],
  ['Banques Fleeca', 'bank', [8], 'last', 4], ['Banques Shorefront', 'bank', [6], 'last', 1], ['Lombank', 'bank', [6], 'last', 3], ['Banques Lombank', 'bank', [6], 'last', 3], ['Banques indépendantes', 'bank', [2], 'last']];
// types de lieux : nom, couleur, groupe
const KIND = {
  trophy: ['Lieux de trophées', '#b5179e', 'Trophées'], stranger: ['Inconnus à aider', '#5b6bd6', 'Trophées'], randy: ['Liste de Randy', '#c2571a', 'Trophées'],
  gang: ['Opérations de gangs', '#c8324a', 'Braquages'], bank: ['Banques', '#b8860b', 'Braquages'], payday: ['Prêteurs sur salaire', '#a8622a', 'Braquages'],
  smash: ['Smash \'n\' Grabs', '#e07b1a', 'Braquages'], store: ['Commerces', '#3d8fb5', 'Braquages'],
  card: ['Cartes', '#d99a00', 'Objets'], flamingo: ['Flamants de blanche', '#ef5f9a', 'Objets'], waink: ['Scans WAiNK', '#3f9e52', 'Objets'],
  magazine: ['Magazines et styles', '#9252c7', 'Objets'], bookswap: ['Échanges de livres', '#7a3fbe', 'Objets'], watch: ['Montres de luxe', '#6f7f8f', 'Objets'],
  playlist: ['Playlists uniques', '#d2583c', 'Objets'], underwater: ['Découvertes sous-marines', '#1f7fd0', 'Objets'], treasure: ['Trésors de Kenton', '#b98200', 'Objets'],
  hoop: ['Paniers de basket', '#ee7a12', 'Activités'], meditation: ['Méditations', '#2aa5c4', 'Activités'], race: ['Courses', '#0e9f7c', 'Activités'], medal: ['Défis de course', '#0b7f86', 'Activités'],
  drone: ['Courses de drones', '#4b8fb8', 'Activités'], range: ['Stands de tir', '#6b7480', 'Activités'], arcade: ['Bornes d\'arcade', '#7d74d8', 'Activités'], pool: ['Billard', '#2f7d5b', 'Activités'], golf: ['Mini-golfs', '#5b9a3c', 'Activités'], bret: ['Chasses de Bret', '#6d8a4c', 'Activités'],
  stunt: ['Sauts', '#dd3a5e', 'Cascades'], bridge: ['Sous les ponts', '#4361d8', 'Cascades'], knife: ['Entre les immeubles', '#3b7fe0', 'Cascades'], basejump: ['Base-jumps', '#5a55d6', 'Cascades'],
  spray: ['Pay \'n\' Spray', '#0a8a5f', 'Repères'], ammu: ['Armureries', '#c2202f', 'Repères'], mod: ['Ateliers de tuning', '#2458c9', 'Repères'], fence: ['Receleurs', '#2f7d32', 'Repères'], safehouse: ['Planques et garages', '#a06a00', 'Repères'], gym: ['Salles de sport', '#6a3fb5', 'Repères'],
  shop: ['Magasins de vêtements', '#c9357a', 'Repères'], shoes: ['Magasins de chaussures', '#b45a28', 'Repères'], salon: ['Coiffeurs', '#23808c', 'Repères'], tattoo: ['Tatoueurs', '#5f5a72', 'Repères'],
  gas: ['Stations-service', '#c65a00', 'Repères'], hospital: ['Hôpitaux', '#d0342c', 'Repères'], heli: ['Héliports et aéroports', '#2b6fa8', 'Repères'], marina: ['Marinas', '#1f7f90', 'Repères'],
  package: ['Colis cachés', '#d98a00', 'Hors platine'], meteorite: ['Météorites', '#a3218f', 'Hors platine'], loot: ['Coffres jaunes', '#c9a800', 'Hors platine'], safe: ['Coffres-forts', '#a88516', 'Hors platine'], scoop: ['Conteneurs SCOOP', '#e07400', 'Hors platine'],
  towatm: ['DAB remorquables', '#1f9e92', 'Hors platine'], doubloon: ['Doublons', '#b07f4a', 'Hors platine'], streetart: ['Street art Ahol', '#0a9f80', 'Hors platine'], mural: ['Fresques 1010', '#e04f7c', 'Hors platine'], bottle: ['Messages en bouteille', '#2d9fc0', 'Hors platine'],
  clothing: ['Vêtements', '#d86c6a', 'Hors platine'], weapon: ['Armes', '#8c3a2b', 'Hors platine'], vehicle: ['Véhicules remarquables', '#d21f72', 'Hors platine'], kittylab: ['Labos de Tyrone', '#a04fd0', 'Trophées'], easteregg: ['Easter eggs', '#6fa045', 'Hors platine'], fishing: ['Pêche', '#0f93b5', 'Hors platine'], mission: ['Missions secondaires', '#8a5bd0', 'Hors platine'],
};
// repères affichés d'office, dans les deux vues
const REPS = ['spray', 'ammu', 'mod', 'fence', 'safehouse', 'gym'];
const STOP = { bridge: 10, knife: 12, stunt: 45, basejump: 90, bookswap: 30 };
const AIRONLY = { bridge: 1, knife: 1 };
// objectif du trajet : une catégorie à la fois. « arm » : armes à ramasser, hors décompte du platine
const PRESET = [
  ['Tous les trophées', null], // tout ce qu'il reste, un coin de la carte après l'autre
  ['Flamants de blanche', ['flamingo']], ['Cartes à collectionner', ['card']], ['Emplacements WAiNK', ['waink']], ['Magazines et montres', ['magazine', 'style']], ['Affiches des playlists', ['playlist']], ['Sous l\'eau', ['underwater', 'kenton']],
  ['Armes à ramasser', ['arm']], ['Commerces', ['store']], ['Bijouteries', ['smash']], ['Banques', ['bank', 'payday']], ['Gangs', ['gang']],
  ['Méditations', ['meditation']], ['Courses', ['race', 'medal']], ['Drones', ['drone']], ['Paniers de basket', ['hoop']], ['Cascades', ['stunt']], ['Billard et mini-golf', ['pool', 'golf']], ['Chasses de Bret', ['bret']],
];
// lieux limités à certains chapitres : [premier, dernier]
const WINDOW = { 'pool-005': [3, 6], 'collectible-card-024': [3, 6], 'magazine-004': [3, 6], 'luxury-watch-042': [3, 6], 'side-mission-041': [2, 6], 'side-mission-042': [2, 6], 'strangers-011': [3, 6], 'magazine-026': [1, 1], 'magazine-027': [1, 1], 'book-swap-009': [2, 2], 'magazine-169': [5, 5], 'magazine-128': [5, 6], 'magazine-130': [4, 6], 'gang-operation-012': [5, 6], 'gang-operation-013': [5, 6], 'gang-operation-014': [5, 6], 'magazine-109': [3, 3], 'collectible-card-081': [1, 1], 'collectible-card-023': [3, 6], 'magazine-008': [1, 3], 'mini-golf-001': [1, 5], 'card-delights-002': [1, 2], 'magazine-040': [1, 1], 'magazine-041': [1, 1], 'meditation-002': [1, 1], 'waink-curiosity-039': [2, 6], 'magazine-056': [3, 3], 'magazine-057': [3, 3], 'magazine-058': [1, 1], 'magazine-116': [5, 6], 'race-009': [2, 6], 'race-010': [2, 6], 'race-011': [2, 6], 'race-012': [2, 6], 'race-013': [2, 6], 'race-014': [2, 6], 'race-015': [2, 6], 'race-018': [2, 6], 'race-019': [2, 6], 'race-020': [2, 6], 'race-021': [2, 6], 'race-022': [2, 6], 'race-023': [2, 6], 'race-025': [2, 6], 'race-039': [3, 6], 'race-040': [3, 6], 'race-041': [3, 6], 'race-042': [3, 6], 'race-043': [3, 6], 'race-044': [3, 6], 'race-045': [3, 6], 'race-046': [3, 6], 'race-047': [3, 6], 'magazine-045': [1, 1], 'card-vice-city-narcos-030': [3, 6], 'card-vice-city-flamingos-033': [3, 6], 'card-backyard-wrestling-025': [3, 6] };
// lieux qui demandent autre chose que d'y aller : jamais mis dans un trajet, l'explication est dans la fiche
const COND = {
  'luxury-watch-046': 'Attends d\'avoir rencontré Gene, l\'homme nu d\'Ocean Beach.',
  'luxury-watch-043': 'Le matin, seul, plutôt avec Lucia, et quand le chien est sur la plage. Va voir quand tu passes à côté.',
  'luxury-watch-050': 'Seulement quand le joueur de VR est chez lui. Tente ta chance quand tu passes à côté.',
  'card-americas-next-top-hooker-037': 'La maison ne s\'ouvre qu\'après plusieurs visites, d\'après des joueurs.',
  'card-vice-city-club-de-futbol-023': 'La cabane ne s\'ouvre qu\'après l\'énigme des deux e-mails, expliquée ci-dessous.',
  'basketball-037': 'Il faut un hélicoptère. Choisis ce mode de déplacement pour l\'avoir dans ton trajet.',
  'basketball-038': 'Il faut un hélicoptère. Choisis ce mode de déplacement pour l\'avoir dans ton trajet.',
  'basketball-039': 'Il faut un hélicoptère. Choisis ce mode de déplacement pour l\'avoir dans ton trajet.',
  'basketball-082': 'Il faut un hélicoptère. Choisis ce mode de déplacement pour l\'avoir dans ton trajet.',
  'basketball-083': 'Il faut un hélicoptère. Choisis ce mode de déplacement pour l\'avoir dans ton trajet.',
  'basketball-084': 'Il faut un hélicoptère. Choisis ce mode de déplacement pour l\'avoir dans ton trajet.',
  'basketball-085': 'Il faut un hélicoptère. Choisis ce mode de déplacement pour l\'avoir dans ton trajet.',
};
// courses d'un même départ, dans l'ordre où elles s'ouvrent
// drones : 14 lieux, trois courses dans l'ordre du jeu ; temps à battre des deux premières (la troisième, il suffit de la finir)
const VANS = [['Hamlet', '040 041 042', '1:31 1:26'], ['Watson Bay', '039 038 037', '1:27 1:34'], ['Capri', '030 029 028', '1:50 1:51'], ['Buckskin Swamp', '024 023 022', '1:24 1:40'], ['Balsero', '027 026 025', '1:29 1:27'], ['Centre-ville', '033 032 031', '1:47 2:01'], ['Dalton Island', '036 035 034', '1:53 1:16'], ['Vice Beach', '021 020 019', '1:30 1:41'], ['Waning Sands', '015 014 013', '1:39 1:57'], ['Ambrosia', '018 017 016', '2:03 2:02'], ['Port Gellhorn', '012 011 010', '1:28 1:12'], ['Draper Island', '009 008 007', '1:49 1:44'], ['Moreau Sawmill', '001 002 003', '1:03 1:21'], ['Millport', '006 005 004', '1:31 2:08']].map(v => [v[0], v[1].split(' '), v[2].split(' ')]);
const RACES = [['048', '049'], ['004', '005'], ['007', '006'], ['003', '002'], ['039', '040'], ['042', '041'], ['045', '044', '043'], ['047', '046'], ['052', '053'], ['016', '017'], ['023', '022', '021', '020', '019', '018'], ['011', '012'], ['031', '030', '029', '028', '027'], ['034', '033', '032'], ['038', '037', '035']];
// Gellhorn : les séries suivantes arrivent par SMS, un autre jour. [courses, à finir avant, phrase]
const STAGE = [[['055', '034', '033', '032'], ['031', '030', '029', '028', '027'], 'S\'ouvre par SMS, après la présentation et les quatre premières courses du Gellhorn Raceway.'], [['038', '037', '035'], ['034', '033', '032'], 'S\'ouvre par SMS, après les courses de superbikes du Gellhorn Raceway.']];
// épaves de Kenton : il en indique deux, puis trois quand tu retournes le voir, puis deux après sa dernière mission
const WRECKS = [['Nuestra Señora de la Ética Laxa', 'Nuestra Señora de la Noche'], ['Urca de Cinco Torres', 'Nuestra Señora Lujuriosa', 'Urca de Santa Sierra'], ['Bobcat Dive Site', 'Belpoint Strait']];
// mission qui débloque, quand elle est connue
const AFTER = { bank: '« Enquête de solvabilité »', payday: '« Enquête de solvabilité »', smash: '« Pause café »' };

/* accès aux lieux difficiles à rejoindre : t = consigne courte ; a = où se garer, w = passage à pied, m = repères à montrer sur la carte */
const ACCESS = {
  'meditation-001': { t: 'En bateau ou en hydroglisseur. Au bout du ponton, près de la tour de guet.' },
  'meditation-003': { t: 'En jet-ski ou en bateau. Sur le petit banc de sable, tout au nord.' },
  'meditation-004': { t: 'Au bout du chemin de terre, derrière le van hippie, côté rivière.' },
  'meditation-005': { t: 'Monte par le chemin en pente. Au bord de la falaise, près du tas de rochers rouges.' },
  'meditation-006': { t: 'Descends par le chemin de terre. Dans les ruines, juste à côté de la roue à eau.' },
  'meditation-007': { t: 'Gare-toi à la station Redshaw\'s, traverse la route, puis monte à pied à droite du panneau jusqu\'à la tour. La dalle est juste derrière.', a: [13245, 9412], w: [13279, 9371, 13320, 9290], m: [[13331, 9283, 'Tour'], [13245, 9412, 'Se garer ici']] },
  'meditation-008': { t: 'Par le petit chemin de terre au nord de la rivière. Face à la cascade.' },
  'meditation-009': { t: 'Longe la plage à pied jusqu\'aux rochers qui avancent dans l\'eau. Cherche la lanterne et les pierres empilées.' },
  'meditation-010': { t: 'En quad ou en tout-terrain. Au sommet, dans le cercle de pierres.' },
};
// équipement de plongée : lieux donnés par au moins deux sources (ou plusieurs relevés au même quai). [x, y, lieu, où regarder]
const TANK = [
  [14376, 22111, 'Bateau de Kenton, à Key Lento', 'Bouteilles jaunes à l\'arrière du bateau, ou sur le quai.'],
  [9805, 13236, 'Quai de Port Gellhorn', 'Quai en bois derrière la station-service, entre les caisses et le diable rouge.'],
  [8976, 15592, 'Quai au nord-ouest de Capri', 'Sur le quai le plus au nord-ouest.'],
  [11224, 19750, 'Marina de Watson Bay', 'Au milieu du quai.'],
  [10124, 22840, 'Quai de Southwind', 'Vers le bout du quai, près de la bouée de sauvetage.'],
  [13656, 8233, 'Quai de la Monroe River', 'Au sud de Hyde Island, près de l\'hélistation et de la rampe à bateaux.'],
  [17790, 16612, 'Quai de Vice Beach', 'Au bout du quai. Les quais voisins en ont souvent aussi.'],
];
// assez près de la surface pour une seule respiration : pas besoin de bouteille
const BREATH = ['easter-egg-015', 'easter-egg-022', 'easter-egg-023', 'underwater-001', 'underwater-002', 'underwater-007', 'underwater-009', 'underwater-010', 'underwater-015', 'underwater-016', 'underwater-019', 'underwater-022', 'underwater-023'];
