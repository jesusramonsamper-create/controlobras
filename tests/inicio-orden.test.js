// Inicio: ordenar los recuadros con flechas, ocultarlos y restablecer.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

const tiles = () => [...document.querySelectorAll('#m .hg .hc b')].map(b => b.textContent);

test('ordenar, ocultar, guardar y restablecer los recuadros de Inicio', async () => {
  const r = await app.run(tilesSrc => {
    const T = eval(tilesSrc);
    tab = 'home'; HED = false; render();
    const t0 = T(), n0 = t0.length;
    [...document.querySelectorAll('#m button')].find(b => /Ordenar u ocultar/.test(b.textContent)).click();
    const ed = !!document.querySelector('[aria-label^="Subir"]');
    // bajar el primero, subir «Calendario» arriba del todo y ocultar «Compra-venta»
    document.querySelector(`[aria-label="Bajar ${NM[homeOrd()[0]]}"]`).click();
    while (homeOrd()[0] !== 'agenda') document.querySelector(`[aria-label="Subir ${NM.agenda}"]`).click();
    document.querySelector(`[aria-label="Ocultar ${NM.cv}"]`).click();
    [...document.querySelectorAll('#m button')].find(b => b.textContent === 'Listo').click();
    const t1 = T(), boton = [...document.querySelectorAll('#m button')].find(b => /Ordenar u ocultar/.test(b.textContent)).textContent;
    const guardado = JSON.parse(JSON.stringify(S.emp.home));
    homeSet([], []); const t2 = T();
    return { t0, n0, ed, t1, boton, guardado, t2 };
  }, tiles.toString());
  assert.ok(r.ed);
  assert.equal(r.t1[0], 'Calendario'); assert.equal(r.t1.length, r.n0 - 1);
  assert.ok(!r.t1.includes('Compra-venta')); assert.match(r.boton, /1 oculto/);
  assert.deepEqual(r.guardado.x, ['cv']);
  assert.equal(r.t1.indexOf(r.t0[0]), 2, 'el que estaba primero baja (y Calendario se pone delante)');
  assert.deepEqual(r.t2, r.t0, 'restablecer deja el orden de fábrica');
  assert.deepEqual(app.errores, []);
});
