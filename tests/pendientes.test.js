// Cosas pendientes: apuntar, poner fecha con inicio y final (pasa a la agenda y a Google Calendar) y volver a pendientes.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    window.__calls = []; let n = 0;
    window.fetch = async (url, opt = {}) => {
      const m = opt.method || 'GET', u = String(url), body = opt.body ? JSON.parse(opt.body) : null;
      __calls.push({ m, u, body });
      if (m === 'DELETE') return new Response(null, { status: 204 });
      return new Response(JSON.stringify({ id: u.endsWith('/calendars') ? 'cal1' : 'ev' + ++n }), { status: 200 });
    };
    localStorage.setItem('calOn', '1'); DRV.tok = 'tok'; DRV.exp = Date.now() + 3600e3;
    go('pdt');
  });
});
after(async () => { await app.cerrar(); });

const poner = async (f, a, b) => {
  await app.page.fill('.ov input[name=f]', f);
  await app.page.fill('.ov input[name=hora]', a); await app.page.dispatchEvent('.ov input[name=hora]', 'change');
  if (b) await app.page.fill('.ov input[name=hf]', b);
};

test('1. apuntar con Intro y con el botón, sin fecha ni nada en la agenda', async () => {
  await app.page.fill('#pd-tx', 'Llamar al <b>gestor</b>'); await app.page.press('#pd-tx', 'Enter');
  await app.page.fill('#pd-tx', 'Comprar bridas'); await app.page.click('text=Añadir');
  await app.page.click('text=Añadir'); // vacío: no apunta nada
  const r = await app.run(() => ({ t: S.pdt.map(x => x.tit), age: S.age.length, txt: document.getElementById('m').innerText, tile: cntH('pdt') }));
  assert.deepEqual(r.t, ['Comprar bridas', 'Llamar al <b>gestor</b>']);
  assert.equal(r.age, 0); assert.match(r.txt, /Llamar al <b>gestor<\/b>/); assert.equal(r.tile, 'Sin fecha: 2');
});

test('2. poner fecha: propone el final, no deja un final anterior y pasa a la agenda y a Google Calendar', async () => {
  const d = await app.run(() => lhoy(2));
  await app.page.click('text=Poner fecha');
  await poner(d, '09:30');
  assert.equal(await app.page.inputValue('.ov input[name=hf]'), '10:30');
  await app.page.fill('.ov input[name=hf]', '09:00'); await app.page.click('.ov button.p');
  assert.equal(await app.run(() => S.age.length), 0, 'final antes del inicio: no se guarda');
  await app.page.fill('.ov input[name=hf]', '11:15'); await app.page.click('.ov button.p');
  await app.page.waitForFunction(() => !CAL.busy && Object.keys(GC().ev).some(k => k[0] === 'a'));
  const r = await app.run(() => ({ p: S.pdt.map(x => x.tit), e: S.age[0], ev: __calls.filter(c => c.u.endsWith('/events')).map(c => c.body).find(b => /bridas/.test(b.summary)), txt: document.getElementById('m').innerText }));
  assert.deepEqual(r.p, ['Llamar al <b>gestor</b>']);
  assert.deepEqual([r.e.tit, r.e.f, r.e.hora, r.e.hf], ['Comprar bridas', d, '09:30', '11:15']);
  assert.equal(r.ev.start.dateTime, d + 'T09:30:00'); assert.equal(r.ev.end.dateTime, d + 'T11:15:00');
  assert.match(r.txt, /Con fecha · 1/); assert.match(r.txt, /09:30 – 11:15/);
});

test('3. volver a pendientes: se quita de la agenda y de Google Calendar', async () => {
  await app.page.click('[aria-label="Volver a pendientes"]');
  await app.page.waitForFunction(() => !CAL.busy && !Object.keys(GC().ev).some(k => k[0] === 'a'));
  const r = await app.run(() => ({ p: S.pdt[0], n: S.pdt.length, age: S.age.length, del: __calls.filter(c => c.m === 'DELETE').length }));
  assert.equal(r.n, 2); assert.equal(r.age, 0); assert.equal(r.del, 1);
  assert.equal(r.p.tit, 'Comprar bridas'); assert.ok(!('f' in r.p) && !('hora' in r.p));
});

test('4. sin Google conectado también se puede poner fecha; hechas, y aviso en el Calendario', async () => {
  const d = await app.run(() => { localStorage.removeItem('calOn'); render(); return lhoy(1); });
  await app.page.click('text=Poner fecha'); await poner(d, '23:30');
  assert.equal(await app.page.inputValue('.ov input[name=hf]'), '23:59');
  await app.page.click('.ov button.p');
  const r = await app.run(() => { pdOk(S.pdt[0].id); const h = document.getElementById('m').innerText; pdOk(S.pdt[0].id); go('agenda'); return { age: S.age.length, h, a: document.getElementById('m').innerText }; });
  assert.equal(r.age, 1); assert.match(r.h, /Hechas · 1/); assert.match(r.a, /Cosas pendientes sin fecha · 1/);
  assert.deepEqual(app.errores, []);
});
