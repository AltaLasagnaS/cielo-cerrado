// @ts-check
// ---------------- VISTA 3D ----------------
// Vista en perspectiva del mismo cuadro que el mapa (sim/replay.js#viewState), sin librerías: el relieve y
// las líneas (estelas, alturas, alcances, interceptores) van en WebGL; los símbolos y nombres se dibujan
// encima en un lienzo 2D con la misma simbología del mapa. Muestra lo que sabe el bando que mira, igual
// que el mapa. La altura se exagera (se ajusta) para que se pueda leer: es solo dibujo.
import { D, sideOf } from '../data/index.js';
import { MAP, surf, elev } from '../physics/terrain.js';
import { S } from '../sim/state.js';
import { hooks } from '../sim/hooks.js';
import { viewState } from '../sim/replay.js';
import { contactOf, asAttackerSees, jammerVisible } from '../sim/contacts.js';
import { profileOf, distAt } from '../physics/interceptor.js';
import { posAt } from '../physics/kinematics.js';
import { clamp } from '../util/math.js';
import { unitSymbol, airSymbol } from './symbols.js';

/** Cámara: punto mirado (km), giro y elevación (rad), distancia (km) y exageración vertical. */
export const C3 = { x: 0, y: 0, yaw: 0, pitch: 0.72, dist: 150, zx: 6 };

const VS = `attribute vec3 p;attribute vec4 c;uniform mat4 m;uniform float z;varying vec4 v;
void main(){v=c;gl_Position=m*vec4(p.x,p.y,p.z*z,1.0);}`;
const FS = `precision mediump float;varying vec4 v;void main(){gl_FragColor=v;}`;

let gl = /** @type {WebGLRenderingContext | null} */ (null), prog = null, loc = /** @type {any} */ ({});
let glCv = /** @type {HTMLCanvasElement} */ (/** @type {unknown} */ (null)), ov = /** @type {HTMLCanvasElement} */ (/** @type {unknown} */ (null));
let mesh = /** @type {any} */ (null), meshKey = '', lineBuf = /** @type {WebGLBuffer | null} */ (null);
/** Símbolos proyectados en el último cuadro, para elegir con el puntero: { sx, sy, kind, id }. */
export let picks = /** @type {{ sx: number, sy: number, kind: string, id: any }[]} */ ([]);

/** Prepara los lienzos. → false si el navegador no tiene WebGL. */
export function init3d(glCanvas, overlay) {
  glCv = glCanvas; ov = overlay;
  gl = /** @type {WebGLRenderingContext | null} */ (glCv.getContext('webgl', { antialias: true }));
  if (!gl) return false;
  const g0 = gl, sh = (type, src) => { const s = /** @type {WebGLShader} */ (g0.createShader(type)); g0.shaderSource(s, src); g0.compileShader(s); if (!g0.getShaderParameter(s, g0.COMPILE_STATUS)) throw Error(String(g0.getShaderInfoLog(s))); return s; };
  prog = /** @type {WebGLProgram} */ (gl.createProgram());
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  loc = { p: gl.getAttribLocation(prog, 'p'), c: gl.getAttribLocation(prog, 'c'), m: gl.getUniformLocation(prog, 'm'), z: gl.getUniformLocation(prog, 'z') };
  lineBuf = gl.createBuffer(); mesh = null; meshKey = '';
  return true;
}

/** Encuadra el mapa entero. */
export function home3d() { if (!MAP) return; C3.x = MAP.wKm / 2; C3.y = MAP.hKm / 2; C3.yaw = 0; C3.pitch = 0.72; C3.dist = Math.max(MAP.wKm, MAP.hKm) * 1.2; }

// Relieve: grilla de hasta ~220 puntos por lado, color por altura con sombreado; el mar, plano.
function buildMesh() {
  const step = Math.max(1, Math.ceil(Math.max(MAP.W, MAP.H) / 220));
  const nx = Math.floor((MAP.W - 1) / step) + 1, ny = Math.floor((MAP.H - 1) / step) + 1, c = MAP.cellKm;
  const top = Math.max(200, MAP.max), verts = new Float32Array(nx * ny * 7), data = MAP.data;
  const at = (i, j) => data[Math.min(MAP.H - 1, i * step) * MAP.W + Math.min(MAP.W - 1, j * step)];
  for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) {
    const e = at(i, j), o = (i * nx + j) * 7;
    verts[o] = Math.min(MAP.W - 1, j * step + 0.5) * c; verts[o + 1] = Math.min(MAP.H - 1, i * step + 0.5) * c; verts[o + 2] = Math.max(0, e) / 1000;
    let r, g, b;
    if (e <= 0) { r = 0.03; g = 0.11; b = 0.19; } else {
      const t = Math.pow(clamp(e / top, 0, 1), 0.7);
      r = 0.13 + 0.42 * t; g = 0.2 + 0.3 * t; b = 0.16 + 0.34 * t;
      const gx = (at(i, Math.min(nx - 1, j + 1)) - at(i, Math.max(0, j - 1))) / (2000 * c * step), gy = (at(Math.min(ny - 1, i + 1), j) - at(Math.max(0, i - 1), j)) / (2000 * c * step);
      const light = clamp(0.85 + (gx + gy) * 2.2, 0.45, 1.35);
      r *= light; g *= light; b *= light;
    }
    verts[o + 3] = r; verts[o + 4] = g; verts[o + 5] = b; verts[o + 6] = 1;
  }
  const idx = new Uint16Array((nx - 1) * (ny - 1) * 6);
  let k = 0;
  for (let i = 0; i < ny - 1; i++) for (let j = 0; j < nx - 1; j++) { const a = i * nx + j; idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + nx; idx[k++] = a + 1; idx[k++] = a + nx + 1; idx[k++] = a + nx; }
  const g = /** @type {WebGLRenderingContext} */ (gl), vb = g.createBuffer(), ib = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, verts, g.STATIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
  return { vb, ib, n: idx.length };
}

/** Matriz cámara (perspectiva × vista). Mundo: x este, y sur (km), z arriba. */
function camera(aspect) {
  const { x, y, yaw, pitch, dist } = C3;
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  // ejes de la cámara: derecha, arriba y hacia atrás
  const rt = [cy, sy, 0], back = [-sy * cp, cy * cp, sp], up = [sy * sp, -cy * sp, cp];
  const eye = [x + back[0] * dist, y + back[1] * dist, back[2] * dist];
  const dot = a => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  const view = [rt[0], up[0], back[0], 0, rt[1], up[1], back[1], 0, rt[2], up[2], back[2], 0, -dot(rt), -dot(up), -dot(back), 1];
  const f = 1 / Math.tan(0.36), near = Math.max(0.5, dist / 200), far = dist * 6;
  const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
  const m = new Float32Array(16);
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) for (let k = 0; k < 4; k++) m[col * 4 + row] += proj[k * 4 + row] * view[col * 4 + k];
  return m;
}

/** Proyecta un punto (km, km, km) a píxeles CSS, o null si queda detrás. */
function project(m, x, y, z, w, h) {
  const zz = z * C3.zx, W = m[3] * x + m[7] * y + m[11] * zz + m[15];
  if (W <= 0) return null;
  return [((m[0] * x + m[4] * y + m[8] * zz + m[12]) / W + 1) * w / 2, (1 - (m[1] * x + m[5] * y + m[9] * zz + m[13]) / W) * h / 2];
}

/** Dibuja un cuadro. */
export function draw3d() {
  if (!gl || !MAP) return;
  const g = gl, rect = glCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, w = rect.width, h = rect.height;
  if (!w || !h) return;
  for (const c of [glCv, ov]) if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const key = MAP.key + '|' + MAP.name + '|' + MAP.W + 'x' + MAP.H + '|' + MAP.max;
  if (key !== meshKey) { if (mesh) { g.deleteBuffer(mesh.vb); g.deleteBuffer(mesh.ib); } mesh = buildMesh(); meshKey = key; home3d(); }
  const m = camera(w / h);

  const Q = viewState(), R = Q.replay, t = Q.t;
  const av = Q.started && !R && hooks.attackerView(), dv = !R && hooks.defenderView();
  const view = R ? 'all' : dv ? 'def' : av ? 'atk' : 'all';
  const lines = /** @type {number[]} */ ([]);
  const seg = (a, b, col) => lines.push(a[0], a[1], a[2], ...col, b[0], b[1], b[2], ...col);
  const ground = (x, y) => Math.max(0, surf(x, y)) / 1000;
  const stem = (x, y, z, col) => seg([x, y, ground(x, y)], [x, y, z], col);
  const marks = /** @type {any[]} */ ([]);   // símbolos a dibujar encima

  // unidades y alcances
  const units = Q.units.map(u => av ? asAttackerSees(u, t) : u).filter(u => !!u);
  for (const u of units) {
    const d = D(u), dead = Q.started && !u.alive && !av;
    const z = d.kind === 'aew' ? (u.alt ?? 0) / 1000 : ground(u.x, u.y);
    if (d.kind === 'aew') stem(u.x, u.y, z, [0.3, 0.7, 1, 0.5]);
    const sel = S.sel?.kind === 'def' && S.sel.id === u.id;
    marks.push({ x: u.x, y: u.y, z, kind: 'def', id: u.id, unit: u, dead, sel, label: (u.name || d.short) + (Q.started && d.sam && u.alive && !av ? ' ' + u.magLeft : '') });
    if (!d.sam || dead || !(sel || (S.rings && d.sam.maxR >= 25))) continue;
    const col = sel ? [1, 0.69, 0.13, 0.9] : sideOf(u) === 'RU' ? [1, 0.6, 0.3, 0.35] : [0.3, 0.7, 1, 0.3];
    const ring = (R_, up) => { let prev = null; for (let k = 0; k <= 72; k++) { const a = k / 72 * Math.PI * 2, x = u.x + Math.cos(a) * R_, y = u.y + Math.sin(a) * R_, p = [x, y, up ?? ground(x, y) + 0.02]; if (prev) seg(prev, p, col); prev = p; } };
    ring(d.sam.maxR);
    if (sel) { // cúpula de la envolvente: hasta el techo del misil
      const top = (d.sam.altMax || 10000) / 1000;
      const soft = [col[0], col[1], col[2], 0.35];
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; let prev = null; for (let i = 0; i <= 12; i++) { const e = i / 12 * Math.PI / 2, rr = d.sam.maxR * Math.cos(e), p = [u.x + Math.cos(a) * rr, u.y + Math.sin(a) * rr, ground(u.x, u.y) + top * Math.sin(e)]; if (prev) seg(prev, p, soft); prev = p; } }
      ring(d.sam.maxR * Math.cos(Math.PI / 4), ground(u.x, u.y) + top * Math.sin(Math.PI / 4));
    }
  }
  // objetivos
  for (const o of Q.objs) marks.push({ x: o.x, y: o.y, z: ground(o.x, o.y), kind: 'obj', id: o.id, obj: o, label: o.short || o.name });
  // jammers
  for (const j of Q.jams.filter(j => jammerVisible(j, view, Q.units, S.started))) {
    const z = j.alt ? j.alt / 1000 : ground(j.x, j.y);
    if (j.alt) stem(j.x, j.y, z, [0.72, 0.55, 1, 0.5]);
    marks.push({ x: j.x, y: j.y, z, kind: 'jam', id: j.id, label: 'Jammer' });
  }
  // armas: la verdad (o sus propias armas), o solo los contactos en la vista del defensor
  if (dv) {
    for (const th of Q.threats) {
      const c = contactOf(th, t); if (!c) continue;
      const z = c.z / 1000; stem(c.x, c.y, z, [1, 0.85, 0.3, c.lost ? 0.15 : 0.4]);
      marks.push({ x: c.x, y: c.y, z, kind: 'thr', id: th.id, air: { unknown: !th.clsAs, decoy: th.clsAs === 'señuelo', lost: c.lost, cls: th.cls }, label: '#' + th.id });
    }
  } else for (const th of Q.threats) {
    if (!th.alive || !th.p) continue;
    const z = th.p.z / 1000; stem(th.p.x, th.p.y, z, [1, 0.29, 0.24, 0.35]);
    let prev = null; for (const p of th.trail || []) { const q = [p[0], p[1], trailZ(th, p[2])]; if (prev) seg(prev, q, [1, 0.29, 0.24, 0.45]); prev = q; }
    if (prev) seg(prev, [th.p.x, th.p.y, z], [1, 0.29, 0.24, 0.7]);
    marks.push({ x: th.p.x, y: th.p.y, z, kind: 'thr', id: th.id, air: { cls: th.cls, decoy: th.isDecoy }, label: th.T.short });
  }
  // interceptores (el atacante no los ve): de la batería al punto de encuentro
  if (!av) for (const it of [...Q.ints, ...Q.hoj]) {
    if (it.done || t < it.tL) continue;
    const P = profileOf(D(it.u).sam), fl = Math.max(0.1, it.tH - it.tL);
    const f = clamp(distAt(P, t - it.tL) / Math.max(1, distAt(P, fl)), 0, 1);
    const tx = it.j ? it.j.x : it.px, ty = it.j ? it.j.y : it.py;
    const z0 = ground(it.x0, it.y0), seen = it.th && (dv ? contactOf(it.th, t)?.z : it.th.p?.z), z1 = it.j ? (it.j.alt ?? 0) / 1000 : seen != null ? seen / 1000 : z0 + 1;
    const p = [it.x0 + (tx - it.x0) * f, it.y0 + (ty - it.y0) * f, z0 + (z1 - z0) * f];
    seg([it.x0, it.y0, z0], p, [0.45, 0.86, 1, 0.9]);
    marks.push({ x: p[0], y: p[1], z: p[2], kind: 'int' });
  }
  // borde del mapa
  const cs = [[0, 0], [MAP.wKm, 0], [MAP.wKm, MAP.hKm], [0, MAP.hKm], [0, 0]];
  for (let i = 1; i < cs.length; i++) seg([...cs[i - 1], 0], [...cs[i], 0], [0.22, 0.78, 0.91, 0.5]);

  // --- WebGL
  g.viewport(0, 0, glCv.width, glCv.height);
  g.clearColor(0.012, 0.028, 0.047, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
  g.useProgram(prog); g.uniformMatrix4fv(loc.m, false, m); g.uniform1f(loc.z, C3.zx);
  g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
  const attribs = () => { g.enableVertexAttribArray(loc.p); g.enableVertexAttribArray(loc.c); g.vertexAttribPointer(loc.p, 3, g.FLOAT, false, 28, 0); g.vertexAttribPointer(loc.c, 4, g.FLOAT, false, 28, 12); };
  g.bindBuffer(g.ARRAY_BUFFER, mesh.vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, mesh.ib); attribs();
  g.drawElements(g.TRIANGLES, mesh.n, g.UNSIGNED_SHORT, 0);
  g.bindBuffer(g.ARRAY_BUFFER, lineBuf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(lines), g.DYNAMIC_DRAW); attribs();
  g.drawArrays(g.LINES, 0, lines.length / 7);

  // --- símbolos y nombres
  const x2 = /** @type {CanvasRenderingContext2D} */ (ov.getContext('2d'));
  x2.setTransform(dpr, 0, 0, dpr, 0, 0); x2.clearRect(0, 0, w, h);
  picks = [];
  const placed = /** @type {number[][]} */ ([]), named = [];
  x2.font = '500 10.5px "IBM Plex Mono", monospace';
  for (const k of marks) {
    const s = project(m, k.x, k.y, k.z, w, h); if (!s) continue;
    const [sx, sy] = s;
    if (k.kind === 'def') unitSymbol(x2, sx, sy, D(k.unit).kind, sideOf(k.unit), k.sel, k.dead);
    else if (k.kind === 'thr') airSymbol(x2, sx, sy, k.air);
    else if (k.kind === 'int') { x2.fillStyle = '#bff0ff'; x2.beginPath(); x2.arc(sx, sy, 2.2, 0, 7); x2.fill(); continue; }
    else if (k.kind === 'jam') { x2.fillStyle = '#b98cff'; x2.fillRect(sx - 5, sy - 5, 10, 10); }
    else { x2.strokeStyle = '#f2d48a'; x2.lineWidth = 1.5; x2.strokeRect(sx - 6, sy - 6, 12, 12); }
    picks.push({ sx, sy, kind: k.kind, id: k.id });
    placed.push([sx - 9, sy - 8, 18, 16]); named.push([sx, sy, k]);
  }
  for (const [sx, sy, k] of named) {
    if (k.kind === 'thr' && named.length > 40) continue;   // con muchas armas, el nombre sale al seleccionar
    const tw = x2.measureText(k.label).width + 6, spot = [[sx + 12, sy - 6], [sx - 12 - tw, sy - 6], [sx - tw / 2, sy - 22], [sx - tw / 2, sy + 10]].find(([x, y]) => !placed.some(r => x < r[0] + r[2] && x + tw > r[0] && y < r[1] + r[3] && y + 13 > r[1]));
    if (!spot) continue;
    placed.push([spot[0], spot[1], tw, 13]);
    x2.fillStyle = 'rgba(3,8,14,.75)'; x2.fillRect(spot[0], spot[1], tw, 13);
    x2.fillStyle = k.kind === 'obj' ? '#f2e6c9' : k.kind === 'thr' ? '#ffb3aa' : '#cfe0ee'; x2.fillText(k.label, spot[0] + 3, spot[1] + 10);
  }
  // nombres del mapa
  x2.fillStyle = 'rgba(207,224,238,.75)'; x2.font = '600 11px "IBM Plex Sans", sans-serif';
  for (const p of MAP.places || []) { const s = project(m, p[1], p[2], Math.max(0, elev(p[1], p[2])) / 1000, w, h); if (s) x2.fillText(p[0], s[0] + 4, s[1]); }
}

/** Altura (km) de un punto de la estela: la trayectoria es determinista (physics/kinematics.js#posAt). */
function trailZ(th, t) { const p = posAt(th, t); return p ? p.z / 1000 : (th.p?.z ?? 0) / 1000; }
