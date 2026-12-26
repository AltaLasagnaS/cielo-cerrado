// @ts-check
// Consola del modo campaña (teatro). Se monta encima del simulador sin tocar su estado.
import { launchMissiles, seadPackage } from '../../sim/theater/plan.js';
import { newGame, advance, STEP } from '../../sim/theater/engine.js';
import { evaluate, direct, autoKeys } from '../../sim/theater/mission.js';
import { newCampaign, carryOver, decide, pendingDecision } from '../../sim/theater/campaign.js';
import { saveWorld, loadWorld } from '../../sim/theater/save.js';
import { advice } from '../../sim/theater/advice.js';
import { causes, lessons } from '../../sim/theater/review.js';
import { play, soundOn, toggleSound } from './sound.js';
import { sendReserve } from '../../sim/theater/landing.js';
import { MISSIONS, FREE, CHINA, DIRECT } from '../../data/theater/missions.js';
import { ENDINGS } from '../../data/theater/politics.js';
import { clockText, platform, unitById, baseById, note, closedFor } from '../../sim/theater/world.js';
import { moveGroup, ashmRange, patrol, shadow, escort, strike, goHome, launch, available, addPatrolMission, endMission, fuelState, transfer } from '../../sim/theater/orders.js';
import { askForSharing } from '../../sim/theater/intel.js';
import { deckOf } from '../../sim/theater/carriers.js';
import { EW_GUIDE } from '../../data/theater/ew-guide.js';
import { jamState, cutters, cutBy } from '../../sim/theater/ew.js';
import { engage, canHit } from '../../sim/theater/combat.js';
import { MAX_CELLS } from '../../data/theater/landing.js';
import { WEAPONS, LOADS } from '../../data/theater/weapons.js';
import { LEVELS } from '../../sim/theater/sensors.js';
import { PLATFORMS } from '../../data/theater/platforms.js';
import { dataOf, CONF_TXT } from '../../data/theater/confidence.js';
import { SOURCES, SHARING } from '../../data/theater/intel.js';
import { distKm, bearing } from '../../physics/geo.js';
import { snapshot, between } from './smooth.js';
import { STEPS, baseline } from './tutorial.js';
import { drawMap, pickables, projector } from '../../render/theater/map.js';
import { drawScene, LANDMARKS } from '../../render/theater/scene.js';
import { esc } from '../../util/format.js';

const RATES = [['❚❚', 0], ['1×', 1], ['10×', 10], ['1 min/s', 60], ['5 min/s', 300], ['30 min/s', 1800]];
const PACE = { 1: 'tiempo real', 10: '1 s = 10 s', 60: '1 s = 1 min', 300: '1 s = 5 min', 1800: '1 s = 30 min' };
const START_VIEW = { lon: 120.6, lat: 24.1, kmW: 900 };
const HINTS = { mover: 'Tocá el destino en el mapa.', escoltar: 'Tocá el buque a escoltar.', patrulla: 'Tocá el centro de la patrulla.', seguir: 'Tocá el contacto a seguir.', mision: 'Tocá dónde patrullar: la base releva sola.' };

/** @type {any} */
const T = {
  group: [], box: null, aim: null, tut: null, layout: 'arriba',
  w: null, rate: 0, autopause: true, tab: 'parte', sel: null, rings: false,
  view: { ...START_VIEW }, cam: { az: 320, el: 9, dist: 500 }, pending: null, open: false, carry: 0, last: 0, frame: 0, html: {},
};
/** @type {HTMLElement} */ let root;
const me = () => T.w.player;
const tracks = () => T.w.tracks[me()];
const VIEWS = { m6: { lon: 118.6, lat: 21.8, kmW: 700 }, m7: { lon: 119.6, lat: 24.9, kmW: 600 }, m13: { lon: 121.6, lat: 21.2, kmW: 700 }, c4: { lon: 120.2, lat: 24.4, kmW: 600 }, c5: { lon: 121.2, lat: 23.0, kmW: 700 }, c6: { lon: 126.4, lat: 21.4, kmW: 1300 }, pacifico: { lon: 126.4, lat: 21.4, kmW: 1300 }, m14: { lon: 143.5, lat: 14.2, kmW: 900 }, landing: { lon: 120.8, lat: 25.3, kmW: 330 } };
const START_CN = { lon: 120.2, lat: 24.9, kmW: 900 };
const q = s => /** @type {any} */ (root.querySelector(s));

// la campaña (no la partida a medias) queda guardada en el navegador
const KEY = 'cc.estrecho.v1';
function loadCamp() { try { const c = JSON.parse(window.localStorage.getItem(KEY) || 'null'); return c && c.next >= 1 && Array.isArray(c.done) ? { ...newCampaign(), ...c } : newCampaign(); } catch { return newCampaign(); } }
function saveCamp() { try { window.localStorage.setItem(KEY, JSON.stringify(T.camp)); } catch { /* sin almacenamiento: la campaña dura hasta cerrar */ } }

// la partida en curso se guarda sola cada pocos segundos y al salir
const GAME = 'cc.estrecho.partida.v1', AUTOS = 'cc.estrecho.autos';
const store = (k, v) => { try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const stored = k => { try { return window.localStorage.getItem(k); } catch { return null; } };
function saveGame() { if (T.w && T.playing && !T.tut) store(GAME, T.w.over ? null : saveWorld(T.w)); }
function resume() {
  const w = loadWorld(stored(GAME));
  if (!w) return false;
  T.w = w; T.seed = w.seed; T.playing = true; T.tut = null; T.group = []; T.carry = 0;
  Object.assign(T, { sel: null, html: {}, view: viewFor(w), tab: 'misiones', reported: false });
  setPending(null); setRate(0); showTutorial(); q('#thModal').hidden = true;
  return true;
}
const viewFor = w => ({ ...(VIEWS[w.mission] || (w.landing ? VIEWS.landing : w.player === 'cn' ? START_CN : START_VIEW)) });
/** Automatismos: arrancan prendidos y se recuerda lo que el jugador apagó. */
const DEFAULT_AUTOS = { qra: true, escort: true, asw: true, strike: true, reserve: true, emcon: true, wing: true };
const autos = () => { try { return { ...DEFAULT_AUTOS, ...JSON.parse(stored(AUTOS) || '{}') }; } catch { return { ...DEFAULT_AUTOS }; } };

function start(mode) {
  // antes de algunas misiones hay que decidir algo
  if (MISSIONS[mode]?.n === T.camp.next && pendingDecision(T.camp)) return decision(mode);
  T.w = newGame(T.seed, mode, MISSIONS[mode] ? T.camp : null);
  if (T.w.player === 'tw') Object.assign(T.w.auto, autos());
  T.tut = null; T.group = []; T.carry = 0;
  T.playing = true; T.seed++;   // reintentar no repite la misma suerte
  Object.assign(T, { sel: null, html: {}, view: viewFor(T.w), tab: 'misiones', reported: false });
  setPending(null); setRate(0); showTutorial(); q('#thModal').hidden = true;
}

function decision(mode) {
  const d = pendingDecision(T.camp);
  q('#thModal').hidden = false;
  q('#thModal').innerHTML = `<div class="th-panel"><h4>Decisión de gabinete · ${d.title}</h4><div class="th-body"><p>${d.text}</p>${status()}
    ${d.options.map((o, i) => /** @type {any} */ (o).unlessIn && T.camp.usIn ? '' : `<div class="th-row"><span><b class="am">${o.text}</b><br><span class="th-dim">${o.note}</span></span><button class="th-btn" data-decide="${i}" data-then="${mode}">Elegir</button></div>`).join('')}</div></div>`;
}
const status = () => { const c = T.camp; return `<p class="th-dim">Ánimo ${c.morale} · Tensión ${c.tension}/100 · Gas ${c.gas.toFixed(1)} días · EE. UU. ${c.usIn ? '<b class="ok">en la guerra</b>' : 'sin entrar'}${c.japan ? ' · con bases en Japón y Filipinas' : ''}</p>`; };
const ending = () => { const [title, text] = ENDINGS[T.camp.ending]; return `<h5>Final: ${title}</h5><p>${text}</p>`; };

function build() {
  root = document.createElement('div');
  root.id = 'theater'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Campaña Estrecho 2027');
  root.innerHTML = `
  <header class="th-top"><b class="th-title">Estrecho 2027</b><span class="th-sub" id="thAct"></span>
    <span class="th-clock" id="thClock"></span><span class="th-dim" id="thPace"></span><button class="th-btn" id="thRoe" hidden title="Con armas libres tus unidades disparan solas a lo hostil. La defensa contra misiles actúa siempre."></button><div class="th-rates" id="thRates"></div>
    <label class="th-check"><input type="checkbox" id="thAuto" checked> Pausa con novedades</label>
    <button class="th-btn" id="thLayout" title="Cambiar dónde va la vista 3D"></button><button class="th-btn" id="thSound" title="Avisos sonoros"></button><button class="th-btn" id="thHelp">Misiones</button><button class="th-btn" id="thClose">Menú</button></header>
  <section class="th-panel th-3d"><h4>Vista 3D <span id="thFocus"></span></h4><canvas id="thScene" aria-label="Vista en perspectiva: arrastrá para girar, rueda para acercar"></canvas></section>
  <aside class="th-panel th-unit"><h4>Ficha</h4><div class="th-body" id="thUnit"></div></aside>
  <div class="th-split" id="thSplit" role="separator" aria-orientation="horizontal" aria-label="Arrastrá para agrandar o achicar" title="Arrastrá para agrandar o achicar"></div>
  <section class="th-panel th-mini"><h4>Teatro <span>1ª · 2ª · 3ª cadena</span></h4><canvas id="thMini" aria-label="Mapa del teatro: tocá para mover la carta"></canvas></section>
  <section class="th-panel th-tac"><h4>Carta táctica <span><button class="th-mini-btn" id="thRings">Radares</button><button class="th-mini-btn" id="thIn" aria-label="Acercar">+</button><button class="th-mini-btn" id="thOut" aria-label="Alejar">−</button></span></h4><canvas id="thMap" aria-label="Carta táctica"></canvas><div class="th-hint" id="thHint" hidden></div></section>
  <aside class="th-panel th-side"><nav class="th-tabs" id="thTabs"></nav><div class="th-body" id="thTab"></div></aside>
  <div class="th-tut" id="thTut" hidden></div><div class="th-modal" id="thModal" hidden></div>`;
  document.body.appendChild(root);
  q('#thRates').innerHTML = RATES.map(([n, v]) => `<button class="th-btn" data-rate="${v}">${n}</button>`).join('');
  root.addEventListener('click', onClick);
  q('#thAuto').onchange = e => { T.autopause = e.target.checked; };
  bindMap(); bindScene(); bindLayout();
  window.addEventListener('pagehide', saveGame);
  window.addEventListener('keydown', e => {
    if (!T.open) return;
    e.stopPropagation();   // los atajos del simulador de abajo no deben actuar
    if (e.key === 'Escape') { if (!q('#thModal').hidden && T.playing) q('#thModal').hidden = true; else if (T.pending) setPending(null); else if (T.group.length) select(null); else close(); }
    if (!q('#thModal').hidden || /INPUT/.test(/** @type {any} */ (e.target).tagName)) return;
    if (e.key === ' ') { e.preventDefault(); setRate(T.rate ? 0 : T.lastRate || 10); }
    if (/^[1-5]$/.test(e.key)) setRate(Number(RATES[Number(e.key)][1]));
  }, true);
}

function setRate(v) { T.rate = v; if (v) T.lastRate = v; for (const b of root.querySelectorAll('[data-rate]')) b.classList.toggle('on', Number(/** @type {any} */ (b).dataset.rate) === v); }
function setPending(p) { T.pending = p; const h = q('#thHint'); h.hidden = !p; h.textContent = p ? `${HINTS[p.kind]} (Esc cancela)` : ''; }
/** Unidades propias que aceptan órdenes de movimiento: ni sitios fijos, ni mercantes, ni transportes con tropas. */
const canOrder = u => u.side === me() && platform(u).kind !== 'site' && !u.convoy && u.troops === undefined;
/** Las que reciben la orden: el grupo elegido o la unidad seleccionada. */
const chosen = () => { const ids = T.group.length ? T.group : T.sel?.type === 'unit' ? [T.sel.id] : []; return T.w.units.filter(u => ids.includes(u.id) && canOrder(u)); };
function selectGroup(ids) {
  const list = [...new Set(ids)];
  select(list.length ? { type: 'unit', id: list[0] } : null);
  if (list.length > 1) T.group = list;
}
/** Clic derecho (o arrastrar una unidad): la orden depende de lo que haya ahí. */
function contextOrder(x, y, width, height) {
  const us = chosen(); if (!us.length) return;
  const P = projector(T.view, width, height), hit = picks(P, x, y).find(h => h.type === 'track' || (h.type === 'unit' && !us.some(u => u.id === h.id)));
  const tr = hit?.type === 'track' ? tracks().get(hit.id) : null, ally = hit?.type === 'unit' ? unitById(T.w, hit.id) : null;
  if (tr) {
    const hostile = T.w.war && tr.kind === 'sea' && tr.side && tr.side !== 'nt' && tr.side !== me();
    for (const u of us) if (hostile && platform(u).kind === 'air' && ashmRange(u)) strike(u, hit.id); else shadow(u, hit.id);
    note(T.w, `${us.length > 1 ? `${us.length} unidades` : us[0].name}: ${hostile ? 'van por' : 'siguen a'} ${tr.code}.`);
  } else if (ally && platform(ally).kind === 'sea') for (const u of us) escort(u, ally.id);
  else moveGroup(us, P.ll(x, y));
  T.html = {};
}
const frac = () => Math.min(1, T.carry / STEP);
/** Lo que hay bajo el puntero, de más cerca a más lejos, donde se lo ve dibujado. */
const picks = (P, x, y) => between(T.w, frac(), () => pickables(T.w, P)).map(h => ({ ...h, d: Math.hypot(h.x - x, h.y - y) })).filter(h => h.d < 16).sort((a, b) => a.d - b.d || (a.type === 'unit' ? -1 : 1));

function select(sel, center = false) {
  T.group = []; T.sel = sel; T.html = {};
  const p = position(sel);
  if (center && p) { T.view.lon = p.lon; T.view.lat = p.lat; }
}
function position(sel) {
  if (!sel) return null;
  if (sel.type === 'unit') return unitById(T.w, sel.id);
  if (sel.type === 'base') return baseById(T.w, sel.id);
  if (sel.type === 'track') return tracks().get(sel.id);
  if (sel.type === 'site') return T.w.known?.find(k => k.id === sel.id);
  return T.w.reports.find(r => r.id === sel.id);
}

// ---------------- entrada ----------------
function onClick(e) {
  const b = /** @type {any} */ (e.target).closest('button'); if (!b) return;
  const d = b.dataset, w = T.w;
  if (d.rate !== undefined) return setRate(Number(d.rate));
  if (b.id === 'thClose') return close();
  if (b.id === 'thResume') { if (!T.w?.over && T.playing && !T.tut) q('#thModal').hidden = true; else if (!resume()) help(); return; }
  if (b.id === 'thSound') { toggleSound(); T.html = {}; return; }
  if (d.decide !== undefined) { T.camp = decide(T.camp, Number(d.decide)); saveCamp(); return T.camp.ending ? help() : start(d.then); }
  if (d.mode) return start(d.mode);
  if (b.id === 'thReset') { T.camp = newCampaign(); saveCamp(); store(GAME, null); T.playing = false; return help(); }
  if (b.id === 'thMenu') return restart();
  if (b.id === 'thAccept') { T.camp = carryOver(T.camp, w, true); saveCamp(); return T.camp.ending ? help() : start(`m${T.camp.next}`); }
  if (b.id === 'thManual') { for (const k of autoKeys(w)) w.auto[k] = false; T.html = {}; return; }
  if (d.auto) { w.auto[d.auto] = !w.auto[d.auto]; if (d.auto in DEFAULT_AUTOS) store(AUTOS, JSON.stringify(Object.fromEntries(Object.keys(DEFAULT_AUTOS).map(k => [k, !!w.auto[k]])))); T.html = {}; return; }
  if (b.id === 'thRoe') { w.roe[me()] = w.roe[me()] === 'libres' ? 'restringidas' : 'libres'; note(w, `Armas ${w.roe[me()]}.`, 'politica'); return; }
  if (b.id === 'thHelp') return help();
  if (b.id === 'thTutGo') return tutorial();
  if (b.id === 'thTutNext') { T.tut.i++; T.tut.base = baseline(T); return showTutorial(); }
  if (b.id === 'thTutEnd') { T.tut = null; T.playing = false; showTutorial(); return help(); }
  if (b.id === 'thLayout') return setLayout(LAYOUTS[(LAYOUTS.indexOf(T.layout) + 1) % LAYOUTS.length]);
  if (b.id === 'thOk') { q('#thModal').hidden = true; return; }
  if (b.id === 'thIn') { T.view.kmW = Math.max(150, T.view.kmW / 1.5); return; }
  if (b.id === 'thOut') { T.view.kmW = Math.min(9000, T.view.kmW * 1.5); return; }
  if (b.id === 'thRings') { T.rings = !T.rings; b.classList.toggle('on', T.rings); return; }
  if (d.tab) { T.tab = d.tab; T.html = {}; return; }
  if (d.sel) { const [type, id] = d.sel.split(':'); return select({ type, id: type === 'base' ? id : Number(id) }, true); }
  const u = T.sel?.type === 'unit' ? unitById(w, T.sel.id) : null;
  if (['mover', 'patrulla', 'seguir', 'escoltar'].includes(d.cmd)) setPending({ kind: d.cmd, unit: u?.id });
  if (d.cmd === 'volver' && u) for (const x of T.group.length ? chosen() : [u]) goHome(w, x);
  if (d.cmd === 'gradar') { const g = w.units.filter(x => T.group.includes(x.id) && platform(x).radarKm && !x.radarOut); for (const x of g) { x.quiet = 0; x.radar = d.on === '1'; } note(w, `${g.length} radares ${d.on === '1' ? 'encendidos' : 'apagados'}.`); }
  if (d.cmd === 'radar' && u) { if (u.radarOut) return; u.quiet = 0; u.radar = !u.radar; note(w, `${u.name}: radar ${u.radar ? 'encendido' : 'apagado'}.`); }
  if (d.cmd === 'despegar') { const nu = launch(w, d.base, d.type, Number(d.n), d.role); if (nu) { select({ type: 'unit', id: nu.id }); setPending({ kind: 'patrulla', unit: nu.id }); } }
  if (d.cmd === 'disparar') { const s = unitById(w, Number(d.unit)); if (s) { const err = engage(w, s, Number(d.id), d.weapon, Number(d.n)); if (err) note(w, err, 'alerta'); } }
  if (d.cmd === 'interferir' && u) { u.jam = !u.jam; note(w, `${u.name}: ${u.jam ? 'empieza a interferir' : 'deja de interferir'}.`); }
  if (d.cmd === 'sead') { const su = seadPackage(w, Number(d.site)); note(w, su ? `${su.name} sale a atacar el radar.` : 'No hay J-16D listos en Fuzhou.', su ? 'info' : 'alerta'); }
  if (d.cmd === 'balistico') { const t = tracks().get(Number(d.id)); if (t) launchMissiles(w, { kind: 'unit', id: Number(d.id), lon: t.lon, lat: t.lat }, 'df21d'); }
  if (d.cmd === 'ataque') airStrike(Number(d.id));
  if (d.cmd === 'mision') setPending({ kind: 'mision', base: d.base, type: d.type, n: Number(d.n) });
  if (d.cmd === 'retener' && w.convoy) { w.convoy.hold = !w.convoy.hold; T.html = {}; return; }
  if (d.cmd === 'reserva') sendReserve(w, d.beach);
  if (d.cmd === 'trasladar') { const t = transfer(w, d.base, w.refuge, d.type, Number(d.n)); if (t) note(w, `${t.name} se traslada a ${baseById(w, w.refuge).name}.`); }
  if (d.cmd === 'barrer') { for (const m of w.units.filter(x => x.type === 'mcm' && x.side === me())) patrol(m, w.mines.find(f => f.side !== me()), 3); note(w, 'Los dragaminas empiezan a barrer.'); }
  if (d.cmd === 'ojos') { const cn = me() === 'cn'; addPatrolMission(w, cn ? { baseId: 'shantou', type: 'kj500', n: 1, lon: 118.6, lat: 24.4, name: 'Avión radar' } : { baseId: 'pingtung', type: 'e2k', n: 1, lon: 121.5, lat: 23.5, name: 'Avión radar' }); }
  if (d.cmd === 'cobertura') for (const [baseId, lon, lat] of /** @type {[string,number,number][]} */ ([['fuzhou', 120.8, 25.5], ['shantou', 120.4, 25.3]])) addPatrolMission(w, { baseId, type: 'j16', n: 4, lon, lat, name: 'Cobertura de la flota' });
  if (d.cmd === 'misil') { const t = d.site ? w.known.find(k => k.id === Number(d.site)) : baseById(w, d.base); if (t) launchMissiles(w, { kind: d.site ? 'unit' : 'base', id: t.id, lon: t.lon, lat: t.lat, ...(d.aim ? { aim: d.aim } : {}) }, d.weapon); }
  if (d.cmd === 'finmision') endMission(w, Number(d.id));
  if (d.cmd === 'pedir') note(w, `Pedido a EE. UU.: ${askForSharing(w)}`, 'politica');
  if (d.cmd === 'investigar') { const r = w.reports.find(x => x.id === Number(d.id)); if (r) investigate(r); }
  T.html = {};
}

/** Despega un par de cazas con antibuque desde la base más cercana y los manda contra el contacto. */
function airStrike(id) {
  const tr = tracks().get(id); if (!tr) return;
  const n = me() === 'cn' ? 4 : 2;
  const bases = T.w.bases.filter(x => x.side === me() && x.closedUntil <= T.w.t).sort((a, c) => distKm(a, tr) - distKm(c, tr));
  let u = null;
  for (const b of bases) for (const type of me() === 'cn' ? ['j16', 'j15'] : ['f16v', 'fa18']) if (!u && available(T.w, b, type) >= n) u = launch(T.w, b.id, type, n, 'antibuque');
  if (!u) { note(T.w, 'No hay aviones ni pista disponibles para el ataque.', 'alerta'); return; }
  strike(u, id); note(T.w, `${u.name} sale a atacar ${tr.code}.`);
}
const ammoText = u => Object.entries(u.ammo).map(([k, v]) => `${WEAPONS[k].name}: ${v}${u.full?.[k] ? ` de ${u.full[k]}` : ''}`).join('<br>') || 'sin armas';

/** Manda el caza o buque propio libre más cercano a mirar el punto de un informe. */
function investigate(r) {
  const free = T.w.units.filter(u => u.side === me() && u.troops === undefined && platform(u).kind !== 'site' && u.order?.kind !== 'volver' && !T.w.missions.some(m => m.unit === u.id));
  free.sort((a, b) => distKm(a, r) - distKm(b, r));
  let u = free[0];
  if (!u || distKm(u, r) > 250) {
    const types = me() === 'cn' ? ['j16', 'j10', 'j15'] : ['f16v', 'fck1', 'fa18'];
    const b = T.w.bases.filter(x => x.side === me() && types.some(t => available(T.w, x, t) >= 2)).sort((a, c) => distKm(a, r) - distKm(c, r))[0];
    const nu = b && launch(T.w, b.id, types.find(t => available(T.w, b, t) >= 2), 2);
    if (nu) u = nu;
  }
  if (!u) { note(T.w, 'No hay nadie libre para investigar.', 'alerta'); return; }
  patrol(u, r, 15);
  note(T.w, `${u.name} va a comprobar el informe.`);
  select({ type: 'unit', id: u.id });
}

function mapClick(x, y, width, height, add = false) {
  const P = projector(T.view, width, height);
  const hit = picks(P, x, y);
  const p = T.pending;
  if (!p && add) { const u = hit.find(h => h.type === 'unit'); if (u) { const now = T.group.length ? T.group : T.sel?.type === 'unit' ? [T.sel.id] : []; selectGroup(now.includes(u.id) ? now.filter(i => i !== u.id) : [...now, u.id]); } return; }
  if (!p) { if (hit.length) select({ type: hit[0].type, id: hit[0].id }); else select(null); return; }
  const ll = P.ll(x, y);
  if (p.kind === 'mision') addPatrolMission(T.w, { baseId: p.base, type: p.type, n: p.n, ...ll, radius: 40 });
  else {
    const one = unitById(T.w, p.unit), us = T.group.length ? chosen() : one ? [one] : [];
    const t = p.kind === 'seguir' ? hit.find(h => h.type === 'track') : hit.find(h => h.type === 'unit' && !us.some(u => u.id === h.id));
    if ((p.kind === 'seguir' || p.kind === 'escoltar') && !t) return;
    if (p.kind === 'mover' && us.length) moveGroup(us, ll);
    for (const u of us) {
      if (p.kind === 'patrulla') patrol(u, ll, platform(u).kind === 'air' ? 30 : 12);
      if (p.kind === 'seguir') shadow(u, t.id);
      if (p.kind === 'escoltar') escort(u, t.id);
    }
  }
  setPending(null); T.html = {};
}

function bindMap() {
  const c = q('#thMap'), pts = new Map();
  let moved = 0, pinch = 0, mode = 'pan', from = [0, 0];
  // ratón: izquierdo elige (recuadro) o arrastra una unidad propia; derecho mueve la carta o da la orden. Dedo: mueve la carta.
  const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; };
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; pinch = 0;
    from = at(e); mode = 'pan';
    if (e.pointerType === 'mouse' && e.button === 0 && !T.pending) {
      const own = picks(projector(T.view, from[2], from[3]), from[0], from[1])[0], u = own?.type === 'unit' ? unitById(T.w, own.id) : null;
      mode = u && canOrder(u) && !e.shiftKey ? 'orden' : 'recuadro';
      if (mode === 'orden' && !T.group.includes(u.id) && T.sel?.id !== u.id) select({ type: 'unit', id: u.id });
    }
  });
  c.addEventListener('pointermove', e => {
    const prev = pts.get(e.pointerId); if (!prev) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) T.view.kmW = Math.max(150, Math.min(9000, T.view.kmW * pinch / d)); pinch = d; moved = 99; return; }
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (mode !== 'pan') { if (moved > 6) { const [x, y] = at(e); if (mode === 'recuadro') T.box = [from[0], from[1], x, y]; else T.aim = { ids: chosen().map(u => u.id), x, y }; } return; }
    const P = projector(T.view, c.clientWidth, c.clientHeight), o = P.ll(0, 0), n = P.ll(dx, dy);
    T.view.lon -= n.lon - o.lon; T.view.lat = Math.max(-5, Math.min(48, T.view.lat - (n.lat - o.lat)));
  });
  const up = e => {
    const had = pts.delete(e.pointerId), box = T.box, aim = T.aim; T.box = T.aim = null;
    if (!had || pts.size) return;
    const [x, y, width, height] = at(e);
    if (aim) return contextOrder(x, y, width, height);
    if (box) {
      const P = projector(T.view, width, height), [x0, x1] = [Math.min(box[0], x), Math.max(box[0], x)], [y0, y1] = [Math.min(box[1], y), Math.max(box[1], y)];
      const ids = between(T.w, frac(), () => pickables(T.w, P)).filter(h => h.type === 'unit' && h.x >= x0 && h.x <= x1 && h.y >= y0 && h.y <= y1 && canOrder(unitById(T.w, h.id))).map(h => h.id);
      return selectGroup(e.shiftKey ? [...(T.group.length ? T.group : T.sel?.type === 'unit' ? [T.sel.id] : []), ...ids] : ids);
    }
    if (moved > 6) return;
    if (e.button === 2) { if (T.pending) setPending(null); else contextOrder(x, y, width, height); return; }
    mapClick(x, y, width, height, e.shiftKey);
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', e => { pts.delete(e.pointerId); T.box = T.aim = null; });
  c.addEventListener('wheel', e => { e.preventDefault(); T.view.kmW = Math.max(150, Math.min(9000, T.view.kmW * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  const mini = q('#thMini');
  mini.addEventListener('click', e => { const r = mini.getBoundingClientRect(), ll = projector(miniView(), r.width, r.height).ll(e.clientX - r.left, e.clientY - r.top); T.view.lon = ll.lon; T.view.lat = ll.lat; });
}
const miniView = () => ({ lon: 142, lat: 22, kmW: 8200 });

// ---------------- disposición de los paneles ----------------
const LAYOUTS = ['arriba', 'abajo', 'chico', 'oculto'], LAYOUT = 'cc.estrecho.paneles';
/** Dónde va el 3D (arriba, abajo, chico al costado de la carta u oculto) y qué parte del alto ocupa la fila de arriba. */
function setLayout(name, split = T.split) {
  T.layout = LAYOUTS.includes(name) ? name : 'arriba'; T.split = Math.max(15, Math.min(85, Number(split) || 53));
  root.dataset.layout = T.layout; root.style.setProperty('--a', `${T.split}fr`); root.style.setProperty('--b', `${100 - T.split}fr`);
  q('#thLayout').textContent = `3D: ${T.layout}`; store(LAYOUT, JSON.stringify([T.layout, T.split]));
}
function bindLayout() {
  let saved = []; try { saved = JSON.parse(stored(LAYOUT) || '[]'); } catch { /* lo guardado no sirve: disposición normal */ }
  setLayout(saved[0], saved[1]);
  const s = q('#thSplit'); let on = false;
  s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); on = true; });
  s.addEventListener('pointermove', e => { if (!on) return; const top = q('.th-top').getBoundingClientRect().bottom, h = root.getBoundingClientRect().bottom - top; setLayout(T.layout, Math.round(100 * (e.clientY - top) / h)); });
  s.addEventListener('pointerup', () => { on = false; }); s.addEventListener('pointercancel', () => { on = false; });
}

// ---------------- tutorial ----------------
function tutorial() {
  start('gris');
  for (const k of Object.keys(T.w.auto)) T.w.auto[k] = false;   // nada se mueve solo mientras se aprende
  T.tut = { i: 0, base: baseline(T) }; showTutorial();
}
function showTutorial() {
  const el = q('#thTut'), s = T.tut && STEPS[T.tut.i]; el.hidden = !s; if (!s) return;
  const last = T.tut.i === STEPS.length - 1;
  el.innerHTML = `<h5>${T.tut.i + 1} de ${STEPS.length} · ${s.title}</h5><p>${s.text}</p><div class="th-row"><button class="th-btn${last ? ' on' : ''}" id="thTutEnd">${last ? 'Ir a las misiones' : 'Salir del tutorial'}</button>${last ? '' : '<button class="th-btn" id="thTutNext">Saltar paso</button>'}</div>`;
}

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
  const sel = position(T.sel), own = w.units.find(u => u.side === me() && platform(u).role === 'portaaviones') || w.units.find(u => u.side === me() && u.type === (me() === 'cn' ? 't052d' : 'kidd')) || w.units.find(u => u.side === me() && platform(u).kind === 'sea');
  const focus = sel || own || w.bases[0];
  const fu = T.sel?.type === 'unit' ? sel : T.sel?.type === 'track' ? { alt: sel?.kind === 'air' ? 8000 : 0 } : T.sel ? null : own;
  // solo lo que se sabe: propias y pistas (con la forma genérica si no está identificada)
  const items = w.units.filter(u => u.side === me() && distKm(focus, u) < 60).map(u => ({ type: u.type, lon: u.lon, lat: u.lat, alt: platform(u).kind === 'site' ? 0 : u.alt > 100 ? u.alt : 0, hdg: u.hdg, kmh: u.kmh, side: u.side, label: u.name.split(' (')[0] }));
  for (const [id, tr] of tracks()) {
    if (distKm(focus, tr) > 90) continue;
    const real = unitById(w, id);
    const type = tr.level > 0 && real ? real.type : tr.kind === 'air' ? 'avion' : tr.kind === 'sub' ? 'yuan' : 'milicia';
    items.push({ type, lon: tr.lon, lat: tr.lat, alt: tr.kind === 'air' ? (real?.alt || 9000) : 0, hdg: tr.hdg, kmh: tr.kmh, side: tr.side, label: tr.code });
  }
  for (const s of w.salvos) {
    if ((s.side !== me() && !s.seen) || distKm(focus, s) > 90) continue;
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
/** Datos de la unidad con su confianza y su fuente, plegados. */
const dataSheet = id => `<details class="th-data"><summary>Datos y fuente</summary><dl>${dataOf(id).map(([, name, v, u, c]) => row(name, `${v.toLocaleString('es-AR')} ${u}<br><span class="th-dim">${CONF_TXT[c]}</span>`)).join('')}</dl>${PLATFORMS[id].url ? `<a href="${esc(PLATFORMS[id].url)}" target="_blank" rel="noopener">Ver la ficha pública</a>` : '<p class="th-dim">Unidad genérica, sin ficha: todo es estimación.</p>'}</details>`;
/** Para qué sirve un avión de guerra electrónica: qué hace, cuándo y cómo se lo frena. */
const ewGuide = id => { const g = EW_GUIDE[id]; return g ? `<details class="th-data"><summary>Para qué sirve el ${esc(PLATFORMS[id].name.split(' (')[0])}</summary><p><b>Qué hace:</b> ${g.what}</p><p><b>Cuándo:</b> ${g.when}</p><p><b>Cómo se lo frena:</b> ${g.weak}</p></details>` : ''; };
const hm = min => min >= 90 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}` : `${Math.round(min)} min`;

/** Filas de aviones de una base o de una cubierta, con sus botones de despegue. */
function airRows(p) {
  const w = T.w;
  return Object.entries(p.air).map(([type]) => {
    const free = available(w, p, type), shut = closedFor(p, type) > w.t, one = ['e2k', 'p3c', 'e2d', 'kj600', 'kj500', 'ea37', 'y9lg', 'ec2'].includes(type) ? 1 : 2, off = free < one || shut ? 'disabled' : '';
    const anti = w.war && LOADS[type]?.antibuque ? btn('Despegar antibuque', `data-cmd="despegar" data-base="${p.id}" data-type="${type}" data-n="${one}" data-role="antibuque" ${off}`) : '';
    return `<div class="th-row"><b>${PLATFORMS[type].name}</b><span>${free} listos${shut && p.closedUntil <= w.t ? ', pista corta' : ''}</span></div><div class="th-grid two">${btn(`Despegar ${one}`, `data-cmd="despegar" data-base="${p.id}" data-type="${type}" data-n="${one}" ${off}`)}${btn('Patrulla fija', `data-cmd="mision" data-base="${p.id}" data-type="${type}" data-n="${one}" ${off}`)}${anti}${p.side === 'tw' && !p.port && !p.road && p.id !== w.refuge && !p.ally && ['f16v', 'fck1'].includes(type) ? btn(w.refuge === 'tinian' ? 'Trasladar a Tinian' : 'Trasladar a Hualien', `data-cmd="trasladar" data-base="${p.id}" data-type="${type}" data-n="${Math.min(4, free)}" ${off}`) : ''}</div>${ewGuide(type)}`;
  }).join('');
}
const until = (b, w) => b.closedUntil === Infinity ? 'cerrada por daños' : `cerrada ${hm((b.closedUntil - w.t) / 60)}`;
const deckInfo = p => `<dl>${p.closedUntil > T.w.t ? row(p.ship ? 'Cubierta' : 'Pista', `<b class="cn">${until(p, T.w)}</b>`) : ''}${p.closedUntil <= T.w.t && (p.cutUntil || 0) > T.w.t ? row('Pista', `<b class="am">dañada ${hm((p.cutUntil - T.w.t) / 60)}: solo cazas</b>`) : ''}${p.port ? '' : row('Combustible y repuestos', `${Math.max(0, p.fuel)} salidas`) + row('Entre salidas', `${p.turn} min`)}${Object.entries(p.arms || {}).map(([k, v]) => row(`${WEAPONS[k].name} en pañoles`, v)).join('')}</dl>`;
/** Enlace de una unidad: solo se muestra si está cortado. */
const linkText = p => { const c = T.w.war && cutBy(cutters(T.w, me() === 'tw' ? 'cn' : 'tw'), p); return c ? row('Enlace', '<b class="cn">cortado: ve y tira sola</b>') : ''; };
/** Radar de una unidad: apagado, dañado o interferido. */
function radarText(p, pl) {
  if (!pl.radarKm) return 'no tiene';
  if (p.radarOut) return `<b class="cn">destruido, repuesto en ${hm((p.radarOut - T.w.t) / 60)}</b>`;
  if (p.quiet) return '<b class="am">callado por un antirradiación</b>';
  const j = T.w.war && jamState(T.w, p);
  return p.radar ? `<b class="am">emitiendo</b>${j && j.left < 0.9 ? `<br><b class="cn">interferido desde ${j.brg}°: ve al ${Math.round(j.left * 100)} %</b>` : ''}` : 'apagado';
}

const missileButtons = target => [['df15', 'DF-15'], ['df16', 'DF-16'], ['cj10', 'CJ-10'], ['pch191', 'PCH-191']].map(([k, n]) => btn(`${n} (${T.w.stock[k] || 0})`, `data-cmd="misil" ${target} data-weapon="${k}" ${T.w.stock[k] ? '' : 'disabled'}`)).join('');
function unitPanel() {
  const w = T.w, s = T.sel;
  const p = position(s);
  if (!s || !p) return '<p class="th-dim">Tocá una unidad, base, contacto o informe en la carta.</p><p class="th-dim">Celeste: propias. Coral: chinas. Amarillo: sin identificar o informes.</p>';
  if (T.group.length > 1) {
    const us = w.units.filter(u => T.group.includes(u.id)), count = {};
    for (const u of us) count[platform(u).name] = (count[platform(u).name] || 0) + 1;
    return `<h5 class="${me()}">${us.length} unidades elegidas</h5><dl>${Object.entries(count).map(([n, k]) => row(n, k)).join('')}</dl>
      <div class="th-grid">${[['mover', 'Mover'], ['patrulla', 'Patrullar'], ['seguir', 'Seguir'], ['escoltar', 'Escoltar']].map(([k, n]) => btn(n, `data-cmd="${k}"`, T.pending?.kind === k)).join('')}${btn('A la base', 'data-cmd="volver"')}${btn('Encender radares', 'data-cmd="gradar" data-on="1"')}${btn('Apagar radares', 'data-cmd="gradar" data-on="0"')}</div>
      <p class="th-dim">Clic derecho: en el mar, van en formación; sobre un contacto, lo siguen (en guerra, los aviones con antibuque atacan buques); sobre un buque propio, lo escoltan.</p>`;
  }
  if (s.type === 'unit') {
    const own = p.side === me() ? 'tw' : 'cn';
    const pl = platform(p), f = fuelState(w, p), site = pl.kind === 'site';
    const orders = { mover: 'en tránsito', patrulla: 'patrullando', seguir: 'siguiendo un contacto', escoltar: 'escoltando', atacar: 'atacando', sead: 'atacando un radar', volver: 'volviendo' };
    return `<h5 class="${p.side}">${esc(p.name)}</h5><p class="th-dim">${pl.role}${p.troops !== undefined ? ` · ${p.troops} batallones a bordo` : ''}</p><dl data-own="${own}">
      ${site ? '' : row('Rumbo', `${Math.round(p.hdg)}°`) + row('Velocidad', `${Math.round(p.kmh)} km/h`) + row('Autonomía', `${hm(f.left)} de ${hm(f.total)}`) + row('Orden', orders[p.order?.kind] || 'sin orden')}
      ${row('Radar', radarText(p, pl))}${pl.jam || pl.comms ? row(pl.comms ? 'Corta comunicaciones' : 'Interferencia', w.war ? p.jam ? '<b class="am">emitiendo</b>' : 'apagada' : 'solo en guerra') : ''}${linkText(p)}${row('Armas', ammoText(p))}${p.rearm ? row('Recarga', `lista en ${hm((p.rearm - w.t) / 60)}`) : ''}${w.war && pl.kind !== 'air' ? row('Daño', p.hp >= (p.full_hp ??= p.hp) ? 'ninguno' : `<b class="cn">queda ${Math.round(100 * p.hp / p.full_hp)} %</b>`) : ''}</dl>
      <div class="th-grid">${site || p.convoy || p.troops !== undefined ? '' : btn('Mover', 'data-cmd="mover"', T.pending?.kind === 'mover') + btn('Patrullar', 'data-cmd="patrulla"', T.pending?.kind === 'patrulla') + btn('Seguir', 'data-cmd="seguir"', T.pending?.kind === 'seguir') + (pl.kind === 'sea' ? btn('Escoltar', 'data-cmd="escoltar"', T.pending?.kind === 'escoltar') : '') + btn(pl.kind === 'air' ? 'A la base' : 'A puerto', 'data-cmd="volver"')}${pl.radarKm && !p.convoy ? btn(p.radar ? 'Apagar radar' : 'Encender radar', `data-cmd="radar" ${p.radarOut ? 'disabled' : ''}`) : ''}${(pl.jam || pl.comms) && w.war ? btn(p.jam ? 'Dejar de interferir' : 'Interferir', 'data-cmd="interferir"') : ''}</div>${deckOf(w, p) ? `<h5>Grupo aéreo</h5>${deckInfo(deckOf(w, p))}${airRows(deckOf(w, p))}` : ''}${p.convoy ? '<p>Mercante: sigue solo hacia puerto. Ponele una escolta.</p>' : ''}
      <p class="th-dim">${pl.kind === 'sub' ? 'Cuanto más despacio va, más oye y menos se lo oye.' : 'Con el radar encendido ves más, y ellos te oyen de más lejos.'}</p>${ewGuide(p.type)}${dataSheet(p.type)}`;
  }
  if (s.type === 'site') return `<h5 class="tw">${esc(p.name)}</h5><p class="th-dim">${PLATFORMS[p.type].role} · posición conocida</p><p>${p.type === 'costaTW' ? 'Les tira misiles a tus buques.' : p.type === 'samTW' ? 'Derriba tus aviones y parte de tus misiles.' : 'Le muestra tus aviones a Taiwán.'} Si la destruís, lo confirma el satélite en la pasada siguiente (cada 3 h).</p><h5>Lanzar misiles</h5><div class="th-grid">${missileButtons(`data-site="${p.id}"`)}</div>${p.type === 'costaTW' ? '' : `<h5>Cegarlo</h5><div class="th-grid">${btn('Mandar J-16D con antirradiación', `data-cmd="sead" data-site="${p.id}"`)}</div>`}`;
  if (s.type === 'base' && p.side !== me()) {
    if (me() !== 'cn') return `<h5 class="cn">${esc(p.name)}</h5><p class="th-dim">Base china. Sus aviones se ven cuando despegan.</p>`;
    const strikes = [['pista', 'Misiles contra la pista'], ['aviones', 'Misiles contra los aviones']].map(([a, n]) => `<h5>${n}</h5><div class="th-grid">${missileButtons(`data-base="${p.id}" data-aim="${a}"`)}</div>`).join('');
    return `<h5 class="tw">${esc(p.name)}</h5><p class="th-dim">objetivo taiwanés</p><dl>${row('Pista', p.closedUntil > w.t ? `cortada ${hm((p.closedUntil - w.t) / 60)}` : 'operativa')}${row('Impactos recibidos', p.hits)}</dl>${w.war ? strikes : ''}`;
  }
  if (s.type === 'base') {
    return `<h5 class="${p.side}">${esc(p.name)}</h5><p class="th-dim">${p.ship ? 'portaaviones' : p.port ? 'puerto: los buques reabastecen acá' : p.road ? 'tramo de ruta preparado: pocos recursos, para aterrizar si cortan las otras pistas' : 'base aérea'}</p>${deckInfo(p)}${airRows(p)}`;
  }
  if (s.type === 'track') {
    const own = w.units.filter(u => u.side === me() && platform(u).kind !== 'site').sort((a, b) => distKm(a, p) - distKm(b, p))[0];
    return `<h5 class="${p.side && p.side !== me() ? 'cn' : 'unk'}">${p.code} · ${esc(p.label || (p.kind === 'air' ? 'aeronave' : p.kind === 'sub' ? 'submarino' : 'buque'))}</h5><p class="th-dim">${LEVELS[p.level]}</p><dl>
      ${row('Último dato', w.t - p.seen < 60 ? 'ahora' : `hace ${hm((w.t - p.seen) / 60)}`)}${row('Fuente', p.how)}${p.only ? row('Enlace', '<b class="cn">cortado: solo le tira quien lo ve</b>') : ''}${row('Error', `±${Math.max(1, Math.round(p.err))} km`)}${row('Rumbo', p.how === 'escucha' ? 'no se sabe' : `${Math.round(p.hdg)}°`)}${row('Velocidad', p.kmh == null ? 'no se sabe' : `${Math.round(p.kmh)} km/h`)}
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
    if (u.side !== me()) continue;
    for (const [k, v] of Object.entries(u.ammo)) {
      const wp = WEAPONS[k];
      if (v <= 0 || !canHit(wp, tr.kind) || distKm(u, tr) > wp.km) continue;
      const n = Math.min(v, wp.cls === 'ashm' ? 4 : 2);
      out.push(btn(`${esc(u.name.split(' (')[0])}: ${n} ${wp.name}`, `data-cmd="disparar" data-unit="${u.id}" data-id="${id}" data-weapon="${k}" data-n="${n}"`));
    }
  }
  return `<h5>Disparar</h5>${tr.side && tr.side !== me() && tr.side !== 'nt' ? '' : '<p class="cn">No está identificado: podría ser civil o neutral.</p>'}<div class="th-grid">${out.join('') || '<span class="th-dim">Nadie lo tiene a tiro.</span>'}${surface ? btn('Mandar ataque aéreo', `data-cmd="ataque" data-id="${id}"`) : ''}${surface && me() === 'cn' && T.w.stock.df21d ? btn(`DF-21D (${T.w.stock.df21d})`, `data-cmd="balistico" data-id="${id}"`) : ''}</div>`;
}

/** Qué causó las pérdidas y qué se puede aprender. */
function why(w) {
  const l = lessons(w), g = causes(w);
  return (g.length ? `<h5>Qué lo causó</h5>${g.map(x => `<div class="th-row"><span class="${x.side}">${x.title}</span><span>${x.rows.slice(0, 3).map(([k, n]) => `${esc(k)} ${n}`).join(' · ')}</span></div>`).join('')}` : '') + (l.length ? `<h5>Para la próxima</h5>${l.map(t => `<p>${esc(t)}</p>`).join('')}` : '');
}

/** Parte de cierre: objetivos de la misión (o pérdidas, en la práctica libre). */
function report() {
  const w = T.w, L = w.losses, def = MISSIONS[w.mission], cnDef = CHINA[w.mission] || (FREE[w.mission]?.goals.length ? FREE[w.mission] : null);
  const line = (k, a, b) => `<div class="th-row"><span>${k}</span><span><b class="tw">${a}</b> · <b class="cn">${b}</b></span></div>`;
  const again = '<button class="th-btn" id="thOk">Ver el mapa</button><button class="th-btn" id="thMenu">Menú</button>';
  let head = '', foot = again;
  if (def || cnDef) {
    const e = evaluate(w);
    head = `<p><b class="${e.passed ? 'ok' : 'cn'}">${e.passed ? 'Misión cumplida.' : 'Misión no cumplida.'}</b></p>` + e.goals.map(([g, ok, now]) => `<div class="th-row"><span>${ok ? '✓' : '✗'} ${g}</span><span class="${ok ? 'ok' : 'cn'}">${now}</span></div>`).join('');
    if (direct(w) && e.passed) head += '<p class="am"><b>★ Mando directo:</b> la cumpliste sin automatismos.</p>';
    if (cnDef) foot = `<button class="th-btn on" data-mode="${w.mission}">Jugar de nuevo</button>` + again;
    else {
      T.camp = carryOver(T.camp, w); saveCamp();
      const next = Object.entries(MISSIONS).find(([, m]) => m.n === T.camp.next);
      head += status() + (T.camp.ending ? ending() : e.passed || w.n >= 6 ? (e.passed ? '' : '<p>La guerra sigue, con las consecuencias.</p>') : '<p>Podés reintentar como estabas antes, o seguir con las pérdidas y el golpe al ánimo.</p>');
      foot = (T.camp.ending ? '' : next && (e.passed || w.n >= 6) ? `<button class="th-btn on" data-mode="${next[0]}">Siguiente: ${next[1].title}</button>` : `<button class="th-btn on" data-mode="${w.mission}">Reintentar</button>${w.n === T.camp.next ? '<button class="th-btn" id="thAccept">Seguir igual</button>' : ''}`) + again;
    }
  }
  q('#thModal').hidden = false;
  q('#thModal').innerHTML = `<div class="th-panel"><h4>Parte final</h4><div class="th-body">${head}<p class="th-dim">Celeste: Taiwán y aliados. Coral: China. Cifras reales, ya sin niebla de guerra.</p>
    ${line('Aviones perdidos en el aire', L.tw.air, L.cn.air)}${line('Aviones perdidos en tierra', L.tw.ground, L.cn.ground)}${line('Buques perdidos', L.tw.ships, L.cn.ships)}${line('Radares y baterías destruidos', L.tw.sites, L.cn.sites)}${line('Misiles disparados', L.tw.fired, L.cn.fired)}
    ${why(w)}
    <p>Misiles interceptados: ${L.intercepted}. Víctimas civiles: ${L.civil}.</p>${w.war ? '<p class="th-dim">Las probabilidades de impacto son estimaciones del juego: sirven para comparar decisiones, no para predecir.</p>' : ''}
    <div class="th-grid two">${foot}</div></div></div>`;
}

const TABS = [['parte', 'Parte'], ['intel', 'Inteligencia'], ['misiones', 'Misiones'], ['aliados', 'Aliados']];
/** Consejos del oficial de guardia, con su botón. */
const guard = w => w.over ? '' : `<h5>Oficial de guardia</h5>${advice(w).map(a => `<div class="th-row th-advice"><span>${esc(a.text)}</span>${a.label ? btn(a.label, Object.entries(a.data || {}).map(([k, v]) => `data-${k}="${v}"`).join(' ')) : ''}</div>`).join('')}`;
function tabBody() {
  const w = T.w;
  if (T.tab === 'parte') return w.log.slice(-60).reverse().map(l => `<div class="th-log ${l.level}"><b>${clockText(l.t)}</b> ${esc(l.text)}</div>`).join('');
  if (T.tab === 'intel') {
    const list = w.reports.filter(r => r.arrived).slice(-30).reverse();
    return `<p class="th-dim">Letra: cuánto se confía en la fuente (A a E). Un informe puede llegar tarde, con error o ser falso.</p>` + (list.length ? list.map(r => `<div class="th-row"><button class="th-link" data-sel="report:${r.id}">${r.grade} · ${esc(SOURCES[r.src].name)}</button><span class="${r.status === 'confirmado' ? 'ok' : r.status === 'descartado' ? 'cn' : 'am'}">${r.status}</span></div><div class="th-dim">${esc(r.text)}</div>`).join('') : '<p class="th-dim">Todavía no llegó ningún informe.</p>');
  }
  if (T.tab === 'misiones') {
    const bases = w.bases.filter(b => b.side === me());
    const def = MISSIONS[w.mission] || CHINA[w.mission] || FREE[w.mission];
    const goals = def.goals.length ? `<h5>${def.title}</h5>` + evaluate(w).goals.map(([g, ok, now]) => `<div class="th-row"><span>${g}</span><span class="${ok ? 'ok' : 'am'}">${now}</span></div>`).join('') + `<p class="th-dim">Quedan ${hm(Math.max(0, w.hours * 60 - w.t / 60))}. ${MISSIONS[w.mission] ? `Reserva de gas: ${T.camp.gas.toFixed(1)} días.` : ''}</p>` : '';
    const front = w.landing ? '<h5>Frente terrestre</h5>' + w.landing.beaches.map(b => `<div class="th-row"><b>${b.name}</b><span class="${b.cn > 0 ? 'cn' : 'ok'}">casilla ${b.cells} de ${MAX_CELLS}</span></div><div class="th-row"><span class="th-dim">China ${b.cn.toFixed(1)} · Taiwán ${b.tw.toFixed(1)} batallones</span>${me() === 'tw' ? btn('Mandar 2 de reserva', `data-cmd="reserva" data-beach="${b.id}" ${w.landing.reserve < 2 ? 'disabled' : ''}`) : ''}</div>`).join('') + `<p class="th-dim">${me() === 'tw' ? `Reserva: ${w.landing.reserve} batallones, ${w.landing.moving.length * 2} en camino. ` : ''}Embarcados hundidos: ${w.landing.sunk}.</p>` : '';
    const deck = w.bases.some(b => b.ship && b.side === me()), wing = btn('Grupo aéreo solo', 'data-auto="wing" title="El portaaviones mantiene patrullas, intercepta y ataca sin que se lo pidas"', w.auto.wing), hunt = btn('Submarinos cazan solos', 'data-auto="hunt" title="Siguen al buque detectado más cercano"', w.auto.hunt);
    const d1 = direct(w), hot = autoKeys(w).some(k => w.auto[k]);
    const medal = d1 === null ? '' : `<div class="th-row"><span><b class="${d1 ? 'am' : 'th-dim'}">★ Mando directo</b><br><span class="th-dim">${!d1 ? 'Esta vez no: usaste automatismos.' : hot ? `Cumplí la misión sin automatismos. Tenés ${hm(Math.max(0, (DIRECT.grace - w.t) / 60))} para apagarlos.` : 'En juego: vas sin automatismos.'}</span></span>${d1 && hot ? '<button class="th-btn" id="thManual">Todo a mano</button>' : ''}</div>`;
    const autos = `<h5>Que se maneje solo</h5><div class="th-grid two">${btn('Alerta de reacción', 'data-auto="qra" title="Salen cazas solos a identificar lo que cruza la línea media"', w.auto.qra)}${btn('Escolta automática', 'data-auto="escort" title="Cada mercante recibe el buque libre más cercano"', w.auto.escort)}${btn('Caza antisubmarina', 'data-auto="asw" title="El medio con torpedos más cercano va a cada contacto submarino"', w.auto.asw)}${w.war ? btn('Ataque antibuque solo', 'data-auto="strike" title="Los F-16V salen solos contra la flota que se vea"', w.auto.strike) : ''}${w.war ? btn('Radares se callan solos', 'data-auto="emcon" title="Apagan cinco minutos cuando un misil antirradiación está cerca"', w.auto.emcon) : ''}${deck ? wing : ''}${w.landing ? btn('Reserva sola', 'data-auto="reserve" title="La reserva va a la playa más apretada"', w.auto.reserve) : ''}${w.mission === 'm5' ? btn('Retener mercantes', 'data-cmd="retener" title="Esperan antes del campo minado"', w.convoy.hold) : ''}</div>${medal}`;
    return goals + guard(w) + front + (me() === 'tw' ? autos : `<h5>Que se maneje solo</h5><div class="th-grid two">${w.mission === 'c1' ? btn('Inspección sola', 'data-auto="inspect" title="Los guardacostas buscan solos mercantes sin escolta"', w.auto.inspect) : hunt}${deck ? wing : ''}</div>`) + `<h5>Patrullas</h5><p class="th-dim">Una patrulla fija releva sola mientras la base tenga aviones y combustible.</p>` + w.missions.map(m => `<div class="th-row"><b>${esc(m.name)}</b><span class="${m.failed ? 'cn' : 'ok'}">${m.failed ? 'descubierta' : 'en marcha'}</span></div><div class="th-row"><span class="th-dim">${PLATFORMS[m.type].name} ×${m.n} desde ${esc(baseById(w, m.baseId).name)}</span>${btn('Terminar', `data-cmd="finmision" data-id="${m.id}"`)}</div>`).join('') +
      '<h5>Bases y puertos</h5>' + bases.map(b => `<div class="th-row"><button class="th-link" data-sel="base:${b.id}">${esc(b.name)}</button><span>${b.port ? 'puerto' : `${b.fuel} salidas`}</span></div>`).join('') +
      (w.war && me() === 'tw' ? '<h5>Depósito de munición</h5><dl>' + Object.entries(w.depot).map(([k, v]) => row(WEAPONS[k].name, v < 8 ? `<b class="cn">${v}</b>` : v)).join('') + '</dl><p class="th-dim">Las baterías recargan en su lugar (2 h); los buques, en puerto (8 h). Se repone una parte entre misiones.</p>' : '') +
      '<h5>Guardia</h5><dl>' + row('Cruces de la línea media', w.stats.intrusions) + row('Contactos enemigos identificados', w.stats.identified) + row('Salidas voladas', w.stats.sorties) + row('Informes confirmados / falsos', `${w.stats.reportsTrue} / ${w.stats.reportsFalse}`) + '</dl>';
  }
  if (me() === 'cn') return '<p class="th-dim">Jugando como China no sabés qué habla Taiwán con sus aliados.</p>';
  const here = w.bases.some(b => b.ally);
  return `${MISSIONS[w.mission] ? status() : ''}<h5>Estados Unidos</h5><p>Intercambio actual: <b class="am">nivel ${w.us.sharing} de 3</b>.<br>${SHARING[w.us.sharing]}</p><div class="th-grid two">${btn('Pedir más datos', 'data-cmd="pedir"')}</div>
    <p class="th-dim">No sabés si EE. UU. va a intervenir. Las señales públicas y las reservadas pueden contradecirse.</p>` +
    w.log.filter(l => l.level === 'politica').slice(-8).reverse().map(l => `<div class="th-log politica"><b>${clockText(l.t)}</b> ${esc(l.text)}</div>`).join('') +
    `<h5>Japón y Filipinas</h5><p class="th-dim">${here ? 'Prestan bases: tenés cazas F-35A y P-8A en Kadena, baterías antibuque en Ishigaki y Batanes, y una escuadra japonesa al este de Taiwán (destructor Aegis, fragata y submarino). Están en la carta y los manejás vos.' : T.camp?.japan ? 'Aceptaron prestar bases. Si EE. UU. entra en la guerra, vas a ver fuerzas en Okinawa, Ishigaki y Batanes, y buques japoneses.' : 'Todavía no prestan bases.'}</p>`;
}

function renderPanels() {
  put('#thUnit', unitPanel());
  put('#thTabs', TABS.map(([k, n]) => btn(n, `data-tab="${k}"`, T.tab === k)).join(''));
  put('#thTab', tabBody());
  q('#thSound').textContent = soundOn() ? 'Sonido: sí' : 'Sonido: no';
  const shown = Math.max(0, T.w.t - STEP + STEP * frac());
  q('#thClock').textContent = clockText(shown) + (T.rate && T.rate <= 60 ? ':' + String(Math.floor(shown % 60)).padStart(2, '0') : '');
  q('#thPace').textContent = T.rate ? PACE[T.rate] : 'en pausa';
  const def = MISSIONS[T.w.mission];
  q('#thAct').textContent = def ? `Misión ${def.n} · ${def.title}` : (FREE[T.w.mission] || CHINA[T.w.mission]).title;
  const roe = q('#thRoe'); roe.hidden = !T.w.war; roe.textContent = `Armas ${T.w.roe[me()]}`; roe.classList.toggle('on', T.w.roe[me()] === 'libres');
}

const ACTS = { 1: 'Zona gris', 3: 'Bloqueo', 6: 'Islas externas', 8: 'Golpe de misiles', 10: 'Desembarco', 13: 'Guerra ampliada' };
/** Botón para volver a la misión en curso, si hay una. */
function resumable() {
  const w = T.playing && !T.w.over && !T.tut ? T.w : loadWorld(stored(GAME));
  if (!w) return '';
  const def = MISSIONS[w.mission] || CHINA[w.mission] || FREE[w.mission];
  return `<div class="th-row th-resume"><span><b class="am">En curso: ${def.title}</b><br><span class="th-dim">${clockText(w.t)}${w.hours ? ` · quedan ${hm(Math.max(0, w.hours * 60 - w.t / 60))}` : ''}</span></span><button class="th-btn on" id="thResume">Continuar</button></div>`;
}
function help() {
  const c = T.camp;
  const card = ([key, m]) => `${ACTS[m.n] ? `<h5>${ACTS[m.n]}</h5>` : ''}<div class="th-row"><span><b class="am">${m.n}. ${m.title}</b> ${c.failed?.includes(key) ? '<span class="cn">✗</span>' : c.done.includes(key) ? '<span class="ok">✓</span>' : ''}${c.direct?.includes(key) ? ' <span class="am" title="Mando directo: cumplida sin automatismos">★</span>' : ''}${m.n === c.next && !c.ending ? `<br><span class="th-dim">${m.brief}<br>Objetivos: ${m.goals.join(' · ')}</span>` : ''}</span><button class="th-btn${m.n === c.next && !c.ending ? ' on' : ''}" data-mode="${key}" ${m.n > c.next || (c.ending && !c.done.includes(key)) ? 'disabled' : ''}>Jugar</button></div>`;
  const china = ([key, m]) => `<div class="th-row"><span><b class="cn">${m.title}</b><br><span class="th-dim">${m.brief}<br>Objetivos: ${m.goals.join(' · ')}</span></span><button class="th-btn" data-mode="${key}">Jugar</button></div>`;
  q('#thModal').hidden = false;
  q('#thModal').innerHTML = `<div class="th-panel"><h4>Estrecho 2027 · escenario ficticio</h4><div class="th-body">
    <p>El <b>oficial de guardia</b> (pestaña Misiones) te dice qué conviene hacer y te deja el botón listo. Los automatismos arrancan prendidos: apagá el que quieras manejar vos. Cumplir una misión sin ninguno da la distinción <b class="am">★ Mando directo</b>.</p>
    <p>Tocá una <b>base</b> (triángulo) para despegar o armar patrullas, una <b>unidad</b> para darle órdenes y, en combate, un <b>contacto</b> para dispararle. Espacio pausa; 1 a 5 cambian la velocidad.</p>
    <p><button class="th-btn on" id="thTutGo">Tutorial: aprender en 5 minutos</button></p>
    <p class="am">Campaña: mandás las fuerzas de Taiwán.</p>${status()}${c.ending ? ending() : ''}${resumable()}${Object.entries(MISSIONS).map(card).join('')}
    <h5>Jugar como China</h5>${Object.entries(CHINA).map(china).join('')}
    <h5>Práctica libre</h5><div class="th-grid two"><button class="th-btn" data-mode="gris">${FREE.gris.title}</button><button class="th-btn" data-mode="guerra">${FREE.guerra.title}</button></div><div class="th-row"><span><b class="tw">${FREE.pacifico.title}</b><br><span class="th-dim">${FREE.pacifico.brief}<br>Objetivos: ${FREE.pacifico.goals.join(' · ')}</span></span><button class="th-btn" data-mode="pacifico">Jugar</button></div>
    <button class="th-btn" id="thReset">Empezar la campaña de cero</button>
    <p class="th-dim">Cantidades simplificadas. Muchos alcances, el frente terrestre y todas las probabilidades de impacto son estimaciones. La campaña y la misión en curso se guardan solas en este navegador.</p></div></div>`;
}

function loop(now) {
  if (!T.open) return;
  const dt = Math.min(0.1, (now - T.last) / 1000); T.last = now; T.frame++;
  if (T.playing && now - (T.saved || 0) > 5000) { T.saved = now; saveGame(); }
  if (T.rate && q('#thModal').hidden) {
    T.carry += dt * T.rate;
    if (T.carry >= STEP) {
      // el último paso va aparte para poder dibujar entre su principio y su final
      const extra = (Math.floor(T.carry / STEP) - 1) * STEP;
      let done = extra ? advance(T.w, extra, T.autopause) : 0;
      if (!T.w.over && !(T.autopause && T.w.events.length)) { snapshot(T.w); done += advance(T.w, STEP, T.autopause); }
      T.carry = Math.min(STEP, T.carry - done);
      if (T.w.events.length) play((T.w.events.find(e => e.kind === 'misiles' || e.kind === 'perdida') || T.w.events[0]).kind);
      if (T.autopause && T.w.events.length) { const ev = T.w.events[0]; setRate(0); if (ev.kind === 'contacto' || ev.kind === 'intrusion') select({ type: 'track', id: ev.ref }); else if (ev.kind === 'base') select({ type: 'base', id: ev.ref }); else if (ev.kind === 'desembarco') { T.tab = 'misiones'; T.html = {}; } }
      if (T.w.over && !T.reported) { T.reported = true; setRate(0); saveGame(); report(); }
      T.w.events.length = 0;
    }
    if (T.group.length) T.group = T.group.filter(id => unitById(T.w, id));
    if (T.group.length && !position(T.sel)) selectGroup(T.group);
    if (T.sel && !position(T.sel)) select(null);
  }
  between(T.w, frac(), drawAll);
  if (T.tut && STEPS[T.tut.i].done(T, T.tut.base)) { T.tut.i++; T.tut.base = baseline(T); showTutorial(); }
  if (T.frame % 8 === 0 || !T.html['#thUnit']) renderPanels();
  requestAnimationFrame(loop);
}

function restart(seed) {
  T.seed = seed ?? (Math.floor(Math.random() * 1e9) || 1);
  T.camp ||= loadCamp();
  T.w = newGame(T.seed); T.playing = false; T.tut = null; T.group = []; T.carry = 0; showTutorial();
  Object.assign(T, { sel: null, html: {}, view: { ...START_VIEW }, tab: 'parte', reported: false });
  setPending(null); setRate(0); help();
}

function close() { saveGame(); T.open = false; root.hidden = true; onClosed(); }

/** Abre la campaña. La primera vez crea la partida. */
export function openTheater(seed) {
  if (!root) build();
  root.hidden = false; T.open = true;
  if (!T.w || seed !== undefined) restart(seed); else if (!T.playing) help();
  T.last = performance.now(); T.html = {};
  requestAnimationFrame(loop);
}
let onClosed = () => { };
/** Qué hacer al salir de la campaña (ui/home.js: volver al menú). */
export function setTheaterClosed(fn) { onClosed = fn; }
/** Acceso para pruebas en el navegador. */
export const theaterDebug = { T, select, setRate };
