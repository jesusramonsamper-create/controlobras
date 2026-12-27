/* ---------- facturas modificables (la app es para llevar las cuentas, no para presentar a Hacienda) ----------
   Factura final (o.fac) y de anticipo (o.ants[i]): se cambian conservando el número. Se guarda la versión anterior
   (doc.ver = [{f, v, pago, snap, ts}]) y la fecha de la última modificación (doc.mod). Solo se puede borrar la última
   factura de la serie, para que la numeración siga sin huecos (su número se vuelve a usar). */
const FAC_PAGOS = ['Transferencia', 'Efectivo', 'Tarjeta', 'Bizum'];
const facDoc = (o, i) => (i == null || i === '' || i < 0 ? o.fac : (o.ants || [])[i]);
const facNumN = num => {
  const r = /^([A-Z]+)(\d{4})-(\d+)$/.exec(num || '');
  return r ? { pre: r[1], y: r[2], n: +r[3] } : null;
};
/* ¿es la última factura de su serie y año? */
const facEsUlt = num => {
  const x = facNumN(num);
  return !!x && x.n >= facMax(x.pre, x.y) && x.n >= ((S.fcn || {})[x.pre + x.y] || 0);
};
/* recalcula los totales de un contenido de factura a partir de sus líneas */
function facTot(sn) {
  sn.b = r2(sn.ls.reduce((a, l) => a + sub(l), 0));
  sn.iva = r2((sn.b * (+sn.ivaP || 0)) / 100);
  sn.irpf = r2((sn.b * (+sn.irpfP || 0)) / 100);
  sn.t = r2(sn.b + sn.iva - sn.irpf);
  return sn;
}
/* el registro (S.fr) sigue lo que dice la factura */
function frSync(num, d, o) {
  const r = FR().find(x => x.num === num && x.tipo !== 'R');
  if (!r) return;
  Object.assign(r, {
    f: d.f,
    ivaP: d.snap.ivaP,
    cli: d.snap.c.nombre,
    nif: d.snap.c.nif,
    b: d.snap.b,
    iva: d.snap.iva,
    irpf: d.snap.irpf,
    t: d.snap.t,
    obra: o.id
  });
}
/* si cambia un anticipo, la factura final descuenta el importe nuevo */
function facAntEnFinal(o, a) {
  if (!o.fac || !o.fac.snap) return false;
  const l = o.fac.snap.ls.find(x => String(x.con).startsWith('Anticipo según factura ' + a.num + ' '));
  if (!l || Math.abs(l.pu + a.snap.b) < 0.005) return false;
  l.pu = -a.snap.b;
  l.con = 'Anticipo según factura ' + a.num + ' de ' + fD(a.f);
  facTot(o.fac.snap);
  frSync(o.fac.num, o.fac, o);
  return true;
}
/* ---------- editor ---------- */
function fFacEdit(oid, i) {
  const o = obra(oid),
    d = facDoc(o, i),
    esAnt = d !== o.fac;
  if (!d) return;
  const sn = JSON.parse(JSON.stringify(d.snap)),
    L = sn.ls.map(l => ({ ...l })),
    ov = document.createElement('div');
  let recarga = false;
  ov.className = 'ov';
  const pinta = () => {
    facTot(Object.assign(sn, { ls: L }));
    ov.innerHTML = `<form class="box" style="max-width:620px"><div class="row"><b style="font-size:17px">✏️ ${esAnt ? 'Factura de anticipo' : 'Factura'} ${esc(d.num)}</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
 <p class="m" style="margin:4px 0 0">El número no cambia. Se guarda la versión anterior por si te equivocas.</p>
 <div style="display:flex;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:140px"><label>Fecha</label><input name="f" type="date" value="${esc(d.f)}"></div><div style="flex:1;min-width:140px"><label>Vencimiento</label><input name="v" type="date" value="${esc(d.v || '')}"></div></div>
 <div style="display:flex;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:140px"><label>Forma de pago</label><select name="pago">${['', ...FAC_PAGOS].map(p => `<option${p === (d.pago || '') ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></div><div style="flex:1;min-width:90px"><label>IVA %</label><select name="ivaP">${[21, 10, 4, 0].map(v => `<option${v == sn.ivaP ? ' selected' : ''}>${v}</option>`).join('')}</select></div><div style="flex:1;min-width:90px"><label>IRPF %</label><input name="irpfP" type="number" step="any" min="0" value="${sn.irpfP || 0}"></div></div>
 <label>Cliente</label><input name="cn" value="${esc(sn.c.nombre)}"><div style="display:flex;gap:10px"><div style="flex:1"><label>NIF</label><input name="cnif" value="${esc(sn.c.nif)}"></div><div style="flex:2"><label>Dirección</label><input name="cdir" value="${esc(sn.c.dir)}"></div></div>
 <label>Líneas (precios sin IVA)</label>
 ${L.map(
   (
     l,
     k
   ) => `<div class="card" style="margin:6px 0;padding:8px 10px"><div style="display:flex;gap:8px;align-items:center"><input data-l="${k}" data-c="con" value="${esc(l.con)}" style="flex:1" aria-label="Concepto"><button type="button" class="btn ko" data-a="rm" data-k="${k}" aria-label="Quitar línea">✕</button></div>
 <div style="display:flex;gap:6px;margin-top:6px;align-items:center;flex-wrap:wrap"><input data-l="${k}" data-c="cant" type="number" step="any" value="${l.cant}" style="width:72px" aria-label="Cantidad"><input data-l="${k}" data-c="u" value="${esc(l.u || '')}" placeholder="ud." style="width:56px" aria-label="Unidad"><span class="m">×</span><input data-l="${k}" data-c="pu" type="number" step="any" value="${l.pu}" style="width:96px" aria-label="Precio sin IVA"><b class="pr" data-sub="${k}" style="margin-left:auto;white-space:nowrap">${f(sub(l))}</b></div></div>`
 ).join('')}
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button type="button" class="btn" data-a="add">+ Línea</button>${esAnt ? '' : '<button type="button" class="btn" data-a="re">↻ Volver a cargar lo que tiene la obra ahora</button>'}</div>
 <div id="ftot">${totHtml()}</div>
 <div class="acts"><button class="btn ok" style="width:100%">Guardar factura</button></div></form>`;
  };
  const totHtml = () =>
    `<div class="ln" style="margin-top:8px"><span>Base</span><b>${f(sn.b)}</b></div><div class="ln"><span>IVA ${sn.ivaP} %</span><span>${f(sn.iva)}</span></div>${sn.irpf ? `<div class="ln"><span>IRPF ${sn.irpfP} %</span><span>-${f(sn.irpf)}</span></div>` : ''}<div class="ln"><span><b>TOTAL</b></span><b>${f(sn.t)}</b></div>`;
  /* mientras escribes solo cambian los importes (sin volver a dibujar: no se pierde el toque en «Guardar») */
  const tot = () => {
    facTot(sn);
    L.forEach((l, k) => {
      const x = ov.querySelector(`[data-sub="${k}"]`);
      if (x) x.textContent = f(sub(l));
    });
    ov.querySelector('#ftot').innerHTML = totHtml();
  };
  const lee = () => {
    ov.querySelectorAll('[data-l]').forEach(x => {
      const l = L[+x.dataset.l],
        c = x.dataset.c;
      l[c] = c === 'cant' || c === 'pu' ? +x.value || 0 : x.value;
    });
    const g = n => ov.querySelector(`[name="${n}"]`).value;
    Object.assign(sn, { ivaP: +g('ivaP'), irpfP: +g('irpfP') || 0 });
    sn.c = { ...sn.c, nombre: g('cn').trim(), nif: g('cnif').trim(), dir: g('cdir').trim() };
    return { f: g('f'), v: g('v'), pago: g('pago') };
  };
  pinta();
  document.body.appendChild(ov);
  let dd = { f: d.f, v: d.v || '', pago: d.pago || '' };
  /* lee la pantalla (salvo si las líneas ya se han cambiado por código) y vuelve a dibujar */
  const repinta = ya => {
    if (ya) dd = ya;
    else dd = lee();
    pinta();
    ['f', 'v', 'pago'].forEach(k => (ov.querySelector(`[name="${k}"]`).value = dd[k]));
  };
  const vivo = e => {
    if (e.target.matches('[data-l],[name=ivaP],[name=irpfP]')) {
      lee();
      tot();
    }
  };
  ov.addEventListener('input', vivo);
  ov.addEventListener('change', vivo);
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') return ov.remove();
    if (a === 'rm') {
      const x = lee();
      L.splice(+b.dataset.k, 1);
      return repinta(x);
    }
    if (a === 'add') {
      const x = lee();
      L.push({ con: '', cant: 1, pu: 0, u: '' });
      repinta(x);
      const xs = ov.querySelectorAll('[data-c="con"]');
      return xs[xs.length - 1].focus();
    }
    if (a === 're') {
      const x = lee(),
        nw = facSnap(o);
      L.splice(0, L.length, ...nw.ls.map(l => ({ ...l })));
      Object.assign(sn, { ivaP: nw.ivaP, irpfP: nw.irpfP, gr: nw.gr, c: nw.c });
      recarga = true;
      repinta(x);
      toast('Cargado lo que tiene la obra ahora. Revisa y pulsa «Guardar factura».');
    }
  };
  /* en el contenedor: el formulario se vuelve a dibujar al cambiar líneas */
  ov.addEventListener('submit', e => {
    e.preventDefault();
    const x = lee();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.f)) return toast('Pon la fecha de la factura', 1);
    if (!L.length) return toast('La factura necesita al menos una línea', 1);
    if (!sn.c.nombre) return toast('Pon el cliente', 1);
    facTot(sn);
    if (!recarga) sn.gr = false; // con las líneas cambiadas a mano, el PDF las pone tal cual
    delete sn.mig;
    d.ver = d.ver || [];
    d.ver.push({ f: d.f, v: d.v || '', pago: d.pago || '', snap: d.snap, ts: Date.now() });
    if (d.ver.length > 10) d.ver.shift();
    Object.assign(d, { f: x.f, v: x.v, pago: x.pago, snap: sn, mod: lhoy() });
    if (esAnt) d.pct = sn.b && ototLive(o).b ? Math.round((sn.b / ototLive(o).b) * 1000) / 10 : d.pct;
    frSync(d.num, d, o);
    const fin = esAnt && facAntEnFinal(o, d);
    save();
    facDrvLuego();
    ov.remove();
    render();
    toast(
      'Factura ' +
        d.num +
        ' guardada' +
        (fin ? ' · la factura final ' + o.fac.num + ' descuenta el anticipo nuevo' : '')
    );
    setTimeout(() => {
      if (
        confirm(
          'Si ya le habías mandado la factura ' +
            d.num +
            ' al cliente, tiene la versión antigua.\n\n¿Abrir la nueva para mandársela?'
        )
      )
        esAnt ? pdfAnt(o.id, o.ants.indexOf(d)) : pdfFac(o.id);
    }, 50);
  });
}
/* versión anterior en PDF (para consultar) */
function pdfFacVer(oid, i, k) {
  const o = obra(oid),
    d = facDoc(o, i),
    v = d.ver[k],
    t = facT(v.snap, {
      tit: i == null || i === '' || i < 0 ? 'FACTURA' : 'FACTURA DE ANTICIPO',
      num: 'Nº ' + d.num,
      f: v.f,
      meta: [
        ['Fecha', v.f],
        ['Estado', 'Versión anterior (cambiada el ' + fD(dstr(new Date(v.ts))) + ')']
      ],
      pie: 'Versión anterior de la factura: no es la vigente.'
    });
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Factura ' + d.num + ' (versión anterior)',
    msg: ''
  });
}
const facVerHtml = (o, i) => {
  const d = facDoc(o, i);
  if (!d || !(d.ver || []).length) return '';
  const a = i == null ? 'null' : i;
  return `<p class="m" style="margin:6px 0 0">✏️ Modificada el ${esc(fD(d.mod || ''))} · versiones anteriores: ${d.ver
    .map(
      (v, k) =>
        `<button class="lnk" onclick="pdfFacVer(${o.id},${a},${k})">${esc(fD(dstr(new Date(v.ts))))} (${f(v.snap.t)})</button>`
    )
    .reverse()
    .join(' · ')}</p>`;
};
/* ---------- borrar: solo la última de la serie, para que no queden huecos ---------- */
function facBorrar(oid, i) {
  const o = obra(oid),
    d = facDoc(o, i),
    esAnt = d !== o.fac;
  if (!d) return;
  if (esAnt && o.fac)
    return toast(
      'La factura final ' + o.fac.num + ' descuenta este anticipo. Borra o modifica antes la final.',
      1
    );
  if (!facEsUlt(d.num)) {
    const x = facNumN(d.num);
    return toast(
      `Solo se puede borrar la última factura (${x.pre}${x.y}-${pad4(facMax(x.pre, x.y))}) para que no queden huecos en la numeración. Esta la puedes modificar.`,
      1
    );
  }
  ask(
    `¿Borrar la factura ${d.num}? Su número se volverá a usar en la siguiente factura.${(o.cobros || []).length ? '\n\nLos cobros apuntados en la obra se quedan.' : ''}`,
    () => {
      const x = facNumN(d.num);
      S.fr = FR().filter(r => !(r.num === d.num && r.tipo !== 'R'));
      S.fcn = S.fcn || {};
      S.fcn[x.pre + x.y] = x.n - 1;
      facDrvBorra(d);
      if (esAnt) o.ants.splice(o.ants.indexOf(d), 1);
      else o.fac = null;
      toast('Factura ' + d.num + ' borrada');
    }
  );
}
