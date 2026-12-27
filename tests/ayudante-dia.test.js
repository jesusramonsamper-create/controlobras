// Jornada del ayudante (v88-v89): en su página apunta las horas del día, la obra y el material; son las horas que le
// cuentan y, si son más que las de sus partes, te avisa y tú decides dónde van esas horas y el material. Firebase simulado.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app, docs = {}, aTok;
before(async () => {
  app = await abrirApp(); await app.reset();
  aTok = await app.run(async () => {
    S.stock = [{ id: 1, nombre: 'Cable 2,5', unidad: 'm', precioVenta: 1, precioCompra: 0.5, cantidad: 100, ivaC: 21 }];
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



test('1. Pepe apunta su día: horas, la obra y el material que ha gastado', async () => {
  const hoy = await app.run(() => lhoy());
  docs[aTok].pcs = JSON.stringify([{ id: 'abc123', oid: 901, cli: 'Marta Prueba', dir: '', f: hoy, h: 6, tipo: 'Avería', trab: 'Cuadro', fin: 'ok', fir: null, ts: 1 }]);
  const { pg, errs } = await abrirVer('#a=' + aTok);
  await pg.click('#ndia');
  await pg.click('#dok');
  assert.match(await pg.innerText('#der'), /Pon las horas trabajadas/);
  await pg.fill('#dhh', '9');
  const t = await pg.innerText('#dre');
  assert.match(t, /Horas del día\s+9 h/); assert.match(t, /Horas en tus partes de ese día\s+6 h/); assert.match(t, /3 h sin parte/);
  await pg.selectOption('#dsi', 'o0');
  await pg.fill('#dmq', 'cab 2,5');
  await pg.click('#dmr [data-r="0"]');
  await pg.fill('[data-mq="0"]', '10');
  await pg.fill('#dmq', 'regleta');
  await pg.click('#dmr [data-r="libre"]');
  await pg.fill('[data-mq="1"]', '4');
  await pg.fill('#dno', 'Fui a la nave a por material');
  await pg.click('#dok');
  await pg.waitForSelector('#ov-dia', { state: 'detached' });
  await pg.waitForFunction(() => /Mis días/.test(document.body.innerText));
  const D = JSON.parse(docs[aTok].dias)[hoy];
  assert.deepEqual(docs[aTok].mask, ['dias']); assert.deepEqual(docs[aTok].tr, ['fDias']);
  assert.deepEqual([D.h, D.oid, D.obra], [9, 901, 'Marta Prueba · Cocina']);
  assert.deepEqual(D.mats, [[1, 'Cable 2,5', 10, 'm'], [null, 'regleta', 4, '']]);
  assert.match(await pg.innerText('#v'), /Marta Prueba · Cocina · 📦 2 materiales[\s\S]*En partes: 6 h/);
  // al volver a abrirlo salen sus datos
  await pg.click('[data-dia]');
  assert.equal(await pg.inputValue('#dhh'), '9'); assert.equal(await pg.inputValue('#dsi'), 'o0'); assert.equal(await pg.inputValue('[data-mq="0"]'), '10');
  assert.deepEqual(errs, []);
  await pg.close();
});

test('2. te avisa; corriges las horas, decides dónde van las que no tienen parte y metes el material en la obra', async () => {
  const r = await app.run(p => {
    const a = ayF(71);
    a.ch = 12;
    PUB[p.tok] = p.d;
    S.horas.push({ id: uid(), obra: 901, ay: 71, h: 6, ph: 25, ch: 12, f: lhoy() }); // su parte de hoy, ya en la obra
    PUB[p.tok].pcs = '[]';
    window.__toasts = [];
    ptVisSync();
    tab = 'equipo'; render();
    return { toast: __toasts.join(' | '), dia: ayDia(71, lhoy()), dev: ayDev(71), txt: document.getElementById('m').innerText };
  }, { tok: aTok, d: docs[aTok] });
  assert.match(r.toast, /Pepe Ayudante: el .* jornada de 9 h y 6 h en partes → 3 h sin parte/);
  assert.equal(r.dia.perd, 3); assert.equal(r.dev, 108, '9 h de jornada × 12 €/h');
  assert.match(r.txt, /⏱️ 1 día por revisar/);
  assert.match(r.txt, /🔸 3 h sin parte[\s\S]*material por meter/);
  await app.page.click('#m .ln:has-text("sin parte")');
  const ov = app.page.locator('#ov-jd');
  assert.match(await ov.innerText(), /Jornada\s+9 h\s+En obras \/ partes\s+6 h\s+Sin parte\s+3 h/);
  assert.match(await ov.innerText(), /Fui a la nave a por material/);
  // corriges la jornada: 10 h
  await app.page.fill('#jd-h', '10'); await app.page.click('#ov-jd [data-a="h"]');
  await app.page.waitForFunction(() => /Sin parte\s+4 h/.test(document.getElementById('ov-jd').innerText));
  assert.equal(await app.page.inputValue('#jd-o'), '901', 'propone la obra donde estuvo');
  // 3 h a la obra; la que queda, tiempo perdido
  await app.page.fill('#jd-hh', '3'); await app.page.click('#ov-jd [data-a="asig"]');
  await app.page.waitForFunction(() => /Sin parte\s+1 h/.test(document.getElementById('ov-jd').innerText));
  await app.page.click('#ov-jd [data-a="res"]');
  await app.page.waitForFunction(() => /Las dejaste como tiempo perdido/.test(document.getElementById('ov-jd').innerText));
  // material
  await app.page.click('#ov-jd [data-a="mat"]');
  await app.page.waitForFunction(() => /Metido en Marta Prueba · Cocina/.test(document.getElementById('ov-jd').innerText));
  const q = await app.run(() => ({ h: diaH(901, lhoy(), 71), stock: stk(1).cantidad, cable: diaQ(901, lhoy(), 1), libre: S.mats.find(m => m.obra === 901 && /regleta/.test(m.nom)).cant, dev: ayDev(71), dia: ayDia(71, lhoy()), pend: ayPerdNuevos(71).length }));
  assert.equal(q.h, 9, '6 h del parte + 3 h que has puesto');
  assert.equal(q.stock, 90); assert.equal(q.cable, 10); assert.equal(q.libre, 4);
  assert.equal(q.dev, 120, 'le cuentan las 10 h corregidas');
  assert.equal(q.dia.perd, 1); assert.equal(q.pend, 0, 'ya no queda nada por decidir');
  await app.page.click('#ov-jd [data-a="x"]');
  assert.doesNotMatch(await app.page.innerText('#m'), /por revisar/);
  assert.match(await app.page.innerText('#m'), /1 h perdidas/);
  await app.page.click('button:has-text("🕐 Ver sus días")');
  assert.match(await app.page.innerText('#ov-jor'), /Jornada\s+10 h\s+En obras \/ partes\s+9 h\s+Sin parte\s+1 h/);
  await app.run(() => document.getElementById('ov-jor').remove());
  await app.run(() => fAyCuenta(71));
  assert.match(await app.page.innerText('#ov-ayc'), /10 h ·\s*120,00 €/);
  assert.deepEqual(app.errores, []);
});
