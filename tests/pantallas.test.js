// Recorre todas las pantallas con datos de ejemplo y comprueba que ninguna falla.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

const PANTALLAS = ['home', 'elec', 'pres', 'rech', 'proc', 'term', 'cobros', 'sinfac', 'segp', 'stock', 'herr', 'gastos', 'bal', 'agenda', 'pdt', 'rent', 'est',
  'rep', 'rpres', 'rrech', 'rproc', 'rterm', 'aver', 'averterm', 'rsp', 'rspterm', 'ges', 'cv', 'cvc', 'cvp', 'cvt', 'cvv', 'pend', 'tpend', 'partes', 'pcl', 'chk', 'antp'];

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.pres.push({ id: 1, num: nextNum(), cliente: 'Ana', tel: '600', estado: 'Pendiente', fecha: '2026-01-01', iva: 21, dto: 0, lin: [{ mid: 1, cant: 2, pv: 10 }], hl: [{ h: 2, ph: 35, con: '' }], gl: [] });
    S.pres.push({ id: 2, num: nextNum(), cliente: 'Luis', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [{ mid: 1, cant: 1, pv: 10 }], hl: [], gl: [] });
    aceptar(2);
    S.pres.push({ id: 3, num: nextNum(), cliente: 'Eva', tel: '622', estado: 'Pendiente', fecha: hoy(), env: addD(lhoy(), -3), iva: 21, dto: 0, lin: [], hl: [{ h: 1, ph: 50 }], gl: [] });
    S.pres.push({ id: 4, num: nextNum(), cliente: 'Pepe', tel: '633', estado: 'Pendiente', fecha: hoy(), env: addD(lhoy(), -6), iva: 21, dto: 0, lin: [], hl: [{ h: 1, ph: 50 }], gl: [] });
    S.pres[0].env = addD(lhoy(), -10);
    const oa = S.obras.find(x => x.presId == 2); S.obras.push({ id: 70, nombre: 'Anticipo SL', tel: '644', pres: 500, presId: 0, antP: 60, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    emitirAnt(obra(70), { pct: 60, f: hoy(), v: hoy() });
    const o = { id: 50, nombre: 'Bar', tel: '611', pres: 0, estado: 'Terminada', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null };
    S.obras.push(o); S.horas.push({ id: 51, obra: 50, h: 3, ph: 35, des: 'x', f: hoy() }); emitirFac(o, { f: hoy(), v: '2000-01-01' });
    S.gen.push({ id: 60, cat: 'Vehículo', con: 'Gasoil', prov: '', imp: 50, iva: 21, f: hoy() });
    save();
  });
});
after(async () => { await app.cerrar(); });

for (const p of PANTALLAS) {
  test('pantalla ' + p, async () => {
    const r = await app.run(p => { tab = p; render(); return { txt: document.getElementById('m').innerText.length }; }, p);
    assert.ok(r.txt > 10, 'la pantalla muestra contenido');
    assert.deepEqual(app.errores, []);
  });
}

test('documentos: presupuesto y factura se generan en pantalla y en PDF', async () => {
  const r = await app.run(async () => {
    pdfPres(1); const a = document.getElementById('doc').innerText.includes('PRESUPUESTO'); document.querySelectorAll('#ov-doc').forEach(x => x.remove());
    pdfFac(50); const b = document.getElementById('doc').innerText.includes('FACTURA'); document.querySelectorAll('#ov-doc').forEach(x => x.remove());
    const o = obra(50), blob = await pdfBlob(facT(o.fac.snap, { tit: 'FACTURA', num: 'Nº ' + o.fac.num, f: o.fac.f, cob: 0, pie: '' }));
    pdfAnt(70, 0); const c = document.getElementById('doc').innerText.includes('FACTURA DE ANTICIPO'); document.querySelectorAll('#ov-doc').forEach(x => x.remove());
    const segp = (tab = 'segp', render(), document.getElementById('m').innerText);
    const home = (tab = 'home', render(), document.getElementById('m').innerText);
    return { a, b, c, pdf: blob.size > 1000, segp: ['Caducan pronto', 'Sin respuesta', 'Caducados'].every(x => segp.includes(x)), home: ['Anticipos por cobrar', 'Sin respuesta', 'Caducan pronto', 'Caducados'].every(x => home.includes(x)) };
  });
  assert.deepEqual(r, { a: true, b: true, c: true, pdf: true, segp: true, home: true });
  assert.deepEqual(app.errores, []);
});
