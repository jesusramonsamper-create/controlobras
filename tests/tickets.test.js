// Foto del ticket (v90). Tickets inventados.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.obras.push({ id: 902, nombre: 'Luis Ejemplo', desc: 'Enchufes', tel: '600000010', iva: 21, pres: 0, cobros: [], fac: null, estado: 'En Proceso', fecha: '2026-12-10' });
    save();
  });
});
after(async () => { await app.cerrar(); });

const T1 = `ALMACENES ELECTRICOS INVENTADOS SL
C/ Inventada 7
CIF: B-12.345.678
FACTURA SIMPLIFICADA 0012345
Fecha: 14/12/2026 10:32
CABLE H07V-K 2,5 100M   1   45,00
CAJA EMPOTRAR          10    3,90
SUBTOTAL                    48,90
BASE IMPONIBLE  IVA 21%   CUOTA
40,41            21%       8,49
TOTAL                       48,90
TARJETA                     48,90`;
const T2 = `*** Ferretería Ejemplo ***
NIF 12345678Z
22-11-26
Tornillos 2,40
Tacos 1,10
Total a pagar
3,50 €
Entregado 5,00
Cambio 1,50`;

test('1. lee proveedor, fecha, total, IVA y NIF de tickets distintos', async () => {
  const r = await app.run(([a, b]) => [tkLeer(a), tkLeer(b)], [T1, T2]);
  assert.deepEqual(r[0], { prov: 'ALMACENES ELECTRICOS INVENTADOS SL', nif: 'B12345678', f: '2026-12-14', t: 48.9, iva: 21, base: 40.41 });
  assert.deepEqual(r[1], { prov: 'Ferretería Ejemplo', nif: '12345678Z', f: '2026-11-22', t: 3.5, iva: 21, base: 2.89 });
});

const abrir = oid => app.run(async oid => {
  const c = document.createElement('canvas'); c.width = 300; c.height = 500;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 500); g.fillStyle = '#000'; g.font = '20px monospace'; g.fillText('TOTAL 48,90', 40, 400);
  const b = await new Promise(ok => c.toBlob(ok, 'image/png'));
  tkAbrir(b, oid);
}, oid);

test('2. con Drive: lo lee solo y se guarda en la obra (se factura a coste) con la foto', async () => {
  await app.run(T => {
    localStorage.setItem('drvOn', '1'); localStorage.setItem('drvCid', 'x'); DRV.tok = 'x'; DRV.exp = Date.now() + 1e7;
    window.tkOcr = async () => T; window.tkSync = () => {};
  }, T1);
  await abrir(902);
  await app.page.waitForSelector('#tk-st:has-text("Leído")');
  assert.equal(await app.page.inputValue('#tk-t'), '48.9');
  assert.equal(await app.page.inputValue('#tk-f'), '2026-12-14');
  assert.match(await app.page.innerText('#tk-b'), /40,41 €/);
  await app.page.fill('#tk-c', 'Cable y cajas');
  await app.page.click('#ov-tk [data-a="ok"]'); await app.page.waitForSelector('#ov-tk', { state: 'detached' });
  const r = await app.run(async () => { const g = S.gobra.at(-1), t = S.tick.at(-1); return { g: [g.obra, g.con, g.imp, g.iva, g.f, g.prov], t: [t.t, t.a, t.ref === g.id, g.tk === t.id], foto: !!(await fGet('tk' + t.id, 'v')), lin: obraLinesLive(obra(902)).some(l => l.con === 'Cable y cajas' && l.pu === 40.41) }; });
  assert.deepEqual(r.g, [902, 'Cable y cajas', 40.41, 21, '2026-12-14', 'ALMACENES ELECTRICOS INVENTADOS SL']);
  assert.deepEqual(r.t, [48.9, 'o', true, true]);
  assert.equal(r.foto, true); assert.equal(r.lin, true);
});

test('3. sin Drive: pones tú los datos y va a tus gastos; se ve el 🧾 en la lista', async () => {
  await app.run(() => { localStorage.removeItem('drvOn'); go('gastos'); S.per = 'todo'; });
  await abrir();
  assert.match(await app.page.innerText('#tk-st'), /Pon los datos viendo la foto/);
  await app.page.fill('#tk-p', 'Gasolinera Prueba'); await app.page.fill('#tk-t', '60.50');
  await app.page.selectOption('#tk-g', 'Furgoneta / Gasolina');
  await app.page.click('#ov-tk [data-a="ok"]'); await app.page.waitForSelector('#ov-tk', { state: 'detached' });
  const g = await app.run(() => S.gen.at(-1));
  assert.equal(g.cat, 'Furgoneta / Gasolina'); assert.equal(g.imp, 50); assert.equal(g.con, 'Compra en Gasolinera Prueba'); assert.ok(g.tk);
  assert.match(await app.page.innerText('#m'), /🧾 Compra en Gasolinera Prueba/);
  await app.page.click('#m [aria-label="Ver el ticket"]');
  await app.page.waitForSelector('.ov img[alt="Foto del ticket"]');
  assert.deepEqual(app.errores, []);
});
