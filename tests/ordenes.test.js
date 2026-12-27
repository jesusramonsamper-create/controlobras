// Órdenes de trabajo (v76): hoja para el móvil sin PDF, lista por días, carga de la furgoneta, enviar a un ayudante
// (enlace que se actualiza solo, o texto) y la página que ve el ayudante.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.tel = '600000001';
    S.ayud = [{ id: 71, nom: 'Pepe Ayudante', ch: 12, ph: 25, iva: 0, tel: '600000002' }];
    S.herr = [{ id: 11, nom: 'Taladro percutor', ub: '' }];
    const ob = { id: 901, nombre: 'Marta Prueba', desc: 'Cocina', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, cobros: [], fac: null, estado: 'En Proceso', tareas: [{ id: 1, t: 'Cablear cocina', ok: false }, { id: 2, t: 'Montar cuadro', ok: false }] };
    S.obras.push(ob);
    const pt = (id, f, est) => ({ id, obra: 901, f, quien: '', nota: '', estado: est, tareas: [{ id: id * 10, tid: 1, t: 'Cablear cocina', ok: false }], mats: [{ id: id * 10 + 1, mid: 1, nom: 'Cable 2,5', cant: 50, u: 'm', ok: false }], herr: [{ id: id * 10 + 2, hid: 11, nom: 'Taladro percutor', ok: false }] });
    S.partes = [pt(501, lhoy(), 'pendiente'), pt(502, lhoy(1), 'pendiente'), pt(503, lhoy(5), 'pendiente'), pt(504, lhoy(-3), 'pendiente'), pt(505, lhoy(-10), 'hecho')];
    S.age = [{ id: 601, tit: 'Orden', tipo: 'Trabajo', f: lhoy(), hora: '09:00', hf: '14:00', todo: 0, ff: '', rep: '', obra: 901, parte: 501, ok: false }];
    save(); tab = 'partes'; render();
  });
});
after(async () => { await app.cerrar(); });

test('1. la lista va por días: atrasadas, hoy, mañana, próximas y cerradas', async () => {
  const t = await app.page.innerText('#m');
  assert.match(t, /⚠️ Atrasadas · 1[\s\S]*Hoy · 1[\s\S]*09:00 – 14:00[\s\S]*Mañana · 1[\s\S]*Próximas · 1[\s\S]*✅ Cerradas · 1/);
  assert.match(t, /📍 C\/ Inventada 7/); assert.match(t, /🚚 0\/2/);
});

test('2. la orden: sin PDF, cabecera de pie de obra, carga de la furgoneta y notas', async () => {
  await app.run(() => { ptOpen = 501; render(); });
  const t = await app.page.innerText('#m');
  assert.doesNotMatch(t, /PDF/);
  assert.match(t, /Hoy, .* · 09:00 – 14:00/i);
  for (const b of ['📞 Llamar', '💬 WhatsApp', '🗺️ Cómo llegar', '📤 Enviar a un ayudante', '📷 Fotos']) assert.ok(t.includes(b), b);
  assert.match(t, /🚚 cargado 0\/2/);
  await app.page.check('[data-pt="h"] input[type=checkbox]'); await app.page.check('[data-pt="m"] input[type=checkbox]');
  assert.match(await app.page.innerText('#pt-cab'), /🚚 todo cargado/);
  await app.page.fill('#pt-nota', 'Llave en el bar de abajo'); await app.page.dispatchEvent('#pt-nota', 'change');
  assert.equal(await app.run(() => ptF(501).nota), 'Llave en el bar de abajo');
  await app.page.click('#pt-cab button:has-text("Cómo llegar")');
  assert.equal(await app.run(() => window.__abierto), 'https://www.google.com/maps/dir/?api=1&destination=C%2F%20Inventada%207');
});

test('3. enviar a un ayudante como texto: elige el ayudante y rellena su teléfono', async () => {
  await app.page.click('#pt-cab button:has-text("Enviar a un ayudante")');
  await app.page.selectOption('.ov select[name=a]', '71');
  assert.equal(await app.page.inputValue('.ov input[name=t]'), '600000002');
  await app.page.click('.ov [data-a="txt"]');
  const r = await app.run(() => ({ u: decodeURIComponent(window.__abierto), env: ptF(501).env, q: ptF(501).quien }));
  assert.match(r.u, /^https:\/\/wa\.me\/34600000002\?text=Hola Pepe Ayudante, te paso la orden de trabajo/);
  assert.match(r.u, /📍 C\/ Inventada 7/); assert.match(r.u, /Tareas:\n• Cablear cocina/); assert.match(r.u, /Herramientas:\n• Taladro percutor/);
  assert.match(r.u, /Material:\n• Cable 2,5 × 50 m/); assert.match(r.u, /Notas: Llave en el bar de abajo/);
  assert.equal(r.env.a, 'Pepe Ayudante'); assert.equal(r.q, 'Pepe Ayudante');
  assert.match(await app.page.innerText('#pt-cab'), /🔗 Enviada a Pepe Ayudante/);
});

test('4. con cuenta: manda un enlace y, si cambias la orden, se actualiza solo', async () => {
  const r = await app.run(async () => {
    window.__pub = [];
    ptEnlOk = () => true;
    enlPublica = async (tipo, obj, t, vence) => { __pub.push({ tipo, t: JSON.parse(JSON.stringify(t)), vence }); obj.lnk = obj.lnk || 'TOKENdePRUEBA1234567890ab'; PUB[obj.lnk] = { tipo, vistas: 2, ultVista: Date.now() }; return obj.lnk; };
    ptEnviar(501);
    document.querySelector('.ov form button.ok').click();
    await new Promise(r => setTimeout(r, 50));
    const u = decodeURIComponent(window.__abierto);
    ptTog(501, 't', 5010);
    await new Promise(r => setTimeout(r, 1800));
    return { u, n: __pub.length, tipo: __pub[0].tipo, t0: __pub[0].t, t1: __pub.at(-1).t, vence: __pub[0].vence, hoy: lhoy() };
  });
  assert.match(r.u, /Ver la orden \(se actualiza sola\):\nfile:.*ver\.html#t=TOKENdePRUEBA1234567890ab/);
  assert.equal(r.tipo, 'ot'); assert.equal(r.n, 2, 'se publica al enviar y otra vez al cambiar');
  assert.deepEqual(r.t0.tar, [['Cablear cocina', 0]]); assert.deepEqual(r.t1.tar, [['Cablear cocina', 1]]);
  assert.equal(r.t0.hor, '09:00 – 14:00'); assert.deepEqual(r.t0.mats, [['Cable 2,5', 50, 'm', 1]]);
  assert.ok(r.vence > r.hoy);
  app.doc = r.t1;
});

test('5. el ayudante abre el enlace y ve la orden, con su parte para rellenar', async () => {
  const pg = await app.page.context().newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  const d = JSON.stringify({ ...app.doc, e: { nombre: 'Prueba SL', tel: '600000001' } });
  await pg.route('https://firestore.googleapis.com/**', route => {
    if (route.request().method() !== 'GET') return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' });
    route.fulfill({ status: 200, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ fields: {
      tipo: { stringValue: 'ot' }, d: { stringValue: d }, anulado: { booleanValue: false }, estado: { stringValue: 'pend' },
      vence: { timestampValue: new Date(Date.now() + 864e5 * 10).toISOString() } } }) });
  });
  await pg.goto('file://' + path.resolve(__dirname, '..', 'ver.html') + '#t=TOKENdePRUEBA1234567890ab');
  await pg.waitForSelector('.card');
  const t = await pg.innerText('#v');
  assert.match(t, /ORDEN DE TRABAJO · Prueba SL\nMarta Prueba\nCocina/);
  assert.match(t, /09:00 – 14:00/); assert.match(t, /📍 C\/ Inventada 7/);
  assert.match(t, /Tareas · 1\/1 hechas\s+✅ Cablear cocina/); assert.match(t, /Taladro percutor/); assert.match(t, /Cable 2,5 · 50 m/);
  assert.match(t, /Notas\s+Llave en el bar de abajo/); assert.match(t, /📅 [A-ZÁÉÍÓÚ][a-záéíóú]+, \d+ de [a-z]+/); assert.match(t, /Escribir a Prueba SL/);
  assert.equal(await pg.getAttribute('a:has-text("Cómo llegar")', 'href'), 'https://www.google.com/maps/dir/?api=1&destination=C%2F%20Inventada%207');
  assert.equal(await pg.locator('#fp #ph').count(), 1, 'tiene el parte para rellenar');
  assert.deepEqual(errs, []); await pg.close();
  assert.deepEqual(app.errores, []);
});

test('6. solo el enlace: mensaje corto; y se ve cuándo la abre y cuántas veces', async () => {
  const r = await app.run(async () => {
    ptOpen = 501; render();
    ptEnviar(501);
    document.querySelector('.ov form button[data-m="solo"]').click();
    await new Promise(r => setTimeout(r, 50));
    const u = decodeURIComponent(window.__abierto), env = { ...ptF(501).env };
    // el ayudante la abre dos veces
    const tok = ptF(501).lnk, t1 = Date.now() - 3600e3, t2 = Date.now();
    PUB[tok] = { ...PUB[tok], vistas: 1, ultVista: t1 }; ptVisSync();
    PUB[tok] = { ...PUB[tok], vistas: 3, ultVista: t2 }; ptVisSync();
    render();
    return { u, env, vis: ptF(501).env.vis.length, nv: ptF(501).env.nv, cab: document.getElementById('pt-cab').innerText, toasts: __toasts.filter(t => t.startsWith('👁️')) };
  });
  assert.match(r.u, /^https:\/\/wa\.me\/34600000002\?text=Hola Pepe Ayudante, te paso la orden de trabajo de hoy, .*\(09:00 – 14:00\) en C\/ Inventada 7:\nfile:.*ver\.html#t=TOKENdePRUEBA1234567890ab$/);
  assert.doesNotMatch(r.u, /Tareas:/);
  assert.equal(r.env.solo, 1);
  assert.equal(r.nv, 3); assert.equal(r.vis, 2);
  assert.match(r.cab, /\(solo el enlace\)/); assert.match(r.cab, /👁️ La ha abierto 3 veces · última: .* a las \d\d:\d\d/);
  assert.match(r.cab, /Ver cuándo/);
  assert.equal(r.toasts.length, 2); assert.match(r.toasts[0], /Pepe Ayudante ha abierto la orden de Marta Prueba/);
  await app.run(() => { ptOpen = null; render(); });
  assert.match(await app.page.innerText('#m'), /👁️ 3/);
  assert.deepEqual(app.errores, []);
});
