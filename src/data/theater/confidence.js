// @ts-check
// Qué tan confiable es cada dato de Estrecho 2027. Regla: lo que no lleva etiqueta es estimación del juego.
import { PLATFORMS } from './platforms.js';
import { WEAPONS } from './weapons.js';

/** Datos de cada plataforma que usa el motor. */
export const FIELDS = { kmh: ['Velocidad de crucero', 'km/h'], max: ['Velocidad máxima', 'km/h'], h: ['Autonomía', ''], radarKm: ['Alcance de radar', 'km'], rcs: ['Eco de radar', 'm²'], sonarKm: ['Alcance de sonar', 'km'], jam: ['Alcance de interferencia', 'km'], comms: ['Corta comunicaciones hasta', 'km'] };
export const CONF_TXT = { pub: 'ficha pública', res: 'resumen, sin verificar al pie', est: 'estimación del juego' };

/** Datos de una plataforma con su confianza: [clave, nombre, valor, unidad, confianza]. */
export function dataOf(id) {
  const p = PLATFORMS[id];
  return Object.entries(FIELDS).filter(([k]) => p[k]).map(([k, [name, unit]]) => [k, name, p[k], k === 'h' ? (p.kind === 'air' ? 'h' : 'días') : unit, p.conf[k] || 'est']);
}

/** Cuántos datos hay de cada nivel de confianza en todas las plataformas. */
export function tally() {
  const n = { pub: 0, res: 0, est: 0 };
  for (const id of Object.keys(PLATFORMS)) for (const d of dataOf(id)) n[d[4]]++;
  return n;
}
export const weaponConf = id => CONF_TXT[WEAPONS[id].conf];
