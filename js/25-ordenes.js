/* ---------- orden de trabajo: hoja para el móvil (sin PDF) y enlace para un ayudante ----------
   Arriba lo de a pie de obra (cliente, horario, llamar, WhatsApp, cómo llegar); «cargar la furgoneta» con las
   herramientas y materiales; notas y fotos; y «Enviar a un ayudante»: un enlace (pub/{token}, tipo 'ot') que el
   ayudante abre en el navegador y ve la orden siempre al día (se actualiza sola al cambiarla). Si no hay cuenta,
   se manda como texto por WhatsApp. */
/* ¿se pueden crear enlaces? (cuenta con sincronización) */
function ptEnlOk() {
  return typeof enlOk === 'function' && enlOk();
}
const ptAge = p => (S.age || []).find(a => a.parte == p.id);
const ptHor = p => {
  const a = ptAge(p);
  return a && typeof agHor === 'function' ? agHor(a) : '';
};
const ptCarga = p => {
  const L = [...p.herr, ...p.mats];
  return { n: L.length, ok: L.filter(x => x.ok).length };
};
const ptDiaTxt = ds => {
  const d = lhoy(),
    w = new Date(ds + 'T12:00').toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  return ds === d ? 'hoy, ' + w : ds === addD(d, 1) ? 'mañana, ' + w : w;
};
function ptMaps(pid) {
  const o = obra(ptF(pid).obra);
  if (!o || !o.dir) return toast('La obra no tiene dirección', 1);
  window.open('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(o.dir), '_blank');
}
function ptNota(pid, v) {
  ptF(pid).nota = String(v || '').trim();
  save();
}
/* cabecera de la orden */
function ptCab(p) {
  const hecho = p.estado === 'hecho',
    o = obra(p.obra),
    n = p.tareas.length,
    d = p.tareas.filter(x => x.ok).length,
    c = ptCarga(p),
    hor = ptHor(p),
    tel = o && o.tel ? String(o.tel).replace(/[^\d+]/g, '') : '',
    X = p.lnk && typeof PUB !== 'undefined' && PUB[p.lnk];
  return `<div class="card" id="pt-cab" style="margin-top:10px"><div class="row"><b style="font-size:17px">${esc(ptNom(p))}</b>${hecho ? '<span class="tag" style="color:#34d399">✅ Cerrada</span>' : '<span class="tag">Pendiente</span>'}</div>
 <p style="margin:6px 0 0">📅 <b>${esc(ptDiaTxt(p.f).replace(/^./, c => c.toUpperCase()))}</b>${hor ? ' · ' + esc(hor) : ''}</p>
 ${o && o.dir ? `<p class="m" style="margin:4px 0 0">📍 ${esc(o.dir)}</p>` : ''}${p.quien ? `<p class="m" style="margin:4px 0 0">👷 ${esc(p.quien)}</p>` : ''}
 <div style="display:flex;gap:8px;margin-top:10px">${tel ? `<a class="btn" style="flex:1;text-decoration:none;text-align:center" href="tel:${esc(tel)}">📞 Llamar</a><button class="btn" style="flex:1" onclick="waOpen('${esc(tel)}','')">💬 WhatsApp</button>` : ''}${o && o.dir ? `<button class="btn" style="flex:1" onclick="ptMaps(${p.id})">🗺️ Cómo llegar</button>` : ''}</div>
 <div class="bar" style="margin-top:12px"><i style="width:${n ? Math.round((d / n) * 100) : 0}%"></i></div><span class="m">${d}/${n} tareas hechas</span>${!hecho && c.n ? ` · <span style="color:${c.ok === c.n ? '#34d399' : '#fbbf24'}">🚚 ${c.ok === c.n ? 'todo cargado' : 'cargado ' + c.ok + '/' + c.n}</span>` : ''}
 ${hecho && p.cierre ? `<p class="m" style="margin:6px 0 0">Cerrada el ${esc(fD(p.cierre.f))}${p.cierre.h ? ' · ' + p.cierre.h + ' h' : ''}</p>` : ''}
 <label for="pt-nota" style="display:block;margin-top:12px">📝 Notas</label><textarea id="pt-nota" rows="2" style="width:100%;box-sizing:border-box;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--b);background:var(--bg,transparent);color:inherit;margin-top:4px" placeholder="Lo que tengas que recordar de esta obra…" onchange="ptNota(${p.id},this.value)">${esc(p.nota || '')}</textarea>
 <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">${o && typeof fotBtn === 'function' ? fotBtn('o', o.id).replace('class="btn"', 'class="btn" style="flex:1"') : ''}<button class="btn" style="flex:1" onclick="ptEnviar(${p.id})">📤 Enviar a un ayudante</button></div>
 ${p.env ? `<p class="m" style="margin:8px 0 0">🔗 Enviada a ${esc(p.env.a || 'un ayudante')} el ${esc(fD(p.env.f))}${X ? (X.vistas ? ' · la ha abierto ' + X.vistas + (X.vistas == 1 ? ' vez' : ' veces') + (X.ultVista ? ', la última el ' + fDH(tsMs(X.ultVista)) : '') : ' · aún no la ha abierto') : ''}. Si cambias la orden, el enlace se actualiza solo.</p>` : ''}</div>`;
}
/* lo que ve el ayudante (también sirve de texto para WhatsApp) */
function ptPubDoc(p) {
  const o = obra(p.obra) || {};
  return {
    v: 1,
    obra: o.nombre || '',
    desc: o.desc || '',
    dir: o.dir || '',
    tel: o.tel || '',
    f: p.f,
    hor: ptHor(p),
    quien: p.quien || '',
    nota: p.nota || '',
    hecho: p.estado === 'hecho' ? 1 : 0,
    tar: p.tareas.map(x => [x.t, x.ok ? 1 : 0]),
    herr: p.herr.map(x => x.nom),
    mats: p.mats.map(m => [m.nom, m.cant, m.u || ''])
  };
}
function ptTxt(p, url) {
  const t = ptPubDoc(p),
    L = (ti, A) => (A.length ? '\n\n' + ti + '\n' + A.map(x => '• ' + x).join('\n') : '');
  return (
    `Orden de trabajo: ${t.obra}${t.desc ? ' · ' + t.desc : ''}\n📅 ${ptDiaTxt(t.f)}${t.hor ? ' · ' + t.hor : ''}` +
    (t.dir
      ? '\n📍 ' + t.dir + '\nhttps://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(t.dir)
      : '') +
    (t.tel ? '\n📞 Cliente: ' + t.tel : '') +
    (url ? '\n\nVer la orden (se actualiza sola):\n' + url : '') +
    L(
      'Tareas:',
      t.tar.map(x => x[0])
    ) +
    L('Herramientas:', t.herr) +
    L(
      'Material:',
      t.mats.map(m => m[0] + ' × ' + String(m[1]).replace('.', ',') + (m[2] ? ' ' + m[2] : ''))
    ) +
    (t.nota ? '\n\nNotas: ' + t.nota : '')
  );
}
/* elegir ayudante (con su teléfono) y mandarle la orden */
function ptEnviar(pid) {
  const p = ptF(pid),
    A = typeof AY === 'function' ? AY() : [],
    ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<form class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">📤 Enviar a un ayudante</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
 <p class="m">Le llega por WhatsApp un enlace: lo abre en el navegador, sin instalar nada, y ve la orden con la dirección, el horario, las tareas y lo que hay que llevar. Si cambias algo, lo ve al momento.</p>
 ${A.length ? `<label>Ayudante</label><select name="a"><option value="">— Otro —</option>${A.map(a => `<option value="${a.id}"${p.env && p.env.id == a.id ? ' selected' : ''}>${esc(a.nom)}</option>`).join('')}</select>` : ''}
 <label>Nombre</label><input name="n" autocomplete="off" value="${esc((p.env && p.env.a) || p.quien || '')}">
 <label>Su teléfono (WhatsApp)</label><input name="t" type="tel" inputmode="tel" value="${esc((p.env && p.env.t) || '')}">
 <div class="acts" style="display:flex;flex-direction:column;gap:8px"><button class="btn ok">💬 Enviar el enlace por WhatsApp</button><button type="button" class="btn" data-a="txt">Enviar solo como texto (sin enlace)</button></div></form>`;
  document.body.appendChild(ov);
  const F = ov.querySelector('form'),
    q = n => F.elements[n];
  if (q('a'))
    q('a').onchange = () => {
      const a = A.find(x => x.id == q('a').value);
      if (a) {
        q('n').value = a.nom;
        q('t').value = a.tel || '';
      }
    };
  const datos = () => {
    const a = q('a') ? A.find(x => x.id == q('a').value) : null,
      t = q('t').value.trim(),
      n = q('n').value.trim();
    if (!t) {
      toast('Pon el teléfono del ayudante', 1);
      return null;
    }
    if (a && a.tel !== t) a.tel = t;
    return { id: a ? a.id : null, a: n, t };
  };
  const marca = x => {
    p.env = { ...x, f: lhoy() };
    if (!p.quien && x.a) p.quien = x.a;
    save();
    render();
  };
  ov.querySelector('[data-a="x"]').onclick = () => ov.remove();
  ov.querySelector('[data-a="txt"]').onclick = () => {
    const x = datos();
    if (!x) return;
    waOpen(x.t, (x.a ? 'Hola ' + x.a + ', ' : 'Hola, ') + 'te paso la orden de trabajo.\n\n' + ptTxt(p));
    ov.remove();
    marca(x);
  };
  F.onsubmit = async ev => {
    ev.preventDefault();
    const x = datos();
    if (!x) return;
    if (!ptEnlOk()) {
      ov.remove();
      return ask(
        'Para mandar un enlace hace falta la sincronización activada (tu cuenta). ¿La mando como texto por WhatsApp?',
        () => {
          waOpen(
            x.t,
            (x.a ? 'Hola ' + x.a + ', ' : 'Hola, ') + 'te paso la orden de trabajo.\n\n' + ptTxt(p)
          );
          marca(x);
        }
      );
    }
    toast('Preparando el enlace…');
    let tok;
    try {
      tok = await ptPublica(p);
    } catch (e) {
      return toast('No se pudo crear el enlace: ' + (e.message || e), 1);
    }
    const url = enlUrl(tok);
    waOpen(x.t, (x.a ? 'Hola ' + x.a + ', ' : 'Hola, ') + 'te paso la orden de trabajo.\n\n' + ptTxt(p, url));
    ov.remove();
    marca(x);
  };
}
/* publica (o actualiza) el enlace de la orden; vale hasta 30 días después del último día */
async function ptPublica(p) {
  const a = ptAge(p),
    fin = (a && a.ff) || p.f,
    t = ptPubDoc(p),
    tok = await enlPublica('ot', p, t, addD(fin > lhoy() ? fin : lhoy(), 30));
  p.lnkH = JSON.stringify(t);
  save();
  return tok;
}
/* si la orden tiene enlace y ha cambiado, se actualiza sola (un momento después de cada cambio) */
let ptPubT = null;
function ptPubAuto() {
  clearTimeout(ptPubT);
  ptPubT = setTimeout(() => {
    if (!ptEnlOk()) return;
    (S.partes || []).forEach(p => {
      if (!p.lnk || !PUB[p.lnk] || PUB[p.lnk].tipo !== 'ot') return;
      if (JSON.stringify(ptPubDoc(p)) !== p.lnkH) ptPublica(p).catch(e => console.warn('orden', e));
    });
  }, 1500);
}
