/* ---------- empresa, copias y CSV ---------- */
function fEmp() {
  const e = S.emp;
  form(
    'Empresa',
    [
      { k: 'nombre', l: 'Nombre comercial', v: e.nombre, r: 1 },
      { k: 'nif', l: 'NIF/CIF', v: e.nif },
      { k: 'dir', l: 'Dirección fiscal', v: e.dir },
      { k: 'tel', l: 'Teléfono', v: e.tel },
      { k: 'mail', l: 'Correo (sale en presupuestos y facturas)', t: 'email', v: e.mail },
      { k: 'inst', l: 'Nº de instalador autorizado (opcional)', v: e.inst },
      { k: 'iban', l: 'IBAN (aparece en facturas)', v: e.iban },
      {
        k: 'bizum',
        l: 'Móvil para Bizum (sale en los recordatorios de pago, opcional)',
        t: 'tel',
        v: e.bizum || ''
      },
      { k: 'tarifa', l: 'Tarifa hora €', t: 'number', v: e.tarifa },
      { k: 'iva', l: 'IVA habitual %', o: [21, 10, 4, 0], v: e.iva },
      { k: 'irpf', l: 'Retención IRPF por defecto %', o: [0, 7, 15], v: e.irpf || 0 }
    ],
    d => {
      Object.assign(e, {
        nombre: d.nombre,
        nif: d.nif,
        dir: d.dir,
        tel: d.tel,
        mail: String(d.mail || '').trim(),
        inst: String(d.inst || '').trim(),
        iban: d.iban,
        bizum: String(d.bizum || '').trim(),
        tarifa: +d.tarifa || 35,
        iva: +d.iva,
        irpf: +d.irpf
      });
    }
  );
}
function logo(ev) {
  const fl = ev.target.files[0];
  if (!fl) return;
  const im = new Image();
  im.onload = () => {
    const k = Math.min(1, 300 / im.width),
      c = document.createElement('canvas');
    c.width = im.width * k;
    c.height = im.height * k;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    S.emp.logo = c.toDataURL('image/png');
    save();
    toast('Logo guardado');
  };
  im.src = URL.createObjectURL(fl);
  ev.target.value = '';
}
function dl(name, blob, share) {
  if (share && navigator.canShare && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    const fi = new File([blob], name, { type: blob.type });
    if (navigator.canShare({ files: [fi] })) {
      navigator.share({ files: [fi], title: name }).catch(() => {});
      return;
    }
  }
  const u = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
function expJSON() {
  const name = `backup_controlobras_${hoy()}.json`,
    blob = new Blob([JSON.stringify({ ...S, _exp: new Date().toISOString() })], { type: 'application/json' }),
    u = URL.createObjectURL(blob);
  let fi = null;
  try {
    fi = new File([blob], name, { type: 'application/json' });
    if (!(navigator.canShare && navigator.canShare({ files: [fi] }))) fi = null;
  } catch (_) {
    fi = null;
  }
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<div class="box"><h3 style="margin:0">💾 Copia de seguridad</h3><p class="m">Archivo: <b>${name}</b></p><p class="m">La copia todavía NO está guardada. Pulsa una opción y comprueba que aparece el archivo en tu dispositivo.</p>
 <a class="btn p" id="bd" href="${u}" download="${name}" style="display:block;text-align:center;text-decoration:none;margin-top:10px">⬇️ Descargar archivo</a>${fi ? '<button class="btn" id="bs" style="width:100%;margin-top:8px">📤 Enviar o guardar en… (Archivos, Drive, WhatsApp)</button>' : ''}
 <p class="m" style="margin-top:10px">Si no se descarga, abre la app desde Chrome o Safari (no desde WhatsApp, el correo o un visor de archivos).</p><button class="btn" id="bx" style="width:100%;margin-top:6px">Cerrar</button></div>`;
  document.body.appendChild(o);
  const mark = () => {
      S.lastBackup = hoy();
      S.lastBackupTs = Date.now();
      delete S.bkSnz;
      save();
      if (tab === 'home') render();
    },
    close = () => {
      o.remove();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
    };
  o.querySelector('#bd').onclick = () => {
    mark();
    toast('Descargando ' + name + '… búscala en Descargas');
  };
  if (fi)
    o.querySelector('#bs').onclick = () =>
      navigator
        .share({ files: [fi], title: name })
        .then(() => {
          mark();
          toast('Copia enviada');
        })
        .catch(e => {
          if (e && e.name !== 'AbortError') toast('No se pudo compartir; usa «Descargar archivo»', 1);
        });
  o.querySelector('#bx').onclick = close;
}
function applyData(d) {
  S = migrar(d);
  delete S._exp;
  S.obras.forEach(o => {
    if (o._c) {
      o.cobros = [{ f: o.fecha, i: otot(o).t }];
      delete o._c;
    }
  });
  S.pres.forEach(syncP);
  migMaq();
  seedCl();
  migFac();
}
const PREV_LS = 'elec_prev';
async function prevSave(j) {
  try {
    if (USE_IDB && DB) {
      await idbPut(DB, [['__prev', j]]);
      return true;
    }
    localStorage.setItem(PREV_LS, j);
    return true;
  } catch (e) {
    return false;
  }
}
async function prevGet() {
  try {
    const j = USE_IDB && DB ? await idbGet(DB, '__prev') : localStorage.getItem(PREV_LS);
    return j ? JSON.parse(j) : null;
  } catch (e) {
    return null;
  }
}
const nFac = x =>
  x.fr && x.fr.length
    ? x.fr.length
    : (x.obras || []).filter(o => o.fac).length +
      (x.obras || []).reduce((a, o) => a + (o.facH || []).length * 2, 0);
const resumenDatos = x => ({
  ob: (x.obras || []).length,
  pr: (x.pres || []).length,
  fa: nFac(x),
  fe: x._exp ? x._exp.slice(0, 10) : x.lastBackup || ''
});
function impJSON(ev) {
  const fl = ev.target.files[0];
  ev.target.value = '';
  if (!fl) return;
  const r = new FileReader();
  r.onload = () => {
    let d;
    try {
      d = JSON.parse(r.result);
      if (!Array.isArray(d.obras) || !Array.isArray(d.stock)) throw 0;
    } catch (e) {
      return toast('Archivo no válido', 1);
    }
    impDlg(d, fl.name);
  };
  r.readAsText(fl);
}
function impDlg(d, name) {
  const a = resumenDatos(S),
    c = resumenDatos(d),
    o = document.createElement('div');
  o.className = 'ov';
  const menos = [
      c.ob < a.ob ? 'obras' : '',
      c.pr < a.pr ? 'presupuestos' : '',
      c.fa < a.fa ? 'facturas' : ''
    ].filter(Boolean),
    vieja = c.fe && S.lastBackup && c.fe < S.lastBackup;
  const fila = (l, x, y) =>
    `<div class="ln"><span>${l}</span><span>${x}</span><span style="min-width:70px;justify-content:flex-end"><b${y < x ? ' style="color:#fb7185"' : ''}>${y}</b></span></div>`;
  o.innerHTML = `<div class="box"><h3 style="margin:0">📥 Restaurar copia</h3><p class="m">Archivo: <b>${esc(name)}</b>${c.fe ? ` · copia del <b>${esc(c.fe)}</b>` : ''}</p>
 <div class="ln m"><span></span><span>Ahora</span><span style="min-width:70px;justify-content:flex-end">En la copia</span></div>${fila('Obras', a.ob, c.ob)}${fila('Presupuestos', a.pr, c.pr)}${fila('Facturas', a.fa, c.fa)}
 ${menos.length || vieja ? `<p style="color:#fb7185;font-weight:600">⚠️ ${menos.length ? 'La copia tiene menos ' + menos.join(' y ').replace(/ y (?=.* y )/, ', ') + ' que tus datos actuales.' : ''}${vieja ? ' Es más antigua que tu última copia (' + esc(S.lastBackup) + ').' : ''} Comprueba que es el archivo correcto.</p>` : ''}
 <p class="m">Tus datos actuales se SUSTITUIRÁN por los de la copia. Antes se guardan solos en este navegador para que puedas deshacerlo (Menú → «Deshacer restauración»).</p>${SY.uid ? '<p style="color:#fbbf24">☁️ La sincronización está activa: el cambio se aplicará también en tus otros dispositivos.</p>' : ''}
 <div class="acts"><button class="btn" id="ia">⬇️ Descargar antes mis datos actuales</button><button class="btn ko" id="ir">Restaurar copia</button><button class="btn" id="ic">Cancelar</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector('#ic').onclick = () => o.remove();
  o.querySelector('#ia').onclick = () => expJSON();
  o.querySelector('#ir').onclick = async () => {
    o.remove();
    await restaurar(d);
  };
}
async function restaurar(d) {
  const ok = await prevSave(JSON.stringify({ ts: Date.now(), f: hoy(), d: S }));
  if (
    !ok &&
    !confirm(
      'No se ha podido guardar una copia automática de tus datos actuales, así que NO se podrá deshacer. ¿Restaurar igualmente?'
    )
  )
    return;
  applyData(d);
  save();
  if (USE_IDB) await flush();
  render();
  toastBtn('Copia restaurada', ok ? 'Deshacer' : '', deshacerRest);
}
async function deshacerRest() {
  const pv = await prevGet();
  if (!pv) return toast('No hay ninguna restauración que deshacer', 1);
  if (
    !confirm(
      `¿Volver a los datos que tenías antes de restaurar (${pv.f})? Lo que hayas cambiado después se perderá.`
    )
  )
    return;
  const cur = JSON.stringify({ ts: Date.now(), f: hoy(), d: S });
  applyData(pv.d);
  await prevSave(cur);
  save();
  if (USE_IDB) await flush();
  render();
  toast('Datos anteriores recuperados. Si te has equivocado, puedes volver a deshacer desde el menú.');
}
function toastBtn(m, bl, fn) {
  const t = document.createElement('div');
  t.style.cssText =
    'position:fixed;top:60px;left:50%;transform:translateX(-50%);padding:8px 8px 8px 16px;border-radius:8px;z-index:50;max-width:90%;background:#047857;color:#fff;display:flex;gap:12px;align-items:center';
  t.innerHTML = `<span>${esc(m)}</span>`;
  if (bl) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = bl;
    b.onclick = () => {
      t.remove();
      fn();
    };
    t.appendChild(b);
  }
  document.body.appendChild(t);
  setTimeout(() => t.remove(), bl ? 12000 : 3500);
}
function csv(n, rows) {
  dl(
    n + '_' + hoy() + '.csv',
    new Blob(
      [
        '\ufeff' +
          rows.map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(';')).join('\n')
      ],
      { type: 'text/csv;charset=utf-8' }
    )
  );
}
function expCSV() {
  csv('facturas', [
    [
      'Nº',
      'Tipo',
      'Fecha',
      'Cliente',
      'NIF',
      'Base',
      'IVA',
      'IRPF',
      'Total',
      'Rectifica a',
      'Motivo',
      'Cobrado'
    ],
    ...FR()
      .slice()
      .sort((a, b) => a.f.localeCompare(b.f) || a.num.localeCompare(b.num))
      .map(x => {
        const o = obra(x.obra);
        return [
          x.num,
          x.tipo === 'R' ? 'Rectificativa' : x.ant ? 'Factura de anticipo' : 'Factura',
          x.f,
          x.cli,
          x.nif,
          x.b,
          x.iva,
          x.irpf,
          x.t,
          x.ref || '',
          x.mot || '',
          (() => {
            const d = o && x.tipo !== 'R' && docsO(o).find(q => q.num === x.num);
            return d ? r2(d.t - d.pen) : '';
          })()
        ];
      })
  ]);
  csv('gastos', [
    ['Fecha', 'Categoría', 'Concepto', 'Proveedor', 'Base', 'IVA %'],
    ...S.gen.map(g => [g.f, g.cat, g.con, g.prov, g.imp, g.iva]),
    ...S.gobra.map(g => [g.f, 'Obra: ' + (obra(g.obra)?.nombre || ''), g.con, '', g.imp, g.iva]),
    ...(S.herr || []).map(h => [h.f, 'Herramientas', h.nom, '', h.pr, h.iva ?? 21])
  ]);
  csv('horas', [
    ['Fecha', 'Obra', 'Horas', '€/h', 'Descripción'],
    ...S.horas.map(h => [h.f, obra(h.obra)?.nombre || '', h.h, h.ph, h.des])
  ]);
  csv('materiales', [
    ['Fecha', 'Obra', 'Material', 'Cantidad', 'P.compra', 'P.venta'],
    ...S.mats.map(m => [m.f, obra(m.obra)?.nombre || '', m.nom, m.cant, m.pc, m.pv])
  ]);
}
