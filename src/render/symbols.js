// @ts-check
// Simbología táctica del mapa (inspirada en APP-6 y en las consolas navales): marco por afiliación y
// glifo por función. Aliados: rectángulo; armas atacantes: rombo; pista sin identificar: trébol ámbar.

/** Colores de marco y relleno por bando de la unidad. */
export const SIDE_STYLE = { UA: ['#4db2ff', '#0d2c47'], RU: ['#ff9a4d', '#40230d'] };

/** Unidad de defensa centrada en (x, y). kind: data/defenses.js; dead: destruida. */
export function unitSymbol(ctx, x, y, kind, side, sel, dead) {
  const [line, fill] = dead ? ['#5d6b7a', '#1a222c'] : SIDE_STYLE[side] || SIDE_STYLE.UA;
  ctx.save(); ctx.translate(x, y);
  if (sel) { ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 1.5; ctx.strokeRect(-13, -11, 26, 22); }
  ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (kind === 'aew') { ctx.arc(0, 3, 10, Math.PI, 0); ctx.closePath(); }   // medio aéreo: cúpula
  else ctx.rect(-9, -7, 18, 14);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = line; ctx.lineWidth = 1.3; ctx.beginPath();
  if (kind === 'sensor' || kind === 'aew') { ctx.arc(0, 3, 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(4, -3); ctx.stroke(); }   // radar
  else if (kind === 'acoustic') { for (const r of [2, 4.5]) { ctx.beginPath(); ctx.arc(-3, 0, r, -0.9, 0.9); ctx.stroke(); } }
  else if (kind === 'gun') { ctx.moveTo(-5, 3); ctx.lineTo(5, -3); ctx.stroke(); ctx.beginPath(); ctx.arc(-4, 3, 2, 0, 7); ctx.fill(); }   // cañón
  else if (kind === 'manpads') { ctx.moveTo(0, -4); ctx.lineTo(0, 4); ctx.moveTo(-4, 4); ctx.lineTo(0, -4); ctx.lineTo(4, 4); ctx.stroke(); }
  else { ctx.arc(0, 4, 7, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 1, 1.6, 0, 7); ctx.fill(); }   // misil antiaéreo: cúpula
  if (dead) { ctx.strokeStyle = '#ff4a3d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, -7); ctx.lineTo(9, 7); ctx.moveTo(9, -7); ctx.lineTo(-9, 7); ctx.stroke(); }
  ctx.restore();
}

/** Arma atacante o pista: rombo (identificada como arma) o trébol ámbar (sin identificar), con vector de rumbo. */
export function airSymbol(ctx, x, y, { heading = 0, lead = 0, unknown = false, lost = false, decoy = false, cls = '' }) {
  const col = unknown ? '#ffd84d' : '#ff4a3d', fill = unknown ? '#463905' : '#4a100c';
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = col; ctx.lineWidth = 1.3; if (lost) { ctx.globalAlpha = 0.6; ctx.setLineDash([2, 2]); }
  if (lead > 0 && !lost) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(heading) * lead, Math.sin(heading) * lead); ctx.stroke(); }   // vector: 30 s de vuelo
  ctx.fillStyle = lost || decoy ? 'rgba(0,0,0,0)' : fill;
  ctx.beginPath();
  if (unknown) { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.arc(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 3.2, a - Math.PI / 2, a + Math.PI / 2); } }
  else { ctx.moveTo(0, -6); ctx.lineTo(6, 0); ctx.lineTo(0, 6); ctx.lineTo(-6, 0); }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
  if (!unknown && (cls === 'balistico' || cls === 'hiper')) { ctx.fillStyle = col; ctx.fillRect(-1.5, -1.5, 3, 3); }
  ctx.restore();
}
