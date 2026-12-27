/* ---------- cálculos ---------- */
function lines(p) {
  return [
    ...p.lin.map(l => {
      const s = stk(l.mid);
      return {
        con: l.con || (s ? s.nombre : l.nom || '(material borrado)'),
        cant: l.cant,
        pu: l.pv ?? (s ? s.precioVenta : 0),
        tr: l.tr
      };
    }),
    ...(p.hl || []).map(x => ({
      con: x.con ? 'Mano de obra: ' + x.con : 'Mano de obra',
      cant: x.h,
      pu: x.ph,
      u: 'h',
      tr: x.tr
    })),
    ...(p.gl || []).map(x =>
      x.desp
        ? { con: x.con, cant: x.cant, pu: x.pu, u: x.u, tr: x.tr }
        : { con: x.con, cant: 1, pu: x.imp, tr: x.tr }
    )
  ];
}
function plines(p) {
  const l = lines(p),
    s = r2(l.reduce((a, x) => a + sub(x), 0));
  return p.dto > 0 ? [...l, { con: 'Descuento ' + p.dto + '%', cant: 1, pu: -r2((s * p.dto) / 100) }] : l;
}
const pbase = p => r2(plines(p).reduce((a, l) => a + sub(l), 0));
function budLines(p) {
  const G = new Map(),
    g = n => {
      n = n || '';
      if (!G.has(n)) G.set(n, { h: [], m: 0, o: [] });
      return G.get(n);
    };
  (p.trs || []).forEach(n => g(n));
  (p.hl || []).forEach(x =>
    g(x.tr).h.push({ con: x.con ? 'Horas: ' + x.con : 'Horas', cant: x.h, pu: x.ph, u: 'h' })
  );
  (p.lin || []).forEach(l => {
    const s = stk(l.mid),
      v = g(l.tr);
    v.m = r2(v.m + sub({ cant: l.cant, pu: l.pv ?? (s ? s.precioVenta : 0) }));
  });
  (p.gl || []).forEach(x =>
    g(x.tr).o.push(
      x.desp ? { con: x.con, cant: x.cant, pu: x.pu, u: x.u } : { con: x.con, cant: 1, pu: x.imp }
    )
  );
  const out = [];
  G.forEach((v, n) => {
    const tr = n || 'Trabajos eléctricos';
    v.h.forEach(x => out.push({ ...x, tr, k: 'h' }));
    if (v.m) out.push({ con: 'Materiales', cant: 1, pu: v.m, tr, k: 'm' });
    v.o.forEach(x => out.push({ ...x, tr, k: 'o' }));
  });
  const t = r2(out.reduce((a, x) => a + sub(x), 0));
  if (p.dto > 0) out.push({ con: 'Descuento ' + p.dto + '%', cant: 1, pu: -r2((t * p.dto) / 100) });
  return out;
}
function autoLines(o) {
  if (o.pres > 0) {
    const p = S.pres.find(x => x.id == o.presId);
    if (!p) return [{ con: 'Trabajos según presupuesto acordado', cant: 1, pu: o.pres }];
    const L = budLines(p),
      d = r2(o.pres - L.reduce((a, l) => a + sub(l), 0));
    if (Math.abs(d) > 0.005) L.push({ con: 'Ajuste según importe acordado', cant: 1, pu: d });
    return L;
  }
  const L = o.emc
      ? emLineas(o)
      : S.horas
          .filter(h => h.obra == o.id && !h.nf)
          .map(h => ({ con: h.des || 'Mano de obra', cant: h.h, pu: h.ph, u: 'h' })),
    mt = r2(S.mats.filter(m => m.obra == o.id).reduce((a, m) => a + sub({ cant: m.cant, pu: m.pv }), 0));
  if (mt) L.push({ con: 'Materiales', cant: 1, pu: mt });
  return [
    ...L,
    ...S.gobra.filter(g => g.obra == o.id).map(g => ({ con: g.con, cant: 1, pu: g.imp })),
    ...DO()
      .filter(d => d.obra == o.id)
      .map(d => ({ con: d.con, cant: d.cant, pu: d.pu, u: d.u }))
  ];
}
function obraLines(o) {
  return o.fac && o.fac.snap ? o.fac.snap.ls : obraLinesLive(o);
}
function obraLinesLive(o) {
  return Array.isArray(o.fl)
    ? o.fl.map(l => ({ con: l.con, cant: l.cant, pu: l.pu, u: l.u || '' }))
    : autoLines(o);
}
function otot(o) {
  const s = o.fac && o.fac.snap;
  if (!s) return ototLive(o);
  const r = { b: s.b, iva: s.iva, irpf: s.irpf, t: s.t };
  antsA(o).forEach(a => ['b', 'iva', 'irpf', 't'].forEach(k => (r[k] = r2(r[k] + a.snap[k]))));
  return r;
}
function ototLive(o) {
  const b = r2(obraLinesLive(o).reduce((a, l) => a + sub(l), 0)),
    iva = r2((b * o.iva) / 100),
    irpf = r2((b * (o.irpf || 0)) / 100);
  return { b, iva, irpf, t: r2(b + iva - irpf) };
}
const lk = oid => false;
/* Aviso al borrar algo de una obra que ya tiene la factura emitida: la factura no cambia (queda congelada)
   y la obra deja de cuadrar con lo facturado. Se puede seguir, pero avisando. */
const facAv = oid => {
  const o = obra(oid);
  return o && o.fac
    ? `⚠️ Esta obra ya tiene la factura ${o.fac.num}. La factura no cambia sola: si quieres ponerla al día, después pulsa «✏️ Modificar factura» → «Volver a cargar lo que tiene la obra ahora».\n\n`
    : '';
};
const DO = () => S.dobra || (S.dobra = []);
function fDO(oid) {
  const d0 = S.emp.dp || { u: 'km', pu: '' };
  form(
    'Añadir desplazamiento a la obra',
    [
      { k: 'con', l: 'Concepto', v: 'Desplazamiento', r: 1 },
      { k: 'u', l: 'Se cobra por', o: ['km', 'viaje'], v: d0.u },
      { k: 'c', l: 'Cantidad (km o viajes)', t: 'number', r: 1 },
      { k: 'pu', l: 'Precio por unidad €', t: 'number', v: d0.pu, r: 1 },
      { k: 'f', l: 'Fecha', t: 'date', v: hoy() }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      S.emp.dp = { u: d.u, pu: +d.pu || 0 };
      DO().push({ id: uid(), obra: oid, con: d.con, u: d.u, cant: +d.c, pu: +d.pu || 0, f: d.f });
    }
  );
}
function eDO(id) {
  const x = DO().find(d => d.id == id);
  form(
    'Modificar desplazamiento',
    [
      { k: 'con', l: 'Concepto', v: x.con, r: 1 },
      { k: 'c', l: 'Cantidad (' + x.u + ')', t: 'number', v: x.cant, r: 1 },
      { k: 'pu', l: 'Precio por unidad €', t: 'number', v: x.pu, r: 1 }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      Object.assign(x, { con: d.con, cant: +d.c, pu: +d.pu || 0 });
    }
  );
}
const delDO = id =>
  ask(
    facAv((DO().find(x => x.id == id) || {}).obra) + '¿Borrar desplazamiento?',
    () => (S.dobra = DO().filter(x => x.id != id))
  );
function inP(fe) {
  if (per === 'all' || !fe) return true;
  const t = new Date(),
    h = hoy();
  if (per === 'hoy') return fe === h;
  if (per === 'mes') return fe.slice(0, 7) === h.slice(0, 7);
  if (per === 'semana') {
    const s = new Date(t);
    s.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    return fe >= s.toISOString().slice(0, 10);
  }
  const d = new Date(fe);
  if (per === 'y') return d.getFullYear() === Y;
  return d.getFullYear() === Y && Math.floor(d.getMonth() / 3) + 1 == per[1];
}
const perSel = () =>
  `<select class="btn" onchange="per=this.value;render()">${[
    ['all', 'Todo'],
    ['hoy', 'Hoy'],
    ['semana', 'Semana'],
    ['mes', 'Mes'],
    ['T1', 'T1 ' + Y],
    ['T2', 'T2 ' + Y],
    ['T3', 'T3 ' + Y],
    ['T4', 'T4 ' + Y],
    ['y', 'Año ' + Y]
  ]
    .map(([v, n]) => `<option value="${v}"${v === per ? ' selected' : ''}>${n}</option>`)
    .join('')}</select>`;
