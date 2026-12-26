// @ts-check
// Análisis final: qué decidió la misión, con cifras reales y ya sin niebla de guerra.
import { platform } from './world.js';

const FLEET = ['anfibio', 'lst', 'ferry'];

/** Grupos de pérdidas y con qué se lograron: [{title, side, rows:[[causa, n]]}] */
export function causes(w) {
  const groups = [['Transportes chinos', 'cn', k => FLEET.includes(k.type)], ['Buques de guerra chinos', 'cn', k => !FLEET.includes(k.type) && ['sea', 'sub'].includes(platform(k).kind)], ['Aviones chinos', 'cn', k => platform(k).kind === 'air' && !k.ground],
    ['Mercantes', 'tw', k => k.type === 'carguero'], ['Buques de guerra de Taiwán', 'tw', k => k.type !== 'carguero' && ['sea', 'sub'].includes(platform(k).kind)], ['Aviones de Taiwán y aliados en vuelo', 'tw', k => platform(k).kind === 'air' && !k.ground], ['Aviones de Taiwán y aliados en tierra', 'tw', k => k.ground], ['Baterías y radares de Taiwán y aliados', 'tw', k => platform(k).kind === 'site']];
  return groups.map(([title, side, test]) => {
    const by = {};
    for (const k of w.kills) if (k.side === side && /** @type {any} */ (test)(k)) by[k.by || 'otra causa'] = (by[k.by || 'otra causa'] || 0) + k.n;
    return { title, side, rows: Object.entries(by).sort((a, b) => b[1] - a[1]) };
  }).filter(g => g.rows.length);
}

/** Lecciones concretas de esta partida. */
export function lessons(w) {
  const out = [], n = test => w.kills.filter(test).reduce((s, k) => s + k.n, 0);
  if (w.player === 'cn') {
    if (w.stats.deckOut?.cn) out.push('Un portaaviones tuyo quedó sin cubierta: alejarlo unos cientos de kilómetros y mantener cazas en patrulla compra tiempo para que los DF-21D peguen primero.');
    if (w.landing && w.landing.sunk > 10) out.push('Muchos transportes se perdieron en el mar: cortar las pistas y cubrir la flota con cazas antes de cruzar cambia el resultado.');
    return out;
  }
  if (w.stats.deckOut?.tw) out.push('Un portaaviones aliado quedó sin cubierta. Ayuda pelear de lejos: los LRASM llegan a 600 km y los YJ-83 de los J-15 a 180.');
  const ground = n(k => k.side === 'tw' && k.ground), air = n(k => k.side === 'tw' && !k.ground && platform(k).kind === 'air');
  if (ground > 8) out.push(`Perdiste ${ground} aviones en tierra. Moverlos a refugios antes de la oleada vale más que cualquier derribo.`);
  if (air > 10) out.push(`Cayeron ${air} aviones en vuelo. Contra una flota con antiaérea conviene tirar de lejos, muchos a la vez, o dejárselo a las baterías y los submarinos.`);
  if (w.convoy && n(k => k.type === 'carguero' && /Torpedo/.test(k.by)) > 1) out.push('Los submarinos hicieron el daño: hace falta un P-3C cerca del convoy desde el principio.');
  if (w.convoy && n(k => k.type === 'carguero' && /^YJ/.test(k.by)) > 1) out.push('Los misiles antibuque llegaron a los mercantes: necesitan un destructor pegado y cazas que alejen a los bombarderos.');
  if (w.war && w.depot.harpoon < 8 && w.landing) out.push('Te quedaste sin Harpoon. Los juegos de guerra públicos llegan a lo mismo: los antibuque se acaban antes que los blancos.');
  if (w.landing && w.landing.reserve > 8 && w.landing.beaches.some(b => b.cells > 2)) out.push(`Quedaron ${w.landing.reserve} batallones de reserva sin usar mientras el frente cedía.`);
  if (w.stats.reportsFalse > 1) out.push(`${w.stats.reportsFalse} informes resultaron falsos: por eso conviene comprobar antes de mover la flota.`);
  return out.slice(0, 3);
}
