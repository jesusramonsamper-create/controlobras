// Preparación de la obra (v74): materiales y herramientas por separado; materiales elegidos del almacén como las
// herramientas (varios a la vez, con cantidad, y otro que no está); la orden de trabajo por partes.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.stock = [
      { id: 1, nombre: 'Cable 2,5 mm²', cantidad: 300, unidad: 'm', precioCompra: 0.4, precioVenta: 0.8 },
      { id: 2, nombre: 'Caja de registro', cantidad: 20, unidad: 'unidades', precioCompra: 1, precioVenta: 2 },
      { id: 3, nombre: 'Tubo corrugado 20', cantidad: 100, unidad: 'm', precioCompra: 0.3, precioVenta: 0.6 }
    ];
    S.herr = [{ id: 11, nom: 'Taladro percutor', ub: '' }, { id: 12, nom: 'Pelacables', ub: '' }];
    S.obras.push({ id: 901, nombre: 'Marta Prueba', desc: 'Cocina', iva: 21, cobros: [], fac: null, estado: 'En Proceso', tareas: [{ id: 1, t: 'Cablear cocina', ok: false }, { id: 2, t: 'Montar cuadro', ok: false }] });
    save(); tab = 'proc'; OBA.add(901); ABR.add('k901'); ABR.add('K901'); render();
  });
});
after(async () => { await app.cerrar(); });

test('1. herramientas y materiales en apartados separados', async () => {
  const r = await app.run(() => [...document.querySelectorAll('details[data-chk] > summary')].map(x => x.innerText));
  assert.deepEqual(r, ['🔧 Herramientas para llevar · 0/0', '📦 Materiales para llevar · 0/0']);
});

test('2. + Materiales: varios del almacén con cantidad y otro que no está', async () => {
  await app.page.click('details[data-chk="mat"] button:has-text("+ Materiales")');
  await app.page.fill('.ov #mq', 'cable');
  assert.equal(await app.page.locator('.ov input[data-id]').count(), 1);
  await app.page.check('.ov input[data-id="1"]');
  await app.page.fill('.ov input[data-c="1"]', '50');
  await app.page.dispatchEvent('.ov input[data-c="1"]', 'input');
  await app.page.fill('.ov #mq', '');
  await app.page.check('.ov input[data-id="2"]');
  await app.page.fill('.ov input[data-c="2"]', '6'); await app.page.dispatchEvent('.ov input[data-c="2"]', 'input');
  await app.page.click('.ov [data-a="lib"]');
  await app.page.fill('.ov input[name=n]', 'Regleta 10 mm²');
  await app.page.fill('.ov form input[name=c]', '4');
  await app.page.click('.ov form:has(input[name=n]) button.p');
  await app.page.waitForFunction(() => document.querySelector('.ov #mok').textContent === 'Añadir 3 materiales');
  await app.page.click('.ov #mok');
  const r = await app.run(() => obra(901).chk.map(x => [x.t, x.nom, x.cant, x.u, x.mid || null]));
  assert.deepEqual(r, [['mat', 'Cable 2,5 mm²', 50, 'm', 1], ['mat', 'Caja de registro', 6, '', 2], ['mat', 'Regleta 10 mm²', 4, '', null]]);
  // lo que ya está sale marcado y no se puede volver a elegir
  await app.run(() => fChkMat(901));
  assert.equal(await app.page.isDisabled('.ov input[data-id="1"]'), true);
  await app.page.click('.ov [data-a="x"]');
  await app.run(() => { addChk(obra(901), 'herr', 'Taladro percutor'); addChk(obra(901), 'herr', 'Pelacables'); save(); render(); });
});

test('3. la orden de trabajo se crea por partes: tareas, herramientas y materiales', async () => {
  await app.run(() => crearParte(901));
  const h = await app.page.locator('.ov input[data-h]').count(), m = await app.page.locator('.ov input[data-m]').count();
  assert.deepEqual([h, m], [2, 3]);
  await app.page.uncheck('.ov input[data-t="2"]');
  await app.page.uncheck('.ov input[data-h="npelacables"]');
  await app.page.uncheck('.ov input[data-m="n' + await app.run(() => norm('Regleta 10 mm²')) + '"]');
  await app.page.click('.ov [data-a="ok"]');
  const r = await app.run(() => { const p = S.partes.at(-1); return { t: p.tareas.map(x => x.t), h: p.herr.map(x => x.nom), m: p.mats.map(x => [x.nom, x.cant, x.mid || null]), cards: [...document.querySelectorAll('[data-pt] > b')].map(b => b.innerText) }; });
  assert.deepEqual(r.t, ['Cablear cocina']);
  assert.deepEqual(r.h, ['Taladro percutor']);
  assert.deepEqual(r.m, [['Cable 2,5 mm²', 50, 1], ['Caja de registro', 6, 2]]);
  assert.deepEqual(r.cards, ['📝 Tareas', '🔧 Herramientas a llevar', '📦 Materiales a llevar']);
  // en la orden, «+ Materiales» usa el mismo selector del almacén
  await app.page.click('[data-pt="m"] button:has-text("+ Materiales")');
  await app.page.check('.ov input[data-id="3"]'); await app.page.click('.ov #mok');
  assert.deepEqual(await app.run(() => S.partes.at(-1).mats.map(x => x.nom)), ['Cable 2,5 mm²', 'Caja de registro', 'Tubo corrugado 20']);
  assert.deepEqual(app.errores, []);
});
