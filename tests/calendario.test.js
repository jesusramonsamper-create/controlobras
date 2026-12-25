// Avisos en Google Calendar (Google simulado): crea el calendario ControlObras, pasa citas, cobros, impuestos y
// furgoneta, actualiza y borra lo que cambia en la app.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    window.__calls = []; let n = 0;
    window.__falla404 = new Set();
    window.fetch = async (url, opt = {}) => {
      const m = opt.method || 'GET', u = String(url), body = opt.body ? JSON.parse(opt.body) : null;
      __calls.push({ m, u, body });
      const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json' } });
      const id = u.split('/').pop();
      if (__falla404.has(id)) return J({ error: 'not found' }, 404);
      if (m === 'POST' && u.endsWith('/calendars')) return J({ id: 'cal1@group.calendar.google.com' });
      if (m === 'POST') return J({ id: 'ev' + ++n });
      if (m === 'PUT') return J({ id });
      if (m === 'DELETE') return new Response(null, { status: 204 });
      return J({});
    };
    localStorage.setItem('calOn', '1');
    DRV.tok = 'tok'; DRV.exp = Date.now() + 3600e3;
  });
});
after(async () => { await app.cerrar(); });

test('1. crea el calendario ControlObras y pasa citas, cobros, impuestos y furgoneta', async () => {
  const r = await app.run(async () => {
    const m = lhoy(1), ob = { id: 801, nombre: 'García', desc: 'Cocina', tel: '600111222', dir: 'C/ Mayor 5', iva: 21, cobros: [], fac: { num: 'F-2026-0007', f: lhoy(-10), v: lhoy(5), snap: { t: 1210 } }, estado: 'Terminada' };
    S.obras.push(ob);
    S.age = [
      { id: 901, tit: 'Avería cuadro', tipo: 'Trabajo', f: m, hora: '10:00', rep: '', obra: 801, dir: '', nota: 'Llevar diferencial', ok: false },
      { id: 902, tit: 'Llamar a Pérez', tipo: 'Llamada', f: m, hora: '', rep: '', obra: '', dir: '', nota: '', ok: false },
      { id: 903, tit: 'Revisión mantenimiento', tipo: 'Visita', f: lhoy(2), hora: '09:30', rep: 'mes', obra: '', dir: 'Nave 3', nota: '', ok: false },
      { id: 904, tit: 'Ya hecho', tipo: 'Otro', f: m, hora: '', rep: '', ok: true }
    ];
    S.veh = [{ id: 1, nom: 'Furgoneta', mat: '1234ABC', ven: { itv: { f: lhoy(40) } } }];
    await calSync();
    const ev = __calls.filter(c => c.m === 'POST' && c.u.endsWith('/events')).map(c => c.body);
    const by = t => ev.find(b => b.summary.includes(t));
    return { m, cal: __calls.filter(c => c.u.endsWith('/calendars')).length, n: ev.length, a: by('Avería'), ll: by('Llamar'), rp: by('Revisión'), co: by('Vence'), im: by('Impuestos'), ve: by('ITV'), hecho: !!by('Ya hecho'), st: S.gcal, pend: CAL.pend, err: CAL.err };
  });
  assert.equal(r.err, ''); assert.equal(r.cal, 1); assert.equal(r.st.id, 'cal1@group.calendar.google.com');
  assert.equal(r.n, 6, 'avería, llamada, revisión, cobro, impuestos y ITV');
  assert.equal(r.a.start.dateTime, r.m + 'T10:00:00'); assert.equal(r.a.end.dateTime, r.m + 'T11:00:00');
  assert.deepEqual(r.a.reminders.overrides, [{ method: 'popup', minutes: 60 }]);
  assert.equal(r.a.location, 'C/ Mayor 5'); assert.match(r.a.description, /600111222/); assert.match(r.a.description, /Llevar diferencial/);
  assert.equal(r.ll.start.dateTime, r.m + 'T08:00:00', 'sin hora: a la hora de los avisos');
  assert.deepEqual(r.rp.recurrence, ['RRULE:FREQ=MONTHLY']);
  assert.match(r.co.summary, /F-2026-0007 · García · 1\.210,00 €/);
  assert.match(r.im.summary, /plazo hasta/);
  assert.deepEqual(r.ve.reminders.overrides.map(x => x.minutes), [0, 21600]);
  assert.equal(r.hecho, false); assert.equal(r.pend, 0);
});

test('2. lo que cambia en la app se actualiza o se borra en el calendario', async () => {
  const r = await app.run(async () => {
    __calls.length = 0;
    S.age.find(e => e.id == 901).hora = '12:00';           // cambia → PUT
    S.age.find(e => e.id == 902).ok = true;                 // hecha → DELETE
    obra(801).cobros.push({ f: lhoy(), i: 1210 });          // cobrada → DELETE
    await calSync();
    const put = __calls.filter(c => c.m === 'PUT'), del = __calls.filter(c => c.m === 'DELETE');
    // si lo borraron a mano en Google, se vuelve a crear
    const idA = S.gcal.ev.a901[0]; __falla404.add(idA);
    S.age.find(e => e.id == 901).nota = 'Otra nota';
    __calls.length = 0; await calSync();
    const re = __calls.map(c => c.m);
    // cambiar el aviso de las citas actualiza las que tienen hora
    __falla404.clear(); __calls.length = 0;
    S.emp.gcal = { ...GCF(), min: 30 }; await calSync();
    const min = __calls.filter(c => c.m === 'PUT').map(c => c.body.reminders.overrides[0].minutes);
    return { put: put.map(c => c.body.start.dateTime.slice(11)), del: del.length, re, nuevo: S.gcal.ev.a901[0] !== idA, min, keys: Object.keys(S.gcal.ev).sort(), pend: CAL.pend };
  });
  assert.deepEqual(r.put, ['12:00:00']); assert.equal(r.del, 2);
  assert.deepEqual(r.re, ['PUT', 'POST']); assert.ok(r.nuevo);
  assert.deepEqual(r.min, [30, 30], 'la avería y la revisión');
  assert.equal(r.pend, 0); assert.ok(!r.keys.includes('a902'));
});

test('3. sin permiso no hace nada y lo deja pendiente; pantalla de ajustes y agenda', async () => {
  const r = await app.run(async () => {
    DRV.tok = null; __calls.length = 0;
    S.age.push({ id: 905, tit: 'Nueva cita', tipo: 'Visita', f: lhoy(3), hora: '17:00', rep: '', ok: false });
    await calSync();
    const llamadas = __calls.length, pend = CAL.pend;
    fCalCfg(); const t = document.getElementById('ov-cal').innerText; document.getElementById('ov-cal').remove();
    tab = 'agenda'; render(); const ag = document.getElementById('cal-st').innerText;
    localStorage.removeItem('calOn'); fCalCfg(); const t2 = document.getElementById('ov-cal').innerText; document.getElementById('ov-cal').remove();
    return { llamadas, pend, t, ag, t2 };
  });
  assert.equal(r.llamadas, 0); assert.equal(r.pend, 1);
  assert.match(r.t, /Conectado/); assert.match(r.t, /1 cambio por pasar/);
  assert.match(r.ag, /1 cambio por pasar/);
  assert.match(r.t2, /Conectar con Google Calendar/);
  assert.deepEqual(app.errores, []);
});
