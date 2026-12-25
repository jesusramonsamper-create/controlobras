/* ---------- máquinas ---------- */
const MQ_C = [
    'Recibida',
    'Diagnóstico',
    'Presupuesto enviado',
    'Esperando pieza',
    'En reparación',
    'Probada',
    'Solo diagnóstico'
  ],
  MQ_P = ['Pendiente de empezar', 'En proceso', 'Esperando material', 'Lista', 'Anunciada'],
  MQ_DIAS = 60,
  MQA = new Set();
let RM = false,
  AR = 'elec',
  rpv = 'pres',
  rpf = 'all',
  cvf = 'all',
  tv = 'obra',
  tr = 'elec';
const arO = o =>
    AR === 'aver'
      ? !!o.aver
      : AR === 'rep'
        ? !!(o.rep && o.rt === 'pres')
        : AR === 'rsp'
          ? !!(o.rep && o.rt === 'adm')
          : !o.rep && !o.aver && !o.emc,
  arP = p => (AR === 'rep' ? !!p.rep : !p.rep);
const trf = o =>
  tr === 'aver'
    ? !!o.aver
    : tr === 'rep'
      ? !!(o.rep && o.rt === 'pres')
      : tr === 'rsp'
        ? !!(o.rep && o.rt === 'adm')
        : !o.rep && !o.aver;
const trBtn = () =>
  `<div class="row" style="margin:8px 0">${[
    ['elec', 'Electricidad'],
    ['aver', 'Averías'],
    ['rep', 'Rep. máquinas'],
    ['rsp', 'Rep. sin presupuesto']
  ]
    .map(([k, n]) => `<button class="btn${tr === k ? ' p' : ''}" onclick="tr='${k}';render()">${n}</button>`)
    .join('')}</div>`;
const mqN = m => [m.tipo, m.marca, m.modelo].filter(Boolean).join(' ') || 'Máquina',
  mqObra = m => S.obras.find(o => o.maqId == m.id);
const mqPz = m => r2((m.pz || []).reduce((a, x) => a + x.cant * x.pc, 0)),
  mqGs = m => r2((m.gs || []).reduce((a, x) => a + x.imp, 0)),
  mqCosto = m => r2((+m.pc || 0) + mqPz(m) + mqGs(m));
const mqPrev = m =>
  m.serie ? S.maq.filter(x => x.id !== m.id && x.serie && norm(x.serie) === norm(m.serie)).length : 0;
function fMaq(id) {
  const m = S.maq.find(x => x.id == id) || { kind: 'own' },
    own = m.kind === 'own';
  form(
    id ? 'Editar máquina' : 'Nueva máquina para comprar-reparar-vender',
    [
      { k: 'tipo', l: 'Tipo (taladro, torno, fresadora, elevador...)', v: m.tipo, r: 1 },
      { k: 'marca', l: 'Marca', v: m.marca },
      { k: 'modelo', l: 'Modelo', v: m.modelo },
      { k: 'serie', l: 'Nº de serie', v: m.serie },
      { k: 'anio', l: 'Año', v: m.anio },
      { k: 'pot', l: 'Potencia / tensión', v: m.pot },
      ...(own
        ? [
            { k: 'pc', l: 'Precio de compra sin IVA', t: 'number', v: m.pc, r: 1 },
            { k: 'fc', l: 'Fecha de compra', t: 'date', v: m.fc || hoy() },
            { k: 'prov', l: 'Comprada a', v: m.prov },
            ...(m.estado !== 'Vendida'
              ? [{ k: 'estado', l: 'Estado', o: MQ_P, v: m.estado || 'Pendiente de empezar' }]
              : [])
          ]
        : [{ k: 'averia', l: 'Avería que cuenta el cliente', v: m.averia }]),
      { k: 'nota', l: 'Notas', v: m.nota }
    ],
    d => {
      const x = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v).trim()]));
      if (own) x.pc = +x.pc || 0;
      if (id) {
        Object.assign(m, x);
        if (!own) {
          S.pres.filter(p => p.maqId == m.id).forEach(p => (p.desc = 'Reparación: ' + mqN(m)));
          S.obras
            .filter(o => o.maqId == m.id && String(o.desc).startsWith('Reparación'))
            .forEach(o => (o.desc = 'Reparación: ' + mqN(m)));
        }
      } else {
        const n = { id: uid(), kind: 'own', estado: 'Pendiente de empezar', pz: [], gs: [], h: 0, ...x };
        S.maq.push(n);
        MQA.add(n.id);
        tab = 'cv' + Object.keys(CVG).find(g => CVG[g].includes(n.estado));
      }
    }
  );
}
const fMaqC = id => fMaq(id);
const mqEst = id => {
  const m = S.maq.find(x => x.id == id);
  form(
    'Estado de la máquina',
    [{ k: 'e', l: 'Estado', o: m.kind === 'own' ? MQ_P : MQ_C, v: m.estado }],
    d => {
      m.estado = d.e;
    }
  );
};
const fMqDiag = id => {
  const m = S.maq.find(x => x.id == id);
  form(
    'Precio del diagnóstico',
    [{ k: 'p', l: 'Diagnóstico (€ sin IVA)', t: 'number', v: m.diag || '', r: 1 }],
    d => {
      m.diag = +d.p || 0;
    }
  );
};
const fMqPieza = id => {
  const m = S.maq.find(x => x.id == id);
  form(
    'Pieza pendiente',
    [
      { k: 'p', l: 'Pieza', r: 1 },
      { k: 'pr', l: 'Proveedor' },
      { k: 'f', l: 'Fecha prevista de llegada', t: 'date', v: lhoy(7), r: 1 }
    ],
    d => {
      S.age = S.age || [];
      S.age.push({
        id: uid(),
        ok: false,
        tit: 'Pieza: ' + d.p + ' · ' + mqN(m),
        tipo: 'Entrega de material',
        f: d.f,
        hora: '',
        rep: '',
        dir: '',
        obra: '',
        nota: d.pr || '',
        maq: id,
        pz: 1
      });
    }
  );
};
function fMqPz(id) {
  if (!S.stock.length) return toast('Añade material al stock', 1);
  const m = S.maq.find(x => x.id == id);
  form(
    'Pieza del almacén',
    [
      {
        k: 'mid',
        l: 'Material (escribe para buscar)',
        b: S.stock.map(s => [s.id, `${s.nombre} · compra ${f(s.precioCompra)}`])
      },
      { k: 'c', l: 'Cantidad', t: 'number', r: 1 }
    ],
    d => {
      const s = stk(d.mid),
        c = +d.c;
      if (!s || !(c > 0)) return false;
      s.cantidad = r2(s.cantidad - c);
      m.pz.push({ id: uid(), mid: s.id, nom: s.nombre, cant: c, pc: s.precioCompra });
    }
  );
}
const mqDelPz = (id, pid) =>
  ask('¿Quitar la pieza? Vuelve al almacén.', () => {
    const m = S.maq.find(x => x.id == id),
      p = m.pz.find(x => x.id == pid),
      s = p && stk(p.mid);
    if (s) s.cantidad = r2(s.cantidad + p.cant);
    m.pz = m.pz.filter(x => x.id != pid);
  });
const fMqGs = id => {
  const m = S.maq.find(x => x.id == id);
  form(
    'Gasto de la máquina',
    [
      { k: 'con', l: 'Concepto (transporte, pintura...)', r: 1 },
      { k: 'imp', l: 'Importe sin IVA', t: 'number', r: 1 }
    ],
    d => {
      if (!(+d.imp > 0)) return false;
      m.gs.push({ id: uid(), con: d.con, imp: +d.imp });
    }
  );
};
const mqDelGs = (id, gid) =>
  ask('¿Borrar gasto?', () => {
    const m = S.maq.find(x => x.id == id);
    m.gs = m.gs.filter(x => x.id != gid);
  });
const fMqH = id => {
  const m = S.maq.find(x => x.id == id);
  form(
    'Horas dedicadas',
    [{ k: 'h', l: 'Horas totales dedicadas a esta máquina', t: 'number', v: m.h || '', r: 1 }],
    d => {
      m.h = +d.h || 0;
    }
  );
};
const fVenta = id => {
  const m = S.maq.find(x => x.id == id);
  form(
    'Vender máquina',
    [
      { k: 'pv', l: 'Precio de venta sin IVA', t: 'number', v: m.pv || '', r: 1 },
      { k: 'fv', l: 'Fecha de venta', t: 'date', v: hoy() },
      { k: 'comp', l: 'Comprador', v: m.comp }
    ],
    d => {
      m.pv = +d.pv || 0;
      m.fv = d.fv;
      m.comp = d.comp;
      m.estado = 'Vendida';
    }
  );
};
const mqUnsell = id =>
  ask('¿Anular la venta?', () => {
    const m = S.maq.find(x => x.id == id);
    m.estado = 'Lista';
    delete m.pv;
    delete m.fv;
    delete m.comp;
  });
const mqMo = (id, v) => {
  S.maq.find(x => x.id == id).mo = +v || 0;
  save();
  render();
};
const mqObraGo = id => {
  const o = mqObra(S.maq.find(x => x.id == id));
  if (o) {
    OBA.add(o.id);
    go('proc');
  }
};
function delMaq(id) {
  const m = S.maq.find(x => x.id == id);
  ask('¿Borrar la máquina? Las piezas del almacén vuelven al stock.', () => {
    (m.pz || []).forEach(p => {
      const s = stk(p.mid);
      if (s) s.cantidad = r2(s.cantidad + p.cant);
    });
    const o = mqObra(m);
    if (o) {
      if (
        !o.fac &&
        !o.cobros.length &&
        !S.horas.some(h => h.obra == o.id) &&
        !S.mats.some(x => x.obra == o.id) &&
        !S.gobra.some(g => g.obra == o.id)
      )
        S.obras = S.obras.filter(x => x !== o);
      else delete o.maqId;
    }
    S.age = (S.age || []).filter(e => e.maq != id);
    S.maq = S.maq.filter(x => x.id != id);
  });
}
const mqInfo = m =>
  [m.serie && 'Serie: ' + m.serie, m.anio && 'Año: ' + m.anio, m.pot, m.fe && 'Entrada: ' + m.fe]
    .filter(Boolean)
    .map(esc)
    .join(' · ');
const mqHead = (m, sub) => {
  const pv = mqPrev(m);
  return `<details class="card ob" data-s="${esc(norm([mqN(m), m.serie, m.cli, m.estado, m.nota, m.averia].join(' ')))}"${MQA.has(m.id) ? ' open' : ''} ontoggle="this.open?MQA.add(${m.id}):MQA.delete(${m.id})"><summary><div class="row"><div><span class="cv">▸</span> <b>${esc(mqN(m))}</b><br><span class="m">${sub}</span></div><div style="text-align:right"><span class="tag">${esc(m.estado)}</span>${pv ? `<br><span class="tag" style="color:#fbbf24">↩️ ya registrada ${pv} vez${pv == 1 ? '' : 'es'}</span>` : ''}</div></div></summary>
 <p class="m" style="margin:8px 0 0">${mqInfo(m)}</p>${m.averia ? `<p style="margin:6px 0 0"><b>Avería:</b> ${esc(m.averia)}</p>` : ''}${m.nota ? `<p class="m" style="margin:4px 0 0">${esc(m.nota)}</p>` : ''}`;
};
const mqPcs = m => {
  const P = (S.age || []).filter(e => e.maq == m.id && e.pz).sort((a, b) => a.f.localeCompare(b.f));
  return P.length
    ? `<div class="m" style="margin-top:8px"><b>Piezas pendientes</b></div>` +
        P.map(
          e =>
            `<div class="ln" style="align-items:center"><span>${e.ok ? '✅ Recibida' : '⏳'} ${esc(e.tit.replace(/ · .*/, ''))}<br><span class="m">${esc(e.f)}${e.nota ? ' · ' + esc(e.nota) : ''}</span></span><span><input type="checkbox" ${e.ok ? 'checked' : ''} aria-label="Recibida" onchange="agOk(${e.id},'${e.f}')" style="width:22px;height:22px"></span></div>`
        ).join('')
    : '';
};
function mqCardP(m) {
  const sold = m.estado === 'Vendida',
    c = mqCosto(m),
    mar = sold ? r2(m.pv - c) : 0,
    mo = m.mo == null ? 30 : m.mo,
    dias = !sold && m.fc ? dd(m.fc, lhoy()) : null;
  return (
    mqHead(
      m,
      'Propia' +
        (m.prov ? ' · comprada a ' + esc(m.prov) : '') +
        (dias !== null
          ? ` · <span style="${dias > MQ_DIAS ? 'color:#fbbf24;font-weight:600' : ''}">${dias} días${dias > MQ_DIAS ? ' ⏳ parada' : ''}</span>`
          : '')
    ) +
    `<div class="kpis">${pk('Compra', f(m.pc || 0))}${pk('Piezas', f(mqPz(m)))}${pk('Gastos', f(mqGs(m)))}${pk('Coste total', f(c))}${pk('Horas', (m.h || 0) + ' h')}${sold ? pk('Venta', f(m.pv)) : ''}</div>
 ${sold ? `<div class="card" style="margin:0 0 8px"><div class="row"><b>Margen</b><b style="font-size:18px;color:${mar >= 0 ? '#34d399' : '#fb7185'}">${f(mar)}${m.h > 0 ? ` <span class="m">· ${f(mar / m.h)}/h</span>` : ''}</b></div><p class="m" style="margin:4px 0 0">Vendida el ${esc(m.fv || '')}${m.comp ? ' a ' + esc(m.comp) : ''}</p></div>` : `<div class="chk">Margen que quieres ganar <input type="number" inputmode="decimal" step="any" value="${mo}" onchange="mqMo(${m.id},this.value)" style="width:70px;text-align:center;padding:6px"> % → precio mínimo de venta: <b>${f(c * (1 + mo / 100))}</b> sin IVA</div>`}
 ${(m.pz || []).map(p => `<div class="ln" style="align-items:center"><span>📦 ${esc(p.nom)} × ${p.cant}</span><span><b class="pr">${f(p.cant * p.pc)}</b><button class="btn ko" aria-label="Quitar" onclick="mqDelPz(${m.id},${p.id})">✕</button></span></div>`).join('')}${(m.gs || []).map(g => `<div class="ln" style="align-items:center"><span>⛽ ${esc(g.con)}</span><span><b class="pr">${f(g.imp)}</b><button class="btn ko" aria-label="Borrar" onclick="mqDelGs(${m.id},${g.id})">✕</button></span></div>`).join('')}${mqPcs(m)}
 ${typeof clDe === 'function' && clDe('maq', m.id).length ? clLista('maq', m.id) : ''} <div class="acts"><div class="row"><span><button class="btn" onclick="fMqPz(${m.id})">+ Pieza del stock</button><button class="btn" onclick="fMqGs(${m.id})">+ Gasto</button><button class="btn" onclick="fMqH(${m.id})">+ Horas</button><button class="btn" onclick="fMqPieza(${m.id})">+ Pieza pendiente</button></span></div>
 <div class="row"><span>${sold ? `<button class="btn" onclick="mqUnsell(${m.id})">↩️ Anular venta</button>` : `<button class="btn ok" onclick="fVenta(${m.id})">🏷️ Vender</button><button class="btn" onclick="mqEst(${m.id})">Cambiar estado</button>`}<button class="btn" onclick="usarClSel('maq',${m.id})">☑️ Checklist</button><button class="btn" onclick="fMaq(${m.id})">Editar</button></span></div><div style="text-align:center"><button class="lnk" onclick="delMaq(${m.id})">Borrar máquina</button></div></div></details>`
  );
}
function rCvL(g) {
  const L = S.maq.filter(m => m.kind === 'own' && CVG[g].includes(m.estado));
  return `<div class="row"><h3>${NM['cv' + g]}</h3><button class="btn p" onclick="fMaq()">+ Máquina</button></div>${bx('cv', 'Buscar máquina, marca...')}${L.map(mqCardP).join('') || '<p class="m">No hay máquinas aquí.</p>'}`;
}
const mqBlk = id => {
  const m = S.maq.find(x => x.id == id);
  if (!m) return '';
  const pv = mqPrev(m);
  return `<div class="chk" style="margin:10px 0"><b>🔧 ${esc(mqN(m))}</b>${m.serie ? ` · Serie ${esc(m.serie)}` : ''}${m.averia ? `<br><span class="m">Avería: ${esc(m.averia)}</span>` : ''}${pv ? `<br><span class="tag" style="color:#fbbf24">↩️ ya registrada ${pv} vez${pv == 1 ? '' : 'es'}</span>` : ''}${mqPcs(m)}<div class="row" style="margin-top:8px"><span><button class="btn" onclick="fMaqC(${m.id})">✏️ Ficha</button><button class="btn" onclick="fMqPieza(${m.id})">+ Pieza pendiente</button><button class="btn" onclick="fMqDiag(${m.id})">💶 Diagnóstico${m.diag ? ': ' + f(m.diag) : ''}</button></span></div></div>`;
};
function fRep(mode) {
  form(
    mode === 'adm' ? 'Nueva reparación sin presupuesto' : 'Nueva reparación',
    [
      { k: 'cli', l: 'Cliente', r: 1 },
      { k: 'tel', l: 'Teléfono' },
      { k: 'dir', l: 'Dirección' },
      { k: 'tipo', l: 'Máquina (taladro, torno, fresadora, elevador...)', r: 1 },
      { k: 'marca', l: 'Marca' },
      { k: 'modelo', l: 'Modelo' },
      { k: 'serie', l: 'Nº de serie' },
      { k: 'averia', l: 'Avería que cuenta el cliente' }
    ],
    d => {
      const m = {
          id: uid(),
          kind: 'cli',
          tipo: d.tipo.trim(),
          marca: d.marca.trim(),
          modelo: d.modelo.trim(),
          serie: d.serie.trim(),
          averia: d.averia.trim(),
          nota: '',
          fe: hoy()
        },
        desc = 'Reparación: ' + mqN(m);
      S.maq.push(m);
      if (mode !== 'adm') {
        const p = {
          id: uid(),
          num: nextNum(),
          cliente: d.cli.trim(),
          desc,
          tel: d.tel,
          mail: '',
          dir: d.dir,
          nif: '',
          iva: S.emp.iva,
          dto: 0,
          val: 30,
          estado: 'Pendiente',
          fecha: hoy(),
          horas: 0,
          ph: S.emp.tarifa,
          otros: 0,
          lin: [],
          hl: [],
          gl: [],
          rep: true,
          maqId: m.id
        };
        S.pres.push(p);
        PRA.add(p.id);
        tab = 'rpres';
      } else {
        const o = {
          id: uid(),
          nombre: d.cli.trim(),
          desc,
          tel: d.tel,
          mail: '',
          dir: d.dir,
          nif: '',
          pres: 0,
          estado: 'Pendiente de empezar',
          iva: S.emp.iva,
          irpf: S.emp.irpf || 0,
          fecha: hoy(),
          cobros: [],
          fac: null,
          rep: true,
          rt: 'adm',
          maqId: m.id
        };
        S.obras.push(o);
        OBA.add(o.id);
        tab = 'rsp';
      }
      rpf = 'all';
      setTimeout(() => {
        const e = document.querySelector('#m details.ob[open]');
        if (e) e.scrollIntoView({ block: 'start' });
      }, 150);
    }
  );
}
function fAveria() {
  form(
    'Nuevo aviso de avería',
    [
      { k: 'cli', l: 'Cliente', r: 1 },
      { k: 'tel', l: 'Teléfono' },
      { k: 'dir', l: 'Dirección' },
      { k: 'desc', l: 'Avería (qué le pasa)', r: 1 },
      {
        k: 'urg',
        l: 'Urgencia',
        o: [
          ['', 'Normal'],
          ['1', 'Urgente']
        ],
        v: ''
      },
      { k: 'fv', l: 'Fecha de la visita (opcional)', t: 'date' }
    ],
    d => {
      const o = {
        id: uid(),
        aver: true,
        nombre: d.cli.trim(),
        desc: d.desc.trim(),
        tel: d.tel,
        mail: '',
        dir: d.dir,
        nif: '',
        pres: 0,
        estado: 'Pendiente de empezar',
        iva: S.emp.iva,
        irpf: S.emp.irpf || 0,
        fecha: hoy(),
        cobros: [],
        fac: null,
        urg: d.urg === '1'
      };
      S.obras.push(o);
      OBA.add(o.id);
      if (d.fv) {
        S.age = S.age || [];
        S.age.push({
          id: uid(),
          ok: false,
          tit: 'Visita avería · ' + o.nombre,
          tipo: 'Visita',
          f: d.fv,
          hora: '',
          rep: '',
          dir: d.dir || '',
          obra: o.id,
          nota: o.desc
        });
      }
      tab = 'aver';
      rpf = 'all';
      setTimeout(() => {
        const e = document.querySelector('#m details.ob[open]');
        if (e) e.scrollIntoView({ block: 'start' });
      }, 150);
    }
  );
}
function mkDiagObra(p, m) {
  S.obras.push({
    id: uid(),
    num: p.num,
    nombre: p.cliente,
    desc: 'Diagnóstico: ' + mqN(m),
    tel: p.tel || '',
    mail: p.mail || '',
    dir: p.dir || '',
    nif: p.nif || '',
    pres: 0,
    estado: 'En Proceso',
    iva: p.iva,
    irpf: S.emp.irpf || 0,
    fecha: hoy(),
    cobros: [],
    fac: null,
    rep: true,
    rt: 'pres',
    maqId: m.id,
    fl: [{ id: uid(), con: 'Diagnóstico de ' + mqN(m), cant: 1, pu: m.diag, u: '' }]
  });
  tab = 'rproc';
  save();
  render();
  toast('Creado en «En curso»: pulsa PDF para facturar el diagnóstico');
}
function mqCobraDiag(pid) {
  const p = S.pres.find(x => x.id == pid),
    m = S.maq.find(x => x.id == p.maqId);
  if (!m) return toast('Este presupuesto no tiene máquina', 1);
  if (!(m.diag > 0))
    return form(
      'Precio del diagnóstico',
      [{ k: 'p', l: 'Diagnóstico (€ sin IVA)', t: 'number', r: 1 }],
      d => {
        m.diag = +d.p || 0;
        if (m.diag > 0) mkDiagObra(p, m);
        else return false;
      }
    );
  ask(
    'Se creará una obra solo con el diagnóstico (' + f(m.diag) + ' + IVA) para facturarlo. ¿Continuar?',
    () => mkDiagObra(p, m)
  );
}
const fEstObra = id => {
  const o = obra(id);
  form(
    'Estado de la reparación',
    [
      {
        k: 'e',
        l: 'Estado',
        o: ['Pendiente de empezar', 'En Proceso', 'Esperando material', 'Terminada'],
        v: o.estado
      }
    ],
    d => {
      o.estado = d.e;
    }
  );
};
function fEntObra(id) {
  const o = obra(id),
    m = S.maq.find(x => x.id == o.maqId);
  form(
    'Entregar y terminar',
    [
      { k: 'f', l: 'Fecha de entrega', t: 'date', v: hoy(), r: 1 },
      { k: 'mes', l: 'Garantía de la reparación (meses; 0 = sin aviso)', t: 'number', v: (m && m.gar) || '' }
    ],
    d => {
      o.estado = 'Terminada';
      const g = +d.mes || 0;
      if (m) {
        m.fent = d.f;
        m.gar = g;
      }
      S.age = (S.age || []).filter(e => !(e.obraG == id));
      if (g > 0) {
        const x = new Date(d.f + 'T12:00');
        x.setMonth(x.getMonth() + g);
        S.age.push({
          id: uid(),
          ok: false,
          tit: 'Fin de garantía · ' + (m ? mqN(m) : o.desc || 'reparación') + ' (' + o.nombre + ')',
          tipo: 'Otro',
          f: dstr(x),
          hora: '',
          rep: '',
          dir: '',
          obra: '',
          nota: '',
          maq: m ? m.id : '',
          obraG: id
        });
      }
    }
  );
}
const mqClean = () => {
  S.maq = S.maq.filter(
    m => m.kind === 'own' || S.pres.some(p => p.maqId == m.id) || S.obras.some(o => o.maqId == m.id)
  );
  const ids = new Set(S.maq.map(m => m.id));
  S.age = (S.age || []).filter(e => !e.maq || ids.has(e.maq));
};
const chipsRep = () => {
  const O = S.obras.filter(o => arO(o) && o.estado !== 'Terminada');
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${[
    ['all', 'Todas'],
    ['Pendiente de empezar', 'Pendientes de empezar'],
    ['En Proceso', 'En proceso'],
    ['Esperando material', 'Esperando material']
  ]
    .map(
      ([k, n]) =>
        `<button class="btn${k === rpf ? ' p' : ''}" onclick="rpf='${k}';render()">${n} · ${k === 'all' ? O.length : O.filter(o => o.estado === k).length}</button>`
    )
    .join('')}</div>`;
};
const tvBtn = () =>
  `<div class="row" style="margin:8px 0"><button class="btn${tv === 'obra' ? ' p' : ''}" onclick="tv='obra';render()">Electricidad</button><button class="btn${tv === 'rep' ? ' p' : ''}" onclick="tv='rep';render()">Rep. máquinas</button></div>`;
function migMaq() {
  migNum();
  S.maq.forEach(m => {
    if (m.kind === 'own') {
      if (m.estado === 'Comprada') m.estado = 'Pendiente de empezar';
      else if (m.estado === 'En reparación') m.estado = 'En proceso';
    }
  });
  S.obras.forEach(o => {
    if (o.maqId && o.rep === undefined) o.rep = true;
    if (o.rep && !o.rt) o.rt = o.presId || /^Diagnóstico/.test(o.desc || '') ? 'pres' : 'adm';
  });
  S.maq.forEach(m => {
    if (m.kind !== 'own' && m.kind !== 'cli') m.kind = 'own';
    if (m.kind === 'own' && !Object.values(CVG).flat().includes(m.estado)) m.estado = 'Pendiente de empezar';
  });
  S.pres.forEach(p => {
    if (!['Pendiente', 'Aceptado', 'Rechazado'].includes(p.estado)) p.estado = 'Pendiente';
  });
  S.obras.forEach(o => {
    if (!['En Proceso', 'Terminada', 'Pendiente de empezar', 'Esperando material'].includes(o.estado))
      o.estado = 'En Proceso';
  });
}
function mqBal() {
  const V = S.maq.filter(m => m.kind === 'own' && m.estado === 'Vendida' && inP(m.fv)),
    ven = r2(V.reduce((a, m) => a + m.pv, 0)),
    cos = r2(V.reduce((a, m) => a + mqCosto(m), 0)),
    st = S.maq.filter(m => m.kind === 'own' && m.estado !== 'Vendida');
  return `<div class="card"><b>⚙️ Compra-venta de máquinas</b><br><span class="m">Va aparte: no entra en el balance global ni en el IVA de arriba.</span><div class="kpis">${pk('Vendidas', V.length)}${pk('Ventas (sin IVA)', f(ven))}${pk('Costes', f(cos))}${pk('Margen', f(ven - cos))}${pk('Sin vender', st.length)}${pk('Dinero parado', f(st.reduce((a, m) => a + mqCosto(m), 0)))}</div>
 <details class="chk"><summary>🔎 Ver las máquinas (${S.maq.filter(m => m.kind === 'own').length})</summary>${
   S.maq
     .filter(m => m.kind === 'own')
     .map(
       m =>
         `<div class="ln"><span>${esc(mqN(m))}<br><span class="m">${esc(m.estado)}${m.fc ? ' · comprada ' + esc(m.fc) : ''}${m.estado === 'Vendida' && m.fv ? ' · vendida ' + esc(m.fv) : ''}</span></span><span><b>${f(mqCosto(m))}</b></span></div>`
     )
     .join('') || '<p class="m">No hay máquinas propias.</p>'
 }</details></div>`;
}
