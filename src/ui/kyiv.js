// @ts-check
// Campaña de Kiev en pantalla: preparación, ubicar la defensa en el mapa, la noche y el parte comparado con la real.
import { S } from '../sim/state.js';
import { step, startSim, runOver } from '../sim/engine.js';
import { newKyiv, nightOf, light, endingOf, supply, deploy, readPositions, closeNight, nextNight, validKyiv } from '../sim/kyiv/campaign.js';
import { SITES, SUPPLIES, NIGHTS } from '../data/kyiv/campaign.js';
import { DEFENSES } from '../data/index.js';
import { MAP, builtinMap } from '../physics/terrain.js';
import { setRandom, seeded } from '../util/rng.js';
import { esc } from '../util/format.js';
import { $ } from './dom.js';
import { openModal, closeModal } from './fichas.js';
import { applyMap, resetSim } from './app.js';
import { renderAll } from './panels/index.js';
import { markLogDirty } from './panels/results.js';
import { updatePlay } from './controls.js';
import { setMode, toast } from './modes.js';

const KEY = 'cielo-cerrado-kiev';
/** @type {any} */ let camp = load();
let battle = false, picks = /** @type {string[]} */ ([]);

function load() { try { const c = JSON.parse(window.localStorage.getItem(KEY) || 'null'); return validKyiv(c) ? c : null; } catch { return null; } }
function save() { try { window.localStorage.setItem(KEY, JSON.stringify(camp)); } catch { /* sin almacenamiento: dura hasta cerrar */ } }

/** ¿Hay una noche corriendo en el mapa? */
export const kyivBattle = () => battle;
/** ¿El jugador está ubicando su defensa? Deja de valer si carga otro escenario. */
export const kyivPlacing = () => !battle && !S.started && camp?.phase === 'map' && /** @type {any} */ (S.scen)?.campaign === 'kyiv';

const pct = v => Math.round(v * 100);
const bar = (v, label) => `<div class="kv-bar"><span>${label}</span><i><b style="width:${pct(v)}%" class="${v > 0.6 ? 'ok' : v > 0.25 ? 'mid' : 'low'}"></b></i><em>${v > 0 ? pct(v) + ' %' : 'destruida'}</em></div>`;
const steps = () => `<ol class="kv-steps">${NIGHTS.map(n => `<li class="${n.n < camp.n || camp.phase === 'end' ? 'done' : n.n === camp.n ? 'now' : ''}"><b>${n.n}</b>${esc(n.title)}</li>`).join('')}</ol>`;
const city = () => `<div class="kv-city"><div class="kv-light"><small>Luz en la ciudad</small><strong>${pct(light(camp))} %</strong></div><div>${SITES.map(s => bar(camp.sites[s.id] / s.hp, esc(s.short))).join('')}</div></div>`;
const ammo = () => `<table class="ctab"><tr><th>Medio</th><th>Disparos</th></tr>${camp.units.filter(u => DEFENSES[u.type].sam).map(u => `<tr><td>${esc(u.name)}</td><td>${u.free ? 'se repone' : u.ammo}</td></tr>`).join('')}</table>`;
const links = list => `<div class="src"><h3>Fuentes</h3><ul>${list.map(s => `<li><a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a></li>`).join('')}</ul></div>`;
const shell = body => `<header><div><span class="chip">Campaña</span><h2>Kiev: que no se corte la luz</h2></div><button class="btn x">Cerrar</button></header><div class="bd kv">${body}</div>`;

/** Abre la campaña en la pantalla que corresponda. */
export function openKyiv() {
  if (battle) { toast('La noche está en curso: seguila en el mapa.'); return; }
  if (!camp) return intro();
  if (camp.phase === 'plan') return plan();
  if (camp.phase === 'map') { if (!kyivPlacing()) toMap(); return; }
  if (camp.phase === 'report') return report();
  return finale();
}

function intro() {
  openModal(shell(`<p>Sos quien ubica la defensa aérea de Kiev. Son cinco noches que pasaron de verdad, entre octubre de 2022 y abril de 2024.</p>
    <ol class="kv-how"><li><b>Elegís</b> qué te mandan: misiles, reparaciones o gente. Nunca alcanza para todo.</li><li><b>Ubicás</b> cada batería en el mapa, sin saber por dónde vienen.</li><li><b>Ves la noche</b> y después la comparás con la real.</li></ol>
    <p>Lo que gastás hoy falta mañana. Ganás si al final la ciudad conserva la luz.</p>
    <p class="hint">Fechas y cantidades marcadas como publicadas tienen fuente. Rutas, posiciones, munición inicial, envíos y reparaciones son diseño del juego.</p>
    <div class="row"><button class="btn pri" id="kvNew">Empezar</button></div>`), openKyiv);
  $('#kvNew').onclick = () => { camp = newKyiv(1 + Math.floor(Math.random() * 99999)); picks = []; save(); openKyiv(); };
}

function plan() {
  const N = nightOf(camp);
  picks = picks.filter(p => N.offer.includes(p)).slice(0, N.picks);
  const left = N.picks - picks.length;
  openModal(shell(`${steps()}<h3>${esc(N.date)} · ${esc(N.title)}</h3><p>${esc(N.brief)}</p><p class="kv-think">${esc(N.think)}</p>
    <p><b>Se espera:</b> ${esc(N.attack)}.</p>${city()}
    ${N.picks ? `<h3>Elegí ${N.picks === 1 ? 'un envío' : N.picks + ' envíos'}</h3><div class="kv-picks">${N.offer.map(k => `<button class="kv-pick" data-pick="${k}" aria-pressed="${picks.includes(k)}"><b>${esc(SUPPLIES[k].name)}</b><span>${esc(SUPPLIES[k].why)}</span></button>`).join('')}</div>` : ''}
    <details class="kv-ammo"><summary>Munición que te queda</summary>${ammo()}</details>
    <div class="row"><button class="btn pri" id="kvMap" ${left ? 'disabled' : ''}>${left ? `Falta elegir ${left}` : 'Ubicar la defensa'}</button><button class="btn" id="kvQuit">Empezar de nuevo</button></div>`), openKyiv);
  document.querySelectorAll('[data-pick]').forEach(b => { /** @type {HTMLElement} */ (b).onclick = () => {
    const k = String(/** @type {HTMLElement} */ (b).dataset.pick);
    picks = picks.includes(k) ? picks.filter(p => p !== k) : [...picks, k].slice(-N.picks);
    const at = $('#sheet').scrollTop; plan(); $('#sheet').scrollTop = at; $(`[data-pick="${k}"]`).focus();
  }; });
  $('#kvMap').onclick = () => { camp = supply(camp, picks); picks = []; save(); toMap(); };
  $('#kvQuit').onclick = quit;
}
function quit() { if (window.confirm('¿Empezar de nuevo? Se pierde el avance de esta campaña.')) { camp = null; try { window.localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } intro(); } }

/** Despliega la defensa en el mapa para que el jugador la acomode. */
function toMap() {
  resetSim();
  if (MAP?.key !== 'kyiv') applyMap(builtinMap('kyiv'));
  deploy(camp);
  /** @type {HTMLSelectElement} */ ($('#view')).value = 'def';
  S.sel = null; S.multi = []; setMode('select');
  closeModal(); renderAll(); updatePlay();
  toast('Arrastrá las baterías y girá su sector. Cuando estés, tocá «Empezar la noche».');
}

export function kyivStart() {
  camp = readPositions(camp); save();
  deploy(camp, true);   // recién ahora se suma el ataque; la munición sale de la campaña y no de lo editado
  S.seed = null; setRandom(seeded(camp.seed * 7 + camp.n)); startSim();
  battle = true; S.sel = null; S.multi = []; S.running = true; S.auto = true;
  markLogDirty(); renderAll(); updatePlay();
}

export function kyivStep() {
  step(0.25);
  if (!runOver()) return S.running;
  S.running = false; battle = false; setRandom(null);
  camp = closeNight(camp); save(); updatePlay(); openKyiv();
  return false;
}

function compare(r, N) {
  const share = (a, b) => b ? Math.round(100 * a / b) : 0;
  return `<div class="kv-vs"><div><small>Tu noche</small><strong>${r.killed} de ${r.launched}</strong><span>${share(r.killed, r.launched)} % derribado</span></div><div><small>La real, según Ucrania</small><strong>${N.real.killed} de ${N.real.launched}</strong><span>${share(N.real.killed, N.real.launched)} % · ${esc(N.real.unit)}</span></div></div><p>${esc(N.real.text)}</p>`;
}
function report() {
  const N = nightOf(camp), r = camp.nights[camp.nights.length - 1], drop = pct(r.before) - pct(r.after);
  const spent = Object.entries(r.spent).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${esc(k)}: ${v}`).join(' · ');
  openModal(shell(`${steps()}<h3>Parte · ${esc(N.title)}</h3><p class="kv-think">${drop > 0 ? `La ciudad perdió ${drop} puntos de luz.` : 'Las centrales pasaron la noche sin daño nuevo.'}${r.lost.length ? ` Perdiste ${esc(r.lost.join(', '))}.` : ''}</p>
    ${compare(r, N)}${city()}<p><b>Lo que gastaste:</b> ${spent || 'nada'}.</p>
    <p class="hint">Hasta la próxima noche pasan meses: cada central en pie recupera un 15 % y los medios dañados se arreglan. Los misiles gastados no vuelven.</p>
    ${links(N.sources)}<div class="row"><button class="btn pri" id="kvNext">Noche ${camp.n + 1}</button></div>`), openKyiv);
  $('#kvNext').onclick = () => { camp = nextNight(camp); save(); openKyiv(); };
}

function finale() {
  const E = endingOf(camp), N = nightOf(camp), r = camp.nights[camp.nights.length - 1];
  openModal(shell(`${steps()}<h3>${esc(E[1])}</h3><p class="kv-think">${esc(E[2])}</p>${city()}
    <h3>Última noche · ${esc(N.title)}</h3>${compare(r, N)}
    <h3>Tu campaña</h3><table class="ctab"><tr><th>Noche</th><th>Derribado</th><th>Luz al terminar</th></tr>${camp.nights.map(x => `<tr><td>${esc(NIGHTS[x.n - 1].title)}</td><td>${x.killed} de ${x.launched}</td><td>${pct(x.after)} %</td></tr>`).join('')}</table>
    ${links(N.sources)}<div class="row"><button class="btn pri" id="kvAgain">Jugar de nuevo</button></div>`), openKyiv);
  $('#kvAgain').onclick = quit;
}
