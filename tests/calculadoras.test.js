// Calculadoras: sección, fases, potencia, previsión, tierra, cortocircuito y tubo; guardar en una obra.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); await app.run(() => { localStorage.removeItem('calcS'); CS = {}; }); });
after(async () => { await app.cerrar(); });
const abre = k => app.run(k => { calcK = k; go('calc'); }, k);
const pon = async (k, v) => { const el = await app.page.$(`#calc [data-c="${k}"]`); if ((await el.evaluate(e => e.tagName)) === 'SELECT') await el.selectOption(String(v)); else await el.fill(String(v)); };
const res = () => app.run(() => document.getElementById('cres').textContent);

test('1. sección: 3.500 W a 20 m monofásico → 16 A y 2,5 mm²; a 60 m manda la caída de tensión', async () => {
  await app.run(() => go('home'));
  assert.match(await app.run(() => document.getElementById('m').textContent), /Calculadoras/);
  await abre('sec');
  let r = await app.run(() => { const x = cSecCalc(); return { Ib: x.Ib, In: x.In, s: x.best.s, sI: x.sI, tubo: x.tubo }; });
  assert.equal(Math.round(r.Ib * 10), 152); assert.equal(r.In, 16); assert.equal(r.s, 2.5); assert.equal(r.tubo, 20);
  await pon('L', 60);
  r = await app.run(() => { const x = cSecCalc(); return { s: x.best.s, sI: x.sI, sU: x.sU, du: x.best.du }; });
  assert.equal(r.sI, 2.5); assert.equal(r.sU, 6); assert.equal(r.s, 6); assert.ok(r.du <= 3);
  assert.match(await res(), /6 mm²/); assert.match(await res(), /manda la mayor/);
  // trifásico 15 kW cos 0,85, 30 m, B1 PVC → 25,5 A → 32 A → 6 mm² (Iz 36)
  await pon('sis', 't'); await pon('P', 15000); await pon('cos', 0.85); await pon('L', 30);
  r = await app.run(() => { const x = cSecCalc(); return { Ib: x.Ib, In: x.In, s: x.best.s, iz: x.best.iz }; });
  assert.equal(Math.round(r.Ib * 10), 255); assert.equal(r.In, 32); assert.equal(r.s, 6); assert.equal(r.iz, 36);
  // con 3 circuitos juntos (×0,7) ya no vale 6
  await pon('agr', 3);
  assert.equal(await app.run(() => cSecCalc().best.s), 10);
  // protección elegida menor que la intensidad: avisa
  await pon('agr', 1); await pon('In', 25);
  assert.match(await res(), /saltaría/);
  assert.deepEqual(app.errores, []);
});

test('2. compensador de fases: reparte cargas y corrige con la pinza', async () => {
  await abre('fas');
  const r = await app.run(() => cFasCalc([{ n: 'a', w: 3000 }, { n: 'b', w: 3000 }, { n: 'c', w: 2000 }, { n: 'd', w: 2000 }, { n: 'e', w: 2000 }, { n: 'f', w: 3000, t: 1 }]));
  assert.equal(Math.round(Math.max(...r.ld) - Math.min(...r.ld)), 2000);   // lo mejor posible con esas cargas (6000/5000/4000)
  // añadir una carga desde la pantalla
  await app.page.click('#calc [data-ladd]');
  await app.page.fill('#calc [data-li="5"][data-lk="n"]', 'Placa'); await app.page.fill('#calc [data-li="5"][data-lk="w"]', '7000');
  assert.match(await res(), /Placa \(7\.?000 W\)/);
  await app.page.click('#calc [data-cm="p"]');
  await pon('i1', 30); await pon('i2', 12); await pon('i3', 15);
  const t = await res();
  assert.match(t, /Pasa unos 9 A/); assert.match(t, /de L1 a L2/); assert.match(t, /neutro ≈ 16,7 A/);
  assert.deepEqual(app.errores, []);
});

test('3. potencia, previsión, tierra, cortocircuito y tubo', async () => {
  await abre('pot');
  assert.match(await res(), /15 A/);                            // 3.450 W a 230 V
  await pon('sis', 't'); await pon('U', 400); await pon('de', 'I'); await pon('v', 32); await pon('cos', 1);
  assert.match(await res(), /22,17 kW/);
  await abre('prev');
  await pon('nb', 10); await pon('ne', 2); await pon('sg', 8000); await pon('gar', 300);
  let x = await app.run(() => cPrevCalc());
  assert.equal(Math.round(x.media), 6325); assert.equal(x.k, 9.9); assert.equal(x.pg, 3450); assert.equal(Math.round(x.tot), 74068);
  await abre('tie');
  await pon('R', 40); await pon('ia', 30);
  assert.match(await res(), /1\.?667 Ω/); assert.match(await res(), /Cumple/);
  await pon('ul', 24); await pon('ia', 300); await pon('R', 100);
  assert.match(await res(), /No cumple/);                        // 24 V / 0,3 A = 80 Ω y tienes 100
  await pon('rho', 500); await pon('lp', 2); await pon('an', 0);
  assert.match(await res(), /unas 7 picas/);                     // pica 250 Ω; objetivo 37 Ω (más estricto que 80) → 7
  await abre('icc');
  await pon('ic0', 6); await pon('L', 25); await pon('s', 2.5); await pon('cu', 'C'); await pon('In', 16);
  x = await app.run(() => cIccCalc());
  assert.ok(x.min > 380 && x.min < 430, String(x.min)); assert.ok(x.okM);
  await pon('L', 80); await pon('cu', 'D');
  assert.match(await res(), /no dispara en instantáneo/);
  await abre('tub'); await pon('s', 6); await pon('n', 3);
  assert.match(await res(), /Ø 25 mm/);
  // guardar en una obra y verlo en la obra
  await app.run(() => { S.obras.push({ id: 70, nombre: 'Nave Pérez', estado: 'En Proceso', iva: 21, irpf: 0, pres: 0, fecha: '2026-12-01', cobros: [], fac: null }); render(); });
  await app.page.click('#calc [data-cs="tub"]');
  await app.page.fill('.ov form [name="tit"]', 'Línea al compresor'); await app.page.click('.ov form button.btn.p');
  const c = await app.run(() => S.calcs.map(x => [x.obra, x.tit, x.txt]));
  assert.equal(c.length, 1); assert.equal(c[0][0], 70); assert.match(c[0][2], /Ø 25 mm/);
  assert.match(await app.run(() => calcObra(obra(70))), /Línea al compresor/);
  // los datos se recuerdan
  assert.equal(await app.run(() => JSON.parse(localStorage.getItem('calcS')).tub.s), '6');
  assert.deepEqual(app.errores, []);
});
