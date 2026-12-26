// Multitrayecto sobre el mar: física pura, dónde se aplica y que apagado no cambie nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { twoRay, roughness, multipathGain, multipathAim, AIM_LOSS, F_MIN, F_MAX } from '../src/physics/multipath.js';
import { pdScan } from '../src/physics/radar.js';
import { DEFENSES, THREATS } from '../src/data/index.js';
import { surf, MAP } from '../src/physics/terrain.js';
import { calcPk } from '../src/physics/engagement.js';
import { coverageGrid } from '../src/physics/coverage.js';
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

const seaSpot = () => { useMap('odesa'); for (let x = 5; x < 70; x++) for (let y = 5; y < 105; y++) if ([...Array(17)].every((_, i) => surf(x - i / 2, y) <= 0)) return [x, y]; return null; };

test('puntería: peor pegado al agua, se recupera al subir, con haz angosto o con mar agitado', () => {
  const [x, y] = seaSpot(), r = { band: 'X', bwEl: 2 }, f = (agl, sea = 1, rad = r) => multipathAim(rad, x - 8, y, 12, 8, agl, x, y, { sea });
  assert.ok(f(10) < 0.75 && f(10) >= 1 - AIM_LOSS, `${f(10)}`);
  assert.ok(f(10) < f(100) && f(100) < f(400) && f(400) > 0.99);
  assert.ok(f(60, 1, { band: 'X', bwEl: 0.5 }) > f(60)); assert.ok(f(60, 6) > f(60));
});

test('puntería: solo guiado desde tierra y solo con la opción prendida', () => {
  const [x, y] = seaSpot(), at = type => ({ id: 1, type, x: x - 8, y, az: 90, mast: 12 });
  const th = { cls: 'crucero', T: {}, sv: {}, seen: { x, y, z: 15, t: 1 }, seenPrev: { x: x + 0.25, y, z: 15, t: 0 } };
  const pk = (type, mp) => calcPk(at(type), th, 1, [], null, true, mp);
  assert.ok(pk('buk', { sea: 1 }) < pk('buk', null));
  for (const k of ['nasams', 'gepard']) assert.equal(pk(k, { sea: 1 }), pk(k, null), k);
});

test('cobertura: apagado no cambia; prendido aparecen franjas en el mar y la tierra queda igual', () => {
  const [x, y] = seaSpot(), u = { id: 1, type: 'buk', x: x - 8, y, az: 90, mast: 12 };
  const grid = (ref, mp) => coverageGrid([u], [], ref, 15, { sea: 1 }, mp);
  assert.deepEqual(grid(THREATS.kh101), grid(THREATS.kh101, false));
  // eco enorme: el alcance pasa el mapa y los rayos son los mismos con y sin reflejo
  const diff = ref => { const off = grid(ref), on = grid(ref, true); let sea = 0, land = 0; on.forEach((v, k) => { if (v !== off[k]) surf((k % MAP.W + 0.5) * MAP.cellKm, (Math.floor(k / MAP.W) + 0.5) * MAP.cellKm) > 0 ? land++ : sea++; }); return { sea, land }; };
  assert.ok(diff(THREATS.kh101).sea > 0, 'el mar cambia');
  assert.equal(diff({ ...THREATS.kh101, rcs: 1e5 }).land, 0);
});
