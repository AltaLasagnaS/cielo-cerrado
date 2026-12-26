// Portaaviones, guerra electrónica, defensa de buques y misiones chinas nuevas de «Estrecho 2027».
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance } from '../src/sim/theater/engine.js';
import { addUnit } from '../src/sim/theater/world.js';
import { fire } from '../src/sim/theater/combat.js';
import { canLand, launch } from '../src/sim/theater/orders.js';
import { deckOf, isCarrier } from '../src/sim/theater/carriers.js';
import { jamFactor, jamState } from '../src/sim/theater/ew.js';
import { launchMissiles, seadPackage } from '../src/sim/theater/plan.js';
import { evaluate } from '../src/sim/theater/mission.js';
import { saveWorld, loadWorld } from '../src/sim/theater/save.js';
import { WEAPONS } from '../src/data/theater/weapons.js';
import { PLATFORMS } from '../src/data/theater/platforms.js';

const run = (w, h, each) => { const end = w.t + h * 3600; while (w.t < end && !w.over) { advance(w, 600); w.events.length = 0; each?.(w); } return w; };

/** Impactos medios de una salva de 25 contra tres destructores que navegan juntos. */
function leak(weapon, runs) {
  let hits = 0;
  for (let s = 1; s <= runs; s++) {
    const w = newGame(s, 'guerra');
    w.units = []; w.missions = []; w.rules = { ...w.rules, raids: false, strikes: false, bombers: false };
    const ships = [0, 1, 2].map(i => addUnit(w, 'kidd', 'tw', { lon: 125 + i * 0.05, lat: 22 }, { order: null }));
    const hp = ships.reduce((a, u) => a + u.hp, 0), before = new Map(ships.map(u => [u, u.hp]));
    fire(w, { side: 'cn', from: { lon: 124, lat: 22 }, weapon, n: 25, target: { kind: 'unit', id: ships[0].id, lon: 125, lat: 22 } });
    for (let i = 0; i < 30 && w.salvos.length; i++) advance(w, 60);
    hits += [...before.keys()].reduce((a, u) => a + before.get(u) - Math.max(u.hp, u.dead ? -99 : u.hp), 0) / (WEAPONS[weapon].kg / 200);
    assert.ok(hp > 0);
  }
  return hits / runs / 25;
}

test('defensa de buques: la fracción que pega cae cerca de CSIS y por debajo de la historia', () => {
  // CSIS 2023: ~7,4 % de los supersónicos y ~5,6 % de los subsónicos; historia contra buques alertas: 27 %
  const fast = leak('yj12', 120), slow = leak('yj83', 120);
  assert.ok(fast > 0.03 && fast < 0.15, `supersónicos ${fast}`);
  assert.ok(slow > 0.015 && slow < 0.12, `subsónicos ${slow}`);
});

test('toda arma y toda plataforma del teatro tiene fuente o dice que es estimación', () => {
  for (const [id, x] of Object.entries(WEAPONS)) assert.ok(x.url, `arma ${id} sin fuente`);
  for (const [id, x] of Object.entries(PLATFORMS)) assert.ok(x.url || Object.values(x.conf).every(c => c === 'est'), `${id} dice ser público y no cita`);
});

test('la base del portaaviones se mueve con el buque y solo recibe aviones navales', () => {
  const w = newGame(3, 'pacifico'), cv = w.units.find(u => u.side === 'tw' && isCarrier(u)), b = deckOf(w, cv);
  cv.order = { kind: 'mover', lon: cv.lon - 2, lat: cv.lat };
  run(w, 1);
  assert.ok(Math.abs(b.lon - cv.lon) < 1e-6 && Math.abs(b.lat - cv.lat) < 1e-6);
  assert.ok(canLand(b, 'fa18') && !canLand(b, 'f16v'));
});

test('al hundirse el portaaviones se pierden los aviones a bordo y desaparece la base', () => {
  const w = newGame(4, 'pacifico'), cv = w.units.find(u => u.side === 'tw' && isCarrier(u)), b = deckOf(w, cv), aboard = Object.values(b.air).reduce((a, n) => a + n, 0);
  const g = w.losses.tw.ground; cv.dead = true; advance(w, 10);
  assert.equal(w.losses.tw.ground - g, aboard);
  assert.ok(!w.bases.includes(b));
});

test('un ataque antibuque gasta los LRASM de los pañoles', () => {
  const w = newGame(5, 'pacifico'), b = w.bases.find(x => x.ship && x.side === 'tw'), n = b.arms.lrasm;
  assert.ok(launch(w, b.id, 'fa18', 2, 'antibuque'));
  assert.equal(b.arms.lrasm, n - 8);
  b.arms.lrasm = 3;
  assert.equal(launch(w, b.id, 'fa18', 2, 'antibuque'), null);
});

test('interferencia: acorta el alcance, más de frente que de costado, y menos cuanto más lejos', () => {
  const radar = { lon: 121, lat: 24 }, jam = lon => [{ type: 'j16d', side: 'cn', n: 2, jam: true, lon, lat: 24 }], west = { lon: 118, lat: 24 }, north = { lon: 121, lat: 27 };
  assert.equal(jamFactor([], radar, west), 1);
  const front = jamFactor(jam(119.5), radar, west), side = jamFactor(jam(119.5), radar, north), far = jamFactor(jam(118.8), radar, west);
  assert.ok(front < side && side < 1, `${front} ${side}`);
  assert.ok(far > front);
  // ley de la raíz cuarta: cuatro veces más ruido no llega a partir el alcance por dos
  const four = jamFactor([0, 1, 2, 3].flatMap(() => jam(119.5)), radar, west);
  assert.ok(four > front / 2 && four < front);
});

test('antirradiación: apagar el radar salva casi siempre', () => {
  const knocked = emcon => { let n = 0; for (let s = 1; s <= 30; s++) {
    const w = newGame(s, 'guerra'); w.rules = { ...w.rules, raids: false, strikes: false, bombers: false }; w.auto.emcon = emcon;
    w.units = w.units.filter(u => u.type === 'radarTW').slice(0, 1); const u = w.units[0];
    fire(w, { side: 'cn', from: { lon: u.lon - 0.8, lat: u.lat }, weapon: 'yj91', n: 4, target: { kind: 'unit', id: u.id, lon: u.lon, lat: u.lat } });
    for (let i = 0; i < 20 && w.salvos.length; i++) advance(w, 30);
    n += !!u.radarOut || !!u.dead;
  } return n; };
  const on = knocked(false), off = knocked(true);
  assert.ok(on > 15 && off < 12 && off < on, `${on} contra ${off}`);
});

test('sin guerra no hay interferencia', () => {
  const w = newGame(1, 'gris'); addUnit(w, 'j16d', 'cn', { lon: 120, lat: 24 }, { jam: true });
  assert.equal(jamState(w, w.units.find(u => u.type === 'radarTW')), null);
});

test('c4: sin hacer nada no se cumple; con J-16D y balísticos se ciegan radares', () => {
  assert.equal(evaluate(run(newGame(1, 'c4'), 11)).passed, false);
  const w = newGame(2, 'c4');
  run(w, 10, () => { if (w.t % 3600) return; for (const k of w.known.filter(k => ['samTW', 'radarTW'].includes(k.type)).slice(0, 3)) { seadPackage(w, k.id); launchMissiles(w, { kind: 'unit', id: k.id, lon: k.lon, lat: k.lat }, 'df15'); } });
  assert.ok(w.stats.blind >= 2, `${w.stats.blind}`);
});

test('c5: los submarinos hunden mercantes si cazan solos', () => {
  let lost = 0; for (let s = 1; s <= 3; s++) { const w = newGame(s, 'c5'); w.auto.hunt = true; run(w, 37); lost += w.convoy.lost; }
  assert.ok(lost >= 6, `${lost}`);
});

test('los duelos de portaaviones terminan, se guardan y no filtran al enemigo', () => {
  for (const m of ['c6', 'pacifico']) {
    const w = newGame(7, m); w.auto.wing = true; w.auto.strike = true; run(w, 6);
    const back = loadWorld(saveWorld(w));
    assert.ok(back, m); run(back, 20); assert.ok(back.over, m);
    assert.equal(evaluate(back).goals.length, 2);
  }
  // recién empezada la misión nadie vio a nadie: el enemigo no puede estar entre las pistas
  const w = newGame(8, 'pacifico'); assert.equal([...w.tracks.tw.values()].some(t => /Portaaviones/.test(t.label || '')), false);
});
