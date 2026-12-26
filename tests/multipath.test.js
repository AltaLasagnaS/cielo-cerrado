// Multitrayecto sobre el mar: física pura, dónde se aplica y que apagado no cambie nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { twoRay, roughness, multipathGain, F_MIN, F_MAX } from '../src/physics/multipath.js';
import { pdScan } from '../src/physics/radar.js';
import { DEFENSES } from '../src/data/index.js';
import { surf } from '../src/physics/terrain.js';
import { useMap } from './helpers.js';

test('casos límite: superficie muy rugosa da espacio libre y F queda entre 0 y 2', () => {
  assert.equal(roughness(0, 0.1, 0.03), 1); assert.ok(roughness(5, 0.5, 0.03) < 1e-9);
  for (let R = 1; R < 40; R += 0.37) { const F = twoRay(20, 30, R, 9.5, 0); assert.ok(F >= 0 && F <= 2); }
});

test('máximo y mínimo donde los pone la diferencia de camino', () => {
  // cerca, la Tierra es casi plana: F² = 4·sen²(2π·h1·h2/(λ·R))
  const F = twoRay(10, 10, 2, 1, 0), flat = 2 * Math.abs(Math.sin(2 * Math.PI * 100 / (0.3 * 2000)));
  assert.ok(Math.abs(F - flat) < 0.05, `${F} contra ${flat}`);
});

test('el mar agitado borra las franjas y un radar métrico ve peor lo rasante', () => {
  const swing = sea => { const v = []; for (let R = 6; R < 16; R += 0.05) v.push(twoRay(10, 50, R, 9.5, sea)); return Math.max(...v) - Math.min(...v); };
  assert.ok(swing(0) > 1.8 && swing(6) < swing(0) / 2);
  assert.ok(twoRay(10, 10, 15, 0.15, 1) < 0.1);
});

test('solo actúa con blanco y rebote sobre el mar, con topes, y apagado no cambia la detección', () => {
  useMap('odesa');
  let sea = null, land = null;
  for (let x = 5; x < 70 && !(sea && land); x += 1) for (let y = 5; y < 105; y += 1) { if ([0, 0.5, 1, 1.3, 1.5, 1.7, 2, 2.5, 3].every(d => surf(x - d, y) <= 0)) sea ||= [x, y]; if (surf(x, y) > 20) land ||= [x, y]; }
  const r = DEFENSES.nasams.radar, near = p => multipathGain(r, p[0] - 3, p[1], 20, 3, 15, p[0], p[1], { sea: 1 });
  assert.equal(near(land), 1);
  const g = near(sea); assert.ok(g !== 1 && g >= F_MIN ** 4 && g <= F_MAX ** 4);
  const u = { id: 1, type: 'nasams', x: sea[0] - 3, y: sea[1], az: 90, mast: 12 };
  const t = { type: 'kh101', cls: 'crucero', T: null, vel: [250, 0, 0], rcs: 0.05 };
  assert.equal(pdScan(u, t, 3, 4, 15, sea[0], sea[1], 1, { sea: 1 }), pdScan(u, t, 3, 4, 15, sea[0], sea[1], 1, { sea: 1 }, false));
  assert.notEqual(pdScan(u, t, 3, 4, 15, sea[0], sea[1], 1, { sea: 1 }), pdScan(u, t, 3, 4, 15, sea[0], sea[1], 1, { sea: 1 }, true));
});
