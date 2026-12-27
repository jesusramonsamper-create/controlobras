/* ---------- facturas de anticipo y lo pendiente de cobro por factura ----------
 o.ants = [{num,f,v,pago,pct,snap,rect?}]: facturas de anticipo (serie F normal).
 La factura final (o.fac) descuenta las que siguen vivas (sin rectificar). */
const antsA = o => (o.ants || []).filter(a => !a.rect);
const tieneFac = o => !!(o.fac || antsA(o).length);
/* facturas vivas de una obra con lo que queda por cobrar de cada una (los cobros se aplican por orden) */
function docsO(o) {
  const L = antsA(o).map(a => ({ num: a.num, f: a.f, v: a.v || a.f, t: a.snap.t, ant: a, o }));
  if (o.fac && o.fac.snap)
    L.push({ num: o.fac.num, f: o.fac.f, v: o.fac.v || '', t: o.fac.snap.t, fac: o.fac, o });
  let c = cobrado(o);
  L.forEach(d => {
    const p = Math.max(0, Math.min(c, d.t));
    d.pen = r2(d.t - p);
    c = r2(c - p);
  });
  return L;
}
const facturado = o => r2(docsO(o).reduce((a, d) => a + d.t, 0));
/* anticipo pedido al aceptar el presupuesto (o.antP %) */
const antImp = o => r2((otot(o).t * (+o.antP || 0)) / 100);
const antPend = o => +o.antP > 0 && !o.fac && o.estado !== 'Terminada' && cobrado(o) < antImp(o) - 0.005;
const antPorCobrar = () => S.obras.filter(antPend);
function antSnap(o, pct) {
  const lv = ototLive(o),
    e = S.emp,
    b = r2((lv.b * pct) / 100),
    ivaP = +o.iva || 0,
    irpfP = +(o.irpf || 0),
    iva = r2((b * ivaP) / 100),
    irpf = r2((b * irpfP) / 100);
  const p = S.pres.find(x => x.id == o.presId),
    con = `Anticipo del ${pct} % a cuenta de ${o.desc ? '«' + o.desc + '»' : 'los trabajos'}${p && p.num ? ' según presupuesto P' + p.num : ''}`;
  return {
    ls: [{ con, cant: 1, pu: b, u: '' }],
    gr: false,
    ivaP,
    irpfP,
    b,
    iva,
    irpf,
    t: r2(b + iva - irpf),
    ant: pct,
    c: { nombre: o.nombre || '', nif: o.nif || '', dir: o.dir || '', desc: o.desc || '' },
    e: { nombre: e.nombre || '', nif: e.nif || '', dir: e.dir || '', tel: e.tel || '', iban: e.iban || '' }
  };
}
function emitirAnt(o, d) {
  const pct = +d.pct;
  if (o.fac) {
    toast('La obra ya tiene la factura final ' + o.fac.num + '. Ya no se pueden hacer anticipos.', 1);
    return false;
  }
  if (!(pct > 0 && pct < 100)) {
    toast('El porcentaje tiene que estar entre 1 y 99', 1);
    return false;
  }
  const lv = ototLive(o);
  if (!(lv.b > 0)) {
    toast('La obra no tiene importe', 1);
    return false;
  }
  const ya = r2(antsA(o).reduce((a, x) => a + x.snap.b, 0)),
    sn = antSnap(o, pct);
  if (ya + sn.b > lv.b - 0.005) {
    toast(
      'Con este anticipo se facturaría más que el total de la obra (ya hay ' + f(ya) + ' + IVA en anticipos)',
      1
    );
    return false;
  }
  if (!facFechaOk('F', d.f)) return false;
  const num = facNext('F', facY(d.f));
  o.ants = o.ants || [];
  o.ants.push({ num, f: d.f, v: d.v || d.f, pago: d.pago || '', pct, snap: sn });
  frAdd('F', num, d.f, o, sn, { ant: 1 });
  return num;
}
function fAnt(oid) {
  const o = obra(oid);
  if (o.fac) return toast('La obra ya tiene la factura final', 1);
  const lv = ototLive(o);
  if (!(lv.b > 0)) return toast('La obra no tiene importe que facturar', 1);
  const p0 = +o.antP || cond().ant || 60;
  form(
    'Factura de anticipo (nº correlativo de la serie F; luego la puedes modificar)',
    [
      { k: 'pct', l: `Porcentaje del total (${f(lv.t)} con IVA)`, t: 'number', v: p0, r: 1 },
      { k: 'f', l: 'Fecha de factura', t: 'date', v: hoy() },
      { k: 'v', l: 'Vencimiento', t: 'date', v: hoy() },
      { k: 'pago', l: 'Forma de pago', o: ['Transferencia', 'Efectivo', 'Tarjeta', 'Bizum'] }
    ],
    d => {
      const n = emitirAnt(o, d);
      if (!n) return false;
      toast('Factura de anticipo ' + n + ' hecha' + (drvOn() ? ' · se guarda en Drive' : ''));
      facDrvLuego();
      const i = o.ants.length - 1;
      setTimeout(() => pdfAnt(oid, i), 0);
    }
  );
}
function antMeta(a) {
  return [
    ['Fecha', a.f],
    ['Vencimiento', a.v],
    ['Forma de pago', a.pago],
    ['Concepto', 'Anticipo a cuenta']
  ].filter(m => m[1]);
}
function pdfAnt(oid, i) {
  const o = obra(oid),
    a = o.ants[i],
    d = docsO(o).find(x => x.ant === a),
    sn = a.snap;
  const t = facT(sn, {
    tit: 'FACTURA DE ANTICIPO',
    num: 'Nº ' + a.num,
    f: a.f,
    meta: a.rect
      ? [
          ['Fecha', a.f],
          ['Estado', 'Rectificada por ' + a.rect.num]
        ]
      : antMeta(a),
    cob: d ? r2(d.t - d.pen) : 0,
    pie:
      (sn.e.iban ? 'Datos para el pago · IBAN: ' + sn.e.iban + '. ' : '') +
      'El importe de este anticipo se descontará en la factura final.'
  });
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Factura de anticipo ' + a.num + ' · ' + sn.e.nombre,
    msg: `Hola ${o.nombre}, te envío la factura del anticipo (${a.pct} %) por importe de ${f(sn.t)}${sn.e.iban ? '. Puedes pagarla por transferencia al IBAN ' + sn.e.iban : ''}. Un saludo, ${sn.e.nombre}`
  });
}
function fRectAnt(oid, i) {
  const o = obra(oid),
    a = o.ants[i];
  if (!a || a.rect) return;
  if (o.fac)
    return toast(
      'Primero hay que rectificar la factura final ' + o.fac.num + ', porque descuenta este anticipo.',
      1
    );
  form(
    'Rectificar la factura de anticipo ' + a.num,
    [
      { k: 'mot', l: 'Motivo. Se emitirá una rectificativa que anula ' + a.num + ' por completo.', r: 1 },
      { k: 'f', l: 'Fecha de la rectificativa', t: 'date', v: hoy() }
    ],
    d => {
      if (!facFechaOk('R', d.f, a.f)) return false;
      const s = a.snap,
        num = facNext('R', facY(d.f)),
        rs = { ...s, ls: s.ls.map(l => ({ ...l, pu: -l.pu })), b: -s.b, iva: -s.iva, irpf: -s.irpf, t: -s.t };
      a.rect = { num, f: d.f, mot: String(d.mot).trim(), ref: a.num, refF: a.f, snap: rs };
      frAdd('R', num, d.f, o, rs, { ref: a.num, mot: a.rect.mot });
      toast('Rectificativa ' + num + ' emitida');
      facDrvLuego();
      setTimeout(() => pdfRectAnt(oid, i), 0);
    }
  );
}
function pdfRectAnt(oid, i) {
  const o = obra(oid),
    r = o.ants[i].rect,
    t = facT(r.snap, {
      tit: 'FACTURA RECTIFICATIVA',
      num: 'Nº ' + r.num,
      f: r.f,
      meta: [
        ['Fecha', r.f],
        ['Rectifica a', r.ref],
        ['Fecha factura original', r.refF]
      ],
      pie: `Factura rectificativa por anulación total de la factura de anticipo ${r.ref} de ${r.refF} (art. 15 del Reglamento de facturación, RD 1619/2012). Motivo: ${r.mot}`
    });
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Factura rectificativa ' + r.num + ' · ' + t.e.nombre,
    msg: `Hola ${o.nombre}, te envío la factura rectificativa ${r.num}, que anula la factura ${r.ref}. Un saludo, ${t.e.nombre}`
  });
}
/* bloque de anticipos dentro de la obra */
/* mensaje al cliente: ha llegado el anticipo, queda aceptado y se reserva la fecha */
function antConfMsg(o, fi) {
  const p = S.pres.find(x => x.id == o.presId),
    num = o.num || (p && p.num);
  return `Hola ${o.nombre}, te confirmo que he recibido el anticipo de ${f(antImp(o))} del presupuesto${num ? ' P' + num : ''}${o.desc ? ' (' + o.desc + ')' : ''}. El presupuesto queda aceptado ${fi ? `y te reservo el ${new Date(fi + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })} para empezar los trabajos` : 'y te reservo fecha para empezar; te la confirmo en cuanto la tenga cerrada'}. Encargo ya el material.

Si durante la obra necesitas algún cambio o trabajo de más, te lo presupuesto aparte antes de hacerlo.

Muchas gracias por tu confianza. Un saludo, ${S.emp.nombre}`;
}
function fAntConf(oid) {
  const o = obra(oid);
  form(
    'Confirmar el anticipo al cliente',
    [
      {
        k: 'fi',
        l: 'Fecha de inicio que le reservas (opcional, se apunta en la agenda)',
        t: 'date',
        v: (o.antConf && o.antConf.fi) || ''
      },
      {
        k: 'via',
        l: 'Enviar por',
        o: [
          ['wa', 'WhatsApp'],
          ['ml', 'Correo']
        ],
        v: o.tel ? 'wa' : 'ml'
      }
    ],
    d => {
      if (d.via === 'wa' && !o.tel) {
        toast('Esta obra no tiene teléfono. Añádelo en «Editar» o envíalo por correo.', 1);
        return false;
      }
      const fi = d.fi || '',
        m = antConfMsg(o, fi);
      if (fi && !(o.antConf && o.antConf.fi === fi)) {
        S.age = S.age || [];
        S.age.push({
          id: uid(),
          ok: false,
          tit: 'Empezar obra · ' + o.nombre + (o.desc ? ' (' + o.desc + ')' : ''),
          tipo: 'Trabajo',
          f: fi,
          hora: '',
          rep: '',
          dir: o.dir || '',
          obra: o.id,
          nota: o.tel ? 'Tel ' + o.tel : ''
        });
      }
      o.antConf = { f: lhoy(), fi };
      if (d.via === 'wa') waOpen(o.tel, m);
      else
        location.href =
          'mailto:' +
          encodeURIComponent(o.mail || '') +
          '?subject=' +
          encodeURIComponent('Anticipo recibido · ' + (o.desc || 'presupuesto')) +
          '&body=' +
          encodeURIComponent(m);
      toast(fi ? 'Enviado. Inicio apuntado en la agenda el ' + fD(fi) : 'Confirmación enviada');
    }
  );
}
function rAnts(o) {
  const A = o.ants || [],
    ap = +o.antP > 0,
    pend = antPend(o);
  if (!A.length && !ap && (o.fac || !(o.pres > 0))) return '';
  const D = docsO(o);
  return `<details class="chk"${ABR.has('a' + o.id) ? ' open' : ''} ontoggle="togDet('a${o.id}',this.open)"><summary>💶 Anticipos${A.length ? ' · ' + A.length : ''}${pend ? ' · <span style="color:#fbbf24">pendiente</span>' : ''}</summary>
 ${ap ? `<p class="m">Anticipo acordado: ${o.antP} % = <b>${f(antImp(o))}</b> (IVA incluido). ${pend ? `Cobrado hasta ahora: ${f(cobrado(o))}. La obra queda ⏳ esperando anticipo hasta que lo cobres.` : '✅ Cobrado.'}</p>${pend ? '' : `<button class="btn ok" style="width:100%;margin:4px 0 8px" onclick="fAntConf(${o.id})">📩 ${o.antConf ? 'Volver a enviar la confirmación' : 'Confirmar al cliente que ha llegado'}</button>${o.antConf ? `<p class="m" style="margin-top:0">Confirmación enviada el ${esc(fD(o.antConf.f))}${o.antConf.fi ? ' · inicio reservado el ' + esc(fD(o.antConf.fi)) : ''}</p>` : ''}`}` : ''}
 ${A.map((a, i) => {
   const d = D.find(x => x.ant === a);
   return `<div class="ln" style="align-items:center"><span>🅰️ Factura de anticipo ${esc(a.num)}<br><span class="m">${esc(fD(a.f))} · ${a.pct} %</span>${a.rect ? `<br><span class="m">Anulada por ${esc(a.rect.num)} (${esc(a.rect.f)}) · ${esc(a.rect.mot)}</span>` : `<br><span class="m">${d && d.pen > 0.005 ? 'Pendiente de cobro: ' + f(d.pen) : '✅ Cobrada'}</span>`}${a.rect ? '' : facVerHtml(o, i)}${a.rect ? '' : '<br>' + facDrvTxt(a)}</span><span><b class="pr">${f(a.snap.t)}</b><button class="btn" onclick="pdfAnt(${o.id},${i})" aria-label="PDF">📄</button>${a.rect ? '' : `<button class="btn" onclick="fFacEdit(${o.id},${i})" aria-label="Modificar">✏️</button>`}${!a.rect && !o.fac && facEsUlt(a.num) ? `<button class="btn ko" onclick="facBorrar(${o.id},${i})" aria-label="Borrar">🗑️</button>` : ''}${a.rect ? `<button class="btn" onclick="pdfRectAnt(${o.id},${i})">📄 Rectif.</button>` : o.fac ? '' : `<button class="btn" onclick="fRectAnt(${o.id},${i})">↩️</button>`}</span></div>`;
 }).join('')}
 ${o.fac ? (antsA(o).length ? '<p class="m">✅ Descontado' + (antsA(o).length > 1 ? 's' : '') + ' en la factura final ' + esc(o.fac.num) + '.</p>' : '') : `<div class="acts"><div class="row"><span><button class="btn ok" onclick="fAnt(${o.id})">🧾 Factura de anticipo</button>${pend && o.tel ? `<button class="btn" onclick="antWa(${o.id})">💬 Pedir anticipo</button>` : ''}</span></div></div>`}</details>`;
}
function antMsg(o) {
  const e = S.emp,
    a = antsA(o).slice(-1)[0],
    falta = r2(antImp(o) - cobrado(o));
  return `Hola ${o.nombre}, para empezar ${o.desc ? 'con «' + o.desc + '»' : 'los trabajos'} queda pendiente el anticipo del ${o.antP} %: ${f(falta)}${a ? ' (factura ' + a.num + ')' : ''}.${e.iban ? ' Puedes pagarlo por transferencia al IBAN ' + e.iban + '.' : ''} Muchas gracias. Un saludo, ${e.nombre}`;
}
function antWa(id) {
  const o = obra(id);
  if (!o.tel) return toast('Esta obra no tiene teléfono. Añádelo en «Editar».', 1);
  waOpen(o.tel, antMsg(o));
  o.antRec = lhoy();
  save();
  render();
}
function rAntp() {
  const L = antPorCobrar();
  return `<h3>💶 Anticipos por cobrar</h3><p class="m">Obras aceptadas en las que aún no has cobrado el anticipo acordado. Total: <b>${f(sumE(L, o => antImp(o) - cobrado(o)))}</b>.</p>
 ${
   L.map(o => {
     const A = antsA(o),
       a = A[A.length - 1];
     return `<div class="card"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(o.nombre)}</b>${o.desc ? `<br><span class="m">🔨 ${esc(o.desc)}</span>` : ''}<br><span class="m">Aceptado el ${esc(fD(o.fecha))} · anticipo ${o.antP} %${a ? ' · factura ' + esc(a.num) : ' · sin factura de anticipo'}${o.antRec ? ' · pedido el ' + esc(fD(o.antRec)) : ''}${cobrado(o) > 0 ? ' · cobrado ' + f(cobrado(o)) : ''}</span></div><b style="color:#fbbf24">${f(antImp(o) - cobrado(o))}</b></div>
 <div class="row" style="margin-top:8px"><span>${a ? `<button class="btn" onclick="pdfAnt(${o.id},${o.ants.indexOf(a)})">📄 Factura</button>` : `<button class="btn ok" onclick="fAnt(${o.id})">🧾 Factura de anticipo</button>`}${o.tel ? `<button class="btn" onclick="antWa(${o.id})">💬 Pedir</button>` : ''}<button class="btn p" onclick="fCob(${o.id})">+ Cobro</button><button class="btn" onclick="verObra(${o.id})">Ver obra</button></span></div></div>`;
   }).join('') || '<p class="m">No hay anticipos pendientes. 👍</p>'
 }`;
}
/* ---------- que se vea claro qué factura es cada una (anticipo / final) y cómo van juntas ---------- */
const antNums = o =>
  antsA(o)
    .map(a => a.num)
    .join(', ');
/* «Factura de anticipo F2026-0003» / «Factura final F2026-0004 (descuenta el anticipo F2026-0003)» / «Factura F2026-0004» */
function facLbl(o, d, corto) {
  if (d.ant) return 'Factura de anticipo ' + d.num + (corto ? '' : ' (' + d.ant.pct + ' %)');
  const A = antsA(o);
  return A.length
    ? 'Factura final ' +
        d.num +
        (corto ? '' : ' (descuenta ' + (A.length == 1 ? 'el anticipo ' : 'los anticipos ') + antNums(o) + ')')
    : 'Factura ' + d.num;
}
/* en la obra: las facturas en orden, con lo que suma cada una y lo que falta por cobrar */
function rFacCad(o) {
  const A = antsA(o);
  if (!A.length) return '';
  const D = docsO(o),
    tot = o.fac ? facturado(o) : otot(o).t,
    cob = cobrado(o),
    paso = (n, tit, sub, imp, est) =>
      `<div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0"><b style="flex:none;width:26px;height:26px;border-radius:50%;background:var(--bt);display:flex;align-items:center;justify-content:center;font-size:13px">${n}</b><div style="flex:1;min-width:0"><b>${tit}</b><br><span class="m">${sub}</span>${est ? `<br><span style="font-size:14px">${est}</span>` : ''}</div><b class="pr" style="flex:none">${imp}</b></div>`,
    flecha = '<div class="m" style="padding-left:6px;line-height:1">↓</div>',
    est = d =>
      d.pen > 0.005
        ? `<span style="color:#fbbf24">⏳ Falta cobrar ${f(d.pen)}</span>`
        : '<span style="color:#34d399">✅ Cobrada</span>';
  const pasos = A.map((a, i) => {
    const d = D.find(x => x.ant === a);
    return paso(
      i + 1,
      '🅰️ Factura de anticipo ' + esc(a.num),
      `${a.pct} % por adelantado · ${esc(fD(a.f))}`,
      f(a.snap.t),
      d ? est(d) : ''
    );
  });
  const df = D.find(x => x.fac);
  pasos.push(
    o.fac
      ? paso(
          A.length + 1,
          '🧾 Factura final ' + esc(o.fac.num),
          `Todo el trabajo menos ${A.length == 1 ? 'el anticipo' : 'los anticipos'} ${esc(antNums(o))} · ${esc(fD(o.fac.f))}`,
          f(o.fac.snap.t),
          df ? est(df) : ''
        )
      : paso(
          A.length + 1,
          '🧾 Factura final',
          `Aún no emitida. Al terminar, llevará todo el trabajo y descontará ${A.length == 1 ? 'el anticipo' : 'los anticipos'} ${esc(antNums(o))}: el cliente solo paga lo que falta.`,
          o.pres > 0 || otot(o).t > 0 ? '≈ ' + f(r2(otot(o).t - A.reduce((s, a) => s + a.snap.t, 0))) : '',
          ''
        )
  );
  return `<div class="card" style="margin:8px 0;padding:10px 12px"><b>📑 Facturas de esta obra</b><p class="m" style="margin:2px 0 4px">Son facturas distintas, cada una con su número, pero van juntas: la final descuenta el anticipo.</p>${pasos.join(flecha)}
 <div class="ln" style="border-top:1px solid var(--b);margin-top:4px"><span>Total de la obra${o.fac ? '' : ' (aprox.)'}</span><b>${f(tot)}</b></div><div class="ln"><span>Cobrado</span><span>${f(cob)}</span></div>${tot - cob > 0.005 ? `<div class="ln"><span>Falta por cobrar</span><b style="color:#fbbf24">${f(r2(tot - cob))}</b></div>` : ''}</div>`;
}
