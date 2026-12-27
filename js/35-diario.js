/* ---------- diario de trabajo: lo que hago y gasto cada día en cada obra (para mí, no para el cliente) ----------
   No guarda nada aparte: las horas, materiales, desplazamientos y gastos van a la obra con la fecha del día,
   así la factura por administración, el balance y la rentabilidad siguen saliendo solos.
   S.dias guarda solo la nota del día; S.ayud los ayudantes (ch = lo que le pagas por hora, ph = lo que cobras). */
let DIA = null,
  diaSem = 8;
const AY = () => S.ayud || (S.ayud = []),
  DIAS = () => S.dias || (S.dias = []),
  ayF = id => AY().find(a => a.id == id);
const onom = o => (o ? o.nombre + (o.desc ? ' · ' + o.desc : '') : '(obra borrada)');
const DSEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaAct = oid => {
  let m = '';
  const t = x => {
    if (x.obra == oid && x.f > m) m = x.f;
  };
  S.horas.forEach(t);
  S.mats.forEach(t);
  DO().forEach(t);
  S.gobra.forEach(t);
  return m;
};
const diaObras = () =>
  S.obras
    .filter(o => o.estado !== 'Terminada')
    .map(o => [o, diaAct(o.id) || o.fecha || ''])
    .sort((a, b) => b[1].localeCompare(a[1]) || b[0].id - a[0].id)
    .map(x => x[0]);
const hTxt = h => String(r2(h)).replace('.', ',') + ' h';

// Horas: se apunta el total del día. Si ya había horas de ese día metidas desde la obra, se respetan.
const diaHs = (oid, f, ay) => S.horas.filter(h => h.obra == oid && h.f === f && (h.ay || 0) == (ay || 0));
const diaH = (oid, f, ay) => r2(diaHs(oid, f, ay).reduce((a, h) => a + h.h, 0));
// Precio de la hora de cada persona: el del día si ya hay horas; si no, el último usado en esta obra; si no, el de su ficha.
function diaPx(oid, f, ay) {
  ay = ay || 0;
  const L = diaHs(oid, f, ay),
    r = L.find(h => h.jd) || L[0],
    a = ay ? ayF(ay) : null,
    m = ((obra(oid) || {}).dph || {})[ay] || {};
  return {
    ph: r && r.ph != null ? r.ph : (m.ph ?? (a ? a.ph : S.emp.tarifa) ?? 0),
    ch: a ? (r && r.ch != null ? r.ch : (m.ch ?? a.ch ?? 0)) : 0
  };
}
function diaSetPx(oid, f, ay, k, v) {
  ay = ay || 0;
  v = Math.max(0, r2(+v || 0));
  const o = obra(oid);
  if (!o) return;
  diaHs(oid, f, ay).forEach(h => (h[k] = v));
  o.dph = o.dph || {};
  o.dph[ay] = { ...diaPx(oid, f, ay), ...(o.dph[ay] || {}), [k]: v };
  save();
}
function diaSetH(oid, f, ay, v) {
  v = Math.max(0, r2(+v || 0));
  const L = diaHs(oid, f, ay),
    rec = L.find(h => h.jd),
    otras = r2(L.filter(h => h !== rec).reduce((a, h) => a + h.h, 0)),
    need = r2(v - otras);
  if (need < 0)
    toast(
      `Ese día ya hay ${hTxt(otras)} apuntadas desde la obra. Para bajar de ahí, bórralas en la obra.`,
      1
    );
  if (need <= 0) {
    if (rec) S.horas = S.horas.filter(h => h !== rec);
  } else if (rec) rec.h = need;
  else {
    const a = ay ? ayF(ay) : null,
      o = obra(oid);
    const px = diaPx(oid, f, ay);
    S.horas.push({
      id: uid(),
      obra: oid,
      h: need,
      ph: px.ph,
      des: (a ? 'Mano de obra ayudante ' : 'Mano de obra ') + fD(f),
      f,
      jd: 1,
      ...((diaNota(oid, f) || {}).nf ? { nf: 1 } : {}),
      ...(a ? { ay: a.id, ch: px.ch } : {}),
      nc: !!(o && o.fac)
    });
  }
  save();
}

// Materiales del día (se descuentan del almacén)
const diaMs = (oid, f, mid) => S.mats.filter(m => m.obra == oid && m.f === f && m.mid == mid);
const diaQ = (oid, f, mid) => r2(diaMs(oid, f, mid).reduce((a, m) => a + m.cant, 0));
function diaSetQ(oid, f, mid, v) {
  const s = stk(mid);
  if (!s) return;
  const d = r2(Math.max(0, v) - diaQ(oid, f, mid));
  if (!d) return;
  const L = diaMs(oid, f, mid);
  if (d > 0) {
    if (L.length) L[0].cant = r2(L[0].cant + d);
    else
      S.mats.push({
        id: uid(),
        obra: oid,
        mid: s.id,
        nom: s.nombre,
        cant: d,
        pc: s.precioCompra,
        pv: s.precioVenta,
        ivaC: s.ivaC ?? 21,
        f
      });
  } else {
    let r = -d;
    for (let i = L.length - 1; i >= 0 && r > 0; i--) {
      const x = L[i],
        q = Math.min(r, x.cant);
      x.cant = r2(x.cant - q);
      r = r2(r - q);
      if (x.cant <= 0) S.mats = S.mats.filter(m => m !== x);
    }
  }
  s.cantidad = r2(s.cantidad - d);
  save();
}

const dspTxt = d =>
  d.u === 'km'
    ? `${String(d.cant).replace('.', ',')} km`
    : `${String(d.cant).replace('.', ',')} viaje${d.cant == 1 ? '' : 's'}`;
const diaNota = (oid, f) => DIAS().find(d => d.obra == oid && d.f === f);

// Ayudantes del día: solo salen los que ya tienen horas ese día en esa obra o los que añades en ese momento
const diaAyK = (oid, fe, id) => oid + '|' + fe + '|' + id;
const diaAyVis = (oid, fe) =>
  AY().filter(a => diaH(oid, fe, a.id) > 0 || ((DIA && DIA.ays) || []).includes(diaAyK(oid, fe, a.id)));
function diaAyAdd() {
  const { f: fe, oid } = DIA,
    vis = diaAyVis(oid, fe).map(a => a.id),
    L = AY().filter(a => !vis.includes(a.id)),
    show = id => {
      DIA.ays = [...(DIA.ays || []), diaAyK(oid, fe, id)];
      diaDraw();
    };
  const nuevo = () => {
    const n = AY().length;
    fAyud(null, () => {
      if (AY().length > n) show(AY()[AY().length - 1].id);
      else diaDraw();
    });
  };
  if (!L.length) return nuevo();
  form(
    '¿Quién te ha ayudado?',
    [
      {
        k: 'a',
        l: 'Ayudante',
        o: [...L.map(a => [a.id, a.nom + ' · le pagas ' + f(a.ch || 0) + '/h']), ['new', '+ Uno nuevo']]
      }
    ],
    d => {
      if (d.a === 'new') setTimeout(nuevo);
      else setTimeout(() => show(+d.a));
    }
  );
}
function fDia(f, oid) {
  DIA = { f: f || lhoy(), oid: oid || null, ays: [] };
  if (!DIA.oid) {
    const L = diaObras();
    if (L.length === 1) DIA.oid = L[0].id;
  }
  let o = $('ov-dia');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-dia';
    document.body.appendChild(o);
    o.addEventListener('click', diaCl);
    o.addEventListener('change', diaCh);
    o.addEventListener('input', diaIn);
  }
  diaDraw();
}
function diaDraw() {
  const o = $('ov-dia');
  if (!o || !DIA) return;
  const { f: fe, oid } = DIA,
    ob = oid && obra(oid),
    L = diaObras().filter(x => !x.emc),
    top = L.slice(0, 5);
  if (ob && !ob.emc && !top.includes(ob)) top.unshift(ob);
  const mas = S.obras.filter(x => !x.emc && !top.includes(x) && (x.estado !== 'Terminada' || x.id == oid));
  let body = '';
  if (!S.obras.length && !EMC().length)
    body =
      '<p class="m" style="margin:14px 0">Aún no tienes obras. Crea una obra o acepta un presupuesto para empezar a apuntar.</p>';
  else if (!ob)
    body = `<p class="m" style="margin:14px 0">Elige la obra${EMC().length ? ' o la empresa' : ''} de arriba.</p>`;
  else {
    const pInp = (k, ay, v, lb) =>
      `<label class="m" style="display:inline-flex;align-items:center;gap:6px;margin:0;font-size:14px;white-space:nowrap">${lb}<input type="number" inputmode="decimal" step="0.5" min="0" data-k="${k}" data-ay="${ay || 0}" value="${v}" aria-label="${lb} por hora" style="width:64px;padding:6px 4px;text-align:center;margin:0">€/h</label>`;
    const hrow = (nm, ay, sub) => {
      const v = diaH(oid, fe, ay),
        px = diaPx(oid, fe, ay);
      const pr =
        (ay ? pInp('ch', ay, px.ch, 'Le pagas') : '') +
        (ob.pres > 0 ? '' : pInp('ph', ay, px.ph, ay ? 'Cobras' : 'Tu hora'));
      return `<div class="ln" style="align-items:center;flex-wrap:wrap;row-gap:8px"><span><b>${esc(nm)}</b>${sub ? ` <span class="m">${sub}</span>` : ''}</span><span><button type="button" class="btn" data-a="h-" data-ay="${ay || 0}" aria-label="Media hora menos" style="${cBtn}">−½</button><input type="number" inputmode="decimal" step="0.5" min="0" data-k="h" data-ay="${ay || 0}" value="${v || ''}" placeholder="0" aria-label="Horas de ${esc(nm)}" style="${cInp}"><button type="button" class="btn p" data-a="h+" data-ay="${ay || 0}" aria-label="Media hora más" style="${cBtn}">+½</button></span>${pr ? `<div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:8px 16px">${pr}</div>` : ''}</div>`;
    };
    const ms = S.mats.filter(m => m.obra == oid && m.f === fe),
      ds = DO().filter(d => d.obra == oid && d.f === fe),
      gs = S.gobra.filter(g => g.obra == oid && g.f === fe),
      m = ob.dmem;
    const hy = diaH(oid, fe, 0),
      ha = r2(AY().reduce((a, x) => a + diaH(oid, fe, x.id), 0)),
      cm = r2(ms.reduce((a, x) => a + x.cant * x.pc, 0)),
      cd = r2(ds.reduce((a, x) => a + x.cant * x.pu, 0)),
      cg = r2(gs.reduce((a, x) => a + x.imp, 0)),
      HS = S.horas.filter(h => h.obra == oid && h.f === fe),
      ca = r2(HS.filter(h => h.ay).reduce((a, h) => a + h.h * (h.ch || 0), 0)),
      mo = r2(HS.filter(h => !h.nf).reduce((a, h) => a + h.h * (h.ph || 0), 0));
    const sec = (t, html) => `<div class="card" style="margin:10px 0;padding:12px"><b>${t}</b>${html}</div>`;
    const prev = !hy && !ha && !ds.length && diaPrev(oid, fe),
      dn = diaNota(oid, fe) || {};
    body =
      diaPresCard(ob) +
      (prev
        ? `<button type="button" class="btn p" data-a="igual" data-p="${prev}" style="width:100%;margin-top:10px;text-align:left;line-height:1.35">🔁 Igual que el ${DSEM[new Date(prev + 'T12:00').getDay()]} ${esc(fD(prev))}<br><span style="font-weight:400;font-size:13px">${esc(diaPrevTxt(oid, prev))}</span></button>`
        : '') +
      sec(
        '⏱️ Horas del día',
        hrow('Yo', 0, ob.pres > 0 ? '· la mano de obra va en el presupuesto' : '') +
          diaEmc(ob, fe, dn) +
          diaAyVis(oid, fe)
            .map(a => hrow(a.nom, a.id, '· ayudante'))
            .join('') +
          `<button type="button" class="lnk" data-a="ay" style="color:#38bdf8;padding:8px 0 0">+ ${diaAyVis(oid, fe).length ? 'Otro ayudante' : 'Añadir ayudante'}</button>${ob.pres > 0 ? '' : `<label class="m" style="display:flex;gap:10px;align-items:center;margin:8px 0 0;cursor:pointer"><input type="checkbox" data-k="nf"${dn.nf ? ' checked' : ''} style="width:22px;height:22px;flex-shrink:0">Estas horas no se cobran (visita, garantía, repaso)</label>`}`
      ) +
      sec(
        '📦 Materiales gastados',
        (ms
          .map(x => {
            const s = stk(x.mid);
            return `<div class="ln" style="align-items:center"><span>${esc(x.nom)}<br><span class="m">${String(x.cant).replace('.', ',')} ${esc(s ? s.unidad || '' : '')} · coste ${f(x.cant * x.pc)}${x.mid == null ? ' · comprado aparte' : ''}</span></span><span><button type="button" class="btn ko" data-a="mrm" data-id="${x.id}" aria-label="Quitar ${esc(x.nom)}">✕</button></span></div>`;
          })
          .join('') || '<p class="m" style="margin:6px 0">Nada todavía.</p>') +
          `<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn p" data-a="mat" style="flex:1">+ Del almacén</button><button type="button" class="btn" data-a="pack" style="flex:1">📦 Pack</button></div><button type="button" class="btn" data-a="libre" style="width:100%;margin-top:8px">+ Comprado aparte (no está en el almacén)</button><button type="button" class="btn" data-a="foto" style="width:100%;margin-top:8px">📷 Hacer foto en esta obra${fotDe('o', DIA.oid).length ? ' (' + fotDe('o', DIA.oid).length + ' fotos)' : ''}</button>`
      ) +
      sec(
        '🚗 Desplazamiento',
        ds
          .map(
            d =>
              `<div class="ln" style="align-items:center"><span>${esc(d.con)}<br><span class="m">${dspTxt(d)} × ${f(d.pu)} = ${f(d.cant * d.pu)}</span></span><span><button type="button" class="btn ko" data-a="drm" data-id="${d.id}" aria-label="Quitar desplazamiento">✕</button></span></div>`
          )
          .join('') +
          `<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">${m ? `<button type="button" class="btn p" data-a="desp" style="flex:2">🚗 ${m.u === 'km' ? 'Ida y vuelta · ' + dspTxt(m) : dspTxt(m) + ' · ' + f(m.cant * m.pu)}</button><button type="button" class="btn" data-a="desp2" style="flex:1">Otro</button>` : '<button type="button" class="btn p" data-a="desp2" style="flex:1">+ Desplazamiento</button>'}</div>${m ? '' : '<p class="m" style="margin:6px 0 0">La primera vez pones los km o el viaje; luego queda guardado para esta obra y es un toque.</p>'}`
      ) +
      sec(
        '🧾 Otros gastos',
        gs
          .map(
            g =>
              `<div class="ln" style="align-items:center"><span>${esc(g.con)}<br><span class="m">${f(g.imp)} sin IVA</span></span><span><button type="button" class="btn ko" data-a="grm" data-id="${g.id}" aria-label="Quitar gasto">✕</button></span></div>`
          )
          .join('') +
          `<button type="button" class="btn" data-a="gasto" style="width:100%;margin-top:8px">+ Gasto (parking, comida, compra en tienda…)</button>`
      ) +
      sec(
        '📝 Nota del día',
        `<textarea data-k="nota" rows="2" placeholder="Ej: falta pasar el cable de la cocina" style="width:100%;margin-top:6px">${esc((diaNota(oid, fe) || {}).nota || '')}</textarea>`
      ) +
      `<div class="card" style="margin:10px 0;padding:12px" id="dia-res"><b>Este día en esta obra</b><p class="m" style="margin:6px 0 0">${[hy && 'Yo ' + hTxt(hy) + (dn.nf ? ' (no se cobran)' : ''), ha && 'ayudante ' + hTxt(ha) + (ca ? ' (le pagas ' + f(ca) + ')' : ''), !(ob.pres > 0) && mo && 'mano de obra a cobrar ' + f(mo), cm && 'materiales ' + f(cm), cd && 'desplazamiento ' + f(cd), cg && 'gastos ' + f(cg)].filter(Boolean).join(' · ') || 'Nada apuntado todavía.'}</p></div>`;
  }
  o.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">📒 Apuntar el día</b><button type="button" class="btn p" data-a="x">Hecho</button></div>
 <label>Día</label><input type="date" data-k="f" value="${esc(fe)}"><span class="m">${DSEM[new Date(fe + 'T12:00').getDay()]}${fe === lhoy() ? ' · hoy' : ''}</span>
 ${top.length ? `<label>Obra</label><div style="display:flex;flex-wrap:wrap;gap:6px">${top.map(x => `<button type="button" class="btn${x.id == oid ? ' p' : ''}" data-a="ob" data-id="${x.id}" style="max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.nombre)}${x.desc ? ' · ' + esc(x.desc) : ''}</button>`).join('')}</div>` : ''}
 ${mas.length ? `<select data-k="ob" aria-label="Otra obra" style="margin-top:6px"><option value="">Otra obra…</option>${mas.map(x => `<option value="${x.id}">${esc(onom(x))}${x.estado === 'Terminada' ? ' (terminada)' : ''}</option>`).join('')}</select>` : ''}
 ${
   EMC().length
     ? `<label>O una empresa que te contrata por horas</label><div style="display:flex;flex-wrap:wrap;gap:6px">${EMC()
         .map(
           e =>
             `<button type="button" class="btn${ob && ob.emc == e.id ? ' p' : ''}" data-a="emc" data-id="${e.id}">🏢 ${esc(e.nom)}</button>`
         )
         .join(
           ''
         )}</div>${ob && ob.emc ? `<p class="m" style="margin:6px 0 0">Va al mes de ${esc(mesTxt(ob.mes))}: parte de horas y factura en «Empresas».</p>` : ''}`
     : ''
 }
 ${body}
 ${ob ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button type="button" class="btn" data-a="otra" style="flex:1">➕ Otra obra este día</button><button type="button" class="btn" data-a="pcl" style="flex:1">📝 Sacar el parte de este día</button></div>` : ''}</div>`;
}
function diaCl(e) {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a,
    { f: fe, oid } = DIA;
  if (a === 'x') {
    $('ov-dia').remove();
    DIA = null;
    render();
    return;
  }
  if (a === 'ob') {
    DIA.oid = +b.dataset.id;
    diaDraw();
    return;
  }
  if (a === 'emc') {
    DIA.oid = emObra(+b.dataset.id, fe).id;
    save();
    diaDraw();
    return;
  }
  if (a === 'otra') {
    DIA.oid = null;
    diaDraw();
    return;
  }
  if (a === 'h+' || a === 'h-') {
    const ay = +b.dataset.ay;
    diaSetH(oid, fe, ay, diaH(oid, fe, ay) + (a === 'h+' ? 0.5 : -0.5));
    diaDraw();
    return;
  }
  if (a === 'ay') return diaAyAdd();
  if (a === 'mat') return diaMatPick();
  if (a === 'libre') return diaLibre();
  if (a === 'foto') return fotNueva('o', DIA.oid, 1);
  if (a === 'igual') {
    const pv = b.dataset.p;
    [0, ...AY().map(x => x.id)].forEach(ay => {
      const h = diaH(oid, pv, ay);
      if (h) diaSetH(oid, fe, ay, h);
    });
    DO()
      .filter(d => d.obra == oid && d.f === pv)
      .forEach(d => DO().push({ id: uid(), obra: oid, con: d.con, u: d.u, cant: d.cant, pu: d.pu, f: fe }));
    save();
    diaDraw();
    toast('Copiado: revisa y cambia lo que sea distinto');
    return;
  }
  if (a === 'pack') return diaPack();
  if (a === 'mrm') {
    const m = S.mats.find(x => x.id == b.dataset.id);
    if (!m) return;
    if (m.mid != null && stk(m.mid)) diaSetQ(oid, fe, m.mid, diaQ(oid, fe, m.mid) - m.cant);
    else {
      S.mats = S.mats.filter(x => x !== m);
      save();
    }
    diaDraw();
    return;
  }
  if (a === 'desp') {
    const m = obra(oid).dmem;
    DO().push({
      id: uid(),
      obra: oid,
      con: m.con || 'Desplazamiento',
      u: m.u,
      cant: m.cant,
      pu: m.pu,
      f: fe
    });
    save();
    diaDraw();
    return;
  }
  if (a === 'desp2') return diaDespF();
  if (a === 'drm') {
    S.dobra = DO().filter(x => x.id != b.dataset.id);
    save();
    diaDraw();
    return;
  }
  if (a === 'gasto')
    return form(
      'Gasto del día',
      [
        { k: 'con', l: 'Concepto (ej: parking, comida, material comprado en tienda)', r: 1 },
        { k: 'imp', l: 'Importe sin IVA', t: 'number', r: 1 },
        { k: 'iva', l: 'IVA de la compra %', o: [21, 10, 4, 0], v: 21 }
      ],
      d => {
        if (!(+d.imp > 0)) return false;
        S.gobra.push({ id: uid(), obra: oid, con: d.con, imp: +d.imp, iva: +d.iva, f: fe });
        setTimeout(diaDraw);
      }
    );
  if (a === 'grm') {
    S.gobra = S.gobra.filter(x => x.id != b.dataset.id);
    save();
    diaDraw();
    return;
  }
  if (a === 'pcl') {
    /* el parte sale solo de lo apuntado este día (horas, materiales, checklist, tareas y fotos) */
    $('ov-dia').remove();
    pclDia(oid, fe);
  }
}
function diaCh(e) {
  const t = e.target,
    k = t.dataset.k;
  if (!k || !DIA) return;
  if (k === 'f') {
    if (t.value) {
      DIA.f = t.value;
      const ob = DIA.oid && obra(DIA.oid);
      if (ob && ob.emc && ob.mes !== t.value.slice(0, 7)) {
        DIA.oid = emObra(ob.emc, t.value).id;
        save();
      }
      diaDraw();
    }
    return;
  }
  if (k === 'lug' || k === 'he' || k === 'hs') {
    diaNotaSet(DIA.oid, DIA.f, k, String(t.value || '').trim());
    if (k !== 'lug') {
      const n = diaNota(DIA.oid, DIA.f) || {},
        m = pclMin(n.he, n.hs);
      if (m > 0 && !diaH(DIA.oid, DIA.f, 0)) diaSetH(DIA.oid, DIA.f, 0, Math.round(m / 15) / 4);
    }
    diaDraw();
    return;
  }
  if (k === 'hx') {
    const e = emcF((obra(DIA.oid) || {}).emc);
    if (e) diaSetPx(DIA.oid, DIA.f, 0, 'ph', t.checked ? e.phx : e.ph);
    diaDraw();
    return;
  }
  if (k === 'ob') {
    if (t.value) {
      DIA.oid = +t.value;
      diaDraw();
    }
    return;
  }
  if (k === 'nf') {
    diaNoCobra(DIA.oid, DIA.f, t.checked);
    diaDraw();
    return;
  }
  if (k === 'ph' || k === 'ch') {
    diaSetPx(DIA.oid, DIA.f, +t.dataset.ay, k, String(t.value).replace(',', '.'));
    diaDraw();
    return;
  }
  if (k === 'h') {
    diaSetH(DIA.oid, DIA.f, +t.dataset.ay, +String(t.value).replace(',', '.') || 0);
    diaDraw();
  }
}
function diaIn(e) {
  const t = e.target;
  if (t.dataset.k !== 'nota' || !DIA) return;
  const { f: fe, oid } = DIA,
    v = t.value;
  let n = diaNota(oid, fe);
  if (!n) {
    if (!v.trim()) return;
    n = { id: uid(), obra: oid, f: fe, nota: '' };
    DIAS().push(n);
  }
  n.nota = v;
  if (diaNotaVac(n)) S.dias = DIAS().filter(x => x !== n);
  save();
}
function diaDespF() {
  const { f: fe, oid } = DIA,
    o = obra(oid),
    m = o.dmem,
    d0 = m || S.emp.dp || { u: 'km', pu: '' };
  form(
    'Desplazamiento a esta obra',
    [
      {
        k: 'u',
        l: 'Se cuenta por',
        o: [
          ['km', 'Kilómetros'],
          ['viaje', 'Viaje (precio fijo)']
        ],
        v: d0.u
      },
      {
        k: 'c',
        l: 'Cantidad: km de ida y vuelta, o número de viajes',
        t: 'number',
        v: m ? m.cant : d0.u === 'viaje' ? 1 : '',
        r: 1
      },
      { k: 'pu', l: 'Precio por km o por viaje (€)', t: 'number', v: d0.pu, r: 1 },
      { k: 'con', l: 'Concepto', v: (m && m.con) || 'Desplazamiento', r: 1 }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      const x = { con: d.con, u: d.u, cant: +d.c, pu: +d.pu || 0 };
      o.dmem = x;
      S.emp.dp = { u: d.u, pu: x.pu };
      DO().push({ id: uid(), obra: oid, ...x, f: fe });
      setTimeout(diaDraw);
    }
  );
}
function diaPack() {
  const { f: fe, oid } = DIA;
  if (!S.packs.length) return toast('No tienes packs. Créalos en Almacén → Packs', 1);
  form(
    'Añadir un pack',
    [
      { k: 'p', l: 'Pack', o: S.packs.map(p => [p.id, p.nombre]) },
      { k: 'k', l: 'Cuántos', t: 'number', v: 1, r: 1 }
    ],
    d => {
      const pk = S.packs.find(x => x.id == d.p),
        k = +d.k > 0 ? +d.k : 1;
      if (!pk) return false;
      let h = 0;
      pk.items.forEach(it => {
        const c = r2(it.cant * k);
        if (it.hr) {
          h = r2(h + c);
          return;
        }
        if (it.mid != null) {
          if (stk(it.mid)) diaSetQ(oid, fe, it.mid, diaQ(oid, fe, it.mid) + c);
        } else
          S.mats.push({
            id: uid(),
            obra: oid,
            mid: null,
            nom: it.con,
            cant: c,
            pc: 0,
            pv: it.pv || 0,
            ivaC: 21,
            f: fe
          });
      });
      if (h)
        setTimeout(
          () => toast(`Las ${hTxt(h)} del pack no se apuntan solas: pon arriba las horas reales del día.`),
          50
        );
      setTimeout(diaDraw);
    }
  );
}
function diaMatPick() {
  const { f: fe, oid } = DIA;
  if (!S.stock.length) return toast('Añade material al almacén', 1);
  const o = document.createElement('div');
  let solo = false;
  o.className = 'ov';
  o.innerHTML = `<div class="box" style="max-width:560px;padding:0;display:flex;flex-direction:column;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px)">
 <div style="padding:14px 16px 10px;border-bottom:1px solid var(--b)"><div class="row"><b style="font-size:17px">📦 Materiales del ${esc(fD(fe))}</b><button type="button" class="btn p" data-x>Hecho</button></div>
 <div class="m" style="margin:4px 0 8px">${esc(onom(obra(oid)))} · toca + / − o escribe. Se descuenta del almacén.</div>
 <input id="dmq" placeholder="🔍 Buscar material..." autocomplete="off"><button type="button" class="btn" id="dms" style="margin-top:8px">Ver solo los de este día</button></div><div id="dml" style="overflow:auto;flex:1;padding:4px 16px"></div></div>`;
  const row = s => {
    const q = diaQ(oid, fe, s.id);
    return `<div class="ln" data-id="${s.id}" style="align-items:center;${q > 0 ? 'background:#04785722' : ''}"><span>${esc(s.nombre)}<br><span class="m">quedan ${s.cantidad} ${esc(s.unidad || '')}</span></span><span><button type="button" class="btn" data-q="-" aria-label="Quitar uno" style="${cBtn}">−</button><input type="number" inputmode="decimal" step="any" min="0" data-v value="${q}" aria-label="Cantidad" style="${cInp}"><button type="button" class="btn p" data-q="+" aria-label="Añadir uno" style="${cBtn}">+</button></span></div>`;
  };
  const draw = () => {
    const w = norm(o.querySelector('#dmq').value).split(/\s+/).filter(Boolean),
      L = S.stock
        .filter(s => w.every(x => norm(s.nombre).includes(x)) && (!solo || diaQ(oid, fe, s.id) > 0))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
    o.querySelector('#dml').innerHTML =
      L.map(row).join('') || '<p class="m" style="padding:12px 0">Sin resultados</p>';
  };
  o.onclick = e => {
    if (e.target.closest('[data-x]')) {
      o.remove();
      diaDraw();
      return;
    }
    const b = e.target.closest('[data-q]');
    if (!b) return;
    const ln = b.closest('.ln'),
      id = +ln.dataset.id;
    diaSetQ(oid, fe, id, diaQ(oid, fe, id) + (b.dataset.q === '+' ? 1 : -1));
    ln.outerHTML = row(stk(id));
  };
  o.onchange = e => {
    const i = e.target.closest('[data-v]');
    if (!i) return;
    const ln = i.closest('.ln'),
      id = +ln.dataset.id;
    diaSetQ(oid, fe, id, +String(i.value).replace(',', '.') || 0);
    ln.outerHTML = row(stk(id));
  };
  document.body.appendChild(o);
  draw();
  o.querySelector('#dmq').oninput = draw;
  o.querySelector('#dms').onclick = e => {
    solo = !solo;
    e.target.textContent = solo ? 'Ver todos los materiales' : 'Ver solo los de este día';
    draw();
  };
}

// Último día anterior con horas en esta obra (para «Igual que…»)
const diaPrev = (oid, fe) =>
  S.horas.filter(h => h.obra == oid && h.f && h.f < fe).reduce((m, h) => (h.f > m ? h.f : m), '');
const diaPrevTxt = (oid, pv) =>
  [
    diaH(oid, pv, 0) && 'Yo ' + hTxt(diaH(oid, pv, 0)),
    ...AY().map(a => diaH(oid, pv, a.id) && a.nom + ' ' + hTxt(diaH(oid, pv, a.id))),
    ...DO()
      .filter(d => d.obra == oid && d.f === pv)
      .map(d => '🚗 ' + dspTxt(d))
  ]
    .filter(Boolean)
    .join(' · ');
// Horas que no se cobran: se marca el día de esa obra (las horas siguen contando para ti, pero no van a la factura)
const diaNotaVac = n => !String(n.nota || '').trim() && !n.nf && !n.lug && !n.he && !n.hs;
function diaNotaSet(oid, fe, k, v) {
  let n = diaNota(oid, fe);
  if (!n) {
    if (!v) return;
    n = { id: uid(), obra: oid, f: fe, nota: '' };
    DIAS().push(n);
  }
  if (v) n[k] = v;
  else delete n[k];
  if (diaNotaVac(n)) S.dias = DIAS().filter(x => x !== n);
  save();
}
/* empresa por horas: dónde has estado, entrada y salida, y hora extra o festivo */
function diaEmc(ob, fe, dn) {
  const e = ob && ob.emc && emcF(ob.emc);
  if (!e) return '';
  const ids = S.obras.filter(o => o.emc == e.id).map(o => o.id),
    lugs = [
      ...new Set(
        DIAS()
          .filter(d => ids.includes(d.obra) && d.lug)
          .map(d => d.lug)
      )
    ].slice(-15),
    tm = (k, l) =>
      `<div style="flex:1;min-width:92px"><label class="m" style="margin:0;font-size:13px">${l}</label><input type="time" data-k="${k}" value="${esc(dn[k] || '')}" style="margin:0"></div>`,
    ex = +e.phx > 0 && +e.phx !== +e.ph;
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><div style="flex:2 1 100%"><label class="m" style="margin:0;font-size:13px">Dónde has estado (su obra, nave, cliente…)</label><input data-k="lug" list="dl-lug" autocomplete="off" value="${esc(dn.lug || '')}" placeholder="Ej: Nave de Alcalá" style="margin:0"><datalist id="dl-lug">${lugs.map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist></div>${tm('he', 'Entrada')}${tm('hs', 'Salida')}</div><p class="m" style="margin:4px 0 0;font-size:13px">Con entrada y salida, si no has puesto horas se calculan solas. Salen en el parte del mes.</p>${ex ? `<label class="m" style="display:flex;gap:10px;align-items:center;margin:8px 0 0;cursor:pointer"><input type="checkbox" data-k="hx"${diaPx(ob.id, fe, 0).ph == +e.phx ? ' checked' : ''} style="width:22px;height:22px;flex-shrink:0">Horas extra o festivo (${f(+e.phx)}/h)</label>` : ''}`;
}
function diaNoCobra(oid, fe, v) {
  let n = diaNota(oid, fe);
  if (!n) {
    if (!v) return;
    n = { id: uid(), obra: oid, f: fe, nota: '' };
    DIAS().push(n);
  }
  if (v) n.nf = 1;
  else {
    delete n.nf;
    if (diaNotaVac(n)) S.dias = DIAS().filter(x => x !== n);
  }
  S.horas.forEach(h => {
    if (h.obra == oid && h.f === fe && h.jd) {
      if (v) h.nf = 1;
      else delete h.nf;
    }
  });
  save();
}
// Material comprado aparte (en la tienda, para esta obra): va a la obra con su precio, sin pasar por el almacén
function diaLibre() {
  const { f: fe, oid } = DIA,
    mg = S.cmpMg ?? 30;
  form(
    'Material comprado aparte',
    [
      { k: 'nom', l: 'Material', r: 1 },
      { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 },
      { k: 'pc', l: 'Precio de compra por unidad sin IVA', t: 'number', r: 1 },
      { k: 'pv', l: `Precio de venta por unidad sin IVA (vacío = compra + ${mg}%)`, t: 'number' },
      { k: 'iva', l: 'IVA de la compra %', o: [21, 10, 4, 0], v: 21 }
    ],
    d => {
      const c = +d.c,
        pc = +d.pc || 0;
      if (!(c > 0) || !String(d.nom).trim()) return false;
      S.mats.push({
        id: uid(),
        obra: oid,
        mid: null,
        nom: String(d.nom).trim(),
        cant: c,
        pc,
        pv: d.pv !== '' && d.pv != null ? +d.pv || 0 : r2(pc * (1 + mg / 100)),
        ivaC: +d.iva,
        f: fe
      });
      setTimeout(diaDraw);
    }
  );
}
// Cómo va la obra contra su presupuesto (materiales a precio de venta, como en el presupuesto)
function diaPresCard(ob) {
  if (!(ob.pres > 0)) return '';
  const p = S.pres.find(x => x.id == ob.presId);
  if (!p) return '';
  const hP = r2((p.hl || []).reduce((a, x) => a + x.h, 0)),
    mP = r2(
      (p.lin || []).reduce((a, l) => {
        const s = stk(l.mid);
        return a + l.cant * (l.pv ?? (s ? s.precioVenta : 0));
      }, 0)
    ),
    gP = r2((p.gl || []).reduce((a, x) => a + (x.desp ? x.cant * x.pu : x.imp), 0));
  const hR = r2(S.horas.filter(h => h.obra == ob.id).reduce((a, h) => a + h.h, 0)),
    mR = r2(S.mats.filter(m => m.obra == ob.id).reduce((a, m) => a + m.cant * m.pv, 0)),
    gR = r2(
      S.gobra.filter(g => g.obra == ob.id).reduce((a, g) => a + g.imp, 0) +
        DO()
          .filter(d => d.obra == ob.id)
          .reduce((a, d) => a + d.cant * d.pu, 0)
    );
  const bar = (nm, r, pr, fm) => {
    if (!pr && !r) return '';
    const pc = pr ? Math.round((r / pr) * 100) : 999,
      col = pc > 100 ? '#fb7185' : pc >= 90 ? '#fbbf24' : '#34d399';
    return `<div style="margin-top:8px"><div class="row" style="font-size:14px"><span>${nm}</span><span style="color:${col}">${fm(r)} de ${fm(pr)}${pr ? ` · ${pc}%` : ''}</span></div><div style="height:8px;background:var(--b);border-radius:4px;overflow:hidden;margin-top:4px" role="img" aria-label="${nm}: ${pr ? pc + '%' : 'sin presupuestar'}"><div style="width:${Math.min(100, pr ? pc : 100)}%;height:100%;background:${col}"></div></div>${r > pr && pr ? `<div class="m" style="color:#fb7185;font-size:13px;margin-top:2px">Te pasas ${fm(r2(r - pr))}</div>` : ''}</div>`;
  };
  return `<div class="card" style="margin:10px 0;padding:12px"><b>📊 Cómo vas en esta obra</b><span class="m"> · presupuesto ${f(ob.pres)}</span>${bar('⏱️ Horas (tú y ayudantes)', hR, hP, hTxt)}${bar('📦 Material (a precio de venta)', mR, mP, f)}${bar('🚗 Desplazamientos y otros', gR, gP, f)}${diaMasTxt(ob)}</div>`;
}
/* materiales en los que ya te pasas de lo presupuestado (detalle en la obra: «Material gastado / presupuestado») */
function diaMasTxt(ob) {
  const V = typeof matVs === 'function' && matVs(ob),
    L = V ? V.L.filter(x => x.enP && x.mas > 0) : [];
  return L.length
    ? `<p class="m" style="color:#fb923c;font-size:13px;margin:8px 0 0">🔸 Más de lo previsto en: ${L.map(x => esc(x.nom) + ' (+' + mvCant(x.mas) + ' ' + esc(x.u) + ')').join(', ')}</p>`
    : '';
}
// Aviso en Inicio por la tarde si hoy no has apuntado nada
let diaHora = () => new Date().getHours();
function rDiaAviso() {
  const d = lhoy();
  if (diaHora() < 16 || new Date(d + 'T12:00').getDay() === 0 || !S.obras.some(o => o.estado !== 'Terminada'))
    return '';
  if (S.horas.some(h => h.f === d) || DIAS().some(x => x.f === d)) return '';
  try {
    if (localStorage.getItem('diaNo') === d) return '';
  } catch (_) {}
  return `<div class="card" id="dia-aviso" style="box-shadow:inset 4px 0 0 #38bdf8"><b>📒 ¿Apuntas el día?</b><p class="m" style="margin:4px 0 8px">Hoy todavía no has apuntado horas en ninguna obra.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn p" style="flex:1" onclick="fDia()">Apuntar ahora</button><button class="btn" style="flex:1" onclick="diaNoHoy()">Hoy no he trabajado</button></div></div>`;
}
const diaNoHoy = () => {
  try {
    localStorage.setItem('diaNo', lhoy());
  } catch (_) {}
  render();
};
// Cuenta del ayudante: lo que ha ganado con sus horas menos lo que ya le has pagado
const AYP = () => S.aypag || (S.aypag = []);
/* horas que le cuentan cada día: su jornada si la apuntó en su página; si no, las de los partes/diario */
function ayPagoDias(id) {
  const a = ayF(id) || {},
    J = a.jor || {},
    D = {};
  S.horas
    .filter(h => h.ay == id)
    .forEach(h => {
      const x = (D[h.f] = D[h.f] || { f: h.f, h: 0, e: 0, ch: h.ch });
      x.h += h.h;
      x.e += h.h * (h.ch || 0);
    });
  Object.entries(J).forEach(([f, j]) => {
    const jh = j.hOwn != null ? +j.hOwn : +j.h;
    if (!(jh > 0)) return;
    const ch = D[f] && D[f].ch != null ? D[f].ch : a.ch || 0;
    D[f] = { f, h: jh, e: jh * ch, ch, jor: 1 };
  });
  return Object.values(D);
}
const ayDev = id => r2(ayPagoDias(id).reduce((a, x) => a + x.e, 0)),
  ayPagado = id =>
    r2(
      AYP()
        .filter(x => x.ay == id)
        .reduce((a, x) => a + x.imp, 0)
    ),
  ayDebe = id => r2(ayDev(id) - ayPagado(id));
const MESN = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre'
  ],
  mesTxt = m => MESN[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
function fAyCuenta(id) {
  const a = ayF(id);
  if (!a) return;
  let o = $('ov-ayc');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-ayc';
    document.body.appendChild(o);
  }
  const M = new Map();
  ayPagoDias(id).forEach(d => {
    const k = (d.f || '').slice(0, 7);
    if (!M.has(k)) M.set(k, { h: 0, e: 0 });
    const x = M.get(k);
    x.h += d.h;
    x.e += d.e;
  });
  const P = AYP()
      .filter(x => x.ay == id)
      .sort((x, y) => y.f.localeCompare(x.f)),
    deb = ayDebe(id);
  o.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">👷 Cuenta de ${esc(a.nom)}</b><button type="button" class="btn p" data-a="x">Cerrar</button></div>
 <div class="card" style="margin:10px 0;text-align:center"><span class="m">${deb >= 0 ? 'Le debes' : 'Le has adelantado'}</span><br><b style="font-size:26px;color:${deb > 0 ? '#fbbf24' : '#34d399'}">${f(Math.abs(deb))}</b><br><span class="m">Ganado con sus horas ${f(ayDev(id))} · pagado ${f(ayPagado(id))}</span></div>
 <button type="button" class="btn ok" data-a="pago" style="width:100%">💶 Apuntar un pago</button>
 <label>Por meses</label>${
   [...M.entries()]
     .sort((x, y) => y[0].localeCompare(x[0]))
     .map(
       ([k, x]) =>
         `<div class="ln"><span style="text-transform:capitalize">${esc(mesTxt(k))}</span><span>${hTxt(x.h)} · <b>${f(x.e)}</b></span></div>`
     )
     .join('') || '<p class="m">Aún no tiene horas.</p>'
 }
 <label>Pagos</label>${P.map(x => `<div class="ln" style="align-items:center"><span>${esc(fD(x.f))}${x.nota ? ' · ' + esc(x.nota) : ''}</span><span><b>${f(x.imp)}</b><button type="button" class="btn ko" data-a="prm" data-id="${x.id}" aria-label="Borrar pago">✕</button></span></div>`).join('') || '<p class="m">Aún no le has pagado nada.</p>'}</div>`;
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const k = b.dataset.a;
    if (k === 'x') {
      o.remove();
      render();
    } else if (k === 'pago')
      form(
        'Pago a ' + a.nom,
        [
          { k: 'imp', l: 'Importe pagado (€)', t: 'number', v: deb > 0 ? deb : '', r: 1 },
          { k: 'f', l: 'Fecha', t: 'date', v: lhoy() },
          { k: 'nota', l: 'Nota (ej: semana del 14, transferencia)' }
        ],
        d => {
          if (!(+d.imp > 0)) return false;
          AYP().push({
            id: uid(),
            ay: id,
            imp: r2(+d.imp),
            f: d.f || lhoy(),
            nota: String(d.nota || '').trim()
          });
          setTimeout(() => fAyCuenta(id));
        }
      );
    else if (k === 'prm' && confirm('¿Borrar este pago?')) {
      S.aypag = AYP().filter(x => x.id != b.dataset.id);
      save();
      fAyCuenta(id);
    }
  };
}
// Resumen del mes en PDF (para ti o para el gestor): horas, km y gastos por obra y día
function fDiaMes() {
  form(
    'Resumen del mes en PDF',
    [
      { k: 'm', l: 'Mes', t: 'month', v: lhoy().slice(0, 7), r: 1 },
      { k: 'o', l: 'Obras', o: [['', 'Todas'], ...S.obras.map(o => [o.id, onom(o)])] }
    ],
    d => {
      if (!/^\d{4}-\d{2}$/.test(d.m || '')) return false;
      setTimeout(() => diaMesPdf(d.m, d.o ? +d.o : null));
    }
  );
}
function diaMesPdf(m, oid) {
  const ok = x => x.f && x.f.startsWith(m) && (!oid || x.obra == oid) && obra(x.obra),
    rows = [],
    k = (fe, ob) => fe + '|' + ob,
    D = new Map(),
    g = (fe, ob) => {
      const key = k(fe, ob);
      if (!D.has(key))
        D.set(key, { f: fe, obra: ob, h: 0, ha: {}, km: 0, vj: 0, cm: 0, g: 0, cd: 0, nota: '', nf: 0 });
      return D.get(key);
    };
  S.horas.filter(ok).forEach(h => {
    const x = g(h.f, h.obra);
    if (h.ay) x.ha[h.ay] = (x.ha[h.ay] || 0) + h.h;
    else {
      x.h += h.h;
      if (h.nf) x.nf += h.h;
    }
  });
  S.mats.filter(ok).forEach(z => (g(z.f, z.obra).cm += z.cant * z.pc));
  S.gobra.filter(ok).forEach(z => (g(z.f, z.obra).g += z.imp));
  DO()
    .filter(ok)
    .forEach(z => {
      const x = g(z.f, z.obra);
      x[z.u === 'km' ? 'km' : 'vj'] += z.cant;
      x.cd += z.cant * z.pu;
    });
  DIAS()
    .filter(ok)
    .forEach(z => {
      if (z.nota) g(z.f, z.obra).nota = z.nota;
    });
  const L = [...D.values()].sort((a, b) => a.f.localeCompare(b.f));
  if (!L.length) return toast('No hay nada apuntado en ' + mesTxt(m), 1);
  const T = { h: 0, nf: 0, km: 0, vj: 0, cm: 0, g: 0, cd: 0 },
    TA = {};
  L.forEach(x => {
    ['h', 'nf', 'km', 'vj', 'cm', 'g', 'cd'].forEach(q => (T[q] += x[q]));
    Object.entries(x.ha).forEach(([a, h]) => (TA[a] = (TA[a] || 0) + h));
  });
  const dl = fe => DSEM[new Date(fe + 'T12:00').getDay()].slice(0, 3) + ' ' + fD(fe).slice(0, 5),
    kmT = n => String(r2(n)).replace('.', ',') + ' km';
  rows.push({ hd: 'RESUMEN DE ' + mesTxt(m).toUpperCase() });
  rows.push({
    con: 'Días trabajados',
    val: String(new Set(L.filter(x => x.h || Object.keys(x.ha).length).map(x => x.f)).size),
    res: ''
  });
  rows.push({ con: 'Tus horas' + (T.nf ? ` (${hTxt(T.nf)} no se cobran)` : ''), val: hTxt(T.h), res: '' });
  Object.entries(TA).forEach(([a, h]) => {
    const z = ayF(a),
      ch = r2(S.horas.filter(x => ok(x) && x.ay == a).reduce((s, x) => s + x.h * (x.ch || 0), 0));
    rows.push({ con: 'Horas de ' + (z ? z.nom : 'ayudante'), val: hTxt(h), res: f(ch) });
  });
  if (T.km) rows.push({ con: 'Kilómetros', val: kmT(T.km), res: '' });
  if (T.vj) rows.push({ con: 'Viajes', val: String(T.vj), res: '' });
  if (T.cd) rows.push({ con: 'Desplazamientos (lo que se cobra por ellos)', val: '', res: f(T.cd) });
  if (T.cm) rows.push({ con: 'Materiales gastados (precio de compra)', val: '', res: f(T.cm) });
  if (T.g) rows.push({ con: 'Otros gastos de obra', val: '', res: f(T.g) });
  [...new Set(L.map(x => x.obra))].forEach(ob => {
    rows.push({ hd: 'OBRA · ' + onom(obra(ob)).toUpperCase() });
    L.filter(x => x.obra == ob).forEach(x => {
      const hs = [
        x.h && 'Yo ' + hTxt(x.h) + (x.nf ? ' (no se cobran)' : ''),
        ...Object.entries(x.ha).map(([a, h]) => ((ayF(a) || {}).nom || 'Ayudante') + ' ' + hTxt(h)),
        x.km && kmT(x.km),
        x.vj && x.vj + ' viaje' + (x.vj == 1 ? '' : 's')
      ]
        .filter(Boolean)
        .join(' · ');
      rows.push({
        con: dl(x.f) + (x.nota ? ' — ' + x.nota : ''),
        val: hs,
        res: x.cm + x.g ? f(x.cm + x.g) : ''
      });
    });
  });
  if (T.km) {
    rows.push({ hd: 'KILÓMETROS DEL MES (VEHÍCULO)' });
    L.filter(x => x.km).forEach(x =>
      rows.push({ con: dl(x.f) + ' · ' + onom(obra(x.obra)), val: kmT(x.km), res: '' })
    );
  }
  const t = {
    tit: 'RESUMEN DEL MES',
    cL: 'Obras',
    num: mesTxt(m),
    f: lhoy(),
    meta: [
      ['Mes', mesTxt(m)],
      ['Hecho el', fD(lhoy())]
    ],
    c: { nombre: oid ? onom(obra(oid)) : 'Todas las obras', dir: 'Diario de trabajo · uso interno' },
    ck: 1,
    ckL: ['Horas / km', 'Importe'],
    ls: rows,
    b: 0,
    iva: 0,
    irpf: 0,
    t: 0,
    pie: 'Materiales a precio de compra. Los importes no llevan IVA.'
  };
  showDoc(docHtml(t), t, {
    tel: '',
    mail: '',
    sub: 'Resumen de ' + mesTxt(m) + ' · ' + S.emp.nombre,
    msg: 'Resumen del diario de trabajo de ' + mesTxt(m) + '.'
  });
}
// Ayudantes: lo que le pagas por hora (coste) y lo que cobras por su hora (si la obra es por administración)
function fAyud(id, after) {
  const a = id ? ayF(id) : {};
  form(
    id ? 'Editar ayudante' : 'Nuevo ayudante',
    [
      { k: 'nom', l: 'Nombre', v: a.nom, r: 1 },
      { k: 'ch', l: 'Lo que le pagas por hora, sin IVA (€)', t: 'number', v: a.ch, r: 1 },
      {
        k: 'ph',
        l: 'Lo que cobras al cliente por su hora (€, solo obras por administración)',
        t: 'number',
        v: a.ph ?? S.emp.tarifa,
        r: 1
      },
      {
        k: 'iva',
        l: 'IVA que te pone en su factura % (0 si no te factura con IVA)',
        o: [21, 10, 0],
        v: a.iva ?? 21
      },
      { k: 'tel', l: 'Teléfono (para mandarle órdenes por WhatsApp)', t: 'tel', v: a.tel || '' }
    ],
    d => {
      const x = {
        nom: d.nom.trim(),
        ch: +d.ch || 0,
        ph: +d.ph || 0,
        iva: +d.iva,
        tel: String(d.tel || '').trim()
      };
      if (!x.nom) return false;
      if (id) Object.assign(a, x);
      else AY().push({ id: uid(), ...x });
      if (after) setTimeout(after);
    }
  );
}
const delAyud = id => {
  const a = ayF(id);
  if (a && confirm(`¿Borrar a ${a.nom}? Las horas que ya tiene apuntadas se quedan en las obras.`)) {
    S.ayud = AY().filter(x => x !== a);
    save();
    render();
  }
};

// Vista del diario: por semanas y días
const lunes = fe => {
  const d = new Date(fe + 'T12:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dstr(d);
};
function diaResumen() {
  const M = new Map(),
    k = (fe, ob) => {
      const key = fe + '|' + ob;
      if (!M.has(key))
        M.set(key, { f: fe, obra: ob, h: 0, ha: 0, ca: 0, cm: 0, n: 0, km: 0, vj: 0, cd: 0, g: 0, nota: '' });
      return M.get(key);
    },
    ok = x => x.f && inP(x.f) && obra(x.obra);
  S.horas.forEach(h => {
    if (!ok(h)) return;
    const x = k(h.f, h.obra);
    if (h.ay) {
      x.ha += h.h;
      x.ca += h.h * (h.ch || 0);
    } else x.h += h.h;
  });
  S.mats.forEach(m => {
    if (!ok(m)) return;
    const x = k(m.f, m.obra);
    x.cm += m.cant * m.pc;
    x.n++;
  });
  DO().forEach(d => {
    if (!ok(d)) return;
    const x = k(d.f, d.obra);
    x[d.u === 'km' ? 'km' : 'vj'] += d.cant;
    x.cd += d.cant * d.pu;
  });
  S.gobra.forEach(g => {
    if (!ok(g)) return;
    k(g.f, g.obra).g += g.imp;
  });
  DIAS().forEach(d => {
    if (!ok(d) || !d.nota) return;
    k(d.f, d.obra).nota = d.nota;
  });
  return [...M.values()].sort((a, b) => b.f.localeCompare(a.f));
}
const diaSum = L => {
  const t = { h: 0, ha: 0, ca: 0, cm: 0, km: 0, vj: 0, cd: 0, g: 0 };
  L.forEach(x => Object.keys(t).forEach(k => (t[k] += x[k])));
  Object.keys(t).forEach(k => (t[k] = r2(t[k])));
  return t;
};
const diaTxt = t =>
  [
    t.h && '⏱️ ' + hTxt(t.h),
    t.ha && '👷 ' + hTxt(t.ha),
    t.cm && '📦 ' + f(t.cm),
    (t.km || t.vj) &&
      '🚗 ' +
        [t.km && String(t.km).replace('.', ',') + ' km', t.vj && t.vj + ' viaje' + (t.vj == 1 ? '' : 's')]
          .filter(Boolean)
          .join(' + '),
    t.g && '🧾 ' + f(t.g)
  ]
    .filter(Boolean)
    .join(' · ');
function rDiario() {
  const R = diaResumen(),
    W = new Map();
  R.forEach(x => {
    const w = lunes(x.f);
    if (!W.has(w)) W.set(w, []);
    W.get(w).push(x);
  });
  const ws = [...W.entries()],
    vis = per === 'all' ? ws.slice(0, diaSem) : ws,
    hoyL = lhoy(),
    hh = diaSum(R.filter(x => x.f === hoyL));
  return `<div class="row"><h3>📒 Diario de trabajo</h3>${perSel()}</div>
 <button class="btn p" style="width:100%;margin-top:8px;min-height:56px;font-size:17px" onclick="fDia()">➕ Apuntar el día</button><button class="btn" style="width:100%;margin-top:8px" onclick="fDiaMes()">📄 Resumen del mes en PDF</button>
 <p class="m">Para ti: lo que haces y gastas cada día en cada obra. Va a la obra con su fecha, así la factura por administración, el balance y la rentabilidad salen solos. Toca un día para corregirlo.</p>
 ${hh.h || hh.ha ? `<div class="card"><b>Hoy</b><p class="m" style="margin:4px 0 0">${diaTxt(hh)}</p></div>` : ''}
 ${
   vis
     .map(([w, L]) => {
       const t = diaSum(L),
         D = new Map();
       L.forEach(x => {
         if (!D.has(x.f)) D.set(x.f, []);
         D.get(x.f).push(x);
       });
       return `<div class="card"><div class="row"><b>Semana del ${esc(fD(w))}</b><span class="m">${t.h + t.ha ? hTxt(t.h + t.ha) : ''}</span></div><p class="m" style="margin:4px 0 6px">${diaTxt(t)}${t.ca ? ` · ayudante te cuesta ${f(t.ca)}` : ''}${t.cd ? ` · desplazamientos ${f(t.cd)}` : ''}</p>
  ${[...D.entries()].map(([fe, X]) => `<div style="margin-top:8px"><b style="text-transform:capitalize">${DSEM[new Date(fe + 'T12:00').getDay()]} ${esc(fD(fe))}</b>${X.map(x => `<button type="button" class="ln" onclick="fDia('${fe}',${x.obra})" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer"><span>${esc(onom(obra(x.obra)))}<br><span class="m">${diaTxt(x) || 'Solo nota'}${x.nota ? `<br>📝 ${esc(x.nota.length > 90 ? x.nota.slice(0, 90) + '…' : x.nota)}` : ''}</span></span><span class="m">›</span></button>`).join('')}</div>`).join('')}</div>`;
     })
     .join('') || '<p class="m">Aún no hay nada apuntado en este periodo.</p>'
 }
 ${per === 'all' && ws.length > diaSem ? `<button class="btn" style="width:100%" onclick="diaSem+=8;render()">Ver más semanas</button>` : ''}
 <div class="card"><div class="row"><b>👷 Ayudantes</b><span><button class="btn" onclick="go('equipo')">Ver todo</button><button class="btn" onclick="fAyud(null,render)">+ Ayudante</button></span></div>${
   AY()
     .map(
       a =>
         `<div class="ln" style="align-items:center"><span>${esc(a.nom)}<br><span class="m">Le pagas ${f(a.ch || 0)}/h + IVA ${a.iva ?? 21} % · cobras ${f(a.ph || 0)}/h</span><br><span style="color:${ayDebe(a.id) > 0 ? '#fbbf24' : '#34d399'};font-size:14px">${ayDebe(a.id) > 0 ? 'Le debes ' + f(ayDebe(a.id)) : 'Al día'}</span></span><span><button class="btn" onclick="ayEnlace(${a.id})" aria-label="Página de ${esc(a.nom)}">📲${a.lnk ? '' : ' Enlace'}</button><button class="btn p" onclick="fAyCuenta(${a.id})">Cuenta</button><button class="btn" onclick="fAyud(${a.id},render)" aria-label="Editar ${esc(a.nom)}">✏️</button><button class="btn ko" onclick="delAyud(${a.id})" aria-label="Borrar ${esc(a.nom)}">🗑️</button></span></div>`
     )
     .join('') ||
   '<p class="m" style="margin:6px 0 0">Si un día te ayuda alguien, añádelo aquí y en «Apuntar el día» le pones sus horas. Lo que le pagas se resta en el balance y la rentabilidad.</p>'
 }</div>`;
}
