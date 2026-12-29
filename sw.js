/* ControlObras · service worker
   VERSION y SHELL los actualiza tools/release.py: no los cambies a mano.
   Al cambiar VERSION, el móvil descarga la versión nueva y avisa con «Actualizar». */
const VERSION = 'v90';
const CACHE = 'controlobras-' + VERSION;
const SHELL = /*SHELL*/["./", "./index.html", "./ver.html", "./manifest.webmanifest", "./cuadros.html", "./css/app.css", "./js/00-config.js", "./js/00-version.js", "./js/01-nucleo.js", "./js/02-calculos.js", "./js/03-presupuestos.js", "./js/04-documentos.js", "./js/05-obras.js", "./js/06-facturas.js", "./js/07-obra-preparacion.js", "./js/08-stock.js", "./js/09-herramientas.js", "./js/10-horas-gastos.js", "./js/11-balance.js", "./js/12-empresa-copias.js", "./js/13-pdf.js", "./js/14-lista-compra.js", "./js/15-rentabilidad.js", "./js/16-agenda.js", "./js/17-contador-packs.js", "./js/18-navegacion.js", "./js/19-numeracion-presupuestos.js", "./js/20-inicio-avisos.js", "./js/21-inicio-panel.js", "./js/22-maquinas.js", "./js/23-checklists.js", "./js/23-informe.js", "./js/23-pareja.js", "./js/23-reparar.js", "./js/24-partes.js", "./js/25-almacenamiento.js", "./js/25-equipo.js", "./js/25-jornadas.js", "./js/25-ordenes.js", "./js/26-partes-auto.js", "./js/26-partes-cliente.js", "./js/27-pwa.js", "./js/28-sync.js", "./js/29-empresas.js", "./js/30-condiciones.js", "./js/31-anticipos.js", "./js/31-facturas-editar.js", "./js/32-calendario.js", "./js/32-enlaces.js", "./js/32-facturas-drive.js", "./js/32-fotos.js", "./js/33-cuadros.js", "./js/34-compras.js", "./js/35-diario.js", "./js/36-gastos-control.js", "./js/36-material-vs.js", "./js/37-calculadoras.js", "./js/38-rebt.js", "./js/39-arranque.js", "./js/40-averia-rapida.js", "./js/40-clientes.js", "./js/40-revisiones.js", "./js/40-tickets.js", "./js/tema.js", "./js/ver.js", "./js/vendor/firebase.js", "./js/vendor/pdfjs/LICENSE", "./js/vendor/pdfjs/pdf.min.js", "./js/vendor/pdfjs/pdf.worker.min.js", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"]/*/SHELL*/;

self.addEventListener('install', e => {
  // cache:'reload' evita guardar una copia vieja que tenga el navegador
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('controlobras-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// La versión nueva solo entra cuando el usuario pulsa «Actualizar»
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

// Primero la caché: la app abre al instante y funciona sin cobertura
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    // ver.html es la página pública de los enlaces (presupuesto/parte): siempre de la red si hay
    if (u.pathname.endsWith('/ver.html')) { e.respondWith(fetch(r).catch(() => caches.match('./ver.html'))); return; }
    // cuadros.html (la app de cuadros, dentro de la obra) es su propia página: no se cambia por index.html
    if (u.pathname.endsWith('/cuadros.html')) { e.respondWith(caches.match('./cuadros.html').then(c => c || fetch(r))); return; }
    e.respondWith(caches.match('./index.html').then(c => c || fetch(r)));
    return;
  }
  // lo que carga ver.html (página del cliente y del ayudante): de la red si hay, para que siempre sea lo último
  if (/\/ver\.html$/.test(r.referrer ? new URL(r.referrer).pathname : '')) {
    e.respondWith(fetch(r).catch(() => caches.match(r, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(c => c || fetch(r)));
});
