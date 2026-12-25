/* ---------- parejas de checklists ----------
   Cada trabajo tiene su 1️⃣ presupuesto (en la visita: saca el presupuesto) y su 2️⃣ montaje y verificación (en la
   obra: saca el informe para el cliente). Las revisiones sacan defectos y el presupuesto de las reparaciones; su
   montaje es «Reparación de defectos y verificación».
   Al empezar un montaje desde la obra (o el presupuesto):
   - trae arriba «Lo presupuestado», una tarea por partida para marcarla Hecho o No aplica (y por qué);
   - si el presupuesto salió de una revisión, trae en su lugar «Defectos a corregir», con las medidas que fallaron
     para repetirlas;
   - copia los datos que ya apuntaste en la checklist de presupuesto (los puntos con el mismo texto). */

/* papel de una checklist: el suyo o el de su modelo (las de antes de la v69 no lo guardaban) */
const clRT = r => r.t || (S.clm.find(m => m.id == r.mid) || {}).t || '',
  clRPar = r => r.par || (S.clm.find(m => m.id == r.mid) || {}).par || '';
const clPresDe = lk => {
  const o = lk.k === 'obra' ? obra(lk.id) : null;
  return S.pres.find(x => x.id == (lk.k === 'pres' ? lk.id : o && o.presId)) || null;
};
/* modelo de montaje que toca proponer en una obra (o null si no hay pareja o ya está empezado) */
function clParDe(k, id) {
  const p = clPresDe({ k, id }),
    L = clDe(k, id);
  let par = '';
  if (p && (p.lin || []).some(l => l.rep)) par = 'def';
  else {
    const r = L.find(x => clRT(x) === 'pres' && clRPar(x));
    if (r) par = clRPar(r);
  }
  if (!par || L.some(x => clRT(x) === 'mont' && clRPar(x) === par)) return null;
  return S.clm.find(m => m.t === 'mont' && m.par === par) || null;
}
function clParBt(k, id) {
  const m = k === 'obra' ? clParDe(k, id) : null;
  return m
    ? `<button class="btn ok" style="width:100%;min-height:48px;margin-top:8px" onclick="usarCl(${m.id},{k:'obra',id:${id}})">▶ Empezar: ${esc(m.nombre)}</button>`
    : '';
}
/* lo que se trae al empezar el montaje */
function clTraer(r, lk) {
  const p = clPresDe(lk);
  if (!p) return;
  const P = (t, txt, x) => ({ id: uid(), t, txt, u: '', ref: '', ok: false, st: '', val: '', ...(x || {}) }),
    add = [],
    rep = (p.lin || []).filter(l => l.rep);
  if (rep.length) {
    const rv = S.clr.find(x => x.id == rep[0].rep);
    add.push(P('sec', 'Defectos a corregir'));
    add.push(
      P(
        'info',
        'Los defectos que entraron en el presupuesto P' +
          p.num +
          '. Márcalos Bien cuando estén corregidos. Si era una medida, apunta la nueva.'
      )
    );
    if (rv)
      add.push(
        P('dato', 'Informe de la revisión', {
          val: (rv.inum ? rv.inum + ' · ' : '') + fD(rv.ff || rv.f),
          yo: 0
        })
      );
    rep.forEach(l => {
      const v = S.clr.find(x => x.id == l.rep),
        d = v && v.pasos.find(x => x.id == l.def);
      add.push(
        P('check', d ? d.txt : l.con, {
          ref: 'Corregido: ' + l.con + (d && d.val && d.t !== 'medida' ? ' (estaba: ' + d.val + ')' : ''),
          yo: 0
        })
      );
      if (d && d.t === 'medida')
        add.push(
          P('medida', d.txt + ' (medida nueva)', {
            u: d.u || '',
            ref: d.ref || '',
            ...(d.mn != null ? { mn: d.mn } : {}),
            ...(d.mx != null ? { mx: d.mx } : {}),
            yo: 0
          })
        );
    });
  } else {
    const L = (p.lin || [])
      .map(l => {
        const s = stk(l.mid),
          nom = l.con || (s ? s.nombre : ''),
          ck = l.ckr && S.clr.find(x => x.id == l.ckr),
          cq = ck && ck.pasos.find(x => x.t === 'cant' && x.txt === l.con),
          u = s && s.unidad && s.unidad !== 'unidades' ? s.unidad : (cq && cq.u) || 'ud';
        return nom
          ? P('tarea', nom + ' · ' + nEs(l.cant) + ' ' + u, {
              pp: 1,
              yo: 1,
              imp: r2((+l.cant || 0) * (+(l.pv ?? (s ? s.precioVenta : 0)) || 0)),
              ...(l.tr && l.tr !== 'General' ? { ref: l.tr } : {})
            })
          : null;
      })
      .filter(Boolean);
    if (L.length) {
      add.push(P('sec', 'Lo presupuestado'));
      add.push(
        P(
          'info',
          'Lo que pusiste en el presupuesto P' +
            p.num +
            '. Márcalo Hecho según lo montas. Si algo no se hizo o cambió, márcalo No aplica y apunta por qué: así sabes qué cobrar de más o descontar antes de facturar.'
        )
      );
      add.push(...L);
    }
  }
  /* va después de los datos del principio */
  const i = r.pasos.findIndex((q, j) => j > 0 && q.t === 'sec');
  r.pasos.splice(i > 0 ? i : 0, 0, ...add);
  /* datos de la checklist de presupuesto */
  const r1 = S.clr.find(
    x =>
      x.id !== r.id &&
      clRT(x) === 'pres' &&
      (x.pres == p.id || (x.link && x.link.k === 'pres' && x.link.id == p.id))
  );
  if (r1)
    r.pasos.forEach(q => {
      if (q.val || !['dato', 'sel', 'medida'].includes(q.t)) return;
      const a = r1.pasos.find(z => z.t === q.t && z.val && norm(z.txt) === norm(q.txt));
      if (a) q.val = a.val;
    });
  r.desde = p.id;
}
/* obra de una checklist de montaje (la suya o la del presupuesto del que salió) */
const clObra = r =>
  (r.link && r.link.k === 'obra' && obra(r.link.id)) ||
  S.obras.find(o => o.presId && (o.presId == r.desde || o.presId == r.pres)) ||
  null;
/* lo que no se hizo, con su porqué (se cambia solo esto al escribir, para no mover el botón) */
function clPpNa(r) {
  const na = r.pasos.filter(p => p.pp && clSt(p) === 'na');
  return na.length
    ? `<div class="m" style="margin-top:6px">Cambios para revisar antes de facturar:</div>${na.map(p => `<div class="ln"><span>${esc(p.txt)}</span><span class="m">${esc(p.val || 'sin apuntar por qué')}</span></div>`).join('')}`
    : '';
}
/* resumen de lo presupuestado para la tarjeta del montaje */
function clPpRes(r) {
  const L = r.pasos.filter(p => p.pp);
  if (!L.length) return '';
  const h = L.filter(p => clSt(p) === 'ok').length,
    na = L.filter(p => clSt(p) === 'na'),
    o = clObra(r),
    aj = (r.ajFac || []).length;
  return `<div class="card" id="clpp" style="border-left:4px solid ${na.length ? '#e08a1e' : h === L.length ? '#34d399' : 'var(--b)'}"><b>📋 Lo presupuestado: ${h} de ${L.length} hecho</b><div id="clppna">${clPpNa(r)}</div>${aj ? `<p class="m" style="margin:6px 0 0">✔ Factura ajustada (${aj} línea${aj === 1 ? '' : 's'}).</p>` : ''}${
    o && !o.fac
      ? `<button class="btn${na.length && !aj ? ' p' : ''}" style="width:100%;margin-top:8px" onclick="clAjFac(${r.id})">🧾 Ajustar la factura (descuentos y extras)</button>`
      : ''
  }</div>`;
}
/* lleva a la factura de la obra los descuentos de lo que no se hizo y los extras */
function clAjFac(rid) {
  const r = S.clr.find(x => x.id == rid),
    o = r && clObra(r);
  if (!o) return toast('Esta checklist no va con ninguna obra', 1);
  if (o.fac) return toast('La obra ya tiene la factura ' + o.fac.num + ': usa «Rectificar factura»', 1);
  const na = r.pasos.filter(p => p.pp && clSt(p) === 'na' && !(r.ajFac || []).includes(p.id)),
    ov = document.createElement('div');
  ov.className = 'ov';
  const fila = () =>
    `<div class="card" data-x style="margin:8px 0"><label>Extra (concepto)</label><input data-xc placeholder="Ej: Metro de canaleta de más"><label>Importe sin IVA (€)</label><input data-xp type="number" inputmode="decimal" step="0.01" min="0" placeholder="0"></div>`;
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">🧾 Ajustar la factura</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
<p class="m">Lo que no se hizo se descuenta y los extras se suman. La factura de la obra pasa a personalizada: lo revisas antes de emitirla.</p>
${na.length ? '<label>Descontar lo que no se hizo</label>' + na.map(p => `<div class="card" style="margin:8px 0"><label style="display:flex;gap:8px;align-items:center;margin:0"><input type="checkbox" data-d="${p.id}" checked style="width:22px;height:22px"><b>${esc(p.txt)}</b></label>${p.val ? `<p class="m" style="margin:4px 0 0">${esc(p.val)}</p>` : ''}<label>Descuento sin IVA (€)</label><input data-dp="${p.id}" type="number" inputmode="decimal" step="0.01" min="0" value="${p.imp || ''}" placeholder="0"></div>`).join('') : '<p class="m">No hay partidas marcadas como «No aplica» por descontar.</p>'}
<div id="ajx">${fila()}</div><button type="button" class="btn" data-a="mas" style="width:100%">+ Otro extra</button>
<button type="button" class="btn ok" data-a="ok" style="width:100%;min-height:48px;margin-top:10px">Ajustar la factura</button></div>`;
  document.body.appendChild(ov);
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'x') return ov.remove();
    if (b.dataset.a === 'mas') return ov.querySelector('#ajx').insertAdjacentHTML('beforeend', fila());
    const D = na
        .filter(p => ov.querySelector(`[data-d="${p.id}"]`).checked)
        .map(p => [p, r2(clNum(ov.querySelector(`[data-dp="${p.id}"]`).value) || 0)])
        .filter(x => x[1] > 0),
      X = [...ov.querySelectorAll('[data-x]')]
        .map(c => [
          c.querySelector('[data-xc]').value.trim(),
          r2(clNum(c.querySelector('[data-xp]').value) || 0)
        ])
        .filter(x => x[0] && x[1] > 0);
    if (!D.length && !X.length) return toast('Pon algún descuento o extra con su importe', 1);
    toCust(o);
    D.forEach(([p, v]) =>
      o.fl.push({
        id: uid(),
        con: 'No realizado: ' + p.txt.replace(/ · [\d.,]+ \S+$/, ''),
        cant: 1,
        pu: -v,
        u: ''
      })
    );
    X.forEach(([c, v]) => o.fl.push({ id: uid(), con: 'Extra: ' + c, cant: 1, pu: v, u: '' }));
    r.ajFac = [...(r.ajFac || []), ...D.map(x => x[0].id)];
    if (!D.length) r.ajFac.push('x' + uid());
    save();
    ov.remove();
    toast(
      'Factura ajustada: ' +
        (D.length ? D.length + ' descuento(s)' : '') +
        (D.length && X.length ? ' y ' : '') +
        (X.length ? X.length + ' extra(s)' : '')
    );
    ABR.add('f' + o.id);
    verObra(o.id);
  };
}
