/* ---------- página pública (ver.html#t=TOKEN): el cliente ve el presupuesto y lo acepta, o firma el parte ----------
 Sin SDK ni cuenta: API REST de Firestore. Las reglas solo dejan sumar una vista/descarga y aceptar o firmar una vez. */
(function () {
  const C = typeof FB_CONFIG !== 'undefined' ? FB_CONFIG : {},
    tok = (/[#&]t=([A-Za-z0-9]{16,64})/.exec(location.hash) || [])[1],
    aTok = (/[#&]a=([A-Za-z0-9]{16,64})/.exec(location.hash) || [])[1],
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
  async function leer(nm) {
    const r = await fetch(BASE + '/' + (nm || NAME) + KEY, { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(),
      D = {};
    Object.entries(j.fields || {}).forEach(([k, v]) => (D[k] = val(v)));
    return D;
  }
  async function commit(fields, mask, tr, nm) {
    const w = {
      update: { name: nm || NAME, fields: fields || {} },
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
  /* ---------- ayudante ----------
     ver.html#a=TOKEN: su página con las órdenes que le has mandado (documento pub tipo 'ay').
     ver.html#t=ORDEN&a=TOKEN: una orden; al terminar rellena el parte (tareas, horas en total, material gastado,
     nota y, si hace falta, la firma del cliente) y lo envía: se guarda en el campo rep de la orden, que solo se
     puede cambiar mientras el dueño no lo haya aceptado (repOk). */
  const AYN = aTok ? DB + '/pub/' + aTok : '';
  addEventListener('hashchange', () => location.reload());
  const T_ = (v, n) => String(v == null ? '' : v).slice(0, n || 2000),
    A_ = (v, n) => (Array.isArray(v) ? v.slice(0, n || 300) : []),
    num = v => Math.max(0, Math.min(99999, Math.round((+String(v).replace(',', '.') || 0) * 100) / 100)),
    cap = x => x.replace(/^./, c => c.toUpperCase()),
    diaL = f =>
      f
        ? cap(
            new Date(f + 'T12:00').toLocaleDateString('es-ES', {
              weekday: 'long',
              day: 'numeric',
              month: 'long'
            })
          )
        : '',
    hoyS = () => {
      const d = new Date();
      return (
        d.getFullYear() +
        '-' +
        String(d.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(d.getDate()).padStart(2, '0')
      );
    },
    masD = (f, n) => {
      const d = new Date(f + 'T12:00');
      d.setDate(d.getDate() + n);
      return (
        d.getFullYear() +
        '-' +
        String(d.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(d.getDate()).padStart(2, '0')
      );
    };
  function parseRep(x) {
    try {
      const r = JSON.parse(x || 'null');
      if (!r) return null;
      const L = v => A_(v, 300).map(z => T_(z, 120)),
        pc = r.pc && typeof r.pc === 'object' ? r.pc : null;
      return {
        env: r.env === 0 ? 0 : 1,
        h: num(r.h),
        tar: A_(r.tar).map(v => (v ? 1 : 0)),
        mats: A_(r.mats, 100).map(m => [
          m && m[0] != null && m[0] !== '' ? T_(m[0], 30) : null,
          T_(m && m[1], 120),
          num(m && m[2]),
          T_(m && m[3], 12)
        ]),
        nota: T_(r.nota, 1500),
        carga: { h: L(r.carga && r.carga.h), m: L(r.carga && r.carga.m) },
        pc: pc
          ? {
              cli: T_(pc.cli, 120),
              trab: T_(pc.trab, 3000),
              fin: pc.fin === 'pend' ? 'pend' : 'ok',
              pend: T_(pc.pend, 1500),
              obs: T_(pc.obs, 1500)
            }
          : null,
        fir: r.fir && Array.isArray(r.fir.s) ? { n: T_(r.fir.n, 80), s: r.fir.s } : null
      };
    } catch (_) {
      return null;
    }
  }
  const sinTilde = s =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[.,]/g, ' ');
  /* lo que el ayudante marca como cargado (herramientas y material), por nombre */
  let CARGA = { h: new Set(), m: new Set() },
    cargaT = null;
  /* página del ayudante: sus órdenes por días */
  async function cargaAy() {
    let a;
    try {
      a = await leer(AYN);
    } catch (_) {
      V.innerHTML = msg('No se ha podido cargar. Comprueba la conexión y vuelve a abrir el enlace.', 'ko');
      return;
    }
    if (!a || a.tipo !== 'ay' || a.anulado || Date.now() >= a.vence) {
      V.innerHTML = msg('Este enlace ya no está disponible. Pide uno nuevo.', 'ko');
      return;
    }
    let j = {};
    try {
      j = JSON.parse(a.d || '{}');
    } catch (_) {}
    const emp = T_((j.e || {}).nombre, 80),
      O = A_(j.ords, 60).filter(o => o && /^[A-Za-z0-9]{16,64}$/.test(o.t));
    document.title = 'Mis órdenes · ' + T_(j.nom, 60);
    /* estado de cada orden (parte enviado / aceptado) */
    const est = await Promise.all(
      O.map(o =>
        leer(DB + '/pub/' + o.t)
          .then(d =>
            d && !d.anulado
              ? { rep: !!(parseRep(d.rep) || {}).env, ok: !!d.repOk, hecho: /"hecho":1/.test(d.d || '') }
              : null
          )
          .catch(() => ({}))
      )
    );
    const td = hoyS(),
      L = O.map((o, i) => ({ ...o, e: est[i] })).filter(o => o.e),
      it = o =>
        `<a class="card" style="display:block;text-decoration:none;color:inherit" href="#t=${o.t}&a=${aTok}"><div class="row"><b>${esc(T_(o.obra, 120))}</b>${o.e.ok ? '<span class="tag" style="color:#059669">✅ Aceptado</span>' : o.e.rep ? '<span class="tag" style="color:#0369a1">📤 Parte enviado</span>' : ''}</div><div class="m">${esc(diaL(o.f))}${o.hor ? ' · ' + esc(T_(o.hor, 40)) : ''}</div>${o.dir ? `<div class="m">📍 ${esc(T_(o.dir, 200))}</div>` : ''}</a>`,
      sec = (t, A) =>
        A.length ? `<h3 style="margin:18px 0 4px">${t} · ${A.length}</h3>${A.map(it).join('')}` : '',
      pend = L.filter(o => !o.e.ok),
      hechas = L.filter(o => o.e.ok);
    V.innerHTML = `<div class="card"><div class="m">${emp ? esc(emp) + ' · ' : ''}MIS ÓRDENES DE TRABAJO</div><b style="font-size:20px">Hola, ${esc(T_(j.nom, 60))}</b><p class="m" style="margin:6px 0 0">Aquí tienes las órdenes que te mandan. Toca una para verla y, al terminar, envía tu parte con las horas y el material.</p><p class="m" style="margin:6px 0 0">📌 Guarda esta página en la pantalla de inicio (menú del navegador → «Añadir a pantalla de inicio»).</p></div>
 ${sec(
   '⚠️ Atrasadas',
   pend.filter(o => o.f < td)
 )}${sec(
   'Hoy',
   pend.filter(o => o.f === td)
 )}${sec(
   'Mañana',
   pend.filter(o => o.f === masD(td, 1))
 )}${sec(
   'Próximas',
   pend.filter(o => o.f > masD(td, 1))
 )}
 ${pend.length ? '' : '<p class="m" style="text-align:center;margin-top:20px">No tienes órdenes pendientes.</p>'}${hechas.length ? sec('✅ Aceptadas', hechas.slice(0, 15)) : ''}<p class="nota">Esta página se actualiza sola.</p>`;
    if (!dueno) {
      let ya = false;
      try {
        ya = sessionStorage.getItem('v_' + aTok) === '1';
        sessionStorage.setItem('v_' + aTok, '1');
      } catch (_) {}
      if (!ya) commit({}, [], [mas1('vistas'), ahora('ultVista')], AYN).catch(() => {});
    }
    clearTimeout(otT);
    otT = setTimeout(() => {
      if (!document.hidden) cargaAy();
    }, 60000);
  }
  /* orden de trabajo: la ve el ayudante y rellena su parte */
  let otT = null,
    otVis = false,
    otEd = false;
  function pintaOt(d, ay) {
    let t, e;
    try {
      const j = JSON.parse(d.d || '{}');
      e = j.e || {};
      t = {
        obra: T_(j.obra),
        desc: T_(j.desc),
        dir: T_(j.dir),
        tel: T_(j.tel).replace(/[^\d+ ]/g, ''),
        f: /^\d{4}-\d{2}-\d{2}$/.test(j.f) ? j.f : '',
        hor: T_(j.hor),
        quien: T_(j.quien),
        nota: T_(j.nota),
        hecho: !!j.hecho,
        tar: A_(j.tar).map(x => [T_(x && x[0]), !!(x && x[1])]),
        herr: A_(j.herr).map(x => T_(x)),
        mats: A_(j.mats).map(m => [
          T_(m && m[0]),
          num(m && m[1]),
          T_(m && m[2], 12),
          m && m[3] != null ? T_(m[3], 30) : null
        ])
      };
    } catch (_) {
      V.innerHTML = msg('La orden no se puede mostrar.', 'ko');
      return;
    }
    let stock = [];
    try {
      stock =
        ay && ay.d
          ? A_(JSON.parse(ay.d).st, 3000).map(x => [T_(x && x[0], 30), T_(x && x[1], 120), T_(x && x[2], 12)])
          : [];
    } catch (_) {}
    const emp = String(e.nombre || '').slice(0, 80) || 'el electricista',
      etel = String(e.tel || '').replace(/\D/g, ''),
      wa = etel ? 'https://wa.me/' + (etel.length === 9 ? '34' : '') + etel : '',
      vivo = !d.anulado && Date.now() < d.vence,
      rep = parseRep(d.rep),
      sent = !!(rep && rep.env),
      abierta = vivo && !d.repOk,
      n = t.tar.length,
      h = t.tar.filter(x => x[1]).length,
      volver = aTok
        ? `<p style="margin:0 0 8px"><a class="btn" href="#a=${aTok}" style="text-decoration:none">← Mis órdenes</a></p>`
        : '';
    document.title = 'Orden de trabajo · ' + t.obra;
    if (!vivo) {
      V.innerHTML = volver + msg('Este enlace ya no está disponible. Pregunta a ' + esc(emp) + '.', 'ko');
      return;
    }
    if (!otEd) CARGA = { h: new Set(rep ? rep.carga.h : []), m: new Set(rep ? rep.carga.m : []) };
    const enviado = sent
      ? msg(
          d.repOk
            ? '✅ Tu parte está aceptado. ¡Gracias!'
            : '📤 Parte enviado' +
                (d.fRep
                  ? ' el ' + fDia(d.fRep) + ' a las ' + new Date(d.fRep).toTimeString().slice(0, 5)
                  : '') +
                '. Lo revisará ' +
                esc(emp) +
                '. Si te has equivocado, puedes cambiarlo y volver a enviarlo.',
          d.repOk ? 'ok' : 'in'
        )
      : '';
    /* herramientas y material con casilla para marcar lo que se lleva */
    const lista = (k, L, fm) =>
        L.map(
          (x, i) =>
            `<label class="ln" style="align-items:center;cursor:pointer;margin:0"><span style="display:flex;gap:12px;align-items:center;font-weight:400">${abierta ? `<input type="checkbox" data-c="${k}" data-i="${i}" ${CARGA[k].has(k === 'h' ? x : x[0]) ? 'checked' : ''} style="width:24px;height:24px;flex:0 0 auto">` : CARGA[k].has(k === 'h' ? x : x[0]) ? '✅' : ''}<span>${fm(x)}</span></span></label>`
        ).join(''),
      cuenta = (k, L) => {
        const c = L.filter(x => CARGA[k].has(k === 'h' ? x : x[0])).length;
        return L.length
          ? `<span class="m" id="cn-${k}"> · ${c}/${L.length} cargado${c === L.length ? ' ✅' : ''}</span>`
          : '';
      };
    V.innerHTML = `${volver}${t.hecho && !sent ? msg('✅ Esta orden ya está terminada.', 'ok') : ''}${enviado}<div class="card"><div class="m">ORDEN DE TRABAJO${emp ? ' · ' + esc(emp) : ''}</div><b style="font-size:20px">${esc(t.obra)}</b>${t.desc ? `<div>${esc(t.desc)}</div>` : ''}
 <p style="margin:10px 0 0;font-size:17px">📅 <b>${esc(diaL(t.f))}</b>${t.hor ? '<br>🕘 ' + esc(t.hor) : ''}</p>
 ${t.dir ? `<p style="margin:8px 0 0">📍 ${esc(t.dir)}</p>` : ''}${t.quien ? `<p class="m" style="margin:6px 0 0">👷 ${esc(t.quien)}</p>` : ''}
 <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${t.dir ? `<a class="btn p" style="flex:1;text-decoration:none;text-align:center" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(t.dir)}">🗺️ Cómo llegar</a>` : ''}${t.tel ? `<a class="btn" style="flex:1;text-decoration:none;text-align:center" href="tel:${esc(t.tel.replace(/ /g, ''))}">📞 Llamar al cliente</a>` : ''}</div></div>
 ${t.nota ? `<div class="card"><b>📝 Notas</b><p style="margin:6px 0 0;white-space:pre-wrap">${esc(t.nota)}</p></div>` : ''}
 <div class="card"><b>📝 Tareas</b>${n ? `<span class="m"> · ${h}/${n} hechas</span>` : ''}${t.tar.map(x => `<div class="ln"><span style="${x[1] ? 'text-decoration:line-through;color:var(--m)' : ''}">${x[1] ? '✅' : '⬜'} ${esc(x[0])}</span></div>`).join('') || '<p class="m">Sin tareas</p>'}</div>
 <div class="card"><b>🔧 Herramientas a llevar</b>${cuenta('h', t.herr)}${abierta && t.herr.length ? '<p class="m" style="margin:2px 0 0">Márcalas al cargarlas en la furgoneta.</p>' : ''}${lista('h', t.herr, x => esc(x)) || '<p class="m">Ninguna</p>'}</div>
 <div class="card"><b>📦 Material a llevar</b>${cuenta('m', t.mats)}${abierta && t.mats.length ? '<p class="m" style="margin:2px 0 0">Márcalo al cargarlo.</p>' : ''}${lista('m', t.mats, m => `${esc(m[0])} · <b>${esc(String(m[1]).replace('.', ','))}${m[2] ? ' ' + esc(m[2]) : ''}</b>`) || '<p class="m">Ninguno</p>'}</div>
 <div id="parte"></div>
 ${wa ? `<p style="text-align:center;margin-top:14px"><a class="btn ok" href="${esc(wa)}" target="_blank" rel="noopener" style="text-decoration:none">💬 Escribir a ${esc(emp)}</a></p>` : ''}<p class="nota">Esta orden se actualiza sola si hay cambios.</p>`;
    /* cada casilla se guarda sola: le llega al dueño, que ve qué se ha llevado y dónde están sus herramientas */
    V.querySelectorAll('[data-c]').forEach(c => {
      c.onchange = () => {
        const k = c.dataset.c,
          L = k === 'h' ? t.herr : t.mats,
          x = L[+c.dataset.i],
          nm = k === 'h' ? x : x[0];
        c.checked ? CARGA[k].add(nm) : CARGA[k].delete(nm);
        const cn = document.getElementById('cn-' + k);
        if (cn) cn.outerHTML = cuenta(k, L);
        clearTimeout(cargaT);
        cargaT = setTimeout(() => {
          const base = parseRep(d.rep),
            r =
              base && base.env
                ? {
                    v: 2,
                    env: 1,
                    h: base.h,
                    tar: base.tar,
                    mats: base.mats,
                    nota: base.nota,
                    pc: base.pc,
                    fir: base.fir
                  }
                : { v: 2, env: 0 };
          r.carga = { h: [...CARGA.h], m: [...CARGA.m] };
          const js = JSON.stringify(r);
          commit({ rep: { stringValue: js } }, ['rep'], [ahora('fRep')])
            .then(() => (d.rep = js))
            .catch(() => {});
        }, 700);
      };
    });
    if (!d.repOk) {
      if (sent && !otEd) {
        const P = document.getElementById('parte');
        P.innerHTML = `<div class="card"><b>📋 Tu parte</b><p style="margin:6px 0 0">⏱️ ${esc(String(rep.h).replace('.', ','))} h${rep.mats.length ? ' · 📦 ' + rep.mats.length + ' material(es)' : ''}${rep.pc ? ' · 📄 parte para el cliente' : ''}${rep.fir ? ' · ✍️ firmado por ' + esc(rep.fir.n) : ''}</p><button class="btn big" id="bed" type="button">✏️ Cambiar el parte</button></div>`;
        document.getElementById('bed').onclick = () => {
          otEd = true;
          pintaOt(d, ay);
          document.getElementById('parte').scrollIntoView();
        };
      } else formParte(d, t, sent ? rep : null, stock, emp, () => carga(true));
    }
    if (!otVis) {
      otVis = true;
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !otEd) carga(true);
      });
    }
    clearTimeout(otT);
    otT = setTimeout(() => {
      if (!document.hidden && !otEd) carga(true);
    }, 60000);
  }
  /* el parte del ayudante: tareas hechas, horas en total, material gastado, nota y,
     si hace falta, el parte para el cliente con su firma (como el de la app) */
  function formParte(d, t, rep, stock, emp, listo) {
    const P = document.getElementById('parte'),
      M = rep
        ? rep.mats.map(m => ({ mid: m[0], nom: m[1], cant: m[2], u: m[3] }))
        : t.mats.map(m => ({ mid: m[3], nom: m[0], cant: m[1], u: m[2] })),
      tar = t.tar.map((x, i) => (rep ? !!rep.tar[i] : x[1])),
      hechas = () => t.tar.filter((x, i) => tar[i]).map(x => x[0]),
      faltan = () => t.tar.filter((x, i) => !tar[i]).map(x => x[0]),
      pc0 = rep && rep.pc,
      F = {
        h: rep && rep.h ? String(rep.h).replace('.', ',') : '',
        nota: rep ? rep.nota : '',
        q: '',
        pc: !!pc0,
        cli: (pc0 && pc0.cli) || t.obra,
        trab: pc0 ? pc0.trab : '',
        trabEd: !!pc0,
        fin: pc0 ? pc0.fin : '',
        pend: pc0 ? pc0.pend : '',
        pendEd: !!pc0,
        obs: pc0 ? pc0.obs : ''
      };
    let fir = rep && rep.fir ? { n: rep.fir.n, s: rep.fir.s } : null;
    const auto = () => {
      if (!F.trabEd) F.trab = hechas().join('\n');
      if (!F.pendEd) F.pend = faltan().join('\n');
      if (!F.fin) F.fin = faltan().length ? 'pend' : 'ok';
    };
    /* mientras lo rellena no se recarga la página sola */
    P.oninput = P.onchange = P.onpointerdown = () => (otEd = true);
    const inp =
      'width:100%;padding:10px;border:1px solid var(--b);border-radius:10px;font:inherit;font-size:16px;box-sizing:border-box';
    const pinta = () => {
      auto();
      P.innerHTML = `<div class="card" id="fp"><b style="font-size:18px">📋 Parte de trabajo</b><p class="m" style="margin:4px 0 0">Rellénalo al terminar y pulsa «Enviar parte».</p>
 ${t.tar.length ? `<label>Tareas que has hecho</label>${t.tar.map((x, i) => `<label class="ck"><input type="checkbox" data-t="${i}" ${tar[i] ? 'checked' : ''}> <span>${esc(x[0])}</span></label>`).join('')}` : ''}
 <label for="ph">Horas trabajadas en total</label><input type="text" inputmode="decimal" id="ph" placeholder="Ej: 6,5" value="${esc(F.h)}">
 <label>Material que has gastado</label><p class="m" style="margin:0 0 6px">Pon lo que has usado de verdad (0 si no lo usaste).</p>
 <div id="pml">${M.map((m, i) => `<div class="ln" style="align-items:center;gap:8px"><span style="flex:1">${esc(m.nom)}</span><input type="text" inputmode="decimal" data-m="${i}" value="${esc(String(m.cant).replace('.', ','))}" style="width:80px;padding:8px;border:1px solid var(--b);border-radius:8px;font-size:16px;text-align:center" aria-label="Cantidad de ${esc(m.nom)}"><span class="m" style="width:28px">${esc(m.u)}</span></div>`).join('') || '<p class="m">Nada todavía.</p>'}</div>
 <div style="position:relative;margin-top:8px"><input type="search" id="pmq" autocomplete="off" placeholder="🔍 Añadir material: escribe para buscar" value="${esc(F.q)}" style="${inp}"><div id="pmr"></div></div>
 <label for="pn">Notas (opcional)</label><textarea id="pn" rows="3" style="${inp}">${esc(F.nota)}</textarea>
 <label class="ck"><input type="checkbox" id="pck" ${F.pc ? 'checked' : ''}> <span>📄 Hacer parte para el cliente (para que lo firme). Solo si hace falta.</span></label><div id="pcw"></div>
 <button class="btn ok big" id="pen" type="button">📤 Enviar parte</button></div>`;
      const q = id => document.getElementById(id);
      P.querySelectorAll('[data-t]').forEach(
        c =>
          (c.onchange = () => {
            tar[+c.dataset.t] = c.checked;
            if (F.pc) {
              if (!F.trabEd && q('ct')) q('ct').value = (auto(), F.trab);
              if (!F.pendEd && q('cp')) q('cp').value = F.pend;
            }
          })
      );
      P.querySelectorAll('[data-m]').forEach(c => (c.oninput = () => (M[+c.dataset.m].cant = num(c.value))));
      q('ph').oninput = e => (F.h = e.target.value);
      q('pn').oninput = e => (F.nota = e.target.value);
      /* buscador del material: sin tildes, por trozos de palabra y en cualquier orden */
      const res = q('pmr'),
        busca = () => {
          const v = q('pmq').value,
            w = sinTilde(v).split(/\s+/).filter(Boolean);
          F.q = v;
          if (!w.length) {
            res.innerHTML = '';
            return;
          }
          const L = stock
            .map(x => [x, sinTilde(x[1])])
            .filter(([, nn]) => w.every(p => nn.includes(p)))
            .sort(
              (a, b) =>
                (b[1].startsWith(w[0]) ? 1 : 0) - (a[1].startsWith(w[0]) ? 1 : 0) || a[1].localeCompare(b[1])
            )
            .slice(0, 30)
            .map(([x]) => x);
          const ya = nm => M.some(m => m.nom.toLowerCase() === nm.toLowerCase());
          res.innerHTML = `<div class="card" style="margin-top:6px;padding:6px 10px;max-height:320px;overflow:auto">${L.map((x, i) => `<button type="button" class="ln" data-r="${i}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);font:inherit;color:inherit;text-align:left;padding:12px 2px;cursor:pointer;align-items:center"><span>${esc(x[1])}${x[2] ? ` <span class="m">(${esc(x[2])})</span>` : ''}</span><b style="color:#059669">${ya(x[1]) ? '✓ puesto' : '＋'}</b></button>`).join('') || `<p class="m" style="margin:8px 0">No está en el almacén.</p>`}${L.some(x => sinTilde(x[1]).trim() === sinTilde(v).trim()) ? '' : `<button type="button" class="ln" data-r="libre" style="width:100%;background:none;border:0;font:inherit;color:inherit;text-align:left;padding:12px 2px;cursor:pointer">✏️ Añadir «${esc(v.trim())}» escrito a mano</button>`}</div>`;
          res.querySelectorAll('[data-r]').forEach(
            b =>
              (b.onclick = () => {
                const x = b.dataset.r === 'libre' ? null : L[+b.dataset.r],
                  nm = x ? x[1] : v.trim().slice(0, 120);
                let i = M.findIndex(m => m.nom.toLowerCase() === nm.toLowerCase());
                if (i < 0) {
                  M.push({ mid: x ? x[0] : null, nom: nm, cant: 1, u: x ? x[2] : '' });
                  i = M.length - 1;
                }
                F.q = '';
                pinta();
                const c = P.querySelector(`[data-m="${i}"]`);
                if (c) {
                  c.focus();
                  c.select();
                  c.scrollIntoView({ block: 'center' });
                }
              })
          );
        };
      q('pmq').oninput = busca;
      if (F.q) busca();
      /* parte para el cliente */
      const pcw = q('pcw');
      const pcPinta = () => {
        if (!F.pc) {
          pcw.innerHTML = '';
          return;
        }
        pcw.innerHTML = `<div style="border-left:4px solid #38bdf8;padding-left:12px;margin-top:6px"><label for="cc">Cliente</label><input type="text" id="cc" maxlength="120" value="${esc(F.cli)}">
 <label for="ct">Trabajo realizado</label><textarea id="ct" rows="4" style="${inp}">${esc(F.trab)}</textarea>
 <label for="ce">¿Cómo queda?</label><select id="ce" style="${inp}"><option value="ok"${F.fin === 'ok' ? ' selected' : ''}>✅ Trabajo terminado</option><option value="pend"${F.fin === 'pend' ? ' selected' : ''}>⏳ Queda trabajo pendiente</option></select>
 <div id="cpw" style="${F.fin === 'pend' ? '' : 'display:none'}"><label for="cp">Qué queda pendiente</label><textarea id="cp" rows="2" style="${inp}">${esc(F.pend)}</textarea></div>
 <label for="co">Observaciones para el cliente (opcional)</label><textarea id="co" rows="2" style="${inp}">${esc(F.obs)}</textarea>
 <p style="margin:10px 0 0">${fir ? `✍️ <b>Firmado por ${esc(fir.n)}</b>` : '✍️ <b>Sin firmar todavía</b>'}</p>
 <button class="btn p big" id="cvf" type="button" style="margin-top:8px">👀 ${fir ? 'Volver a enseñarlo y firmar' : 'Enseñar el parte al cliente y que firme'}</button>
 <p class="m" style="margin:6px 0 0">Si el cliente no puede firmar ahora, envía el parte igual: se le podrá mandar después para que lo firme.</p></div>`;
        q('cc').oninput = e => (F.cli = e.target.value);
        q('ct').oninput = e => ((F.trab = e.target.value), (F.trabEd = true));
        q('cp').oninput = e => ((F.pend = e.target.value), (F.pendEd = true));
        q('co').oninput = e => (F.obs = e.target.value);
        q('ce').onchange = e => {
          F.fin = e.target.value;
          q('cpw').style.display = F.fin === 'pend' ? '' : 'none';
        };
        q('cvf').onclick = () => {
          if (!(num(F.h) > 0)) return er('Pon primero las horas trabajadas');
          if (!F.trab.trim()) return er('Pon el trabajo realizado');
          verCliente();
        };
      };
      q('pck').onchange = e => {
        F.pc = e.target.checked;
        pcPinta();
      };
      pcPinta();
      /* el cliente ve el parte en el móvil del ayudante y firma con el dedo */
      const verCliente = () => {
        const ov = document.createElement('div'),
          mats = M.filter(m => m.cant > 0);
        ov.style.cssText =
          'position:fixed;inset:0;background:var(--bg,#eef2f7);overflow:auto;z-index:50;padding:12px';
        ov.innerHTML = `<div class="vw" style="padding:0"><div class="card" style="margin-top:0"><div class="m">${esc(emp)}</div><b style="font-size:20px">PARTE DE TRABAJO</b>
 <p style="margin:8px 0 0"><b>Cliente:</b> ${esc(F.cli)}${t.dir ? `<br><b>Dirección:</b> ${esc(t.dir)}` : ''}<br><b>Fecha:</b> ${esc(diaL(t.f))}<br><b>Horas:</b> ${esc(String(num(F.h)).replace('.', ','))} h</p>
 <label>Trabajo realizado</label><p style="margin:0;white-space:pre-wrap">${esc(F.trab)}</p>
 ${mats.length ? `<label>Material utilizado</label>${mats.map(m => `<div class="ln"><span>${esc(m.nom)}</span><b>${esc(String(m.cant).replace('.', ','))}${m.u ? ' ' + esc(m.u) : ''}</b></div>`).join('')}` : ''}
 <p style="margin:10px 0 0">${F.fin === 'pend' ? `⏳ <b>Queda pendiente:</b> ${esc(F.pend) || '—'}` : '✅ <b>Trabajo terminado</b>'}</p>
 ${F.obs.trim() ? `<label>Observaciones</label><p style="margin:0;white-space:pre-wrap">${esc(F.obs)}</p>` : ''}
 <p class="m" style="margin:12px 0 0">Con su firma confirma que el trabajo indicado está realizado. Este parte no es una factura.</p>
 <label for="fn2">Nombre de quien firma</label><input type="text" id="fn2" maxlength="80" value="${esc((fir && fir.n) || F.cli)}">
 <canvas id="fc2" width="600" height="240"></canvas>
 <div style="display:flex;gap:8px;margin-top:8px"><button class="btn" id="bl2" type="button">🧽 Borrar firma</button><span style="flex:1"></span><button class="btn" id="fx" type="button">Cancelar</button></div>
 <button class="btn ok big" id="fok" type="button">✍️ Firmar</button><div id="fer"></div></div></div>`;
        document.body.appendChild(ov);
        window.scrollTo(0, 0);
        const F2 = { s: [] };
        pad(ov.querySelector('#fc2'), ov.querySelector('#bl2'), F2);
        ov.querySelector('#fx').onclick = () => ov.remove();
        ov.querySelector('#fok').onclick = () => {
          const nm = ov.querySelector('#fn2').value.trim();
          const no = m => (ov.querySelector('#fer').innerHTML = msg(m, 'ko'));
          if (nm.length < 2) return no('Escriba su nombre');
          if (!F2.s.length) return no('Falta la firma');
          fir = { n: nm.slice(0, 80), s: F2.s };
          ov.remove();
          pinta();
          document.getElementById('pen').scrollIntoView({ block: 'center' });
        };
      };
      const er = m => {
        const x = document.createElement('div');
        x.innerHTML = msg(m, 'ko');
        q('pen').after(x.firstChild);
        setTimeout(() => {
          const y = q('pen') && q('pen').nextSibling;
          if (y && y.classList && y.classList.contains('st')) y.remove();
        }, 5000);
      };
      q('pen').onclick = async () => {
        const hh = num(q('ph').value);
        if (!(hh > 0)) return er('Pon las horas trabajadas');
        if (F.pc && !F.trab.trim()) return er('Pon el trabajo realizado del parte para el cliente');
        const r = {
          v: 2,
          env: 1,
          h: hh,
          tar: tar.map(x => (x ? 1 : 0)),
          mats: M.filter(m => m.cant > 0).map(m => [m.mid, m.nom, m.cant, m.u]),
          nota: F.nota.trim().slice(0, 1500),
          carga: { h: [...CARGA.h], m: [...CARGA.m] },
          pc: F.pc
            ? {
                cli: F.cli.trim().slice(0, 120),
                trab: F.trab.trim().slice(0, 3000),
                fin: F.fin === 'pend' ? 'pend' : 'ok',
                pend: F.fin === 'pend' ? F.pend.trim().slice(0, 1500) : '',
                obs: F.obs.trim().slice(0, 1500)
              }
            : null,
          fir: F.pc && fir ? { n: fir.n, s: fir.s } : null
        };
        const b = q('pen');
        b.disabled = true;
        b.textContent = 'Enviando…';
        try {
          await commit({ rep: { stringValue: JSON.stringify(r) } }, ['rep'], [ahora('fRep')]);
          otEd = false;
          listo();
        } catch (_) {
          b.disabled = false;
          b.textContent = '📤 Enviar parte';
          er('No se ha podido enviar. Comprueba la conexión y vuelve a intentarlo.');
        }
      };
    };
    pinta();
  }
  /* recuadro de firma con el dedo: guarda los trazos en F.s */
  function pad(cv, bl, F) {
    let cur = null;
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
        [...F.s, ...(cur ? [cur] : [])].forEach(a => {
          if (!a.length) return;
          cx.beginPath();
          cx.moveTo(a[0][0], a[0][1]);
          if (a.length === 1) cx.lineTo(a[0][0] + 0.1, a[0][1]);
          a.slice(1).forEach(q => cx.lineTo(q[0], q[1]));
          cx.stroke();
        });
      },
      pt = e => {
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
        F.s.push(cur);
        cur = null;
        draw();
      }
    };
    bl.onclick = () => {
      F.s = [];
      cur = null;
      draw();
    };
    draw();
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
      if (!tok && aTok && C.projectId) return cargaAy();
      if (!tok || !C.projectId) throw 0;
      const d = await leer();
      if (!d) {
        V.innerHTML = msg('Este enlace no existe o ya no está disponible.', 'ko');
        return;
      }
      if (d.tipo === 'ot' && aTok) {
        let ay = null;
        try {
          ay = await leer(AYN);
        } catch (_) {}
        pintaOt(d, ay);
      } else pinta(d);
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
