const pad4 = n => String(n).padStart(4, '0');
function nextNum(y) {
  y = y || new Date().getFullYear();
  S.cn = S.cn || {};
  let n = S.cn[y] || 0,
    c;
  do {
    n++;
    c = y + '-' + pad4(n);
  } while (S.pres.some(p => p.num === c) || S.obras.some(o => o.num === c));
  S.cn[y] = n;
  return c;
}
function migNum() {
  if (!S.cnInit) {
    S.cnInit = true;
    S.cn = S.cn || {};
    Object.keys(S.cont || {}).forEach(y => {
      S.cn[y] = Math.max(S.cn[y] || 0, S.cont[y]);
    });
  }
  [...S.pres]
    .sort((a, b) => a.id - b.id)
    .forEach(p => {
      if (!p.num) p.num = nextNum(+String(p.fecha || '').slice(0, 4) || undefined);
    });
  S.obras.forEach(o => {
    if (!o.num && o.presId) {
      const p = S.pres.find(x => x.id == o.presId);
      if (p) o.num = p.num;
    }
  });
}
function pdfPresObra(oid) {
  const o = obra(oid);
  const p = {
      trs: [],
      hl: S.horas.filter(h => h.obra == oid && !h.nf).map(h => ({ h: h.h, ph: h.ph, con: h.des, tr: '' })),
      lin: S.mats
        .filter(m => m.obra == oid)
        .map(m => ({ mid: m.mid, con: m.nom, cant: m.cant, pv: m.pv, tr: '' })),
      gl: [
        ...S.gobra.filter(g => g.obra == oid).map(g => ({ con: g.con, imp: g.imp, tr: '' })),
        ...DO()
          .filter(d => d.obra == oid)
          .map(d => ({ con: d.con, desp: 1, u: d.u, cant: d.cant, pu: d.pu, imp: r2(d.cant * d.pu), tr: '' }))
      ],
      dto: 0
    },
    rows = budRows(p);
  if (!rows.length) return toast('Añade primero horas, materiales o gastos', 1);
  o.num = o.num || nextNum();
  save();
  render();
  const b = r2(rows.reduce((a, x) => a + x.imp, 0)),
    t = {
      tit: 'PRESUPUESTO',
      num: 'Nº P' + o.num,
      f: hoy(),
      c: { nombre: o.nombre, desc: o.desc, nif: o.nif, dir: o.dir },
      hm: 1,
      ls: rows,
      b,
      iva: o.iva,
      irpf: 0,
      t: r2(b + (b * o.iva) / 100),
      pie: 'Presupuesto válido 30 días desde su fecha. Los trabajos no incluidos expresamente se presupuestarán aparte.'
    };
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Presupuesto · ' + S.emp.nombre,
    msg: `Hola ${o.nombre}, te envío el presupuesto por importe de ${f(t.t)} (IVA incluido), válido 30 días. Un saludo, ${S.emp.nombre}`
  });
}
