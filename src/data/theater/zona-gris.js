// @ts-check
// Situación inicial «Zona gris» (primavera de 2027, ficticia). Posiciones de bases aproximadas (±5 km).
// Las cantidades son una fracción jugable de las fuerzas reales (ver docs/taiwan/INVESTIGACION.md §4).

/** fuel: salidas que la base puede abastecer antes de necesitar reposición; turn: minutos entre salidas. */
export const BASES = [
  { id: 'hsinchu', side: 'tw', name: 'Hsinchu', lon: 120.94, lat: 24.82, air: { fck1: 12 }, fuel: 90, turn: 40 },
  { id: 'cck', side: 'tw', name: 'Ching Chuan Kang', lon: 120.62, lat: 24.26, air: { fck1: 16 }, fuel: 100, turn: 40 },
  { id: 'chiayi', side: 'tw', name: 'Chiayi', lon: 120.39, lat: 23.46, air: { f16v: 16 }, fuel: 110, turn: 45 },
  { id: 'hualien', side: 'tw', name: 'Hualien / Chiashan', lon: 121.61, lat: 24.02, air: { f16v: 16 }, fuel: 120, turn: 45 },
  { id: 'pingtung', side: 'tw', name: 'Pingtung', lon: 120.47, lat: 22.69, air: { e2k: 4, p3c: 8 }, fuel: 80, turn: 90 },
  // tramos de ruta preparados como pista, usados en los ejercicios Han Kuang (hay cinco; acá, dos)
  { id: 'jiadong', side: 'tw', name: 'Pista de ruta de Jiadong', lon: 120.55, lat: 22.42, air: {}, fuel: 20, turn: 75, road: true },
  { id: 'huatan', side: 'tw', name: 'Pista de ruta de Huatan', lon: 120.55, lat: 24.03, air: {}, fuel: 20, turn: 75, road: true },
  { id: 'zuoying', side: 'tw', name: 'Puerto de Zuoying (Kaohsiung)', lon: 120.24, lat: 22.68, air: {}, fuel: 40, turn: 360, port: true },
  { id: 'suao', side: 'tw', name: 'Puerto de Su-ao', lon: 121.88, lat: 24.59, air: {}, fuel: 30, turn: 360, port: true },
  { id: 'fuzhou', side: 'cn', name: 'Base de Fuzhou', lon: 119.31, lat: 25.95, air: { j16: 24, j10: 24, j16d: 6 }, fuel: 600, turn: 40 },
  { id: 'longtian', side: 'cn', name: 'Base de Longtian', lon: 119.46, lat: 25.57, air: { j20: 8 }, fuel: 200, turn: 50 },
  { id: 'shantou', side: 'cn', name: 'Base de Shantou', lon: 116.76, lat: 23.43, air: { j16: 24, h6: 8, y8: 6, kj500: 4, y9lg: 2 }, fuel: 500, turn: 60 },
  { id: 'ningbo', side: 'cn', name: 'Puerto de Ningbo', lon: 121.9, lat: 29.9, air: {}, fuel: 200, turn: 300, port: true },
];

/** Radares fijos. */
export const SITES = [
  { side: 'tw', type: 'radarTW', name: 'Radar de Leshan', lon: 121.07, lat: 24.51 },
  { side: 'tw', type: 'radarTW', name: 'Radar del sur', lon: 120.85, lat: 22.3 },
  { side: 'cn', type: 'radarCN', name: 'Radar de Pingtan', lon: 119.79, lat: 25.5 },
  { side: 'cn', type: 'radarCN', name: 'Radar de Dongshan', lon: 117.4, lat: 23.65 },
  { side: 'tw', type: 'samTW', name: 'Antiaérea Taipéi', lon: 121.5, lat: 25.02 },
  { side: 'tw', type: 'samTW', name: 'Antiaérea Taichung', lon: 120.66, lat: 24.2 },
  { side: 'tw', type: 'samTW', name: 'Antiaérea Kaohsiung', lon: 120.34, lat: 22.65 },
  { side: 'tw', type: 'costaTW', name: 'Costera norte', lon: 121.05, lat: 25.02 },
  { side: 'tw', type: 'costaTW', name: 'Costera sur', lon: 120.18, lat: 23.1 },
  { side: 'cn', type: 'samCN', name: 'HQ-9 Fuzhou', lon: 119.45, lat: 25.9 },
  { side: 'cn', type: 'samCN', name: 'HQ-9 Xiamen', lon: 118.1, lat: 24.55 },
];

/** Buques en el mar al empezar. home: puerto al que vuelven. */
export const SHIPS = [
  { side: 'tw', type: 'kidd', name: 'DDG Kee Lung', lon: 121.95, lat: 25.45, home: 'suao' },
  { side: 'tw', type: 'kang', name: 'FFG Kang Ding', lon: 119.9, lat: 23.0, home: 'zuoying' },
  { side: 'tw', type: 'kang', name: 'FFG Si Ning', lon: 122.2, lat: 23.4, home: 'suao' },
  { side: 'tw', type: 'tuo', name: 'PGG Tuo Chiang', lon: 120.6, lat: 25.2, home: 'suao' },
  { side: 'cn', type: 't052d', name: 'Tipo 052D (norte)', lon: 122.4, lat: 26.4, home: 'ningbo' },
  { side: 'cn', type: 't054a', name: 'Tipo 054A (estrecho)', lon: 119.4, lat: 24.3, home: 'ningbo' },
  { side: 'cn', type: 't055', name: 'Tipo 055 (este)', lon: 123.6, lat: 23.0, home: 'ningbo' },
  { side: 'cn', type: 't054a', name: 'Tipo 054A (sur)', lon: 119.3, lat: 21.8, home: 'ningbo' },
  { side: 'cn', type: 'ccg', name: 'Guardacostas 2501', lon: 120.3, lat: 25.6, home: 'ningbo' },
  { side: 'cn', type: 'ccg', name: 'Guardacostas 14603', lon: 118.6, lat: 24.3, home: 'ningbo' },
  { side: 'cn', type: 'milicia', name: 'Milicia A', lon: 119.6, lat: 23.6, home: 'ningbo' },
];

/** Puntos de referencia para el mapa. */
export const PLACES = [
  ['Taipéi', 121.54, 25.04], ['Taichung', 120.68, 24.15], ['Kaohsiung', 120.3, 22.62], ['Keelung', 121.74, 25.13],
  ['Kinmen', 118.32, 24.44], ['Matsu', 119.93, 26.16], ['Penghu', 119.58, 23.57], ['Pratas', 116.72, 20.7],
  ['Yonaguni', 123.0, 24.45], ['Ishigaki', 124.16, 24.34], ['Okinawa', 127.77, 26.36], ['Fuzhou', 119.3, 26.07],
  ['Xiamen', 118.09, 24.48], ['Shanghái', 121.47, 31.23], ['Hong Kong', 114.17, 22.32], ['Manila', 120.98, 14.6],
  ['Guam', 144.79, 13.45], ['Palaos', 134.5, 7.4], ['Iwo Jima', 141.32, 24.78], ['Tokio', 139.7, 35.68], ['Wake', 166.64, 19.28],
];

/** Cadenas de islas (trazado esquemático, [lon, lat]). */
export const CHAINS = [
  { n: '1ª', pts: [[141.3, 42.8], [139.7, 35.6], [130.5, 31.5], [127.8, 26.4], [123, 24.4], [121, 23.6], [121.8, 18.3], [119, 10], [115, 4]] },
  { n: '2ª', pts: [[139.7, 35.4], [142.2, 27], [141.3, 24.8], [145.7, 15.2], [144.8, 13.4], [134.5, 7.4], [131, 0]] },
  { n: '3ª', pts: [[178, 52], [179, 40], [177, 28], [166.6, 19.3], [172, 1]] },
];

/** Borde oriental de la zona de identificación de Taiwán que importa en la práctica: la línea media del estrecho. */
export const MEDIAN_LINE = [[122.0, 27.0], [119.55, 25.0], [118.0, 23.4]];
