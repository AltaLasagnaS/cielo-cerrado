// Estrecho 2027 sigue la misma regla de datos que el simulador: cada número dice de dónde sale (docs/DATOS-Y-FUENTES.md §1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLATFORMS } from '../src/data/theater/platforms.js';
import { WEAPONS } from '../src/data/theater/weapons.js';
import { dataOf, CONF_TXT } from '../src/data/theater/confidence.js';

test('estrecho: cada dato tiene confianza válida, y lo que dice ser público cita su ficha', () => {
  for (const [id, p] of Object.entries(PLATFORMS)) for (const [k, , v, , c] of dataOf(id)) {
    assert.ok(Number.isFinite(v) && CONF_TXT[c], `${id}.${k}`);
    if (c !== 'est') assert.ok(p.url, `${id}.${k} dice ser público y no cita`);
  }
  for (const [id, x] of Object.entries(WEAPONS)) assert.ok(CONF_TXT[x.conf], `arma ${id}: confianza ${x.conf}`);
});
