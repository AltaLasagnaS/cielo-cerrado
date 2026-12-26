// @ts-check
// Órdenes del jugador (y de la IA): mover, patrullar, seguir, volver, lanzar. Las misiones se relevan solas.
import { distKm, bearing } from '../../physics/geo.js';
import { platform, baseById, unitById, addUnit, note, closedFor } from './world.js';
import { LOADS, WEAPONS } from '../../data/theater/weapons.js';

export const moveTo = (u, p) => { if (platform(u).kind !== 'site') u.order = { kind: 'mover', lon: p.lon, lat: p.lat }; };
/** Mueve varias unidades juntas: conservan su lugar en la formación si están a menos de 60 km del centro; si no, van al mismo punto. */
export function moveGroup(units, p) {
  const c = { lon: units.reduce((s, u) => s + u.lon, 0) / units.length, lat: units.reduce((s, u) => s + u.lat, 0) / units.length };
  const keep = units.every(u => distKm(u, c) < 60);
  for (const u of units) moveTo(u, keep ? { lon: p.lon + u.lon - c.lon, lat: p.lat + u.lat - c.lat } : p);
}
export const patrol = (u, p, radius = 40) => { if (platform(u).kind !== 'site') u.order = { kind: 'patrulla', lon: p.lon, lat: p.lat, radius, a: 0 }; };
export const escort = (u, targetId) => { if (platform(u).kind !== 'site') u.order = { kind: 'escoltar', target: targetId }; };
/** Ataque a un radar o batería: acercarse interfiriendo y tirar los antirradiación mientras emita. */
export const sead = (u, site) => { u.order = { kind: 'sead', target: site.id, lon: site.lon, lat: site.lat }; };
/** De una cubierta solo operan aviones navales. */
export const canLand = (b, type) => !b.port && (!b.ship || !!platform({ type }).naval);
export const shadow = (u, targetId) => { if (platform(u).kind !== 'site') u.order = { kind: 'seguir', target: targetId }; };
export function goHome(w, u) {
  const air = platform(u).kind === 'air';
  const bases = w.bases.filter(b => b.side === u.side && (air ? canLand(b, u.type) : b.port));
  const home = baseById(w, u.home) || bases.sort((a, b) => distKm(u, a) - distKm(u, b))[0];
  if (home) u.order = { kind: 'volver', base: home.id, lon: home.lon, lat: home.lat };
}

/** Aviones disponibles en la base (descontando los que se están reacondicionando). */
export const available = (w, base, type) => (base.air[type] || 0) - base.ready.filter(r => r.type === type && r.at > w.t).reduce((s, r) => s + r.n, 0);

/** Despega una formación. Devuelve la unidad o null si no hay aviones, combustible o pista.
 * @param {string} [role] 'aire' o 'antibuque' */
export function launch(w, baseId, type, n = 2, role) {
  const b = baseById(w, baseId);
  if (!b || available(w, b, type) < n || b.fuel < n || closedFor(b, type) > w.t) return null;
  const loads = LOADS[type] || {}, load = loads[role || 'aire'] || Object.values(loads)[0] || {};
  // los Harpoon de los aviones salen del depósito (vuelven si no se tiran)
  if (w.war && b.side === 'tw' && !b.ally && load.harpoon) { if (w.depot.harpoon < load.harpoon * n) return null; w.depot.harpoon -= load.harpoon * n; }
  // los misiles de un portaaviones salen de sus pañoles
  for (const [k, v] of Object.entries(b.arms && load || {})) if (k in b.arms && b.arms[k] < v * n) return null;
  for (const [k, v] of Object.entries(b.arms && load || {})) if (k in b.arms) b.arms[k] -= v * n;
  b.air[type] -= n; b.fuel -= n;
  const u = addUnit(w, type, b.side, b, { n, home: b.id, ally: !!b.ally, hdg: b.side === 'tw' ? 270 : 110, ammo: Object.fromEntries(Object.entries(load).map(([k, v]) => [k, v * n])), role: role || Object.keys(loads)[0] || 'aire', ...((platform({ type }).jam || platform({ type }).comms) && w.war ? { jam: true } : {}) });
  u.name = `${platform(u).name} ×${n} (${b.name})`;
  if (b.side === 'tw') w.stats.sorties += n;
  return u;
}

/** Traslada aviones de una base a otra (vuelan y aterrizan). */
export function transfer(w, fromId, toId, type, n) {
  const u = launch(w, fromId, type, n), to = baseById(w, toId);
  if (!u || !to) return null;
  u.home = to.id; u.order = { kind: 'volver', base: to.id, lon: to.lon, lat: to.lat };
  return u;
}

/** Ataque: ir hasta quedar a tiro del contacto, disparar y volver. */
export const strike = (u, targetId) => { u.order = { kind: 'atacar', target: targetId }; };
/** Alcance del arma antibuque más larga que le queda a la unidad. */
export const ashmRange = u => Math.max(0, ...Object.entries(u.ammo || {}).filter(([k, v]) => v > 0 && WEAPONS[k].cls === 'ashm').map(([k]) => WEAPONS[k].km));

export function addPatrolMission(w, { baseId, type, n, lon, lat, radius = 40, name = '' }) {
  const m = { id: w.nextId++, baseId, type, n, lon, lat, radius, name: name || `Patrulla ${w.missions.length + 1}`, unit: null, relief: null, active: true, failed: false, foe: false };
  w.missions.push(m);
  return m;
}
export function endMission(w, id) {
  const m = w.missions.find(x => x.id === id);
  if (!m) return;
  m.active = false;
  for (const uid of [m.unit, m.relief]) { const u = unitById(w, uid); if (u && !u.dead) goHome(w, u); }
  w.missions = w.missions.filter(x => x !== m);
}

/** Minutos de autonomía que le quedan y los que necesita para volver. */
export function fuelState(w, u) {
  const p = platform(u), total = p.kind === 'air' ? p.h * 60 : p.h * 1440;
  const home = baseById(w, u.home);
  const back = home && p.kmh ? distKm(u, home) / p.kmh * 60 : 0;
  return { left: u.fuel * total, back, total };
}

export function runMissions(w) {
  for (const m of w.missions) {
    if (!m.active) continue;
    const u = unitById(w, m.unit), relief = unitById(w, m.relief);
    if (!u || u.dead || u.order?.kind === 'volver') {
      if (relief && !relief.dead) { m.unit = relief.id; m.relief = null; continue; }
      const nu = launch(w, m.baseId, m.type, m.n);
      if (nu) { patrol(nu, m, m.radius); m.unit = nu.id; m.failed = false; }
      else if (!m.failed) { m.failed = true; if (!m.foe) note(w, `${m.name}: sin aviones o combustible en la base, la zona queda descubierta.`, 'alerta'); }
      continue;
    }
    // relevo: se lanza cuando al que está en zona le queda poco más que el viaje del reemplazo
    const f = fuelState(w, u), base = baseById(w, m.baseId);
    const transit = distKm(base, m) / platform(u).kmh * 60;
    if (!relief && f.left < f.back + transit + 20) {
      const nu = launch(w, m.baseId, m.type, m.n);
      if (nu) { patrol(nu, m, m.radius); m.relief = nu.id; }
    }
  }
}

/** Rumbo que pide la orden actual; null = quieto. */
export function steer(w, u) {
  const o = u.order;
  if (!o) return null;
  if (o.kind === 'seguir') {
    const tr = w.tracks[u.side]?.get(o.target);
    if (!tr) { note(w, `${u.name} perdió el contacto que seguía.`, 'alerta'); u.order = null; if (platform(u).kind === 'air') goHome(w, u); return null; }
    // no se pega: un buque mantiene 4 km, un avión 8 km
    const near = tr.kind === 'sub' ? (platform(u).kind === 'air' ? 3 : 6) : platform(u).kind === 'air' ? 8 : 4;
    return distKm(u, tr) < near ? null : bearing(u, tr);
  }
  if (o.kind === 'escoltar') {
    const t = unitById(w, o.target);
    if (!t || t.dead) { u.order = null; return null; }
    return distKm(u, t) < 2 ? null : bearing(u, t);
  }
  if (o.kind === 'atacar') {
    const tr = w.tracks[u.side]?.get(o.target);
    if (!tr || !ashmRange(u)) { u.order = null; if (platform(u).kind === 'air') goHome(w, u); return null; }
    return distKm(u, tr) < ashmRange(u) * 0.8 ? null : bearing(u, tr);
  }
  if (o.kind === 'sead') {
    const d = distKm(u, o);
    return d > WEAPONS.yj91.km * 0.88 ? bearing(u, o) : (bearing(o, u) + 95) % 360;
  }
  if (o.kind === 'patrulla') {
    const d = distKm(u, o);
    if (d > o.radius * 1.5) return bearing(u, o);
    if (platform(u).kind === 'sea' && !o.radius) return null;
    // órbita: apunta a un punto del círculo un poco adelante
    return (bearing(o, u) + 100 + (d > o.radius ? 25 : d < o.radius * 0.7 ? -25 : 0) + 360) % 360;
  }
  return distKm(u, o) < 1 ? null : bearing(u, o);
}
