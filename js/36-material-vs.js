/* ---------- material gastado frente a presupuestado ----------
   En una obra que viene de presupuesto: cada material presupuestado al lado de lo que llevas gastado (lo apuntado en
   el diario, órdenes de trabajo o la obra), lo que gastas sin estar presupuestado, y lo que te pasas en euros.
   Lo que gastas de más se puede pasar a la factura como extra (una sola vez: o.mvFac[clave] = cantidad ya pasada). */
const mvKey = (mid, nom) => (mid && stk(mid) ? 'm' + mid : 'n' + norm(nom || ''));
function matVs(o) {
  const p = o && o.presId && S.pres.find(x => x.id == o.presId);
  if (!p || !(p.lin || []).length) return null;
  const R = new Map(),
    un = s => (s && s.unidad && s.unidad !== 'unidades' ? s.unidad : 'u'),
    row = (k, nom, s) => {
      if (!R.has(k)) R.set(k, { k, nom, u: un(s), p: 0, g: 0, pv: 0, pc: 0, enP: false });
      return R.get(k);
    };
  p.lin.forEach(l => {
    const s = stk(l.mid),
      x = row(mvKey(l.mid, l.con || (s && s.nombre)), l.con || (s ? s.nombre : '(material)'), s);
    x.p = r2(x.p + (+l.cant || 0));
    x.pv = l.pv ?? (s ? s.precioVenta : 0) ?? 0;
    x.pc = s ? s.precioCompra || 0 : 0;
    x.enP = true;
  });
  S.mats
    .filter(m => m.obra == o.id)
    .forEach(m => {
      const s = stk(m.mid),
        x = row(mvKey(m.mid, m.nom), m.nom, s);
      x.g = r2(x.g + (+m.cant || 0));
      if (!x.enP) x.pv = m.pv || 0;
      if (m.pc) x.pc = m.pc;
    });
  const L = [...R.values()].map(x => {
    const ya = +((o.mvFac || {})[x.k] || 0),
      mas = r2(Math.max(0, x.g - x.p));
    return { ...x, mas, quedan: r2(Math.max(0, x.p - x.g)), ya, porFac: r2(Math.max(0, mas - ya)) };
  });
  const s = k => r2(L.reduce((a, x) => a + k(x), 0));
  return {
    L,
    totP: s(x => x.p * x.pv),
    totG: s(x => x.g * x.pv),
    costeG: s(x => x.g * x.pc),
    masE: s(x => x.mas * x.pv),
    quedanE: s(x => x.quedan * x.pv),
    porFac: s(x => x.porFac * x.pv),
    nPorFac: L.filter(x => x.porFac > 0).length
  };
}
const mvCant = n => String(r2(n)).replace('.', ',');
function rMatVs(o) {
  const V = matVs(o);
  if (!V) return '';
  const term = o.estado === 'Terminada',
    pc = V.totP ? Math.round((V.totG / V.totP) * 100) : 0,
    /* rojo solo si el total gastado pasa del presupuesto; naranja si te acercas (90 % o más) */
    over = V.totP > 0 && V.totG > V.totP + 0.005,
    cerca = !over && pc >= 90,
    col = over ? '#fb7185' : cerca ? '#fb923c' : '#34d399',
    est = x =>
      !x.enP
        ? `<span style="color:#38bdf8">no estaba en el presupuesto</span>`
        : x.mas > 0
          ? `<span style="color:#fb923c">${mvCant(x.mas)} ${esc(x.u)} más de lo previsto · ${f(x.mas * x.pv)}</span>`
          : x.g === 0
            ? `<span class="m">${term ? 'no se gastó' : 'sin gastar aún'}</span>`
            : x.quedan > 0
              ? `<span class="m">${term ? 'sobran' : 'quedan'} ${mvCant(x.quedan)} ${esc(x.u)}</span>`
              : `<span style="color:#34d399">justo</span>`,
    orden = x => (!x.enP ? 0 : x.mas > 0 ? 1 : x.g ? 2 : 3);
  const fil = [...V.L]
    .sort((a, b) => orden(a) - orden(b) || a.nom.localeCompare(b.nom))
    .map(
      x =>
        `<div class="ln mv"><span>${!x.enP ? '➕' : x.mas > 0 ? '🔸' : x.g && !x.quedan ? '✅' : '📦'} ${esc(x.nom)}<br>${est(x)}${x.ya ? ` <span class="tag">${mvCant(x.ya)} ya en factura</span>` : ''}</span><b style="white-space:nowrap">${mvCant(x.g)} <span class="m">/ ${mvCant(x.p)} ${esc(x.u)}</span></b></div>`
    )
    .join('');
  const msg = [
    V.masE > 0 ? `De más o fuera del presupuesto: <b>${f(V.masE)}</b>` : '',
    V.quedanE > 0 ? `${term ? 'Sobró' : 'Queda por gastar'}: ${f(V.quedanE)}` : ''
  ]
    .filter(Boolean)
    .join(' · ');
  return `<details class="chk" id="mv${o.id}"${ABR.has('v' + o.id) ? ' open' : ''} ontoggle="togDet('v${o.id}',this.open)"><summary>📦 Material gastado / presupuestado · <span style="color:${col}">${pc}%</span>${over ? ' <span class="tag" style="color:#fb7185">te pasas</span>' : cerca ? ' <span class="tag" style="color:#fb923c">cerca del límite</span>' : ''}</summary>
  <p class="m" style="margin:6px 0">Gastado ${f(V.totG)} de ${f(V.totP)} presupuestados (a precio de venta)${V.costeG ? ` · te ha costado ${f(V.costeG)}` : ''}. Cuenta lo que apuntas en el diario, en las órdenes de trabajo y en la obra.</p>
  <div style="height:8px;background:var(--b);border-radius:4px;overflow:hidden" role="img" aria-label="Material gastado: ${pc}%"><div style="width:${Math.min(100, pc)}%;height:100%;background:${col}"></div></div>
  ${msg ? `<p style="margin:8px 0 4px">${msg}</p>` : ''}
  ${fil}
  ${V.nPorFac && !o.fac ? `<button class="btn" style="width:100%;margin-top:8px" onclick="mvFac(${o.id})">🧾 Cobrar lo de más en la factura (${V.nPorFac})</button>` : ''}</details>`;
}
/* pasar a la factura lo gastado de más y lo que no estaba presupuestado */
function mvFac(oid) {
  const o = obra(oid),
    V = matVs(o);
  if (!V || flLk(o)) return;
  const L = V.L.filter(x => x.porFac > 0);
  if (!L.length) return toast('No hay material de más por cobrar', 1);
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<form class="box" style="max-width:520px"><b style="font-size:17px">🧾 Cobrar lo de más</b>
 <p class="m">Se añade a la factura como «Extra». Quita lo que no quieras cobrar o cambia cantidad y precio (sin IVA).</p>
 ${L.map(
   x => `<div class="card" style="margin:8px 0"><label style="display:flex;gap:8px;align-items:center;margin:0"><input type="checkbox" data-k="${esc(x.k)}" checked style="width:22px;height:22px"><b>${esc(x.nom)}</b></label><p class="m" style="margin:4px 0 0">${x.enP ? `Presupuestado ${mvCant(x.p)} · gastado ${mvCant(x.g)} ${esc(x.u)}` : 'No estaba en el presupuesto'}</p>
 <div style="display:flex;gap:10px"><div style="flex:1"><label>Cantidad (${esc(x.u)})</label><input data-c="${esc(x.k)}" type="number" inputmode="decimal" step="any" min="0" value="${x.porFac}"></div><div style="flex:1"><label>Precio unidad (€)</label><input data-p="${esc(x.k)}" type="number" inputmode="decimal" step="0.01" min="0" value="${r2(x.pv)}"></div></div></div>`
 ).join('')}
 <div class="row" style="margin-top:14px"><button type="button" class="btn" data-a="x">Cancelar</button><button class="btn p">Añadir a la factura</button></div></form>`;
  document.body.appendChild(ov);
  ov.querySelector('[data-a="x"]').onclick = () => ov.remove();
  ov.querySelector('form').onsubmit = ev => {
    ev.preventDefault();
    const q = (a, k) => [...ov.querySelectorAll(`[data-${a}]`)].find(i => i.dataset[a] === k);
    const sel = L.filter(x => q('k', x.k).checked)
      .map(x => ({ x, c: r2(+q('c', x.k).value || 0), p: r2(+q('p', x.k).value || 0) }))
      .filter(y => y.c > 0);
    if (!sel.length) return toast('No has marcado nada', 1);
    toCust(o);
    o.mvFac = o.mvFac || {};
    sel.forEach(({ x, c, p }) => {
      o.fl.push({ id: uid(), con: 'Extra: ' + x.nom, cant: c, pu: p, u: x.u === 'u' ? '' : x.u });
      o.mvFac[x.k] = r2(x.ya + c);
    });
    if (sel.some(y => !y.p)) toast('⚠️ Hay algún extra a 0 €: revisa el precio en la factura', 1);
    else toast(sel.length + ' extra(s) añadidos a la factura');
    ABR.add('f' + o.id);
    ov.remove();
    save();
    render();
  };
}
