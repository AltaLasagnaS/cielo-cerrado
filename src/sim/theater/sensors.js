// @ts-check
// Detección y pistas. Cada bando solo sabe lo que sus sensores (o sus informes) le dicen.
//   radar: alcance ∝ rcs^¼, limitado por el horizonte; escucha (ESM): oye radares encendidos más lejos,
//   pero con una posición muy imprecisa. Identificación: cerca y con radar, o a la vista.
import { distKm, horizonKm, destination } from '../../physics/geo.js';
import { platform, note, emit, clockText } from './world.js';
import { jammers, jamFactor, isJamming, isCutting, cutters, cutBy } from './ew.js';

const SWEEP_AIR_M = 3;   // altura mínima de un blanco de superficie para el horizonte
export const LEVELS = ['sin identificar', 'clasificado', 'identificado'];

/** Alcance de radar (km) de `s` contra `t`. */
export function radarRange(s, t) {
  const ps = platform(s), pt = platform(t);
  if (!s.radar || !ps.radarKm) return 0;
  const byPower = ps.radarKm * Math.pow(pt.rcs / 5, 0.25);
  return Math.min(byPower, horizonKm(s.alt || SWEEP_AIR_M, t.alt || SWEEP_AIR_M));
}
/** Alcance de escucha (km) de `s` sobre las emisiones de `t`. */
export function esmRange(s, t) {
  const ps = platform(s), pt = platform(t);
  // un interferidor se delata: se lo oye desde más lejos que a un radar
  const loud = isJamming(t) || isCutting(t) ? 450 : t.radar ? pt.radarKm * 1.3 : 0;
  if (!ps.esm || !loud) return 0;
  return Math.min(loud, horizonKm(s.alt || SWEEP_AIR_M, t.alt || SWEEP_AIR_M) * 1.15);
}

const speedRatio = u => (u.kmh || 0) / Math.max(1, platform(u).kmh);
/** Alcance de sonar (km) de `s` contra `t`: depende del ruido del blanco y de la velocidad de ambos. */
export function sonarRange(s, t) {
  const ps = platform(s), pt = platform(t);
  if (!ps.sonarKm || !['sea', 'sub'].includes(pt.kind)) return 0;
  const noise = pt.kind === 'sub' ? (pt.noise || 0.5) * (t.snorkeling ? 2.5 : 1) : 1.8;
  const loud = Math.min(2.5, 0.8 + 0.4 * speedRatio(t) ** 2), deaf = ps.kind === 'air' ? 1 : 1 / (1 + Math.max(0, speedRatio(s) - 1));
  return ps.sonarKm * noise * loud * deaf;
}

/** Mejor observación de la unidad `t` por el bando `side`, o null. */
function observe(w, side, sensors, t, noise) {
  let best = null;
  const tk = platform(t).kind;
  for (const s of sensors) {
    const d = distKm(s, t), sk = platform(s).kind;
    let o = null;
    // bajo el agua: solo el sonar (y el radar mientras el submarino saca el snorkel)
    if (tk === 'sub' || sk === 'sub') {
      const sr = sonarRange(s, t);
      if (d <= sr && w.rng() < 0.3) o = { how: 'sonar', err: 1 + d * 0.1, level: d < sr * 0.4 ? 2 : 1, by: s };
      else if (tk === 'sub' && t.snorkeling && s.radar && d <= Math.min(30, platform(s).radarKm)) o = { how: 'radar', err: 0.5, level: 1, by: s };
      if (o && (!best || o.level > best.level || (o.level === best.level && o.err < best.err))) best = o;
      continue;
    }
    let rr = radarRange(s, t);
    if (noise.length && d <= rr) rr *= jamFactor(noise, s, t);
    if (d <= rr) o = { how: 'radar', err: 0.5 + d * 0.005, level: d <= Math.min(rr * 0.35, 60) ? 1 : 0, by: s };
    if (d <= (platform(t).kind === 'air' ? 18 : 22) && s.alt >= 0 && platform(s).kind !== 'site') o = { how: 'vista', err: 0.2, level: 2, by: s };
    if (!o && d <= esmRange(s, t)) o = { how: 'escucha', err: 8 + d * 0.08, level: 1, by: s };
    if (o && (!best || o.level > best.level || (o.level === best.level && o.err < best.err))) best = o;
  }
  return best;
}

const TRACK_NAMES = { air: 'A', sea: 'S', site: 'T', sub: 'U' };

/** Actualiza las pistas de un bando. */
export function updateTracks(w, side) {
  const tracks = w.tracks[side];
  const noise = jammers(w, side === 'tw' ? 'cn' : 'tw');
  const sensors = w.units.filter(u => u.side === side && !u.dead && (platform(u).radarKm > 0 || platform(u).sonarKm || platform(u).esm));
  // sin enlace: lo que ven esas unidades no llega a las demás
  const cuts = cutters(w, side === 'tw' ? 'cn' : 'tw'), alone = cuts.length ? sensors.filter(s => cutBy(cuts, s)) : [];
  const linked = alone.length ? sensors.filter(s => !alone.includes(s)) : sensors;
  for (const t of w.units) {
    if (t.side === side || t.dead || platform(t).kind === 'site') continue;
    let o = observe(w, side, linked, t, noise), tr = tracks.get(t.id), only = null;
    if (!o && alone.length) {
      const seers = alone.map(s => ({ s, o: observe(w, side, [s], t, noise) })).filter(x => x.o);
      if (seers.length) { o = seers.sort((a, b) => b.o.level - a.o.level || a.o.err - b.o.err)[0].o; only = seers.map(x => x.s.id); }
    }
    if (!o) continue;
    const jitter = () => destination(t, w.rng() * 360, w.rng() * o.err * 0.6);
    if (!tr) {
      tr = { id: t.id, code: `${TRACK_NAMES[platform(t).kind]}-${String(++w.seq[side]).padStart(2, '0')}`, kind: platform(t).kind, level: 0, first: w.t, intruder: false };
      tracks.set(t.id, tr);
      if (side === w.player) { note(w, `Contacto ${tr.code} (${tr.kind === 'air' ? 'aéreo' : tr.kind === 'sub' ? 'SUBMARINO' : 'superficie'}) por ${o.how}.`); if (t.side !== 'nt' && (!w.war || tr.kind === 'sub')) emit(w, 'contacto', `Contacto nuevo ${tr.code}`, t.id); }
    }
    const lost = tr.seen !== undefined && w.t - tr.seen > 900;
    if (lost && side === w.player) note(w, `Se recupera ${tr.code}.`);
    const p = o.how === 'vista' ? { lon: t.lon, lat: t.lat } : jitter();
    Object.assign(tr, { lon: p.lon, lat: p.lat, hdg: t.hdg, kmh: o.how === 'escucha' ? null : t.kmh, seen: w.t, how: o.how, err: o.err });
    if (only) tr.only = only; else delete tr.only;
    if (o.level > tr.level) {
      tr.level = o.level;
      if (side === w.player && o.level === 2) {
        note(w, `${tr.code} identificado ${o.how === 'sonar' ? 'por sonar' : 'a la vista'} por ${o.by.name}: ${platform(t).name}${t.side === 'nt' ? ' (civil)' : ''}, ${clockText(w.t)}.`, t.side !== 'nt' ? 'alerta' : 'info');
        if (t.side !== 'nt') w.stats.identified++;
      }
    }
    // en guerra, con el espacio aéreo cerrado, un avión que no responde es hostil (IFF)
    if (w.war && tr.kind === 'air' && t.side !== 'nt' && o.how === 'radar') tr.side = t.side;
    if (w.war && o.how === 'sonar' && t.side !== 'nt') tr.side = t.side;
    // China sabe que viene un convoy: cualquier mercante que detecta es del convoy
    if (side === 'cn' && t.convoy) tr.side = 'tw';
    // una flota de invasión cargada no se confunde con otra cosa
    if (side === 'tw' && t.troops !== undefined) { tr.side = 'cn'; tr.level = Math.max(tr.level, 1); tr.label = platform(t).name; }
    if (tr.level > 0) { tr.label = platform(t).name; tr.side = t.side === 'nt' && tr.level < 2 ? undefined : t.side; }
  }
  // las pistas viejas se apagan
  for (const id of tracks.keys()) { const u = w.units.find(x => x.id === id); if (!u || u.dead) { const tr = tracks.get(id); if (w.t - tr.seen < 600) tracks.delete(id); } }
  for (const [id, tr] of tracks) if (w.t - tr.seen > (tr.kind === 'air' ? 900 : 6 * 3600)) tracks.delete(id);
}
