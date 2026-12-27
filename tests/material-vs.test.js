// Material gastado frente a presupuestado (v73): por material, lo que te pasas, lo que queda, lo que no estaba
// presupuestado, y cobrar lo de más en la factura una sola vez.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.stock = [
      { id: 1, nombre: 'Cable 6 mm²', cantidad: 200, unidad: 'm', precioCompra: 1, precioVenta: 2 },
      { id: 2, nombre: 'Diferencial 40A', cantidad: 5, unidad: 'unidades', precioCompra: 30, precioVenta: 50 },
      { id: 3, nombre: 'Tubo 20 mm', cantidad: 100, unidad: 'm', precioCompra: 0.5, precioVenta: 1 },
      { id: 4, nombre: 'Caja estanca', cantidad: 10, unidad: 'unidades', precioCompra: 3, precioVenta: 6 }
    ];
    S.pres.push({ id: 60, num: 'P-60', cliente: 'Marta Prueba', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0,
      lin: [{ mid: 1, cant: 20, pv: 2 }, { mid: 2, cant: 1, pv: 50 }, { mid: 3, cant: 10, pv: 1 }], hl: [{ h: 4, ph: 40, con: '' }], gl: [] });
    aceptarCore(S.pres.find(p => p.id == 60));
    const o = S.obras.at(-1); window.__oid = o.id;
    const m = (mid, cant) => { const s = stk(mid); s.cantidad -= cant; S.mats.push({ id: uid(), obra: o.id, mid, nom: s.nombre, cant, pc: s.precioCompra, pv: s.precioVenta, f: hoy() }); };
    m(1, 15); m(1, 10); m(2, 1); m(4, 2);
    save(); tab = 'proc'; OBA.add(o.id); ABR.add('v' + o.id); render();
  });
});
after(async () => { await app.cerrar(); });

test('1. cada material: gastado / presupuestado, te pasas, justo, sin gastar y fuera de presupuesto', async () => {
  const r = await app.run(() => { const V = matVs(obra(__oid)); return { V, txt: document.getElementById('mv' + __oid).innerText }; });
  const by = n => r.V.L.find(x => x.nom.startsWith(n));
  assert.deepEqual([by('Cable').g, by('Cable').p, by('Cable').mas], [25, 20, 5]);
  assert.deepEqual([by('Diferencial').mas, by('Diferencial').quedan], [0, 0]);
  assert.deepEqual([by('Tubo').g, by('Tubo').quedan], [0, 10]);
  assert.equal(by('Caja').enP, false);
  assert.equal(r.V.totP, 100); assert.equal(r.V.totG, 112); assert.equal(r.V.masE, 22, '5 m de cable a 2 € + 2 cajas a 6 €');
  assert.match(r.txt, /Material gastado \/ presupuestado · 112%/);
  assert.match(r.txt, /Cable 6 mm²\n5 m más de lo previsto · 10,00 €/);
  assert.match(r.txt, /Caja estanca\nno estaba en el presupuesto/);
  assert.match(r.txt, /Tubo 20 mm\nsin gastar aún/);
  assert.match(r.txt, /Diferencial 40A\njusto/);
  assert.match(r.txt, /De más o fuera del presupuesto: 22,00 € · Queda por gastar: 10,00 €/);
  assert.match(r.txt, /112%\s*te pasas/, 'el total pasa del presupuesto: rojo');
  assert.match(r.txt, /Cobrar lo de más en la factura \(2\)/);
});

test('2. cobrar lo de más: se añade a la factura como extra y no se repite', async () => {
  const b0 = await app.run(() => ototLive(obra(__oid)).b);
  await app.run(() => mvFac(__oid));
  await app.page.click('.ov form button.p');
  const r = await app.run(() => { const o = obra(__oid); return { fl: o.fl.filter(l => /^Extra/.test(l.con)).map(l => [l.con, l.cant, l.pu, l.u]), b: ototLive(o).b, V: matVs(o), txt: document.getElementById('mv' + __oid).innerText }; });
  assert.deepEqual(r.fl.sort(), [['Extra: Cable 6 mm²', 5, 2, 'm'], ['Extra: Caja estanca', 2, 6, '']]);
  assert.equal(r.b, b0 + 22);
  assert.equal(r.V.nPorFac, 0); assert.doesNotMatch(r.txt, /Cobrar lo de más/); assert.match(r.txt, /5 ya en factura/);
  // gasta 3 m más: solo esos 3 quedan por cobrar
  const n = await app.run(() => { const s = stk(1); S.mats.push({ id: uid(), obra: __oid, mid: 1, nom: s.nombre, cant: 3, pc: 1, pv: 2, f: hoy() }); return matVs(obra(__oid)).L.find(x => x.k === 'm1').porFac; });
  assert.equal(n, 3);
});

test('3. en «Apuntar el día» avisa en qué material te pasas', async () => {
  const t = await app.run(() => { fDia(lhoy(), __oid); const t = document.querySelector('#ov-dia').innerText; document.querySelectorAll('.ov').forEach(x => x.remove()); return t; });
  assert.match(t, /Más de lo previsto en: Cable 6 mm² \(\+8 m\)/);
  assert.deepEqual(app.errores, []);
});

test('4. colores: rojo solo si el total pasa del presupuesto, naranja al acercarse; lo no presupuestado no avisa', async () => {
  const r = await app.run(() => {
    const o = obra(__oid), col = () => { render(); const sm = document.querySelector('#mv' + __oid + ' summary'); return { t: sm.innerText, c: sm.querySelector('span').style.color }; };
    S.mats = S.mats.filter(m => m.obra != __oid);
    const m = (mid, cant) => { const s = stk(mid); S.mats.push({ id: uid(), obra: o.id, mid, nom: s.nombre, cant, pc: s.precioCompra, pv: s.precioVenta, f: hoy() }); };
    m(4, 2); const poco = col();        // solo material fuera de presupuesto: 12 %
    m(1, 15); m(2, 1); const cerca = col(); // 12 + 30 + 50 = 92 %
    m(1, 10); const pasa = col();       // 112 %
    return { poco, cerca, pasa };
  });
  assert.match(r.poco.t, /· 12%$/); assert.equal(r.poco.c, 'rgb(52, 211, 153)', 'verde: no se pasa del total');
  assert.match(r.cerca.t, /92%\s*cerca del límite/); assert.equal(r.cerca.c, 'rgb(251, 146, 60)');
  assert.match(r.pasa.t, /112%\s*te pasas/); assert.equal(r.pasa.c, 'rgb(251, 113, 133)');
  assert.deepEqual(app.errores, []);
});
