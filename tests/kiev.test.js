// Campaña de Kiev: datos coherentes, recursos que se arrastran y una partida entera sin interfaz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFENSES, THREATS } from '../src/data/index.js';
import { NIGHTS, SITES, ROSTER, SUPPLIES } from '../src/data/kyiv/campaign.js';
import { newKyiv, supply, deploy, readPositions, closeNight, nextNight, light, validKyiv, nightOf } from '../src/sim/kyiv/campaign.js';
import { startSim, step, runOver } from '../src/sim/engine.js';
import { S } from '../src/sim/state.js';
import { setRandom, seeded } from '../src/util/rng.js';
import { useMap } from './helpers.js';

function night(c) {
  deploy(c, true); setRandom(seeded(c.seed * 7 + c.n)); startSim(); S.running = true;
  while (!runOver() && S.t < 9000) step(0.25);
  S.running = false; setRandom(null);
  return closeNight(c);
}

test('datos: tipos que existen, blancos con nombre real, fuentes y cifras publicadas', () => {
  assert.ok(Math.abs(SITES.reduce((s, p) => s + p.w, 0) - 1) < 1e-9, 'los pesos suman 1');
  for (const u of ROSTER) assert.ok(DEFENSES[u.type], u.name);
  const names = new Set([...SITES, ...ROSTER].map(x => x.name));
  for (const N of NIGHTS) {
    assert.ok(N.sources.length >= 2 && N.sources.every(s => /^https:/.test(s[1])), N.title);
    assert.ok(N.real.killed <= N.real.launched && N.picks <= N.offer.length);
    for (const k of N.offer) assert.ok(SUPPLIES[k], k);
    for (const v of N.salvos) assert.ok(THREATS[v.type] && names.has(v.targetObj || v.targetUnit), `${N.title}: ${v.type}`);
  }
  const count = (n, ...types) => NIGHTS[n - 1].salvos.filter(v => types.includes(v.type)).reduce((s, v) => s + v.count, 0);
  // donde la cifra de Kiev es pública, el juego usa esa
  assert.deepEqual([count(2, 'kinzhal'), count(2, 'kalibr'), count(2, 'isk_m')], [6, 9, 3]);
  assert.equal(count(3, 'shahed'), 66); assert.equal(count(5, 'kh101'), 11);
});

test('una partida entera: el daño y la munición pasan de una noche a la otra', () => {
  useMap('kyiv');
  let c = newKyiv(3);
  while (c.phase !== 'end') {
    assert.ok(validKyiv(JSON.parse(JSON.stringify(c))), 'se puede guardar en cada paso');
    c = supply(c, nightOf(c).offer.slice(0, nightOf(c).picks));
    const before = Object.fromEntries(c.units.map(u => [u.name, u.ammo])), sites = { ...c.sites };
    c = night(c);
    for (const u of c.units) assert.ok(u.free || u.ammo <= before[u.name], `${u.name} no gana munición peleando`);
    for (const s of SITES) assert.ok(c.sites[s.id] <= sites[s.id]);
    if (c.phase === 'report') c = nextNight(c);
  }
  assert.equal(c.nights.length, 5); assert.ok(light(c) >= 0 && light(c) <= 1);
});

test('antes de empezar no se ve el ataque, y editar munición o sumar medios no hace trampa', () => {
  useMap('kyiv');
  let c = supply(newKyiv(1), []);
  deploy(c);
  assert.equal(S.setup.salvos.length, 0);
  const d = S.setup.defs.find(u => u.name === 'Buk-1'); d.x = 50; d.az = 10; d.mag = 99;
  S.setup.defs.push({ ...d, id: 9999, name: 'Trucho' });
  c = readPositions(c); deploy(c, true);
  const buk = S.setup.defs.find(u => u.name === 'Buk-1');
  assert.deepEqual([buk.x, buk.az, buk.mag + buk.reserve], [50, 10, 16]);
  assert.ok(!S.setup.defs.some(u => u.name === 'Trucho'));
});

test('orientar bien los S-300 cambia la primera noche', () => {
  useMap('kyiv');
  const kills = az => [1, 2, 3].map(seed => { const c = supply(newKyiv(seed), []); if (az) for (const u of c.units) if (u.type === 's300') u.az = az; return night(c).nights[0].killed; }).reduce((a, b) => a + b);
  const good = kills(0), back = kills(270);
  assert.ok(good > back * 1.3, `${good} contra ${back} mirando al oeste`);
});

test('elecciones inválidas se rechazan', () => {
  const c = newKyiv(1);
  assert.throws(() => supply(c, ['patriot']));
  assert.throws(() => supply(nextNight({ ...c, phase: 'report' }), []));
});
