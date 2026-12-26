// @ts-check
// Para qué sirve cada avión de guerra electrónica de Estrecho 2027. Función real según docs/investigacion/interferidores-por-bando.md;
// cómo actúa en la partida, según sim/theater/ew.js.
const RADAR = 'Acorta el alcance de los radares de superficie y de las baterías, sobre todo en la dirección del avión.';
const LINK = 'Corta el enlace de los buques y aviones a 250 km o menos: siguen viendo y tirando con lo propio, pero no comparten contactos. No afecta a radares y baterías de tierra (línea fija) ni a submarinos.';
const ESCORT = 'Acompañando a un ataque, mientras entra y sale.', FAR = 'Antes y durante un combate, desde lejos: no lleva armas y necesita cazas cerca.';
const SEEN = 'Mientras interfiere se lo escucha a 450 km. Derribarlo con cazas o antiaérea devuelve todo a la normalidad; alejarse también sirve.';

/** @type {Record<string,{what:string, when:string, weak:string}>} */
export const EW_GUIDE = {
  ea18g: { what: RADAR, when: `${ESCORT} Sale de portaaviones.`, weak: SEEN },
  j16d: { what: `${RADAR} También lleva misiles contra radares.`, when: ESCORT, weak: SEEN },
  j15d: { what: RADAR, when: `${ESCORT} Sale de portaaviones.`, weak: SEEN },
  ea37: { what: LINK, when: FAR, weak: SEEN },
  y9lg: { what: LINK, when: FAR, weak: SEEN },
  ec2: { what: LINK, when: `${FAR} Es recién estrenado: Japón prevé cuatro y hay uno.`, weak: SEEN },
};
