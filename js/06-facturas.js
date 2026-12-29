/* ---------- facturas: serie propia sin huecos, contenido congelado y rectificativas ---------- */
const FR = () => S.fr || (S.fr = []);
const facY = d => +String(d || hoy()).slice(0, 4);
function facAll() {
  const L = [...FR()];
  S.obras.forEach(o => {
    if (o.fac && !L.some(x => x.num === o.fac.num)) L.push({ num: o.fac.num, f: o.fac.f });
  });
  return L;
}
function facMax(pre, y) {
  const rx = new RegExp('^' + pre + y + '-(\\d+)$');
  return facAll().reduce((m, x) => {
    const r = rx.exec(x.num || '');
    return r ? Math.max(m, +r[1]) : m;
  }, 0);
}
function facUlt(pre) {
  return facAll()
    .filter(x => String(x.num).startsWith(pre))
    .reduce((a, x) => (x.f > a ? x.f : a), '');
}
function facNext(pre, y) {
  S.fcn = S.fcn || {};
  const k = pre + y,
    n = Math.max(S.fcn[k] || 0, facMax(pre, y)) + 1;
  S.fcn[k] = n;
  return pre + y + '-' + pad4(n);
}
function facFechaOk(pre, f, min) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return (toast('Pon la fecha de la factura', 1), false);
  if (f > hoy()) return (toast('La fecha no puede ser posterior a hoy', 1), false);
  const u = facUlt(pre);
  if (u && f < u)
    return (
      toast(
        `La fecha no puede ser anterior a la de la última ${pre === 'R' ? 'rectificativa' : 'factura'} emitida (${u})`,
        1
      ),
      false
    );
  if (min && f < min)
    return (
      toast('La rectificativa no puede tener fecha anterior a la factura que corrige (' + min + ')', 1),
      false
    );
  return true;
}
/* la factura final descuenta los anticipos facturados (sin rectificar) */
const antDed = o =>
  antsA(o).map(a => ({
    con: 'Anticipo según factura ' + a.num + ' de ' + fD(a.f),
    cant: 1,
    pu: -a.snap.b,
    u: ''
  }));
function facSnap(o) {
  const ls = [
      ...obraLinesLive(o).map(l => ({ con: l.con, cant: l.cant, pu: l.pu, u: l.u || '', tr: l.tr, k: l.k })),
      ...antDed(o)
    ],
    e = S.emp,
    ivaP = +o.iva || 0,
    irpfP = +(o.irpf || 0),
    b = r2(ls.reduce((a, l) => a + sub(l), 0)),
    t = { b, iva: r2((b * ivaP) / 100), irpf: r2((b * irpfP) / 100) };
  t.t = r2(t.b + t.iva - t.irpf);
  return {
    ls,
    gr: !Array.isArray(o.fl),
    ivaP,
    irpfP,
    b: t.b,
    iva: t.iva,
    irpf: t.irpf,
    t: t.t,
    c: { nombre: o.nombre || '', nif: o.nif || '', dir: o.dir || '', desc: o.desc || '' },
    e: { nombre: e.nombre || '', nif: e.nif || '', dir: e.dir || '', tel: e.tel || '', iban: e.iban || '' }
  };
}
function frAdd(tipo, num, f, o, sn, x) {
  FR().push({
    tipo,
    num,
    f,
    obra: o.id,
    ivaP: sn.ivaP,
    ts: Date.now(),
    cli: sn.c.nombre,
    nif: sn.c.nif,
    b: sn.b,
    iva: sn.iva,
    irpf: sn.irpf,
    t: sn.t,
    ...(x || {})
  });
}
function emitirFac(o, d) {
  if (!(ototLive(o).b > 0)) {
    toast('La obra no tiene importe que facturar', 1);
    return false;
  }
  if (antsA(o).some(a => +a.snap.ivaP !== (+o.iva || 0))) {
    toast(
      'El IVA de la obra (' +
        o.iva +
        ' %) no coincide con el de la factura de anticipo. Corrígelo antes de facturar.',
      1
    );
    return false;
  }
  if (antsA(o).length && !(ototLive(o).b - antsA(o).reduce((a, x) => a + x.snap.b, 0) > 0.005)) {
    toast('Los anticipos ya cubren todo el importe de la obra', 1);
    return false;
  }
  if (!facFechaOk('F', d.f)) return false;
  const num = facNext('F', facY(d.f)),
    sn = facSnap(o);
  o.fac = { num, f: d.f, v: d.v || '', pago: d.pago || '', snap: sn };
  frAdd('F', num, d.f, o, sn);
  return num;
}
/* facturas emitidas antes de esta versión: se congelan con el contenido que tienen hoy */
function migFac() {
  let n = 0;
  S.obras.forEach(o => {
    if (o.fac && !o.fac.snap) {
      o.fac.snap = facSnap(o);
      o.fac.snap.mig = 1;
      n++;
    }
    if (o.fac && !FR().some(x => x.num === o.fac.num))
      frAdd('F', o.fac.num, o.fac.f, o, o.fac.snap, { ts: 0 });
  });
  if (n) {
    save();
    toast(
      n +
        ' factura(s) anterior(es) bloqueada(s) con su importe actual. Revisa que coincide con lo que enviaste.'
    );
  }
}
function fRect(oid) {
  const o = obra(oid);
  if (!o.fac) return;
  const of = o.fac;
  form(
    'Rectificar la factura ' + of.num,
    [
      {
        k: 'mot',
        l:
          'Motivo (ej: error en el importe, cambio de cliente…). Se emitirá una factura rectificativa que anula ' +
          of.num +
          ' por completo; después podrás corregir la obra y emitir una factura nueva.',
        r: 1
      },
      { k: 'f', l: 'Fecha de la rectificativa', t: 'date', v: hoy() }
    ],
    d => {
      if (!facFechaOk('R', d.f, of.f)) return false;
      const s = of.snap,
        num = facNext('R', facY(d.f)),
        rs = { ...s, ls: s.ls.map(l => ({ ...l, pu: -l.pu })), b: -s.b, iva: -s.iva, irpf: -s.irpf, t: -s.t },
        r = { num, f: d.f, mot: String(d.mot).trim(), ref: of.num, refF: of.f, snap: rs };
      frAdd('R', num, d.f, o, rs, { ref: of.num, mot: r.mot });
      o.facH = o.facH || [];
      o.facH.push({ fac: of, rect: r });
      o.fac = null;
      toast('Rectificativa ' + num + ' emitida. La obra se puede volver a facturar.');
      facDrvLuego();
      setTimeout(() => pdfRect(o.id, o.facH.length - 1), 0);
    }
  );
}
function facT(sn, x) {
  return { ...x, c: sn.c, e: sn.e, gr: sn.gr, ls: sn.ls, b: sn.b, iva: sn.ivaP, irpf: sn.irpfP, t: sn.t };
}
function pdfFacH(oid, i) {
  const o = obra(oid),
    fc = o.facH[i].fac,
    t = facT(fc.snap, {
      tit: 'FACTURA',
      num: 'Nº ' + fc.num,
      f: fc.f,
      meta: [
        ['Fecha', fc.f],
        ['Estado', 'Rectificada por ' + o.facH[i].rect.num]
      ],
      pie: ''
    });
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Factura ' + fc.num + ' · ' + t.e.nombre,
    msg: ''
  });
}
function pdfRect(oid, i) {
  const o = obra(oid),
    r = o.facH[i].rect,
    t = facT(r.snap, {
      tit: 'FACTURA RECTIFICATIVA',
      num: 'Nº ' + r.num,
      f: r.f,
      meta: [
        ['Fecha', r.f],
        ['Rectifica a', r.ref],
        ['Fecha factura original', r.refF]
      ],
      pie: `Factura rectificativa por anulación total de la factura ${r.ref} de ${r.refF} (art. 15 del Reglamento de facturación, RD 1619/2012). Motivo: ${r.mot}`
    });
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Factura rectificativa ' + r.num + ' · ' + t.e.nombre,
    msg: `Hola ${o.nombre}, te envío la factura rectificativa ${r.num}, que anula la factura ${r.ref}. Un saludo, ${t.e.nombre}`
  });
}
function fFacDatos(oid) {
  const o = obra(oid);
  form(
    'Datos de la factura ' + o.fac.num + ' (fecha ' + o.fac.f + ', no se puede cambiar)',
    [
      { k: 'v', l: 'Fecha de vencimiento', t: 'date', v: o.fac.v },
      { k: 'pago', l: 'Forma de pago', o: ['Transferencia', 'Efectivo', 'Tarjeta', 'Bizum'], v: o.fac.pago }
    ],
    d => {
      Object.assign(o.fac, { v: d.v, pago: d.pago });
    }
  );
}
/* borrador: la factura tal como saldría hoy, sin número ni registro. La obra se sigue pudiendo cambiar */
function pdfBorr(oid) {
  const o = obra(oid);
  if (o.fac) return pdfFac(oid);
  if (!(ototLive(o).b > 0)) return toast('La obra aún no tiene importe que facturar', 1);
  const sn = facSnap(o),
    t = facT(sn, {
      tit: 'BORRADOR DE FACTURA',
      num: 'Sin número',
      f: hoy(),
      meta: [
        ['Fecha', hoy()],
        ['Estado', 'Borrador']
      ],
      pie: 'BORRADOR: no es una factura. Los importes pueden cambiar hasta que se emita la factura definitiva.'
    });
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Borrador de factura · ' + S.emp.nombre,
    msg: `Hola ${o.nombre}, te envío el borrador de la factura${o.desc ? ' de ' + o.desc : ''} por importe de ${f(sn.t)} (IVA incluido) para que lo revises. Un saludo, ${S.emp.nombre}`
  });
}
function fFacAuto(oid) {
  fFac(oid);
}
function fFac(oid) {
  const o = obra(oid);
  if (!(ototLive(o).b > 0)) return toast('La obra no tiene importe que facturar', 1);
  const pz = o.emc && emcF(o.emc) ? +emcF(o.emc).plazo || 30 : cond().plazo;
  form(
    'Hacer factura (nº correlativo; luego la puedes modificar)',
    [
      { k: 'f', l: 'Fecha de factura', t: 'date', v: hoy() },
      {
        k: 'v',
        l: 'Fecha de vencimiento (plazo de pago de ' + pz + ' días)',
        t: 'date',
        v: addD(hoy(), pz)
      },
      { k: 'pago', l: 'Forma de pago', o: ['Transferencia', 'Efectivo', 'Tarjeta', 'Bizum'] }
    ],
    d => {
      const n = emitirFac(o, d);
      if (!n) return false;
      toast('Factura ' + n + ' hecha' + (drvOn() ? ' · se guarda en Drive' : ''));
      setTimeout(() => pdfFac(oid), 0);
      facDrvLuego();
    }
  );
}
const devolver = m => {
  const s = stk(m.mid);
  if (s) s.cantidad = r2(s.cantidad + m.cant);
};
const delMat = id => {
  const m = S.mats.find(x => x.id == id);
  if (lk(m.obra)) return;
  ask(facAv(m.obra) + '¿Quitar material? Se devolverá al almacén.', () => {
    devolver(m);
    S.mats = S.mats.filter(x => x.id != id);
  });
};
const delHora = id =>
  ask(
    facAv((S.horas.find(x => x.id == id) || {}).obra) + '¿Borrar horas?',
    () => (S.horas = S.horas.filter(x => x.id != id))
  );
const delGO = id => {
  const g = S.gobra.find(x => x.id == id);
  if (lk(g.obra)) return;
  ask(facAv(g.obra) + '¿Borrar gasto?', () => (S.gobra = S.gobra.filter(x => x.id != id)));
};
const delCob = (id, i) => ask('¿Borrar cobro?', () => obra(id).cobros.splice(i, 1));
const delObra = id => {
  const o = obra(id);
  if (o.fac)
    return toast(
      `La obra tiene la factura ${o.fac.num}. Para borrar la obra, primero borra la factura (si es la última) o haz una rectificativa.`,
      1
    );
  if (antsA(o).length)
    return toast(
      `La obra tiene la factura de anticipo ${antsA(o)[0].num}. Para borrar la obra, primero borra esa factura (si es la última) o rectifícala en «Anticipos».`,
      1
    );
  ask(
    (o.facH || []).length
      ? '¿Borrar la obra? Sus facturas y rectificativas siguen en el registro de facturas (CSV).'
      : '¿Borrar obra con sus horas, materiales y gastos? El material se devolverá al almacén' +
          (o.presId ? ' y el presupuesto volverá a pendientes.' : '.'),
    () => {
      S.mats.filter(m => m.obra == id).forEach(devolver);
      S.mats = S.mats.filter(m => m.obra != id);
      S.horas = S.horas.filter(h => h.obra != id);
      S.gobra = S.gobra.filter(g => g.obra != id);
      S.dobra = DO().filter(d => d.obra != id);
      const p = S.pres.find(x => x.id == o.presId);
      if (p) {
        p.estado = 'Pendiente';
        delete p.acc;
      }
      S.obras = S.obras.filter(x => x.id != id);
      S.partes = S.partes.filter(p => p.obra != id);
      S.cuad = (S.cuad || []).filter(c => c.obra != id);
      S.age = (S.age || []).filter(e => !(e.parte && e.obra == id));
      mqClean();
    }
  );
};
const cerrar = (id, e) => {
  obra(id).estado = e;
  save();
  render();
};
const flLk = o => {
  if (o && o.fac) {
    return false; // las facturas se pueden modificar: la obra también
  }
  return false;
};
const toCust = o => {
  if (!Array.isArray(o.fl))
    o.fl = autoLines(o).map(l => ({ id: uid(), con: l.con, cant: l.cant, pu: l.pu, u: l.u || '' }));
};
function fFl(oid, id) {
  const o = obra(oid);
  if (flLk(o)) return;
  const x = id ? (o.fl || []).find(l => l.id == id) : null;
  form(
    x ? 'Editar línea de factura' : 'Nueva línea de factura',
    [
      { k: 'con', l: 'Concepto (ej: Instalación puntos de luz)', v: x ? x.con : '', r: 1 },
      { k: 'c', l: 'Cantidad (ej: 10)', t: 'number', v: x ? x.cant : 1, r: 1 },
      {
        k: 'u',
        l: 'Unidad',
        o: [
          ['', 'unidades'],
          ['h', 'horas'],
          ['m', 'metros']
        ],
        v: x ? x.u : ''
      },
      {
        k: 'pu',
        l: 'Precio unitario sin IVA (€) · en negativo = descuento',
        t: 'number',
        v: x ? x.pu : '',
        r: 1
      }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      toCust(o);
      const n = { con: String(d.con).trim(), cant: +d.c, pu: +d.pu || 0, u: d.u };
      if (x) {
        Object.assign(
          o.fl.find(l => l.id == id),
          n
        );
      } else o.fl.push({ id: uid(), ...n });
    }
  );
}
const delFl = (oid, id) => {
  const o = obra(oid);
  if (flLk(o)) return;
  ask('¿Quitar esta línea de la factura?', () => {
    o.fl = o.fl.filter(l => l.id != id);
  });
};
const persFl = oid => {
  const o = obra(oid);
  if (flLk(o)) return;
  toCust(o);
  save();
  render();
};
const resetFl = oid => {
  const o = obra(oid);
  if (flLk(o)) return;
  ask('¿Volver a la factura automática? Se perderán tus líneas personalizadas.', () => {
    delete o.fl;
  });
};
function rFlFac(o) {
  const sn = o.fac.snap,
    L = sn.ls,
    lv = ototLive(o),
    dif = r2(lv.b - sn.b - antsA(o).reduce((a, x) => a + x.snap.b, 0));
  return `<details class="chk"${ABR.has('f' + o.id) ? ' open' : ''} ontoggle="togDet('f${o.id}',this.open)"><summary>🧾 Factura${antsA(o).length ? ' final' : ''} ${esc(o.fac.num)} · hecha${o.fac.mod ? ' · ✏️ modificada' : ''}${antsA(o).length ? ' · descuenta ' + esc(antNums(o)) : ''}</summary>
 ${L.map(l => `<div class="ln"><span>${esc(l.con)}<br><span class="m">${l.cant}${l.u ? ' ' + esc(l.u) : ''} × ${f(l.pu)}</span></span><span><b class="pr">${f(sub(l))}</b></span></div>`).join('')}
 <div class="ln"><span>Base imponible</span><span>${f(sn.b)}</span></div><div class="ln"><span>IVA ${sn.ivaP}%</span><span>${f(sn.iva)}</span></div>${sn.irpf ? `<div class="ln"><span>IRPF ${sn.irpfP}%</span><span>-${f(sn.irpf)}</span></div>` : ''}<div class="ln"><span><b>TOTAL</b></span><span><b>${f(sn.t)}</b></span></div>
 <p class="m">Hecha el ${esc(fD(o.fac.f))}. No cambia sola aunque toques la obra: para cambiarla, pulsa «✏️ Modificar factura».</p>${facVerHtml(o, null)}<p style="margin:4px 0 0">${facDrvTxt(o.fac)}</p>
 ${Math.abs(dif) > 0.005 ? `<p class="m" style="color:#fbbf24">⚠️ Desde que se hizo la factura, la obra ha cambiado en ${dif > 0 ? '+' : ''}${f(dif)} (sin IVA). Para ponerla al día: «✏️ Modificar factura» → «Volver a cargar lo que tiene la obra ahora».</p>` : ''}
 <div class="acts"><div class="row"><span><button class="btn p" onclick="fFacEdit(${o.id})">✏️ Modificar factura</button>${facEsUlt(o.fac.num) ? `<button class="btn ko" onclick="facBorrar(${o.id})">🗑️ Borrar</button>` : ''}<button class="btn" onclick="fRect(${o.id})">↩️ Rectificativa (opcional)</button></span></div></div></details>`;
}
function rFacH(o) {
  const H = o.facH || [];
  if (!H.length) return '';
  return `<details class="chk"><summary>🗂️ Facturas anteriores · ${H.length}</summary>${H.map((h, i) => `<div class="ln" style="align-items:center"><span>${esc(h.fac.num)} · ${esc(h.fac.f)} · ${f(h.fac.snap.t)}<br><span class="m">Anulada por ${esc(h.rect.num)} (${esc(h.rect.f)}) · ${esc(h.rect.mot)}</span></span><span><button class="btn" onclick="pdfFacH(${o.id},${i})">📄 Factura</button><button class="btn" onclick="pdfRect(${o.id},${i})">📄 Rectif.</button></span></div>`).join('')}</details>`;
}
function rFl(o) {
  if (o.fac && o.fac.snap) return rFlFac(o) + rFacH(o);
  return rFl0(o) + rFacH(o);
}
function rFl0(o) {
  const cust = Array.isArray(o.fl),
    L = obraLines(o),
    t = otot(o),
    au = r2(autoLines(o).reduce((a, l) => a + sub(l), 0)),
    k = cust,
    ref = o.pres > 0 ? o.pres : au,
    dif = cust && Math.abs(t.b - ref) > 0.005,
    adm = !(o.pres > 0);
  return `<details class="chk"${ABR.has('f' + o.id) ? ' open' : ''} ontoggle="togDet('f${o.id}',this.open)"><summary>🧾 Factura · ${L.length} línea${L.length == 1 ? '' : 's'}${cust ? ' · personalizada' : ''} · borrador</summary>
 ${adm ? '<p class="m">✏️ Borrador: lo que añadas o quites (materiales, horas, gastos, desplazamientos) cambia la factura hasta que pulses «🧾 Hacer factura». Después también la puedes modificar.</p>' : ''}
 ${L.map((l, i) => `<div class="ln" style="align-items:center"><span>${esc(l.con)}<br><span class="m">${l.cant}${l.u ? ' ' + esc(l.u) : ''} × ${f(l.pu)}</span></span><span><b class="pr">${f(sub(l))}</b>${k ? `<button class="btn" aria-label="Editar línea" onclick="fFl(${o.id},${o.fl[i].id})">✏️</button><button class="btn ko" aria-label="Quitar línea" onclick="delFl(${o.id},${o.fl[i].id})">🗑️</button>` : ''}</span></div>`).join('') || '<p class="m">Sin líneas.</p>'}
 <div class="ln"><span>Base imponible</span><span>${f(t.b)}</span></div><div class="ln"><span>IVA ${o.iva}%</span><span>${f(t.iva)}</span></div>${t.irpf ? `<div class="ln"><span>IRPF ${o.irpf}%</span><span>-${f(t.irpf)}</span></div>` : ''}<div class="ln"><span><b>TOTAL</b></span><span><b>${f(t.t)}</b></span></div>
 ${dif ? `<p class="m" style="color:#fbbf24">⚠️ ${o.pres > 0 ? 'Presupuesto acordado' : 'Suma de materiales, horas y gastos de la obra'}: ${f(ref)} (sin IVA). La factura personalizada suma ${f(t.b)}.</p>` : ''}
 ${cust && !o.pres ? '<p class="m">Factura personalizada: lo que añadas después en materiales, horas o gastos no entra solo en la factura.</p>' : ''}
${`<div class="acts"><div class="row"><span><button class="btn" onclick="fFl(${o.id})">+ Línea</button>${cust ? `<button class="btn" onclick="resetFl(${o.id})">↺ Automática</button>` : `<button class="btn" onclick="persFl(${o.id})">✏️ Personalizar</button>`}</span></div></div>`}</details>`;
}
function rObra(o, term) {
  const ms = S.mats.filter(m => m.obra == o.id),
    hs = S.horas.filter(h => h.obra == o.id),
    gs = S.gobra.filter(g => g.obra == o.id),
    ds = DO().filter(d => d.obra == o.id),
    t = otot(o),
    cm = r2(ms.reduce((a, m) => a + m.cant * m.pc, 0)),
    cg = r2(gs.reduce((a, g) => a + g.imp, 0)),
    ht = r2(hs.reduce((a, h) => a + h.h, 0)),
    cob = cobrado(o),
    pen = r2(t.t - cob),
    ben = r2(t.b - cm - cg),
    e = o.est;
  const ec = t.t > 0 && pen <= 0 ? 'Cobrado' : cob > 0 ? 'Cobro parcial' : 'Pendiente';
  const nm = ms.length + gs.length + ds.length,
    kp = (l, v, c, x) =>
      `<div><span class="m">${l}</span><b${c ? ` style="color:${c}"` : ''}>${v}${x ? ` <span class="m">${x}</span>` : ''}</b></div>`;
  return `<details class="card ob" data-s="${esc(norm([o.nombre, o.desc, o.dir, o.tel, o.nif, o.fac ? o.fac.num : '', ...(o.ants || []).map(a => a.num)].join(' ')))}"${OBA.has(o.id) ? ' open' : ''} ontoggle="togOb(${o.id},this.open)"><summary><div class="row"><div><span class="cv">▸</span> <b>${esc(o.nombre)}</b> ${o.pres ? '' : '<span class="tag">Administración</span>'}${o.rep || o.aver ? ` <span class="tag">${esc(o.estado)}</span>` : ''}${o.urg ? ' <span class="tag" style="color:#fb7185">Urgente</span>' : ''}${antPend(o) ? ` <span class="tag" style="color:#fbbf24">⏳ Esperando anticipo (${o.antP} %)</span>` : ''}${o.num && !o.fac ? ` <span class="tag">P${o.num}</span>` : ''}${o.desc ? `<br>🔨 ${esc(o.desc)}` : ''}<br><span class="m">${esc(o.dir)} ${o.tel ? '· ' + wa(o.tel) : ''}</span></div>
  <div style="text-align:right"><b style="color:#10b981">${f(t.t)}</b><br><span class="tag" style="color:${ec === 'Cobrado' ? '#34d399' : '#fb7185'}">${ec}</span>${o.fac ? `<br><span class="m">${o.fac.num}</span>` : ''}</div></div></summary>
  ${e ? `<p class="m" style="margin:8px 0 0">Presupuestado: materiales ${f(e.mat)} · ${e.h} h (${f(e.h * e.ph)}) · otros ${f(e.otros)}</p>` : o.pres ? '' : '<p class="m" style="margin:8px 0 0">Por administración: se factura con materiales (precio de venta), horas y gastos.</p>'}
  <div class="kpis">${kp('Materiales (compra)', f(cm))}${kp('Gastos', f(cg))}${kp('Horas', ht + ' h' + (e ? ' / ' + e.h : ''))}${kp('Beneficio', f(ben), ben >= 0 ? '#34d399' : '#fb7185', ht > 0 ? f(ben / ht) + '/h' : '')}${kp('Base', f(t.b))}${kp('IVA ' + o.iva + '%', f(t.iva))}${t.irpf ? kp('IRPF', '-' + f(t.irpf)) : ''}${kp('Cobrado', f(cob))}${kp('Pendiente', f(pen), pen > 0 ? '#fbbf24' : '#34d399')}</div>
  ${term ? '' : rChk(o)}${term ? '' : rTar(o)}${rPtObra(o)}${typeof rCuad === 'function' && (!term || cuadDe(o.id)) ? rCuad(o) : ''}
  ${typeof rMatVs === 'function' ? rMatVs(o) : ''}
  <details class="chk"${ABR.has('m' + o.id) ? ' open' : ''} ontoggle="togDet('m${o.id}',this.open)"><summary>🧰 Materiales y gastos · ${nm}</summary>
  ${ms.map(m => `<div class="ln" style="align-items:center"><span>📦 ${esc(m.nom)} × ${m.cant}${o.pres ? '' : `<br><span class="m">Factura: ${m.cant} × ${f(m.pv)} = ${f(m.cant * m.pv)}</span>`}${!m.mid && !m.pc ? '<br><span class="m">⚠️ pon el coste</span>' : ''}</span><span><b class="pr">${f(m.cant * m.pc)}</b><button class="btn" aria-label="Editar" onclick="fMat(${o.id},${m.id})">✏️</button><button class="btn ko" aria-label="Quitar" onclick="delMat(${m.id})">🗑️</button></span></div>`).join('')}
  ${gs.map(g => `<div class="ln" style="align-items:center"><span>${g.tk ? '🧾' : '⛽'} ${esc(g.con)}</span><span><b class="pr">${f(g.imp)}</b>${typeof tkBtn === 'function' ? tkBtn(g.tk) : ''}<button class="btn ko" aria-label="Borrar" onclick="delGO(${g.id})">🗑️</button></span></div>`).join('')}
  ${ds.map(d => `<div class="ln" style="align-items:center"><span>🚗 ${esc(d.con)}<br><span class="m">${d.cant} ${esc(d.u)} × ${f(d.pu)}</span></span><span><b class="pr">${f(r2(d.cant * d.pu))}</b><button class="btn" aria-label="Modificar cantidad" onclick="eDO(${d.id})">✏️</button><button class="btn ko" aria-label="Borrar" onclick="delDO(${d.id})">🗑️</button></span></div>`).join('')}
  ${nm ? '' : '<p class="m">Aún no hay materiales ni gastos.</p>'}</details>
  <details class="chk"${ABR.has('h' + o.id) ? ' open' : ''} ontoggle="togDet('h${o.id}',this.open)"><summary>⏱️ Horas · ${hs.length}</summary>
  ${hs.map(h => `<div class="ln" style="align-items:center"><span>⏱️ ${h.h} h${o.pres ? '' : ` × ${f(h.ph)} = ${f(h.h * h.ph)}`} · ${esc(h.des)}<br><span class="m">${esc(fD(h.f))}${h.nc ? ' · sin cobrar' : ''}${h.nf ? ' · no se cobra' : ''}${h.ay ? ' · ayudante' : ''}</span></span><span><button class="btn" aria-label="Editar" onclick="fHora(${o.id},${h.id})">✏️</button><button class="btn ko" aria-label="Borrar" onclick="delHora(${h.id})">🗑️</button></span></div>`).join('')}${hs.length ? '' : '<p class="m">Aún no hay horas.</p>'}</details>
  ${typeof rFacCad === 'function' ? rFacCad(o) : ''}${rAnts(o)}${rFl(o)}${typeof calcObra === 'function' ? calcObra(o) : ''}${typeof clLista === 'function' ? clLista('obra', o.id) : ''}
  <details class="chk"${ABR.has('c' + o.id) ? ' open' : ''} ontoggle="togDet('c${o.id}',this.open)"><summary>💶 Cobros · ${o.cobros.length}</summary>
  ${o.cobros.map((c, i) => `<div class="ln" style="align-items:center"><span>💶 Cobro<br><span class="m">${esc(c.f)}</span></span><span><b class="pr">${f(c.i)}</b><button class="btn ko" aria-label="Borrar cobro" onclick="delCob(${o.id},${i})">🗑️</button></span></div>`).join('')}${o.cobros.length ? '' : '<p class="m">Aún no hay cobros.</p>'}</details>
  ${o.maqId ? mqBlk(o.maqId) : ''}<div class="acts">${o.aver && !term && !o.fac ? `<button class="btn ok" style="width:100%;margin-bottom:8px" onclick="avTerminar(${o.id})">✅ Terminar avería: parte, factura y cobro</button>` : ''}${o.rep || o.aver ? `<div class="row"><span><button class="btn p" onclick="fEstObra(${o.id})">Estado: ${esc(o.estado)}</button>${term || !o.rep ? '' : `<button class="btn" onclick="fEntObra(${o.id})">📦 Entregar</button>`}</span></div>` : ''}${term ? '' : `<button class="btn p" style="width:100%;margin-bottom:8px" onclick="fDia(null,${o.id})">📒 Apuntar el día en esta obra</button>`}<div class="bg2">${term ? '' : `<button class="btn" onclick="fMat(${o.id})">+ Material</button>` + (o.pres ? '' : `<button class="btn p" onclick="fQuick('o',${o.id})">⚡ Rápido</button><button class="btn p" onclick="fPacks(null,${o.id})">📦 Pack</button>`)}<button class="btn" onclick="fHora(${o.id})">+ Horas</button>${term ? '' : `<button class="btn" onclick="fGO(${o.id})">+ Gasto</button><button class="btn" onclick="tkFoto(${o.id})">🧾 Ticket</button>`}${term || o.pres ? '' : `<button class="btn" onclick="fDO(${o.id})">+ Desplazamiento</button>`}<button class="btn" onclick="fCob(${o.id})">+ Cobro</button>${fotBtn('o', o.id)}</div>
  <div class="row"><span>${(o.aver || (o.rep && o.rt === 'adm')) && !o.fac ? `<button class="btn" onclick="pdfPresObra(${o.id})">📄 Presupuesto</button>` : ''}${o.fac ? `<button class="btn ok" onclick="pdfFac(${o.id})">📄 Factura PDF</button>` : `<button class="btn" onclick="pdfBorr(${o.id})">👁️ Ver borrador</button><button class="btn ok" onclick="fFac(${o.id})">🧾 Hacer factura</button>`}${o.fac ? `<button class="btn" onclick="fFacEdit(${o.id})">✏️ Modificar factura</button>` : ''}${term ? `<button class="btn" onclick="cerrar(${o.id},'En Proceso')">↩️ Reabrir</button>` : `<button class="btn" onclick="fObra(${o.id})">Editar</button>`}<button class="btn" onclick="cliAbrir(cliDeObra(obra(${o.id})).k)">👤 Cliente</button></span></div>
  ${term ? '' : `<div class="row"><span><button class="btn ok" onclick="cerrar(${o.id},'Terminada')">✅ Terminar obra</button><button class="btn" onclick="usarClSel('obra',${o.id})">☑️ Checklist</button><button class="btn" onclick="crearParte(${o.id})">📋 Crear parte</button><button class="btn" onclick="pclDia(${o.id})">📝 Parte del día</button></span></div>`}
  <div style="text-align:center"><button class="lnk" onclick="delObra(${o.id})">Borrar obra</button></div></div></details>`;
}
