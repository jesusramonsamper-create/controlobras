// Anticipo y factura final (v80): cada una con su número, pero se ve claro qué es cada una y que van juntas.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

test('1. en la obra: «Facturas de esta obra» con el anticipo, la final que lo descuenta y lo que falta', async () => {
  const r = await app.run(() => {
    S.pres.push({ id: 1, num: '0001', cliente: 'Marta Prueba', desc: 'Cocina', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [], hl: [{ h: 10, ph: 100 }], gl: [] });
    const oid = aceptarCore(S.pres[0]), o = obra(oid);
    const n1 = emitirAnt(o, { pct: 60, f: hoy(), v: hoy(), pago: '' });
    const txt = () => { verObra(oid); const d = [...document.querySelectorAll('#m details.ob')].find(x => x.innerText.includes('Marta Prueba')); d.open = true; return d.innerText; };
    const antes = txt();
    o.cobros.push({ f: hoy(), i: 726 });
    const n2 = emitirFac(o, { f: hoy(), v: '', pago: '' });
    const despues = txt();
    tab = 'cobros'; render();
    const D = docsO(o);
    return { n1, n2, antes, despues, lbl: D.map(d => facLbl(o, d)), msg: recMsg(o, D[1]), oid };
  });
  assert.match(r.antes, new RegExp('Facturas de esta obra[\\s\\S]*Factura de anticipo ' + r.n1 + '[\\s\\S]*60 % por adelantado[\\s\\S]*Falta cobrar 726,00[\\s\\S]*Factura final\\s+Aún no emitida[\\s\\S]*descontará el anticipo ' + r.n1));
  assert.match(r.despues, new RegExp('Factura de anticipo ' + r.n1 + '[\\s\\S]*Cobrada[\\s\\S]*Factura final ' + r.n2 + '\\s+Todo el trabajo menos el anticipo ' + r.n1 + '[\\s\\S]*Falta cobrar 484,00'));
  assert.match(r.despues, /Total de la obra\s+1\.210,00 €\s+Cobrado\s+726,00 €\s+Falta por cobrar\s+484,00 €/);
  assert.match(r.despues, new RegExp('Factura final ' + r.n2 + ' · 🔒 emitida · descuenta ' + r.n1));
  assert.match(r.msg, new RegExp('te escribo por la factura final ' + r.n2 + ' \\(ya descontado el anticipo\\)'));
  assert.deepEqual(r.lbl, ['Factura de anticipo ' + r.n1 + ' (60 %)', 'Factura final ' + r.n2 + ' (descuenta el anticipo ' + r.n1 + ')']);
});

test('2. cobros pendientes, el formulario de cobro y el recordatorio dicen qué factura es', async () => {
  const r = await app.run(() => {
    const o = S.obras.find(x => x.nombre === 'Marta Prueba');
    const pan = document.getElementById('m').innerText;
    fCob(o.id);
    const ti = [...document.querySelectorAll('.ov h3, .ov b, .box h3')].map(x => x.innerText).join(' | ');
    document.querySelectorAll('.ov').forEach(x => x.remove());
    return { pan, ti };
  });
  assert.match(r.msg0 || r.pan, /Factura final F\d{4}-0002 \(descuenta el anticipo F\d{4}-0001\)/);
  assert.match(r.ti, /Cobro de la factura final F\d{4}-0002/);
});
