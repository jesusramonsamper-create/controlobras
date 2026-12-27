// Anticipo del presupuesto con desplegable claro (v82): sin anticipo, 30/40/50 % u otro porcentaje.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => { S.pres.push({ id: 7, num: '0007', cliente: 'Marta Prueba', desc: 'Baño', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [], hl: [{ h: 10, ph: 100 }], gl: [], ant: 40 }); save(); });
});
after(async () => { await app.cerrar(); });

const abrir = async () => { await app.run(() => fPres(7)); return app.page.locator('.ov select[name="ant"]'); };
const otroVisible = () => app.page.locator('.ov input[name="antO"]').isVisible();

test('1. el desplegable trae las opciones y marca la del presupuesto; «Otro» enseña el porcentaje', async () => {
  const s = await abrir();
  assert.deepEqual(await s.locator('option').allInnerTexts(), ['Sin anticipo: todo al final', 'Sí, el 30 % al aceptar', 'Sí, el 40 % al aceptar', 'Sí, el 50 % al aceptar', 'Otro porcentaje']);
  assert.equal(await s.inputValue(), '40');
  assert.equal(await otroVisible(), false);
  await s.selectOption('o');
  assert.equal(await otroVisible(), true);
  await app.page.fill('.ov input[name="antO"]', '35');
  await app.page.click('.ov button.p');
  const r = await app.run(() => ({ a: presAnt(S.pres.find(p => p.id == 7)), c: condList(S.pres.find(p => p.id == 7), 1210).join(' ') }));
  assert.equal(r.a, 35); assert.match(r.c, /el 35 % \(423,50 €\) a la aceptación/);
});

test('2. un porcentaje raro vuelve a abrirse en «Otro» con su número; «Sin anticipo» lo quita', async () => {
  const s = await abrir();
  assert.equal(await s.inputValue(), 'o'); assert.equal(await app.page.inputValue('.ov input[name="antO"]'), '35');
  await s.selectOption('0');
  await app.page.click('.ov button.p');
  const r = await app.run(() => { const p = S.pres.find(p => p.id == 7); return { a: presAnt(p), c: condList(p, 1210).join(' ') }; });
  assert.equal(r.a, 0); assert.match(r.c, /Forma de pago: a la finalización de los trabajos/); assert.doesNotMatch(r.c, /anticipo/i);
});

test('3. en Condiciones se elige el anticipo de siempre con el mismo desplegable', async () => {
  await app.run(() => fCond());
  await app.page.selectOption('.ov select[name="ant"]', '0');
  await app.page.click('.ov button.p');
  assert.equal(await app.run(() => cond().ant), 0);
  assert.deepEqual(app.errores, []);
});
