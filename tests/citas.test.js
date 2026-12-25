// Citas completas (v72): horario desde-hasta, todo el día, varios días, para quién es; y así llegan a Google Calendar.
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
      const J = o => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });
      if (m === 'POST' && u.endsWith('/calendars')) return J({ id: 'cal1' });
      if (m === 'POST') return J({ id: 'ev' + ++n });
      return J({ id: u.split('/').pop() });
    };
    localStorage.setItem('calOn', '1'); DRV.tok = 'tok'; DRV.exp = Date.now() + 3600e3;
    S.obras.push({ id: 801, nombre: 'Marta Prueba', desc: 'Punto de recarga', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, cobros: [], fac: null, estado: 'En Proceso', tareas: [{ id: 1, t: 'Pasar la línea', ok: false }] });
    S.pres.push({ id: 802, cliente: 'Luis Ficticio', tel: '600000010', dir: 'C/ Falsa 2', lin: [], estado: 'Pendiente' });
    save(); tab = 'agenda'; render();
  });
});
after(async () => { await app.cerrar(); });

const evs = () => app.run(() => __calls.filter(c => c.m === 'POST' && c.u.endsWith('/events')).map(c => c.body));

test('1. cita con horario y cliente: el cliente rellena teléfono y dirección', async () => {
  const d = await app.run(() => { fEvt(null, { f: lhoy(1) }); return lhoy(1); });
  await app.page.fill('.ov input[name=tit]', 'Visita para presupuesto');
  await app.page.fill('.ov input[name=cli]', 'Luis Ficticio'); await app.page.dispatchEvent('.ov input[name=cli]', 'change');
  assert.equal(await app.page.inputValue('.ov input[name=tel]'), '600000010');
  assert.equal(await app.page.inputValue('.ov input[name=dir]'), 'C/ Falsa 2');
  await app.page.fill('.ov input[name=hora]', '10:00'); await app.page.fill('.ov input[name=hf]', '12:30');
  await app.page.click('.ov button.p');
  const e = await app.run(() => S.age.at(-1));
  assert.deepEqual([e.hora, e.hf, e.cli, e.tel, e.todo, e.ff], ['10:00', '12:30', 'Luis Ficticio', '600000010', 0, '']);
  const t = await app.page.innerText('#m');
  assert.match(t, /10:00 – 12:30 · Visita · 👤 Luis Ficticio · C\/ Falsa 2/);
  await app.run(() => calSync());
  const b = (await evs()).find(x => x.summary.includes('Visita para presupuesto'));
  assert.equal(b.summary, '👁️ Visita para presupuesto · Luis Ficticio');
  assert.equal(b.start.dateTime, d + 'T10:00:00'); assert.equal(b.end.dateTime, d + 'T12:30:00');
  assert.match(b.description, /Cliente: Luis Ficticio\nTel\. 600000010/);
  assert.match(b.description, /Mapa: https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=C%2F%20Falsa%202/);
  assert.equal(b.location, 'C/ Falsa 2');
});

test('2. todo el día y varios días; con horario varios días se repite cada día', async () => {
  const r = await app.run(async () => {
    const f = lhoy(3);
    S.age.push({ id: 7001, tit: 'Montaje', tipo: 'Trabajo', f, ff: addD(f, 2), todo: 1, hora: '', obra: 801, ok: false, rep: '' });
    S.age.push({ id: 7002, tit: 'Cuadro nave', tipo: 'Trabajo', f, ff: addD(f, 1), hora: '08:00', hf: '15:00', todo: 0, ok: false, rep: '' });
    __calls.length = 0; await calSync();
    const E = __calls.filter(c => c.m === 'POST' && c.u.endsWith('/events')).map(c => c.body);
    return { f, a: E.find(x => x.summary.includes('Montaje')), b: E.find(x => x.summary.includes('Cuadro nave')), dias: [0, 1, 2, 3].map(i => evs0(addD(f, i))) };
    function evs0(ds) { return evs(ds).some(e => e.id === 7001); }
  });
  assert.deepEqual(r.a.start, { date: r.f }); assert.deepEqual(r.a.end, { date: await app.run(f => addD(f, 3), r.f) });
  assert.deepEqual(r.a.reminders.overrides, [{ method: 'popup', minutes: 960 }], 'el día antes a las 8:00');
  assert.match(r.a.summary, /Montaje · Marta Prueba/); assert.match(r.a.description, /Tel\. 600000009/);
  assert.equal(r.b.start.dateTime, r.f + 'T08:00:00'); assert.equal(r.b.end.dateTime, r.f + 'T15:00:00');
  assert.deepEqual(r.b.recurrence, ['RRULE:FREQ=DAILY;COUNT=2']);
  assert.deepEqual(r.dias, [true, true, true, false], 'sale en la agenda los tres días');
});

test('3. la orden de trabajo pasa con su horario, quién va, tareas y material', async () => {
  await app.run(() => crearParte(801));
  await app.page.fill('.ov #ph1', '09:00'); await app.page.fill('.ov #ph2', '13:00'); await app.page.fill('.ov #pq', 'Yo y Pepe');
  await app.page.click('.ov [data-a="ok"]');
  const r = await app.run(async () => {
    const e = S.age.at(-1), pt = S.partes.at(-1); pt.mats.push({ id: 1, nom: 'Cable 6 mm²', cant: 25, u: 'm' });
    __calls.length = 0; await calSync();
    const b = __calls.filter(c => c.m === 'POST' && c.u.endsWith('/events')).map(c => c.body).find(x => x.summary.includes('Orden'));
    return { e: [e.hora, e.hf, e.cli], b };
  });
  assert.deepEqual(r.e, ['09:00', '13:00', 'Marta Prueba']);
  assert.match(r.b.end.dateTime, /T13:00:00$/);
  assert.match(r.b.description, /Quién va: Yo y Pepe/); assert.match(r.b.description, /Tareas:\n• Pasar la línea/); assert.match(r.b.description, /Llevar:\n• Cable 6 mm² \(25 m\)/);
  assert.deepEqual(app.errores, []);
});
