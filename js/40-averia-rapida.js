/* ---------- avería rápida ----------
   1) avRapida(cliente?): te llaman → nombre (con los clientes que ya tienes), teléfono, dirección, qué le pasa y
      cuándo. Crea la avería (obra con aver) y, si es otro día, la visita en el calendario.
   2) avTerminar(oid): en una sola pantalla, al acabar: horas, desplazamiento, material, trabajo realizado,
      firma del cliente y cómo paga. Guarda las horas, el material y el desplazamiento en la avería, el parte
      firmado, la factura, el cobro, y la deja terminada. */
const AV_IVA = [
  [21, '21 % (normal)'],
  [10, '10 % (reforma de vivienda)'],
  [4, '4 %'],
  [0, '0 % (sin IVA)']
];
/* IVA que sale de primeras: el del último trabajo de ese cliente o el de tu empresa */
const avIva0 = c => {
  const v = +(c && c.iva != null ? c.iva : c && c.O && c.O[0] ? c.O[0].iva : S.emp.iva);
  return AV_IVA.some(x => x[0] === v) ? v : 21;
};
function avRapida(c) {
  const C = typeof cliTodos === 'function' ? cliTodos() : [],
    ov = document.createElement('div');
  ov.className = 'ov';
  ov.id = 'ov-av';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">⚡ Avería rápida</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
 <label for="av-c">Cliente</label><input id="av-c" list="av-cl" autocomplete="off" value="${esc(c ? c.nom : '')}" placeholder="Nombre (si ya es cliente, elígelo)"><datalist id="av-cl">${C.map(x => `<option value="${esc(x.nom)}">${esc([x.tels[0], x.dirs[0]].filter(Boolean).join(' · '))}</option>`).join('')}</datalist>
 <label for="av-t">Teléfono</label><input id="av-t" type="tel" inputmode="tel" value="${esc(c ? c.tels[0] || '' : '')}">
 <label for="av-d">Dirección</label><input id="av-d" value="${esc(c ? c.dirs[0] || '' : '')}">
 <label for="av-q">¿Qué le pasa?</label><input id="av-q" placeholder="Ej.: salta el diferencial">
 <label for="av-w">¿Cuándo vas?</label><select id="av-w"><option value="ya">Ahora / hoy</option><option value="otro">Otro día</option></select>
 <div id="av-ow" style="display:none;gap:8px;grid-template-columns:1fr 1fr"><div><label for="av-f">Día</label><input id="av-f" type="date" value="${addD(lhoy(), 1)}"></div><div><label for="av-h">Hora (opcional)</label><input id="av-h" type="time"></div></div>
 <label for="av-iv">IVA</label><select id="av-iv">${AV_IVA.map(([v, t]) => `<option value="${v}"${v === avIva0(c) ? ' selected' : ''}>${t}</option>`).join('')}</select>
 <label for="av-u" style="display:flex;align-items:center;gap:10px;margin-top:12px;cursor:pointer"><input type="checkbox" id="av-u" style="width:22px;height:22px;margin:0;flex:0 0 auto"> <span>🚨 Urgente</span></label>
 <div class="acts" style="display:flex;flex-direction:column;gap:8px"><button type="button" class="btn ok" data-a="ya">🔧 Crear y empezar ya</button><button type="button" class="btn p" data-a="ok">💾 Crear el aviso</button></div></div>`;
  document.body.appendChild(ov);
  const g = s => ov.querySelector(s);
  g('#av-c').onchange = () => {
    const x = C.find(z => norm(z.nom) === norm(g('#av-c').value));
    if (!x) return;
    g('#av-iv').value = String(avIva0(x));
    if (!g('#av-t').value) g('#av-t').value = x.tels[0] || '';
    if (!g('#av-d').value) g('#av-d').value = x.dirs[0] || '';
  };
  g('#av-w').onchange = () => (g('#av-ow').style.display = g('#av-w').value === 'otro' ? 'grid' : 'none');
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'x') return ov.remove();
    const nom = g('#av-c').value.trim(),
      q = g('#av-q').value.trim(),
      otro = g('#av-w').value === 'otro',
      fv = otro ? g('#av-f').value : lhoy();
    if (!nom) return toast('Pon el cliente', 1);
    if (!q) return toast('Pon qué le pasa', 1);
    if (otro && !fv) return toast('Elige el día', 1);
    const ya = b.dataset.a === 'ya',
      x = C.find(z => norm(z.nom) === norm(nom)),
      prev = x && x.O[0],
      o = {
        id: uid(),
        aver: true,
        nombre: nom,
        desc: q,
        tel: g('#av-t').value.trim(),
        mail: (x && x.mail) || '',
        dir: g('#av-d').value.trim(),
        nif: (x && x.nif) || '',
        pres: 0,
        estado: ya ? 'En Proceso' : 'Pendiente de empezar',
        iva: +g('#av-iv').value,
        irpf: prev ? prev.irpf || 0 : S.emp.irpf || 0,
        fecha: hoy(),
        cobros: [],
        fac: null,
        urg: g('#av-u').checked,
        rapida: 1
      };
    S.obras.push(o);
    OBA.add(o.id);
    S.age = S.age || [];
    S.age.push({
      id: uid(),
      ok: false,
      tit: 'Avería · ' + o.nombre,
      tipo: 'Visita',
      f: fv,
      hora: otro ? g('#av-h').value : '',
      rep: '',
      dir: o.dir,
      obra: o.id,
      nota: q
    });
    save();
    ov.remove();
    if (ya) return avTerminar(o.id);
    tab = 'aver';
    rpf = 'all';
    render();
    toast('Aviso creado' + (otro ? ' · en el calendario el ' + fD(fv) : ''));
  };
  setTimeout(() => g(c ? '#av-q' : '#av-c').focus(), 50);
}
/* pantalla para terminar la avería */
function avTerminar(oid) {
  const o = obra(oid);
  if (!o) return;
  if (o.fac) return toast('Esta avería ya tiene factura: ' + o.fac.num, 1);
  const dp = S.emp.dp || { u: 'viaje', pu: '' },
    hYa = r2(S.horas.filter(h => h.obra == oid && !h.ay).reduce((a, h) => a + h.h, 0)),
    F = {
      h: hYa ? '' : 1,
      ph: S.emp.tarifa || 0,
      dsp: !DO().some(d => d.obra == oid) && +dp.pu > 0,
      dc: dp.u === 'km' ? '' : 1,
      dpu: +dp.pu || 0,
      mats: [],
      trab: '',
      fin: 'ok',
      pend: '',
      pago: (() => {
        const c = typeof cliDeObra === 'function' && cliDeObra(o);
        return (c && c.pago) || 'Efectivo';
      })(),
      iva: +o.iva || 0,
      q: ''
    };
  let st = [],
    cur = null;
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.id = 'ov-avt';
  document.body.appendChild(ov);
  const g = s => ov.querySelector(s);
  /* importe (sin IVA) de lo que se añade ahora + lo que ya tenía la avería */
  const calc = () => {
    const ya = ototLive(o).b,
      b = r2(
        ya +
          (+F.h || 0) * (+F.ph || 0) +
          (F.dsp ? (+F.dc || 0) * (+F.dpu || 0) : 0) +
          F.mats.reduce((a, m) => a + (+m.cant || 0) * (+m.pv || 0), 0)
      ),
      iva = r2((b * (+F.iva || 0)) / 100),
      irpf = r2((b * (+o.irpf || 0)) / 100);
    return { ya, b, iva, irpf, t: r2(b + iva - irpf) };
  };
  const tot = () => {
    const c = calc();
    g('#avt-tot').innerHTML =
      `${c.ya ? `<div class="ln"><span>Ya apuntado en la avería</span><span>${f(c.ya)}</span></div>` : ''}<div class="ln"><span>Base</span><span>${f(c.b)}</span></div><div class="ln"><span>IVA ${+F.iva || 0} %</span><span>${f(c.iva)}</span></div>${c.irpf ? `<div class="ln"><span>IRPF</span><span>-${f(c.irpf)}</span></div>` : ''}<div class="ln"><b>TOTAL</b><b>${f(c.t)}</b></div>`;
  };
  const lee = () => {
    F.h = g('#avt-h').value;
    F.ph = g('#avt-ph').value;
    F.dsp = g('#avt-ds').checked;
    F.dc = g('#avt-dc').value;
    F.dpu = g('#avt-dpu').value;
    F.trab = g('#avt-tr').value;
    F.fin = g('#avt-fi').value;
    F.pend = g('#avt-pe').value;
    F.pago = g('#avt-pg').value;
    F.iva = +g('#avt-iv').value;
    ov.querySelectorAll('[data-mq]').forEach(x => (F.mats[+x.dataset.mq].cant = +x.value || 0));
    ov.querySelectorAll('[data-mp]').forEach(x => (F.mats[+x.dataset.mp].pv = +x.value || 0));
  };
  const pinta = () => {
    ov.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">✅ Terminar avería</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m" style="margin:4px 0 0"><b>${esc(o.nombre)}</b>${o.dir ? ' · ' + esc(o.dir) : ''}<br>🔨 ${esc(o.desc)}${hYa ? `<br>Ya tiene ${hTxt(hYa)} apuntadas.` : ''}</p>
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="avt-h">${hYa ? 'Horas de más' : 'Horas'}</label><input id="avt-h" type="number" inputmode="decimal" step="0.25" min="0" value="${esc(F.h)}"></div><div><label for="avt-ph">Precio hora (€)</label><input id="avt-ph" type="number" inputmode="decimal" step="any" min="0" value="${esc(F.ph)}"></div></div>
 <label class="ck" style="margin-top:10px"><input type="checkbox" id="avt-ds"${F.dsp ? ' checked' : ''}> <span>🚐 Cobrar desplazamiento</span></label>
 <div id="avt-dw" style="display:${F.dsp ? 'grid' : 'none'};grid-template-columns:1fr 1fr;gap:8px"><div><label for="avt-dc">${dp.u === 'km' ? 'Km' : 'Viajes'}</label><input id="avt-dc" type="number" inputmode="decimal" step="any" min="0" value="${esc(F.dc)}"></div><div><label for="avt-dpu">€ por ${dp.u === 'km' ? 'km' : 'viaje'}</label><input id="avt-dpu" type="number" inputmode="decimal" step="any" min="0" value="${esc(F.dpu)}"></div></div>
 <label>Material</label>
 ${F.mats.map((m, k) => `<div style="display:flex;gap:6px;align-items:center;margin-top:6px"><span style="flex:1">${esc(m.nom)}</span><input type="number" data-mq="${k}" inputmode="decimal" step="any" min="0" value="${m.cant}" style="width:70px" aria-label="Cantidad"><input type="number" data-mp="${k}" inputmode="decimal" step="any" min="0" value="${m.pv}" style="width:80px" aria-label="Precio sin IVA"><span class="m">€</span><button type="button" class="btn ko" data-a="mx" data-k="${k}" aria-label="Quitar">✕</button></div>`).join('')}
 <input id="avt-q" type="search" placeholder="🔍 Buscar en el almacén" autocomplete="off" value="${esc(F.q)}" style="margin-top:6px"><div id="avt-r"></div>
 <label for="avt-tr">Trabajo realizado</label><textarea id="avt-tr" rows="3" placeholder="Ej.: Cambio del diferencial del cuadro general">${esc(F.trab)}</textarea>
 <label for="avt-fi">¿Cómo queda?</label><select id="avt-fi"><option value="ok"${F.fin === 'ok' ? ' selected' : ''}>✅ Terminado</option><option value="pend"${F.fin === 'pend' ? ' selected' : ''}>⏳ Queda algo pendiente</option></select>
 <div id="avt-pw" style="${F.fin === 'pend' ? '' : 'display:none'}"><label for="avt-pe">Qué queda pendiente</label><input id="avt-pe" value="${esc(F.pend)}"></div>
 <label for="avt-iv">IVA de la factura</label><select id="avt-iv">${AV_IVA.map(
   ([v, t]) => `<option value="${v}"${+F.iva === v ? ' selected' : ''}>${t}</option>`
 ).join('')}</select>
 <div class="card" style="margin:12px 0 0;background:var(--bg)" id="avt-tot"></div>
 <label for="avt-pg">¿Cómo paga?</label><select id="avt-pg">${['Efectivo', 'Bizum', 'Tarjeta', 'Transferencia', 'Lo paga más tarde'].map(x => `<option${F.pago === x ? ' selected' : ''}>${x}</option>`).join('')}</select>
 <label>✍️ Firma del cliente (opcional)</label><canvas id="avt-fc" width="600" height="240" style="width:100%;aspect-ratio:5/2;background:#fff;border:1px solid var(--b);border-radius:10px;touch-action:none;display:block"></canvas>
 <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><input id="avt-fn" placeholder="Nombre de quien firma" value="${esc(o.nombre)}" style="flex:1;margin:0"><button type="button" class="btn" data-a="cl">🧽</button></div>
 <div class="acts"><button type="button" class="btn ok" data-a="fin" style="width:100%">✅ Terminar: parte, factura y cobro</button></div></div>`;
    pad();
    tot();
    ov.querySelectorAll('input,select,textarea').forEach(x => {
      if (x.id === 'avt-q' || x.id === 'avt-fn') return;
      x.oninput = x.onchange = () => {
        lee();
        g('#avt-dw').style.display = F.dsp ? 'grid' : 'none';
        g('#avt-pw').style.display = F.fin === 'pend' ? '' : 'none';
        tot();
      };
    });
    g('#avt-q').oninput = busca;
    if (F.q) busca();
  };
  const busca = () => {
    const v = g('#avt-q').value,
      w = norm(v).split(/\s+/).filter(Boolean),
      r = g('#avt-r');
    F.q = v;
    if (!w.length) return (r.innerHTML = '');
    const L = S.stock.filter(s => w.every(p => norm(s.nombre).includes(p))).slice(0, 20);
    r.innerHTML = `<div class="card" style="margin-top:6px;padding:4px 10px;max-height:260px;overflow:auto">${L.map(s => `<button type="button" class="ln" data-a="ms" data-id="${s.id}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer"><span>${esc(s.nombre)} <span class="m">${f(s.precioVenta)}${s.unidad && s.unidad !== 'unidades' ? '/' + esc(s.unidad) : ''} · quedan ${s.cantidad}</span></span><b style="color:#34d399">＋</b></button>`).join('') || '<p class="m">No está en el almacén.</p>'}<button type="button" class="ln" data-a="ml" style="width:100%;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer">✏️ Añadir «${esc(v.trim())}» (pones el precio)</button></div>`;
  };
  /* firma con el dedo */
  const pad = () => {
    const cv = g('#avt-fc'),
      cx = cv.getContext('2d'),
      draw = () => {
        cx.clearRect(0, 0, 600, 240);
        cx.strokeStyle = '#cbd5e1';
        cx.lineWidth = 1;
        cx.beginPath();
        cx.moveTo(30, 200);
        cx.lineTo(570, 200);
        cx.stroke();
        cx.strokeStyle = '#111';
        cx.lineWidth = 3;
        cx.lineCap = 'round';
        cx.lineJoin = 'round';
        [...st, ...(cur ? [cur] : [])].forEach(a => {
          cx.beginPath();
          cx.moveTo(a[0][0], a[0][1]);
          if (a.length === 1) cx.lineTo(a[0][0] + 0.1, a[0][1]);
          a.slice(1).forEach(q => cx.lineTo(q[0], q[1]));
          cx.stroke();
        });
      },
      pt = e => {
        const r = cv.getBoundingClientRect();
        return [
          Math.round(((e.clientX - r.left) * 600) / r.width),
          Math.round(((e.clientY - r.top) * 240) / r.height)
        ];
      };
    cv.onpointerdown = e => {
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      cur = [pt(e)];
      draw();
    };
    cv.onpointermove = e => {
      if (!cur) return;
      const q = pt(e),
        l = cur[cur.length - 1];
      if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) >= 2) {
        cur.push(q);
        draw();
      }
    };
    cv.onpointerup = cv.onpointercancel = () => {
      if (cur) {
        st.push(cur);
        cur = null;
        draw();
      }
    };
    draw();
    pad.draw = draw;
  };
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') return ov.remove();
    if (a === 'cl') {
      st = [];
      cur = null;
      return pad.draw();
    }
    if (a === 'mx') {
      lee();
      F.mats.splice(+b.dataset.k, 1);
      return pinta();
    }
    if (a === 'ms' || a === 'ml') {
      lee();
      const s = a === 'ms' ? stk(+b.dataset.id) : null;
      F.mats.push(
        s
          ? { mid: s.id, nom: s.nombre, cant: 1, pv: s.precioVenta }
          : { mid: null, nom: F.q.trim().slice(0, 120), cant: 1, pv: 0 }
      );
      F.q = '';
      pinta();
      const y = ov.querySelector(`[data-mq="${F.mats.length - 1}"]`);
      if (y) y.select();
      return;
    }
    if (a === 'fin') {
      lee();
      return termina();
    }
  };
  const termina = () => {
    const h = r2(+F.h || 0),
      c = calc(),
      fe = lhoy();
    if (!F.trab.trim()) return toast('Pon el trabajo realizado', 1);
    if (!(c.b > 0)) return toast('Pon las horas, el material o el desplazamiento', 1);
    /* horas, desplazamiento y material en la avería */
    if (h > 0)
      S.horas.push({
        id: uid(),
        obra: oid,
        h,
        ph: r2(+F.ph || 0),
        des: 'Mano de obra ' + fD(fe),
        f: fe,
        nc: false
      });
    if (F.dsp && +F.dc > 0) {
      S.emp.dp = { u: dp.u, pu: r2(+F.dpu || 0) };
      DO().push({
        id: uid(),
        obra: oid,
        con: 'Desplazamiento',
        u: dp.u,
        cant: +F.dc,
        pu: r2(+F.dpu || 0),
        f: fe
      });
    }
    F.mats
      .filter(m => m.cant > 0)
      .forEach(m => {
        if (m.mid && stk(m.mid)) {
          const s = stk(m.mid),
            pv0 = s.precioVenta;
          diaSetQ(oid, fe, m.mid, r2(diaQ(oid, fe, m.mid) + m.cant));
          /* si cambiaste el precio para este cliente, se queda en esta avería */
          if (r2(m.pv) !== r2(pv0)) diaMs(oid, fe, m.mid).forEach(x => (x.pv = r2(m.pv)));
        } else
          S.mats.push({
            id: uid(),
            obra: oid,
            mid: null,
            nom: m.nom,
            cant: m.cant,
            pc: 0,
            pv: r2(m.pv),
            ivaC: 21,
            f: fe
          });
      });
    /* parte para el cliente */
    const pc = {
      id: uid(),
      num: pclNum(),
      obra: oid,
      cliente: o.nombre,
      dirT: o.dir || '',
      tipo: 'Avería',
      desc: o.desc || '',
      h: r2(hYa + h),
      hi: '',
      hf: '',
      trab: F.trab.trim(),
      mats: F.mats
        .filter(m => m.cant > 0)
        .map(m => m.nom + ' (' + String(m.cant).replace('.', ',') + ')')
        .join('\n'),
      obs: '',
      f: fe,
      tel: o.tel || '',
      dsp: '',
      fin: F.fin,
      pend: F.fin === 'pend' ? F.pend.trim() : '',
      fotos: [],
      estado: st.length ? 'conforme' : 'pendiente',
      fc: st.length ? fe : '',
      firma: st.length ? { n: g('#avt-fn').value.trim() || o.nombre, f: fe, s: st, w: 600, h: 240 } : null
    };
    S.pcl = S.pcl || [];
    S.pcl.push(pc);
    if (pc.fin === 'pend' && typeof pclPend === 'function') pclPend(pc);
    /* factura y cobro, con el IVA elegido */
    o.iva = +F.iva || 0;
    const later = F.pago === 'Lo paga más tarde',
      num = emitirFac(o, { f: fe, v: later ? addD(fe, 15) : '', pago: later ? 'Transferencia' : F.pago });
    if (num && !later) o.cobros.push({ f: fe, i: o.fac.snap.t, via: F.pago });
    if (pc.fin === 'ok') o.estado = 'Terminada';
    /* si era una revisión periódica, queda hecha y se calcula la siguiente */
    if (o.revId && typeof revHecha === 'function') revHecha(o.revId, fe);
    (S.age || []).forEach(e => {
      if (e.obra == oid && !e.ok) e.ok = true;
    });
    save();
    ov.remove();
    render();
    if (typeof facDrvLuego === 'function') facDrvLuego();
    avHecho(oid, pc.id, num, later);
  };
  pinta();
}
/* resumen al terminar */
function avHecho(oid, pid, num, later) {
  const o = obra(oid),
    ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:480px"><div class="row"><b style="font-size:17px">✅ Avería terminada</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p>${esc(o.nombre)} · ${num ? `factura <b>${esc(num)}</b> de <b>${f(o.fac.snap.t)}</b>` : 'sin factura'}${num ? (later ? ' · ⏳ pendiente de cobro (vence en 15 días)' : ' · 💶 cobrada') : ''}</p>
 <div class="acts" style="display:flex;flex-direction:column;gap:8px">${num ? '<button type="button" class="btn ok" data-a="fac">📄 Factura (mandar por WhatsApp o imprimir)</button>' : ''}<button type="button" class="btn p" data-a="pc">📝 Parte de trabajo</button></div></div>`;
  document.body.appendChild(ov);
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    ov.remove();
    if (b.dataset.a === 'fac') pdfFac(oid);
    if (b.dataset.a === 'pc') pclVer(pid);
  };
}
