const bq = {};
const bx = (k, ph) =>
  `<input class="bsc" type="search" placeholder="🔍 ${ph || 'Buscar...'}" value="${esc(bq[k] || '')}" oninput="bq['${k}']=this.value;filt()" autocomplete="off">`;
const bkey = () => BK[tab] || tab;
function filt() {
  const w = norm(bq[bkey()]).split(/\s+/).filter(Boolean);
  document.querySelectorAll('#m [data-s]').forEach(e => {
    e.style.display = w.every(x => e.dataset.s.includes(x)) ? '' : 'none';
  });
}
function agBusca() {
  const el = $('agres');
  if (!el) return;
  const w = norm(bq.agenda).split(/\s+/).filter(Boolean);
  if (!w.length) {
    el.innerHTML = '';
    return;
  }
  const L = (S.age || [])
    .filter(e => {
      const t = norm(
        [e.tit, e.tipo, e.nota, e.dir, e.f, e.obra && obra(e.obra) ? obra(e.obra).nombre : ''].join(' ')
      );
      return w.every(x => t.includes(x));
    })
    .sort((a, b) => a.f.localeCompare(b.f))
    .slice(0, 40);
  el.innerHTML = `<div class="card"><b>Resultados (${L.length})</b>${L.map(e => agRow(e, 1)).join('') || '<p class="m">Sin resultados.</p>'}</div>`;
}
const togAll = id => {
  const ds = [...document.querySelectorAll('#' + id + ' details')].filter(d => d.style.display !== 'none'),
    ab = ds.some(d => !d.open);
  ds.forEach(d => (d.open = ab));
};
const NM = {
    pres: 'Presupuestos',
    rech: 'Rechazados',
    proc: 'En proceso',
    term: 'Terminadas',
    agenda: 'Agenda',
    stock: 'Stock',
    herr: 'Herramientas',
    gastos: 'Gastos',
    bal: 'Balance',
    rent: 'Rentabilidad',
    est: 'Estadísticas',
    rep: 'Reparaciones',
    cv: 'Compra-venta',
    chk: 'Checklists'
  },
  IC = {
    pres: '📝',
    rech: '❌',
    proc: '🏗️',
    term: '✅',
    agenda: '📅',
    stock: '📦',
    herr: '🔧',
    gastos: '💸',
    bal: '📊',
    rent: '📈',
    est: '🎯',
    rep: '🔧',
    cv: '🏷️',
    chk: '☑️'
  };
const go = k => {
  tab = k;
  HS.clear();
  if (['rproc', 'rsp', 'aver'].includes(k)) rpf = 'all';
  render();
  window.scrollTo(0, 0);
};
function cntH(k) {
  const n = a => a.length,
    SP = S.pres.filter(p => !p.rep),
    SO = S.obras.filter(o => !o.rep && !o.aver),
    act = o => o.estado !== 'Terminada',
    est = (() => {
      const a = SP.filter(p => p.estado === 'Aceptado').length,
        x = SP.filter(p => p.estado === 'Rechazado').length;
      return a + x ? Math.round((a / (a + x)) * 100) + '%' : '—';
    })();
  return {
    elec: 'En proceso: ' + n(SO.filter(act)) + ' · Presup.: ' + n(SP.filter(p => p.estado === 'Pendiente')),
    pres: 'Pendientes: ' + n(SP.filter(p => p.estado === 'Pendiente')),
    rech: 'Rechazados: ' + n(SP.filter(p => p.estado === 'Rechazado')),
    proc: 'En curso: ' + n(SO.filter(act)),
    term: 'Terminadas: ' + n(SO.filter(o => !act(o))),
    aver: 'En curso: ' + n(S.obras.filter(o => o.aver && act(o))),
    rep:
      'Presup.: ' +
      n(S.pres.filter(p => p.rep && p.estado === 'Pendiente')) +
      ' · En curso: ' +
      n(S.obras.filter(o => o.rep && o.rt === 'pres' && act(o))),
    rsp: 'En curso: ' + n(S.obras.filter(o => o.rep && o.rt === 'adm' && act(o))),
    cv: 'Máquinas: ' + n(S.maq.filter(m => m.kind === 'own')),
    agenda: 'Hoy: ' + n(evs(lhoy()).filter(e => !e.ok)),
    revis: (() => {
      const n = (S.rev || []).length,
        t = typeof revToca === 'function' ? revToca().length : 0;
      return n ? n + ' revisiones' + (t ? ' · 🔔 tocan ' + t : '') : 'Mantenimientos que se repiten';
    })(),
    clientes: (() => {
      const C = typeof cliTodos === 'function' ? cliTodos() : [],
        d = C.filter(c => c.pen > 0.005).length;
      return C.length ? C.length + ' clientes' + (d ? ' · ' + d + ' te deben' : '') : 'Salen de tus trabajos';
    })(),
    equipo: (() => {
      const A = S.ayud || [],
        r =
          typeof ayRev === 'function'
            ? A.reduce((a, x) => a + ayRev(x.id).length + ayPcs(x.id).length, 0)
            : 0,
        pd = typeof ayPerdNuevos === 'function' ? A.reduce((a, x) => a + ayPerdNuevos(x.id).length, 0) : 0;
      return r
        ? '📋 ' + r + ' parte' + (r == 1 ? '' : 's') + ' por revisar'
        : pd
          ? '⏱️ ' + pd + ' día' + (pd == 1 ? '' : 's') + ' por revisar'
          : A.length
            ? 'Ayudantes: ' + A.length
            : 'Añade a quien te ayuda';
    })(),
    diario: (() => {
      const h = r2(S.horas.filter(x => x.f === lhoy()).reduce((a, x) => a + x.h, 0));
      return h ? 'Hoy: ' + String(h).replace('.', ',') + ' h' : 'Apunta tu día';
    })(),
    stock: 'Materiales: ' + n(S.stock) + (bajos().length ? ' · ⚠️ ' + bajos().length + ' bajos' : ''),
    herr: 'Herramientas: ' + n(S.herr || []),
    gastos: 'Gastos: ' + n(S.gen),
    calc: 'Sección, fases, tierra…',
    ges: 'Checklists en curso: ' + n(S.clr.filter(r => r.estado === 'curso')),
    chk: 'En curso: ' + n(S.clr.filter(r => r.estado === 'curso')),
    bal: 'Beneficio e IVA',
    rent: 'Por obra y cliente',
    est: 'Aceptación: ' + est,
    rpres: 'Pendientes: ' + n(S.pres.filter(p => p.rep && p.estado === 'Pendiente')),
    rrech: 'Rechazados: ' + n(S.pres.filter(p => p.rep && p.estado === 'Rechazado')),
    rproc: 'En proceso: ' + n(S.obras.filter(o => o.rep && o.rt === 'pres' && act(o))),
    rterm: 'Terminadas: ' + n(S.obras.filter(o => o.rep && o.rt === 'pres' && !act(o))),
    averterm: 'Terminadas: ' + n(S.obras.filter(o => o.aver && !act(o))),
    rspterm: 'Terminadas: ' + n(S.obras.filter(o => o.rep && o.rt === 'adm' && !act(o))),
    cvc: 'Máquinas: ' + n(S.maq.filter(m => m.kind === 'own' && CVG.c.includes(m.estado))),
    cvp: 'Máquinas: ' + n(S.maq.filter(m => m.kind === 'own' && CVG.p.includes(m.estado))),
    cvt: 'Máquinas: ' + n(S.maq.filter(m => m.kind === 'own' && CVG.t.includes(m.estado))),
    cvv: 'Máquinas: ' + n(S.maq.filter(m => m.kind === 'own' && CVG.v.includes(m.estado))),
    pend:
      'Tareas: ' +
      n(S.obras.filter(o => o.estado !== 'Terminada').flatMap(o => (o.tareas || []).filter(t => !t.ok))) +
      ' · Partes: ' +
      n(S.partes.filter(p => p.estado === 'pendiente')),
    tpend:
      'Tareas: ' +
      n(S.obras.filter(o => o.estado !== 'Terminada').flatMap(o => (o.tareas || []).filter(t => !t.ok))),
    partes: 'Pendientes: ' + n(S.partes.filter(p => p.estado === 'pendiente')),
    emc: (() => {
      const s = r2(EMC().reduce((a, e) => a + emRes(e).sf, 0));
      return EMC().length ? (s ? 'Sin facturar: ' + f(s) : 'Al día') : 'Te contratan por horas';
    })(),
    pcl: 'Sin visto bueno: ' + n((S.pcl || []).filter(p => p.estado !== 'conforme'))
  }[k];
}
Object.assign(NM, {
  elec: 'Electricidad',
  aver: 'Averías eléctricas',
  rep: 'Reparaciones máquinas',
  rsp: 'Reparaciones sin presupuesto',
  cv: 'Compra-venta',
  agenda: 'Calendario',
  ges: 'Gestión'
});
Object.assign(IC, { elec: '⚡', aver: '🚨', rep: '⚙️', rsp: '🛠️', cv: '🏷️', ges: '🗂️' });
const HUB = {
    elec: ['pres', 'rech', 'proc', 'term'],
    rep: ['rpres', 'rrech', 'rproc', 'rterm'],
    cv: ['cvc', 'cvp', 'cvt', 'cvv'],
    ges: ['chk', 'bal', 'rent', 'est'],
    pend: ['tpend', 'partes']
  },
  HOME = [
    'clientes',
    'revis',
    'elec',
    'aver',
    'rep',
    'rsp',
    'cv',
    'agenda',
    'diario',
    'equipo',
    'emc',
    'pend',
    'pcl',
    'stock',
    'herr',
    'calc',
    'gastos',
    'ges'
  ],
  PAR = {
    tpend: 'pend',
    partes: 'pend',
    pres: 'elec',
    rech: 'elec',
    proc: 'elec',
    term: 'elec',
    rpres: 'rep',
    rrech: 'rep',
    rproc: 'rep',
    rterm: 'rep',
    averterm: 'aver',
    rspterm: 'rsp',
    cvc: 'cv',
    cvp: 'cv',
    cvt: 'cv',
    cvv: 'cv',
    chk: 'ges',
    bal: 'ges',
    rent: 'ges',
    est: 'ges'
  };
Object.assign(NM, {
  calc: 'Calculadoras',
  fijos: 'Gastos fijos',
  veh: 'Furgoneta',
  hucha: 'Hucha de impuestos'
});
Object.assign(IC, { calc: '🧮', fijos: '🔁', veh: '🚐', hucha: '🐷' });
Object.assign(NM, { clientes: 'Clientes', revis: 'Revisiones' });
Object.assign(IC, { clientes: '👥', revis: '🔁' });
Object.assign(PAR, { fijos: 'gastos', veh: 'gastos', hucha: 'gastos' });
Object.assign(NM, {
  diario: 'Diario de trabajo',
  equipo: 'Ayudantes',
  emc: 'Empresas (por horas)',
  pcl: 'Partes para cliente',
  pend: 'Pendientes y órdenes',
  tpend: 'Tareas pendientes',
  partes: 'Órdenes de trabajo',
  rpres: 'Presupuestos',
  rrech: 'Rechazados',
  rproc: 'En proceso',
  rterm: 'Terminadas',
  averterm: 'Terminadas',
  rspterm: 'Terminadas',
  cvc: 'Compradas',
  cvp: 'En proceso',
  cvt: 'Terminadas',
  cvv: 'Vendidas'
});
Object.assign(IC, {
  diario: '📒',
  equipo: '👷',
  emc: '🏢',
  pcl: '📝',
  pend: '📋',
  tpend: '📌',
  partes: '📄',
  rpres: '📝',
  rrech: '❌',
  rproc: '🏗️',
  rterm: '✅',
  averterm: '✅',
  rspterm: '✅',
  cvc: '🛒',
  cvp: '🔩',
  cvt: '✅',
  cvv: '💰'
});
const BK = {
    rpres: 'pres',
    rrech: 'rech',
    rproc: 'proc',
    rterm: 'term',
    averterm: 'term',
    rspterm: 'term',
    cvc: 'cv',
    cvp: 'cv',
    cvt: 'cv',
    cvv: 'cv'
  },
  areaOf = t =>
    ['rep', 'rpres', 'rrech', 'rproc', 'rterm'].includes(t)
      ? 'rep'
      : ['rsp', 'rspterm'].includes(t)
        ? 'rsp'
        : ['aver', 'averterm'].includes(t)
          ? 'aver'
          : 'elec';
const CVG = {
  c: ['Pendiente de empezar'],
  p: ['En proceso', 'Esperando material'],
  t: ['Lista', 'Anunciada'],
  v: ['Vendida']
};
const tile = k =>
  `<button class="hc" onclick="${k === 'partes' ? 'ptOpen=null;' : k === 'chk' ? 'clOpen=null;' : k === 'calc' ? 'calcK=null;' : ''}go('${k}')"><i>${IC[k]}</i><b>${NM[k]}</b><span class="m">${esc(cntH(k))}</span></button>`;
const tileA = (a, ic, nm, sub) =>
  `<button class="hc" onclick="${a}"><i>${ic}</i><b>${nm}</b><span class="m">${sub}</span></button>`;
const HBTN = {
  elec: ['fObra()', '+ Obra por administración'],
  rep: ["fRep('pres')", '+ Reparación'],
  cv: ['fMaq()', '+ Máquina']
};
const rHub = k => {
  if (k === 'aver' || k === 'rsp') {
    const a = k === 'aver',
      L = S.obras.filter(o => arO(o) && o.estado !== 'Terminada');
    return `<h3>${NM[k]}</h3><div class="hg">${a ? tileA('avRapida()', '⚡', 'Avería rápida', 'Te llaman: en 3 toques') : ''}${tileA(a ? 'fAveria()' : "fRep('adm')", '➕', a ? 'Nueva avería' : 'Nueva reparación', 'Crear la hoja')}${tile(a ? 'averterm' : 'rspterm')}</div>${L.length ? `<h3 style="margin-top:18px">Sin terminar · ${L.length}</h3>${bx(k, 'Buscar...')}${L.map(o => rObra(o)).join('')}` : ''}`;
  }
  return `<div class="row"><h3>${NM[k]}</h3>${HBTN[k] ? `<button class="btn p" onclick="${HBTN[k][0]}">${HBTN[k][1]}</button>` : ''}</div><div class="hg">${HUB[k].map(tile).join('')}</div>`;
};
