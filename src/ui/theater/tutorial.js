// @ts-check
// Tutorial de Estrecho 2027: pasos que se marcan solos cuando el jugador hace lo que piden.
/** @type {{ title: string, text: string, done: (T: any, s: any) => boolean }[]} */
export const STEPS = [
  { title: 'El tiempo', text: 'Apretá <b>10×</b> arriba: cada segundo tuyo son 10 del juego. Espacio pausa y sigue.', done: (T, s) => T.w.t >= s.t + 20 },
  { title: 'La carta', text: 'Arrastrá con el <b>botón derecho</b> para mover la carta (con el dedo, si es táctil). La rueda acerca y aleja.', done: (T, s) => Math.abs(T.view.lon - s.lon) + Math.abs(T.view.lat - s.lat) > 0.2 },
  { title: 'Elegir varias unidades', text: 'Arrastrá con el <b>botón izquierdo</b> un recuadro sobre dos o más buques celestes. Con Mayúsculas y clic sumás de a uno.', done: T => T.group.length > 1 },
  { title: 'Moverlas juntas', text: '<b>Clic derecho</b> en el mar: van para ahí en formación.', done: T => T.w.units.some(u => u.side === T.w.player && u.order?.kind === 'mover') },
  { title: 'Despegar', text: 'Tocá una <b>base</b> (triángulo celeste) y apretá <b>Despegar 2</b>. Después tocá en la carta dónde patrullar.', done: (T, s) => T.w.stats.sorties > s.sorties && !T.pending },
  { title: 'Identificar', text: 'Elegí esos cazas y hacé clic derecho sobre un <b>contacto amarillo</b>: lo siguen hasta reconocerlo.', done: T => T.w.units.some(u => u.side === T.w.player && u.order?.kind === 'seguir') },
  { title: 'Listo', text: 'Con <b>1 min/s</b> se llega más rápido, y el juego se pausa cuando pasa algo. En la pestaña Misiones, el oficial de guardia sugiere qué hacer. Cuando quieras, abrí <b>Misiones</b> y empezá por la 1.', done: () => false },
];

/** Punto de partida para saber si el jugador ya hizo cada paso. */
export const baseline = T => ({ t: T.w.t, lon: T.view.lon, lat: T.view.lat, sorties: T.w.stats.sorties });
