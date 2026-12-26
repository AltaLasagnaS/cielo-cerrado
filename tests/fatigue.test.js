// Fatiga de operadores (data/crew.js): alarga el tiempo de reacción. Ver docs/FISICA.md §6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FATIGUE, campaignFatigue } from '../src/data/index.js';
import { addDef, addSalvo, applyScenario } from '../src/sim/setup.js';
import { SCENARIOS } from '../src/data/index.js';
import { S } from '../src/sim/state.js';
import { useMap, clearSetup, runCurrent } from './helpers.js';

const firstShot = level => {
  useMap('monterey', { flat: true }); clearSetup(); S.fatigue = level;
  addDef('s125', 58, 60); addSalvo({ type: 'kalibr', count: 1, pts: [[0, 60], [60, 60]] });
  try { runCurrent(1); return S.threats[0].fly?.[0]?.tL; } finally { S.fatigue = 'descansados'; }
};

test('fatiga: el primer disparo sale más tarde cuanto más cansada está la dotación', () => {
  const [a, b, c] = Object.keys(FATIGUE).map(firstShot);
  assert.ok(Number.isFinite(a) && a < b && b < c, `${a} ${b} ${c}`);
});

test('fatiga: la campaña la acumula por guardia y un escenario sin dato arranca descansado', () => {
  assert.deepEqual([0, 1, 2, 5].map(campaignFatigue), ['descansados', 'cansados', 'agotados', 'agotados']);
  S.fatigue = 'agotados'; useMap('monterey'); applyScenario(SCENARIOS.mb_noche); assert.equal(S.fatigue, 'descansados');
});
