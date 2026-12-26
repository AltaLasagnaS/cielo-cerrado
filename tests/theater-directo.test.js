// Distinción «Mando directo»: se gana sin automatismos, se pierde al usarlos y no toca el resto de la campaña.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advance } from '../src/sim/theater/engine.js';
import { newCampaign, carryOver } from '../src/sim/theater/campaign.js';
import { evaluate, direct } from '../src/sim/theater/mission.js';
import { escort } from '../src/sim/theater/orders.js';
import { platform, unitById } from '../src/sim/theater/world.js';

/** Cuarentena a mano: cada media hora, un buque libre a cada mercante sin escolta. */
function byHand(seed) {
  const w = newGame(seed, 'm2', newCampaign());
  while (!w.over) {
    advance(w, 1800);
    for (const id of w.convoy.ids) {
      if (w.units.some(u => u.order?.kind === 'escoltar' && u.order.target === id && u.side === 'tw')) continue;
      const free = w.units.find(u => u.side === 'tw' && !u.convoy && platform(u).kind === 'sea' && !['escoltar', 'volver'].includes(u.order?.kind));
      if (free && unitById(w, id)) escort(free, id);
    }
  }
  return w;
}

test('la misión 2 se puede cumplir a mano, y da la distinción también rejugando', () => {
  const w = byHand(1);
  assert.equal(evaluate(w).passed, true); assert.equal(direct(w), true);
  assert.deepEqual(carryOver({ ...newCampaign(), next: 2 }, w).direct, ['m2']);
  const old = { ...newCampaign(), next: 6 }, again = carryOver(old, w);
  assert.deepEqual(again, { ...old, direct: ['m2'] });
  assert.equal(carryOver(again, w), again, 'no se repite');
});

test('usar un automatismo pasada la gracia la pierde; apagarlo antes, no', () => {
  const used = newGame(1, 'm2', newCampaign()); used.auto.escort = true; advance(used, 1700);
  assert.equal(direct(used), true); used.auto.escort = false; advance(used, 600); assert.equal(direct(used), true);
  used.auto.escort = true; advance(used, 100); assert.equal(direct(used), false);
  used.auto.escort = false; advance(used, 100); assert.equal(direct(used), false);
});

test('un automatismo que no se ve en esta misión no la quita, y la noche de misiles no la ofrece', () => {
  const w = newGame(1, 'm2', newCampaign()); w.auto.wing = w.auto.reserve = w.auto.emcon = w.auto.strike = true; advance(w, 4000);
  assert.equal(direct(w), true);
  assert.equal(direct(newGame(1, 'm8', newCampaign())), null);
});
