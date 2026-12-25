// Abre la app real en Chromium (sin servidor) y deja funciones para las pruebas.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');

async function abrirApp() {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto(URL);
  await page.waitForFunction(() => typeof S !== 'undefined' && document.querySelector('#m .hg'));
  await page.evaluate(() => {
    window.__toasts = []; toast = m => { window.__toasts.push(m); };
    window.open = u => { window.__abierto = u; };
  });
  return {
    page, errores,
    run: (fn, arg) => page.evaluate(fn, arg),
    // Estado limpio con una empresa y un material de almacén conocidos
    reset: () => page.evaluate(() => {
      S = DEF(); window.__toasts = [];
      Object.assign(S.emp, { nombre: 'Prueba SL', nif: 'B00000000', iban: 'ES00 1111 2222', irpf: 0 });
      S.stock.push({ id: 1, nombre: 'Cable 2,5', precioVenta: 10, precioCompra: 5, cantidad: 100, ivaC: 21 });
    }),
    cerrar: () => browser.close(),
  };
}
module.exports = { abrirApp };
