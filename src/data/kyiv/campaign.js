// @ts-check
// Campaña «Kiev: que no se corte la luz». Cinco noches reales, con las cifras publicadas de cada una.
// Lo publicado: fecha, cantidades de `real` y sus fuentes. Lo estimado o de diseño: qué parte fue a cada
// blanco, rutas, horarios, posiciones y munición de la defensa, envíos y reparaciones.

/** Lo que se recupera solo cada central entre noches, que son meses (diseño). */
export const MEND = 0.15;

/** Centrales. hp: vida del juego, alta porque son complejos enteros y no un edificio (diseño); w: cuánto pesa en la luz de la ciudad (diseño). Trypillia: 50,13° N 30,75° E. */
export const SITES = [
  { id: 'chp5', type: 'infra', name: 'Central CHP-5', short: 'CHP-5', x: 40.3, y: 67.4, hp: 5000, w: 0.3, desc: 'Cogeneración, ~700 MW: luz y calefacción de buena parte de la ciudad.' },
  { id: 'chp6', type: 'infra', name: 'Central CHP-6', short: 'CHP-6', x: 46.9, y: 52, hp: 5000, w: 0.25, desc: 'Cogeneración, ~500 MW, margen izquierda.' },
  { id: 'dam', type: 'infra', name: 'Represa de Kiev', short: 'Represa', x: 36.3, y: 45.7, hp: 5000, w: 0.15, desc: 'Hidroeléctrica de Vyshhorod.' },
  { id: 'tpp', type: 'infra', name: 'Central de Trypillia', short: 'Trypillia', x: 53.1, y: 96.6, hp: 3500, w: 0.3, desc: 'Termoeléctrica a unos 40 km al sur de la ciudad, lejos del resto de la defensa.' },
];

/** Medios. from: noche en que se suman; ammo: disparos totales al llegar; free: se repone sola cada noche. */
export const ROSTER = [
  { id: 'ewr', type: 'ewr', name: 'Radar 3D', x: 30, y: 72, from: 1 },
  { id: 'p18', type: 'p18', name: 'Radar VHF', x: 52, y: 60, from: 1 },
  { id: 's300a', type: 's300', name: 'S-300 Norte', x: 42, y: 50, az: 45, from: 1, ammo: 20 },
  { id: 's300b', type: 's300', name: 'S-300 Sur', x: 41, y: 71, az: 95, from: 1, ammo: 20 },
  { id: 'buk', type: 'buk', name: 'Buk-1', x: 48, y: 60, from: 1, ammo: 16 },
  { id: 'mfg1', type: 'mfg', name: 'Grupo móvil 1', x: 45, y: 46, from: 1, free: true },
  { id: 'mfg2', type: 'mfg', name: 'Grupo móvil 2', x: 47, y: 68, from: 1, free: true },
  { id: 'patriot', type: 'patriot', name: 'Patriot-1', x: 36, y: 60, az: 40, from: 2, ammo: 24 },
  { id: 'irist', type: 'irist', name: 'IRIS-T-1', x: 37, y: 68, from: 2, ammo: 24 },
  { id: 'nasams', type: 'nasams', name: 'NASAMS-1', x: 45, y: 56, from: 2, ammo: 24 },
  { id: 'gepard', type: 'gepard', name: 'Gepard-1', x: 48, y: 50, from: 3, ammo: 40, free: true },
  { id: 'gepard2', type: 'gepard', name: 'Gepard-2', x: 43, y: 66, from: 3, ammo: 40, free: true },
  { id: 'mfg3', type: 'mfg', name: 'Grupo móvil 3', x: 54, y: 48, from: 3, free: true },
  { id: 'mfg4', type: 'mfg', name: 'Grupo móvil 4', x: 38, y: 42, from: 3, free: true },
];

/** Envíos entre noches (diseño). ammo: disparos por tipo; repair: parte de la central más dañada; unit: medio nuevo. */
export const SUPPLIES = {
  patriot: { name: '8 misiles Patriot', why: 'Lo único que para balísticos y Kinzhal.', ammo: { patriot: 8 } },
  medio: { name: '10 IRIS-T y 10 NASAMS', why: 'Lo mejor contra misiles de crucero.', ammo: { irist: 10, nasams: 10 } },
  sovietico: { name: '16 misiles S-300 y 8 Buk', why: 'Cubren lejos. Ya casi no se fabrican fuera de Rusia.', ammo: { s300: 8, buk: 8 } },
  reparar: { name: 'Cuadrillas de reparación', why: 'Recupera 40 % de la central más dañada.', repair: 0.4 },
  moviles: { name: 'Otro grupo móvil', why: 'Ametralladora y reflector: barato, y solo sirve contra drones.', unit: { type: 'mfg', name: 'Grupo móvil', x: 42, y: 60, free: true } },
};

/** picks: cuántos envíos se eligen antes de esa noche. real.killed null: no hay cifra confiable. */
export const NIGHTS = [
  { n: 1, date: '10 de octubre de 2022', title: 'La primera oleada', tod: 'dia', picks: 0, offer: [],
    brief: 'Hasta hoy la red eléctrica no era un blanco. Tenés baterías soviéticas, dos grupos móviles y ningún sistema occidental. Los S-300 solo ven un sector de 90°: si miran para el lado equivocado, no tiran. Y los misiles de crucero vuelan bajo: una batería lejos de su camino los ve tarde.',
    think: '¿Juntás las baterías cerca de una central o las repartís?',
    attack: 'Crucero y algunos Shahed',
    salvos: [
      { type: 'shahed', count: 5, interval: 40, tStart: 0, agl: 1200, pts: [[70, 20], [58, 40], [46.9, 52]], targetObj: 'Central CHP-6' },
      { type: 'kh101', count: 6, interval: 14, tStart: 500, agl: 50, pts: [[70, 70], [55, 72], [40.3, 67.4]], targetObj: 'Central CHP-5' },
      { type: 'kh101', count: 4, interval: 14, tStart: 560, agl: 50, pts: [[60, 0], [52, 30], [46.9, 52]], targetObj: 'Central CHP-6' },
      { type: 'kalibr', count: 4, interval: 12, tStart: 620, agl: 50, pts: [[45, 111], [42, 90], [40.3, 67.4]], targetObj: 'Central CHP-5' } ],
    real: { launched: 84, killed: 43, unit: 'misiles de crucero en todo el país', text: 'Ucrania contó 84 misiles de crucero y 24 drones en todo el país, y dijo haber derribado 43 misiles. Fue el comienzo de la campaña contra la energía. No se publicó cuántos iban a Kiev: acá son 14 misiles y 5 drones.' },
    sources: [['Ukrinform: 84 misiles, 43 derribados (Estado Mayor, 10/10/2022)', 'https://www.ukrinform.net/rubric-ato/3590171-enemy-fired-84-cruise-missiles-at-ukraine-43-of-them-shot-down-general-staff.html'], ['Ukrainska Pravda: 84 misiles y 24 drones', 'https://www.pravda.com.ua/eng/news/2022/10/10/7371207/']] },
  { n: 2, date: '16 de mayo de 2023', title: 'Los Kinzhal', tod: 'noche', picks: 1, offer: ['patriot', 'medio', 'sovietico', 'reparar'],
    brief: 'Llegaron Patriot, IRIS-T y NASAMS. Rusia lo sabe y quiere demostrar que el Kinzhal no se puede parar. Los balísticos caen casi en vertical y a varias veces la velocidad del sonido: solo el Patriot llega.',
    think: 'El Patriot mira hacia un sector y cubre poco contra balísticos. ¿A quién deja afuera?',
    attack: 'Kinzhal, balísticos y Kalibr casi a la vez',
    salvos: [
      { type: 'shahed', count: 6, interval: 30, tStart: 0, agl: 1500, pts: [[70, 30], [58, 45], [46.9, 52]], targetObj: 'Central CHP-6' },
      { type: 'kalibr', count: 9, interval: 9, sync: true, tArrive: 1100, agl: 50, pts: [[40, 111], [38, 90], [40.3, 67.4]], targetObj: 'Central CHP-5' },
      { type: 'isk_m', count: 3, interval: 15, sync: true, tArrive: 1110, launchDist: 350, maneuver: true, decoys: false, pts: [[70, 0], [46.9, 52]], targetObj: 'Central CHP-6' },
      { type: 'kinzhal', count: 3, interval: 12, sync: true, tArrive: 1120, launchDist: 450, pts: [[70, 20], [40.3, 67.4]], targetObj: 'Central CHP-5' },
      { type: 'kinzhal', count: 3, interval: 12, sync: true, tArrive: 1125, launchDist: 450, pts: [[70, 10], [36, 60]], targetUnit: 'Patriot-1' } ],
    real: { launched: 18, killed: 18, unit: 'misiles', text: 'La Fuerza Aérea ucraniana dijo haber derribado los 18: 6 Kinzhal, 9 Kalibr y 3 balísticos, además de 6 Shahed. Rusia afirmó haberle pegado a un Patriot; un funcionario de EE. UU. habló de daños probables, no de una destrucción. Las cantidades del juego son las publicadas.' },
    sources: [['Ukrainska Pravda: 6 Kinzhal, 9 Kalibr y 3 balísticos (16/05/2023)', 'https://pravda.com.ua/eng/news/2023/05/16/7402373'], ['Kyiv Independent: 18 misiles', 'https://kyivindependent.com/air-defense-downs-18-missiles/']] },
  { n: 3, date: '25 de noviembre de 2023', title: 'La noche de los drones', tod: 'noche', picks: 2, offer: ['patriot', 'medio', 'sovietico', 'reparar', 'moviles'],
    brief: 'Vienen decenas de Shahed durante horas, casi todos hacia la capital. Cada uno cuesta decenas de miles de dólares; un misil Patriot, millones. Si gastás los caros hoy, te van a faltar mañana. Llegaron dos Gepard y dos grupos móviles.',
    think: 'Poné las ametralladoras y los Gepard en el camino de los drones, y guardá los misiles.',
    attack: 'Solo drones, muchos',
    salvos: [
      { type: 'shahed', count: 22, interval: 32, tStart: 0, agl: 900, pts: [[70, 25], [58, 40], [46.9, 52]], targetObj: 'Central CHP-6' },
      { type: 'shahed', count: 22, interval: 32, tStart: 300, agl: 1200, pts: [[45, 0], [40, 28], [36.3, 45.7]], targetObj: 'Represa de Kiev' },
      { type: 'shahed', count: 22, interval: 32, tStart: 600, agl: 1000, pts: [[70, 75], [55, 70], [40.3, 67.4]], targetObj: 'Central CHP-5' } ],
    real: { launched: 75, killed: 71, unit: 'drones en todo el país', text: 'Fue el mayor ataque de drones hasta esa fecha: 75 lanzados y 74 derribados según el primer parte, corregido después a 71. En la zona de Kiev se contaron 66 derribos: esa es la cantidad que vuela en el juego. Unas 17.000 personas quedaron sin luz por unas horas.' },
    sources: [['Ukrainska Pravda: 75 drones, 71 derribados', 'https://www.pravda.com.ua/eng/news/2023/11/25/7430307'], ['AP / PBS: 66 en Kiev y su región; 17.000 sin luz', 'https://www.pbs.org/newshour/world/ukraine-says-russia-launched-its-largest-drone-attack-on-kyiv-since-the-start-of-the-invasion']] },
  { n: 4, date: '2 de enero de 2024', title: 'Todo a la vez', tod: 'noche', picks: 2, offer: ['patriot', 'medio', 'sovietico', 'reparar', 'moviles'],
    brief: 'La oleada más pesada: crucero desde varios lados y balísticos al final, cuando las baterías están ocupadas o recargando. Recargar un Patriot lleva unos 40 minutos: lo que cuenta es lo que ya está listo.',
    think: 'Los de crucero llegan primero. Que no te vacíen lo que necesitás para los Kinzhal.',
    attack: 'Crucero en masa y Kinzhal al final',
    salvos: [
      { type: 'kh101', count: 8, interval: 9, sync: true, tArrive: 1300, agl: 45, pts: [[0, 40], [20, 55], [40.3, 67.4]], targetObj: 'Central CHP-5' },
      { type: 'kh101', count: 7, interval: 9, sync: true, tArrive: 1330, agl: 45, pts: [[70, 40], [60, 48], [46.9, 52]], targetObj: 'Central CHP-6' },
      { type: 'kh101', count: 5, interval: 9, sync: true, tArrive: 1360, agl: 45, pts: [[30, 0], [34, 25], [36.3, 45.7]], targetObj: 'Represa de Kiev' },
      { type: 'kinzhal', count: 2, interval: 15, sync: true, tArrive: 1420, launchDist: 450, pts: [[70, 20], [40.3, 67.4]], targetObj: 'Central CHP-5' },
      { type: 'kinzhal', count: 1, interval: 15, sync: true, tArrive: 1430, launchDist: 450, pts: [[70, 20], [46.9, 52]], targetObj: 'Central CHP-6' } ],
    real: { launched: 99, killed: 72, unit: 'misiles en todo el país', text: 'Ucrania contó 99 misiles y dijo haber derribado 72, entre ellos los 10 Kinzhal; la mayoría, sobre Kiev. En el juego vuela más o menos un tercio (20 de crucero y 3 Kinzhal), porque acá también manejás una parte de las baterías reales.' },
    sources: [['Ukrainska Pravda: 99 misiles, 72 derribados', 'https://pravda.com.ua/eng/news/2024/01/2/7435501'], ['Kyiv Independent: detalle por tipo', 'https://kyivindependent.com/air-force-ukraine-downs-72-russian-missiles']] },
  { n: 5, date: '11 de abril de 2024', title: 'Trypillia', tod: 'noche', picks: 1, offer: ['medio', 'sovietico', 'reparar'],
    brief: 'Los envíos se frenaron: no hay misiles Patriot nuevos. Los informes hablan de un ataque a las centrales de la región, y Trypillia queda a 40 km de tus baterías. Todo lo que mandes al sur deja descubierta la ciudad.',
    think: '¿La defendés con lo que te queda o la das por perdida?',
    attack: 'Crucero contra Trypillia y un golpe a la ciudad',
    salvos: [
      { type: 'kh101', count: 11, interval: 11, tStart: 200, agl: 45, pts: [[70, 80], [62, 90], [53.1, 96.6]], targetObj: 'Central de Trypillia' },
      { type: 'shahed', count: 8, interval: 30, tStart: 0, agl: 1200, pts: [[70, 25], [58, 40], [46.9, 52]], targetObj: 'Central CHP-6' },
      { type: 'kinzhal', count: 2, interval: 15, tStart: 500, launchDist: 450, pts: [[70, 20], [40.3, 67.4]], targetObj: 'Central CHP-5' } ],
    real: { launched: 11, killed: 7, unit: 'misiles contra Trypillia', text: 'Según Zelenski, contra Trypillia fueron 11 misiles: derribaron los primeros 7 y los otros 4 destruyeron la central, porque se habían quedado sin misiles. Es su versión: Reuters no pudo verificarla y otra fuente habla de 5 Kh-69. El juego no tiene el Kh-69 y usa el Kh-101. El golpe simultáneo a la ciudad es de diseño.' },
    sources: [['Kyiv Independent: «cero misiles» (16/04/2024)', 'https://kyivindependent.com/russia-destroys-key-kyiv-oblast-power-plant-since-ukraine-ran-out-of-missiles-for-its-defense-zelensky-says'], ['Euromaidan Press: cinco Kh-69', 'https://euromaidanpress.com/2024/04/16/zelenskyy-ukraine-ran-out-of-missiles-to-protect-trypilska-station/']] },
];

/** Finales según la luz que queda (0–1), de mayor a menor. */
export const ENDINGS = /** @type {[number, string, string][]} */ ([
  [0.75, 'La ciudad siguió con luz', 'Hubo cortes, pero las centrales aguantaron. Mejor que lo que pasó de verdad.'],
  [0.45, 'Cortes por turnos', 'La ciudad funciona unas horas por día. Es lo más parecido a lo que vivió Kiev.'],
  [0.15, 'Invierno a oscuras', 'Quedan pocas centrales en pie. Hospitales y bombas de agua dependen de generadores.'],
  [0, 'Apagón', 'No queda generación propia. La ciudad vive de lo que le mandan de afuera.'],
]);
