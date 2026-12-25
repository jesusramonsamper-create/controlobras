// Control de gastos: gastos fijos que se apuntan solos, furgoneta, hucha de impuestos y avisos de cobro.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });
const enviar = async vals => {
  for (const [k, v] of Object.entries(vals)) { const el = await app.page.$(`.ov form [name="${k}"]`); if ((await el.evaluate(e => e.tagName)) === 'SELECT') await el.selectOption(String(v)); else await el.fill(String(v)); }
  await app.page.click('.ov form button.btn.p');
};
const txt = () => app.run(() => document.getElementById('m').textContent);

test('1. gasto fijo: se apuntan solos los cargos pasados, sin duplicar, y avisa en Inicio', async () => {
  const f0 = await app.run(() => addM(lhoy(), -2));
  await app.run(() => { go('fijos'); fFijo(); });
  await enviar({ con: 'Cuota autónomo', imp: 300, iva: 0, cada: 1, f0 });
  let r = await app.run(() => S.gen.filter(g => g.fijo).map(g => g.f));
  assert.equal(r.length, 3);                                     // hace 2 meses, hace 1 y hoy
  await app.run(() => { fijosAuto(); go('gastos'); go('home'); });
  assert.equal(await app.run(() => S.gen.filter(g => g.fijo).length), 3);   // no se duplican
  assert.match(await txt(), /Se han apuntado solos: Cuota autónomo 3 × 300[.,]00/);
  // si borro uno, no vuelve a salir
  await app.run(() => { S.gen = S.gen.filter(g => g.f !== addM(lhoy(), -2)); fijosAuto(); });
  assert.equal(await app.run(() => S.gen.filter(g => g.fijo).length), 2);
  await app.run(() => fijVale());
  assert.doesNotMatch(await txt(), /apuntado solos/);
  // la pantalla de fijos muestra el coste al mes y el próximo cargo
  await app.run(() => go('fijos'));
  const t = await txt(); assert.match(t, /300[.,]00 € al mes/); assert.match(t, /próximo: /);
  assert.equal(await app.run(() => fijoSig(S.fijos[0])), await app.run(() => addM(lhoy(), 1)));
  // un seguro anual de este mes que aún no ha llegado no se apunta todavía
  await app.run(() => { fFijo(); });
  await enviar({ con: 'Seguro RC', imp: 400, iva: 0, cada: 12, f0: await app.run(() => addD(lhoy(), 3)) });
  assert.equal(await app.run(() => S.gen.filter(g => g.con === 'Seguro RC').length), 0);
  assert.deepEqual(app.errores, []);
});

test('2. furgoneta: repostajes con km dan consumo y coste por km; vencimientos avisan', async () => {
  await app.run(() => { S.emp.dp = { u: 'km', pu: 0.1 }; go('veh'); fVeh(); });
  const itv = await app.run(() => addD(lhoy(), 10));
  await enviar({ nom: 'Furgoneta', mat: '1234ABC', km: 100000, itv, revk: 100500 });
  const rep = async (km, l, t) => { await app.run(() => fRepo()); await enviar({ km, l, t }); };
  await rep(100000, 40, 60.5);
  await rep(100600, 36, 54.45);                                  // 36 l en 600 km = 6 l/100
  await rep(101000, 24, 36.3);                                   // 60 l en 1000 km
  await app.run(() => { fGen(); });
  await enviar({ cat: 'Furgoneta / Gasolina', con: 'Cambio de ruedas', imp: 100, veh: await app.run(() => S.veh[0].id), f: await app.run(() => lhoy()) });
  const s = await app.run(() => vehStats(S.veh[0]));
  assert.equal(s.km, 1000); assert.equal(s.l100, 6);
  assert.equal(Math.round(s.ckm * 1000), 75);                    // (45 + 30) € base / 1000 km
  assert.equal(Math.round(s.tkm * 1000), 175);                   // + 100 € de ruedas
  await app.run(() => go('veh'));
  let t = await txt();
  assert.match(t, /6 l/); assert.match(t, /0,075 €/); assert.match(t, /menos de lo que te cuesta/);
  // avisos en Inicio: ITV en 10 días y revisión pasada de km
  await app.run(() => go('home'));
  t = await txt(); assert.match(t, /ITV: vence el/); assert.match(t, /Revisión \/ aceite: te has pasado/);
  // ITV hecha: próxima fecha dentro de un año y se apunta el gasto
  await app.run(() => fVenOk(S.veh[0].id, 'itv'));
  await enviar({ imp: 45 });
  const v = await app.run(() => ({ f: S.veh[0].ven.itv.f, g: S.gen.filter(g => g.con === 'ITV · Furgoneta').map(g => g.imp) }));
  assert.equal(v.f, await app.run(i => addM(i, 12), itv)); assert.deepEqual(v.g, [45]);
  await app.run(() => go('home'));
  assert.doesNotMatch(await txt(), /ITV: vence/);
  assert.deepEqual(app.errores, []);
});

test('3. hucha de impuestos: IVA del trimestre, IRPF acumulado del año y trimestre pendiente', async () => {
  await app.run(() => {
    S.gen = []; S.fijos = []; S.veh = []; S.emp.hap = 0;
    S.obras.push({ id: 50, nombre: 'Cliente', iva: 21, irpf: 0, pres: 0, estado: 'Terminada', fecha: '2026-01-10', cobros: [] });
    S.fr = [
      { tipo: 'F', num: 'F1', f: '2026-02-10', obra: 50, b: 1000, iva: 210, irpf: 0, t: 1210 },
      { tipo: 'F', num: 'F2', f: '2026-05-10', obra: 50, b: 2000, iva: 420, irpf: 0, t: 2420 },
      { tipo: 'F', num: 'F3', f: '2026-05-20', obra: 50, b: 500, iva: 105, irpf: 75, t: 530 },
    ];
    S.gen.push({ id: 1, cat: 'Varios / Otros', con: 'Material oficina', imp: 100, iva: 21, f: '2026-02-01' }, { id: 2, cat: 'Seguros / Autónomo', con: 'Cuota', imp: 300, iva: 0, f: '2026-04-30' });
  });
  const r = await app.run(() => [impQ('2026-T1'), impQ('2026-T2')]);
  assert.equal(r[0].iva, 189);                                   // 210 − 21
  assert.equal(r[0].irpf, 180);                                  // 20 % de (1000 − 100)
  assert.equal(r[1].iva, 525);                                   // 420 + 105, la cuota no lleva IVA
  assert.equal(r[1].ben, 3100);                                  // 3500 − 400 en el año
  assert.equal(r[1].irpf, 365);                                  // 620 − 75 retenido − 180 del T1
  assert.equal(r[1].plazo, '2026-07-20');
  // a 5 de julio el T2 está pendiente; la hucha suma el T2 y lo que va del T3
  const h = await app.run(() => hucha('2026-07-05'));
  assert.equal(h.p.k, '2026-T2'); assert.equal(h.deb, 890);
  // pagado de verdad un poco distinto: cuenta lo pagado para el T2 y deja de estar pendiente
  await app.run(() => { S.emp.hap = 1000; fImpPag('2026-T1'); });
  await enviar({ iva: 189, irpf: 150 });
  const r2 = await app.run(() => ({ t2: impQ('2026-T2').irpf, hap: S.emp.hap }));
  assert.equal(r2.t2, 395); assert.equal(r2.hap, 661);
  await app.run(() => { fImpPag('2026-T2'); }); await enviar({});
  assert.equal(await app.run(() => impPend('2026-07-05')), null);
  // sin modelo 130
  await app.run(() => { S.emp.no130 = 1; });
  assert.equal(await app.run(() => impQ('2026-T2').irpf), 0);
  await app.run(() => { S.emp.no130 = 0; go('hucha'); });
  assert.match(await txt(), /Deberías tener apartado/);
  assert.deepEqual(app.errores, []);
});

test('4. cobros: toca recordar las vencidas no recordadas en 7 días, con antigüedad', async () => {
  await app.run(() => {
    const sn = t => ({ t });
    S.obras.push({ id: 60, nombre: 'Moroso', tel: '600111222', iva: 21, irpf: 0, pres: 0, estado: 'Terminada', fecha: '2026-01-01', cobros: [], fac: { num: 'F9', f: addD(lhoy(), -80), v: addD(lhoy(), -70), snap: sn(500) } });
    S.obras.push({ id: 61, nombre: 'Recordado', tel: '600111333', iva: 21, irpf: 0, pres: 0, estado: 'Terminada', fecha: '2026-01-01', cobros: [], fac: { num: 'F10', f: addD(lhoy(), -40), v: addD(lhoy(), -10), snap: sn(200), rec: [addD(lhoy(), -2)] } });
    S.obras.push({ id: 62, nombre: 'Al día', iva: 21, irpf: 0, pres: 0, estado: 'Terminada', fecha: '2026-01-01', cobros: [], fac: { num: 'F11', f: lhoy(), v: addD(lhoy(), 30), snap: sn(100) } });
    go('home');
  });
  assert.match(await txt(), /Toca recordar el pago: 1 factura vencida \(500[.,]00/);
  await app.run(() => { cobF = 'rec'; go('cobros'); });
  let t = await txt();
  assert.match(t, /Moroso/); assert.doesNotMatch(t, /Recordado/);
  assert.match(t, /Más de 60 días500[.,]00/); assert.match(t, /Vencido hasta 30 días200[.,]00/);
  await app.run(() => recWa(60, 'F9'));
  assert.match(await app.run(() => window.__abierto), /wa\.me\/34600111222/);
  t = await txt(); assert.match(t, /No hay que recordar nada ahora/);
  await app.run(() => { cobF = 'todas'; render(); });
  assert.deepEqual(app.errores, []);
});

test('5. la pantalla de Gastos enseña hucha, fijos y furgoneta', async () => {
  await app.run(() => go('gastos'));
  const t = await txt();
  assert.match(t, /Hucha de impuestos/); assert.match(t, /Gastos fijos/); assert.match(t, /Furgoneta/);
  assert.deepEqual(app.errores, []);
});
