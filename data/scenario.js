// Escenari de l'F1: trama de l'Eixample, avisos, víctimes i zones de l'hospital (spec 003).
// Coordenades en metres: x cap a l'est (Besòs), z cap al sud (mar). Carrer i a x = i·P; carrer j a z = j·P.
export const BLOCK = 113.3, STREET = 20, P = BLOCK + STREET, CHAMFER = 14;
export const COLS = 6, ROWS = 5; // illes jugables
// Carrers mar-muntanya (x creixent cap al Besòs) i Llobregat-Besòs (z creixent cap al mar).
export const VSTREETS = ['Sicília', 'Sardenya', 'Marina', 'Lepant', 'Padilla', 'Castillejos', 'Cartagena'];
export const HSTREETS = ['Rosselló', 'Provença', 'Mallorca', 'València', 'Aragó', 'Consell de Cent'];
// Illa de la Sagrada Família (entre Sardenya i Marina, Provença i Mallorca).
export const SAGRADA = { col: 1, row: 1 };
// Esplanada de les Glòries amb l'hospital de campanya, a l'est de Cartagena.
export const GLORIES = { x0: COLS * P + STREET / 2, x1: COLS * P + 220, z0: -STREET / 2, z1: ROWS * P + STREET / 2 };
export const HOSPITAL = { x: COLS * P + 120, z: 2.5 * P, door: { x: COLS * P + 52, z: 2.5 * P }, r: 34 };
export const START_POS = { x: COLS * P + 40, z: 2.5 * P - 40, heading: -Math.PI / 2 }; // mirant a l'oest
export const BOUNDS = { x0: -STREET / 2 + 2, x1: GLORIES.x1 - 4, z0: -STREET / 2 + 2, z1: ROWS * P + STREET / 2 - 2 };

// Zona vermella: Provença entre Lepant i Padilla (bloc esfondrat, Bombers treballant). Tram del graf tallat.
export const RED_ZONE = { x0: 3 * P + STREET / 2, x1: 4 * P - STREET / 2, z0: P - STREET / 2, z1: P + STREET / 2, edge: [[3, 1], [4, 1]],
  label: 'Provença entre Lepant i Padilla · bloc esfondrat' };

export const START_CLOCK = 6 * 3600; // H+06:00:00 (fase secundària)

// Zones de l'hospital de campanya (diapositives 32, 38–40).
export const COLORS = {
  red: { n: 'Vermell', s: 'V', shape: '■', hex: '#C62828', zone: 'reanim', pri: 'Immediat · tractament i evacuació medicalitzada' },
  yellow: { n: 'Groc', s: 'G', shape: '▲', hex: '#E0A800', zone: 'obs', pri: 'Diferible · tractament precoç' },
  green: { n: 'Verd', s: 'Vd', shape: '●', hex: '#2E7D32', zone: 'lleus', pri: 'Lleu · tractament diferit' },
  black: { n: 'Negre', s: 'N', shape: '✕', hex: '#1B1B1B', zone: 'cadav', pri: 'Mort · sense tractament ni evacuació' }
};
export const COLOR_KEYS = ['red', 'yellow', 'green', 'black'];
export const ZONES = {
  reanim: 'PMA · Estabilització (SVA)',
  obs: 'PMA · Observació i tractament precoç',
  lleus: 'PMA · Lleus i espera',
  cadav: 'Dipòsit de cadàvers'
};
export const TAGS = { canell: 'Al canell', turmell: 'Al turmell', roba: 'A la roba' };

// Avisos (no lineals). `at`: segons des de l'inici en què la ràdio els anuncia.
// 15 casos START (3 verds, 3 grocs, 7 vermells, 2 negres). Cada víctima: arquetip clínic fix (categoria START garantida);
// noms, edats i constants varien amb la llavor. `bleed`: hemorràgia que cal comprimir (maniobra immediata).
export const INCIDENTS = [
  { id: 'metro', at: 4, x: 2 * P - 34, z: P, kind: 'metro', title: 'Boca de metro de Sagrada Família', where: 'Provença amb Marina',
    call: 'Avís 1. Boca de metro de Sagrada Família, Provença amb Marina: persones ferides a la sortida de l\'estació.',
    victims: [
      { arch: 'walker', sex: 'f', age: [24, 38], lang: 'es', injury: 'Ferida sagnant a l\'avantbraç', desc: 'S\'acosta caminant amb el braç embolicat amb una bufanda.', sayWalk: 'Sí, sí, puedo andar. Solo es el brazo.' },
      { arch: 'rr_high', sex: 'm', age: [40, 62], injury: 'Contusió toràcica (l\'ha atrapat la gentada a l\'escala)', desc: 'Estirat a terra, respira molt de pressa i es queixa del pit.', sayWalk: 'No puc… no puc aixecar-me…', sayObey: 'Sí… et sento… (et prem la mà)', deadline: 540 }
    ] },
  { id: 'facana', at: 40, x: 3 * P + 36, z: 2 * P, kind: 'facade', title: 'Façana caiguda', where: 'Mallorca amb Lepant',
    call: 'Avís 2. Mallorca amb Lepant: ha caigut part d\'una façana sobre la vorera. Tres víctimes.',
    victims: [
      { arch: 'yellow_frac', sex: 'm', age: [19, 30], injury: 'Cuixa deformada (possible fractura de fèmur)', desc: 'Assegut a terra, pàl·lid però parla bé i sap on és.', sayWalk: 'No puc, la cama no m\'aguanta!', sayObey: 'D\'acord, ja està. (et prem la mà)' },
      { arch: 'no_pulse', sex: 'f', age: [45, 66], bleed: true, injury: 'Ferida profunda a la cuixa per un vidre; sagna molt', desc: 'Estirada, suada i molt pàl·lida. Respon fluix. Té els texans xops de sang.', sayWalk: '…no… no puc…', sayObey: 'Sí… (et prem la mà, sense força)', deadline: 720 },
      { arch: 'dead', sex: 'm', age: [70, 84], injury: 'Colgat per la runa de la façana', desc: 'Mig colgat sota els maons. No es mou.', sayWalk: '', sayObey: '' }
    ] },
  { id: 'cotxe', at: 95, x: P + 34, z: 4 * P, kind: 'car', title: 'Cotxes aixafats per runa', where: 'Aragó amb Sardenya',
    call: 'Avís 3. Aragó amb Sardenya: un balcó ha caigut sobre dos cotxes. Tres persones ferides.',
    victims: [
      { arch: 'airway_red', sex: 'm', age: [55, 72], injury: 'Traumatisme cranial; inconscient al seient', desc: 'No es mou ni sembla que respiri.', sayWalk: '', sayObey: '', deadline: 900 },
      { arch: 'yellow_tce', sex: 'f', age: [30, 50], injury: 'Cop al cap i talls a la cara', desc: 'Els veïns l\'han ajudat a sortir del cotxe. Asseguda a terra, conscient i orientada.', sayWalk: 'Em fan molt de mal les cames, no em puc aixecar.', sayObey: 'Sí, entesa. (et prem la mà)', worsens: true },
      { arch: 'no_obey', sex: 'm', age: [18, 28], injury: 'Traumatisme cranial; desorientat', desc: 'Estirat al costat del cotxe, obre els ulls però no respon amb sentit.', sayWalk: '(murmura paraules sense sentit)', sayObey: '(no fa cas: no et prem la mà)', deadline: 1080 }
    ] },
  { id: 'escola', at: 150, x: 4 * P, z: 3 * P + 38, kind: 'school', title: 'Escola amb el pati esquerdat', where: 'Padilla amb València',
    call: 'Avís 4. Escola de Padilla amb València: el conserge, una mestra i una alumna ferits al pati.',
    victims: [
      { arch: 'walker', sex: 'f', age: [13, 16], injury: 'Rascades a les cames i molt espantada', desc: 'Camina plorant cap a tu.', sayWalk: 'Puc caminar… on és la meva mare?' },
      { arch: 'dead', sex: 'm', age: [58, 66], injury: 'Atrapat sota un mur del pati', desc: 'Immòbil sota la runa. No respira.', sayWalk: '', sayObey: '' },
      { arch: 'crt_red', sex: 'f', age: [34, 52], injury: 'Cama atrapada per una biga durant molta estona', desc: 'La mestra. Està pàl·lida, freda i suada, però contesta.', sayWalk: 'No puc moure la cama…', sayObey: 'Sí… (et prem la mà)', deadline: 1200 }
    ] },
  // Avisos que apareixen amb les rèpliques (at: null → els activa la rèplica).
  { id: 'bar', at: null, x: 0, z: 3 * P + 40, kind: 'facade', title: 'Bar amb el sostre esfondrat', where: 'Sicília amb València',
    call: 'Avís 5. Després de la rèplica, s\'ha esfondrat el sostre d\'un bar a Sicília amb València. Dues persones ferides.',
    victims: [
      { arch: 'yellow_tce', sex: 'm', age: [62, 78], lang: 'es', injury: 'Ferida al cap i dolor al maluc', desc: 'Assegut a terra, adolorit i espantat; contesta bé i sap on és.', sayWalk: 'No me puedo levantar, me duele mucho la cadera.', sayObey: 'Sí, sí… (te aprieta la mano)', worsens: true },
      { arch: 'walker', sex: 'f', age: [20, 34], injury: 'Talls lleus a les mans', desc: 'Camina i ajuda els altres clients.', sayWalk: 'Estic bé, puc caminar. Ajudeu el senyor!' }
    ] },
  { id: 'farmacia', at: null, x: 5 * P + 36, z: 2 * P, kind: 'car', title: 'Farmàcia amb l\'aparador trencat', where: 'Mallorca amb Castillejos',
    call: 'Avís 6. Mallorca amb Castillejos: la segona rèplica ha fet caure l\'aparador i les prestatgeries d\'una farmàcia. Dues víctimes.',
    victims: [
      { arch: 'rr_high', sex: 'f', age: [50, 68], lang: 'es', injury: 'Talls profunds al tòrax per vidres', desc: 'Estirada, respira molt de pressa i angoixada.', sayWalk: 'No… no puedo respirar bien…', sayObey: 'Sí… (te aprieta la mano)', deadline: 1260 },
      { arch: 'no_obey', sex: 'm', age: [28, 45], injury: 'Cop al cap amb una prestatgeria', desc: 'El farmacèutic. Té els ulls oberts, però està confús i no entén el que li dius.', sayWalk: '(gemega i no s\'aixeca)', sayObey: '(et mira però no et prem la mà)', deadline: 1500 }
    ] }
];

// Arquetips clínics: rangs de constants que garanteixen la categoria START.
export const ARCH = {
  walker: { walks: true, breathes: true, rr: [14, 24], radial: true, crt: [1, 1.5], obeys: true, spo2: [96, 99], hr: [80, 110] },
  rr_high: { walks: false, breathes: true, rr: [32, 40], radial: true, crt: [1, 1.5], obeys: true, spo2: [90, 94], hr: [110, 130] },
  yellow_frac: { walks: false, breathes: true, rr: [16, 26], radial: true, crt: [1, 1.5], obeys: true, spo2: [95, 99], hr: [95, 118] },
  no_pulse: { walks: false, breathes: true, rr: [20, 28], radial: false, crt: [3, 4], obeys: true, spo2: [91, 95], hr: [125, 145] },
  crt_red: { walks: false, breathes: true, rr: [18, 26], radial: true, crt: [2.5, 3.5], obeys: true, spo2: [93, 96], hr: [112, 128] },
  airway_red: { walks: false, breathes: false, airway: true, rr: [10, 14], radial: true, crt: [1.5, 1.5], obeys: false, spo2: [0, 0], hr: [55, 70] }, // sense respirar, el pulsioxímetre no llegeix
  yellow_tce: { walks: false, breathes: true, rr: [14, 22], radial: true, crt: [1, 1.5], obeys: true, spo2: [96, 99], hr: [85, 105] },
  no_obey: { walks: false, breathes: true, rr: [16, 24], radial: true, crt: [1, 1.5], obeys: false, spo2: [95, 98], hr: [60, 80] },
  dead: { walks: false, breathes: false, airway: false, rr: [0, 0], radial: false, crt: [0, 0], obeys: false, spo2: [0, 0], hr: [0, 0] }
};
// Estat en què queda una víctima vermella si no arriba a temps (empitjora fins a la parada).
// Empitjorament d'un groc amb TCE al PMA (retriatge): deixa d'obeir ordres i respira més de pressa.
export const WORSENED = { obeys: false, rr: 26, hr: 58, spo2: 93 };
export const RETRIAGE_AFTER = 240; // s des del lliurament al PMA
export const DETERIORATED = { walks: false, breathes: false, airway: false, rr: 0, radial: false, crt: 0, obeys: false, spo2: 0, hr: 0 };

export const NAMES = {
  f: ['Laia', 'Marta', 'Núria', 'Fatima', 'Lucía', 'Montse', 'Aina', 'Carmen', 'Yasmin', 'Pilar', 'Irene', 'Mei'],
  m: ['Jordi', 'Pau', 'Ahmed', 'Javier', 'Oriol', 'Miquel', 'Carlos', 'Iker', 'Raül', 'Enric', 'Bilal', 'Sergi']
};

// Comunicacions (SEM Catalunya). CECOS: Centre Coordinador del SEM (assigna avisos i destinacions; trucades 061/112).
// CECAT: Centre de Coordinació Operativa de Catalunya (Protecció Civil; SISMICAT, rèpliques, talls i zones).
// PMA: Punt Mèdic Avançat de l'Àrea Sanitària de les Glòries (triatge i estabilització).
export const UNIT = 'SVB Glòries 1';
export const SENDERS = {
  CECOS: { n: 'CECOS', full: 'Centre Coordinador del SEM', cls: 'cecos' },
  CECAT: { n: 'CECAT', full: 'Centre de Coordinació Operativa de Catalunya', cls: 'cecat' },
  PMA: { n: 'PMA Glòries', full: 'Punt Mèdic Avançat · Àrea Sanitària', cls: 'pma' },
  Companya: { n: 'Company/a', full: 'Tècnic/a de la teva SVB', cls: 'mate' },
  Tu: { n: 'Tu', full: '', cls: 'me' }
};
export const RADIO = {
  start: [
    ['CECAT', 'SISMICAT activat. Terratrèmol de magnitud 6,1 a les 06:42. H+6: fase secundària. Prioritat sanitària: transport sanitari i hospital de campanya.'],
    ['CECOS', `${'SVB Glòries 1'}, l'Àrea Sanitària de les Glòries és operativa: feu el triatge a bord i porteu-hi les víctimes; el PMA les estabilitza. Sant Pau i el Clínic estan saturats: tots els trasllats, al PMA de les Glòries.`],
    ['CECAT', 'Bombers treballen a Provença entre Lepant i Padilla. Zona vermella: només rescat. No hi entreu.']
  ],
  redZone: ['CECAT', 'SVB Glòries 1, sou dins la zona vermella! Només hi treballen els equips de rescat. Sortiu-ne ara.'],
  hospital: ['PMA', 'Rebut. Les rebem segons el color que els heu posat i les passem a la seva zona.'],
  allDone: ['CECOS', 'SVB Glòries 1, no queden avisos pendents a la vostra zona. Bona feina: tanqueu l\'operació i feu el balanç.']
};

// Uniforme del TES (avatar), segons la foto de referència del professor (17-12-2026): jaqueta groc fluorescent amb la part
// baixa, el coll i els avantbraços taronja fluorescent i bandes reflectants; pantaló blau marí amb bandes; botes negres.
// Ambulàncies: carrosseria groga amb franja de quadres vermells i grocs i estrella de la vida blava (referència del professor).
export const UNIFORM = {
  jacket: '#f2e800',     // groc fluorescent
  shoulders: '#ff6a13',  // taronja fluorescent (coll, part baixa i avantbraços)
  reflect: '#d6dade',    // bandes reflectants
  trousers: '#1b2333',   // pantaló blau marí
  boots: '#121212',
  label: 'SEM'
};
export const AVATARS = {
  f: { n: 'TES noia', hair: '#3b2a20', skin: '#e2b48f', ponytail: true },
  m: { n: 'TES noi', hair: '#2a1f18', skin: '#c99672', ponytail: false }
};

// Rèpliques: avisos del CECAT, carrers tallats per runa (tram del graf) i, de vegades, un avís nou.
export const AFTERSHOCKS = [
  { at: 330, mag: '4,3', cut: [[3, 3], [3, 4]], x: 3 * P, z: 3.5 * P, street: 'Lepant entre València i Aragó', spawn: 'bar' },
  { at: 720, mag: '3,9', cut: [[4, 2], [5, 2]], x: 4.5 * P, z: 2 * P, street: 'Mallorca entre Padilla i Castillejos', spawn: 'farmacia' }
];
