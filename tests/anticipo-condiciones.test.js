// Condiciones del presupuesto (aceptado al cobrar el anticipo, cambios aparte) y confirmación del anticipo al cliente.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

test('1. el pie del presupuesto lleva las dos condiciones y se pueden quitar', async () => {
  const r = await app.run(() => {
    S.emp.cond = { ...cond(), ant: 60, cAnt: 1, cMod: 1 };
    const p = { id: 501, num: '2026-0501', cliente: 'Eva Gil', desc: 'Cocina', tel: '600111222', mail: '', dir: 'C/ Luna 1', nif: '', iva: 21, dto: 0, val: 7, estado: 'Pendiente', fecha: hoy(), horas: 0, ph: 35, otros: 0, lin: [{ con: 'Enchufe', cant: 10, pv: 100 }], hl: [], gl: [] };
    S.pres.push(p); syncP(p);
    const t = presDoc(p), msg = presMsg(p, t.t, '');
    S.emp.cond.cAnt = 0; S.emp.cond.cMod = 0; const t2 = presDoc(p);
    S.emp.cond.cAnt = 1; S.emp.cond.cMod = 1;
    return { pie: t.pie, antN: t.antN, msg, pie2: t2.pie, antN2: t2.antN };
  });
  assert.match(r.pie, /se considerará aceptado cuando se reciba el pago del anticipo del 60 % \(726[.,]00 €\)/);
  assert.match(r.pie, /no se reserva fecha de inicio ni se encarga el material/);
  assert.match(r.pie, /se presupuestará y cobrará aparte, una vez aceptado por el cliente/);
  assert.match(r.antN, /Tu aceptación queda confirmada cuando recibamos el anticipo de 726[.,]00 €/);
  assert.match(r.msg, /queda confirmado al recibir el anticipo/);
  assert.doesNotMatch(r.pie2, /se considerará aceptado/); assert.match(r.pie2, /Los trabajos no incluidos expresamente se presupuestarán aparte/);
  assert.equal(r.antN2, undefined);
});

test('2. la obra espera el anticipo y al cobrarlo pide confirmarlo al cliente', async () => {
  const r = await app.run(() => {
    const oid = aceptarCore(S.pres.find(x => x.id === 501)); tab = 'proc'; OBA.add(oid); render();
    const esp = document.querySelector('#m').innerText.includes('Esperando anticipo (60 %)');
    fCob(oid); const fm = document.querySelector('.ov form'); fm.querySelector('[name=i]').value = '726'; fm.requestSubmit();
    return { oid, esp };
  });
  assert.ok(r.esp, 'sale «Esperando anticipo»');
  await app.page.waitForSelector('.ov input[name=fi]');
  const titulo = await app.page.$eval('.ov h3', h => h.textContent);
  assert.equal(titulo, 'Confirmar el anticipo al cliente');
  const s = await app.run((oid) => {
    let url = ''; window.open = u => { url = u; };
    const fm = document.querySelector('.ov form'); fm.querySelector('[name=fi]').value = '2027-01-11'; fm.requestSubmit();
    const o = obra(oid); return { url: decodeURIComponent(url), conf: o.antConf, age: S.age.filter(e => e.obra == oid).map(e => [e.tit, e.f, e.tipo]), esp: document.querySelector('#m').innerText.includes('Esperando anticipo') };
  }, r.oid);
  assert.match(s.url, /^https:\/\/wa\.me\/34600111222/);
  assert.match(s.url, /he recibido el anticipo de 726[.,]00 € del presupuesto P2026-0501 \(Cocina\)/);
  assert.match(s.url, /te reservo el lunes, 11 de enero para empezar/);
  assert.match(s.url, /te lo presupuesto aparte antes de hacerlo/);
  assert.equal(s.conf.fi, '2027-01-11');
  assert.deepEqual(s.age, [['Empezar obra · Eva Gil (Cocina)', '2027-01-11', 'Trabajo']]);
  assert.ok(!s.esp, 'ya no espera el anticipo');
});
