// @ts-check
// Repetición de la corrida (línea de tiempo navegable en el debrief).
//
// No se graban fotos del estado: las trayectorias de las amenazas son deterministas (posAt), así que
// alcanza con anotar CUÁNDO cambia cada cosa y reconstruir el mapa en cualquier instante T:
//   - cada amenaza guarda th.tEnd (derribo o llegada) y cada señuelo th.tBorn (cuando lo suelta su misil);
//   - S.rec.ints: todos los interceptores (S.ints se poda durante la corrida);
//   - S.rec.base: cómo empezó la corrida (con los daños heredados); la repetición parte de ahí;
//   - S.rec.units / S.rec.objs / S.rec.jams: el estado de unidades, objetivos y jammers después de cada cambio;
//   - S.rec.hoj: los misiles home-on-jam;
//   - S.rec.log: el registro completo (S.log guarda solo las últimas 300 líneas);
//   - S.impacts lleva el instante t de cada caída.
// Anotar no consume números al azar ni cambia resultados. Ver docs/ARQUITECTURA.md.
import { S } from './state.js';
import { posAt } from '../physics/kinematics.js';

/** Empieza a grabar una corrida nueva (startSim). */
export function recReset() { S.rec = { base: null, ints: [], units: [], objs: [], jams: [], hoj: [], log: [] }; }

/** Guarda el estado inicial real de la corrida (lo llama startSim con todo armado). */
export function recStart() {
  if (S.rec) S.rec.base = { units: S.units.map(u => ({ ...u })), objs: S.objs.map(g => ({ ...g, dmgBy: {} })), jams: S.jamsLive.map(j => ({ ...j })) };
}

/** Anota el estado de un jammer después de un cambio (daño, ubicación o derribo). */
export function recJam(j) { S.rec?.jams.push({ t: S.t, id: j.id, dead: !!j.dead, hp: j.hp, fix: j.fix ? { ...j.fix } : undefined }); }

/** Anota el estado de una unidad después de un cambio (disparo, recarga, daño o pérdida). */
export function recUnit(u) { S.rec?.units.push({ t: S.t, id: u.id, alive: u.alive, dmgRadar: u.dmgRadar, dmgLauncher: u.dmgLauncher, magLeft: u.magLeft, reserveLeft: u.reserveLeft, reloadUntil: u.reloadUntil, active: u.active, hp: u.hp, x: u.x, y: u.y, mob: u.mob?.phase ?? null }); }

/** Anota el estado de un objetivo después de recibir daño. */
export function recObj(g) { S.rec?.objs.push({ t: S.t, id: g.id, hp: g.hp, status: g.status, hits: g.hits }); }

/** ¿Hay una corrida grabada para repetir? */
export const canReplay = () => !!(S.rec && S.started && S.threats.length);

/** Último estado anotado de cada id hasta el instante T, aplicado sobre una copia de base. */
function stateAt(base, events, T) {
  const out = base.map(o => ({ ...o })), byId = new Map(out.map(o => [o.id, o]));
  for (const e of events) { if (e.t > T) break; const o = byId.get(e.id); if (o) Object.assign(o, e); }
  return out;
}

/** Puntos de la estela de una amenaza: cada 3 s durante los últimos 4 minutos antes de T. */
function trailAt(th, T) {
  const tr = [];
  for (let t = Math.max(th.tBorn ?? th.tLaunch, T - 240); t < T; t += 3) { const p = posAt(th, t); if (p) tr.push([p.x, p.y, t]); }
  return tr;
}

/**
 * Cuadro de la corrida en el instante T (s): lo que dibuja render/draw.js en modo repetición.
 * Muestra la verdad (todas las amenazas en vuelo, como el debrief), no solo lo que veía la defensa.
 * → { t, threats, ints, units, objs, impacts, log }
 */
export function frameAt(T) {
  const threats = [];
  for (const th of S.threats) {
    // T = 0 es antes del primer paso: todavía no salió nada; los señuelos nacen cuando el misil los suelta
    if (T <= 0 || (th.tBorn ?? th.tLaunch) > T || (th.tEnd ?? Infinity) <= T) continue;
    const p = posAt(th, T); if (!p) continue;
    threats.push({ ...th, p, trail: trailAt(th, T), alive: true, lastNet: T });
  }
  const inFlight = it => it.tL <= T && T < it.tH;
  const ints = S.rec.ints.filter(inFlight).map(it => ({ ...it, done: false }));
  const hoj = S.rec.hoj.filter(inFlight).map(h => ({ ...h, done: false }));
  // lo que el atacante supo de cada unidad (contacts.js#attackerPos) va con sus instantes: sirve para cualquier T
  const known = new Map(S.units.map(u => [u.id, { emitFrom: u.emitFrom, revealed: u.revealed, fixes: u.fixes }]));
  const base = S.rec.base || { units: [], objs: [], jams: [] };
  const units = stateAt(base.units.map(u => ({ ...u, ...known.get(u.id), mob: null })), S.rec.units, T);
  const objs = stateAt(base.objs, S.rec.objs, T);
  const jams = stateAt(base.jams.map(j => ({ ...j, fix: undefined })), S.rec.jams, T);
  const impacts = S.impacts.filter(im => (im.t ?? 0) <= T);
  const log = S.rec.log.filter(l => l.t <= T);
  return { t: T, threats, ints, hoj, units, objs, jams, impacts, log };
}

/**
 * El cuadro que se está mirando: el de la repetición, el de la corrida en vivo o la preparación. Mapa,
 * clic, ayuda emergente, ficha y cobertura salen de acá, así muestran todos el mismo instante.
 */
export function viewState() {
  if (S.replay && S.rec) return { ...frameAt(S.replay.t), replay: true, started: true };
  if (S.started) return { t: S.t, threats: S.threats, ints: S.ints, hoj: S.hoj, units: S.units, objs: S.objs, jams: S.jamsLive, impacts: S.impacts, replay: false, started: true };
  return { t: 0, threats: [], ints: [], hoj: [], units: S.setup.defs, objs: S.setup.objs, jams: S.setup.jams, impacts: [], replay: false, started: false };
}

/** Duración de la corrida grabada (s): el instante del último evento. */
export const replayEnd = () => S.t;
