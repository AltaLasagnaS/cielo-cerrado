// @ts-check
// ===================== CATÁLOGO =====================
// Punto de entrada único a los datos del juego. Todo lo demás importa desde acá.
//
// Revisión OSINT oct-2026. Cada parámetro numérico relevante tiene un rango en UNC
// {min, p (probable), max, c (confianza), src, nota}. El valor "p" es el que usa la simulación:
// applyProbable() lo escribe sobre THREATS/DEFENSES/JAMMERS al importar este módulo.
// min/max los usa el modo Monte Carlo (applySample, ver sim/montecarlo.js).
// RCS y Pk siguen siendo estimaciones: no hay mediciones públicas confiables (ver notas de cada parámetro).
import { FATIGUE } from './crew.js';
import { THREATS } from './threats.js';
import { DEFENSES } from './defenses.js';
import { JAMMERS } from './jammers.js';
import { UNC } from './uncertainty.js';
import { C2_LEVELS } from './c2.js';
import { CLUTTER } from './clutter.js';
import { GATEWAYS } from './datalinks.js';
import { ENV } from './environment.js';

export { WP, SRC, S_, SRC_REF } from './sources.js';
export { BANDS } from './bands.js';
export { CLS_NAME, THREATS } from './threats.js';
export { OBS } from './observed.js';
export { DEFENSES } from './defenses.js';
export { JAMMERS, CRPA_SIZES, JAM_MODES } from './jammers.js';
export { U, PL, RCS_NOTE, VHF_NOTE, PK_NOTE, UNC } from './uncertainty.js';
export { CAL } from './calibration.js';
export { SCENARIOS } from './scenarios.js';
export { C2_LEVELS, C2_DEFAULT, C2_ORDER, C2_NODES, c2FromNet } from './c2.js';
export { DATALINKS, GATEWAYS, gatewaysInto, datalinksOf, commonDatalinks, canShareTrack } from './datalinks.js';
export { WEATHER, WEATHER_DEFAULT } from './weather.js';
export { CLUTTER } from './clutter.js';
export { ENV, TIMES_OF_DAY, TOD_DEFAULT } from './environment.js';
export { FATIGUE, FATIGUE_DEFAULT, campaignFatigue } from './crew.js';
export { ewOfThreat, ewPassive, ewOfJammer, ewOfDefense, headBand, headsHitBy } from './ew-info.js';
export { TARGET_TYPES, TARGET_STATUS, DAMAGED_AT, DAMAGE, UNIT_TARGET, UNIT_DAMAGE, UNIT_COMP_AT } from './targets.js';
export { TERRAIN } from './terrain/index.js';

/** Ficha de catálogo de una unidad desplegada (u.type → DEFENSES[u.type]). */
export const D = u => DEFENSES[u.type];
/**
 * Bando que OPERA una unidad: el dueño explícito del escenario (u.owner: 'UA' | 'RU') o, si no lo tiene,
 * el del catálogo (que puede ser 'both' para equipos que usan los dos bandos). El país que fabricó el
 * equipo no decide de qué lado pelea.
 */
export const sideOf = u => u?.owner || DEFENSES[u.type]?.side;

/** Lee una propiedad anidada por ruta con puntos ('sam.pk.dron'). */
export function getPath(o, path) { return path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
/** Escribe una propiedad anidada por ruta con puntos, creando los objetos intermedios. */
export function setPath(o, path, v) { const ks = path.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null) a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }

/** Qué catálogo corresponde a cada sección de UNC. */
export const CAT_OF = { thr: THREATS, def: DEFENSES, jam: JAMMERS, c2: C2_LEVELS, clu: CLUTTER, gw: GATEWAYS, env: ENV, crew: FATIGUE };

/** Escribe el valor probable (u.p) de cada parámetro con incertidumbre sobre el catálogo. */
export function applyProbable() {
  for (const [kind, set] of Object.entries(UNC)) for (const [k, params] of Object.entries(set)) {
    const obj = CAT_OF[kind][k]; if (!obj) continue;
    for (const [path, u] of Object.entries(params)) {
      if (path === 'alt' && kind === 'def') { obj.alt = u.p; continue; }
      setPath(obj, path, u.p);
    }
  }
}

/**
 * Muestreo triangular (min, moda = probable, max) de un parámetro con incertidumbre.
 * La usa el modo Monte Carlo (sim/montecarlo.js) a través de applySample.
 */
export function sampleU(u, rng = Math.random) {
  const a = u.min, b = u.max, c = u.p; if (b <= a) return c;
  const r = rng(), f = (c - a) / (b - a);
  return r < f ? a + Math.sqrt(r * (b - a) * (c - a)) : b - Math.sqrt((1 - r) * (b - a) * (b - c));
}

/** Sortea todos los parámetros del catálogo dentro de su rango (los enteros se redondean). */
export function applySample(rng = Math.random) {
  for (const [kind, set] of Object.entries(UNC)) for (const [k, params] of Object.entries(set)) {
    const obj = CAT_OF[kind][k]; if (!obj) continue;
    for (const [path, u] of Object.entries(params)) { if (path.startsWith('info.')) continue; let v = sampleU(u, rng); if (/(\.ch|\.mag|decoys)$/.test(path)) v = Math.round(v); setPath(obj, path, v); }
  }
}

applyProbable();
