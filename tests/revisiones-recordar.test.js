// Revisiones periódicas y recordar pagos (v90). Datos inventados.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.nombre = 'Electricidad Prueba'; S.emp.tarifa = 40; S.emp.iva = 21; S.emp.iban = 'ES00 0000 0000 0000 0000 0000'; S.emp.bizum = '600000001'; S.emp.dp = { u: 'viaje', pu: 0 };
    S.obras.push({ id: 901, nombre: 'Marta Prueba', desc: 'Cocina', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, irpf: 0, pres: 0, cobros: [], fac: null, estado: 'Terminada', fecha: '2026-10-02' });
    S.horas.push({ id: 5, obra: 901, h: 10, ph: 40, des: 'Mano de obra', f: '2026-10-02' });
    emitirFac(obra(901), { f: '2026-10-03', v: '2026-10-20', pago: 'Transferencia' });
    window.__wa = []; window.open = u => { __wa.push(decodeURIComponent(u.split('text=')[1])); };
    save(); go('clientes');
  });
});
after(async () => { await app.cerrar(); });

test('1. recordar pago: el mensaje sube de tono y lleva IBAN y Bizum; también desde la ficha', async () => {
  await app.run(() => cliAbrir('T600000009'));
  assert.match(await app.page.innerText('#m'), /F\d{4}-0001 · 484,00 €\s+venció el 20\/10\/2026/);
  for (let i = 0; i < 3; i++) await app.page.click('#m button:has-text("Recordar")');
  const w = await app.run(() => __wa);
  assert.match(w[0], /^Hola Marta Prueba, te escribo por la factura F\d{4}-0001[\s\S]*IBAN ES00[\s\S]*o por Bizum al 600000001/);
  assert.match(w[1], /te vuelvo a escribir/);
  assert.match(w[2], /Ya te he escrito 2 veces[\s\S]*esta semana/);
  assert.match(await app.page.innerText('#m'), /recordado 3 veces/);
  // sin vencimiento y con más de un mes: toca recordar
  const t = await app.run(() => { obra(901).fac.v = ''; obra(901).fac.rec = []; return facPend().filter(tocaRec).length; });
  assert.equal(t, 1);
});

test('2. revisiones: se crean desde la ficha, avisan en Inicio, cita, y al hacerla se cobra y se calcula la siguiente', async () => {
  await app.run(() => { cliAbrir('T600000009'); });
  await app.page.click('#m button:has-text("Revisión periódica")');
  assert.equal(await app.page.inputValue('.ov [name=tel]'), '600000009');
  await app.page.fill('.ov [name=que]', 'Cuadro de la comunidad');
  await app.page.selectOption('.ov [name=cada]', '6');
  await app.page.fill('.ov [name=sig]', await app.run(() => addD(lhoy(), 10)));
  await app.page.click('.ov button.p');
  assert.match(await app.page.innerText('#m'), /Revisiones periódicas · 1[\s\S]*Cuadro de la comunidad[\s\S]*Cada 6 meses[\s\S]*Faltan 10 días/);
  await app.run(() => go('home'));
  assert.match(await app.page.innerText('#m'), /Toca una revisión: Marta Prueba/);
  await app.run(() => go('revis'));
  await app.page.click('#m button:has-text("Avisar")');
  assert.match((await app.run(() => __wa)).at(-1), /el \d\d\/\d\d\/\d{4} toca la revisión de Cuadro de la comunidad \(C\/ Inventada 7\)/);
  await app.page.click('#m button:has-text("Cita")'); await app.page.click('.ov button.p');
  assert.match(await app.page.innerText('#m'), /Avisado el[\s\S]*Cita el/);
  await app.run(() => go('home'));
  assert.doesNotMatch(await app.page.innerText('#m'), /Toca una revisión/, 'con cita ya no avisa');
  await app.run(() => go('revis'));
  await app.page.click('#m button:has-text("Hacerla")');
  await app.page.waitForSelector('#ov-avt');
  await app.page.fill('#avt-h', '2'); await app.page.fill('#avt-tr', 'Revisión del cuadro y apriete de bornes');
  await app.page.click('#ov-avt [data-a="fin"]');
  await app.page.waitForSelector('text=Avería terminada');
  const r = await app.run(() => { const v = S.rev[0], o = S.obras.at(-1); return { sig: v.sig, esp: addM(lhoy(), 6), hist: v.hist, cita: v.cita, age: S.age.filter(e => e.rev === v.id).every(e => e.ok), o: [o.desc, o.estado, o.fac.snap.t] }; });
  assert.equal(r.sig, r.esp); assert.equal(r.hist.length, 1); assert.equal(r.cita, undefined); assert.equal(r.age, true);
  assert.deepEqual(r.o, ['Revisión periódica: Cuadro de la comunidad', 'Terminada', 96.8]);
  assert.deepEqual(app.errores, []);
});
