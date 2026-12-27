// Jornada del ayudante (v88): en su página apunta entrada, salida y descanso; son las horas que le cuentan (cuenta,
// semana, mes) y, si son más que las de sus partes de ese día, te avisa del tiempo sin parte. Firebase simulado.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app, docs = {}, aTok;
before(async () => {
  app = await abrirApp(); await app.reset();
  aTok = await app.run(async () => {
    S.ayud = [{ id: 71, nom: 'Pepe Ayudante', ch: 12, ph: 25, iva: 0, tel: '600000002' }];
    S.obras.push({ id: 901, nombre: 'Marta Prueba', desc: 'Cocina', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, cobros: [], fac: null, estado: 'En Proceso', tareas: [] });
    S.partes = [{ id: 501, obra: 901, f: lhoy(), ay: 71, quien: 'Pepe Ayudante', nota: '', estado: 'pendiente', tareas: [], mats: [], herr: [] }];
    let n = 0; ptEnlOk = () => true;
    enlPublica = async (tipo, obj, t, vence) => {
      const tok = obj.lnk || ('TOK' + tipo + String(++n).padStart(20, '0'));
      obj.lnk = tok;
      PUB[tok] = { ...(PUB[tok] || { vistas: 0 }), tipo, d: JSON.stringify({ ...t, e: empPub() }), vence: new Date(vence + 'T23:59:59').getTime(), anulado: false };
      return tok;
    };
    window.__upd = [];
    window.FB = { updateDoc: async (ref, x) => { __upd.push(x); }, doc: (db, c, id) => ({ id }) };
    const tok = await ayPublica(ayF(71));
    save(); return tok;
  });
  docs = await app.run(() => JSON.parse(JSON.stringify(PUB)));
});
after(async () => { await app.cerrar(); });

async function abrirVer(hash) {
  const pg = await app.page.context().newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.route('https://firestore.googleapis.com/**', async route => {
    const rq = route.request(), H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };
    if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...H, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
    if (rq.method() === 'POST') {
      const w = JSON.parse(rq.postData()).writes[0], tok = w.update.name.split('/').pop();
      if (w.update.fields.dias) { docs[tok].dias = w.update.fields.dias.stringValue; docs[tok].mask = w.updateMask.fieldPaths; docs[tok].tr = w.updateTransforms.map(x => x.fieldPath); }
      if (w.update.fields.pcs) { docs[tok].pcs = w.update.fields.pcs.stringValue; docs[tok].mask = w.updateMask.fieldPaths; docs[tok].tr = w.updateTransforms.map(x => x.fieldPath); }
      return route.fulfill({ status: 200, headers: H, body: '{}' });
    }
    const tok = rq.url().split('?')[0].split('/').pop(), d = docs[tok];
    if (!d) return route.fulfill({ status: 404, headers: H, body: '{}' });
    const F = { tipo: { stringValue: d.tipo }, d: { stringValue: d.d }, anulado: { booleanValue: false }, estado: { stringValue: 'pend' }, vence: { timestampValue: new Date(d.vence).toISOString() } };
    if (d.pcs) F.pcs = { stringValue: d.pcs };
    if (d.dias) F.dias = { stringValue: d.dias };
    if (d.pcOk) F.pcOk = { stringValue: d.pcOk };
    route.fulfill({ status: 200, headers: H, body: JSON.stringify({ fields: F }) });
  });
  await pg.goto('file:///home/user/controlobras/ver.html' + hash);
  await pg.waitForSelector('.card');
  return { pg, errs };
}


test('1. Pepe apunta su día: entrada, salida y descanso; ve las horas y lo que lleva en partes', async () => {
  // ya tiene un parte suelto de hoy con 6 h
  const hoy = await app.run(() => lhoy());
  docs[aTok].pcs = JSON.stringify([{ id: 'abc123', oid: 901, cli: 'Marta Prueba', dir: '', f: hoy, h: 6, tipo: 'Avería', trab: 'Cuadro', fin: 'ok', fir: null, ts: 1 }]);
  const { pg, errs } = await abrirVer('#a=' + aTok);
  await pg.click('#ndia');
  await pg.fill('#dhe', '07:30'); await pg.fill('#dhs', '17:00'); await pg.selectOption('#dde', '60');
  const t = await pg.innerText('#dre');
  assert.match(t, /Horas del día\s+8,5 h/); assert.match(t, /Horas en tus partes de ese día\s+6 h/); assert.match(t, /2,5 h sin parte/);
  await pg.fill('#dlu', 'Nave y obra de Marta');
  await pg.click('#dok');
  await pg.waitForSelector('#ov-dia', { state: 'detached' });
  await pg.waitForFunction(() => /Mis días/.test(document.body.innerText));
  const D = JSON.parse(docs[aTok].dias);
  assert.deepEqual(docs[aTok].mask, ['dias']); assert.deepEqual(docs[aTok].tr, ['fDias']);
  assert.equal(D[hoy].h, 8.5); assert.equal(D[hoy].he, '07:30'); assert.equal(D[hoy].des, 60);
  assert.match(await pg.innerText('#v'), /07:30–17:00 · descanso 60 min · Nave y obra de Marta[\s\S]*En partes: 6 h/);
  // al volver a abrir el día salen sus datos para corregirlos
  await pg.click('[data-dia]');
  assert.equal(await pg.inputValue('#dhs'), '17:00');
  assert.deepEqual(errs, []);
  await pg.close();
});

test('2. te avisa del tiempo sin parte; su jornada es lo que le cuenta para pagarle', async () => {
  const r = await app.run(p => {
    const a = ayF(71);
    a.ch = 12;
    PUB[p.tok] = p.d;
    S.horas.push({ id: uid(), obra: 901, ay: 71, h: 6, ph: 25, ch: 12, f: lhoy() }); // su parte de hoy, ya en la obra
    PUB[p.tok].pcs = '[]';
    window.__toasts = [];
    ptVisSync();
    tab = 'equipo'; render();
    return { toast: __toasts.join(' | '), jor: a.jor[lhoy()].h, dia: ayDia(71, lhoy()), dev: ayDev(71), sem: ayHoras(71).sem, txt: document.getElementById('m').innerText, menu: HOME ? 1 : 0 };
  }, { tok: aTok, d: docs[aTok] });
  assert.match(r.toast, /Pepe Ayudante: el .* jornada de 8,5 h y 6 h en partes → 2,5 h sin parte/);
  assert.equal(r.jor, 8.5); assert.equal(r.dia.perd, 2.5);
  assert.equal(r.dev, 102, '8,5 h de jornada × 12 €/h (no las 6 h del parte)');
  assert.equal(r.sem, 8.5);
  assert.match(r.txt, /⏱️ 1 día con tiempo sin parte/);
  assert.match(r.txt, /Tiempo sin parte: esta semana 2,5 h · este mes 2,5 h/);
  assert.match(r.txt, /🔸 2,5 h sin parte/);
  // la obra sigue con las 6 h del parte
  assert.equal(await app.run(() => diaH(901, lhoy(), 71)), 6);
  await app.page.click('button:has-text("🕐 Ver sus días")');
  assert.match(await app.page.innerText('#ov-jor'), /Jornada\s+8,5 h\s+En partes\s+6 h\s+Sin parte\s+2,5 h/);
  await app.run(() => document.getElementById('ov-jor').remove());
  await app.page.click('button:has-text("✔️ Visto")');
  assert.doesNotMatch(await app.page.innerText('#m'), /día con tiempo sin parte/);
  // la cuenta usa la jornada
  await app.run(() => fAyCuenta(71));
  assert.match(await app.page.innerText('#ov-ayc'), /8,5 h ·\s*102,00 €/);
  assert.deepEqual(app.errores, []);
});
