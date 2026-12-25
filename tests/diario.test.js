// Diario de trabajo: apuntar el día (horas, ayudante, materiales, desplazamiento, gastos, nota) y que llegue a la obra.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app; const D1 = '2026-12-14', D2 = '2026-12-15';
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.tarifa = 40;
    S.obras.push({ id: 20, nombre: 'Cliente Admin', desc: 'Cocina', estado: 'En Proceso', iva: 21, irpf: 0, pres: 0, fecha: '2026-12-01', cobros: [], fac: null, tareas: [] });
    S.obras.push({ id: 21, nombre: 'Otra obra', estado: 'En Proceso', iva: 21, irpf: 0, pres: 0, fecha: '2026-11-01', cobros: [], fac: null });
    S.horas.push({ id: 900, obra: 20, h: 1, ph: 40, des: 'Visita', f: '2026-12-14' });   // ya había 1 h metida desde la obra
    render();
  });
});
after(async () => { await app.cerrar(); });

const enviar = async vals => {
  for (const [k, v] of Object.entries(vals)) { const el = await app.page.$(`.ov form [name="${k}"]`); if ((await el.evaluate(e => e.tagName)) === 'SELECT') await el.selectOption(String(v)); else await el.fill(String(v)); }
  await app.page.click('.ov form button.btn.p');
};
const dia = sel => app.page.click('#ov-dia ' + sel);

test('1. apuntar un día: horas (total del día), ayudante, materiales, desplazamiento, gasto y nota', async () => {
  await app.run(([d]) => fDia(d, 20), [D1]);
  // Horas: había 1 h de la obra; pongo el total del día = 6
  await app.page.fill('#ov-dia input[data-k="h"][data-ay="0"]', '6'); await app.page.press('#ov-dia input[data-k="h"][data-ay="0"]', 'Tab');
  await dia('[data-a="h+"][data-ay="0"]');                       // +½ → 6,5
  // Ayudante nuevo y sus horas
  await dia('[data-a="ay"]'); await enviar({ nom: 'Luis', ch: 15, ph: 30 });
  await app.page.waitForSelector('#ov-dia input[data-k="h"]:not([data-ay="0"])');
  const ay = await app.run(() => S.ayud[0].id);
  await app.page.fill(`#ov-dia input[data-k="h"][data-ay="${ay}"]`, '4'); await app.page.press(`#ov-dia input[data-k="h"][data-ay="${ay}"]`, 'Tab');
  // Materiales con el contador
  await dia('[data-a="mat"]'); await app.page.click('.ov:last-of-type .ln[data-id="1"] [data-q="+"]'); await app.page.fill('.ov:last-of-type .ln[data-id="1"] [data-v]', '12'); await app.page.press('.ov:last-of-type .ln[data-id="1"] [data-v]', 'Tab');
  await app.page.click('.ov:last-of-type [data-x]');
  // Desplazamiento: la primera vez se rellena; queda guardado para la obra
  await dia('[data-a="desp2"]'); await enviar({ u: 'km', c: 24, pu: 0.3 });
  await dia('[data-a="gasto"]'); await enviar({ con: 'Parking', imp: 3.5 });
  await app.page.fill('#ov-dia textarea[data-k="nota"]', 'Falta pasar el cable de la cocina');
  const r = await app.run(([d]) => ({
    yo: S.horas.filter(h => h.obra === 20 && h.f === d && !h.ay).map(h => [h.h, h.jd || 0]),
    ay: S.horas.filter(h => h.ay).map(h => [h.h, h.ch, h.ph, h.f]),
    mats: S.mats.filter(m => m.obra === 20).map(m => [m.mid, m.cant, m.f]), stock: stk(1).cantidad,
    desp: S.dobra.map(x => [x.u, x.cant, x.pu, x.f]), mem: obra(20).dmem, g: S.gobra.map(x => [x.con, x.imp, x.f]),
    nota: S.dias.map(x => [x.obra, x.f, x.nota]), res: document.getElementById('dia-res').innerText,
  }), [D1]);
  assert.deepEqual(r.yo, [[1, 0], [5.5, 1]]);
  assert.deepEqual(r.ay, [[4, 15, 30, D1]]);
  assert.deepEqual(r.mats, [[1, 12, D1]]); assert.equal(r.stock, 88);
  assert.deepEqual(r.desp, [['km', 24, 0.3, D1]]); assert.equal(r.mem.cant, 24);
  assert.deepEqual(r.g, [['Parking', 3.5, D1]]);
  assert.deepEqual(r.nota, [[20, D1, 'Falta pasar el cable de la cocina']]);
  assert.match(r.res, /Yo 6,5 h · ayudante 4 h \(le pagas 60[.,]00/);
});

test('2. otro día: el desplazamiento es un toque y se puede cambiar de obra', async () => {
  await app.page.fill('#ov-dia input[data-k="f"]', D2); await app.page.dispatchEvent('#ov-dia input[data-k="f"]', 'change');
  assert.match(await app.run(() => document.querySelector('#ov-dia [data-a="desp"]').textContent), /Ida y vuelta · 24 km/);
  await dia('[data-a="desp"]');
  await dia('[data-a="h+"][data-ay="0"]'); await dia('[data-a="h+"][data-ay="0"]');
  await dia('[data-a="ob"][data-id="21"]'); await dia('[data-a="h+"][data-ay="0"]');
  await dia('[data-a="x"]');
  const r = await app.run(([d]) => ({ desp: S.dobra.filter(x => x.f === d).length, h20: S.horas.filter(h => h.obra === 20 && h.f === d).reduce((a, h) => a + h.h, 0), h21: S.horas.filter(h => h.obra === 21 && h.f === d).reduce((a, h) => a + h.h, 0), abierto: !!document.getElementById('ov-dia') }), [D2]);
  assert.deepEqual(r, { desp: 1, h20: 1, h21: 0.5, abierto: false });
});

test('3. la obra por administración factura lo del diario; el ayudante a su precio', async () => {
  const L = await app.run(() => autoLines(obra(20)).map(l => [l.con, l.cant, l.pu]));
  assert.ok(L.some(([c, q, p]) => /^Mano de obra ayudante 14\/12\/2026$/.test(c) && q === 4 && p === 30));
  assert.ok(L.some(([c, q, p]) => /^Mano de obra 14\/12\/2026$/.test(c) && q === 5.5 && p === 40));
  assert.ok(L.some(([c, q, p]) => c === 'Parking' && p === 3.5));
  assert.ok(L.some(([c, q, p]) => c === 'Desplazamiento' && q === 24 && p === 0.3));
});

test('4. el balance resta lo que se paga al ayudante y no cuenta sus horas como tuyas', async () => {
  const t = await app.run(() => { per = 'all'; bmode = 'g'; tab = 'bal'; render(); return document.getElementById('m').textContent; });
  assert.match(t, /Ayudante · Luis · 4 h · Cliente Admin/);
  assert.match(t, /8 h trabajadas/);   // 6,5 + 1 + 0,5 (las 4 del ayudante no)
});

test('5. la vista Diario agrupa por semana y día; tocar un día lo abre', async () => {
  const t = await app.run(() => { tab = 'diario'; render(); return document.getElementById('m').innerText; });
  assert.match(t, /Semana del 14\/12\/2026/); assert.match(t, /lunes 14\/12\/2026/i); assert.match(t, /Cliente Admin · Cocina/);
  assert.match(t, /⏱️ 6,5 h · 👷 4 h · 📦 60[.,]00 € · 🚗 24 km · 🧾 3[.,]50 €/);
  assert.match(t, /📝 Falta pasar el cable/); assert.match(t, /Luis/);
  await app.page.click(`#m button.ln[onclick="fDia('${D1}',20)"]`);
  assert.equal(await app.run(() => DIA.f + '|' + DIA.oid), D1 + '|20');
  await dia('[data-a="x"]');
});

test('6. desde un día se prepara el parte para el cliente', async () => {
  await app.run(([d]) => fDia(d, 20), [D1]);
  await dia('[data-a="pcl"]');
  const r = await app.run(() => { const o = [...document.querySelectorAll('.ov')].at(-1); return { dia: !!document.getElementById('ov-dia'), h: o.querySelector('#ph').value, m: o.querySelector('#pm').value, f: o.querySelector('#pf').value, t: o.querySelector('#pt').value, ds: o.querySelector('#pds').value, c: o.querySelector('#pc').value }; });
  assert.deepEqual(r, { dia: false, h: '10.5', m: '12 Cable 2,5', f: D1, t: 'Falta pasar el cable de la cocina', ds: 'Desplazamiento: 24 km', c: 'Cliente Admin' });
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
});

test('7. al cerrar una orden de trabajo, horas y material van al diario de ese día', async () => {
  await app.run(() => { S.partes.push({ id: 77, obra: 21, f: '2026-12-16', quien: '', estado: 'pend', tareas: [], mats: [{ id: 1, mid: 1, nom: 'Cable 2,5', cant: 5, u: '' }], herr: [] }); ptCerrar(77); });
  await app.page.fill('.ov #ch', '3'); await app.page.click('.ov [data-a="ok"]');
  const r = await app.run(() => ({ h: S.horas.filter(h => h.obra === 21 && h.f === '2026-12-16').map(h => [h.h, h.des]), m: S.mats.filter(m => m.obra === 21).map(m => [m.cant, m.f]), t: window.__toasts.at(-1), nm: NM.partes }));
  assert.deepEqual(r.h, [[3, 'Mano de obra 16/12/2026']]); assert.deepEqual(r.m, [[5, '2026-12-16']]);
  assert.match(r.t, /Orden cerrada · lo gastado queda en el diario del 16\/12\/2026/); assert.equal(r.nm, 'Órdenes de trabajo');
  // después ofrece el parte del cliente de ese día
  await app.page.waitForSelector('.ov #pt');
  assert.equal(await app.run(() => [...document.querySelectorAll('.ov')].at(-1).querySelector('#pf').value), '2026-12-16');
  await app.page.waitForTimeout(100);
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
});

test('8. «Igual que el último día» copia horas y desplazamiento', async () => {
  await app.run(() => fDia('2026-12-18', 20));
  const txt = await app.run(() => document.querySelector('#ov-dia [data-a="igual"]').innerText);
  assert.match(txt, /Igual que el martes 15\/12\/2026/); assert.match(txt, /Yo 1 h · 🚗 24 km/);
  await dia('[data-a="igual"]');
  const r = await app.run(() => ({ h: diaH(20, '2026-12-18', 0), d: S.dobra.filter(x => x.f === '2026-12-18').map(x => [x.u, x.cant]), btn: !!document.querySelector('#ov-dia [data-a="igual"]') }));
  assert.deepEqual(r, { h: 1, d: [['km', 24]], btn: false });
});

test('9. horas que no se cobran: cuentan en el diario pero no van a la factura', async () => {
  await app.page.check('#ov-dia input[data-k="nf"]');
  await dia('[data-a="h+"][data-ay="0"]');
  let r = await app.run(() => ({ h: S.horas.filter(h => h.obra === 20 && h.f === '2026-12-18').map(h => [h.h, h.nf || 0]), fac: autoLines(obra(20)).some(l => /18\/12\/2026/.test(l.con)), res: document.getElementById('dia-res').innerText }));
  assert.deepEqual(r.h, [[1.5, 1]]); assert.equal(r.fac, false); assert.match(r.res, /Yo 1,5 h \(no se cobran\)/);
  await app.page.uncheck('#ov-dia input[data-k="nf"]');
  r = await app.run(() => ({ h: S.horas.filter(h => h.obra === 20 && h.f === '2026-12-18').map(h => [h.h, h.nf || 0]), fac: autoLines(obra(20)).some(l => /18\/12\/2026/.test(l.con)) }));
  assert.deepEqual(r.h, [[1.5, 0]]); assert.equal(r.fac, true);
  await app.page.check('#ov-dia input[data-k="nf"]');
});

test('10. material comprado aparte: va a la obra con su precio sin tocar el almacén', async () => {
  const st = await app.run(() => S.stock.map(s => s.cantidad).join());
  await dia('[data-a="libre"]'); await enviar({ nom: 'Regleta 5 tomas', c: 2, pc: 4 });
  await app.page.waitForFunction(() => /comprado aparte/.test(document.getElementById('ov-dia').innerText));
  const r = await app.run(() => ({ m: S.mats.filter(m => m.f === '2026-12-18').map(m => [m.nom, m.mid, m.cant, m.pc, m.pv]), st: S.stock.map(s => s.cantidad).join(), txt: document.querySelector('#ov-dia').innerText }));
  assert.deepEqual(r.m, [['Regleta 5 tomas', null, 2, 4, 5.2]]); assert.equal(r.st, st); assert.match(r.txt, /comprado aparte/);
  await dia('[data-a="x"]');
});

test('11. en una obra con presupuesto se ve cómo va contra lo presupuestado', async () => {
  await app.run(() => {
    S.pres.push({ id: 30, num: 'P-30', cliente: 'Con presupuesto', estado: 'Aceptado', fecha: '2026-12-01', iva: 21, horas: 10, ph: 40, otros: 0, lin: [{ mid: 1, cant: 10, pv: 10 }], hl: [{ h: 10, ph: 40, con: '' }], gl: [] });
    S.obras.push({ id: 22, presId: 30, nombre: 'Con presupuesto', estado: 'En Proceso', iva: 21, irpf: 0, pres: 500, fecha: '2026-12-01', cobros: [], fac: null });
    S.horas.push({ id: 950, obra: 22, h: 12, ph: 40, des: 'x', f: '2026-12-10' }); fDia('2026-12-18', 22);
  });
  const t = await app.run(() => document.querySelector('#ov-dia').innerText);
  assert.match(t, /Cómo vas en esta obra/); assert.match(t, /12 h de 10 h · 120%/); assert.match(t, /Te pasas 2 h/); assert.match(t, /0[.,]00 € de 100[.,]00 € · 0%/);
  assert.equal(await app.run(() => !!document.querySelector('#ov-dia input[data-k="nf"]')), false);
  await dia('[data-a="x"]');
});

test('12. por la tarde, si hoy no hay nada apuntado, Inicio lo recuerda', async () => {
  const r = await app.run(() => { const H = S.horas, Dd = S.dias; S.horas = H.filter(h => h.f !== lhoy()); S.dias = Dd.filter(x => x.f !== lhoy()); localStorage.removeItem('diaNo'); diaHora = () => 18; tab = 'home'; render(); const a = !!document.getElementById('dia-aviso'); diaHora = () => 10; render(); const b = !!document.getElementById('dia-aviso'); diaHora = () => 18; diaNoHoy(); const c = !!document.getElementById('dia-aviso'); S.horas = H; S.dias = Dd; return { a, b, c, dom: new Date(lhoy() + 'T12:00').getDay() === 0 }; });
  if (!r.dom) assert.equal(r.a, true);
  assert.equal(r.b, false); assert.equal(r.c, false);
});

test('13. cuenta del ayudante: lo que le debes y los pagos', async () => {
  await app.run(() => fAyCuenta(S.ayud[0].id));
  assert.match(await app.run(() => document.getElementById('ov-ayc').innerText), /Le debes\s+60[.,]00/);
  await app.page.click('#ov-ayc [data-a="pago"]'); await enviar({ imp: 40, nota: 'Semana del 14' });
  await app.page.waitForFunction(() => /20[.,]00/.test(document.getElementById('ov-ayc').innerText));
  const t = await app.run(() => document.getElementById('ov-ayc').innerText);
  assert.match(t, /Le debes\s+20[.,]00/); assert.match(t, /diciembre 2026/i); assert.match(t, /Semana del 14/);
  await app.page.click('#ov-ayc [data-a="x"]');
  assert.match(await app.run(() => { tab = 'diario'; render(); return document.getElementById('m').innerText; }), /Le debes 20[.,]00/);
});

test('14. resumen del mes en PDF', async () => {
  await app.run(() => { const o = showDoc; window.__t = null; showDoc = (h, t, x) => { window.__t = t; return o(h, t, x); }; diaMesPdf('2026-12', null); });
  const r = await app.run(async () => { const t = window.__t, b = await pdfBlob(t); return { tit: t.tit, num: t.num, rows: t.ls.map(x => x.hd || [x.con, x.val, x.res].join(' | ')), kb: b.size, name: nameDoc(t) }; });
  assert.equal(r.tit, 'RESUMEN DEL MES'); assert.equal(r.num, 'diciembre 2026'); assert.ok(r.kb > 1000); assert.match(r.name, /^Resumen_/);
  const j = r.rows.join('\n');
  assert.match(j, /Tus horas \(1,5 h no se cobran\) \| 24,5 h/);   // 6,5 + 1 + 1,5 + 0,5 + 3 + 12; las del ayudante van aparte
  assert.match(j, /Horas de Luis \| 4 h \| 60[.,]00/);
  assert.match(j, /OBRA · CLIENTE ADMIN · COCINA/); assert.match(j, /lun 14\/12 — Falta pasar el cable de la cocina \| Yo 6,5 h · Luis 4 h · 24 km/);
  assert.match(j, /KILÓMETROS DEL MES \(VEHÍCULO\)/);
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  assert.deepEqual(app.errores, []);
});

test('15. precios por hora: el tuyo y los del ayudante, por día, y se recuerdan en la obra', async () => {
  const D3 = '2026-12-16', D4 = '2026-12-17';
  await app.page.waitForTimeout(100); await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  await app.run(([d]) => fDia(d, 21), [D3]);
  const ay = await app.run(() => S.ayud[0].id);
  // el ayudante no sale hasta que lo añades a este día
  assert.equal(await app.page.$(`#ov-dia input[data-k="h"][data-ay="${ay}"]`), null);
  await app.page.click('#ov-dia [data-a="ay"]'); await enviar({ a: ay });
  await app.page.waitForSelector(`#ov-dia input[data-k="h"][data-ay="${ay}"]`);
  const put = async (sel, v) => { await app.page.fill('#ov-dia ' + sel, String(v)); await app.page.press('#ov-dia ' + sel, 'Tab'); };
  await put('input[data-k="ph"][data-ay="0"]', 45);                 // antes de poner horas
  await put('input[data-k="h"][data-ay="0"]', 3);
  await put(`input[data-k="h"][data-ay="${ay}"]`, 2);
  await put(`input[data-k="ch"][data-ay="${ay}"]`, 18);
  await put(`input[data-k="ph"][data-ay="${ay}"]`, 32);
  let r = await app.run(([d, a]) => ({ yo: S.horas.filter(h => h.obra == 21 && h.f === d && !h.ay).map(h => h.ph), ay: S.horas.filter(h => h.obra == 21 && h.f === d && h.ay == a).map(h => [h.ph, h.ch]), res: document.getElementById('dia-res').innerText, ficha: [S.ayud[0].ch, S.ayud[0].ph] }), [D3, ay]);
  assert.deepEqual(r.yo, [45]); assert.deepEqual(r.ay, [[32, 18]]);
  assert.deepEqual(r.ficha, [15, 30]);                              // la ficha del ayudante no cambia
  assert.match(r.res, /le pagas 36[.,]00/); assert.match(r.res, /mano de obra a cobrar 199[.,]00/);   // 3×45 + 2×32
  // Al día siguiente en la misma obra salen los mismos precios
  await app.run(([d]) => { DIA.f = d; diaDraw(); }, [D4]);
  assert.equal(await app.page.inputValue('#ov-dia input[data-k="ph"][data-ay="0"]'), '45');
  await app.page.click('#ov-dia [data-a="ay"]'); await enviar({ a: ay });
  assert.equal(await app.page.inputValue(`#ov-dia input[data-k="ch"][data-ay="${ay}"]`), '18');
  await put('input[data-k="h"][data-ay="0"]', 1);
  assert.deepEqual(await app.run(([d]) => S.horas.filter(h => h.obra == 21 && h.f === d).map(h => h.ph), [D4]), [45]);
  // En otra obra sigue tu tarifa normal
  await app.run(([d]) => { DIA.oid = 20; DIA.f = d; diaDraw(); }, [D4]);
  assert.equal(await app.page.inputValue('#ov-dia input[data-k="ph"][data-ay="0"]'), '40');
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  assert.deepEqual(app.errores, []);
});

test('16. los ayudantes solo salen el día que los añades', async () => {
  await app.run(() => { S.ayud.push({ id: 991, nom: 'Marta', ch: 14, ph: 28 }); fDia('2026-12-20', 21); });
  let ids = await app.run(() => [...document.querySelectorAll('#ov-dia input[data-k="h"]')].map(i => +i.dataset.ay));
  assert.deepEqual(ids, [0]);                                    // solo «Yo»
  await app.page.click('#ov-dia [data-a="ay"]');
  const opts = await app.run(() => [...document.querySelectorAll('.ov form [name="a"] option')].map(o => o.textContent));
  assert.ok(opts.some(o => /Marta/.test(o)) && opts.some(o => /Uno nuevo/.test(o)));
  await enviar({ a: 991 });
  await app.page.fill('#ov-dia input[data-k="h"][data-ay="991"]', '5'); await app.page.press('#ov-dia input[data-k="h"][data-ay="991"]', 'Tab');
  // otro día sin horas suyas no sale; al volver al día 20 sí, porque tiene horas
  await app.run(() => { DIA.f = '2026-12-21'; diaDraw(); });
  assert.equal(await app.page.$('#ov-dia input[data-ay="991"]'), null);
  await app.run(() => { DIA.f = '2026-12-20'; diaDraw(); });
  assert.equal(await app.page.inputValue('#ov-dia input[data-k="h"][data-ay="991"]'), '5');
  // y si se crea uno nuevo desde aquí, sale directamente
  await app.page.click('#ov-dia [data-a="ay"]'); await enviar({ a: 'new' });
  await app.page.waitForSelector('.ov form [name="nom"]'); await enviar({ nom: 'Toni', ch: 15, ph: 30 });
  await app.page.waitForFunction(() => S.ayud.some(a => a.nom === 'Toni'));
  const toni = await app.run(() => S.ayud.find(a => a.nom === 'Toni').id);
  await app.page.waitForSelector(`#ov-dia input[data-k="h"][data-ay="${toni}"]`);
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  assert.deepEqual(app.errores, []);
});
