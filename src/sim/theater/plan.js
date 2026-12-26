// @ts-check
// El plan chino en la guerra. Decide con lo que China sabe: sus pistas (w.tracks.cn), de qué bases ve
// despegar aviones y lo que muestran las pasadas de satélite después de cada oleada. No mira la verdad.
import { distKm } from '../../physics/geo.js';
import { fire } from './combat.js';
import { platform, unitById, baseById, note } from './world.js';
import { launch, patrol, escort, strike, sead, goHome, ashmRange } from './orders.js';
import { ASBM_SITE } from './carriers.js';
import { WEAPONS } from '../../data/theater/weapons.js';

/** Costa de Fujian, frente a Taiwán (posición de diseño). */
const ROCKET_SITE = { lon: 118.9, lat: 25.1 };
const FIXED = ['samTW', 'radarTW', 'costaTW'];
const SAT_PASS = 3 * 3600;   // cada cuánto actualiza lo que cree sobre pistas y baterías

export const newPlan = () => ({ /** @type {any[]} */ queue: [], /** @type {Record<string, number>} */ activity: {},
  /** cuándo cree que reabre cada pista */ /** @type {Record<string, number>} */ reopen: {}, /** @type {number[]} */ dead: [], nextSat: SAT_PASS, nextCap: 0, nextSead: 600, nextJam: 1200 });

/** Lo que China va aprendiendo: actividad por base y daño según el satélite. */
function learn(w) {
  const p = w.red.plan;
  if (w.t % 600 === 0) for (const tr of w.tracks.cn.values()) {
    if (tr.kind !== 'air' || tr.side !== 'tw' || tr.from) continue;
    const b = w.bases.filter(x => x.side === 'tw' && !x.port && !x.ship).sort((a, c) => distKm(a, tr) - distKm(c, tr))[0];
    tr.from = b?.id || 'nada'; if (!b) continue;
    if (distKm(b, tr) < 90) p.activity[b.id] = (p.activity[b.id] || 0) + 1;
  }
  if (w.t < p.nextSat) return;
  p.nextSat = w.t + SAT_PASS;
  for (const b of w.bases) if (b.side === 'tw') { p.reopen[b.id] = b.closedUntil > w.t ? w.t + (b.closedUntil - w.t) * (0.6 + w.rng() * 0.8) : 0; p.activity[b.id] = (p.activity[b.id] || 0) * 0.6; }
  p.dead = w.red.sites.filter(id => !unitById(w, id) && w.rng() < 0.85);
}

/** Blancos fijos por valor: primero la antiaérea y las pistas que cree abiertas y activas. */
function targets(w) {
  const p = w.red.plan, out = [];
  for (const b of w.bases) if (b.side === 'tw' && !b.port && !b.ally && !b.ship && b.id !== 'guam' && (!b.road || p.activity[b.id] >= 1)) out.push({ kind: 'base', id: b.id, lon: b.lon, lat: b.lat, v: (p.reopen[b.id] || 0) > w.t + 1800 ? 0.5 : 2.5 + Math.min(2, p.activity[b.id] || 0) });
  for (const s of w.red.known) if (!p.dead.includes(s.id)) out.push({ kind: 'unit', id: s.id, lon: s.lon, lat: s.lat, v: s.type === 'samTW' ? 3 : 2 });
  return out.map(t => ({ ...t, v: t.v * (0.4 + w.rng() * 1.2) })).sort((a, b) => b.v - a.v);
}

/** Oleada: los crucero salen antes para llegar junto con los balísticos y saturar la defensa. */
export function strikeWave(w, list = targets(w).slice(0, w.t < 600 ? 10 : 5)) {   // la primera es la más grande
  const shots = [];
  // los estudios no se ponen de acuerdo (Stimson: pistas; Anderson y Press: aviones). China reparte: a la base que
  // ya cree cerrada le tira a los aviones, que no pueden irse; a las demás, sobre todo a la pista
  const aims = Object.fromEntries(list.filter(t => t.kind === 'base').map(t => [t.id, w.rng() < ((w.red.plan.reopen[t.id] || 0) > w.t ? 0.8 : 0.3) ? 'aviones' : 'pista']));
  for (const { kind, id, lon, lat } of list) for (const [weapon, n] of /** @type {[string,number][]} */ ([['df15', 4], ['df16', 2], ['cj10', 3], ['pch191', 4]])) {
    if (weapon === 'pch191' && kind !== 'base') continue;   // los cohetes van a los aeródromos (Stimson 2026)
    if (w.rng() < 0.45) continue;
    const k = Math.min(n, w.stock[weapon] || 0);
    // lanzadores en el continente; los cohetes, de menos alcance, desde la costa de Fujian
    const from = weapon === 'pch191' ? ROCKET_SITE : { lon: 117.3 + w.rng(), lat: 24.8 + w.rng() * 2 };
    if (!k || distKm(from, { lon, lat }) > WEAPONS[weapon].km) continue;
    w.stock[weapon] -= k;
    const target = { kind, id, lon, lat, ...(kind === 'base' ? { aim: aims[id] } : {}) };
    shots.push({ from, weapon, n: k, target, time: distKm(from, target) / WEAPONS[weapon].kmh * 3600 });
  }
  const last = Math.max(0, ...shots.map(s => s.time));
  for (const s of shots) w.red.plan.queue.push({ at: w.t + last - s.time, kind: 'misil', ...s });
}

/** Paquete contra buques: bombarderos y cazas con antibuque que tiran a la vez, con escolta aérea. */
export function navalPackage(w) {
  // solo contra lo que sus sensores están viendo; los mercantes y lo grande primero
  const seen = [...w.tracks.cn].filter(([, t]) => t.kind === 'sea' && t.side === 'tw' && !t.only && w.t - t.seen < 1800);
  const cargo = seen.filter(([id]) => w.convoy?.ids.includes(id)), list = cargo.length ? cargo : seen;
  if (!list.length) return;
  const [id, tr] = list[Math.floor(w.rng() * list.length)];
  const parts = /** @type {[string,string,number][]} */ ([['shantou', 'h6', 2], ['fuzhou', 'j16', 4]]).map(([base, type, n]) => {
    const wp = WEAPONS[type === 'h6' ? 'yj12' : 'yj83'], d = distKm(baseById(w, base), tr);
    return { kind: 'buques', base, type, n, target: id, time: Math.max(0, d - wp.km * 0.8) / platform({ type }).kmh * 3600 + Math.min(d, wp.km * 0.8) / wp.kmh * 3600 };
  });
  // no siempre va todo: a veces solo los bombarderos o solo los cazas
  const go = w.rng() < 0.4 ? parts : [parts[w.rng() < 0.5 ? 0 : 1]], last = Math.max(...go.map(x => x.time));
  for (const x of go) w.red.plan.queue.push({ ...x, at: w.t + last - x.time });
}

/** Una pareja de J-16D contra un radar o batería que cree en pie, con caza de escolta. */
export function seadPackage(w, id) {
  const list = (w.player === 'cn' ? w.known : w.red.known).filter(k => ['samTW', 'radarTW'].includes(k.type) && (id === undefined ? !w.red.plan.dead.includes(k.id) : k.id === id));
  const goal = list[Math.floor(w.rng() * list.length)];
  const u = goal && launch(w, 'fuzhou', 'j16d', 2, 'sead');
  if (!u) return null;
  sead(u, goal);
  const e = launch(w, 'fuzhou', 'j10', 2); if (e) escort(e, u.id);
  return u;
}

function run(w, x) {
  if (x.kind === 'misil') { fire(w, { side: 'cn', from: x.from, weapon: x.weapon, n: x.n, target: x.target }); return; }
  const u = launch(w, x.base, x.type, x.n, 'antibuque');
  if (!u) return;
  strike(u, x.target);
  if (x.type === 'h6') { const e = launch(w, 'fuzhou', 'j10', 2); if (e) escort(e, u.id); }
}

/** Adónde mandar la próxima salida de cazas: a los aviones que le ven todo, a cubrir la flota o a rondar. */
export function sweepPoint(w) {
  const eyes = [...w.tracks.cn.values()].filter(t => t.kind === 'air' && t.side === 'tw' && w.t - t.seen < 900 && (t.kmh || 999) < 720);
  if (eyes.length && w.rng() < 0.4) return { ...eyes[Math.floor(w.rng() * eyes.length)], hunt: true };
  if (w.landing && w.rng() < 0.6) return { lon: 120.4, lat: 25.6 };
  return null;
}

/** Buques sueltos con misiles: van contra el convoy que estén viendo; sin misiles, a puerto. */
export function surfaceGroup(w, s) {
  if (!ashmRange(s)) { goHome(w, s); return true; }
  const prey = [...w.tracks.cn].filter(([id, t]) => t.kind === 'sea' && w.convoy?.ids.includes(id) && w.t - t.seen < 1800 && distKm(s, t) < 350).sort((a, b) => distKm(s, a[1]) - distKm(s, b[1]))[0];
  if (prey) strike(s, prey[0]);
  return !!prey;
}

export function runPlan(w) {
  const p = w.red.plan;
  learn(w);
  for (const x of p.queue) if (w.t >= x.at) run(w, x);
  p.queue = p.queue.filter(x => w.t < x.at);
  // antes y durante el desembarco, golpes contra la antiaérea y las baterías que cubren las playas
  if (w.landing && w.t >= p.nextSead) {
    p.nextSead = w.t + 8 * 3600;
    strikeWave(w, targets(w).filter(t => t.kind === 'unit' && t.lat > 24).slice(0, 3));
  }
  // guerra electrónica: ciega un radar o batería y le tira antirradiación mientras entran los demás
  if ((w.rules.strikes || w.landing) && w.t >= p.nextJam && w.mission !== 'm14' && w.mission !== 'm9') { p.nextJam = w.t + (4 + w.rng() * 3) * 3600; seadPackage(w); }
  // alerta temprana siempre en el aire: es la que ve a los buques
  if (w.t >= p.nextCap) {
    p.nextCap = w.t + 1800;
    // en el desembarco, un avión que corta las comunicaciones acompaña desde el lado chino
    if (w.landing && !w.units.some(u => u.side === 'cn' && u.type === 'y9lg' && u.order?.kind !== 'volver')) { const u = launch(w, 'shantou', 'y9lg', 1); if (u) patrol(u, { lon: 119.0, lat: 25.3 }, 25); }
    if (!w.units.some(u => u.side === 'cn' && u.type === 'kj500' && u.order?.kind !== 'volver')) { const u = launch(w, 'shantou', 'kj500', 1); if (u) patrol(u, { lon: 118.3, lat: 23.6 + (w.landing ? 1.2 : 0) }, 30); }
  }
  // una escolta que se queda sin a quién cuidar vuelve
  for (const u of w.units) if (u.side === 'cn' && !u.order && platform(u).kind === 'air') goHome(w, u);
}

/** Los blancos fijos se conocen de antes de la guerra. */
export const knownSites = w => w.units.filter(u => u.side === 'tw' && !u.ally && !u.mobile && FIXED.includes(u.type)).map(u => ({ id: u.id, type: u.type, name: u.name, lon: u.lon, lat: u.lat }));

/** Con bases aliadas en la guerra, también les tira a ellas. */
export function alliedWave(w) {
  const b = w.bases.find(x => x.ally && !x.ship), n = Math.min(6, w.stock.df26);
  if (!b || !n) return;
  w.stock.df26 -= n;
  fire(w, { side: 'cn', from: { lon: 121.5, lat: 28.8 }, weapon: 'df26', n, target: { kind: 'base', id: b.id, lon: b.lon, lat: b.lat, aim: 'aviones' } });
}

/** Blancos fijos que conoce el jugador chino: los de antes de la guerra más las baterías que tiran y se delatan.
 *  Que un blanco haya muerto se sabe recién en la pasada de satélite siguiente. */
export function watchSites(w) {
  if (!w.known) return;
  for (const s of w.salvos) if (s.side === 'tw' && s.by && !w.known.some(k => k.id === s.by)) {
    const u = unitById(w, s.by);
    if (u && platform(u).kind === 'site') { w.known.push({ id: u.id, type: u.type, name: u.name, lon: u.lon, lat: u.lat }); note(w, `${u.name} disparó y quedó ubicada.`, 'alerta'); }
  }
  if (w.t % SAT_PASS) return;
  for (const k of w.known) if (!unitById(w, k.id)) note(w, `El satélite confirma: ${k.name} fue destruida.`);
  w.known = w.known.filter(k => unitById(w, k.id));
}

/** Misiles del jugador chino desde el continente. Devuelve cuántos salieron. */
export function launchMissiles(w, target, weapon) {
  const from = weapon === 'df21d' ? ASBM_SITE : weapon === 'pch191' ? ROCKET_SITE : { lon: 117.6, lat: 25.6 };
  if (distKm(from, target) > WEAPONS[weapon].km) { note(w, `Está fuera del alcance de los ${WEAPONS[weapon].name}.`, 'alerta'); return 0; }
  const n = Math.min(weapon === 'cj10' ? 6 : weapon === 'df21d' ? 8 : 4, w.stock[weapon] || 0);
  if (!n) { note(w, 'No quedan misiles de ese tipo.', 'alerta'); return 0; }
  w.stock[weapon] -= n;
  fire(w, { side: 'cn', from, weapon, n, target });
  return n;
}
