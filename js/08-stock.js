/* ---------- stock ---------- */
function fStock(id) {
  const s = stk(id) || {};
  form(
    id ? 'Reponer / editar: ' + s.nombre : 'Nuevo material',
    [
      { k: 'n', l: 'Nombre', v: s.nombre, r: 1 },
      {
        k: 'c',
        l: id ? `Cantidad a SUMAR (actual ${s.cantidad} ${s.unidad})` : 'Cantidad inicial',
        t: 'number',
        r: 1
      },
      { k: 'u', l: 'Unidad', o: ['unidades', 'metros', 'cajas', 'rollos'], v: s.unidad },
      { k: 'pc', l: 'Precio compra sin IVA', t: 'number', v: s.precioCompra, r: 1 },
      { k: 'pv', l: 'Precio venta sin IVA', t: 'number', v: s.precioVenta, r: 1 },
      { k: 'iv', l: 'IVA de la compra %', o: [21, 10, 4, 0], v: s.ivaC ?? 21 },
      { k: 'mn', l: 'Stock mínimo', t: 'number', v: s.stockMinimo ?? 5 },
      {
        k: 'gc',
        l: '¿Lo acabas de comprar?',
        o: [
          ['1', 'Sí: cuenta como gasto hoy'],
          ['0', 'No, ya lo tenía: no cuenta como gasto']
        ],
        v: '1'
      }
    ],
    d => {
      const x = {
        nombre: d.n,
        unidad: d.u,
        precioCompra: +d.pc || 0,
        precioVenta: +d.pv || 0,
        ivaC: +d.iv,
        stockMinimo: +d.mn || 0
      };
      const c = +d.c || 0,
        pp = s.precioCompra;
      let it = s;
      if (s.id) Object.assign(s, x, { cantidad: r2(s.cantidad + c) });
      else S.stock.push((it = { id: uid(), cantidad: c, ...x }));
      // Sumado a mano y recién comprado: se guarda como una compra de hoy para que cuente como gasto
      if (+d.gc && c > 0 && x.precioCompra > 0) {
        S.cmp = S.cmp || [];
        S.cmp.push({
          id: uid(),
          prov: 'Metido a mano',
          f: hoy(),
          num: '',
          man: 1,
          b: r2(c * x.precioCompra),
          ls: [
            {
              d: x.nombre,
              q: c,
              pc: x.precioCompra,
              iva: x.ivaC,
              a: s.id ? 'm' : 'n',
              id: it.id,
              c,
              ...(s.id ? { pp } : {})
            }
          ]
        });
      }
    }
  );
}
const delStock = id =>
  ask('¿Borrar material del almacén?', () => (S.stock = S.stock.filter(s => s.id != id)));
function sl() {
  const w = norm($('q')?.value).split(/\s+/).filter(Boolean);
  $('sl').innerHTML =
    S.stock
      .filter(s => w.every(x => norm(s.nombre).includes(x)) && (!sb || s.cantidad <= (s.stockMinimo ?? 5)))
      .map(s => {
        const lo = s.cantidad <= (s.stockMinimo ?? 5);
        return `<div class="ln"><span>${esc(s.nombre)} ${lo ? `<span class="tag" style="color:#fbbf24">${s.cantidad < 0 ? 'Negativo' : 'Stock bajo'}</span>` : ''}<br><span class="m">Compra ${f(s.precioCompra)} · Venta ${f(s.precioVenta)}</span>${(n => (n ? `<br><button class="lnk" style="color:#38bdf8;padding:4px 0;text-decoration:none" onclick="fAlias(${s.id})">🔗 ${n} nombre${n > 1 ? 's' : ''} en facturas</button>` : ''))(stkAl(s.id).length)}</span><span><b style="color:${s.cantidad < 0 ? '#fb7185' : lo ? '#fbbf24' : '#10b981'}">${s.cantidad} ${esc(s.unidad)}</b> <button class="btn" aria-label="Editar o reponer" onclick="fStock(${s.id})">✏️</button> <button class="btn ko" aria-label="Borrar" onclick="delStock(${s.id})">🗑️</button></span></div>`;
      })
      .join('') || '<p class="m">Sin resultados.</p>';
}
function rStock() {
  const ic = r2(S.stock.reduce((a, s) => a + s.cantidad * s.precioCompra, 0)),
    iv = r2(S.stock.reduce((a, s) => a + s.cantidad * s.precioVenta, 0)),
    nb = S.stock.filter(s => s.cantidad <= (s.stockMinimo ?? 5)).length;
  return `<div class="row"><h3>Almacén</h3><span><button class="btn" onclick="fPacks()">📦 Packs</button> <button class="btn" onclick="listaCompra()">🛒 Compra${bajos().length ? ' (' + bajos().length + ')' : ''}</button> <button class="btn p" onclick="fStock()">+ Material</button></span></div><button class="btn p" style="width:100%;margin-top:8px" onclick="fCompra()">📥 Meter compra (factura o albarán)</button><button class="btn" style="width:100%;margin-top:8px" onclick="fSubir()">💲 Subir precios de venta (margen sobre compra)</button><input id="q" oninput="sl()" placeholder="🔍 Buscar material..." style="width:100%;margin:8px 0;padding:8px;border-radius:8px;border:1px solid var(--b);background:var(--c);color:var(--tx)">
 <label class="m" style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><input type="checkbox" ${sb ? 'checked' : ''} onchange="sb=this.checked;sl()"> ⚠️ Solo bajo mínimo (${nb})</label>
 <div class="card row"><span class="m">Invertido (compra)<br><b style="color:#fbbf24;font-size:16px">${f(ic)}</b></span><span class="m">Valor venta<br><b style="color:#34d399;font-size:16px">${f(iv)}</b></span></div><div class="card" id="sl"></div>`;
}

// Nombres con los que viene este material en las facturas (los recuerda «Meter compra»)
const stkAl = id => {
  const M = S.eanStk || {},
    seen = new Set();
  return Object.entries(M)
    .filter(([k, v]) => v && v.id == id)
    .map(([k, v]) => ({
      k,
      d: v.d || (k.startsWith('d:') ? k.slice(2) : ''),
      ean: k.startsWith('e:') ? k.slice(2) : '',
      fac: v.fac || 1
    }))
    .filter(x => {
      const z = x.d || x.ean;
      if (seen.has(z)) return false;
      seen.add(z);
      return true;
    });
};
function fAlias(id) {
  const s = stk(id);
  if (!s) return;
  let o = $('ov-al');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-al';
    document.body.appendChild(o);
  }
  const L = stkAl(id),
    byD = new Map();
  L.forEach(x => {
    const d = x.d || '(sin descripción)';
    if (!byD.has(d)) byD.set(d, []);
    byD.get(d).push(x);
  });
  o.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">🔗 ${esc(s.nombre)}</b><button type="button" class="btn p" data-a="x">Cerrar</button></div>
 <p class="m">Así viene en las facturas. Cuando metes una compra, estas líneas van solas a este material. Si alguna está mal, olvídala.</p>
 ${
   [...byD.entries()]
     .map(
       ([d, X]) =>
         `<div class="ln" style="align-items:center"><span>${esc(d)}<br><span class="m">${
           [
             ...new Set(
               Object.entries(S.eanStk || {})
                 .filter(([k, v]) => v && v.id == id && (v.d || '') === X[0].d && k.startsWith('e:'))
                 .map(([k]) => k.slice(2))
             )
           ]
             .map(e => 'Código ' + esc(e))
             .join(' · ') || 'Por el nombre'
         }${X[0].fac > 1 ? ` · cada unidad trae ${X[0].fac} ${esc(s.unidad)}` : ''}</span></span><span><button type="button" class="btn ko" data-d="${esc(d)}" aria-label="Olvidar">Olvidar</button></span></div>`
     )
     .join('') || '<p class="m">No recuerda ningún nombre.</p>'
 }</div>`;
  o.onclick = e => {
    if (e.target.closest('[data-a="x"]')) {
      o.remove();
      render();
      return;
    }
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const d = b.dataset.d;
    stkAl(id)
      .filter(x => (x.d || '(sin descripción)') === d)
      .forEach(x => {
        for (const [k, v] of Object.entries(S.eanStk))
          if (v && v.id == id && (k === x.k || (x.ean && k === 'e:' + x.ean) || ((v.d || '') === x.d && x.d)))
            delete S.eanStk[k];
      });
    save();
    fAlias(id);
  };
}
