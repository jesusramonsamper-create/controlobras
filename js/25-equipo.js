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
      return { t: p.lnk, f: p.f, obra: ptNom(p), hor: ptHor(p), dir: o.dir || '' };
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
 <p class="m">Un enlace fijo para ${esc(a.nom)}: lo guarda en la pantalla de inicio del móvil y ahí ve <b>solo las órdenes que le asignas</b> (ahora ${n}). Al terminar cada una te envía su parte con las horas y el material, y si hace falta la firma del cliente. No ve precios ni nada más de tu app, y no necesita contraseña.</p>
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
    return {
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
  return X && X.tipo === 'ot' && X.rep && !X.repOk && p.estado !== 'hecho'
    ? { r: repLee(X.rep), f: tsMs(X.fRep), X }
    : null;
};
/* avisos: un parte nuevo o cambiado */
function ptRepSync() {
  let ch = false;
  (S.partes || []).forEach(p => {
    const R = ptRep(p);
    if (R && R.f > (p.repV || 0)) {
      toast(
        '📋 ' +
          ((p.ay && ayF(p.ay) && ayF(p.ay).nom) || (p.env && p.env.a) || 'El ayudante') +
          ' ha enviado el parte de ' +
          ptNom(p)
      );
      p.repV = R.f;
      ch = true;
    }
  });
  if (ch) save();
}
const firSvg = s =>
  `<svg viewBox="0 0 600 240" style="width:100%;max-width:360px;background:#fff;border-radius:8px;display:block" role="img" aria-label="Firma"><g fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${s.map(a => `<polyline points="${a.map(q => q.join(',')).join(' ')}"/>`).join('')}</g></svg>`;
function ptRepCard(p) {
  const R = ptRep(p);
  if (!R || !R.r) return '';
  const r = R.r,
    quien = (p.ay && ayF(p.ay) && ayF(p.ay).nom) || (p.env && p.env.a) || 'el ayudante',
    ay0 = p.ay || (p.env && p.env.id) || '';
  return `<div class="card" id="pt-rep" style="margin-top:10px;box-shadow:inset 4px 0 0 #38bdf8"><b style="font-size:17px">📋 Parte de ${esc(quien)}</b><p class="m" style="margin:2px 0 8px">Enviado el ${esc(fDH(R.f))}. Revísalo: al aceptarlo, las horas van al diario, el material se descuenta del almacén y la orden se cierra.</p>
 ${p.tareas.length ? p.tareas.map((x, i) => `<div class="ln"><span>${r.tar[i] ? '✅' : '⬜'} ${esc(x.t)}</span></div>`).join('') : ''}
 <div style="margin-top:8px"><label for="rp-h">Horas</label><input id="rp-h" type="number" inputmode="decimal" step="any" min="0" value="${r.h}"><label for="rp-a">De quién</label><select id="rp-a">${AY()
   .map(a => `<option value="${a.id}"${a.id == ay0 ? ' selected' : ''}>${esc(a.nom)}</option>`)
   .join('')}<option value=""${ay0 ? '' : ' selected'}>Mías</option></select></div>
 <label>Material gastado</label>${r.mats.map((m, i) => `<div class="ln" style="align-items:center;gap:8px"><span style="flex:1">${esc(m.nom)}<br><span class="m">${m.mid && stk(m.mid) ? 'se descuenta del almacén' : '⚠️ no está en el almacén: va a la obra sin coste'}</span></span><input type="number" inputmode="decimal" step="any" min="0" data-rm="${i}" value="${m.cant}" style="width:80px" aria-label="Cantidad de ${esc(m.nom)}"><span class="m">${esc(m.u)}</span></div>`).join('') || '<p class="m">No ha apuntado material.</p>'}
 ${r.nota ? `<label>Nota</label><p style="margin:0;white-space:pre-wrap">${esc(r.nota)}</p>` : ''}
 ${r.fir ? `<label>✍️ Firmado por el cliente: ${esc(r.fir.n)}</label>${firSvg(r.fir.s)}<p class="m" style="margin:4px 0 0">Al aceptar se guarda el parte de conformidad firmado en la obra.</p>` : ''}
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
  p.estado = 'hecho';
  p.cierre = { f: lhoy(), h, ay, rep: 1 };
  (S.age || []).forEach(e => {
    if (e.parte == p.id) e.ok = true;
  });
  /* firma del cliente: parte de conformidad firmado, rellenado con lo de ese día */
  let pc = null;
  if (r.fir) {
    const A = pclAuto(o.id, p.f),
      nh = p.tareas.filter((x, i) => !r.tar[i]).map(x => x.t);
    pc = {
      id: uid(),
      num: pclNum(),
      obra: o.id,
      cliente: o.nombre,
      dirT: o.dir || '',
      tipo: o.aver ? 'Avería' : o.rep ? 'Reparación' : 'Instalación',
      desc: o.desc || '',
      h: A.h || h,
      hi: '',
      hf: '',
      trab:
        A.trab ||
        p.tareas
          .filter((x, i) => r.tar[i])
          .map(x => x.t)
          .join('\n'),
      mats: A.mats || '',
      obs: r.nota,
      f: p.f,
      tel: o.tel || '',
      dsp: A.dsp || '',
      fin: nh.length ? 'pend' : 'ok',
      pend: nh.join('\n'),
      fotos: [],
      auto: A.auto,
      estado: 'conforme',
      fc: dstr(new Date(R.f || Date.now())),
      firma: { n: r.fir.n || o.nombre, f: dstr(new Date(R.f || Date.now())), s: r.fir.s, w: 600, h: 240 }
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
      (pc ? ' · parte firmado guardado' : '')
  );
}
