// @ts-check
// Misiones: preparación, convoyes, inspecciones, automatismos propios y evaluación final.
import { distKm } from '../../physics/geo.js';
import { GAS_START, GAS_PER_SHIP } from '../../data/theater/missions.js';
import { addUnit, platform, unitById, note, emit } from './world.js';
import { moveTo, shadow, escort, goHome, launch, available } from './orders.js';

/** Lo que pasa de una misión a otra. */
export const newCampaign = () => ({ next: 1, gas: GAS_START, lostAir: {}, lostShips: [], sharing: 1, done: [] });

const CONVOY = {
  m2: { n: 6, every: 2.2 * 3600, from: [[118.9, 20.9], [123.6, 22.6]], to: [[120.24, 22.55], [121.9, 24.55]] },
  m3: { n: 5, every: 0, from: [[124.3, 24.9]], to: [[121.78, 25.2]] },
  m4: { n: 5, every: 2 * 3600, from: [[123.8, 24.0], [119.0, 20.8]], to: [[121.9, 24.6], [120.24, 22.55]] },
  m5: { n: 4, every: 3600, from: [[119.3, 21.6]], to: [[120.26, 22.58]] },
};

export function setupMission(w, camp) {
  if (camp) {
    for (const [key, n] of Object.entries(camp.lostAir)) { const [base, type] = key.split(':'); const b = w.bases.find(x => x.id === base); if (b) b.air[type] = Math.max(0, (b.air[type] || 0) - Number(n)); }
    w.units = w.units.filter(u => !(u.side === 'tw' && camp.lostShips.includes(u.name)));
    w.us.sharing = camp.sharing;
  }
  w.startAir = w.bases.filter(b => b.side === 'tw').flatMap(b => Object.entries(b.air).map(([t, n]) => ({ key: `${b.id}:${t}`, n })));
  if (w.mission === 'm2') for (const [lon, lat, home, name] of /** @type {[number,number,string,string][]} */ ([[120.0, 22.4, 'zuoying', 'CG Kaohsiung'], [122.1, 24.3, 'suao', 'CG Yilan']]))
    addUnit(w, 'cga', 'tw', { lon, lat }, { name, home, order: { kind: 'patrulla', lon, lat, radius: 10 } });
  if (w.mission === 'm4') {
    for (const [type, lon, lat] of /** @type {[string,number,number][]} */ ([['yuan', 122.9, 24.4], ['yuan', 119.6, 21.6], ['shang', 122.6, 23.3]]))
      addUnit(w, type, 'cn', { lon, lat }, { home: 'ningbo', order: { kind: 'patrulla', lon, lat, radius: 25 } });
    for (const [lon, lat, home, name] of /** @type {[number,number,string,string][]} */ ([[122.3, 24.2, 'suao', 'SS Hai Lung'], [120.0, 22.0, 'zuoying', 'SS Hai Hu']]))
      addUnit(w, 'hailung', 'tw', { lon, lat }, { name, home, order: { kind: 'patrulla', lon, lat, radius: 20 } });
  }
  if (w.mission === 'm5') {
    w.mines.push({ lon: 120.12, lat: 22.5, r: 14, density: 1, side: 'cn' });
    for (let i = 0; i < 4; i++) addUnit(w, 'mcm', 'tw', { lon: 120.23 + (i % 2) * 0.02, lat: 22.6 - i * 0.015 }, { name: `Dragaminas ${i + 1}`, home: 'zuoying' });
    addUnit(w, 'yuan', 'cn', { lon: 119.6, lat: 22.1 }, { home: 'ningbo', order: { kind: 'patrulla', lon: 119.75, lat: 22.2, radius: 15 } });
    addUnit(w, 'hailung', 'tw', { lon: 120.2, lat: 22.0 }, { name: 'SS Hai Lung', home: 'zuoying' });
  }
  w.convoy = CONVOY[w.mission] ? { ...CONVOY[w.mission], sent: 0, arrived: 0, lost: 0, next: 0, ids: [] } : null;
}

function spawnMerchant(w) {
  const c = w.convoy, i = c.sent++;
  const from = c.from[i % c.from.length], to = c.to[i % c.to.length];
  // en el convoy (m3) navegan juntos, escalonados unos kilómetros
  if (w.convoy.hold === undefined) w.convoy.hold = false;
  const off = w.mission === 'm3' ? i * 0.04 : (w.rng() - 0.5) * 0.3;
  const u = addUnit(w, 'carguero', 'tw', { lon: from[0] + off, lat: from[1] - off / 2 }, { name: `Metanero ${i + 1}`, radar: false, convoy: true, held: 0 });
  moveTo(u, { lon: to[0], lat: to[1] });
  u.port = { lon: to[0], lat: to[1] };
  c.ids.push(u.id);
}

function convoy(w, dt) {
  const c = w.convoy;
  while (c.sent < c.n && w.t >= c.next) { spawnMerchant(w); c.next += c.every; }
  for (const id of [...c.ids]) {
    const u = unitById(w, id);
    if (!u || u.dead) { c.ids.splice(c.ids.indexOf(id), 1); c.lost++; continue; }
    if (distKm(u, u.port) < 4) {
      u.dead = true; c.ids.splice(c.ids.indexOf(id), 1); c.arrived++;
      note(w, `${u.name} llegó a puerto.`, 'politica'); emit(w, 'puerto', `${u.name} llegó`, u.id);
    } else if (c.hold && distKm(u, u.port) < 40 && distKm(u, u.port) > 24) u.order = null;   // fondeados antes del campo minado
    else if (!u.order) moveTo(u, u.port);
  }
}

/** Guardacostas chinos: van por el mercante más cercano sin escolta; si hay escolta, desisten. */
function quarantine(w, dt) {
  const hunters = w.units.filter(u => u.side === 'cn' && u.type === 'ccg' && !u.dead);
  const targets = w.convoy.ids.map(id => unitById(w, id)).filter(u => u && !u.dead);
  const escorted = m => w.units.some(u => u.side === 'tw' && !u.convoy && !u.dead && platform(u).kind === 'sea' && distKm(u, m) < 12);
  const taken = new Set();
  for (const h of hunters) {
    const t = targets.filter(m => !taken.has(m.id) && distKm(h, { lon: 121, lat: 23.7 }) < 600).sort((a, b) => (escorted(a) ? 500 : 0) + distKm(h, a) - ((escorted(b) ? 500 : 0) + distKm(h, b)))[0];
    if (!t) continue;
    taken.add(t.id);
    h.order = distKm(h, t) < 2 ? { kind: 'escoltar', target: t.id } : { kind: 'mover', lon: t.lon, lat: t.lat };
    h.chase = true;
    if (distKm(h, t) > 4 || escorted(t)) continue;
    if (!t.held) { note(w, `Un guardacostas chino exige inspeccionar a ${t.name}: poné un buque al lado.`, 'alerta'); emit(w, 'inspeccion', `Inspeccionan a ${t.name}`, t.id); }
    t.held += dt;
    if (t.held > 40 * 60) {
      note(w, `${t.name} es desviado a un puerto chino.`, 'alerta'); emit(w, 'perdida', `${t.name} desviado`, t.id);
      t.dead = true; w.convoy.ids.splice(w.convoy.ids.indexOf(t.id), 1); w.convoy.lost++;
    }
  }
}

/** Automatismos que el jugador puede activar: que se maneje solo. */
function autopilot(w) {
  if (w.t % 120) return;
  // los submarinos chinos van por el mercante más cercano que oyeron
  for (const s of w.units) {
    if (s.side !== 'cn' || platform(s).kind !== 'sub' || s.dead) continue;
    const prey = [...w.tracks.cn].filter(([, t]) => t.kind === 'sea' && t.side === 'tw' && w.t - t.seen < 1200 && distKm(s, t) < 60).sort((a, b) => (w.convoy?.ids.includes(a[0]) ? 0 : 1000) + distKm(s, a[1]) - ((w.convoy?.ids.includes(b[0]) ? 0 : 1000) + distKm(s, b[1])))[0];
    if (prey) s.order = { kind: 'seguir', target: prey[0] };
  }
  const busy = new Set();
  for (const u of w.units) if (u.side === 'tw' && ['seguir', 'escoltar'].includes(u.order?.kind)) busy.add(u.order.target);
  // alerta de reacción: sale un par de cazas a identificar lo que cruzó la línea media
  if (w.auto.qra) for (const tr of w.tracks.tw.values()) {
    if (!tr.intruder || tr.kind !== 'air' || tr.level >= 2 || w.t - tr.seen > 300 || busy.has(tr.id)) continue;
    if (w.units.filter(u => u.side === 'tw' && u.qra).length >= 2) break;
    const b = w.bases.filter(x => x.side === 'tw' && x.closedUntil <= w.t && (available(w, x, 'f16v') >= 2 || available(w, x, 'fck1') >= 2)).sort((a, c) => distKm(a, tr) - distKm(c, tr))[0];
    const u = b && launch(w, b.id, available(w, b, 'f16v') >= 2 ? 'f16v' : 'fck1', 2);
    if (u) { u.qra = true; shadow(u, tr.id); busy.add(tr.id); note(w, `Alerta: ${u.name} sale a identificar ${tr.code}.`); }
  }
  // los de alerta vuelven apenas identificaron
  for (const u of w.units) if (u.qra && u.order?.kind === 'seguir' && (w.tracks.tw.get(u.order.target)?.level ?? 0) >= 2) goHome(w, u);
  // caza antisubmarina automática: el medio propio libre más cercano va al contacto
  if (w.auto.asw) for (const [id, tr] of w.tracks.tw) {
    if (tr.kind !== 'sub' || w.t - tr.seen > 1800 || busy.has(id)) continue;
    const near = w.units.filter(u => u.side === 'tw' && !u.convoy && (u.ammo.mk48 > 0 || u.ammo.mk46 > 0))
      .filter(u => !['volver', 'escoltar'].includes(u.order?.kind)).sort((a, b) => distKm(a, tr) - distKm(b, tr))[0];
    if (near && distKm(near, tr) < 150) { shadow(near, id); busy.add(id); }
  }
  // escolta automática: cada mercante, el buque propio libre más cercano
  if (w.auto.escort && w.convoy) for (const id of w.convoy.ids) {
    if (busy.has(id)) continue;
    const m = unitById(w, id);
    const free = w.units.filter(u => u.side === 'tw' && !u.convoy && u.type !== 'mcm' && platform(u).kind === 'sea' && u.order?.kind !== 'escoltar' && u.order?.kind !== 'volver').sort((a, b) => distKm(a, m) - distKm(b, m))[0];
    if (free) { escort(free, id); busy.add(id); }
  }
}

export function runMission(w, dt) {
  if (w.convoy) { convoy(w, dt); if (w.mission === 'm2') quarantine(w, dt); }
  autopilot(w);
  const c = w.convoy;
  const done = w.hours && (w.t >= w.hours * 3600 || (c && c.sent === c.n && !c.ids.length));
  if (done) { w.over = true; note(w, 'Fin de la misión.', 'politica'); emit(w, 'fin', 'Fin de la misión'); }
}

/** @returns {{passed:boolean, goals:[string,boolean,string][]}} */
export function evaluate(w) {
  const L = w.losses.tw, c = w.convoy;
  /** @type {[string,boolean,string][]} */ let goals = [];
  if (w.mission === 'm1') {
    const share = w.stats.intrusions ? w.stats.intrudersId / w.stats.intrusions : 1;
    goals = [['Identificar al menos 4 de cada 10 cruces', share >= 0.4, `${w.stats.intrudersId} de ${w.stats.intrusions}`],
      ['Gastar 40 salidas o menos', w.stats.sorties <= 40, `${w.stats.sorties} salidas`], ['No perder aviones', L.air + L.ground + w.stats.crashed === 0, `${L.air + L.ground + w.stats.crashed} perdidos`]];
  } else if (w.mission === 'm2') goals = [['Llegan 5 de 6 mercantes', c.arrived >= 5, `${c.arrived} llegaron, ${c.lost} desviados`], ['No perder buques', L.ships === 0, `${L.ships} perdidos`]];
  else if (w.mission === 'm3') goals = [['Llegan 3 de 5 mercantes', c.arrived >= 3, `${c.arrived} llegaron, ${c.lost} hundidos`], ['Perder como mucho un buque de guerra', L.ships - c.lost <= 1, `${Math.max(0, L.ships - c.lost)} perdidos`]];
  else if (w.mission === 'm4') goals = [['Llegan 4 de 5 mercantes', c.arrived >= 4, `${c.arrived} llegaron, ${c.lost} hundidos`], ['Hundir al menos un submarino', (w.stats.subsSunk.cn || 0) >= 1, `${w.stats.subsSunk.cn || 0} hundidos`]];
  else if (w.mission === 'm5') { const m = w.losses.minesweepers || 0; goals = [['Entran 3 de 4 mercantes', c.arrived >= 3, `${c.arrived} entraron, ${c.lost} perdidos`], ['Perder como mucho un dragaminas', m <= 1, `${m} perdidos`]]; }
  return { passed: goals.every(g => g[1]), goals };
}

/** Estado de la campaña después de terminar la misión. */
export function carryOver(camp, w) {
  const next = { ...camp, lostAir: { ...camp.lostAir }, lostShips: [...camp.lostShips], done: [...camp.done] };
  const { passed } = evaluate(w);
  // aviones que faltan: los que había menos los que quedan en base o en el aire
  for (const { key, n } of w.startAir) {
    const [base, type] = key.split(':'), b = w.bases.find(x => x.id === base);
    const flying = w.units.filter(u => u.side === 'tw' && !u.dead && u.type === type && u.home === base).reduce((s, u) => s + u.n, 0);
    const lost = n - (b.air[type] || 0) - flying;
    if (lost > 0) next.lostAir[key] = (next.lostAir[key] || 0) + lost;
  }
  for (const name of w.sunk) if (!next.lostShips.includes(name)) next.lostShips.push(name);
  if (!passed) return next;   // si falla, se reintenta: quedan las pérdidas, no el avance
  next.next = w.n + 1;
  next.sharing = w.us.sharing;
  next.done.push(w.mission);
  next.gas = Math.max(0, camp.gas - w.hours / 24 + (w.convoy?.arrived || 0) * GAS_PER_SHIP);
  return next;
}
