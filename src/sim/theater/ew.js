// @ts-check
// Guerra electrónica: interferencia de ruido y silencio de radares (docs/taiwan/INVESTIGACION.md §9).
// Ecuación de interferencia de apoyo (NAWCWD TP 8347 §4-9): J/S ∝ R_blanco⁴ / R_interferidor². Como el ruido
// del interferidor se suma al del receptor, el alcance baja a R = R₀·(1 + J/N)^(−1/4), con J/N ∝ 1/R_interferidor².
import { distKm, bearing, horizonKm } from '../../physics/geo.js';
import { platform, note } from './world.js';
import { WEAPONS } from '../../data/theater/weapons.js';

// J/N a 100 km. Con la potencia de fichas públicas y un radar sin protección daría ~10⁴ de frente: estos
// valores de diseño son mucho menores porque los radares modernos saltan de frecuencia y anulan lóbulos.
const JN_MAIN = 40, JN_SIDE = 1.5, MAIN_DEG = 8;
const EMCON_KM = 30, EMCON_S = 300;
const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

export const isJamming = u => !!u.jam && !u.dead && !!platform(u).jam;
/** Interferidores de un bando en este momento. */
export const jammers = (w, side) => w.war ? w.units.filter(u => u.side === side && isJamming(u)) : [];

// --- comunicaciones ---
// Un avión que corta comunicaciones deja a los buques y aviones que alcanza sin enlace: siguen viendo y tirando con lo
// propio, pero no comparten lo que ven. Los sitios de tierra tienen línea fija y los submarinos no transmiten (diseño).
export const isCutting = u => !!u.jam && !u.dead && !!platform(u).comms;
/** Aviones de un bando que están cortando comunicaciones. */
export const cutters = (w, side) => w.war ? w.units.filter(u => u.side === side && isCutting(u)) : [];
/** El avión que le corta el enlace a `u`, o null. */
export const cutBy = (list, u) => ['site', 'sub'].includes(platform(u).kind) ? null
  : list.find(j => distKm(u, j) <= Math.min(platform(j).comms || 0, horizonKm(j.alt, u.alt || 3))) || null;
/** ¿Puede usar `u` esta pista? Si solo la ven unidades sin enlace, nada más que ellas. */
export const canUse = (tr, u) => !tr.only || tr.only.includes(u.id);

/** Fracción del alcance que le queda al radar `s` mirando hacia `t` (1 = sin interferencia). */
export function jamFactor(list, s, t) {
  if (!list.length) return 1;
  let jn = 0; const look = bearing(s, t);
  for (const j of list) {
    const d = Math.max(5, distKm(s, j));
    if (d > (platform(j).jam || 0)) continue;
    jn += (gap(bearing(s, j), look) < MAIN_DEG ? JN_MAIN : JN_SIDE) * j.n * (100 / d) ** 2 / 2;
  }
  return (1 + jn) ** -0.25;
}

/** Peor alcance restante de un radar propio, en cualquier dirección, y el rumbo de donde viene la interferencia. */
export function jamState(w, u) {
  if (!u.radar) return null;
  const list = jammers(w, u.side === 'tw' ? 'cn' : 'tw').filter(j => distKm(u, j) <= (platform(j).jam || 0));
  if (!list.length) return null;
  const near = list.sort((a, b) => distKm(u, a) - distKm(u, b))[0];
  return { left: jamFactor(list, u, near), brg: Math.round(bearing(u, near)) };
}

export function runEw(w) {
  for (const u of w.units) {
    // radares que se callaron o que quedaron dañados: vuelven solos
    if (u.quiet && w.t >= u.quiet) { u.quiet = 0; if (!u.radarOut) u.radar = true; }
    if (u.radarOut && w.t >= u.radarOut) { u.radarOut = 0; u.radar = true; if (u.side === w.player) note(w, `${u.name}: radar reparado.`); }
  }
  if (!w.war) return;
  // apagar el radar cuando el antirradiación ya está cerca: pierde la guía (Kosovo, §9)
  for (const s of w.salvos) {
    if (WEAPONS[s.weapon].cls !== 'arm' || s.steady) continue;
    const u = w.units.find(x => x.id === s.target.id);
    if (!u || u.dead || !u.radar || distKm(u, s) > EMCON_KM) continue;
    // una batería con balísticos encima no se calla: perdería todo lo demás
    if (u.type === 'samTW' && w.salvos.some(x => x.side !== u.side && WEAPONS[x.weapon].ballistic && distKm(x.target, u) < 40)) continue;
    // si no los maneja el jugador, la mitad de las dotaciones reacciona a tiempo
    if (u.side === w.player ? !w.auto.emcon : w.rng() < 0.5) { s.steady = true; continue; }
    u.radar = false; u.quiet = w.t + EMCON_S;
    if (u.side === w.player) note(w, `${u.name} apaga el radar: viene un antirradiación.`, 'alerta');
  }
  if (w.t % 600) return;
  const cuts = cutters(w, w.player === 'tw' ? 'cn' : 'tw'), alone = cuts.length ? w.units.filter(u => u.side === w.player && !u.convoy && cutBy(cuts, u)) : [];
  if (alone.length && w.t >= (w.cutNote || 0)) { w.cutNote = w.t + 7200; note(w, `Comunicaciones cortadas: ${alone.length} ${alone.length > 1 ? 'unidades ven y tiran solas, sin compartir contactos' : 'unidad ve y tira sola, sin compartir contactos'}.`, 'alerta'); }
  const hit = w.units.filter(u => u.side === w.player && platform(u).kind !== 'air' && (jamState(w, u)?.left ?? 1) < 0.6);
  if (hit.length && w.t >= (w.jamNote || 0)) { w.jamNote = w.t + 7200; note(w, `Interferencia electrónica: ${hit.length} radar${hit.length > 1 ? 'es ven' : ' ve'} mucho menos lejos (${hit.slice(0, 2).map(u => u.name.split(' (')[0]).join(', ')}).`, 'alerta'); }
}
