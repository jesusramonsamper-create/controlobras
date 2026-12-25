// Enlaces públicos (presupuesto para aceptar y parte para firmar) contra los emuladores de Firebase.
// A y B = dispositivos del dueño (misma cuenta); C = el cliente, en otro navegador y sin cuenta.
// Necesita los emuladores arrancados (ver sync.test.js). Si no están en marcha, estas pruebas se saltan.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..'), P = 'demo-controlobras';
const CONFIG = `const FB_CONFIG={apiKey:'demo-key',authDomain:'${P}.firebaseapp.com',projectId:'${P}',emu:true};`;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const REST = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const emuVivo = () => new Promise(ok => http.get('http://127.0.0.1:8080/', r => { r.resume(); ok(true); }).on('error', () => ok(false)));
const borrar = u => new Promise(ok => { const q = http.request(u, { method: 'DELETE' }, r => { r.resume(); r.on('end', ok); }); q.on('error', ok); q.end(); });

let srv, url, browser, vivo;
before(async () => {
  vivo = await emuVivo(); if (!vivo) return;
  await borrar(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`);
  await borrar(`http://127.0.0.1:9099/emulator/v1/projects/${P}/accounts`);
  srv = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p === '/js/00-config.js') { r.writeHead(200, { 'Content-Type': 'text/javascript' }); return r.end(CONFIG); }
    const f = path.join(RAIZ, p.replace(/\/$/, '/index.html'));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, ok)); url = 'http://localhost:' + srv.address().port + '/';
  browser = await chromium.launch();
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function dueno(nombre) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' }), page = await ctx.newPage(), errores = [];
  page.on('pageerror', e => errores.push(nombre + ': ' + e.message)); page.on('dialog', d => d.accept());
  await page.goto(url); await page.waitForFunction(() => document.querySelector('#m .hg') && (SY.st === 'login' || SY.listo || SY.st === 'error'));
  await page.evaluate(() => { window.open = u => { window.__abierto = u; }; });
  const d = {
    ctx, page, errores, run: (fn, a) => page.evaluate(fn, a),
    espera: (fn, a, ms = 15000) => page.waitForFunction(fn, a, { timeout: ms }),
    entrar: async (crear) => {
      await page.evaluate(() => fSync()); await page.fill('.ov.sync [name=email]', 'dueno@ejemplo.es'); await page.fill('.ov.sync [name=pw]', 'secreto123');
      await page.click(crear ? '.ov.sync [data-a=new]' : '.ov.sync [data-a=in]');
      await page.waitForFunction(() => SY.st === 'ok' && SY.listo, null, { timeout: 15000 });
    },
  };
  return d;
}
async function cliente() {
  const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true }), page = await ctx.newPage(), errores = [];
  page.on('pageerror', e => errores.push('C: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errores.push('C consola: ' + m.text()); });
  return { ctx, page, errores };
}
/* crea el enlace desde la app (botón «Enviar enlace») y devuelve la URL que se mandaría */
async function crearEnlace(d, codigo, arg) {
  await d.run(codigo, arg);
  await d.page.waitForSelector('.ov input[readonly]', { timeout: 15000 });
  const u = await d.page.inputValue('.ov input[readonly]');
  await d.page.click('.ov [data-a=wa]');
  return u;
}
const rest = (metodo, ruta, cuerpo) => fetch(REST + ruta, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: cuerpo && JSON.stringify(cuerpo) });
const commit = (tok, fields, mask, tr) => fetch(REST + ':commit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [{ update: { name: `projects/${P}/databases/(default)/documents/pub/${tok}`, fields: fields || {} }, updateMask: { fieldPaths: mask || [] }, updateTransforms: tr, currentDocument: { exists: true } }] }) });
const ahora = k => ({ fieldPath: k, setToServerValue: 'REQUEST_TIME' });
const tokDe = u => /#t=(\w+)/.exec(u)[1];

let A, B, C, U, TOK;
test('1. el dueño envía el enlace del presupuesto: queda marcado como enviado', async t => {
  if (!vivo) return t.skip('emuladores de Firebase no arrancados');
  A = await dueno('A'); await A.entrar(true);
  U = await crearEnlace(A, () => {
    S.pres.push({ id: 101, num: '0101', cliente: 'Clienta Uno', desc: 'Baño', tel: '600111222', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [{ mid: 1, cant: 2, pv: 10 }], hl: [{ h: 10, ph: 100 }], gl: [] });
    save(); enlEnviar(101);
  });
  TOK = tokDe(U);
  assert.match(U, /\/ver\.html#t=\w{24}$/);
  const r = await A.run(() => { const p = S.pres.find(x => x.id == 101); return { env: p.env === lhoy(), lnk: p.lnk, msg: decodeURIComponent(window.__abierto || '') }; });
  assert.equal(r.env, true); assert.equal(r.lnk, TOK);
  assert.match(r.msg, /^https:\/\/wa\.me\/34600111222\?text=/);
  assert.match(r.msg, /ver\.html#t=/);
  assert.match(r.msg, /se abona el 60 %/);
});

test('2. el cliente lo abre sin cuenta: ve el documento y cuenta una vista', async t => {
  if (!vivo) return t.skip();
  C = await cliente(); await C.page.goto(U);
  await C.page.waitForSelector('#doc .dc-h');
  const txt = await C.page.innerText('body');
  assert.match(txt, /PRESUPUESTO/); assert.match(txt, /Válido hasta el/); assert.match(txt, /Este enlace registra cuándo se consulta el presupuesto/);
  assert.match(txt, /60 %/); assert.match(txt, /Acepto el presupuesto/);
  await A.espera(t => PUB[t] && PUB[t].vistas === 1, TOK);
  // recargar en la misma pestaña no vuelve a contar; descargar el PDF sí cuenta
  await C.page.reload(); await C.page.waitForSelector('#doc .dc-h');
  const [dl] = await Promise.all([C.page.waitForEvent('download'), C.page.click('#bp')]);
  assert.match(dl.suggestedFilename(), /^Presupuesto_.*\.pdf$/);
  await A.espera(t => PUB[t] && PUB[t].pdfs === 1, TOK);
  assert.equal(await A.run(t => PUB[t].vistas, TOK), 1);
  // el seguimiento lo enseña
  assert.match(await A.run(() => segVis(S.pres.find(x => x.id == 101))), /Abierto 1 vez.*PDF descargado 1 vez/);
});

test('3. si lo abre el propio dueño no cuenta', async t => {
  if (!vivo) return t.skip();
  const pg = await A.ctx.newPage(); await pg.goto(U); await pg.waitForSelector('#doc .dc-h'); await pg.waitForTimeout(1500); await pg.close();
  const r = await (await rest('GET', '/pub/' + TOK)).json();
  assert.equal(r.fields.vistas.integerValue, '1');
});

test('4. el cliente no puede trucar el documento (reglas)', async t => {
  if (!vivo) return t.skip();
  assert.equal((await commit(TOK, { vistas: { integerValue: '50' } }, ['vistas'])).status, 403, 'poner vistas a mano');
  assert.equal((await commit(TOK, { d: { stringValue: '{}' } }, ['d'])).status, 403, 'cambiar el contenido');
  assert.equal((await commit(TOK, { estado: { stringValue: 'aceptado' }, nombre: { stringValue: 'X' } }, ['estado', 'nombre'], [ahora('fAcep')])).status, 403, 'nombre de 1 letra');
  assert.equal((await commit(TOK, { estado: { stringValue: 'aceptado' }, nombre: { stringValue: 'Pepe' }, own: { stringValue: 'yo' } }, ['estado', 'nombre', 'own'], [ahora('fAcep')])).status, 403, 'cambiar el dueño');
  assert.equal((await rest('GET', '/pub')).status, 403, 'listar todos los enlaces');
  assert.equal((await rest('POST', '/pub?documentId=abcdefghijklmnopqrstuvwx', { fields: { own: { stringValue: 'x' } } })).status, 403, 'crear sin cuenta');
  assert.equal((await rest('DELETE', '/pub/' + TOK)).status, 403, 'borrar');
});

test('5. el segundo dispositivo del dueño también ve el enlace', async t => {
  if (!vivo) return t.skip();
  B = await dueno('B'); await B.entrar(false);
  await B.espera(t => S.pres.some(p => p.lnk === t) && PUB[t] && PUB[t].vistas === 1, TOK);
});

test('6. el cliente acepta: se crea UNA obra con el anticipo pendiente, aunque haya dos dispositivos', async t => {
  if (!vivo) return t.skip();
  await C.page.fill('#nm', 'Clienta Uno Pérez'); await C.page.check('#ok'); await C.page.click('#ba');
  await C.page.waitForSelector('.st.ok'); assert.match(await C.page.innerText('.st.ok'), /Presupuesto aceptado por Clienta Uno Pérez/);
  for (const d of [A, B]) await d.espera(() => S.pres.find(x => x.id == 101).estado === 'Aceptado' && S.obras.some(o => o.presId == 101));
  await A.page.waitForTimeout(2500);
  for (const d of [A, B]) {
    const r = await d.run(() => ({ n: S.obras.filter(o => o.presId == 101).length, ant: S.obras.find(o => o.presId == 101).antP, quien: S.pres.find(x => x.id == 101).accRem.n, pend: antPorCobrar().length, mats: S.mats.filter(m => m.obra == S.obras.find(o => o.presId == 101).id).length }));
    assert.deepEqual(r, { n: 1, ant: 60, quien: 'Clienta Uno Pérez', pend: 1, mats: 1 });
  }
  // aceptar dos veces no se puede
  assert.equal((await commit(TOK, { estado: { stringValue: 'aceptado' }, nombre: { stringValue: 'Otra persona' } }, ['estado', 'nombre'], [ahora('fAcep')])).status, 403);
});

test('7. caducado: la página lo dice y las reglas no dejan aceptarlo', async t => {
  if (!vivo) return t.skip();
  const u = await crearEnlace(A, () => {
    S.pres.push({ id: 102, num: '0102', cliente: 'Cliente Dos', tel: '600222333', estado: 'Pendiente', fecha: addD(lhoy(), -20), env: addD(lhoy(), -8), iva: 21, dto: 0, lin: [], hl: [{ h: 1, ph: 50 }], gl: [] });
    save(); if (segEst(S.pres.find(x => x.id == 102)) !== 'cad') throw new Error('debería estar caducado'); enlEnviar(102, 1);
  });
  await C.page.goto('about:blank'); await C.page.goto(u); await C.page.waitForSelector('#doc .dc-h');
  assert.match(await C.page.innerText('body'), /caducó el/);
  assert.equal(await C.page.$('#ba'), null);
  assert.equal((await commit(tokDe(u), { estado: { stringValue: 'aceptado' }, nombre: { stringValue: 'Cliente Dos' } }, ['estado', 'nombre'], [ahora('fAcep')])).status, 403);
  // rechazado en la app: el enlace deja de estar disponible
  await A.run(() => setPres(102, 'Rechazado'));
  await new Promise(r => setTimeout(r, 1500));
  await C.page.goto('about:blank'); await C.page.goto(u); await C.page.waitForSelector('.st.ko');
  assert.match(await C.page.innerText('.st.ko'), /ya no está disponible/);
});

test('8. parte: el cliente firma con el dedo desde su móvil y queda firmado en la app', async t => {
  if (!vivo) return t.skip();
  const u = await crearEnlace(A, () => {
    S.pcl = S.pcl || []; S.pcl.push({ id: 201, num: 'PT2026-0001', obra: null, estado: 'pendiente', fc: '', firma: null, cliente: 'Clienta Uno', dirT: 'C/ Mayor 1', tipo: 'Instalación', desc: 'Baño', h: 3, hi: '', hf: '', trab: 'Cambio de mecanismos', mats: '', obs: '', f: hoy(), tel: '600111222' });
    save(); pclVer(201); document.querySelector('#ov-doc [data-a=ln]').click();
  });
  await C.page.goto('about:blank'); await C.page.goto(u); await C.page.waitForSelector('#fc');
  assert.match(await C.page.innerText('body'), /PARTE DE TRABAJO[\s\S]*Cambio de mecanismos[\s\S]*Este enlace registra cuándo se consulta el parte/);
  await C.page.fill('#nm', 'Clienta Uno'); await C.page.check('#ok');
  await C.page.click('#ba'); assert.match(await C.page.innerText('#acp'), /Falta la firma/);
  const b = await C.page.locator('#fc').boundingBox();
  await C.page.mouse.move(b.x + 20, b.y + 50); await C.page.mouse.down();
  for (let i = 1; i <= 10; i++) await C.page.mouse.move(b.x + 20 + i * 20, b.y + 50 + (i % 2) * 20);
  await C.page.mouse.up();
  await C.page.click('#ba'); await C.page.waitForSelector('.st.ok');
  await A.espera(() => { const q = S.pcl.find(x => x.id == 201); return q.estado === 'conforme' && q.firma && q.firma.rem; });
  const r = await A.run(() => { const q = S.pcl.find(x => x.id == 201); return { n: q.firma.n, pts: q.firma.s[0].length, num: q.firma.s.flat(2).every(Number.isInteger), html: (tab = 'pcl', pclv = 'conf', render(), document.getElementById('m').innerText.includes('Firmado por enlace')) }; });
  assert.equal(r.n, 'Clienta Uno'); assert.ok(r.pts > 5); assert.equal(r.num, true); assert.equal(r.html, true);
  await B.espera(() => S.pcl && S.pcl.some(x => x.id == 201 && x.firma));
});

test('9. sin errores en ninguna página', async t => {
  if (!vivo) return t.skip();
  assert.deepEqual([...A.errores, ...B.errores, ...C.errores], []);
});
