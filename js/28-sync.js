/* ---------- sincronización entre dispositivos (Firebase) ----------
   La app sigue guardando todo en el dispositivo (IndexedDB) y funciona sin conexión. Además, cada registro
   (cada obra, presupuesto, factura, gasto…) se guarda como un documento en Firestore:
     users/{uid}/d/{clave~id}  →  { k: clave de S, i: id del registro (o null si es la clave entera), j: JSON, x: borrado, t, dev }
   Al guardar se envían solo los registros que han cambiado (comparando con una huella de lo último sincronizado).
   Lo que llega de otro dispositivo se aplica registro a registro. Si el mismo registro cambia en los dos sitios,
   gana el último que llega. Los borrados se marcan (x: true) para que no reaparezcan. */
const SY_LOCAL = new Set(['v', 'lastBackup', 'lastBackupTs', 'bkSnz']); // propias de cada dispositivo
const SY = {
  listo: false,
  st: 'off',
  uid: null,
  email: '',
  db: null,
  auth: null,
  unsub: null,
  last: {},
  timer: null,
  err: '',
  when: '',
  pend: false,
  dev: ''
};
const syOn = () => !!(typeof FB_CONFIG !== 'undefined' && FB_CONFIG);
const syHash = s => {
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};
const syKeyOf = x => (x && typeof x === 'object' ? (x.id ?? x.num ?? null) : null);
const syItems = v => Array.isArray(v) && v.every(x => syKeyOf(x) != null);
const syDeId = id => {
  const p = id.indexOf('~');
  return p < 0 ? { k: id, i: null } : { k: id.slice(0, p), i: decodeURIComponent(id.slice(p + 1)) };
};
const syId = (k, i) => (i == null ? k : k + '~' + encodeURIComponent(String(i)).replace(/\./g, '%2E'));
/* documentos que representan el estado actual del dispositivo */
function syDocs(st) {
  const m = new Map();
  for (const k of Object.keys(st)) {
    if (SY_LOCAL.has(k) || st[k] === undefined) continue;
    const v = st[k];
    if (syItems(v))
      v.forEach(x => {
        const i = syKeyOf(x),
          j = JSON.stringify(x);
        m.set(syId(k, i), { k, i, j });
      });
    else {
      const j = JSON.stringify(v);
      m.set(syId(k, null), { k, i: null, j });
    }
  }
  return m;
}
/* aplica un documento remoto sobre un estado (sin perder las referencias de objetos ya abiertos) */
function syApply(st, d) {
  const val = d.x ? undefined : JSON.parse(d.j);
  const enSitio = (a, b) => {
    for (const p of Object.keys(a)) if (!(p in b)) delete a[p];
    Object.assign(a, b);
    return a;
  };
  if (d.i == null) {
    if (d.x) {
      if (!Array.isArray(st[d.k])) delete st[d.k];
      return;
    }
    const cur = st[d.k];
    st[d.k] =
      cur &&
      val &&
      typeof cur === 'object' &&
      typeof val === 'object' &&
      !Array.isArray(cur) &&
      !Array.isArray(val)
        ? enSitio(cur, val)
        : val;
    return;
  }
  if (!Array.isArray(st[d.k])) st[d.k] = [];
  const A = st[d.k],
    ix = A.findIndex(x => String(syKeyOf(x)) === String(d.i));
  if (d.x) {
    if (ix >= 0) A.splice(ix, 1);
    return;
  }
  if (ix >= 0) enSitio(A[ix], val);
  else A.push(val);
}
/* huellas de lo último sincronizado: se guardan para no reenviar todo en cada arranque */
async function syGuardaEstado() {
  const j = JSON.stringify({ uid: SY.uid, last: SY.last });
  try {
    if (USE_IDB && DB) await idbPut(DB, [['__sync', j]]);
    else localStorage.setItem('co_sync', j);
  } catch (_) {}
}
async function syLeeEstado() {
  try {
    const j = USE_IDB && DB ? await idbGet(DB, '__sync') : localStorage.getItem('co_sync');
    return j ? JSON.parse(j) : null;
  } catch (_) {
    return null;
  }
}
let syGuardaT = null;
const syGuardaLuego = () => {
  clearTimeout(syGuardaT);
  syGuardaT = setTimeout(syGuardaEstado, 400);
};
const syCol = () => FB.collection(SY.db, 'users', SY.uid, 'd');
/* envía los cambios locales (se llama desde save) */
function syncTouch() {
  if (!SY.listo || !SY.uid || SY.pend) return;
  clearTimeout(SY.timer);
  SY.timer = setTimeout(syPush, 700);
}
async function syPush() {
  SY.timer = null;
  if (!SY.uid || !SY.db) return;
  const cur = syDocs(S),
    ops = [];
  cur.forEach((d, id) => {
    const h = syHash(d.j);
    if (SY.last[id] !== h) ops.push([id, { k: d.k, i: d.i, j: d.j, x: false }, h]);
  });
  Object.keys(SY.last).forEach(id => {
    if (!cur.has(id)) ops.push([id, null, null]);
  });
  if (!ops.length) return;
  try {
    for (let n = 0; n < ops.length; n += 400) {
      const b = FB.writeBatch(SY.db);
      ops
        .slice(n, n + 400)
        .forEach(([id, d]) =>
          b.set(
            FB.doc(syCol(), id),
            d
              ? { ...d, t: FB.serverTimestamp(), dev: SY.dev }
              : { ...syDeId(id), j: null, x: true, t: FB.serverTimestamp(), dev: SY.dev }
          )
        );
      b.commit().catch(e => syError(e));
    }
    ops.forEach(([id, d, h]) => {
      if (d) SY.last[id] = h;
      else delete SY.last[id];
    });
    syGuardaLuego();
    syEstado(navigator.onLine ? 'subiendo' : 'pendiente');
    FB.waitForPendingWrites(SY.db)
      .then(() => {
        SY.when = new Date().toISOString();
        syEstado('ok');
      })
      .catch(() => {});
  } catch (e) {
    syError(e);
  }
}
const syFlush = () => {
  if (SY.timer) {
    clearTimeout(SY.timer);
    syPush();
  }
};
addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') syFlush();
});
addEventListener('online', () => {
  if (SY.uid) syEstado('subiendo');
});
addEventListener('offline', () => {
  if (SY.uid) syEstado('pendiente');
});
function syError(e) {
  SY.err = (e && (e.code || e.message)) || String(e);
  syEstado('error');
  console.warn('sync', e);
}
/* cambios que llegan de otros dispositivos */
let syRenderT = null;
function syRender() {
  clearTimeout(syRenderT);
  syRenderT = setTimeout(() => {
    const a = document.activeElement;
    if (a && $('m').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) {
      a.addEventListener('blur', syRender, { once: true });
      return;
    }
    render();
  }, 250);
}
function syRecibe(snap) {
  if (snap.metadata.hasPendingWrites && !snap.docChanges().length) return;
  let n = 0;
  snap.docChanges().forEach(ch => {
    if (ch.type === 'removed' || ch.doc.metadata.hasPendingWrites) return;
    const d = ch.doc.data(),
      id = ch.doc.id,
      h = d.x ? null : syHash(d.j || '');
    if (d.x ? !(id in SY.last) : SY.last[id] === h) return;
    syApply(S, d);
    if (d.x) delete SY.last[id];
    else SY.last[id] = h;
    n++;
  });
  if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
    SY.when = new Date().toISOString();
    if (SY.st !== 'error') syEstado('ok');
  } else if (snap.metadata.fromCache && SY.st === 'ok' && !navigator.onLine) syEstado('pendiente');
  if (n) {
    SY.pend = true;
    try {
      save();
    } finally {
      SY.pend = false;
    }
    syGuardaLuego();
    syRender();
    syDuplicadas();
  }
}
function syDuplicadas() {
  const c = {};
  FR().forEach(x => {
    c[x.num] = (c[x.num] || 0) + 1;
  });
  const d = Object.keys(c).filter(k => c[k] > 1);
  if (d.length)
    toast(
      '⚠️ Hay facturas con el mismo número emitidas en dos dispositivos sin conexión: ' +
        d.join(', ') +
        '. Rectifica una de ellas.',
      1
    );
}
/* indicador del estado en la cabecera */
const SY_TXT = {
  off: '',
  login: '☁️ Sin sesión',
  conectando: '☁️ Conectando…',
  subiendo: '☁️ Enviando…',
  pendiente: '☁️ Sin conexión: se enviará después',
  ok: '☁️ Sincronizado',
  error: '☁️⚠️ Error de sincronización'
};
function syEstado(s) {
  SY.st = s;
  const b = $('sy');
  if (!b) return;
  b.hidden = !syOn();
  b.textContent = s === 'ok' ? '☁️✓' : s === 'error' ? '☁️⚠️' : s === 'login' ? '☁️✕' : '☁️…';
  b.title = SY_TXT[s] || '';
  b.style.color = s === 'ok' ? '#34d399' : s === 'error' ? '#fb7185' : '';
  const o = document.querySelector('.ov.sync');
  if (o) fSync();
}
/* arranque: carga Firebase solo si está configurado */
function syCargaLib() {
  if (window.FB) return Promise.resolve();
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'js/vendor/firebase.js';
    s.onload = ok;
    s.onerror = () => ko(new Error('No se pudo cargar Firebase'));
    document.head.appendChild(s);
  });
}
async function syncInit() {
  if (!syOn()) return;
  try {
    SY.dev =
      localStorage.getItem('co_dev') ||
      (localStorage.setItem('co_dev', 'd' + uid().toString(36)), localStorage.getItem('co_dev'));
  } catch (_) {
    SY.dev = 'd' + uid().toString(36);
  }
  syEstado('conectando');
  try {
    await syCargaLib();
    const app = FB.initializeApp(FB_CONFIG);
    SY.auth = FB.initializeAuth(app, { persistence: FB.indexedDBLocalPersistence });
    SY.db = FB.initializeFirestore(app, {
      localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() })
    });
    if (FB_CONFIG.emu) {
      FB.connectAuthEmulator(SY.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      FB.connectFirestoreEmulator(SY.db, '127.0.0.1', 8080);
    }
    FB.onAuthStateChanged(SY.auth, u => {
      if (u) syConecta(u);
      else {
        syDesconecta();
        syEstado('login');
        if (tab === 'home') render();
      }
    });
  } catch (e) {
    syError(e);
  }
}
function syDesconecta() {
  SY.listo = false;
  if (SY.unsub) SY.unsub();
  SY.unsub = null;
  enlPara();
  SY.uid = null;
  SY.email = '';
}
async function syConecta(u) {
  if (SY.uid === u.uid && SY.unsub) return;
  syDesconecta();
  SY.uid = u.uid;
  SY.email = u.email || '';
  syEstado('conectando');
  const prev = await syLeeEstado();
  if (prev && prev.uid === u.uid) SY.last = prev.last || {};
  else {
    // primera vez en este dispositivo con esta cuenta
    let docs;
    try {
      docs = (await FB.getDocsFromServer(syCol())).docs
        .map(x => ({ id: x.id, ...x.data() }))
        .filter(d => !d.x);
    } catch (e) {
      SY.uid = null;
      syError(e);
      toast('Para activar la sincronización la primera vez hace falta conexión a internet', 1);
      return;
    }
    const local = !vacio();
    if (docs.length && local) {
      const r = await syPregunta(docs.length);
      if (r === 'cancel') {
        await FB.signOut(SY.auth);
        return;
      }
      await prevSave(JSON.stringify({ ts: Date.now(), f: hoy(), d: S }));
      const base = r === 'nube' ? {} : JSON.parse(JSON.stringify(S));
      docs.forEach(d => syApply(base, d));
      base.v = 2;
      ['lastBackup', 'lastBackupTs', 'bkSnz'].forEach(k => {
        if (S[k] !== undefined) base[k] = S[k];
      });
      applyData(base);
    } else if (docs.length) {
      const base = { v: 2 };
      docs.forEach(d => syApply(base, d));
      applyData(base);
    }
    SY.last = {};
    docs.forEach(d => {
      SY.last[d.id] = syHash(d.j);
    });
    SY.pend = true;
    try {
      save();
    } finally {
      SY.pend = false;
    }
    render();
    toast(
      docs.length
        ? 'Datos de la nube cargados en este dispositivo'
        : 'Sincronización activada: subiendo tus datos…'
    );
  }
  SY.listo = true;
  await syPush();
  SY.unsub = FB.onSnapshot(syCol(), { includeMetadataChanges: true }, syRecibe, syError);
  enlEscucha();
  syGuardaEstado();
  if (tab === 'home') render();
}
function syPregunta(n) {
  return new Promise(ok => {
    const o = document.createElement('div');
    o.className = 'ov';
    o.innerHTML = `<div class="box"><h3 style="margin:0">☁️ Ya hay datos en la nube</h3><p>Tu cuenta tiene datos de otro dispositivo, y este dispositivo también tiene datos propios.</p>
    <div class="acts"><button class="btn p" data-r="nube">Usar los de la nube<br><span class="m" style="color:#dbeafe">Recomendado si ya subiste tus datos desde el otro dispositivo</span></button>
    <button class="btn" data-r="juntar">Juntar los dos<br><span class="m">Se mantiene todo; si un registro está en los dos, gana la nube</span></button>
    <button class="btn" data-r="cancel">Cancelar</button></div><p class="m">Lo que hay ahora en este dispositivo se guarda antes: puedes recuperarlo con Menú → «Deshacer restauración».</p></div>`;
    o.querySelectorAll('[data-r]').forEach(
      b =>
        (b.onclick = () => {
          o.remove();
          ok(b.dataset.r);
        })
    );
    document.body.appendChild(o);
  });
}
/* ventana de sincronización (menú y nube de la cabecera) */
function fSync() {
  document.querySelectorAll('header details').forEach(d => (d.open = false));
  let o = document.querySelector('.ov.sync');
  const nuevo = !o;
  if (nuevo) {
    o = document.createElement('div');
    o.className = 'ov sync';
  }
  if (!syOn())
    o.innerHTML = `<div class="box"><h3 style="margin:0">☁️ Sincronización</h3><p class="m">No está configurada en esta versión.</p><button class="btn" id="sx">Cerrar</button></div>`;
  else if (!SY.uid)
    o.innerHTML = `<form class="box" autocomplete="on"><h3 style="margin:0">☁️ Sincronización</h3><p class="m">Entra con tu cuenta para tener los mismos datos en el móvil y en el ordenador. Usa la misma cuenta en todos tus dispositivos.</p>
    <label>Email</label><input name="email" type="email" autocomplete="username" required><label>Contraseña (mínimo 6 caracteres)</label><input name="pw" type="password" autocomplete="current-password" minlength="6" required>
    ${SY.err && SY.st === 'error' ? `<p style="color:#fb7185">${esc(syErrTxt(SY.err))}</p>` : ''}
    <div class="acts"><button class="btn p" data-a="in">Entrar</button><button class="btn" type="button" data-a="new">Crear cuenta (solo la primera vez)</button><button class="lnk" type="button" data-a="rst">He olvidado la contraseña</button><button class="btn" type="button" id="sx">Cerrar</button></div></form>`;
  else
    o.innerHTML = `<div class="box"><h3 style="margin:0">☁️ Sincronización</h3><p>Cuenta: <b>${esc(SY.email)}</b></p><p>${esc(SY_TXT[SY.st] || '')}${SY.when ? `<br><span class="m">Última sincronización: ${esc(new Date(SY.when).toLocaleString('es-ES'))}</span>` : ''}</p>
    ${SY.st === 'error' ? `<p style="color:#fb7185">${esc(syErrTxt(SY.err))}</p>` : ''}<p class="m">Tus datos se guardan en este dispositivo y en tu cuenta. Funciona sin conexión: los cambios se envían cuando vuelve.</p>
    <div class="acts"><button class="btn" data-a="out">Cerrar sesión en este dispositivo</button><button class="btn" id="sx">Cerrar</button></div></div>`;
  if (nuevo) document.body.appendChild(o);
  o.querySelector('#sx').onclick = () => o.remove();
  const val = () => [o.querySelector('[name=email]').value.trim(), o.querySelector('[name=pw]').value];
  const run = (p, ok) =>
    p.then(ok || (() => {})).catch(e => {
      SY.err = e.code || e.message;
      SY.st = 'error';
      fSync();
      SY.st = 'login';
    });
  const f = o.querySelector('form');
  if (f) {
    f.onsubmit = e => {
      e.preventDefault();
      const [m, p] = val();
      run(FB.signInWithEmailAndPassword(SY.auth, m, p), () => o.remove());
    };
    o.querySelector('[data-a=new]').onclick = () => {
      if (!f.reportValidity()) return;
      const [m, p] = val();
      run(FB.createUserWithEmailAndPassword(SY.auth, m, p), () => o.remove());
    };
    o.querySelector('[data-a=rst]').onclick = () => {
      const [m] = val();
      if (!m) return toast('Escribe tu email', 1);
      run(FB.sendPasswordResetEmail(SY.auth, m), () =>
        toast('Te hemos enviado un email para cambiar la contraseña')
      );
    };
  }
  const out = o.querySelector('[data-a=out]');
  if (out)
    out.onclick = () => {
      if (
        !confirm(
          '¿Cerrar sesión? Los datos se quedan en este dispositivo, pero dejarán de sincronizarse hasta que vuelvas a entrar.'
        )
      )
        return;
      syFlush();
      FB.signOut(SY.auth).then(() => o.remove());
    };
}
function syErrTxt(c) {
  return (
    {
      'auth/invalid-credential': 'Email o contraseña incorrectos.',
      'auth/wrong-password': 'Contraseña incorrecta.',
      'auth/user-not-found': 'No hay ninguna cuenta con ese email.',
      'auth/email-already-in-use': 'Ya existe una cuenta con ese email: pulsa «Entrar».',
      'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
      'auth/invalid-email': 'El email no es válido.',
      'auth/network-request-failed': 'Sin conexión a internet.',
      'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
      'auth/operation-not-allowed': 'El acceso por email no está activado en Firebase.',
      'permission-denied': 'Sin permiso para guardar en la nube (revisa las reglas de Firestore).',
      'resource-exhausted': 'Se ha superado el límite gratuito de Firebase por hoy.'
    }[c] || 'Error: ' + c
  );
}
/* tarjeta en Inicio mientras no se haya activado */
const rSyncCard = () =>
  syOn() && SY.st === 'login' && !localStorage.getItem('co_sync_no')
    ? `<div class="card" style="border-left:4px solid #38bdf8"><b>☁️ Tus datos en el móvil y en el ordenador</b><p class="m" style="margin:6px 0">Activa la sincronización para ver y editar lo mismo en todos tus dispositivos, sin pasar copias.</p><div class="row"><button class="btn p" onclick="fSync()">Activar</button><button class="btn" onclick="localStorage.setItem('co_sync_no',1);render()">Ahora no</button></div></div>`
    : '';
