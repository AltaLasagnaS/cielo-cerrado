// @ts-check
// ---------------- GEODESIA ----------------
// Distancias y rumbos sobre la Tierra esférica, para el teatro (miles de km). lon/lat en grados.
import { HORIZON_K } from './constants.js';

export const R_EARTH = 6371;   // km
const D2R = Math.PI / 180;

/** Distancia de círculo máximo, km. */
export function distKm(a, b) {
  const dLat = (b.lat - a.lat) * D2R, dLon = (b.lon - a.lon) * D2R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Rumbo inicial de a hacia b (0° = norte, horario). */
export function bearing(a, b) {
  const y = Math.sin((b.lon - a.lon) * D2R) * Math.cos(b.lat * D2R);
  const x = Math.cos(a.lat * D2R) * Math.sin(b.lat * D2R) - Math.sin(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.cos((b.lon - a.lon) * D2R);
  return (Math.atan2(y, x) / D2R + 360) % 360;
}
/** Punto a `km` de p con rumbo `brg`. */
export function destination(p, brg, km) {
  const d = km / R_EARTH, th = brg * D2R, f1 = p.lat * D2R, l1 = p.lon * D2R;
  const f2 = Math.asin(Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(th));
  const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * Math.sin(f2));
  return { lon: l2 / D2R, lat: f2 / D2R };
}
/** Horizonte radar (km) entre dos alturas en metros, con refracción 4/3 (mismo factor que el simulador). */
export const horizonKm = (h1, h2) => HORIZON_K * (Math.sqrt(Math.max(0, h1)) + Math.sqrt(Math.max(0, h2)));
