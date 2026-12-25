// Instalación eléctrica de la obra: la app de cuadros integrada (cuadros.html en un iframe).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

const marco = async () => {
  const h = await app.page.waitForSelector('.cuadw iframe');
  const f = await h.contentFrame();
  await f.waitForFunction(() => window.__app && document.body.classList.contains('embed'));
  return f;
};

test('1. crear la instalación desde la obra, añadir circuitos y guardarla en la obra', async () => {
  await app.run(() => {
    S.emp.tel = '600000000';
    S.obras.push({ id: 900, nombre: 'Ana Pérez', dir: 'C/ Mayor 1, Teruel', tel: '611', nif: '12345678Z', desc: 'Reforma vivienda', pres: 0, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    tab = 'proc'; OBA.add(900); ABR.add('e900'); render();
  });
  const txt = await app.run(() => document.getElementById('m').innerText);
  assert.match(txt, /Instalación eléctrica · sin crear/);
  await app.page.click('text=⚡ Crear instalación');
  const f = await marco();
  // Al ser nueva, se abre el diálogo de plantillas con los datos de la obra ya puestos
  await f.waitForFunction(() => document.getElementById('pdlg').open);
  const d = await f.evaluate(() => ({ t: __app.st.titular, e: __app.st.empl, i: __app.st.inst, g: getComputedStyle(document.getElementById('pguard')).display, b: document.getElementById('bproj').textContent }));
  assert.deepEqual(d, { t: 'Ana Pérez', e: 'C/ Mayor 1, Teruel', i: 'Reforma vivienda', g: 'none', b: 'Plantillas' });
  await f.click('#pdlg [data-t="basica"]');
  await f.evaluate(() => document.getElementById('pdlg').open && document.getElementById('pdlg').close());
  await f.selectOption('#qtipo', 'C9');
  await f.click('#qadd');
  await app.page.waitForFunction(() => cuadDe(900) && cuadDe(900).r.circuitos >= 5);
  await app.page.waitForTimeout(700);
  const r = await app.run(() => { const c = cuadDe(900); return { n: S.cuad.length, tit: c.p.titular, circ: c.r.circuitos, mat: c.mat.length, pot: c.r.potenciaMax > 0, logo: 'logo' in c.p }; });
  assert.equal(r.n, 1); assert.equal(r.tit, 'Ana Pérez'); assert.ok(r.circ >= 5); assert.ok(r.mat > 3); assert.ok(r.pot); assert.equal(r.logo, false);
  // La app independiente no se toca: en modo integrado no escribe sus proyectos en el navegador
  const ls = await f.evaluate(() => Object.keys(localStorage).filter(k => /^cuadros-app-(p-|indice)/.test(k)).length);
  assert.equal(ls, 0);
  await app.page.click('.cuadb [data-a="v"]');
  const t2 = await app.run(() => ({ capa: !!document.querySelector('.cuadw'), m: document.getElementById('m').innerText }));
  assert.equal(t2.capa, false);
  assert.match(t2.m, /Circuitos/);
});

test('2. reabrir carga el mismo proyecto y los cambios siguen guardándose', async () => {
  const antes = await app.run(() => cuadDe(900).r.circuitos);
  await app.page.click('text=⚡ Abrir instalación');
  const f = await marco();
  await f.waitForFunction(n => __app.st.devs.filter(d => d.tipo === 'pia' || d.tipo === 'rcbo').length === n, antes);
  assert.equal(await f.evaluate(() => document.getElementById('pdlg').open), false);
  await f.click('#qadd');
  await app.page.waitForFunction(n => cuadDe(900).r.circuitos === n + 1, antes);
  await app.page.click('.cuadb [data-a="v"]');
  assert.equal(await app.run(() => S.cuad.length), 1);
});

test('3. plantillas propias: se guardan en ControlObras y aparecen al abrir otra obra', async () => {
  await app.page.click('text=⚡ Abrir instalación');
  let f = await marco();
  await f.waitForFunction(() => __app.st.titular === 'Ana Pérez');
  await f.click('#bproj'); await f.click('#tsave');
  await app.page.waitForFunction(() => S.cuadTpl.length === 1);
  await app.page.click('.cuadb [data-a="v"]');
  await app.run(() => { S.obras.push({ id: 901, nombre: 'Luis', dir: 'C/ B', desc: '', pres: 0, estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null }); OBA.add(901); ABR.add('e901'); render(); abrirCuad(901); });
  f = await marco();
  await f.waitForFunction(() => document.getElementById('pdlg').open && document.querySelector('[data-tn]'));
  await f.click('[data-tn]');
  await f.waitForFunction(() => __app.st.titular === 'Luis');
  await app.page.waitForFunction(() => cuadDe(901) && cuadDe(901).p.titular === 'Luis' && cuadDe(901).r.circuitos === cuadDe(900).r.circuitos);
  await app.page.click('.cuadb [data-a="v"]');
});

test('4. material a preparar y borrado con la obra', async () => {
  const r = await app.run(() => {
    cuadMat(900); const o = obra(900), n = o.chk.filter(c => c.t === 'mat').length;
    cuadMat(900); const n2 = o.chk.length;
    const cab = o.chk.find(c => c.u === 'm');
    delCuad(901); const q = S.cuad.length;
    delObra(900);
    return { n, n2, cab: !!cab, q, fin: S.cuad.length, sync: typeof S.cuad[0] };
  });
  assert.ok(r.n > 3); assert.equal(r.n2, r.n); assert.ok(r.cab); assert.equal(r.q, 1); assert.equal(r.fin, 0);
  assert.deepEqual(app.errores, []);
});

test('5. presupuesto: crear la instalación y al volver se guarda la vista frontal para el PDF', async () => {
  await app.run(() => {
    S.pres.push({ id: 700, num: 7, cliente: 'Marta Gil', desc: 'Vivienda nueva', dir: 'C/ Sol 3', tel: '622', nif: '', iva: 10, dto: 0, estado: 'Pendiente', fecha: hoy(), horas: 0, ph: 35, otros: 0, lin: [], hl: [], gl: [] });
    tab = 'pres'; PRA.add(700); ABR.add('ep700'); render();
  });
  assert.match(await app.run(() => document.getElementById('m').innerText), /Instalación eléctrica · sin crear/);
  await app.page.click('text=⚡ Crear instalación');
  const f = await marco();
  await f.waitForFunction(() => document.getElementById('pdlg').open && __app.st.titular === 'Marta Gil');
  await f.click('#pdlg [data-t="basica"]');
  await f.evaluate(() => { const d = document.getElementById('pdlg'); if (d.open) d.close(); });
  await f.click('#qadd');
  await app.page.waitForFunction(() => cuadDeP(700) && cuadDeP(700).r.circuitos >= 6);
  await app.page.click('.cuadb [data-a="v"]');
  await app.page.waitForFunction(() => !document.querySelector('.cuadw'));
  const r = await app.run(() => { const c = cuadDeP(700); return { fj: !!c.fj, kb: Math.round(c.fj.img.length / 1024), w: c.fj.w, obra: c.obra, txt: document.getElementById('m').innerText }; });
  assert.equal(r.fj, true); assert.ok(r.w > 500); assert.equal(r.obra, undefined);
  assert.ok(r.kb < 400, 'vista frontal de ' + r.kb + ' KB');
  assert.match(r.txt, /vista frontal del cuadro irá en el PDF/);
});

test('6. material del cuadro → líneas del presupuesto, con el almacén y sin duplicar', async () => {
  const r = await app.run(() => {
    const c = cuadDeP(700), m = c.mat.find(x => x.u === 'm');
    S.cuadVin[cuadMKey(m)] = { mid: 1 };               // el cable se corresponde con «Cable 2,5» del almacén
    cuadMatDlg('pres', 700);
    const ov = document.getElementById('ov-cmat'), txt = ov.innerText;
    ov.querySelector('[data-a="p"]').click();
    const p = S.pres.find(x => x.id == 700), n1 = p.lin.length;
    cuadMatDlg('pres', 700); document.querySelector('#ov-cmat [data-a="p"]').click();
    return { n: c.mat.length, n1, n2: p.lin.length, alm: p.lin.filter(l => l.mid == 1).length, txt: /Faltan|Hay/.test(txt), base: pbase(p) > 0 };
  });
  assert.equal(r.n1, r.n); assert.equal(r.n2, r.n); assert.equal(r.alm, 1); assert.ok(r.txt); assert.ok(r.base);
});

test('7. PDF y enlace del presupuesto: solo la vista frontal del cuadro', async () => {
  const r = await app.run(async () => {
    const p = S.pres.find(x => x.id == 700), t = presDoc(p), h = docHtml(t), blob = await pdfBlob(t), txt = await blob.text();
    pdfPres(700); const vis = !!document.querySelector('#ov-doc .dc-fr img'); document.querySelectorAll('#ov-doc').forEach(x => x.remove());
    const sinFr = docHtml(presDoc(S.pres.find(x => x.id == 700) && { ...p, id: -1 }));
    return { fr: !!t.fr, h: h.includes('Vista frontal del cuadro eléctrico'), uf: /unifilar|Lista de materiales/i.test(h.split('dc-fr')[1] || ''), im2: txt.includes('/Im2'), kb: Math.round(blob.size / 1024), pages: (txt.match(/\/Type \/Page /g) || []).length, vis, sinFr: sinFr.includes('dc-fr') };
  });
  assert.deepEqual({ fr: r.fr, h: r.h, uf: r.uf, im2: r.im2, vis: r.vis, sinFr: r.sinFr }, { fr: true, h: true, uf: false, im2: true, vis: true, sinFr: false });
  assert.ok(r.pages >= 2); assert.ok(r.kb < 600, 'PDF de ' + r.kb + ' KB');
});

test('8. al aceptar, la instalación pasa a la obra con lo presupuestado y el almacén no se toca', async () => {
  const r = await app.run(() => {
    const st0 = stk(1).cantidad, p = S.pres.find(x => x.id == 700), cab = p.lin.find(l => l.mid == 1).cant;
    const oid = aceptarCore(p), c = cuadDe(oid);
    return { oid, c: !!c, pres: cuadDeP(700), fj: c && c.fj, base: c && c.base && c.base.cnt.circ.length, circ: c && c.r.circuitos, stock: r2(st0 - stk(1).cantidad) === 0 && cab > 0, ex: cuadExtras(obra(oid)) };
  });
  assert.equal(r.c, true); assert.equal(r.pres, undefined); assert.equal(r.fj, undefined);
  assert.equal(r.base, r.circ); assert.equal(r.stock, true); assert.equal(r.ex, null);
  app.oid = r.oid;
});

test('9. extras: un circuito y puntos nuevos en la obra se avisan y pasan a la factura una sola vez', async () => {
  const oid = app.oid;
  await app.run(id => { tab = 'proc'; OBA.add(id); ABR.add('e' + id); render(); abrirCuad(id); }, oid);
  const f = await marco();
  await f.waitForFunction(() => __app.st.titular === 'Marta Gil' && !document.getElementById('pdlg').open);
  await f.selectOption('#qtipo', 'C9'); await f.click('#qadd');
  await f.evaluate(() => { const P = __app.st.plans && __app.st.plans[0]; if (P) { P.items.push({ id: 'px1', t: 'ench', x: 1, y: 1, r: 0, cir: '' }, { id: 'px2', t: 'ench', x: 2, y: 1, r: 0, cir: '' }); } });
  await f.click('#qadd');
  await app.page.waitForFunction(id => { const e = cuadExtras(obra(id)); return e && e.circ.length === 2 && e.pts.length === 1; }, oid);
  await app.page.click('.cuadb [data-a="v"]');
  const t1 = await app.run(() => document.getElementById('m').innerText);
  assert.match(t1, /Cambios sobre lo presupuestado/); assert.match(t1, /Pasar 4 extras a la factura/);
  await app.run(id => cuadExtrasFac(id), oid);
  await app.page.$$eval('.ov form input[type="number"]', ins => ins.forEach((i, k) => { i.value = String(100 + k); }));
  await app.page.click('.ov form button.p');
  const r = await app.run(id => { const o = obra(id), e = cuadExtras(o); return { fl: o.fl.filter(l => l.cx).map(l => [l.cx.slice(0, 2), l.cant]), pend: e.pend, txt: document.getElementById('m').innerText, b: ototLive(o).b > o.pres }; }, oid);
  assert.equal(r.fl.length, 3); assert.deepEqual(r.fl[2], ['p:', 2]); assert.equal(r.pend, 0); assert.ok(r.b);
  assert.match(r.txt, /Extras ya pasados a la factura/);
});

test('10. almacén: lo que falta para la obra y vínculos recordados', async () => {
  const r = await app.run(id => {
    cuadMatDlg('obra', id); const ov = document.getElementById('ov-cmat'), falta = /Faltan/.test(ov.innerText);
    const sel = ov.querySelector('select[data-i]'); sel.value = '1'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    const vin = Object.values(S.cuadVin).filter(v => v.mid === 1).length;
    document.querySelector('#ov-cmat [data-a="w"]').click(); const lista = [...document.querySelectorAll('.ov pre')].map(x => x.textContent).join('');
    document.querySelectorAll('.ov').forEach(x => x.remove());
    return { falta, vin, lista: lista.startsWith('🛒 Material para Marta Gil') };
  }, app.oid);
  assert.deepEqual(r, { falta: true, vin: 2, lista: true });
  assert.deepEqual(app.errores, []);
});
