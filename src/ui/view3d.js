// @ts-check
// Botón "3D": cambia el mapa por la vista en perspectiva (render/view3d.js) y maneja la cámara.
import { S } from '../sim/state.js';
import { MAP } from '../physics/terrain.js';
import { C3, init3d, draw3d, home3d, picks } from '../render/view3d.js';
import { clamp } from '../util/math.js';
import { $ } from './dom.js';
import { toast } from './modes.js';
import { renderSel } from './panels/selection.js';

let ready = false;
export let on3d = false;

/** Dibuja la vista 3D si está abierta (lo llama el bucle). */
export function tick3d() { if (on3d) draw3d(); }

function set3d(v) {
  if (v && !ready) {
    ready = init3d(/** @type {HTMLCanvasElement} */ ($('#gl3d')), /** @type {HTMLCanvasElement} */ ($('#ov3d')));
    if (!ready) { toast('Este navegador no permite la vista 3D (WebGL).'); return; }
    home3d();
  }
  on3d = v;
  $('#wrap3d').hidden = !v;
  $('#view3d').setAttribute('aria-pressed', String(v));
  if (v) { if (S.mode !== 'select') /** @type {HTMLElement | null} */ ($('#mbX'))?.click(); draw3d(); }
}

export function init3dUI() {
  $('#view3d').onclick = () => set3d(!on3d);
  $('#zx3d').oninput = e => { C3.zx = +/** @type {HTMLInputElement} */ (e.target).value; $('#zx3dVal').textContent = '×' + C3.zx; };
  $('#home3d').onclick = home3d;
  const cv = /** @type {HTMLCanvasElement} */ ($('#ov3d')), pts = new Map();
  let start = null, moved = false, pinch = 0;
  const zoom = f => { C3.dist = clamp(C3.dist * f, 6, 1500); };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); start = [e.clientX, e.clientY]; moved = false; pinch = 0; });
  cv.addEventListener('pointermove', e => {
    const prev = pts.get(e.pointerId); if (!prev) return;
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) moved = true;
    const pan = (mx, my) => { const k = C3.dist / Math.max(200, cv.clientHeight) * 0.75, c = Math.cos(C3.yaw), s = Math.sin(C3.yaw); C3.x = clamp(C3.x - (mx * c - my * s) * k, 0, MAP.wKm); C3.y = clamp(C3.y - (mx * s + my * c) * k, 0, MAP.hKm); };
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(pinch / d);
      pinch = d; pan(dx / 2, dy / 2); moved = true;
    } else if (e.buttons === 2 || e.shiftKey) pan(dx, dy);
    else { C3.yaw -= dx * 0.006; C3.pitch = clamp(C3.pitch + dy * 0.005, 0.12, 1.5); }
  });
  const end = e => {
    if (!pts.delete(e.pointerId)) return;
    if (!moved && e.type === 'pointerup') {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = picks.map(p => ({ p, d: Math.hypot(p.sx - x, p.sy - y) })).filter(h => h.d < 14).sort((a, b) => a.d - b.d)[0];
      if (hit) { S.sel = { kind: hit.p.kind, id: hit.p.id }; renderSel(); }
    }
    pinch = 0;
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
}
