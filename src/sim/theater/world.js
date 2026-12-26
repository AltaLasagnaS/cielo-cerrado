// @ts-check
// Estado del teatro: unidades, bases, pistas e informes. Sin DOM.
// El azar sale de un generador con semilla propio (util/rng.js#seeded): no toca el de las guardias.
import { seeded } from '../../util/rng.js';
import { PLATFORMS } from '../../data/theater/platforms.js';
import { BASES, SITES, SHIPS } from '../../data/theater/zona-gris.js';
import { LOADS, HULL, CN_STOCK, LONG_RUNWAY } from '../../data/theater/weapons.js';
import { DEPOT } from '../../data/theater/logistics.js';
import { MISSIONS, FREE, CHINA } from '../../data/theater/missions.js';

export const SIDES = { tw: 'Taiwán', cn: 'China', nt: 'Neutral' };
/** Inicio: 12 de abril de 2027, 06:00 hora de Taipéi. */
export const START = Date.UTC(2027, 3, 11, 22, 0, 0);

/** @param {number} [seed] @param {string} [mode] 'gris', 'guerra' o una misión ('m1'…) */
export function createWorld(seed = 1, mode = 'gris') {
  const rng = seeded(seed), def = MISSIONS[mode] || FREE[mode] || CHINA[mode] || FREE.gris;
  const w = {
    seed, rng, t: 0, nextId: 1,
    /** bando que maneja el jugador */ player: def.player || 'tw',
    /** @type {any} */ landing: null, /** @type {any} */ allies: null,
    /** base a la que conviene sacar los aviones */ refuge: 'hualien',
    mission: mode, n: def.n, hours: def.hours, war: def.war, rules: { raids: def.raids, strikes: def.strikes, bombers: def.bombers, surface: def.surface !== false },
    /** @type {any[]} campos minados */ mines: [], over: false,
    /** automatismos que activa el jugador */ auto: { qra: false, escort: false },
    /** @type {any} */ convoy: null, /** @type {string[]} */ sunk: [], /** @type {any[]} */ startAir: [],
    /** armas: 'restringidas' = solo con orden; la defensa contra misiles siempre actúa */
    roe: { tw: 'libres', cn: 'libres' },
    /** @type {any[]} misiles en vuelo */ salvos: [],
    stock: { ...CN_STOCK },
    /** munición de reposición de Taiwán */ depot: { ...DEPOT },
    /** @type {any[]} pérdidas con su causa, para el análisis final */ kills: [],
    losses: { tw: { air: 0, ships: 0, sites: 0, ground: 0, fired: 0 }, cn: { air: 0, ships: 0, sites: 0, ground: 0, fired: 0 }, civil: 0, intercepted: 0 },
    /** @type {any[]} */ units: [],
    bases: BASES.map(b => ({ ...b, air: { ...b.air }, ready: [], closedUntil: 0, hits: 0 })),
    /** pistas por bando: lo que cada uno cree saber */
    tracks: { tw: new Map(), cn: new Map() }, seq: { tw: 0, cn: 0 },
    /** @type {any[]} */ reports: [],
    /** @type {any[]} */ log: [],
    /** @type {any[]} */ missions: [],
    /** @type {any[]} */ events: [],
    // intención de EE. UU.: oculta para el jugador, fija desde la semilla
    us: { intent: ['entra', 'duda', 'no'][Math.floor(rng() * 3)], sharing: 1, asked: 0, nextSignal: 40 * 60, seen: 0 },
    stats: { subsSunk: {}, intrusions: 0, intrudersId: 0, crashed: 0, identified: 0, sorties: 0, reportsTrue: 0, reportsFalse: 0 },
  };
  for (const s of SITES) addUnit(w, s.type, s.side, s, { name: s.name });
  // los buques ya están de ronda alrededor de donde empiezan
  for (const s of SHIPS.filter(s => s.side === 'tw' || (def.surface !== false && !def.landing))) addUnit(w, s.type, s.side, s, { name: s.name, home: s.home, hdg: Math.floor(rng() * 360), order: { kind: 'patrulla', lon: s.lon, lat: s.lat, radius: 15 } });
  return w;
}

/** @param {any} w @param {string} type @param {string} side @param {{lon:number,lat:number}} pos @param {any} [extra] */
export function addUnit(w, type, side, pos, extra = {}) {
  const p = PLATFORMS[type];
  const u = {
    id: w.nextId++, type, side, name: p.name, lon: pos.lon, lat: pos.lat, hdg: 0, kmh: p.kind === 'site' ? 0 : p.kmh,
    alt: p.alt, n: 1, fuel: 1, hp: HULL[type] || 1, ammo: LOADS[type] && p.kind !== 'air' ? { ...LOADS[type] } : {}, cool: {}, radar: p.radarKm > 0, order: null, home: null, dead: false, ...extra,
  };
  w.units.push(u);
  return u;
}

/** Hasta cuándo está cerrada una base para ese avión: los grandes necesitan la pista entera, sin ningún corte. */
export const closedFor = (b, type) => LONG_RUNWAY.includes(type) ? Math.max(b.closedUntil, b.cutUntil || 0) : b.closedUntil;
export const platform = u => PLATFORMS[u.type];
export const unitById = (w, id) => w.units.find(u => u.id === id);
export const baseById = (w, id) => w.bases.find(b => b.id === id);

/** Anota en el parte del jugador (bando tw). */
export function note(w, text, level = 'info') {
  w.log.push({ t: w.t, text, level });
  if (w.log.length > 250) w.log.shift();
}
/** Evento para la interfaz (pausa automática). */
export const emit = (w, kind, text, ref) => w.events.push({ kind, text, ref, t: w.t });

/** Hora local de Taipéi como texto «D+1 06:05». */
export function clockText(t) {
  const d = new Date(START + t * 1000 + 8 * 3600e3), p = n => String(n).padStart(2, '0');
  return `D+${Math.floor((t + 6 * 3600) / 86400)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
