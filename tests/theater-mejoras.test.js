// Estrecho 2027: guardado, munición, plan chino, aliados, consejos y análisis final.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance } from '../src/sim/theater/engine.js';
import { newCampaign, carryOver } from '../src/sim/theater/campaign.js';
import { saveWorld, loadWorld } from '../src/sim/theater/save.js';
import { launch } from '../src/sim/theater/orders.js';
import { baseById, addUnit } from '../src/sim/theater/world.js';
import { advice } from '../src/sim/theater/advice.js';
import { causes, lessons } from '../src/sim/theater/review.js';
import { navalPackage } from '../src/sim/theater/plan.js';
import { DEPOT } from '../src/data/theater/logistics.js';
import { MISSIONS, CHINA } from '../src/data/theater/missions.js';

const all = { qra: true, escort: true, asw: true, strike: true, reserve: true };
const allied = () => ({ ...newCampaign(), usIn: true, japan: true });

test('guardar y retomar: la partida cargada sigue exactamente igual que la original', () => {
  for (const mode of ['m4', 'm11']) {
    const a = newGame(3, mode, allied()); Object.assign(a.auto, all); advance(a, 4 * 3600);
    const b = loadWorld(saveWorld(a));
    advance(a, 4 * 3600); advance(b, 4 * 3600);
    assert.equal(saveWorld(a), saveWorld(b), mode);
  }
  assert.equal(loadWorld('{"v":0}'), null); assert.equal(loadWorld('roto'), null); assert.equal(loadWorld(null), null);
});

test('munición: un buque recarga en puerto lo que haya en el depósito, y en el mar no', () => {
  const w = newGame(1, 'm4', newCampaign()), port = baseById(w, 'suao');
  const mk = (lon, lat) => addUnit(w, 'kidd', 'tw', { lon, lat }, { home: 'suao', order: null, full: { harpoon: 8 }, ammo: { harpoon: 0 }, radar: false });
  const docked = mk(port.lon, port.lat), sea = mk(125.5, 21); sea.order = { kind: 'patrulla', lon: 125.5, lat: 21, radius: 5 };
  w.depot.harpoon = 5;
  advance(w, 7 * 3600); assert.equal(docked.ammo.harpoon, 0, 'todavía no');
  advance(w, 2 * 3600); assert.equal(docked.ammo.harpoon, 5); assert.equal(w.depot.harpoon, 0); assert.equal(sea.ammo.harpoon, 0);
});

test('munición: los Harpoon de los aviones salen del depósito y vuelven si no se tiran', () => {
  const w = newGame(1, 'm4', newCampaign()), before = w.depot.harpoon;
  const u = launch(w, 'hualien', 'f16v', 2, 'antibuque');
  assert.equal(w.depot.harpoon, before - 4);
  u.order = { kind: 'volver', base: 'hualien', lon: 121.61, lat: 24.02 }; advance(w, 60);
  assert.equal(w.depot.harpoon, before);
  w.depot.harpoon = 3; assert.equal(launch(w, 'hualien', 'f16v', 2, 'antibuque'), null);
});

test('campaña: la munición gastada se arrastra y se repone solo en parte', () => {
  const w = newGame(1, 'm1', newCampaign()); advance(w, 13 * 3600);
  w.depot.harpoon = 0;
  const c = carryOver(newCampaign(), w, true);
  assert.ok(c.depot.harpoon > 0 && c.depot.harpoon < DEPOT.harpoon);
  assert.equal(newGame(1, 'm2', c).depot.harpoon, c.depot.harpoon);
});

test('aliados: con EE. UU. adentro y bases en Japón hay fuerzas en la carta; si falta algo, no', () => {
  const w = newGame(2, 'm11', allied());
  assert.ok(baseById(w, 'kadena').air.f35 > 0); assert.ok(w.units.some(u => u.type === 'nmesis' && u.ally));
  assert.equal(baseById(newGame(2, 'm11', { ...newCampaign(), japan: true }), 'kadena'), undefined);
});

test('plan chino: no ataca buques que no ve, y los misiles de una oleada llegan juntos', () => {
  const w = newGame(4, 'm3', newCampaign()); w.tracks.cn.clear(); w.red.plan.queue = [];
  navalPackage(w); assert.equal(w.red.plan.queue.length, 0);
  const g = newGame(4, 'm8', newCampaign()); advance(g, 200);
  const q = g.red.plan.queue.filter(x => x.kind === 'misil').map(x => x.at + x.time), flying = g.red.plan.queue.length;
  assert.ok(flying > 0); assert.ok(Math.max(...q) - Math.min(...q) < 1);
});

test('plan chino: las escoltas del desembarco no abandonan a los transportes', () => {
  const w = newGame(2, 'm11', newCampaign()); advance(w, 8 * 3600);
  const esc = w.units.filter(u => ['t052d', 't054a', 't055'].includes(u.type));
  assert.ok(esc.length && esc.every(u => u.lat > 24.9 && u.lat < 26), 'siguen frente a las playas');
});

test('oficial de guardia: siempre dice algo, en todas las misiones, y cada botón tiene orden', () => {
  for (const m of [...Object.keys(MISSIONS), ...Object.keys(CHINA), 'gris', 'guerra']) {
    const w = newGame(1, m, MISSIONS[m] ? newCampaign() : null);
    for (let i = 0; i < 3; i++) {
      const list = advice(w);
      assert.ok(list.length >= 1 && list.length <= 3, m);
      for (const a of list) assert.ok(!a.label || Object.keys(a.data).length, a.text);
      advance(w, 2 * 3600);
    }
  }
});

test('análisis final: las causas suman las pérdidas de transportes', () => {
  const w = newGame(1, 'm10', newCampaign()); Object.assign(w.auto, all); while (!w.over) advance(w, 3600);
  const fleet = causes(w).find(g => g.title === 'Transportes chinos');
  assert.equal(fleet.rows.reduce((s, [, n]) => s + n, 0), 24 - w.units.filter(u => u.troops !== undefined).length);
  assert.ok(lessons(w).every(t => typeof t === 'string'));
});

test('jugando como China: las baterías fijas se conocen, las móviles se delatan al tirar y el satélite confirma', () => {
  const w = newGame(1, 'c2', null);
  assert.ok(w.known.length && w.known.every(k => !w.units.find(u => u.id === k.id).mobile));
  const n = w.known.length, first = w.known[0];
  w.units.find(u => u.id === first.id).dead = true;
  advance(w, 3600); assert.ok(w.known.some(k => k.id === first.id), 'todavía no lo sabe');
  advance(w, 11 * 3600); assert.ok(!w.known.some(k => k.id === first.id));
  assert.ok(w.known.length >= n, 'aparecieron las móviles que tiraron');
  assert.equal(newGame(1, 'm11', newCampaign()).known, undefined, 'el jugador taiwanés no usa esto');
});

test('campaña: los aviones perdidos se descuentan de la base que los perdió', () => {
  const w = newGame(1, 'm1', newCampaign());
  baseById(w, 'hualien').air.f16v -= 3;
  w.kills.push({ t: 0, side: 'tw', type: 'f16v', name: 'F-16V', n: 3, by: 'PL-15', troops: 0, home: 'hualien' });
  assert.deepEqual(carryOver(newCampaign(), w, true).lostAir, { 'hualien:f16v': 3 });
});

test('misiones sin incursiones: China no manda rondas de cazas', () => {
  const w = newGame(1, 'm4', newCampaign()); advance(w, 6 * 3600);
  assert.ok(!w.units.some(u => u.side === 'cn' && ['j10', 'j16', 'j20'].includes(u.type)));
});
