// Ayudantes con su enlace (v78): su página con sus órdenes, el parte que envía (tareas, horas, material, firma) y
// cómo se acepta en la app (diario, almacén, tareas, orden cerrada, parte firmado). Firebase simulado.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { abrirApp } = require('./_app');

let app, docs = {}, commits = [];
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.tel = '600000001';
    S.stock = [{ id: 1, nombre: 'Cable 2,5', unidad: 'm', precioVenta: 1, precioCompra: 0.5, cantidad: 100, ivaC: 21 }, { id: 2, nombre: 'Caja estanca', unidad: 'unidades', precioVenta: 6, precioCompra: 3, cantidad: 10, ivaC: 21 }];
    S.ayud = [{ id: 71, nom: 'Pepe Ayudante', ch: 12, ph: 25, iva: 0, tel: '600000002' }];
    S.obras.push({ id: 901, nombre: 'Marta Prueba', desc: 'Cocina', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, cobros: [], fac: null, estado: 'En Proceso', tareas: [{ id: 1, t: 'Cablear cocina', ok: false }, { id: 2, t: 'Montar cuadro', ok: false }] });
    S.partes = [{ id: 501, obra: 901, f: lhoy(), quien: '', nota: '', estado: 'pendiente', tareas: [{ id: 11, tid: 1, t: 'Cablear cocina', ok: false }, { id: 12, tid: 2, t: 'Montar cuadro', ok: false }], mats: [{ id: 13, mid: 1, nom: 'Cable 2,5', cant: 50, u: 'm', ok: false }], herr: [] }];
    // Firebase simulado: los enlaces se guardan en window.__docs
    window.__docs = {}; let n = 0;
    ptEnlOk = () => true;
    enlPublica = async (tipo, obj, t, vence) => {
      const tok = obj.lnk || ('TOK' + tipo + String(++n).padStart(20, '0'));
      obj.lnk = tok;
      PUB[tok] = { ...(PUB[tok] || { vistas: 0 }), tipo, d: JSON.stringify({ ...t, e: empPub() }), vence: new Date(vence + 'T23:59:59').getTime(), anulado: false };
      __docs[tok] = PUB[tok];
      return tok;
    };
    save(); tab = 'partes'; ptOpen = 501; render();
  });
});
after(async () => { await app.cerrar(); });

test('1. asignas la orden a Pepe y creas su página: ve solo sus órdenes y el almacén sin precios', async () => {
  await app.page.selectOption('#pt-ay', '71');
  assert.equal(await app.run(() => ptF(501).ay), 71);
  assert.match(await app.page.innerText('#pt-cab'), /aún no tiene su página/);
  await app.run(() => ayEnlace(71));
  await app.page.click('.ov [data-a="wa"]');
  await app.page.waitForFunction(() => window.__abierto && window.__abierto.includes('wa.me'));
  const r = await app.run(() => { const a = ayF(71); return { u: decodeURIComponent(__abierto), a: JSON.parse(PUB[a.lnk].d), tipo: PUB[a.lnk].tipo, otTok: ptF(501).lnk, docs: JSON.parse(JSON.stringify(__docs)) }; });
  assert.match(r.u, /Hola Pepe Ayudante, este es tu enlace .*\nfile:.*ver\.html#a=TOKay/);
  assert.equal(r.tipo, 'ay');
  assert.equal(r.a.ords.length, 1); assert.equal(r.a.ords[0].t, r.otTok); assert.equal(r.a.ords[0].obra, 'Marta Prueba · Cocina');
  assert.deepEqual(r.a.st, [[1, 'Cable 2,5', 'm'], [2, 'Caja estanca', '']]);
  assert.doesNotMatch(JSON.stringify(r.a), /precio|0\.5|"ch"|"ph"/);
  docs = r.docs;
});

async function abrirVer(hash) {
  const pg = await app.page.context().newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.route('https://firestore.googleapis.com/**', async route => {
    const rq = route.request(), H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };
    if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...H, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
    if (rq.method() === 'POST') { const b = JSON.parse(rq.postData()); commits.push(b); const w = b.writes[0]; const tok = w.update.name.split('/').pop();
      if (w.update.fields.rep) { docs[tok].rep = w.update.fields.rep.stringValue; docs[tok].fRep = Date.now(); }
      return route.fulfill({ status: 200, headers: H, body: '{}' }); }
    const tok = rq.url().split('?')[0].split('/').pop(), d = docs[tok];
    if (!d) return route.fulfill({ status: 404, headers: H, body: '{}' });
    const F = { tipo: { stringValue: d.tipo }, d: { stringValue: d.d }, anulado: { booleanValue: false }, estado: { stringValue: 'pend' }, vence: { timestampValue: new Date(d.vence).toISOString() } };
    if (d.rep) { F.rep = { stringValue: d.rep }; F.fRep = { timestampValue: new Date(d.fRep).toISOString() }; }
    if (d.repOk) F.repOk = { booleanValue: true };
    route.fulfill({ status: 200, headers: H, body: JSON.stringify({ fields: F }) });
  });
  await pg.goto('file://' + path.resolve(__dirname, '..', 'ver.html') + hash);
  await pg.waitForSelector('.card');
  return { pg, errs };
}

test('2. Pepe abre su página, entra en la orden, rellena el parte con firma del cliente y lo envía', async () => {
  const aTok = Object.keys(docs).find(k => docs[k].tipo === 'ay'), oTok = Object.keys(docs).find(k => docs[k].tipo === 'ot');
  const { pg, errs } = await abrirVer('#a=' + aTok);
  const t = await pg.innerText('#v');
  assert.match(t, /Hola, Pepe Ayudante/); assert.match(t, /Hoy · 1\s+Marta Prueba · Cocina/);
  await Promise.all([pg.waitForEvent('load'), pg.click('a.card')]);
  await pg.waitForSelector('#fp');
  assert.match(await pg.innerText('#v'), /← Mis órdenes/);
  await pg.check('#fp [data-t="0"]');
  await pg.fill('#ph', '6,5');
  await pg.fill('#fp [data-m="0"]', '35'); await pg.dispatchEvent('#fp [data-m="0"]', 'input');
  await pg.fill('#pmn', 'Caja estanca'); await pg.fill('#pmc', '2'); await pg.click('#pma');
  await pg.fill('#pmn', 'Regleta'); await pg.fill('#pmc', '3'); await pg.click('#pma');
  await pg.fill('#pn', 'Falta montar el cuadro, no llegó el material');
  await pg.check('#pfk');
  await pg.fill('#fn2', 'Marta Prueba');
  const bx = await pg.locator('#fc2').boundingBox();
  await pg.mouse.move(bx.x + 40, bx.y + 60); await pg.mouse.down(); await pg.mouse.move(bx.x + 160, bx.y + 90, { steps: 8 }); await pg.mouse.up();
  await pg.click('#pen');
  await pg.waitForSelector('text=Parte enviado');
  const c = commits.at(-1).writes[0];
  assert.deepEqual(c.updateMask.fieldPaths, ['rep']); assert.equal(c.updateTransforms[0].fieldPath, 'fRep');
  const rep = JSON.parse(c.update.fields.rep.stringValue);
  assert.equal(rep.h, 6.5); assert.deepEqual(rep.tar, [1, 0]);
  assert.deepEqual(rep.mats, [['1', 'Cable 2,5', 35, 'm'], ['2', 'Caja estanca', 2, ''], [null, 'Regleta', 3, '']]);
  assert.equal(rep.fir.n, 'Marta Prueba'); assert.ok(rep.fir.s.length >= 1);
  assert.match(await pg.innerText('#v'), /Tu parte\s+⏱️ 6,5 h · 📦 3 material\(es\) · ✍️ firmado por Marta Prueba/);
  assert.deepEqual(errs, []); await pg.close();
});

test('3. en la app llega el aviso y el parte para revisar; al aceptarlo va todo a su sitio', async () => {
  const oTok = Object.keys(docs).find(k => docs[k].tipo === 'ot');
  const r0 = await app.run(async d => {
    const tok = ptF(501).lnk; PUB[tok] = { ...PUB[tok], rep: d.rep, fRep: d.fRep };
    ptVisSync(); render();
    return { toasts: __toasts.filter(t => t.startsWith('📋')), card: document.getElementById('pt-rep').innerText, stock: [stk(1).cantidad, stk(2).cantidad] };
  }, docs[oTok]);
  assert.match(r0.toasts[0], /Pepe Ayudante ha enviado el parte de Marta Prueba/);
  assert.match(r0.card, /Parte de Pepe Ayudante/); assert.match(r0.card, /✅ Cablear cocina/); assert.match(r0.card, /⬜ Montar cuadro/);
  assert.match(r0.card, /Regleta\s+⚠️ no está en el almacén/); assert.match(r0.card, /Firmado por el cliente: Marta Prueba/);
  await app.run(() => { ptOpen = null; render(); });
  assert.match(await app.page.innerText('#m'), /📋 parte nuevo/);
  await app.run(() => { ptOpen = 501; render(); });
  await app.page.fill('#pt-rep [data-rm="0"]', '30'); // corriges: fueron 30 m
  await app.page.click('#pt-rep button:has-text("Aceptar parte")');
  const r = await app.run(() => {
    const p = ptF(501), o = obra(901), H = S.horas.filter(h => h.obra == 901), pc = S.pcl.at(-1);
    return { est: p.estado, cierre: p.cierre, H: H.map(h => [h.h, h.ay, h.ch]), stock: [stk(1).cantidad, stk(2).cantidad], libres: S.mats.filter(m => m.obra == 901 && !m.mid).map(m => [m.nom, m.cant]),
      tar: o.tareas.map(t => !!t.ok), pc: pc && { est: pc.estado, n: pc.firma.n, s: pc.firma.s.length > 0, fin: pc.fin, pend: pc.pend, obs: pc.obs }, repOk: PUB[p.lnk].repOk, rep: !!document.getElementById('pt-rep') };
  });
  assert.equal(r.est, 'hecho'); assert.equal(r.cierre.h, 6.5); assert.equal(r.cierre.ay, 71);
  assert.deepEqual(r.H, [[6.5, 71, 12]], 'horas de Pepe, con lo que le pagas');
  assert.deepEqual(r.stock, [70, 8], 'almacén descontado');
  assert.deepEqual(r.libres, [['Regleta', 3]]);
  assert.deepEqual(r.tar, [true, false]);
  assert.deepEqual(r.pc, { est: 'conforme', n: 'Marta Prueba', s: true, fin: 'pend', pend: 'Montar cuadro', obs: 'Falta montar el cuadro, no llegó el material' });
  assert.equal(r.repOk, true); assert.equal(r.rep, false);
  assert.deepEqual(app.errores, []);
});

test('4. con el parte aceptado, Pepe ya no puede cambiarlo y la orden sale como aceptada', async () => {
  const aTok = Object.keys(docs).find(k => docs[k].tipo === 'ay'), oTok = Object.keys(docs).find(k => docs[k].tipo === 'ot');
  docs[oTok].repOk = true;
  const { pg, errs } = await abrirVer('#t=' + oTok + '&a=' + aTok);
  const t = await pg.innerText('#v');
  assert.match(t, /Tu parte está aceptado/); assert.equal(await pg.locator('#fp').count(), 0);
  await Promise.all([pg.waitForEvent('load'), pg.click('text=← Mis órdenes')]);
  await pg.waitForSelector('.card');
  assert.match(await pg.innerText('#v'), /✅ Aceptadas · 1/);
  assert.deepEqual(errs, []); await pg.close();
});
