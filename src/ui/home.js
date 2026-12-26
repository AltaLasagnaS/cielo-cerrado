// @ts-check
// Menú de entrada: reúne el simulador, las campañas y la ayuda. Se puede entrar directo con #ucrania, #kiev, #odesa o #estrecho.
import { S } from '../sim/state.js';
import { $ } from './dom.js';
import { updatePlay } from './controls.js';
import { openCurrentCampaign, campaignBlocks } from './campaign.js';
import { openKyiv, kyivBattle } from './kyiv.js';
import { openTheater, setTheaterClosed } from './theater/index.js';

const go = {
  ucrania: () => { },
  odesa: openCurrentCampaign,
  kiev: () => { if (kyivBattle() || !campaignBlocks('abrir otra campaña')) openKyiv(); },
  estrecho: () => openTheater(),
  academia: () => { /** @type {HTMLElement} */ (document.querySelector('.tabs [data-tab="edu"]')).click(); },
  ayuda: () => $('#helpBtn').click(),
};

function enter(where) { $('#home').hidden = true; go[where](); }

/** Abre el menú; si había una corrida en marcha, la pausa. */
export function openHome() {
  if (S.running) { S.running = false; updatePlay(); }
  $('#home').hidden = false; $('#simBtn').focus();
}

export function initHome() {
  $('#home').onclick = e => { const b = /** @type {HTMLElement} */ (e.target).closest('[data-go]'); if (b) enter(/** @type {HTMLElement} */ (b).dataset.go); };
  // con el menú abierto, los atajos del simulador de abajo no deben actuar
  $('#home').addEventListener('keydown', e => { if (e.key !== 'Tab') e.stopPropagation(); });
  $('#menuBtn').onclick = openHome;
  setTheaterClosed(openHome);
  const direct = window.location.hash.slice(1);
  if (Object.hasOwn(go, direct)) enter(direct); else openHome();
}
