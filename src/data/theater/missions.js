// @ts-check
// Misiones del primer acto. Situaciones, fechas y cantidades son ficticias y de diseño del juego.
/** hours: duración; war: hay fuego; raids: incursiones aéreas chinas; strikes: misiles contra bases;
 *  bombers: ataques contra buques; surface: false = la flota de superficie china no está; landing: flota anfibia y frente terrestre; goals: texto de los objetivos (se evalúan en sim/theater/mission.js). */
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
  m4: { n: 4, title: 'Cacería de submarinos', hours: 24, war: true, raids: false, strikes: false, bombers: false, surface: false,
    brief: 'La flota china se retiró del alcance, pero dejó submarinos en las rutas. Encontralos antes de que encuentren a los mercantes: aviones antisubmarinos, escoltas y tus propios submarinos.',
    goals: ['Que lleguen a puerto 3 de los 5 mercantes', 'Hundir al menos un submarino'] },
  m5: { n: 5, title: 'Minas en Kaohsiung', hours: 30, war: true, raids: false, strikes: false, bombers: false, surface: false,
    brief: 'Minaron la entrada de Kaohsiung. Hay que abrir paso con los dragaminas, decidir cuándo dejar entrar a los mercantes y cuidarse del submarino que vigila.',
    goals: ['Que entren 3 de los 4 mercantes', 'No perder más de un dragaminas'] },
  m6: { n: 6, title: 'Pratas', hours: 24, war: true, raids: true, strikes: false, bombers: true,
    brief: 'La isla de Pratas está a 400 km de Kaohsiung y a tiro de China. Sacá a la guarnición antes de que la cerquen.',
    goals: ['Que lleguen 2 de los 3 transportes', 'Perder como mucho dos buques de guerra'] },
  m7: { n: 7, title: 'Kinmen y Matsu', hours: 20, war: true, raids: true, strikes: false, bombers: true,
    brief: 'Las islas pegadas al continente se quedan sin víveres. Entrar es meterse bajo los misiles.',
    goals: ['Que lleguen 2 de los 4 transportes', 'Perder como mucho dos buques de guerra'] },
  m8: { n: 8, title: 'La primera noche', hours: 12, war: true, raids: true, strikes: true, bombers: true,
    brief: 'Oleadas de misiles contra pistas, radares y antiaérea. Lo que quede volando mañana es lo que hay.',
    goals: ['Que sobrevivan 6 de cada 10 aviones', 'Que quede al menos una batería antiaérea'] },
  m9: { n: 9, title: 'Sacar los aviones', hours: 10, war: true, raids: false, strikes: true, bombers: false,
    brief: 'Antes de la próxima oleada hay que meter los cazas en los refugios excavados de Hualien. Se trasladan desde la ficha de cada base.',
    goals: ['Terminar con 28 cazas o más en Hualien', 'Perder como mucho 10 aviones en tierra'] },
  m10: { n: 10, title: 'La travesía', hours: 14, war: true, raids: true, strikes: false, bombers: true, landing: 'norte',
    brief: 'La flota anfibia sale de Fujian hacia las playas del norte. Cada buque hundido en el estrecho son tropas que no llegan.',
    goals: ['Hundir 12 batallones embarcados o más', 'Perder como mucho tres buques de guerra'] },
  m11: { n: 11, title: 'Las playas del norte', hours: 48, war: true, raids: true, strikes: false, bombers: true, landing: 'norte',
    brief: 'Ya están en las playas. Cortales el transporte y mandá la reserva donde haga falta antes de que avancen tierra adentro.',
    goals: ['Que ninguna cabecera pase de 2 casillas', 'Hundir 10 batallones embarcados o más'] },
  m12: { n: 12, title: 'El puerto', hours: 48, war: true, raids: true, strikes: false, bombers: true, landing: 'puerto',
    brief: 'Sin un puerto no pueden sostener la invasión. Ya hay tropas helitransportadas en el puerto de Taipéi y la flota va a reforzarlas.',
    goals: ['Que el puerto no caiga', 'Hundir 10 batallones embarcados o más'] },
  m13: { n: 13, title: 'Bashi y Miyako', hours: 30, war: true, raids: true, strikes: false, bombers: true,
    brief: 'Un convoy aliado entra por el canal de Bashi. Si pasa, la isla resiste.',
    goals: ['Que lleguen 3 de los 5 mercantes', 'Perder como mucho tres buques de guerra'] },
  m14: { n: 14, title: 'Guam', hours: 8, war: true, raids: false, strikes: true, bombers: false,
    brief: 'China lanza sus DF-26 contra Guam, el apoyo de toda la coalición. Sacá aviones a la pista dispersa de Tinian y que la defensa antimisil aguante.',
    goals: ['Perder como mucho 12 aviones en Guam', 'Que la batería de Guam sobreviva'] },
};
/** Jugando como China. player: el bando que manejás. */
export const CHINA = {
  c1: { n: 0, player: 'cn', title: 'China: cuarentena', hours: 24, war: false, raids: false, strikes: false, bombers: false,
    brief: 'Mandás a los guardacostas. Desviá mercantes acercándote a menos de 6 km (orden Seguir) y quedándote 40 minutos sin que tengan un buque taiwanés al lado.',
    goals: ['Desviar 3 de los 6 mercantes'] },
  c2: { n: 0, player: 'cn', title: 'China: la travesía', hours: 30, war: true, raids: false, strikes: false, bombers: false, landing: 'norte',
    brief: 'Mandás la flota de invasión y su escolta. Desembarcá antes de que la hundan: movés las escoltas, la aviación y los misiles; los transportes van solos.',
    goals: ['Desembarcar 10 batallones o más', 'Tener una cabecera de 2 casillas'] },
  c3: { n: 0, player: 'cn', title: 'China: golpe de apertura', hours: 8, war: true, raids: false, strikes: false, bombers: false,
    brief: 'Tenés los misiles del primer día. Tocá una base taiwanesa para lanzar. Cuidá el inventario: no hay reposición.',
    goals: ['Destruir 14 aviones en tierra o más', 'Dejar cortadas 3 bases al mismo tiempo, alguna vez'] },
};
/** Práctica libre, fuera de la campaña. */
export const FREE = {
  gris: { n: 0, title: 'Zona gris libre', hours: 0, war: false, raids: true, strikes: false, bombers: false, brief: '', goals: [] },
  guerra: { n: 0, title: 'Primer golpe', hours: 12, war: true, raids: true, strikes: true, bombers: true, brief: '', goals: [] },
};
export const GAS_START = 10;     // días de gas al empezar (CSIS: ~10 días sin reposición)
export const GAS_PER_SHIP = 1.5; // días que aporta cada metanero que llega (diseño del juego)
export const DAYS_BETWEEN = 2;    // días que pasan entre misiones, gastando gas
