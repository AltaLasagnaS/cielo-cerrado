// Genera src/data/theater/coast.js: costas del Pacífico occidental para el modo campaña.
//   node scripts/gen-coast.mjs
// Fuente: Natural Earth (dominio público) a través del paquete world-atlas (devDependency).
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';

const rings = (file) => {
  const w = JSON.parse(readFileSync(new URL(`../node_modules/world-atlas/${file}`, import.meta.url), 'utf8'));
  return feature(w, w.objects.land).features.flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]));
};
/** Recorta un anillo a la caja (Sutherland–Hodgman). */
function clip(ring, [w, s, e, n]) {
  let out = ring;
  for (const [axis, lim, keepGreater] of [[0, w, true], [0, e, false], [1, s, true], [1, n, false]]) {
    const inp = out; out = [];
    const inside = p => keepGreater ? p[axis] >= lim : p[axis] <= lim;
    for (let i = 0; i < inp.length; i++) {
      const a = inp[(i + inp.length - 1) % inp.length], b = inp[i];
      const cut = () => { const t = (lim - a[axis]) / (b[axis] - a[axis]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
      if (inside(b)) { if (!inside(a)) out.push(cut()); out.push(b); } else if (inside(a)) out.push(cut());
    }
    if (!out.length) break;
  }
  return out;
}
// enteros de 0,005° (~500 m), en diferencias: compacto y suficiente
const pack = (ring) => {
  const out = []; let px = 0, py = 0;
  for (const [lon, lat] of ring) {
    const x = Math.round(lon * 200), y = Math.round(lat * 200);
    if (out.length && x === px && y === py) continue;
    out.push(x - px, y - py); px = x; py = y;
  }
  return out.length >= 6 ? out : null;
};
const layer = (file, box) => rings(file).map(r => clip(r, box)).map(r => r.length ? pack(r) : null).filter(Boolean);
const wide = layer('land-50m.json', [75, -35, 180, 72]);
const near = layer('land-10m.json', [116, 20, 126, 28.5]);
writeFileSync(new URL('../src/data/theater/coast.js', import.meta.url),
  `// @ts-check\n// GENERADO por scripts/gen-coast.mjs — no editar. Natural Earth (dominio público).\n// Cada anillo: diferencias [dx, dy, …] en unidades de 0,005°.\nexport const COAST_WIDE = ${JSON.stringify(wide)};\nexport const COAST_NEAR = ${JSON.stringify(near)};\nexport const NEAR_BOX = [116, 20, 126, 28.5];\n`);
console.log('anillos', wide.length, near.length);
