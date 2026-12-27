/* ---------- enlaces públicos: presupuesto para ver y aceptar, parte para firmar ----------
 Firestore pub/{token}: lo crea el dueño; el cliente (sin cuenta) solo puede leerlo, sumar una vista o una
 descarga, y aceptarlo/firmarlo una vez dentro de la validez (lo controlan las reglas). Las vistas viven
 solo en memoria (PUB), no en S. Si el cliente acepta, un único dispositivo del dueño lo procesa (campo proc). */
const PUB = {},
  ENL_BUSY = new Set();
let pubUnsub = null;
const enlOk = () => !!(SY.uid && SY.db && SY.listo);
const enlUrl = t => new URL('ver.html#t=' + t, location.href).href;
const tsMs = v => (v && v.toMillis ? v.toMillis() : v && v.seconds ? v.seconds * 1000 : +v || 0);
const fDH = ms => {
  const d = new Date(ms);
  return fD(dstr(d)) + ' a las ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
};
function pubDe(p) {
  const x = p && p.lnk && PUB[p.lnk];
  if (!x) return null;
  return {
    vistas: x.vistas || 0,
    ult: tsMs(x.ultVista),
    pdfs: x.pdfs || 0,
    anulado: !!x.anulado,
    estado: x.estado
  };
}
function enlToken() {
  const A = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    a = new Uint32Array(24);
  crypto.getRandomValues(a);
  return Array.from(a, n => A[n % A.length]).join('');
}
function enlInit() {
  try {
    localStorage.setItem('co_own', '1');
  } catch (_) {}
}
function empPub() {
  const e = S.emp;
  return {
    nombre: e.nombre || '',
    nif: e.nif || '',
    dir: e.dir || '',
    tel: e.tel || '',
    logo: /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(e.logo || '') ? e.logo : ''
  };
}
async function b64(blob) {
  const u = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return btoa(s);
}
const venceTs = ds => FB.Timestamp.fromDate(new Date(ds + 'T23:59:59'));
function enlSinCuenta() {
  ask(
    'Para enviar enlaces hace falta tener la sincronización activada (tu cuenta). ¿Abrir Sincronización?',
    () => fSync()
  );
}
function enlEscucha() {
  enlPara();
  if (!enlOk()) return;
  try {
    pubUnsub = FB.onSnapshot(
      FB.query(FB.collection(SY.db, 'pub'), FB.where('own', '==', SY.uid)),
      snap => {
        let ch = false;
        snap.docChanges().forEach(c => {
          ch = true;
          if (c.type === 'removed') delete PUB[c.doc.id];
          else PUB[c.doc.id] = c.doc.data();
        });
        if (!ch) return;
        enlProcesa();
        if (typeof ptVisSync === 'function') ptVisSync();
        if (
          ['home', 'segp', 'pres', 'rpres', 'pcl', 'partes', 'equipo', 'herr'].includes(tab) &&
          !document.querySelector('.ov')
        )
          render();
      },
      e => console.warn('pub', e)
    );
    enlTimer = setInterval(enlProcesa, 10000);
  } catch (e) {
    console.warn(e);
  }
}
let enlTimer = null;
function enlPara() {
  if (pubUnsub) pubUnsub();
  pubUnsub = null;
  clearInterval(enlTimer);
  enlTimer = null;
  Object.keys(PUB).forEach(k => delete PUB[k]);
}
/* crea o actualiza el documento público; devuelve el token */
async function enlPublica(tipo, obj, t, vence, pdf) {
  const tok = obj.lnk && PUB[obj.lnk] ? obj.lnk : enlToken(),
    ref = FB.doc(SY.db, 'pub', tok);
  const c = {
    d: JSON.stringify({ ...t, e: empPub() }),
    pdf: pdf || '',
    nom: pdf ? nameDoc(t) : '',
    vence: venceTs(vence),
    anulado: false
  };
  if (c.d.length + c.pdf.length > 950000 && t.fr) c.d = JSON.stringify({ ...t, fr: null, e: empPub() }); // la vista del cuadro sigue en el PDF
  if (c.d.length + c.pdf.length > 950000)
    throw new Error('El documento es demasiado grande (¿logo muy pesado?)');
  const w =
    tok === obj.lnk
      ? FB.updateDoc(ref, c)
      : FB.setDoc(ref, {
          own: SY.uid,
          tipo,
          ref: obj.id,
          estado: 'pend',
          vistas: 0,
          ultVista: null,
          pdfs: 0,
          ultPdf: null,
          nombre: '',
          fAcep: null,
          firma: '',
          proc: '',
          creado: FB.serverTimestamp(),
          ...c
        });
  if (tok !== obj.lnk) {
    obj.lnk = tok;
    save();
  }
  PUB[tok] = {
    ...(PUB[tok] || { own: SY.uid, tipo, ref: obj.id, estado: 'pend', vistas: 0, pdfs: 0 }),
    ...c
  };
  /* sin conexión la escritura queda en cola y el enlace funciona al sincronizar */
  await Promise.race([w, new Promise(ok => setTimeout(ok, 5000))]);
  return tok;
}
function enlDlg(tit, url, msg, tel, sub, onSent) {
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">🔗 ${esc(tit)}</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m">El cliente lo abre en el navegador, sin instalar nada ni crear cuenta.</p><input readonly value="${esc(url)}" style="width:100%" onclick="this.select()">
 <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap">${tel ? '<button type="button" class="btn ok" data-a="wa">💬 Enviar por WhatsApp</button>' : ''}${navigator.share ? '<button type="button" class="btn" data-a="sh">📤 Compartir…</button>' : ''}<button type="button" class="btn" data-a="cp">📋 Copiar enlace</button></div></div>`;
  const hecho = () => {
    o.remove();
    if (onSent) onSent();
  };
  o.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') return o.remove();
    if (a === 'wa') {
      waOpen(tel, msg);
      hecho();
    } else if (a === 'sh') {
      try {
        await navigator.share({ title: sub, text: msg });
        hecho();
      } catch (er) {}
    } else if (a === 'cp') {
      try {
        await navigator.clipboard.writeText(msg);
        toast('Mensaje con el enlace copiado');
        hecho();
      } catch (er) {
        o.querySelector('input').select();
        toast('Cópialo a mano', 1);
      }
    }
  };
  document.body.appendChild(o);
}
async function enlEnviar(id, re) {
  const p = S.pres.find(x => x.id == id);
  if (!p) return;
  if (!enlOk()) return enlSinCuenta();
  if (p.estado !== 'Pendiente') return toast('Solo se pueden enviar presupuestos pendientes', 1);
  const x = p.lnk && PUB[p.lnk];
  if (x && x.estado === 'aceptado' && !x.proc) return enlProcesa();
  if (segEst(p) === 'cad' && !re)
    return toast('Este presupuesto está caducado: usa «Renovar» en Seguimiento', 1);
  toast('Preparando el enlace…');
  let tok;
  const t = presDoc(p);
  try {
    tok = await enlPublica('p', p, t, presVence(p), await b64(await pdfBlob(t)));
  } catch (e) {
    return toast('No se pudo crear el enlace: ' + (e.message || e), 1);
  }
  const url = enlUrl(tok);
  render();
  enlDlg(
    re ? 'Reenviar presupuesto' : 'Enviar presupuesto',
    url,
    presMsg(p, t.t, url),
    p.tel,
    'Presupuesto · ' + S.emp.nombre,
    () => {
      if (p.env) {
        p.seg = lhoy();
        save();
        render();
      } else marcarEnvAuto(p.id);
    }
  );
}
async function enlParte(id) {
  const q = pclF(id);
  if (!q) return;
  if (!enlOk()) return enlSinCuenta();
  if (q.firma) return toast('Este parte ya está firmado', 1);
  toast('Preparando el enlace…');
  let tok;
  const t = pclDoc(q);
  try {
    tok = await enlPublica('pt', q, t, addD(lhoy(), 30), '');
  } catch (e) {
    return toast('No se pudo crear el enlace: ' + (e.message || e), 1);
  }
  const url = enlUrl(tok);
  render();
  enlDlg(
    'Enlace para firmar el parte',
    url,
    `Hola, te envío el parte del trabajo realizado${q.desc ? ' (' + q.desc + ')' : ''} el ${fD(q.f)}. Si está todo correcto, puedes firmarlo con el dedo aquí:\n${url}\n\nUn saludo, ${S.emp.nombre}`,
    q.tel,
    'Parte de trabajo ' + q.num,
    () => {
      q.env = lhoy();
      save();
      render();
    }
  );
}
/* el dueño cambia el estado en la app: se refleja en la página pública */
function enlSet(obj, c) {
  const tok = obj && obj.lnk;
  if (!tok || !enlOk() || !PUB[tok]) return;
  Object.assign(PUB[tok], c);
  FB.updateDoc(FB.doc(SY.db, 'pub', tok), c).catch(e => console.warn(e));
}
function enlEstado(p) {
  enlSet(
    p,
    p.estado === 'Aceptado'
      ? { estado: 'aceptado', proc: (PUB[p.lnk] && PUB[p.lnk].proc) || 'app' }
      : p.estado === 'Rechazado'
        ? { estado: 'rechazado' }
        : { estado: 'pend', proc: '' }
  );
}
function enlEstadoPcl(q) {
  enlSet(
    q,
    q.firma || q.estado === 'conforme'
      ? { estado: 'firmado', proc: (PUB[q.lnk] && PUB[q.lnk].proc) || 'app' }
      : { estado: 'pend', proc: '', firma: '', nombre: '' }
  );
}
function enlBorra(obj) {
  const tok = obj && obj.lnk;
  if (!tok || !enlOk()) return;
  delete PUB[tok];
  FB.deleteDoc(FB.doc(SY.db, 'pub', tok)).catch(e => console.warn(e));
}
/* aceptación o firma hecha por el cliente: la procesa un solo dispositivo */
async function enlProcesa() {
  if (!enlOk()) return;
  for (const [tok, x] of Object.entries(PUB)) {
    if (
      x.proc ||
      !((x.tipo === 'p' && x.estado === 'aceptado') || (x.tipo === 'pt' && x.estado === 'firmado')) ||
      ENL_BUSY.has(tok)
    )
      continue;
    /* si a este dispositivo aún no le ha llegado el presupuesto/parte, lo deja para otro o para más tarde */
    if (!(x.tipo === 'p' ? S.pres.some(q => q.id == x.ref) : (S.pcl || []).some(q => q.id == x.ref)))
      continue;
    ENL_BUSY.add(tok);
    try {
      const ref = FB.doc(SY.db, 'pub', tok),
        ok = await FB.runTransaction(SY.db, async tr => {
          const s = await tr.get(ref),
            d = s.data();
          if (!d || d.proc) return null;
          tr.update(ref, { proc: SY.dev || 'app' });
          return d;
        });
      if (ok) {
        x.proc = SY.dev || 'app';
        enlAplica(tok, ok);
      }
    } catch (e) {
      console.warn('enlProcesa', e);
    } finally {
      ENL_BUSY.delete(tok);
    }
  }
}
const limpiaFirma = s => {
  let n = 0;
  const A = [];
  try {
    for (const st of JSON.parse(s)) {
      if (!Array.isArray(st)) continue;
      const L = [];
      for (const q of st) {
        if (n++ > 6000) break;
        if (Array.isArray(q))
          L.push([
            Math.min(600, Math.max(0, Math.round(+q[0] || 0))),
            Math.min(240, Math.max(0, Math.round(+q[1] || 0)))
          ]);
      }
      if (L.length) A.push(L);
    }
  } catch (_) {}
  return A;
};
function enlAplica(tok, x) {
  const ms = tsMs(x.fAcep) || Date.now(),
    dia = dstr(new Date(ms)),
    n =
      String(x.nombre || '')
        .slice(0, 80)
        .trim() || '(sin nombre)';
  if (x.tipo === 'p') {
    const p = S.pres.find(q => q.id == x.ref);
    if (!p) return;
    if (p.estado !== 'Pendiente') {
      toast(
        `${n} ha aceptado por el enlace el presupuesto P${p.num}, pero aquí estaba «${p.estado}». Revísalo.`,
        1
      );
      return;
    }
    aceptarCore(p, { n, f: dia, ts: ms });
    S.age = S.age || [];
    S.age.push({
      id: uid(),
      ok: true,
      tit: '✅ ' + p.cliente + ' ha aceptado el presupuesto P' + p.num + ' (por enlace, firmado: ' + n + ')',
      tipo: 'Otro',
      f: dia,
      hora: p2(new Date(ms).getHours()) + ':' + p2(new Date(ms).getMinutes()),
      rep: '',
      dir: '',
      obra: '',
      nota: '',
      pres: p.id
    });
    save();
    render();
    toast(
      `✅ ${p.cliente} ha aceptado el presupuesto P${p.num}. Obra creada${presAnt(p) > 0 ? ' · anticipo del ' + presAnt(p) + ' % pendiente' : ''}.`
    );
  } else {
    const q = pclF(x.ref);
    if (!q) return;
    if (q.firma) {
      toast(`${n} ha firmado por el enlace el parte ${q.num}, pero ya estaba firmado aquí.`, 1);
      return;
    }
    const s = limpiaFirma(x.firma);
    if (!s.length) return;
    q.firma = { n, f: dia, s, w: 600, h: 240, rem: 1 };
    q.estado = 'conforme';
    q.fc = dia;
    save();
    render();
    toast(`✍️ ${n} ha firmado el parte ${q.num}: ya puedes facturar.`);
  }
}
