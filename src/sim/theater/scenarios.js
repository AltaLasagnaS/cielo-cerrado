// @ts-check
// Puesta en escena de las misiones 6 a 14 y de las de China. Posiciones y cantidades: diseño del juego.
import { addUnit } from './world.js';
import { addPatrolMission } from './orders.js';
import { setupLanding } from './landing.js';
import { addCarrier } from './carriers.js';
import { ALLIED_BASES, ALLIED_SITES, JAPAN_FLEET } from '../../data/theater/allies.js';

const put = (w, type, side, lon, lat, radius = 20, extra = {}) => addUnit(w, type, side, { lon, lat }, { home: side === 'cn' ? 'ningbo' : 'zuoying', order: { kind: 'patrulla', lon, lat, radius }, ...extra });

/** Convoy de cada misión: cantidad, separación (s), salidas, destinos y nombre. */
export const EXTRA_CONVOY = {
  m6: { n: 3, every: 1800, from: [[116.9, 20.8]], to: [[120.22, 22.55]], name: 'Transporte' },
  m7: { n: 4, every: 1800, from: [[119.55, 23.6], [121.0, 25.5]], to: [[118.45, 24.35], [119.98, 26.08]], name: 'Transporte' },
  m13: { n: 5, every: 3600, from: [[123.4, 19.6]], to: [[120.26, 22.45]], name: 'Mercante aliado' },
  c5: { n: 8, every: 3 * 3600, from: [[123.9, 23.6], [119.0, 20.4]], to: [[121.9, 24.55], [120.24, 22.55]], name: 'Mercante' },
  c1: { n: 6, every: 2.2 * 3600, from: [[118.9, 20.9], [123.6, 22.6]], to: [[120.24, 22.55], [121.9, 24.55]], name: 'Metanero' },
};

/** Grupo de portaaviones: el buque y su escolta alrededor. */
function group(w, type, side, lon, lat, escorts, name, order) {
  const home = side === 'cn' ? 'ningbo' : 'suao', ally = side === 'tw';
  const cv = addCarrier(w, type, side, { lon, lat }, { home, ally, order: order || { kind: 'patrulla', lon, lat, radius: 30 }, ...(name ? { name } : {}) });
  escorts.forEach((t, i) => addUnit(w, t, side, { lon: lon + [0.12, -0.12, 0, 0][i], lat: lat + [0, 0, 0.12, -0.12][i] }, { home, ally, order: { kind: 'escoltar', target: cv.id }, ...(t === 'burke' ? { name: `DDG de EE. UU. ${i + 1}` } : t === 'maya' ? { name: 'DDG Maya (Japón)' } : {}) }));
  return cv;
}

export function setupScenario(w, camp) {
  const m = w.mission;
  if (m === 'm6') { put(w, 'ccg', 'cn', 117.2, 20.9); put(w, 'kidd', 'tw', 117.1, 20.9, 8, { name: 'DDG Su Ao' }); put(w, 'kang', 'tw', 116.9, 21.0, 8, { name: 'FFG Cheng Kung' }); }
  if (m === 'm7') { put(w, 't054a', 'cn', 118.9, 24.1); put(w, 't054a', 'cn', 120.2, 26.3); put(w, 't052d', 'cn', 118.7, 23.9); put(w, 'ccg', 'cn', 118.9, 24.0); put(w, 'kidd', 'tw', 119.6, 23.7, 8, { name: 'DDG Ma Kong' }); put(w, 'kidd', 'tw', 121.0, 25.6, 8, { name: 'DDG Tso Ying' }); }
  // una batería móvil que China no tiene ubicada hasta que tira; Taiwán tiene bastantes más de las tres que se ven
  if (m === 'm8') put(w, 'samTW', 'tw', 121.62, 24.62, 0, { name: 'Batería móvil de Yilan', order: null, mobile: true });
  if (m === 'm9') for (const u of w.units) if (u.type === 'samTW') u.ammo = { ...u.ammo, pac3: 16 };
  if (m === 'm10' || m === 'm11' || m === 'm12' || m === 'c2') {
    setupLanding(w, m === 'm12' ? 'puerto' : 'norte', camp?.reserve || 0);
    for (const [type, lon, lat] of /** @type {[string,number,number][]} */ ([['t052d', 120.5, 25.55], ['t052d', 121.3, 25.6], ['t054a', 120.1, 25.2], ['t054a', 121.6, 25.55], ['t055', 120.9, 25.45], ['t052d', 120.8, 25.7]])) put(w, type, 'cn', lon, lat, 12);
    w.auto.reserve = false;
  }
  if (m === 'm13') { put(w, 'kidd', 'tw', 123.2, 19.8, 8, { name: 'DDG aliado' }); put(w, 'kang', 'tw', 123.5, 19.4, 8, { name: 'FFG aliada' }); put(w, 'yuan', 'cn', 121.9, 20.3, 30); if (!camp?.usIn) put(w, 'yuan', 'cn', 121.3, 21.2, 25); put(w, 'virginia', 'tw', 122.4, 20.0, 30, { name: 'SSN aliado' });
    // si EE. UU. está en la guerra viene un portaaviones suyo, y China adelanta el Shandong
    if (camp?.usIn) { w.stock.df21d = 16; group(w, 'shandong', 'cn', 124.6, 21.9, ['t052d', 't054a']); group(w, 'cvn', 'tw', 128.4, 20.2, ['burke', 'burke', 'burke'], 'Portaaviones de EE. UU.'); }
  }
  if (m === 'm14') {
    w.refuge = 'tinian'; w.stock.df26 = 60;   // el grueso de los DF-26 va contra Guam (valor de diseño)
    w.bases.push({ id: 'tinian', side: 'tw', name: 'Tinian (pista dispersa)', lon: 145.63, lat: 15.0, air: {}, fuel: 60, turn: 60, ready: [], closedUntil: 0, hits: 0 });
    put(w, 'thaad', 'tw', 144.88, 13.58, 0, { name: 'THAAD de Guam', order: null, ally: true });
    w.bases.push({ id: 'guam', side: 'tw', name: 'Base de Andersen (Guam)', lon: 144.93, lat: 13.58, air: { f16v: 24, p3c: 8 }, fuel: 200, turn: 45, ready: [], closedUntil: 0, hits: 0 });
    put(w, 'samTW', 'tw', 144.9, 13.55, 0, { name: 'Defensa antimisil de Guam', order: null, ally: true });
  }
  if (m === 'c1') {
    w.units = w.units.filter(u => u.side !== 'cn' || u.type === 'ccg' || u.type === 'radarCN' || u.type === 'samCN').filter(u => !['kidd', 'tuo', 'kang'].includes(u.type));
    for (const [lon, lat] of [[119.6, 21.4], [119.9, 22.1], [122.8, 23.0], [122.6, 24.2]]) put(w, 'ccg', 'cn', lon, lat, 10, { name: 'Guardacostas' });
    for (const [lon, lat, name] of /** @type {[number,number,string][]} */ ([[120.0, 22.4, 'CG Kaohsiung'], [122.1, 24.3, 'CG Yilan']])) put(w, 'cga', 'tw', lon, lat, 10, { name });
  }
  if (m === 'c4') { w.stock = { ...w.stock, df15: 24, df16: 8, cj10: 12, pch191: 16 }; w.bases.find(b => b.id === 'fuzhou').air.j16d = 12; }
  // la isla espera el golpe con cazas patrullando (foe: el jugador no ve estas órdenes)
  if (m === 'c4') for (const [baseId, type, lon, lat] of /** @type {[string,string,number,number][]} */ ([['hualien', 'f16v', 120.7, 24.8], ['chiayi', 'f16v', 120.0, 23.5]])) addPatrolMission(w, { baseId, type, n: 2, lon, lat }).foe = true;
  if (m === 'c5') {
    w.mines.push({ lon: 120.1, lat: 22.45, r: 12, density: 0.35, side: 'cn' });
    for (const [type, lon, lat] of /** @type {[string,number,number][]} */ ([['yuan', 122.8, 24.2], ['yuan', 119.6, 21.5], ['yuan', 122.9, 23.6], ['shang', 120.2, 21.3], ['yuan', 123.3, 24.9], ['yuan', 119.2, 21.0]])) put(w, type, 'cn', lon, lat, 25);
    for (const [lon, lat, name] of /** @type {[number,number,string][]} */ ([[122.3, 24.4, 'SS Hai Lung'], [120.3, 21.9, 'SS Hai Hu']])) put(w, 'hailung', 'tw', lon, lat, 20, { name });
  }
  if (m === 'c6' || m === 'pacifico') {
    group(w, 'cvn', 'tw', 130.4, 20.6, ['burke', 'burke', 'burke', 'maya'], 'Portaaviones de EE. UU.', m === 'c6' ? { kind: 'patrulla', lon: 129, lat: 21, radius: 60 } : null);
    group(w, 'shandong', 'cn', 123.6, 20.6, ['t055', 't052d', 't054a']);
    group(w, 'fujian', 'cn', 123.9, 22.4, ['t055', 't052d', 't054a']);
    put(w, 'virginia', 'tw', 126.2, 20.6, 40, { name: 'SSN de EE. UU.' }); put(w, 'shang', 'cn', 126.6, 21.8, 40);
    w.stock.df21d = m === 'c6' ? 24 : 8;
    // el EA-37B viene de Guam; en el duelo, además, China usa el suyo
    w.bases.push({ id: 'guam', side: 'tw', ally: true, name: 'Base de Andersen (Guam)', lon: 144.93, lat: 13.58, air: { ea37: 2 }, fuel: 40, turn: 90, ready: [], closedUntil: 0, hits: 0 });
    if (m === 'c6') addPatrolMission(w, { baseId: 'guam', type: 'ea37', n: 1, lon: 128.6, lat: 20.6 }).foe = true;
    else put(w, 'y9lg', 'cn', 123.6, 21.4, 25, { home: 'shantou', jam: true });   // ya en el aire: cruzar desde Shantou lo pondría sobre la antiaérea de la isla
  }
  if (m === 'c3') w.units = w.units.filter(u => u.type !== 'milicia' && u.type !== 'ccg');
  // si EE. UU. ya entró, hay un submarino suyo en el estrecho y ataques desde lejos
  if (camp?.usIn && w.n >= 8 && m !== 'm14') {
    w.allies = { next: 2 * 3600, every: 6 * 3600, n: 5 };
    if (camp.japan) {
      for (const b of ALLIED_BASES) w.bases.push({ ...b, air: { ...b.air }, ready: [], closedUntil: 0, hits: 0 });
      for (const s of JAPAN_FLEET) put(w, s.type, 'tw', s.lon, s.lat, 15, { name: s.name, home: 'suao', ally: true });
      for (const s of ALLIED_SITES) addUnit(w, s.type, 'tw', s, { name: s.name, ally: true, ...(s.alt ? { alt: s.alt } : {}) });
    }
    if (w.landing) put(w, 'virginia', 'tw', 120.2, 24.9, 20, { name: 'SSN de EE. UU.' });
  }
  // aviones dispersados de antemano: parte empieza en los refugios
  if (camp?.dispersed && w.n >= 8) {
    const h = w.bases.find(b => b.id === 'hualien');
    for (const id of ['chiayi', 'cck']) { const b = w.bases.find(x => x.id === id); for (const t of Object.keys(b.air)) { const k = Math.floor(b.air[t] / 2); b.air[t] -= k; h.air[t] = (h.air[t] || 0) + k; } }
  }
  // en el desembarco, China patrulla por arriba de la flota
  if (w.landing && w.player === 'tw') addPatrolMission(w, { baseId: 'hualien', type: 'f16v', n: 2, lon: 121.5, lat: 24.8, name: 'Cobertura' });
}

