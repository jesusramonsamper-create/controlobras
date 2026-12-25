// Informe para el cliente (v66): 👤/🔒 por paso, gravedad elegida a mano, conclusión, próxima revisión, firmas y PDF.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    seedCl();
    S.obras.push({ id: 950, nombre: 'Cliente Prueba', dir: 'C/ Falsa 1', tel: '600000002', desc: 'Revisión', estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    usarCl(S.clm.find(x => x.nombre === 'Revisión de vivienda y boletín (CIE)').id, { k: 'obra', id: 950 });
    const r = S.clr.at(-1), g = t => r.pasos.find(p => p.txt.startsWith(t));
    g('Resistencia de tierra').val = '21';
    g('Aislamiento: circuito de enchufes').val = '0,3';
    g('Potencia contratada').val = '5,75';
    const a = g('Conexiones sin señales'); a.st = 'mal'; a.val = 'Enchufe de la cocina quemado';
    const b = g('Tapa puesta y circuitos rotulados'); b.st = 'mal'; b.val = 'Sin rotular';
    g('IGA según la potencia').st = 'ok';
    g('Esquema unifilar').st = 'ok';
    save(); render();
  });
});
after(async () => { await app.cerrar(); });

test('1. por defecto las tareas, cantidades, notas y datos del cliente son solo para ti', async () => {
  const r = await app.run(() => {
    const c = S.clr.at(-1), v = t => clCli(c.pasos.find(p => p.txt.startsWith(t)));
    return { tarea: v('Esquema unifilar'), nota: v('Notas'), tit: v('Titular'), check: v('IGA según'), med: v('Resistencia de tierra'), iva: v('Potencia contratada') };
  });
  assert.deepEqual(r, { tarea: false, nota: false, tit: false, check: true, med: true, iva: true });
});

test('2. eliges la gravedad de cada defecto y qué hay que hacer, y el informe los ordena', async () => {
  const pg = app.page;
  await pg.click('#m button[aria-label="Gravedad Leve: Conexiones sin señales de calentamiento"]');
  await pg.click('#m button[aria-label="Gravedad Grave: Tapa puesta y circuitos rotulados"]');
  await pg.click('#m button[aria-label="Gravedad Recomendación: Aislamiento: circuito de enchufes"]');
  await pg.fill('#m input[aria-label="Qué hay que hacer: Tapa puesta y circuitos rotulados"]', 'Rotular el cuadro');
  await pg.dispatchEvent('#m input[aria-label="Qué hay que hacer: Tapa puesta y circuitos rotulados"]', 'change');
  const I = await app.run(() => clInf(S.clr.at(-1)));
  assert.deepEqual(I.defs.map(d => [d.n, d.gr, d.tit]), [[1, 'g', 'Sin rotular'], [2, 'l', 'Enchufe de la cocina quemado'], [3, 'r', 'Aislamiento: circuito de enchufes']]);
  assert.equal(I.defs[0].fix, 'Rotular el cuadro');
  assert.deepEqual(I.cnt, { g: 1, l: 1, r: 1 });
  assert.equal(I.res.t, 'Defectos a corregir: 2');
  assert.match(I.auto, /un defecto grave y un defecto leve/);
  assert.match(I.auto, /una recomendación/);
  assert.deepEqual(I.datos.find(d => d[0] === 'Potencia contratada'), ['Potencia contratada', '5,75 kW'], 'medida sin valor exigido va a datos');
  // volver a tocar la misma gravedad la quita: sale como leve y avisa
  await pg.click('#m button[aria-label="Gravedad Grave: Tapa puesta y circuitos rotulados"]');
  const J = await app.run(() => clInf(S.clr.at(-1)));
  assert.equal(J.sinGr, 1);
  assert.match(await pg.innerText('#m'), /1 defecto sin gravedad: saldrá como leve/);
  await pg.click('#m button[aria-label="Gravedad Grave: Tapa puesta y circuitos rotulados"]');
});

test('3. un punto marcado 🔒 no sale en el informe, ni su defecto', async () => {
  await app.page.click('#m button[aria-label="Sale en el informe del cliente: Conexiones sin señales de calentamiento"]');
  const I = await app.run(() => clInf(S.clr.at(-1)));
  assert.ok(!I.defs.some(d => /cocina/.test(d.tit)));
  assert.ok(!I.comp.some(x => /Conexiones sin/.test(x.txt || '')));
  assert.equal(I.res.t, 'Defectos a corregir: 1');
  await app.page.click('#m button[aria-label="Solo para ti, no sale en el informe: Conexiones sin señales de calentamiento"]');
  assert.equal((await app.run(() => clInf(S.clr.at(-1)))).defs.length, 3);
});

test('4. conclusión a mano, próxima revisión y firmas salen en el informe y en el PDF', async () => {
  await app.page.selectOption('#m select[aria-label="Próxima revisión recomendada"]', '2');
  await app.page.fill('#m textarea[aria-label="Conclusión del informe"]', 'Conclusión escrita por mí.');
  await app.page.dispatchEvent('#m textarea[aria-label="Conclusión del informe"]', 'change');
  const r = await app.run(async () => {
    const c = S.clr.at(-1);
    c.firma = { n: 'Cliente Prueba', f: '2026-12-24', w: 600, h: 240, s: [[[10, 10], [200, 100]]] };
    S.emp.firmaT = { n: 'Yo', f: '2026-12-24', w: 600, h: 240, s: [[[10, 50], [300, 60]]] };
    clPdf(c.id);
    const txt = document.getElementById('ov-doc').innerText, svg = document.querySelectorAll('#ov-doc svg polyline').length;
    document.getElementById('ov-doc').remove();
    const t = { inf: clInf(c), pro: 1, ck: 1, tit: 'INFORME', num: c.inum, f: c.f, c: { nombre: c.cli, dir: c.dir }, meta: [['Número', c.inum], ['Fecha', c.f]], ls: [], b: 0, iva: 0, irpf: 0, t: 0 };
    const b = await pdfBlob(t), s = await b.text();
    return { txt, svg, inum: c.inum, pdf: s.slice(0, 8), pdfTxt: s, name: nameDoc(t), prox: clProxTxt(c), y: c.f.slice(0, 4) };
  });
  assert.match(r.inum, /^INF-\d{4}-0001$/);
  assert.match(r.txt, /Conclusión escrita por mí\./);
  assert.match(r.txt, new RegExp('Próxima revisión recomendada\\s+Diciembre de ' + (+r.y + 2) + '|' + r.prox));
  assert.match(r.txt, /Recibí, el cliente: Cliente Prueba/);
  assert.equal(r.svg, 2, 'las dos firmas');
  assert.equal(r.pdf, '%PDF-1.4');
  for (const q of ['Defectos a corregir: 2', 'MEDICIONES', 'Conclusi', 'Rotular el cuadro', 'RECIB']) assert.ok(r.pdfTxt.includes(q), q);
  assert.match(r.name, /^Informe_INF_/);
  assert.deepEqual(app.errores, []);
});

test('5. en el modelo se puede elegir si un paso sale en el informe', async () => {
  const r = await app.run(() => {
    const m = S.clm.find(x => x.nombre === 'Revisión de vivienda y boletín (CIE)'), i = m.pasos.findIndex(p => p.t === 'tarea');
    fPaso(m, i, () => {});
    const ops = [...document.querySelectorAll('.ov select')].at(-1);
    return [...ops.options].map(o => o.textContent);
  });
  assert.deepEqual(r, ['Lo normal para este tipo de paso', '👤 Sí, sale en el informe', '🔒 No, solo para mí']);
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
});

test('6. al actualizar, los modelos sin tocar se cambian guardando id, pasos y precios; los tuyos se quedan', async () => {
  const m = await app.run(() => {
    const M = CL2.find(x => x.n === 'Furgoneta y herramienta'), b = clBuild(M);
    b.id = 4242; b.pasos[1].id = 9191;
    const iguala = clSig(b) === CL_V3['furgoneta y herramienta']; // la furgoneta no cambia de textos
    const ed = { id: 77, nombre: 'Revisión de comunidad', cat: 'Revisiones', pdf: true, pasos: [{ id: 5001, t: 'check', txt: 'Mi punto propio' }] };
    S.clm = [b, ed, { id: 1, nombre: 'Mi modelo', pasos: [] }]; S.clmV = 3;
    seedCl();
    const f = S.clm.filter(x => x.nombre === 'Furgoneta y herramienta');
    return { iguala, n: f.length, id: f[0].id, pid: f[0].pasos[1].id, mio: S.clm.some(x => x.nombre === 'Mi modelo'), tuya: S.clm.some(x => x.nombre === 'Revisión de comunidad (tuya)' && x.id === 77), total: S.clm.length, v: S.clmV };
  });
  assert.ok(m.iguala, 'la firma de la furgoneta es la de antes');
  assert.deepEqual([m.n, m.id, m.pid, m.mio, m.tuya, m.total, m.v], [1, 4242, 9191, true, true, 25, 4]);
});

test('7. desde la v68: precios guardados se conservan y los modelos renombrados guardan su id', async () => {
  const r = await app.run(() => {
    const viejo = { id: 300, nombre: 'Presupuesto de vivienda', cat: 'Presupuestos', pasos: [{ id: 301, t: 'cant', txt: 'Enchufe 16 A', pz: { pf: 25 } }] };
    const ve = { id: 310, nombre: 'Punto de recarga VE', cat: 'Presupuestos', pasos: [{ id: 311, t: 'cant', txt: 'Cargador', pz: { pv: 600 } }] };
    const a = CL_V3['presupuesto de vivienda'], b = CL_V3['punto de recarga ve'];
    CL_V3['presupuesto de vivienda'] = clSig(viejo); CL_V3['punto de recarga ve'] = clSig(ve);
    S.clm = [viejo, ve]; S.clmV = 3; seedCl(); CL_V3['presupuesto de vivienda'] = a; CL_V3['punto de recarga ve'] = b;
    const m = S.clm.find(x => x.nombre === 'Presupuesto de vivienda'), p = m.pasos.find(x => x.txt === 'Enchufe 16 A');
    const v = S.clm.find(x => x.nombre === 'Presupuesto de punto de recarga'), q = v.pasos.find(x => x.txt === 'Cargador');
    return { id: m.id, pid: p.id, pz: p.pz, dup: S.clm.filter(x => x.nombre.startsWith('Presupuesto de vivienda')).length, ve: [v.id, q.id, q.pz.pv], viejoVe: S.clm.some(x => x.nombre === 'Punto de recarga VE') };
  });
  assert.deepEqual(r, { id: 300, pid: 301, pz: { pf: 25 }, dup: 1, ve: [310, 311, 600], viejoVe: false });
});

test('8. los modelos van por parejas y son coherentes con el informe', async () => {
  const r = await app.run(() => {
    S.clm = []; delete S.clmV; delete S.clmInit; delete S.clmXls; seedCl();
    const by = n => S.clm.find(m => m.nombre === n);
    const parejas = {};
    S.clm.filter(m => m.par && m.par !== 'def').forEach(m => (parejas[m.par] = [...(parejas[m.par] || []), m.t]));
    Object.keys(parejas).forEach(k => (parejas[k] = parejas[k].sort().join('+')));
    const malPdf = S.clm.filter(m => (m.t === 'pres' || m.t === 'yo') === !!m.pdf).map(m => m.nombre);
    const presCheckDiseno = S.clm.flatMap(m => m.pasos.filter(p => p.t === 'check' && /^(Prever|Diseñar|Dejar)/.test(p.txt)));
    const viejos = S.clm.flatMap(m => m.pasos.filter(p => /^Defectos (graves|leves)|^Lo urgente|^Reparaciones urgentes|^Mejoras recomendadas|Recibe la obra|^Fecha para revisión/.test(p.txt)).map(p => m.nombre + ': ' + p.txt));
    const notaCli = n => by(n).pasos.filter(p => p.t === 'nota' && p.yo === 0).map(p => p.txt);
    const cantMont = S.clm.filter(m => m.t !== 'pres').flatMap(m => m.pasos.filter(p => p.t === 'cant'));
    const solo = S.clm.filter(m => m.solo).map(m => m.nombre).sort();
    const revs = S.clm.filter(m => m.t === 'rev').map(m => m.nombre).sort();
    return { parejas, malPdf, presCheckDiseno: presCheckDiseno.length, viejos, rep: notaCli('Reparación y verificación de avería'), maq: notaCli('Reparación y prueba de máquina'), cantMont: cantMont.length, solo, revs, def: by('Reparación de defectos y verificación').t };
  });
  assert.deepEqual(r.parejas, { viv: 'mont+pres', ve: 'mont+pres', loc: 'mont+pres', cli: 'mont+pres', cua: 'mont+pres', com: 'mont+pres', ave: 'mont+pres', maq: 'mont+pres' });
  assert.deepEqual(r.malPdf, [], 'presupuestos y los tuyos sin informe; montajes y revisiones con informe');
  assert.equal(r.presCheckDiseno, 0);
  assert.deepEqual(r.viejos, []);
  assert.deepEqual(r.rep, ['Causa de la avería', 'Trabajo realizado']);
  assert.deepEqual(r.maq, ['Causa de la avería', 'Trabajo realizado y piezas cambiadas']);
  assert.equal(r.cantMont, 0, 'las cantidades solo van en los presupuestos');
  assert.deepEqual(r.solo, ['Furgoneta y herramienta', 'Primera visita', 'Seguridad antes de trabajar']);
  assert.deepEqual(r.revs, ['Mantenimiento industrial', 'Revisión de comunidad', 'Revisión de vivienda y boletín (CIE)']);
  assert.equal(r.def, 'mont');
});

test('9. las checklists solo para ti no tienen informe ni iconos', async () => {
  const r = await app.run(() => {
    const n = S.clr.length;
    usarCl(S.clm.find(m => m.nombre === 'Furgoneta y herramienta').id);
    if (S.clr.length !== n + 1) return 'pidió cliente';
    const t = document.querySelector('#m').innerText;
    return { pdf: t.includes('📄 PDF'), card: t.includes('Informe para el cliente'), ico: !!document.querySelector('#m button[aria-label^="Sale en el informe"]') };
  });
  assert.deepEqual(r, { pdf: false, card: false, ico: false });
});
