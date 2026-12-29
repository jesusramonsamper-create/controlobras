/* ---------- panel de Inicio y seguimiento de cobros y presupuestos ---------- */
const pendO = o => r2(otot(o).t - cobrado(o));
const diasDesde = d =>
  Math.round((new Date(lhoy() + 'T12:00') - new Date(String(d).slice(0, 10) + 'T12:00')) / 864e5);
const fD = d => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const sumE = (L, fn) => r2(L.reduce((a, x) => a + fn(x), 0));
const pl = (n, a, b) => n + ' ' + (n == 1 ? a : b);
/* una entrada por factura viva con importe pendiente (anticipos y factura final) */
function facPend() {
  const td = lhoy();
  return S.obras
    .flatMap(docsO)
    .filter(d => d.pen > 0.005)
    .map(d => ({ o: d.o, d, pen: d.pen, ven: !!(d.v && d.v < td) }))
    .sort(
      (a, b) =>
        b.ven - a.ven ||
        String(a.d.v || '9999').localeCompare(String(b.d.v || '9999')) ||
        String(a.d.f).localeCompare(String(b.d.f))
    );
}
const docDe = (o, num) => docsO(o).find(d => d.num === num) || docsO(o).slice(-1)[0];
const sinFac = () => S.obras.filter(o => o.estado === 'Terminada' && !o.fac && ototLive(o).t > 0.005);
const pTot = p => {
  const b = pbase(p);
  return r2(b + (b * p.iva) / 100);
};
function rPanel() {
  const F = facPend(),
    V = F.filter(x => x.ven),
    SF = sinFac(),
    SR = segL('sin'),
    CP = segL('pronto'),
    CD = segL('cad'),
    AP = antPorCobrar(),
    B = bajos();
  const it = (ic, l, v, sub, a, col) =>
    `<button class="pk" onclick="${a}"><span class="m">${ic} ${l}</span><b${col ? ` style="color:${col}"` : ''}>${v}</b><span class="m">${sub}</span></button>`;
  const L = [
    F.length &&
      it(
        '💶',
        'Pendiente de cobro',
        f(sumE(F, x => x.pen)),
        pl(F.length, 'factura', 'facturas'),
        "cobF='todas';go('cobros')",
        '#fbbf24'
      ),
    V.length &&
      it(
        '🔴',
        'Facturas vencidas',
        f(sumE(V, x => x.pen)),
        pl(V.length, 'factura', 'facturas'),
        "cobF='ven';go('cobros')",
        '#fb7185'
      ),
    SF.length &&
      it(
        '🧾',
        'Terminadas sin facturar',
        f(sumE(SF, o => ototLive(o).t)),
        pl(SF.length, 'obra', 'obras'),
        "go('sinfac')"
      ),
    AP.length &&
      it(
        '💶',
        'Anticipos por cobrar',
        f(sumE(AP, o => antImp(o) - cobrado(o))),
        pl(AP.length, 'obra', 'obras'),
        "go('antp')",
        '#fbbf24'
      ),
    SR.length &&
      it(
        '📄',
        'Sin respuesta',
        SR.length,
        pl(SR.length, 'presupuesto', 'presupuestos'),
        "segF='sin';go('segp')"
      ),
    CP.length &&
      it(
        '⏰',
        'Caducan pronto',
        CP.length,
        pl(CP.length, 'presupuesto', 'presupuestos'),
        "segF='pronto';go('segp')",
        '#fbbf24'
      ),
    CD.length && it('⌛', 'Caducados', CD.length, 'renovar o rechazar', "segF='cad';go('segp')", '#fb7185'),
    B.length &&
      it('📦', 'Stock bajo', B.length, pl(B.length, 'material', 'materiales'), "sb=true;go('stock')")
  ].filter(Boolean);
  return L.length ? `<div class="pnl">${L.join('')}</div>` : '';
}
/* teléfono para WhatsApp: 9 cifras = España */
const waNum = t => {
  let d = String(t || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9) d = '34' + d;
  return d;
};
const waOpen = (t, msg) =>
  window.open('https://wa.me/' + waNum(t) + '?text=' + encodeURIComponent(msg), '_blank');
let cobF = 'todas';
function recMsg(o, d) {
  d = d || docDe(o);
  const x = d.ant || d.fac,
    e = (x.snap && x.snap.e) || S.emp,
    pen = d.pen,
    ven = d.v && d.v < lhoy();
  const n = (x.rec || []).length,
    doc = d.ant
      ? 'factura de anticipo ' + d.num
      : antsA(o).length
        ? 'factura final ' + d.num + ' (ya descontado el anticipo)'
        : 'factura ' + d.num,
    bz = S.emp.bizum || e.bizum,
    pago = [e.iban ? 'por transferencia al IBAN ' + e.iban : '', bz ? 'por Bizum al ' + bz : '']
      .filter(Boolean)
      .join(' o ');
  /* 1.º amable · 2.º recordatorio · 3.º y siguientes, más serio */
  if (n === 0)
    return `Hola ${o.nombre}, te escribo por la ${doc} del ${fD(d.f)}, de la que quedan ${f(pen)} pendientes${ven ? ` (venció el ${fD(d.v)})` : ''}. ${pago ? 'Puedes pagarla ' + pago + '. ' : ''}Si ya la has pagado, no hagas caso a este mensaje. Muchas gracias. Un saludo, ${e.nombre}`;
  if (n === 1)
    return `Hola ${o.nombre}, te vuelvo a escribir por la ${doc} del ${fD(d.f)}: siguen pendientes ${f(pen)}${ven ? ` desde el ${fD(d.v)}` : ''}. ${pago ? 'Puedes pagarla ' + pago + '. ' : ''}Si hay algún problema con la factura, dímelo y lo vemos. Gracias. Un saludo, ${e.nombre}`;
  return `Hola ${o.nombre}. Ya te he escrito ${n} veces por la ${doc} del ${fD(d.f)}, que sigue sin pagar (${f(pen)}${ven ? `, vencida desde el ${fD(d.v)}` : ''}). Te pido por favor que la pagues esta semana${pago ? ', ' + pago : ''}, o que me llames para buscar una solución. Gracias. ${e.nombre}`;
}
const marcaRec = d => {
  const x = d.ant || d.fac;
  x.rec = x.rec || [];
  x.rec.push(lhoy());
  save();
  render();
};
function recWa(id, num) {
  const o = obra(id),
    d = docDe(o, num);
  if (!o.tel) return toast('Esta obra no tiene teléfono. Añádelo en «Editar».', 1);
  waOpen(o.tel, recMsg(o, d));
  marcaRec(d);
}
function recMail(id, num) {
  const o = obra(id),
    d = docDe(o, num);
  location.href =
    'mailto:' +
    encodeURIComponent(o.mail) +
    '?subject=' +
    encodeURIComponent('Factura ' + d.num + ' pendiente de pago') +
    '&body=' +
    encodeURIComponent(recMsg(o, d));
  marcaRec(d);
}
const verDoc = (id, num) => {
  const o = obra(id),
    d = docDe(o, num);
  d.ant ? pdfAnt(id, o.ants.indexOf(d.ant)) : pdfFac(id);
};
function rCobros() {
  const A = facPend(),
    L = cobF === 'ven' ? A.filter(x => x.ven) : cobF === 'rec' ? A.filter(tocaRec) : A,
    nv = A.filter(x => x.ven).length,
    nr = A.filter(tocaRec).length,
    ag = cobAge(A);
  return `<h3>💶 Pendiente de cobro</h3><p class="m">Total pendiente: <b>${f(sumE(A, x => x.pen))}</b>${
    nv
      ? ` · vencido: <b style="color:#fb7185">${f(
          sumE(
            A.filter(x => x.ven),
            x => x.pen
          )
        )}</b>`
      : ''
  }</p>
 <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 12px"><button class="btn${cobF !== 'ven' ? ' p' : ''}" onclick="cobF='todas';render()">Todas · ${A.length}</button><button class="btn${cobF === 'ven' ? ' p' : ''}" onclick="cobF='ven';render()">Vencidas · ${nv}</button><button class="btn${cobF === 'rec' ? ' p' : ''}" onclick="cobF='rec';render()">🔔 Toca recordar · ${nr}</button></div>
 ${nv ? `<div class="pnl" style="margin:0 0 12px"><div class="pk"><span class="m">Vencido hasta 30 días</span><b>${f(ag[0])}</b></div><div class="pk"><span class="m">De 31 a 60 días</span><b style="color:#fbbf24">${f(ag[1])}</b></div><div class="pk"><span class="m">Más de 60 días</span><b style="color:#fb7185">${f(ag[2])}</b></div></div>` : ''}
 ${cobF === 'rec' ? '<p class="m">Facturas vencidas (o sin vencimiento y con más de un mes) a las que no has recordado el pago en la última semana. El mensaje cambia: el primero es amable, el segundo insiste y del tercero en adelante es más serio. Con «💬 Recordar» se abre WhatsApp con el mensaje escrito; al enviarlo deja de salir aquí durante 7 días.</p>' : ''}
 ${
   L.map(({ o, d, pen, ven }) => {
     const x = d.ant || d.fac,
       dv = d.v ? diasDesde(d.v) : null,
       st = !d.v
         ? `Sin vencimiento · emitida hace ${pl(diasDesde(d.f), 'día', 'días')}`
         : ven
           ? `Vencida hace ${pl(dv, 'día', 'días')}`
           : dv === 0
             ? 'Vence hoy'
             : `Vence en ${pl(-dv, 'día', 'días')}`,
       rc = x.rec || [],
       nq = JSON.stringify(d.num).replace(/"/g, "'");
     return `<div class="card"${ven ? ' style="border-left:4px solid #fb7185"' : ''}><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(o.nombre)}</b>${o.desc ? `<br><span class="m">🔨 ${esc(o.desc)}</span>` : ''}<br><span class="m">${esc(facLbl(o, d))} · ${esc(fD(d.f))}${d.v ? ' · vence ' + esc(fD(d.v)) : ''}</span></div>
  <div style="text-align:right"><b style="color:${ven ? '#fb7185' : '#fbbf24'};font-size:17px">${f(pen)}</b><br><span class="m">de ${f(d.t)}</span></div></div>
  <p class="m" style="margin:6px 0">${tocaRec({ ven, d }) ? '<b style="color:#fbbf24">🔔 Toca recordar</b> · ' : ''}${ven ? '🔴' : '⏳'} ${st}${rc.length ? ` · 📨 recordado ${pl(rc.length, 'vez', 'veces')}, la última el ${esc(fD(rc[rc.length - 1]))}` : ''}</p>
  <div class="row"><span><button class="btn ok" onclick="recWa(${o.id},${esc(nq)})">💬 ${rc.length ? 'Recordar otra vez' : 'Recordar'}</button>${o.mail ? `<button class="btn" onclick="recMail(${o.id},${esc(nq)})">✉️ Email</button>` : ''}${o.tel ? `<a class="btn" href="tel:${esc(String(o.tel).replace(/[^\d+]/g, ''))}" style="text-decoration:none">📞 Llamar</a>` : ''}<button class="btn" onclick="verDoc(${o.id},${esc(nq)})">📄 Factura</button><button class="btn p" onclick="fCob(${o.id})">+ Cobro</button></span></div></div>`;
   }).join('') ||
   `<p class="m">${cobF === 'rec' ? 'No hay que recordar nada ahora. 👍' : cobF === 'ven' ? 'No hay facturas vencidas. 👍' : 'No hay nada pendiente de cobro. 👍'}</p>`
 }`;
}
const tabObra = o =>
  o.aver
    ? o.estado === 'Terminada'
      ? 'averterm'
      : 'aver'
    : o.rep
      ? o.rt === 'adm'
        ? o.estado === 'Terminada'
          ? 'rspterm'
          : 'rsp'
        : o.estado === 'Terminada'
          ? 'rterm'
          : 'rproc'
      : o.estado === 'Terminada'
        ? 'term'
        : 'proc';
const verObra = id => {
  const o = obra(id);
  OBA.add(o.id);
  go(tabObra(o));
};
function rSinFac() {
  const L = sinFac();
  return `<h3>🧾 Terminadas sin facturar</h3><p class="m">Obras y reparaciones terminadas que aún no tienen factura. Total: <b>${f(sumE(L, o => ototLive(o).t))}</b> (IVA incluido).</p>
 ${
   L.map(
     o => `<div class="card"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(o.nombre)}</b>${o.desc ? `<br><span class="m">🔨 ${esc(o.desc)}</span>` : ''}<br><span class="m">Desde el ${esc(fD(o.fecha))}${o.cobros.length ? ' · cobrado ' + f(cobrado(o)) : ''}</span></div><b style="color:#10b981">${f(ototLive(o).t)}</b></div>
 <div class="row" style="margin-top:8px"><span><button class="btn" onclick="pdfBorr(${o.id})">👁️ Borrador</button><button class="btn ok" onclick="fFac(${o.id})">🧾 Facturar</button><button class="btn" onclick="verObra(${o.id})">Ver obra</button></span></div></div>`
   ).join('') || '<p class="m">Todo lo terminado está facturado. 👍</p>'
 }`;
}
/* Orden y recuadros ocultos de Inicio: S.emp.home = { o: [claves en orden], x: [claves ocultas] }.
   Los recuadros nuevos de versiones futuras (que no están en la lista guardada) salen al final. */
let HED = false;
const HCF = () => S.emp.home || { o: [], x: [] };
const homeOrd = () => {
  const o = (HCF().o || []).filter(k => HOME.includes(k));
  return [...o, ...HOME.filter(k => !o.includes(k))];
};
const homeOcu = k => (HCF().x || []).includes(k);
function homeSet(o, x) {
  S.emp.home = { o, x };
  save();
  render();
}
function homeMv(k, d) {
  const o = homeOrd(),
    i = o.indexOf(k),
    j = i + d;
  if (i < 0 || j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j], o[i]];
  homeSet(o, HCF().x || []);
}
const homeOc = k => {
  const x = HCF().x || [];
  homeSet(homeOrd(), homeOcu(k) ? x.filter(y => y !== k) : [...x, k]);
};
const homeReset = () => {
  if (confirm('¿Volver al orden de fábrica y mostrar todos los recuadros?')) homeSet([], []);
};
function rHomeTiles() {
  const o = homeOrd(),
    nx = o.filter(homeOcu).length;
  if (!HED)
    return `<div class="hg">${o
      .filter(k => !homeOcu(k))
      .map(tile)
      .join(
        ''
      )}</div><div style="text-align:center;margin:14px 0 4px"><button class="btn" onclick="HED=true;render()">✏️ Ordenar u ocultar${nx ? ` (${nx} oculto${nx > 1 ? 's' : ''})` : ''}</button></div>`;
  return `<div class="card" style="margin-top:10px"><div class="row"><b>✏️ Ordenar u ocultar</b><span><button class="btn" onclick="homeReset()">Restablecer</button> <button class="btn p" onclick="HED=false;render()">Listo</button></span></div>
 <p class="m" style="margin:6px 0">Sube o baja cada recuadro con las flechas. Con 👁️ lo ocultas o lo vuelves a mostrar: no se borra nada.</p>
 ${o
   .map((k, i) => {
     const oc = homeOcu(k);
     return `<div class="ln" style="align-items:center${oc ? ';opacity:.45' : ''}"><span style="font-size:15px">${IC[k]} ${esc(NM[k])}${oc ? ' <span class="m">· oculto</span>' : ''}</span><span style="white-space:nowrap"><button class="btn" aria-label="Subir ${esc(NM[k])}" onclick="homeMv('${k}',-1)"${i ? '' : ' disabled'}>⬆️</button><button class="btn" aria-label="Bajar ${esc(NM[k])}" onclick="homeMv('${k}',1)"${i < o.length - 1 ? '' : ' disabled'}>⬇️</button><button class="btn${oc ? ' p' : ''}" aria-label="${oc ? 'Mostrar' : 'Ocultar'} ${esc(NM[k])}" onclick="homeOc('${k}')">${oc ? '🙈' : '👁️'}</button></span></div>`;
   })
   .join('')}</div>`;
}
const rHome = () =>
  `${rSyncCard()}${rBk()}${rWel()}${typeof rDiaAviso === 'function' ? rDiaAviso() : ''}${typeof rAvisos === 'function' ? rAvisos() : ''}<div class="row"><h3>Inicio</h3><span><button class="btn" onclick="resumenDia(1)">☀️ Resumen</button> <button class="btn ok" onclick="avRapida()">⚡ Avería</button> <button class="btn p" onclick="fDia()">📒 Apuntar hoy</button></span></div>${rPanel()}${rHomeTiles()}`;
const dd = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
function fSubir() {
  if (!S.stock.length) return toast('No hay materiales en el almacén', 1);
  const o = document.createElement('div'),
    U = S.undoPv;
  o.className = 'ov';
  o.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">💲 Subir precios de venta</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m">El precio de venta pasa a ser el precio de compra más el % que pongas. Ejemplo: compra 10 € con 30% → venta 13 €.</p>
 <label>Margen sobre el precio de compra (%)</label><input id="sp" type="number" inputmode="decimal" step="any" min="0" value="30">
 <label>Aplicar a</label><select id="sm"><option value="all">Todos los materiales</option><option value="low">Solo a los que ahora venden por debajo de ese margen</option></select>
 <div id="sv" style="margin-top:10px"></div>
 <p class="m">Los presupuestos pendientes con materiales del almacén se recalculan con el precio nuevo. Las obras ya aceptadas y los artículos libres no cambian.</p>
 <div class="acts"><button type="button" class="btn ok" id="sa" data-a="ok">Aplicar</button>${U ? `<button type="button" class="btn" data-a="un">↩️ Deshacer la última subida (${esc(U.f)}, ${U.pct}%)</button>` : ''}</div></div>`;
  const calc = () => {
    const p = +o.querySelector('#sp').value,
      m = o.querySelector('#sm').value;
    if (!(p >= 0) || o.querySelector('#sp').value === '') return [];
    return S.stock
      .filter(s => s.precioCompra > 0)
      .map(s => ({ s, nv: r2(s.precioCompra * (1 + p / 100)) }))
      .filter(x => Math.abs(x.nv - x.s.precioVenta) > 0.004 && (m === 'all' || x.nv > x.s.precioVenta));
  };
  const show = () => {
    const L = calc(),
      sin = S.stock.filter(s => !(s.precioCompra > 0)).length;
    o.querySelector('#sv').innerHTML =
      `<b>${L.length} material${L.length == 1 ? '' : 'es'} ${L.length == 1 ? 'cambiaría' : 'cambiarían'}</b>${sin ? `<span class="m"> · ${sin} sin precio de compra (no se tocan)</span>` : ''}` +
      L.slice(0, 6)
        .map(
          x =>
            `<div class="ln"><span>${esc(x.s.nombre)}<br><span class="m">compra ${f(x.s.precioCompra)}</span></span><span>${f(x.s.precioVenta)} → <b>${f(x.nv)}</b></span></div>`
        )
        .join('') +
      (L.length > 6 ? `<p class="m">… y ${L.length - 6} más</p>` : '');
    o.querySelector('#sa').disabled = !L.length;
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') o.remove();
    else if (a === 'ok') {
      const L = calc();
      if (!L.length) return;
      if (!confirm('Se cambiará el precio de venta de ' + L.length + ' materiales. ¿Continuar?')) return;
      S.undoPv = {
        f: hoy(),
        pct: +o.querySelector('#sp').value,
        items: L.map(x => ({ id: x.s.id, pv: x.s.precioVenta }))
      };
      L.forEach(x => (x.s.precioVenta = x.nv));
      save();
      o.remove();
      render();
      toast(L.length + ' precios actualizados');
    } else if (a === 'un') {
      if (
        !confirm(
          'Se devolverán los precios de venta de la última subida. Si has editado a mano alguno de esos materiales después, también se restaura. ¿Continuar?'
        )
      )
        return;
      S.undoPv.items.forEach(i => {
        const t = stk(i.id);
        if (t) t.precioVenta = i.pv;
      });
      delete S.undoPv;
      save();
      o.remove();
      render();
      toast('Precios restaurados');
    }
  };
  o.oninput = show;
  o.onchange = show;
  document.body.appendChild(o);
  show();
}
function rEst() {
  const val = p => {
      const ob = S.obras.find(o => o.presId == p.id);
      return p.estado === 'Aceptado' && ob ? ob.pres : pbase(p);
    },
    sum = L => r2(L.reduce((a, p) => a + val(p), 0)),
    pc = (a, b) => (b ? Math.round((a / b) * 100) : null),
    pct = v => (v === null ? '—' : v + '%'),
    P = S.pres.filter(p => inP(p.fecha) && (tv === 'rep') === !!p.rep),
    A = P.filter(p => p.estado === 'Aceptado'),
    R = P.filter(p => p.estado === 'Rechazado'),
    W = P.filter(p => p.estado === 'Pendiente'),
    tasa = pc(A.length, A.length + R.length),
    fin = p =>
      p.estado === 'Aceptado'
        ? p.acc || (S.obras.find(o => o.presId == p.id) || {}).fecha
        : p.estado === 'Rechazado'
          ? p.rec
          : null,
    dias = P.map(p => {
      const x = fin(p);
      return x ? Math.max(0, dd(p.env || p.fecha, x)) : null;
    }).filter(x => x !== null),
    dm = dias.length ? Math.round((dias.reduce((a, b) => a + b, 0) / dias.length) * 10) / 10 : null,
    TR = [
      ['Hasta 300 €', 0, 300],
      ['300 – 1.000 €', 300, 1000],
      ['1.000 – 3.000 €', 1000, 3000],
      ['Más de 3.000 €', 3000, 1e12]
    ].map(([n, a, b]) => {
      const L = P.filter(p => {
          const v = val(p);
          return v >= a && v < b;
        }),
        x = L.filter(p => p.estado === 'Aceptado').length,
        y = L.filter(p => p.estado === 'Rechazado').length;
      return { n, t: L.length, x, y, p: pc(x, x + y) };
    }),
    MS = [...Array(6)].map((_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - 5 + i);
      const m = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'),
        L = S.pres.filter(p => (p.fecha || '').slice(0, 7) === m && (tv === 'rep') === !!p.rep),
        x = L.filter(p => p.estado === 'Aceptado').length,
        y = L.filter(p => p.estado === 'Rechazado').length;
      return {
        n: d.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' }),
        t: L.length,
        x,
        y,
        p: pc(x, x + y)
      };
    }),
    SEG = S.pres
      .filter(p => p.estado === 'Pendiente' && p.env && (tv === 'rep') === !!p.rep)
      .sort((a, b) => a.env.localeCompare(b.env)),
    sinEnv = S.pres.filter(p => p.estado === 'Pendiente' && !p.env && (tv === 'rep') === !!p.rep).length,
    hoyD = lhoy(),
    row = x =>
      `<div class="ln"><span>${x.n}<br><span class="m">${x.t} presup. · ${x.x} aceptados · ${x.y} rechazados</span></span><span><b>${pct(x.p)}</b></span></div><div class="bar"><i style="width:${x.p || 0}%"></i></div>`;
  return `<div class="row"><h3>Estadísticas de presupuestos</h3>${perSel()}</div>${tvBtn()}
 <div class="card"><div class="row"><div><b>Tasa de aceptación</b><br><span class="m">Aceptados entre los que ya tienen respuesta (aceptados + rechazados). Los pendientes no cuentan. Importes sin IVA.</span></div><b style="font-size:24px;color:${tasa === null ? 'var(--m)' : tasa >= 50 ? '#34d399' : '#fbbf24'}">${pct(tasa)}</b></div><div class="bar"><i style="width:${tasa || 0}%"></i></div>
 <div class="kpis">${pk('Presupuestos', P.length)}${pk('Sin respuesta', W.length)}${pk('Aceptados', A.length)}${pk('Rechazados', R.length)}${pk('Importe presupuestado', f(sum(P)))}${pk('Importe aceptado', f(sum(A)))}${pk('Importe medio', P.length ? f(sum(P) / P.length) : '—')}${pk('Respuesta media', dm === null ? '—' : dm + ' días')}</div>
 <p class="m">La respuesta media cuenta desde el día que lo marcaste como enviado (o desde su creación) hasta que lo aceptaste o rechazaste. En los presupuestos antiguos puede faltar la fecha.</p></div>
 <div class="card"><b>📞 Seguimiento de enviados sin respuesta</b>${
   SEG.map(p => {
     const d = dd(p.env, hoyD);
     return `<div class="ln"><span>${esc(p.cliente)}<br><span class="m">Enviado hace ${d} día${d === 1 ? '' : 's'} · ${f(pbase(p))}</span></span><span>${d >= 7 ? '<span class="tag" style="color:#fbbf24">Llamar</span>' : ''}${p.tel ? ` <a class="btn" href="tel:${esc(String(p.tel).replace(/[^\d+]/g, ''))}" style="text-decoration:none">📞</a>` : ''}</span></div>`;
   }).join('') || '<p class="m">No hay presupuestos enviados pendientes de respuesta.</p>'
 }${sinEnv ? `<p class="m">${sinEnv} presupuesto${sinEnv === 1 ? '' : 's'} pendiente${sinEnv === 1 ? '' : 's'} sin marcar como enviado${sinEnv === 1 ? '' : 's'}.</p>` : ''}</div>
 <h3>Aceptación según el importe</h3><div class="card">${TR.map(row).join('')}</div>
 <h3>Últimos 6 meses</h3><div class="card">${MS.map(row).join('')}<p class="m">Por fecha de creación del presupuesto, sin el filtro de periodo.</p></div>`;
}
