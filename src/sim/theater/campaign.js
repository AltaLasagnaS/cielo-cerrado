// @ts-check
// La campaña entre misiones: pérdidas que se arrastran, gas, ánimo, tensión, aliados, decisiones y finales.
import { GAS_START, GAS_PER_SHIP, DAYS_BETWEEN, MISSIONS } from '../../data/theater/missions.js';
import { DECISIONS } from '../../data/theater/politics.js';
import { DEPOT, ALLIED_SUPPLY, HOME_SUPPLY } from '../../data/theater/logistics.js';
import { depotAfter } from './logistics.js';
import { evaluate, direct } from './mission.js';

export const newCampaign = () => ({ next: 1, gas: GAS_START, morale: 60, tension: 10, us: 35, usIn: false, japan: false, reserve: 0, dispersed: false,
  lostAir: {}, lostShips: [], depot: { ...DEPOT }, sharing: 1, done: [], failed: [], direct: [], decided: [], ending: null });

/** ¿Hay una decisión pendiente antes de la próxima misión? */
export const pendingDecision = camp => !camp.ending && DECISIONS[camp.next] && !camp.decided.includes(camp.next) ? DECISIONS[camp.next] : null;

const clamp = v => Math.max(0, Math.min(100, v));
function settle(c) {
  if (c.us >= 60 && !c.usIn && c.next >= 8) { c.usIn = true; c.sharing = 3; }
  if (!c.ending) c.ending = c.tension >= 100 ? 'nuclear' : c.gas <= 0 ? 'bloqueo' : c.morale <= 0 ? 'rendicion' : null;
  return c;
}

export function decide(camp, i) {
  const d = pendingDecision(camp);
  if (!d || !d.options[i]) return camp;
  const fx = /** @type {any} */ (d.options[i].fx), c = { ...camp, decided: [...camp.decided, camp.next] };
  c.morale = clamp(c.morale + (fx.morale || 0)); c.tension = clamp(c.tension + (fx.tension || 0)); c.us = clamp(c.us + (fx.us || 0));
  c.gas += fx.gas || 0; c.reserve += fx.reserve || 0;
  if (fx.dispersed) c.dispersed = true;
  if (fx.japan) c.japan = true;
  if (fx.ceasefire) c.ending = 'altoElFuego';
  return settle(c);
}

/** Estado de la campaña después de terminar la misión. Hasta la 5 hay que aprobar para avanzar;
 *  o aceptar el resultado (accept); desde la 6 la guerra sigue y siempre tiene consecuencias. */
export function carryOver(camp, w, accept = false) {
  // la distinción también se gana rejugando, y no cambia nada más
  if (direct(w) && w.over && !camp.direct?.includes(w.mission) && evaluate(w).passed) camp = { ...camp, direct: [...(camp.direct || []), w.mission] };
  if (w.n !== camp.next || camp.ending) return camp;   // rejugar una misión vieja no cambia la campaña
  const next = { ...camp, lostAir: { ...camp.lostAir }, lostShips: [...camp.lostShips], done: [...camp.done] };
  const { passed } = evaluate(w), arc = w.n >= 6 || accept;
  if (!passed && !arc) return camp;   // se reintenta desde como estaba
  // aviones que faltan: los que había menos los que quedan en tierra o en el aire
  const have = {};
  for (const b of w.bases) if (b.side === 'tw') for (const [t, n] of Object.entries(b.air)) have[t] = (have[t] || 0) + n;
  for (const u of w.units) if (u.side === 'tw' && !u.dead && u.n && u.home && u.alt > 100) have[u.type] = (have[u.type] || 0) + u.n;
  const start = {};
  for (const { key, n } of w.startAir) { const t = key.split(':')[1]; start[t] = (start[t] || 0) + n; }
  for (const [t, n] of Object.entries(start)) {
    let lost = Math.max(0, n - (have[t] || 0));
    // se anotan contra la base de cada baja; lo que no se sepa, contra las que todavía tenían
    const bases = w.startAir.filter(s => s.key.split(':')[1] === t && !s.key.startsWith('guam:'));
    const here = key => w.kills.filter(k => k.side === 'tw' && `${k.home}:${k.type}` === key).reduce((s, k) => s + k.n, 0);
    const left = Object.fromEntries(bases.map(b => [b.key, b.n]));
    for (const want of [here, () => Infinity]) for (const { key } of bases) {
      const k = Math.min(lost, left[key], want(key));
      if (k > 0) { next.lostAir[key] = (next.lostAir[key] || 0) + k; left[key] -= k; lost -= k; }
    }
  }
  for (const name of w.sunk) if (!next.lostShips.includes(name)) next.lostShips.push(name);
  next.depot = depotAfter(w);
  for (const k of Object.keys(DEPOT)) next.depot[k] = Math.min(DEPOT[k], Math.round((next.depot[k] || 0) + DEPOT[k] * HOME_SUPPLY + (camp.usIn ? ALLIED_SUPPLY[k] || 0 : 0)));
  next.next = w.n + 1;
  next.sharing = Math.max(w.us.sharing, camp.usIn ? 3 : 0);
  if (!next.done.includes(w.mission)) next.done.push(w.mission);
  next.failed = passed ? camp.failed || [] : [...(camp.failed || []), w.mission];
  next.gas = Math.max(0, camp.gas - w.hours / 24 - DAYS_BETWEEN + (w.convoy?.name ? 0 : w.convoy?.arrived || 0) * GAS_PER_SHIP + (w.n >= 6 && passed ? 2 : 0));
  next.morale = clamp(camp.morale + (passed ? 8 : -10));
  next.us = clamp(camp.us + (passed ? 6 : 0) - 10 * w.losses.civil);
  if (w.n === 12 && !passed) next.ending = 'cabecera';
  else if (w.n === 12 && !next.usIn && next.us < 60) next.ending = 'sola';
  else if (w.n === Object.keys(MISSIONS).length) next.ending = 'disuasion';
  return settle(next);
}
