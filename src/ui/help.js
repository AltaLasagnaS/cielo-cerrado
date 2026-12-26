// @ts-check
// Ventana "Cómo se usa".
import { $ } from './dom.js';
import { openModal } from './fichas.js';

export function initHelp() {
$('#helpBtn').onclick = () => openModal(`<header><h2>Cómo se usa</h2><button class="btn x">Cerrar</button></header><div class="bd">
  <ul>
    <li><b>Pantalla:</b> arriba están el escenario, <b>Archivo</b> (guardar, cargar, relieve), <b>Campaña</b> y <b>Ayudas</b> (muestra las explicaciones de cada control). En el mapa: jugar, velocidad, deshacer, <b>3D</b>, la vista por bando y <b>Capas</b> (relieve, cobertura, anillos, interferencia, leyenda). Las secciones de los paneles se pliegan tocando su título.</li>
    <li><b>Vista 3D:</b> arrastrá para girar, botón derecho (o dos dedos) para mover, rueda o pellizco para acercar, tocá una unidad o arma para ver su ficha. La altura está exagerada y se ajusta abajo.</li>
    <li><b>Defensa:</b> elegí un sistema y tocá el mapa. Seleccionalo para cambiar mástil, orientación del sector (Patriot, S-400), rumbo del AEW, munición e interceptores por blanco. Arrastrá para mover. Shift + click suma o saca defensas de un grupo, y Shift + arrastrar sobre el mapa vacío las selecciona con un rectángulo, para cambiarles algo a todas juntas. En cada radar podés elegir cuándo emite (siempre, con la primera alerta o nunca): uno que emite ve, pero el enemigo lo ubica.</li>
    <li><b>Ataque:</b> elegí el arma, cantidad, horario (o "sincronizar llegada" para saturar), altura y maniobra; después "Trazar ruta". Los balísticos y supersónicos se lanzan desde fuera del mapa en la dirección que marques.</li>
    <li><b>Guerra electrónica:</b> jammers de ruido (aéreo o Krasukha) y supresor GNSS. Las líneas violeta muestran qué radar está siendo interferido.</li>
    <li><b>Cobertura:</b> el mapa sombrea en turquesa dónde tus sensores ven un blanco de referencia a cierta altura sobre el terreno, considerando relieve real, curvatura terrestre, RCS en la banda de cada radar e interferencia. Bajá la altura y vas a ver aparecer los huecos de los valles.</li>
    <li><b>Campaña:</b> el botón Campaña abre la campaña experimental de Odesa: con un presupuesto elegís los medios, pedís y cargás munición (tardan), jugás cada guardia en el mapa (dos o tres, a elección) y el daño y la munición que quedan pasan a la siguiente. Se puede descargar la partida entre guardias y también a mitad de una.</li>
    <li><b>Simulación:</b> ▶ Iniciar, velocidades 1×–60×. Cada corrida tiene una semilla: el debrief permite repetirla igual. Antes de iniciar, ↶ ↷ (Ctrl+Z / Ctrl+Y) deshacen y rehacen. El debrief también explica por qué cada defensa no disparó. El selector de vista cambia qué se muestra: "Vista del defensor" oculta lo que no fue detectado y muestra los señuelos igual que las armas reales; "Vista del atacante" muestra sus armas y solo las defensas que conoce (las de radar, por su emisión; las demás, desde que disparan), sin su estado, su munición ni los interceptores.</li>
    <li><b>Guardar y cargar:</b> "Archivo → Guardar escenario" descarga lo que armaste (objetivos, defensas, ataques, jammers, reglas y metas) como archivo .json; "Cargar escenario" lo vuelve a abrir, también en otra computadora. Al cargar se revisa que el mapa exista y que las armas y defensas estén en el catálogo; si algo falla, no se toca lo que tenías. Un escenario sobre un relieve .hgt necesita que cargues ese relieve antes.</li>
    <li><b>Relieve propio:</b> "Archivo → Cargar relieve .hgt" acepta tiles SRTM descomprimidos (por ejemplo N50E030.hgt para Kyiv), de 1201×1201 o 3601×3601 muestras.</li>
  </ul>
  <h3>Qué modela y qué no</h3>
  <p>Línea de vista radar sobre el relieve con refracción estándar (Tierra 4/3); ecuación del radar simplificada (R ∝ σ<sup>¼</sup>); RCS por banda; sectores de antena; interferencia de ruido con lóbulo principal/lateral y margen ECCM; red de mando integrada o baterías autónomas; tiempo de reacción, canales de tiro, emisiones para guiar, munición y recarga desde la reserva, cinemática de intercepción y Pk por clase con modificadores; señuelos; desvío por GNSS; costos estimados.</p>
  <p>Datos: cada parámetro del catálogo tiene un rango (mín / probable / máx) con nivel de confianza y fuentes; la simulación usa el probable. Las Pk están calibradas contra tasas reportadas en Ucrania (pestaña Catálogo → Calibración de Pk).</p>
  <p><b>Guerra electrónica contra los misiles defensores</b> (que el atacante engañe o ciegue al interceptor que va a derribarlo): está simplificada. Las bengalas bajan la Pk de los misiles infrarrojos, menos cuanto más moderno es el buscador; el interferidor de a bordo (Kh-101 y Shahed, opcional en la pestaña Ataque) engaña a los guiados por radar o corta el video de los drones interceptores; los aviones y equipos de interferencia molestan al radar y también a la cabeza del misil. En la pestaña EW, <b>Qué hace cada modelo</b> lo explica uno por uno.</p>
  <p><b>Fatiga de operadores:</b> sube el tiempo de reacción. Se elige en la pestaña Defensa y en la campaña se acumula sola.</p>
  <p><b>No modela:</b> multitrayecto (el eco de un blanco muy bajo que rebota en el suelo o el mar y le llega duplicado al radar). Es un juego educativo con datos públicos aproximados, no una herramienta de planificación.</p>
</div>`, () => $('#helpBtn').click());
}
