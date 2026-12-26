// Aviones que cortan comunicaciones: a quién afectan, qué se pierde y cómo se contrarresta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance } from '../src/sim/theater/engine.js';
import { newCampaign } from '../src/sim/theater/campaign.js';
import { addUnit, baseById, platform } from '../src/sim/theater/world.js';
import { launch } from '../src/sim/theater/orders.js';
import { cutters, cutBy } from '../src/sim/theater/ew.js';
import { updateTracks } from '../src/sim/theater/sensors.js';
import { engage } from '../src/sim/theater/combat.js';
import { advice } from '../src/sim/theater/advice.js';
import { PLATFORMS } from '../src/data/theater/platforms.js';
import { EW_GUIDE } from '../src/data/theater/ew-guide.js';
import { saveWorld, loadWorld } from '../src/sim/theater/save.js';

/** Solo dos buques propios, uno lejos del otro, y un caza chino al lado del primero. */
function scene(war = true) {
  const w = newGame(1, war ? 'guerra' : 'gris'); w.units = []; w.tracks.tw.clear(); w.tracks.cn.clear();
  const a = addUnit(w, 'kidd', 'tw', { lon: 123, lat: 24 }, { name: 'A' }), b = addUnit(w, 'kidd', 'tw', { lon: 131, lat: 24 }, { name: 'B' });
  const foe = addUnit(w, 'j16', 'cn', { lon: 122.8, lat: 24 });
  const jam = addUnit(w, 'y9lg', 'cn', { lon: 121, lat: 24 }, { jam: true });
  return { w, a, b, foe, jam };
}

test('corta a buques y aviones cercanos; no a sitios, submarinos ni a los que están lejos', () => {
  const { w, a, b } = scene(), list = cutters(w, 'cn');
  assert.ok(cutBy(list, a)); assert.equal(cutBy(list, b), null);
  for (const type of ['radarTW', 'samTW', 'hailung']) assert.equal(cutBy(list, addUnit(w, type, 'tw', { lon: 122, lat: 24 })), null, type);
  assert.equal(cutters(scene(false).w, 'cn').length, 0, 'en paz no se interfiere');
});

test('sin enlace, el que ve al blanco puede tirar y los demás no', () => {
  const { w, a, b, foe, jam } = scene(); w.t = 10; updateTracks(w, 'tw');
  assert.deepEqual(w.tracks.tw.get(foe.id).only, [a.id]);
  b.lon = 123.4; assert.match(String(engage(w, b, foe.id, 'sm2', 1)), /Comunicaciones cortadas/);
  assert.equal(engage(w, a, foe.id, 'sm2', 1), null);
  jam.dead = true; w.t = 20; updateTracks(w, 'tw');
  assert.equal(w.tracks.tw.get(foe.id).only, undefined, 'al caer el avión vuelve el enlace');
  assert.equal(engage(w, b, foe.id, 'sm2', 1), null);
});

test('un radar de tierra que ve lo mismo mantiene el contacto compartido', () => {
  const { w, foe } = scene(); addUnit(w, 'radarTW', 'tw', { lon: 121.6, lat: 24 }, { alt: 2500 }); w.t = 10; updateTracks(w, 'tw');
  assert.equal(w.tracks.tw.get(foe.id).only, undefined);
});

test('el oficial avisa y la partida guardada sigue igual', () => {
  const { w } = scene(); w.t = 10; updateTracks(w, 'tw');
  assert.ok(advice(w).some(a => /corta las comunicaciones/.test(a.text)));
  const c = loadWorld(saveWorld(w)); advance(w, 1800); advance(c, 1800);
  assert.equal(saveWorld(c), saveWorld(w));
});

test('dónde están: Kadena con Japón en la guerra, Shantou y Guam en el duelo; despegan interfiriendo', () => {
  assert.equal(baseById(newGame(1, 'm11', newCampaign()), 'kadena'), undefined);
  const w = newGame(1, 'm11', { ...newCampaign(), usIn: true, japan: true });
  for (const t of ['ea37', 'ec2']) { const u = launch(w, 'kadena', t, 1); assert.ok(u?.jam && platform(u).comms, t); }
  const p = newGame(1, 'pacifico'); assert.ok(launch(p, 'guam', 'ea37', 1)); advance(p, 7200);
  assert.ok(p.units.some(u => u.type === 'y9lg'), 'China también usa el suyo');
});

test('todo avión de guerra electrónica explica qué hace, y el alcance escrito es el del motor', () => {
  for (const [id, p] of Object.entries(PLATFORMS)) if (p.jam || p.comms) assert.ok(EW_GUIDE[id], id);
  for (const id of Object.keys(EW_GUIDE)) if (PLATFORMS[id].comms) assert.match(EW_GUIDE[id].what, new RegExp(`a ${PLATFORMS[id].comms} km`));
});
