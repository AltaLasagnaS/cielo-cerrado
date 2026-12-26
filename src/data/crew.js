// @ts-check
// Fatiga de los operadores (S.fatigue, rules.fatigue): multiplica el tiempo de reacción de todas las
// defensas (sam.react). Los valores con rango y fuentes viven en UNC.crew. Ver docs/FISICA.md §6.
export const FATIGUE = {
  descansados: { name: 'Descansados', reactMul: 1, desc: 'Tiempos de reacción del catálogo.' },
  cansados: { name: 'Cansados (fin de una guardia de noche)', reactMul: 1.13, desc: 'La dotación tarda más en reaccionar. El +13% sale de un estudio con médicos al terminar un turno de noche; aplicarlo a una batería es una estimación.' },
  agotados: { name: 'Agotados (varias noches seguidas)', reactMul: 1.3, desc: 'Varias noches sin recuperar el sueño. Es una estimación de juego: no se encontró una medición en defensa aérea.' }
};
export const FATIGUE_DEFAULT = 'descansados';
/** Fatiga de la guardia n (0 = primera) de una campaña: se acumula y no se recupera entre guardias. */
export const campaignFatigue = n => ['descansados', 'cansados', 'agotados'][Math.min(2, Math.max(0, n))];
