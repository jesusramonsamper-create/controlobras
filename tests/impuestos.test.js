// IVA soportado e IRPF: compras del almacén por fecha de factura, ayudantes con su IVA; presupuesto nuevo abierto; aviso al borrar de obra facturada.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

test('1. el material cuenta solo al comprarlo: por factura de compra o sumado a mano como recién comprado', async () => {
  const r = await app.run(() => {
    const ob = { id: uid(), nombre: 'Obra IVA', iva: 21, cobros: [], fac: null, estado: 'En Proceso', fecha: '2026-01-10' };
    S.obras.push(ob);
    const B = { id: uid(), nombre: 'Material de compra', unidad: 'u', cantidad: 10, precioCompra: 5, precioVenta: 7, ivaC: 21 };
    S.stock.push(B);
    S.cmp = [{ id: uid(), prov: 'Proveedor', f: '2026-03-10', num: 'F1', b: 50, ls: [{ d: 'Material de compra', q: 10, pc: 5, iva: 21, a: 'm', id: B.id, c: 10 }] }];
    S.mats.push({ id: uid(), obra: ob.id, mid: B.id, nom: B.nombre, cant: 4, pc: 5, pv: 7, ivaC: 21, f: '2026-05-05' });
    S.mats.push({ id: uid(), obra: ob.id, mid: null, nom: 'Comprado aparte', cant: 2, pc: 10, pv: 13, ivaC: 21, f: '2026-05-06' });
    const q1 = impRng('2026-01-01', '2026-03-31', 1), q2 = impRng('2026-04-01', '2026-06-30', 1);
    // sumar a mano: «recién comprado» cuenta hoy; «ya lo tenía» no
    const sub = (nom, c, gc) => {
      fStock(); const fm = document.querySelector('.ov form'), v = (k, x) => (fm.querySelector(`[name=${k}]`).value = x);
      v('n', nom); v('c', c); v('pc', '3'); v('pv', '4'); v('gc', gc); fm.requestSubmit();
    };
    const h = hoy(), a = impRng(h, h, 1).gas;
    sub('Recién comprado', '10', '1'); const b = impRng(h, h, 1).gas;
    sub('Ya lo tenía', '10', '0'); const c = impRng(h, h, 1).gas;
    return { q1, q2, a, b, c };
  });
  assert.equal(r.q1.gas, 50, 'la compra cuenta el día de su factura'); assert.equal(r.q1.ivs, 10.5);
  assert.equal(r.q2.gas, 20, 'sacar del almacén no cuenta; lo comprado aparte sí');
  assert.equal(r.b - r.a, 30, 'sumado a mano como recién comprado: 10 × 3 €');
  assert.equal(r.c, r.b, 'lo que ya tenías no cuenta');
});

test('2. los ayudantes cuentan con el IVA de su factura (21 % si no se dice otro)', async () => {
  const r = await app.run(() => {
    const ob = S.obras.find(o => o.nombre === 'Obra IVA');
    S.ayud = [{ id: 1, nom: 'Autónomo', ch: 20, ph: 30 }, { id: 2, nom: 'Sin IVA', ch: 20, ph: 30, iva: 0 }];
    S.horas.push({ id: uid(), obra: ob.id, f: '2026-08-03', h: 10, ph: 30, ch: 20, ay: 1, des: '' });
    S.horas.push({ id: uid(), obra: ob.id, f: '2026-08-04', h: 10, ph: 30, ch: 20, ay: 2, des: '' });
    const q3 = impRng('2026-07-01', '2026-09-30', 1);
    fAyud(1); const fm = document.querySelector('.ov form');
    const ivaDef = fm.querySelector('[name=iva]').value; fm.querySelector('[name=iva]').value = '10'; fm.requestSubmit();
    return { q3, ivaDef, nuevo: ayF(1).iva, q3b: impRng('2026-07-01', '2026-09-30', 1).ivs };
  });
  assert.equal(r.q3.gas, 400); assert.equal(r.q3.ivs, 42);
  assert.equal(r.ivaDef, '21'); assert.equal(r.nuevo, 10); assert.equal(r.q3b, 20);
});

test('3. el balance enseña las compras del almacén y un presupuesto nuevo sale abierto', async () => {
  const r = await app.run(() => {
    tab = 'bal'; per = 'all'; render();
    const bal = document.getElementById('m').textContent;
    tab = 'pres'; render(); fPres();
    const fm = document.querySelector('.ov form'); fm.querySelector('[name=cliente]').value = 'Cliente Abierto'; fm.requestSubmit();
    const p = S.pres.find(x => x.cliente === 'Cliente Abierto'), d = document.getElementById('pr-' + p.id);
    return { bal, abierto: !!(d && d.open) };
  });
  assert.match(r.bal, /Compra almacén/);
  assert.ok(r.abierto);
});

test('4. borrar material de una obra ya facturada avisa de que la factura no cambia', async () => {
  const r = await app.run(() => {
    const ob = S.obras.find(o => o.nombre === 'Obra IVA');
    ob.fac = { num: 'F-2026-0099', snap: {} };
    const m = S.mats.find(x => x.obra === ob.id && x.mid);
    let msg = ''; const c0 = window.confirm; window.confirm = t => ((msg = t), false);
    delMat(m.id); window.confirm = c0; ob.fac = null;
    return { msg, sigue: S.mats.includes(m) };
  });
  assert.match(r.msg, /F-2026-0099/); assert.match(r.msg, /no cambia sola/); assert.ok(r.sigue, 'si dices que no, no se borra');
});
