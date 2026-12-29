// Ficha de cliente y avería rápida (v90). Datos inventados.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.tarifa = 40; S.emp.iva = 21; S.emp.dp = { u: 'viaje', pu: 20 };
    S.stock = [{ id: 1, nombre: 'Diferencial 40A 30mA', unidad: 'unidades', precioVenta: 50, precioCompra: 30, cantidad: 5, ivaC: 21 }];
    S.obras.push({ id: 901, nombre: 'Marta Prueba', desc: 'Cocina', tel: '600 000 009', dir: 'C/ Inventada 7', iva: 21, irpf: 0, pres: 0, cobros: [], fac: null, estado: 'Terminada', fecha: '2026-11-02' });
    S.horas.push({ id: 5, obra: 901, h: 10, ph: 40, des: 'Mano de obra', f: '2026-11-02' });
    emitirFac(obra(901), { f: '2026-11-03', v: '', pago: 'Transferencia' });
    obra(901).cobros.push({ f: '2026-11-10', i: 200 });
    S.pres.push({ id: 7, num: '0007', cliente: 'marta prueba', desc: 'Baño', estado: 'Pendiente', fecha: '2026-12-01', iva: 21, dto: 0, lin: [], hl: [], gl: [] });
    S.obras.push({ id: 902, nombre: 'Luis Ejemplo', desc: 'Enchufes', tel: '600000010', dir: 'C/ Falsa 3', iva: 21, pres: 0, cobros: [], fac: null, estado: 'En Proceso', fecha: '2026-12-10' });
    save(); go('clientes');
  });
});
after(async () => { await app.cerrar(); });

test('1. clientes: se juntan por teléfono o nombre, ficha con historial, lo que debe y nota', async () => {
  const t = await app.page.innerText('#m');
  assert.match(t, /Clientes · 2/);
  assert.match(t, /1 te deben dinero: 284,00 €/, '10 h × 40 = 400 + IVA = 484 − 200 cobrados');
  await app.page.fill('#cli-q', '600000010');
  assert.equal(await app.page.locator('#cli-l [data-s]:visible').count(), 1);
  await app.page.fill('#cli-q', 'inventada');
  await app.page.click('#cli-l [data-s]:visible');
  const f = await app.page.innerText('#m');
  assert.match(f, /👤 Marta Prueba/); assert.match(f, /600 000 009/); assert.match(f, /C\/ Inventada 7/);
  assert.match(f, /Facturado\s+484,00 €\s+Cobrado\s+200,00 €\s+Te debe\s+284,00 €/);
  assert.match(f, /Historial · 2/); assert.match(f, /Presupuesto P0007/); assert.match(f, /debe 284,00 €/);
  await app.page.fill('#cli-n', 'La llave la tiene la vecina'); await app.page.dispatchEvent('#cli-n', 'change');
  assert.equal(await app.run(() => cliNota(cliDe('T600000009'))), 'La llave la tiene la vecina');
  // desde el historial, a la obra
  await app.page.click('#m .ln:has-text("Por administración")');
  assert.equal(await app.run(() => tab), 'term');
});

test('2. avería rápida de un cliente que ya tienes: se terminan en una pantalla parte, factura y cobro', async () => {
  await app.run(() => avRapida());
  await app.page.fill('#av-c', 'Marta Prueba'); await app.page.dispatchEvent('#av-c', 'change');
  assert.equal(await app.page.inputValue('#av-t'), '600 000 009'); assert.equal(await app.page.inputValue('#av-d'), 'C/ Inventada 7');
  await app.page.fill('#av-q', 'Salta el diferencial');
  await app.page.click('#ov-av [data-a="ya"]');
  await app.page.waitForSelector('#ov-avt');
  await app.page.fill('#avt-h', '1.5');
  assert.equal(await app.page.isChecked('#avt-ds'), true, 'desplazamiento marcado con tu precio');
  await app.page.fill('#avt-q', 'difer');
  await app.page.click('#avt-r [data-a="ms"]');
  await app.page.fill('#avt-tr', 'Cambio del diferencial del cuadro general');
  assert.match(await app.page.innerText('#avt-tot'), /Base\s+130,00 €[\s\S]*TOTAL\s+157,30 €/, '1,5 h × 40 + 20 + 50');
  await app.page.selectOption('#avt-pg', 'Bizum');
  await app.page.locator('#avt-fc').scrollIntoViewIfNeeded(); const bx = await app.page.locator('#avt-fc').boundingBox();
  await app.page.mouse.move(bx.x + 40, bx.y + 60); await app.page.mouse.down(); await app.page.mouse.move(bx.x + 160, bx.y + 90, { steps: 8 }); await app.page.mouse.up();
  await app.page.click('#ov-avt [data-a="fin"]');
  await app.page.waitForSelector('text=Avería terminada');
  const r = await app.run(() => {
    const o = S.obras.at(-1), p = S.pcl.at(-1);
    return { aver: o.aver, est: o.estado, fac: o.fac.num, t: o.fac.snap.t, cob: o.cobros, stock: stk(1).cantidad, pc: [p.estado, p.firma.n, p.trab, p.h, p.tipo], age: S.age.filter(e => e.obra === o.id).map(e => e.ok), hist: cliDe('T600000009').L.length };
  });
  assert.equal(r.aver, true); assert.equal(r.est, 'Terminada');
  assert.match(r.fac, /^F\d{4}-0002$/); assert.equal(r.t, 157.3);
  assert.deepEqual(r.cob, [{ f: await app.run(() => lhoy()), i: 157.3, via: 'Bizum' }]);
  assert.equal(r.stock, 4);
  assert.deepEqual(r.pc, ['conforme', 'Marta Prueba', 'Cambio del diferencial del cuadro general', 1.5, 'Avería']);
  assert.deepEqual(r.age, [true]);
  assert.equal(r.hist, 4, 'en su ficha: la obra, la avería, el presupuesto y el parte');
  assert.match(await app.page.innerText('.ov'), /factura F\d{4}-0002 de 157,30 €[\s\S]*cobrada/);
  await app.run(() => document.querySelectorAll('.ov').forEach(x => x.remove()));
});

test('3. aviso para otro día: queda pendiente y en el calendario; «lo paga más tarde» deja la factura por cobrar', async () => {
  await app.run(() => avRapida());
  await app.page.fill('#av-c', 'Ana Nueva'); await app.page.fill('#av-q', 'No funciona el portero');
  assert.equal(await app.page.inputValue('#av-iv'), '21');
  await app.page.selectOption('#av-iv', '10');
  await app.page.selectOption('#av-w', 'otro'); await app.page.fill('#av-f', '2027-01-05'); await app.page.fill('#av-h', '10:00');
  await app.page.click('#ov-av [data-a="ok"]');
  const r = await app.run(() => { const o = S.obras.at(-1), e = S.age.at(-1); return { est: o.estado, tab, e: [e.f, e.hora, e.obra === o.id], btn: document.getElementById('m').innerText.includes('Terminar avería') }; });
  assert.deepEqual(r, { est: 'Pendiente de empezar', tab: 'aver', e: ['2027-01-05', '10:00', true], btn: true });
  await app.run(() => avTerminar(S.obras.at(-1).id));
  await app.page.fill('#avt-h', '1'); await app.page.fill('#avt-tr', 'Cambio de alimentador');
  await app.page.selectOption('#avt-pg', 'Lo paga más tarde');
  assert.equal(await app.page.inputValue('#avt-iv'), '10', 'sale el IVA elegido en el aviso');
  assert.match(await app.page.innerText('#avt-tot'), /IVA 10 %\s+6,00 €[\s\S]*TOTAL\s+66,00 €/);
  await app.page.click('#ov-avt [data-a="fin"]');
  await app.page.waitForSelector('text=pendiente de cobro');
  const q = await app.run(() => { const o = S.obras.at(-1); return { cob: o.cobros.length, v: o.fac.v, pen: cliDe(cliNomK('Ana Nueva')).pen, pc: S.pcl.at(-1).estado }; });
  assert.equal(q.cob, 0); assert.ok(q.v); assert.equal(q.pen, 66, '1 h × 40 + 20 desplazamiento + IVA del 10 %'); assert.equal(q.pc, 'pendiente');
  assert.deepEqual(app.errores, []);
});
