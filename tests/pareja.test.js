// Parejas de checklists (v69): 1️⃣ presupuesto y 2️⃣ montaje y verificación; las revisiones dan su reparación de defectos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); await app.run(() => seedCl()); });
after(async () => { await app.cerrar(); });

test('1. del presupuesto a la obra: el montaje trae lo presupuestado y los datos del presupuesto', async () => {
  const r = await app.run(() => {
    usarCl(S.clm.find(m => m.nombre === 'Presupuesto de punto de recarga').id);
    document.querySelector('.ov input[name=cli]').value = 'Rosa Prueba';
    document.querySelector('.ov input[name=dir]').value = 'C/ Inventada 5';
    document.querySelector('.ov form').requestSubmit();
    const c = S.clr.at(-1), g = t => c.pasos.find(p => p.txt === t);
    clVal(c.id, g('Modelo de coche').id, 'Coche de prueba');
    clVal(c.id, g('Potencia del cargador').id, '7,4 kW');
    g('Cargador').pz = { k: 'pv', pv: 600 }; clQv(c.id, g('Cargador').id, '1');
    g('Línea hasta la plaza').pz = { k: 'pv', pv: 9 }; clQv(c.id, g('Línea hasta la plaza').id, '25');
    g('Protector contra sobretensiones').pz = { k: 'pv', pv: 80 }; clQv(c.id, g('Protector contra sobretensiones').id, '1');
    clPresHacer(c, null);
    document.getElementById('ov-doc')?.remove();
    const p = S.pres.find(x => x.id == c.pres), oid = aceptarCore(p);
    tab = 'proc'; render();
    const antes = clLista('obra', oid);
    return { oid, antes, sinPres: clLista('pres', p.id).includes('▶ Empezar') };
  });
  assert.match(r.antes, /▶ Empezar: Montaje y verificación de punto de recarga/);
  await app.run(oid => { const m = clParDe('obra', oid); usarCl(m.id, { k: 'obra', id: oid }); }, r.oid);
  const m = await app.run(() => {
    const c = S.clr.at(-1), i = c.pasos.findIndex(p => p.txt === 'Lo presupuestado' && p.t === 'sec');
    return {
      nombre: c.nombre, t: c.t, sec0: c.pasos[0].txt, i, secAntes: c.pasos.slice(1, i).some(p => p.t === 'sec'),
      pp: c.pasos.filter(p => p.pp).map(p => [p.txt, p.ref || '']),
      coche: c.pasos.find(p => p.txt === 'Modelo de coche').val, pot: c.pasos.find(p => p.txt === 'Potencia del cargador').val,
      cli: c.pasos.find(p => p.cf === 'cliente').val, otra: clParDe('obra', c.link.id)
    };
  });
  assert.equal(m.nombre, 'Montaje y verificación de punto de recarga'); assert.equal(m.t, 'mont');
  assert.equal(m.sec0, 'Datos'); assert.ok(m.i > 0 && !m.secAntes, 'va justo después de los datos');
  assert.deepEqual(m.pp, [['Cargador · 1 ud', 'Material y trabajo'], ['Línea hasta la plaza · 25 m', 'Material y trabajo'], ['Protector contra sobretensiones · 1 ud', 'Material y trabajo']]);
  assert.deepEqual([m.coche, m.pot, m.cli], ['Coche de prueba', '7,4 kW', 'Rosa Prueba']);
  assert.equal(m.otra, null, 'ya empezado: no lo vuelve a proponer');
  // marcar hecho y no aplica con su porqué
  await app.page.waitForTimeout(50); await app.run(() => document.getElementById('ov-doc')?.remove());
  await app.page.click('#m button[aria-label="Cargador · 1 ud: hecho"]');
  await app.page.click('#m button[aria-label="Protector contra sobretensiones · 1 ud: no aplica"]');
  await app.page.fill('#m input[aria-label^="Por qué no se hizo"]', 'Ya tenía uno');
  await app.page.dispatchEvent('#m input[aria-label^="Por qué no se hizo"]', 'change');
  await app.run(() => render());
  const t = await app.page.innerText('#m');
  assert.match(t, /Lo presupuestado: 1 de 3 hecho/);
  assert.match(t, /Cambios para revisar antes de facturar:\s*Protector contra sobretensiones · 1 ud\s+Ya tenía uno/);
  await app.run(() => clPdf(S.clr.at(-1).id));
  const doc = await app.run(() => document.getElementById('ov-doc').innerText);
  assert.doesNotMatch(doc, /Lo presupuestado|Ya tenía uno/, 'es solo para ti');
  assert.match(doc, /Coche de prueba/);
  await app.run(() => document.getElementById('ov-doc')?.remove());
});

test('2. de la revisión a la reparación: «Defectos a corregir» con las medidas que fallaron', async () => {
  await app.page.waitForTimeout(50);
  const r = await app.run(() => {
    document.getElementById('ov-doc')?.remove();
    S.obras.push({ id: 970, nombre: 'Pedro Prueba', dir: 'C/ Ficticia 3', tel: '600000004', desc: 'Revisión', estado: 'En Proceso', iva: 21, irpf: 0, fecha: hoy(), cobros: [], fac: null });
    usarCl(S.clm.find(x => x.nombre === 'Revisión de vivienda y boletín (CIE)').id, { k: 'obra', id: 970 });
    const v = S.clr.at(-1), g = t => v.pasos.find(p => p.txt.startsWith(t));
    const a = g('Conexiones sin señales'); a.st = 'mal'; a.val = 'Enchufe quemado'; a.gr = 'g'; a.fix = 'Cambiar el enchufe';
    const b = g('Aislamiento: circuito de enchufes'); b.val = '0,2'; b.gr = 'g'; b.fix = 'Buscar y reparar la derivación';
    const c = g('Protección contra sobretensiones'); c.st = 'mal'; c.gr = 'r';
    clPdf(v.id); document.getElementById('ov-doc')?.remove();
    const D = clInf(v).defs;
    clRepHacer(v, D.filter(d => d.gr === 'g').map(d => ({ con: d.fix, cant: 1, pv: 50, tr: 'Reparación de defectos', rep: v.id, def: d.id })), null);
    document.getElementById('ov-doc')?.remove();
    const p = S.pres.find(x => x.id == v.presRep), oid = aceptarCore(p);
    const m = clParDe('obra', oid);
    return { oid, m: m && m.nombre, inum: v.inum };
  });
  assert.equal(r.m, 'Reparación de defectos y verificación');
  await app.run(oid => { usarCl(clParDe('obra', oid).id, { k: 'obra', id: oid }); }, r.oid);
  const m = await app.run(() => {
    const c = S.clr.at(-1), i = c.pasos.findIndex(p => p.txt === 'Defectos a corregir');
    return { i, pasos: c.pasos.slice(i + 1).filter(p => ['check', 'medida', 'dato'].includes(p.t)).slice(0, 4).map(p => [p.t, p.txt, p.val || p.ref || '', p.mn ?? null]), pp: c.pasos.some(p => p.pp) };
  });
  assert.ok(m.i > 0); assert.equal(m.pp, false);
  assert.equal(m.pasos[0][0], 'dato'); assert.match(m.pasos[0][2], new RegExp('^' + r.inum));
  assert.deepEqual(m.pasos[1], ['check', 'Conexiones sin señales de calentamiento', 'Corregido: Cambiar el enchufe (estaba: Enchufe quemado)', null]);
  assert.deepEqual(m.pasos[2].slice(0, 2), ['check', 'Aislamiento: circuito de enchufes']);
  assert.deepEqual([m.pasos[3][0], m.pasos[3][1], m.pasos[3][3]], ['medida', 'Aislamiento: circuito de enchufes (medida nueva)', 0.5]);
  // corregido y medido de nuevo: sale en el informe como correcto
  await app.run(() => {
    const c = S.clr.at(-1), g = t => c.pasos.find(p => p.txt === t);
    g('Conexiones sin señales de calentamiento').st = 'ok'; g('Aislamiento: circuito de enchufes').st = 'ok';
    g('Aislamiento: circuito de enchufes (medida nueva)').val = '250';
    save();
  });
  await app.page.waitForTimeout(50); await app.run(() => { document.getElementById('ov-doc')?.remove(); clPdf(S.clr.at(-1).id); });
  const doc = await app.run(() => document.getElementById('ov-doc').innerText);
  assert.match(doc, /Todo correcto/);
  assert.match(doc, /Informe de la revisión\s+INF-/);
  assert.match(doc, /Aislamiento: circuito de enchufes \(medida nueva\)\s+250 MΩ/);
  await app.run(() => document.getElementById('ov-doc')?.remove());
});

test('3. la lista de modelos va por trabajos y dice el papel de cada uno', async () => {
  const [t, secs] = await app.run(() => { tab = 'chk'; clOpen = null; clv = 'mod'; render(); return [document.querySelector('#m').innerText, [...document.querySelectorAll('#m .sec')].map(x => x.textContent)]; });
  assert.deepEqual(secs, ['Vivienda', 'Recarga de coche', 'Locales', 'Climatización', 'Cuadros industriales', 'Comunidades', 'Averías', 'Máquinas', 'Revisiones', 'Para ti']);
  assert.match(t, /Presupuesto de vivienda\s+1️⃣ Presupuesto · \d+ pasos · 📝 crea presupuesto/);
  assert.match(t, /Montaje y verificación de vivienda\s+2️⃣ Montaje y verificación · \d+ pasos · 📄 informe para el cliente/);
  assert.match(t, /Revisión de comunidad\s+🔍 Revisión/);
});
