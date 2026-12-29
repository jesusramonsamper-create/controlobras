// Ficha de cliente con datos propios (v92). Datos inventados.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.tarifa = 40; S.emp.iva = 21;
    S.obras.push({ id: 901, nombre: 'Marta Prueba', desc: 'Cocina', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, irpf: 0, pres: 0, cobros: [], fac: null, estado: 'Terminada', fecha: '2026-11-02' });
    S.horas.push({ id: 5, obra: 901, h: 2, ph: 40, des: 'Mano de obra', f: '2026-11-02' });
    emitirFac(obra(901), { f: '2026-11-03', v: '', pago: 'Transferencia' });
    S.obras.push({ id: 902, nombre: 'Marta Prueba', desc: 'Baño', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, pres: 0, cobros: [], fac: null, estado: 'En Proceso', fecha: '2026-12-10' });
    window.confirm = m => ((window.__conf = m), true);
    save(); go('clientes');
  });
});
after(async () => { await app.cerrar(); });

test('1. nuevo cliente sin trabajos: se crea con todos sus datos y se ve en la ficha', async () => {
  await app.page.click('#m button:has-text("Nuevo cliente")');
  await app.page.fill('.ov [name=nom]', 'Comunidad C/ Falsa 3');
  await app.page.selectOption('.ov [name=tipo]', 'Comunidad de vecinos');
  await app.page.fill('.ov [name=nif]', 'h12345678');
  await app.page.fill('.ov [name=cont]', 'Pepe Ayudante (presidente)');
  await app.page.fill('.ov [name=tel]', '600000020');
  await app.page.fill('.ov [name=dir]', 'C/ Falsa 3');
  await app.page.fill('.ov [name=dirF]', 'C/ Falsa 3, oficina');
  await app.page.selectOption('.ov [name=iva]', '10');
  await app.page.selectOption('.ov [name=pago]', 'Transferencia');
  await app.page.click('.ov button.p');
  const t = await app.page.innerText('#m');
  assert.match(t, /🏘️ Comunidad C\/ Falsa 3[\s\S]*Comunidad de vecinos[\s\S]*Contacto: Pepe Ayudante \(presidente\)[\s\S]*600000020[\s\S]*Dirección fiscal: C\/ Falsa 3, oficina[\s\S]*NIF\/CIF: H12345678[\s\S]*IVA habitual 10 % · Paga por Transferencia/);
  assert.match(t, /Aún no tiene trabajos/);
  // al crear una obra, se rellena con sus datos
  await app.run(() => fObra());
  await app.page.fill('.ov [name=nombre]', 'comunidad c/ falsa 3'); await app.page.dispatchEvent('.ov [name=nombre]', 'change');
  assert.equal(await app.page.inputValue('.ov [name=tel]'), '600000020');
  assert.equal(await app.page.inputValue('.ov [name=nif]'), 'H12345678');
  assert.equal(await app.page.inputValue('.ov [name=iva]'), '10');
  await app.run(() => document.querySelectorAll('.ov').forEach(x => x.remove()));
  // avería rápida: IVA del cliente
  await app.run(() => avRapida(cliDe(CLIA)));
  assert.equal(await app.page.inputValue('#av-iv'), '10');
  await app.run(() => document.querySelectorAll('.ov').forEach(x => x.remove()));
});

test('2. editar un cliente que sale de sus obras: se cambia en las que no tienen factura y siguen juntas', async () => {
  await app.run(() => { CLIA = null; go('clientes'); cliAbrir('T600000009'); });
  assert.match(await app.page.innerText('#m'), /Estos datos salen de sus trabajos[\s\S]*📄 Facturas · 1/);
  await app.page.click('#m button:has-text("Editar datos")');
  assert.equal(await app.page.inputValue('.ov [name=tel]'), '600000009');
  await app.page.fill('.ov [name=nom]', 'Marta Prueba García');
  await app.page.fill('.ov [name=tel]', '600000099');
  await app.page.fill('.ov [name=mail]', 'marta@example.com');
  await app.page.click('.ov button.p');
  await app.page.waitForFunction(() => window.__conf);
  const r = await app.run(() => ({ conf: __conf, o1: [obra(901).nombre, obra(901).tel, obra(901).fac.snap.c.nombre], o2: [obra(902).nombre, obra(902).tel, obra(902).mail], g: cliTodos().filter(c => /Marta/.test(c.nom)).map(c => [c.nom, c.O.length, c.tels]) }));
  assert.match(r.conf, /1 obra o avería/);
  assert.deepEqual(r.o1, ['Marta Prueba', '600000009', 'Marta Prueba'], 'la facturada no cambia');
  assert.deepEqual(r.o2, ['Marta Prueba García', '600000099', 'marta@example.com']);
  assert.deepEqual(r.g, [['Marta Prueba García', 2, ['600000099', '600000009']]]);
  assert.match(await app.page.innerText('#m'), /👤 Marta Prueba García[\s\S]*marta@example.com[\s\S]*Historial · 2/);
  assert.deepEqual(app.errores, []);
});
