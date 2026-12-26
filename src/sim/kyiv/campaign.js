// @ts-check
// Campaña de Kiev: estado que se arrastra entre noches (centrales, medios, munición) y su puente con el motor.
// El estado es un objeto plano: se guarda tal cual. No toca el DOM.
import { DEFENSES, campaignFatigue } from '../../data/index.js';
import { MEND, SITES, ROSTER, SUPPLIES, NIGHTS, ENDINGS } from '../../data/kyiv/campaign.js';
import { S } from '../state.js';
import { resetState } from '../engine.js';
import { addDef, addObj, addSalvo } from '../setup.js';

const cap = type => { const m = DEFENSES[type].sam; return m ? m.mag + (m.reserve || 0) : 0; };
const enlist = u => ({ id: u.id, type: u.type, name: u.name, x: u.x, y: u.y, az: u.az, ammo: u.ammo ?? cap(u.type), free: !!u.free });

/** phase: 'plan' (elegir envíos) → 'map' (ubicar) → 'report' (parte) → … → 'end' */
export const newKyiv = (seed = 1) => ({ v: 1, n: 1, phase: 'plan', seed, /** @type {string[]} */ picked: [], units: ROSTER.filter(u => u.from === 1).map(enlist),
  sites: Object.fromEntries(SITES.map(s => [s.id, s.hp])), /** @type {any[]} */ nights: [] });

export const nightOf = c => NIGHTS[c.n - 1];
/** Parte de la luz que queda (0–1), según el peso de cada central. */
export const light = c => SITES.reduce((s, p) => s + p.w * c.sites[p.id] / p.hp, 0);
export const endingOf = c => ENDINGS.find(e => light(c) >= e[0]) || ENDINGS[ENDINGS.length - 1];

/** Aplica los envíos elegidos y pasa a ubicar la defensa. */
export function supply(c, picks) {
  const N = nightOf(c);
  if (c.phase !== 'plan' || picks.length !== N.picks || new Set(picks).size !== picks.length || picks.some(p => !N.offer.includes(p))) throw Error('Elección inválida');
  const next = structuredClone(c);
  for (const p of picks) {
    const s = /** @type {any} */ (SUPPLIES[p]);
    for (const u of next.units) u.ammo += s.ammo?.[u.type] || 0;
    if (s.repair) {
      const worst = [...SITES].sort((a, b) => next.sites[a.id] / a.hp - next.sites[b.id] / b.hp)[0];
      next.sites[worst.id] = Math.min(worst.hp, Math.round(next.sites[worst.id] + worst.hp * s.repair));
    }
    if (s.unit) { const k = next.units.filter(u => u.type === s.unit.type).length + 1; next.units.push(enlist({ ...s.unit, id: `extra${c.n}`, name: `${s.unit.name} ${k}` })); }
  }
  next.picked = [...picks]; next.phase = 'map';
  return next;
}

/** Escenario para la tarjeta y las metas del mapa. */
const sceneOf = c => ({ name: `Kiev · noche ${c.n}: ${nightOf(c).title}`, map: 'kyiv', player: 'defensa', campaign: 'kyiv', time: nightOf(c).date, description: nightOf(c).brief,
  goals: SITES.filter(s => c.sites[s.id] > 0).map(s => ({ side: 'defensa', primary: true, kind: 'survive', target: s.name, text: `Que siga en pie: ${s.name}` })) });

/** Pone la defensa en el mapa. El ataque se agrega recién al empezar: nadie sabe de antemano por dónde viene. */
export function deploy(c, withAttack = false) {
  resetState();
  const N = nightOf(c);
  S.setup = { objs: [], defs: [], salvos: [], jams: [] };
  Object.assign(S, { c2: 'coordinada', weather: 'despejado', tod: N.tod, wxPlan: [], wxZones: [], gateways: [], wind: { v: 0, from: 0 }, ignoreDecoys: false, multipath: false, fatigue: campaignFatigue(0) });
  S.scen = sceneOf(c);
  for (const s of SITES) if (c.sites[s.id] > 0) addObj(s.type, s.x, s.y, { name: s.name, short: s.short, hp: s.hp, hpNow: c.sites[s.id], desc: s.desc });
  for (const u of c.units) {
    const mag = Math.min(u.ammo, DEFENSES[u.type].sam?.mag || 0);
    addDef(u.type, u.x, u.y, { name: u.name, owner: 'UA', az: u.az, mag, reserve: u.ammo - mag });
  }
  if (withAttack) for (const v of N.salvos) addSalvo(structuredClone(v));
}

/** Guarda en el estado dónde dejó el jugador cada medio (solo los de la campaña). */
export function readPositions(c) {
  if (S.scen?.campaign !== 'kyiv') return c;
  const next = structuredClone(c);
  for (const u of next.units) { const d = S.setup.defs.find(v => v.name === u.name && v.type === u.type); if (d) { u.x = d.x; u.y = d.y; u.az = d.az; } }
  return next;
}

/** Cierra la noche: lo que quedó en pie, la munición que sobró y los medios que se suman para la próxima. */
export function closeNight(c) {
  const next = structuredClone(c), before = light(c), lost = [], spent = {};
  for (const s of SITES) { const g = S.objs.find(o => o.name === s.name); if (g) next.sites[s.id] = Math.max(0, Math.round(g.hp)); }
  next.units = next.units.filter(u => {
    const r = S.units.find(v => v.name === u.name); if (!r) return true;
    if (!r.alive) { lost.push(u.name); return false; }
    const left = (r.magLeft || 0) + (r.reserveLeft || 0), used = u.ammo - left;
    if (used > 0) spent[u.name] = used;
    u.ammo = u.free ? Math.max(left, cap(u.type)) : left;   // lo dañado se arregla entre noches, que son meses
    return true;
  });
  const all = [...S.threats].filter(t => !t.isDecoy);
  next.nights.push({ n: c.n, launched: all.length, killed: all.filter(t => t.killed).length, hits: S.stats.hits, before, after: light(next), lost, spent });
  if (c.n === NIGHTS.length) { next.phase = 'end'; return next; }
  next.phase = 'report';
  return next;
}

/** De un parte a la preparación de la noche siguiente. */
export function nextNight(c) {
  if (c.phase !== 'report') return c;
  const next = structuredClone(c); next.n++; next.phase = 'plan'; next.picked = [];
  for (const s of SITES) if (next.sites[s.id] > 0) next.sites[s.id] = Math.min(s.hp, Math.round(next.sites[s.id] + s.hp * MEND));   // lo destruido no vuelve solo
  for (const u of ROSTER) if (u.from === next.n) next.units.push(enlist(u));
  return next;
}

/** ¿Sirve como partida guardada? */
export const validKyiv = c => !!c && c.v === 1 && c.n >= 1 && c.n <= NIGHTS.length && ['plan', 'map', 'report', 'end'].includes(c.phase) && Array.isArray(c.nights)
  && SITES.every(s => c.sites?.[s.id] >= 0 && c.sites[s.id] <= s.hp) && Array.isArray(c.units) && c.units.every(u => DEFENSES[u.type] && Number.isFinite(u.x) && Number.isFinite(u.y) && u.ammo >= 0);
