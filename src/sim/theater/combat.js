// @ts-check
// Combate: misiles en vuelo, quién dispara a qué, defensa por capas y daño.
// Simplificaciones: el interceptor resuelve en el momento en que se lanza (no vuela aparte) y el
// misil atacante busca su blanco al llegar (si el dato era viejo y el blanco se movió, lo pierde).
import { distKm, destination, bearing, horizonKm } from '../../physics/geo.js';
import { WEAPONS, CIWS, SOFT_KILL } from '../../data/theater/weapons.js';
import { platform, unitById, baseById, note, emit } from './world.js';
import { goHome } from './orders.js';

const TORP_AUTO_KM = 15;
const SAM_AUTO = 0.45;      // fracción del alcance máximo a la que tira sola contra aviones: un caza que maniobra se escapa de lejos
const SEEKER_KM = { sea: 15, air: 40, sub: 6 };
/** ¿Sirve el arma contra esa clase de contacto? */
export const canHit = (wp, kind) => wp.cls === 'torp' ? wp.vs.includes(kind) : wp.cls === 'ashm' ? kind === 'sea' : ['aam', 'sam'].includes(wp.cls) && kind === 'air';

/** Lanza n armas. target: {kind:'unit'|'base', id, lon, lat} */
export function fire(w, { side, from, weapon, n, target }) {
  const wp = WEAPONS[weapon];
  w.losses[side].fired += n;
  const s = { id: w.nextId++, side, weapon, n, lon: from.lon, lat: from.lat, target: { ...target }, cool: {}, seen: false, by: from.id, origin: { lon: from.lon, lat: from.lat } };
  w.salvos.push(s);
  if (side === w.player && wp.cls !== 'sam') note(w, `Disparados ${n} ${wp.name}.`);
  return s;
}

const altitude = s => { const wp = WEAPONS[s.weapon]; return wp.cls === 'torp' ? 0 : wp.ballistic ? 40000 : wp.cls === 'aam' || wp.cls === 'sam' ? 8000 : 30; };
const inFlight = (w, side, targetId, cls) => w.salvos.some(s => s.side === side && s.target.id === targetId && (!cls || WEAPONS[s.weapon].cls === cls));
const hostile = (tr, side) => tr.side === (side === 'tw' ? 'cn' : 'tw');

/** Dispara desde una unidad a una pista. Devuelve un texto si no se puede. */
export function engage(w, u, trackId, weapon, n) {
  const tr = w.tracks[u.side].get(trackId), wp = WEAPONS[weapon];
  if (!w.war) return 'No hay hostilidades.';
  if (!tr) return 'Ese contacto ya no está.';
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
function autoEngage(w, u) {
  if (w.roe[u.side] !== 'libres') return;
  const kind = platform(u).kind;
  for (const [weapon, left] of Object.entries(u.ammo)) {
    if (left <= 0 || (u.cool[weapon] || 0) > w.t) continue;
    const wp = WEAPONS[weapon];
    if (wp.cls === 'ashm' && kind === 'air' && u.order?.kind !== 'atacar') continue;
    if (wp.cls === 'sam' && (!u.radar || !wp.pk)) continue;
    const wantAir = wp.cls === 'aam' || wp.cls === 'sam';
    // la antiaérea guarda parte del cargador para los misiles que vengan
    if (wp.cls === 'sam' && left <= (u.full?.[weapon] ?? left) * 0.4) continue;
    // el torpedo corre más, pero de lejos el blanco lo oye venir y maniobra: solo se tira de cerca
    let best = null, bd = wp.cls === 'torp' ? Math.min(TORP_AUTO_KM, wp.km) : wp.km * (wp.cls === 'sam' ? SAM_AUTO : 0.85);
    for (const [id, tr] of w.tracks[u.side]) {
      if (!hostile(tr, u.side) || !canHit(wp, tr.kind) || w.t - tr.seen > (wantAir ? 30 : tr.kind === 'sub' ? 300 : 900)) continue;
      if (inFlight(w, u.side, id, wp.cls)) continue;
      const d = distKm(u, tr);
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
  if (wp.cls !== 'ashm' && wp.cls !== 'strike') return;
  for (const u of w.units) {
    if (u.side === s.side || u.dead || !u.radar || s.n <= 0 || (s.cool[u.id] || 0) > w.t) continue;
    for (const [weapon, left] of Object.entries(u.ammo)) {
      const sam = WEAPONS[weapon];
      if (sam.cls !== 'sam' || left <= 0) continue;
      if (wp.ballistic && !sam.abm) continue;
      const reach = wp.ballistic ? sam.abm.km : Math.min(sam.km, horizonKm(u.alt, altitude(s)));
      const d = distKm(u, s);
      // los balísticos se interceptan sobre la zona que cubre la batería
      if (wp.ballistic ? distKm(u, s.target) > reach || d > reach * 2 : d > reach) continue;
      const shots = Math.min(left, s.n, 8);
      u.ammo[weapon] -= shots; s.cool[u.id] = w.t + 30;
      const pk = wp.ballistic ? sam.abm.pk : sam.pk * (wp.fast ? 0.65 : 1);
      let kills = 0; for (let i = 0; i < shots; i++) if (w.rng() < pk) kills++;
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

function hitBase(w, b, wp, hits) {
  for (let i = 0; i < hits; i++) {
    b.hits++;
    // pista: cada impacto cuesta horas de reparación
    b.closedUntil = Math.min(Math.max(b.closedUntil, w.t) + (wp.kg / 500) * 3600 * 0.8, w.t + 10 * 3600);
    b.fuel = Math.max(0, b.fuel - 3);
    // avión en tierra destruido: los refugios excavados (Chiashan) protegen mucho más
    const types = Object.keys(b.air).filter(t => b.air[t] > 0);
    if (types.length && w.rng() < (b.id === 'hualien' ? 0.1 : 0.45)) { const t = types[Math.floor(w.rng() * types.length)]; b.air[t]--; w.losses[b.side].ground++; w.kills.push({ t: w.t, side: b.side, type: t, name: `en tierra, ${b.name}`, n: 1, by: wp.name, troops: 0, ground: true, home: b.id }); }
  }
  if (b.side === w.player) { note(w, `${b.name}: ${hits} impacto${hits > 1 ? 's' : ''}. Pista cortada hasta dentro de ${Math.round((b.closedUntil - w.t) / 60)} min.`, 'alerta'); emit(w, 'base', `Impactos en ${b.name}`, b.id); }
}

function arrive(w, s) {
  const wp = WEAPONS[s.weapon];
  if (s.target.kind === 'base') {
    let hits = 0; for (let i = 0; i < s.n; i++) if (w.rng() > SOFT_KILL * 0.5) hits++;
    if (hits) hitBase(w, baseById(w, s.target.id), wp, hits);
    return;
  }
  const u = unitById(w, s.target.id);
  if (!u || u.dead) return;
  const air = platform(u).kind === 'air';
  if (distKm(u, s.target) > SEEKER_KM[air ? 'air' : 'sea'] && distKm(u, s) > SEEKER_KM[air ? 'air' : 'sea']) return;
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
  let n = s.n;
  // última capa: cañones y misiles de punto
  for (let c = 0; c < (CIWS[u.type] || 0) * 2 && n > 0; c++) if (w.rng() < (wp.fast ? 0.2 : 0.4)) { n--; w.losses.intercepted++; }
  let hits = 0; for (let i = 0; i < n; i++) if (w.rng() > SOFT_KILL) hits++;
  if (!hits) return;
  u.hp -= hits * wp.kg / 200;
  if (u.side === w.player) note(w, `${u.name}: ${hits} impacto${hits > 1 ? 's' : ''} de ${wp.name}.`, 'alerta');
  else { const tr = w.tracks[w.player].get(u.id); if (tr) note(w, `Impactos en ${tr.code}.`); }
  if (u.hp <= 0) sink(w, u, s.side, wp.name);
}

export function runCombat(w, dt) {
  for (const u of w.units) {
    if (u.dead) continue;
    u.full ||= { ...u.ammo };
    autoEngage(w, u);
  }
  for (const s of w.salvos) {
    const wp = WEAPONS[s.weapon];
    // con datalink, el misil corrige mientras su bando siga viendo al blanco
    if (s.target.kind === 'unit') { const tr = w.tracks[s.side].get(s.target.id); if (tr && w.t - tr.seen < 60) { s.target.lon = tr.lon; s.target.lat = tr.lat; } }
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

