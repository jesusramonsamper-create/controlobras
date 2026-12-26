/* ---------- pendientes y órdenes de trabajo (lo que hay que hacer y llevar; lo hecho va al diario) ---------- */
let ptOpen = null,
  ptv = 'pend';
const ptF = id => S.partes.find(x => x.id == id);
function pickHerr(title, have, cb) {
  if (!(S.herr || []).length) return toast('Primero añade herramientas en la pestaña Herramientas', 1);
  const o = document.createElement('div'),
    sel = new Set();
  o.className = 'ov';
  o.innerHTML = `<div class="box" style="max-width:520px;padding:0;display:flex;flex-direction:column;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px)"><div style="padding:14px 16px 10px;border-bottom:1px solid var(--b)"><div class="row"><b style="font-size:17px">${esc(title)}</b><button type="button" class="btn" data-a="x">Cancelar</button></div><input id="hq" class="bsc" placeholder="🔍 Buscar herramienta..." autocomplete="off"></div><div id="hl2" style="overflow:auto;flex:1;padding:4px 16px"></div><div style="padding:10px 16px;border-top:1px solid var(--b)"><button type="button" class="btn p" id="hok" data-a="ok" style="width:100%">Añadir</button></div></div>`;
  const btn = () => {
    const n = sel.size,
      b = o.querySelector('#hok');
    b.textContent = n ? 'Añadir ' + n + ' herramienta' + (n == 1 ? '' : 's') : 'Añadir';
    b.disabled = !n;
  };
  const draw = () => {
    const w = norm(o.querySelector('#hq').value).split(/\s+/).filter(Boolean),
      L = S.herr.filter(h => w.every(x => norm(h.nom + ' ' + ubT(h)).includes(x)));
    o.querySelector('#hl2').innerHTML =
      L.map(h => {
        const ya = have.has(h.id);
        return `<label class="ln" style="align-items:center;cursor:pointer${ya ? ';opacity:.5' : ''}"><span style="display:flex;gap:12px;align-items:center"><input type="checkbox" data-id="${h.id}" ${ya ? 'disabled checked' : sel.has(h.id) ? 'checked' : ''} style="width:24px;height:24px;flex-shrink:0"><span>${esc(h.nom)}<br><span class="m">📍 ${esc(ubT(h))}${ya ? ' · ya está' : ''}</span></span></span></label>`;
      }).join('') || '<p class="m" style="padding:12px 0">Sin resultados</p>';
    btn();
  };
  o.onchange = e => {
    const c = e.target.closest('input[data-id]');
    if (!c) return;
    c.checked ? sel.add(+c.dataset.id) : sel.delete(+c.dataset.id);
    btn();
  };
  o.oninput = e => {
    if (e.target.id === 'hq') draw();
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'x') o.remove();
    else if (b.dataset.a === 'ok' && sel.size) {
      cb(S.herr.filter(h => sel.has(h.id)));
      save();
      o.remove();
      render();
    }
  };
  document.body.appendChild(o);
  draw();
}
function fQL(oid, tid) {
  const o = obra(oid),
    t = o.tareas.find(x => x.id == tid);
  t.mats = t.mats || [];
  t.herr = t.herr || [];
  const ov = document.createElement('div');
  ov.className = 'ov';
  const draw = () => {
    ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">🧰 ${esc(t.t)}</b><button type="button" class="btn p" data-a="ok">Hecho</button></div><p class="m">Lo que hay que llevar para hacer esta tarea. Se copia a la orden de trabajo.</p>
 <div class="m"><b>Materiales</b></div>${t.mats.map((m, i) => `<div class="ln" data-i="${i}" style="align-items:center"><span>${esc(m.nom)} × ${m.cant}${m.u ? ' ' + esc(m.u) : ''}</span><span><button type="button" class="btn ko" data-a="rm" aria-label="Quitar">✕</button></span></div>`).join('') || '<p class="m">Ninguno</p>'}
 <div style="display:flex;gap:8px;margin:6px 0 12px"><button type="button" class="btn" data-a="ms" style="flex:1">+ Del stock</button><button type="button" class="btn" data-a="ml" style="flex:1">+ Libre</button></div>
 <div class="m"><b>Herramientas</b></div>${t.herr.map((h, i) => `<div class="ln" data-j="${i}" style="align-items:center"><span>${esc(h.nom)}</span><span><button type="button" class="btn ko" data-a="rh" aria-label="Quitar">✕</button></span></div>`).join('') || '<p class="m">Ninguna</p>'}
 <button type="button" class="btn" data-a="hh" style="width:100%;margin-top:6px">+ Herramientas</button></div>`;
  };
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a,
      ln = b.closest('.ln');
    if (a === 'ok') {
      save();
      ov.remove();
      render();
    } else if (a === 'rm') {
      t.mats.splice(+ln.dataset.i, 1);
      save();
      draw();
    } else if (a === 'rh') {
      t.herr.splice(+ln.dataset.j, 1);
      save();
      draw();
    } else if (a === 'ms') {
      if (!S.stock.length) return toast('Añade material al stock', 1);
      form(
        'Material del almacén',
        [
          {
            k: 'mid',
            l: 'Material (escribe para buscar)',
            b: S.stock.map(s => [s.id, `${s.nombre} · stock ${s.cantidad} ${s.unidad}`])
          },
          { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 }
        ],
        d => {
          const s = stk(d.mid),
            c = +d.c;
          if (!s || !(c > 0)) return false;
          t.mats.push({
            id: uid(),
            mid: s.id,
            nom: s.nombre,
            cant: c,
            u: s.unidad !== 'unidades' ? s.unidad : ''
          });
          draw();
        }
      );
    } else if (a === 'ml')
      form(
        'Material libre',
        [
          { k: 'n', l: 'Material (ej: cable 2,5 mm)', r: 1 },
          { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 },
          { k: 'u', l: 'Unidad (m, u, caja...)' }
        ],
        d => {
          if (!(+d.c > 0)) return false;
          t.mats.push({ id: uid(), nom: d.n.trim(), cant: +d.c, u: d.u.trim() });
          draw();
        }
      );
    else if (a === 'hh')
      pickHerr('Herramientas para la tarea', new Set(t.herr.map(h => h.hid)), L => {
        L.forEach(h => t.herr.push({ id: uid(), hid: h.id, nom: h.nom }));
        draw();
      });
  };
  document.body.appendChild(ov);
  draw();
}
function fTareaG() {
  const O = S.obras.filter(o => o.estado !== 'Terminada');
  if (!O.length) return toast('No hay obras en curso', 1);
  form(
    'Nueva tarea pendiente',
    [
      { k: 'o', l: 'Obra', o: O.map(o => [o.id, o.nombre + (o.desc ? ' · ' + o.desc : '')]) },
      { k: 't', l: 'Tarea', r: 1 }
    ],
    d => {
      const ob = obra(d.o);
      ob.tareas = ob.tareas || [];
      ob.tareas.push({ id: uid(), t: String(d.t).trim(), ok: false });
    }
  );
}
const tarN = t => (t.mats || []).length + (t.herr || []).length;
function rTpend() {
  const O = S.obras.filter(o => o.estado !== 'Terminada' && (o.tareas || []).some(t => !t.ok)),
    tg = o => (o.aver ? '🚨 Avería' : o.rep ? '⚙️ Reparación' : '⚡ Obra');
  return `<div class="row"><h3>Tareas pendientes</h3><button class="btn p" onclick="fTareaG()">+ Tarea</button></div>${bx('tpend', 'Buscar tarea u obra...')}${
    O.map(
      o =>
        `<div class="card" data-s="${esc(norm([o.nombre, o.desc, ...o.tareas.map(t => t.t)].join(' ')))}"><b>${esc(o.nombre)}</b> <span class="tag">${tg(o)}</span>${o.desc ? `<br><span class="m">🔨 ${esc(o.desc)}</span>` : ''}${o.tareas
          .filter(t => !t.ok)
          .map(
            t =>
              `<div class="ln" style="align-items:center"><label style="display:flex;gap:12px;align-items:center;flex:1;cursor:pointer"><input type="checkbox" onchange="togTar(${o.id},${t.id})" style="width:24px;height:24px;flex-shrink:0"><span>${esc(t.t)}</span></label><button class="btn" aria-label="Qué llevar" onclick="fQL(${o.id},${t.id})">🧰${tarN(t) ? ' ' + tarN(t) : ''}</button></div>`
          )
          .join(
            ''
          )}<div style="margin-top:8px"><button class="btn p" onclick="crearParte(${o.id})">📋 Crear orden de trabajo</button></div></div>`
    ).join('') || '<p class="m">No hay tareas pendientes. Apúntalas con «+ Tarea» o dentro de cada obra.</p>'
  }`;
}
function addMatPt(pt, m) {
  const k = m.mid ? 's' + m.mid : 'n' + norm(m.nom),
    e = pt.mats.find(x => (x.mid ? 's' + x.mid : 'n' + norm(x.nom)) === k);
  if (e) e.cant = r2(e.cant + (+m.cant || 1));
  else pt.mats.push({ id: uid(), mid: m.mid, nom: m.nom, cant: +m.cant || 1, u: m.u || '', ok: false });
}
function addHerrPt(pt, h) {
  if (pt.herr.some(x => (h.hid && x.hid === h.hid) || norm(x.nom) === norm(h.nom))) return;
  pt.herr.push({ id: uid(), hid: h.hid, nom: h.nom, ok: false });
}
function crearParte(oid) {
  const o = obra(oid),
    T = (o.tareas || []).filter(t => !t.ok);
  if (!T.length) return toast('Esta obra no tiene tareas pendientes: apúntalas primero', 1);
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">📋 Crear orden de trabajo</b><button type="button" class="btn" data-a="x">Cancelar</button></div><p class="m">${esc(o.nombre)}${o.desc ? ' · ' + esc(o.desc) : ''}</p><label>📝 Tareas que se hacen en esta orden</label>${T.map(t => `<label class="ln" style="align-items:center;cursor:pointer"><span style="display:flex;gap:12px;align-items:center"><input type="checkbox" data-t="${t.id}" checked style="width:24px;height:24px;flex-shrink:0"><span>${esc(t.t)}</span></span></label>`).join('')}
 <label>🔧 Herramientas a llevar</label><div id="ph"></div><label>📦 Materiales a llevar</label><div id="pm"></div>
 <label>Fecha del trabajo</label><input id="pf" type="date" value="${lhoy()}"><div style="display:flex;gap:10px"><div style="flex:1"><label>Desde</label><input id="ph1" type="time"></div><div style="flex:1"><label>Hasta</label><input id="ph2" type="time"></div></div><label>Último día (si dura varios días)</label><input id="pff" type="date"><label>Quién lo hace (opcional)</label><input id="pq" autocomplete="off"><div class="acts"><button type="button" class="btn ok" data-a="ok">Crear orden</button></div></div>`;
  /* herramientas y materiales que se ofrecen: los de las tareas marcadas y los de la lista de la obra sin marcar */
  const offH = new Map(),
    offM = new Map(),
    quitH = new Set(),
    quitM = new Set();
  const kM = m => (m.mid ? 's' + m.mid : 'n' + norm(m.nom)),
    kH = h => 'n' + norm(h.nom);
  const ofertas = () => {
    const ids = [...ov.querySelectorAll('input[data-t]:checked')].map(i => i.dataset.t);
    offH.clear();
    offM.clear();
    T.filter(t => ids.includes(String(t.id))).forEach(t => {
      (t.herr || []).forEach(h => offH.set(kH(h), { hid: h.hid, nom: h.nom }));
      (t.mats || []).forEach(m => {
        const k = kM(m),
          e = offM.get(k);
        e
          ? (e.cant = r2(e.cant + (+m.cant || 1)))
          : offM.set(k, { mid: m.mid, nom: m.nom, cant: +m.cant || 1, u: m.u || '' });
      });
    });
    (o.chk || [])
      .filter(c => !c.ok)
      .forEach(c => {
        if (c.t === 'herr') {
          const hh = (S.herr || []).find(z => norm(z.nom) === norm(c.nom));
          if (!offH.has(kH(c))) offH.set(kH(c), { hid: hh && hh.id, nom: c.nom });
        } else if (!offM.has(kM(c)))
          offM.set(kM(c), { mid: c.mid, nom: c.nom, cant: c.cant || 1, u: c.u || '' });
      });
    const li = (M, Q, a, fm) =>
      [...M]
        .map(
          ([k, x]) =>
            `<label class="ln" style="align-items:center;cursor:pointer"><span style="display:flex;gap:12px;align-items:center"><input type="checkbox" data-${a}="${esc(k)}" ${Q.has(k) ? '' : 'checked'} style="width:24px;height:24px;flex-shrink:0"><span>${fm(x)}</span></span></label>`
        )
        .join('') ||
      '<p class="m" style="margin:4px 0">Ninguna en la obra ni en las tareas. Las puedes añadir luego en la orden.</p>';
    ov.querySelector('#ph').innerHTML = li(offH, quitH, 'h', x => esc(x.nom));
    ov.querySelector('#pm').innerHTML = li(
      offM,
      quitM,
      'm',
      x => esc(x.nom) + ` <b>× ${x.cant}${x.u ? ' ' + esc(x.u) : ''}</b>`
    );
  };
  ov.onchange = e => {
    const i = e.target;
    if (i.dataset.t) ofertas();
    else if (i.dataset.h) i.checked ? quitH.delete(i.dataset.h) : quitH.add(i.dataset.h);
    else if (i.dataset.m) i.checked ? quitM.delete(i.dataset.m) : quitM.add(i.dataset.m);
  };
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'x') ov.remove();
    else if (b.dataset.a === 'ok') {
      const ids = [...ov.querySelectorAll('input[data-t]:checked')].map(i => i.dataset.t),
        tasks = T.filter(t => ids.includes(String(t.id)));
      if (!tasks.length) return toast('Elige al menos una tarea', 1);
      const f = ov.querySelector('#pf').value || lhoy(),
        q = ov.querySelector('#pq').value.trim(),
        pt = {
          id: uid(),
          obra: o.id,
          f,
          quien: q,
          nota: '',
          estado: 'pendiente',
          tareas: tasks.map(t => ({ id: uid(), tid: t.id, t: t.t, ok: false })),
          mats: [],
          herr: []
        };
      offH.forEach((h, k) => quitH.has(k) || addHerrPt(pt, h));
      offM.forEach((m, k) => quitM.has(k) || addMatPt(pt, m));
      S.partes.push(pt);
      S.age = S.age || [];
      S.age.push({
        id: uid(),
        ok: false,
        tit: 'Orden · ' + o.nombre + (o.desc ? ' · ' + o.desc : ''),
        tipo: 'Trabajo',
        f,
        hora: ov.querySelector('#ph1').value,
        hf: ov.querySelector('#ph1').value ? ov.querySelector('#ph2').value : '',
        todo: ov.querySelector('#ph1').value ? 0 : 1,
        ff: ov.querySelector('#pff').value > f ? ov.querySelector('#pff').value : '',
        rep: '',
        cli: o.nombre,
        tel: o.tel || '',
        dir: o.dir || '',
        obra: o.id,
        nota: q ? 'Responsable: ' + q : '',
        parte: pt.id
      });
      ptOpen = pt.id;
      ptv = 'pend';
      tab = 'partes';
      save();
      ov.remove();
      render();
      window.scrollTo(0, 0);
    }
  };
  document.body.appendChild(ov);
  ofertas();
}
const ptArr = (p, k) => (k === 't' ? p.tareas : k === 'm' ? p.mats : p.herr);
const ptTog = (pid, k, id) => {
  const x = ptArr(ptF(pid), k).find(z => z.id == id);
  x.ok = !x.ok;
  save();
  render();
};
const ptDel = (pid, k, id) => {
  const p = ptF(pid),
    a = ptArr(p, k),
    i = a.findIndex(z => z.id == id);
  a.splice(i, 1);
  save();
  render();
};
const ptCant = (pid, id) => {
  const m = ptF(pid).mats.find(z => z.id == id);
  form('Cantidad: ' + m.nom, [{ k: 'c', l: 'Cantidad', t: 'number', v: m.cant, r: 1 }], d => {
    if (!(+d.c > 0)) return false;
    m.cant = +d.c;
  });
};
const ptMatS = pid => {
  const p = ptF(pid);
  if (!S.stock.length) return toast('Añade material al stock', 1);
  form(
    'Material del almacén',
    [
      {
        k: 'mid',
        l: 'Material (escribe para buscar)',
        b: S.stock.map(s => [s.id, `${s.nombre} · stock ${s.cantidad} ${s.unidad}`])
      },
      { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 }
    ],
    d => {
      const s = stk(d.mid),
        c = +d.c;
      if (!s || !(c > 0)) return false;
      addMatPt(p, { mid: s.id, nom: s.nombre, cant: c, u: s.unidad !== 'unidades' ? s.unidad : '' });
    }
  );
};
/* varios materiales del almacén de una vez, como las herramientas (y alguno que no esté en el almacén) */
const ptMats = pid => {
  const p = ptF(pid);
  pickMat(
    '📦 Materiales para la orden',
    new Set(p.mats.map(m => (m.mid ? 's' + m.mid : 'n' + norm(m.nom)))),
    L => L.forEach(m => addMatPt(p, m))
  );
};
const ptMatL = pid => {
  const p = ptF(pid);
  form(
    'Material libre',
    [
      { k: 'n', l: 'Material', r: 1 },
      { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 },
      { k: 'u', l: 'Unidad (m, u, caja...)' }
    ],
    d => {
      if (!(+d.c > 0)) return false;
      addMatPt(p, { nom: d.n.trim(), cant: +d.c, u: d.u.trim() });
    }
  );
};
const ptHerr = pid => {
  const p = ptF(pid);
  pickHerr('Herramientas para la orden', new Set(p.herr.map(h => h.hid)), L =>
    L.forEach(h => addHerrPt(p, { hid: h.id, nom: h.nom }))
  );
};
const ptDatos = pid => {
  const p = ptF(pid);
  form(
    'Datos de la orden',
    [
      { k: 'f', l: 'Fecha del trabajo', t: 'date', v: p.f },
      { k: 'q', l: 'Quién lo hace', v: p.quien },
      { k: 'n', l: 'Notas', v: p.nota }
    ],
    d => {
      p.f = d.f;
      p.quien = d.q;
      p.nota = d.n;
      (S.age || []).forEach(e => {
        if (e.parte == p.id) {
          e.f = d.f;
          e.nota = d.q ? 'Responsable: ' + d.q : '';
        }
      });
    }
  );
};
const ptBorrar = pid =>
  ask('¿Borrar esta orden?', () => {
    S.partes = S.partes.filter(x => x.id != pid);
    S.age = (S.age || []).filter(e => e.parte != pid);
    ptOpen = null;
  });
function ptCerrar(pid) {
  const p = ptF(pid),
    o = obra(p.obra),
    ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">✅ Cerrar orden</b><button type="button" class="btn" data-a="x">Cancelar</button></div><p class="m">Las tareas marcadas como hechas se marcan también en la obra. Lo que no hagas sigue pendiente.</p><label>Horas trabajadas (opcional, van al diario de ese día)</label><input id="ch" type="number" inputmode="decimal" step="any" min="0" placeholder="Ej: 6">
 <label>Material realmente usado (va al diario de ese día y se descuenta del almacén; 0 = no se usó)</label>${p.mats.map(m => `<div class="ln" style="align-items:center"><span>${esc(m.nom)}${m.u ? ' (' + esc(m.u) + ')' : ''}</span><span><input type="number" inputmode="decimal" step="any" min="0" data-m="${m.id}" value="${m.cant}" style="width:84px;text-align:center"></span></div>`).join('') || '<p class="m">Esta orden no lleva materiales.</p>'}<div class="acts"><button type="button" class="btn ok" data-a="ok">Cerrar orden</button></div></div>`;
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'x') ov.remove();
    else if (b.dataset.a === 'ok') {
      const h = +ov.querySelector('#ch').value || 0,
        used = [];
      if (o) {
        p.tareas.forEach(x => {
          if (x.ok) {
            const t = (o.tareas || []).find(z => z.id == x.tid);
            if (t) {
              t.ok = true;
              t.fok = p.f;
            }
          }
        });
        ov.querySelectorAll('[data-m]').forEach(i => {
          const m = p.mats.find(z => String(z.id) === i.dataset.m),
            c = +i.value || 0;
          if (!m || !(c > 0)) return;
          if (m.mid && stk(m.mid)) diaSetQ(o.id, p.f, m.mid, diaQ(o.id, p.f, m.mid) + c);
          else
            S.mats.push({
              id: uid(),
              obra: o.id,
              mid: null,
              nom: m.nom,
              cant: c,
              pc: 0,
              pv: 0,
              ivaC: 21,
              f: p.f
            });
          used.push({ nom: m.nom, cant: c, u: m.u });
        });
        if (h > 0) diaSetH(o.id, p.f, 0, diaH(o.id, p.f, 0) + h);
      }
      p.estado = 'hecho';
      p.cierre = { f: hoy(), h, used };
      (S.age || []).forEach(e => {
        if (e.parte == p.id) e.ok = true;
      });
      save();
      ov.remove();
      render();
      toast('Orden cerrada · lo gastado queda en el diario del ' + fD(p.f) + (h > 0 ? ' (' + h + ' h)' : ''));
      /* y el parte del cliente, ya rellenado con lo de ese día */
      if (o)
        setTimeout(
          () =>
            ask('¿Sacar el parte para el cliente con lo hecho en esta orden?', () => {
              setTimeout(() => pclDia(o.id, p.f), 0);
            }),
          0
        );
    }
  };
  document.body.appendChild(ov);
}
function pdfParte(pid) {
  const p = ptF(pid),
    o = obra(p.obra),
    h = p.estado === 'hecho',
    rows = [],
    bx0 = '[   ]';
  rows.push({ hd: 'TAREAS' });
  p.tareas.forEach(x => rows.push({ con: x.t, val: '', res: h ? (x.ok ? 'Hecha' : 'Pendiente') : bx0 }));
  if (p.herr.length) {
    rows.push({ hd: 'HERRAMIENTAS' });
    p.herr.forEach(x => {
      const hh = (S.herr || []).find(z => z.id === x.hid);
      rows.push({ con: x.nom + (hh ? ' (' + ubT(hh) + ')' : ''), val: '', res: bx0 });
    });
  }
  if (p.mats.length) {
    rows.push({ hd: 'MATERIALES' });
    p.mats.forEach(m => rows.push({ con: m.nom, val: m.cant + (m.u ? ' ' + m.u : ''), res: bx0 }));
  }
  const t = {
    tit: 'ORDEN DE TRABAJO',
    num: p.f,
    f: p.f,
    meta: [
      ['Fecha', p.f],
      ['Responsable', p.quien || '—']
    ],
    c: {
      nombre: o ? o.nombre : '(obra borrada)',
      desc: o && o.desc,
      dir: o ? [o.dir, o.tel ? 'Tel ' + o.tel : ''].filter(Boolean).join(' · ') : ''
    },
    ck: 1,
    ckL: ['Cantidad', 'Hecho'],
    ls: rows,
    b: 0,
    iva: 0,
    irpf: 0,
    t: 0,
    pie: p.nota || ''
  };
  showDoc(docHtml(t), t, {
    tel: '',
    mail: '',
    sub: 'Orden de trabajo ' + p.f + ' · ' + S.emp.nombre,
    msg: 'Orden de trabajo del ' + p.f + (o ? ' · ' + o.nombre : '') + '. Un saludo, ' + S.emp.nombre
  });
}
const ptNom = p => {
  const o = obra(p.obra);
  return o ? o.nombre + (o.desc ? ' · ' + o.desc : '') : '(obra borrada)';
};
function rParte(p) {
  const hecho = p.estado === 'hecho',
    o = obra(p.obra),
    n = p.tareas.length,
    d = p.tareas.filter(x => x.ok).length,
    cb = (k, x) =>
      `<input type="checkbox" ${x.ok ? 'checked' : ''} ${hecho && k !== 't' ? 'disabled' : ''} ${hecho ? 'disabled' : ''} onchange="ptTog(${p.id},'${k}',${x.id})" style="width:24px;height:24px;flex-shrink:0">`;
  return `<div class="row"><button class="btn" onclick="ptOpen=null;render()">← Órdenes</button><button class="btn ok" onclick="pdfParte(${p.id})">📄 PDF</button></div>
 <div class="card" style="margin-top:10px"><b>${esc(ptNom(p))}</b>${hecho ? ' <span class="tag" style="color:#34d399">Hecho</span>' : ' <span class="tag">Pendiente</span>'}<br><span class="m">${esc(fD(p.f))}${p.quien ? ' · ' + esc(p.quien) : ''}${o && o.dir ? ' · ' + esc(o.dir) : ''}${o && o.tel ? ' · ' + wa(o.tel) : ''}</span>${p.nota ? `<p class="m" style="margin:6px 0 0">${esc(p.nota)}</p>` : ''}<div class="bar"><i style="width:${n ? Math.round((d / n) * 100) : 0}%"></i></div><span class="m">${d}/${n} tareas</span>${hecho && p.cierre ? `<p class="m" style="margin:6px 0 0">Cerrado el ${esc(p.cierre.f)}${p.cierre.h ? ' · ' + p.cierre.h + ' h' : ''}</p>` : `<div style="margin-top:8px"><button class="btn" onclick="ptDatos(${p.id})">✏️ Datos</button></div>`}</div>
 <div class="card" data-pt="t"><b>📝 Tareas</b>${p.tareas.map(x => `<label class="ln" style="align-items:center;cursor:pointer"><span style="display:flex;gap:12px;align-items:center">${cb('t', x)}<span style="${x.ok ? 'text-decoration:line-through;color:var(--m)' : ''}">${esc(x.t)}</span></span></label>`).join('')}
</div>
 <div class="card" data-pt="h"><b>🔧 Herramientas a llevar</b>${
   p.herr
     .map(x => {
       const hh = (S.herr || []).find(z => z.id === x.hid);
       return `<div class="ln" style="align-items:center"><span style="display:flex;gap:12px;align-items:center">${cb('h', x)}<span>${esc(x.nom)}${hh ? `<br><span class="m">📍 ${esc(ubT(hh))}</span>` : ''}</span></span>${hecho ? '' : `<span><button class="btn ko" aria-label="Quitar" onclick="ptDel(${p.id},'h',${x.id})">✕</button></span>`}</div>`;
     })
     .join('') || '<p class="m">Ninguna</p>'
 }${hecho ? '' : `<button class="btn" onclick="ptHerr(${p.id})" style="width:100%;margin-top:6px">+ Herramientas</button>`}
</div>
 <div class="card" data-pt="m"><b>📦 Materiales a llevar</b>${p.mats.map(m => `<div class="ln" style="align-items:center"><span style="display:flex;gap:12px;align-items:center">${cb('m', m)}<span>${esc(m.nom)} × ${m.cant}${m.u ? ' ' + esc(m.u) : ''}</span></span>${hecho ? '' : `<span><button class="btn" aria-label="Cantidad" onclick="ptCant(${p.id},${m.id})">✏️</button><button class="btn ko" aria-label="Quitar" onclick="ptDel(${p.id},'m',${m.id})">✕</button></span>`}</div>`).join('') || '<p class="m">Ninguno</p>'}${hecho ? '' : `<button class="btn" onclick="ptMats(${p.id})" style="width:100%;margin-top:6px">+ Materiales</button>`}</div>
 <div class="acts">${hecho ? '' : `<button class="btn ok" onclick="ptCerrar(${p.id})">✅ Cerrar orden</button>`}<div style="text-align:center"><button class="lnk" onclick="ptBorrar(${p.id})">Borrar orden</button></div></div>`;
}
function rPartes() {
  if (ptOpen) {
    const p = ptF(ptOpen);
    if (p) return rParte(p);
    ptOpen = null;
  }
  const pe = S.partes.filter(p => p.estado === 'pendiente'),
    he = S.partes.filter(p => p.estado === 'hecho'),
    L = (ptv === 'pend' ? pe : he)
      .slice()
      .sort((a, b) => (ptv === 'pend' ? a.f.localeCompare(b.f) : b.f.localeCompare(a.f)));
  return `<h3>Órdenes de trabajo</h3><div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"><button class="btn${ptv === 'pend' ? ' p' : ''}" onclick="ptv='pend';render()">Pendientes · ${pe.length}</button><button class="btn${ptv === 'hecho' ? ' p' : ''}" onclick="ptv='hecho';render()">Hechos · ${he.length}</button></div>${bx('partes', 'Buscar orden, obra o responsable...')}
 ${
   L.map(p => {
     const n = p.tareas.length,
       d = p.tareas.filter(x => x.ok).length;
     return `<div class="card" data-s="${esc(norm([ptNom(p), p.quien, p.f].join(' ')))}" style="cursor:pointer" onclick="ptOpen=${p.id};render();window.scrollTo(0,0)"><div class="row"><div><b>${esc(ptNom(p))}</b><br><span class="m">${esc(fD(p.f))}${p.quien ? ' · ' + esc(p.quien) : ''}</span></div><span class="tag">${d}/${n}</span></div><div class="bar"><i style="width:${n ? Math.round((d / n) * 100) : 0}%"></i></div></div>`;
   }).join('') ||
   `<p class="m">${ptv === 'pend' ? 'No hay órdenes pendientes. Créalas desde «Tareas pendientes» o desde una obra.' : 'Aún no hay órdenes cerradas.'}</p>`
 }`;
}
const rPtObra = o => {
  const L = (S.partes || []).filter(p => p.obra == o.id).sort((a, b) => b.f.localeCompare(a.f));
  return L.length
    ? `<details class="chk"><summary>📋 Órdenes de trabajo · ${L.length}</summary>${L.map(p => `<div class="ln" style="align-items:center"><span>${esc(fD(p.f))}${p.quien ? ' · ' + esc(p.quien) : ''}<br><span class="m">${p.estado === 'hecho' ? '✅ Hecho' : '⏳ Pendiente'} · ${p.tareas.filter(x => x.ok).length}/${p.tareas.length} tareas</span></span><span><button class="btn" onclick="ptOpen=${p.id};go('partes')">Abrir</button></span></div>`).join('')}</details>`
    : '';
};
