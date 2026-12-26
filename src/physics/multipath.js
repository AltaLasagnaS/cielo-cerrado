// @ts-check
// ---------------- MULTITRAYECTO SOBRE EL MAR ----------------
// Un blanco bajo se ve dos veces: directo y reflejado en el agua. Según la diferencia de camino, los ecos se suman
// o se anulan, y el radar puede apuntar entre el blanco y su reflejo. Opcional (S.multipath, apagado por defecto).
// Ver docs/FISICA.md §2 (detección) y §7 (puntería).
import { BANDS } from '../data/index.js';
import { surf } from './terrain.js';
import { HORIZON_K } from './constants.js';

/** Altura significativa de ola (m) por grado de mar: punto medio de cada rango de la escala Douglas. */
const WAVE_M = [0, 0.05, 0.3, 0.875, 1.875, 3.25, 5];
/** Topes de F: antena, blanco y olas reales no son puntos quietos y borran los extremos (estimado). */
export const F_MIN = 0.3, F_MAX = 1.7;
/** Ancho relativo de los saltos de frecuencia de un radar ágil (estimado). */
const AGILE = 0.05;

/** Pk que se pierde con el blanco pegado al agua y mar liso (estimado: no hay medición pública). */
export const AIM_LOSS = 0.3;

/** Caída (m) de la superficie a d km con Tierra 4/3: h = (d / HORIZON_K)². */
const drop = d => (d / HORIZON_K) ** 2;

/** Cuánto refleja el mar (0–1): reflexión coherente de una superficie rugosa (Ament). sigma: desvío de altura, m. */
export const roughness = (sigma, sinPsi, lambda) => Math.exp(-2 * (2 * Math.PI * sigma * sinPsi / lambda) ** 2);

/** Punto de rebote: alturas de antena (a) y blanco (b) vistas desde ahí y reflexión ρ. null si no hay rebote útil. */
function bounce(h1, h2, R, ghz, sea) {
  const d1 = R * h1 / (h1 + h2), a = h1 - drop(d1), b = h2 - drop(R - d1);
  if (!(a > 0 && b > 0)) return null;   // detrás del horizonte del rebote no hay reflejo
  const lambda = 0.3 / ghz, D = R * 1000, sigma = WAVE_M[Math.min(6, Math.max(0, Math.round(sea)))] / 4;
  return { a, b, lambda, D, rho: roughness(sigma, Math.min(1, (a + b) / D), lambda) };
}

/** ¿El blanco y el punto de rebote están sobre el mar? */
function overSea(ux, uy, uz, rr, agl, x, y) {
  if (!(uz > 0 && agl > 0 && rr > 0) || surf(x, y) > 0) return false;
  const k = uz / (uz + agl);
  return surf(ux + (x - ux) * k, uy + (y - uy) * k) <= 0;
}

/**
 * Factor F del campo en el blanco (1 = espacio libre, 0 = anulado, 2 = doble). El eco cambia con F⁴.
 * h1, h2: alturas de antena y blanco sobre el mar (m); R: distancia (km); ghz: frecuencia; sea: grado de mar.
 */
export function twoRay(h1, h2, R, ghz, sea = 0) {
  const m = bounce(h1, h2, R, ghz, sea); if (!m) return 1;
  return Math.sqrt(Math.max(0, 1 + m.rho * m.rho - 2 * m.rho * Math.cos(4 * Math.PI * m.a * m.b / (m.lambda * m.D))));
}

/**
 * F⁴ para el radar r en (ux, uy) con la antena a uz m, contra un blanco a rr km y agl m sobre (x, y).
 * 1 si el blanco o el punto de rebote no están sobre el mar. Un radar ágil promedia varias frecuencias.
 */
export function multipathGain(r, ux, uy, uz, rr, agl, x, y, wx) {
  const ghz = BANDS[r.band]?.ghz;
  if (!ghz || !overSea(ux, uy, uz, rr, agl, x, y)) return 1;
  const sea = wx?.sea ?? 2, list = r.agile ? [-1, -0.5, 0, 0.5, 1].map(s => ghz * (1 + s * AGILE)) : [ghz];
  return list.reduce((s, f) => s + Math.min(F_MAX, Math.max(F_MIN, twoRay(uz, agl, rr, f, sea))) ** 4, 0) / list.length;
}

/**
 * Factor de Pk (0,7–1) por el error de puntería en altura de un misil guiado desde tierra: el reflejo entra en el
 * mismo haz que el blanco y el radar apunta entre los dos. Máximo cuando la separación entre ambos es chica frente al
 * ancho del haz; se borra con mar agitado. Mismos argumentos que multipathGain.
 */
export function multipathAim(r, ux, uy, uz, rr, agl, x, y, wx) {
  const B = BANDS[r?.band];
  if (!B?.ghz || !overSea(ux, uy, uz, rr, agl, x, y)) return 1;
  const m = bounce(uz, agl, rr, B.ghz, wx?.sea ?? 2); if (!m) return 1;
  const sep = 2 * m.b / m.D, bw = (r.bwEl || B.bw) * Math.PI / 180;   // ángulo entre el blanco y su imagen; ancho del haz
  return 1 - AIM_LOSS * m.rho * Math.exp(-4 * Math.LN2 * (sep / bw) ** 2);
}
