import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../src/sim/state.js';
import { startSim, step, runOver } from '../src/sim/engine.js';
import { giveOrder, liveRules } from '../src/sim/orders.js';
import { applyScenario } from '../src/sim/setup.js';
import { SCENARIOS } from '../src/data/index.js';
import { useMap, clearSetup } from './helpers.js';
import { setRandom, seeded } from '../src/util/rng.js';

const run = (script, orders) => {
  Object.assign(S, { doctrine: 'salva', ignoreDecoys: false, fireRange: 1 });
  useMap(SCENARIOS.mb_noche.map); clearSetup(); applyScenario(SCENARIOS.mb_noche);
  setRandom(seeded(7)); startSim(); if (script) S.script = script;
  let n = 0;
  while (!runOver() && n++ < 40000) { if (orders?.[n]) giveOrder(...orders[n]); step(0.25); }
  setRandom(null);
  return JSON.stringify([S.t, S.stats, S.units.map(u => u.magLeft)]);
};

test('con la misma semilla y las órdenes anotadas, la corrida se rehace igual', () => {
  const plain = run();
  const live = run(null, { 1200: ['doctrine', 'sls'], 1600: ['fireRange', 0.6], 2400: ['ignoreDecoys', true] });
  const log = S.orders.map(o => ({ ...o }));
  assert.equal(log.length, 3);
  assert.notEqual(live, plain, 'las órdenes cambian la corrida');
  assert.equal(run(log.map(o => ({ ...o }))), live, 'rehecha con el registro');
  assert.deepEqual(liveRules(), { doctrine: 'sls', ignoreDecoys: true, fireRange: 0.6 });
});
