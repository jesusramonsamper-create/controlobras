/* ---------- checklist de preparación por obra ---------- */
function chkNames(o) {
  const p = S.pres.find(x => x.id == o.presId),
    un = s => (s && s.unidad && s.unidad !== 'unidades' ? s.unidad : '');
  const a = p
    ? p.lin.map(l => {
        const s = stk(l.mid);
        return { nom: l.con || (s ? s.nombre : ''), cant: l.cant, u: un(s), mid: s ? s.id : null };
      })
    : S.mats.map(m => (m.obra == o.id ? { nom: m.nom, cant: m.cant, u: un(stk(m.mid)) } : null));
  return a.filter(x => x && x.nom);
}
function addChk(o, t, nom, cant, u, mid) {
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
  o.chk.push({
    id: uid(),
    t,
    nom,
    ...(cant ? { cant, u: u || '' } : {}),
    ...(mid ? { mid } : {}),
    ok: false
  });
  return true;
}
function cargarChk(oid, q) {
  const o = obra(oid);
  let n = 0;
  chkNames(o).forEach(x => {
    if (addChk(o, 'mat', x.nom, x.cant, x.u, x.mid)) n++;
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
const resetChk = (oid, t) => {
  (obra(oid).chk || []).forEach(c => {
    if (!t || c.t === t) c.ok = false;
  });
  save();
  render();
};
function fChkMat(oid) {
  const ob = obra(oid);
  pickMat(
    '📦 Materiales para la obra',
    new Set((ob.chk || []).filter(x => x.t === 'mat').map(x => (x.mid ? 's' + x.mid : 'n' + norm(x.nom)))),
    L => {
      let n = 0;
      L.forEach(m => {
        if (addChk(ob, 'mat', m.nom, m.cant, m.u, m.mid)) n++;
      });
      toast(n + ' material' + (n == 1 ? '' : 'es') + ' añadido' + (n == 1 ? '' : 's') + ' a la lista');
    }
  );
}
/* elegir varios materiales del almacén de una vez (como las herramientas), cada uno con su cantidad; y uno que no
   esté en el almacén. have = claves ya en la lista ('s'+id del almacén o 'n'+nombre). cb([{mid,nom,cant,u}]) */
function pickMat(title, have, cb) {
  const o = document.createElement('div'),
    sel = new Map(),
    un = s => (s.unidad && s.unidad !== 'unidades' ? s.unidad : ''),
    libres = [];
  o.className = 'ov';
  o.innerHTML = `<div class="box" style="max-width:520px;padding:0;display:flex;flex-direction:column;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px)"><div style="padding:14px 16px 10px;border-bottom:1px solid var(--b)"><div class="row"><b style="font-size:17px">${esc(title)}</b><button type="button" class="btn" data-a="x">Cancelar</button></div><input id="mq" class="bsc" placeholder="🔍 Buscar en el almacén..." autocomplete="off"></div><div id="ml2" style="overflow:auto;flex:1;padding:4px 16px"></div><div style="padding:10px 16px;border-top:1px solid var(--b);display:flex;flex-direction:column;gap:8px"><button type="button" class="btn" data-a="lib">✏️ Otro material (no está en el almacén)</button><button type="button" class="btn p" id="mok" data-a="ok" style="width:100%">Añadir</button></div></div>`;
  const draw = () => {
    const w = norm(o.querySelector('#mq').value).split(/\s+/).filter(Boolean),
      L = (S.stock || [])
        .filter(s => w.every(x => norm(s.nombre + ' ' + (s.cat || '') + ' ' + (s.ref || '')).includes(x)))
        .sort((a, b) => a.nombre.localeCompare(b.nombre))
        .slice(0, 150);
    o.querySelector('#ml2').innerHTML =
      libres
        .map(
          (m, i) =>
            `<div class="ln" style="align-items:center"><span>✏️ ${esc(m.nom)} <b>× ${mvCant(m.cant)}${m.u ? ' ' + esc(m.u) : ''}</b><br><span class="m">no está en el almacén</span></span><button type="button" class="btn ko" aria-label="Quitar" data-a="dl" data-i="${i}">✕</button></div>`
        )
        .join('') +
      (L.map(s => {
        const ya = have.has('s' + s.id),
          c = sel.get(s.id);
        return `<div class="ln" style="align-items:center;gap:10px${ya ? ';opacity:.5' : ''}"><label style="display:flex;gap:12px;align-items:center;flex:1;cursor:pointer"><input type="checkbox" data-id="${s.id}" ${ya ? 'disabled checked' : c != null ? 'checked' : ''} style="width:24px;height:24px;flex-shrink:0"><span>${esc(s.nombre)}<br><span class="m">hay ${mvCant(s.cantidad)} ${esc(s.unidad || '')}${ya ? ' · ya está en la lista' : ''}</span></span></label>${!ya && c != null ? `<input type="number" inputmode="decimal" step="any" min="0" data-c="${s.id}" value="${c}" aria-label="Cantidad de ${esc(s.nombre)}" style="width:80px">` : ''}</div>`;
      }).join('') ||
        `<p class="m" style="padding:12px 0">${(S.stock || []).length ? 'Sin resultados' : 'El almacén está vacío: usa «Otro material».'}</p>`);
    btn();
  };
  const btn = () => {
    const n = sel.size + libres.length,
      b = o.querySelector('#mok');
    b.textContent = n ? 'Añadir ' + n + ' material' + (n == 1 ? '' : 'es') : 'Añadir';
    b.disabled = !n;
  };
  o.onchange = e => {
    const c = e.target.closest('input[data-id]');
    if (c) {
      c.checked ? sel.set(+c.dataset.id, 1) : sel.delete(+c.dataset.id);
      draw();
      const q = c.checked && o.querySelector(`input[data-c="${c.dataset.id}"]`);
      if (q) q.select();
    }
  };
  o.oninput = e => {
    if (e.target.id === 'mq') draw();
    else if (e.target.dataset.c) sel.set(+e.target.dataset.c, +e.target.value || 0);
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') o.remove();
    else if (a === 'dl') {
      libres.splice(+b.dataset.i, 1);
      draw();
    } else if (a === 'lib')
      form(
        'Otro material',
        [
          { k: 'n', l: 'Material (ej: regleta 10 mm²)', r: 1 },
          { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 },
          { k: 'u', l: 'Unidad (m, u, caja…)' }
        ],
        d => {
          const nom = String(d.n || '').trim();
          if (!nom || !(+d.c > 0)) return false;
          if (have.has('n' + norm(nom)) || libres.some(m => norm(m.nom) === norm(nom))) {
            toast('Ya está en la lista', 1);
            return false;
          }
          libres.push({ nom, cant: +d.c, u: String(d.u || '').trim() });
          setTimeout(draw, 0);
        }
      );
    else if (a === 'ok') {
      const L = [
        ...[...sel]
          .filter(([, c]) => c > 0)
          .map(([id, c]) => {
            const s = stk(id);
            return s && { mid: s.id, nom: s.nombre, cant: r2(c), u: un(s) };
          })
          .filter(Boolean),
        ...libres
      ];
      if (!L.length) return toast('Pon una cantidad mayor que 0', 1);
      cb(L);
      save();
      o.remove();
      render();
    }
  };
  document.body.appendChild(o);
  draw();
  setTimeout(() => o.querySelector('#mq').focus(), 50);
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
/* lista de preparación: materiales y herramientas por separado, cada uno con su progreso y sus botones */
function rChk(o) {
  const c = o.chk || [],
    blk = (t, key, ti, add, mas) => {
      const L = c.filter(x => x.t === t).sort((a, b) => (a.ok ? 1 : 0) - (b.ok ? 1 : 0)),
        ok = L.filter(x => x.ok).length,
        pc = L.length ? Math.round((ok / L.length) * 100) : 0;
      return `<details class="chk" data-chk="${t}"${ABR.has(key + o.id) ? ' open' : ''} ontoggle="togDet('${key}${o.id}',this.open)"><summary>${ti} · ${ok}/${L.length}</summary><div class="bar"><i style="width:${pc}%"></i></div>${
        L.map(
          x =>
            `<div class="ln" style="align-items:center"><label style="display:flex;gap:10px;align-items:center;flex:1;cursor:pointer"><input type="checkbox" ${x.ok ? 'checked' : ''} onchange="togChk(${o.id},${x.id})" style="width:20px;height:20px;flex-shrink:0"><span style="${x.ok ? 'text-decoration:line-through;color:var(--m)' : ''}">${esc(x.nom)}${x.cant ? ` <b>× ${x.cant}${x.u ? ' ' + esc(x.u) : ''}</b>` : ''}</span></label>${t === 'mat' ? `<button class="btn" aria-label="Editar cantidad" onclick="fChkCant(${o.id},${x.id})">✏️</button>` : ''}<button class="btn ko" aria-label="Quitar de la lista" onclick="delChk(${o.id},${x.id})">✕</button></div>`
        ).join('') || '<p class="m" style="margin:6px 0">Vacío</p>'
      }
 <div class="acts"><button class="btn" onclick="${add}(${o.id})">${t === 'mat' ? '+ Materiales' : '+ Herramientas'}</button>${mas}${ok ? `<button class="btn" onclick="resetChk(${o.id},'${t}')">Desmarcar todo</button>` : ''}</div></details>`;
    };
  return (
    blk('herr', 'K', '🔧 Herramientas para llevar', 'fChkHerr', '') +
    blk(
      'mat',
      'k',
      '📦 Materiales para llevar',
      'fChkMat',
      o.presId ? `<button class="btn" onclick="cargarChk(${o.id})">↻ Del presupuesto</button>` : ''
    )
  );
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
