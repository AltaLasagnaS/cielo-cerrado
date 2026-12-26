// @ts-check
// Munición de reposición de Taiwán para toda la campaña. Es una fracción jugable del arsenal: la prensa
// habla de ~1.000 Hsiung Feng y de los primeros 100 Harpoon costeros de 400 (docs/taiwan/INVESTIGACION.md §8).
export const DEPOT = { harpoon: 80, hf2: 60, hf3: 36, sm2: 96, tc2n: 64, mk46: 40, mk48: 28, pac3: 64, tk3: 96 };
/** Parte del depósito que se repone entre misiones (producción propia y otros arsenales). */
export const HOME_SUPPLY = 0.35;
/** Lo que trae la coalición entre misiones si EE. UU. está en la guerra. */
export const ALLIED_SUPPLY = { harpoon: 12, sm2: 24, pac3: 24, mk46: 8 };
/** Horas de recarga: un buque tiene que ir a puerto (los lanzadores verticales no se recargan en el mar). */
export const REARM_H = { sea: 8, sub: 12, site: 2 };
