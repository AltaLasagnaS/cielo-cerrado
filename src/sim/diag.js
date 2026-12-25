// @ts-check
// ---------------- DIAGNÓSTICO DE TIRO ----------------
// Por qué una defensa no disparó (docs/FISICA.md §6). Se anota la decisión real del motor en el momento en
// que la toma: cada evaluación de una batería contra un blanco que tiene cerca deja un motivo. No consume
// azar ni cambia resultados. El debrief muestra, por unidad, los blancos a los que nunca les tiró.
import { D } from '../data/index.js';
import { S } from './state.js';

/** Motivos, con el texto que ve el jugador. */
export const WHY = {
  moving: 'estaba trasladándose', launcher: 'tenía el lanzador dañado', ammo: 'no le quedaba munición (o estaba recargando)',
  channels: 'tenía todos sus canales ocupados', track: 'no le llegó una pista que pudiera usar', reaction: 'todavía estaba en tiempo de reacción',
  taken: 'ya le estaba tirando otra batería', decoy: 'la pista estaba clasificada como señuelo', drone: 'tiene orden de no gastar en drones',
  tbm: 'no puede contra balísticos', envelope: 'nunca lo tuvo dentro de su alcance y altura', fast: 'el blanco era demasiado rápido para su misil',
  silent: 'tenía el radar apagado y su misil lo necesita para guiarse', cover: 'su radar no cubría el punto de encuentro (sector, relieve o alcance)',
  better: 'otra batería tenía un tiro mejor', layer: 'se lo dejó a una capa más barata'
};

/** Margen sobre el alcance máximo para considerar que el blanco "pasó cerca" de la unidad. */
const NEAR = 1.2;

/** ¿Vale la pena anotar th para u? Solo blancos vivos que la defensa vio y que andan cerca de su alcance. */
function near(u, th) {
  const sm = D(u).sam, s = th.seen;
  return !!sm && th.alive && !!s && Math.hypot(s.x - u.x, s.y - u.y) <= Math.max(sm.maxR || 0, sm.maxRtbm || 0) * NEAR;
}

function entry(u, th) {
  const byUnit = S.diag[u.id] || (S.diag[u.id] = {});
  return byUnit[th.id] || (byUnit[th.id] = { fired: false, why: {} });
}

/** La unidad u no le tiró a th en esta evaluación por el motivo why (clave de WHY). */
export function noShot(u, th, why) {
  if (!S.diag || !near(u, th)) return;
  const e = entry(u, th); e.why[why] = (e.why[why] || 0) + 1;
}

/** La unidad u le tiró a th. */
export function didShoot(u, th) { if (S.diag) entry(u, th).fired = true; }

/**
 * Resumen por unidad: cuántos blancos le pasaron cerca sin que les tirara y el motivo principal de cada
 * uno (el que más se repitió). → [{ name, threats, reasons: [{ why, text, n }] }], de más a menos blancos.
 */
export function diagSummary() {
  const out = [];
  for (const u of S.units) {
    const d = S.diag?.[u.id]; if (!d) continue;
    const count = {}; let threats = 0;
    for (const e of Object.values(d)) {
      if (e.fired) continue;
      const main = Object.entries(e.why).sort((a, b) => b[1] - a[1])[0]; if (!main) continue;
      threats++; count[main[0]] = (count[main[0]] || 0) + 1;
    }
    if (threats) out.push({ name: u.name, threats, reasons: Object.entries(count).sort((a, b) => b[1] - a[1]).map(([why, n]) => ({ why, text: WHY[why], n })) });
  }
  return out.sort((a, b) => b.threats - a.threats);
}
