// @ts-check
// Avisos sonoros sintetizados en el momento (sin archivos). Se apagan con el botón de la barra.
const KEY = 'cc.estrecho.sonido';
/** @type {AudioContext | null} */ let ctx = null;
let on = true;
try { on = window.localStorage.getItem(KEY) !== 'no'; } catch { /* sin almacenamiento */ }

export const soundOn = () => on;
export function toggleSound() { on = !on; try { window.localStorage.setItem(KEY, on ? 'si' : 'no'); } catch { /* sin almacenamiento */ } if (on) play('contacto'); return on; }

// [frecuencia Hz, inicio s, duración s, forma]
/** @type {Record<string, [number, number, number, OscillatorType][]>} */
const SOUNDS = {
  contacto: [[880, 0, 0.09, 'sine'], [1320, 0.1, 0.12, 'sine']],
  misiles: [[620, 0, 0.16, 'square'], [440, 0.18, 0.16, 'square'], [620, 0.36, 0.16, 'square'], [440, 0.54, 0.2, 'square']],
  perdida: [[220, 0, 0.35, 'sawtooth'], [147, 0.25, 0.5, 'sawtooth']],
  informe: [[1500, 0, 0.04, 'square'], [1500, 0.08, 0.04, 'square'], [1900, 0.16, 0.05, 'square']],
  puerto: [[523, 0, 0.12, 'triangle'], [659, 0.12, 0.12, 'triangle'], [784, 0.24, 0.2, 'triangle']],
};
const ALIAS = { intrusion: 'contacto', base: 'perdida', desembarco: 'misiles', inspeccion: 'informe', politica: 'informe', fin: 'puerto' };

export function play(kind) {
  if (!on) return;
  const notes = SOUNDS[kind] || SOUNDS[ALIAS[kind]];
  if (!notes || !window.AudioContext) return;
  try {
    ctx ||= new window.AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    for (const [f, at, d, type] of notes) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(type === 'sine' ? 0.07 : 0.03, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
    }
  } catch { /* sin audio: se juega igual */ }
}
