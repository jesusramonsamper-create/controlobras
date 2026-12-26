/* ---------- agenda ---------- */
const p2 = n => String(n).padStart(2, '0'),
  dstr = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()),
  addD = (ds, n) => {
    const d = new Date(ds + 'T12:00');
    d.setDate(d.getDate() + n);
    return dstr(d);
  },
  lhoy = (n = 0) => addD(dstr(new Date()), n);
let agM = lhoy().slice(0, 7),
  agD = lhoy(),
  agV = 'mes';
const AG_COL = {
    Visita: '#38bdf8',
    Trabajo: '#fbbf24',
    'Entrega de material': '#a78bfa',
    Cobro: '#34d399',
    Otro: '#94a3b8',
    Llamada: '#f472b6'
  },
  AG_ICO = {
    Visita: '👁️',
    Trabajo: '🔧',
    'Entrega de material': '📦',
    Cobro: '💶',
    Otro: '📌',
    Llamada: '📞'
  };
const agIco = e => (e.auto ? '💶' : AG_ICO[e.tipo] || '📌'),
  agCol = e => (e.auto ? AG_COL.Cobro : AG_COL[e.tipo] || AG_COL.Otro);
const REP = { sem: 'cada semana', mes: 'cada mes', '6m': 'cada 6 meses', ano: 'cada año' },
  RR = { sem: 'FREQ=WEEKLY', mes: 'FREQ=MONTHLY', '6m': 'FREQ=MONTHLY;INTERVAL=6', ano: 'FREQ=YEARLY' };
function ocurre(e, ds) {
  if (!e.rep) return e.ff && e.ff > e.f ? ds >= e.f && ds <= e.ff : e.f === ds;
  if (ds < e.f) return false;
  if (e.rep === 'sem')
    return Math.round((new Date(ds + 'T12:00') - new Date(e.f + 'T12:00')) / 864e5) % 7 === 0;
  const a = e.f.split('-').map(Number),
    b = ds.split('-').map(Number),
    n = e.rep === 'mes' ? 1 : e.rep === '6m' ? 6 : 12,
    dm = (b[0] - a[0]) * 12 + b[1] - a[1],
    last = new Date(b[0], b[1], 0).getDate();
  return dm % n === 0 && b[2] === Math.min(a[2], last);
}
const evs = ds =>
  [
    ...(S.age || [])
      .filter(e => ocurre(e, ds))
      .map(e => ({ ...e, f: ds, ok: e.rep ? (e.hechos || []).includes(ds) : !!e.ok })),
    ...S.obras
      .flatMap(docsO)
      .filter(d => d.v === ds && d.pen > 0.005)
      .map(d => ({
        id: 'c' + d.o.id + d.num,
        f: ds,
        hora: '',
        tit: 'Vence la factura ' + (d.ant ? 'de anticipo ' : '') + d.num + ' · ' + d.o.nombre,
        tipo: 'Cobro',
        auto: 1,
        pen: d.pen
      }))
  ].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
const dnom = ds =>
  new Date(ds + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const agDirE = e => e.dir || (e.obra && obra(e.obra) ? obra(e.obra).dir : '') || '';
const agOk = (id, ds) => {
  const e = S.age.find(x => x.id == id);
  if (e.rep) {
    e.hechos = e.hechos || [];
    const i = e.hechos.indexOf(ds);
    i < 0 ? e.hechos.push(ds) : e.hechos.splice(i, 1);
  } else e.ok = !e.ok;
  save();
  render();
};
const agDel = id => {
  const e = S.age.find(x => x.id == id);
  ask(e && e.rep ? '¿Borrar este evento y todas sus repeticiones?' : '¿Borrar este evento?', () => {
    S.age = S.age.filter(x => x.id != id);
  });
};
const agSel = ds => {
  agD = ds;
  agM = ds.slice(0, 7);
  render();
};
const agNav = n => {
  if (agV === 'sem') {
    agSel(addD(agD, 7 * n));
    return;
  }
  const [y, m] = agM.split('-').map(Number),
    d = new Date(y, m - 1 + n, 1);
  agM = d.getFullYear() + '-' + p2(d.getMonth() + 1);
  render();
};
const agVista = v => {
  agV = v;
  render();
};
function ruta(id) {
  const e = S.age.find(x => x.id == id),
    d = e ? agDirE(e) : '';
  if (!d) return toast('Este evento no tiene dirección', 1);
  window.open('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(d), '_blank');
}
function fVisita(pid) {
  const p = S.pres.find(x => x.id == pid);
  fEvt(null, {
    tit: 'Visita para presupuesto',
    tipo: 'Visita',
    cli: p.cliente,
    tel: p.tel || '',
    dir: p.dir,
    nota: p.desc || ''
  });
}
/* clientes conocidos (obras y presupuestos) con su teléfono y dirección */
function agClis() {
  const mp = new Map();
  [
    ...S.obras.map(x => ({ n: x.nombre, tel: x.tel, dir: x.dir })),
    ...S.pres.map(x => ({ n: x.cliente, tel: x.tel, dir: x.dir }))
  ].forEach(x => {
    if (x.n && !mp.has(norm(x.n))) mp.set(norm(x.n), { n: x.n, tel: x.tel || '', dir: x.dir || '' });
  });
  return mp;
}
/* horario de una cita en texto: «10:00 – 14:00», «Todo el día», «hasta el 27/12» */
const agHor = e =>
  [
    e.hora ? e.hora + (e.hf ? ' – ' + e.hf : '') : e.todo ? 'Todo el día' : '',
    e.ff && e.ff > e.f ? 'hasta el ' + fD(e.ff) : ''
  ]
    .filter(Boolean)
    .join(' · ');
const agTel = e => e.tel || (e.obra && obra(e.obra) ? obra(e.obra).tel : '') || '';
const agCli = e => e.cli || (e.obra && obra(e.obra) ? obra(e.obra).nombre : '') || '';
function fEvt(id, pre) {
  const e = id ? S.age.find(x => x.id == id) : null,
    pr = pre || {},
    g = k => (e ? e[k] : pr[k]) ?? '',
    mp = agClis(),
    h0 = e ? (e.hora ? 'h' : e.todo ? 'dia' : '') : 'h',
    TIP = ['Visita', 'Trabajo', 'Entrega de material', 'Cobro', 'Llamada', 'Otro'],
    RP = [
      ['', 'No se repite'],
      ['sem', 'Cada semana'],
      ['mes', 'Cada mes'],
      ['6m', 'Cada 6 meses'],
      ['ano', 'Cada año']
    ];
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<form class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">${e ? 'Editar cita' : 'Nueva cita'}</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
 <label>Qué es (ej: Visita para presupuesto)</label><input name="tit" required value="${esc(g('tit'))}">
 <label>Tipo</label><select name="tipo">${TIP.map(t => `<option${t === (g('tipo') || 'Visita') ? ' selected' : ''}>${t}</option>`).join('')}</select>
 <label>Obra (opcional)</label><select name="obra"><option value="">— Ninguna —</option>${S.obras.map(o => `<option value="${o.id}"${String(o.id) === String(g('obra')) ? ' selected' : ''}>${esc(o.nombre + (o.desc ? ' · ' + o.desc : ''))}</option>`).join('')}</select>
 <label>Cliente (para quién es)</label><input name="cli" list="ag-cl" autocomplete="off" value="${esc(g('cli'))}"><datalist id="ag-cl">${[...mp.values()].map(c => `<option value="${esc(c.n)}"></option>`).join('')}</datalist>
 <label>Teléfono</label><input name="tel" type="tel" inputmode="tel" value="${esc(g('tel'))}">
 <label>Dirección (para «Cómo llegar»)</label><input name="dir" autocomplete="off" value="${esc(g('dir'))}">
 <label>Día</label><input name="f" type="date" required value="${esc(e ? e.f : pr.f || agD)}">
 <label>Horario</label><select name="hor"><option value="h"${h0 === 'h' ? ' selected' : ''}>Con hora</option><option value="dia"${h0 === 'dia' ? ' selected' : ''}>Todo el día</option><option value=""${h0 === '' ? ' selected' : ''}>Sin hora (solo aviso a la hora de los avisos)</option></select>
 <div data-v="h" style="display:flex;gap:10px"><div style="flex:1"><label>Desde</label><input name="hora" type="time" value="${esc(g('hora'))}"></div><div style="flex:1"><label>Hasta</label><input name="hf" type="time" value="${esc(g('hf'))}"></div></div>
 <div data-v="ff"><label>Último día (si dura varios días)</label><input name="ff" type="date" value="${esc(g('ff'))}"></div>
 <label>Repetir</label><select name="rep">${RP.map(([a, b]) => `<option value="${a}"${a === (g('rep') || '') ? ' selected' : ''}>${b}</option>`).join('')}</select>
 <label>Nota (qué hay que hacer, qué llevar…)</label><textarea name="nota" rows="3">${esc(g('nota'))}</textarea>
 <div class="row" style="margin-top:14px"><button type="button" class="btn" data-a="x">Cancelar</button><button class="btn p">Guardar</button></div></form>`;
  document.body.appendChild(ov);
  const F = ov.querySelector('form'),
    q = n => F.elements[n],
    vis = () => {
      ov.querySelector('[data-v="h"]').style.display = q('hor').value === 'h' ? 'flex' : 'none';
      ov.querySelector('[data-v="ff"]').style.display = q('hor').value && !q('rep').value ? '' : 'none';
    };
  q('hor').onchange = q('rep').onchange = vis;
  vis();
  const rell = (n, t, d) => {
    if (n && !q('cli').value) q('cli').value = n;
    if (t && !q('tel').value) q('tel').value = t;
    if (d && !q('dir').value) q('dir').value = d;
  };
  q('obra').onchange = () => {
    const o = obra(+q('obra').value);
    if (o) rell(o.nombre, o.tel, o.dir);
  };
  q('cli').onchange = () => {
    const c = mp.get(norm(q('cli').value));
    if (c) rell('', c.tel, c.dir);
  };
  ov.querySelectorAll('[data-a="x"]').forEach(b => (b.onclick = () => ov.remove()));
  F.onsubmit = ev => {
    ev.preventDefault();
    const hor = q('hor').value,
      f0 = q('f').value,
      x = {
        tit: q('tit').value.trim(),
        tipo: q('tipo').value,
        f: f0,
        hora: hor === 'h' ? q('hora').value : '',
        hf: hor === 'h' && q('hora').value ? q('hf').value : '',
        todo: hor === 'dia' ? 1 : 0,
        ff: hor && !q('rep').value && q('ff').value > f0 ? q('ff').value : '',
        rep: q('rep').value,
        cli: q('cli').value.trim(),
        tel: q('tel').value.trim(),
        dir: q('dir').value.trim(),
        obra: q('obra').value ? +q('obra').value : '',
        nota: q('nota').value.trim()
      };
    if (!x.tit || !x.f) return toast('Pon qué es y el día', 1);
    if (x.hora && x.hf && x.hf <= x.hora && !x.ff)
      return toast('La hora de fin tiene que ser después de la de inicio', 1);
    S.age = S.age || [];
    if (e) {
      Object.assign(e, x);
      if (!x.rep) delete e.hechos;
    } else S.age.push({ id: uid(), ok: false, ...x });
    agD = x.f;
    agM = x.f.slice(0, 7);
    tab = 'agenda';
    ov.remove();
    save();
    render();
  };
}
function icsEvt(id) {
  const e = S.age.find(x => x.id == id),
    d = e.f.replace(/-/g, ''),
    esc2 = q =>
      String(q || '')
        .replace(/[\\;,]/g, m => '\\' + m)
        .replace(/\n/g, '\\n');
  let a, b, al;
  if (e.hora) {
    const h = +e.hora.slice(0, 2),
      m = e.hora.slice(3, 5);
    a = 'DTSTART:' + d + 'T' + p2(h) + m + '00';
    b = 'DTEND:' + d + 'T' + (e.hf ? e.hf.replace(':', '') : p2((h + 1) % 24) + m) + '00';
    al = '-P1D';
  } else {
    const n = new Date(e.f + 'T12:00');
    n.setDate(n.getDate() + 1);
    a = 'DTSTART;VALUE=DATE:' + d;
    b = 'DTEND;VALUE=DATE:' + n.getFullYear() + p2(n.getMonth() + 1) + p2(n.getDate());
    al = '-PT15H';
  }
  const ob = e.obra ? obra(e.obra) : null,
    loc = agDirE(e),
    t = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//ControlObras//ES',
      'BEGIN:VEVENT',
      'UID:' + e.id + '@controlobras',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
      a,
      b,
      e.rep ? 'RRULE:' + RR[e.rep] : '',
      'SUMMARY:' + esc2(e.tit),
      'DESCRIPTION:' + esc2((e.tipo || '') + (ob ? ' · ' + ob.nombre : '') + (e.nota ? ' · ' + e.nota : '')),
      loc ? 'LOCATION:' + esc2(loc) : '',
      'BEGIN:VALARM',
      'TRIGGER:' + al,
      'ACTION:DISPLAY',
      'DESCRIPTION:Recordatorio',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ]
      .filter(Boolean)
      .join('\r\n');
  dl('evento_' + e.f + '.ics', new Blob([t], { type: 'text/calendar' }), 1);
}
const agRow = (e, fd) => {
  const ad = agDirE(e);
  return `<div class="ln" style="align-items:center;border-left:3px solid ${agCol(e)};padding-left:8px"><span>${agIco(e)} ${fd ? `<span class="tag">${esc(dnom(e.f))}</span> ` : ''}<b style="${e.ok ? 'text-decoration:line-through;color:var(--m)' : ''}">${esc(e.tit)}</b><br><span class="m">${agHor(e) ? '<b>' + esc(agHor(e)) + '</b> · ' : ''}${esc(e.tipo)}${e.rep ? ' · 🔁 ' + REP[e.rep] : ''}${!e.auto && agCli(e) ? ' · 👤 ' + esc(agCli(e)) : ''}${ad ? ' · ' + esc(ad) : ''}${e.nota ? ' · ' + esc(e.nota) : ''}${e.pen ? ' · pendiente ' + f(e.pen) : ''}</span></span><span>${e.auto ? '' : `<input type="checkbox" ${e.ok ? 'checked' : ''} onchange="agOk(${e.id},'${e.f}')" style="width:20px;height:20px">${agTel(e) ? `<a class="btn" aria-label="Llamar" href="tel:${esc(String(agTel(e)).replace(/[^\d+]/g, ''))}" style="text-decoration:none">📞</a>` : ''}${e.pdt && !e.rep && !e.ok ? `<button class="btn" aria-label="Volver a pendientes" title="Volver a pendientes" onclick="pdVuelve(${e.id})">↩️</button>` : ''}<button class="btn" aria-label="Editar" onclick="fEvt(${e.id})">✏️</button><button class="btn ko" aria-label="Borrar" onclick="agDel(${e.id})">🗑️</button>`}</span></div>`;
};
function resumenDia(force) {
  const td = lhoy(),
    h = evs(td).filter(e => !e.ok),
    m = evs(lhoy(1)).filter(e => !e.ok),
    at = (S.age || [])
      .filter(e => !e.rep && !e.ok && (e.ff || e.f) < td)
      .sort((a, b) => a.f.localeCompare(b.f)),
    ven = S.obras.flatMap(docsO).filter(d => d.v && d.v < td && d.pen > 0.005);
  if (!force) {
    if (!h.length && !m.length && !at.length && !ven.length) return;
    try {
      if (localStorage.getItem('co_resumen') === td) return;
      localStorage.setItem('co_resumen', td);
    } catch (_) {}
  }
  const li = (e, fd) =>
      `<div class="ln" style="border-left:3px solid ${agCol(e)};padding-left:8px"><span>${agIco(e)} ${fd ? `<span class="tag">${esc(dnom(e.f))}</span> ` : ''}<b>${esc(e.tit)}</b><br><span class="m">${agHor(e) ? '<b>' + esc(agHor(e)) + '</b> · ' : ''}${esc(e.tipo)}${agCli(e) ? ' · 👤 ' + esc(agCli(e)) : ''}${agDirE(e) ? ' · ' + esc(agDirE(e)) : ''}</span></span></div>`,
    sec = (t, L, fn) =>
      L.length
        ? `<div class="m" style="margin:12px 0 2px"><b>${t}</b></div>` + L.map(x => fn(x)).join('')
        : '';
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<div class="box"><h3 style="margin:0">☀️ Resumen de hoy</h3><p class="m" style="text-transform:capitalize">${esc(dnom(td))}</p>${h.length ? sec('Hoy', h, e => li(e)) : '<p class="m">Hoy no tienes nada apuntado.</p>'}${sec('⚠️ Atrasados', at, e => li(e, 1))}${sec('Facturas vencidas sin cobrar', ven, d => `<div class="ln"><span>💶 <b>${esc(d.o.nombre)}</b><br><span class="m">${esc(d.num)} · venció ${esc(d.v)}</span></span><span><b style="color:#fbbf24">${f(d.pen)}</b></span></div>`)}${sec('Mañana', m, e => li(e))}
 <div class="row" style="margin-top:14px"><button class="btn p" id="ra">📅 Ir a la agenda</button><button class="btn" id="rx">Cerrar</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector('#rx').onclick = () => o.remove();
  o.querySelector('#ra').onclick = () => {
    o.remove();
    tab = 'agenda';
    agD = td;
    agM = td.slice(0, 7);
    render();
  };
}
function rAgenda() {
  const [Yy, Mm] = agM.split('-').map(Number),
    first = new Date(Yy, Mm - 1, 1),
    dim = new Date(Yy, Mm, 0).getDate(),
    off = (first.getDay() + 6) % 7,
    td = lhoy();
  const mes = first.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const prox = [];
  for (let n = 0; n < 7; n++)
    evs(lhoy(n))
      .filter(e => !e.ok)
      .forEach(e => prox.push(e));
  const atr = (S.age || []).filter(e => !e.rep && !e.ok && e.f < td).sort((a, b) => a.f.localeCompare(b.f));
  const leyenda = `<p class="m" style="display:flex;flex-wrap:wrap;gap:4px 12px;margin:10px 0 0">${Object.entries(
    AG_COL
  )
    .map(
      ([k, c]) =>
        `<span><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${c}"></i> ${k}</span>`
    )
    .join('')}</p>`;
  let vista;
  if (agV === 'sem') {
    const lun = addD(agD, -((new Date(agD + 'T12:00').getDay() + 6) % 7)),
      dias = [...Array(7)].map((_, i) => addD(lun, i));
    vista =
      `<div class="card"><div class="row"><button class="btn" aria-label="Semana anterior" onclick="agNav(-1)">◀</button><b>${esc(dnom(lun))} – ${esc(dnom(dias[6]))}</b><button class="btn" aria-label="Semana siguiente" onclick="agNav(1)">▶</button></div>${leyenda}</div>` +
      dias
        .map(ds => {
          const L = evs(ds);
          return `<div class="card" style="padding:10px 14px${ds === td ? ';border-color:#10b981' : ''}"><div class="row"><b style="text-transform:capitalize">${esc(dnom(ds))}${ds === td ? ' · hoy' : ''}</b><button class="btn" aria-label="Añadir evento este día" onclick="fEvt(null,{f:'${ds}'})">+</button></div>${L.map(e => agRow(e)).join('') || '<p class="m" style="margin:4px 0">Libre</p>'}</div>`;
        })
        .join('');
  } else {
    let cells = '';
    for (let i = 0; i < off; i++) cells += '<span></span>';
    for (let d = 1; d <= dim; d++) {
      const ds = Yy + '-' + p2(Mm) + '-' + p2(d),
        L = evs(ds),
        cs = {};
      L.forEach(e => {
        const c = agCol(e);
        cs[c] = !!cs[c] || !e.ok;
      });
      cells += `<button class="${ds === agD ? 'on' : ''}${ds === td ? ' td' : ''}" onclick="agSel('${ds}')">${d}${
        L.length
          ? `<span class="dots">${Object.entries(cs)
              .map(([c, p]) => `<i style="background:${c}${p ? '' : ';opacity:.35'}"></i>`)
              .join('')}</span>`
          : ''
      }</button>`;
    }
    vista = `<div class="card"><div class="row"><button class="btn" aria-label="Mes anterior" onclick="agNav(-1)">◀</button><b style="text-transform:capitalize">${esc(mes)}</b><button class="btn" aria-label="Mes siguiente" onclick="agNav(1)">▶</button></div>
  <div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<b>${x}</b>`).join('')}${cells}</div>${leyenda}</div>
  <div class="card"><div class="row"><b>${esc(dnom(agD))}</b><button class="btn" onclick="fEvt()">+ Evento</button></div>${
    evs(agD)
      .map(e => agRow(e))
      .join('') || '<p class="m">Sin eventos este día.</p>'
  }<p class="m">Los vencimientos de facturas pendientes aparecen solos.</p></div>`;
  }
  return `<div class="row"><h3>Calendario</h3><button class="btn p" onclick="fEvt()">+ Evento</button></div>${typeof calLinea === 'function' ? calLinea() : ''}
 <div class="row" style="margin-bottom:10px"><button class="btn${agV === 'mes' ? ' p' : ''}" onclick="agVista('mes')">Mes</button><button class="btn${agV === 'sem' ? ' p' : ''}" onclick="agVista('sem')">Semana</button></div>
 <input class="bsc" type="search" placeholder="🔍 Buscar evento..." value="${esc(bq.agenda || '')}" oninput="bq.agenda=this.value;agBusca()" autocomplete="off"><div id="agres"></div>
 <button class="btn" style="width:100%;margin-bottom:12px;min-height:42px" onclick="resumenDia(1)">☀️ Resumen de hoy</button>
 ${pdSin().length ? `<button class="btn" style="width:100%;margin-bottom:12px;min-height:42px" onclick="go('pdt')">🗒️ Cosas pendientes sin fecha · ${pdSin().length}</button>` : ''}
 ${atr.length ? `<div class="card" style="border-color:#b45309"><b style="color:#fbbf24">⚠️ Atrasados</b>${atr.map(e => agRow(e, 1)).join('')}</div>` : ''}
 <div class="card"><b>Próximos 7 días</b>${prox.map(e => agRow(e, 1)).join('') || '<p class="m">Nada pendiente en los próximos días.</p>'}</div>
 ${vista}`;
}
