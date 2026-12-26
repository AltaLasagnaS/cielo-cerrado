// @ts-check
// ---------------- CONTROLES DE SIMULACIÓN ----------------
// Barra sobre el mapa: iniciar/pausar, reiniciar, velocidad y vista del defensor.
import { fmtT } from '../util/format.js';
import { S } from '../sim/state.js';
import { startSim, runOver } from '../sim/engine.js';
import { setRandom, seeded } from '../util/rng.js';
import { isMonteCarloRunning } from '../sim/montecarlo.js';
import { draw } from '../render/draw.js';
import { $ } from './dom.js';
import { resetSim } from './app.js';
import { schedCov } from './coverage.js';
import { setMode, toast } from './modes.js';
import { renderAll } from './panels/index.js';
import { campaignBattle, campaignBlocks } from './campaign.js';
import { kyivPlacing, kyivBattle, kyivStart } from './kyiv.js';
import { renderStats, renderLog } from './panels/results.js';
import { renderScenario } from './panels/scenario.js';
import { AUTO_PHASES } from '../sim/pace.js';

/** Multiplicadores de tiempo (1× = tiempo real; un Shahed tarda ~20 min en cruzar 60 km). */
const SPEEDS = [1, 5, 15, 30, 60];

export function initControls() {
  $('#speeds').innerHTML = `<button data-s="auto" title="Rápido cuando no pasa nada, lento cuando hay combate">Auto</button>` + SPEEDS.map(s => `<button data-s="${s}">${s}×</button>`).join('');
  $('#speeds').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s === 'auto') S.auto = true; else { S.auto = false; S.speed = +b.dataset.s; } updatePlay(); };
  $('#play').onclick = togglePlay;
  $('#reset').onclick = () => { if (campaignBlocks('reiniciar')) return; resetSim(); renderAll(); };
  $('#view').onchange = e => {
    // en la guardia se juega como el defensor: sin vista de la verdad ni del atacante
    if (campaignBattle() && e.target.value !== 'def') { e.target.value = 'def'; campaignBlocks('cambiar de vista'); }
    renderAll(); renderStats(); renderLog(); renderScenario(); draw(); };
}

/** Iniciar → pausar → seguir; al terminar, "nueva corrida" vuelve al modo edición. */
export function togglePlay() {
  if (isMonteCarloRunning()) return;
  // en una guardia, el botón solo pausa y sigue: la corrida la arma y la cierra la campaña
  if (campaignBattle()) { S.running = !S.running; updatePlay(); return; }
  if (kyivPlacing()) { kyivStart(); return; }
  if (!S.started) { if (!S.setup.salvos.length) { toast('Agregá al menos un ataque en la pestaña Ataque.'); return; } setMode('select'); startRun(); S.running = true; schedCov(); }
  else if (runOver()) { resetSim(); return; }
  else S.running = !S.running;
  updatePlay();
}

/**
 * Arranca una corrida con semilla a la vista: el mismo escenario con la misma semilla (y las mismas órdenes)
 * da exactamente el mismo resultado. S.nextSeed la fija (repetir); si no, se sortea.
 */
function startRun() {
  S.seed = S.nextSeed ?? 1 + Math.floor(Math.random() * 999999); S.nextSeed = null;
  setRandom(seeded(S.seed));
  startSim();
}

/** Vuelve a correr la que terminó: mismo escenario, misma semilla y las mismas órdenes en el mismo instante. */
export function replaySeed() {
  const seed = S.seed; if (seed == null) return;
  const orders = S.orders.map(o => ({ ...o })), rules = S.startRules;
  resetSim(); S.nextSeed = seed; Object.assign(S, rules); renderAll(); togglePlay();
  if (S.started) S.script = orders;
}

/** Refresca el botón principal, la velocidad marcada y el reloj. */
export function updatePlay() {
  document.body.classList.toggle('kyiv', kyivPlacing() || kyivBattle());   // en la campaña no se agregan medios ni ataques
  document.body.classList.toggle('started', S.started);   // antes de iniciar, sin resultados ni registro
  $('#play').textContent = S.running ? '❚❚ Pausa' : (S.started ? (campaignBattle() || !runOver() ? '▶ Seguir' : '↺ Nueva corrida') : kyivPlacing() ? '▶ Empezar la noche' : '▶ Iniciar');
  for (const b of $('#speeds').children) b.classList.toggle('act', S.auto ? b.dataset.s === 'auto' : +b.dataset.s === S.speed);
  $('#clock').textContent = fmtT(S.t);
  renderTimeScale();
}

/** Velocidad efectiva actual (× tiempo real). */
export const currentSpeed = () => S.auto ? AUTO_PHASES[S.autoPhase].speed : S.speed;

const span = s => s < 60 ? s + ' s' : (s / 60) + ' min';
/** Texto que explica la escala de tiempo: "15× · 1 s real = 15 s simulados". */
export function renderTimeScale() {
  const sp = currentSpeed();
  $('#tscale').textContent = (S.auto ? 'Auto ' + sp + '× (' + AUTO_PHASES[S.autoPhase].text + ')' : sp + '×') + ' · 1 s real = ' + span(sp) + (sp === 1 ? ' (tiempo real)' : ' simulados');
}
