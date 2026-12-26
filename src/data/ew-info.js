// @ts-check
// Ficha de guerra electrónica de cada modelo: qué lleva, contra qué, cuándo actúa, por qué funciona y qué
// hace en el juego. Se arma desde los datos del catálogo, así el texto no puede contradecir a los números.
// La usan las fichas (ui/fichas.js) y docs/CATALOGO.md. Cada fila: { que, contra, cuando, porque, juego }.
import { THREATS } from './threats.js';
import { DEFENSES } from './defenses.js';
import { JAMMERS } from './jammers.js';

const x = v => '×' + String(v).replace('.', ',');
const pct = v => Math.round((1 - v) * 100) + '%';
const names = (ks, o) => ks.map(k => o[k].short).join(', ');
/** Banda en la que "oye" la cabeza del misil de una defensa: la de su buscador activo o la del radar que ilumina el blanco. null = no usa radar a bordo. */
export const headBand = d => !d.sam ? null : d.sam.guid === 'activo' ? d.sam.seekBand ?? null : ['TVM', 'SARH'].includes(d.sam.guid) ? d.radar?.band ?? null : null;
/** Defensas cuyo misil puede ser interferido en la cabeza por el jammer J (bandas y bando). */
export const headsHitBy = J => Object.keys(DEFENSES).filter(k => { const d = DEFENSES[k], b = headBand(d); return !!b && !!J.bands?.includes(b) && (J.side === 'both' || d.side === 'both' || d.side !== J.side); });
const samsWith = guids => Object.keys(DEFENSES).filter(k => guids.includes(DEFENSES[k].sam?.guid ?? ''));

/** Medidas activas que usa el arma k contra las defensas. Vacío = no se le conoce ninguna en las fuentes del catálogo. */
export function ewOfThreat(k) {
  const T = THREATS[k], out = [];
  if (T.ecm) out.push({ que: 'Interferidor de a bordo: ' + T.ecm.name, contra: T.ecm.contra + ' En el juego: ' + names(samsWith(T.ecm.against), DEFENSES) + '.',
    cuando: T.ecm.cuando, porque: T.ecm.porque, juego: `Opcional en cada salva, apagado por defecto. Probabilidad de derribo ${x(T.ecmPk)} (estimación).` });
  if (T.ir) out.push({ que: 'Bengalas', contra: 'Misiles con buscador infrarrojo: ' + names(samsWith(['IR']), DEFENSES) + '.',
    cuando: 'Cerca del blanco (se reporta a 3–5 km). El juego las cuenta durante todo el vuelo.', porque: 'Arden más que el motor. Un buscador viejo sigue el punto más caliente; uno de imagen ve la forma del misil y las descarta.',
    juego: samsWith(['IR']).map(d => `${DEFENSES[d].short} ${x(DEFENSES[d].sam.flarePk ?? 0.85)}`).join(' · ') + ' (estimación).' });
  if (T.decoys) out.push({ que: `Señuelos: unos ${T.decoys} por misil`, contra: 'Radares de tiro y baterías que tienen que elegir a qué tirarle.',
    cuando: 'Se sueltan en la fase final, cuando el misil cae hacia el blanco.', porque: 'Aparecen como blancos parecidos al misil. Los 9B899 además llevan un emisor de radio y una fuente de calor.', juego: 'Vuelan como pistas aparte y gastan interceptores. El efecto de su emisor no se suma por separado: ya está en la calibración.' });
  if (T.decoy) out.push({ que: 'Es un señuelo', contra: 'Toda la defensa.', cuando: 'Todo el vuelo.', porque: 'Es barato y en el radar se parece a un dron de ataque.', juego: 'Gasta interceptores y ocupa canales de tiro hasta que un radar lo clasifica.' });
  return out;
}

/** Por qué cuesta (o no) derribarla, además de las medidas activas: firma y navegación. */
export function ewPassive(k) {
  const T = THREATS[k], out = [];
  if (T.lo) out.push('Forma furtiva: el radar la ve de más cerca y la Pk guiada por radar baja. No es guerra electrónica, pero suma.');
  if (T.cold) out.push('Sin motor: casi no da calor a un buscador infrarrojo (Pk ×0,3).');
  if (T.gnss < 1) out.push('Le pueden interferir o engañar el satélite' + (T.navFix ? ', pero descarta el engaño gracias a su ' + T.navFix + '.' : ': no tiene otra corrección que lo descarte.'));
  else out.push('No depende del satélite: los anti-GNSS no la afectan.');
  return out;
}

/** Qué hace un equipo de guerra electrónica, contra quién, cuándo y por qué. */
export function ewOfJammer(k) {
  const J = JAMMERS[k];
  if (J.gnssJam) return [{ que: J.spoofKm ? 'Engaña al receptor de satélite' : 'Tapa la señal de satélite', contra: 'Armas que navegan con GPS/GLONASS. No toca radares ni buscadores.',
    cuando: `Cuando el arma entra a menos de ${J.radius} km.`, porque: J.spoofKm ? 'Le manda una posición falsa: el arma cree estar en otro lado y corrige mal.' : 'La señal del satélite llega debilísima: el arma se queda con su navegación inercial, que acumula error.',
    juego: J.spoofKm ? `Desvío típico de ${J.spoofKm} km; menos si el arma tiene CRPA, corrección por terreno o enlace.` : 'Cientos de metros de error; menos con CRPA.' }];
  const heads = headsHitBy(J), out = [{ que: 'Ruido o falsos blancos contra radares', contra: `Radares en bandas ${J.bands?.join(', ')} del otro bando.`,
    cuando: 'Mientras emite y tiene línea de vista. Es mucho más fuerte alineado con los blancos (lóbulo principal).', porque: 'El eco del blanco se debilita con la ida y la vuelta; el jammer solo tiene que llegar de ida. Cerca del radar, el eco igual gana.', juego: 'Achica el alcance de detección y baja la Pk (hasta la mitad).' }];
  if (heads.length) out.push({ que: 'Interferencia a la cabeza del misil', contra: 'Misiles que escuchan el eco en esas bandas: ' + names(heads, DEFENSES) + '.',
    cuando: 'En el tramo final, si el jammer queda dentro del campo de visión del buscador (detrás o cerca del blanco) y con línea de vista.', porque: 'La cabeza del misil es una antena chica que mira hacia el blanco: si el jammer está en esa dirección, le entra de lleno.',
    juego: 'Pk hasta ×0,7 según potencia y distancia. No se suma al efecto sobre el radar: cuenta el peor de los dos (estimación).' });
  if (J.air) out.push({ que: 'El riesgo: se delata', contra: 'El propio avión.', cuando: 'Cuando dos radares lo oyen y cruzan sus marcaciones.', porque: 'Interferir es emitir, y lo que emite se puede ubicar.', juego: 'Un misil con modo home-on-jam (' + names(Object.keys(DEFENSES).filter(d => DEFENSES[d].sam?.hoj), DEFENSES) + ') puede guiarse a su ruido.' });
  return out;
}

/** Qué le puede hacer la guerra electrónica del atacante al misil de la defensa k. */
export function ewOfDefense(k) {
  const d = DEFENSES[k], sm = d.sam, out = []; if (!sm) return out;
  const band = headBand(d);
  const G = { activo: 'Su misil lleva un radar propio y se guía solo al final.', TVM: 'El radar ilumina el blanco y el misil escucha el eco.', SARH: 'El radar ilumina el blanco y el misil escucha el eco.', mando: 'El misil no busca nada: el radar en tierra lo dirige.', IR: 'Su misil busca calor' + (sm.irGen ? ' (' + sm.irGen + ')' : '') + '. El ruido de radio no lo afecta.', cañón: 'No hay misil que engañar: solo se puede molestar a su sensor.', operador: 'Un piloto lo guía por video: si se corta la imagen, pierde el blanco.' };
  out.push(G[sm.guid]);
  if (sm.guid === 'IR') out.push(`Bengalas: Pk ${x(sm.flarePk ?? 0.85)} (pierde ${pct(sm.flarePk ?? 0.85)}).`);
  const self = Object.keys(THREATS).filter(t => THREATS[t].ecm?.against.includes(sm.guid));
  if (self.length) out.push('Armas con interferidor de a bordo que lo afectan: ' + self.map(t => `${THREATS[t].short} (${THREATS[t].ecm?.name}, ${x(THREATS[t].ecmPk)})`).join(', ') + '.');
  if (band) { const js = Object.keys(JAMMERS).filter(j => headsHitBy(JAMMERS[j]).includes(k)); out.push(`La cabeza del misil trabaja en banda ${band}: ` + (js.length ? 'la pueden interferir ' + names(js, JAMMERS) + '.' : 'ningún interferidor del catálogo que enfrente cubre esa banda.')); }
  return out;
}
