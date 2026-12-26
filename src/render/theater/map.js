// @ts-check
// Cartas del teatro (mapa táctico y mapa chico). Proyección equirrectangular centrada en la vista.
// Solo dibuja lo que el jugador sabe: sus unidades, sus pistas y los informes que le llegaron.
import { MAX_CELLS, CELL_KM } from '../../data/theater/landing.js';
import { COAST_WIDE, COAST_NEAR, NEAR_BOX } from '../../data/theater/coast.js';
import { PLACES, CHAINS, MEDIAN_LINE } from '../../data/theater/zona-gris.js';
import { destination, distKm } from '../../physics/geo.js';
import { platform } from '../../sim/theater/world.js';
import { radarRange } from '../../sim/theater/sensors.js';
import { isJamming, isCutting, cutters, cutBy, jamState } from '../../sim/theater/ew.js';
import { WEAPONS } from '../../data/theater/weapons.js';

export const COLORS = { sea: '#0c1a1d', land: '#3a3a28', coast: '#8a8660', grid: '#17302f', tw: '#63d8cf', cn: '#ff7a59', unk: '#f2d98a', nt: '#b9b6a8', amber: '#f2b84b', jam: '#c99bff', mute: '#8f8872' };
const KM_DEG = 111.2;

const unpack = ring => { const out = new Float32Array(ring.length); let x = 0, y = 0; for (let i = 0; i < ring.length; i += 2) { x += ring[i]; y += ring[i + 1]; out[i] = x / 200; out[i + 1] = y / 200; } return out; };
const box = r => { let w = 999, s = 99, e = -999, n = -99; for (let i = 0; i < r.length; i += 2) { w = Math.min(w, r[i]); e = Math.max(e, r[i]); s = Math.min(s, r[i + 1]); n = Math.max(n, r[i + 1]); } return { r, w, s, e, n }; };
let wide, near;
const layers = () => ({ wide: wide || (wide = COAST_WIDE.map(unpack).map(box)), near: near || (near = COAST_NEAR.map(unpack).map(box)) });

/** view: { lon, lat, kmW } — centro y ancho visible en km. */
export function projector(view, width, height) {
  const k = width / view.kmW, c = Math.cos(view.lat * Math.PI / 180);
  return {
    k,
    xy: (lon, lat) => [width / 2 + (lon - view.lon) * KM_DEG * c * k, height / 2 - (lat - view.lat) * KM_DEG * k],
    ll: (x, y) => ({ lon: view.lon + (x - width / 2) / (KM_DEG * c * k), lat: view.lat - (y - height / 2) / (KM_DEG * k) }),
  };
}

function land(ctx, P, width, height, view) {
  const l = layers(), a = P.ll(0, 0), b = P.ll(width, height);
  const fine = view.kmW < 1800 && a.lon > NEAR_BOX[0] - 4 && b.lon < NEAR_BOX[2] + 4;
  const inNear = r => r.w >= NEAR_BOX[0] - 0.01 && r.e <= NEAR_BOX[2] + 0.01 && r.s >= NEAR_BOX[1] - 0.01 && r.n <= NEAR_BOX[3] + 0.01;
  const rings = fine ? [...l.wide.filter(r => !inNear(r)), ...l.near] : l.wide;
  ctx.fillStyle = COLORS.land; ctx.strokeStyle = COLORS.coast; ctx.lineWidth = 0.8;
  ctx.save();
  // en la zona fina la costa gruesa que la cruza se recorta para no duplicar el contorno
  for (const pass of fine ? [0, 1] : [1]) {
    if (fine && pass === 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, width, height);
      const [x0, y0] = P.xy(NEAR_BOX[0], NEAR_BOX[3]), [x1, y1] = P.xy(NEAR_BOX[2], NEAR_BOX[1]);
      ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip('evenodd');
    }
    const list = fine ? (pass === 0 ? rings.filter(r => !l.near.includes(r)) : l.near) : rings;
    for (const g of list) {
      if (g.e < a.lon || g.w > b.lon || g.n < b.lat || g.s > a.lat) continue;
      ctx.beginPath();
      for (let i = 0; i < g.r.length; i += 2) { const [x, y] = P.xy(g.r[i], g.r[i + 1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (fine && pass === 0) ctx.restore();
  }
  ctx.restore();
}

function line(ctx, P, pts, color, dash = [], wd = 1) {
  ctx.beginPath(); pts.forEach(([lon, lat], i) => { const [x, y] = P.xy(lon, lat); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.stroke(); ctx.setLineDash([]);
}
function ring(ctx, P, c, km, color, dash = []) {
  const pts = []; for (let i = 0; i <= 72; i++) { const p = destination(c, i * 5, km); pts.push([p.lon, p.lat]); }
  line(ctx, P, pts, color, dash);
}

/** Símbolo: propio = círculo (o arco si vuela), enemigo = rombo, desconocido = trébol cuadrado. */
function symbol(ctx, x, y, side, kind, hdg, selected) {
  const c = side === 'tw' ? COLORS.tw : side === 'cn' ? COLORS.cn : side === 'nt' ? COLORS.nt : COLORS.unk;
  ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.6; ctx.beginPath();
  if (side === 'cn') { ctx.moveTo(x, y - 7); ctx.lineTo(x + 7, y); if (kind !== 'air') { ctx.lineTo(x, y + 7); ctx.lineTo(x - 7, y); ctx.closePath(); } else ctx.moveTo(x - 7, y), ctx.lineTo(x, y - 7); }
  else if (side === 'tw') { if (kind === 'air') ctx.arc(x, y + 2, 7, Math.PI, 0); else if (kind === 'sub') ctx.arc(x, y - 2, 7, 0, Math.PI); else if (kind === 'site') ctx.rect(x - 5, y - 5, 10, 10); else ctx.arc(x, y, 6.5, 0, 7); }
  else { if (kind === 'air') { ctx.moveTo(x - 6, y + 3); ctx.lineTo(x - 6, y - 5); ctx.lineTo(x + 6, y - 5); ctx.lineTo(x + 6, y + 3); } else ctx.rect(x - 6, y - 6, 12, 12); }
  ctx.stroke(); ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  if (hdg !== null && hdg !== undefined && kind !== 'site') { const a = hdg * Math.PI / 180; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(a) * 15, y - Math.cos(a) * 15); ctx.stroke(); }
  if (selected) { ctx.strokeStyle = COLORS.amber; ctx.strokeRect(x - 11, y - 11, 22, 22); }
}

/** Todo lo que se puede tocar en la carta, con su posición en pantalla. */
export function pickables(w, P) {
  const out = [];
  const add = (type, id, lon, lat) => { const [x, y] = P.xy(lon, lat); out.push({ type, id, x, y }); };
  for (const r of w.reports) if (r.arrived && r.status === 'sin confirmar') add('report', r.id, r.lon, r.lat);
  // un portaaviones se toca como buque, no como base: el enemigo solo existe como contacto
  for (const b of w.bases) if (!b.ship && (b.side === 'tw' || w.player === 'cn')) add('base', b.id, b.lon, b.lat);
  for (const k of w.known || []) add('site', k.id, k.lon, k.lat);
  for (const [id, tr] of w.tracks[w.player]) add('track', id, tr.lon, tr.lat);
  for (const u of w.units) if (u.side === w.player) add('unit', u.id, u.lon, u.lat);
  return out;
}

/** Escribe rótulos sin que se pisen: prueba cuatro lugares y, si no entra, no lo pone (salvo force). */
function labeler(ctx) {
  /** @type {number[][]} */ const used = [];
  const free = r => !used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]);
  return {
    block: (x, y, r) => { used.push([x - r, y - r, x + r, y + r]); },
    put(text, x, y, color, force = false) {
      const wd = ctx.measureText(text).width;
      const spots = [[x + 10, y - 6], [x + 10, y + 12], [x - 10 - wd, y - 6], [x - 10 - wd, y + 12]];
      const at = spots.find(([a, b]) => free([a, b - 9, a + wd, b + 2])) || (force ? spots[0] : null);
      if (!at) return;
      used.push([at[0], at[1] - 9, at[0] + wd, at[1] + 2]);
      ctx.fillStyle = color; ctx.fillText(text, at[0], at[1]);
    },
  };
}

/** Casillas tierra adentro de cada playa: coral hasta donde avanzó China. */
function beaches(ctx, P, w) {
  for (const b of w.landing?.beaches || []) {
    for (let i = 0; i <= MAX_CELLS; i++) {
      const c = destination(b, b.dir, 3 + i * CELL_KM), [x, y] = P.xy(c.lon, c.lat), s = Math.max(3, CELL_KM * P.k * 0.8);
      if (b.cn > 0 && i <= b.cells) { ctx.fillStyle = `${COLORS.cn}cc`; ctx.fillRect(x - s / 2, y - s / 2, s, s); }
      ctx.strokeStyle = COLORS.amber; ctx.lineWidth = 0.8; ctx.strokeRect(x - s / 2, y - s / 2, s, s);
    }
  }
}

export function drawMap(ctx, width, height, w, view, ui) {
  const P = projector(view, width, height);
  ctx.fillStyle = COLORS.sea; ctx.fillRect(0, 0, width, height);
  const step = view.kmW > 2500 ? 10 : view.kmW > 600 ? 2 : 0.5, a = P.ll(0, 0), b = P.ll(width, height);
  for (let lon = Math.ceil(a.lon / step) * step; lon < b.lon; lon += step) line(ctx, P, [[lon, a.lat], [lon, b.lat]], COLORS.grid);
  for (let lat = Math.ceil(b.lat / step) * step; lat < a.lat; lat += step) line(ctx, P, [[a.lon, lat], [b.lon, lat]], COLORS.grid);
  land(ctx, P, width, height, view);
  line(ctx, P, MEDIAN_LINE, '#c9a05088', [8, 6]);
  for (const f of w.mines) if (f.density > 0.02 && (f.side === w.player || w.player === 'tw')) {
    ring(ctx, P, f, f.r, f.side === 'tw' ? `rgba(99,216,207,${0.35 + 0.6 * f.density})` : `rgba(255,122,89,${0.35 + 0.6 * f.density})`, [3, 3]);
    const [x, y] = P.xy(f.lon, f.lat); ctx.fillStyle = f.side === 'tw' ? COLORS.tw : COLORS.cn; ctx.font = '10px "IBM Plex Mono",monospace'; if (f.r * P.k > 12) ctx.fillText(`MINAS ${Math.round(f.density * 100)} %`, x - 28, y - f.r * P.k - 4);
  }
  if (view.kmW > 2000) for (const c of CHAINS) { line(ctx, P, c.pts, c.n === '1ª' ? COLORS.amber : c.n === '2ª' ? '#c99bff' : '#8fb4ff', [5, 4], 1.4); const [x, y] = P.xy(...c.pts[1]); ctx.fillStyle = COLORS.amber; ctx.font = '600 11px "IBM Plex Mono",monospace'; ctx.fillText(c.n, x + 5, y); }

  ctx.font = '10px "IBM Plex Mono",monospace';
  /** @type {[string,number,number][]} */ const places = [];
  for (const [name, lon, lat] of PLACES) {
    if (view.kmW > 2500 && !['Guam', 'Okinawa', 'Manila', 'Tokio', 'Palaos', 'Iwo Jima', 'Wake', 'Shanghái'].includes(String(name))) continue;
    const [x, y] = P.xy(lon, lat); ctx.fillStyle = COLORS.mute; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); if (view.kmW > 3000) ctx.fillText(String(name), x + 5, y + 3); else places.push([String(name), x, y]);
  }
  const mine = w.player === 'cn' ? COLORS.cn : COLORS.tw, enemy = w.player === 'cn' ? COLORS.tw : COLORS.cn;
  beaches(ctx, P, w);
  // bases propias y enemigas conocidas
  for (const bs of w.bases) {
    if (bs.ship) continue;
    const [x, y] = P.xy(bs.lon, bs.lat); ctx.strokeStyle = bs.side === 'tw' ? COLORS.tw : COLORS.cn; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x - 5, y + 4); ctx.lineTo(x, y - 5); ctx.lineTo(x + 5, y + 4); ctx.closePath(); ctx.stroke();
    if (ui.sel?.type === 'base' && ui.sel.id === bs.id) { ctx.strokeStyle = COLORS.amber; ctx.strokeRect(x - 9, y - 9, 18, 18); }
  }
  for (const u of w.units) {
    const big = ui.sel?.type === 'unit' && ui.sel.id === u.id;
    if (u.side !== w.player || !u.radar || !(big || ui.rings)) continue;
    // alcance contra un caza a media altura (ilustrativo)
    const km = radarRange(u, { type: 'j16', alt: 9000, side: 'cn' });
    if (km > 0) ring(ctx, P, u, km, big ? mine : `${mine}2e`, big ? [] : [3, 5]);
  }
  for (const m of view.kmW > 3000 ? [] : w.missions.filter(m => !m.foe)) { ring(ctx, P, m, m.radius, '#f2b84b88', [3, 3]); }

  // informes: marca con su círculo de error
  for (const r of view.kmW > 3000 ? [] : w.reports) {
    if (!r.arrived || r.status !== 'sin confirmar') continue;
    ring(ctx, P, r, r.err, ui.sel?.type === 'report' && ui.sel.id === r.id ? COLORS.amber : '#f2d98a55', [2, 4]);
    const [x, y] = P.xy(r.lon, r.lat); ctx.fillStyle = COLORS.unk; ctx.fillText(`?${r.grade}`, x - 6, y + 3);
  }
  const L = labeler(ctx); /** @type {[number,string,number,number,string][]} */ const names = [];
  const labels = view.kmW < 1600;
  if (view.kmW > 3000) {
    const dot = (p, c) => { const [x, y] = P.xy(p.lon, p.lat); ctx.fillStyle = c; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); };
    for (const t of w.tracks[w.player].values()) dot(t, t.side && t.side !== 'nt' ? enemy : COLORS.unk);
    for (const u of w.units) if (u.side === w.player) dot(u, mine);
    scaleBar(ctx, P, height);
    return P;
  }
  for (const [name, x, y] of places) names.push([5, name, x - 5, y + 2, COLORS.mute]);
  for (const b of w.landing?.beaches || []) if (CELL_KM * P.k > 5) { const [x, y] = P.xy(b.lon, b.lat); names.push([1, b.name, x, y, COLORS.amber]); }
  for (const m of w.missions.filter(m => !m.foe)) { const [x, y] = P.xy(m.lon, m.lat); names.push([4, m.name, x - 10, y, COLORS.amber]); }
  for (const k of w.known || []) {
    const [x, y] = P.xy(k.lon, k.lat), sel = ui.sel?.type === 'site' && ui.sel.id === k.id;
    symbol(ctx, x, y, 'tw', 'site', null, sel); L.block(x, y, 6);
    if (labels) names.push([sel ? 0 : 3, k.name, x, y, COLORS.tw]);
  }
  for (const [id, tr] of w.tracks[w.player]) {
    const [x, y] = P.xy(tr.lon, tr.lat), old = w.t - tr.seen > 60;
    ctx.globalAlpha = old ? 0.45 : 1;
    symbol(ctx, x, y, tr.side, tr.kind, tr.hdg, ui.sel?.type === 'track' && ui.sel.id === id);
    if (labels) names.push([ui.sel?.type === 'track' && ui.sel.id === id ? 0 : tr.kind === 'sub' ? 1 : 3, tr.code, x, y, tr.side === 'cn' ? COLORS.cn : tr.side === 'tw' ? COLORS.tw : COLORS.unk]);
    L.block(x, y, 6);
    if (tr.how === 'escucha') ring(ctx, P, tr, tr.err, '#ff7a5944', [2, 3]);
    ctx.globalAlpha = 1;
  }
  const cuts = cutters(w, w.player === 'tw' ? 'cn' : 'tw');
  for (const u of w.units) {
    if (u.side !== w.player) continue;
    const [x, y] = P.xy(u.lon, u.lat), sel = (ui.sel?.type === 'unit' && ui.sel.id === u.id) || !!ui.group?.includes(u.id);
    symbol(ctx, x, y, u.side, platform(u).kind, u.hdg, sel);
    if (labels && (sel || platform(u).kind === 'sea' || view.kmW < 700)) names.push([sel ? 0 : 2, u.name.split(' (')[0], x, y, mine]);
    L.block(x, y, 6);
    // interferencia: arco violeta para el que la emite, punto violeta para el radar que la sufre
    if (w.war && (isJamming(u) || isCutting(u))) { ctx.strokeStyle = COLORS.jam; ctx.lineWidth = 1.4; for (const r of [11, 15]) { ctx.beginPath(); ctx.arc(x, y, r, -0.6, 0.6); ctx.stroke(); } }
    else if (w.war && u.radar && (jamState(w, u)?.left ?? 1) < 0.6 || cutBy(cuts, u)) { ctx.fillStyle = COLORS.jam; ctx.fillRect(x + 6, y + 4, 5, 5); }
    if (sel && u.order) {
      const o = u.order, to = o.kind === 'seguir' ? w.tracks[w.player].get(o.target) : o;
      if (to) line(ctx, P, [[u.lon, u.lat], [to.lon, to.lat]], mine, [4, 4]);
    }
  }
  // primero lo elegido, después submarinos, propias y el resto
  names.sort((a, b) => a[0] - b[0]);
  for (const [rank, text, x, y, color] of names) L.put(text, x, y, color, rank === 0);
  // misiles en vuelo: los propios y los que algún radar propio ya vio
  for (const s of w.salvos) {
    if (s.side !== w.player && !s.seen) continue;
    const c = s.side === 'tw' ? COLORS.tw : COLORS.cn, [x, y] = P.xy(s.lon, s.lat);
    const back = destination(s, (s.hdg || 0) + 180, Math.min(distKm(s, s.origin), view.kmW / 18));
    line(ctx, P, [[back.lon, back.lat], [s.lon, s.lat]], `${c}99`, WEAPONS[s.weapon].cls === 'sam' ? [2, 2] : []);
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
    if (labels && WEAPONS[s.weapon].cls !== 'aam' && WEAPONS[s.weapon].cls !== 'sam') ctx.fillText(`${s.n}`, x + 4, y - 3);
  }
  for (const b of w.bases) if ((b.ship ? b.side === w.player : b.side === 'tw' || w.player === 'cn') && b.closedUntil > w.t) { const [x, y] = P.xy(b.lon, b.lat); ctx.strokeStyle = COLORS.cn; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke(); }
  // recuadro de selección y orden que se está arrastrando
  if (ui.box) { const [x0, y0, x1, y1] = ui.box; ctx.fillStyle = '#f2b84b22'; ctx.strokeStyle = COLORS.amber; ctx.lineWidth = 1; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); }
  if (ui.aim) for (const u of w.units) if (ui.aim.ids.includes(u.id)) { const [x, y] = P.xy(u.lon, u.lat); ctx.strokeStyle = COLORS.amber; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ui.aim.x, ui.aim.y); ctx.stroke(); ctx.setLineDash([]); }
  scaleBar(ctx, P, height);
  return P;
}

function scaleBar(ctx, P, height) {
  const km = [10, 25, 50, 100, 200, 500, 1000, 2000].find(v => v * P.k > 60) || 2000;
  ctx.strokeStyle = COLORS.mute; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(10, height - 12); ctx.lineTo(10 + km * P.k, height - 12); ctx.stroke();
  ctx.fillStyle = COLORS.mute; ctx.fillText(`${km} km`, 10, height - 17);
}
