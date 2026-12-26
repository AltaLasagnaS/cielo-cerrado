// @ts-check
// Misiones: preparación, convoyes, inspecciones, automatismos propios y evaluación final.
import { knownSites } from './plan.js';
import { DIRECT } from '../../data/theater/missions.js';
import { distKm } from '../../physics/geo.js';
import { addUnit, platform, unitById, note, emit } from './world.js';
import { moveTo, patrol, shadow, escort, goHome, launch, available, strike } from './orders.js';
import { setupScenario, EXTRA_CONVOY } from './scenarios.js';
import { fire } from './combat.js';

const TORP_STANDOFF_KM = 6;
const CONVOY = {
  m2: { n: 6, every: 2.2 * 3600, from: [[118.9, 20.9], [123.6, 22.6]], to: [[120.24, 22.55], [121.9, 24.55]] },
  m3: { n: 5, every: 0, from: [[124.3, 24.9]], to: [[121.78, 25.2]] },
  m4: { n: 5, every: 2 * 3600, from: [[123.8, 24.0], [119.0, 20.8]], to: [[121.9, 24.6], [120.24, 22.55]] },
  m5: { n: 4, every: 3600, first: 3 * 3600, from: [[119.3, 21.6]], to: [[120.26, 22.58]] },
};

export function setupMission(w, camp) {
  if (camp) {
    for (const [key, n] of Object.entries(camp.lostAir)) { const [base, type] = key.split(':'); const b = w.bases.find(x => x.id === base); if (b) b.air[type] = Math.max(0, (b.air[type] || 0) - Number(n)); }
    w.units = w.units.filter(u => !(u.side === 'tw' && camp.lostShips.includes(u.name)));
    w.us.sharing = camp.sharing;
    if (camp.depot) w.depot = { ...camp.depot };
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
  setupScenario(w, camp);
  // jugando como China, Taiwán se maneja solo
  if (w.player === 'cn' && w.war) w.known = knownSites(w);
  if (w.player === 'cn') Object.assign(w.auto, { qra: true, escort: true, asw: true, strike: true, reserve: true });
  const route = CONVOY[w.mission] || EXTRA_CONVOY[w.mission];
  w.convoy = route ? { ...route, sent: 0, arrived: 0, lost: 0, next: route.first || 0, ids: [] } : null;
}

function spawnMerchant(w) {
  const c = w.convoy, i = c.sent++;
  const from = c.from[i % c.from.length], to = c.to[i % c.to.length];
  // en el convoy (m3) navegan juntos, escalonados unos kilómetros
  if (w.convoy.hold === undefined) w.convoy.hold = false;
  const off = w.mission === 'm3' ? i * 0.04 : (w.rng() - 0.5) * 0.3;
  const u = addUnit(w, 'carguero', 'tw', { lon: from[0] + off, lat: from[1] - off / 2 }, { name: `${c.name || 'Metanero'} ${i + 1}`, radar: false, convoy: true, held: 0 });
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
    // si los maneja el jugador, inspeccionan lo que tengan al lado
    if (w.player === 'cn' && !w.auto.inspect) {
      const t = targets.find(m => !taken.has(m.id) && distKm(h, m) <= 6 && !escorted(m));
      if (t) { taken.add(t.id); inspect(w, t, dt); }
      continue;
    }
    const t = targets.filter(m => !taken.has(m.id) && distKm(h, { lon: 121, lat: 23.7 }) < 600).sort((a, b) => (escorted(a) ? 500 : 0) + distKm(h, a) - ((escorted(b) ? 500 : 0) + distKm(h, b)))[0];
    if (!t) continue;
    taken.add(t.id);
    h.order = distKm(h, t) < 2 ? { kind: 'escoltar', target: t.id } : { kind: 'mover', lon: t.lon, lat: t.lat };
    h.chase = true;
    if (distKm(h, t) > 4 || escorted(t)) continue;
    inspect(w, t, dt);
  }
}

function inspect(w, t, dt) {
  if (!t.held) { note(w, w.player === 'cn' ? `Empieza la inspección de ${t.name}.` : `Un guardacostas chino exige inspeccionar a ${t.name}: poné un buque al lado.`, 'alerta'); emit(w, 'inspeccion', `Inspeccionan a ${t.name}`, t.id); }
  t.held += dt;
  if (t.held <= 40 * 60) return;
  note(w, `${t.name} es desviado a un puerto chino.`, 'alerta'); emit(w, 'perdida', `${t.name} desviado`, t.id);
  t.dead = true; w.convoy.ids.splice(w.convoy.ids.indexOf(t.id), 1); w.convoy.lost++;
}

/** Ataque aliado desde lejos (fuera de la carta) contra transportes o buques que se estén viendo. */
function allyStrike(w) {
  w.allies.next = w.t + w.allies.every;
  const seen = [...w.tracks.tw].filter(([, t]) => t.kind === 'sea' && t.side === 'cn' && w.t - t.seen < 1800);
  const amph = seen.filter(([id]) => unitById(w, id)?.troops !== undefined);
  const list = amph.length ? amph : seen;
  if (!list.length) return;
  for (let i = 0; i < w.allies.n; i += 2) {
    const [id, tr] = list[Math.floor(w.rng() * list.length)];
    fire(w, { side: 'tw', from: { lon: 123.8, lat: 24.6 + w.rng() }, weapon: 'lrasm', n: 2, target: { kind: 'unit', id, lon: tr.lon, lat: tr.lat } });
  }
  note(w, 'Ataque aliado con misiles de largo alcance en camino.', 'politica');
}

/** Cazas con antibuque contra la flota que se está viendo (automático). */
function autoStrike(w) {
  if (w.t % 900 || w.units.filter(u => u.side === 'tw' && u.order?.kind === 'atacar').length >= 3) return;
  // solo cuando hay algo que salvar: un desembarco o un convoy; si no, cuida los aviones
  if (!w.landing && !w.convoy) return;
  const seen = [...w.tracks.tw].filter(([, t]) => t.kind === 'sea' && t.side === 'cn' && !t.only && w.t - t.seen < 600 && distKm(t, { lon: 121, lat: 24.8 }) < 220);
  const list = seen.filter(([id]) => unitById(w, id)?.troops > 0);
  const [id, tr] = (list.length ? list : seen)[Math.floor(w.rng() * (list.length || seen.length))] || [];
  if (id === undefined) return;
  const b = w.bases.filter(x => x.side === 'tw' && x.closedUntil <= w.t && available(w, x, 'f16v') >= 2).sort((a, c) => distKm(a, tr) - distKm(c, tr))[0];
  const u = b && launch(w, b.id, 'f16v', 2, 'antibuque');
  if (u) strike(u, id);
}

/** Automatismos que el jugador puede activar: que se maneje solo. */
function autopilot(w) {
  if (w.auto.strike && w.war) autoStrike(w);
  if (w.t % 120) return;
  // los submarinos chinos van por el mercante más cercano que oyeron
  for (const s of w.units) {
    if (s.side !== 'cn' || platform(s).kind !== 'sub' || s.dead || (w.player === 'cn' && !w.auto.hunt)) continue;
    const prey = [...w.tracks.cn].filter(([, t]) => t.kind === 'sea' && t.side === 'tw' && w.t - t.seen < 1200 && distKm(s, t) < 60 && !w.mines.some(f => f.side === 'cn' && distKm(t, f) < f.r + TORP_STANDOFF_KM)).sort((a, b) => (w.convoy?.ids.includes(a[0]) ? 0 : 1000) + distKm(s, a[1]) - ((w.convoy?.ids.includes(b[0]) ? 0 : 1000) + distKm(s, b[1])))[0];
    // no se mete en su propio campo minado: si la presa entra ahí, vuelve a su zona
    s.post ||= s.order?.kind === 'patrulla' ? { ...s.order } : null;
    if (prey) s.order = { kind: 'seguir', target: prey[0] };
    else if (s.order?.kind === 'seguir' && s.post) s.order = { ...s.post };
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
  // y si hay convoy, un P-3C por mercante (hasta dos) volando cerca
  if (w.auto.asw && w.war && w.convoy) {
    const up = w.units.filter(u => u.side === 'tw' && u.type === 'p3c');
    const need = w.convoy.ids.map(id => unitById(w, id)).find(m => m && !up.some(u => distKm(u, m) < 60));
    if (need && up.length < 2) { const u = launch(w, 'pingtung', 'p3c', 1); if (u) patrol(u, need, 25); }
    for (const u of up) if (u.order?.kind === 'patrulla') { const m = w.convoy.ids.map(id => unitById(w, id)).filter(Boolean).sort((a, b) => distKm(u, a) - distKm(u, b))[up.indexOf(u) % Math.max(1, w.convoy.ids.length)]; if (m) { u.order.lon = m.lon; u.order.lat = m.lat; } }
  }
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

/** Automatismos que cuentan en esta misión: los que el jugador ve y puede apagar. */
export const autoKeys = w => ['qra', 'escort', 'asw', ...(w.war ? ['strike', 'emcon'] : []), ...(w.landing ? ['reserve'] : []), ...(w.bases.some(b => b.ship && b.side === w.player) ? ['wing'] : [])];

/** ¿La misión ofrece «Mando directo» y todavía se puede ganar? null = no se ofrece. */
export const direct = w => DIRECT.missions.includes(w.mission) ? !w.stats.usedAuto : null;

export function runMission(w, dt) {
  if (w.t > DIRECT.grace && !w.stats.usedAuto && autoKeys(w).some(k => w.auto[k])) w.stats.usedAuto = true;
  if (w.convoy) { convoy(w, dt); if (w.mission === 'm2' || w.mission === 'c1') quarantine(w, dt); }
  if (w.allies && w.t >= w.allies.next) allyStrike(w);
  if (w.mission === 'c3' && w.bases.filter(b => b.side === 'tw' && !b.port && !b.road && b.closedUntil > w.t).length >= 3) w.stats.threeClosed = true;
  if (w.mission === 'c4') { const n = blind(w); w.stats.blind = Math.max(w.stats.blind || 0, n); }
  autopilot(w);
  const c = w.convoy;
  const done = w.hours && (w.t >= w.hours * 3600 || (c && c.sent === c.n && !c.ids.length));
  if (done) { w.over = true; note(w, 'Fin de la misión.', 'politica'); emit(w, 'fin', 'Fin de la misión'); }
}

/** Radares y baterías antiaéreas de Taiwán que no están funcionando: destruidos o con el radar roto. */
const SENSORS = ['radarTW', 'samTW'];
const blind = w => w.red.known.filter(k => SENSORS.includes(k.type)).filter(k => { const u = unitById(w, k.id); return !u || u.dead || u.radarOut; }).length;

/** @returns {{passed:boolean, goals:[string,boolean,string][]}} */
export function evaluate(w) {
  const L = w.losses.tw, c = w.convoy;
  const warships = Math.max(0, L.ships - (c?.lost || 0)), Ld = w.landing;
  /** @type {[string,boolean,string][]} */ let goals = [];
  if (w.mission === 'm1') {
    const share = w.stats.intrusions ? w.stats.intrudersId / w.stats.intrusions : 1;
    goals = [['Identificar al menos 4 de cada 10 cruces', share >= 0.4, `${w.stats.intrudersId} de ${w.stats.intrusions}`],
      ['Gastar 40 salidas o menos', w.stats.sorties <= 40, `${w.stats.sorties} salidas`], ['No perder aviones', L.air + L.ground + w.stats.crashed === 0, `${L.air + L.ground + w.stats.crashed} perdidos`]];
  } else if (w.mission === 'm2') goals = [['Llegan 5 de 6 mercantes', c.arrived >= 5, `${c.arrived} llegaron, ${c.lost} desviados`], ['No perder buques', L.ships === 0, `${L.ships} perdidos`]];
  else if (w.mission === 'm3') goals = [['Llegan 3 de 5 mercantes', c.arrived >= 3, `${c.arrived} llegaron, ${c.lost} hundidos`], ['Perder como mucho un buque de guerra', L.ships - c.lost <= 1, `${Math.max(0, L.ships - c.lost)} perdidos`]];
  else if (w.mission === 'm4') goals = [['Llegan 3 de 5 mercantes', c.arrived >= 3, `${c.arrived} llegaron, ${c.lost} hundidos`], ['Hundir al menos un submarino', (w.stats.subsSunk.cn || 0) >= 1, `${w.stats.subsSunk.cn || 0} hundidos`]];
  else if (w.mission === 'm5') { const m = w.losses.minesweepers || 0; goals = [['Entran 3 de 4 mercantes', c.arrived >= 3, `${c.arrived} entraron, ${c.lost} perdidos`], ['Perder como mucho un dragaminas', m <= 1, `${m} perdidos`]]; }
  else if (w.mission === 'm6' || w.mission === 'm7') goals = [[`Llegan 2 de ${c.n} transportes`, c.arrived >= 2, `${c.arrived} llegaron, ${c.lost} hundidos`], ['Perder como mucho dos buques de guerra', warships <= 2, `${warships} perdidos`]];
  else if (w.mission === 'm8') {
    const start = w.startAir.reduce((s, a) => s + a.n, 0), lost = L.air + L.ground + w.stats.crashed, sams = w.units.filter(u => u.type === 'samTW' && u.side === 'tw' && !u.dead).length;
    goals = [['Sobreviven 4 de cada 10 aviones', lost <= start * 0.6, `${start - lost} de ${start}`], ['Perder como mucho 20 aviones en tierra', L.ground <= 20, `${L.ground} en tierra`], ['Queda una batería antiaérea', sams >= 1, `${sams} en pie`]];
  } else if (w.mission === 'm9') {
    const h = w.bases.find(b => b.id === 'hualien'), safe = (h.air.f16v || 0) + (h.air.fck1 || 0) + w.units.filter(u => u.side === 'tw' && !u.dead && u.home === 'hualien' && u.alt > 100 && (u.type === 'f16v' || u.type === 'fck1')).reduce((s, u) => s + u.n, 0);
    goals = [['28 cazas o más en Hualien', safe >= 28, `${safe} en Hualien`], ['Perder como mucho 10 aviones en tierra', L.ground <= 10, `${L.ground} perdidos`]];
  } else if (w.mission === 'm10') goals = [['Hundir 18 batallones embarcados', Ld.sunk >= 18, `${Ld.sunk} hundidos, ${Ld.ashore} en tierra`], ['Perder como mucho tres buques de guerra', L.ships <= 3, `${L.ships} perdidos`]];
  else if (w.mission === 'm11' || w.mission === 'm12') {
    const deep = Math.max(...Ld.beaches.map(b => b.cells)), port = Ld.beaches.find(b => b.port);
    goals = [w.mission === 'm11' ? ['Ninguna cabecera pasa de 2 casillas', deep <= 2, `la más honda: ${deep}`] : ['El puerto no cae', port.cells < 3, port.cells < 3 ? 'en nuestras manos' : 'tomado'],
      ['Hundir 10 batallones embarcados', Ld.sunk >= 10, `${Ld.sunk} hundidos`]];
  } else if (w.mission === 'm13') goals = [['Llegan 3 de 5 mercantes', c.arrived >= 3, `${c.arrived} llegaron, ${c.lost} hundidos`], ['Perder como mucho tres buques de guerra', warships <= 3, `${warships} perdidos`]];
  else if (w.mission === 'm14') {
    const alive = w.units.some(u => u.name === 'Defensa antimisil de Guam' && !u.dead);
    goals = [['Perder como mucho 12 aviones en Guam', L.ground <= 12, `${L.ground} perdidos`], ['La batería de Guam sobrevive', alive, alive ? 'en pie' : 'destruida']];
  } else if (w.mission === 'c1') goals = [['Desviar 3 de 6 mercantes', c.lost >= 3, `${c.lost} desviados, ${c.arrived} llegaron`]];
  else if (w.mission === 'c2') { const deep = Math.max(...Ld.beaches.map(b => b.cells)); goals = [['Desembarcar 10 batallones', Ld.ashore >= 10, `${Ld.ashore} en tierra, ${Ld.sunk} hundidos`], ['Una cabecera de 2 casillas', deep >= 2, `la más honda: ${deep}`]]; }
  else if (w.mission === 'c3') goals = [['Destruir 14 aviones en tierra', L.ground >= 14, `${L.ground} destruidos`], ['Tres bases cortadas a la vez', !!w.stats.threeClosed, w.stats.threeClosed ? 'logrado' : 'todavía no']];
  else if (w.mission === 'c4') { const total = w.red.known.filter(k => SENSORS.includes(k.type)).length, n = w.stats.blind || 0; goals = [[`Dejar fuera de servicio ${total - 1} de ${total} radares y baterías a la vez`, n >= total - 1, `lo más que hubo: ${n}`], ['Perder como mucho 18 aviones', w.losses.cn.air <= 18, `${w.losses.cn.air} perdidos`]]; }
  else if (w.mission === 'c5') goals = [['Hundir 4 de los 8 mercantes', c.lost >= 4, `${c.lost} hundidos, ${c.arrived} llegaron`], ['Perder como mucho tres submarinos', (w.stats.subsSunk.cn || 0) <= 3, `${w.stats.subsSunk.cn || 0} perdidos`]];
  else if (w.mission === 'c6' || w.mission === 'pacifico') {
    const own = w.player, foe = own === 'cn' ? 'tw' : 'cn', out = w.stats.deckOut || {};
    goals = [[own === 'cn' ? 'Dejar sin cubierta al portaaviones estadounidense' : 'Dejar sin cubierta a un portaaviones chino', (out[foe] || 0) >= 1, (out[foe] || 0) ? 'logrado' : 'todavía opera'],
      [own === 'cn' ? 'Conservar al menos un portaaviones operando' : 'Que tu portaaviones siga operando', (out[own] || 0) < (own === 'cn' ? 2 : 1), (out[own] || 0) ? `${out[own]} fuera de combate` : 'en operación']];
  }
  return { passed: goals.every(g => g[1]), goals };
}

