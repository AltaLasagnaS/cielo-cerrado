// @ts-check
// Vista en perspectiva del teatro: mar, costa cercana y las unidades propias y pistas alrededor de un
// punto. Cámara que orbita. Canvas 2D: siluetas simples, originales.
import { distKm, bearing } from '../../physics/geo.js';
import { platform } from '../../sim/theater/world.js';
import { COLORS } from './map.js';

// Modelos de alambre/caras en metros: x = adelante, y = derecha, z = arriba.
const box = (x0, x1, y0, y1, z0, z1, c) => [
  { c, p: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
  { c: shade(c, .7), p: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] },
  { c: shade(c, .85), p: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]] },
  { c: shade(c, .6), p: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]] },
  { c: shade(c, .75), p: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]] },
];
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); return `#${[n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * f).toString(16).padStart(2, '0')).join('')}`; }

function hull(len, beam, c) {
  const h = len / 2, w = beam / 2;
  const deck = [[-h, -w, 8], [h * .55, -w, 8], [h, 0, 9], [h * .55, w, 8], [-h, w, 8]];
  const sides = deck.map((a, i) => { const b = deck[(i + 1) % deck.length]; return { c: shade(c, i % 2 ? .62 : .78), p: [a, b, [b[0] * .94, b[1] * .8, 0], [a[0] * .94, a[1] * .8, 0]] }; });
  return [...sides, { c, p: deck }];
}
const GREY = '#98a6a8';
function model(type) {
  const p = type === 'misil' ? { kind: 'misil', role: '' } : platform({ type });
  if (p.kind === 'air') {
    const big = ['alerta temprana', 'patrulla marítima', 'bombardero', 'civil'].includes(p.role) || ['ea37', 'y9lg', 'ec2'].includes(type);
    const s = big ? 2.2 : 1, c = type === 'avion' ? '#d8d8d0' : GREY;
    const faces = [
      { c, p: [[10 * s, 0, 0], [-8 * s, -1.2 * s, 0], [-8 * s, 1.2 * s, 0]] },
      { c: shade(c, .85), p: [[2 * s, 0, 0], [-4 * s, -8 * s, 0], [-6 * s, -8 * s, 0], [-4 * s, 0, 0], [-6 * s, 8 * s, 0], [-4 * s, 8 * s, 0]] },
      { c: shade(c, .7), p: [[-5 * s, 0, 0], [-8 * s, 0, 3.5 * s], [-8.5 * s, 0, 0]] },
    ];
    if (['e2k', 'kj500', 'e2d', 'kj600'].includes(type)) faces.push({ c: '#d0d4cc', p: [[-3 * s, -5, 5 * s], [3, -3, 5 * s], [3, 4, 5 * s], [-3 * s, 5, 5 * s]] });
    return { faces, len: 18 * s };
  }
  if (type === 'misil') return { faces: [{ c: '#e8e4d0', p: [[5, 0, 0], [-4, -0.5, 0], [-4, 0.5, 0]] }, { c: '#c9c5b0', p: [[-2, 0, 0], [-4, -1.6, 0], [-4, 1.6, 0]] }], len: 9 };
  if (p.kind === 'sub') return { faces: [...hull(70, 9, '#3f4a4d').map(f => ({ c: f.c, p: f.p.map(([x, y, z]) => [x, y, z * 0.35]) })), ...box(-6, 6, -2, 2, 2, 11, '#4b585b')], len: 70 };
  if (p.kind === 'site') return { faces: [...box(-20, 20, -20, 20, 0, 14, '#77745c'), ...box(-8, 8, -14, 14, 14, 34, GREY)], len: 40 };
  if (type === 'carguero') return { faces: [...hull(220, 32, '#7d8a8c'), ...box(-60, 60, -12, 12, 8, 20, '#8c5f45'), ...box(-95, -75, -12, 12, 8, 34, '#cfd2c8')], len: 220 };
  if (type === 'milicia') return { faces: [...hull(45, 9, '#6f6a58'), ...box(-14, -2, -3, 3, 8, 16, '#b8b09a')], len: 45 };
  if (p.role === 'portaaviones') {
    // cubierta corrida con la isla a estribor; los chinos llevan rampa solo en el Shandong
    const l = type === 'cvn' ? 333 : 316, b = l * .115;
    return { faces: [...hull(l, l / 8, GREY), ...box(-l * .48, l * .46, -b, b, 8, 21, '#5d686a'), ...(type === 'shandong' ? [{ c: '#6b7779', p: [[l * .46, -b * .6, 21], [l * .5, -b * .4, 30], [l * .5, b * .4, 30], [l * .46, b * .6, 21]] }] : []), ...box(-l * .1, l * .06, -b * .98, -b * .7, 21, 44, GREY), ...box(-l * .03, l * .0, -b * .9, -b * .8, 44, 60, '#566264')], len: l };
  }
  const len = { burke: 155, maya: 170, mogami: 133, kidd: 172, t055: 180, t052d: 157, kang: 125, t054a: 134, tuo: 60, ccg: 100 }[type] || 120, c = type === 'ccg' ? '#cfd6d8' : GREY;
  return { faces: [...hull(len, len / 8.5, c), ...box(-len * .12, len * .12, -len * .045, len * .045, 8, 24, c), ...box(-len * .3, -len * .18, -len * .04, len * .04, 8, 18, c), ...box(-2, 2, -1.5, 1.5, 24, 44, '#566264'), ...box(len * .24, len * .29, -3, 3, 8, 13, '#7b8789')], len };
}

/** cam: { az, el, dist (m) }; focus: {lon, lat, alt}. items: [{type, lon, lat, alt, hdg, side, label}] */
export function drawScene(ctx, W, H, focus, items, cam, coast, night) {
  const az = cam.az * Math.PI / 180, el = cam.el * Math.PI / 180, f = H * 1.25;
  const target = focus.alt || 0;
  const eye = [-Math.sin(az) * Math.cos(el) * cam.dist, -Math.cos(az) * Math.cos(el) * cam.dist, target + Math.sin(el) * cam.dist];
  const fwd = [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), -Math.sin(el)];
  const right = [Math.cos(az), -Math.sin(az), 0];
  const up = [Math.sin(az) * Math.sin(el), Math.cos(az) * Math.sin(el), Math.cos(el)];
  const view = p => { const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]; return [d[0] * right[0] + d[1] * right[1], d[0] * up[0] + d[1] * up[1] + d[2] * up[2], d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]]; };
  const scr = v => [W / 2 + v[0] * f / v[2], H / 2 - v[1] * f / v[2]];
  // cielo y mar
  const horizon = Math.max(-H, Math.min(2 * H, H / 2 - Math.tan(el) * f));
  const sky = ctx.createLinearGradient(0, horizon - H * .8, 0, horizon);
  sky.addColorStop(0, night ? '#070b14' : '#27405a'); sky.addColorStop(1, night ? '#1b2433' : '#a88c74');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, night ? '#101b22' : '#3b4e50'); sea.addColorStop(1, night ? '#05090c' : '#0d1a1d');
  ctx.fillStyle = sea; ctx.fillRect(0, Math.max(0, horizon), W, H);
  // olas fijas en el mundo, para que se note el movimiento
  const step = Math.max(40, 2 ** Math.round(Math.log2(cam.dist / 8)));
  // cada ola tiene un lugar fijo: la escala este-oeste se toma por grado entero de latitud para que no se deslicen
  const wx = focus.lon * 111200 * Math.cos(Math.round(focus.lat) * Math.PI / 180), wy = focus.lat * 111200;
  const ox = wx % step, oy = wy % step, row = Math.floor(wy / step);
  ctx.strokeStyle = night ? '#6d8a9422' : '#b8d0cc2a'; ctx.lineWidth = 1;
  for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) {
    const v = view([i * step - ox + (((row + j) * 7) % 3) * step * .3, j * step - oy, 0]); if (v[2] < 5) continue;
    const [x, y] = scr(v), l = step * .25 * f / v[2]; ctx.beginPath(); ctx.moveTo(x - l / 2, y); ctx.lineTo(x + l / 2, y); ctx.stroke();
  }
  // costa a la vista: se dibuja sobre el horizonte según rumbo y distancia
  ctx.fillStyle = night ? '#0a1210' : '#1d2b27';
  for (const c of coast) {
    const d = distKm(focus, c); if (d > 160) continue;
    const rel = ((bearing(focus, c) - cam.az + 540) % 360) - 180; if (Math.abs(rel) > 70) continue;
    const x = W / 2 + Math.tan(rel * Math.PI / 180) * f, hh = Math.max(2, c.h * f / (d * 1000 + 3000));
    ctx.beginPath(); ctx.moveTo(x - hh * 3, horizon); ctx.lineTo(x, horizon - hh); ctx.lineTo(x + hh * 3, horizon); ctx.fill();
  }
  // unidades
  const cos = Math.cos(focus.lat * Math.PI / 180);
  const drawn = items.map(it => {
    const pos = [(it.lon - focus.lon) * 111200 * cos, (it.lat - focus.lat) * 111200, it.alt || 0];
    return { it, pos, v: view(pos) };
  }).filter(o => o.v[2] > 2 && o.v[2] < 90000).sort((a, b) => b.v[2] - a.v[2]);
  for (const { it, pos, v } of drawn) {
    const m = model(it.type), h = (it.hdg || 0) * Math.PI / 180;
    const px = m.len * f / v[2];
    if (px > 3) {
      const faces = m.faces.map(face => {
        const pts = face.p.map(([x, y, z]) => view([pos[0] + x * Math.sin(h) + y * Math.cos(h), pos[1] + x * Math.cos(h) - y * Math.sin(h), pos[2] + z]));
        return { c: face.c, pts, depth: pts.reduce((s, p) => s + p[2], 0) / pts.length };
      }).sort((a, b) => b.depth - a.depth);
      for (const face of faces) {
        if (face.pts.some(p => p[2] < 2)) continue;
        ctx.beginPath(); face.pts.forEach((p, i) => { const [x, y] = scr(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = face.c; ctx.fill();
      }
      if (it.type === 'misil') {
        const tail = view([pos[0] - Math.sin(h) * 600, pos[1] - Math.cos(h) * 600, pos[2]]);
        if (tail[2] > 2) { ctx.strokeStyle = '#ffd9a0aa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(...scr(tail)); ctx.lineTo(...scr(v)); ctx.stroke(); }
      }
      if (it.type !== 'misil' && platform(it).kind === 'sea' && it.kmh) {
        const L = m.len, tail = [[-L * .5, -4], [-L * 2.5, -L * .25], [-L * 2.5, L * .25], [-L * .5, 4]].map(([x, y]) => view([pos[0] + x * Math.sin(h) + y * Math.cos(h), pos[1] + x * Math.cos(h) - y * Math.sin(h), 0.5]));
        if (tail.every(p => p[2] > 2)) { ctx.fillStyle = '#dceae622'; ctx.beginPath(); tail.forEach((p, i) => { const [x, y] = scr(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.fill(); }
      }
    }
    const [x, y] = scr(v), c = it.side === 'tw' ? COLORS.tw : it.side === 'cn' ? COLORS.cn : COLORS.unk;
    if (it.label) {
      ctx.font = '10px "IBM Plex Mono",monospace'; const wd = ctx.measureText(it.label).width, ty = y - Math.max(16, px * .35);
      ctx.strokeStyle = c; ctx.fillStyle = '#0b1114cc'; ctx.fillRect(x - wd / 2 - 4, ty - 11, wd + 8, 15); ctx.strokeRect(x - wd / 2 - 4, ty - 11, wd + 8, 15);
      ctx.fillStyle = c; ctx.fillText(it.label, x - wd / 2, ty);
      if (px <= 3) { ctx.fillRect(x - 2, y - 2, 4, 4); }
    }
  }
}

/** Alturas aproximadas del relieve visible desde lejos (decorativo). */
export const LANDMARKS = [
  [121.05, 24.4, 3800], [121.0, 23.47, 3900], [121.3, 24.1, 3700], [120.9, 23.0, 3000], [121.55, 24.7, 2000], [121.55, 25.17, 1100], [120.85, 22.4, 1800],
  [119.3, 25.9, 900], [118.9, 25.3, 700], [118.0, 24.6, 800], [117.2, 23.8, 700], [119.9, 26.5, 1000], [123.8, 24.4, 450], [124.2, 24.4, 500],
].map(([lon, lat, h]) => ({ lon, lat, h }));
