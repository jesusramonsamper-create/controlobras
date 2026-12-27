/* ---------- ayudantes con su enlace (sin cuenta) ----------
   Cada ayudante (S.ayud) puede tener un enlace fijo: pub/{a.lnk}, tipo 'ay', con las órdenes que le asignas (p.ay)
   y la lista del almacén (solo nombre y unidad, sin precios) para apuntar el material gastado. Desde cada orden
   rellena su parte (campo rep de la orden: tareas hechas, horas en total, material, nota y firma del cliente si
   hace falta). Aquí llega, lo revisas y al aceptarlo: horas al diario como suyas, material descontado del almacén,
   tareas hechas, orden cerrada y, si firmó el cliente, el parte de conformidad firmado en la obra. */
const ayDoc = a => ({
  v: 1,
  nom: a.nom,
  ords: (S.partes || [])
    .filter(p => p.ay == a.id && p.lnk && (p.estado !== 'hecho' || p.f >= addD(lhoy(), -14)))
    .sort((x, y) => x.f.localeCompare(y.f))
    .map(p => {
      const o = obra(p.obra) || {};
      return {
        t: p.lnk,
        f: p.f,
        obra: ptNom(p),
        hor: ptHor(p),
        dir: o.dir || '',
        oid: o.id ?? null,
        cli: o.nombre || ''
      };
    }),
  st: (S.stock || []).map(s => [s.id, s.nombre, s.unidad && s.unidad !== 'unidades' ? s.unidad : ''])
});
/* publica (o actualiza) la página del ayudante; antes, el enlace de cada orden suya que aún no lo tenga */
async function ayPublica(a) {
  for (const p of (S.partes || []).filter(p => p.ay == a.id && p.estado !== 'hecho'))
    if (!p.lnk || !PUB[p.lnk]) await ptPublica(p);
  const d = ayDoc(a),
    tok = await enlPublica('ay', a, d, addD(lhoy(), 365));
  a.lnkH = JSON.stringify(d);
  save();
  return tok;
}
/* asignar la orden a un ayudante (o a ti) */
function ptAsig(pid, v) {
  const p = ptF(pid),
    a = v ? ayF(v) : null;
  p.ay = a ? a.id : null;
  p.quien = a ? a.nom : '';
  save();
  render();
  if (a && a.lnk) toast('La verá en su página: ' + a.nom);
}
const ptAsigHtml = p =>
  typeof AY === 'function' && AY().length && p.estado !== 'hecho'
    ? `<label for="pt-ay" style="display:block;margin-top:10px">👷 Quién la hace</label><select id="pt-ay" onchange="ptAsig(${p.id},this.value)"><option value="">Yo</option>${AY()
        .map(
          a =>
            `<option value="${a.id}"${p.ay == a.id ? ' selected' : ''}>${esc(a.nom)}${a.lnk ? ' · 📲 tiene su página' : ''}</option>`
        )
        .join(
          ''
        )}</select>${p.ay && ayF(p.ay) && !ayF(p.ay).lnk ? `<p class="m" style="margin:4px 0 0">${esc(ayF(p.ay).nom)} aún no tiene su página. <button class="lnk" onclick="ayEnlace(${p.ay})">Crearla y mandársela</button></p>` : ''}`
    : '';
/* la página del ayudante: mandarla, copiarla, ver si la abre, anularla */
function ayEnlace(aid) {
  const a = ayF(aid);
  if (!a) return;
  const X = a.lnk && PUB[a.lnk],
    n = (S.partes || []).filter(p => p.ay == a.id && p.estado !== 'hecho').length,
    ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">📲 Página de ${esc(a.nom)}</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m">Un enlace fijo para ${esc(a.nom)}: lo guarda en la pantalla de inicio del móvil y ahí ve <b>solo las órdenes que le asignas</b> (ahora ${n}). Al terminar cada una te envía su parte con las horas y el material, y si hace falta la firma del cliente. También puede hacer partes para el cliente sueltos (trabajo realizado y firma): te llegan aquí, a «Ayudantes». No ve precios ni nada más de tu app, y no necesita contraseña.</p>
 ${X ? `<p class="m">👁️ ${X.vistas ? 'Ha abierto su página ' + X.vistas + (X.vistas == 1 ? ' vez' : ' veces') + (X.ultVista ? ', la última el ' + fDH(tsMs(X.ultVista)) : '') : 'Aún no ha abierto su página'}.</p>` : ''}
 <label>Su teléfono (WhatsApp)</label><input id="ay-t" type="tel" inputmode="tel" value="${esc(a.tel || '')}">
 <div class="acts" style="display:flex;flex-direction:column;gap:8px"><button type="button" class="btn ok" data-a="wa">💬 ${X ? 'Volver a mandarle el enlace' : 'Crear y mandarle el enlace'}</button>${navigator.clipboard ? '<button type="button" class="btn" data-a="cp">📋 Copiar el enlace</button>' : ''}${X ? '<button type="button" class="btn ko" data-a="an">🔄 Anular el enlace y crear otro</button>' : ''}</div>
 ${X ? '<p class="m" style="margin-bottom:0">Anúlalo si pierde el móvil o deja de trabajar contigo: el enlace viejo deja de funcionar al momento.</p>' : ''}</div>`;
  document.body.appendChild(ov);
  const url = async () => {
    if (!ptEnlOk()) {
      ov.remove();
      enlSinCuenta();
      return null;
    }
    toast('Preparando el enlace…');
    try {
      return new URL('ver.html#a=' + (await ayPublica(a)), location.href).href;
    } catch (e) {
      toast('No se pudo crear el enlace: ' + (e.message || e), 1);
      return null;
    }
  };
  ov.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const k = b.dataset.a,
      t = ov.querySelector('#ay-t').value.trim();
    if (t !== (a.tel || '')) {
      a.tel = t;
      save();
    }
    if (k === 'x') return ov.remove();
    if (k === 'an')
      return ask(
        '¿Anular el enlace de ' +
          a.nom +
          '? El que tiene dejará de funcionar y tendrás que mandarle uno nuevo.',
        () => {
          enlBorra(a);
          a.lnk = null;
          a.lnkH = '';
          ov.remove();
          setTimeout(() => ayEnlace(aid), 0);
        }
      );
    if (k === 'wa' && !t) return toast('Pon su teléfono', 1);
    const u = await url();
    if (!u) return;
    if (k === 'wa')
      waOpen(
        t,
        'Hola ' +
          a.nom +
          ', este es tu enlace para ver las órdenes de trabajo que te mando y enviarme el parte al terminar (horas y material):\n' +
          u +
          '\n\nGuárdalo en la pantalla de inicio del móvil (menú del navegador → «Añadir a pantalla de inicio»).'
      );
    else
      try {
        await navigator.clipboard.writeText(u);
        toast('Enlace copiado');
      } catch (_) {
        prompt('Copia el enlace:', u);
      }
    ov.remove();
    render();
  };
}
/* ---------- el parte que envía el ayudante ---------- */
function repLee(x) {
  try {
    const r = JSON.parse(x || 'null');
    if (!r) return null;
    const N = v => Math.max(0, Math.min(99999, r2(+v || 0))),
      T = (v, n) => String(v == null ? '' : v).slice(0, n),
      A = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
    const s = A(r.fir && r.fir.s, 400)
      .map(a => A(a, 2000).map(q => [Math.round(+q[0] || 0), Math.round(+q[1] || 0)]))
      .filter(a => a.length);
    const pc = r.pc && typeof r.pc === 'object' ? r.pc : null,
      L = v => A(v, 300).map(z => T(z, 120));
    return {
      env: r.env === 0 ? 0 : 1,
      carga: { h: L(r.carga && r.carga.h), m: L(r.carga && r.carga.m) },
      pc: pc
        ? {
            cli: T(pc.cli, 120).trim(),
            trab: T(pc.trab, 3000).trim(),
            fin: pc.fin === 'pend' ? 'pend' : 'ok',
            pend: T(pc.pend, 1500).trim(),
            obs: T(pc.obs, 1500).trim()
          }
        : null,
      h: N(r.h),
      tar: A(r.tar, 300).map(v => !!v),
      mats: A(r.mats, 100)
        .map(m => ({
          mid: m && m[0] != null && m[0] !== '' ? +m[0] || null : null,
          nom: T(m && m[1], 120).trim(),
          cant: N(m && m[2]),
          u: T(m && m[3], 12)
        }))
        .filter(m => m.nom && m.cant > 0),
      nota: T(r.nota, 1500).trim(),
      fir: r.fir && s.length ? { n: T(r.fir.n, 80).trim(), s } : null
    };
  } catch (_) {
    return null;
  }
}
const ptRep = p => {
  const X = p.lnk && PUB[p.lnk];
  if (!(X && X.tipo === 'ot' && X.rep && !X.repOk && p.estado !== 'hecho')) return null;
  const r = repLee(X.rep);
  return r && r.env ? { r, f: tsMs(X.fRep), X } : null;
};
const ayNom = p => (p.ay && ayF(p.ay) && ayF(p.ay).nom) || (p.env && p.env.a) || 'El ayudante';
/* herramienta que se lleva a la obra de una orden (la marca el ayudante o tú): pasa a «En obra» y
   se apunta quién se la llevó; al desmarcarla vuelve a donde estaba */
function herrLleva(p, x, on) {
  const hh = (S.herr || []).find(z => (x.hid && z.id === x.hid) || norm(z.nom) === norm(x.nom));
  if (!hh) return;
  if (on) {
    if (hh.lleva && hh.lleva.p == p.id) return;
    if (!hh.lleva) hh.ant = { ub: hh.ub || '', ob: hh.ob || '' };
    hh.ub = 'Obra';
    hh.ob = p.obra;
    hh.lleva = { p: p.id, ay: p.ay || null, q: p.ay && ayF(p.ay) ? ayF(p.ay).nom : 'Yo', f: lhoy() };
  } else if (hh.lleva && hh.lleva.p == p.id) {
    Object.assign(hh, hh.ant || { ub: 'Taller', ob: '' });
    delete hh.lleva;
    delete hh.ant;
  }
}
/* lo que marca el ayudante como cargado pasa a la orden (y las herramientas, a la obra) */
function ptCargaSync(p) {
  const X = p.lnk && PUB[p.lnk];
  if (!X || !X.rep || X.repOk || p.estado === 'hecho') return false;
  const r = repLee(X.rep);
  if (!r) return false;
  const k = JSON.stringify(r.carga);
  if (k === (p.cargaH || '{"h":[],"m":[]}')) return false;
  const H = new Set(r.carga.h),
    Mt = new Set(r.carga.m);
  p.herr.forEach(x => {
    const on = H.has(x.nom);
    if (!!x.ok !== on) {
      x.ok = on;
      herrLleva(p, x, on);
    }
  });
  p.mats.forEach(m => (m.ok = Mt.has(m.nom)));
  p.cargaH = k;
  return true;
}
/* avisos: un parte nuevo o cambiado */
function ptRepSync() {
  let ch = false;
  (S.partes || []).forEach(p => {
    if (ptCargaSync(p)) ch = true;
    const R = ptRep(p);
    if (!R) return;
    const r = R.r,
      k = JSON.stringify([r.h, r.tar, r.mats, r.nota, r.pc, r.fir ? r.fir.n + r.fir.s.length : 0]);
    if (k !== p.repK) {
      toast('📋 ' + ayNom(p) + ' ha enviado el parte de ' + ptNom(p));
      p.repK = k;
      ch = true;
    }
  });
  if (ch) {
    save();
    if (['partes', 'equipo', 'herr', 'pend'].includes(tab)) render();
  }
}
const firSvg = s =>
  `<svg viewBox="0 0 600 240" style="width:100%;max-width:360px;background:#fff;border-radius:8px;display:block" role="img" aria-label="Firma"><g fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${s.map(a => `<polyline points="${a.map(q => q.join(',')).join(' ')}"/>`).join('')}</g></svg>`;
function ptRepCard(p) {
  const R = ptRep(p);
  if (!R || !R.r) return '';
  const r = R.r,
    quien = ayNom(p),
    llev = (S.herr || []).filter(h => h.lleva && h.lleva.p == p.id),
    ay0 = p.ay || (p.env && p.env.id) || '';
  return `<div class="card" id="pt-rep" style="margin-top:10px;box-shadow:inset 4px 0 0 #38bdf8"><b style="font-size:17px">📋 Parte de ${esc(quien)}</b><p class="m" style="margin:2px 0 8px">Enviado el ${esc(fDH(R.f))}. Revísalo: al aceptarlo, las horas van al diario, el material se descuenta del almacén y la orden se cierra.</p>
 ${p.tareas.length ? p.tareas.map((x, i) => `<div class="ln"><span>${r.tar[i] ? '✅' : '⬜'} ${esc(x.t)}</span></div>`).join('') : ''}
 <div style="margin-top:8px"><label for="rp-h">Horas</label><input id="rp-h" type="number" inputmode="decimal" step="any" min="0" value="${r.h}"><label for="rp-a">De quién</label><select id="rp-a">${AY()
   .map(a => `<option value="${a.id}"${a.id == ay0 ? ' selected' : ''}>${esc(a.nom)}</option>`)
   .join('')}<option value=""${ay0 ? '' : ' selected'}>Mías</option></select></div>
 <label>Material gastado</label>${r.mats.map((m, i) => `<div class="ln" style="align-items:center;gap:8px"><span style="flex:1">${esc(m.nom)}<br><span class="m">${m.mid && stk(m.mid) ? 'se descuenta del almacén' : '⚠️ no está en el almacén: va a la obra sin coste'}</span></span><input type="number" inputmode="decimal" step="any" min="0" data-rm="${i}" value="${m.cant}" style="width:80px" aria-label="Cantidad de ${esc(m.nom)}"><span class="m">${esc(m.u)}</span></div>`).join('') || '<p class="m">No ha apuntado material.</p>'}
 ${r.nota ? `<label>Nota</label><p style="margin:0;white-space:pre-wrap">${esc(r.nota)}</p>` : ''}
 ${r.pc ? `<label>📄 Parte para el cliente: ${esc(r.pc.cli)}</label><p style="margin:0;white-space:pre-wrap">${esc(r.pc.trab)}</p><p class="m" style="margin:4px 0 0">${r.pc.fin === 'pend' ? '⏳ Queda pendiente: ' + esc(r.pc.pend || '—') : '✅ Trabajo terminado'}${r.pc.obs ? '<br>Observaciones: ' + esc(r.pc.obs) : ''}</p>` : ''}
 ${r.fir ? `<label>✍️ Firmado por el cliente: ${esc(r.fir.n)}</label>${firSvg(r.fir.s)}<p class="m" style="margin:4px 0 0">Al aceptar se guarda el parte de conformidad firmado en la obra.</p>` : r.pc ? '<p class="m" style="margin:6px 0 0">✍️ El cliente no lo ha firmado: al aceptar se guarda en «Partes para cliente» como pendiente y se lo puedes mandar para que lo firme.</p>' : ''}
 ${llev.length ? `<label style="display:flex;gap:10px;align-items:center;color:inherit;font-size:15px"><input type="checkbox" id="rp-dv" style="width:22px;height:22px;flex:none"> <span>🔧 Ha devuelto las herramientas (${llev.map(h => esc(h.nom)).join(', ')}): vuelven a donde estaban</span></label>` : ''}
 <div class="acts"><button class="btn ok" onclick="ptRepOk(${p.id})">✅ Aceptar parte</button></div></div>`;
}
function ptRepOk(pid) {
  const p = ptF(pid),
    o = obra(p.obra),
    R = ptRep(p);
  if (!R || !R.r || !o) return toast('No se encuentra el parte', 1);
  const c = document.getElementById('pt-rep'),
    h = Math.max(0, r2(+c.querySelector('#rp-h').value || 0)),
    ay = c.querySelector('#rp-a').value ? +c.querySelector('#rp-a').value : null,
    r = R.r;
  r.mats.forEach((m, i) => {
    const x = c.querySelector(`[data-rm="${i}"]`);
    m.cant = Math.max(0, r2(+(x && x.value) || 0));
  });
  /* horas: se suman a las que ya tenga esa persona ese día en la obra */
  if (h > 0) diaSetH(o.id, p.f, ay, r2(diaH(o.id, p.f, ay) + h));
  /* material */
  r.mats
    .filter(m => m.cant > 0)
    .forEach(m => {
      if (m.mid && stk(m.mid)) diaSetQ(o.id, p.f, m.mid, r2(diaQ(o.id, p.f, m.mid) + m.cant));
      else
        S.mats.push({
          id: uid(),
          obra: o.id,
          mid: null,
          nom: m.nom + (m.u ? ' (' + m.u + ')' : ''),
          cant: m.cant,
          pc: 0,
          pv: 0,
          ivaC: 21,
          f: p.f
        });
    });
  /* tareas */
  p.tareas.forEach((x, i) => {
    if (!r.tar[i]) return;
    x.ok = true;
    const t = (o.tareas || []).find(z => z.id == x.tid);
    if (t) {
      t.ok = true;
      t.fok = p.f;
    }
  });
  if (r.nota) p.nota = (p.nota ? p.nota + '\n' : '') + 'Parte: ' + r.nota;
  if (c.querySelector('#rp-dv') && c.querySelector('#rp-dv').checked)
    p.herr.forEach(x => herrLleva(p, x, false));
  p.estado = 'hecho';
  p.cierre = { f: lhoy(), h, ay, rep: 1 };
  (S.age || []).forEach(e => {
    if (e.parte == p.id) e.ok = true;
  });
  /* firma del cliente: parte de conformidad firmado, rellenado con lo de ese día */
  let pc = null;
  if (r.fir || r.pc) {
    const A = pclAuto(o.id, p.f),
      nh = r.pc
        ? r.pc.fin === 'pend'
          ? [r.pc.pend]
          : []
        : p.tareas.filter((x, i) => !r.tar[i]).map(x => x.t),
      fe = dstr(new Date(R.f || Date.now()));
    pc = {
      id: uid(),
      num: pclNum(),
      obra: o.id,
      cliente: (r.pc && r.pc.cli) || o.nombre,
      dirT: o.dir || '',
      tipo: o.aver ? 'Avería' : o.rep ? 'Reparación' : 'Instalación',
      desc: o.desc || '',
      h: A.h || h,
      hi: '',
      hf: '',
      trab:
        (r.pc && r.pc.trab) ||
        A.trab ||
        p.tareas
          .filter((x, i) => r.tar[i])
          .map(x => x.t)
          .join('\n'),
      mats: r.pc ? '' : A.mats || '', // el parte que hace el ayudante para el cliente no lleva material
      obs: r.pc ? r.pc.obs : r.nota,
      f: p.f,
      tel: o.tel || '',
      dsp: A.dsp || '',
      fin: nh.length ? 'pend' : 'ok',
      pend: nh.join('\n'),
      fotos: [],
      auto: A.auto,
      estado: r.fir ? 'conforme' : 'pendiente',
      fc: r.fir ? fe : '',
      firma: r.fir ? { n: r.fir.n || o.nombre, f: fe, s: r.fir.s, w: 600, h: 240, ay: ayNom(p) } : null
    };
    S.pcl = S.pcl || [];
    S.pcl.push(pc);
  }
  /* el enlace queda como aceptado: el ayudante ya no puede cambiar el parte */
  if (ptEnlOk()) {
    R.X.repOk = true;
    FB.updateDoc(FB.doc(SY.db, 'pub', p.lnk), { repOk: true }).catch(e => console.warn('repOk', e));
  }
  save();
  render();
  toast(
    'Parte aceptado' +
      (h ? ' · ' + hTxt(h) : '') +
      (r.mats.length ? ' · material descontado' : '') +
      (pc ? (pc.firma ? ' · parte firmado guardado' : ' · parte para el cliente guardado (sin firmar)') : '')
  );
}
/* ---------- pantalla «Ayudantes»: cada uno con sus órdenes, partes por revisar, horas, cuenta y herramientas ---------- */
const ayRev = id => (S.partes || []).filter(p => p.ay == id && ptRep(p));
/* partes para el cliente que el ayudante ha hecho desde su página (sin orden), aún sin guardar en tu app */
const ayJs = x => {
  try {
    const v = JSON.parse(x || '[]');
    return Array.isArray(v) ? v : [];
  } catch (_) {
    return [];
  }
};
function ayPcs(id) {
  const a = ayF(id),
    X = a && a.lnk && PUB[a.lnk];
  if (!X) return [];
  const ok = new Set([...ayJs(X.pcOk), ...(a.pcOk || [])]);
  const nums = s =>
    (Array.isArray(s) ? s : [])
      .slice(0, 300)
      .map(t =>
        (Array.isArray(t) ? t : [])
          .slice(0, 3000)
          .map(q => [Math.round(+(q && q[0]) || 0), Math.round(+(q && q[1]) || 0)])
      );
  return ayJs(X.pcs)
    .filter(p => p && /^[A-Za-z0-9]{4,24}$/.test(p.id) && !ok.has(p.id))
    .map(p => ({
      ...p,
      fir:
        p.fir && Array.isArray(p.fir.s) ? { n: String(p.fir.n || '').slice(0, 80), s: nums(p.fir.s) } : null
    }));
}
const ayHm = (hi, hf) => {
  const m = x => (/^\d{1,2}:\d{2}$/.test(x || '') ? +x.split(':')[0] * 60 + +x.split(':')[1] : null),
    a = m(hi),
    b = m(hf);
  return a != null && b != null && b > a ? Math.round(((b - a) / 60) * 100) / 100 : 0;
};
/* obras para elegir: primero las que están en marcha */
const obrasSel = () =>
  [...S.obras].sort(
    (a, b) => (a.estado === 'En Proceso' ? 0 : 1) - (b.estado === 'En Proceso' ? 0 : 1) || b.id - a.id
  );
/* la obra que más se parece a lo que escribió el ayudante (nombre, dirección o teléfono) */
function ayObraSug(r) {
  if (r.oid != null && obra(r.oid)) return obra(r.oid);
  const n = norm(r.cli || ''),
    d = norm(r.dir || ''),
    t = String(r.tel || '')
      .replace(/\D/g, '')
      .slice(-9),
    pal = s => s.split(/[^a-z0-9ñ]+/).filter(x => x.length > 2);
  let mej = null,
    pm = 0;
  obrasSel().forEach(o => {
    const on = norm(o.nombre || ''),
      od = norm(o.dir || ''),
      ot = String(o.tel || '')
        .replace(/\D/g, '')
        .slice(-9);
    let p = 0;
    if (t.length === 9 && t === ot) p += 5;
    if (n && on && (on.includes(n) || n.includes(on))) p += 4;
    else p += pal(n).filter(w => pal(on).includes(w)).length * 2;
    if (d && od && (od.includes(d) || d.includes(od))) p += 3;
    else p += pal(d).filter(w => pal(od).includes(w) && !/^(c|calle|avda|av|plaza|pl)$/.test(w)).length;
    if (p > pm) {
      pm = p;
      mej = o;
    }
  });
  return pm >= 2 ? mej : null;
}
const obraOpts = sel =>
  `<option value="">— Sin obra —</option>${obrasSel()
    .map(
      o =>
        `<option value="${o.id}"${sel && sel.id == o.id ? ' selected' : ''}>${esc(onom(o))}${o.estado && o.estado !== 'En Proceso' ? ' (' + esc(o.estado) + ')' : ''}</option>`
    )
    .join('')}`;
/* guarda en tu app el parte que hizo el ayudante (queda en «Partes para el cliente»); oid = la obra elegida */
function ayPcOk(aid, pid, oid) {
  const a = ayF(aid),
    r = ayPcs(aid).find(x => x.id === pid);
  if (!a || !r) return;
  const o = oid === undefined ? ayObraSug(r) : oid ? obra(+oid) : null,
    fe = dstr(new Date(r.ts || Date.now())),
    T = (v, n) => String(v == null ? '' : v).slice(0, n),
    pc = {
      id: uid(),
      num: pclNum(),
      obra: o ? o.id : null,
      cliente: T(r.cli, 120) || (o ? o.nombre : ''),
      dirT: T(r.dir, 200) || (o ? o.dir || '' : ''),
      tipo: T(r.tipo, 30) || 'Instalación',
      desc: T(r.desc, 200),
      h: Math.max(0, Math.min(99, Math.round((+r.h || 0) * 100) / 100)) || ayHm(r.hi, r.hf),
      hi: T(r.hi, 5),
      hf: T(r.hf, 5),
      trab: T(r.trab, 3000),
      mats: '',
      obs: T(r.obs, 1500),
      f: /^\d{4}-\d{2}-\d{2}$/.test(r.f) ? r.f : lhoy(),
      tel: T(r.tel, 30) || (o ? o.tel || '' : ''),
      dsp: '',
      fin: r.fin === 'pend' ? 'pend' : 'ok',
      pend: r.fin === 'pend' ? T(r.pend, 1500) : '',
      fotos: [],
      estado: r.fir ? 'conforme' : 'pendiente',
      fc: r.fir ? fe : '',
      firma: r.fir ? { n: T(r.fir.n, 80), f: fe, s: r.fir.s, w: 600, h: 240, ay: a.nom } : null,
      deAy: a.nom
    };
  S.pcl = S.pcl || [];
  S.pcl.push(pc);
  if (o && pc.fin === 'pend' && typeof pclPend === 'function') pclPend(pc);
  /* sus horas van a la obra (como las de una orden) */
  if (o && pc.h > 0) diaSetH(o.id, pc.f, a.id, r2(diaH(o.id, pc.f, a.id) + pc.h));
  /* apuntado en local (por si no hay conexión) y en su página, para que vea «Recibido» */
  a.pcOk = [...(a.pcOk || []), pid].slice(-500);
  save();
  /* la lista de guardados está en tu app (a.pcOk): se manda entera, aunque aún no se haya leído su página */
  if (ptEnlOk() && a.lnk) {
    const L = [...new Set([...ayJs(PUB[a.lnk] && PUB[a.lnk].pcOk), ...a.pcOk])].slice(-500);
    FB.updateDoc(FB.doc(SY.db, 'pub', a.lnk), { pcOk: JSON.stringify(L) }).catch(e =>
      console.warn('pcOk', e)
    );
  }
  render();
  toast('Parte ' + pc.num + ' guardado' + (pc.firma ? ' (firmado)' : ' (sin firmar)'));
}
function ayPcVer(aid, pid) {
  const r = ayPcs(aid).find(x => x.id === pid);
  if (!r) return;
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">📝 Parte de ${esc(ayF(aid).nom)}</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p><b>Cliente:</b> ${esc(r.cli)}${r.dir ? '<br><b>Dirección:</b> ' + esc(r.dir) : ''}${r.tel ? '<br><b>Teléfono:</b> ' + esc(r.tel) : ''}<br><b>Fecha:</b> ${esc(fD(r.f))}${+r.h > 0 ? ' · ' + esc(String(Math.round(+r.h * 100) / 100).replace('.', ',')) + ' h' : r.hi ? ' · ' + esc(r.hi) + (r.hf ? '–' + esc(r.hf) : '') : ''}<br><b>Tipo:</b> ${esc(r.tipo || '')}${r.desc ? ' · ' + esc(r.desc) : ''}</p>
 <b>Trabajo realizado</b><p style="white-space:pre-wrap;margin:4px 0">${esc(r.trab)}</p>
 <p>${r.fin === 'pend' ? '⏳ <b>Queda pendiente:</b> ' + esc(r.pend || '—') : '✅ Trabajo terminado'}</p>${r.obs ? `<b>Observaciones</b><p style="white-space:pre-wrap;margin:4px 0">${esc(r.obs)}</p>` : ''}
 <p>${r.fir ? '✍️ Firmado por <b>' + esc(r.fir.n) + '</b>' : '✍️ Sin firmar'}</p>${r.fir ? firSvg(r.fir.s) : ''}
 <label for="ay-ob">📁 ¿A qué obra va?</label><select id="ay-ob">${obraOpts(ayObraSug(r))}</select>
 <p class="m" style="margin:4px 0 0">${r.oid != null && obra(r.oid) ? 'La eligió él de su lista.' : ayObraSug(r) ? 'Elegida por parecido con el nombre, la dirección o el teléfono: compruébala.' : 'No se parece a ninguna obra: elígela tú o déjalo sin obra.'} Da igual quién firmara: el nombre de la firma va aparte.</p>
 <div class="acts"><button type="button" class="btn ok" data-a="ok">💾 Guardar en mis partes</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelector('[data-a=x]').onclick = () => ov.remove();
  ov.querySelector('[data-a=ok]').onclick = () => {
    const v = ov.querySelector('#ay-ob').value;
    ov.remove();
    ayPcOk(aid, pid, v);
  };
}
const ayPend = id => (S.partes || []).filter(p => p.ay == id && p.estado !== 'hecho');
function ayHoras(id) {
  const td = lhoy(),
    d = new Date(td + 'T12:00'),
    lun = addD(td, -((d.getDay() + 6) % 7)),
    mes = td.slice(0, 7),
    H = ayPagoDias(id), // su jornada si la apuntó; si no, las horas de los partes
    sum = L => r2(L.reduce((a, h) => a + h.h, 0));
  return {
    sem: sum(H.filter(h => h.f >= lun && h.f <= td)),
    mes: sum(H.filter(h => (h.f || '').startsWith(mes)))
  };
}
const ptIr = pid => {
  ptOpen = pid;
  tab = 'partes';
  render();
  scrollTo(0, 0);
};
function rEquipo() {
  const A = AY(),
    rev = A.reduce((a, x) => a + ayRev(x.id).length + ayPcs(x.id).length, 0),
    perd = A.reduce((a, x) => a + ayPerdNuevos(x.id).length, 0);
  const ordLn = p => {
    const o = obra(p.obra),
      R = ptRep(p),
      c = ptCarga(p);
    return `<button type="button" class="ln" onclick="ptIr(${p.id})" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer;align-items:center"><span>${R ? '📋 ' : ''}<b>${esc(ptNom(p))}</b><br><span class="m">${esc(ptDiaTxt(p.f))}${ptHor(p) ? ' · ' + esc(ptHor(p)) : ''}${o && o.dir ? ' · ' + esc(o.dir) : ''}${c.n ? ` · 🚚 ${c.ok}/${c.n}` : ''}</span></span><span>${R ? '<span class="tag" style="color:#38bdf8">Revisar</span>' : p.f < lhoy() ? '<span class="tag" style="color:#fbbf24">Atrasada</span>' : '›'}</span></button>`;
  };
  const card = a => {
    const R = ayRev(a.id),
      PC = ayPcs(a.id),
      P = ayPend(a.id).filter(p => !ptRep(p)),
      H = ayHoras(a.id),
      X = a.lnk && PUB[a.lnk],
      debe = ayDebe(a.id),
      herr = (S.herr || []).filter(h => h.lleva && h.lleva.ay == a.id && h.ub === 'Obra');
    return `<div class="card"><div class="row"><b style="font-size:18px">👷 ${esc(a.nom)}</b>${a.tel ? `<a class="btn" href="tel:${esc(a.tel.replace(/\s/g, ''))}" aria-label="Llamar a ${esc(a.nom)}">📞</a>` : ''}</div>
 <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:10px 0">
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">Esta semana</div><b>${hTxt(H.sem)}</b></div>
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">Este mes</div><b>${hTxt(H.mes)}</b></div>
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">${debe > 0 ? 'Le debes' : 'Cuenta'}</div><b style="color:${debe > 0 ? '#fbbf24' : '#34d399'}">${debe > 0 ? f(debe) : 'Al día'}</b></div>
 </div>
 ${R.length ? `<div style="margin-top:6px"><b style="color:#38bdf8">📋 Partes por revisar · ${R.length}</b>${R.map(ordLn).join('')}</div>` : ''}
 ${PC.length ? `<div style="margin-top:6px"><b style="color:#38bdf8">📝 Partes para el cliente que ha hecho · ${PC.length}</b>${PC.map(r => `<div class="ln" style="align-items:center"><span><b>${esc(r.cli)}</b><br><span class="m">${esc(fD(r.f))} · ${r.fir ? '✍️ firmado' : 'sin firmar'}${ayObraSug(r) ? ' · 📁 ' + esc(onom(ayObraSug(r))) : ' · sin obra'}</span></span><span><button class="btn ok" onclick="ayPcVer(${a.id},'${esc(r.id)}')">👀 Revisar y guardar</button></span></div>`).join('')}</div>` : ''}
 <div style="margin-top:8px"><b>📄 Órdenes pendientes · ${P.length}</b>${P.map(ordLn).join('') || '<p class="m" style="margin:4px 0">No tiene órdenes pendientes. Asígnale una desde la orden, en «Quién la hace».</p>'}</div>
 ${typeof ayJorHtml === 'function' ? ayJorHtml(a) : ''}
 ${herr.length ? `<div style="margin-top:8px"><b>🔧 Herramientas que se ha llevado · ${herr.length}</b>${herr.map(h => `<div style="padding:8px 0;border-bottom:1px solid var(--b)"><span>${esc(h.nom)}<br><span class="m">📍 ${esc(obra(h.ob) ? onom(obra(h.ob)) : '(obra borrada)')} · desde el ${esc(fD(h.lleva.f))}</span></span></div>`).join('')}</div>` : ''}
 <p class="m" style="margin:10px 0 0">📲 ${X ? 'Su página: ' + (X.vistas ? 'abierta ' + X.vistas + (X.vistas == 1 ? ' vez' : ' veces') + (X.ultVista ? ', la última el ' + fDH(tsMs(X.ultVista)) : '') : 'aún no la ha abierto') : 'Aún no tiene su página'}</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn p" onclick="ayEnlace(${a.id})">📲 ${X ? 'Su página' : 'Crear su página'}</button><button class="btn" onclick="fAyCuenta(${a.id})">💶 Cuenta</button><button class="btn" onclick="fAyud(${a.id},render)" aria-label="Editar ${esc(a.nom)}">✏️ Editar</button></div></div>`;
  };
  return `<div class="row"><h3>👷 Ayudantes</h3><button class="btn p" onclick="fAyud(null,render)">+ Ayudante</button></div>
 <p class="m">${rev ? `<b style="color:#38bdf8">📋 ${rev} parte${rev == 1 ? '' : 's'} por revisar.</b> ` : ''}${perd ? `<b style="color:#fb923c">⏱️ ${perd} día${perd == 1 ? '' : 's'} por revisar (horas sin parte o material).</b> ` : ''}Cada ayudante ve en su página solo las órdenes que le asignas y te envía su parte con las horas y el material.</p>
 ${A.map(card).join('') || '<div class="card"><p class="m" style="margin:0">Aún no tienes ayudantes. Añade uno con «+ Ayudante»: le pones lo que le pagas por hora y lo que cobras por él, y luego le creas su página para mandarle las órdenes.</p></div>'}`;
}
