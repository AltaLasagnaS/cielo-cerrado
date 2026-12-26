// @ts-check
// Guardar y retomar una partida a medias: el mundo es datos planos, salvo el azar y las pistas (Map).
import { seeded } from '../../util/rng.js';

/** Subirla cuando cambie la forma del mundo: las partidas viejas se descartan en vez de romperse. */
export const SAVE_VERSION = 1;

/** @param {any} w @returns {string} */
export function saveWorld(w) {
  const { rng, tracks, ...rest } = w;
  return JSON.stringify({ v: SAVE_VERSION, rng: rng.state(), tracks: { tw: [...tracks.tw], cn: [...tracks.cn] }, w: rest });
}

/** @param {string | null} text @returns {any} el mundo, o null si no se puede leer */
export function loadWorld(text) {
  try {
    const d = JSON.parse(text || 'null');
    if (!d || d.v !== SAVE_VERSION || !Array.isArray(d.w?.units)) return null;
    return { ...d.w, rng: seeded(d.rng), tracks: { tw: new Map(d.tracks.tw), cn: new Map(d.tracks.cn) } };
  } catch { return null; }
}
