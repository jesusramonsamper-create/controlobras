// Fotos de obras y presupuestos: guardado con sello, galería, paso a la obra al aceptar, reportaje PDF y subida a Drive (simulada).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    window.__img = (w, h, col) => new Promise(ok => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, w, h); c.toBlob(ok, 'image/jpeg', 0.9); });
  });
});
after(async () => { await app.cerrar(); });

test('1. la foto se guarda en tres tamaños, con la fecha impresa, y sale en la obra y en la galería', async () => {
  const r = await app.run(async () => {
    const o = { id: 501, nombre: 'Cliente Foto', desc: 'Reforma baño', iva: 21, cobros: [], fac: null, estado: 'En Proceso', fecha: hoy() };
    S.obras.push(o);
    const fo = await fotAdd('o', 501, await __img(3000, 2000, '#3366cc'), 'Instalación oculta', 'Tubo por el techo');
    const g = await fGet(fo.id, 'g'), v = await fGet(fo.id, 'v'), t = await fGet(fo.id, 't');
    const im = await createImageBitmap(v), c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const cx = c.getContext('2d'); cx.drawImage(im, 0, 0);
    const abajo = cx.getImageData(5, im.height - 5, 1, 1).data, arriba = cx.getImageData(5, 5, 1, 1).data;
    tab = 'proc'; render();
    const btn = [...document.querySelectorAll('#m button')].some(b => /📷 Fotos \(1\)/.test(b.textContent));
    fotGal('o', 501); await new Promise(z => setTimeout(z, 150));
    const ov = document.getElementById('ov-fot'), th = ov.querySelectorAll('.fot-t').length, src = !!ov.querySelector('img[data-th]').src;
    ov.querySelector('[data-a="ver"]').click(); await new Promise(z => setTimeout(z, 200));
    const vis = document.getElementById('ov-fotv').innerText, big = !!document.querySelector('#fotv-i img');
    document.getElementById('ov-fotv').remove(); ov.querySelector('[data-a="x"]').click();
    return { gw: g.size > v.size && v.size > t.size, vw: fo.w, vh: fo.h, abajo: [...abajo], arriba: [...arriba], btn, th, src, vis, big, en: S.fotos.length };
  });
  assert.ok(r.gw, 'buena calidad > para ver > miniatura');
  assert.equal(r.vw, 1280); assert.equal(r.vh, 854);
  assert.ok(r.abajo[2] < r.arriba[2] - 40, 'la banda del sello oscurece la parte de abajo');
  assert.ok(r.btn, 'botón 📷 Fotos (1) en la obra');
  assert.equal(r.th, 1); assert.ok(r.src); assert.ok(r.big);
  assert.match(r.vis, /Tubo por el techo/); assert.match(r.vis, /Cliente Foto/); assert.match(r.vis, /pendiente de subir/);
});

test('2. las fotos de la visita pasan a la obra al aceptar el presupuesto', async () => {
  const r = await app.run(async () => {
    S.pres.push({ id: 601, num: 9, cliente: 'Visita', desc: '', dir: '', tel: '', nif: '', iva: 21, dto: 0, estado: 'Pendiente', fecha: hoy(), horas: 0, ph: 35, otros: 0, lin: [], hl: [], gl: [] });
    await fotAdd('p', 601, await __img(800, 600, '#aa3333'), 'Antes', '');
    tab = 'pres'; render();
    const btn = [...document.querySelectorAll('#m button')].some(b => /Fotos de la visita \(1\)/.test(b.textContent));
    aceptarCore(S.pres.find(p => p.id == 601));
    const ob = S.obras.find(o => o.presId == 601);
    return { btn, enObra: fotDe('o', ob.id).length, enPres: fotDe('p', 601).length };
  });
  assert.ok(r.btn); assert.equal(r.enObra, 1); assert.equal(r.enPres, 0);
});

test('3. el reportaje fotográfico es un PDF con las fotos', async () => {
  const r = await app.run(async () => {
    const items = [];
    for (const fo of fotDe('o', 501)) items.push({ fo, b: await fotImgVer(fo) });
    items.push({ fo: { ...items[0].fo, nota: 'Segunda foto' }, b: items[0].b });
    items.push({ fo: { ...items[0].fo, nota: 'Tercera' }, b: items[0].b });
    const t = await (await fotPdf('Cliente Foto · Reforma baño', items)).text();
    return { pdf: t.startsWith('%PDF'), img: (t.match(/\/DCTDecode/g) || []).length, pags: (t.match(/\/Type \/Page /g) || []).length, fin: t.trim().endsWith('%%EOF') };
  });
  assert.ok(r.pdf && r.fin); assert.equal(r.img, 3); assert.equal(r.pags, 2, '2 fotos por hoja');
});

test('4. con Drive conectado sube las fotos a ControlObras › Fotos › obra, las mueve y las borra', async () => {
  const r = await app.run(async () => {
    const calls = [], dirs = {};
    let n = 0;
    window.fetch = async (url, opt = {}) => {
      const m = opt.method || 'GET', u = String(url);
      let body = opt.body;
      if (body instanceof Blob) body = await body.text();
      calls.push({ m, u, body: typeof body === 'string' ? body.slice(0, 600) : '' , auth: (opt.headers || {}).Authorization });
      const J = o => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });
      if (m === 'GET' && u.includes('alt=media')) return new Response(await __img(400, 300, '#22aa22'), { status: 200 });
      if (m === 'GET') return J({ files: [] });
      if (m === 'POST' && u.includes('/upload/')) return J({ id: 'file' + ++n });
      if (m === 'POST') { const j = JSON.parse(opt.body); dirs[j.name] = 'dir' + ++n; return J({ id: dirs[j.name] }); }
      return J({ id: 'x' });
    };
    localStorage.setItem('drvCid', '123-abc.apps.googleusercontent.com'); localStorage.setItem('drvOn', '1');
    DRV.tok = 'tok'; DRV.exp = Date.now() + 3600e3;
    const pend0 = drvTareas().length;
    await drvSync();
    const F = fotDe('o', 501)[0], sub = F.drv, g = await fGet(F.id, 'g'), v = !!(await fGet(F.id, 'v'));
    // cambiar la nota y mover a otra obra
    S.obras.push({ id: 502, nombre: 'Otra obra', iva: 21, cobros: [], fac: null });
    fotMover('o', 501, 'o', 502); F.dmeta = 1;
    await drvSync();
    const patch = calls.find(c => c.m === 'PATCH');
    // liberar espacio y volver a verla (se trae de Drive)
    await fDel(F.id, 'v'); const vb = await fotImgVer(F, 0);
    // borrar también de Drive
    F.del = 1; await drvSync();
    return { pend0, sub, g, v, dirs: Object.keys(dirs), up: calls.filter(c => c.u.includes('/upload/')).map(c => c.body), patch: patch && patch.u, auth: calls.every(c => c.auth === 'Bearer tok'), traida: !!vb, del: calls.some(c => c.m === 'DELETE'), queda: S.fotos.includes(F), pend: drvTareas().length };
  });
  assert.equal(r.pend0, 2);
  assert.ok(r.sub && r.sub.startsWith('file')); assert.equal(r.g, undefined, 'la de buena calidad se borra del móvil al subirla'); assert.ok(r.v);
  assert.deepEqual(r.dirs.slice(0, 3), ['ControlObras', 'Fotos', 'Cliente Foto - Reforma baño']);
  assert.match(r.up[0], /Instalación oculta\.jpg/); assert.match(r.up[0], /Tubo por el techo/);
  assert.match(r.patch, /addParents=dir\d+&removeParents=dir\d+/);
  assert.ok(r.auth); assert.ok(r.traida); assert.ok(r.del); assert.equal(r.queda, false); assert.equal(r.pend, 0);
});

test('5. ajustes de Fotos y Drive y sin errores', async () => {
  const r = await app.run(async () => {
    await fFotCfg(); const t1 = document.getElementById('ov-drv').innerText;
    localStorage.removeItem('drvOn'); await fFotCfg(); const t2 = document.getElementById('ov-drv').innerText;
    localStorage.removeItem('drvCid'); await fFotCfg(); const t3 = document.getElementById('ov-drv').innerText;
    document.getElementById('ov-drv').remove();
    return { t1, t2, t3 };
  });
  assert.match(r.t1, /Conectado/); assert.match(r.t2, /Conectar con Google Drive/); assert.match(r.t3, /ID de cliente/);
  assert.deepEqual(app.errores, []);
});
