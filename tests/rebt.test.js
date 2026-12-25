// Comprobaciones del REBT: ITC-BT-04/05, 25, 27, 52, 28 y protocolo de verificaciones.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); await app.run(() => { localStorage.removeItem('calcS'); CS = {}; }); });
after(async () => { await app.cerrar(); });
const abre = k => app.run(k => { calcK = k; go('calc'); }, k);
const pon = async (k, v) => { const el = await app.page.$(`#calc [data-c="${k}"]`); const tg = await el.evaluate(e => e.type === 'checkbox' ? 'CHK' : e.tagName); if (tg === 'CHK') { if ((await el.isChecked()) !== !!v) await el.click(); } else if (tg === 'SELECT') await el.selectOption(String(v)); else await el.fill(String(v)); };
const res = () => app.run(() => document.getElementById('cres').textContent);
const doc = d => app.run(d => { const r = cDocCalc(Object.assign({ t: 'viv', P: '', pl: '', clI: 0, ext: 0, m4: 0, exi: 0 }, d)); return [r.pro, r.ins, r.per]; }, d);

test('1. ITC-BT-04/05: proyecto, inspección inicial y periódica', async () => {
  await app.run(() => { calcK = null; go('calc'); });
  assert.match(await app.run(() => document.getElementById('m').textContent), /Comprobaciones del REBT/);
  assert.deepEqual(await doc({ t: 'viv', P: 30 }), [false, false, 0]);
  assert.deepEqual(await doc({ t: 'viv', P: 60 }), [true, false, 0]);
  assert.deepEqual(await doc({ t: 'ind', P: 50 }), [true, false, 0]);
  assert.deepEqual(await doc({ t: 'ind', P: 150 }), [true, true, 5]);
  assert.deepEqual(await doc({ t: 'pc' }), [true, true, 5]);
  assert.deepEqual(await doc({ t: 'garN', pl: 5 }), [false, false, 0]);
  assert.deepEqual(await doc({ t: 'garN', pl: 6 }), [true, false, 0]);
  assert.deepEqual(await doc({ t: 'garF', pl: 30, clI: 1 }), [true, true, 5]);
  assert.deepEqual(await doc({ t: 'garF', pl: 20, clI: 1 }), [true, false, 0]);
  assert.deepEqual(await doc({ t: 'pisc', P: 8 }), [true, false, 0]);
  assert.deepEqual(await doc({ t: 'pisc', P: 12 }), [true, true, 5]);
  assert.deepEqual(await doc({ t: 'edif', P: 120 }), [true, false, 10]);
  assert.deepEqual(await doc({ t: 've', P: 22, ext: 1 }), [true, true, 5]);
  assert.deepEqual(await doc({ t: 've', P: 22 }), [false, false, 0]);
  assert.deepEqual(await doc({ t: 've', P: 7, m4: 1 }), [true, true, 5]);
  // aviso de inspección en una obra
  await abre('doc'); await pon('t', 'pc');
  await app.run(() => { S.obras.push({ id: 80, nombre: 'Bar Pepe', tel: '600123123', estado: 'Terminada', iva: 21, irpf: 0, pres: 0, fecha: '2021-01-01', cobros: [], fac: null }); });
  await app.page.click('#calc [data-insp]');
  await app.page.fill('.ov form [name="f"]', await app.run(() => addM(lhoy(), -59)));
  await app.page.click('.ov form button.btn.p');
  assert.equal(await app.run(() => obra(80).insp.a), 5);
  await app.run(() => go('home'));
  assert.match(await app.run(() => document.getElementById('m').textContent), /Inspección de Bar Pepe: toca el/);
  assert.match(await app.run(() => calcObra(obra(80))), /próxima/);
  assert.deepEqual(app.errores, []);
});

test('2. ITC-BT-25: vivienda básica y elevada', async () => {
  await abre('viv');
  let r = await app.run(() => { const x = cVivCalc(); return { el: x.el, nc: x.nc, luz: x.T.luz, c2: x.T.c2, c5: x.T.c5, C: x.C.map(c => c[0]) }; });
  assert.equal(r.el, false); assert.deepEqual(r.C, ['C1', 'C2', 'C3', 'C4', 'C5']);
  // salón 22 m² → 2 luces y 4 tomas (22/6); dormitorios 12 → 2 luces, 3 tomas (12/6=2 → mínimo 3); 9 → 1 luz, 3
  assert.equal(r.c2, 1 + 4 + 3 + 3 + 2 + 2); assert.equal(r.c5, 1 + 3);
  await pon('aa', 1); await pon('su', 170);
  r = await app.run(() => { const x = cVivCalc(); return { el: x.el, C: x.C.map(c => c[0]), why: x.why.join(',') }; });
  assert.equal(r.el, true); assert.ok(r.C.includes('C9') && r.C.includes('C7')); assert.match(r.why, /160/);
  assert.match(await res(), /Elevada/);
  // añadir una estancia desde la pantalla
  await app.page.click('#calc [data-ladd]');
  assert.equal(await app.run(() => CS.viv.L.length), 8);
  assert.deepEqual(app.errores, []);
});

test('3. ITC-BT-27: qué va en cada volumen', async () => {
  await abre('ban');
  await app.page.click('#calc [data-bv="1"]');
  let t = await res(); assert.match(t, /Volumen 1/); assert.match(t, /IPX4/); assert.match(t, /Enchufe \(base de 230 V\)No/);
  await app.page.click('#calc [data-bv="3"]');
  t = await res(); assert.match(t, /Enchufe \(base de 230 V\)Sí, con diferencial de 30 mA/);
  await app.page.click('#calc [data-bv="0"]'); assert.match(await res(), /IPX7/);
  assert.deepEqual(app.errores, []);
});

test('4. ITC-BT-52: recarga en unifamiliar y en otros sitios', async () => {
  await abre('ve');
  await pon('In', 32); await pon('L', 20);
  let x = await app.run(() => { const r = cVeCalc(); return { P: r.P, s: r.sec.best.s, pro: r.pro }; });
  assert.equal(x.P, 7360); assert.equal(x.s, 4); assert.equal(x.pro, false);    // 32 A en B1 PVC: 4 mm² admite 32 A
  let t = await res(); assert.match(t, /clase A/); assert.match(t, /sobretensiones temporales y transitorias/); assert.match(t, /electrificación elevada/); assert.match(t, /Tipo 2/);
  await pon('u', 'otr'); await pon('sis', 't'); await pon('In', 63); await pon('ext', 1);
  x = await app.run(() => { const r = cVeCalc(); return { P: r.P, est: r.est, pro: r.pro }; });
  assert.equal(x.P, 43647); assert.equal(x.est, 12); assert.equal(x.pro, true);
  await pon('u', 'edif'); await pon('pl', 45);
  assert.match(await res(), /3\.?680 W × 10 % de 45 plazas = 18\.?400 W/);
  assert.deepEqual(app.errores, []);
});

test('5. ITC-BT-28: pública concurrencia', async () => {
  await abre('pc');
  await pon('t', 'c50'); await pon('su', 32);                    // 40 personas → no
  assert.match(await res(), /No es de pública concurrencia/);
  await pon('su', 80);                                           // 100 personas
  let t = await res(); assert.match(t, /Lleva proyecto/); assert.match(t, /1 lux/); assert.doesNotMatch(t, /antipánico/);
  await pon('oc', 350);
  t = await res(); assert.match(t, /Socorro/); assert.match(t, /antipánico/); assert.match(t, /15 %/);
  await pon('res', 'hosp'); assert.match(await res(), /Reserva/);
  await pon('t', 'gar'); await pon('nv', 5); assert.match(await res(), /No es de pública concurrencia/);
  assert.deepEqual(app.errores, []);
});

test('6. protocolo de verificaciones con PDF', async () => {
  await abre('ver');
  await pon('R', 30);
  const fila = async (i, ais, co, it, tt) => { await app.page.fill(`#calc [data-li="${i}"][data-lk="ais"]`, String(ais)); await app.page.selectOption(`#calc [data-li="${i}"][data-lk="co"]`, co); await app.page.fill(`#calc [data-li="${i}"][data-lk="it"]`, String(it)); await app.page.fill(`#calc [data-li="${i}"][data-lk="t"]`, String(tt)); };
  await fila(0, 250, 'Sí', 22, 25); await fila(1, 0.3, 'Sí', 14, 40);  // 0,3 MΩ < 0,5 y 14 mA < 15 (dispara demasiado pronto)
  let r = await app.run(() => { const x = cVerCalc(); return [x.ok, x.R[0].c.ok, x.R[1].c.a, x.R[1].c.it, x.tr]; });
  assert.deepEqual(r, [false, true, false, false, true]);
  await fila(1, 120, 'Sí', 20, 40);
  assert.equal(await app.run(() => cVerCalc().ok), true);
  assert.match(await res(), /Todo cumple/);
  await app.run(() => { const o = showDoc; window.__t = null; showDoc = (h, t, x) => { window.__t = t; return o(h, t, x); }; });
  await app.page.click('#calc [data-vpdf]'); await app.page.click('.ov form button.btn.p');
  await app.page.waitForFunction(() => window.__t);
  const p = await app.run(async () => { const t = window.__t, b = await pdfBlob(t); return { tit: t.tit, n: nameDoc(t), kb: b.size, rows: t.ls.map(x => x.hd || x.con + '|' + x.val + '|' + x.res).join('\n') }; });
  assert.equal(p.tit, 'PROTOCOLO DE VERIFICACIONES'); assert.match(p.n, /^Verificaciones_/); assert.ok(p.kb > 1000);
  assert.match(p.rows, /Resistencia de aislamiento.*\|250 MΩ\|Cumple/);
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  assert.deepEqual(app.errores, []);
});
