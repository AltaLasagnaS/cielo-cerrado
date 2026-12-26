// @ts-check
// China en la «zona gris»: incursiones aéreas sobre la línea media, buques que rodean la isla,
// guardacostas que rondan las islas externas y emisiones que se apagan. No dispara (llega en la etapa 3).
import { distKm } from '../../physics/geo.js';
import { fire } from './combat.js';
import { platform, baseById, addUnit } from './world.js';
import { launch, moveTo, patrol, goHome, fuelState, strike } from './orders.js';

const POINTS = [[120.2, 25.7], [119.7, 24.9], [119.4, 23.9], [119.0, 22.9], [120.0, 21.7], [121.8, 21.6], [123.0, 23.2], [122.9, 25.6]];
const CIVIL = [
  { type: 'avion', from: [126.5, 26.2], to: [119.5, 21.8] }, { type: 'avion', from: [121.2, 25.1], to: [127.6, 26.2] },
  { type: 'avion', from: [114.5, 22.3], to: [121.2, 25.1] }, { type: 'carguero', from: [122.8, 30.0], to: [116.0, 21.0] },
  { type: 'carguero', from: [119.0, 21.0], to: [123.0, 27.5] }, { type: 'carguero', from: [123.5, 21.5], to: [121.8, 25.3] },
];

export function createRed(w) {
  w.red = { nextRaid: w.war ? 4 * 60 : 25 * 60, nextCivil: 0, nextShips: 3600, nextStrike: 3 * 60, nextBomber: 3600 };
  if (!w.war && w.player === 'tw') for (let i = 0; i < 5; i++) civil(w, w.rng() * 0.8);
  // en la cuarentena los guardacostas chinos son más
  if (w.mission === 'm2') for (const [lon, lat] of [[119.6, 21.4], [119.9, 22.1], [122.8, 23.0], [122.6, 24.2]]) addUnit(w, 'ccg', 'cn', { lon, lat }, { name: 'Guardacostas', home: 'ningbo', order: { kind: 'patrulla', lon, lat, radius: 15 } });
  // en el convoy, un grupo de superficie cierra el paso por el norte
  if (w.mission === 'm6' || w.mission === 'm7' || w.mission === 'm13') { w.red.nextBomber = 3 * 3600; w.red.nextStrike = 1e12; }
  if (w.mission === 'm7') w.red.nextBomber = 3600;
  if (w.mission === 'm9') w.red.nextStrike = 75 * 60;
  if (w.mission === 'm3') { r0(w, 't052d', 123.9, 26.6); r0(w, 't054a', 124.6, 23.4); w.red.nextBomber = 40 * 60; w.red.nextStrike = 1e12; }
}

const r0 = (w, type, lon, lat) => addUnit(w, type, 'cn', { lon, lat }, { home: 'ningbo', order: { kind: 'patrulla', lon, lat, radius: 25 } });

/** Oleada de misiles contra bases, antiaérea y radares: blancos fijos cuya posición conoce de antes. */
function strikeWave(w) {
  const bases = w.bases.filter(b => b.side === 'tw' && !b.port).map(b => ({ kind: 'base', id: b.id, lon: b.lon, lat: b.lat }));
  const sites = w.units.filter(u => u.side === 'tw' && ['samTW', 'radarTW'].includes(u.type) && !u.dead).map(u => ({ kind: 'unit', id: u.id, lon: u.lon, lat: u.lat }));
  if (w.mission === 'm14') return guamWave(w);
  const targets = [...bases, ...sites].filter(t => t.id !== 'guam').sort(() => w.rng() - 0.5).slice(0, 5);
  for (const tg of targets) for (const [weapon, n] of /** @type {[string,number][]} */ ([['df15', 4], ['df16', 2], ['cj10', 3]])) {
    if (w.rng() < 0.45) continue;
    const k = Math.min(n, w.stock[weapon]);
    if (!k) continue;
    w.stock[weapon] -= k;
    // lanzadores en el continente, fuera de la carta táctica
    fire(w, { side: 'cn', from: { lon: 117.3 + w.rng(), lat: 24.8 + w.rng() * 2 }, weapon, n: k, target: tg });
  }
}

function guamWave(w) {
  const base = w.bases.find(b => b.id === 'guam'), bat = w.units.find(u => u.name === 'Defensa antimisil de Guam' && !u.dead);
  const n = Math.min(8, w.stock.df26);
  if (!n) return;
  w.stock.df26 -= n;
  const tg = bat && w.rng() < 0.3 ? { kind: 'unit', id: bat.id, lon: bat.lon, lat: bat.lat } : { kind: 'base', id: base.id, lon: base.lon, lat: base.lat };
  // salen del continente: entran a la carta ya en la fase final
  fire(w, { side: 'cn', from: { lon: 138, lat: 18 }, weapon: 'df26', n, target: tg });
}

function civil(w, progress = 0) {
  const c = CIVIL[Math.floor(w.rng() * CIVIL.length)];
  const lerp = i => c.from[i] + (c.to[i] - c.from[i]) * progress + (w.rng() - 0.5) * 0.3;
  const u = addUnit(w, c.type, 'nt', { lon: lerp(0), lat: lerp(1) }, { radar: false });
  moveTo(u, { lon: c.to[0], lat: c.to[1] });
}

export function runRed(w) {
  const r = w.red;
  if (w.player === 'cn') return;   // China la maneja el jugador
  if (w.rules.strikes && w.t >= r.nextStrike) { r.nextStrike = w.t + (2 + w.rng() * 2) * 3600; strikeWave(w); }
  if (w.rules.bombers && w.t >= r.nextBomber) {
    r.nextBomber = w.t + (w.mission === 'm3' ? 2 + w.rng() * 1.5 : w.mission === 'm7' ? 1.5 + w.rng() : ['m6', 'm13'].includes(w.mission) ? 5 + w.rng() * 3 : 2.5 + w.rng() * 2) * 3600;
    // solo ataca buques que sus sensores están viendo
    let seen = [...w.tracks.cn].filter(([, t]) => t.kind === 'sea' && t.side === 'tw' && w.t - t.seen < 1800);
    const cargo = seen.filter(([id]) => w.convoy?.ids.includes(id));
    if (cargo.length) seen = cargo;
    if (seen.length) {
      const [id] = seen[Math.floor(w.rng() * seen.length)];
      const u = w.rng() < 0.5 ? launch(w, 'shantou', 'h6', 2, 'antibuque') : launch(w, 'fuzhou', 'j16', 4, 'antibuque');
      if (u) strike(u, id);
    }
  }
  if (!w.war && w.t >= r.nextCivil) { r.nextCivil = w.t + (15 + w.rng() * 25) * 60; if (w.units.filter(u => u.side === 'nt' && !u.dead).length < 14) civil(w); }
  if (w.t >= r.nextRaid) {
    r.nextRaid = w.t + (w.war ? 15 + w.rng() * 30 : 35 + w.rng() * 70) * 60;
    const options = w.war ? [['fuzhou', 'j16', 4], ['fuzhou', 'j10', 4], ['shantou', 'j16', 4], ['shantou', 'kj500', 1], ['longtian', 'j20', 2]]
      : [['fuzhou', 'j16', 4], ['fuzhou', 'j10', 2], ['shantou', 'j16', 4], ['shantou', 'h6', 2], ['shantou', 'y8', 1], ['shantou', 'kj500', 1], ['longtian', 'j20', 2]];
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
    const ships = w.units.filter(u => u.side === 'cn' && platform(u).kind === 'sea' && u.order?.kind !== 'volver' && !u.chase);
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
    if (u.side !== 'cn' || u.dead || platform(u).kind !== 'air' || u.order?.kind === 'volver' || u.order?.kind === 'atacar' || !baseById(w, u.home)) continue;
    const f = fuelState(w, u);
    const dry = w.war && ['caza', 'caza furtivo'].includes(platform(u).role) && !Object.values(u.ammo).some(v => v > 0);
    if (dry || f.left < f.back + 20 || f.total - f.left > 110) goHome(w, u);
  }
}
