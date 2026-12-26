// @ts-check
// Decisiones entre misiones y finales. Todo ficticio: cargos, sin nombres ni frases de personas reales.
// fx: morale (ánimo), tension (escalada: a 100 se termina), us (disposición de EE. UU.: entra con 60),
// gas (días), reserve (batallones), dispersed, japan (pide bases), ceasefire.

/** Se decide ANTES de la misión con ese número. */
export const DECISIONS = {
  3: { title: 'La cuarentena fue pública', text: 'Las imágenes de las inspecciones dan la vuelta al mundo. El gabinete quiere una respuesta.',
    options: [
      { text: 'Denunciar y pedir escolta a EE. UU.', note: 'EE. UU. se acerca. Sube la tensión.', fx: { us: 15, tension: 10 } },
      { text: 'Negociar en silencio', note: 'Ganás días de gas y baja la tensión. La gente lo lee como debilidad.', fx: { gas: 2, tension: -10, morale: -8 } },
      { text: 'Responder con la marina', note: 'Sube el ánimo y la tensión. Washington se incomoda.', fx: { morale: 10, tension: 20, us: -5 } },
    ] },
  6: { title: 'Pratas', text: 'La guarnición no puede defender la isla. Se va a saber lo que decidas.',
    options: [
      { text: 'Retirarla y explicarlo', note: 'Se pierde ánimo; los aliados lo ven sensato.', fx: { morale: -8, us: 8 } },
      { text: 'Decir que se defiende y sacarla de noche', note: 'El ánimo aguanta; más tensión.', fx: { morale: 6, tension: 10 } },
    ] },
  8: { title: 'Movilización del otro lado', text: 'Los informes hablan de lanzadores en movimiento. Puede ser otro ejercicio.',
    options: [
      { text: 'Movilizar las reservas ya', note: '+6 batallones para el desembarco. Cuesta ánimo y tensión.', fx: { reserve: 6, morale: -5, tension: 8 } },
      { text: 'Dispersar la aviación en secreto', note: 'Parte de los cazas empieza en los refugios.', fx: { dispersed: true } },
      { text: 'No hacer nada que provoque', note: 'Baja la tensión y EE. UU. lo valora.', fx: { tension: -15, us: 10 } },
    ] },
  10: { title: 'La flota se está cargando', text: 'Queda poco tiempo para sumar apoyos.',
    options: [
      { text: 'Pedir a EE. UU. que entre abiertamente', note: 'Si la disposición alcanza, entra. Mucha tensión.', unlessIn: true, fx: { us: 25, tension: 20 } },
      { text: 'Pedir bases a Japón y Filipinas', note: 'Con EE. UU. cerca, sus ataques llegan más seguido.', fx: { japan: true, us: 10, tension: 15 } },
      { text: 'Ofrecer diálogo', note: 'Baja mucho la tensión. Golpea el ánimo.', fx: { tension: -20, morale: -10 } },
    ] },
  13: { title: 'La isla resiste', text: 'China sigue teniendo misiles y submarinos. ¿Cómo se termina esto?',
    options: [
      { text: 'Atacar bases en el continente', note: 'Acorta la guerra y roza el peor final.', fx: { tension: 45, morale: 8 } },
      { text: 'Mantener la guerra en el mar', note: 'El camino largo.', fx: { us: 5 } },
      { text: 'Aceptar un alto el fuego', note: 'Termina la campaña acá.', fx: { ceasefire: true } },
    ] },
};

export const ENDINGS = {
  bloqueo: ['El bloqueo quiebra', 'Se acabó el gas. Sin electricidad no hay defensa que aguante.'],
  nuclear: ['Escalada nuclear', 'La guerra se fue de las manos. No hay nada más que jugar.'],
  rendicion: ['El gobierno acepta condiciones', 'El ánimo se quebró antes que el ejército.'],
  cabecera: ['Cabecera consolidada', 'China tiene por dónde meter su ejército. La isla pelea, pero ya no la puede sacar.'],
  altoElFuego: ['Alto el fuego', 'Las armas se callan con la isla en pie y el problema sin resolver.'],
  sola: ['La isla aguanta sola', 'La invasión fracasó sin que EE. UU. entrara. China mantiene el cerco y se negocia desde la debilidad.'],
  disuasion: ['Disuasión', 'China no pudo tomar la isla ni cortar a la coalición. Pasará mucho tiempo antes de que lo intente.'],
};
