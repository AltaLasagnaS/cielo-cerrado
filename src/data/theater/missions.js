// @ts-check
// Misiones del primer acto. Situaciones, fechas y cantidades son ficticias y de diseño del juego.
/** hours: duración; war: hay fuego; raids: incursiones aéreas chinas; strikes: misiles contra bases;
 *  bombers: ataques contra buques; goals: texto de los objetivos (se evalúan en sim/theater/mission.js). */
export const MISSIONS = {
  m1: { n: 1, title: 'Incursiones', hours: 12, war: false, raids: true, strikes: false, bombers: false,
    brief: 'China cruza la línea media a toda hora, sin disparar. Tu gobierno quiere saber QUÉ cruza, sin quemar la fuerza aérea.',
    goals: ['Identificar al menos 4 de cada 10 cruces', 'Gastar 40 salidas o menos', 'Que no se pierda ningún avión'] },
  m2: { n: 2, title: 'Cuarentena', hours: 24, war: false, raids: true, strikes: false, bombers: false,
    brief: 'Los guardacostas chinos anuncian «inspecciones» y van por los mercantes que traen gas. Nadie dispara: se gana poniendo un buque propio al lado.',
    goals: ['Que lleguen a puerto 5 de los 6 mercantes', 'No perder buques'] },
  m3: { n: 3, title: 'Convoy a Keelung', hours: 14, war: true, raids: true, strikes: false, bombers: true,
    brief: 'La cuarentena terminó en disparos. Un convoy de cinco mercantes viene por el este hacia Keelung. China no ataca tus bases todavía: ataca el convoy.',
    goals: ['Que lleguen a puerto 3 de los 5 mercantes', 'Perder como mucho un buque de guerra'] },
};
/** Práctica libre, fuera de la campaña. */
export const FREE = {
  gris: { n: 0, title: 'Zona gris libre', hours: 0, war: false, raids: true, strikes: false, bombers: false, brief: '', goals: [] },
  guerra: { n: 0, title: 'Primer golpe', hours: 12, war: true, raids: true, strikes: true, bombers: true, brief: '', goals: [] },
};
export const GAS_START = 10;     // días de gas al empezar (CSIS: ~10 días sin reposición)
export const GAS_PER_SHIP = 1.5; // días que aporta cada metanero que llega (diseño del juego)
