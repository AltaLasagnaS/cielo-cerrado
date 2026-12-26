// @ts-check
// China en la «zona gris»: incursiones aéreas sobre la línea media, buques que rodean la isla,
// guardacostas que rondan las islas externas y emisiones que se apagan. No dispara (llega en la etapa 3).
import { distKm } from '../../physics/geo.js';
import { platform, baseById, addUnit } from './world.js';
import { launch, moveTo, patrol, goHome, fuelState } from './orders.js';

const POINTS = [[120.2, 25.7], [119.7, 24.9], [119.4, 23.9], [119.0, 22.9], [120.0, 21.7], [121.8, 21.6], [123.0, 23.2], [122.9, 25.6]];
const CIVIL = [
  { type: 'avion', from: [126.5, 26.2], to: [119.5, 21.8] }, { type: 'avion', from: [121.2, 25.1], to: [127.6, 26.2] },
  { type: 'avion', from: [114.5, 22.3], to: [121.2, 25.1] }, { type: 'carguero', from: [122.8, 30.0], to: [116.0, 21.0] },
  { type: 'carguero', from: [119.0, 21.0], to: [123.0, 27.5] }, { type: 'carguero', from: [123.5, 21.5], to: [121.8, 25.3] },
];

export function createRed(w) {
  w.red = { nextRaid: 25 * 60, nextCivil: 0, nextShips: 3600 };
  for (let i = 0; i < 5; i++) civil(w, w.rng() * 0.8);
}

function civil(w, progress = 0) {
  const c = CIVIL[Math.floor(w.rng() * CIVIL.length)];
  const lerp = i => c.from[i] + (c.to[i] - c.from[i]) * progress + (w.rng() - 0.5) * 0.3;
  const u = addUnit(w, c.type, 'nt', { lon: lerp(0), lat: lerp(1) }, { radar: false });
  moveTo(u, { lon: c.to[0], lat: c.to[1] });
}

export function runRed(w) {
  const r = w.red;
  if (w.t >= r.nextCivil) { r.nextCivil = w.t + (15 + w.rng() * 25) * 60; if (w.units.filter(u => u.side === 'nt' && !u.dead).length < 14) civil(w); }
  if (w.t >= r.nextRaid) {
    r.nextRaid = w.t + (35 + w.rng() * 70) * 60;
    const options = [['fuzhou', 'j16', 4], ['fuzhou', 'j10', 2], ['shantou', 'j16', 4], ['shantou', 'h6', 2], ['shantou', 'y8', 1], ['shantou', 'kj500', 1], ['longtian', 'j20', 2]];
    const [base, type, n] = /** @type {[string,string,number]} */ (options[Math.floor(w.rng() * options.length)]);
    const u = launch(w, base, type, n);
    if (u) {
      const p = POINTS[Math.floor(w.rng() * (base === 'shantou' ? 6 : 4)) + (base === 'shantou' ? 2 : 0)];
      patrol(u, { lon: p[0] + (w.rng() - 0.5) * 0.4, lat: p[1] + (w.rng() - 0.5) * 0.4 }, 30);
      u.radar = !(type === 'j20' || w.rng() < 0.2);   // a veces entran sin emitir
    }
  }
  if (w.t >= r.nextShips) {
    r.nextShips = w.t + (2 + w.rng() * 3) * 3600;
    const ships = w.units.filter(u => u.side === 'cn' && platform(u).kind === 'sea' && u.order?.kind !== 'volver');
    const s = ships[Math.floor(w.rng() * ships.length)];
    if (s) {
      const near = [...POINTS].sort((a, b) => distKm(s, { lon: a[0], lat: a[1] }) - distKm(s, { lon: b[0], lat: b[1] }));
      const p = near[1 + Math.floor(w.rng() * 2)];
      patrol(s, { lon: p[0], lat: p[1] }, 25);
      s.radar = w.rng() > 0.25;
    }
  }
  // los aviones vuelven cuando les queda combustible justo
  for (const u of w.units) {
    if (u.side !== 'cn' || u.dead || platform(u).kind !== 'air' || u.order?.kind === 'volver' || !baseById(w, u.home)) continue;
    const f = fuelState(w, u);
    if (f.left < f.back + 20 || f.total - f.left > 110) goHome(w, u);
  }
}
