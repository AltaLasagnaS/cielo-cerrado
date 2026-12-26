// Seguir al oficial de guardia tiene que servir: quien hace lo que dice gana las misiones de convoy casi siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance } from '../src/sim/theater/engine.js';
import { evaluate } from '../src/sim/theater/mission.js';
import { advice } from '../src/sim/theater/advice.js';
import { newCampaign } from '../src/sim/theater/campaign.js';
import { patrol, addPatrolMission } from '../src/sim/theater/orders.js';

function follow(mission, seed) {
  const w = newGame(seed, mission, newCampaign());
  for (let t = 0; !w.over && t < 60 * 3600; t += 600) {
    advance(w, 600, false);
    for (const { data: d } of advice(w)) {
      if (d?.auto) w.auto[d.auto] = true;
      if (d?.cmd === 'ojos') addPatrolMission(w, { baseId: 'pingtung', type: 'e2k', n: 1, lon: 121.5, lat: 23.5 });   // igual que el botón
      if (d?.cmd === 'barrer') for (const u of w.units.filter(x => x.type === 'mcm')) patrol(u, w.mines.find(f => f.side === 'cn'), 3);
      if (d?.cmd === 'retener') w.convoy.hold = !w.convoy.hold;
    }
  }
  return evaluate(w).passed;
}

test('en las misiones 4 y 5, seguir los consejos gana al menos 3 de 4', () => {
  for (const m of ['m4', 'm5']) {
    const won = [101, 202, 303, 404].filter(s => follow(m, s)).length;
    assert.ok(won >= 3, `${m}: ${won} de 4`);
  }
});
