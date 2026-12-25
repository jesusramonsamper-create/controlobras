/* ---------- contador rápido de materiales y packs ---------- */
const qLn = (Q, mid) =>
  Q.t === 'p'
    ? (p => p.lin.filter(l => l.mid == mid && (l.tr ?? '') == (p.trAct || '')))(
        S.pres.find(x => x.id == Q.id)
      )
    : S.mats.filter(m => m.obra == Q.id && m.mid == mid);
const qGet = (Q, mid) => r2(qLn(Q, mid).reduce((a, l) => a + l.cant, 0));
function qSet(Q, mid, v) {
  const s = stk(mid);
  if (!s) return;
  const d = r2(Math.max(0, v) - qGet(Q, mid));
  if (!d) return;
  const L = qLn(Q, mid),
    pres = Q.t === 'p',
    p = pres ? S.pres.find(x => x.id == Q.id) : null;
  if (d > 0) {
    if (L.length) L[0].cant = r2(L[0].cant + d);
    else if (pres) p.lin.push({ mid: s.id, cant: d, pv: s.precioVenta, nom: s.nombre });
    else
      S.mats.push({
        id: uid(),
        obra: Q.id,
        mid: s.id,
        nom: s.nombre,
        cant: d,
        pc: s.precioCompra,
        pv: s.precioVenta,
        ivaC: s.ivaC ?? 21,
        f: hoy()
      });
  } else {
    let r = -d;
    for (let i = L.length - 1; i >= 0 && r > 0; i--) {
      const x = L[i],
        q = Math.min(r, x.cant);
      x.cant = r2(x.cant - q);
      r = r2(r - q);
      if (x.cant <= 0) {
        if (pres) p.lin.splice(p.lin.indexOf(x), 1);
        else S.mats = S.mats.filter(m => m !== x);
      }
    }
  }
  if (!pres) s.cantidad = r2(s.cantidad - d);
  save();
}
const cBtn = 'min-width:40px;min-height:40px',
  cInp = 'width:62px;text-align:center;padding:8px 4px';
function fQuick(t, id) {
  if (!S.stock.length) return toast('Añade material al stock', 1);
  const p = t === 'p' ? S.pres.find(x => x.id == id) : null,
    ob = t === 'o' ? obra(id) : null,
    Q = { t, id },
    o = document.createElement('div');
  let solo = false;
  o.className = 'ov';
  o.innerHTML = `<div class="box" style="max-width:560px;padding:0;display:flex;flex-direction:column;max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px)">
 <div style="padding:14px 16px 10px;border-bottom:1px solid var(--b)"><div class="row"><b style="font-size:17px">⚡ Añadir rápido</b><button type="button" class="btn p" id="qx">Hecho</button></div>
 <div class="m" style="margin:4px 0 8px">${esc(p ? p.cliente : ob.nombre)}${p && p.trAct ? ' · 📌 ' + esc(p.trAct) : ''} · toca + / − o escribe el número. Se guarda al momento.</div>
 <input id="qq" placeholder="🔍 Buscar material..." autocomplete="off"><button type="button" class="btn" id="qs" style="margin-top:8px">Ver solo los añadidos</button></div>
 <div id="ql" style="overflow:auto;flex:1;padding:4px 16px"></div><div id="qt" style="padding:10px 16px;border-top:1px solid var(--b)"></div></div>`;
  const pr = s => (t === 'p' ? s.precioVenta : s.precioCompra);
  const rowH = s => {
    const q = qGet(Q, s.id);
    return `<div class="ln" data-id="${s.id}" style="align-items:center;${q > 0 ? 'background:#04785722' : ''}"><span>${esc(s.nombre)}<br><span class="m">${t === 'p' ? 'Venta ' : 'Compra '}${f(pr(s))}${t === 'o' ? ` · stock ${s.cantidad} ${esc(s.unidad || '')}` : ''}</span></span><span><button type="button" class="btn" data-a="-" aria-label="Quitar uno" style="${cBtn}">−</button><input type="number" inputmode="decimal" step="any" min="0" data-q value="${q}" aria-label="Cantidad" style="${cInp}"><button type="button" class="btn p" data-a="+" aria-label="Añadir uno" style="${cBtn}">+</button></span></div>`;
  };
  const tot = () => {
    o.querySelector('#qt').innerHTML =
      t === 'p'
        ? `Total presupuesto: <b>${f(pbase(p))}</b> + IVA ${p.iva}%`
        : `Materiales de la obra (coste): <b>${f(S.mats.filter(m => m.obra == id).reduce((a, m) => a + m.cant * m.pc, 0))}</b>`;
  };
  const draw = () => {
    const w = norm(o.querySelector('#qq').value).split(/\s+/).filter(Boolean),
      L = S.stock
        .filter(s => w.every(x => norm(s.nombre).includes(x)) && (!solo || qGet(Q, s.id) > 0))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
    o.querySelector('#ql').innerHTML =
      L.map(rowH).join('') || '<p class="m" style="padding:12px 0">Sin resultados</p>';
    tot();
  };
  const upd = ln => {
    ln.outerHTML = rowH(stk(+ln.dataset.id));
    tot();
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const ln = b.closest('.ln'),
      sid = +ln.dataset.id,
      c = qGet(Q, sid);
    qSet(Q, sid, b.dataset.a === '+' ? c + 1 : c - 1);
    upd(ln);
  };
  o.onchange = e => {
    const i = e.target.closest('[data-q]');
    if (!i) return;
    const ln = i.closest('.ln'),
      v = +i.value;
    qSet(Q, +ln.dataset.id, isFinite(v) ? v : 0);
    upd(ln);
  };
  document.body.appendChild(o);
  draw();
  o.querySelector('#qq').oninput = draw;
  o.querySelector('#qs').onclick = e => {
    solo = !solo;
    e.target.textContent = solo ? 'Ver todos los materiales' : 'Ver solo los añadidos';
    draw();
  };
  o.querySelector('#qx').onclick = () => {
    o.remove();
    save();
    render();
  };
}

const pkH = it => !!it.hr,
  pkName = it =>
    pkH(it)
      ? '⏱️ ' + (it.con || 'Mano de obra')
      : it.mid != null
        ? stk(it.mid)?.nombre || '(material borrado)'
        : it.con,
  pkPv = it =>
    pkH(it) ? (it.ph ?? S.emp.tarifa) : it.mid != null ? stk(it.mid)?.precioVenta || 0 : it.pv || 0,
  packTot = pk => r2(pk.items.reduce((a, it) => a + it.cant * pkPv(it), 0)),
  pkHoras = pk => r2(pk.items.filter(pkH).reduce((a, it) => a + it.cant, 0)),
  pkCant = it => (pkH(it) ? `${it.cant} h` : `${it.cant} ×`);
function packAdd(pid, packId, k) {
  const p = S.pres.find(x => x.id == pid),
    pk = S.packs.find(x => x.id == packId);
  k = +k > 0 ? +k : 1;
  if (!pk.items.length) return toast('El pack está vacío: añádele materiales u horas', 1);
  let n = 0,
    miss = 0;
  pk.items.forEach(it => {
    const c = r2(it.cant * k);
    if (pkH(it)) {
      const ph = pkPv(it),
        con = it.con || '',
        e = p.hl.find(l => (l.con || '') === con && l.ph == ph && (l.tr ?? '') == (p.trAct || ''));
      if (e) e.h = r2(e.h + c);
      else p.hl.push({ h: c, ph, con, tr: p.trAct || '' });
      n++;
      return;
    }
    if (it.mid != null) {
      const s = stk(it.mid);
      if (!s) {
        miss++;
        return;
      }
      const e = p.lin.find(l => l.mid == it.mid && (l.tr ?? '') == (p.trAct || ''));
      if (e) e.cant = r2(e.cant + c);
      else p.lin.push({ mid: s.id, cant: c, pv: s.precioVenta, nom: s.nombre });
      n++;
    } else {
      const e = p.lin.find(
        l => l.mid == null && l.con === it.con && l.pv == it.pv && (l.tr ?? '') == (p.trAct || '')
      );
      if (e) e.cant = r2(e.cant + c);
      else p.lin.push({ con: it.con, cant: c, pv: it.pv });
      n++;
    }
  });
  if (p.hl) syncP(p);
  save();
  render();
  toast(
    `Pack «${pk.nombre}»${k !== 1 ? ' ×' + k : ''}: ${n} línea(s) añadidas` +
      (miss ? ` · ${miss} ya no existen en el almacén` : ''),
    !n
  );
}
function packAddObra(oid, packId, k) {
  const pk = S.packs.find(x => x.id == packId),
    Q = { t: 'o', id: oid };
  k = +k > 0 ? +k : 1;
  if (!pk.items.length) return toast('El pack está vacío: añádele materiales u horas', 1);
  let n = 0,
    miss = 0;
  pk.items.forEach(it => {
    const c = r2(it.cant * k);
    if (pkH(it)) {
      S.horas.push({
        id: uid(),
        obra: oid,
        h: c,
        ph: pkPv(it),
        des: 'Pack ' + pk.nombre + (it.con ? ': ' + it.con : ''),
        f: hoy()
      });
      n++;
      return;
    }
    if (it.mid != null) {
      const st = stk(it.mid);
      if (!st) {
        miss++;
        return;
      }
      qSet(Q, st.id, qGet(Q, st.id) + c);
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
        f: hoy()
      });
    n++;
  });
  save();
  render();
  toast(
    `Pack «${pk.nombre}»${k !== 1 ? ' ×' + k : ''}: ${n} línea(s) añadidas` +
      (miss ? ` · ${miss} ya no existen en el almacén` : ''),
    !n
  );
}
function fPacks(pid, oid) {
  const tgt = pid || oid;
  const o = document.createElement('div');
  o.className = 'ov';
  let q = '';
  const flt = () => {
    const w = norm(q).split(/\s+/).filter(Boolean);
    let n = 0;
    o.querySelectorAll('[data-id]').forEach(c => {
      const ok = w.every(x => c.dataset.t.includes(x));
      c.style.display = ok ? '' : 'none';
      if (ok) n++;
    });
    const e = o.querySelector('#pn');
    if (e) e.style.display = S.packs.length && !n ? '' : 'none';
  };
  const draw = () => {
    o.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">📦 ${tgt ? 'Añadir pack' : 'Mis packs'}</b><button type="button" class="btn p" data-a="x">Cerrar</button></div>
 <p class="m">${tgt ? 'Elige un pack: se añade todo lo que lleva dentro (materiales y horas de trabajo).' : 'Un pack es un conjunto de materiales y horas de trabajo que se añade de golpe a un presupuesto u obra.'}</p>
 <button type="button" class="btn p" data-a="new" style="width:100%;margin:6px 0 10px">+ Nuevo pack</button>${S.packs.length ? `<input id="pq" type="search" placeholder="🔍 Buscar pack..." autocomplete="off" value="${esc(q)}">` : ''}<p class="m" id="pn" style="display:none">Ningún pack coincide.</p>
 ${
   S.packs
     .map(
       pk => `<div data-id="${pk.id}" data-t="${esc(norm(pk.nombre + ' ' + pk.items.map(pkName).join(' ')))}" style="border:1px solid var(--b);border-radius:12px;padding:12px;margin:10px 0;background:var(--bg)"><div class="row"><b>${esc(pk.nombre)}</b><span class="m">${pkHoras(pk) ? pkHoras(pk) + ' h · ' : ''}${f(packTot(pk))} sin IVA</span></div>
  <div class="m" style="margin:6px 0 10px">${pk.items.map(it => `${pkCant(it)} ${esc(pkName(it))}`).join('<br>') || 'Pack vacío'}</div>
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${tgt ? `<span class="m">×</span><input type="number" inputmode="decimal" step="any" min="1" value="1" data-k aria-label="Cuántos packs" style="width:64px;text-align:center;padding:8px 4px"><button type="button" class="btn ok" data-a="add">Añadir al presupuesto</button>` : ''}<button type="button" class="btn" data-a="ed">✏️ Editar</button><button type="button" class="btn ko" data-a="del" aria-label="Borrar pack">🗑️</button></div></div>`
     )
     .join('') ||
   '<p class="m">Aún no tienes packs. Ejemplo: «Punto de luz» = 6 m de hilo + caja + interruptor + 0,5 h de trabajo.</p>'
 }</div>`;
    flt();
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a,
      c = b.closest('[data-id]'),
      id = c && +c.dataset.id;
    if (a === 'x') {
      o.remove();
      render();
    } else if (a === 'new')
      form('Nuevo pack', [{ k: 'n', l: 'Nombre del pack (ej: Línea 2,5 mm, Cuadro básico)', r: 1 }], d => {
        const p = { id: uid(), nombre: d.n.trim(), items: [] };
        S.packs.push(p);
        fPackEd(p.id, draw);
      });
    else if (a === 'ed') fPackEd(id, draw);
    else if (a === 'del') {
      const pk = S.packs.find(x => x.id == id);
      if (confirm(`¿Borrar el pack «${pk.nombre}»?`)) {
        S.packs = S.packs.filter(x => x.id != id);
        save();
        draw();
      }
    } else if (a === 'add') {
      (oid ? packAddObra : packAdd)(oid || pid, id, c.querySelector('[data-k]').value);
      o.remove();
    }
  };
  o.oninput = e => {
    if (e.target.id === 'pq') {
      q = e.target.value;
      flt();
    }
  };
  document.body.appendChild(o);
  draw();
}
function fPackEd(id, after) {
  const p = S.packs.find(x => x.id == id);
  if (!p) return;
  const o = document.createElement('div');
  o.className = 'ov';
  const sync = () => {
    const n = o.querySelector('#pkn');
    if (n && n.value.trim()) p.nombre = n.value.trim();
    save();
  };
  const draw = () => {
    o.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">✏️ Editar pack</b><button type="button" class="btn p" data-a="ok">Hecho</button></div>
 <label>Nombre del pack</label><input id="pkn" value="${esc(p.nombre)}"><label>Lo que lleva dentro</label>
 ${p.items.map((it, i) => `<div class="ln" data-i="${i}" style="align-items:center"><span>${esc(pkName(it))}<br><span class="m">${pkH(it) ? `${f(pkPv(it))}/h · horas de trabajo` : f(pkPv(it)) + (it.mid == null ? ' · artículo libre' : '')}</span></span><span><button type="button" class="btn" data-a="-" aria-label="Quitar uno" style="${cBtn}">−</button><input type="number" inputmode="decimal" step="any" min="0" data-q value="${it.cant}" aria-label="${pkH(it) ? 'Horas' : 'Cantidad'}" style="${cInp}"><button type="button" class="btn p" data-a="+" aria-label="Añadir uno" style="${cBtn}">+</button><button type="button" class="btn ko" data-a="rm" aria-label="Quitar del pack">✕</button></span></div>`).join('') || '<p class="m">Vacío: añade materiales del almacén, horas de trabajo o artículos libres.</p>'}
 <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" class="btn" data-a="st" style="flex:1">+ Del almacén</button><button type="button" class="btn" data-a="hr" style="flex:1">+ Horas</button><button type="button" class="btn" data-a="fr" style="flex:1">+ Libre</button></div>
 ${pkHoras(p) ? `<p class="m" style="margin-top:10px">Total del pack: ${pkHoras(p)} h de trabajo · ${f(packTot(p))} sin IVA</p>` : ''}</div>`;
  };
  const setC = (ln, v) => {
    const it = p.items[+ln.dataset.i];
    if (v > 0) it.cant = r2(v);
    save();
    draw();
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a,
      ln = b.closest('.ln');
    if (a === '+' || a === '-') {
      const it = p.items[+ln.dataset.i],
        d = pkH(it) ? 0.5 : 1;
      setC(ln, it.cant + (a === '+' ? d : -d));
    } else if (a === 'rm') {
      sync();
      p.items.splice(+ln.dataset.i, 1);
      save();
      draw();
    } else if (a === 'st') {
      sync();
      if (!S.stock.length) return toast('Añade material al stock', 1);
      form(
        'Añadir al pack',
        [
          {
            k: 'mid',
            l: 'Material (escribe para buscar)',
            b: S.stock.map(s => [s.id, `${s.nombre} · ${f(s.precioVenta)}`])
          },
          { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 }
        ],
        d => {
          const c = +d.c,
            s = stk(d.mid);
          if (!s || !(c > 0)) return false;
          const e = p.items.find(x => x.mid == s.id);
          if (e) e.cant = r2(e.cant + c);
          else p.items.push({ mid: s.id, cant: c });
          draw();
        }
      );
    } else if (a === 'hr') {
      sync();
      form(
        'Horas de trabajo en el pack',
        [
          { k: 'h', l: 'Horas (ej: 0,5 para media hora)', t: 'number', v: 1, r: 1 },
          { k: 'ph', l: '€/hora sin IVA', t: 'number', v: S.emp.tarifa, r: 1 },
          { k: 'con', l: 'Trabajo (ej: montaje y conexionado)' }
        ],
        d => {
          const h = +d.h;
          if (!(h > 0)) return false;
          const ph = +d.ph || 0,
            con = String(d.con || '').trim(),
            e = p.items.find(x => pkH(x) && (x.con || '') === con && x.ph == ph);
          if (e) e.cant = r2(e.cant + h);
          else p.items.push({ hr: 1, cant: h, ph, con });
          draw();
        }
      );
    } else if (a === 'fr') {
      sync();
      form(
        'Artículo libre en el pack',
        [
          { k: 'con', l: 'Concepto', r: 1 },
          { k: 'c', l: 'Cantidad', t: 'number', v: 1, r: 1 },
          { k: 'pv', l: 'Precio venta unitario sin IVA', t: 'number', r: 1 }
        ],
        d => {
          const c = +d.c;
          if (!(c > 0)) return false;
          p.items.push({ con: d.con, cant: c, pv: +d.pv || 0 });
          draw();
        }
      );
    } else if (a === 'ok') {
      sync();
      o.remove();
      if (after) after();
      render();
    }
  };
  o.onchange = e => {
    const i = e.target.closest('[data-q]');
    if (!i) return;
    const ln = i.closest('.ln');
    setC(ln, +i.value);
  };
  document.body.appendChild(o);
  draw();
}
