// Pruebas de los cálculos de dinero. Ejecutar con:  npm test   (o  node --test tests/)
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); });
after(async () => { assert.deepEqual(app.errores, [], 'la app no debe lanzar errores'); await app.cerrar(); });
beforeEach(() => app.reset());

// Obra de ejemplo: por administración si pres = 0, por presupuesto si pres > 0
const nuevaObra = (x = {}) => app.run(x => {
  const o = { id: uid(), nombre: 'Cliente', tel: '600111222', dir: 'C/ Mayor 1', nif: '12345678Z', pres: 0, estado: 'En Proceso',
    iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null, ...x };
  S.obras.push(o); return o.id;
}, x);

test('redondeo a céntimos: medio céntimo hacia arriba y simétrico en negativos', async () => {
  const r = await app.run(() => [r2(1.005), r2(2.675), r2(36.855), r2(10.075), r2(0.1 + 0.2), r2(-1.005), r2(-36.855), r2('7'), r2(undefined), f(1234.5), sub({ cant: 3, pu: 1.1 })]);
  assert.deepEqual(r, [1.01, 2.68, 36.86, 10.08, 0.3, -1.01, -36.86, 7, 0, '1.234,50 €', 3.3]);
});

test('presupuesto: materiales, artículo libre, horas, otros gastos y descuento', async () => {
  const r = await app.run(() => {
    const p = { id: 7, num: nextNum(), cliente: 'Ana', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 10, val: 30,
      lin: [{ mid: 1, cant: 3, pv: 10 }, { con: 'Caja empotrar', cant: 2, pv: 2.5 }],
      hl: [{ h: 4, ph: 35, con: '' }], gl: [{ con: 'Desplazamiento', imp: 20 }] };
    S.pres.push(p);
    const base = pbase(p), grupos = r2(budLines(p).reduce((a, l) => a + sub(l), 0));
    return { base, grupos, total: pTot(p) };
  });
  // 30 + 5 + 140 + 20 = 195; descuento 10 % = -19,50
  assert.equal(r.base, 175.5);
  assert.equal(r.grupos, 175.5, 'agrupar por trabajos no cambia el total');
  assert.equal(r.total, 212.36); // 175,50 + 36,855 de IVA
});

test('presupuesto: el precio del material queda fijado al añadirlo', async () => {
  const r = await app.run(async () => {
    S.pres.push({ id: 8, num: nextNum(), cliente: 'Ana', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [], hl: [], gl: [] });
    fLinS(8);
    const ov = document.querySelector('.ov'); ov.querySelector('.bq').value = 'cable'; ov.querySelector('.bq').dispatchEvent(new Event('input'));
    ov.querySelector('.bi').click(); ov.querySelector('[name=c]').value = '4'; ov.querySelector('form').requestSubmit();
    const p = S.pres.find(x => x.id == 8), antes = pbase(p);
    S.stock[0].precioVenta = 99;
    return { antes, despues: pbase(p), linea: p.lin[0] };
  });
  assert.equal(r.antes, 40);
  assert.equal(r.despues, 40, 'subir el precio en el almacén no cambia el presupuesto');
  assert.equal(r.linea.pv, 10);
});

test('obra por administración: horas, materiales, gastos, desplazamientos, IVA e IRPF', async () => {
  const id = await nuevaObra({ irpf: 15 });
  const t = await app.run(id => {
    S.horas.push({ id: uid(), obra: id, h: 2, ph: 35, des: 'Montaje', f: hoy() }, { id: uid(), obra: id, h: 1.5, ph: 40, des: 'Urgencia', f: hoy() });
    S.mats.push({ id: uid(), obra: id, mid: 1, nom: 'Cable 2,5', cant: 3, pc: 5, pv: 10, ivaC: 21, f: hoy() });
    S.gobra.push({ id: uid(), obra: id, con: 'Aparcamiento', imp: 12.5, iva: 21, f: hoy() });
    DO().push({ id: uid(), obra: id, con: 'Desplazamiento', u: 'km', cant: 20, pu: 0.3, f: hoy() });
    return otot(obra(id));
  }, id);
  // 70 + 60 + 30 + 12,50 + 6 = 178,50
  assert.deepEqual(t, { b: 178.5, iva: 37.49, irpf: 26.78, t: 189.21 });
});

test('obra por presupuesto: la factura cuadra con el importe acordado', async () => {
  const r = await app.run(() => {
    S.pres.push({ id: 9, num: nextNum(), cliente: 'Luis', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [{ mid: 1, cant: 5, pv: 10 }], hl: [{ h: 3, ph: 35, con: '' }], gl: [] });
    aceptar(9);
    const o = S.obras[0]; o.pres = 200; // se pacta un importe distinto
    const L = obraLines(o);
    return { stock: S.stock[0].cantidad, pres: o.pres, suma: r2(L.reduce((a, l) => a + sub(l), 0)), ajuste: L.some(l => /Ajuste/.test(l.con)), t: otot(o) };
  });
  assert.equal(r.stock, 100, 'aceptar no toca el almacén: se descuenta al apuntarlo en el diario');
  assert.equal(r.suma, 200);
  assert.ok(r.ajuste, 'añade una línea de ajuste hasta el importe acordado');
  assert.deepEqual(r.t, { b: 200, iva: 42, irpf: 0, t: 242 });
});

test('factura hecha: no cambia sola aunque cambie la obra (se modifica a mano)', async () => {
  const id = await nuevaObra();
  const r = await app.run(id => {
    const o = obra(id);
    S.horas.push({ id: uid(), obra: id, h: 2, ph: 50, des: 'Trabajo', f: hoy() });
    const num = emitirFac(o, { f: hoy(), v: '', pago: 'Transferencia' });
    S.horas.push({ id: uid(), obra: id, h: 10, ph: 50, des: 'Después', f: hoy() });
    o.nombre = 'Otro nombre'; o.iva = 10; S.emp.nombre = 'Cambiada SL';
    return { num, t: otot(o), vivo: ototLive(o), cli: o.fac.snap.c.nombre, emp: o.fac.snap.e.nombre, lineas: obraLines(o).length, bloqueo: flLk(o) };
  }, id);
  assert.match(r.num, /^F\d{4}-0001$/);
  assert.deepEqual(r.t, { b: 100, iva: 21, irpf: 0, t: 121 });
  assert.equal(r.vivo.b, 600, 'lo de después se ve como no facturado');
  assert.equal(r.cli, 'Cliente'); assert.equal(r.emp, 'Prueba SL'); assert.equal(r.lineas, 1);
  assert.equal(r.bloqueo, false, 'la obra se sigue pudiendo cambiar: la factura se modifica aparte');
});

test('numeración: facturas seguidas, sin huecos por presupuestos rechazados', async () => {
  const r = await app.run(() => {
    for (let i = 0; i < 3; i++) S.pres.push({ id: 100 + i, num: nextNum(), cliente: 'R' + i, estado: 'Rechazado', fecha: hoy(), iva: 21, dto: 0, lin: [], hl: [], gl: [] });
    const nums = [];
    for (let i = 0; i < 3; i++) { const o = { id: uid(), nombre: 'C' + i, pres: 100, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null }; S.obras.push(o); nums.push(emitirFac(o, { f: hoy() })); }
    return nums.map(n => n.slice(-4));
  });
  assert.deepEqual(r, ['0001', '0002', '0003']);
});

test('fechas de factura: ni anteriores a la última ni futuras', async () => {
  const r = await app.run(() => {
    const mk = () => { const o = { id: uid(), nombre: 'C', pres: 100, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null }; S.obras.push(o); return o; };
    const d = new Date(hoy() + 'T12:00'); d.setDate(d.getDate() + 1); const manana = d.toISOString().slice(0, 10);
    const a = emitirFac(mk(), { f: hoy() }), b = emitirFac(mk(), { f: '2020-01-01' }), c = emitirFac(mk(), { f: manana }), sin = emitirFac({ ...mk(), pres: 0 }, { f: hoy() });
    return { a: !!a, b, c, sin, total: S.fr.length };
  });
  assert.equal(r.a, true); assert.equal(r.b, false); assert.equal(r.c, false);
  assert.equal(r.sin, false, 'no se factura una obra sin importe');
  assert.equal(r.total, 1);
});

test('rectificativa: anula la factura entera y permite emitir otra', async () => {
  const id = await nuevaObra({ pres: 250 });
  const r = await app.run(id => {
    const o = obra(id); emitirFac(o, { f: hoy() });
    fRect(id);
    const ov = document.querySelector('.ov'); ov.querySelector('[name=mot]').value = 'Error en el importe'; ov.querySelector('form').requestSubmit();
    const rect = o.facH[0].rect; o.pres = 300; const nueva = emitirFac(o, { f: hoy() });
    return { rnum: rect.num, rt: rect.snap.t, ref: rect.ref, nueva, suma: r2(S.fr.reduce((a, x) => a + x.t, 0)), tipos: S.fr.map(x => x.tipo).join('') };
  }, id);
  assert.match(r.rnum, /^R\d{4}-0001$/);
  assert.equal(r.rt, -302.5);
  assert.match(r.ref, /-0001$/); assert.match(r.nueva, /-0002$/);
  assert.equal(r.suma, 363, 'registro: 302,50 - 302,50 + 363');
  assert.equal(r.tipos, 'FRF');
});

test('no se puede borrar una obra con factura vigente', async () => {
  const id = await nuevaObra({ pres: 100 });
  const r = await app.run(id => { emitirFac(obra(id), { f: hoy() }); delObra(id); return !!obra(id); }, id);
  assert.equal(r, true);
});

test('cobros: pendiente, vencidas y panel de Inicio', async () => {
  const r = await app.run(() => {
    const mk = (pres, v) => { const o = { id: uid(), nombre: 'C', tel: '600111222', pres, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null }; S.obras.push(o); emitirFac(o, { f: hoy(), v }); return o; };
    const a = mk(100, '2000-01-01'), b = mk(200, ''); mk(50, '').cobros.push({ f: hoy(), i: 60.5 });
    a.cobros.push({ f: hoy(), i: 21 });
    const F = facPend();
    return { n: F.length, pend: r2(F.reduce((s, x) => s + x.pen, 0)), venc: F.filter(x => x.ven).map(x => x.pen), primero: F[0].o === a };
  });
  // a: 121 - 21 = 100 (vencida); b: 242; la tercera está cobrada
  assert.deepEqual(r, { n: 2, pend: 342, venc: [100], primero: true });
});

test('recordatorio de cobro por WhatsApp con importe e IBAN', async () => {
  const id = await nuevaObra({ pres: 100, tel: '600 111 222' });
  const r = await app.run(id => { emitirFac(obra(id), { f: hoy() }); recWa(id); return { url: decodeURIComponent(window.__abierto), rec: obra(id).fac.rec.length }; }, id);
  assert.match(r.url, /^https:\/\/wa\.me\/34600111222\?text=/);
  assert.match(r.url, /121,00 €/); assert.match(r.url, /ES00 1111 2222/);
  assert.equal(r.rec, 1);
});

test('seguimiento: sin respuesta a los 3 días, caduca mañana el día 6, caducado tras el día 7', async () => {
  const r = await app.run(() => {
    const d = n => addD(lhoy(), -n), P = (id, env, x) => ({ id, cliente: 'C' + id, tel: '611', estado: 'Pendiente', fecha: d(30), env: env == null ? undefined : d(env), iva: 21, dto: 0, lin: [], hl: [{ h: 1, ph: 100 }], gl: [], ...x });
    S.pres.push(P(1, 2), P(2, 3), P(3, 6), P(4, 7), P(5, 8), P(6, null), P(7, 40, { val: 30 }), P(8, 20, { estado: 'Aceptado' }));
    const est = () => S.pres.map(p => segEst(p));
    const antes = est();
    preguntar(2); const trasPreguntar = segEst(S.pres[1]);
    renovar(5); const renov = { est: segEst(S.pres[4]), env: S.pres[4].env === lhoy(), vence: presVence(S.pres[4]) === addD(lhoy(), 7) };
    const llamadas = S.age.filter(e => e.pres == 5 && e.tipo === 'Llamada' && !e.ok).map(e => e.f);
    return { antes, trasPreguntar, renov, llamadas: llamadas.length === 1 && llamadas[0] === addD(lhoy(), 3), msg: window.__abierto && decodeURIComponent(window.__abierto).includes('válido hasta') };
  });
  assert.deepEqual(r.antes, [null, 'sin', 'pronto', 'pronto', 'cad', null, 'cad', null]);
  assert.equal(r.trasPreguntar, null);
  assert.deepEqual(r.renov, { est: null, env: true, vence: true });
  assert.equal(r.llamadas, true);
});

test('condiciones del presupuesto: validez desde el envío y 60/40 sobre el total con IVA', async () => {
  const r = await app.run(() => {
    S.pres.push({ id: 1, num: '0001', cliente: 'Ana', estado: 'Pendiente', fecha: '2026-01-01', env: lhoy(), iva: 21, dto: 0, lin: [], hl: [{ h: 10, ph: 100 }], gl: [] });
    const t = presDoc(S.pres[0]); return { t: t.t, pie: t.pie, meta: t.meta[2][1] };
  });
  assert.equal(r.t, 1210);
  assert.match(r.pie, /Validez: 7 días desde su envío/);
  assert.match(r.pie, /el 60 % \(726,00 €\) a la aceptación/);
  assert.match(r.pie, /El 40 % restante \(484,00 €\) a la finalización de los trabajos, una vez firmado el parte de conformidad, en un plazo máximo de 7 días/);
  assert.match(r.meta, /^\d\d\/\d\d\/\d{4}$/);
});

test('anticipo: factura F del 60 %, la final lo descuenta y lo pendiente se reparte por factura', async () => {
  const r = await app.run(() => {
    S.pres.push({ id: 1, num: '0001', cliente: 'Ana', desc: 'Cocina', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [], hl: [{ h: 10, ph: 100 }], gl: [] });
    const oid = aceptarCore(S.pres[0]), o = obra(oid);
    const ap = { antP: o.antP, pend: antPorCobrar().length, imp: antImp(o) };
    const n1 = emitirAnt(o, { pct: 60, f: hoy(), v: hoy(), pago: '' });
    o.cobros.push({ f: hoy(), i: 726 });
    const trasCobro = antPorCobrar().length;
    const borrar = (delObra(oid), !!obra(oid));
    const n2 = emitirFac(o, { f: hoy(), v: '', pago: '' });
    const sn = o.fac.snap, D = docsO(o);
    const sinAnt = (() => { o.ants.push({}); o.ants.pop(); return emitirAnt(o, { pct: 10, f: hoy() }); })();
    return { ap, n1, n2, trasCobro, borrar, ded: sn.ls[sn.ls.length - 1], fin: { b: sn.b, t: sn.t }, tot: otot(o).t, docs: D.map(d => [d.num, d.pen]),
      reg: FR().map(x => [x.num, !!x.ant, x.b]), sinAnt, rect: (fRectAnt(oid, 0), window.__toasts.slice(-1)[0]) };
  });
  assert.deepEqual(r.ap, { antP: 60, pend: 1, imp: 726 });
  assert.equal(r.n1, 'F' + new Date().getFullYear() + '-0001');
  assert.equal(r.n2, 'F' + new Date().getFullYear() + '-0002');
  assert.equal(r.trasCobro, 0);
  assert.equal(r.borrar, true, 'no se borra una obra con factura de anticipo');
  assert.deepEqual([r.ded.cant, r.ded.pu], [1, -600]);
  assert.match(r.ded.con, /^Anticipo según factura F\d{4}-0001 de \d\d\/\d\d\/\d{4}$/);
  assert.deepEqual(r.fin, { b: 400, t: 484 });
  assert.equal(r.tot, 1210);
  assert.deepEqual(r.docs, [[r.n1, 0], [r.n2, 484]]);
  assert.deepEqual(r.reg, [[r.n1, true, 600], [r.n2, false, 400]]);
  assert.equal(r.sinAnt, false, 'no hay anticipos después de la factura final');
  assert.match(r.rect, /Primero hay que rectificar la factura final/);
});

test('anticipo: no se puede pasar del total ni rectificar con factura final; rectificado deja de descontarse', async () => {
  const r = await app.run(() => {
    S.obras.push({ id: 9, nombre: 'Luis', pres: 1000, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    const o = obra(9), a = emitirAnt(o, { pct: 60, f: hoy() }), b = emitirAnt(o, { pct: 50, f: hoy() });
    const f0 = form; form = (t, F, ok) => ok({ mot: 'Error', f: hoy() });
    fRectAnt(9, 0); form = f0;
    const vivo = antsA(o).length, n = emitirFac(o, { f: hoy() });
    return { a: !!a, b, vivo, fin: o.fac.snap.b, lineas: o.fac.snap.ls.length, reg: FR().map(x => x.tipo + (x.ant ? 'a' : '')) };
  });
  assert.deepEqual(r, { a: true, b: false, vivo: 0, fin: 1000, lineas: 1, reg: ['Fa', 'R', 'F'] });
});

test('obra por administración: el borrador no emite factura y se puede añadir y quitar hasta emitirla', async () => {
  const r = await app.run(() => {
    S.obras.push({ id: 5, nombre: 'Bar', tel: '611', pres: 0, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    S.mats.push({ id: 6, obra: 5, mid: 1, nom: 'Cable', cant: 3, pc: 5, pv: 10, ivaC: 21, f: hoy() });
    S.horas.push({ id: 7, obra: 5, h: 2, ph: 35, des: 'Montaje', f: hoy() });
    tab = 'proc'; OBA.add(5); render();
    const bot = [...document.querySelectorAll('#m button')].map(b => b.textContent.trim());
    document.querySelectorAll('#ov-doc').forEach(x => x.remove()); pdfBorr(5); const doc = document.getElementById('doc').innerText; document.querySelectorAll('#ov-doc').forEach(x => x.remove());
    const tras = { fac: obra(5).fac, reg: FR().length };
    // seguir trabajando: se añade un gasto y se quita el material
    S.gobra.push({ id: 8, obra: 5, con: 'Alquiler andamio', imp: 40, iva: 21, f: hoy() });
    S.mats = S.mats.filter(m => m.id != 6); const b2 = ototLive(obra(5)).b;
    document.querySelector('#m button.ok[onclick^="fFac("]').click();
    document.querySelector('.ov form button.p').click();
    const o = obra(5);
    return { bot: ['👁️ Ver borrador', '🧾 Hacer factura'].every(x => bot.includes(x)), borrador: /BORRADOR DE FACTURA/.test(doc) && /Sin número/.test(doc), tras, b2, fac: o.fac && o.fac.num, snapB: o.fac && o.fac.snap.b };
  });
  assert.deepEqual(r, { bot: true, borrador: true, tras: { fac: null, reg: 0 }, b2: 110, fac: 'F' + new Date().getFullYear() + '-0001', snapB: 110 });
});

test('datos antiguos: se fijan precios de presupuestos y se congelan facturas', async () => {
  const r = await app.run(() => {
    const d = JSON.parse(JSON.stringify(S));
    d.pres = [{ id: 5, cliente: 'Antiguo', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [{ mid: 1, cant: 2 }], hl: [], gl: [] }];
    d.obras = [{ id: 6, nombre: 'Vieja', pres: 100, estado: 'Terminada', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: { num: 'F2025-0007', f: '2025-06-01', v: '', pago: '' } }];
    applyData(d);
    return { pv: S.pres[0].lin[0].pv, snap: S.obras[0].fac.snap.t, mig: S.obras[0].fac.snap.mig, sig: facNext('F', 2025) };
  });
  assert.deepEqual(r, { pv: 10, snap: 121, mig: 1, sig: 'F2025-0008' });
});
