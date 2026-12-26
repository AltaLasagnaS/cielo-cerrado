// @ts-check
// Inteligencia del jugador: informes con demora, error y a veces falsos; lo que comparte el aliado;
// y señales sobre si EE. UU. va a entrar. La verdad de cada informe queda oculta hasta comprobarlo.
import { distKm, destination } from '../../physics/geo.js';
import { SOURCES, SHARING, SIGNALS } from '../../data/theater/intel.js';
import { platform, note, emit } from './world.js';

const pick = (w, list) => list[Math.floor(w.rng() * list.length)];
const between = (w, [a, b]) => a + w.rng() * (b - a);

/** Genera (con baja frecuencia) informes de cada fuente y entrega los que ya llegaron. */
export function updateIntel(w, dt) {
  for (const [key, s] of Object.entries(SOURCES)) {
    if (key === 'aliado' && (w.us.sharing === 0 || w.player === 'cn')) continue;
    const every = s.every * 60 * (key === 'aliado' ? [1, 3, 1.2, 0.5][w.us.sharing] : 1);
    if (w.rng() < dt / every) makeReport(w, key);
  }
  for (const r of w.reports) {
    if (!r.arrived && w.t >= r.at) {
      r.arrived = true;
      note(w, `Informe ${r.grade} · ${SOURCES[r.src].name}: ${r.text}`, 'intel');
      if (r.priority) emit(w, 'informe', r.text, r.id);
    }
    // comprobación: si una unidad propia tiene sensores sobre el punto, el informe se confirma o se cae
    if (r.arrived && r.status === 'sin confirmar') check(w, r);
  }
  w.reports = w.reports.filter(r => !r.arrived || w.t - r.at < 12 * 3600);
  if (w.player === 'tw') usSignals(w);
}

function makeReport(w, key) {
  const s = SOURCES[key];
  const enemy = w.units.filter(u => u.side === (w.player === 'tw' ? 'cn' : 'tw') && !u.dead && platform(u).kind !== 'site' && (platform(u).kind !== 'sub' || key === 'aliado')
    && (key !== 'sigint' || u.radar) && (key !== 'sat' || platform(u).kind === 'sea')
    && (key !== 'aliado' || w.us.sharing >= 3 || ['sea', 'sub'].includes(platform(u).kind) || ['alerta temprana', 'bombardero'].includes(platform(u).role)));
  if (!enemy.length) return;
  const truth = w.rng() < s.truth, ref = pick(w, enemy);
  const delay = between(w, s.delay) * 60 * (key === 'aliado' && w.us.sharing === 1 ? 4 : 1);
  // un informe falso apunta a un lugar donde no hay nada
  const pos = truth ? destination(ref, w.rng() * 360, w.rng() * s.err) : destination(ref, w.rng() * 360, 120 + w.rng() * 250);
  const what = truth || key !== 'humint' ? reportedClass(w, key, ref) : pick(w, ['un grupo anfibio', 'lanchas de desembarco', 'buques mineros']);
  w.reports.push({
    id: w.nextId++, src: key, grade: s.grade, truth, ref: truth ? ref.id : null, lon: pos.lon, lat: pos.lat, err: s.err,
    seenAt: w.t, at: w.t + delay, arrived: false, status: 'sin confirmar', priority: !truth || platform(ref).role === 'destructor',
    text: `${what} (error ±${s.err} km, dato de hace ${Math.round(delay / 60)} min)`,
  });
}

function reportedClass(w, key, u) {
  const p = platform(u);
  if (key === 'sigint') return `emisiones de radar compatibles con ${p.role === 'destructor' ? 'un destructor' : p.kind === 'air' ? 'una aeronave' : 'un buque de guerra'}`;
  if (key === 'sat' || key === 'aliado') return p.name;
  return p.kind === 'air' ? 'aviones militares' : p.role === 'pesquero' ? 'concentración de pesqueros' : 'buque militar';
}

function check(w, r) {
  const seen = [...w.tracks[w.player].values()].some(t => t.side !== w.player && t.side !== 'nt' && t.seen >= r.seenAt && distKm(t, r) < Math.max(40, r.err * 2));
  if (seen) { r.status = 'confirmado'; w.stats.reportsTrue++; return; }
  // para descartarlo hace falta haber estado mirando ahí
  const looking = w.units.some(u => u.side === w.player && !u.dead && platform(u).kind !== 'site' && distKm(u, r) < 35);
  if (looking && !r.truth) { r.status = 'descartado'; w.stats.reportsFalse++; note(w, `Se descarta un informe de ${SOURCES[r.src].name}: en el lugar no hay nada.`, 'intel'); }
}

function usSignals(w) {
  if (w.t < w.us.nextSignal) return;
  w.us.nextSignal = w.t + (5 + w.rng() * 7) * 3600;
  // las señales no siempre son coherentes: 1 de cada 4 corresponde a otra intención
  const intent = w.rng() < 0.75 ? w.us.intent : pick(w, Object.keys(SIGNALS));
  const [kind, text] = pick(w, SIGNALS[intent]);
  note(w, `${kind === 'privado' ? 'Canal reservado' : 'Público'}: ${text}`, 'politica');
  w.us.seen++;
  emit(w, 'politica', text);
}

/** El jugador pide más intercambio. Responde según la intención oculta, con azar. */
export function askForSharing(w) {
  if (w.t - w.us.asked < 4 * 3600 && w.us.asked) return 'Ya se pidió hace poco: hay que esperar.';
  w.us.asked = w.t || 1;
  const odds = { entra: 0.75, duda: 0.4, no: 0.15 }[w.us.intent];
  if (w.us.sharing < 3 && w.rng() < odds) {
    w.us.sharing++;
    note(w, `EE. UU. amplía el intercambio: ${SHARING[w.us.sharing]}`, 'politica');
    return 'Aceptado.';
  }
  note(w, 'EE. UU. responde que por ahora no puede compartir más.', 'politica');
  return 'Rechazado por ahora.';
}
