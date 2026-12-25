/* ---------- almacenamiento: IndexedDB (con copia de seguridad en localStorage como respaldo) ---------- */
let DB = null,
  USE_IDB = false,
  LASTJ = {},
  FT = null,
  FBUSY = false,
  FPEND = false;
const IDB_NAME = 'controlobras';
const idbOpen = () =>
  new Promise((ok, ko) => {
    const r = indexedDB.open(IDB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('d', { keyPath: 'k' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error || new Error('no se pudo abrir'));
    r.onblocked = () => ko(new Error('bloqueada'));
  });
const idbAll = db =>
  new Promise((ok, ko) => {
    const q = db.transaction('d').objectStore('d').getAll();
    q.onsuccess = () => {
      const o = {};
      q.result.forEach(x => {
        o[x.k] = x.j;
      });
      ok(o);
    };
    q.onerror = () => ko(q.error);
  });
const idbPut = (db, ops, dels) =>
  new Promise((ok, ko) => {
    const t = db.transaction('d', 'readwrite'),
      st = t.objectStore('d');
    ops.forEach(([k, j]) => st.put({ k, j }));
    (dels || []).forEach(k => st.delete(k));
    t.oncomplete = () => ok();
    t.onerror = () => ko(t.error);
    t.onabort = () => ko(t.error || new Error('abortada'));
  });
const idbGet = (db, k) =>
  new Promise((ok, ko) => {
    const q = db.transaction('d').objectStore('d').get(k);
    q.onsuccess = () => ok(q.result ? q.result.j : null);
    q.onerror = () => ko(q.error);
  });
const snap = () => {
  const o = [];
  for (const k of Object.keys(S)) {
    if (S[k] === undefined) continue;
    o.push([k, JSON.stringify(S[k])]);
  }
  return o;
};
function schedule() {
  if (FT) return;
  FT = setTimeout(flush, 60);
}
async function flush() {
  FT = null;
  if (!USE_IDB || !DB) return;
  if (FBUSY) {
    FPEND = true;
    return;
  }
  FBUSY = true;
  try {
    const ops = snap().filter(([k, j]) => LASTJ[k] !== j),
      dels = Object.keys(LASTJ).filter(k => S[k] === undefined);
    if (ops.length || dels.length) {
      await idbPut(DB, ops, dels);
      ops.forEach(([k, j]) => {
        LASTJ[k] = j;
      });
      dels.forEach(k => delete LASTJ[k]);
    }
  } catch (e) {
    toast('⚠️ No se pudo guardar en la memoria del navegador: haz una copia de seguridad', 1);
  }
  FBUSY = false;
  if (FPEND) {
    FPEND = false;
    schedule();
  }
}
addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && FT) {
    clearTimeout(FT);
    flush();
  }
});
addEventListener('pagehide', () => {
  if (FT) {
    clearTimeout(FT);
    flush();
  }
});
function fromIdb(all) {
  const d = {};
  for (const k of Object.keys(all)) {
    if (k.startsWith('__')) continue;
    d[k] = JSON.parse(all[k]);
    LASTJ[k] = all[k];
  }
  if (!d.v) d.v = 2;
  S = migrar(d);
  S.obras.forEach(o => {
    if (o._c) {
      o.cobros = [{ f: o.fecha, i: otot(o).t }];
      delete o._c;
    }
  });
  S.pres.forEach(syncP);
}
async function boot() {
  const raw = (() => {
    try {
      return localStorage.getItem(K) || localStorage.getItem('elec_app_data_v15');
    } catch (_) {
      return null;
    }
  })();
  try {
    if (!window.indexedDB) throw new Error('sin IndexedDB');
    DB = await idbOpen();
    const all = await idbAll(DB);
    if (all.__meta) {
      fromIdb(all);
    } else {
      if (raw) JSON.parse(raw);
      load();
      const ops = snap(),
        meta = JSON.stringify({ migrado: hoy(), origen: raw ? 'localStorage' : 'nuevo', ver: 1 });
      await idbPut(DB, [...ops, ['__meta', meta]]);
      const back = await idbAll(DB);
      for (const [k, j] of ops) {
        if (back[k] !== j) throw new Error('La comprobación de la copia ha fallado en ' + k);
      }
      ops.forEach(([k, j]) => {
        LASTJ[k] = j;
      });
      if (raw) toast('Datos pasados a la memoria ampliada. Se conserva la copia antigua.');
    }
    USE_IDB = true;
  } catch (e) {
    USE_IDB = false;
    DB = null;
    try {
      load();
    } catch (_) {
      S = DEF();
    }
    toast(
      'No se pudo usar la memoria ampliada: se sigue con la antigua (' + ((e && e.message) || 'error') + ')',
      1
    );
  }
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (_) {}
}
const fmtB = n =>
  n == null
    ? '—'
    : n >= 1073741824
      ? (n / 1073741824).toFixed(1) + ' GB'
      : (n / 1048576).toFixed(n < 10485760 ? 2 : 0) + ' MB';
async function fAlm() {
  document.querySelectorAll('.ov.alm').forEach(x => x.remove());
  const o = document.createElement('div');
  o.className = 'ov alm';
  let est = {},
    per = null;
  try {
    if (navigator.storage && navigator.storage.estimate) est = await navigator.storage.estimate();
  } catch (_) {}
  try {
    if (navigator.storage && navigator.storage.persisted) per = await navigator.storage.persisted();
  } catch (_) {}
  const dat = new Blob([JSON.stringify(S)]).size,
    old = (() => {
      try {
        return (localStorage.getItem(K) || '').length;
      } catch (_) {
        return 0;
      }
    })();
  o.innerHTML = `<div class="box"><div class="row" style="margin-bottom:6px"><b style="font-size:17px">💾 Almacenamiento</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <div class="ln"><span>Dónde se guardan los datos</span><span><b>${USE_IDB ? 'Memoria ampliada' : 'Memoria antigua (5 MB)'}</b></span></div>
 <div class="ln"><span>Tamaño de tus datos</span><span><b>${fmtB(dat)}</b></span></div>
 <div class="ln"><span>Usado por la web en este móvil</span><span><b>${fmtB(est.usage)}</b></span></div>
 <div class="ln"><span>Espacio máximo disponible</span><span><b>${fmtB(est.quota)}</b></span></div>
 <div class="ln"><span>Protegido contra borrado automático</span><span><b>${per === null ? '—' : per ? 'Sí' : 'No'}</b></span></div>
 ${per === false ? '<button type="button" class="btn" data-a="per" style="width:100%;margin-top:10px">Pedir protección al navegador</button>' : ''}
 ${USE_IDB && old > 0 ? `<p class="m" style="margin-top:12px">Queda una copia antigua de tus datos en la memoria vieja (unos ${fmtB(old)}). Es solo un respaldo: ya no se actualiza.</p><button type="button" class="btn ko" data-a="old" style="width:100%">Borrar la copia antigua</button>` : ''}
 <p class="m" style="margin-top:12px">La memoria del navegador no sustituye a la copia de seguridad: hazla desde el menú ☰ y guárdala fuera del móvil.</p></div>`;
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') o.remove();
    else if (a === 'per') {
      navigator.storage.persist().then(r => {
        toast(r ? 'Protección concedida' : 'El navegador no la ha concedido', !r);
        o.remove();
        fAlm();
      });
    } else if (a === 'old') {
      if (confirm('Solo borres la copia antigua si has hecho una copia de seguridad. ¿Borrarla?')) {
        try {
          localStorage.removeItem(K);
          localStorage.removeItem('elec_app_data_v15');
        } catch (_) {}
        toast('Copia antigua borrada');
        o.remove();
        fAlm();
      }
    }
  };
  document.body.appendChild(o);
}
