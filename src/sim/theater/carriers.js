// @ts-check
// Portaaviones: un buque con una base que se mueve con él. Si lo hunden, se pierden los aviones a bordo y los
// que estén volando buscan otra pista. Acá también vive lo que hacen solos y el rastreo por satélite.
import { distKm, destination, bearing } from '../../physics/geo.js';
import { AIR_WINGS, LOADS } from '../../data/theater/weapons.js';
import { addUnit, platform, unitById, note, emit } from './world.js';
import { launch, patrol, escort, strike, shadow, goHome, available } from './orders.js';
import { fire } from './combat.js';

const SAT_S = 90 * 60, SAT_ERR_KM = 25;
const SCRAMBLE_KM = 450;
const FIGHTERS = ['fa18', 'j35', 'j15'];
export const isCarrier = u => platform(u).role === 'portaaviones';
export const deckOf = (w, u) => w.bases.find(b => b.ship === u.id);

/** Suma un portaaviones con su grupo aéreo. */
export function addCarrier(w, type, side, pos, extra = {}) {
  const u = addUnit(w, type, side, pos, extra), a = AIR_WINGS[type];
  w.bases.push({ id: `cv${u.id}`, ship: u.id, side, ally: side === 'tw', name: u.name, lon: u.lon, lat: u.lat, air: { ...a.air }, arms: { ...a.arms }, fuel: a.fuel, turn: a.turn, ready: [], closedUntil: 0, hits: 0 });
  return u;
}

/** Los impactos cortan las operaciones de cubierta; con más de la mitad del daño, hasta el final. */
export function deckHit(w, u, hits, hull) {
  const b = deckOf(w, u); if (!b) return;
  b.hits += hits;
  b.closedUntil = u.hp < hull / 2 ? Infinity : Math.max(b.closedUntil, w.t) + hits * 2 * 3600;
  if (u.hp < hull / 2) w.stats.deckOut = { ...w.stats.deckOut, [u.side]: (w.stats.deckOut?.[u.side] || 0) + (b.out ? 0 : 1) }, b.out = true;
  if (u.side === w.player) { note(w, `${u.name}: cubierta fuera de servicio${b.out ? ' por el resto de la batalla' : ''}.`, 'alerta'); emit(w, 'base', `Impactos en ${u.name}`, b.id); }
}

function lose(w, b) {
  const n = Object.values(b.air).reduce((s, k) => s + k, 0);
  for (const [type, k] of Object.entries(b.air)) if (k) w.kills.push({ t: w.t, side: b.side, type, name: `a bordo, ${b.name}`, n: k, by: 'hundimiento del portaaviones', troops: 0, ground: true, home: b.id });
  w.losses[b.side].ground += n;
  if (!b.out) w.stats.deckOut = { ...w.stats.deckOut, [b.side]: (w.stats.deckOut?.[b.side] || 0) + 1 };
  if (b.side === w.player) note(w, `Con ${b.name} se pierden ${n} aviones.`, 'alerta');
  w.bases = w.bases.filter(x => x !== b);
  w.missions = w.missions.filter(m => m.baseId !== b.id);
  for (const u of w.units) if (u.home === b.id && !u.dead) { u.home = null; goHome(w, u); }
}

/** Cada satélite pasa cada hora y media y ubica a los portaaviones con unos 25 km de error. */
function satellites(w) {
  for (const u of w.units) {
    if (u.dead || !isCarrier(u)) continue;
    const side = u.side === 'tw' ? 'cn' : 'tw', tracks = w.tracks[side], old = tracks.get(u.id);
    if (old && w.t - old.seen < 600) continue;
    const p = destination(u, w.rng() * 360, w.rng() * SAT_ERR_KM), code = old?.code || `S-${String(++w.seq[side]).padStart(2, '0')}`;
    tracks.set(u.id, { ...old, id: u.id, code, kind: 'sea', first: old?.first ?? w.t, intruder: false, level: Math.max(1, old?.level || 0), side: u.side, label: platform(u).name, lon: p.lon, lat: p.lat, hdg: u.hdg, kmh: null, seen: w.t, how: 'satélite', err: SAT_ERR_KM });
    if (side === w.player) note(w, `Satélite: ${platform(u).name} cerca de ${code}.`, 'alerta');
  }
}

/** El grupo aéreo cuando nadie lo maneja: un avión radar, una patrulla de caza y ataques con escolta electrónica. */
function airWing(w, b) {
  const foe = b.side === 'tw' ? 'cn' : 'tw', up = w.units.filter(u => u.home === b.id && !u.dead && u.order?.kind !== 'volver');
  const seen = [...w.tracks[b.side]].filter(([, t]) => t.kind === 'sea' && t.side === foe && !t.only && w.t - t.seen < 2400).map(([id, t]) => ({ id, t, d: distKm(b, t) })).sort((x, y) => (/Portaaviones/.test(y.t.label || '') ? 400 : 0) - (/Portaaviones/.test(x.t.label || '') ? 400 : 0) + x.d - y.d);
  const front = seen[0] ? bearing(b, seen[0].t) : b.side === 'tw' ? 280 : 90;
  const post = km => destination(b, front, km);
  for (const eye of ['e2d', 'kj600']) if (b.air[eye] && !up.some(u => u.type === eye)) { const u = launch(w, b.id, eye, 1); if (u) patrol(u, post(60), 30); }
  const fighter = FIGHTERS.find(t => available(w, b, t) >= 2);
  if (fighter && !up.some(u => u.role === 'aire' && FIGHTERS.includes(u.type) && u.order?.kind === 'patrulla')) { const u = launch(w, b.id, fighter, 2); if (u) patrol(u, post(110), 35); }
  // lo que se ve venir por aire se sale a buscar: cuatro cazas por contacto, sin vaciar la cubierta
  const busy = new Set(up.map(u => u.order?.target));
  for (const [id, t] of w.tracks[b.side]) {
    if (up.filter(u => u.order?.kind === 'seguir').length >= 3) break;
    if (t.kind !== 'air' || t.only || t.side !== foe || busy.has(id) || w.t - t.seen > 300 || distKm(b, t) > SCRAMBLE_KM) continue;
    const type = FIGHTERS.find(k => available(w, b, k) >= 4), u = type && launch(w, b.id, type, 4);
    if (u) shadow(u, id);
  }
  if (w.t < (b.nextStrike || 6000) || !w.auto.strike && b.side === w.player) return;
  const type = FIGHTERS.find(t => LOADS[t]?.antibuque && available(w, b, t) >= 6), goal = seen.find(x => x.d < 1000);
  if (!type || !goal) return;
  b.nextStrike = w.t + 3 * 3600;
  let lead = null;
  for (let i = 0; i < 2; i++) { const u = launch(w, b.id, type, 4, 'antibuque'); if (u) { strike(u, goal.id); lead ||= u; } }
  for (const j of ['ea18g', 'j15d']) if (lead && available(w, b, j) >= 2) { const u = launch(w, b.id, j, 2); if (u) escort(u, lead.id); }
  if (lead && b.side === w.player) note(w, `${b.name}: sale un ataque contra ${goal.t.code}.`);
}

/** Balísticos antibuque desde el continente contra un portaaviones que se acaba de ubicar. */
function ballisticStrike(w) {
  if (w.player === 'cn' || !w.stock.df21d || w.t < (w.nextAsbm || 3600)) return;
  const [id, t] = [...w.tracks.cn].find(([, x]) => /Portaaviones/.test(x.label || '') && w.t - x.seen < 900) || [];
  if (id === undefined || distKm(t, ASBM_SITE) > 1500) return;
  const n = Math.min(8, w.stock.df21d);
  w.stock.df21d -= n; w.nextAsbm = w.t + 3 * 3600;
  fire(w, { side: 'cn', from: ASBM_SITE, weapon: 'df21d', n, target: { kind: 'unit', id, lon: t.lon, lat: t.lat } });
}
/** Lanzadores de antibuque balístico (zona ficticia, tierra adentro). */
export const ASBM_SITE = { lon: 116.6, lat: 25.2 };

export function runCarriers(w) {
  const decks = w.bases.filter(b => b.ship);
  if (!decks.length) return;
  for (const b of decks) {
    const u = unitById(w, b.ship);
    if (!u || u.dead) { lose(w, b); continue; }
    b.lon = u.lon; b.lat = u.lat;
    for (const x of w.units) if (x.order?.kind === 'volver' && x.order.base === b.id) { x.order.lon = u.lon; x.order.lat = u.lat; }
  }
  for (const u of w.units) if (!u.order && !u.dead && platform(u).naval && !(u.side === w.player && !w.auto.wing)) goHome(w, u);
  if (!w.war) return;
  if (w.t % SAT_S === 0) satellites(w);
  if (w.t % 600) return;
  for (const b of w.bases) if (b.ship && b.closedUntil <= w.t && (b.side !== w.player || w.auto.wing)) airWing(w, b);
  ballisticStrike(w);
}
