/* ---------- presupuestos ---------- */
/* crea la obra a partir del presupuesto (rem: aceptado por el cliente desde el enlace) */
function aceptarCore(p, rem) {
  const oid = uid(),
    ev = r2(
      p.lin.reduce((a, l) => {
        const s = stk(l.mid);
        return a + l.cant * (l.pv ?? (s ? s.precioVenta : 0));
      }, 0)
    ),
    ap = presAnt(p);
  p.estado = 'Aceptado';
  p.acc = (rem && rem.f) || hoy();
  if (rem) p.accRem = rem;
  (S.age || []).forEach(a => {
    if (a.pres == p.id && a.tipo === 'Llamada') a.ok = true;
  });
  S.obras.push({
    id: oid,
    presId: p.id,
    num: p.num,
    nombre: p.cliente,
    desc: p.desc || '',
    tel: p.tel,
    dir: p.dir,
    nif: p.nif,
    mail: p.mail || '',
    pres: pbase(p),
    estado: p.rep ? 'Pendiente de empezar' : 'En Proceso',
    rep: !!p.rep,
    rt: p.rep ? 'pres' : '',
    maqId: p.maqId,
    iva: p.iva,
    irpf: S.emp.irpf || 0,
    fecha: p.acc,
    cobros: [],
    fac: null,
    est: { mat: ev, h: p.horas || 0, ph: p.ph || 0, otros: p.otros || 0 },
    ...(ap > 0 ? { antP: ap } : {})
  });
  if (typeof fotMover === 'function') fotMover('p', p.id, 'o', oid);
  /* los materiales no se descuentan del almacén al aceptar: se apuntan en el diario cuando de verdad se gastan
     (lo presupuestado queda en la lista de preparación de la obra y en est.mat para comparar) */
  if (typeof cuadAcepta === 'function') cuadAcepta(p, oid);
  cargarChk(oid, 1);
  if (!rem) enlEstado(p);
  return oid;
}
function aceptar(id) {
  const p = S.pres.find(x => x.id == id);
  ask(
    `Aceptar "${p.cliente}": se creará la obra en proceso. Los materiales no se descuentan del almacén: se descuentan cuando los apuntas como gastados en el diario. ¿Continuar?`,
    () => {
      aceptarCore(p);
      if (p.rep) {
        tab = 'rproc';
      } else tab = 'proc';
      toast(
        p.rep
          ? 'Reparación creada en «En curso»'
          : 'Obra creada en "En proceso"' +
              (presAnt(p) > 0 ? ' · anticipo del ' + presAnt(p) + ' % pendiente' : '')
      );
    }
  );
}
const setPres = (id, e) => {
  const p = S.pres.find(x => x.id == id);
  p.estado = e;
  if (e === 'Rechazado') p.rec = hoy();
  else delete p.rec;
  (S.age || []).forEach(a => {
    if (a.pres == id && a.tipo === 'Llamada') a.ok = e !== 'Pendiente';
  });
  enlEstado(p);
  save();
  render();
};
function fPres(id) {
  const p = S.pres.find(x => x.id == id) || {};
  form(
    id ? 'Editar presupuesto' : 'Nuevo presupuesto',
    [
      { k: 'cliente', l: 'Cliente', v: p.cliente, r: 1 },
      { k: 'desc', l: 'Descripción de la obra (ej: Cableado cocina)', v: p.desc },
      {
        k: 'obj',
        l: 'Objeto del presupuesto: qué vas a hacer, en una o dos frases (opcional, sale en el PDF)',
        v: p.obj
      },
      { k: 'tel', l: 'Teléfono', v: p.tel },
      { k: 'mail', l: 'Email (opcional)', v: p.mail },
      { k: 'dir', l: 'Dirección del trabajo', v: p.dir },
      { k: 'nif', l: 'NIF cliente', v: p.nif },
      { k: 'iva', l: 'IVA % (10 en reforma de vivienda)', o: [21, 10, 4, 0], v: p.iva ?? S.emp.iva },
      { k: 'dto', l: 'Descuento %', t: 'number', v: p.dto || 0 },
      { k: 'val', l: 'Validez (días desde el envío)', t: 'number', v: p.val || cond().val },
      { k: 'ant', l: 'Anticipo a la aceptación % (0 = sin anticipo)', t: 'number', v: presAnt(p) },
      {
        k: 'res',
        l: 'Qué ve el cliente en el PDF',
        o: [
          [0, 'Detallado: cada partida con cantidad y precio'],
          [1, 'Solo el total de materiales y mano de obra de cada capítulo']
        ],
        v: p.res ? 1 : 0
      }
    ],
    d => {
      const x = {
        cliente: d.cliente,
        desc: String(d.desc || '').trim(),
        tel: d.tel,
        mail: d.mail,
        dir: d.dir,
        nif: d.nif,
        iva: +d.iva,
        dto: +d.dto || 0,
        val: +d.val || cond().val,
        ant: Math.min(100, Math.max(0, +d.ant || 0)),
        obj: String(d.obj || '').trim(),
        res: +d.res ? 1 : 0
      };
      if (p.id) Object.assign(p, x);
      else {
        Object.assign(p, x, {
          id: uid(),
          num: nextNum(),
          estado: 'Pendiente',
          fecha: hoy(),
          horas: 0,
          ph: S.emp.tarifa,
          otros: 0,
          lin: [],
          hl: [],
          gl: []
        });
        S.pres.push(p);
        prNuevo(p.id);
      }
    }
  );
}
// Un presupuesto recién creado sale abierto y a la vista, listo para añadirle cosas
function prNuevo(id) {
  PRA.add(id);
  setTimeout(() => {
    const e = document.getElementById('pr-' + id);
    if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, 80);
}
function syncP(p) {
  (p.lin || []).forEach(l => {
    if (l.pv == null && l.mid != null) {
      const s = stk(l.mid);
      if (s) {
        l.pv = s.precioVenta;
        l.nom = s.nombre;
      }
    }
  });
  p.hl = p.hl || (p.horas > 0 ? [{ h: p.horas, ph: p.ph, con: '' }] : []);
  p.gl = p.gl || (p.otros > 0 ? [{ con: 'Desplazamientos y otros', imp: p.otros }] : []);
  const h = r2(p.hl.reduce((a, x) => a + x.h, 0));
  p.horas = h;
  p.ph = h > 0 ? p.hl.reduce((a, x) => a + x.h * x.ph, 0) / h : p.ph || S.emp.tarifa;
  p.otros = r2(p.gl.reduce((a, x) => a + x.imp, 0));
}
function tagTr(p) {
  const a = p.trAct || '';
  [p.lin, p.hl, p.gl].forEach(L =>
    (L || []).forEach(x => {
      if (x.tr === undefined) x.tr = a;
    })
  );
}
function fTrab(id) {
  const p = S.pres.find(x => x.id == id);
  p.trs = p.trs || [];
  form(
    'Trabajo al que se añade lo siguiente',
    [
      { k: 'sel', l: 'Elegir trabajo existente', o: [['', '— General —'], ...p.trs], v: p.trAct || '' },
      { k: 'nom', l: 'o crear uno nuevo (ej: Instalación cableado cocina)' }
    ],
    d => {
      tagTr(p);
      const n = String(d.nom || '').trim() || d.sel;
      if (n && !p.trs.includes(n)) p.trs.push(n);
      p.trAct = n;
    }
  );
}
const movTr = (id, i) => {
  const p = S.pres.find(x => x.id == id),
    nl = p.lin.length,
    nh = p.hl.length;
  (i < nl ? p.lin[i] : i < nl + nh ? p.hl[i - nl] : p.gl[i - nl - nh]).tr = p.trAct || '';
  save();
  render();
};
function budRows(p) {
  const G = new Map(),
    g = n => {
      n = n || 'Trabajos eléctricos';
      if (!G.has(n)) G.set(n, { h: 0, hi: 0, mat: 0, d: [] });
      return G.get(n);
    };
  (p.trs || []).forEach(n => g(n));
  (p.hl || []).forEach(x => {
    const r = g(x.tr);
    r.h = r2(r.h + x.h);
    r.hi = r2(r.hi + sub({ cant: x.h, pu: x.ph }));
  });
  lines(p)
    .slice(0, p.lin.length)
    .forEach(l => {
      const r = g(l.tr);
      r.mat = r2(r.mat + sub(l));
    });
  (p.gl || []).forEach(x => {
    const r = g(x.tr);
    if (x.desp) r.d.push(x);
    else r.mat = r2(r.mat + x.imp);
  });
  const out = [];
  G.forEach((r, n) => {
    if (r.hi || r.h)
      out.push({
        con: 'Horas · ' + String(r.h).replace('.', ',') + ' h',
        h: r.h,
        mat: 0,
        imp: r.hi,
        tr: n,
        k: 'h'
      });
    if (r.mat) out.push({ con: 'Materiales', h: 0, mat: r.mat, imp: r.mat, tr: n, k: 'm' });
    r.d.forEach(x =>
      out.push({
        con:
          x.con +
          ' · ' +
          String(x.cant).replace('.', ',') +
          ' ' +
          (x.u === 'viaje' && x.cant != 1 ? 'viajes' : x.u),
        h: 0,
        mat: 0,
        imp: r2(x.cant * x.pu),
        tr: n,
        k: 'd'
      })
    );
  });
  const t = r2(out.reduce((a, x) => a + x.imp, 0));
  if (p.dto > 0) out.push({ con: 'Descuento ' + p.dto + '%', h: 0, mat: 0, imp: -r2((t * p.dto) / 100) });
  return out;
}
function marcarEnv(id) {
  const p = S.pres.find(x => x.id == id);
  S.age = S.age || [];
  if (p.env) {
    ask('¿Quitar la marca de enviado? Se borrarán sus avisos del calendario.', () => {
      delete p.env;
      delete p.seg;
      S.age = S.age.filter(e => e.pres != id);
    });
    return;
  }
  p.env = lhoy();
  delete p.seg;
  const rv = envAgenda(p);
  save();
  render();
  toast('Enviado. Válido hasta el ' + fD(presVence(p)) + '. Te aviso el ' + dnom(rv) + ' si no contesta.');
}
function fHl(id) {
  const p = S.pres.find(x => x.id == id);
  form(
    'Añadir horas al presupuesto',
    [
      { k: 'h', l: 'Horas', t: 'number', r: 1 },
      { k: 'ph', l: '€/hora', t: 'number', v: S.emp.tarifa, r: 1 },
      { k: 'con', l: 'Comentario (ej: hacer rozas, pasar tubos, cableado)' }
    ],
    d => {
      if (!(+d.h > 0)) return false;
      p.hl.push({ h: +d.h, ph: +d.ph || 0, con: d.con });
      syncP(p);
    }
  );
}
function fGl(id) {
  const p = S.pres.find(x => x.id == id);
  form(
    'Añadir gasto al presupuesto',
    [
      { k: 'con', l: 'Concepto (ej: desplazamiento, peajes)', r: 1 },
      { k: 'imp', l: 'Importe €', t: 'number', r: 1 }
    ],
    d => {
      if (!(+d.imp > 0)) return false;
      p.gl.push({ con: d.con, imp: +d.imp });
      syncP(p);
    }
  );
}
function fDesp(id) {
  const p = S.pres.find(x => x.id == id),
    d0 = S.emp.dp || { u: 'km', pu: '' };
  form(
    'Añadir desplazamiento al presupuesto',
    [
      { k: 'con', l: 'Concepto', v: 'Desplazamiento', r: 1 },
      { k: 'u', l: 'Se cobra por', o: ['km', 'viaje'], v: d0.u },
      { k: 'c', l: 'Cantidad (km o viajes)', t: 'number', r: 1 },
      { k: 'pu', l: 'Precio por unidad €', t: 'number', v: d0.pu, r: 1 }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      S.emp.dp = { u: d.u, pu: +d.pu || 0 };
      p.gl.push({ con: d.con, desp: 1, u: d.u, cant: +d.c, pu: +d.pu || 0, imp: r2(+d.c * (+d.pu || 0)) });
      syncP(p);
    }
  );
}
function eDesp(id, i) {
  const p = S.pres.find(x => x.id == id),
    x = p.gl[i];
  form(
    'Modificar desplazamiento',
    [
      { k: 'con', l: 'Concepto', v: x.con, r: 1 },
      { k: 'c', l: 'Cantidad (' + x.u + ')', t: 'number', v: x.cant, r: 1 },
      { k: 'pu', l: 'Precio por unidad €', t: 'number', v: x.pu, r: 1 }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      if (x.ckr && !x.mano) {
        x.mano = 1;
        x.k0 = 'd' + x.con;
      }
      Object.assign(x, { con: d.con, cant: +d.c, pu: +d.pu || 0, imp: r2(+d.c * (+d.pu || 0)) });
      syncP(p);
    }
  );
}
/* lápiz de cada partida: cantidad y precio. Si la partida vino de una checklist, queda marcada «a mano» y al volver a pasar la checklist no se pisa */
function eLin(id, i) {
  const p = S.pres.find(x => x.id == id),
    nl = p.lin.length,
    nh = p.hl.length,
    mk = (l, k0) => {
      if (l.ckr && !l.mano) {
        l.mano = 1;
        l.k0 = k0;
      }
    };
  if (i < nl) {
    const l = p.lin[i],
      s = stk(l.mid);
    form(
      'Cambiar partida',
      [
        ...(l.mid == null ? [{ k: 'con', l: 'Concepto', v: l.con, r: 1 }] : []),
        { k: 'c', l: 'Cantidad' + (s ? ' · ' + s.nombre : ''), t: 'number', v: l.cant, r: 1 },
        { k: 'pv', l: 'Precio por unidad sin IVA €', t: 'number', v: l.pv ?? (s ? s.precioVenta : 0), r: 1 }
      ],
      d => {
        if (!(+d.c > 0)) return false;
        mk(l, l.mid != null ? 'm' + l.mid : 'c' + l.con);
        if (l.mid == null) l.con = String(d.con).trim();
        l.cant = +d.c;
        l.pv = +d.pv || 0;
      }
    );
  } else if (i < nl + nh) {
    const x = p.hl[i - nl];
    form(
      'Cambiar horas',
      [
        { k: 'h', l: 'Horas', t: 'number', v: x.h, r: 1 },
        { k: 'ph', l: '€ por hora sin IVA', t: 'number', v: x.ph, r: 1 },
        { k: 'con', l: 'Comentario (ej: hacer rozas, cableado)', v: x.con || '' }
      ],
      d => {
        if (!(+d.h > 0)) return false;
        mk(x, 'h' + (x.con || ''));
        Object.assign(x, { h: +d.h, ph: +d.ph || 0, con: String(d.con || '').trim() });
        syncP(p);
      }
    );
  } else {
    const j = i - nl - nh,
      x = p.gl[j];
    if (!x) return;
    if (x.desp) return eDesp(id, j);
    form(
      'Cambiar gasto',
      [
        { k: 'con', l: 'Concepto', v: x.con, r: 1 },
        { k: 'imp', l: 'Importe € sin IVA', t: 'number', v: x.imp, r: 1 }
      ],
      d => {
        if (!(+d.imp > 0)) return false;
        Object.assign(x, { con: String(d.con).trim(), imp: +d.imp });
        syncP(p);
      }
    );
  }
}
const delHl = (id, i) => {
  const p = S.pres.find(x => x.id == id);
  p.hl.splice(i, 1);
  syncP(p);
  save();
  render();
};
const delGl = (id, i) => {
  const p = S.pres.find(x => x.id == id);
  p.gl.splice(i, 1);
  syncP(p);
  save();
  render();
};
function fLinS(id) {
  if (!S.stock.length) return toast('Añade material al stock', 1);
  const p = S.pres.find(x => x.id == id);
  form(
    'Material del almacén',
    [
      {
        k: 'mid',
        l: 'Material (escribe para buscar)',
        b: S.stock.map(s => [s.id, `${s.nombre} · ${f(s.precioVenta)}`])
      },
      { k: 'c', l: 'Cantidad', t: 'number', r: 1 }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      const s = stk(d.mid);
      p.lin.push({ mid: +d.mid, cant: +d.c, pv: s ? s.precioVenta : 0, nom: s ? s.nombre : '' });
    }
  );
}
function fLinL(id) {
  const p = S.pres.find(x => x.id == id);
  form(
    'Artículo libre',
    [
      { k: 'con', l: 'Concepto', r: 1 },
      { k: 'c', l: 'Cantidad', t: 'number', r: 1 },
      { k: 'pv', l: 'Precio venta unitario sin IVA', t: 'number', r: 1 }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      p.lin.push({ con: d.con, cant: +d.c, pv: +d.pv || 0 });
    }
  );
}
const delLin = (id, i) => {
  S.pres.find(x => x.id == id).lin.splice(i, 1);
  save();
  render();
};
const dup = id => {
  const c = JSON.parse(JSON.stringify(S.pres.find(x => x.id == id)));
  delete c.env;
  delete c.acc;
  delete c.rec;
  c.num = nextNum();
  Object.assign(c, { id: uid(), estado: 'Pendiente', fecha: hoy(), cliente: c.cliente + ' (copia)' });
  S.pres.push(c);
  prNuevo(c.id);
  save();
  render();
};
const delPres = id =>
  ask('¿Borrar este presupuesto?', () => {
    enlBorra(S.pres.find(x => x.id == id));
    S.pres = S.pres.filter(p => p.id != id);
    S.age = (S.age || []).filter(e => e.pres != id);
    S.cuad = (S.cuad || []).filter(c => c.pres != id);
    mqClean();
  });
const PRA = new Set(),
  togPr = (id, o) => {
    o ? PRA.add(id) : PRA.delete(id);
  },
  pk = (l, v) => `<div><span class="m">${l}</span><b>${v}</b></div>`;
const pHead = (p, r) =>
  `<summary><div class="row"><div><span class="cv">▸</span> <b>${esc(p.cliente)}</b>${p.num ? ` <span class="tag">P${p.num}</span>` : ''}${p.desc ? `<br>🔨 ${esc(p.desc)}` : ''}<br><span class="m">${esc(p.dir)} ${p.tel ? '· ' + wa(p.tel) : ''}</span>${p.env ? `<br><span class="tag" style="color:#34d399">📤 Enviado el ${esc(fD(p.env))}</span>${p.estado === 'Pendiente' ? ` <span class="tag"${segEst(p) === 'cad' ? ' style="color:#fb7185"' : segEst(p) === 'pronto' ? ' style="color:#fbbf24"' : ''}>${segEst(p) === 'cad' ? '⌛ Caducado' : 'Válido hasta ' + esc(fD(presVence(p)))}</span>` : ''}` : ''}${p.accRem ? `<br><span class="tag" style="color:#34d399">✅ Aceptado por enlace: ${esc(p.accRem.n)}</span>` : ''}${p.estado === 'Pendiente' && segVis(p) ? `<br><span class="m">${segVis(p)}</span>` : ''}</div><div style="text-align:right">${r}</div></div></summary>`;
function rPres() {
  const L = S.pres.filter(p => p.estado === 'Pendiente' && arP(p));
  return (
    `<div class="row"><h3>Presupuestos pendientes</h3><button class="btn p" onclick="${RM ? "fRep('pres')" : 'fPres()'}">${RM ? '+ Reparación' : '+ Presupuesto'}</button></div>${bx('pres', 'Buscar presupuesto (cliente, dirección, teléfono)...')}` +
    (L.map(p => {
      const b = pbase(p),
        nl = p.lin.length,
        nh = (p.hl || []).length,
        ng = (p.gl || []).length;
      return `<details class="card ob" id="pr-${p.id}" data-s="${esc(norm([p.cliente, p.desc, p.dir, p.tel, p.nif, p.num ? 'P' + p.num : ''].join(' ')))}"${PRA.has(p.id) ? ' open' : ''} ontoggle="togPr(${p.id},this.open)">${pHead(p, `<b style="color:#10b981">${f(b)}</b><br><span class="m">+IVA ${p.iva}%</span>`)}
 ${
   plines(p)
     .map(
       (l, i) =>
         `<div class="ln"><span>${esc(l.con)} (${l.cant}${l.u || ''} × ${f(l.pu)})${i < nl + nh + ng ? ` <span class="tag">${esc(l.tr || 'General')}</span>` : ''}</span><span>${f(sub(l))}${i < nl + nh + ng ? ` <button class="btn" aria-label="Cambiar cantidad y precio" onclick="eLin(${p.id},${i})">✏️</button> <button class="btn" aria-label="Mover al trabajo actual" onclick="movTr(${p.id},${i})">📌</button> <button class="btn ko" aria-label="Quitar partida" onclick="${i < nl ? `delLin(${p.id},${i})` : i < nl + nh ? `delHl(${p.id},${i - nl})` : `delGl(${p.id},${i - nl - nh})`}">✕</button>` : ''}</span></div>`
     )
     .join('') || '<p class="m">Sin partidas: añade materiales, horas y otros gastos.</p>'
 }
 ${typeof rCuadP === 'function' && !p.rep ? rCuadP(p) : ''}${p.maqId ? mqBlk(p.maqId) : ''}${clDe('pres', p.id).length ? clLista('pres', p.id) : ''}<div class="acts">${fotBtn('p', p.id, 1)}<button class="btn" style="width:100%;min-height:64px;font-size:17px;font-weight:700;background:#b45309;color:#fff;line-height:1.3" onclick="fTrab(${p.id})">📌 Añadiendo a: ${esc(p.trAct || 'General')}<br><span style="font-size:12px;font-weight:400">toca para cambiar de trabajo</span></button>
 <div class="sec">Añadir al presupuesto</div><div class="bg2"><button class="btn p" onclick="fQuick('p',${p.id})">⚡ Rápido (+1 / −1)</button><button class="btn ok" onclick="fPacks(${p.id})">📦 Añadir pack</button><button class="btn" onclick="fLinS(${p.id})">+ Almacén</button><button class="btn" onclick="fLinL(${p.id})">+ Libre</button><button class="btn" onclick="fHl(${p.id})">+ Horas</button><button class="btn" onclick="fGl(${p.id})">+ Gasto</button><button class="btn" onclick="fDesp(${p.id})">+ Desplazamiento</button></div>
 <div class="sec">Documento</div><div class="bg2"><button class="btn" onclick="pdfPres(${p.id})">📄 PDF</button><button class="btn p" onclick="enlEnviar(${p.id})">🔗 Enviar enlace</button><button class="btn${p.env ? ' ok' : ''}" onclick="marcarEnv(${p.id})">${p.env ? '📤 Enviado ✓' : '📤 Marcar enviado'}</button><button class="btn" onclick="fPres(${p.id})">Editar</button><button class="btn" onclick="dup(${p.id})">Duplicar</button></div>
 <div class="sec">Decisión</div><div class="bg2"><button class="btn ok" onclick="aceptar(${p.id})">✅ Aceptar presupuesto</button><button class="btn ko" onclick="setPres(${p.id},'Rechazado')">❌ Rechazar</button><button class="btn" onclick="fVisita(${p.id})">📅 Visita</button><button class="btn" onclick="usarClSel('pres',${p.id})">☑️ Checklist</button></div>
 <div style="text-align:center"><button class="lnk" onclick="delPres(${p.id})">Borrar presupuesto</button></div></div></details>`;
    }).join('') || '<p class="m">Sin presupuestos pendientes.</p>')
  );
}
function rRech() {
  const L = S.pres.filter(p => p.estado === 'Rechazado' && arP(p));
  return (
    `<h3>Presupuestos rechazados</h3>${bx('rech', 'Buscar presupuesto rechazado...')}` +
    (L.map(p => {
      const b = pbase(p),
        pl = plines(p);
      return `<details class="card ob" id="pr-${p.id}" data-s="${esc(norm([p.cliente, p.desc, p.dir, p.tel, p.nif, p.num ? 'P' + p.num : ''].join(' ')))}"${PRA.has(p.id) ? ' open' : ''} ontoggle="togPr(${p.id},this.open)">${pHead(p, `<b>${f(b)}</b><br><span class="m">${esc(fD(p.fecha))}</span>`)}
 <div class="kpis">${pk('Fecha', esc(fD(p.fecha)))}${pk('Validez', presVal(p) + ' días')}${pk('Base', f(b))}${pk('IVA ' + p.iva + '%', f(r2((b * p.iva) / 100)))}${pk('Total con IVA', f(r2(b + (b * p.iva) / 100)))}${p.dto > 0 ? pk('Descuento', p.dto + '%') : ''}${p.nif ? pk('NIF', esc(p.nif)) : ''}</div>
 <div class="m" style="margin:4px 0 2px"><b>Partidas</b></div>${pl.map(l => `<div class="ln"><span>${esc(l.con)} (${l.cant}${l.u || ''} × ${f(l.pu)})</span><span>${f(sub(l))}</span></div>`).join('') || '<p class="m">Sin partidas.</p>'}
 <div class="acts"><div class="row"><span><button class="btn ok" onclick="setPres(${p.id},'Pendiente')">↩️ Pasar a pendiente</button>${p.rep && p.maqId ? `<button class="btn" onclick="mqCobraDiag(${p.id})">💶 Cobrar solo diagnóstico</button>` : ''}<button class="btn" onclick="pdfPres(${p.id})">📄 PDF</button></span></div>
 <div style="text-align:center"><button class="lnk" onclick="delPres(${p.id})">Borrar presupuesto</button></div></div></details>`;
    }).join('') || '<p class="m">Sin presupuestos rechazados.</p>')
  );
}
/* filas del PDF profesional: capítulos numerados (1, 1.1…) con total de capítulo.
   det = cada partida con cantidad y precio; sin det = solo materiales, mano de obra y desplazamientos de cada capítulo */
function presRows(p, det) {
  const G = new Map(),
    g = n => {
      n = n || 'Trabajos eléctricos';
      if (!G.has(n)) G.set(n, { m: [], h: [], d: [] });
      return G.get(n);
    };
  (p.trs || []).forEach(n => g(n));
  lines(p)
    .slice(0, p.lin.length)
    .forEach(l => g(l.tr).m.push({ con: l.con, cant: l.cant, u: 'ud', pu: l.pu, imp: sub(l) }));
  (p.hl || []).forEach(x =>
    // precio cerrado: al cliente no se le enseñan las horas ni el precio por hora, solo el importe
    g(x.tr).h.push({ con: x.con || 'Mano de obra', h: x.h, imp: sub({ cant: x.h, pu: x.ph }) })
  );
  (p.gl || []).forEach(x =>
    x.desp
      ? g(x.tr).d.push({ con: x.con, cant: x.cant, u: uPl(x.u, x.cant), pu: x.pu, imp: r2(x.cant * x.pu) })
      : g(x.tr).m.push({ con: x.con, cant: 1, u: '', pu: x.imp, imp: r2(x.imp) })
  );
  const caps = [...G].filter(([, r]) => r.m.length + r.h.length + r.d.length),
    ls = [],
    res = [],
    sum = a => r2(a.reduce((s, x) => s + x.imp, 0));
  caps.forEach(([n, r], i) => {
    const c = i + 1;
    let it = [];
    if (det) it = [...r.m, ...r.h.map(({ con, imp }) => ({ con, imp })), ...r.d];
    else {
      if (r.m.length) it.push({ con: 'Materiales', imp: sum(r.m) });
      if (r.h.length) it.push({ con: 'Mano de obra', imp: sum(r.h) });
      r.d.forEach(x => it.push({ con: x.con + ' (' + nEs(x.cant) + ' ' + x.u + ')', imp: x.imp }));
    }
    const tc = sum(it);
    ls.push({ hd: n, n: String(c) });
    it.forEach((x, j) => ls.push({ ...x, n: c + '.' + (j + 1) }));
    if (caps.length > 1) ls.push({ st: 1, con: 'Total capítulo ' + c, imp: tc });
    res.push([c + '. ' + n, tc]);
  });
  if (p.dto > 0) {
    const t = r2(res.reduce((s, x) => s + x[1], 0));
    ls.push({ n: '', con: 'Descuento ' + p.dto + ' %', imp: -r2((t * p.dto) / 100) });
  }
  return { ls, res: caps.length > 1 ? res : null };
}
