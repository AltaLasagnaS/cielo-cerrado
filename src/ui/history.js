// @ts-check
// ---------------- DESHACER / REHACER ----------------
// Historial del armado del escenario (antes de iniciar). No hace falta que cada acción se anote: el bucle
// mira S.setup cada tanto y guarda una foto cuando cambió y se quedó quieto (un arrastre es un solo paso).
import { S } from '../sim/state.js';
import { MAP } from '../physics/terrain.js';
import { $ } from './dom.js';
import { renderAll } from './panels/index.js';
import { schedCov } from './coverage.js';
import { toast } from './modes.js';

const MAX = 80;
let past = /** @type {string[]} */ ([]), future = /** @type {string[]} */ ([]), seen = '', key = '';

const snapshot = () => JSON.stringify({ setup: S.setup, wxZones: S.wxZones || [] });
const scenKey = () => (MAP?.key ?? '') + '|' + (S.scen?.name ?? '');

/** Mira si el armado cambió (lo llama el bucle unas veces por segundo, sin ningún botón apretado). */
export function watchSetup() {
  if (S.started) return;
  const k = scenKey(), now = snapshot();
  if (k !== key) { key = k; past = [now]; future = []; seen = now; paint(); return; }   // otro escenario: historial nuevo
  if (now !== seen) { seen = now; return; }   // todavía cambiando
  if (now !== past[past.length - 1]) { past.push(now); if (past.length > MAX) past.shift(); future = []; paint(); }
}

function restore(snap) {
  const v = JSON.parse(snap);
  S.setup = v.setup; S.wxZones = v.wxZones; S.sel = null; S.multi = []; seen = snap;
  renderAll(); schedCov(); paint();
}
function blocked() { if (!S.started) return false; toast('Reiniciá la simulación para deshacer cambios del armado.'); return true; }

export function undo() {
  if (blocked()) return;
  watchSetup(); watchSetup();   // anota lo último antes de volver
  if (past.length < 2) return;
  future.push(/** @type {string} */ (past.pop())); restore(past[past.length - 1]);
}
export function redo() {
  if (blocked()) return;
  const s = future.pop(); if (!s) return;
  past.push(s); restore(s);
}
function paint() {
  const u = /** @type {HTMLButtonElement | null} */ ($('#undo')), r = /** @type {HTMLButtonElement | null} */ ($('#redo'));
  if (u) u.disabled = S.started || past.length < 2;
  if (r) r.disabled = S.started || !future.length;
}
export function initHistory() { $('#undo').onclick = undo; $('#redo').onclick = redo; }
