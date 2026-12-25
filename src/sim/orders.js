// @ts-check
// ---------------- ÓRDENES EN VIVO ----------------
// Lo que se puede cambiar con la corrida andando (doctrina, señuelos, distancia de tiro y traslados) se
// anota con su instante. Junto con la semilla, eso permite rehacer la corrida igual (repetirla o recuperar
// una guardia guardada a mitad de camino).
import { S } from './state.js';
import { orderMove } from './mobility.js';

export const LIVE_RULES = ['doctrine', 'ignoreDecoys', 'fireRange'];

/** Las reglas que se pueden cambiar en vivo, como están ahora. */
export const liveRules = () => ({ doctrine: S.doctrine, ignoreDecoys: S.ignoreDecoys, fireRange: S.fireRange });

/** Cambia una regla; si la corrida ya arrancó, queda anotada. */
export function giveOrder(k, v) {
  if (!LIVE_RULES.includes(k)) return;
  S[k] = v;
  if (S.started) S.orders.push({ t: S.t, k, v });
}

/** Orden de traslado desde la interfaz. → motivo del rechazo, o null. */
export function giveMove(u, pts, kmh) {
  const why = orderMove(u, pts, kmh);
  if (!why) S.orders.push({ t: S.t, k: 'move', id: u.id, pts: pts.map(p => [...p]), v: kmh });
  return why;
}

/** Aplica las órdenes anotadas de una corrida anterior que ya llegaron a su hora (lo llama step). */
export function playOrders() {
  const q = S.script;
  while (q?.length && q[0].t <= S.t + 1e-9) {
    const o = q.shift();
    if (o.k !== 'move') { giveOrder(o.k, o.v); continue; }
    const u = S.units.find(x => x.id === o.id);
    if (u) giveMove(u, o.pts, o.v);
  }
}
