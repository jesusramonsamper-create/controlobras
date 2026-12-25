/* ---------- balance ---------- */
let bmode = 'g';
/* Gastos de material a efectos de impuestos (balance, 303 y 130): solo cuentan cuando se compran.
   - Lo que entra al almacén (S.cmp: facturas metidas con «Meter compra» o material sumado a mano marcado como
     recién comprado) cuenta el día de la compra.
   - El material comprado aparte para una obra (sin pasar por el almacén) cuenta el día que se apunta.
   - Sacar material del almacén para una obra no es gasto: ya contó al comprarlo.
   - Los ayudantes cuentan con el IVA que te facturan (21 % si no se ha puesto otro). */
const ayIva = id => +(((typeof ayF === 'function' && ayF(id)) || {}).iva ?? 21);
const matFis = m => !m.mid;
function cmpGas(inR) {
  return (S.cmp || [])
    .filter(c => inR(c.f))
    .flatMap(c =>
      c.ls
        .filter(r => r.a === 'm' || r.a === 'n')
        .map(r => ({
          b: r2((+r.q || 0) * (+r.pc || 0)),
          i: +(r.iva ?? (stk(r.id) || {}).ivaC ?? 21),
          f: c.f,
          l: 'Compra almacén · ' + [c.prov, c.num].filter(Boolean).join(' ') + ' · ' + r.d + ' × ' + r.q
        }))
    );
}
function rBal() {
  const okO = o => (bmode === 'g' ? +o.iva !== 0 : +o.iva === +bmode),
    OB = S.obras.filter(okO),
    ids = new Set(OB.map(o => o.id)),
    gl = bmode === 'g',
    zero = bmode === '0';
  const okI = v => (bmode === 'g' ? +v !== 0 : +v === +bmode),
    fo = FR().filter(x => inP(x.f) && okI(x.ivaP ?? (obra(x.obra) || {}).iva)),
    sm = k => r2(fo.reduce((a, x) => a + x[k], 0)),
    ing = sm('b'),
    ivr = sm('iva'),
    irp = sm('irpf');
  const cob = r2(
      OB.flatMap(o => o.cobros)
        .filter(c => inP(c.f))
        .reduce((a, c) => a + c.i, 0)
    ),
    pen = r2(OB.reduce((a, o) => a + docsO(o).reduce((s, d) => s + d.pen, 0), 0)),
    sinF = r2(OB.filter(o => !o.fac).reduce((a, o) => a + otot(o).t - facturado(o), 0));
  const on = id => {
    const o = obra(id);
    return o ? o.nombre + (o.desc ? ' · ' + o.desc : '') : '(obra borrada)';
  };
  const G = [
    ...S.mats
      .filter(m => ids.has(m.obra) && inP(m.f) && matFis(m))
      .map(m => ({
        b: m.cant * m.pc,
        i: m.ivaC,
        f: m.f,
        l: 'Material · ' + m.nom + ' × ' + m.cant + ' · ' + on(m.obra)
      })),
    ...S.gobra
      .filter(g => ids.has(g.obra) && inP(g.f))
      .map(g => ({ b: g.imp, i: g.iva, f: g.f, l: 'Gasto de obra · ' + g.con + ' · ' + on(g.obra) })),
    ...S.horas
      .filter(h => h.ay && ids.has(h.obra) && inP(h.f))
      .map(h => ({
        b: r2(h.h * (h.ch || 0)),
        i: ayIva(h.ay),
        f: h.f,
        l: 'Ayudante · ' + (((ayF && ayF(h.ay)) || {}).nom || 'ayudante') + ' · ' + h.h + ' h · ' + on(h.obra)
      })),
    ...(gl
      ? S.gen
          .filter(g => inP(g.f))
          .map(g => ({ b: g.imp, i: g.iva, f: g.f, l: 'Gasto general · ' + g.con + ' (' + g.cat + ')' }))
      : []),
    ...(gl
      ? (S.herr || [])
          .filter(h => inP(h.f))
          .map(h => ({ b: h.pr, i: h.iva ?? 21, f: h.f, l: 'Herramienta · ' + h.nom }))
      : []),
    ...(gl ? cmpGas(inP) : [])
  ];
  const gb = r2(G.reduce((a, g) => a + g.b, 0)),
    ivs = r2(G.reduce((a, g) => a + (g.b * g.i) / 100, 0)),
    ht = r2(S.horas.filter(h => !h.ay && ids.has(h.obra) && inP(h.f)).reduce((a, h) => a + h.h, 0)),
    ben = r2(ing - gb),
    r303 = r2(ivr - ivs);
  const M = [
      ['g', 'Global (10% y 21%)'],
      ['21', 'Solo 21%'],
      ['10', 'Solo 10%'],
      ['0', 'Solo 0%']
    ],
    nota = {
      g: 'Global: obras con IVA 10%, 21% u otros. Las obras al 0% van aparte y no entran aquí. Incluye gastos generales, herramientas y compras para el almacén (por la fecha de la factura de compra).',
      21: 'Solo obras al 21%. No incluye gastos generales, herramientas ni compras para el almacén, porque no van ligados a una obra.',
      10: 'Solo obras al 10%. No incluye gastos generales, herramientas ni compras para el almacén, porque no van ligados a una obra.',
      0: 'Obras con IVA 0%: van aparte y no entran en el balance global ni en el IVA (modelo 303).'
    }[bmode];
  return `<div class="row"><h3>Balance e IVA</h3>${perSel()}</div><div class="row" style="margin:8px 0">${M.map(([k, n]) => `<button class="btn${k === bmode ? ' p' : ''}" onclick="bmode='${k}';render()">${n}</button>`).join('')}</div><p class="m">${nota}</p><div class="card">
 <div class="row"><div><b>Beneficio del periodo</b><br><span class="m">Facturado (base) − materiales (precio de compra) − gastos${gl ? ' − herramientas' : ' de estas obras'} − lo que pagas a ayudantes. Tus horas no son un gasto: ${ht} h trabajadas${ht > 0 ? ` → ${f(ben / ht)}/hora` : ''}.</span></div><b style="font-size:20px;color:${ben >= 0 ? '#34d399' : '#fb7185'}">${f(ben)}</b></div>
 <div class="row m" style="margin-top:10px"><span>Facturado (base)<br><b>${f(ing)}</b></span><span>Gastos (base)<br><b>${f(gb)}</b></span><span>Cobrado en periodo<br><b>${f(cob)}</b></span><span>Pendiente de cobro<br><b>${f(pen)}</b></span></div>
 <p class="m">Obras sin factura emitida (no cuentan aún): ${f(sinF)}</p>
 <details class="chk"><summary>🔎 De dónde salen los gastos (${G.length})</summary>${
   [...G]
     .sort((a, b) => String(b.f).localeCompare(String(a.f)))
     .map(
       x =>
         `<div class="ln"><span>${esc(x.l)}<br><span class="m">${esc(x.f || '')} · IVA ${x.i}%</span></span><span><b>${f(x.b)}</b></span></div>`
     )
     .join('') || '<p class="m">No hay gastos en este periodo.</p>'
 }</details></div>
 ${
   zero
     ? ''
     : `<div class="card" style="border-color:#b45309"><b style="color:#fbbf24">🏛️ IVA del periodo (modelo 303, por fecha de factura/gasto)</b>
 <div class="ln"><span>IVA repercutido (facturas emitidas)</span><span>+${f(ivr)}</span></div><div class="ln"><span>IVA soportado (cada gasto con su IVA)</span><span>-${f(ivs)}</span></div>
 <div class="ln"><b>Resultado estimado</b><b>${f(r303)}</b></div>${irp ? `<p class="m">Retenciones de IRPF que te han practicado: ${f(irp)} (se descuentan en tu declaración).</p>` : ''}
 <p class="m">Estimación orientativa: confirma con tu gestor.</p></div>`
 }${mqBal()}`;
}
