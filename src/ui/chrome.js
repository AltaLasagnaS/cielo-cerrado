// @ts-check
// Marco de la interfaz: menús desplegables, capas del mapa, secciones plegables y el botón de ayudas.
import { S } from '../sim/state.js';
import { draw } from '../render/draw.js';
import { $ } from './dom.js';
import { schedCov } from './coverage.js';

/** Secciones de los paneles que arrancan plegadas (por su título). */
const folded = new Set(['Rusia', 'Sensores', 'Mando y control', 'Clima', 'Cobertura de radar']);
const title = h => (h.firstChild?.textContent || '').trim();

/** Aplica el plegado a las secciones de un panel (se vuelven a dibujar seguido). */
function fold(body) {
  for (const h of body.querySelectorAll('.grp > h3')) {
    const closed = folded.has(title(h));
    h.parentElement.classList.toggle('folded', closed);
    h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0'); h.setAttribute('aria-expanded', String(!closed));
  }
}

export function initChrome() {
  for (const body of document.querySelectorAll('.tabbody')) {
    new window.MutationObserver(() => fold(body)).observe(body, { childList: true });
    fold(body);
    const toggle = e => {
      const t = /** @type {HTMLElement} */ (e.target), h = t.closest?.('.grp > h3');
      if (!h || t.closest('button')) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); e.stopPropagation();
      const k = title(h); if (folded.has(k)) folded.delete(k); else folded.add(k);
      fold(body);
    };
    body.addEventListener('click', toggle); body.addEventListener('keydown', toggle);
  }
  // menús: se cierran al tocar afuera, al elegir un comando o con Escape
  const menus = () => /** @type {NodeListOf<HTMLDetailsElement>} */ (document.querySelectorAll('details.menu'));
  document.addEventListener('pointerdown', e => { for (const m of menus()) if (!m.contains(/** @type {Node} */ (e.target))) m.open = false; }, true);
  $('#fileMenu').addEventListener('click', e => { if (/** @type {HTMLElement} */ (e.target).closest('.menubody .btn')) setTimeout(() => { /** @type {HTMLDetailsElement} */ ($('#fileMenu')).open = false; }, 0); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') for (const m of menus()) m.open = false; });
  $('#layersMenu').addEventListener('toggle', () => {
    const set = (id, v) => { /** @type {HTMLInputElement} */ ($(id)).checked = v; };
    set('#layCov', S.showCov); set('#layRings', S.rings); set('#layStr', S.strobes);
  });
  $('#layCov').onchange = e => { S.showCov = /** @type {HTMLInputElement} */ (e.target).checked; const o = /** @type {HTMLInputElement | null} */ ($('#optCov')); if (o) o.checked = S.showCov; if (S.showCov) schedCov(); draw(); };
  $('#layRings').onchange = e => { S.rings = /** @type {HTMLInputElement} */ (e.target).checked; draw(); };
  $('#layStr').onchange = e => { S.strobes = /** @type {HTMLInputElement} */ (e.target).checked; const o = /** @type {HTMLInputElement | null} */ ($('#optStr')); if (o) o.checked = S.strobes; draw(); };
  $('#layLegend').onchange = e => { $('#legend').hidden = !/** @type {HTMLInputElement} */ (e.target).checked; };
  $('#hintsBtn').onclick = () => { const on = document.body.classList.toggle('hints'); $('#hintsBtn').setAttribute('aria-pressed', String(on)); };
}
