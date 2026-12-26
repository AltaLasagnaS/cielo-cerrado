// @ts-check
// Bucle del teatro: paso fijo de 10 s. Movimiento, combustible y abastecimiento, sensores, informes, IA.
import { watchSites } from './plan.js';
import { distKm, destination } from '../../physics/geo.js';
import { platform, baseById, note, emit, createWorld, closedFor } from './world.js';
import { steer, goHome, runMissions, fuelState, canLand } from './orders.js';
import { updateTracks } from './sensors.js';
import { updateIntel } from './intel.js';
import { createRed, runRed } from './red.js';
import { runCombat } from './combat.js';
import { setupMission, runMission } from './mission.js';
import { runMines } from './mines.js';
import { runLanding } from './landing.js';
import { runLogistics } from './logistics.js';
import { runCarriers } from './carriers.js';
import { runEw } from './ew.js';
import { MEDIAN_LINE } from '../../data/theater/zona-gris.js';

export const STEP = 10;

/** @param {number} [seed] @param {string} [mode] @param {any} [camp] estado de campaña */
export function newGame(seed, mode = 'gris', camp = null) {
  const w = createWorld(seed, mode);
  setupMission(w, camp);
  createRed(w);
  updateTracks(w, 'tw'); updateTracks(w, 'cn');
  w.events.length = 0;
  note(w, w.player === 'cn' ? 'Mandás las fuerzas chinas. Los transportes van solos; el resto es tuyo.' : w.mission === 'guerra' ? 'China abrió las hostilidades. Vienen misiles contra las bases: aguantá, cuidá los aviones y golpeá la flota.'
    : w.war ? 'Hay fuego real.' : 'China no dispara: vigilá, identificá y no quemes todos los aviones.', 'politica');
  return w;
}

/** ¿El punto está del lado de Taiwán de la línea media? */
export function eastOfMedian(p) {
  const [a, b, c] = MEDIAN_LINE;
  if (p.lat > a[1] || p.lat < c[1] || p.lon > 123) return false;
  const [s, e] = p.lat >= b[1] ? [b, a] : [c, b];
  return p.lon > s[0] + (e[0] - s[0]) * (p.lat - s[1]) / (e[1] - s[1]);
}

function move(w, u, dt) {
  const p = platform(u);
  if (p.kind === 'site') return;
  const hdg = steer(w, u);
  if (hdg !== null) {
    u.hdg = hdg;
    u.kmh = u.chase ? p.max : ['seguir', 'escoltar'].includes(u.order.kind) && p.kind === 'sea' ? p.max * 0.8 : p.kmh;
    const step = u.kmh * dt / 3600, o = u.order;
    const goal = o.kind === 'mover' || o.kind === 'volver' ? distKm(u, o) : Infinity;
    Object.assign(u, goal <= step ? { lon: o.lon, lat: o.lat } : destination(u, hdg, step));
  } else u.kmh = 0;
  const o = u.order;
  if (o && (o.kind === 'mover' || o.kind === 'volver') && distKm(u, o) < 1) arrive(w, u, o);
}

function arrive(w, u, o) {
  u.order = null;
  if (o.kind === 'mover') { if (u.side === 'nt') u.dead = true; else if (platform(u).kind === 'air') patrol0(u, o); return; }
  const b = baseById(w, o.base);
  if (platform(u).kind === 'air') {
    if (b && closedFor(b, u.type) > w.t) {   // pista cortada: a otra base
      const alt = w.bases.filter(x => x.side === u.side && canLand(x, u.type) && closedFor(x, u.type) <= w.t).sort((a, c) => distKm(u, a) - distKm(u, c))[0];
      if (alt) { u.home = alt.id; u.order = { kind: 'volver', base: alt.id, lon: alt.lon, lat: alt.lat }; if (u.side === w.player) note(w, `${u.name}: pista cortada en ${b.name}, va a ${alt.name}.`, 'alerta'); return; }
    }
    u.dead = true;
    if (b) { b.air[u.type] = (b.air[u.type] || 0) + u.n; b.ready.push({ type: u.type, n: u.n, at: w.t + b.turn * 60 }); for (const k of Object.keys(b.arms || {})) b.arms[k] += u.ammo[k] || 0; if (u.side === 'tw' && !b.ally && u.ammo.harpoon) w.depot.harpoon += u.ammo.harpoon; }
  } else { u.fuel = 1; if (u.side === w.player) note(w, `${u.name} en puerto, reabastecido.`); }
}
// un avión que llega a su destino queda orbitando
const patrol0 = (u, p) => { u.order = { kind: 'patrulla', lon: p.lon, lat: p.lat, radius: 20 }; };

function burn(w, u, dt) {
  const p = platform(u);
  if (!p.h || u.side === 'nt') return;
  const total = p.h * (p.kind === 'air' ? 3600 : 86400);
  u.fuel = Math.max(0, u.fuel - dt / total);
  if (u.order?.kind !== 'volver') {
    const f = fuelState(w, u);
    if (f.left < f.back + (p.kind === 'air' ? 12 : 720)) { goHome(w, u); if (u.side === w.player) note(w, `${u.name} vuelve por combustible.`); }
  }
  if (p.kind === 'air' && u.fuel === 0) { u.dead = true; if (u.side === 'tw') w.stats.crashed += u.n; if (u.side === w.player) { note(w, `${u.name} se quedó sin combustible y se perdió.`, 'alerta'); emit(w, 'perdida', u.name, u.id); } }
}

function intrusions(w) {
  if (w.war || w.player !== 'tw') return;
  for (const tr of w.tracks.tw.values()) {
    if (tr.intruder && !tr.counted && tr.level >= 2) { tr.counted = true; w.stats.intrudersId++; }
    if (tr.intruder || tr.side !== 'cn' || !eastOfMedian(tr)) continue;
    tr.intruder = true; w.stats.intrusions++;
    note(w, `${tr.code} cruzó la línea media del estrecho.`, 'alerta');
    emit(w, 'intrusion', `${tr.code} cruzó la línea media`, tr.id);
  }
}

/** Avanza `seconds` de tiempo simulado. Se detiene antes si `stopOnEvent` y hay novedades. */
export function advance(w, seconds, stopOnEvent = false) {
  let left = seconds;
  while (left >= STEP && !w.over) {
    w.t += STEP; left -= STEP;
    runRed(w);
    runMissions(w);
    if (w.war) runCombat(w, STEP);
    watchSites(w);
    runLogistics(w);
    for (const u of w.units) {
      if (u.dead) continue;
      // los diésel sacan el snorkel 40 minutos cada 8 horas para recargar baterías
      if (platform(u).snorkel) u.snorkeling = (w.t + u.id * 3700) % (8 * 3600) < 40 * 60;
      move(w, u, STEP); burn(w, u, STEP);
    }
    runCarriers(w); runEw(w);
    if (w.mines.length) runMines(w, STEP);
    runLanding(w, STEP);
    updateTracks(w, 'tw'); updateTracks(w, 'cn');
    updateIntel(w, STEP);
    intrusions(w);
    runMission(w, STEP);
    for (const b of w.bases) b.ready = b.ready.filter(r => r.at > w.t);
    w.units = w.units.filter(u => !u.dead);
    if (stopOnEvent && w.events.length) break;
  }
  return seconds - left;
}

