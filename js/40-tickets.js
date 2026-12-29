/* ---------- foto del ticket de compra ----------
   Haces la foto y la app intenta leer el proveedor, la fecha, el total y el IVA. Para leerla usa Google Drive
   (Drive lee el texto de las fotos sin coste): la foto se sube como documento, se baja el texto y ese documento se borra.
   Sin Drive o sin internet, los datos los pones tú viendo la foto.
   Se guarda como gasto de la empresa (S.gen) o como gasto de una obra (S.gobra, que se factura al cliente a coste),
   con el ticket enlazado (tk). La foto se queda en el móvil (IndexedDB, clave 'tk<id>') y, con Drive, también en
   ControlObras › Tickets › año.
   S.tick = [{ id, f, prov, t, iva, a: 'g' gasto | 'o' obra, ref: id del gasto, drv }] */
const TKS = () => S.tick || (S.tick = []);
const TK_CAT = ['Varios / Otros', 'Furgoneta / Gasolina', 'Comidas / Dietas', 'Seguros / Autónomo'];
/* --- leer el texto de un ticket --- */
function tkNum(s) {
  const m = String(s)
    .replace(/\s/g, '')
    .match(/^(\d{1,3}(?:\.\d{3})+|\d+)[,.](\d{2})$/);
  return m ? +(m[1].replace(/\./g, '') + '.' + m[2]) : NaN;
}
const tkImps = l =>
  (String(l).match(/\d{1,3}(?:\.\d{3})+[,.]\d{2}(?!\d)|\d+[,.]\d{2}(?!\d)/g) || [])
    .map(tkNum)
    .filter(x => x > 0);
function tkLeer(txt) {
  const L = String(txt || '')
      .split(/\r?\n/)
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean),
    r = { prov: '', nif: '', f: '', t: 0, iva: 21, base: 0 };
  /* total: la línea con TOTAL (no subtotal, base ni cuota); si no tiene importe, el de la línea siguiente */
  const esTot = l =>
    /total|a pagar|importe/i.test(l) &&
    !/sub ?total|base|cuota|i\.?v\.?a|entregad|cambio|art[ií]culos|unidades/i.test(l);
  let T = [];
  L.forEach((l, i) => {
    if (!esTot(l)) return;
    const a = tkImps(l);
    T.push(...(a.length ? [a[a.length - 1]] : tkImps(L[i + 1] || '').slice(-1)));
  });
  if (!T.length) T = L.flatMap(tkImps);
  r.t = T.length ? r2(Math.max(...T)) : 0;
  /* base imponible, si viene */
  L.forEach((l, i) => {
    if (/base/i.test(l)) {
      const a = tkImps(l).length ? tkImps(l) : tkImps(L[i + 1] || '');
      if (a.length && a[0] < r.t) r.base = r.base || a[0];
    }
  });
  /* IVA */
  const ivs = [...new Set((String(txt).match(/\b(21|10|4)(?:[,.]00)? ?%/g) || []).map(x => parseInt(x)))];
  if (ivs.length === 1) r.iva = ivs[0];
  if (!r.base && r.t) r.base = r2(r.t / (1 + r.iva / 100));
  /* fecha */
  const hoyS = lhoy();
  for (const l of L) {
    const m = l.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/);
    if (!m) continue;
    const y = m[3].length === 2 ? '20' + m[3] : m[3],
      s = y + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0'),
      d = new Date(s + 'T12:00');
    if (!isNaN(d) && +m[2] <= 12 && s <= addD(hoyS, 1) && s >= addD(hoyS, -400)) {
      r.f = s;
      break;
    }
  }
  /* NIF / CIF del proveedor */
  const nm = String(txt)
    .toUpperCase()
    .replace(/(\b[A-Z])[\s\-.]?(\d{2})\.?(\d{3})\.?(\d{3})\b/g, '$1$2$3$4')
    .match(/\b([ABCDEFGHJNPQRSUVW]-?\d{7}[0-9A-J]|\d{8}-?[A-Z])\b/);
  if (nm) r.nif = nm[1].replace('-', '');
  /* proveedor: la primera línea con letras que no sea un rótulo típico */
  const no =
    /factura|simplificada|ticket|tique|bienvenid|gracias|fecha|hora|caja|cajer|n[ºo°]|tel[eé]f|c\.?i\.?f|n\.?i\.?f|^www|@|calle|c\/|avda|pol[ií]gono|^\d/i;
  r.prov = (L.slice(0, 8).find(l => /[a-záéíóúñ]{3}/i.test(l) && !no.test(l)) || '')
    .replace(/[*=_]+/g, '')
    .trim()
    .slice(0, 60);
  return r;
}
/* --- Drive: leer el texto de la foto y guardar la foto --- */
const TK_UP = 'https://www.googleapis.com/upload/drive/v3/files';
const tkMulti = (meta, blob, tipo) => {
  const bd = 'tk' + Date.now().toString(36);
  return {
    headers: { 'Content-Type': 'multipart/related; boundary=' + bd },
    body: new Blob([
      `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: ${tipo}\r\n\r\n`,
      blob,
      `\r\n--${bd}--`
    ])
  };
};
async function tkOcr(blob) {
  const m = tkMulti(
      { name: 'ControlObras-ticket-' + Date.now(), mimeType: 'application/vnd.google-apps.document' },
      blob,
      'image/jpeg'
    ),
    j = await (
      await drvF(TK_UP + '?uploadType=multipart&ocrLanguage=es&fields=id', { method: 'POST', ...m })
    ).json();
  try {
    return await (await drvF(DAPI + '/' + j.id + '/export?mimeType=text%2Fplain')).text();
  } finally {
    drvF(DAPI + '/' + j.id, { method: 'DELETE' }).catch(() => {});
  }
}
async function tkDir(y) {
  const D = drvDirs(),
    k = 'tk' + y;
  if (D[k]) return D[k];
  D.root = D.root || (await drvCarpeta('ControlObras', 'root'));
  D.tks = D.tks || (await drvCarpeta('Tickets', D.root));
  D[k] = await drvCarpeta(String(y), D.tks);
  localStorage.setItem('drvDir', JSON.stringify(D));
  return D[k];
}
let TK_BUSY = false;
async function tkSync() {
  if (TK_BUSY || !drvOn() || !drvTokOk() || !navigator.onLine) return;
  const P = TKS().filter(t => !t.drv && !t.del);
  if (!P.length) return;
  TK_BUSY = true;
  try {
    for (const t of P) {
      const b = await fGet('tk' + t.id, 'v');
      if (!b) continue;
      const m = tkMulti(
          {
            name:
              [
                t.f,
                (t.prov || 'ticket').replace(/[\\/:*?"<>|]/g, ''),
                String(t.t).replace('.', ',') + 'EUR'
              ].join(' ') + '.jpg',
            parents: [await tkDir(String(t.f).slice(0, 4))],
            mimeType: 'image/jpeg'
          },
          b,
          'image/jpeg'
        ),
        j = await (await drvF(TK_UP + '?uploadType=multipart&fields=id', { method: 'POST', ...m })).json();
      t.drv = j.id;
      save();
    }
  } catch (e) {
    console.warn('tickets a Drive', e);
  } finally {
    TK_BUSY = false;
  }
}
/* --- pantalla --- */
function tkFoto(oid) {
  const i = document.createElement('input');
  i.type = 'file';
  i.accept = 'image/*';
  i.capture = 'environment';
  i.onchange = () => i.files[0] && tkAbrir(i.files[0], oid);
  i.click();
}
async function tkAbrir(file, oid) {
  let im;
  try {
    im = await fotLeer(file);
  } catch (_) {
    return toast('No se pudo abrir la foto', 1);
  }
  const cv = fotEsc(im, 1800);
  if (im.close) im.close();
  const blob = await cvBlob(cv, 0.85),
    url = URL.createObjectURL(blob),
    A = S.obras.filter(o => o.estado !== 'Terminada' && !o.fac),
    ov = document.createElement('div');
  ov.className = 'ov';
  ov.id = 'ov-tk';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">🧾 Ticket</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
 <img src="${url}" alt="Foto del ticket" data-a="zoom" style="width:100%;max-height:220px;object-fit:contain;background:#fff;border-radius:10px;margin-top:8px;cursor:zoom-in">
 <p id="tk-st" class="m" style="margin:6px 0"></p>
 <label for="tk-p">Proveedor</label><input id="tk-p" placeholder="Ej.: almacén de material">
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="tk-f">Fecha</label><input id="tk-f" type="date" value="${lhoy()}"></div><div><label for="tk-t">Total con IVA (€)</label><input id="tk-t" type="number" inputmode="decimal" step="any" min="0"></div></div>
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="tk-i">IVA %</label><select id="tk-i">${[21, 10, 4, 0].map(v => `<option>${v}</option>`).join('')}</select></div><div><label>Sin IVA</label><div id="tk-b" style="padding:12px 0;font-weight:700">—</div></div></div>
 <label for="tk-c">¿Qué has comprado?</label><input id="tk-c" placeholder="Ej.: cable y cajas">
 <label for="tk-a">¿Para qué es?</label><select id="tk-a"><option value="o"${oid ? ' selected' : ''}${A.length ? '' : ' disabled'}>Para una obra (se le cobra al cliente)</option><option value="g"${oid ? '' : ' selected'}>Gasto mío (empresa)</option></select>
 <div id="tk-ow"><label for="tk-o">Obra</label><select id="tk-o">${A.map(o => `<option value="${o.id}"${o.id == oid ? ' selected' : ''}>${esc(onom(o))}</option>`).join('')}</select></div>
 <div id="tk-gw"><label for="tk-g">Categoría</label><select id="tk-g">${TK_CAT.map(c => `<option>${c}</option>`).join('')}</select></div>
 <div class="acts"><button type="button" class="btn ok" data-a="ok" style="width:100%">💾 Guardar</button></div></div>`;
  document.body.appendChild(ov);
  const g = s => ov.querySelector(s),
    st = (t, c) => ((g('#tk-st').innerHTML = t), (g('#tk-st').style.color = c || '')),
    base = () => r2((+g('#tk-t').value || 0) / (1 + +g('#tk-i').value / 100)),
    pinta = () => {
      g('#tk-b').textContent = +g('#tk-t').value > 0 ? f(base()) : '—';
      const o = g('#tk-a').value === 'o';
      g('#tk-ow').style.display = o ? '' : 'none';
      g('#tk-gw').style.display = o ? 'none' : '';
    },
    pon = r => {
      if (r.prov && !g('#tk-p').value) g('#tk-p').value = r.prov;
      if (r.f) g('#tk-f').value = r.f;
      if (r.t) g('#tk-t').value = r.t;
      g('#tk-i').value = String(r.iva);
      pinta();
    };
  ov.tkPon = pon; // para las pruebas
  ['#tk-t', '#tk-i', '#tk-a'].forEach(s => (g(s).oninput = g(s).onchange = pinta));
  pinta();
  const leer = async () => {
    st('🔎 Leyendo el ticket con Google…');
    try {
      const r = tkLeer(await tkOcr(blob));
      pon(r);
      st(
        r.t ? '✅ Leído. Revisa que esté bien.' : 'No he podido leer el total: ponlo tú.',
        r.t ? '#34d399' : '#fbbf24'
      );
    } catch (e) {
      st('No se pudo leer (' + esc(e.message) + '). Pon los datos tú.', '#fbbf24');
    }
  };
  if (!drvOn())
    st(
      'Pon los datos viendo la foto. (Si conectas Google Drive en ⚙️ Fotos y Drive, la app lee el ticket sola.)'
    );
  else if (!navigator.onLine) st('Sin internet: pon los datos tú.');
  else if (drvTokOk()) leer();
  else st('<button type="button" class="btn p" data-a="leer">🔎 Leer el ticket con Google</button>');
  ov.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') {
      URL.revokeObjectURL(url);
      return ov.remove();
    }
    if (a === 'zoom') return window.open(url, '_blank');
    if (a === 'leer') {
      if (drvTokOk()) return leer();
      DRV.que = 'drv';
      drvPedir('drv');
      const t0 = Date.now(),
        w = setInterval(() => {
          if (drvTokOk()) {
            clearInterval(w);
            leer();
          } else if (Date.now() - t0 > 60000 || !document.body.contains(ov)) clearInterval(w);
        }, 500);
      return;
    }
    if (a === 'ok') {
      const t = r2(+g('#tk-t').value || 0),
        iva = +g('#tk-i').value,
        b0 = base(),
        prov = g('#tk-p').value.trim(),
        fe = g('#tk-f').value || lhoy(),
        con = g('#tk-c').value.trim(),
        donde = g('#tk-a').value,
        id = uid();
      if (!(t > 0)) return toast('Pon el total del ticket', 1);
      if (donde === 'o' && !obra(+g('#tk-o').value)) return toast('Elige la obra', 1);
      try {
        await fPut('tk' + id, 'v', blob);
        await fPut('tk' + id, 't', await cvBlob(fotEsc(cv, 320), 0.72));
      } catch (_) {}
      let ref;
      if (donde === 'o') {
        ref = uid();
        S.gobra.push({
          id: ref,
          obra: +g('#tk-o').value,
          con: con || 'Compra' + (prov ? ' en ' + prov : ''),
          imp: b0,
          iva,
          f: fe,
          tk: id,
          prov
        });
      } else {
        ref = uid();
        S.gen.push({
          id: ref,
          cat: g('#tk-g').value,
          con: con || 'Compra' + (prov ? ' en ' + prov : ''),
          prov,
          imp: b0,
          iva,
          f: fe,
          tk: id
        });
      }
      TKS().push({
        id,
        f: fe,
        prov,
        t,
        iva,
        a: donde,
        ref,
        ...(donde === 'o' ? { obra: +g('#tk-o').value } : {})
      });
      save();
      URL.revokeObjectURL(url);
      ov.remove();
      render();
      toast('🧾 Ticket guardado: ' + f(t) + (donde === 'o' ? ' en la obra' : ' en tus gastos'));
      tkSync();
    }
  };
}
/* ver la foto de un ticket guardado */
async function tkVer(id) {
  const b = await fGet('tk' + id, 'v');
  if (!b) {
    const t = TKS().find(x => x.id == id);
    if (t && t.drv) return window.open('https://drive.google.com/file/d/' + t.drv + '/view', '_blank');
    return toast('La foto de este ticket no está en este móvil', 1);
  }
  const u = URL.createObjectURL(b),
    ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b>🧾 Ticket</b><button type="button" class="btn">Cerrar</button></div><img src="${u}" alt="Foto del ticket" style="width:100%;background:#fff;border-radius:10px;margin-top:8px"></div>`;
  document.body.appendChild(ov);
  ov.onclick = e => {
    if (e.target.closest('button') || e.target === ov) {
      URL.revokeObjectURL(u);
      ov.remove();
    }
  };
}
const tkBtn = id =>
  id
    ? ` <button class="btn" aria-label="Ver el ticket" onclick="event.stopPropagation();tkVer(${id})">🧾</button>`
    : '';
