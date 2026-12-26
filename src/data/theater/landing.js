// @ts-check
// Desembarco: playas, flota y constantes del frente. Todo es de diseño del juego (ver docs/taiwan/PLAN.md §E6):
// sirve para que las decisiones importen, no para predecir. lon/lat = fondeadero; dir = rumbo tierra adentro.
export const BEACHES = {
  norte: [
    { id: 'taoyuan', name: 'Playa de Taoyuan', lon: 121.08, lat: 25.14, dir: 155 },
    { id: 'linkou', name: 'Playa de Linkou', lon: 121.30, lat: 25.19, dir: 150 },
  ],
  puerto: [
    { id: 'puerto', name: 'Puerto de Taipéi', lon: 121.34, lat: 25.23, dir: 145, port: true },
    { id: 'taoyuan', name: 'Playa de Taoyuan', lon: 121.08, lat: 25.14, dir: 155 },
  ],
};
/** Punto del estrecho donde la flota carga (frente a Fujian). */
export const STAGING = { lon: 120.05, lat: 25.65 };
export const FLEET = [['anfibio', 4], ['lst', 12], ['ferry', 8]];
export const UNLOAD_H = { anfibio: 2, lst: 3, ferry: 8 };  // horas por batallón en playa
export const PORT_UNLOAD_H = 1;   // con el puerto tomado
export const DEFENDERS = 8;       // batallones taiwaneses en cada playa al empezar
export const RESERVE = 20;        // batallones de reserva que el jugador reparte
export const AIRMOBILE = 5;       // batallones helitransportados que toman pie en el puerto al empezar
export const RESERVE_H = 3;       // horas que tarda en llegar la reserva
/** Vida que pierde por hora un buque descargando en la playa por artillería, drones y cohetes de la defensa
 *  (con los batallones iniciales; baja con ellos). Valor de diseño. */
export const SHORE_FIRE = 0.12;
export const SHORE_BATTERIES = [['Costera de Linkou', 121.42, 25.1], ['Costera de Tamsui', 121.5, 25.2]];
export const MAX_CELLS = 6;       // profundidad del frente
export const CELL_KM = 4;
