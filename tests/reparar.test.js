// Paso 2 del informe (v68): fotos en cada punto de la checklist y presupuesto de las reparaciones.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
const foto = color => `(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '${color}'; g.fillRect(0, 0, 400, 300); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9)); })()`;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    seedCl();
    S.obras.push({ id: 960, nombre: 'Ana Prueba', dir: 'C/ Prueba 9', tel: '600000003', desc: 'Revisión', estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    usarCl(S.clm.find(x => x.nombre === 'Revisión de vivienda y boletín (CIE)').id, { k: 'obra', id: 960 });
    const r = S.clr.at(-1), g = t => r.pasos.find(p => p.txt.startsWith(t));
    const a = g('Conexiones sin señales'); a.st = 'mal'; a.val = 'Enchufe de la cocina quemado'; a.gr = 'g'; a.fix = 'Cambiar el enchufe';
    const b = g('Protección contra sobretensiones'); b.st = 'mal'; b.gr = 'r';
    g('IGA según la potencia').st = 'ok';
    save(); render();
  });
});
after(async () => { await app.cerrar(); });

test('1. un defecto ofrece «Foto del defecto» y la foto se guarda en la obra, unida al punto', async () => {
  assert.ok(await app.page.$('#m button[onclick^="clFoto"]'));
  const cuenta = async () => (await app.page.innerText('#m')).split('📷 Foto del defecto').length - 1;
  assert.equal(await cuenta(), 2);
  const r = await app.run(async (src) => {
    const blob = await eval(src), c = S.clr.at(-1), p = c.pasos.find(x => x.txt.startsWith('Conexiones sin'));
    await clFotGuardar(c, p, [blob]);
    const fo = S.fotos.at(-1);
    return { k: fo.k, r: fo.r, cl: fo.cl === c.id, pa: fo.pa === p.id, tipo: fo.tipo, nota: fo.nota, n: fotDe('o', 960).length };
  }, foto('#c33'));
  assert.deepEqual(r, { k: 'o', r: 960, cl: true, pa: true, tipo: 'Daño o incidencia', nota: 'Conexiones sin señales de calentamiento', n: 1 });
  await app.page.waitForFunction(() => document.querySelector('#m img[data-fid]')?.src);
  assert.equal(await cuenta(), 1, 'el defecto con foto ya no lo pide');
});

test('2. una foto de un punto correcto sale en el apartado Fotos; la de un punto 🔒 no', async () => {
  const r = await app.run(async (src) => {
    const c = S.clr.at(-1), ok = c.pasos.find(x => x.txt.startsWith('IGA según')), yo = c.pasos.find(x => x.txt.startsWith('Esquema unifilar'));
    await clFotGuardar(c, ok, [await eval(src)]);
    await clFotGuardar(c, yo, [await eval(src)]);
    const I = clInf(c);
    return { fotos: I.fotos.map(x => x.txt), def: I.defs.find(d => d.gr === 'g').fotos.length };
  }, foto('#3a3'));
  assert.deepEqual(r, { fotos: ['IGA según la potencia'], def: 1 });
});

test('3. el informe muestra las fotos y el PDF las lleva dentro', async () => {
  const r = await app.run(async () => {
    const c = S.clr.at(-1);
    clPdf(c.id);
    await new Promise(ok => setTimeout(ok, 300));
    const imgs = [...document.querySelectorAll('#ov-doc img[data-fid]')].filter(i => i.src).length,
      txt = document.getElementById('ov-doc').innerText;
    document.getElementById('ov-doc').remove();
    const t = { inf: clInf(c), pro: 1, ck: 1, tit: 'INFORME', num: c.inum, f: c.f, c: { nombre: 'Ana Prueba', dir: c.dir }, meta: [['Número', c.inum], ['Fecha', c.f]], ls: [], b: 0, iva: 0, irpf: 0, t: 0 };
    const s = await (await pdfBlob(t)).text();
    return { imgs, fotos: /FOTOS/i.test(txt), xo: (s.match(/\/Subtype \/Image/g) || []).length, dos: (s.match(/\/Im\d+ Do/g) || []).length };
  });
  assert.equal(r.imgs, 2);
  assert.ok(r.fotos);
  assert.equal(r.xo, 2, 'dos fotos dentro del PDF');
  assert.equal(r.dos, 2);
});

test('4. «Presupuestar las reparaciones» crea un presupuesto con una partida por defecto y el informe lo nombra', async () => {
  await app.run(() => { tab = 'chk'; clOpen = S.clr.at(-1).id; render(); });
  await app.page.click('#m button[onclick^="clRepPres"]');
  const ids = await app.run(() => clInf(S.clr.at(-1)).defs.map(d => d.id));
  await app.page.fill(`.ov input[data-p="${ids[0]}"]`, '45');
  await app.page.fill(`.ov input[data-p="${ids[1]}"]`, '120');
  await app.page.click('.ov button[data-a="ok"]');
  await app.page.waitForTimeout(100);
  const r = await app.run(() => {
    document.getElementById('ov-doc')?.remove();
    const c = S.clr.at(-1), p = S.pres.find(x => x.id == c.presRep);
    return { n: S.pres.length, lin: p.lin.map(l => [l.con, l.pv, l.tr]), cli: p.cliente, rep: clInf(c).rep, num: p.num };
  });
  assert.equal(r.n, 1);
  assert.deepEqual(r.lin, [['Cambiar el enchufe', 45, 'Reparación de defectos'], ['Reparar: Protección contra sobretensiones', 120, 'Mejoras recomendadas']]);
  assert.equal(r.cli, 'Ana Prueba');
  assert.equal(r.rep, 'P' + r.num);
  // repetir actualiza el mismo presupuesto
  await app.run(() => { tab = 'chk'; render(); });
  await app.page.click('#m button[onclick^="clRepPres"]');
  await app.page.fill(`.ov input[data-p="${ids[0]}"]`, '60');
  await app.page.click('.ov button[data-a="ok"]');
  await app.page.waitForTimeout(100);
  const r2 = await app.run(() => { document.getElementById('ov-doc')?.remove(); const p = S.pres.find(x => x.id == S.clr.at(-1).presRep); return { n: S.pres.length, pv: p.lin.map(l => l.pv) }; });
  assert.deepEqual(r2, { n: 1, pv: [60, 120] });
});

test('5. una checklist sin obra guarda las fotos en ella misma', async () => {
  const r = await app.run(async (src) => {
    usarCl(S.clm.find(x => x.nombre === 'Furgoneta y herramienta').id);
    const c = S.clr.at(-1), p = c.pasos.find(x => x.t === 'check');
    await clFotGuardar(c, p, [await eval(src)]);
    const fo = S.fotos.at(-1);
    return { k: fo.k, mio: fo.r === c.id, nom: fotNom('c', c.id), bt: !!document.querySelector('#m button[aria-label^="Hacer foto"]') };
  }, foto('#33c'));
  assert.deepEqual(r, { k: 'c', mio: true, nom: 'Checklist Furgoneta y herramienta', bt: true });
  assert.deepEqual(app.errores, []);
});
