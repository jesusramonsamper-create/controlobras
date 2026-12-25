/* ---------- checklist de preparación por obra ---------- */
function chkNames(o) {
  const p = S.pres.find(x => x.id == o.presId),
    un = s => (s && s.unidad && s.unidad !== 'unidades' ? s.unidad : '');
  const a = p
    ? p.lin.map(l => {
        const s = stk(l.mid);
        return { nom: l.con || (s ? s.nombre : ''), cant: l.cant, u: un(s) };
      })
    : S.mats.map(m => (m.obra == o.id ? { nom: m.nom, cant: m.cant, u: un(stk(m.mid)) } : null));
  return a.filter(x => x && x.nom);
}
function addChk(o, t, nom, cant, u) {
  o.chk = o.chk || [];
  nom = String(nom || '').trim();
  if (!nom) return false;
  cant = t === 'mat' && +cant > 0 ? +cant : 0;
  const e = o.chk.find(x => x.t === t && norm(x.nom) === norm(nom));
  if (e) {
    if (cant && !e.cant) {
      e.cant = cant;
      e.u = u || '';
      return true;
    }
    return false;
  }
  o.chk.push({ id: uid(), t, nom, ...(cant ? { cant, u: u || '' } : {}), ok: false });
  return true;
}
function cargarChk(oid, q) {
  const o = obra(oid);
  let n = 0;
  chkNames(o).forEach(x => {
    if (addChk(o, 'mat', x.nom, x.cant, x.u)) n++;
  });
  if (!q) {
    save();
    render();
    toast(n ? n + ' material(es) añadidos del presupuesto' : 'No hay materiales nuevos que añadir', !n);
  }
}
const togChk = (oid, id) => {
  const x = obra(oid).chk.find(c => c.id == id);
  x.ok = !x.ok;
  save();
  render();
};
const delChk = (oid, id) => {
  const o = obra(oid);
  o.chk = o.chk.filter(c => c.id != id);
  save();
  render();
};
const resetChk = oid => {
  (obra(oid).chk || []).forEach(c => (c.ok = false));
  save();
  render();
};
function fChkMat(oid) {
  form(
    'Añadir material a preparar',
    [
      { k: 'nom', l: 'Material (ej: cable 2,5 mm, tubo corrugado 20 mm)', r: 1 },
      { k: 'c', l: 'Cantidad', t: 'number', v: 1 }
    ],
    d => {
      if (!addChk(obra(oid), 'mat', d.nom, d.c)) {
        toast('Ya está en la lista', 1);
        return false;
      }
    }
  );
}
function fChkCant(oid, id) {
  const x = obra(oid).chk.find(c => c.id == id);
  form('Cantidad: ' + x.nom, [{ k: 'c', l: 'Cantidad', t: 'number', v: x.cant || '', r: 1 }], d => {
    if (!(+d.c > 0)) return false;
    x.cant = +d.c;
  });
}
function fChkHerr(oid) {
  if (!(S.herr || []).length) return toast('Primero añade herramientas en la pestaña Herramientas', 1);
  const ob = obra(oid),
    o = document.createElement('div'),
    sel = new Set(),
    have = new Set((ob.chk || []).filter(x => x.t === 'herr').map(x => norm(x.nom)));
  o.className = 'ov';
  o.innerHTML = `<div class="box" style="max-width:520px;padding:0;display:flex;flex-direction:column;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px)"><div style="padding:14px 16px 10px;border-bottom:1px solid var(--b)"><div class="row"><b style="font-size:17px">🔧 Herramientas para la obra</b><button type="button" class="btn" data-a="x">Cancelar</button></div><input id="hq" class="bsc" placeholder="🔍 Buscar herramienta..." autocomplete="off"></div><div id="hl2" style="overflow:auto;flex:1;padding:4px 16px"></div><div style="padding:10px 16px;border-top:1px solid var(--b)"><button type="button" class="btn p" id="hok" data-a="ok" style="width:100%">Añadir</button></div></div>`;
  const draw = () => {
    const w = norm(o.querySelector('#hq').value).split(/\s+/).filter(Boolean),
      L = S.herr.filter(h => w.every(x => norm(h.nom + ' ' + ubT(h)).includes(x)));
    o.querySelector('#hl2').innerHTML =
      L.map(h => {
        const ya = have.has(norm(h.nom));
        return `<label class="ln" style="align-items:center;gap:12px;cursor:pointer${ya ? ';opacity:.5' : ''}"><span style="display:flex;gap:12px;align-items:center"><input type="checkbox" data-id="${h.id}" ${ya ? 'disabled checked' : sel.has(h.id) ? 'checked' : ''} style="width:24px;height:24px;flex-shrink:0"><span>${esc(h.nom)}<br><span class="m">📍 ${esc(ubT(h))}${ya ? ' · ya está en la lista' : ''}</span></span></span></label>`;
      }).join('') || '<p class="m" style="padding:12px 0">Sin resultados</p>';
    btn();
  };
  const btn = () => {
    const n = sel.size,
      b = o.querySelector('#hok');
    b.textContent = n ? 'Añadir ' + n + ' herramienta' + (n == 1 ? '' : 's') : 'Añadir';
    b.disabled = !n;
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
      let n = 0;
      sel.forEach(id => {
        const h = S.herr.find(x => x.id == id);
        if (h && addChk(ob, 'herr', h.nom)) n++;
      });
      save();
      o.remove();
      render();
      toast(n + ' herramienta' + (n == 1 ? '' : 's') + ' añadida' + (n == 1 ? '' : 's') + ' a la lista');
    }
  };
  document.body.appendChild(o);
  draw();
}
const ABR = new Set(),
  CER = new Set(),
  OBA = new Set(),
  togOb = (id, o) => {
    o ? OBA.add(id) : OBA.delete(id);
  },
  togDet = (id, o) => {
    o ? ABR.add(id) : ABR.delete(id);
  },
  togCh = (id, o) => {
    o ? CER.delete(id) : CER.add(id);
  };
function rChk(o) {
  const c = o.chk || [],
    ok = c.filter(x => x.ok).length,
    pc = c.length ? Math.round((ok / c.length) * 100) : 0;
  const sec = (t, ti) => {
    const L = c.filter(x => x.t === t).sort((a, b) => (a.ok ? 1 : 0) - (b.ok ? 1 : 0));
    return (
      `<div class="m" style="margin:12px 0 2px"><b>${ti}</b></div>` +
      (L.map(
        x =>
          `<div class="ln" style="align-items:center"><label style="display:flex;gap:10px;align-items:center;flex:1;cursor:pointer"><input type="checkbox" ${x.ok ? 'checked' : ''} onchange="togChk(${o.id},${x.id})" style="width:20px;height:20px;flex-shrink:0"><span style="${x.ok ? 'text-decoration:line-through;color:var(--m)' : ''}">${esc(x.nom)}${x.cant ? ` <b>× ${x.cant}${x.u ? ' ' + esc(x.u) : ''}</b>` : ''}</span></label>${x.t === 'mat' ? `<button class="btn" aria-label="Editar cantidad" onclick="fChkCant(${o.id},${x.id})">✏️</button>` : ''}<button class="btn ko" aria-label="Quitar de la lista" onclick="delChk(${o.id},${x.id})">✕</button></div>`
      ).join('') || '<div class="m">Vacío</div>')
    );
  };
  return `<details class="chk"${ABR.has('k' + o.id) ? ' open' : ''} ontoggle="togDet('k${o.id}',this.open)"><summary>📋 Materiales pendientes · ${ok}/${c.length}</summary><div class="bar"><i style="width:${pc}%"></i></div>${sec('mat', '📦 Materiales')}${sec('herr', '🔧 Herramientas')}
 <div class="acts"><div class="row"><span><button class="btn" onclick="fChkMat(${o.id})">+ Material</button><button class="btn" onclick="fChkHerr(${o.id})">+ Herramienta</button></span></div><div class="row"><span><button class="btn" onclick="cargarChk(${o.id})">↻ Del presupuesto</button>${ok ? `<button class="btn" onclick="resetChk(${o.id})">Desmarcar todo</button>` : ''}</span></div></div></details>`;
}
function fTarea(oid, id) {
  const o = obra(oid),
    x = id ? (o.tareas || []).find(t => t.id == id) : null;
  form(x ? 'Editar tarea' : 'Nueva tarea pendiente', [{ k: 't', l: 'Tarea', v: x ? x.t : '', r: 1 }], d => {
    const t = String(d.t || '').trim();
    if (!t) return false;
    o.tareas = o.tareas || [];
    if (x) x.t = t;
    else o.tareas.push({ id: uid(), t, ok: false });
  });
}
const togTar = (oid, id) => {
  const x = obra(oid).tareas.find(t => t.id == id);
  x.ok = !x.ok;
  x.fok = x.ok ? lhoy() : '';
  save();
  render();
};
const delTar = (oid, id) => {
  const o = obra(oid);
  o.tareas = o.tareas.filter(t => t.id != id);
  save();
  render();
};
const limpTar = oid => {
  const o = obra(oid);
  o.tareas = (o.tareas || []).filter(t => !t.ok);
  save();
  render();
};
function rTar(o) {
  const c = o.tareas || [],
    pe = c.filter(x => !x.ok).length,
    L = [...c].sort((a, b) => (a.ok ? 1 : 0) - (b.ok ? 1 : 0));
  return `<details class="chk"${CER.has('t' + o.id) ? '' : ' open'} ontoggle="togCh('t${o.id}',this.open)"><summary>📝 Tareas pendientes · ${pe}</summary>${L.map(x => `<div class="ln" style="align-items:center"><label style="display:flex;gap:10px;align-items:center;flex:1;min-width:0;cursor:pointer"><input type="checkbox" ${x.ok ? 'checked' : ''} onchange="togTar(${o.id},${x.id})" style="width:20px;height:20px;flex-shrink:0"><span style="${x.ok ? 'text-decoration:line-through;color:var(--m)' : ''}">${esc(x.t)}</span></label><span style="display:flex;flex-direction:column;gap:6px;flex-shrink:0"><button class="btn" style="min-height:38px;padding:4px 14px;margin:0" aria-label="Editar tarea" onclick="fTarea(${o.id},${x.id})">✏️</button><button class="btn ko" style="min-height:38px;padding:4px 14px;margin:0" aria-label="Quitar tarea" onclick="delTar(${o.id},${x.id})">✕</button></span></div>`).join('') || '<p class="m">No hay tareas apuntadas.</p>'}
 <div class="acts"><div class="row"><span><button class="btn" onclick="fTarea(${o.id})">+ Tarea</button>${c.some(x => x.ok) ? `<button class="btn" onclick="limpTar(${o.id})">Quitar hechas</button>` : ''}</span></div></div></details>`;
}
const rProc = () =>
  `<div class="row"><h3>${AR === 'aver' ? 'Averías en curso' : RM ? 'Reparaciones en curso' : 'Obras en proceso'}</h3><button class="btn p" onclick="${AR === 'aver' ? 'fAveria()' : AR === 'rsp' ? "fRep('adm')" : AR === 'rep' ? "fRep('pres')" : 'fObra()'}">${AR === 'aver' ? '+ Aviso de avería' : RM ? '+ Reparación' : '+ Obra por administración'}</button></div>${RM ? chipsRep() : ''}${bx('proc', 'Buscar obra (cliente, dirección, factura)...')}` +
  (S.obras
    .filter(o => o.estado !== 'Terminada' && arO(o) && (!RM || rpf === 'all' || o.estado === rpf))
    .map(o => rObra(o))
    .join('') ||
    (AR === 'aver'
      ? '<p class="m">No hay averías en curso.</p>'
      : RM
        ? '<p class="m">No hay reparaciones en curso.</p>'
        : '<p class="m">Sin obras en proceso. Acepta un presupuesto o crea una obra por administración.</p>'));
const rTerm = () =>
  `<h3>${AR === 'aver' ? 'Averías terminadas' : RM ? 'Reparaciones terminadas' : 'Obras terminadas'}</h3>${bx('term', 'Buscar...')}` +
  (S.obras
    .filter(o => o.estado === 'Terminada' && arO(o))
    .map(o => rObra(o, 1))
    .join('') || '<p class="m">Sin obras terminadas.</p>');
