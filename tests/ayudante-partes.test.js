// Partes para el cliente que el ayudante hace desde su página, sin orden (v84): datos del cliente, trabajo realizado y
// firma; te llegan a «Ayudantes» y al guardarlos quedan en tus partes para el cliente. Firebase simulado.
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
      if (w.update.fields.pcs) { docs[tok].pcs = w.update.fields.pcs.stringValue; docs[tok].mask = w.updateMask.fieldPaths; docs[tok].tr = w.updateTransforms.map(x => x.fieldPath); }
      return route.fulfill({ status: 200, headers: H, body: '{}' });
    }
    const tok = rq.url().split('?')[0].split('/').pop(), d = docs[tok];
    if (!d) return route.fulfill({ status: 404, headers: H, body: '{}' });
    const F = { tipo: { stringValue: d.tipo }, d: { stringValue: d.d }, anulado: { booleanValue: false }, estado: { stringValue: 'pend' }, vence: { timestampValue: new Date(d.vence).toISOString() } };
    if (d.pcs) F.pcs = { stringValue: d.pcs };
    if (d.pcOk) F.pcOk = { stringValue: d.pcOk };
    route.fulfill({ status: 200, headers: H, body: JSON.stringify({ fields: F }) });
  });
  await pg.goto('file:///home/user/controlobras/ver.html' + hash);
  await pg.waitForSelector('.card');
  return { pg, errs };
}

test('1. Pepe hace un parte para el cliente desde su página: elige la obra, pone el trabajo, el cliente firma y lo envía', async () => {
  const { pg, errs } = await abrirVer('#a=' + aTok);
  await pg.click('#npc');
  await pg.selectOption('#sob', '0');
  assert.equal(await pg.inputValue('#scl'), 'Marta Prueba'); assert.equal(await pg.inputValue('#sdi'), 'C/ Inventada 7');
  await pg.click('#sen');
  assert.match(await pg.innerText('#ser'), /Pon el trabajo realizado/);
  await pg.fill('#shh', '2.5');
  await pg.selectOption('#sti', 'Avería');
  await pg.fill('#str', 'Cambio de diferencial del cuadro general');
  await pg.click('#sfr');
  const t = await pg.innerText('body');
  assert.match(t, /PARTE DE TRABAJO/); assert.match(t, /Horas: 2,5 h/); assert.match(t, /Cambio de diferencial/); assert.doesNotMatch(t, /Material/);
  const bx = await pg.locator('#fc3').boundingBox();
  await pg.mouse.move(bx.x + 40, bx.y + 60); await pg.mouse.down(); await pg.mouse.move(bx.x + 160, bx.y + 90, { steps: 8 }); await pg.mouse.up();
  await pg.click('#fok3');
  assert.match(await pg.innerText('#ov-pc'), /Firmado por Marta Prueba/);
  await pg.click('#sen');
  await pg.waitForSelector('#ov-pc', { state: 'detached' });
  await pg.waitForFunction(() => /Mis partes para el cliente · 1/.test(document.body.innerText));
  const d = docs[aTok], L = JSON.parse(d.pcs);
  assert.deepEqual(d.mask, ['pcs']); assert.deepEqual(d.tr, ['fPcs']);
  assert.equal(L.length, 1); assert.equal(L[0].oid, 901); assert.equal(L[0].h, 2.5); assert.equal(L[0].tipo, 'Avería'); assert.equal(L[0].fir.n, 'Marta Prueba'); assert.ok(L[0].fir.s[0].length > 2);
  assert.match(await pg.innerText('#v'), /📤 Enviado/);
  assert.deepEqual(errs, []);
  await pg.close();
});

test('2. te llega a «Ayudantes»; al guardarlo queda en tus partes, firmado, y él lo ve como recibido', async () => {
  await app.run(p => { PUB[p.tok] = p.d; ptEnlOk = () => true; window.FB = { updateDoc: async (ref, x) => { __upd.push(x); }, doc: (db, c, id) => ({ id }) }; tab = 'equipo'; render(); }, { tok: aTok, d: docs[aTok] });
  const t = await app.page.innerText('#m');
  assert.match(t, /Partes para el cliente que ha hecho · 1/); assert.match(t, /Marta Prueba/);
  await app.page.click('button:has-text("👀 Ver")');
  assert.match(await app.page.innerText('.ov'), /Cambio de diferencial[\s\S]*Firmado por Marta Prueba/);
  await app.page.click('.ov [data-a="ok"]');
  const r = await app.run(() => { const p = S.pcl.at(-1); return { p: { obra: p.obra, cli: p.cliente, dir: p.dirT, h: p.h, tipo: p.tipo, estado: p.estado, firma: !!p.firma, ay: p.firma.ay, mats: p.mats }, upd: __upd.at(-1), txt: document.getElementById('m').innerText }; });
  assert.deepEqual(r.p, { obra: 901, cli: 'Marta Prueba', dir: 'C/ Inventada 7', h: 2.5, tipo: 'Avería', estado: 'conforme', firma: true, ay: 'Pepe Ayudante', mats: '' });
  assert.equal(JSON.parse(r.upd.pcOk).length, 1);
  assert.doesNotMatch(r.txt, /Partes para el cliente que ha hecho/, 'ya no sale por guardar');
  docs[aTok].pcOk = r.upd.pcOk;
  const { pg } = await abrirVer('#a=' + aTok);
  assert.match(await pg.innerText('#v'), /✅ Recibido/);
  await pg.close();
  assert.deepEqual(app.errores, []);
});
