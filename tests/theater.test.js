// Teatro de la campaña: geodesia, reproducibilidad, abastecimiento, niebla de guerra e inteligencia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { distKm, bearing, destination, horizonKm } from '../src/physics/geo.js';
import { newGame, advance, eastOfMedian } from '../src/sim/theater/engine.js';
import { launch, available, addPatrolMission, patrol } from '../src/sim/theater/orders.js';
import { radarRange } from '../src/sim/theater/sensors.js';
import { askForSharing } from '../src/sim/theater/intel.js';
import { baseById, addUnit } from '../src/sim/theater/world.js';
import { engage } from '../src/sim/theater/combat.js';
import { WEAPONS, LOADS } from '../src/data/theater/weapons.js';
import { sonarRange } from '../src/sim/theater/sensors.js';
import { canHit, fire } from '../src/sim/theater/combat.js';
import { evaluate } from '../src/sim/theater/mission.js';
import { newCampaign, carryOver, decide, pendingDecision } from '../src/sim/theater/campaign.js';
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

test('armas: cada carga usa armas que existen', () => {
  for (const [type, l] of Object.entries(LOADS)) {
    assert.ok(PLATFORMS[type], type);
    for (const load of PLATFORMS[type].kind === 'air' ? Object.values(l) : [l]) for (const k of Object.keys(load)) assert.ok(WEAPONS[k], `${type}: ${k}`);
  }
});

test('zona gris: nadie dispara', () => {
  const w = newGame(5); advance(w, 8 * 3600);
  assert.equal(w.losses.tw.fired + w.losses.cn.fired, 0);
});

test('combate: misma semilla, mismo resultado, y termina a las 12 horas', () => {
  const a = newGame(11, 'guerra'), b = newGame(11, 'guerra');
  advance(a, 13 * 3600);
  while (!b.over) advance(b, 600);
  assert.deepEqual(a.losses, b.losses);
  assert.equal(a.t, 12 * 3600);
  assert.ok(a.losses.cn.fired > 50 && a.losses.tw.air + a.losses.tw.ground > 0);
});

test('combate: sin munición, fuera de alcance o sin radar no se puede disparar; disparar gasta', () => {
  const w = newGame(4, 'guerra');
  w.units = []; w.tracks.tw.clear(); w.roe.tw = 'restringidas';
  w.red.nextRaid = w.red.nextStrike = w.red.nextBomber = w.red.nextShips = 1e12;
  const ddg = addUnit(w, 'kidd', 'tw', { lon: 125, lat: 20 });
  const foe = addUnit(w, 't054a', 'cn', { lon: 125.3, lat: 20 }, { radar: false, ammo: {} });
  advance(w, 30);
  assert.equal(engage(w, ddg, foe.id, 'harpoon', 4), null);
  assert.equal(ddg.ammo.harpoon, 4);
  ddg.radar = false;
  assert.match(String(engage(w, ddg, foe.id, 'sm2', 2)), /radar/);
  advance(w, 600);
  assert.ok(w.salvos.length === 0 && (foe.hp < 3 || w.losses.intercepted >= 0));
  ddg.ammo.harpoon = 0;
  assert.match(String(engage(w, ddg, foe.id, 'harpoon', 4)), /munición/);
});

test('combate: los impactos en una base cortan la pista y no se puede despegar', () => {
  const w = newGame(2, 'guerra'), b = baseById(w, 'chiayi');
  b.closedUntil = w.t + 3600;
  assert.equal(launch(w, 'chiayi', 'f16v', 2), null);
});

/** Juega una misión entera con los automatismos y una patrulla. */
function play(mission, seed, auto = true) {
  const w = newGame(seed, mission, newCampaign());
  w.auto = { qra: auto, escort: auto };
  if (auto) addPatrolMission(w, { baseId: 'hualien', type: 'f16v', n: 2, lon: 121, lat: 24.8 });
  while (!w.over) advance(w, 3600);
  return w;
}

test('misión 1: sin hacer nada no alcanza; con alerta de reacción se cumple', () => {
  assert.equal(evaluate(play('m1', 1, false)).passed, false);
  assert.equal(evaluate(play('m1', 1)).passed, true);
});

test('misión 2: la escolta frena las inspecciones; sin escolta se pierden mercantes', () => {
  const idle = play('m2', 2, false), busy = play('m2', 2);
  assert.equal(evaluate(idle).passed, false);
  assert.equal(evaluate(busy).passed, true);
  assert.equal(busy.losses.tw.fired + busy.losses.cn.fired, 0, 'en la cuarentena no se dispara');
});

test('misión 3: China ataca el convoy y la misión termina', () => {
  const w = play('m3', 3);
  assert.ok(w.losses.cn.fired > 0);
  assert.equal(w.convoy.arrived + w.convoy.lost, 5);
});

test('campaña: aprobar avanza y suma gas; fallar no avanza', () => {
  const camp = { ...newCampaign(), next: 2 };
  const ok = carryOver(camp, play('m2', 2));
  assert.equal(ok.next, 3); assert.ok(ok.gas > camp.gas);
  const bad = carryOver(camp, play('m2', 2, false));
  assert.equal(bad, camp, 'reintenta como estaba');
  assert.equal(carryOver(camp, play('m2', 2, false), true).next, 3, 'o acepta las consecuencias');
});

test('submarinos: despacio se oye más y con snorkel se lo oye más; el torpedo no pega a aviones', () => {
  const w = newGame(1, 'm4', newCampaign());
  const mine = w.units.find(u => u.type === 'hailung'), foe = w.units.find(u => u.type === 'yuan');
  mine.kmh = 8; const quiet = sonarRange(mine, foe); mine.kmh = 37;
  assert.ok(sonarRange(mine, foe) < quiet);
  mine.kmh = 8; foe.snorkeling = true; assert.ok(sonarRange(mine, foe) > quiet);
  assert.equal(canHit(WEAPONS.mk48, 'air'), false); assert.equal(canHit(WEAPONS.mk48, 'sub'), true);
});

test('misión 4: sin cazar submarinos se pierde el convoy; con aviones antisubmarinos llega más del doble', () => {
  const run = auto => {
    let arrived = 0, passed = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const w = newGame(seed, 'm4', newCampaign()); w.auto = { qra: false, escort: auto, asw: auto };
      if (auto) for (const [lon, lat] of [[122.6, 24.2], [119.8, 21.7]]) addPatrolMission(w, { baseId: 'pingtung', type: 'p3c', n: 1, lon, lat });
      while (!w.over) advance(w, 3600);
      arrived += w.convoy.arrived; passed += evaluate(w).passed ? 1 : 0;
    }
    return { arrived, passed };
  };
  const idle = run(false), hunting = run(true);
  assert.equal(idle.passed, 0); assert.ok(hunting.passed >= 3, `${hunting.passed} de 6`); assert.ok(hunting.arrived > 2 * idle.arrived, `${hunting.arrived} contra ${idle.arrived}`);
});

test('misión 5: los dragaminas limpian el campo y los mercantes entran (2 de cada 3 veces o más)', () => {
  let won = 0;
  for (const seed of [1, 2, 3]) {
    const w = newGame(seed, 'm5', newCampaign()); w.auto = { qra: false, escort: true, asw: true };
    for (const u of w.units.filter(u => u.type === 'mcm')) patrol(u, w.mines[0], 3);
    w.convoy.hold = true;
    while (!w.over) { advance(w, 600); if (w.mines[0].density < 0.25) w.convoy.hold = false; }
    assert.ok(w.mines[0].density < 0.25);
    if (evaluate(w).passed) won++;
  }
  assert.ok(won >= 2, `${won} de 3`);
});

test('campaña: rejugar una misión vieja no hace retroceder', () => {
  const camp = { ...newCampaign(), next: 5 };
  assert.equal(carryOver(camp, play('m1', 1)), camp);
});

test('campaña: las decisiones mueven tensión, apoyo y finales', () => {
  let c = { ...newCampaign(), next: 10, us: 40 };
  assert.ok(pendingDecision(c));
  c = decide(c, 0);
  assert.equal(c.usIn, true); assert.equal(pendingDecision(c), null);
  assert.equal(decide({ ...newCampaign(), next: 13, tension: 70 }, 0).ending, 'nuclear');
  assert.equal(decide({ ...newCampaign(), next: 13 }, 2).ending, 'altoElFuego');
});

test('campaña: perder el puerto termina en cabecera; aguantarlo sin EE. UU., en «sola»', () => {
  const w = newGame(1, 'm12', newCampaign()), camp = { ...newCampaign(), next: 12 };
  w.landing.sunk = 20;
  assert.equal(carryOver(camp, w).ending, 'sola');
  w.landing.beaches[0].cells = 3;
  assert.equal(carryOver(camp, w).ending, 'cabecera');
});

test('desembarco: si nadie lo frena se consolida; con defensa se hunden transportes', () => {
  const idle = newGame(1, 'm11', newCampaign());
  while (!idle.over) advance(idle, 3600);
  assert.ok(Math.max(...idle.landing.beaches.map(b => b.cells)) > 2);
  const w = newGame(1, 'm11', newCampaign());
  Object.assign(w.auto, { qra: true, strike: true, reserve: true });
  while (!w.over) advance(w, 3600);
  assert.ok(w.landing.sunk > idle.landing.sunk);
});

test('todas las misiones terminan y dan objetivos, de los dos lados', () => {
  for (const m of ['m6', 'm7', 'm8', 'm9', 'm10', 'm13', 'm14', 'c1', 'c2', 'c3']) {
    const w = newGame(3, m, m[0] === 'm' ? { ...newCampaign(), usIn: true } : null);
    while (!w.over) advance(w, 3600);
    assert.ok(evaluate(w).goals.length > 0, m);
    if (w.player === 'cn') assert.ok(w.units.some(u => u.side === 'cn'));
  }
});

test('pistas: con un corte despegan los cazas pero no los aviones grandes; con dos, nadie', () => {
  const salvo = (w, id, aim, n) => { const b = baseById(w, id); fire(w, { side: 'cn', from: { lon: b.lon - 0.05, lat: b.lat }, weapon: 'df15', n, target: { kind: 'base', id, lon: b.lon, lat: b.lat, aim } }); for (let i = 0; i < 20 && w.salvos.length; i++) advance(w, 10); };
  const quiet = s => { const w = newGame(s, 'guerra'); w.rules = { ...w.rules, raids: false, strikes: false, bombers: false }; w.units = []; return w; };
  let partial = 0, ground = { pista: 0, aviones: 0 }, cuts = { pista: 0, aviones: 0 };
  for (let s = 1; s <= 30; s++) {
    const w = quiet(s); salvo(w, 'pingtung', 'pista', 3); const b = baseById(w, 'pingtung');
    if ((b.cutUntil || 0) > w.t && b.closedUntil <= w.t) { partial++; assert.equal(launch(w, 'pingtung', 'p3c', 1), null); if (b.air.e2k >= 1) assert.ok(launch(w, 'pingtung', 'e2k', 1)); }
    for (const aim of /** @type {const} */ (['pista', 'aviones'])) { const v = quiet(s); salvo(v, 'chiayi', aim, 8); ground[aim] += v.losses.tw.ground; cuts[aim] += (baseById(v, 'chiayi').cutUntil || 0) > v.t ? 1 : 0; }
  }
  assert.ok(partial > 3, `${partial}`);
  assert.ok(ground.aviones > ground.pista * 1.4, JSON.stringify(ground));
  assert.ok(cuts.pista > cuts.aviones, JSON.stringify(cuts));
});

test('con Japón en la guerra aparece su escuadra; sin Japón, no', () => {
  const jp = c => newGame(3, 'm10', { ...newCampaign(), ...c }).units.filter(u => ['maya', 'mogami', 'taigei'].includes(u.type));
  assert.equal(jp({ usIn: true, japan: true }).length, 3);
  assert.equal(jp({ usIn: true }).length, 0);
  assert.ok(jp({ usIn: true, japan: true }).every(u => u.ally && u.side === 'tw'));
});
