// @ts-check
// Recarga de munición: buques en puerto y baterías en su lugar, mientras quede en el depósito.
import { REARM_H } from '../../data/theater/logistics.js';
import { LOADS } from '../../data/theater/weapons.js';
import { distKm } from '../../physics/geo.js';
import { platform, baseById, note } from './world.js';

const missing = u => Object.entries(u.full || {}).filter(([k, v]) => (u.ammo[k] ?? 0) < v);
/** Fracción de munición que le queda (la del arma más vacía). */
export const ammoLeft = u => Math.min(1, ...Object.entries(u.full || {}).filter(([, v]) => v > 0).map(([k, v]) => (u.ammo[k] ?? 0) / v));

/** Llena los cargadores desde el depósito. China no tiene depósito limitado en estas misiones. */
export function refill(w, u) {
  for (const [k, full] of missing(u)) {
    const want = full - (u.ammo[k] ?? 0), stock = u.side === 'tw' && !u.ally ? w.depot[k] ?? 0 : want, n = Math.min(want, stock);
    u.ammo[k] = (u.ammo[k] ?? 0) + n;
    if (u.side === 'tw' && !u.ally) w.depot[k] = stock - n;
  }
}

export function runLogistics(w) {
  if (!w.war || w.t % 60) return;
  for (const u of w.units) {
    const kind = platform(u).kind;
    if (u.dead || kind === 'air' || !u.full || u.troops !== undefined) continue;
    if (u.rearm) {
      if (kind !== 'site' && u.order) { u.rearm = 0; continue; }   // zarpó antes de terminar
      if (w.t < u.rearm) continue;
      u.rearm = 0; refill(w, u);
      if (u.side === w.player) note(w, `${u.name}: munición repuesta.`);
      continue;
    }
    if (!missing(u).length) continue;
    const home = kind === 'site' ? null : baseById(w, u.home);
    if (kind === 'site' ? ammoLeft(u) < 0.45 : !u.order && home && distKm(u, home) < 3) {
      if (u.side === 'tw' && !u.ally && !missing(u).some(([k]) => w.depot[k] > 0)) continue;
      u.rearm = w.t + REARM_H[kind] * 3600;
      if (u.side === w.player) note(w, `${u.name} recarga: ${REARM_H[kind]} h.`);
    }
  }
}

/** Lo que queda en el depósito después de llenar todos los cargadores entre misiones. */
export function depotAfter(w) {
  const d = { ...w.depot };
  for (const u of w.units) {
    if (u.side !== 'tw' || u.dead || u.ally || u.convoy || platform(u).kind === 'air' || !LOADS[u.type]) continue;
    for (const [k, full] of missing(u)) if (d[k] !== undefined) d[k] = Math.max(0, d[k] - (full - (u.ammo[k] ?? 0)));
  }
  return d;
}
