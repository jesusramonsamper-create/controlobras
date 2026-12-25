// Sirve la app por http://localhost (como en Netlify) y comprueba instalación, uso sin conexión
// y que todos los archivos de la app están en la lista del service worker.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

test('PWA: instalable, sin conexión y con todos los archivos en caché', async () => {
  const srv = http.createServer((q, r) => {
    const f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, ok));
  const url = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch(), ctx = await b.newContext(), p = await ctx.newPage(), errores = [];
  p.on('pageerror', e => errores.push(e.message));
  try {
    await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(p);
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, [], 'Chrome la considera instalable');
    // todo lo que carga la página debe estar en la caché del service worker
    const usados = await p.evaluate(() => [...document.scripts].map(s => s.src).concat([...document.querySelectorAll('link[rel=stylesheet],link[rel=manifest],link[rel=icon],link[rel=apple-touch-icon]')].map(l => l.href)).filter(Boolean));
    const faltan = await p.evaluate(async u => { const c = await caches.open((await caches.keys())[0]); const r = []; for (const x of u) if (!(await c.match(x))) r.push(x); return r; }, usados);
    assert.deepEqual(faltan, [], 'archivos sin guardar para uso sin conexión');
    await p.evaluate(() => { S.obras.push({ id: 1, nombre: 'Sin cobertura', pres: 10, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null }); save(); });
    await p.waitForTimeout(300);
    await ctx.setOffline(true); await p.reload(); await p.waitForFunction(() => document.querySelector('#m .hg'));
    assert.equal(await p.evaluate(() => S.obras[0].nombre), 'Sin cobertura');
    assert.equal(await p.textContent('#ver'), await p.evaluate(() => 'Versión ' + APP_VERSION.slice(1)));
    // con el service worker al mando (y sin cobertura), la instalación abre la app de cuadros y no otra vez ControlObras
    assert.ok(await p.evaluate(() => !!navigator.serviceWorker.controller), 'la página la controla el service worker');
    await p.evaluate(() => { toast = () => {}; abrirCuad(1); });
    const fr = await (await p.waitForSelector('.cuadw iframe')).contentFrame();
    await fr.waitForFunction(() => document.getElementById('tabs') && document.body.classList.contains('embed') && document.getElementById('pdlg').open, null, { timeout: 15000 });
    assert.equal(await fr.evaluate(() => typeof S), 'undefined', 'dentro del recuadro no debe cargarse ControlObras');
    assert.equal(await fr.evaluate(() => __app.st.titular), 'Sin cobertura');
    assert.deepEqual(errores, []);
  } finally { await b.close(); srv.close(); }
});
