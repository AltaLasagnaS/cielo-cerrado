// Continuidad entre misiones: el armado acepta unidades y objetivos ya dañados (sim/setup.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNIT_TARGET } from '../src/data/index.js';
import { S } from '../src/sim/state.js';
import { addDef, addObj } from '../src/sim/setup.js';
import { startSim } from '../src/sim/engine.js';
import { exportScenario, validateScenario, loadScenarioData } from '../src/sim/scenario-io.js';
import { useMap, clearSetup } from './helpers.js';

test('continuidad: una misión empieza con unidades dañadas, munición y objetivos con la vida que dejaron', () => {
  useMap('monterey'); clearSetup();
  addDef('patriot', 40, 40, { name: 'P', hp: 120, dmgRadar: true, mag: 5 });
  addObj('fuel', 45, 45, { name: 'D', hp: 800, hpNow: 300 });
  const file = JSON.parse(JSON.stringify(exportScenario(new Date(0))));
  assert.equal(file.setup.defs[0].hp, 120); assert.equal(file.setup.defs[0].dmgRadar, true); assert.equal(file.setup.objs[0].hpNow, 300);
  const v = validateScenario(file); assert.ok(v.ok, v.errors.join('\n'));
  clearSetup(); loadScenarioData(v.data); startSim();
  const u = S.units[0], g = S.objs[0];
  assert.equal(u.hp, 120); assert.equal(u.dmgRadar, true); assert.equal(u.dmgLauncher, false); assert.equal(u.magLeft, 5);
  assert.equal(g.hp, 300); assert.notEqual(g.status, 'operational', 'con 300/800 ya está dañado');
  file.setup.defs[0].hp = UNIT_TARGET.hp + 1;
  assert.match(validateScenario(file).errors.join('\n'), /hp/);
});
