// @ts-check
// El oficial de guardia: qué conviene hacer ahora, con lo que el jugador sabe (nunca con la verdad oculta).
// Cada consejo trae, si se puede, el botón que lo ejecuta (data-* de la consola).
import { distKm } from '../../physics/geo.js';
import { platform, unitById } from './world.js';
import { available } from './orders.js';
import { ammoLeft } from './logistics.js';
import { jamState, cutters, cutBy } from './ew.js';
import { isCarrier } from './carriers.js';

/** @typedef {{text:string, label?:string, data?:Record<string,string|number>}} Advice */

/** @param {any} w @returns {Advice[]} hasta tres, lo más urgente primero */
export function advice(w) {
  /** @type {Advice[]} */ const out = [];
  const add = (text, label, data) => { out.push({ text, label, data }); };
  const own = w.units.filter(u => u.side === w.player && !u.dead);
  const tracks = [...w.tracks[w.player]].filter(([, t]) => w.t - t.seen < 1800);
  if (w.player === 'cn') return china(w, own, add, out);
  const merchants = (w.convoy?.ids || []).map(id => unitById(w, id)).filter(Boolean);

  // --- desembarco ---
  if (w.landing) {
    const L = w.landing, hot = L.beaches.filter(b => b.cn > b.tw * 0.7).sort((a, b) => b.cn / (b.tw + 1) - a.cn / (a.tw + 1))[0];
    if (hot && L.reserve >= 2 && !w.auto.reserve && !L.moving.some(m => m.beach === hot.id)) add(`${hot.name} está apretada: China tiene ${hot.cn.toFixed(0)} batallones contra ${hot.tw.toFixed(0)}.`, 'Mandar 2 de reserva', { cmd: 'reserva', beach: hot.id });
    if (tracks.some(([, t]) => t.kind === 'sea' && t.side === 'cn') && !w.auto.strike) add('La flota está a la vista. Cada transporte hundido antes de descargar son tropas que no llegan.', 'Ataque antibuque solo', { auto: 'strike' });
  }
  // --- minas ---
  const field = w.mines.find(f => f.side === 'cn' && f.density > 0.02);
  if (field) {
    const sweepers = own.filter(u => u.type === 'mcm');
    if (sweepers.length && !sweepers.some(u => u.order)) add('Los dragaminas están quietos. Sin barrer el campo no entra nadie.', 'Barrer el campo', { cmd: 'barrer' });
    if (w.convoy && field.density > 0.25 && !w.convoy.hold) add(`El campo todavía tiene ${Math.round(field.density * 100)} % de las minas.`, 'Retener mercantes', { cmd: 'retener' });
    if (w.convoy?.hold && field.density <= 0.25) add('El paso está casi limpio.', 'Dejar entrar', { cmd: 'retener' });
  } else if (w.convoy?.hold) add('No quedan minas y los mercantes siguen esperando.', 'Dejar entrar', { cmd: 'retener' });
  // --- convoyes ---
  const held = merchants.find(m => m.held > 0 && !own.some(u => !u.convoy && platform(u).kind === 'sea' && distKm(u, m) < 12));
  if (held) add(`Están inspeccionando a ${held.name}. Con un buque propio al lado desisten.`, 'Verlo', { sel: `unit:${held.id}` });
  if (merchants.length && !w.auto.escort && merchants.some(m => !own.some(u => u.order?.kind === 'escoltar' && u.order.target === m.id))) add('Hay mercantes navegando sin escolta.', 'Escolta automática', { auto: 'escort' });
  const sub = tracks.find(([id, t]) => t.kind === 'sub' && !own.some(u => u.order?.kind === 'seguir' && u.order.target === id));
  // los submarinos se buscan antes de que tiren: cuando aparece uno, ya suele haber un mercante hundido
  if (!sub && !w.auto.asw && w.war && w.convoy) add('Puede haber submarinos esperando al convoy. Conviene buscarlos antes de que tiren.', 'Caza antisubmarina', { auto: 'asw' });
  if (sub && !w.auto.asw) add(`${sub[1].code} es un submarino y nadie lo persigue.`, 'Caza antisubmarina', { auto: 'asw' });
  // --- aviones en tierra bajo los misiles ---
  if (w.rules.strikes) {
    const refuge = w.bases.find(b => b.id === w.refuge);
    const full = w.bases.filter(b => b.side === 'tw' && !b.port && !b.ally && !b.road && b.id !== w.refuge && b.closedUntil <= w.t)
      .map(b => ({ b, type: ['f16v', 'fck1'].find(t => available(w, b, t) >= 2) })).filter(x => x.type).sort((a, b) => b.b.air[b.type] - a.b.air[a.type])[0];
    if (refuge && full) add(`${full.b.name} tiene ${full.b.air[full.type]} cazas al aire libre. En ${refuge.name} están más seguros.`, 'Trasladar 4', { cmd: 'trasladar', base: full.b.id, type: full.type, n: Math.min(4, available(w, full.b, full.type)) });
  }
  // --- portaaviones y guerra electrónica ---
  const cv = own.find(isCarrier), foe = tracks.find(([, t]) => t.side === 'cn' && /Portaaviones/.test(t.label || ''));
  if (cv && !w.auto.wing) add(`${cv.name} no tiene quién maneje sus aviones.`, 'Grupo aéreo solo', { auto: 'wing' });
  if (cv && foe && w.t - foe[1].seen < 900) add(`${foe[1].code} es un portaaviones y se sabe dónde está ahora.`, 'Ataque aéreo', { cmd: 'ataque', id: foe[0] });
  const jam = own.find(u => platform(u).kind !== 'air' && (jamState(w, u)?.left ?? 1) < 0.6);
  if (jam) { const j = /** @type {{left:number, brg:number}} */ (jamState(w, jam)); add(`${jam.name.split(' (')[0]} está interferido desde el rumbo ${j.brg}°: ve al ${Math.round(j.left * 100)} %. Mandá cazas hacia ahí para derribar al interferidor.`, 'Ver el radar', { sel: `unit:${jam.id}` }); }
  const cuts = cutters(w, 'cn'), alone = cuts.length ? own.filter(u => !u.convoy && cutBy(cuts, u)) : [];
  if (alone.length) { const c = cutBy(cuts, alone[0]), tr = tracks.find(([id]) => id === c.id); add(`Un avión corta las comunicaciones de ${alone.length} ${alone.length > 1 ? 'unidades: ven y tiran solas, sin compartir contactos' : 'unidad: ve y tira sola'}. Derribalo o alejate.`, tr ? 'Ver el avión' : 'Ver la unidad', { sel: tr ? `track:${tr[0]}` : `unit:${alone[0].id}` }); }
  if (w.salvos.some(s => s.weapon === 'yj91' && s.seen) && !w.auto.emcon) add('Vienen misiles que siguen a los radares encendidos.', 'Apagado automático', { auto: 'emcon' });
  // --- munición ---
  const dry = w.war && own.find(u => platform(u).kind === 'sea' && !u.convoy && !u.ally && u.type !== 'mcm' && u.full && ammoLeft(u) < 0.2 && u.order?.kind !== 'volver' && !u.rearm);
  if (dry) add(`${dry.name} se está quedando sin munición. En puerto recarga en 8 horas.`, 'Ver el buque', { sel: `unit:${dry.id}` });
  if (w.war && w.depot.harpoon < 8) add('Casi no quedan Harpoon en el depósito: los próximos ataques aéreos tienen que valer la pena.');
  // --- ver ---
  if (!w.auto.qra && w.rules.raids && !w.war && w.stats.intrusions > w.stats.intrudersId) add('Hay aviones que cruzaron la línea media sin identificar.', 'Alerta de reacción', { auto: 'qra' });
  const eye = w.bases.find(b => b.id === 'pingtung');
  if (eye && !own.some(u => u.type === 'e2k') && !own.some(isCarrier) && !w.missions.some(m => m.type === 'e2k') && available(w, eye, 'e2k') >= 1 && eye.closedUntil <= w.t) add('No hay ningún avión radar en el aire: ves mucho menos lejos.', 'Patrulla de E-2K', { cmd: 'ojos' });
  const rep = w.reports.find(r => r.arrived && r.status === 'sin confirmar' && r.priority && w.t - r.at < 3600);
  if (rep && !w.landing && !w.convoy) add('Llegó un informe importante sin confirmar. Puede ser falso.', 'Ver el informe', { sel: `report:${rep.id}` });
  if (w.us.sharing < 3 && (!w.us.asked || w.t - w.us.asked >= 4 * 3600)) add('Podés pedirle a EE. UU. que comparta más datos.', 'Pedir', { cmd: 'pedir' });
  if (!out.length) add('Todo en orden. Podés acelerar el tiempo: se frena solo si pasa algo.');
  return out.slice(0, 3);
}

function china(w, own, add, out) {
  if (w.mission === 'c1' && !w.auto.inspect) add('Los guardacostas necesitan estar al lado de un mercante 40 minutos.', 'Inspección sola', { auto: 'inspect' });
  if (w.mission === 'c4') {
    const k = w.known.find(x => ['samTW', 'radarTW'].includes(x.type) && !own.some(u => u.order?.target === x.id) && !unitById(w, x.id)?.radarOut);
    if (k && available(w, w.bases.find(b => b.id === 'fuzhou'), 'j16d') >= 2) add(`${k.name} sigue emitiendo.`, 'Mandar J-16D', { cmd: 'sead', site: k.id });
  }
  if (w.mission === 'c5') {
    const prey = [...w.tracks.cn].find(([id, t]) => t.kind === 'sea' && t.side === 'tw' && w.t - t.seen < 1800 && !own.some(u => u.order?.target === id)), idle = own.find(u => platform(u).kind === 'sub' && u.order?.kind === 'patrulla');
    if (prey && idle) add(`${prey[1].code} es un blanco y ${idle.name} está libre.`, 'Ver el contacto', { sel: `track:${prey[0]}` });
    if (!w.auto.hunt) add('Los submarinos esperan tus órdenes: Seguir a un contacto los acerca, y tiran solos a menos de 15 km.', 'Caza sola', { auto: 'hunt' });
  }
  const cv = [...w.tracks.cn].find(([, t]) => t.side === 'tw' && /Portaaviones/.test(t.label || '') && w.t - t.seen < 900);
  if (cv && w.stock.df21d >= 4) add(`${cv[1].code} es el portaaviones y el dato es de hace ${Math.round((w.t - cv[1].seen) / 60)} min.`, 'Tirarle DF-21D', { cmd: 'balistico', id: cv[0] });
  if (own.some(isCarrier) && !w.auto.wing) add('Los grupos aéreos esperan órdenes.', 'Que vuelen solos', { auto: 'wing' });
  const battery = w.known?.find(k => k.type === 'costaTW' && !w.salvos.some(s => s.target.id === k.id));
  if (w.landing && battery && w.stock.df15 >= 4) add(`${battery.name} les tira a los transportes.`, 'Atacarla', { cmd: 'misil', site: battery.id, weapon: 'df15' });
  if (w.mission === 'c3' || w.mission === 'c2') {
    const open = w.bases.filter(b => b.side === 'tw' && !b.port && !b.road && b.closedUntil <= w.t);
    if (open[0] && w.stock.df15 >= 4) add(`${open[0].name} tiene la pista operativa.`, 'Verla', { sel: `base:${open[0].id}` });
  }
  if (w.landing && !w.missions.some(m => !m.foe)) add('La flota navega sin cobertura aérea.', 'Cubrir la flota', { cmd: 'cobertura' });
  if (w.landing && own.some(u => ['t052d', 't054a', 't055'].includes(u.type)) && [...w.tracks.cn.values()].some(t => t.kind === 'sub' && w.t - t.seen < 1800)) add('Hay un submarino cerca de los transportes.', 'Ver', { sel: `track:${[...w.tracks.cn].find(([, t]) => t.kind === 'sub')[0]}` });
  if (!own.some(u => u.type === 'kj500') && !['c1', 'c5'].includes(w.mission) && !own.some(isCarrier)) add('Sin un KJ-500 en el aire no ves venir los ataques.', 'Patrulla de KJ-500', { cmd: 'ojos' });
  if (!out.length) add('Todo en orden. Podés acelerar el tiempo: se frena solo si pasa algo.');
  return out.slice(0, 3);
}
