// Sincronización entre dos dispositivos (A = móvil, B = ordenador) contra los emuladores de Firebase.
// Necesita los emuladores arrancados:  npx firebase emulators:start --only auth,firestore --project demo-controlobras
// (desde tests/emulador). Si no están en marcha, estas pruebas se saltan.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..'), P = 'demo-controlobras';
const CONFIG = `const FB_CONFIG={apiKey:'demo-key',authDomain:'${P}.firebaseapp.com',projectId:'${P}',emu:true};`;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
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

async function dispositivo(nombre) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' }), page = await ctx.newPage(), errores = [];
  page.on('pageerror', e => errores.push(nombre + ': ' + e.message)); page.on('dialog', d => d.accept());
  const d = {
    ctx, page, errores,
    abrir: async () => { await d.page.goto(url); await d.page.waitForFunction(() => document.querySelector('#m .hg') && (SY.st === 'login' || SY.listo || SY.st === 'error')); },
    run: (fn, a) => d.page.evaluate(fn, a),
    entrar: async (email, pw, crear) => {
      await d.page.evaluate(() => fSync()); await d.page.fill('.ov.sync [name=email]', email); await d.page.fill('.ov.sync [name=pw]', pw);
      await d.page.click(crear ? '.ov.sync [data-a=new]' : '.ov.sync [data-a=in]');
    },
    espera: (fn, a, ms = 15000) => d.page.waitForFunction(fn, a, { timeout: ms }),
    sincronizado: () => d.page.waitForFunction(() => SY.st === 'ok' && SY.listo && !SY.timer, null, { timeout: 15000 }),
  };
  await d.abrir(); return d;
}
const obraNueva = (d, nombre, x = {}) => d.run(([n, x]) => { const o = { id: uid(), nombre: n, tel: '', dir: '', nif: '', pres: 100, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null, ...x }; S.obras.push(o); save(); render(); return o.id; }, [nombre, x]);
const nombres = d => d.run(() => S.obras.map(o => o.nombre).sort());

let A, B;
test('1. el móvil crea la cuenta y sube sus datos', { skip: false }, async t => {
  if (!vivo) return t.skip('emuladores de Firebase no arrancados');
  A = await dispositivo('A');
  assert.equal(await A.run(() => SY.st), 'login');
  await obraNueva(A, 'Obra del móvil'); await A.run(() => { emitirFac(S.obras[0], { f: hoy() }); save(); });
  await A.entrar('yo@ejemplo.es', 'secreto123', true);
  await A.sincronizado();
  assert.ok(await A.run(() => Object.keys(SY.last).length > 5));
});

test('2. el ordenador entra con la misma cuenta y recibe todo', async t => {
  if (!vivo) return t.skip();
  B = await dispositivo('B');
  await B.entrar('yo@ejemplo.es', 'secreto123');
  await B.espera(() => S.obras.length === 1);
  assert.deepEqual(await nombres(B), ['Obra del móvil']);
  assert.equal(await B.run(() => S.obras[0].fac.num), await A.run(() => S.obras[0].fac.num));
  assert.equal(await B.run(() => FR().length), 1);
});

test('3. un cambio en un dispositivo aparece en el otro en segundos', async t => {
  if (!vivo) return t.skip();
  await obraNueva(B, 'Obra del ordenador');
  await A.espera(() => S.obras.some(o => o.nombre === 'Obra del ordenador'));
  await A.run(() => { const o = S.obras.find(o => o.nombre === 'Obra del ordenador'); S.horas.push({ id: uid(), obra: o.id, h: 3, ph: 40, des: 'Montaje', f: hoy() }); save(); });
  await B.espera(() => S.horas.length === 1);
  assert.equal(await B.run(() => ototLive(S.obras.find(o => o.nombre === 'Obra del ordenador')).b), 100);
});

test('4. sin conexión en los dos: se juntan los cambios al volver', async t => {
  if (!vivo) return t.skip();
  await A.ctx.setOffline(true); await B.ctx.setOffline(true);
  await obraNueva(A, 'Sin cobertura A'); await obraNueva(B, 'Sin cobertura B');
  await A.run(() => { S.stock.push({ id: 77, nombre: 'Tubo', precioVenta: 2, precioCompra: 1, cantidad: 10, ivaC: 21 }); save(); });
  await A.page.waitForTimeout(1500);
  await A.ctx.setOffline(false); await B.ctx.setOffline(false);
  const todas = ['Obra del móvil', 'Obra del ordenador', 'Sin cobertura A', 'Sin cobertura B'];
  await A.espera(n => S.obras.length === n, todas.length); await B.espera(n => S.obras.length === n && S.stock.some(s => s.id === 77), todas.length);
  assert.deepEqual(await nombres(A), todas); assert.deepEqual(await nombres(B), todas);
});

test('5. lo borrado en un dispositivo se borra en el otro y no reaparece', async t => {
  if (!vivo) return t.skip();
  await A.run(() => { const o = S.obras.find(o => o.nombre === 'Sin cobertura B'); S.obras = S.obras.filter(x => x !== o); save(); });
  await B.espera(() => !S.obras.some(o => o.nombre === 'Sin cobertura B'));
  await B.page.reload(); await B.espera(() => SY.listo && S.obras.length === 3);
  await B.page.waitForTimeout(1500);
  assert.equal((await nombres(A)).length, 3); assert.equal((await nombres(B)).length, 3);
});

test('6. al reabrir, un dispositivo no pisa con datos viejos lo cambiado en el otro', async t => {
  if (!vivo) return t.skip();
  await B.page.close(); // el ordenador se cierra
  await A.run(() => { S.obras.find(o => o.nombre === 'Obra del móvil').desc = 'Cambiado en el móvil'; save(); }); await A.sincronizado();
  B.page = await B.ctx.newPage(); B.page.on('pageerror', e => B.errores.push('B: ' + e.message)); B.page.on('dialog', d => d.accept());
  await B.abrir(); await B.espera(() => SY.listo && S.obras.find(o => o.nombre === 'Obra del móvil')?.desc === 'Cambiado en el móvil');
  await B.page.waitForTimeout(1500);
  assert.equal(await A.run(() => S.obras.find(o => o.nombre === 'Obra del móvil').desc), 'Cambiado en el móvil');
});

test('7. tercer dispositivo con datos propios: elige «usar los de la nube»', async t => {
  if (!vivo) return t.skip();
  const C = await dispositivo('C');
  await obraNueva(C, 'Obra local de C');
  C.page.removeAllListeners('dialog');
  await C.entrar('yo@ejemplo.es', 'secreto123');
  await C.page.click('[data-r=nube]');
  await C.espera(() => SY.listo && S.obras.length === 3);
  assert.ok(!(await nombres(C)).includes('Obra local de C'));
  assert.equal(await C.run(async () => !!(await prevGet())), true, 'lo de antes queda guardado para deshacer');
  await A.page.waitForTimeout(1500); assert.equal((await nombres(A)).length, 3, 'no afecta a los demás');
  assert.deepEqual(C.errores, []); await C.ctx.close();
});

test('8. otra cuenta no ve los datos de la primera', async t => {
  if (!vivo) return t.skip();
  const D = await dispositivo('D');
  await D.entrar('otra@ejemplo.es', 'secreto456', true);
  await D.sincronizado();
  assert.equal(await D.run(() => S.obras.length), 0);
  const leido = await D.run(async () => { try { await FB.getDocsFromServer(FB.collection(SY.db, 'users', 'uid-de-otro', 'd')); return 'leído'; } catch (e) { return e.code; } });
  assert.equal(leido, 'permission-denied');
  await D.ctx.close();
});

test('9. sin errores en ningún dispositivo', async t => {
  if (!vivo) return t.skip();
  assert.deepEqual([...A.errores, ...B.errores], []);
});
