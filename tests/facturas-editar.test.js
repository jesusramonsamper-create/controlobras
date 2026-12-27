// Facturas modificables (v83): mismo número, versión anterior guardada, el anticipo cambiado se descuenta bien en la
// final, volver a cargar lo de la obra, y borrar solo la última para que la numeración no tenga huecos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app, O = {};
before(async () => {
  app = await abrirApp(); await app.reset();
  O = await app.run(() => {
    S.pres.push({ id: 1, num: '0001', cliente: 'Marta Prueba', desc: 'Cocina', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [], hl: [{ h: 10, ph: 100 }], gl: [] });
    const oid = aceptarCore(S.pres[0]), o = obra(oid);
    const a = emitirAnt(o, { pct: 40, f: hoy(), v: hoy(), pago: '' });
    const fn = emitirFac(o, { f: hoy(), v: '', pago: 'Transferencia' });
    save(); tab = 'proc'; OBA.add(oid); ABR.add('f' + oid); ABR.add('a' + oid); render();
    return { oid, a, fn };
  });
});
after(async () => { await app.cerrar(); });

test('1. modificar la factura final: mismo número, totales nuevos, registro al día y versión anterior', async () => {
  assert.match(O.a, /-0001$/); assert.match(O.fn, /-0002$/);
  await app.run(oid => fFacEdit(oid), O.oid);
  const ov = app.page.locator('.ov form');
  assert.match(await ov.innerText(), new RegExp('Factura ' + O.fn));
  await ov.locator('[data-l="0"][data-c="pu"]').fill('110'); 
  await app.page.fill('.ov [name="cn"]', 'Marta Prueba López');
  assert.match(await ov.innerText(), /TOTAL\s+847,00 €/, '10 h × 110 = 1.100 − 400 = 700 + IVA');
  await ov.locator('button.ok').click();
  await app.page.waitForSelector('#ov-doc');
  const r = await app.run(oid => { const o = obra(oid), fr = FR().find(x => x.num === o.fac.num); return { num: o.fac.num, t: o.fac.snap.t, cli: o.fac.snap.c.nombre, ver: o.fac.ver.length, vt: o.fac.ver[0].snap.t, fr: [fr.t, fr.cli], mod: o.fac.mod, txt: document.getElementById('m').innerText, abierto: !!document.getElementById('ov-doc') }; }, O.oid);
  assert.equal(r.num, O.fn); assert.equal(r.t, 847); assert.equal(r.cli, 'Marta Prueba López');
  assert.equal(r.ver, 1); assert.equal(r.vt, 726);
  assert.deepEqual(r.fr, [847, 'Marta Prueba López']);
  assert.match(r.txt, new RegExp('Factura final ' + O.fn + ' · hecha · ✏️ modificada'));
  assert.match(r.txt, /Modificada el .* versiones anteriores: .*\(726,00 €\)/);
  assert.equal(r.abierto, true, 'ofrece abrir la nueva para mandársela al cliente');
  await new Promise(r => setTimeout(r, 150)); await app.run(() => document.querySelectorAll('.ov, #ov-doc').forEach(x => x.remove()));
});

test('2. modificar el anticipo: la factura final descuenta el importe nuevo', async () => {
  await app.run(oid => fFacEdit(oid, 0), O.oid);
  await app.page.fill('.ov [data-l="0"][data-c="pu"]', '500'); 
  await app.page.click('.ov form button.ok');
  const r = await app.run(oid => { const o = obra(oid), l = o.fac.snap.ls.find(x => /^Anticipo según factura/.test(x.con)); return { ant: o.ants[0].snap.t, ded: l.pu, fin: o.fac.snap.t, pct: o.ants[0].pct, toast: __toasts.at(-1) }; }, O.oid);
  assert.equal(r.ant, 605); assert.equal(r.ded, -500); assert.equal(r.fin, 726, '1.100 − 500 = 600 + IVA');
  assert.equal(r.pct, 50, '500 de 1.000 de la obra');
  assert.match(r.toast, /la factura final .* descuenta el anticipo nuevo/);
  await new Promise(r => setTimeout(r, 150)); await app.run(() => document.querySelectorAll('.ov, #ov-doc').forEach(x => x.remove()));
});

test('3. volver a cargar lo que tiene la obra ahora', async () => {
  await app.run(oid => { fFacEdit(oid); }, O.oid);
  await app.page.click('.ov [data-a="re"]');
  await app.page.click('.ov form button.ok');
  const t = await app.run(oid => obra(oid).fac.snap.b, O.oid);
  assert.equal(t, 500, 'vuelve a lo de la obra: 10 h × 100 − 500 de anticipo (quita el cambio a mano)');
  await new Promise(r => setTimeout(r, 150)); await app.run(() => document.querySelectorAll('.ov, #ov-doc').forEach(x => x.remove()));
});

test('4. borrar: solo la última; el anticipo no mientras la final lo descuente; el número se vuelve a usar', async () => {
  const r = await app.run(oid => {
    const o = obra(oid);
    facBorrar(oid, 0); const t1 = __toasts.at(-1);
    S.obras.push({ id: 77, nombre: 'Otra', pres: 100, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    const n3 = emitirFac(obra(77), { f: hoy(), v: '', pago: '' });
    facBorrar(oid); const t2 = __toasts.at(-1);
    const sigue = !!o.fac;
    facBorrar(77);
    const n3b = emitirFac(obra(77), { f: hoy(), v: '', pago: '' });
    return { t1, t2, sigue, n3, n3b, nfr: FR().filter(x => x.num === n3).length };
  }, O.oid);
  assert.match(r.t1, /descuenta este anticipo/);
  assert.match(r.t2, /Solo se puede borrar la última factura \(F\d{4}-0003\)/); assert.equal(r.sigue, true);
  assert.match(r.n3, /-0003$/); assert.equal(r.n3b, r.n3, 'el número borrado se vuelve a usar: sin huecos'); assert.equal(r.nfr, 1);
  assert.deepEqual(app.errores, []);
});
