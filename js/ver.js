/* ---------- página pública (ver.html#t=TOKEN): el cliente ve el presupuesto y lo acepta, o firma el parte ----------
 Sin SDK ni cuenta: API REST de Firestore. Las reglas solo dejan sumar una vista/descarga y aceptar o firmar una vez. */
(function () {
  const C = typeof FB_CONFIG !== 'undefined' ? FB_CONFIG : {},
    tok = (/[#&]t=([A-Za-z0-9]{16,64})/.exec(location.hash) || [])[1],
    V = document.getElementById('v');
  const BASE = C.emu ? 'http://127.0.0.1:8080/v1' : 'https://firestore.googleapis.com/v1',
    DB = 'projects/' + C.projectId + '/databases/(default)/documents',
    NAME = DB + '/pub/' + tok,
    KEY = C.emu ? '' : '?key=' + encodeURIComponent(C.apiKey || '');
  /* en los dispositivos del dueño (los que usan la app) no se cuentan las visitas */
  let dueno = false;
  try {
    dueno = !!(localStorage.getItem('co_own') || localStorage.getItem('co_dev'));
  } catch (_) {}
  const val = v =>
    !v
      ? null
      : 'stringValue' in v
        ? v.stringValue
        : 'integerValue' in v
          ? +v.integerValue
          : 'doubleValue' in v
            ? v.doubleValue
            : 'booleanValue' in v
              ? v.booleanValue
              : 'timestampValue' in v
                ? Date.parse(v.timestampValue)
                : null;
  const fDia = ms =>
    new Date(ms).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const msg = (h, cl) => `<div class="st ${cl || 'in'}">${h}</div>`;
  async function leer() {
    const r = await fetch(BASE + '/' + NAME + KEY, { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(),
      D = {};
    Object.entries(j.fields || {}).forEach(([k, v]) => (D[k] = val(v)));
    return D;
  }
  async function commit(fields, mask, tr) {
    const w = {
      update: { name: NAME, fields: fields || {} },
      updateMask: { fieldPaths: mask || [] },
      updateTransforms: tr,
      currentDocument: { exists: true }
    };
    const r = await fetch(BASE + '/' + DB + ':commit' + KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: [w] })
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  const ahora = k => ({ fieldPath: k, setToServerValue: 'REQUEST_TIME' }),
    mas1 = k => ({ fieldPath: k, increment: { integerValue: '1' } });
  /* el contenido lo escribe el dueño: aun así se reconstruye con tipos fijos antes de pintarlo */
  const S_ = x => String(x ?? '').slice(0, 4000),
    N_ = x => {
      const n = +x;
      return isFinite(n) ? n : 0;
    };
  function limpia(t, tipo) {
    const e = t.e || {},
      c = t.c || {},
      cf = t.conf;
    return {
      tit: tipo === 'pt' ? 'PARTE DE TRABAJO' : 'PRESUPUESTO',
      num: S_(t.num),
      f: S_(t.f),
      meta: (Array.isArray(t.meta) ? t.meta : []).slice(0, 8).map(m => [esc(S_(m && m[0])), S_(m && m[1])]),
      e: {
        nombre: S_(e.nombre),
        nif: S_(e.nif),
        dir: S_(e.dir),
        tel: S_(e.tel),
        mail: S_(e.mail),
        inst: S_(e.inst),
        logo: /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(e.logo || '') ? e.logo : ''
      },
      c: {
        nombre: S_(c.nombre),
        nif: S_(c.nif),
        dir: S_(c.dir),
        desc: S_(c.desc),
        tel: tipo === 'p' ? S_(c.tel) : ''
      },
      pro: tipo === 'p' && t.pro ? 1 : 0,
      det: tipo === 'p' && t.det ? 1 : 0,
      obj: tipo === 'p' ? S_(t.obj) : '',
      res:
        tipo === 'p' && Array.isArray(t.res)
          ? t.res.slice(0, 60).map(r => [S_(r && r[0]), N_(r && r[1])])
          : null,
      antL: tipo === 'p' && Array.isArray(t.antL) ? [S_(t.antL[0]), N_(t.antL[1])] : null,
      conds: tipo === 'p' && Array.isArray(t.conds) ? t.conds.slice(0, 20).map(S_) : null,
      firm: tipo === 'p' && t.firm ? 1 : 0,
      hm: tipo !== 'pt' ? 1 : 0,
      ck: tipo === 'pt' ? 1 : 0,
      ckL: tipo === 'pt' ? ['', ''] : null,
      gr: 0,
      ls: (Array.isArray(t.ls) ? t.ls : []).slice(0, 400).map(l =>
        l && l.hd !== undefined
          ? { hd: S_(l.hd), n: S_(l.n) }
          : {
              con: S_(l && l.con),
              cant: N_(l && l.cant),
              pu: N_(l && l.pu),
              u: S_(l && l.u),
              imp: N_(l && l.imp),
              val: S_(l && l.val),
              res: S_(l && l.res),
              k: l && l.k ? S_(l.k) : '',
              tr: S_(l && l.tr),
              n: S_(l && l.n),
              st: l && l.st ? 1 : 0
            }
      ),
      b: N_(t.b),
      iva: N_(t.iva),
      irpf: N_(t.irpf),
      t: N_(t.t),
      pie: S_(t.pie),
      antN: tipo === 'p' ? S_(t.antN) : '',
      fr:
        tipo === 'p' &&
        t.fr &&
        typeof t.fr.img === 'string' &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(t.fr.img) &&
        N_(t.fr.w) > 0 &&
        N_(t.fr.h) > 0
          ? { img: t.fr.img, w: N_(t.fr.w), h: N_(t.fr.h) }
          : null,
      conf: cf && tipo === 'pt' ? { n: '', f: '', s: null, w: 600, h: 240, ok: false } : null
    };
  }
  /* orden de trabajo para un ayudante: solo lectura, se recarga sola cada minuto */
  let otT = null,
    otVis = false;
  function pintaOt(d) {
    let t, e;
    try {
      const j = JSON.parse(d.d || '{}');
      e = j.e || {};
      const S_ = v => String(v == null ? '' : v).slice(0, 2000),
        A_ = v => (Array.isArray(v) ? v.slice(0, 300) : []);
      t = {
        obra: S_(j.obra),
        desc: S_(j.desc),
        dir: S_(j.dir),
        tel: S_(j.tel).replace(/[^\d+ ]/g, ''),
        f: /^\d{4}-\d{2}-\d{2}$/.test(j.f) ? j.f : '',
        hor: S_(j.hor),
        quien: S_(j.quien),
        nota: S_(j.nota),
        hecho: !!j.hecho,
        tar: A_(j.tar).map(x => [S_(x && x[0]), !!(x && x[1])]),
        herr: A_(j.herr).map(S_),
        mats: A_(j.mats).map(m => [S_(m && m[0]), S_(m && m[1]).replace('.', ','), S_(m && m[2])])
      };
    } catch (_) {
      V.innerHTML = msg('La orden no se puede mostrar.', 'ko');
      return;
    }
    const emp = String(e.nombre || '').slice(0, 80) || 'el electricista',
      etel = String(e.tel || '').replace(/\D/g, ''),
      wa = etel ? 'https://wa.me/' + (etel.length === 9 ? '34' : '') + etel : '',
      dia = t.f
        ? new Date(t.f + 'T12:00').toLocaleDateString('es-ES', {
            weekday: 'long',
            day: 'numeric',
            month: 'long'
          })
        : '',
      vivo = !d.anulado && Date.now() < d.vence,
      li = (L, fm) => L.map(x => `<div class="ln" style="align-items:center">${fm(x)}</div>`).join(''),
      n = t.tar.length,
      h = t.tar.filter(x => x[1]).length;
    document.title = 'Orden de trabajo · ' + t.obra;
    if (!vivo) {
      V.innerHTML = msg('Este enlace ya no está disponible. Pregunta a ' + esc(emp) + '.', 'ko');
      return;
    }
    V.innerHTML = `${t.hecho ? msg('✅ Esta orden ya está terminada.', 'ok') : ''}<div class="card"><div class="m">ORDEN DE TRABAJO${emp ? ' · ' + esc(emp) : ''}</div><b style="font-size:20px">${esc(t.obra)}</b>${t.desc ? `<div>${esc(t.desc)}</div>` : ''}
 <p style="margin:10px 0 0;font-size:17px">📅 <b>${esc(dia.replace(/^./, c => c.toUpperCase()))}</b>${t.hor ? '<br>🕘 ' + esc(t.hor) : ''}</p>
 ${t.dir ? `<p style="margin:8px 0 0">📍 ${esc(t.dir)}</p>` : ''}${t.quien ? `<p class="m" style="margin:6px 0 0">👷 ${esc(t.quien)}</p>` : ''}
 <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${t.dir ? `<a class="btn p" style="flex:1;text-decoration:none;text-align:center" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(t.dir)}">🗺️ Cómo llegar</a>` : ''}${t.tel ? `<a class="btn" style="flex:1;text-decoration:none;text-align:center" href="tel:${esc(t.tel.replace(/ /g, ''))}">📞 Llamar al cliente</a>` : ''}</div></div>
 ${t.nota ? `<div class="card"><b>📝 Notas</b><p style="margin:6px 0 0;white-space:pre-wrap">${esc(t.nota)}</p></div>` : ''}
 <div class="card"><b>📝 Tareas</b>${n ? `<span class="m"> · ${h}/${n} hechas</span>` : ''}${li(t.tar, x => `<span style="${x[1] ? 'text-decoration:line-through;color:var(--m)' : ''}">${x[1] ? '✅' : '⬜'} ${esc(x[0])}</span>`) || '<p class="m">Sin tareas</p>'}</div>
 <div class="card"><b>🔧 Herramientas a llevar</b>${li(t.herr, x => `<span>${esc(x)}</span>`) || '<p class="m">Ninguna</p>'}</div>
 <div class="card"><b>📦 Material a llevar</b>${li(t.mats, m => `<span>${esc(m[0])}</span><b>${esc(m[1])}${m[2] ? ' ' + esc(m[2]) : ''}</b>`) || '<p class="m">Ninguno</p>'}</div>
 ${wa ? `<p style="text-align:center;margin-top:14px"><a class="btn ok" href="${esc(wa)}" target="_blank" rel="noopener" style="text-decoration:none">💬 Escribir a ${esc(emp)}</a></p>` : ''}<p class="nota">Esta orden se actualiza sola si hay cambios.</p>`;
    if (!otVis) {
      otVis = true;
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) carga(true);
      });
    }
    clearTimeout(otT);
    otT = setTimeout(() => {
      if (!document.hidden) carga(true);
    }, 60000);
  }
  function pinta(d) {
    if (d.tipo === 'ot') return pintaOt(d);
    let t;
    try {
      t = limpia(JSON.parse(d.d || '{}'), d.tipo);
    } catch (_) {
      V.innerHTML = msg('El documento no se puede mostrar.', 'ko');
      return;
    }
    const emp = t.e.nombre || 'la empresa',
      tel = t.e.tel,
      wa = tel
        ? 'https://wa.me/' +
          (String(tel).replace(/\D/g, '').length === 9 ? '34' : '') +
          String(tel).replace(/\D/g, '')
        : '';
    document.title = (d.tipo === 'pt' ? 'Parte de trabajo ' : 'Presupuesto ') + t.num + ' · ' + emp;
    const vivo = !d.anulado && d.estado === 'pend' && Date.now() < d.vence,
      cad = !d.anulado && d.estado === 'pend' && Date.now() >= d.vence;
    let top = '',
      acc = '';
    if (d.tipo === 'p') {
      if (d.estado === 'aceptado')
        top = msg(
          '✅ Presupuesto aceptado' +
            (d.nombre ? ' por ' + esc(d.nombre) : '') +
            (d.fAcep ? ' el ' + fDia(d.fAcep) : '') +
            '. ¡Gracias!' +
            (t.antN ? ' ' + esc(t.antN) : ''),
          'ok'
        );
      else if (d.anulado || d.estado !== 'pend')
        top = msg(
          'Este presupuesto ya no está disponible. Si tienes dudas, contacta con ' + esc(emp) + '.',
          'ko'
        );
      else if (cad)
        top = msg(
          'Este presupuesto caducó el ' + fDia(d.vence) + '. Contacta con ' + esc(emp) + ' para renovarlo.',
          'ko'
        );
      else top = msg('Válido hasta el ' + fDia(d.vence) + '.');
      if (vivo)
        acc = `<div class="card" id="acp"><b style="font-size:17px">Aceptar el presupuesto</b><label for="nm">Tu nombre y apellidos</label><input type="text" id="nm" autocomplete="name" maxlength="80">
   <label class="ck"><input type="checkbox" id="ok"> <span>He leído el presupuesto y sus condiciones (validez y forma de pago) y lo acepto.</span></label>${t.antN ? `<p class="m">⏳ ${esc(t.antN)}</p>` : ''}<button class="btn ok big" id="ba">✅ Acepto el presupuesto</button></div>`;
    } else {
      if (d.estado === 'firmado')
        top = msg(
          '✍️ Parte firmado' +
            (d.nombre ? ' por ' + esc(d.nombre) : '') +
            (d.fAcep ? ' el ' + fDia(d.fAcep) : '') +
            '. ¡Gracias!',
          'ok'
        );
      else if (!vivo) top = msg('Este enlace ya no está disponible. Contacta con ' + esc(emp) + '.', 'ko');
      if (vivo)
        acc = `<div class="card" id="acp"><b style="font-size:17px">Conformidad del trabajo</b><p class="m">Si el trabajo está bien, pon tu nombre y firma con el dedo dentro del recuadro.</p><label for="nm">Tu nombre y apellidos</label><input type="text" id="nm" autocomplete="name" maxlength="80">
   <canvas id="fc" width="600" height="240"></canvas><div style="display:flex;gap:8px;margin-top:8px"><button class="btn" id="bl" type="button">🧽 Borrar firma</button></div>
   <label class="ck"><input type="checkbox" id="ok"> <span>Confirmo que el trabajo descrito está realizado y lo recibo conforme.</span></label><button class="btn ok big" id="ba">✍️ Firmar y dar conformidad</button></div>`;
    }
    const pdf = d.tipo === 'p' && d.pdf ? '<button class="btn p big" id="bp">📄 Descargar PDF</button>' : '';
    V.innerHTML = `${top}<div id="doc">${docHtml(t)}</div>${pdf}${acc}${wa ? `<p style="text-align:center;margin-top:14px"><a class="btn" href="${esc(wa)}" target="_blank" rel="noopener" style="text-decoration:none">💬 Escribir a ${esc(emp)}</a></p>` : ''}<p class="nota">Este enlace registra cuándo se consulta ${d.tipo === 'pt' ? 'el parte' : 'el presupuesto'}.</p>`;
    const bp = document.getElementById('bp');
    if (bp)
      bp.onclick = () => {
        const b = atob(d.pdf),
          u = new Uint8Array(b.length);
        for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([u], { type: 'application/pdf' })),
          a = document.createElement('a');
        a.href = url;
        a.download = String(d.nom || 'presupuesto.pdf').replace(/[^\w.\-Á-ú]/g, '_');
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        if (!dueno) commit({}, [], [mas1('pdfs'), ahora('ultPdf')]).catch(() => {});
      };
    if (!vivo) return;
    let st = [],
      cur = null;
    const cv = document.getElementById('fc');
    if (cv) {
      const cx = cv.getContext('2d'),
        draw = () => {
          cx.clearRect(0, 0, 600, 240);
          cx.strokeStyle = '#cbd5e1';
          cx.lineWidth = 1;
          cx.beginPath();
          cx.moveTo(30, 200);
          cx.lineTo(570, 200);
          cx.stroke();
          cx.strokeStyle = '#111';
          cx.lineWidth = 3;
          cx.lineCap = 'round';
          cx.lineJoin = 'round';
          [...st, ...(cur ? [cur] : [])].forEach(a => {
            cx.beginPath();
            cx.moveTo(a[0][0], a[0][1]);
            if (a.length === 1) cx.lineTo(a[0][0] + 0.1, a[0][1]);
            a.slice(1).forEach(q => cx.lineTo(q[0], q[1]));
            cx.stroke();
          });
        };
      const pt = e => {
        const r = cv.getBoundingClientRect();
        return [
          Math.round(((e.clientX - r.left) * 600) / r.width),
          Math.round(((e.clientY - r.top) * 240) / r.height)
        ];
      };
      cv.onpointerdown = e => {
        e.preventDefault();
        cv.setPointerCapture(e.pointerId);
        cur = [pt(e)];
        draw();
      };
      cv.onpointermove = e => {
        if (!cur) return;
        const q = pt(e),
          l = cur[cur.length - 1];
        if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) >= 2) {
          cur.push(q);
          draw();
        }
      };
      cv.onpointerup = cv.onpointercancel = () => {
        if (cur) {
          st.push(cur);
          cur = null;
          draw();
        }
      };
      document.getElementById('bl').onclick = () => {
        st = [];
        cur = null;
        draw();
      };
      draw();
    }
    const ba = document.getElementById('ba'),
      er = m => {
        const p = document.createElement('div');
        p.innerHTML = msg(m, 'ko');
        ba.after(p.firstChild);
        setTimeout(() => {
          const x = ba.nextSibling;
          if (x && x.classList && x.classList.contains('st')) x.remove();
        }, 5000);
      };
    ba.onclick = async () => {
      const n = document.getElementById('nm').value.trim();
      if (n.length < 2) return er('Escribe tu nombre');
      if (!document.getElementById('ok').checked) return er('Marca la casilla para confirmar');
      if (cv && !st.length) return er('Falta la firma');
      ba.disabled = true;
      ba.textContent = 'Enviando…';
      try {
        if (d.tipo === 'p')
          await commit(
            { estado: { stringValue: 'aceptado' }, nombre: { stringValue: n } },
            ['estado', 'nombre'],
            [ahora('fAcep')]
          );
        else
          await commit(
            {
              estado: { stringValue: 'firmado' },
              nombre: { stringValue: n },
              firma: { stringValue: JSON.stringify(st) }
            },
            ['estado', 'nombre', 'firma'],
            [ahora('fAcep')]
          );
        carga(1);
      } catch (e) {
        ba.disabled = false;
        ba.textContent = 'Reintentar';
        er(
          'No se ha podido enviar. Comprueba la conexión e inténtalo de nuevo. Si el problema sigue, contacta con ' +
            esc(emp) +
            '.'
        );
      }
    };
  }
  async function carga(sinVista) {
    try {
      if (!tok || !C.projectId) throw 0;
      const d = await leer();
      if (!d) {
        V.innerHTML = msg('Este enlace no existe o ya no está disponible.', 'ko');
        return;
      }
      pinta(d);
      if (!sinVista && !dueno) {
        let ya = false;
        try {
          ya = sessionStorage.getItem('v_' + tok) === '1';
          sessionStorage.setItem('v_' + tok, '1');
        } catch (_) {}
        if (!ya) commit({}, [], [mas1('vistas'), ahora('ultVista')]).catch(() => {});
      }
    } catch (e) {
      V.innerHTML = msg(
        'No se ha podido cargar el documento. Comprueba la conexión y vuelve a abrir el enlace.',
        'ko'
      );
    }
  }
  carga();
})();
