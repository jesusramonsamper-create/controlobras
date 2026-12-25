/* ---------- app instalable (PWA): instalación, funcionamiento sin conexión y actualizaciones ---------- */
const enApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let INST = null;
const bInst = () => {
  const b = $('bInst');
  if (b) b.hidden = enApp() || !(INST || (esIOS() && location.protocol === 'https:'));
};
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  INST = e;
  bInst();
});
addEventListener('appinstalled', () => {
  INST = null;
  bInst();
  toast('App instalada. Ábrela desde el icono de la pantalla de inicio.');
});
function instalar() {
  document.querySelectorAll('header details').forEach(d => (d.open = false));
  if (INST) {
    INST.prompt();
    INST.userChoice.finally(() => {
      INST = null;
      bInst();
    });
    return;
  }
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<div class="box"><h3 style="margin:0">📲 Instalar en iPhone / iPad</h3>
 <p>1. Abre esta página en <b>Safari</b>.<br>2. Pulsa el botón <b>Compartir</b> (cuadrado con flecha hacia arriba).<br>3. Elige <b>«Añadir a pantalla de inicio»</b> y pulsa <b>Añadir</b>.</p>
 <p class="m">⚠️ En iPhone, la app instalada guarda sus datos aparte de Safari. Haz una copia de seguridad aquí y restáurala dentro de la app instalada.</p><div class="acts"><button class="btn p" onclick="expJSON()">💾 Hacer copia ahora</button><button class="btn" onclick="this.closest('.ov').remove()">Cerrar</button></div></div>`;
  document.body.appendChild(o);
}
bInst();
if (
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))
) {
  let pedido = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (pedido) location.reload();
  });
  const avisarNueva = w => {
    if (document.getElementById('upd')) return;
    const d = document.createElement('div');
    d.id = 'upd';
    d.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:12px;z-index:60;background:#0369a1;color:#fff;border-radius:12px;padding:10px 12px 10px 16px;display:flex;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 6px 20px #0008;max-width:560px;margin:auto';
    d.innerHTML = '<span>🆕 Hay una actualización de la app</span>';
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = 'Actualizar';
    b.onclick = async () => {
      b.disabled = true;
      b.textContent = 'Guardando…';
      try {
        if (FT) {
          clearTimeout(FT);
          FT = null;
        }
        if (USE_IDB) await flush();
        else save();
        syFlush();
      } catch (_) {}
      pedido = true;
      w.postMessage('skip');
    };
    d.appendChild(b);
    document.body.appendChild(d);
  };
  addEventListener('load', () => {
    navigator.serviceWorker
      .register('sw.js')
      .then(reg => {
        if (reg.waiting && navigator.serviceWorker.controller) avisarNueva(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) avisarNueva(w);
          });
        });
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  });
}
