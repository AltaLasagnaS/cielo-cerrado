// @ts-check
// Travesía, descarga y frente terrestre por casillas. Modelo de diseño: cada bando pierde en proporción
// a la fuerza enemiga (el defensor algo menos) y la cabecera avanza si el atacante sostiene ventaja.
import { distKm } from '../../physics/geo.js';
import { BEACHES, STAGING, FLEET, UNLOAD_H, PORT_UNLOAD_H, DEFENDERS, RESERVE, RESERVE_H, MAX_CELLS, SHORE_FIRE, SHORE_BATTERIES, AIRMOBILE } from '../../data/theater/landing.js';
import { PLATFORMS } from '../../data/theater/platforms.js';
import { addUnit, platform, note, emit } from './world.js';
import { moveTo } from './orders.js';
import { sink } from './combat.js';

export function setupLanding(w, kind, extraReserve = 0) {
  const beaches = BEACHES[kind].map(b => ({ ...b, cn: 0, tw: DEFENDERS, cells: 0, push: 0, landed: false }));
  // sobre el puerto cae primero una fuerza helitransportada
  for (const b of beaches) if (b.port) Object.assign(b, { cn: AIRMOBILE, cells: 1, landed: true });
  w.landing = { beaches, reserve: (w.player === 'cn' ? 15 : RESERVE) + extraReserve, moving: [], ashore: 0, sunk: 0, staging: STAGING };
  let i = 0;
  for (const [type, n] of /** @type {[string,number][]} */ (FLEET)) for (let k = 0; k < n; k++, i++) {
    const beach = beaches[i % beaches.length];
    const u = addUnit(w, type, 'cn', { lon: STAGING.lon + (i % 5) * 0.04 - 0.08, lat: STAGING.lat - Math.floor(i / 5) * 0.04 }, { name: `${PLATFORMS[type].name.split(' (')[0]} ${k + 1}`, home: 'ningbo', radar: false, troops: PLATFORMS[type].cap, beach: beach.id, unload: 0 });
    moveTo(u, beach);
  }
  // para cuando llegan, los misiles del primer día ya pegaron en la defensa costera: queda la mitad
  for (const [name, lon, lat] of /** @type {[string,number,number][]} */ (SHORE_BATTERIES)) addUnit(w, 'costaTW', 'tw', { lon, lat }, { name, mobile: true });
  for (const u of w.units) if (u.type === 'costaTW') u.ammo = { hf3: 9, harpoon: 16 };
  // jugando como China, la aviación y los misiles ya trabajaron unos días sobre la isla
  if (w.player === 'cn') Object.assign(w.depot, { harpoon: 40, hf3: 10, pac3: 16, tk3: 24 });
  for (const [name, home, lon, lat] of /** @type {[string,string,number,number][]} */ ([['SS Hai Lung', 'suao', 120.75, 25.5], ['SS Hai Kun', 'zuoying', 120.35, 25.05]])) addUnit(w, 'hailung', 'tw', { lon, lat }, { name, home, order: { kind: 'patrulla', lon, lat, radius: 12 } });
  for (const b of beaches) w.mines.push({ lon: b.lon - 0.05, lat: b.lat + 0.07, r: 5, density: 0.3, side: 'tw' });
}

/** Manda 2 batallones de reserva a una playa. Devuelve false si no quedan. */
export function sendReserve(w, beachId) {
  const L = w.landing;
  if (!L || L.reserve < 2) return false;
  L.reserve -= 2; L.moving.push({ beach: beachId, n: 2, at: w.t + RESERVE_H * 3600 });
  if (w.player === 'tw') note(w, `Reserva en camino a ${L.beaches.find(b => b.id === beachId).name} (${RESERVE_H} h).`, 'politica');
  return true;
}

function ships(w, dt) {
  const L = w.landing;
  for (const u of w.units) {
    if (u.troops === undefined || u.dead) continue;
    const beach = L.beaches.find(b => b.id === u.beach);
    if (u.troops > 0) {
      if (distKm(u, beach) > 4) { if (!u.order) moveTo(u, beach); continue; }
      u.order = null;
      const hours = beach.port && beach.cells >= 3 ? PORT_UNLOAD_H : UNLOAD_H[u.type];
      // al alcance de la artillería y los drones de la playa mientras descarga
      if (w.t % 600 === 0) { u.hp -= SHORE_FIRE / 6 * Math.min(1.5, beach.tw / DEFENDERS) * 2 * w.rng(); if (u.hp <= 0) { sink(w, u, 'tw', 'fuego de la costa'); continue; } }
      u.unload += dt;
      if (u.unload < hours * 3600) continue;
      u.unload = 0; u.troops--; beach.cn++; L.ashore++;
      if (!beach.landed) { beach.landed = true; note(w, `Desembarco en ${beach.name}.`, 'alerta'); emit(w, 'desembarco', `Desembarco en ${beach.name}`, beach.id); }
    } else if (distKm(u, L.staging) < 6) { u.troops = platform(u).cap; moveTo(u, beach); }
    else if (!u.order || u.order.lat !== L.staging.lat) moveTo(u, L.staging);
  }
}

function front(w, dt) {
  const L = w.landing, h = dt / 3600;
  for (const m of L.moving) if (w.t >= m.at) L.beaches.find(b => b.id === m.beach).tw += m.n;
  L.moving = L.moving.filter(m => w.t < m.at);
  for (const b of L.beaches) {
    if (b.cn <= 0) continue;
    const cn = b.cn, tw = b.tw;
    b.cn = Math.max(0, cn - 0.016 * tw * h);
    b.tw = Math.max(0, tw - 0.012 * cn * h);
    if (b.cn < 0.3) { b.cn = 0; b.cells = 0; b.push = 0; note(w, `La cabecera de ${b.name} fue eliminada.`, 'alerta'); continue; }
    const ratio = b.cn / Math.max(0.5, b.tw);
    b.push += (ratio > 1.4 ? 1 : ratio < 0.7 ? -1 : 0) * dt;
    if (b.push >= 3 * 3600 && b.cells < MAX_CELLS) { b.cells++; b.push = 0; note(w, `${b.name}: China avanza a la casilla ${b.cells}.`, 'alerta'); emit(w, 'desembarco', `Avance en ${b.name}`, b.id); if (b.port && b.cells === 3) note(w, 'El puerto de Taipéi está en manos chinas.', 'alerta'); }
    else if (b.push <= -3 * 3600 && b.cells > 0) { b.cells--; b.push = 0; note(w, `${b.name}: China retrocede a la casilla ${b.cells}.`, 'politica'); }
  }
}

export function runLanding(w, dt) {
  if (!w.landing) return;
  ships(w, dt);
  front(w, dt);
  // que se maneje solo: la reserva va a la playa más apretada
  if (w.auto.reserve && w.t % 1800 === 0) {
    const worst = w.landing.beaches.filter(b => b.cn > 0 && !w.landing.moving.some(m => m.beach === b.id)).sort((a, b) => b.cn / (b.tw + 0.5) - a.cn / (a.tw + 0.5))[0];
    if (worst && worst.cn > worst.tw * 0.7) sendReserve(w, worst.id);
  }
}
