// Diagnóstico de tiro (sim/diag.js): el motor anota por qué una defensa no le tiró a un blanco cercano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDef, addSalvo } from '../src/sim/setup.js';
import { S } from '../src/sim/state.js';
import { diagSummary } from '../src/sim/diag.js';
import { useMap, clearSetup, runCurrent } from './helpers.js';

const run = (tweak) => {
  useMap('monterey', { flat: true }); clearSetup();
  const u = addDef('nasams', 40, 40, { name: 'N' }); tweak?.(u);
  addSalvo({ type: 'shahed', count: 1, agl: 50, pts: [[40, 10], [40, 40]] });
  runCurrent(7);
  return diagSummary();
};

test('una batería que dispara no figura; con el lanzador dañado figura con ese motivo', () => {
  assert.deepEqual(run(), [], 'le tiró al único blanco');
  const [r] = run(u => { u.dmgLauncher = true; });
  assert.equal(r.name, 'N'); assert.equal(r.threats, 1); assert.equal(r.reasons[0].why, 'launcher');
  assert.match(r.reasons[0].text, /lanzador/);
});

test('el diagnóstico no cambia la corrida (mismos tiros y resultado con la misma semilla)', () => {
  run(); const a = JSON.stringify(S.stats);
  run(); assert.equal(JSON.stringify(S.stats), a);
});
