/* ---------- instalación eléctrica de obras y presupuestos (app de cuadros integrada) ----------
   La app de cuadros (cuadros.html) se abre a pantalla completa dentro de un iframe con ?embed=1.
   Hablan por postMessage: cuadros:hola → cuadros:listo → cuadros:abrir {proyecto,datos,plantillas,frontal};
   la app avisa con cuadros:cambio {proyecto,resumen,material}, cuadros:plantillas {plantillas}
   y, si se le pide (presupuestos), cuadros:frontal {frontal:{img (JPEG),w,h}}.
   Datos: S.cuad=[{id, obra|pres, p (proyecto), r (resumen), mat (material), t (fecha), fj (vista frontal, solo presupuestos),
          base (lo presupuestado, al aceptar)}], S.cuadTpl=[plantillas], S.cuadVin={material→{mid,pv}}, S.cuadPx={extra→precio}.
   Se sincronizan solos (28-sync.js sincroniza cualquier lista de objetos con id, y el resto de claves enteras). */
const CUAD_MAX = 900000; // Firestore admite 1 MiB por documento
const cuadOf = (k, id) => (S.cuad || []).find(c => c[k] == id);
const cuadDe = oid => cuadOf('obra', oid),
  cuadDeP = pid => cuadOf('pres', pid);
const nfC = n => (+n || 0).toLocaleString('es-ES', { maximumFractionDigits: 2 });
const cuadKp = (l, x, col) =>
  `<div><span class="m">${l}</span><b${col ? ` style="color:${col}"` : ''}>${x}</b></div>`;
function cuadTarget(k, id) {
  if (k === 'pres') {
    const p = S.pres.find(x => x.id == id);
    return p && { nombre: p.cliente || '', dir: p.dir || '', nif: p.nif || '', desc: p.desc || '' };
  }
  return obra(id);
}
function cuadDatos(o) {
  return {
    titular: o.nombre || '',
    empl: o.dir || '',
    nif: o.nif || '',
    tel: S.emp.tel || '',
    empresa: S.emp.nombre || '',
    logo: S.emp.logo || '',
    inst: o.desc || o.nombre || ''
  };
}
function cuadIn(p) {
  if (!p) return null;
  p = JSON.parse(JSON.stringify(p));
  if (!p.logo && S.emp.logo) p.logo = S.emp.logo;
  return p;
}
function cuadOut(p) {
  p = JSON.parse(JSON.stringify(p));
  if (p.logo && p.logo === S.emp.logo) delete p.logo;
  return p;
}
const cuadEst = c =>
  !c ? 'sin crear' : c.r && c.r.revisar ? `⚠️ ${c.r.revisar} a revisar` : '✅ sin avisos';
function cuadKpis(c) {
  const r = c.r || {},
    v = r.verif || {};
  return `<div class="kpis">${cuadKp('Circuitos', r.circuitos || 0)}${cuadKp('Potencia admisible', r.potenciaMax ? nfC(r.potenciaMax) + ' W' : '—')}${cuadKp('Potencia instalada', nfC(r.potenciaInstalada) + ' W')}${cuadKp('A revisar', r.revisar || 0, r.revisar ? '#fb7185' : '#34d399')}${c.obra != null ? cuadKp('Verificaciones', v.total ? `${v.medidos || 0}/${v.total}${v.mal ? ` · ${v.mal} mal` : ''}` : '—', v.mal ? '#fb7185' : '') : ''}${r.fv ? cuadKp('Fotovoltaica', nfC(r.fv) + ' kWp') : ''}</div>
 <p class="m" style="margin:0 0 8px">${esc((c.p && c.p.inst) || '')}${c.t ? ' · modificada ' + esc(c.t) : ''}${r.firmado ? ' · firmada por el cliente' : ''}</p>`;
}

/* --- tarjeta de la obra --- */
function rCuad(o) {
  const c = cuadDe(o.id),
    ex = cuadExtras(o, c);
  return `<details class="chk"${ABR.has('e' + o.id) ? ' open' : ''} ontoggle="togDet('e${o.id}',this.open)"><summary>⚡ Instalación eléctrica · ${cuadEst(c)}${ex && ex.pend ? ` · ➕ ${ex.pend} extra${ex.pend == 1 ? '' : 's'}` : ''}</summary>
 ${c ? cuadKpis(c) : '<p class="m">Dibuja el cuadro, el unifilar y la planta, y saca la memoria, el CIE, las verificaciones y el material.</p>'}${ex ? rExtras(o, ex) : ''}
 <div class="row">
  <button class="btn ok" onclick="abrirCuad(${o.id})">${c ? '⚡ Abrir' : '⚡ Crear'} instalación</button>
  ${c && (c.mat || []).length ? `<button class="btn" onclick="cuadMatDlg('obra',${o.id})">📦 Material y almacén (${c.mat.length})</button>` : ''}
</div>${c ? `<div style="text-align:center;margin-top:8px"><button class="lnk" onclick="delCuad(${o.id})">Borrar instalación</button></div>` : ''}</details>`;
}

/* --- tarjeta del presupuesto --- */
function rCuadP(p) {
  const c = cuadDeP(p.id);
  return `<details class="chk"${ABR.has('ep' + p.id) ? ' open' : ''} ontoggle="togDet('ep${p.id}',this.open)"><summary>⚡ Instalación eléctrica · ${cuadEst(c)}</summary>
 ${c ? cuadKpis(c) + `<p class="m" style="margin:0 0 8px">${c.fj ? '📄 La vista frontal del cuadro irá en el PDF y en el enlace del presupuesto (sin materiales).' : 'Abre la instalación y vuelve para preparar la vista del cuadro del PDF.'}</p>` : '<p class="m">Prepara el cuadro, el unifilar y la planta antes de que acepte el cliente. Al aceptar, la instalación pasa a la obra. En el PDF del presupuesto solo va la vista frontal del cuadro.</p>'}
 <div class="row">
  <button class="btn ok" onclick="abrirCuadP(${p.id})">${c ? '⚡ Abrir' : '⚡ Crear'} instalación</button>
  ${c && (c.mat || []).length ? `<button class="btn" onclick="cuadMatDlg('pres',${p.id})">📦 Pasar material (${c.mat.length})</button>` : ''}
</div>${c ? `<div style="text-align:center;margin-top:8px"><button class="lnk" onclick="delCuadP(${p.id})">Borrar instalación</button></div>` : ''}</details>`;
}

const delCuad = oid =>
  ask('¿Borrar la instalación eléctrica de esta obra (cuadro, planta, verificaciones y firmas)?', () => {
    S.cuad = (S.cuad || []).filter(c => c.obra != oid);
  });
const delCuadP = pid =>
  ask('¿Borrar la instalación eléctrica de este presupuesto?', () => {
    S.cuad = (S.cuad || []).filter(c => c.pres != pid);
  });
/* al aceptar el presupuesto: la instalación pasa a la obra y se guarda lo presupuestado para ver los extras */
function cuadAcepta(p, oid) {
  const c = cuadDeP(p.id);
  if (!c) return;
  c.obra = oid;
  delete c.pres;
  delete c.fj;
  c.base = { f: hoy(), cnt: JSON.parse(JSON.stringify((c.r && c.r.cnt) || { circ: [], pts: {} })) };
}
/* vista frontal para el PDF del presupuesto (solo la imagen, sin materiales) */
function cuadFr(p) {
  const c = p && cuadDeP(p.id),
    j = c && c.fj;
  return j && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(j.img) && +j.w > 0 && +j.h > 0
    ? { img: j.img, w: +j.w, h: +j.h }
    : null;
}

/* --- extras: lo que hay en la instalación y no estaba en el presupuesto --- */
function cuadExtras(o, c) {
  c = c || cuadDe(o.id);
  const b = c && c.base && c.base.cnt,
    n = c && c.r && c.r.cnt;
  if (!b || !n) return null;
  const bid = new Set((b.circ || []).map(x => x.id)),
    nid = new Set((n.circ || []).map(x => x.id)),
    bp = b.pts || {},
    np = n.pts || {};
  const circ = (n.circ || []).filter(x => !bid.has(x.id)),
    quit = (b.circ || []).filter(x => !nid.has(x.id));
  const pts = Object.entries(np)
    .map(([k, v]) => ({ k, n: v.n, c: v.c - ((bp[k] || {}).c || 0) }))
    .filter(x => x.c > 0);
  const menos = Object.entries(bp)
    .map(([k, v]) => ({ k, n: v.n, c: v.c - ((np[k] || {}).c || 0) }))
    .filter(x => x.c > 0);
  const fl = Array.isArray(o.fl) ? o.fl : [],
    ya = k => fl.filter(l => l.cx === k).reduce((a, l) => a + (+l.cant || 0), 0),
    em = !!(o.fac && o.fac.snap);
  const pc = em ? [] : circ.filter(x => !ya('c:' + x.id)),
    pp = em ? [] : pts.map(x => ({ ...x, c: x.c - ya('p:' + x.k) })).filter(x => x.c > 0);
  if (!circ.length && !pts.length && !quit.length && !menos.length) return null;
  return { circ, pts, quit, menos, pc, pp, em, pend: pc.length + pp.reduce((a, x) => a + x.c, 0) };
}
const cuadCirc = x => [x.cod, x.n, x.ct ? '(' + x.ct + ')' : ''].filter(Boolean).join(' ');
function rExtras(o, ex) {
  const li = a => a.map(x => `<div class="ln"><span>${x}</span></div>`).join('');
  return `<div class="chk" style="margin:4px 0 10px;border-color:#b45309"><b>➕ Cambios sobre lo presupuestado</b>
 ${ex.circ.length || ex.pts.length ? li([...ex.circ.map(x => 'Circuito nuevo: ' + esc(cuadCirc(x))), ...ex.pts.map(x => `+${x.c} × ${esc(x.n)}`)]) : ''}
 ${ex.quit.length || ex.menos.length ? `<p class="m" style="margin:6px 0 0">Quitado: ${esc([...ex.quit.map(x => 'circuito ' + cuadCirc(x)), ...ex.menos.map(x => x.c + ' × ' + x.n)].join(', '))}</p>` : ''}
 ${ex.em ? '<p class="m" style="margin:6px 0 0">La factura ya está emitida.</p>' : ex.pend ? `<button class="btn p" style="width:100%;margin-top:8px" onclick="cuadExtrasFac(${o.id})">💶 Pasar ${ex.pend} extra${ex.pend == 1 ? '' : 's'} a la factura</button>` : ex.circ.length || ex.pts.length ? '<p class="m" style="margin:6px 0 0">✅ Extras ya pasados a la factura.</p>' : ''}</div>`;
}
function cuadExtrasFac(oid) {
  const o = obra(oid),
    ex = cuadExtras(o);
  if (!ex || !ex.pend) return toast('No hay extras pendientes', 1);
  if (typeof flLk === 'function' && flLk(o)) return;
  S.cuadPx = S.cuadPx || {};
  const px = k => S.cuadPx[k] ?? '';
  const F = [
    ...ex.pc.map(x => ({
      k: 'c_' + x.id,
      l: `Circuito nuevo ${cuadCirc(x)} · precio €`,
      t: 'number',
      v: px('c:' + (x.ct || 'otro')),
      r: 1
    })),
    ...ex.pp.map(x => ({
      k: 'p_' + x.k,
      l: `${x.c} × ${x.n} · precio por unidad €`,
      t: 'number',
      v: px('p:' + x.k),
      r: 1
    }))
  ];
  form('Extras a la factura (sin IVA)', F, d => {
    toCust(o);
    ex.pc.forEach(x => {
      const pu = +d['c_' + x.id] || 0;
      S.cuadPx['c:' + (x.ct || 'otro')] = pu;
      o.fl.push({ id: uid(), con: 'Extra: circuito ' + cuadCirc(x), cant: 1, pu, u: '', cx: 'c:' + x.id });
    });
    ex.pp.forEach(x => {
      const pu = +d['p_' + x.k] || 0;
      S.cuadPx['p:' + x.k] = pu;
      o.fl.push({ id: uid(), con: 'Extra: ' + x.n, cant: x.c, pu, u: '', cx: 'p:' + x.k });
    });
    setTimeout(() => toast('Extras añadidos a la factura de la obra'), 50);
  });
}

/* --- material del cuadro frente al almacén --- */
const cuadMKey = m => norm(m.d || m.nom) + '|' + norm(m.ref || '');
function cuadStk(m) {
  S.cuadVin = S.cuadVin || {};
  const v = S.cuadVin[cuadMKey(m)];
  if (v && v.mid === 0) return null;
  if (v && v.mid != null) {
    const s = stk(v.mid);
    if (s) return s;
  }
  const r = norm(m.ref || ''),
    d = norm(m.d || m.nom);
  return (
    (r && r.length > 3 && S.stock.find(s => norm(s.nombre).includes(r))) ||
    S.stock.find(s => norm(s.nombre) === d) ||
    null
  );
}
function cuadStkOpts(m, sel) {
  const w = new Set(
      norm((m.d || m.nom) + ' ' + (m.ref || ''))
        .split(/[\s,()·]+/)
        .filter(x => x.length > 1)
    ),
    sc = s =>
      norm(s.nombre)
        .split(/[\s,()·]+/)
        .filter(x => w.has(x)).length;
  const L = S.stock
    .map(s => [s, sc(s)])
    .sort((a, b) => b[1] - a[1] || a[0].nombre.localeCompare(b[0].nombre))
    .slice(0, 40)
    .map(x => x[0]);
  if (sel && !L.includes(sel)) L.unshift(sel);
  return (
    `<option value="">— No está en el almacén —</option>` +
    L.map(
      s =>
        `<option value="${s.id}"${sel && s.id == sel.id ? ' selected' : ''}>${esc(s.nombre)} · hay ${s.cantidad} ${esc(s.unidad || '')}</option>`
    ).join('')
  );
}
function cuadMatRows(c) {
  return (c.mat || []).map(m => {
    const s = cuadStk(m),
      hay = s ? Math.max(0, +s.cantidad || 0) : 0,
      falta = r2(Math.max(0, m.cant - hay));
    return { m, s, hay, falta };
  });
}
function cuadMat(oid) {
  const o = obra(oid),
    c = cuadDe(oid);
  if (!c) return;
  let n = 0;
  (c.mat || []).forEach(m => {
    if (addChk(o, 'mat', m.nom, m.cant, m.u)) n++;
  });
  save();
  render();
  toast(
    n ? n + ' material(es) añadidos a la lista de preparación' : 'Ya estaba todo en la lista de preparación',
    !n
  );
}
function cuadMatDlg(k, id) {
  const c = cuadOf(k, id);
  if (!c || !(c.mat || []).length) return;
  const P = k === 'pres' ? S.pres.find(x => x.id == id) : null;
  S.cuadVin = S.cuadVin || {};
  const o = document.createElement('div');
  o.className = 'ov';
  o.id = 'ov-cmat';
  const draw = () => {
    const R = cuadMatRows(c),
      nf = R.filter(x => x.falta > 0).length;
    o.innerHTML = `<div class="box" style="max-width:640px"><div class="row"><b style="font-size:17px">📦 ${P ? 'Material → presupuesto' : 'Material del cuadro'}</b><button class="btn" data-a="x">Cerrar</button></div>
  <p class="m">${P ? 'Elige con qué material de tu almacén se corresponde cada línea (se recuerda para la próxima vez). Lo del almacén va con su precio de venta; lo demás, con el precio que pongas.' : 'Comparado con tu almacén. Elige con qué material se corresponde cada línea: se recuerda para las próximas obras.'}</p>
  <p style="margin:6px 0"><b>${R.length - nf} de ${R.length}</b> en el almacén · <b style="color:${nf ? '#fb7185' : '#34d399'}">${nf ? 'faltan ' + nf : 'no falta nada'}</b></p>
  <div class="row" style="margin-bottom:8px">${P ? '<button class="btn ok" data-a="p">➕ Añadir al presupuesto</button>' : `<button class="btn ok" data-a="c">📋 Pasar a preparación</button><button class="btn p" data-a="w"${nf ? '' : ' disabled'}>🛒 Pedir lo que falta${nf ? ' (' + nf + ')' : ''}</button>`}</div>
  ${R.map(
    (
      x,
      i
    ) => `<div class="ln" style="display:block"><div class="row"><span><b>${esc(x.m.d || x.m.nom)}</b>${x.m.ref ? ` <span class="m">${esc(x.m.ref)}</span>` : ''}<br><span class="m">Hace falta ${nfC(x.m.cant)} ${x.m.u === 'm' ? 'm' : 'ud'}${x.s ? ` · en almacén ${nfC(x.s.cantidad)} ${esc(x.s.unidad || '')}` : ''}</span></span>
   <b style="color:${x.falta > 0 ? '#fb7185' : '#34d399'}">${x.falta > 0 ? 'Faltan ' + nfC(x.falta) : '✓ Hay'}</b></div>
   <div style="display:flex;gap:8px;margin-top:6px"><select class="btn" data-i="${i}" style="flex:1;min-width:0;text-align:left;font-size:14px">${cuadStkOpts(x.m, x.s)}</select>${P ? `<input type="number" step="any" min="0" data-p="${i}" placeholder="€/ud" aria-label="Precio de venta" value="${x.s ? x.s.precioVenta : ((S.cuadVin[cuadMKey(x.m)] || {}).pv ?? '')}" style="width:90px"${x.s ? ' disabled' : ''}>` : ''}</div></div>`
  ).join('')}
  </div>`;
  };
  const txt = () =>
    '🛒 Material para ' +
    (cuadTarget(k, id) || {}).nombre +
    '\n' +
    cuadMatRows(c)
      .filter(x => x.falta > 0)
      .map(
        x =>
          '• ' +
          (x.m.d || x.m.nom) +
          (x.m.ref ? ' (' + x.m.ref + ')' : '') +
          ': ' +
          nfC(x.falta) +
          ' ' +
          (x.m.u === 'm' ? 'm' : 'ud')
      )
      .join('\n');
  o.onchange = e => {
    const s = e.target.closest('select[data-i]');
    if (s) {
      const m = c.mat[+s.dataset.i],
        v = S.cuadVin[cuadMKey(m)] || {};
      S.cuadVin[cuadMKey(m)] = { ...v, mid: s.value ? +s.value : 0 };
      save();
      draw();
    }
    const p = e.target.closest('input[data-p]');
    if (p) {
      const m = c.mat[+p.dataset.p],
        v = S.cuadVin[cuadMKey(m)] || {};
      S.cuadVin[cuadMKey(m)] = { ...v, pv: p.value === '' ? undefined : +p.value };
      save();
    }
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') return o.remove();
    if (a === 'c') {
      o.remove();
      return cuadMat(id);
    }
    if (a === 'w') {
      const t = txt(),
        ov = document.createElement('div');
      ov.className = 'ov';
      ov.innerHTML = `<div class="box"><b>🛒 Lo que falta</b><pre style="white-space:pre-wrap;font:inherit">${esc(t)}</pre><div class="row"><button class="btn ok" data-b="w">💬 WhatsApp</button><button class="btn" data-b="c">📋 Copiar</button></div><div style="text-align:center;margin-top:8px"><button class="lnk" data-b="x">Cerrar</button></div></div>`;
      ov.onclick = ev => {
        const q = ev.target.closest('[data-b]');
        if (!q) return;
        if (q.dataset.b === 'x') ov.remove();
        else if (q.dataset.b === 'w') window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank');
        else
          (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
            .then(() => toast('Lista copiada'))
            .catch(() => toast('No se pudo copiar', 1));
      };
      document.body.appendChild(ov);
      return;
    }
    if (a === 'p') {
      const R = cuadMatRows(c),
        tr = P.trAct || '',
        sin = R.filter(x => !x.s && !(+(S.cuadVin[cuadMKey(x.m)] || {}).pv > 0)).length;
      const go = () => {
        const n0 = P.lin.length;
        P.lin = P.lin.filter(l => !l.cz);
        const quit = n0 - P.lin.length;
        R.forEach(x => {
          if (x.s)
            P.lin.push({ mid: x.s.id, cant: x.m.cant, pv: x.s.precioVenta, nom: x.s.nombre, tr, cz: 1 });
          else
            P.lin.push({
              con: (x.m.d || x.m.nom) + (x.m.ref ? ' (' + x.m.ref + ')' : ''),
              cant: x.m.cant,
              pv: +(S.cuadVin[cuadMKey(x.m)] || {}).pv || 0,
              tr,
              cz: 1
            });
        });
        if (typeof syncP === 'function') syncP(P);
        save();
        o.remove();
        render();
        toast(
          R.length +
            ' línea' +
            (R.length == 1 ? '' : 's') +
            ' del cuadro en el presupuesto' +
            (quit ? ' (sustituyen a las anteriores)' : '')
        );
      };
      if (
        sin &&
        !confirm(sin + ' material' + (sin == 1 ? '' : 'es') + ' sin precio irán a 0 €. ¿Añadir igualmente?')
      )
        return;
      go();
    }
  };
  draw();
  document.body.appendChild(o);
}

/* --- capa a pantalla completa con la app de cuadros --- */
let CUW = null; // {k ('obra'|'pres'), id, el, fr (iframe), t (guardado pendiente), aviso, fin}
const abrirCuad = oid => abrirCuadK('obra', oid),
  abrirCuadP = pid => abrirCuadK('pres', pid);
function abrirCuadK(k, id) {
  const o = cuadTarget(k, id);
  if (!o || CUW) return;
  S.cuad = S.cuad || [];
  S.cuadTpl = S.cuadTpl || [];
  const el = document.createElement('div');
  el.className = 'cuadw';
  el.innerHTML = `<div class="cuadb"><button class="btn" data-a="v">← Volver</button><b title="${esc(o.nombre)}">${k === 'pres' ? '<span class="m">Presupuesto · </span>' : ''}${esc(o.nombre)}</b><span class="m" id="cuade">Cargando…</span></div><iframe title="Instalación eléctrica" src="cuadros.html?embed=1"></iframe>`;
  const fr = el.querySelector('iframe');
  CUW = { k, id, el, fr, t: 0, aviso: 0 };
  el.onclick = e => {
    if (e.target.closest('[data-a="v"]')) cerrarCuad();
  };
  fr.onload = () => {
    try {
      fr.contentWindow.postMessage({ tipo: 'cuadros:hola' }, cuadOrig());
    } catch (e) {}
  };
  document.body.appendChild(el);
  document.body.classList.add('cuad-on');
}
const cuadOrig = () => (/^https?:$/.test(location.protocol) ? location.origin : '*'); // abierta como archivo (file://) no hay origen fijo
function cuadGuardar() {
  if (!CUW) return;
  clearTimeout(CUW.t);
  CUW.t = 0;
  save();
}
function cerrarCuad(force) {
  if (!CUW) return;
  // en presupuestos, antes de cerrar se pide la vista frontal al día para el PDF
  if (!force && CUW.k === 'pres' && cuadOf('pres', CUW.id) && !CUW.fin) {
    CUW.fin = setTimeout(() => cerrarCuad(1), 2500);
    const st = CUW.el.querySelector('#cuade');
    if (st) st.textContent = 'Preparando…';
    try {
      CUW.fr.contentWindow.postMessage({ tipo: 'cuadros:frontal?' }, cuadOrig());
    } catch (e) {
      cerrarCuad(1);
    }
    return;
  }
  clearTimeout(CUW.fin);
  if (CUW.t) cuadGuardar();
  CUW.el.remove();
  CUW = null;
  document.body.classList.remove('cuad-on');
  render();
}

window.addEventListener('message', e => {
  if (!CUW || e.source !== CUW.fr.contentWindow) return;
  const d = e.data || {},
    st = CUW.el.querySelector('#cuade'),
    o = cuadTarget(CUW.k, CUW.id);
  if (!o) return;
  if (d.tipo === 'cuadros:listo') {
    const c = cuadOf(CUW.k, CUW.id);
    CUW.fr.contentWindow.postMessage(
      {
        tipo: 'cuadros:abrir',
        proyecto: cuadIn(c && c.p),
        datos: cuadDatos(o),
        plantillas: JSON.parse(JSON.stringify(S.cuadTpl || [])),
        frontal: CUW.k === 'pres'
      },
      cuadOrig()
    );
    if (st) st.textContent = c ? '✓ Guardado' : 'Nueva';
  } else if (d.tipo === 'cuadros:cambio' && d.proyecto && Array.isArray(d.proyecto.devs)) {
    let c = cuadOf(CUW.k, CUW.id);
    if (!c) {
      c = { id: uid(), [CUW.k]: CUW.id };
      S.cuad.push(c);
    }
    c.p = cuadOut(d.proyecto);
    c.r = d.resumen || {};
    c.mat = Array.isArray(d.material) ? d.material : [];
    c.t = new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
    const kb = JSON.stringify(c).length;
    if (kb > CUAD_MAX && !CUW.aviso) {
      CUW.aviso = 1;
      toast(
        'La instalación ocupa mucho (' +
          Math.round(kb / 1024) +
          ' KB): puede que no se sincronice con la nube. Usa fotos más pequeñas.',
        1
      );
    }
    clearTimeout(CUW.t);
    CUW.t = setTimeout(cuadGuardar, 500);
    if (st) st.textContent = '✓ Guardado';
  } else if (d.tipo === 'cuadros:frontal' && CUW.k === 'pres') {
    const c = cuadOf('pres', CUW.id),
      j = d.frontal;
    if (c && j && typeof j.img === 'string' && j.img.startsWith('data:image/jpeg;base64,')) {
      c.fj = { img: j.img, w: +j.w, h: +j.h };
      clearTimeout(CUW.t);
      CUW.t = setTimeout(cuadGuardar, 300);
    }
    if (d.final && CUW.fin) cerrarCuad(1);
  } else if (d.tipo === 'cuadros:plantillas' && Array.isArray(d.plantillas)) {
    S.cuadTpl = d.plantillas.filter(t => t && t.id);
    save();
  }
});
