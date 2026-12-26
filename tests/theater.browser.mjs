// Campaña «Estrecho 2027» en el navegador. Se corre igual que ui.browser.mjs (ver sus variables).
import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const url = process.env.TEST_URL || 'http://127.0.0.1:8000';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
  await page.goto(url);
  await page.waitForFunction(() => window.__dbg);

  // tutorial, como lo haría un jugador: cada paso avanza solo al hacer lo que pide
  const tut = () => page.evaluate(() => window.__dbg.theater.T.tut?.i);
  const step = n => page.waitForFunction(i => window.__dbg.theater.T.tut?.i === i, n, { timeout: 20000 });
  await page.click('#theaterBtn'); await page.click('#thTutGo'); assert.equal(await tut(), 0);
  await page.uncheck('#thAuto'); await page.click('[data-rate="60"]'); await step(1); await page.click('[data-rate="0"]');
  const box = await page.locator('#thMap').boundingBox(), drag = async (x0, y0, x1, y1, button) => { await page.mouse.move(box.x + x0, box.y + y0); await page.mouse.down({ button }); await page.mouse.move(box.x + x1, box.y + y1, { steps: 4 }); await page.mouse.up({ button }); };
  await drag(300, 200, 360, 230, 'right'); await step(2);
  await drag(2, 2, box.width - 3, box.height - 3, 'left'); await step(3);
  assert.match(await page.locator('#thUnit').innerText(), /unidades elegidas/i);
  await page.mouse.click(box.x + box.width - 40, box.y + 60, { button: 'right' }); await step(4);
  await page.evaluate(() => window.__dbg.theater.select({ type: 'base', id: 'hualien' }, true));
  await page.locator('[data-cmd="despegar"]:not([disabled])').first().click(); await page.click('#thMap', { position: { x: 60, y: 60 } }); await step(5);
  await page.click('#thTutNext'); assert.equal(await page.locator('#thTutNext').count(), 0, 'el último paso no se saltea');
  // paneles: el 3D cambia de lugar y de tamaño, y lo recuerda
  const h0 = (await page.locator('.th-3d').boundingBox()).height, sp = await page.locator('#thSplit').boundingBox();
  await page.mouse.move(sp.x + 300, sp.y + 2); await page.mouse.down(); await page.mouse.move(sp.x + 300, sp.y - 150, { steps: 4 }); await page.mouse.up();
  assert.ok((await page.locator('.th-3d').boundingBox()).height < h0 - 100, 'el 3D se achica');
  for (const l of ['abajo', 'chico', 'oculto', 'arriba']) { await page.click('#thLayout'); assert.equal(await page.locator('#theater').getAttribute('data-layout'), l); assert.equal(await page.locator('.th-3d').isVisible(), l !== 'oculto'); assert.ok((await page.locator('#thMap').boundingBox()).height > 150); }
  await page.click('#thTutEnd'); await page.keyboard.press('Escape');
  assert.equal(await page.locator('#theater').isVisible(), false);

  // campaña «Estrecho 2027»: abre, arma una patrulla, corre el tiempo y cierra sin tocar el simulador
  const simT = await page.evaluate(() => window.__S.t);
  await page.click('#theaterBtn'); await page.click('[data-mode="gris"]');
  await page.evaluate(() => window.__dbg.theater.select({ type: 'base', id: 'hualien' }, true));
  await page.click('[data-cmd="mision"]'); await page.click('#thMap', { position: { x: 100, y: 100 } });
  await page.uncheck('#thAuto'); await page.click('[data-rate="1800"]');
  await page.waitForFunction(() => window.__dbg.theater.T.w.t > 3600);
  await page.click('[data-rate="0"]'); await page.click('[data-tab="misiones"]');
  assert.match(await page.locator('#thTab').innerText(), /Patrulla 1/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#theater').isVisible(), false);
  assert.equal(await page.locator('#home').isVisible(), true, 'al salir vuelve al menú');
  assert.equal(await page.evaluate(() => window.__S.t), simT, 'la campaña no mueve el simulador');
  await page.click('#theaterBtn'); await page.click('#thHelp');
  assert.match(await page.locator('#thResume').innerText(), /Continuar/, 'la práctica quedó en curso');
  assert.equal(await page.locator('[data-mode="m2"]').isDisabled(), true, 'la misión 2 se abre al aprobar la 1');
  await page.click('[data-mode="m1"]'); await page.click('[data-tab="misiones"]'); await page.click('#thManual');
  await page.waitForFunction(() => /vas sin automatismos/.test(document.querySelector('#thTab').textContent));
  await page.evaluate(() => { window.__dbg.theater.T.w.auto.qra = true; });
  await page.uncheck('#thAuto').catch(() => {});
  await page.click('[data-rate="1800"]');
  await page.waitForFunction(() => window.__dbg.theater.T.w.over, null, { timeout: 90000 });
  assert.match(await page.locator('#thModal').innerText(), /Misión (no )?cumplida/);
  await page.evaluate(() => { const T = window.__dbg.theater.T; T.camp.next = 5; });
  await page.evaluate(() => { const T = window.__dbg.theater.T; T.camp.next = 10; T.camp.ending = null; });
  await page.locator('#thHelp').dispatchEvent('click'); await page.click('[data-mode="m10"]');
  assert.equal(await page.locator('[data-decide]').count(), 3, 'antes de la misión 10 hay una decisión');
  await page.click('[data-decide="1"]');
  assert.match(await page.locator('#thTab').innerText().then(async t => t || page.waitForTimeout(400).then(() => page.locator('#thTab').innerText())), /./);
  await page.waitForFunction(() => /Frente terrestre/i.test(document.querySelector('#thTab').textContent));
  for (const m of ['c2', 'c3', 'c4', 'c5', 'c6', 'pacifico', 'm4', 'm5']) {
    await page.locator('#thHelp').dispatchEvent('click'); await page.click(`[data-mode="${m}"]`); await page.click('[data-rate="1800"]');
    await page.waitForFunction(() => window.__dbg.theater.T.w.t > 1800 || window.__dbg.theater.T.w.over, null, { timeout: 90000 });
  }
  // portaaviones: la ficha del buque muestra su grupo aéreo y se puede despegar desde ahí
  await page.locator('#thHelp').dispatchEvent('click'); await page.click('[data-mode="pacifico"]');
  await page.evaluate(() => { const T = window.__dbg.theater; T.select({ type: 'unit', id: T.T.w.units.find(u => u.type === 'cvn').id }); });
  await page.waitForFunction(() => /Grupo aéreo/i.test(document.querySelector('#thUnit').textContent));
  await page.locator('#thUnit [data-cmd="despegar"][data-type="fa18"]').first().click();
  assert.ok(await page.evaluate(() => window.__dbg.theater.T.w.units.some(u => u.type === 'fa18')), 'despega desde la cubierta');
  await page.locator('#thHelp').dispatchEvent('click'); await page.click('[data-mode="guerra"]');
  await page.uncheck('#thAuto').catch(() => {}); await page.click('[data-rate="1800"]');
  await page.waitForFunction(() => window.__dbg.theater.T.w.over, null, { timeout: 90000 });
  assert.match(await page.locator('#thModal').innerText(), /Parte final/i);
  await page.click('#thOk');
  // una misión a medias se retoma después de recargar la página
  await page.locator('#thHelp').dispatchEvent('click'); await page.click('[data-mode="m5"]');
  await page.waitForFunction(() => /Oficial de guardia/i.test(document.querySelector('#thTab').textContent));
  await page.click('[data-cmd="barrer"]'); await page.click('[data-rate="300"]');
  await page.waitForFunction(() => window.__dbg.theater.T.w.t > 900); await page.click('[data-rate="0"]');
  const at = await page.evaluate(() => window.__dbg.theater.T.w.t);
  await page.reload(); await page.waitForFunction(() => window.__dbg?.theater); await page.click('#theaterBtn'); await page.click('#thResume');
  assert.equal(await page.evaluate(() => window.__dbg.theater.T.w.t), at);
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
  console.log('Estrecho 2027: consola, misiones, decisiones, parte final, guardar y retomar OK');
} finally { await browser.close(); }
