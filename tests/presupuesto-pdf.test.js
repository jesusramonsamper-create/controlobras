// PDF profesional del presupuesto: capítulos numerados, detallado o resumido, anticipo, condiciones, firmas y formato español.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

const mk = res => {
  const p = { id: 9100 + res, num: '2026-91' + res, cliente: 'Cliente Demo', desc: 'Reforma', obj: 'Cambiar la instalación del salón.', tel: '600000000', mail: '', dir: 'C/ Falsa 1', nif: '', iva: 21, dto: 10, val: 7, ant: 50, res, estado: 'Pendiente', fecha: hoy(), horas: 0, ph: 35, otros: 0, trs: ['Salón', 'Mano de obra'],
    lin: [{ con: 'Enchufe', cant: 4, pv: 20, tr: 'Salón' }, { con: 'Punto de luz', cant: 2, pv: 1000, tr: 'Salón' }], hl: [{ h: 8, ph: 30, con: 'Horas de oficial', tr: 'Mano de obra' }], gl: [{ con: 'Desplazamientos', desp: 1, u: 'viaje', cant: 3, pu: 20, imp: 60, tr: 'Mano de obra' }] };
  S.pres.push(p); syncP(p); return p;
};

test('1. detallado: capítulos numerados con cada partida, totales de capítulo, resumen y descuento', async () => {
  const r = await app.run(mk => {
    const p = eval(mk)(0), t = presDoc(p), h = docHtml(t);
    return { ls: t.ls.map(l => [l.n ?? '', l.hd ?? l.con, l.cant ?? '', l.u ?? '', l.imp ?? '']), res: t.res, b: t.b, pb: pbase(p), ant: t.antL, det: t.det, h };
  }, mk.toString());
  assert.deepEqual(r.ls, [
    ['1', 'Salón', '', '', ''], ['1.1', 'Enchufe', 4, 'ud', 80], ['1.2', 'Punto de luz', 2, 'ud', 2000], ['', 'Total capítulo 1', '', '', 2080],
    ['2', 'Mano de obra', '', '', ''], ['2.1', 'Horas de oficial', '', '', 240], ['2.2', 'Desplazamientos', 3, 'viajes', 60], ['', 'Total capítulo 2', '', '', 300],
    ['', 'Descuento 10 %', '', '', -238]
  ]);
  assert.deepEqual(r.res, [['1. Salón', 2080], ['2. Mano de obra', 300]]);
  assert.equal(r.b, r.pb); assert.equal(r.det, 1);
  assert.equal(r.ant[1], 1295.91);
  assert.ok(!/8 h|30,00 €/.test(r.h.replace(/<[^>]+>/g, ' ')), 'precio cerrado: sin horas ni precio por hora');
  for (const s of ['Lugar de la obra', 'Objeto del presupuesto', 'Cambiar la instalación del salón.', '2.000,00 €', 'Total capítulo 1', 'Anticipo al aceptar (50 %)', 'Conforme, el cliente', '<ol>'])
    assert.ok(r.h.includes(s), 'falta: ' + s);
});

test('2. resumido: solo materiales, mano de obra y desplazamientos por capítulo, sin precios unitarios', async () => {
  const r = await app.run(mk => {
    const p = eval(mk)(1), t = presDoc(p), h = docHtml(t);
    return { ls: t.ls.filter(l => l.hd === undefined && !l.st).map(l => [l.n, l.con, l.imp]), h };
  }, mk.toString());
  assert.deepEqual(r.ls, [['1.1', 'Materiales', 2080], ['2.1', 'Mano de obra', 240], ['2.2', 'Desplazamientos (3 viajes)', 60], ['', 'Descuento 10 %', -238]]);
  assert.ok(!r.h.includes('>Precio<'), 'sin columna de precio');
  assert.ok(!/\d h\b/.test(r.h.replace(/<[^>]+>/g, ' ')), 'sin horas');
});

test('3. el PDF descargable se genera con los datos de la empresa y el formulario guarda las opciones', async () => {
  const r = await app.run(async () => {
    Object.assign(S.emp, { mail: 'yo@ejemplo.es', inst: '12-345' });
    const p = S.pres.find(x => x.id === 9100), bl = await pdfBlob(presDoc(p)), s = await bl.text();
    fPres(p.id); const fm = document.querySelector('.ov form');
    fm.querySelector('[name=res]').value = '1'; fm.querySelector('[name=obj]').value = 'Otro objeto'; fm.requestSubmit();
    return { pdf: s.startsWith('%PDF'), inst: s.includes('Instalador autorizado n'), mail: s.includes('yo@ejemplo.es'), cap: s.includes('Total cap'), res: p.res, obj: p.obj, html: empLin(S.emp).join('|') };
  });
  assert.ok(r.pdf && r.inst && r.mail && r.cap);
  assert.equal(r.res, 1); assert.equal(r.obj, 'Otro objeto');
  assert.match(r.html, /Instalador autorizado nº 12-345/); assert.match(r.html, /yo@ejemplo\.es/);
});
