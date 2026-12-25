// Parte de trabajo que sale solo (v70): de la checklist, el diario, las tareas y las fotos del día; pendiente a tareas; a factura.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app, HOY;
const foto = `(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#3a6'; g.fillRect(0, 0, 400, 300); return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9)); })()`;
before(async () => {
  app = await abrirApp(); await app.reset();
  HOY = await app.run(() => {
    seedCl();
    S.stock.push({ id: 501, nombre: 'Cable 6 mm²', cantidad: 100, unidad: 'm', precioCompra: 1, precioVenta: 2 });
    S.obras.push({ id: 990, nombre: 'Marta Prueba', dir: 'C/ Inventada 7', tel: '600000009', desc: 'Punto de recarga', estado: 'En Proceso', pres: 0, iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null, tareas: [{ id: 1, t: 'Pasar la línea por el garaje', ok: false }, { id: 2, t: 'Otra cosa', ok: false }] });
    usarCl(S.clm.find(m => m.nombre === 'Montaje y verificación de punto de recarga').id, { k: 'obra', id: 990 });
    const r = S.clr.at(-1), g = t => r.pasos.find(p => p.txt === t);
    clSet(r.id, g('Cargador bien fijado y conexionado').id, 'ok');
    clSet(r.id, g('Explicado al cliente cómo cargar y qué hacer si salta').id, 'ok');
    clSet(r.id, g('Fotos del montaje').id, 'ok');
    const viejo = g('Protección contra sobretensiones'); viejo.st = 'ok'; viejo.fh = '2020-01-01';
    togTar(990, 1);
    const d = lhoy();
    diaSetH(990, d, 0, 4);
    S.mats.push({ id: uid(), obra: 990, mid: 501, nom: 'Cable 6 mm²', cant: 25, pc: 1, pv: 2, ivaC: 21, f: d });
    DO().push({ id: uid(), obra: 990, con: 'Desplazamiento', u: 'km', cant: 30, pu: 0.3, f: d });
    DIAS().push({ id: uid(), obra: 990, f: d, nota: 'Revisado el cuadro general', he: '08:00', hs: '12:00' });
    save(); render(); return d;
  });
  await app.run(async (src) => { await fotAdd('o', 990, await eval(src), 'Otra', 'Cargador montado'); }, foto);
});
after(async () => { await app.cerrar(); });

test('1. el parte del día sale solo de la checklist, las tareas, el diario y las fotos', async () => {
  await app.run(d => pclDia(990, d), HOY);
  const r = await app.run(() => {
    const o = [...document.querySelectorAll('.ov')].at(-1), v = i => o.querySelector('#' + i).value;
    return { c: v('pc'), dir: v('pl'), h: v('ph'), hi: v('hi'), hf: v('hf'), t: v('pt'), m: v('pm'), ds: v('pds'), fo: o.querySelectorAll('input[data-fo]:checked').length };
  });
  assert.deepEqual([r.c, r.dir, r.h, r.hi, r.hf], ['Marta Prueba', 'C/ Inventada 7', '4', '08:00', '12:00']);
  assert.deepEqual(r.t.split('\n'), ['Explicado al cliente cómo cargar y qué hacer si salta', 'Pasar la línea por el garaje', 'Revisado el cuadro general', 'Verificaciones: 1 correcta · Montaje y verificación de punto de recarga']);
  assert.equal(r.m, '25 m Cable 6 mm²'); assert.equal(r.ds, 'Desplazamiento: 30 km'); assert.equal(r.fo, 1);
  // queda pendiente: pasa a tareas de la obra
  await app.page.selectOption('.ov #pe', 'pend');
  await app.page.fill('.ov #pp', 'Poner la tapa del cuadro\nOtra cosa');
  await app.page.click('.ov [data-a="ok"]');
  await app.page.waitForSelector('#ov-doc');
  const p = await app.run(() => { const p = S.pcl.at(-1), o = obra(990); return { fin: p.fin, pend: p.pend, fotos: p.fotos.length, auto: p.auto.o, obra: p.obra, tar: o.tareas.map(t => [t.t, t.ok]) }; });
  assert.deepEqual(p, { fin: 'pend', pend: 'Poner la tapa del cuadro\nOtra cosa', fotos: 1, auto: 990, obra: 990, tar: [['Pasar la línea por el garaje', true], ['Otra cosa', false], ['Poner la tapa del cuadro', false]] });
  await app.page.waitForFunction(() => document.querySelector('#ov-doc img[data-fid]')?.src);
  const doc = await app.run(() => document.getElementById('ov-doc').innerText);
  assert.match(doc, /ESTADO DEL TRABAJO\s+Queda pendiente:\s+· Poner la tapa del cuadro/);
  assert.match(doc, /Desplazamiento: 30 km/); assert.match(doc, /FOTOS\s+Cargador montado/);
  const pdf = await app.run(async () => { const b = await pdfBlob(pclDoc(S.pcl.at(-1))); const t = await b.text(); return { fo: /\/Fo1 \d+ 0 R/.test(t), img: (t.match(/\/Subtype \/Image/g) || []).length }; });
  assert.ok(pdf.fo); assert.ok(pdf.img >= 1);
  await app.run(() => document.getElementById('ov-doc')?.remove());
});

test('2. «Actualizar desde el diario» vuelve a leer el día', async () => {
  await app.run(d => { diaSetH(990, d, 0, 6); fPcl(990, S.pcl.at(-1).id); }, HOY);
  await app.page.click('.ov [data-a="re"]');
  assert.equal(await app.run(() => [...document.querySelectorAll('.ov')].at(-1).querySelector('#ph').value), '6');
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
});

test('3. al cerrar una orden de trabajo se ofrece el parte con lo hecho', async () => {
  await app.run(() => {
    S.partes.push({ id: 88, obra: 990, f: '2026-12-20', quien: '', estado: 'pendiente', tareas: [{ id: 5, tid: 2, t: 'Otra cosa', ok: true }], mats: [], herr: [] });
    ptCerrar(88);
  });
  await app.page.fill('.ov #ch', '2'); await app.page.click('.ov [data-a="ok"]');
  await app.page.waitForSelector('.ov #pt');
  const r = await app.run(() => { const o = [...document.querySelectorAll('.ov')].at(-1); return { t: o.querySelector('#pt').value, h: o.querySelector('#ph').value, f: o.querySelector('#pf').value }; });
  assert.deepEqual(r, { t: 'Otra cosa', h: '2', f: '2026-12-20' });
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
});

test('4. del parte firmado a la factura', async () => {
  const r = await app.run(() => {
    const p = S.pcl.at(-1); pclConf(p.id, 1);
    const btn = document.querySelector('#m') && true;
    pclFac(p.id);
    const a = { tab, abr: ABR.has('f990'), t: window.__toasts.at(-1) };
    /* parte hecho a mano, sin obra */
    S.stock.push({ id: 502, nombre: 'Enchufe Schuko', cantidad: 10, unidad: 'unidades', precioCompra: 2, precioVenta: 4 });
    S.pcl.push({ id: 7001, num: 'PT2026-0099', cliente: 'Juan Manual', dirT: 'C/ Manual 1', tipo: 'Avería', h: 2, trab: 'Cambio de diferencial', mats: '1 Diferencial 40 A\n3 enchufe schuko\n15 m Cable 6 mm²', f: '2026-12-21', estado: 'conforme', obra: null });
    const n = S.obras.length;
    pclFac(7001);
    const o = S.obras.at(-1);
    const b = { nuevas: S.obras.length - n, nombre: o.nombre, estado: o.estado, h: S.horas.filter(x => x.obra == o.id).map(x => [x.h, x.ph]), m: S.mats.filter(x => x.obra == o.id).map(x => [x.nom, x.cant, x.pv]), lig: S.pcl.find(x => x.id === 7001).obra === o.id, tab, base: ototLive(o).b, aviso: window.__toasts.at(-1) };
    o.fac = { num: 'F2026-0001' }; pclFac(7001);
    return { a, b, ya: window.__toasts.at(-1) };
  });
  assert.equal(r.a.tab, 'proc'); assert.ok(r.a.abr); assert.match(r.a.t, /horas, materiales y desplazamientos/);
  assert.deepEqual([r.b.nuevas, r.b.nombre, r.b.estado, r.b.lig, r.b.tab], [1, 'Juan Manual', 'Terminada', true, 'term']);
  assert.deepEqual(r.b.h, [[2, 35]]);
  assert.deepEqual(r.b.m, [['Diferencial 40 A', 1, 0], ['Enchufe Schuko', 3, 4], ['Cable 6 mm²', 15, 2]]);
  assert.equal(r.b.base, 70 + 12 + 30); assert.match(r.b.aviso, /1 material sin precio \(a 0 €\)/);
  assert.match(r.ya, /ya tiene la factura F2026-0001/);
  const t = await app.run(() => { tab = 'pcl'; pclv = 'conf'; render(); return document.querySelector('#m').innerText; });
  assert.match(t, /🧾 F2026-0001/); assert.match(t, /⏳ Queda pendiente: Poner la tapa del cuadro/);
  assert.deepEqual(app.errores, []);
});

test('5. lo marcado antes de la v70 recibe la fecha de su checklist', async () => {
  const r = await app.run(() => {
    S.clr.push({ id: 6001, nombre: 'Vieja', f: '2026-11-03', ff: '2026-11-05', estado: 'hecha', pasos: [{ id: 1, t: 'check', txt: 'A', st: 'ok' }, { id: 2, t: 'nota', txt: 'Trabajo realizado', val: 'Cosa' }, { id: 3, t: 'check', txt: 'B', st: '' }, { id: 4, t: 'tarea', txt: 'C', st: 'ok', fh: '2026-12-01' }] });
    delete S.clFhV; seedCl();
    return S.clr.find(x => x.id === 6001).pasos.map(p => p.fh || '');
  });
  assert.deepEqual(r, ['2026-11-05', '2026-11-05', '', '2026-12-01']);
});

test('6. «Ajustar la factura» descuenta lo que no se hizo y suma los extras', async () => {
  const r0 = await app.run(() => {
    usarCl(S.clm.find(m => m.nombre === 'Presupuesto de punto de recarga').id);
    document.querySelector('.ov input[name=cli]').value = 'Ana Ajuste'; document.querySelector('.ov form').requestSubmit();
    const c = S.clr.at(-1), g = t => c.pasos.find(p => p.txt === t);
    g('Cargador').pz = { k: 'pv', pv: 600 }; clQv(c.id, g('Cargador').id, '1');
    g('Protector contra sobretensiones').pz = { k: 'pv', pv: 80 }; clQv(c.id, g('Protector contra sobretensiones').id, '1');
    clPresHacer(c, null);
    const oid = aceptarCore(S.pres.find(x => x.id == c.pres));
    usarCl(clParDe('obra', oid).id, { k: 'obra', id: oid });
    const m = S.clr.at(-1), q = m.pasos.find(p => p.txt.startsWith('Protector contra sobretensiones ·'));
    clSet(m.id, q.id, 'na');
    return { oid, rid: m.id, pid: q.id, imp: q.imp, base: ototLive(obra(oid)).b };
  });
  await app.page.waitForTimeout(50); await app.run(() => document.getElementById('ov-doc')?.remove());
  assert.equal(r0.imp, 80);
  // el porqué actualiza el resumen al momento
  await app.page.fill('#m input[aria-label^="Por qué no se hizo"]', 'Ya tenía uno');
  await app.page.dispatchEvent('#m input[aria-label^="Por qué no se hizo"]', 'change');
  assert.match(await app.page.innerText('#clpp'), /Ya tenía uno/);
  await app.page.click('#clpp button');
  await app.page.fill('.ov [data-xc]', 'Canaleta de más'); await app.page.fill('.ov [data-xp]', '25');
  await app.page.click('.ov [data-a="ok"]');
  const r = await app.run(oid => { const o = obra(oid); return { fl: o.fl.slice(-2).map(l => [l.con, l.pu]), base: ototLive(o).b, tab }; }, r0.oid);
  assert.deepEqual(r.fl, [['No realizado: Protector contra sobretensiones', -80], ['Extra: Canaleta de más', 25]]);
  assert.equal(r.base, r0.base - 80 + 25);
  const t = await app.run(rid => { clOpen = rid; tab = 'chk'; render(); return document.getElementById('clpp').innerText; }, r0.rid);
  assert.match(t, /Factura ajustada \(1 línea\)/);
});

test('7. las fotos van al PDF a tamaño medio', async () => {
  const r = await app.run(async () => {
    const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; const g = c.getContext('2d');
    for (let i = 0; i < 400; i++) { g.fillStyle = `hsl(${i * 7},70%,50%)`; g.fillRect(Math.random() * 2400, Math.random() * 1800, 200, 200); }
    const bl = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.95));
    await fPut(99901, 'v', bl); S.fotos.push({ id: 99901, k: 'o', r: 990, f: '2026-12-01T10:00' });
    const F = await pdfFoto(99901);
    return { pw: F.pw, ph: F.ph, kb: F.b.length / 1024, orig: bl.size / 1024 };
  });
  assert.deepEqual([r.pw, r.ph], [900, 675]); assert.ok(r.kb < r.orig / 3, `${r.kb} KB de ${r.orig} KB`);
  assert.deepEqual(app.errores, []);
});
