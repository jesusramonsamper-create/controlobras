/* ---------- partes de trabajo para el cliente (visto bueno antes de facturar) ---------- */
let pclv = 'pend';
const pclF = id => (S.pcl || []).find(x => x.id == id);
const pclNum = () => {
  const y = new Date().getFullYear();
  let n = 0;
  (S.pcl || []).forEach(p => {
    const m = String(p.num).match(/^PT(\d{4})-(\d+)$/);
    if (m && +m[1] === y) n = Math.max(n, +m[2]);
  });
  return 'PT' + y + '-' + pad4(n + 1);
};
const pclH = h => {
  const t = Math.round((+h || 0) * 60),
    a = Math.floor(t / 60),
    b = t % 60;
  return a + ' h' + (b ? ' ' + b + ' min' : '');
};
const pclMin = (a, b) => {
  if (!a || !b) return 0;
  const [x, y] = a.split(':').map(Number),
    [u, v] = b.split(':').map(Number);
  let m = u * 60 + v - (x * 60 + y);
  if (m < 0) m += 1440;
  return m;
};
const pclL = x =>
  String(x || '')
    .split(/\r?\n/)
    .map(q => q.trim())
    .filter(Boolean);
const PCL_T = ['Instalación', 'Avería', 'Reparación', 'Mantenimiento', 'Otro'];
function pclConfHtml(c) {
  const sv =
    c.s && c.s.length
      ? `<svg viewBox="0 0 ${c.w} ${c.h}" style="height:80px;max-width:100%">${c.s.map(a => (a.length > 1 ? `<polyline points="${a.map(q => q.join(',')).join(' ')}" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : `<circle cx="${a[0][0]}" cy="${a[0][1]}" r="1.8" fill="#111"/>`)).join('')}</svg>`
      : '';
  return `<div style="margin-top:16px;border:1px solid #d5dbe3;break-inside:avoid"><div style="background:#eaf0f8;box-shadow:inset 3px 0 0 #1f3a5f;font-weight:700;color:#1f3a5f;padding:6px 10px">CONFORMIDAD DEL CLIENTE</div><div style="display:flex;gap:14px;padding:10px;flex-wrap:wrap"><div style="flex:1;min-width:180px;line-height:2">Nombre: <b>${c.n ? esc(c.n) : '...........................'}</b><br>Fecha: <b>${c.f ? esc(c.f) : '...................'}</b><br><span style="color:#6b7a8c;font-size:11.5px">${c.ok ? 'Trabajo recibido conforme.' : 'Trabajo realizado, pendiente de conformidad.'}</span></div><div style="flex:1;min-width:200px;border-bottom:1px solid #1a1a1a;min-height:84px;display:flex;align-items:flex-end;position:relative"><span style="position:absolute;top:0;left:0;font-size:10.5px;color:#6b7a8c;font-weight:700">Firma</span>${sv}</div></div></div>`;
}
function pclDoc(p) {
  if (p.dias) return pclDocMes(p);
  const F = p.firma,
    rows = [{ hd: 'TRABAJO REALIZADO' }];
  pclL(p.trab).forEach(x => rows.push({ con: x, val: '', res: '' }));
  if (pclL(p.mats).length) {
    rows.push({ hd: 'MATERIALES EMPLEADOS' });
    pclL(p.mats).forEach(x => rows.push({ con: x, val: '', res: '' }));
  }
  rows.push({ hd: 'HORAS' }, { con: 'Horas trabajadas', val: '', res: pclH(p.h) });
  if (p.hi && p.hf) rows.push({ con: 'Horario', val: '', res: p.hi + ' - ' + p.hf });
  pclL(p.dsp).forEach(x => rows.push({ con: x, val: '', res: '' }));
  if (p.fin) {
    rows.push({ hd: 'ESTADO DEL TRABAJO' });
    if (p.fin === 'ok') rows.push({ con: 'Trabajo terminado', val: '', res: '✔' });
    else {
      rows.push({ con: 'Queda pendiente:', val: '', res: '' });
      pclL(p.pend).forEach(x => rows.push({ con: '· ' + x, val: '', res: '' }));
    }
  }
  if (pclL(p.obs).length) {
    rows.push({ hd: p.fin ? 'OBSERVACIONES' : 'OBSERVACIONES / TRABAJOS PENDIENTES' });
    pclL(p.obs).forEach(x => rows.push({ con: x, val: '', res: '' }));
  }
  const lug = p.dirT !== undefined ? p.dirT : p.dir || '';
  return {
    tit: 'PARTE DE TRABAJO',
    num: p.num,
    f: p.f,
    meta: [
      ['Fecha', p.f],
      ['Tipo', p.tipo || '—'],
      ['Horas', pclH(p.h)]
    ],
    c: {
      nombre: p.cliente,
      desc: p.desc,
      dir: [lug ? 'Lugar del trabajo: ' + lug : '', p.tel ? 'Tel ' + p.tel : ''].filter(Boolean).join('\n')
    },
    ck: 1,
    ckL: ['', ''],
    ls: rows,
    b: 0,
    iva: 0,
    irpf: 0,
    t: 0,
    conf: {
      n: F ? F.n : '',
      f: F ? F.f : p.estado === 'conforme' ? p.fc : '',
      s: F ? F.s : null,
      w: F ? F.w : 600,
      h: F ? F.h : 240,
      ok: p.estado === 'conforme'
    },
    fotos: (p.fotos || [])
      .map(id => FOTS().find(x => x.id == id))
      .filter(Boolean)
      .map(fo => ({
        id: fo.id,
        txt: [fo.nota || fo.tipo || '', String(fo.f || '').slice(11, 16)].filter(Boolean).join(' · ')
      })),
    pie: 'Este parte confirma que el trabajo indicado está realizado. No es una factura: cuando confirme su conformidad, le enviaremos la factura.'
  };
}
/* parte de horas del mes (empresas que te contratan por horas): un renglón por día */
function pclDocMes(p) {
  const F = p.firma,
    rows = [{ hd: 'HORAS TRABAJADAS · ' + String(mesTxt(p.mes)).toUpperCase() }];
  p.dias.forEach(d =>
    rows.push({
      con:
        DSEM[new Date(d.f + 'T12:00').getDay()].slice(0, 3) +
        ' ' +
        fD(d.f) +
        (d.lug ? ' · ' + d.lug : '') +
        (d.trab ? ' — ' + d.trab : ''),
      val: d.he && d.hs ? d.he + ' - ' + d.hs : '',
      res: pclH(d.h)
    })
  );
  rows.push({
    con: 'TOTAL DEL MES (' + new Set(p.dias.map(d => d.f)).size + ' días)',
    val: '',
    res: pclH(p.h)
  });
  return {
    tit: 'PARTE DE HORAS',
    num: p.num,
    f: p.f,
    meta: [
      ['Mes', mesTxt(p.mes)],
      ['Días', String(new Set(p.dias.map(d => d.f)).size)],
      ['Horas', pclH(p.h)]
    ],
    c: { nombre: p.cliente, desc: p.desc, dir: p.tel ? 'Tel ' + p.tel : '' },
    ck: 1,
    ckL: ['Horario', 'Horas'],
    ls: rows,
    b: 0,
    iva: 0,
    irpf: 0,
    t: 0,
    conf: {
      n: F ? F.n : '',
      f: F ? F.f : p.estado === 'conforme' ? p.fc : '',
      s: F ? F.s : null,
      w: F ? F.w : 600,
      h: F ? F.h : 240,
      ok: p.estado === 'conforme'
    },
    pie: 'Parte mensual de las horas trabajadas. Con la conformidad de la empresa, sirve de base para la factura del mes.'
  };
}
function pclVer(id) {
  const p = pclF(id);
  if (!p) return;
  const t = pclDoc(p);
  showDoc(docHtml(t), t, {
    lnk: p.firma ? null : () => enlParte(id),
    tel: p.tel || '',
    mail: '',
    sub: 'Parte de trabajo ' + p.num + ' · ' + S.emp.nombre,
    msg: p.dias
      ? 'Hola, te envío el parte de horas de ' +
        mesTxt(p.mes) +
        ' (' +
        pclH(p.h) +
        '). ' +
        (p.firma
          ? 'Ya está firmado de conformidad. '
          : 'Si está todo correcto, fírmalo o respóndeme «Conforme» y te paso la factura del mes. ') +
        'Un saludo, ' +
        S.emp.nombre
      : 'Hola, te envío el parte del trabajo realizado' +
        (p.desc ? ' (' + p.desc + ')' : '') +
        ' el ' +
        p.f +
        '. ' +
        (p.firma
          ? 'Ya está firmado de conformidad. '
          : 'Si está todo correcto, respóndeme «Conforme» y te mando la factura. ') +
        'Un saludo, ' +
        S.emp.nombre
  });
  if (typeof clFotCargar === 'function') clFotCargar(document.getElementById('ov-doc'), 1);
  const bar = document.querySelector('#ov-doc .row span');
  if (bar) {
    const b = document.createElement('button');
    b.className = 'btn p';
    b.textContent = p.firma ? '✍️ Cambiar firma' : p.dias ? '✍️ Firma del encargado' : '✍️ Firma del cliente';
    b.onclick = () => {
      document.getElementById('ov-doc').remove();
      pclFirma(id);
    };
    bar.prepend(b);
    if (!p.dias && typeof obraOpts === 'function') {
      const ob = document.createElement('button');
      ob.className = 'btn';
      ob.textContent = '📁 ' + (obra(p.obra) ? 'Obra: ' + obra(p.obra).nombre : 'Pasar a una obra');
      ob.onclick = () => {
        document.getElementById('ov-doc').remove();
        pclObra(id);
      };
      bar.append(ob);
    }
  }
}
/* cambiar (o poner) la obra de un parte para el cliente */
function pclObra(id) {
  const p = pclF(id);
  if (!p) return;
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:480px"><div class="row"><b style="font-size:17px">📁 Obra del parte ${esc(p.num)}</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
 <p class="m">Cliente del parte: <b>${esc(p.cliente || '—')}</b>${p.firma ? ' · firmado por ' + esc(p.firma.n) : ''}</p>
 <label for="pcl-ob">¿A qué obra va?</label><select id="pcl-ob">${obraOpts(obra(p.obra) || (typeof ayObraSug === 'function' ? ayObraSug({ cli: p.cliente, dir: p.dirT, tel: p.tel }) : null))}</select>
 <label class="ck" style="margin-top:10px"><input type="checkbox" id="pcl-cl"> <span>Poner también el nombre del cliente de la obra en el parte</span></label>
 <div class="acts"><button type="button" class="btn ok" data-a="ok">Guardar</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelector('[data-a=x]').onclick = () => ov.remove();
  ov.querySelector('[data-a=ok]').onclick = () => {
    const v = ov.querySelector('#pcl-ob').value,
      o = v ? obra(+v) : null;
    p.obra = o ? o.id : null;
    if (o && ov.querySelector('#pcl-cl').checked) {
      p.cliente = o.nombre;
      if (!p.dirT) p.dirT = o.dir || '';
      if (!p.tel) p.tel = o.tel || '';
    }
    save();
    ov.remove();
    render();
    toast(o ? 'Parte ' + p.num + ' en la obra ' + onom(o) : 'Parte ' + p.num + ' sin obra');
  };
}
function pclFirma(id) {
  const p = pclF(id);
  if (!p) return;
  let st = [],
    cur = null;
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">✍️ Firma del cliente</b><button type="button" class="btn" data-a="x">Cancelar</button></div><p class="m">El cliente firma con el dedo dentro del recuadro. Al guardar, el parte queda como conforme.</p>
 <label>Nombre de quien firma</label><input id="fn" autocomplete="off" value="${esc((p.firma && p.firma.n) || p.cliente)}">
 <canvas id="fc" width="600" height="240" style="width:100%;aspect-ratio:5/2;background:#fff;border:1px solid var(--b);border-radius:10px;touch-action:none;margin-top:12px;display:block"></canvas>
 <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-a="cl">🧽 Borrar</button>${p.firma ? '<button type="button" class="btn" data-a="rm">Quitar firma guardada</button>' : ''}<button type="button" class="btn ok" data-a="ok">Guardar firma</button></div></div>`;
  document.body.appendChild(ov);
  const cv = ov.querySelector('#fc'),
    cx = cv.getContext('2d');
  const draw = () => {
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
  };
  const pt = e => {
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
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') return ov.remove();
    if (a === 'cl') {
      st = [];
      cur = null;
      return draw();
    }
    if (a === 'rm') {
      p.firma = null;
      p.estado = 'pendiente';
      p.fc = '';
      enlEstadoPcl(p);
      save();
      ov.remove();
      render();
      return pclVer(id);
    }
    if (!st.length) return toast('Falta la firma del cliente', 1);
    p.firma = { n: ov.querySelector('#fn').value.trim() || p.cliente, f: lhoy(), s: st, w: 600, h: 240 };
    p.estado = 'conforme';
    p.fc = lhoy();
    enlEstadoPcl(p);
    save();
    ov.remove();
    render();
    pclVer(id);
    toast('Firmado: parte conforme, ya puedes facturar');
  };
}
function fPcl(oid, eid, pre) {
  const o = oid ? obra(oid) : null,
    p = eid ? pclF(eid) : pre || {};
  if (eid && !p) return;
  if (
    eid &&
    p.firma &&
    !confirm(
      'Este parte ya está firmado. Si lo modificas se borrará la firma y habrá que firmarlo otra vez. ¿Continuar?'
    )
  )
    return;
  const mp = new Map();
  [
    ...S.obras.map(x => ({ n: x.nombre, tel: x.tel, dir: x.dir })),
    ...S.pres.map(x => ({ n: x.cliente, tel: x.tel, dir: x.dir }))
  ].forEach(x => {
    if (x.n && !mp.has(norm(x.n))) mp.set(norm(x.n), { n: x.n, tel: x.tel || '', dir: x.dir || '' });
  });
  const tipo0 = p.tipo || (o ? (o.aver ? 'Avería' : o.rep ? 'Reparación' : 'Instalación') : 'Instalación'),
    lug0 = p.dirT !== undefined ? p.dirT : p.dir || (o && o.dir) || '',
    ex = !!(p.hi || p.hf || p.obs || p.desc || p.tel || p.dsp),
    fc0 = [...new Set([...(p.auto ? pclAuto(p.auto.o, p.auto.f).fotos : []), ...(p.fotos || [])])],
    fs0 = eid ? p.fotos || [] : fc0;
  let au = p.auto || null;
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">📝 ${eid ? 'Editar parte' : 'Nuevo parte para cliente'}</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
 <label>Cliente</label><input id="pc" list="pcl-cl" autocomplete="off" value="${esc(p.cliente || (o && o.nombre) || '')}"><datalist id="pcl-cl">${[...mp.values()].map(c => `<option value="${esc(c.n)}"></option>`).join('')}</datalist>
 <label>Dirección del trabajo</label><input id="pl" autocomplete="off" value="${esc(lug0)}">
 <label>Tipo de trabajo</label><select id="pk">${PCL_T.map(x => `<option${x === tipo0 ? ' selected' : ''}>${x}</option>`).join('')}</select>
 <label>Horas trabajadas</label><input id="ph" type="number" inputmode="decimal" step="any" min="0" placeholder="Ej: 3.5" value="${p.h || ''}">
 <label>Trabajo realizado (una línea por cada cosa)</label><textarea id="pt" rows="4" placeholder="Ej:&#10;Cambio de diferencial&#10;Instalación de 3 enchufes en cocina">${esc(p.trab || '')}</textarea>
 <label>Materiales empleados (sin precios, una línea por material)</label><textarea id="pm" rows="3" placeholder="Ej:&#10;3 enchufes Simon 82&#10;15 m cable 2,5 mm²">${esc(p.mats || '')}</textarea>
 <label>¿Cómo queda el trabajo?</label><select id="pe"><option value="">— Sin decir —</option><option value="ok"${p.fin === 'ok' ? ' selected' : ''}>✅ Trabajo terminado</option><option value="pend"${p.fin === 'pend' ? ' selected' : ''}>⏳ Queda pendiente</option></select>
 <div id="pe2"${p.fin === 'pend' ? '' : ' hidden'}><label>Lo que falta (una cosa por línea: se apunta como tarea de la obra)</label><textarea id="pp" rows="3" placeholder="Ej:&#10;Colocar los embellecedores">${esc(p.pend || '')}</textarea></div>
 <label>Fotos para el parte</label><div id="pfo">${pclFotSel(fc0, fs0)}</div>
 <details${ex ? ' open' : ''} style="margin-top:12px"><summary style="cursor:pointer;color:var(--m)">Más opciones</summary>
 <label>Observaciones</label><textarea id="po" rows="3" placeholder="Ej: queda pendiente colocar los embellecedores">${esc(p.obs || '')}</textarea>
 <div style="display:flex;gap:10px"><div style="flex:1"><label>Hora de entrada</label><input id="hi" type="time" value="${esc(p.hi || '')}"></div><div style="flex:1"><label>Hora de salida</label><input id="hf" type="time" value="${esc(p.hf || '')}"></div></div>
 <p class="m" style="margin:4px 0 0">Si pones entrada y salida y dejas las horas vacías, se calculan solas.</p>
 <label>Desplazamientos (una línea por cada uno)</label><textarea id="pds" rows="2">${esc(p.dsp || '')}</textarea>
 <label>Trabajo / obra (opcional)</label><input id="pd" autocomplete="off" value="${esc(p.desc || (o && o.desc) || '')}">
 <label>Fecha</label><input id="pf" type="date" value="${p.f || lhoy()}">
 <label>WhatsApp del cliente</label><input id="pw" type="tel" inputmode="tel" value="${esc(p.tel || (o && o.tel) || '')}"></details>
 <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap">${o ? '<button type="button" class="btn" data-a="re">🔄 Actualizar desde el diario</button>' : ''}<button type="button" class="btn ok" data-a="ok">${eid ? 'Guardar' : 'Crear y enviar'}</button></div></div>`;
  const g = i => ov.querySelector('#' + i);
  g('pe').onchange = () => (g('pe2').hidden = g('pe').value !== 'pend');
  g('pc').onchange = () => {
    const c = mp.get(norm(g('pc').value));
    if (c) {
      if (!g('pw').value) g('pw').value = c.tel;
      if (!g('pl').value) g('pl').value = c.dir;
    }
  };
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'x') return ov.remove();
    if (b.dataset.a === 're') {
      /* vuelve a leer el diario, las checklists y las fotos de ese día */
      const A = pclAuto(o.id, g('pf').value || lhoy());
      g('pt').value = A.trab;
      g('pm').value = A.mats;
      g('pds').value = A.dsp;
      g('ph').value = A.h;
      g('hi').value = A.hi;
      g('hf').value = A.hf;
      g('pfo').innerHTML = pclFotSel(A.fotos, A.fotos);
      if (typeof clFotCargar === 'function') clFotCargar(g('pfo'));
      au = A.auto;
      return toast(
        A.trab || A.h || A.mats
          ? 'Rellenado con lo apuntado el ' + fD(A.f)
          : 'Ese día no hay nada apuntado en la obra',
        !(A.trab || A.h || A.mats)
      );
    }
    const cli = g('pc').value.trim(),
      trab = g('pt').value.trim(),
      hi = g('hi').value,
      hf = g('hf').value;
    let h = +g('ph').value;
    if (!(h > 0) && hi && hf) h = r2(pclMin(hi, hf) / 60);
    if (!cli) return toast('Pon el cliente', 1);
    if (!(h > 0)) return toast('Pon las horas trabajadas (o la hora de entrada y salida)', 1);
    if (!trab) return toast('Pon el trabajo realizado', 1);
    S.pcl = S.pcl || [];
    const d = {
      cliente: cli,
      dirT: g('pl').value.trim(),
      tipo: g('pk').value,
      desc: g('pd').value.trim(),
      h,
      hi,
      hf,
      trab,
      mats: g('pm').value.trim(),
      obs: g('po').value.trim(),
      f: g('pf').value || lhoy(),
      tel: g('pw').value.trim(),
      dsp: g('pds').value.trim(),
      fin: g('pe').value,
      pend: g('pe').value === 'pend' ? g('pp').value.trim() : '',
      fotos: [...ov.querySelectorAll('input[data-fo]:checked')].map(i => +i.dataset.fo || i.dataset.fo),
      ...(au ? { auto: au } : {})
    };
    let id;
    if (eid) {
      Object.assign(p, d);
      if (p.firma) {
        p.firma = null;
        p.estado = 'pendiente';
        p.fc = '';
        enlEstadoPcl(p);
      }
      id = p.id;
      if (p.lnk && PUB[p.lnk])
        enlPublica('pt', p, pclDoc(p), addD(lhoy(), 30), '').catch(e => console.warn(e));
    } else {
      id = uid();
      S.pcl.push({
        id,
        num: pclNum(),
        obra: o ? o.id : null,
        estado: 'pendiente',
        fc: '',
        firma: null,
        ...d
      });
    }
    const nt = pclPend(pclF(id));
    if (nt) toast(nt + ' tarea(s) pendientes apuntadas en la obra');
    save();
    ov.remove();
    pclv = 'pend';
    if (tab !== 'pcl' && !eid && !o) {
      tab = 'pcl';
    }
    render();
    if (!eid) pclVer(id);
  };
  document.body.appendChild(ov);
  if (typeof clFotCargar === 'function') clFotCargar(g('pfo'));
}
const pclConf = (id, v) => {
  const p = pclF(id);
  p.estado = v ? 'conforme' : 'pendiente';
  p.fc = v ? lhoy() : '';
  if (!v) p.firma = null;
  enlEstadoPcl(p);
  save();
  render();
  toast(v ? 'Parte marcado como conforme: ya puedes facturar' : 'Vuelve a estar pendiente');
};
const pclDel = id =>
  ask('¿Borrar este parte?', () => {
    enlBorra(pclF(id));
    S.pcl = (S.pcl || []).filter(x => x.id != id);
  });
function rPcl() {
  const A = S.pcl || [],
    pe = A.filter(p => p.estado !== 'conforme'),
    co = A.filter(p => p.estado === 'conforme'),
    L = (pclv === 'pend' ? pe : co).slice().sort((a, b) => b.f.localeCompare(a.f) || b.id - a.id);
  return `<div class="row"><h3>Partes para cliente</h3><button class="btn p" onclick="fPcl()">+ Nuevo parte</button></div><p class="m">Un parte rápido, sin precios, para que el cliente dé el visto bueno antes de enviarle la factura.</p>
 <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"><button class="btn${pclv === 'pend' ? ' p' : ''}" onclick="pclv='pend';render()">Sin visto bueno · ${pe.length}</button><button class="btn${pclv === 'conf' ? ' p' : ''}" onclick="pclv='conf';render()">Conformes · ${co.length}</button></div>${bx('pcl', 'Buscar cliente o trabajo...')}
 ${
   L.map(
     p => `<div class="card" data-s="${esc(norm([p.cliente, p.desc, p.trab, p.mats, p.num, p.tipo].join(' ')))}"><div class="row"><div><b>${esc(p.cliente)}</b>${p.desc ? `<br><span class="m">🔨 ${esc(p.desc)}</span>` : ''}<br><span class="m">${esc(p.num)} · ${esc(fD(p.f))} · ${pclH(p.h)}${p.tipo ? ' · ' + esc(p.tipo) : ''}</span></div><span class="tag">${p.estado === 'conforme' ? (p.firma ? (p.firma.rem ? '✍️ Firmado por enlace' : '✍️ Firmado') : '✅ Conforme') + (p.fc ? ' · ' + esc(p.fc) : '') : '⏳ Sin visto bueno'}</span></div>
 <div class="m" style="white-space:pre-line;margin:8px 0">${esc(p.trab)}</div>${p.fin === 'pend' && pclL(p.pend).length ? `<div class="m" style="margin:0 0 8px">⏳ Queda pendiente: ${esc(pclL(p.pend).join(' · '))}</div>` : p.fin === 'ok' ? '<div class="m" style="margin:0 0 8px">✅ Trabajo terminado</div>' : ''}${pclL(p.obs).length ? `<div class="m" style="margin:0 0 8px">⚠️ ${p.fin ? 'Observaciones' : 'Pendiente'}: ${esc(pclL(p.obs).join(' · '))}</div>` : ''}${(p.fotos || []).length ? `<div class="m" style="margin:0 0 8px">📷 ${p.fotos.length} foto(s)</div>` : ''}
 <div class="row" style="flex-wrap:wrap;gap:6px"><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ok" onclick="pclVer(${p.id})">📄 Ver / enviar</button>${p.firma ? '' : `<button class="btn p" onclick="pclFirma(${p.id})">✍️ Firma</button>`}${p.estado === 'conforme' ? `<button class="btn" onclick="pclConf(${p.id},0)">↩️ Quitar conforme</button>` : `<button class="btn" onclick="pclConf(${p.id},1)">✅ Conforme</button>`}${
   p.estado === 'conforme' && !p.dias
     ? (() => {
         const ob = p.obra && obra(p.obra);
         return ob && ob.fac
           ? `<span class="tag">🧾 ${esc(ob.fac.num)}</span>`
           : ob && ob.emc
             ? ''
             : `<button class="btn ok" onclick="pclFac(${p.id})">🧾 Facturar</button>`;
       })()
     : ''
 }</span><span style="display:flex;gap:6px"><button class="btn" aria-label="Editar" onclick="fPcl(null,${p.id})">✏️</button><button class="btn" aria-label="Borrar" onclick="pclDel(${p.id})">🗑️</button></span></div></div>`
   ).join('') ||
   `<p class="m">${pclv === 'pend' ? 'No hay partes pendientes de visto bueno. Crea uno con «+ Nuevo parte».' : 'Aún no hay partes marcados como conformes.'}</p>`
 }`;
}
