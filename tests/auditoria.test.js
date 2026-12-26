// Invariantes de la auditoría de interacciones (tests/fixtures/auditoria-casos.js,
// contra el motor real): delegación por capas, daño, guía y emisiones, canales, fin de corrida, repetición,
// contactos e importación. Antes de las correcciones fallaban 26; acá se exige que se sostengan todas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases, cleanup } from './fixtures/auditoria-casos.js';

for (const c of cases) {
  test(`auditoría ${c.audit}: ${c.id} — ${c.expected}`, async () => {
    try {
      const r = await c.run();
      // una pregunta de diseño (recepción pasiva de interferencia en silencio) no es un fallo
      if (!r.designQuestion) assert.ok(r.holds, JSON.stringify(r.observed));
    } finally { cleanup(); }
  });
}
