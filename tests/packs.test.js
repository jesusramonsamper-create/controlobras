// Packs del almacén con horas de trabajo: se crean, se editan y se añaden a presupuestos y obras.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => {
  app = await abrirApp(); await app.reset();
  await app.run(() => {
    S.emp.tarifa = 40;
    S.pres.push({ id: 10, num: 'P-1', cliente: 'Cliente prueba', estado: 'Pendiente', fecha: hoy(), iva: 21, horas: 0, ph: 40, otros: 0, lin: [], hl: [], gl: [] });
    S.obras.push({ id: 20, nombre: 'Obra prueba', estado: 'En Proceso', iva: 21, pres: 0 });
    tab = 'stock'; render();
  });
});
after(async () => { await app.cerrar(); });

const enviar = async vals => {
  for (const [k, v] of Object.entries(vals)) await app.page.fill(`.ov form [name="${k}"]`, String(v));
  await app.page.click('.ov form button.btn.p');
};

test('1. un pack puede llevar horas de trabajo además de materiales', async () => {
  await app.run(() => fPacks());
  await app.page.click('[data-a="new"]');
  await enviar({ n: 'Punto de luz' });
  // material del almacén
  await app.page.click('[data-a="st"]');
  await app.page.fill('.ov form .bq', 'cable'); await app.page.click('.ov form .bi');
  await app.page.fill('.ov form [name="c"]', '6'); await app.page.click('.ov form button.btn.p');
  // horas
  await app.page.click('[data-a="hr"]');
  await enviar({ h: '0.5', con: 'Montaje y conexionado' });
  // + suma media hora
  await app.page.click('.ln[data-i="1"] [data-a="+"]');
  const r = await app.run(() => ({ it: S.packs[0].items, txt: document.querySelector('.ov:last-of-type .box').innerText }));
  assert.deepEqual(r.it, [{ mid: 1, cant: 6 }, { hr: 1, cant: 1, ph: 40, con: 'Montaje y conexionado' }]);
  assert.match(r.txt, /Montaje y conexionado/); assert.match(r.txt, /horas de trabajo/);
  assert.match(r.txt, /Total del pack: 1 h de trabajo · 100[.,]00/);   // 6 × 10 € + 1 h × 40 €
  await app.page.click('[data-a="ok"]');
  const l = await app.run(() => document.querySelector('.ov .box').innerText);
  assert.match(l, /1 h ⏱️ Montaje y conexionado/); assert.match(l, /6 × Cable 2,5/);
  await app.run(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
});

test('2. al añadirlo a un presupuesto, las horas van como horas de trabajo', async () => {
  await app.run(() => { packAdd(10, S.packs[0].id, 2); packAdd(10, S.packs[0].id, 1); });
  const r = await app.run(() => { const p = S.pres.find(x => x.id === 10); return { lin: p.lin.map(l => [l.mid, l.cant]), hl: p.hl.map(h => [h.h, h.ph, h.con]), horas: p.horas, base: pbase(p), t: window.__toasts.at(-1) }; });
  assert.deepEqual(r.lin, [[1, 18]]);
  assert.deepEqual(r.hl, [[3, 40, 'Montaje y conexionado']]);
  assert.equal(r.horas, 3); assert.equal(r.base, 300);
  assert.match(r.t, /2 línea\(s\) añadidas/);
});

test('3. al añadirlo a una obra, las horas se apuntan en la obra', async () => {
  await app.run(() => packAddObra(20, S.packs[0].id, 1));
  const r = await app.run(() => ({ h: S.horas.filter(h => h.obra === 20).map(h => [h.h, h.ph, h.des]), m: S.mats.filter(m => m.obra === 20).map(m => [m.mid, m.cant]), stock: stk(1).cantidad }));
  assert.deepEqual(r.h, [[1, 40, 'Pack Punto de luz: Montaje y conexionado']]);
  assert.deepEqual(r.m, [[1, 6]]); assert.equal(r.stock, 94);
  assert.deepEqual(app.errores, []);
});
