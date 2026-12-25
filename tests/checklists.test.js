// Checklists v49 (informe para el cliente desde v66): Bien / Mal / No aplica, modelos sin repetir y presupuestos que salen de la checklist.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

const MODELOS = ['Presupuesto de vivienda', 'Montaje y verificación de vivienda', 'Presupuesto de punto de recarga', 'Montaje y verificación de punto de recarga', 'Presupuesto de local comercial', 'Montaje y verificación de local comercial', 'Presupuesto de climatización y aerotermia', 'Montaje y verificación de climatización', 'Presupuesto de cuadro industrial', 'Montaje y puesta en marcha de cuadro', 'Presupuesto de comunidad', 'Montaje y verificación en comunidad', 'Diagnóstico y presupuesto de avería', 'Reparación y verificación de avería', 'Diagnóstico y presupuesto de máquina', 'Reparación y prueba de máquina', 'Revisión de vivienda y boletín (CIE)', 'Revisión de comunidad', 'Mantenimiento industrial', 'Reparación de defectos y verificación', 'Primera visita', 'Seguridad antes de trabajar', 'Furgoneta y herramienta'];

test('1. una instalación nueva trae 23 modelos sin repetidos y sin PLC', async () => {
  const r = await app.run(() => { S.clm = []; delete S.clmV; delete S.clmInit; delete S.clmXls; seedCl();
    return { nombres: S.clm.map(m => m.nombre), txt: JSON.stringify(S.clm), viv: S.clm.find(m => m.nombre === 'Presupuesto de vivienda').pasos }; });
  assert.deepEqual(r.nombres.slice().sort(), MODELOS.slice().sort());
  assert.doesNotMatch(r.txt, /PLC|HMI|autómata|encoder/i);
  assert.ok(r.viv.filter(p => p.t === 'cant').length >= 20, 'el de vivienda tiene cantidades para el presupuesto');
  for (const k of ['cliente', 'tel', 'dir', 'iva']) assert.ok(r.viv.some(p => p.cf === k), k);
  assert.ok(r.viv.some(p => p.t === 'medida' && p.txt === 'Resistencia de tierra' && p.mx === 37));
});

test('2. al actualizar, los modelos de antes sin tocar se cambian y los tuyos se quedan', async () => {
  const r = await app.run(() => {
    const viejo = ['Probar la instalación con el cliente', 'Recoger herramientas y material sobrante', 'Limpiar la zona', 'Entregar la documentación si procede', 'Emitir la factura', 'Cobrar o acordar el pago', 'Programar llamada de seguimiento'].map((txt, i) => ({ id: 100 + i, t: 'check', txt, u: '', ref: '' }));
    S.clm = [{ id: 1, nombre: 'Mi modelo', cat: '', pdf: false, pasos: [] }, { id: 2, nombre: 'Furgoneta', cat: 'Mía', pdf: false, pasos: [{ id: 3, t: 'check', txt: 'Mi taladro' }] },
      { id: 4, nombre: 'Entrega y cierre de obra', cat: 'Procesos', pdf: false, pasos: viejo }];
    S.clmInit = true; S.clmXls = true; delete S.clmV;
    seedCl(); const a = S.clm.map(m => m.nombre); seedCl(); applyData(JSON.parse(JSON.stringify(S)));
    return { a, b: S.clm.length };
  });
  assert.ok(r.a.includes('Mi modelo') && r.a.includes('Furgoneta'), 'los tuyos siguen');
  assert.ok(!r.a.includes('Entrega y cierre de obra'), 'el de antes sin tocar se quita');
  assert.equal(r.a.length, 2 + 23); assert.equal(r.b, r.a.length);
});

test('3. una comprobación se marca Bien, Mal o No aplica, y lo que está mal sale en el informe', async () => {
  await app.run(() => {
    S.obras.push({ id: 901, nombre: 'Luis Gil', dir: 'C/ Sol 2', tel: '600000001', desc: 'Reparación', estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    const m = S.clm.find(x => x.nombre === 'Reparación y verificación de avería'); usarCl(m.id, { k: 'obra', id: 901 });
  });
  const pre = await app.run(() => { const r = S.clr.at(-1); return [r.pasos.find(p => p.cf === 'cliente').val, r.pasos.find(p => p.cf === 'dir').val]; });
  assert.deepEqual(pre, ['Luis Gil', 'C/ Sol 2'], 'los datos del cliente vienen de la obra');
  await app.page.click('#m button[aria-label="El diferencial dispara bien después de la reparación: Mal"]');
  await app.page.fill('#m input[aria-label^="Qué está mal"]', 'No dispara al pulsar');
  await app.page.dispatchEvent('#m input[aria-label^="Qué está mal"]', 'change');
  await app.page.click('#m button[aria-label="Cajas, empalmes y mecanismos del circuito en buen estado: no aplica"]');
  await app.page.fill('#m input[aria-label="Aislamiento del circuito"]', '0,2');
  await app.page.dispatchEvent('#m input[aria-label="Aislamiento del circuito"]', 'change');
  const r = await app.run(() => { const c = S.clr.at(-1), g = t => c.pasos.find(p => p.txt === t); return { mal: clMal(c).length, st: g('El diferencial dispara bien después de la reparación').st, na: g('Cajas, empalmes y mecanismos del circuito en buen estado').st, fuera: document.querySelector('#m').innerText.includes('Fuera de rango') }; });
  assert.equal(r.st, 'mal'); assert.equal(r.na, 'na'); assert.equal(r.mal, 2); assert.ok(r.fuera);
  await app.run(() => clPdf(S.clr.at(-1).id));
  const doc = await app.run(() => document.getElementById('ov-doc').innerText);
  assert.match(doc, /Defectos a corregir: 2/);
  assert.match(doc, /No dispara al pulsar/);
  assert.match(doc, /Punto revisado: El diferencial dispara bien después de la reparación/);
  assert.match(doc, /No aplica/);
  assert.match(doc, /Aislamiento del circuito\s+0,2 MΩ\s+mín\. 0,5 MΩ\s+✖ Defecto \d/);
});

test('4. las cantidades de la checklist crean el presupuesto y al repetir no se duplican', async () => {
  const r = await app.run(() => {
    document.getElementById('ov-doc')?.remove();
    S.packs.push({ id: 7701, nombre: 'Punto conmutado', items: [{ con: 'Cable 1,5', cant: 12, pv: 0.5 }, { hr: 1, cant: 0.75, con: '', ph: 40 }] });
    const m = S.clm.find(x => x.nombre === 'Presupuesto de vivienda'); usarCl(m.id);
    document.querySelector('.ov input[name=cli]').value = 'Ana Ruiz'; document.querySelector('.ov form').requestSubmit();
    const c = S.clr.at(-1), g = t => c.pasos.find(p => p.txt === t);
    clVal(c.id, g('Teléfono').id, '611222333'); clVal(c.id, g('IVA').id, '10 % (reforma de vivienda)'); clVal(c.id, g('Tipo de trabajo').id, 'Reforma total');
    clVal(c.id, g('Anticipo al aceptar').id, '50');
    g('Punto de luz conmutado').pz = { k: 'pack', id: 7701 }; clQv(c.id, g('Punto de luz conmutado').id, '4');
    g('Enchufe 16 A').pz = { k: 'pv', pv: 30 }; clQv(c.id, g('Enchufe 16 A').id, '10');
    clQv(c.id, g('Horas de oficial').id, '6'); clQv(c.id, g('Toma de TV').id, '1');
    const tot = clTot(c); const n0 = S.pres.length;
    clPresHacer(c, null); const p = S.pres.at(-1);
    const a = { n: S.pres.length - n0, cli: p.cliente, tel: p.tel, iva: p.iva, ant: p.ant, desc: p.desc, base: pbase(p), tot, trs: p.trs, h: p.hl.map(x => [x.con, x.h, x.ph]), tab };
    clQv(c.id, g('Enchufe 16 A').id, '8'); clPres(c.id);
    return { ...a, n2: S.pres.length - n0, base2: pbase(S.pres.at(-1)), lin2: S.pres.at(-1).lin.length };
  });
  assert.equal(r.n, 1); assert.equal(r.cli, 'Ana Ruiz'); assert.equal(r.tel, '611222333'); assert.equal(r.iva, 10); assert.equal(r.ant, 50);
  assert.equal(r.desc, 'Instalación eléctrica de vivienda · Reforma total');
  // 4 × (12 × 0,5 + 0,75 × 40) + 10 × 30 + 6 × 35 + 0
  assert.equal(r.base, 4 * (6 + 30) + 300 + 6 * 35); assert.equal(r.base, r.tot);
  assert.deepEqual(r.trs, ['Puntos de luz y enchufes', 'Telecomunicaciones', 'Mano de obra']);
  assert.deepEqual(r.h, [['Punto de luz conmutado', 3, 40], ['Horas de oficial', 6, 35]]);
  assert.equal(r.tab, 'pres');
  assert.equal(r.n2, 1, 'al repetir se actualiza el mismo'); assert.equal(r.base2, r.base - 60); assert.equal(r.lin2, 3);
});

test('5. el precio que pones se guarda en el modelo para la próxima vez', async () => {
  await app.run(() => { const c = S.clr.at(-1); tab = 'chk'; clOpen = c.id; render(); clPz(c.id, c.pasos.find(p => p.txt === 'Toma de TV').id); });
  await app.page.selectOption('.ov select[name=k]', 'pv');
  await app.page.click('.ov form .btn.p');
  await app.page.waitForSelector('.ov input[name=pv]');
  await app.page.fill('.ov input[name=pv]', '45');
  await app.page.click('.ov form .btn.p');
  const r = await app.run(() => { const m = S.clm.find(x => x.nombre === 'Presupuesto de vivienda'), mp = m.pasos.find(p => p.txt === 'Toma de TV'); usarCl(m.id, { k: 'pres', id: S.pres.at(-1).id }); const c = S.clr.at(-1); return { mp: mp.pz, nuevo: c.pasos.find(p => p.txt === 'Toma de TV').pz, pres: c.pres, txt: document.querySelector('#m').innerText }; });
  assert.deepEqual(r.mp, { k: 'pv', pv: 45 }); assert.deepEqual(r.nuevo, { k: 'pv', pv: 45 });
  assert.ok(r.pres, 'la checklist abierta desde un presupuesto va a ese presupuesto');
  assert.match(r.txt, /45[.,]00 €\/ud · precio fijo/);
});

test('6. el editor de modelos ofrece los tipos nuevos', async () => {
  await app.run(() => { const m = S.clm[0]; fPaso(m, null, () => {}); });
  const ops = await app.page.$$eval('.ov select option', o => o.map(x => x.textContent));
  for (const t of ['Comprobación (Bien / Mal / No aplica)', 'Tarea (Hecho / No aplica)', 'Dato a rellenar (se escribe a mano)', 'Elegir una opción', 'Cantidad para el presupuesto']) assert.ok(ops.includes(t), t);
});

test('7. la checklist de presupuesto no tiene informe: lo que sale es el presupuesto con su PDF', async () => {
  const r = await app.run(() => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    const c = S.clr.find(x => x.nombre === 'Presupuesto de vivienda'); tab = 'chk'; clOpen = c.id; clBack = null; render();
    const btn = [...document.querySelectorAll('#m button')].some(b => b.textContent.trim() === '📄 PDF');
    const lista = clLista('pres', c.pres);
    clPresHacer(c, S.pres.find(x => x.id == c.pres)); return { btn, lista };
  });
  await app.page.waitForTimeout(50);
  const doc = await app.run(() => document.getElementById('ov-doc')?.innerText || '');
  assert.ok(!r.btn, 'sin botón de informe');
  assert.match(r.lista, /aria-label="Presupuesto de Presupuesto de vivienda" onclick="pdfPres/);
  assert.match(doc, /PRESUPUESTO/);
  await app.run(() => document.getElementById('ov-doc')?.remove());
});

test('8. las checklists se ven y se abren desde la obra, y se vuelve a la obra', async () => {
  const r = await app.run(() => {
    tab = 'proc'; render();
    const html = clLista('obra', 901), n = clDe('obra', 901).length;
    const c = clDe('obra', 901)[0]; clAbrir(c.id); const back = document.querySelector('#m .row .btn').textContent;
    clVolver(); return { n, html, back, tab };
  });
  assert.equal(r.n, 1); assert.match(r.html, /Checklists · 1/); assert.match(r.html, /Reparación y verificación de avería/); assert.match(r.html, /2 mal/);
  assert.equal(r.back, '← En proceso'); assert.equal(r.tab, 'proc');
  const s = await app.run(() => { const o = obra(901); const p = S.pres.find(x => x.cliente === 'Ana Ruiz'); o.presId = p.id; return clDe('obra', 901).map(x => x.nombre); });
  assert.ok(s.includes('Presupuesto de vivienda'), 'al aceptar el presupuesto, sus checklists salen en la obra');
});

test('9. el lápiz cambia cantidad y precio, y al volver a pasar la checklist se respeta', async () => {
  const r = await app.run(() => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    const c = S.clr.find(x => x.nombre === 'Presupuesto de vivienda'), p = S.pres.find(x => x.id == c.pres);
    tab = 'pres'; PRA.add(p.id); render();
    const i = p.lin.findIndex(l => l.con === 'Enchufe 16 A'), lapices = document.querySelectorAll('#m button[aria-label="Cambiar cantidad y precio"]').length;
    eLin(p.id, i); const f = document.querySelector('.ov form'); f.querySelector('[name=c]').value = '12'; f.querySelector('[name=pv]').value = '25'; f.requestSubmit();
    const ih = p.lin.length + p.hl.findIndex(h => h.con === 'Horas de oficial');
    eLin(p.id, ih); const g = document.querySelector('.ov form'); g.querySelector('[name=h]').value = '9'; g.requestSubmit();
    const a = pbase(p);
    clQv(c.id, c.pasos.find(x => x.txt === 'Enchufe 16 A').id, '2'); clQv(c.id, c.pasos.find(x => x.txt === 'Horas de oficial').id, '1'); clPresHacer(c, p);
    const en = p.lin.filter(l => l.con === 'Enchufe 16 A'), ho = p.hl.filter(h => h.con === 'Horas de oficial');
    return { lapices, n: p.lin.length + p.hl.length + p.gl.length, a, b: pbase(p), en: en.map(l => [l.cant, l.pv]), ho: ho.map(h => h.h) };
  });
  assert.equal(r.lapices, r.n, 'todas las partidas tienen lápiz');
  assert.deepEqual(r.en, [[12, 25]]); assert.deepEqual(r.ho, [9]);
  assert.equal(r.a, r.b, 'lo cambiado a mano no se pisa');
});

test('10. si la checklist va a un presupuesto, se actualiza sola al cambiar cantidades y precios', async () => {
  const r = await app.run(() => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    const p = { id: 7801, num: '2026-7801', cliente: 'Prueba', desc: '', tel: '', mail: '', dir: '', nif: '', iva: 21, dto: 0, val: 7, estado: 'Pendiente', fecha: hoy(), horas: 0, ph: 35, otros: 0, lin: [], hl: [], gl: [] };
    S.pres.push(p); syncP(p);
    usarCl(S.clm.find(x => x.nombre === 'Presupuesto de vivienda').id, { k: 'pres', id: 7801 });
    const c = S.clr.at(-1), g = t => c.pasos.find(x => x.txt === t);
    g('Enchufe 16 A').pz = { k: 'pv', pv: 30 }; clQv(c.id, g('Enchufe 16 A').id, '15');
    const a = pbase(p); clQ(c.id, g('Enchufe 16 A').id, 1); const b = pbase(p);
    clVal(c.id, g('IVA').id, '10 % (reforma de vivienda)');
    const top = document.querySelector('#m .card').innerText;
    return { a, b, iva: p.iva, top };
  });
  assert.equal(r.a, 450); assert.equal(r.b, 480); assert.equal(r.iva, 10);
  assert.match(r.top, /Va al presupuesto P2026-7801/); assert.match(r.top, /Se actualiza solo/);
});

test('11. los desplazamientos de la checklist van al presupuesto como desplazamiento, no como materiales', async () => {
  const r = await app.run(() => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    const p = { id: 7802, num: '2026-7802', cliente: 'Prueba D', desc: '', tel: '', mail: '', dir: '', nif: '', iva: 21, dto: 0, val: 7, estado: 'Pendiente', fecha: hoy(), horas: 0, ph: 35, otros: 0, lin: [], hl: [], gl: [] };
    S.pres.push(p); syncP(p);
    usarCl(S.clm.find(x => x.nombre === 'Presupuesto de vivienda').id, { k: 'pres', id: 7802 });
    const c = S.clr.at(-1), g = t => c.pasos.find(x => x.txt === t && x.t === 'cant');
    g('Desplazamientos').pz = { k: 'pv', pv: 30 }; clQv(c.id, g('Desplazamientos').id, '2');
    const rows = budRows(p).map(x => [x.con, x.k, x.imp]);
    const i = p.lin.length + p.hl.length + p.gl.findIndex(x => x.desp);
    eLin(p.id, i); const f = document.querySelector('.ov form'); f.querySelector('[name=c]').value = '3'; f.requestSubmit();
    clQv(c.id, g('Desplazamientos').id, '5');
    return { rows, lin: p.lin.length, gl: p.gl.map(x => [x.cant, x.pu, x.imp, !!x.desp]) };
  });
  assert.deepEqual(r.rows, [['Desplazamientos · 2 viajes', 'd', 60]]);
  assert.equal(r.lin, 0, 'no sale como material');
  assert.deepEqual(r.gl, [[3, 30, 90, true]], 'lo cambiado a mano con el lápiz se respeta');
});

test('12. la checklist se borra desde el presupuesto y puede quitar sus partidas', async () => {
  const r = await app.run(() => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    const p = { id: 7803, num: '2026-7803', cliente: 'Borrar', desc: '', tel: '', mail: '', dir: '', nif: '', iva: 21, dto: 0, val: 7, estado: 'Pendiente', fecha: hoy(), horas: 0, ph: 35, otros: 0, lin: [{ con: 'Mía', cant: 1, pv: 10 }], hl: [], gl: [] };
    S.pres.push(p); syncP(p);
    tab = 'pres'; usarCl(S.clm.find(x => x.nombre === 'Presupuesto de vivienda').id, { k: 'pres', id: 7803 });
    const c = S.clr.at(-1), g = t => c.pasos.find(x => x.txt === t && x.t === 'cant');
    g('Enchufe 16 A').pz = { k: 'pv', pv: 30 }; clQv(c.id, g('Enchufe 16 A').id, '2');
    clVolver(); PRA.add(7803); render();
    const btn = [...document.querySelectorAll('#m button[aria-label^="Borrar"]')].find(b => b.getAttribute('onclick') === 'clDel(' + c.id + ')');
    const conf = window.confirm; window.confirm = () => true; btn.click(); window.confirm = conf;
    return { hay: !!btn, queda: S.clr.some(x => x.id === c.id), lin: p.lin.map(l => l.con), tab };
  });
  assert.ok(r.hay, 'hay papelera en la lista del presupuesto');
  assert.equal(r.queda, false);
  assert.deepEqual(r.lin, ['Mía'], 'quita las partidas de la checklist y deja las tuyas');
  assert.equal(r.tab, 'pres');
});
