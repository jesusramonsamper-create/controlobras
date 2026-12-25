// Entrada de compra: leer la factura en PDF (formato de Obramat), revisar las líneas y sumarlas al almacén.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { abrirApp } = require('./_app');

let app, pdf;
// Factura de prueba con la misma maqueta que las de Obramat (artículo y código de barras en dos renglones, columnas de precios)
const LINEAS = [
  ['ASPIRADOR 20L 1400W T/ELECT STAYER', '8427648748354', 1, 61.98, 75.00, 75.00],
  ['5 SCHUKOS MONOBLOCK ASFORA BCO', '3606480843419', 3, 11.83, 14.31, 42.93],
  ['HILO LH H07Z1-K 2.5MM2 100M AZ', '8436558056152', 1, 38.86, 47.02, 47.02],
  ['CABLE RV-K 3G 2.5MM2 25M NGR', '8436558056480', 2, 45.45, 55.00, 110.00],
  ['AUTOMATICO 2P 2MOD 16A SCH ACTI9', '3606480390784', 3, 9.90, 11.98, 35.94],
  ['SACO RAFIA 25KG', '8435238042003', 2, 0.15, 0.18, 0.36],
];
const HTML = `<html><body style="font-family:sans-serif;font-size:10px;margin:30px">
<h2 style="text-align:center">FACTURA F0018-027-01-07/0009999</h2><p style="text-align:right">15 Diciembre 2026</p>
<p>OBRAMAT ZARAGOZA<br>CALLE DE PRUEBA 1</p><p><b>Cliente de prueba</b></p>
<table border="1" cellspacing="0" cellpadding="3" style="border-collapse:collapse;width:100%">
<tr><th>ARTÍCULO Y REFERENCIA</th><th>CANT.</th><th>PRECIO UNIT. SIN IVA</th><th>TASA</th><th>PRECIO UNIT. CON IVA</th><th>DESCUENTO UNIT. SIN IVA</th><th>TOTAL</th></tr>
${LINEAS.map(([d, e, q, ps, pc, t]) => `<tr><td>${d}<br>${e}</td><td align="center">${q}</td><td align="center">${ps.toFixed(2)}</td><td align="center">21%</td><td align="center">${pc.toFixed(2)}</td><td></td><td align="center">${t.toFixed(2)}</td></tr>`).join('')}
</table><p>DESGLOSE TOTALES</p><table border="1"><tr><td>TOTAL ART.</td><td>TASA</td><td>TOTAL BI</td></tr><tr><td>12</td><td>21%</td><td>258.43</td></tr></table>
<p>BRICOLAJE BRICOMAN, S.L.U. · WWW.OBRAMAT.ES</p></body></html>`;

before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => { S.stock[0].nombre = 'Regleta 5 tomas'; S.stock[0].unidad = 'unidades'; });   // que no se parezca a nada de la factura
  const p2 = await app.page.context().newPage(); await p2.setContent(HTML); pdf = await p2.pdf({ format: 'A4' }); await p2.close();
  // Como en el HTML único: la librería de PDF va dentro de la página (desde file:// el navegador no deja cargar módulos sueltos)
  const v = path.join(__dirname, '..', 'js', 'vendor', 'pdfjs');
  await app.run(([a, b]) => { window.__PDFJS_SRC = a; window.__PDFJS_WORKER = b; }, [fs.readFileSync(path.join(v, 'pdf.min.js'), 'utf8'), fs.readFileSync(path.join(v, 'pdf.worker.min.js'), 'utf8')]);
});
after(async () => { await app.cerrar(); });

const cargar = async () => {
  await app.page.setInputFiles('#ov-cmp input[data-k="pdf"]', { name: 'factura.pdf', mimeType: 'application/pdf', buffer: pdf });
  await app.page.waitForFunction(() => /Leídas|No he|No se ha/.test(document.getElementById('cmp-st').textContent), null, { timeout: 20000 });
  return app.run(() => document.getElementById('cmp-st').textContent);
};

test('1. lee la factura PDF: líneas, proveedor, número, fecha y lo que trae cada unidad', async () => {
  await app.run(() => { S.stock.push({ id: 2, nombre: 'Automático 2P 16A Acti9', unidad: 'unidades', cantidad: 4, precioCompra: 9, precioVenta: 14, ivaC: 21, stockMinimo: 2 }); tab = 'stock'; render(); fCompra(); });
  const st = await cargar();
  assert.match(st, /Leídas 6 líneas/);
  const r = await app.run(() => ({ prov: CMP.prov, num: CMP.num, f: CMP.f, ls: CMP.ls.map(l => [l.dest, l.q, l.pc, l.fac, l.u, l.sid || '']) }));
  assert.equal(r.prov, 'Obramat'); assert.equal(r.num, 'F0018-027-01-07/0009999'); assert.equal(r.f, '2026-12-15');
  assert.deepEqual(r.ls, [
    ['h', 1, 61.98, 1, 'unidades', ''],      // aspirador → herramienta
    ['n', 3, 11.83, 5, 'unidades', ''],      // caja de 5 schukos
    ['n', 1, 38.86, 100, 'metros', ''],      // rollo de 100 m
    ['n', 2, 45.45, 25, 'metros', ''],
    ['m', 3, 9.9, 1, 'unidades', 2],         // se parece a un material que ya hay
    ['n', 2, 0.15, 1, 'unidades', ''],
  ]);
  const res = await app.run(() => document.getElementById('cmp-res').innerText);
  assert.match(res, /6 líneas/); assert.match(res, /5 al almacén · 1 herramienta/); assert.match(res, /311[.,]25/);
});

test('2. al guardar suma al almacén, crea los nuevos, apunta la herramienta y recuerda cada artículo', async () => {
  // El saco no se apunta
  await app.page.selectOption('#ov-cmp .cmpl[data-i="5"] select[data-k="dest"]', 'x');
  await app.page.click('#ov-cmp [data-a="ok"]');
  const r = await app.run(() => ({
    auto: S.stock.find(s => s.id === 2), hilo: S.stock.find(s => /HILO LH/.test(s.nombre)), sch: S.stock.find(s => /SCHUKOS/.test(s.nombre)),
    n: S.stock.length, herr: S.herr.map(h => [h.nom, h.pr, h.des]), cmp: S.cmp.length, ean: S.eanStk['e:8435238042003'], mem: S.eanStk['e:8436558056152'], abierto: !!document.getElementById('ov-cmp'), t: window.__toasts.at(-1),
  }));
  assert.equal(r.auto.cantidad, 7); assert.equal(r.auto.precioCompra, 9.9);
  assert.equal(r.hilo.cantidad, 100); assert.equal(r.hilo.unidad, 'metros'); assert.equal(r.hilo.precioCompra, 0.3886); assert.ok(r.hilo.precioVenta > r.hilo.precioCompra);
  assert.equal(r.sch.cantidad, 15); assert.equal(r.sch.nombre, 'SCHUKOS MONOBLOCK ASFORA BCO');
  assert.equal(r.n, 2 + 3);
  assert.deepEqual(r.herr, [['ASPIRADOR 20L 1400W T/ELECT STAYER', 61.98, 'Obramat · F0018-027-01-07/0009999']]);
  assert.equal(r.cmp, 1); assert.deepEqual(r.ean, { x: 1, d: 'SACO RAFIA 25KG' }); assert.equal(r.mem.fac, 100);
  assert.equal(r.abierto, false); assert.match(r.t, /Entrada guardada: 1 material sumado, 3 materiales nuevos, 1 herramienta/);
});

test('3. la misma factura otra vez: cada línea va donde fue la primera vez y avisa de que ya se metió', async () => {
  await app.run(() => fCompra());
  await cargar();
  const r = await app.run(() => ({ ls: CMP.ls.map(l => [l.dest, l.fac]), hilo: CMP.ls[2].sid === S.stock.find(s => /HILO LH/.test(s.nombre)).id, res: document.getElementById('cmp-res').innerText }));
  assert.deepEqual(r.ls, [['h', 1], ['m', 5], ['m', 100], ['m', 25], ['m', 1], ['x', 1]]);
  assert.ok(r.hilo);
  assert.match(r.res, /ya se metió/);
  await app.run(() => { CMP = null; document.getElementById('ov-cmp').remove(); });
});

test('4. desde la lista de la compra, «Ya lo he comprado» la mete en el almacén', async () => {
  await app.run(() => { const s = S.stock.find(x => x.id === 2); s.cantidad = 1; s.stockMinimo = 3; render(); listaCompra(); });
  await app.page.click('#lr');
  const r = await app.run(() => CMP.ls.map(l => [l.dest, l.sid, l.q, l.pc]));
  assert.ok(r.some(([d, id, q, pc]) => d === 'm' && id === 2 && q === 5 && pc === 9.9));
  await app.page.click('#ov-cmp [data-a="ok"]');
  assert.equal(await app.run(() => S.stock.find(x => x.id === 2).cantidad), 6);
  assert.deepEqual(app.errores, []);
});

test('5. si se mete dos veces la misma factura, avisa y «Deshacer» resta del almacén lo que sumó', async () => {
  const antes = await app.run(() => ({ auto: S.stock.find(x => x.id === 2).cantidad, n: S.stock.length, h: S.herr.length, c: S.cmp.length }));
  await app.run(() => fCompra());
  await cargar();
  await app.page.click('#ov-cmp [data-a="ok"]');   // el aviso de factura repetida se acepta (por error)
  const dos = await app.run(() => ({ auto: S.stock.find(x => x.id === 2).cantidad, hilo: S.stock.find(s => /HILO LH/.test(s.nombre)).cantidad, h: S.herr.length, c: S.cmp.length }));
  assert.equal(dos.auto, antes.auto + 3); assert.equal(dos.hilo, 200); assert.equal(dos.h, antes.h + 1); assert.equal(dos.c, antes.c + 1);
  await app.run(() => fCompra());
  assert.match(await app.run(() => document.querySelector('#ov-cmp details').innerText), /Compras ya metidas \(3\)/);
  await app.run(() => { document.querySelector('#ov-cmp details').open = true; });
  await app.page.click('#ov-cmp [data-a="undo"] >> nth=0');   // la más reciente va primero
  const r = await app.run(() => ({ auto: S.stock.find(x => x.id === 2), hilo: S.stock.find(s => /HILO LH/.test(s.nombre)).cantidad, n: S.stock.length, h: S.herr.length, c: S.cmp.length, t: window.__toasts.at(-1) }));
  assert.equal(r.auto.cantidad, antes.auto); assert.equal(r.hilo, 100); assert.equal(r.n, antes.n); assert.equal(r.h, antes.h); assert.equal(r.c, antes.c);
  assert.match(r.t, /Compra deshecha/);
  // Deshacer la primera entrada quita también los materiales que creó
  await app.run(() => { document.querySelector('#ov-cmp details').open = true; });
  await app.page.click('#ov-cmp [data-a="undo"] >> nth=1');
  const z = await app.run(() => ({ hilo: S.stock.some(s => /HILO LH/.test(s.nombre)), herr: S.herr.length, ean: S.eanStk['e:8436558056152'] }));
  assert.equal(z.hilo, false); assert.equal(z.herr, 0); assert.equal(z.ean, undefined);
  assert.deepEqual(app.errores, []);
});

test('6. reconoce los artículos aunque cambie el código de barras y adivina con nombres de proveedor', async () => {
  // Material propio con otro nombre: la primera vez lo adivina («parece») y, al guardar, lo recuerda
  await app.run(() => { S.stock.push({ id: 40, nombre: 'Cable 2,5 azul', unidad: 'metros', cantidad: 0, precioCompra: .4, precioVenta: .6, ivaC: 21, stockMinimo: 0 }); S.eanStk = {}; S.cmp = []; CMP = null; fCompra(); });
  await cargar();
  let r = await app.run(() => { const l = CMP.ls[2]; return { d: l.d, dest: l.dest, sid: l.sid, how: l.how, fac: l.fac, txt: document.querySelector('#ov-cmp .cmpl[data-i="2"]').innerText }; });
  assert.equal(r.d, 'HILO LH H07Z1-K 2.5MM2 100M AZ'); assert.equal(r.dest, 'm'); assert.equal(r.sid, 40); assert.equal(r.how, 's'); assert.equal(r.fac, 100);
  assert.match(r.txt, /Parece tu «Cable 2,5 azul»/);
  await app.page.click('#ov-cmp [data-a="ok"]');
  r = await app.run(() => ({ c: stk(40).cantidad, keys: Object.entries(S.eanStk).filter(([k, v]) => v.id === 40).map(([k, v]) => [k, v.fac, v.d]) }));
  assert.equal(r.c, 100);
  assert.deepEqual(r.keys, [['e:8436558056152', 100, 'HILO LH H07Z1-K 2.5MM2 100M AZ'], ['d:hilo lh h07z1-k 2.5mm2 100m az', 100, 'HILO LH H07Z1-K 2.5MM2 100M AZ']]);
  // Otra compra: mismo artículo con otro código de barras (o sin él) → se reconoce por el nombre
  await app.run(() => { CMP = null; fCompra(); const l = cmpLinea({ d: 'HILO LH H07Z1-K 2.5MM2 100M AZ', ean: '9999999999999', q: 2, pc: 38 }); CMP.ls.push(l); cmpDraw(); });
  r = await app.run(() => { const l = CMP.ls[0]; return { dest: l.dest, sid: l.sid, how: l.how, fac: l.fac, txt: document.querySelector('#ov-cmp .cmpl[data-i="0"]').innerText }; });
  assert.deepEqual([r.dest, r.sid, r.how, r.fac], ['m', 40, 'r', 100]); assert.match(r.txt, /Recordado: es tu «Cable 2,5 azul»/);
  // Si lo cambias a mano, avisa de que se recordará
  await app.page.selectOption('#ov-cmp .cmpl[data-i="0"] select[data-k="dest"]', 'x');
  assert.match(await app.run(() => document.querySelector('#ov-cmp .cmpl[data-i="0"]').innerText), /Al guardar se recordará/);
  await app.run(() => { CMP = null; document.getElementById('ov-cmp').remove(); });
});

test('7. en el almacén se ven los nombres de factura de cada material y se pueden olvidar', async () => {
  await app.run(() => { tab = 'stock'; render(); });
  await app.page.click('button[onclick="fAlias(40)"]');
  const t = await app.run(() => document.getElementById('ov-al').innerText);
  assert.match(t, /HILO LH H07Z1-K 2\.5MM2 100M AZ/); assert.match(t, /Código 8436558056152/); assert.match(t, /cada unidad trae 100 metros/);
  await app.page.click('#ov-al [data-d]');
  const r = await app.run(() => ({ n: Object.values(S.eanStk).filter(v => v.id === 40).length, txt: document.getElementById('ov-al').innerText }));
  assert.equal(r.n, 0); assert.match(r.txt, /No recuerda ningún nombre/);
  await app.page.click('#ov-al [data-a="x"]');
  assert.deepEqual(app.errores, []);
});
