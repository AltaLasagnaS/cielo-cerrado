// @ts-check
// Campos minados: cada kilómetro navegado adentro arriesga un impacto; los dragaminas van bajando la
// densidad. Modelo de diseño (no hay datos públicos de efectividad): todo estimado.
import { distKm } from '../../physics/geo.js';
import { platform, note } from './world.js';
import { sink } from './combat.js';

const HIT_PER_KM = 0.03;          // con densidad 1
const SWEEP_PER_HOUR = 0.04;      // densidad que limpia cada dragaminas por hora dentro del campo

export function runMines(w, dt) {
  for (const f of w.mines) {
    if (f.density <= 0) continue;
    for (const u of w.units) {
      if (u.dead || u.side === f.side || platform(u).kind !== 'sea' || distKm(u, f) > f.r) continue;
      const sweeper = u.type === 'mcm';
      // un dragaminas trabaja despacio aunque no tenga orden
      if (sweeper) f.density = Math.max(0, f.density - SWEEP_PER_HOUR * dt / 3600);
      const km = (sweeper ? 2 : u.kmh || 0) * dt / 3600;
      if (w.rng() >= HIT_PER_KM * f.density * km * (sweeper ? 0.15 : 1)) continue;
      u.hp -= 2;
      f.density = Math.max(0, f.density - 0.03);
      note(w, `¡Mina! ${u.name} ${u.hp > 0 ? 'queda dañado' : 'se hunde'}.`, 'alerta');
      if (u.hp <= 0) sink(w, u, f.side, 'mina');
    }
  }
}
