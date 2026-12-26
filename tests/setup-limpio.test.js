// El cálculo de radar no deja nada escrito en el escenario del jugador (se guarda, se comparte y se deshace).
import test from 'node:test';
import assert from 'node:assert/strict';
import { jamJ } from '../src/physics/radar.js';
import { setMap, builtinMap } from '../src/physics/terrain.js';

test('jamJ no escribe en el interferidor', () => {
  setMap(builtinMap('monterey'));
  const j = { id: 1, type: 'soj', x: 4, y: 18, alt: 8000, on: true, mode: 'barrage', target: null }, before = JSON.stringify(j);
  const u = { id: 2, type: 'patriot', x: 58, y: 58, az: 0 };
  const a = jamJ(u, 225, [j]);
  assert.equal(JSON.stringify(j), before);
  assert.equal(jamJ(u, 225, [j]), a, 'la segunda vez, desde la caché, da lo mismo');
});
