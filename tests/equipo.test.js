// Ayudantes con su enlace (v78-v79): su página con sus órdenes, lo que se lleva (casillas), el buscador de material,
// el parte que envía (tareas, horas, material, parte para el cliente con firma) y cómo se acepta en la app
// (diario, almacén, tareas, herramientas en la obra, parte para cliente) y la pantalla «Ayudantes». Firebase simulado.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { abrirApp } = require('./_app');

let app, docs = {}, commits = [];
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.tel = '600000001';
    S.stock = [{ id: 1, nombre: 'Cable 2,5', unidad: 'm', precioVenta: 1, precioCompra: 0.5, cantidad: 100, ivaC: 21 }, { id: 2, nombre: 'Caja estanca', unidad: 'unidades', precioVenta: 6, precioCompra: 3, cantidad: 10, ivaC: 21 }, { id: 3, nombre: 'Tubo corrugado 20', unidad: 'm', precioVenta: 0.4, precioCompra: 0.2, cantidad: 50, ivaC: 21 }];
    S.herr = [{ id: 31, nom: 'Taladro', pr: 100, iva: 21, f: lhoy(), ub: 'Furgoneta', ob: '' }];
    S.ayud = [{ id: 71, nom: 'Pepe Ayudante', ch: 12, ph: 25, iva: 0, tel: '600000002' }];
    S.obras.push({ id: 901, nombre: 'Marta Prueba', desc: 'Cocina', tel: '600000009', dir: 'C/ Inventada 7', iva: 21, cobros: [], fac: null, estado: 'En Proceso', tareas: [{ id: 1, t: 'Cablear cocina', ok: false }, { id: 2, t: 'Montar cuadro', ok: false }] });
    S.partes = [{ id: 501, obra: 901, f: lhoy(), quien: '', nota: '', estado: 'pendiente', tareas: [{ id: 11, tid: 1, t: 'Cablear cocina', ok: false }, { id: 12, tid: 2, t: 'Montar cuadro', ok: false }], mats: [{ id: 13, mid: 1, nom: 'Cable 2,5', cant: 50, u: 'm', ok: false }], herr: [{ id: 14, hid: 31, nom: 'Taladro', ok: false }] }];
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
  assert.deepEqual(r.a.st, [[1, 'Cable 2,5', 'm'], [2, 'Caja estanca', ''], [3, 'Tubo corrugado 20', 'm']]);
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
const repDe = c => JSON.parse(c.writes[0].update.fields.rep.stringValue);

test('2. Pepe marca lo que se lleva, busca material, hace el parte para el cliente con su firma y lo envía', async () => {
  const aTok = Object.keys(docs).find(k => docs[k].tipo === 'ay');
  const { pg, errs } = await abrirVer('#a=' + aTok);
  const t = await pg.innerText('#v');
  assert.match(t, /Hola, Pepe Ayudante/); assert.match(t, /Hoy · 1\s+Marta Prueba · Cocina/);
  await Promise.all([pg.waitForEvent('load'), pg.click('a.card')]);
  await pg.waitForSelector('#fp');
  // casillas de lo que se lleva: se guardan solas (sin enviar el parte)
  await pg.check('[data-c="h"][data-i="0"]'); await pg.check('[data-c="m"][data-i="0"]');
  await pg.waitForFunction(() => document.getElementById('cn-h').textContent.includes('1/1'));
  await new Promise(r => setTimeout(r, 1200));
  const c0 = repDe(commits.at(-1));
  assert.deepEqual(c0, { v: 2, env: 0, carga: { h: ['Taladro'], m: ['Cable 2,5'] } });
  // el parte
  await pg.check('#fp [data-t="0"]');
  await pg.fill('#ph', '6,5');
  await pg.fill('#fp [data-m="0"]', '35'); await pg.dispatchEvent('#fp [data-m="0"]', 'input');
  // buscador: sin tildes, trozos de palabra y en cualquier orden
  await pg.fill('#pmq', 'estan CAJ');
  assert.match(await pg.innerText('#pmr'), /Caja estanca/);
  await pg.click('#pmr [data-r="0"]');
  assert.equal(await pg.evaluate(() => document.activeElement.dataset.m), '1', 'queda lista para poner la cantidad');
  await pg.fill('#fp [data-m="1"]', '2'); await pg.dispatchEvent('#fp [data-m="1"]', 'input');
  await pg.fill('#pmq', 'tubo');
  assert.match(await pg.innerText('#pmr'), /Tubo corrugado 20 \(m\)/);
  await pg.fill('#pmq', 'Regleta');
  assert.match(await pg.innerText('#pmr'), /No está en el almacén[\s\S]*Añadir «Regleta» escrito a mano/);
  await pg.click('#pmr [data-r="libre"]');
  await pg.fill('#fp [data-m="2"]', '3'); await pg.dispatchEvent('#fp [data-m="2"]', 'input');
  await pg.fill('#pn', 'Falta montar el cuadro, no llegó el material');
  // parte para el cliente
  await pg.check('#pck');
  assert.equal(await pg.inputValue('#cc'), 'Marta Prueba');
  assert.equal(await pg.inputValue('#ct'), 'Cablear cocina');
  assert.equal(await pg.inputValue('#ce'), 'pend'); assert.equal(await pg.inputValue('#cp'), 'Montar cuadro');
  await pg.fill('#co', 'Cuadro el lunes');
  await pg.click('#cvf');
  const ov = await pg.innerText('body');
  assert.match(ov, /PARTE DE TRABAJO[\s\S]*Cliente: Marta Prueba[\s\S]*Horas: 6,5 h[\s\S]*Cablear cocina[\s\S]*Queda pendiente: Montar cuadro[\s\S]*Cuadro el lunes/);
  const vistaCli = await pg.evaluate(() => [...document.body.children].at(-1).innerText);
  assert.doesNotMatch(vistaCli, /Material|Caja estanca|Regleta|Cable 2,5/, 'el cliente no ve el material');
  await pg.click('#fok'); assert.match(await pg.innerText('#fer'), /Falta la firma/);
  const bx = await pg.locator('#fc2').boundingBox();
  await pg.mouse.move(bx.x + 40, bx.y + 60); await pg.mouse.down(); await pg.mouse.move(bx.x + 160, bx.y + 90, { steps: 8 }); await pg.mouse.up();
  await pg.click('#fok');
  assert.match(await pg.innerText('#pcw'), /Firmado por Marta Prueba/);
  await pg.click('#pen');
  await pg.waitForSelector('text=Parte enviado');
  const c = commits.at(-1).writes[0];
  assert.deepEqual(c.updateMask.fieldPaths, ['rep']); assert.equal(c.updateTransforms[0].fieldPath, 'fRep');
  const rep = repDe(commits.at(-1));
  assert.equal(rep.env, 1); assert.equal(rep.h, 6.5); assert.deepEqual(rep.tar, [1, 0]);
  assert.deepEqual(rep.mats, [['1', 'Cable 2,5', 35, 'm'], ['2', 'Caja estanca', 2, ''], [null, 'Regleta', 3, '']]);
  assert.deepEqual(rep.carga, { h: ['Taladro'], m: ['Cable 2,5'] });
  assert.deepEqual(rep.pc, { cli: 'Marta Prueba', trab: 'Cablear cocina', fin: 'pend', pend: 'Montar cuadro', obs: 'Cuadro el lunes' });
  assert.equal(rep.fir.n, 'Marta Prueba'); assert.ok(rep.fir.s.length >= 1);
  assert.match(await pg.innerText('#v'), /Tu parte\s+⏱️ 6,5 h · 📦 3 material\(es\) · 📄 parte para el cliente · ✍️ firmado por Marta Prueba/);
  assert.deepEqual(errs, []); await pg.close();
});

test('3. en la app: lo cargado, el taladro en la obra, el aviso, la pantalla Ayudantes y aceptar el parte', async () => {
  const oTok = Object.keys(docs).find(k => docs[k].tipo === 'ot');
  const r0 = await app.run(async d => {
    const tok = ptF(501).lnk; PUB[tok] = { ...PUB[tok], rep: d.rep, fRep: d.fRep };
    ptVisSync(); render();
    const p = ptF(501), hh = S.herr[0];
    return { toasts: __toasts.filter(t => t.startsWith('📋')), card: document.getElementById('pt-rep').innerText, ok: [p.herr[0].ok, p.mats[0].ok], ub: [hh.ub, hh.ob, hh.lleva.q], ubT: ubT(hh) };
  }, docs[oTok]);
  assert.match(r0.toasts[0], /Pepe Ayudante ha enviado el parte de Marta Prueba/);
  assert.deepEqual(r0.ok, [true, true]);
  assert.deepEqual(r0.ub, ['Obra', 901, 'Pepe Ayudante']);
  assert.match(r0.ubT, /En obra: Marta Prueba · Cocina · 🚚 se la llevó Pepe Ayudante el/);
  assert.match(r0.card, /Parte para el cliente: Marta Prueba/); assert.match(r0.card, /Queda pendiente: Montar cuadro/);
  assert.match(r0.card, /Ha devuelto las herramientas \(Taladro\)/);
  // pantalla Ayudantes
  await app.run(() => { tab = 'equipo'; ptOpen = null; render(); });
  let eq = await app.page.innerText('#m');
  assert.match(eq, /1 parte por revisar/); assert.match(eq, /Partes por revisar · 1[\s\S]*Marta Prueba · Cocina[\s\S]*Revisar/);
  assert.match(eq, /Herramientas que se ha llevado · 1\s+Taladro/);
  await app.page.click('button.ln:has-text("Marta Prueba")');
  assert.equal(await app.run(() => tab + ptOpen), 'partes501');
  await app.page.fill('#pt-rep [data-rm="0"]', '30');
  await app.page.click('#pt-rep button:has-text("Aceptar parte")');
  const r = await app.run(() => {
    const p = ptF(501), o = obra(901), H = S.horas.filter(h => h.obra == 901), pc = S.pcl.at(-1);
    return { est: p.estado, H: H.map(h => [h.h, h.ay, h.ch]), stock: [stk(1).cantidad, stk(2).cantidad], libres: S.mats.filter(m => m.obra == 901 && !m.mid).map(m => [m.nom, m.cant]),
      tar: o.tareas.map(t => !!t.ok), pcMats: pc && pc.mats, pc: pc && { cli: pc.cliente, est: pc.estado, n: pc.firma.n, trab: pc.trab, fin: pc.fin, pend: pc.pend, obs: pc.obs }, repOk: PUB[p.lnk].repOk, herr: S.herr[0].ub };
  });
  assert.equal(r.est, 'hecho');
  assert.deepEqual(r.H, [[6.5, 71, 12]]);
  assert.deepEqual(r.stock, [70, 8]);
  assert.deepEqual(r.libres, [['Regleta', 3]]);
  assert.deepEqual(r.tar, [true, false]);
  assert.deepEqual(r.pc, { cli: 'Marta Prueba', est: 'conforme', n: 'Marta Prueba', trab: 'Cablear cocina', fin: 'pend', pend: 'Montar cuadro', obs: 'Cuadro el lunes' });
  assert.equal(r.pcMats, '', 'el parte para el cliente no lleva material');
  assert.equal(r.repOk, true); assert.equal(r.herr, 'Obra', 'no marcaste que la devolvió: sigue en la obra');
  await app.run(() => { tab = 'equipo'; render(); });
  eq = await app.page.innerText('#m');
  assert.match(eq, /Esta semana\s+6,5 h/); assert.doesNotMatch(eq, /por revisar/);
  assert.deepEqual(app.errores, []);
});

test('4. tú marcas una herramienta en una orden: pasa a la obra; al desmarcarla vuelve', async () => {
  const r = await app.run(() => {
    S.herr[0].ub = 'Taller'; S.herr[0].ob = ''; delete S.herr[0].lleva;
    S.partes.push({ id: 502, obra: 901, f: lhoy(), quien: '', nota: '', estado: 'pendiente', tareas: [], mats: [], herr: [{ id: 15, hid: 31, nom: 'Taladro', ok: false }] });
    ptTog(502, 'h', 15); const a = [S.herr[0].ub, S.herr[0].ob, ubT(S.herr[0])];
    ptTog(502, 'h', 15); return { a, b: [S.herr[0].ub, S.herr[0].lleva] };
  });
  assert.deepEqual(r.a.slice(0, 2), ['Obra', 901]); assert.match(r.a[2], /te la llevaste el/);
  assert.deepEqual(r.b, ['Taller', undefined]);
});

test('5. con el parte aceptado, Pepe ya no puede cambiarlo ni marcar casillas', async () => {
  const aTok = Object.keys(docs).find(k => docs[k].tipo === 'ay'), oTok = Object.keys(docs).find(k => docs[k].tipo === 'ot');
  docs[oTok].repOk = true;
  const { pg, errs } = await abrirVer('#t=' + oTok + '&a=' + aTok);
  const t = await pg.innerText('#v');
  assert.match(t, /Tu parte está aceptado/); assert.equal(await pg.locator('#fp').count(), 0);
  assert.equal(await pg.locator('[data-c]').count(), 0);
  await Promise.all([pg.waitForEvent('load'), pg.click('text=← Mis órdenes')]);
  await pg.waitForSelector('.card');
  assert.match(await pg.innerText('#v'), /✅ Aceptadas · 1/);
  assert.deepEqual(errs, []); await pg.close();
});
