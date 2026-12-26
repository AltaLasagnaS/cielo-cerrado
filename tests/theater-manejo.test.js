// Manejo de Estrecho 2027: grupos en formación y dibujo entre pasos del motor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance, STEP } from '../src/sim/theater/engine.js';
import { moveGroup, moveTo } from '../src/sim/theater/orders.js';
import { platform } from '../src/sim/theater/world.js';
import { snapshot, between } from '../src/ui/theater/smooth.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test('grupo: cerca, conserva la formación; lejos, va al mismo punto', () => {
  const [a, b] = newGame(7).units.filter(u => u.side === 'tw' && platform(u).kind === 'sea');
  Object.assign(a, { lon: 121, lat: 23 }); Object.assign(b, { lon: 121.1, lat: 23.1 });
  moveGroup([a, b], { lon: 122, lat: 24 });
  near(b.order.lon - a.order.lon, 0.1); near(b.order.lat - a.order.lat, 0.1); near((a.order.lon + b.order.lon) / 2, 122);
  Object.assign(b, { lon: 125 }); moveGroup([a, b], { lon: 122, lat: 24 });
  assert.equal(a.order.lon, 122); assert.equal(b.order.lon, 122);
});

test('dibujo suave: muestra el punto medio, gira por el lado corto y deja el estado intacto', () => {
  const w = newGame(7), u = w.units.find(x => x.side === 'tw' && platform(x).kind === 'sea');
  moveTo(u, { lon: u.lon + 1, lat: u.lat });
  advance(w, STEP); snapshot(w); const before = { lon: u.lon, lat: u.lat };
  advance(w, STEP); const after = { lon: u.lon, lat: u.lat, hdg: u.hdg };
  assert.notEqual(before.lon, after.lon);
  between(w, 0.5, () => near(u.lon, (before.lon + after.lon) / 2));
  assert.deepEqual({ lon: u.lon, lat: u.lat, hdg: u.hdg }, after);
  assert.throws(() => between(w, 0.5, () => { throw new Error('x'); })); assert.equal(u.lon, after.lon);
  u.hdg = 350; snapshot(w); u.hdg = 10; between(w, 0.5, () => near(u.hdg % 360, 0)); assert.equal(u.hdg, 10);
});

test('partir el avance en dos no cambia la simulación', () => {
  const a = newGame(11, 'guerra'), b = newGame(11, 'guerra');
  advance(a, 1800); for (let i = 0; i < 6; i++) { advance(b, 290); advance(b, STEP); }
  assert.equal(a.t, b.t);
  assert.deepEqual(a.units.map(u => [u.id, u.lon, u.lat, u.fuel]), b.units.map(u => [u.id, u.lon, u.lat, u.fuel]));
});
