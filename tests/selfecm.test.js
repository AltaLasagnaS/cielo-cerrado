// Interferidor a bordo del blanco (SP-504 del Kh-101): baja la Pk guiada por radar. Ver docs/FISICA.md §4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFENSES, THREATS } from '../src/data/index.js';
import { buildThreat, posAt } from '../src/physics/kinematics.js';
import { calcPk } from '../src/physics/engagement.js';
import { addSalvo } from '../src/sim/setup.js';
import { S } from '../src/sim/state.js';
import { useMap, clearSetup } from './helpers.js';

const threat = (type, ecm) => { const th = buildThreat({ id: 1, type, count: 1, pts: [[0, 40], [40, 40]], agl: 50, ecm }, 0, 0); th.p = posAt(th, 60); return th; };
const unit = type => ({ id: 1, type, x: 40, y: 40, az: 270, mast: DEFENSES[type].radar?.mast ?? 2, alive: true });
const ratio = def => calcPk(unit(def), threat('kh101', true), 60, []) / calcPk(unit(def), threat('kh101', false), 60, []);

test('SP-504: baja la Pk de los guiados por radar y no toca IR ni cañones', () => {
  useMap('monterey', { flat: true });
  for (const def of ['nasams', 'patriot', 's300', 'buk']) assert.ok(Math.abs(ratio(def) - THREATS.kh101.ecmPk) < 1e-9, def);
  for (const def of ['irist', 'gepard']) assert.equal(ratio(def), 1, def);
});

test('SP-504: la defensa no lo cuenta en la Pk que estima antes de tirar', () => {
  useMap('monterey', { flat: true });
  const est = ecm => calcPk(unit('nasams'), threat('kh101', ecm), 60, [], null, true);
  assert.equal(est(true), est(false));
});

test('SP-504: apagado por defecto, y un arma sin interferidor no lo acepta', () => {
  useMap('monterey', { flat: true }); clearSetup();
  const pts = [[0, 40], [40, 40]];
  assert.equal(addSalvo({ type: 'kh101', pts }).ecm, false);
  assert.equal(addSalvo({ type: 'kh101', pts, ecm: true }).ecm, true);
  assert.equal(addSalvo({ type: 'kalibr', pts, ecm: true }).ecm, false);
  assert.equal(threat('kalibr', true).ecm, false);
  clearSetup(); assert.equal(S.setup.salvos.length, 0);
});
