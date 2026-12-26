// @ts-check
// Consola del modo campaña (teatro). Se monta encima del simulador sin tocar su estado.
import { newGame, advance, STEP } from '../../sim/theater/engine.js';
import { newCampaign, evaluate, carryOver } from '../../sim/theater/mission.js';
import { MISSIONS, FREE } from '../../data/theater/missions.js';
import { clockText, platform, unitById, baseById, note } from '../../sim/theater/world.js';
import { moveTo, patrol, shadow, escort, strike, goHome, launch, available, addPatrolMission, endMission, fuelState } from '../../sim/theater/orders.js';
import { askForSharing } from '../../sim/theater/intel.js';
import { engage, canHit } from '../../sim/theater/combat.js';
import { WEAPONS, LOADS } from '../../data/theater/weapons.js';
import { LEVELS } from '../../sim/theater/sensors.js';
import { PLATFORMS } from '../../data/theater/platforms.js';
import { SOURCES, SHARING } from '../../data/theater/intel.js';
import { distKm, bearing } from '../../physics/geo.js';
import { drawMap, pickables, projector } from '../../render/theater/map.js';
import { drawScene, LANDMARKS } from '../../render/theater/scene.js';
import { esc } from '../../util/format.js';

const RATES = [['❚❚', 0], ['1×', 1], ['1 min/s', 60], ['5 min/s', 300], ['30 min/s', 1800]];
const START_VIEW = { lon: 120.6, lat: 24.1, kmW: 900 };
const HINTS = { mover: 'Tocá el destino en el mapa.', escoltar: 'Tocá el buque a escoltar.', patrulla: 'Tocá el centro de la patrulla.', seguir: 'Tocá el contacto a seguir.', mision: 'Tocá dónde patrullar: la base releva sola.' };

/** @type {any} */
const T = {
  w: null, rate: 0, autopause: true, tab: 'parte', sel: null, rings: false,
  view: { ...START_VIEW }, cam: { az: 320, el: 9, dist: 500 }, pending: null, open: false, carry: 0, last: 0, frame: 0, html: {},
};
/** @type {HTMLElement} */ let root;
const q = s => /** @type {any} */ (root.querySelector(s));

// la campaña (no la partida a medias) queda guardada en el navegador
const KEY = 'cc.estrecho.v1';
function loadCamp() { try { const c = JSON.parse(window.localStorage.getItem(KEY) || 'null'); return c && c.next >= 1 && Array.isArray(c.done) ? { ...newCampaign(), ...c } : newCampaign(); } catch { return newCampaign(); } }
function saveCamp() { try { window.localStorage.setItem(KEY, JSON.stringify(T.camp)); } catch { /* sin almacenamiento: la campaña dura hasta cerrar */ } }

function start(mode) {
  T.w = newGame(T.seed, mode, MISSIONS[mode] ? T.camp : null);
  Object.assign(T, { sel: null, html: {}, view: { ...START_VIEW }, tab: MISSIONS[mode] ? 'misiones' : 'parte', reported: false });
  setPending(null); setRate(0); q('#thModal').hidden = true;
}

function build() {
  root = document.createElement('div');
  root.id = 'theater'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Campaña Estrecho 2027');
  root.innerHTML = `
  <header class="th-top"><b class="th-title">Estrecho 2027</b><span class="th-sub" id="thAct"></span>
    <span class="th-clock" id="thClock"></span><button class="th-btn" id="thRoe" hidden title="Con armas libres tus unidades disparan solas a lo hostil. La defensa contra misiles actúa siempre."></button><div class="th-rates" id="thRates"></div>
    <label class="th-check"><input type="checkbox" id="thAuto" checked> Pausa con novedades</label>
    <button class="th-btn" id="thHelp">Cómo se juega</button><button class="th-btn" id="thNew">Nueva</button><button class="th-btn" id="thClose">Salir</button></header>
  <section class="th-panel th-3d"><h4>Vista 3D <span id="thFocus"></span></h4><canvas id="thScene" aria-label="Vista en perspectiva: arrastrá para girar, rueda para acercar"></canvas></section>
  <aside class="th-panel th-unit"><h4>Ficha</h4><div class="th-body" id="thUnit"></div></aside>
  <section class="th-panel th-mini"><h4>Teatro <span>1ª · 2ª · 3ª cadena</span></h4><canvas id="thMini" aria-label="Mapa del teatro: tocá para mover la carta"></canvas></section>
  <section class="th-panel th-tac"><h4>Carta táctica <span><button class="th-mini-btn" id="thRings">Radares</button><button class="th-mini-btn" id="thIn" aria-label="Acercar">+</button><button class="th-mini-btn" id="thOut" aria-label="Alejar">−</button></span></h4><canvas id="thMap" aria-label="Carta táctica"></canvas><div class="th-hint" id="thHint" hidden></div></section>
  <aside class="th-panel th-side"><nav class="th-tabs" id="thTabs"></nav><div class="th-body" id="thTab"></div></aside>
  <div class="th-modal" id="thModal" hidden></div>`;
  document.body.appendChild(root);
  q('#thRates').innerHTML = RATES.map(([n, v]) => `<button class="th-btn" data-rate="${v}">${n}</button>`).join('');
  root.addEventListener('click', onClick);
  q('#thAuto').onchange = e => { T.autopause = e.target.checked; };
  bindMap(); bindScene();
  window.addEventListener('keydown', e => {
    if (!T.open) return;
    e.stopPropagation();   // los atajos del simulador de abajo no deben actuar
    if (e.key === 'Escape') { if (!q('#thModal').hidden) q('#thModal').hidden = true; else if (T.pending) setPending(null); else close(); }
    if (e.key === ' ' && !/INPUT|BUTTON/.test(/** @type {any} */ (e.target).tagName)) { e.preventDefault(); setRate(T.rate ? 0 : 60); }
  }, true);
}

function setRate(v) { T.rate = v; T.carry = 0; for (const b of root.querySelectorAll('[data-rate]')) b.classList.toggle('on', Number(/** @type {any} */ (b).dataset.rate) === v); }
function setPending(p) { T.pending = p; const h = q('#thHint'); h.hidden = !p; h.textContent = p ? `${HINTS[p.kind]} (Esc cancela)` : ''; }
function select(sel, center = false) {
  T.sel = sel; T.html = {};
  const p = position(sel);
  if (center && p) { T.view.lon = p.lon; T.view.lat = p.lat; }
}
function position(sel) {
  if (!sel) return null;
  if (sel.type === 'unit') return unitById(T.w, sel.id);
  if (sel.type === 'base') return baseById(T.w, sel.id);
  if (sel.type === 'track') return T.w.tracks.tw.get(sel.id);
  return T.w.reports.find(r => r.id === sel.id);
}

// ---------------- entrada ----------------
function onClick(e) {
  const b = /** @type {any} */ (e.target).closest('button'); if (!b) return;
  const d = b.dataset, w = T.w;
  if (d.rate !== undefined) return setRate(Number(d.rate));
  if (b.id === 'thClose') return close();
  if (b.id === 'thNew') { restart(); return; }
  if (d.mode) return start(d.mode);
  if (b.id === 'thReset') { T.camp = newCampaign(); saveCamp(); return help(); }
  if (b.id === 'thMenu') return restart();
  if (d.auto) { w.auto[d.auto] = !w.auto[d.auto]; T.html = {}; return; }
  if (b.id === 'thRoe') { w.roe.tw = w.roe.tw === 'libres' ? 'restringidas' : 'libres'; note(w, `Armas ${w.roe.tw}.`, 'politica'); return; }
  if (b.id === 'thHelp') return help();
  if (b.id === 'thOk') { q('#thModal').hidden = true; return; }
  if (b.id === 'thIn') { T.view.kmW = Math.max(150, T.view.kmW / 1.5); return; }
  if (b.id === 'thOut') { T.view.kmW = Math.min(9000, T.view.kmW * 1.5); return; }
  if (b.id === 'thRings') { T.rings = !T.rings; b.classList.toggle('on', T.rings); return; }
  if (d.tab) { T.tab = d.tab; T.html = {}; return; }
  if (d.sel) { const [type, id] = d.sel.split(':'); return select({ type, id: type === 'base' ? id : Number(id) }, true); }
  const u = T.sel?.type === 'unit' ? unitById(w, T.sel.id) : null;
  if (['mover', 'patrulla', 'seguir', 'escoltar'].includes(d.cmd)) setPending({ kind: d.cmd, unit: u?.id });
  if (d.cmd === 'volver' && u) goHome(w, u);
  if (d.cmd === 'radar' && u) { u.radar = !u.radar; note(w, `${u.name}: radar ${u.radar ? 'encendido' : 'apagado'}.`); }
  if (d.cmd === 'despegar') { const nu = launch(w, d.base, d.type, Number(d.n), d.role); if (nu) { select({ type: 'unit', id: nu.id }); setPending({ kind: 'patrulla', unit: nu.id }); } }
  if (d.cmd === 'disparar') { const s = unitById(w, Number(d.unit)); if (s) { const err = engage(w, s, Number(d.id), d.weapon, Number(d.n)); if (err) note(w, err, 'alerta'); } }
  if (d.cmd === 'ataque') airStrike(Number(d.id));
  if (d.cmd === 'mision') setPending({ kind: 'mision', base: d.base, type: d.type, n: Number(d.n) });
  if (d.cmd === 'retener' && w.convoy) { w.convoy.hold = !w.convoy.hold; T.html = {}; return; }
  if (d.cmd === 'finmision') endMission(w, Number(d.id));
  if (d.cmd === 'pedir') note(w, `Pedido a EE. UU.: ${askForSharing(w)}`, 'politica');
  if (d.cmd === 'investigar') { const r = w.reports.find(x => x.id === Number(d.id)); if (r) investigate(r); }
  T.html = {};
}

/** Despega un par de cazas con antibuque desde la base más cercana y los manda contra el contacto. */
function airStrike(id) {
  const tr = T.w.tracks.tw.get(id); if (!tr) return;
  const b = T.w.bases.filter(x => x.side === 'tw' && available(T.w, x, 'f16v') >= 2 && x.closedUntil <= T.w.t).sort((a, c) => distKm(a, tr) - distKm(c, tr))[0];
  const u = b && launch(T.w, b.id, 'f16v', 2, 'antibuque');
  if (!u) { note(T.w, 'No hay F-16V ni pista disponibles para el ataque.', 'alerta'); return; }
  strike(u, id); note(T.w, `${u.name} sale a atacar ${tr.code}.`);
}
const ammoText = u => Object.entries(u.ammo).map(([k, v]) => `${WEAPONS[k].name}: ${v}`).join('<br>') || 'sin armas';

/** Manda el caza o buque propio libre más cercano a mirar el punto de un informe. */
function investigate(r) {
  const free = T.w.units.filter(u => u.side === 'tw' && platform(u).kind !== 'site' && u.order?.kind !== 'volver' && !T.w.missions.some(m => m.unit === u.id));
  free.sort((a, b) => distKm(a, r) - distKm(b, r));
  let u = free[0];
  if (!u || distKm(u, r) > 250) {
    const b = T.w.bases.filter(x => x.side === 'tw' && (available(T.w, x, 'f16v') >= 2 || available(T.w, x, 'fck1') >= 2)).sort((a, c) => distKm(a, r) - distKm(c, r))[0];
    const nu = b && launch(T.w, b.id, available(T.w, b, 'f16v') >= 2 ? 'f16v' : 'fck1', 2);
    if (nu) u = nu;
  }
  if (!u) { note(T.w, 'No hay nadie libre para investigar.', 'alerta'); return; }
  patrol(u, r, 15);
  note(T.w, `${u.name} va a comprobar el informe.`);
  select({ type: 'unit', id: u.id });
}

function mapClick(x, y, width, height) {
  const P = projector(T.view, width, height);
  const hit = pickables(T.w, P).map(h => ({ ...h, d: Math.hypot(h.x - x, h.y - y) })).filter(h => h.d < 16).sort((a, b) => a.d - b.d || (a.type === 'unit' ? -1 : 1));
  const p = T.pending;
  if (!p) { if (hit.length) select({ type: hit[0].type, id: hit[0].id }); else select(null); return; }
  const ll = P.ll(x, y);
  if (p.kind === 'mision') addPatrolMission(T.w, { baseId: p.base, type: p.type, n: p.n, ...ll, radius: 40 });
  else {
    const u = unitById(T.w, p.unit);
    if (u && p.kind === 'mover') moveTo(u, ll);
    if (u && p.kind === 'patrulla') patrol(u, ll, platform(u).kind === 'air' ? 30 : 12);
    if (u && p.kind === 'seguir') { const t = hit.find(h => h.type === 'track'); if (!t) return; shadow(u, t.id); }
    if (u && p.kind === 'escoltar') { const t = hit.find(h => h.type === 'unit' && h.id !== u.id); if (!t) return; escort(u, t.id); }
  }
  setPending(null); T.html = {};
}

function bindMap() {
  const c = q('#thMap'), pts = new Map();
  let moved = 0, pinch = 0;
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; pinch = 0; });
  c.addEventListener('pointermove', e => {
    const prev = pts.get(e.pointerId); if (!prev) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) T.view.kmW = Math.max(150, Math.min(9000, T.view.kmW * pinch / d)); pinch = d; moved = 99; return; }
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; moved += Math.abs(dx) + Math.abs(dy);
    const P = projector(T.view, c.clientWidth, c.clientHeight), o = P.ll(0, 0), n = P.ll(dx, dy);
    T.view.lon -= n.lon - o.lon; T.view.lat = Math.max(-5, Math.min(48, T.view.lat - (n.lat - o.lat)));
  });
  const up = e => { if (!pts.delete(e.pointerId) || moved > 6 || pts.size) return; const r = c.getBoundingClientRect(); mapClick(e.clientX - r.left, e.clientY - r.top, r.width, r.height); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', e => pts.delete(e.pointerId));
  c.addEventListener('wheel', e => { e.preventDefault(); T.view.kmW = Math.max(150, Math.min(9000, T.view.kmW * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  const mini = q('#thMini');
  mini.addEventListener('click', e => { const r = mini.getBoundingClientRect(), ll = projector(miniView(), r.width, r.height).ll(e.clientX - r.left, e.clientY - r.top); T.view.lon = ll.lon; T.view.lat = ll.lat; });
}
const miniView = () => ({ lon: 142, lat: 22, kmW: 8200 });

function bindScene() {
  const c = q('#thScene'); let last = null;
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); last = [e.clientX, e.clientY]; });
  c.addEventListener('pointermove', e => { if (!last) return; T.cam.az = (T.cam.az - (e.clientX - last[0]) * 0.4 + 360) % 360; T.cam.el = Math.max(1, Math.min(70, T.cam.el + (e.clientY - last[1]) * 0.25)); last = [e.clientX, e.clientY]; });
  c.addEventListener('pointerup', () => { last = null; }); c.addEventListener('pointercancel', () => { last = null; });
  c.addEventListener('wheel', e => { e.preventDefault(); T.cam.dist = Math.max(60, Math.min(30000, T.cam.dist * Math.exp(e.deltaY * 0.0015))); }, { passive: false });
}

// ---------------- dibujo ----------------
function canvas(sel) {
  const c = q(sel), r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const wd = Math.round(r.width * dpr), ht = Math.round(r.height * dpr);
  if (c.width !== wd || c.height !== ht) { c.width = wd; c.height = ht; }
  const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width: r.width, height: r.height };
}

function drawAll() {
  const w = T.w;
  const map = canvas('#thMap');
  if (map.width > 10) drawMap(map.ctx, map.width, map.height, w, T.view, T);
  const mini = canvas('#thMini');
  if (mini.width > 10 && T.frame % 10 === 0) {
    drawMap(mini.ctx, mini.width, mini.height, w, miniView(), { sel: null, rings: false });
    const P = projector(T.view, q('#thMap').clientWidth, q('#thMap').clientHeight), a = P.ll(0, 0), b = P.ll(q('#thMap').clientWidth, q('#thMap').clientHeight), M = projector(miniView(), mini.width, mini.height);
    const [x0, y0] = M.xy(a.lon, a.lat), [x1, y1] = M.xy(b.lon, b.lat); mini.ctx.strokeStyle = '#f2b84b'; mini.ctx.strokeRect(x0, y0, Math.max(3, x1 - x0), Math.max(3, y1 - y0));
  }
  const scene = canvas('#thScene');
  if (scene.width < 10) return;
  const sel = position(T.sel), own = w.units.find(u => u.type === 'kidd');
  const focus = sel || own || w.bases[0];
  const fu = T.sel?.type === 'unit' ? sel : T.sel?.type === 'track' ? { alt: sel?.kind === 'air' ? 8000 : 0 } : T.sel ? null : own;
  // solo lo que se sabe: propias y pistas (con la forma genérica si no está identificada)
  const items = w.units.filter(u => u.side === 'tw' && distKm(focus, u) < 60).map(u => ({ type: u.type, lon: u.lon, lat: u.lat, alt: platform(u).kind === 'site' ? 0 : u.alt > 100 ? u.alt : 0, hdg: u.hdg, kmh: u.kmh, side: 'tw', label: u.name.split(' (')[0] }));
  for (const [id, tr] of w.tracks.tw) {
    if (distKm(focus, tr) > 90) continue;
    const real = unitById(w, id);
    const type = tr.level > 0 && real ? real.type : tr.kind === 'air' ? 'avion' : tr.kind === 'sub' ? 'yuan' : 'milicia';
    items.push({ type, lon: tr.lon, lat: tr.lat, alt: tr.kind === 'air' ? (real?.alt || 9000) : 0, hdg: tr.hdg, kmh: tr.kmh, side: tr.side, label: tr.code });
  }
  for (const s of w.salvos) {
    if ((s.side !== 'tw' && !s.seen) || distKm(focus, s) > 90) continue;
    const wp = WEAPONS[s.weapon];
    items.push({ type: 'misil', lon: s.lon, lat: s.lat, alt: wp.ballistic ? 3000 : wp.cls === 'ashm' ? 20 : 6000, hdg: s.hdg, side: s.side, label: '' });
  }
  const hour = new Date(Date.UTC(2027, 3, 11, 22) + w.t * 1000).getUTCHours() + 8;
  drawScene(scene.ctx, scene.width, scene.height, { lon: focus.lon, lat: focus.lat, alt: fu?.alt > 100 ? fu.alt : 0 }, items, T.cam, LANDMARKS, hour % 24 < 6 || hour % 24 >= 19);
  q('#thFocus').textContent = sel ? (T.sel.type === 'track' ? sel.code : sel.name || 'informe') : own ? own.name : '';
}

// ---------------- paneles ----------------
function put(sel, html) { if (T.html[sel] === html) return; T.html[sel] = html; q(sel).innerHTML = html; }
const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
const btn = (label, attrs, on = false) => `<button class="th-btn${on ? ' on' : ''}" ${attrs}>${label}</button>`;
const conf = p => Object.values(p.conf).includes('est') ? 'Algunos valores son estimaciones del juego.' : 'Valores de fichas públicas.';
const hm = min => min >= 90 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}` : `${Math.round(min)} min`;

function unitPanel() {
  const w = T.w, s = T.sel;
  const p = position(s);
  if (!s || !p) return '<p class="th-dim">Tocá una unidad, base, contacto o informe en la carta.</p><p class="th-dim">Celeste: propias. Coral: chinas. Amarillo: sin identificar o informes.</p>';
  if (s.type === 'unit') {
    const pl = platform(p), f = fuelState(w, p), site = pl.kind === 'site';
    const orders = { mover: 'en tránsito', patrulla: 'patrullando', seguir: 'siguiendo un contacto', escoltar: 'escoltando', atacar: 'atacando', volver: 'volviendo' };
    return `<h5 class="tw">${esc(p.name)}</h5><p class="th-dim">${pl.role}</p><dl>
      ${site ? '' : row('Rumbo', `${Math.round(p.hdg)}°`) + row('Velocidad', `${Math.round(p.kmh)} km/h`) + row('Autonomía', `${hm(f.left)} de ${hm(f.total)}`) + row('Orden', orders[p.order?.kind] || 'sin orden')}
      ${row('Radar', pl.radarKm ? (p.radar ? '<b class="am">emitiendo</b>' : 'apagado') : 'no tiene')}${row('Armas', ammoText(p))}${w.war && pl.kind !== 'air' ? row('Daño', p.hp >= (p.full_hp ??= p.hp) ? 'ninguno' : `<b class="cn">queda ${Math.round(100 * p.hp / p.full_hp)} %</b>`) : ''}</dl>
      <div class="th-grid">${site || p.convoy ? '' : btn('Mover', 'data-cmd="mover"', T.pending?.kind === 'mover') + btn('Patrullar', 'data-cmd="patrulla"', T.pending?.kind === 'patrulla') + btn('Seguir', 'data-cmd="seguir"', T.pending?.kind === 'seguir') + (pl.kind === 'sea' ? btn('Escoltar', 'data-cmd="escoltar"', T.pending?.kind === 'escoltar') : '') + btn(pl.kind === 'air' ? 'A la base' : 'A puerto', 'data-cmd="volver"')}${pl.radarKm && !p.convoy ? btn(p.radar ? 'Apagar radar' : 'Encender radar', 'data-cmd="radar"') : ''}</div>${p.convoy ? '<p>Mercante: sigue solo hacia puerto. Ponele una escolta.</p>' : ''}
      <p class="th-dim">${conf(pl)} ${pl.kind === 'sub' ? 'Cuanto más despacio va, más oye y menos se lo oye.' : 'Con el radar encendido ves más, y ellos te oyen de más lejos.'}</p>`;
  }
  if (s.type === 'base') {
    const rows = Object.entries(p.air).map(([type]) => {
      const free = available(w, p, type), one = ['e2k', 'p3c'].includes(type) ? 1 : 2;
      const anti = w.war && LOADS[type]?.antibuque ? btn('Despegar antibuque', `data-cmd="despegar" data-base="${p.id}" data-type="${type}" data-n="${one}" data-role="antibuque" ${free < one ? 'disabled' : ''}`) : '';
      return `<div class="th-row"><b>${PLATFORMS[type].name}</b><span>${free} listos</span></div><div class="th-grid two">${btn(`Despegar ${one}`, `data-cmd="despegar" data-base="${p.id}" data-type="${type}" data-n="${one}" ${free < one ? 'disabled' : ''}`)}${btn('Patrulla fija', `data-cmd="mision" data-base="${p.id}" data-type="${type}" data-n="${one}" ${free < one ? 'disabled' : ''}`)}${anti}</div>`;
    }).join('');
    return `<h5 class="tw">${esc(p.name)}</h5><p class="th-dim">${p.port ? 'puerto: los buques reabastecen acá' : 'base aérea'}</p><dl>${p.closedUntil > w.t ? row('Pista', `<b class="cn">cortada ${hm((p.closedUntil - w.t) / 60)}</b>`) : ''}${p.port ? '' : row('Combustible y repuestos', `${Math.max(0, p.fuel)} salidas`) + row('Entre salidas', `${p.turn} min`)}</dl>${rows}`;
  }
  if (s.type === 'track') {
    const own = w.units.filter(u => u.side === 'tw' && platform(u).kind !== 'site').sort((a, b) => distKm(a, p) - distKm(b, p))[0];
    return `<h5 class="${p.side === 'cn' ? 'cn' : 'unk'}">${p.code} · ${esc(p.label || (p.kind === 'air' ? 'aeronave' : p.kind === 'sub' ? 'submarino' : 'buque'))}</h5><p class="th-dim">${LEVELS[p.level]}</p><dl>
      ${row('Último dato', w.t - p.seen < 60 ? 'ahora' : `hace ${hm((w.t - p.seen) / 60)}`)}${row('Fuente', p.how)}${row('Error', `±${Math.max(1, Math.round(p.err))} km`)}${row('Rumbo', p.how === 'escucha' ? 'no se sabe' : `${Math.round(p.hdg)}°`)}${row('Velocidad', p.kmh == null ? 'no se sabe' : `${Math.round(p.kmh)} km/h`)}
      ${own ? row('Propia más cercana', `${esc(own.name.split(' (')[0])}: ${Math.round(distKm(own, p))} km, ${Math.round(bearing(own, p))}°`) : ''}</dl>
      ${w.war ? shooters(s.id, p) : ''}
      <p class="th-dim">Para identificarlo, una unidad propia tiene que acercarse a la vista (unos 20 km).</p>`;
  }
  return `<h5 class="unk">Informe sin confirmar</h5><dl>${row('Fuente', SOURCES[p.src].name)}${row('Fiabilidad', `${p.grade} (${SOURCES[p.src].mil ? 'militar' : 'pública'})`)}${row('Antigüedad', hm((w.t - p.seenAt) / 60))}${row('Error', `±${p.err} km`)}</dl><p>${esc(p.text)}</p><div class="th-grid two">${btn('Comprobar', `data-cmd="investigar" data-id="${p.id}"`)}</div><p class="th-dim">Puede ser falso. Solo se sabe mirando.</p>`;
}

/** Quién puede dispararle a este contacto desde donde está. */
function shooters(id, tr) {
  const surface = tr.kind === 'sea', out = [];
  for (const u of T.w.units) {
    if (u.side !== 'tw') continue;
    for (const [k, v] of Object.entries(u.ammo)) {
      const wp = WEAPONS[k];
      if (v <= 0 || !canHit(wp, tr.kind) || distKm(u, tr) > wp.km) continue;
      const n = Math.min(v, wp.cls === 'ashm' ? 4 : 2);
      out.push(btn(`${esc(u.name.split(' (')[0])}: ${n} ${wp.name}`, `data-cmd="disparar" data-unit="${u.id}" data-id="${id}" data-weapon="${k}" data-n="${n}"`));
    }
  }
  return `<h5>Disparar</h5>${tr.side === 'cn' ? '' : '<p class="cn">No está identificado: podría ser civil o neutral.</p>'}<div class="th-grid">${out.join('') || '<span class="th-dim">Nadie lo tiene a tiro.</span>'}${surface ? btn('Mandar ataque aéreo', `data-cmd="ataque" data-id="${id}"`) : ''}</div>`;
}

/** Parte de cierre: objetivos de la misión (o pérdidas, en la práctica libre). */
function report() {
  const w = T.w, L = w.losses, def = MISSIONS[w.mission];
  const line = (k, a, b) => `<div class="th-row"><span>${k}</span><span><b class="tw">${a}</b> · <b class="cn">${b}</b></span></div>`;
  let head = '', foot = `<button class="th-btn on" id="thOk">Ver el mapa</button><button class="th-btn" id="thMenu">Menú</button>`;
  if (def) {
    const e = evaluate(w);
    T.camp = carryOver(T.camp, w); saveCamp();
    head = `<p><b class="${e.passed ? 'ok' : 'cn'}">${e.passed ? 'Misión cumplida.' : 'Misión no cumplida.'}</b></p>` + e.goals.map(([g, ok, now]) => `<div class="th-row"><span>${ok ? '✓' : '✗'} ${g}</span><span class="${ok ? 'ok' : 'cn'}">${now}</span></div>`).join('')
      + `<p>Reserva de gas: <b class="am">${T.camp.gas.toFixed(1)} días</b>. ${e.passed ? '' : 'Podés reintentar; las pérdidas quedan.'}</p>`;
    const next = Object.entries(MISSIONS).find(([, m]) => m.n === T.camp.next);
    foot = (e.passed ? (next ? `<button class="th-btn on" data-mode="${next[0]}">Siguiente: ${next[1].title}</button>` : '<span class="ok">Terminaste lo que hay de la campaña.</span>') : `<button class="th-btn on" data-mode="${w.mission}">Reintentar</button>`) + `<button class="th-btn" id="thOk">Ver el mapa</button><button class="th-btn" id="thMenu">Menú</button>`;
  }
  q('#thModal').hidden = false;
  q('#thModal').innerHTML = `<div class="th-panel"><h4>Parte final</h4><div class="th-body">${head}<p class="th-dim">Celeste: Taiwán. Coral: China. Cifras reales, ya sin niebla de guerra.</p>
    ${line('Aviones perdidos en el aire', L.tw.air, L.cn.air)}${line('Aviones perdidos en tierra', L.tw.ground, L.cn.ground)}${line('Buques perdidos', L.tw.ships, L.cn.ships)}${line('Radares y baterías destruidos', L.tw.sites, L.cn.sites)}${line('Misiles disparados', L.tw.fired, L.cn.fired)}
    <p>Misiles interceptados: ${L.intercepted}. Víctimas civiles: ${L.civil}.</p>${w.war ? '<p class="th-dim">Las probabilidades de impacto son estimaciones del juego: sirven para comparar decisiones, no para predecir.</p>' : ''}
    <div class="th-grid two">${foot}</div></div></div>`;
}

const TABS = [['parte', 'Parte'], ['intel', 'Inteligencia'], ['misiones', 'Misiones'], ['aliados', 'Aliados']];
function tabBody() {
  const w = T.w;
  if (T.tab === 'parte') return w.log.slice(-60).reverse().map(l => `<div class="th-log ${l.level}"><b>${clockText(l.t)}</b> ${esc(l.text)}</div>`).join('');
  if (T.tab === 'intel') {
    const list = w.reports.filter(r => r.arrived).slice(-30).reverse();
    return `<p class="th-dim">Letra: cuánto se confía en la fuente (A a E). Un informe puede llegar tarde, con error o ser falso.</p>` + (list.length ? list.map(r => `<div class="th-row"><button class="th-link" data-sel="report:${r.id}">${r.grade} · ${esc(SOURCES[r.src].name)}</button><span class="${r.status === 'confirmado' ? 'ok' : r.status === 'descartado' ? 'cn' : 'am'}">${r.status}</span></div><div class="th-dim">${esc(r.text)}</div>`).join('') : '<p class="th-dim">Todavía no llegó ningún informe.</p>');
  }
  if (T.tab === 'misiones') {
    const bases = w.bases.filter(b => b.side === 'tw');
    const def = MISSIONS[w.mission];
    const goals = def ? `<h5>${def.title}</h5>` + evaluate(w).goals.map(([g, ok, now]) => `<div class="th-row"><span>${g}</span><span class="${ok ? 'ok' : 'am'}">${now}</span></div>`).join('') + `<p class="th-dim">Quedan ${hm(Math.max(0, w.hours * 60 - w.t / 60))}. Reserva de gas: ${T.camp.gas.toFixed(1)} días.</p>` : '';
    const autos = `<h5>Que se maneje solo</h5><div class="th-grid two">${btn('Alerta de reacción', 'data-auto="qra" title="Salen cazas solos a identificar lo que cruza la línea media"', w.auto.qra)}${btn('Escolta automática', 'data-auto="escort" title="Cada mercante recibe el buque libre más cercano"', w.auto.escort)}${btn('Caza antisubmarina', 'data-auto="asw" title="El medio con torpedos más cercano va a cada contacto submarino"', w.auto.asw)}${w.mission === 'm5' ? btn('Retener mercantes', 'data-cmd="retener" title="Esperan antes del campo minado"', w.convoy.hold) : ''}</div>`;
    return goals + autos + `<h5>Patrullas</h5><p class="th-dim">Una patrulla fija releva sola mientras la base tenga aviones y combustible.</p>` + w.missions.map(m => `<div class="th-row"><b>${esc(m.name)}</b><span class="${m.failed ? 'cn' : 'ok'}">${m.failed ? 'descubierta' : 'en marcha'}</span></div><div class="th-row"><span class="th-dim">${PLATFORMS[m.type].name} ×${m.n} desde ${esc(baseById(w, m.baseId).name)}</span>${btn('Terminar', `data-cmd="finmision" data-id="${m.id}"`)}</div>`).join('') +
      '<h5>Bases y puertos</h5>' + bases.map(b => `<div class="th-row"><button class="th-link" data-sel="base:${b.id}">${esc(b.name)}</button><span>${b.port ? 'puerto' : `${b.fuel} salidas`}</span></div>`).join('') +
      '<h5>Guardia</h5><dl>' + row('Cruces de la línea media', w.stats.intrusions) + row('Contactos chinos identificados', w.stats.identified) + row('Salidas voladas', w.stats.sorties) + row('Informes confirmados / falsos', `${w.stats.reportsTrue} / ${w.stats.reportsFalse}`) + '</dl>';
  }
  return `<h5>Estados Unidos</h5><p>Intercambio actual: <b class="am">nivel ${w.us.sharing} de 3</b>.<br>${SHARING[w.us.sharing]}</p><div class="th-grid two">${btn('Pedir más datos', 'data-cmd="pedir"')}</div>
    <p class="th-dim">No sabés si EE. UU. va a intervenir. Las señales públicas y las reservadas pueden contradecirse.</p>` +
    w.log.filter(l => l.level === 'politica').slice(-8).reverse().map(l => `<div class="th-log politica"><b>${clockText(l.t)}</b> ${esc(l.text)}</div>`).join('') +
    '<h5>Japón y Filipinas</h5><p class="th-dim">Sus bases y sensores entran en juego en una etapa posterior.</p>';
}

function renderPanels() {
  put('#thUnit', unitPanel());
  put('#thTabs', TABS.map(([k, n]) => btn(n, `data-tab="${k}"`, T.tab === k)).join(''));
  put('#thTab', tabBody());
  q('#thClock').textContent = clockText(T.w.t);
  const def = MISSIONS[T.w.mission];
  q('#thAct').textContent = def ? `Misión ${def.n} · ${def.title}` : FREE[T.w.mission].title;
  const roe = q('#thRoe'); roe.hidden = !T.w.war; roe.textContent = `Armas ${T.w.roe.tw}`; roe.classList.toggle('on', T.w.roe.tw === 'libres');
}

function help() {
  const c = T.camp;
  const card = ([key, m]) => `<div class="th-row"><span><b class="am">${m.n}. ${m.title}</b> ${c.done.includes(key) ? '<span class="ok">✓</span>' : ''}<br><span class="th-dim">${m.brief}<br>Objetivos: ${m.goals.join(' · ')}</span></span><button class="th-btn${m.n === c.next ? ' on' : ''}" data-mode="${key}" ${m.n > c.next ? 'disabled' : ''}>Jugar</button></div>`;
  q('#thModal').hidden = false;
  q('#thModal').innerHTML = `<div class="th-panel"><h4>Estrecho 2027 · escenario ficticio</h4><div class="th-body">
    <p>Mandás las fuerzas de Taiwán. Tocá una <b>base</b> (triángulo) para despegar o armar patrullas, una <b>unidad</b> para darle órdenes y, en combate, un <b>contacto</b> para dispararle. Espacio pausa.</p>
    <h5>Zona gris y bloqueo · reserva de gas ${c.gas.toFixed(1)} días</h5>${Object.entries(MISSIONS).map(card).join('')}
    <h5>Práctica libre</h5><div class="th-grid two"><button class="th-btn" data-mode="gris">${FREE.gris.title}</button><button class="th-btn" data-mode="guerra">${FREE.guerra.title}</button></div>
    <button class="th-btn" id="thReset">Empezar la campaña de cero</button>
    <p class="th-dim">Cantidades simplificadas. Muchos alcances y todas las probabilidades de impacto son estimaciones. La campaña se guarda; una misión a medias, no.</p></div></div>`;
}

function loop(now) {
  if (!T.open) return;
  const dt = Math.min(0.1, (now - T.last) / 1000); T.last = now; T.frame++;
  if (T.rate && q('#thModal').hidden) {
    T.carry += dt * T.rate;
    if (T.carry >= STEP) {
      const done = advance(T.w, T.carry, T.autopause);
      T.carry -= done;
      if (T.autopause && T.w.events.length) { const ev = T.w.events[0]; setRate(0); if (ev.kind === 'contacto' || ev.kind === 'intrusion') select({ type: 'track', id: ev.ref }); else if (ev.kind === 'base') select({ type: 'base', id: ev.ref }); }
      if (T.w.over && !T.reported) { T.reported = true; setRate(0); report(); }
      T.w.events.length = 0;
    }
    if (T.sel && !position(T.sel)) select(null);
  }
  drawAll();
  if (T.frame % 8 === 0 || !T.html['#thUnit']) renderPanels();
  requestAnimationFrame(loop);
}

function restart(seed) {
  T.seed = seed ?? (Math.floor(Math.random() * 1e9) || 1);
  T.camp ||= loadCamp();
  T.w = newGame(T.seed);
  Object.assign(T, { sel: null, html: {}, view: { ...START_VIEW }, tab: 'parte', reported: false });
  setPending(null); setRate(0); help();
}

function close() { T.open = false; root.hidden = true; }

/** Abre la campaña. La primera vez crea la partida. */
export function openTheater(seed) {
  if (!root) build();
  root.hidden = false; T.open = true;
  if (!T.w || seed !== undefined) restart(seed);
  T.last = performance.now(); T.html = {};
  requestAnimationFrame(loop);
}
/** Acceso para pruebas en el navegador. */
export const theaterDebug = { T, select, setRate };
