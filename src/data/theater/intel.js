// @ts-check
// Fuentes de inteligencia de cada bando y señales políticas. Todo es ficticio y de diseño del juego.
// Fiabilidad al estilo del código OTAN: letra = cuánto se confía en la fuente (A–E).

/** every: minutos medios entre reportes; delay: [min, max] minutos de demora; err: error de posición (km);
 *  truth: probabilidad de que el reporte sea cierto. */
export const SOURCES = {
  sigint: { name: 'Escucha electrónica', grade: 'B', every: 45, delay: [2, 15], err: 45, truth: 0.93, mil: true },
  sat: { name: 'Satélite (pasada)', grade: 'B', every: 240, delay: [90, 240], err: 8, truth: 0.97, mil: true },
  humint: { name: 'Informante', grade: 'D', every: 420, delay: [120, 600], err: 80, truth: 0.55, mil: true },
  abierta: { name: 'Fuente abierta (AIS, prensa, redes)', grade: 'C', every: 60, delay: [20, 180], err: 30, truth: 0.75, mil: false },
  aliado: { name: 'Enlace con EE. UU.', grade: 'B', every: 75, delay: [10, 60], err: 15, truth: 0.95, mil: true },
};

/** Qué entrega el aliado según el nivel de intercambio. */
export const SHARING = [
  'Nada: solo declaraciones públicas.',
  'Resúmenes con horas de demora.',
  'Contactos de buques y aviones de alto valor.',
  'Reportes frecuentes de buques y aviones, con minutos de demora.',
];

/** Señales sobre la postura de EE. UU. por intención oculta. No son predicciones ni citas reales. */
export const SIGNALS = {
  entra: [['privado', 'El enlace militar pide las frecuencias y horarios de las patrullas propias.'], ['publico', 'Washington evita comprometerse en público.'], ['publico', 'Un grupo de portaaviones adelanta su salida de Guam.']],
  duda: [['privado', 'El enlace militar contesta que «la decisión es política y no está tomada».'], ['publico', 'El Congreso de EE. UU. discute en público si intervenir.'], ['publico', 'Washington pide a ambas partes evitar cambios unilaterales.']],
  no: [['publico', 'Washington asegura en público que su compromiso es «sólido».'], ['privado', 'El enlace militar cancela una reunión de coordinación.'], ['publico', 'El portaaviones de la zona pone rumbo a otro teatro.']],
};
