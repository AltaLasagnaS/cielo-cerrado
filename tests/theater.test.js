// Teatro de la campaña: geodesia, reproducibilidad, abastecimiento, niebla de guerra e inteligencia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { distKm, bearing, destination, horizonKm } from '../src/physics/geo.js';
import { newGame, advance, eastOfMedian } from '../src/sim/theater/engine.js';
import { launch, available, addPatrolMission, patrol } from '../src/sim/theater/orders.js';
import { radarRange } from '../src/sim/theater/sensors.js';
import { askForSharing } from '../src/sim/theater/intel.js';
import { baseById, addUnit } from '../src/sim/theater/world.js';
import { PLATFORMS } from '../src/data/theater/platforms.js';
import { BASES } from '../src/data/theater/zona-gris.js';

const snap = w => JSON.stringify([w.t, w.units.map(u => [u.type, u.lon.toFixed(5), u.lat.toFixed(5)]), w.reports.map(r => [r.src, r.truth]), w.stats, w.us]);

test('geodesia: distancias y rumbos sobre la esfera', () => {
  const taipei = { lon: 121.54, lat: 25.04 }, guam = { lon: 144.79, lat: 13.45 };
  assert.ok(Math.abs(distKm(taipei, guam) - 2750) < 60, `Taipéi–Guam: ${distKm(taipei, guam)}`);
  const p = destination(taipei, bearing(taipei, guam), distKm(taipei, guam));
  assert.ok(distKm(p, guam) < 1);
});

test('datos: cada base usa plataformas que existen', () => {
  for (const b of BASES) for (const type of Object.keys(b.air)) assert.equal(PLATFORMS[type]?.kind, 'air', `${b.id}: ${type}`);
});

test('misma semilla, misma guardia, sin importar cómo se parta el tiempo', () => {
  const a = newGame(5), b = newGame(5);
  advance(a, 6 * 3600);
  for (let i = 0; i < 360; i++) advance(b, 60);
  assert.equal(snap(a), snap(b));
});

test('abastecimiento: despegar gasta aviones y combustible, y los aviones vuelven a la base', () => {
  const w = newGame(2), base = baseById(w, 'hualien'), fuel = base.fuel;
  const u = launch(w, 'hualien', 'f16v', 2);
  assert.equal(base.air.f16v, 14); assert.equal(base.fuel, fuel - 2);
  patrol(u, { lon: 122, lat: 24 });
  advance(w, 3 * 3600);
  assert.equal(base.air.f16v, 16, 'volvieron los dos');
  assert.ok(!w.units.includes(u));
});

test('patrulla fija: releva sola y deja de salir cuando no hay combustible', () => {
  const w = newGame(3), base = baseById(w, 'pingtung');
  base.fuel = 3;
  addPatrolMission(w, { baseId: 'pingtung', type: 'e2k', n: 1, lon: 121, lat: 23 });
  advance(w, 30 * 3600);
  assert.equal(base.fuel, 0);
  assert.ok(w.log.some(l => l.text.includes('la zona queda descubierta')));
  assert.ok(available(w, base, 'e2k') >= 0);
});

test('niebla de guerra: sin radar ni nadie cerca no hay contacto; con radar sí', () => {
  const w = newGame(4);
  w.units = []; w.tracks.tw.clear(); w.red.nextRaid = w.red.nextCivil = w.red.nextShips = 1e12;
  const radar = addUnit(w, 'kidd', 'tw', { lon: 125, lat: 20 }, { radar: false });
  const foe = addUnit(w, 't052d', 'cn', { lon: 125.3, lat: 20 }, { radar: false });
  advance(w, 60);
  assert.equal(w.tracks.tw.has(foe.id), false);
  radar.radar = true;
  assert.ok(Math.abs(horizonKm(30, 30) - 45) < 1, 'dos buques se ven a unos 45 km');
  assert.ok(radarRange(radar, foe) > 30 && radarRange(radar, foe) < 60, 'el horizonte limita un blanco naval');
  advance(w, 60);
  assert.equal(w.tracks.tw.has(foe.id), true);
});

test('inteligencia: los informes llegan con demora y los falsos no apuntan a ninguna unidad', () => {
  const w = newGame(8);
  advance(w, 24 * 3600);
  assert.ok(w.reports.length > 0);
  for (const r of w.reports) { assert.ok(r.at > r.seenAt); assert.equal(r.ref === null, !r.truth); }
});

test('EE. UU.: el intercambio solo sube de a un nivel y hay que esperar entre pedidos', () => {
  const w = newGame(1); w.us.intent = 'entra'; w.rng = () => 0;
  w.t = 100;
  askForSharing(w);
  assert.equal(w.us.sharing, 2);
  assert.match(askForSharing(w), /esperar/);
});

test('línea media: Taipéi está del lado de Taiwán y Fuzhou no', () => {
  assert.equal(eastOfMedian({ lon: 121, lat: 25 }), true);
  assert.equal(eastOfMedian({ lon: 118.9, lat: 25 }), false);
});
