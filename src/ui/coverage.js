// @ts-check
// Orquesta el cálculo de cobertura: se programa con un pequeño retardo (120 ms) para no recalcular
// en cada movimiento de un control, calcula la grilla, la pinta y actualiza el panel.
import { THREATS } from '../data/index.js';
import { wxNow, wxPath } from '../sim/weather-now.js';
import { viewState } from '../sim/replay.js';
import { emitting, mobPhaseOf } from '../sim/contacts.js';
import { MAP } from '../physics/terrain.js';
import { coverageGrid } from '../physics/coverage.js';
import { S } from '../sim/state.js';
import { paintCoverage } from '../render/coverage.js';
import { draw } from '../render/draw.js';
import { renderCovInfo } from './panels/defense.js';

let covTimer = null;

/** Pide recalcular la cobertura (se agrupan los pedidos seguidos). */
export function schedCov() { clearTimeout(covTimer); covTimer = setTimeout(computeCov, 120); }

/** Unidades que cubren en el cuadro que se mira: durante la corrida, solo las que están en pie, desplegadas y emitiendo. */
function coveringUnits(v) {
  if (!v.started) return v.units;
  return v.units.filter(u => u.alive && !mobPhaseOf(u) && emitting(u, v.t));
}

/**
 * Recalcula la cobertura ya mismo. Antes de iniciar es la potencial (con los radares encendidos); durante
 * la corrida y la repetición, la operativa del instante que se mira.
 */
export function computeCov() {
  if (!MAP) return;
  const v = viewState(), live = S.wxLive;
  if (v.replay) S.wxLive = (S.wxPlan || []).filter(c => c.t <= v.t).at(-1)?.weather ?? S.weather;   // el tiempo de ese instante
  const wx = S.wxZones?.length ? wxPath : wxNow();
  // una repetición guarda la fase del traslado como texto; la física solo mira si hay traslado
  const cov = coverageGrid(coveringUnits(v), v.jams, THREATS[S.covRef], S.covAgl, wx, S.multipath);
  S.wxLive = live;
  paintCoverage(cov, MAP.W, MAP.H);
  S._cov = cov; S.covStat = { pct: Math.round(100 * cov.reduce((a, c) => a + (c > 0 ? 1 : 0), 0) / (MAP.W * MAP.H)), operative: v.started };
  draw(); renderCovInfo();
}

let lastSig = '';

/**
 * Pide recalcular cuando cambió algo que mueve la cobertura durante la corrida o la repetición: una unidad
 * perdida, dañada, encendida, apagada o trasladada; un jammer destruido; el tiempo. Lo llama el bucle.
 */
export function watchCoverage() {
  if (!S.started || !S.showCov) return;
  const v = viewState();
  const sig = JSON.stringify([v.replay, v.replay ? (S.wxPlan || []).filter(c => c.t <= v.t).length : S.wxLive,
    v.units.map(u => { const m = !!mobPhaseOf(u); return [u.id, u.alive, !!u.dmgRadar, m, m ? 0 : u.x, m ? 0 : u.y, emitting(u, v.t)]; }),
    v.jams.map(j => [j.id, !!j.dead, !!j.on])]);
  if (sig !== lastSig) { lastSig = sig; schedCov(); }
}
