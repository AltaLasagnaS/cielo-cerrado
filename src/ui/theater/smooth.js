// @ts-check
// El motor avanza de a 10 s (sim/theater/engine.js#STEP). Para que la carta y el 3D no salten, se dibuja entre
// la posición del paso anterior y la actual. Solo cambia lo que se ve: el estado queda como estaba.
/** @type {{ w: any, at: Map<string, {lon:number, lat:number, hdg:number}> }} */
const prev = { w: null, at: new Map() };

const moving = w => [
  ...w.units.map(u => ['u' + u.id, u]), ...[...w.tracks[w.player]].map(([id, t]) => ['t' + id, t]), ...w.salvos.map(s => ['s' + s.id, s]),
];

/** Guarda dónde está todo, justo antes de dar un paso. */
export function snapshot(w) { prev.w = w; prev.at = new Map(moving(w).map(([k, o]) => [k, { lon: o.lon, lat: o.lat, hdg: o.hdg }])); }

/** Corre fn con las posiciones intermedias: f = 0 es el paso anterior y f = 1 el actual. */
export function between(w, f, fn) {
  if (prev.w !== w || f >= 1) return fn();
  const real = [];
  for (const [k, o] of moving(w)) {
    const p = prev.at.get(k); if (!p) continue;
    real.push([o, o.lon, o.lat, o.hdg]);
    o.lon = p.lon + (o.lon - p.lon) * f; o.lat = p.lat + (o.lat - p.lat) * f;
    if (Number.isFinite(o.hdg) && Number.isFinite(p.hdg)) o.hdg = p.hdg + (((o.hdg - p.hdg + 540) % 360) - 180) * f;
  }
  try { return fn(); } finally { for (const [o, lon, lat, hdg] of real) { o.lon = lon; o.lat = lat; o.hdg = hdg; } }
}
