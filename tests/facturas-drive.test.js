// Facturas en Google Drive (v84): se suben en PDF al hacerlas, se actualiza el mismo archivo al modificarlas y van a la
// papelera de Drive al borrarlas. Google se simula: no sale nada a internet.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app, O;
before(async () => {
  app = await abrirApp(); await app.reset();
  O = await app.run(() => {
    window.__drv = [];
    const f0 = window.fetch;
    window.fetch = async (u, o = {}) => {
      if (!/googleapis\.com/.test(u)) return f0(u, o);
      const m = o.method || 'GET';
      let meta = null;
      if (o.body instanceof Blob) { const t = await o.body.text(); const j = t.match(/\{.*\}/); meta = j ? JSON.parse(j[0]) : null; }
      else if (typeof o.body === 'string') meta = JSON.parse(o.body);
      __drv.push({ m, u, meta, pdf: o.body instanceof Blob && (await o.body.text()).includes('%PDF') });
      const res = j => new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } });
      if (m === 'GET') return res({ files: [] });
      if (/upload/.test(u) && m === 'PATCH') return res({ id: u.match(/files\/([^?]+)/)[1] });
      return res({ id: 'id' + __drv.length });
    };
    localStorage.setItem('drvCid', 'x.apps.googleusercontent.com'); localStorage.setItem('drvOn', '1');
    DRV.tok = 'tok'; DRV.exp = Date.now() + 3600e3;
    S.pres.push({ id: 1, num: '0001', cliente: 'Marta Prueba', desc: 'Cocina', estado: 'Pendiente', fecha: hoy(), iva: 21, dto: 0, lin: [], hl: [{ h: 10, ph: 100 }], gl: [] });
    const oid = aceptarCore(S.pres[0]);
    save(); tab = 'proc'; OBA.add(oid); ABR.add('f' + oid); render();
    return { oid };
  });
});
after(async () => { await app.cerrar(); });

const espera = () => app.page.waitForFunction(() => !FDRV.busy && !facDrvPend().length && !(S.drvDel || []).length, null, { timeout: 8000 });

test('1. al hacer la factura se sube en PDF a ControlObras › Facturas › año', async () => {
  await app.run(oid => { emitirFac(obra(oid), { f: hoy(), v: '', pago: 'Transferencia' }); facDrvLuego(); }, O.oid);
  await espera();
  const r = await app.run(oid => ({ L: __drv.map(x => [x.m, x.meta && x.meta.name, x.pdf]), drv: obra(oid).fac.drv, num: obra(oid).fac.num, abierto: !!document.getElementById('ov-doc') }), O.oid);
  const nombres = r.L.map(x => x[1]);
  assert.ok(nombres.includes('ControlObras') && nombres.includes('Facturas') && nombres.includes(r.num.slice(1, 5)), 'crea las carpetas');
  const up = r.L.find(x => x[2]);
  assert.match(up[1], new RegExp('^Factura_' + r.num.replace('-', '_') + '_Marta_Prueba\\.pdf$'));
  assert.ok(r.drv);
  await app.run(() => { render(); document.querySelectorAll('#ov-doc').forEach(x => x.remove()); });
  assert.match(await app.page.locator('#m').innerText(), /☁️ En tu Drive · abrir/);
});

test('2. al modificarla se actualiza el mismo archivo (no se crea otro)', async () => {
  const antes = await app.run(() => __drv.length);
  await app.run(oid => { const o = obra(oid); o.fac.snap.c.nombre = 'Marta Prueba López'; render(); }, O.oid);
  assert.match(await app.page.locator('#m').innerText(), /Cambiada: pendiente de actualizar en Drive/);
  await app.run(() => facDrvSync());
  await espera();
  const r = await app.run(([oid, n]) => ({ nuevos: __drv.slice(n).map(x => [x.m, x.u.includes(obra(oid).fac.drv), x.meta && x.meta.name]) }), [O.oid, antes]);
  assert.equal(r.nuevos.length, 1); assert.equal(r.nuevos[0][0], 'PATCH'); assert.equal(r.nuevos[0][1], true);
  assert.match(r.nuevos[0][2], /Marta_Prueba_López\.pdf$/);
});

test('3. al borrarla va a la papelera de Drive; sin Drive activado no sale nada', async () => {
  const r = await app.run(async oid => {
    const id = obra(oid).fac.drv, c0 = window.confirm; window.confirm = () => true;
    facBorrar(oid); window.confirm = c0;
    await new Promise(r => setTimeout(r, 900));
    const p = __drv.at(-1);
    localStorage.setItem('drvOn', '0'); const n = __drv.length;
    emitirFac(obra(oid), { f: hoy(), v: '', pago: '' }); await facDrvSync(true);
    render();
    return { m: p.m, borra: p.u.includes(id) && p.meta.trashed === true, fac: !!obra(oid).fac, sin: __drv.length - n, txt: document.getElementById('m').innerText };
  }, O.oid);
  assert.equal(r.m, 'PATCH'); assert.equal(r.borra, true);
  assert.equal(r.sin, 0); assert.doesNotMatch(r.txt, /Drive/);
  assert.deepEqual(app.errores, []);
});
