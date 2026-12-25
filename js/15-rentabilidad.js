/* ---------- rentabilidad (solo obras terminadas) ---------- */
function rRent() {
  const tar = S.emp.tarifa || 0,
    col = v => (v >= 0 ? '#34d399' : '#fb7185');
  const O = S.obras
    .filter(o => o.estado === 'Terminada' && inP(o.fecha) && trf(o))
    .map(o => {
      const t = otot(o),
        ms = S.mats.filter(m => m.obra == o.id),
        cm = r2(ms.reduce((a, m) => a + m.cant * m.pc, 0)),
        cv = r2(ms.reduce((a, m) => a + m.cant * m.pv, 0)),
        cg = r2(
          S.gobra.filter(g => g.obra == o.id).reduce((a, g) => a + g.imp, 0) +
            S.horas.filter(h => h.obra == o.id && h.ay).reduce((a, h) => a + h.h * (h.ch || 0), 0)
        ),
        ht = r2(S.horas.filter(h => h.obra == o.id && !h.ay).reduce((a, h) => a + h.h, 0)),
        ben = r2(t.b - cm - cg);
      return {
        o,
        b: t.b,
        cm,
        cv,
        cg,
        ht,
        ben,
        ph: ht > 0 ? ben / ht : null,
        mg: t.b > 0 ? (ben / t.b) * 100 : null
      };
    })
    .sort((a, b) => b.ben - a.ben);
  const sm = k => r2(O.reduce((a, x) => a + x[k], 0)),
    B = sm('b'),
    CS = r2(sm('cm') + sm('cg')),
    HT = sm('ht'),
    BEN = sm('ben'),
    C = {};
  O.forEach(x => {
    const k = norm(x.o.nombre).trim() || '—',
      c = (C[k] = C[k] || { n: x.o.nombre, k: 0, b: 0, c: 0, ht: 0, ben: 0, obs: [] });
    c.k++;
    c.b += x.b;
    c.c += x.cm + x.cg;
    c.ht += x.ht;
    c.ben += x.ben;
    c.obs.push(x);
  });
  const CL = Object.values(C).sort((a, b) => b.ben - a.ben);
  return `<div class="row"><h3>Rentabilidad</h3>${perSel()}</div>${trBtn()}
 <div class="card"><div class="row"><div><b>Beneficio de las obras terminadas</b><br><span class="m">Base facturable − materiales (precio de compra) − gastos de obra − lo que pagas a ayudantes. Tus horas no se descuentan: es tu trabajo.</span></div><b style="font-size:20px;color:${col(BEN)}">${f(BEN)}</b></div>
 <div class="row m" style="margin-top:10px"><span>Base<br><b>${f(B)}</b></span><span>Costes<br><b>${f(CS)}</b></span><span>Horas<br><b>${HT} h</b></span><span>Ganas por hora<br><b style="color:${HT > 0 && BEN / HT >= tar ? '#34d399' : '#fbbf24'}">${HT > 0 ? f(BEN / HT) : '—'}</b></span></div>
 <p class="m">Tu tarifa de referencia: ${f(tar)}/h. Si una obra queda por debajo, te ha salido más barata que tu hora.</p></div>
 ${bx('rent', 'Buscar cliente u obra...')}
 <div class="row"><h3>Por cliente</h3><button class="btn" onclick="togAll('rcl')">↕ Abrir / cerrar todos</button></div><div id="rcl">${CL.map(c => `<details class="card ob" data-s="${esc(norm(c.n + ' ' + c.obs.map(x => x.o.desc || '').join(' ')))}"><summary><span class="cv">▸</span> <b>${esc(c.n)}</b></summary><div class="kpis">${pk('Obras', c.k)}${pk('Base', f(c.b))}${pk('Costes', f(c.c))}${pk('Horas', r2(c.ht) + ' h')}<div><span class="m">Beneficio</span><b style="color:${col(c.ben)}">${f(c.ben)}</b></div>${pk('Por hora', c.ht > 0 ? f(c.ben / c.ht) : '—')}</div><div class="m" style="margin:10px 0 2px"><b>Sus obras</b></div>${c.obs.map(x => `<div class="ln"><span>🔨 ${esc(x.o.desc || '(sin descripción)')}</span><span><b style="color:${col(x.ben)}">${f(x.ben)}</b></span></div>`).join('')}</details>`).join('') || '<p class="m">Aún no hay obras terminadas en este periodo.</p>'}</div><p class="m">Se agrupan las obras con el mismo nombre de cliente.</p>
 <div class="row"><h3>Por obra</h3><button class="btn" onclick="togAll('rob')">↕ Abrir / cerrar todas</button></div><div id="rob">${
   O.map(x => {
     const e = x.o.est,
       mk = x.ph !== null ? `<span class="m">${f(x.ph)}/h ${x.ph >= tar ? '✅' : '⚠️'}</span>` : '';
     return `<details class="card ob" data-s="${esc(norm(x.o.nombre + ' ' + (x.o.desc || '')))}"><summary><span class="cv">▸</span> <b>${esc(x.o.nombre)}</b>${x.o.desc ? ' · ' + esc(x.o.desc) : ''}</summary><div class="row" style="margin-top:8px"><div>${x.o.fac ? '' : '<span class="tag" style="color:#fbbf24">sin facturar</span>'}</div><div style="text-align:right"><b style="color:${col(x.ben)}">${f(x.ben)}</b><br>${x.mg !== null ? `<span class="m">${Math.round(x.mg)}% margen</span> ` : ''}${mk}</div></div>
  <div class="kpis"><div><span class="m">Base</span><b>${f(x.b)}</b></div><div><span class="m">Materiales (compra)</span><b>${f(x.cm)}</b></div><div><span class="m">Gastos</span><b>${f(x.cg)}</b></div><div><span class="m">Horas</span><b>${x.ht} h</b></div></div>
  ${e ? `<p class="m" style="margin:6px 0 0">Presupuestado → real: horas ${e.h} → <b style="color:${x.ht > e.h * 1.1 ? '#fb7185' : '#34d399'}">${x.ht}</b> · materiales (venta) ${f(e.mat)} → ${f(x.cv)} · otros gastos ${f(e.otros)} → ${f(x.cg)}</p>` : ''}</details>`;
   }).join('') || '<p class="m">Aún no hay obras terminadas en este periodo.</p>'
 }</div>`;
}
