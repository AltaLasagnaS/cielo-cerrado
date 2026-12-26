// @ts-check
// Combate: misiles en vuelo, quién dispara a qué, defensa por capas y daño.
// Simplificaciones: el interceptor resuelve en el momento en que se lanza (no vuela aparte) y el
// misil atacante busca su blanco al llegar (si el dato era viejo y el blanco se movió, lo pierde).
import { distKm, destination, bearing, horizonKm } from '../../physics/geo.js';
import { WEAPONS, CIWS, SOFT_KILL, SHIP_DEFENSE as SD, RUNWAY, SHELTER, PARKED, HULL } from '../../data/theater/weapons.js';
import { platform, unitById, baseById, note, emit } from './world.js';
import { goHome } from './orders.js';
import { jammers, jamFactor, canUse } from './ew.js';
import { deckHit } from './carriers.js';

const TORP_AUTO_KM = 15;
const SAM_AUTO = 0.45;      // fracción del alcance máximo a la que tira sola contra aviones: un caza que maniobra se escapa de lejos
const SEEKER_KM = { sea: 15, air: 40, sub: 6 };
/** ¿Sirve el arma contra esa clase de contacto? */
export const canHit = (wp, kind) => wp.cls === 'torp' ? wp.vs.includes(kind) : wp.cls === 'ashm' ? kind === 'sea' : ['aam', 'sam'].includes(wp.cls) && kind === 'air';

/** Lanza n armas. target: {kind:'unit'|'base', id, lon, lat} */
export function fire(w, { side, from, weapon, n, target }) {
  const wp = WEAPONS[weapon];
  w.losses[side].fired += n;
  /** @type {any} */
  const s = { id: w.nextId++, side, weapon, n, lon: from.lon, lat: from.lat, target: { ...target }, cool: {}, seen: false, by: from.id, origin: { lon: from.lon, lat: from.lat } };
  // a veces la defensa no llega a reaccionar
  if (wp.cls === 'ashm' && w.rng() < SD.asleep) s.asleep = true;
  w.salvos.push(s);
  if (side === w.player && wp.cls !== 'sam') note(w, `Disparados ${n} ${wp.name}.`);
  return s;
}

const altitude = s => { const wp = WEAPONS[s.weapon]; return wp.cls === 'torp' ? 0 : wp.ballistic ? 40000 : ['aam', 'sam', 'arm'].includes(wp.cls) ? 8000 : 30; };
const inFlight = (w, side, targetId, cls) => w.salvos.some(s => s.side === side && s.target.id === targetId && (!cls || WEAPONS[s.weapon].cls === cls));
const hostile = (tr, side) => tr.side === (side === 'tw' ? 'cn' : 'tw');

/** Dispara desde una unidad a una pista. Devuelve un texto si no se puede. */
export function engage(w, u, trackId, weapon, n) {
  const tr = w.tracks[u.side].get(trackId), wp = WEAPONS[weapon];
  if (!w.war) return 'No hay hostilidades.';
  if (!tr) return 'Ese contacto ya no está.';
  if (!canUse(tr, u)) return 'Comunicaciones cortadas: esta unidad no recibe ese contacto.';
  if (!(u.ammo[weapon] > 0)) return 'No queda munición.';
  if (distKm(u, tr) > wp.km) return 'Fuera de alcance.';
  if (wp.cls === 'sam' && !u.radar) return 'Con el radar apagado no puede guiar.';
  if (!canHit(wp, tr.kind)) return 'Esa arma no sirve contra ese contacto.';
  const k = Math.min(n, u.ammo[weapon]);
  u.ammo[weapon] -= k;
  fire(w, { side: u.side, from: u, weapon, n: k, target: { kind: 'unit', id: trackId, lon: tr.lon, lat: tr.lat } });
  return null;
}

/** Disparo automático según las reglas de enfrentamiento. */
function autoEngage(w, u, noise) {
  if (w.roe[u.side] !== 'libres') return;
  const kind = platform(u).kind;
  for (const [weapon, left] of Object.entries(u.ammo)) {
    if (left <= 0 || (u.cool[weapon] || 0) > w.t) continue;
    const wp = WEAPONS[weapon];
    if (wp.cls === 'ashm' && kind === 'air' && u.order?.kind !== 'atacar') continue;
    if (wp.cls === 'sam' && (!u.radar || !wp.pk)) continue;
    if (wp.cls === 'arm') continue;   // solo con orden de atacar un radar
    const wantAir = wp.cls === 'aam' || wp.cls === 'sam';
    // la antiaérea guarda parte del cargador para los misiles que vengan
    if (wp.cls === 'sam' && left <= (u.full?.[weapon] ?? left) * 0.4) continue;
    // el torpedo corre más, pero de lejos el blanco lo oye venir y maniobra: solo se tira de cerca
    let best = null, bd = wp.cls === 'torp' ? Math.min(TORP_AUTO_KM, wp.km) : wp.km * (wp.cls === 'sam' ? SAM_AUTO : 0.85);
    for (const [id, tr] of w.tracks[u.side]) {
      if (!canUse(tr, u) || !hostile(tr, u.side) || !canHit(wp, tr.kind) || w.t - tr.seen > (wantAir ? 30 : tr.kind === 'sub' ? 300 : 900)) continue;
      if (inFlight(w, u.side, id, wp.cls)) continue;
      const d = distKm(u, tr);
      // una batería interferida tiene que esperar a que el blanco se acerque
      if (wp.cls === 'sam' && noise.length && d > bd * jamFactor(noise, u, tr)) continue;
      if (d < bd) { bd = d; best = id; }
    }
    if (best === null) continue;
    const salvo = wp.cls === 'torp' ? (kind === 'air' ? 1 : 2) : wp.cls === 'ashm' ? (kind === 'air' ? left : Math.min(left, 4)) : 2 * Math.min(2, unitById(w, best)?.n || 1);
    engage(w, u, best, weapon, salvo);
    u.cool[weapon] = w.t + (wp.cls === 'ashm' ? 20 * 60 : wp.cls === 'torp' ? 8 * 60 : 90);
    if (wp.cls === 'ashm' && kind === 'air') goHome(w, u);
  }
}

/** Antiaérea contra misiles que entran: dispara siempre, aun con armas restringidas. */
function intercept(w, s) {
  const wp = WEAPONS[s.weapon];
  if (!['ashm', 'strike', 'arm'].includes(wp.cls) || s.asleep) return;
  const noise = jammers(w, s.side), tries = wp.fast || wp.ballistic ? 1 : 2;   // cruces posibles (CSIS, p. 31)
  s.tries ||= {}; s.crossings ??= s.n * tries;
  for (const u of w.units) {
    if (u.side === s.side || u.dead || !u.radar || s.n <= 0 || (s.cool[u.id] || 0) > w.t) continue;
    // primero el interceptor del que más queda
    for (const [weapon, left] of Object.entries(u.ammo).sort((a, b) => b[1] - a[1])) {
      const sam = WEAPONS[weapon];
      if (sam.cls !== 'sam' || left <= 0) continue;
      if (wp.ballistic && !sam.abm) continue;
      const reach = wp.ballistic ? sam.abm.km : Math.min(sam.km, horizonKm(u.alt, altitude(s)));
      const d = distKm(u, s);
      // los balísticos se interceptan sobre la zona que cubre la batería
      if (wp.ballistic ? distKm(u, s.target) > reach || d > reach * 2 : d > reach) continue;
      if (noise.length && !wp.ballistic && d > reach * jamFactor(noise, u, s)) continue;
      // los buques que navegan juntos se reparten los cruces (cada misil, una o dos veces); cada batería de tierra tiene los suyos
      const sea = platform(u).kind === 'sea', key = u.id;
      if ((s.tries[key] || 0) >= tries || (sea && s.crossings <= 0)) break;
      const pk = wp.ballistic ? sam.abm.pk : sam.pkm * (wp.hard || 1), aimed = Math.min(s.n, 12, Math.ceil(left / SD.perMissile), sea ? s.crossings : 99);
      if (sea) s.crossings -= aimed;
      s.tries[key] = (s.tries[key] || 0) + 1; s.cool[u.id] = w.t + 30;
      let kills = 0;
      for (let i = 0; i < aimed; i++) {
        const shots = Math.min(SD.perMissile, u.ammo[weapon]);
        u.ammo[weapon] -= shots;
        if (w.rng() < 1 - (1 - pk) ** shots) kills++;
      }
      s.n -= kills; w.losses.intercepted += kills;
      if (kills && u.side === w.player) note(w, `${u.name} derriba ${kills} ${wp.name}.`);
      break;
    }
  }
}

/** Anota una pérdida con su causa (cifras reales: solo se muestran al terminar). */
export const tally = (w, u, by, n = 1) => { w.kills.push({ t: w.t, side: u.side, type: u.type, name: u.name.split(' (')[0], n, by, troops: u.troops || 0, home: u.home }); };

export function sink(w, u, by, cause = '') {
  u.dead = true;
  const k = platform(u).kind;
  if (u.side === 'nt') { w.losses.civil++; note(w, `Se hundió o derribó un objetivo CIVIL (${platform(u).name}). Las consecuencias políticas son graves.`, 'alerta'); emit(w, 'perdida', 'Víctima civil', u.id); if (by === 'tw' && w.us.intent !== 'no') { w.us.intent = w.us.intent === 'entra' ? 'duda' : 'no'; } return; }
  tally(w, u, cause);
  w.losses[u.side][k === 'sea' || k === 'sub' ? 'ships' : 'sites']++;
  if (u.type === 'mcm') w.losses.minesweepers = (w.losses.minesweepers || 0) + 1;
  if (u.troops !== undefined) w.landing.sunk += u.troops;
  if (k === 'sub') w.stats.subsSunk[u.side] = (w.stats.subsSunk[u.side] || 0) + 1;
  if (u.side === 'tw' && !u.convoy && (k === 'sea' || k === 'sub')) w.sunk.push(u.name);
  if (u.side === w.player) { note(w, `Perdimos ${u.name}${u.troops ? ` con ${u.troops} batallones a bordo` : ''}.`, 'alerta'); emit(w, 'perdida', u.name, u.id); }
  else {
    const tr = w.tracks[w.player].get(u.id);
    if (tr) note(w, w.t - tr.seen < 300 ? `${tr.code} destruido, confirmado.` : `Se pierde ${tr.code} tras los impactos (sin confirmar).`, 'alerta');
  }
}

function hitBase(w, b, wp, hits, aim = 'pista') {
  const H = RUNWAY.hours * 3600, spare = (b.road ? 0 : RUNWAY.strips - 1) * H;
  for (let i = 0; i < hits; i++) {
    b.hits++;
    // no todo impacto corta la pista; cada corte se repara después del anterior. Los cazas se arreglan con el tramo
    // sano hasta que hay RUNWAY.strips cortes sin reparar; los aviones grandes no.
    if (w.rng() < (wp.cut ?? RUNWAY.cut) * (aim === 'aviones' ? PARKED.cut : 1)) {
      b.cutUntil = Math.min(Math.max(b.cutUntil || 0, w.t) + H, w.t + RUNWAY.maxHours * 3600);
      b.closedUntil = Math.max(b.closedUntil, b.cutUntil - spare);
    }
    b.fuel = Math.max(0, b.fuel - 3);
    // aviones en tierra: solo cuentan los que están fuera de los refugios
    for (let k = 0; k < PARKED[aim]; k++) {
      const types = Object.keys(b.air).filter(t => b.air[t] > 0);
      if (!types.length || w.rng() >= PARKED.kill * (1 - (SHELTER[b.id] || 0))) continue;
      const t = types[Math.floor(w.rng() * types.length)];
      b.air[t]--; w.losses[b.side].ground++;
      w.kills.push({ t: w.t, side: b.side, type: t, name: `en tierra, ${b.name}`, n: 1, by: wp.name, troops: 0, ground: true, home: b.id });
    }
  }
  if (b.side === w.player) { note(w, `${b.name}: ${hits} impacto${hits > 1 ? 's' : ''}. ${b.closedUntil > w.t ? `Pista cortada por ${Math.ceil((b.closedUntil - w.t) / 3600)} h.` : (b.cutUntil || 0) > w.t ? 'Pista dañada: despegan los cazas, no los aviones grandes.' : 'La pista sigue operativa.'}`, 'alerta'); emit(w, 'base', `Impactos en ${b.name}`, b.id); }
}

function arrive(w, s) {
  const wp = WEAPONS[s.weapon];
  if (s.target.kind === 'base') {
    let hits = 0; for (let i = 0; i < s.n; i++) if (w.rng() > SOFT_KILL * 0.5) hits++;
    if (hits) hitBase(w, baseById(w, s.target.id), wp, hits, s.target.aim);
    return;
  }
  const u = unitById(w, s.target.id);
  if (!u || u.dead) return;
  if (wp.cls === 'arm') return armHit(w, s, u, wp);
  const air = platform(u).kind === 'air', seek = wp.seek || SEEKER_KM[air ? 'air' : 'sea'];
  if (distKm(u, s.target) > seek && distKm(u, s) > seek) return;
  if (wp.cls === 'torp') {
    const sub = platform(u).kind === 'sub';
    let hits = 0; for (let i = 0; i < s.n; i++) if (w.rng() < wp.pk) hits++;
    if (!hits) return;
    u.hp -= hits * (sub ? 2 : wp.kg / 90);
    if (u.side === w.player) note(w, `${u.name}: impacto de torpedo.`, 'alerta');
    else { const tr = w.tracks[w.player].get(u.id); if (tr) note(w, `Explosión bajo el agua en ${tr.code}.`); }
    if (u.hp <= 0) sink(w, u, s.side, wp.name);
    return;
  }
  if (air) {
    let lost = 0;
    for (let i = 0; i < s.n && lost < u.n; i++) if (w.rng() < wp.pk * (platform(u).role === 'caza furtivo' ? 0.5 : 1)) lost++;
    if (!lost) return;
    u.n -= lost;
    if (u.side === 'nt') return sink(w, u, s.side, wp.name);
    w.losses[u.side].air += lost; tally(w, u, wp.name, lost);
    if (u.side === w.player) { note(w, `${u.name}: ${lost} derribado${lost > 1 ? 's' : ''}.`, 'alerta'); emit(w, 'perdida', u.name, u.id); }
    else { const tr = w.tracks[w.player].get(u.id); if (tr) note(w, `Impacto en ${tr.code}.`); }
    u.name = u.name.replace(/×\d+/, `×${u.n}`);
    if (u.n <= 0) u.dead = true;
    return;
  }
  if (wp.cls === 'sam') return;
  // lo que pasó los interceptores: fallas, señuelos y, si el buque está armado y despierto, defensa de punto
  const sea = platform(u).kind === 'sea', close = sea && !s.asleep && CIWS[u.type] ? SD.terminal * (wp.ballistic ? 0.5 : 1) : 0;
  const ph = (sea ? SD.works * SD.aim : 1 - SOFT_KILL) * (1 - (wp.miss || 0)) * (1 - close);
  let hits = 0; for (let i = 0; i < s.n; i++) if (w.rng() < ph) hits++;
  if (!hits) return;
  u.hp -= hits * wp.kg / 200;
  if (u.side === w.player) note(w, `${u.name}: ${hits} impacto${hits > 1 ? 's' : ''} de ${wp.name}.`, 'alerta');
  else { const tr = w.tracks[w.player].get(u.id); if (tr) note(w, `Impactos en ${tr.code}.`); }
  if (platform(u).role === 'portaaviones') deckHit(w, u, hits, HULL[u.type]);
  if (u.hp <= 0) sink(w, u, s.side, wp.name);
}

/** Antirradiación: si el radar sigue emitiendo puede quedar fuera de servicio; si se calló, casi siempre se pierde. */
function armHit(w, s, u, wp) {
  let hits = 0; for (let i = 0; i < s.n; i++) if (w.rng() < (u.radar ? wp.pk : 0.05)) hits++;
  if (!hits) return;
  u.radar = false; u.quiet = 0; u.radarOut = Math.max(u.radarOut || 0, w.t) + 12 * 3600 * hits;
  w.stats.radarsHit = (w.stats.radarsHit || 0) + 1;
  u.hp -= hits * wp.kg / 200;
  if (u.side === w.player) { note(w, `${u.name}: el radar quedó destruido. Reemplazarlo lleva ${12 * hits} h.`, 'alerta'); emit(w, 'perdida', u.name, u.id); }
  else note(w, `${u.name} dejó de emitir de golpe: probable impacto.`);
  if (u.hp <= 0) sink(w, u, s.side, wp.name);
}

/** Aviones con antirradiación: tiran cuando el radar está a tiro y emitiendo, y vuelven sin misiles. */
function seadFire(w, u) {
  const o = u.order, t = unitById(w, o.target), left = u.ammo.yj91 || 0;
  if (!t || t.dead || !left) return goHome(w, u);
  if (!t.radar || distKm(u, t) > WEAPONS.yj91.km * 0.95) return;
  const n = Math.min(4, left); u.ammo.yj91 -= n;
  fire(w, { side: u.side, from: u, weapon: 'yj91', n, target: { kind: 'unit', id: t.id, lon: t.lon, lat: t.lat } });
}

export function runCombat(w, dt) {
  const noise = { tw: jammers(w, 'cn'), cn: jammers(w, 'tw') };
  for (const u of w.units) {
    if (u.dead) continue;
    u.full ||= { ...u.ammo };
    if (u.order?.kind === 'sead') seadFire(w, u);
    autoEngage(w, u, noise[u.side]);
  }
  for (const s of w.salvos) {
    const wp = WEAPONS[s.weapon];
    // con datalink, el misil corrige mientras su bando siga viendo al blanco
    if (s.target.kind === 'unit') { const tr = w.tracks[s.side].get(s.target.id); if (tr && w.t - tr.seen < 60 && (!tr.only || tr.only.includes(s.by))) { s.target.lon = tr.lon; s.target.lat = tr.lat; } }
    intercept(w, s);
    if (s.n <= 0) continue;
    const d = distKm(s, s.target), step = wp.kmh * dt / 3600;
    s.hdg = bearing(s, s.target);
    if (d <= step) { s.lon = s.target.lon; s.lat = s.target.lat; arrive(w, s); s.n = 0; }
    else Object.assign(s, destination(s, s.hdg, step));
    // se ven venir cuando algún radar propio los tiene en el horizonte
    if (!s.seen && s.side !== w.player && wp.cls !== 'torp' && s.n > 0 && w.units.some(u => u.side === w.player && u.radar && distKm(u, s) < Math.min(platform(u).radarKm, horizonKm(u.alt || 3, altitude(s))))) {
      s.seen = true;
      if (wp.cls === 'ashm' || wp.cls === 'strike') { note(w, `Misiles entrantes: ${s.n} × ${wp.ballistic ? 'balístico' : 'crucero'}.`, 'alerta'); emit(w, 'misiles', 'Misiles entrantes', s.id); }
    }
  }
  w.salvos = w.salvos.filter(s => s.n > 0);
}

