/* ---------- fotos de obras y presupuestos, con subida automática a Google Drive ----------
   S.fotos guarda los datos de cada foto (se sincronizan como el resto):
     { id, k: 'o' obra | 'p' presupuesto | 'c' checklist sin obra, r: su id, cl/pa: checklist y punto (si es de un punto), f: 'AAAA-MM-DDTHH:MM', tipo, nota,
       dev: móvil donde se hizo, drv: id del archivo en Drive, dp: carpeta de Drive, dkey: k+r de esa carpeta,
       del: 1 = borrada, falta quitarla de Drive }
   Las imágenes NO van en S (la app seguiría igual de rápida): van en otra base de IndexedDB, 'controlobras-fotos',
   con clave `${id}:g` (buena calidad, para subir a Drive; se borra al subirla), `${id}:v` (para verla, ~1280 px)
   y `${id}:t` (miniatura).
   Drive: Google Identity Services da un permiso «drive.file» (la app solo ve los archivos que crea ella) que dura
   una hora; mientras dura, las fotos suben solas. Si caduca, basta tocar «Subir ahora». El ID de cliente de Google
   está en 00-config.js (DRIVE_CLIENT_ID) o se pega en «Fotos y Drive». */
const FOT_TIPOS = ['Antes', 'Instalación oculta', 'Cuadro', 'Después', 'Daño o incidencia', 'Otra'];
const FOTS = () => S.fotos || (S.fotos = []);
const fotDe = (k, r) =>
  FOTS()
    .filter(x => x.k === k && x.r == r && !x.del)
    .sort((a, b) => String(b.f).localeCompare(String(a.f)));
const fotDev = () => {
  let d = localStorage.getItem('fotDev');
  if (!d) localStorage.setItem('fotDev', (d = Math.random().toString(36).slice(2, 10)));
  return d;
};
/* --- imágenes en IndexedDB --- */
let FDB = null;
const fdb = () =>
  FDB ||
  (FDB = new Promise((ok, ko) => {
    const q = indexedDB.open('controlobras-fotos', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('b');
    q.onsuccess = () => ok(q.result);
    q.onerror = () => ko(q.error);
  }));
async function fdbOp(m, ...a) {
  const db = await fdb();
  return new Promise((ok, ko) => {
    const q = db
      .transaction('b', m === 'get' ? 'readonly' : 'readwrite')
      .objectStore('b')
      [m](...a);
    q.onsuccess = () => ok(q.result);
    q.onerror = () => ko(q.error);
  });
}
const fGet = (id, v) => fdbOp('get', id + ':' + v).catch(() => null);
const fPut = (id, v, b) => fdbOp('put', b, id + ':' + v);
const fDel = (id, v) => fdbOp('delete', id + ':' + v).catch(() => {});
/* --- preparar la imagen: girada bien, con fecha, tipo y obra impresos, y en tres tamaños --- */
async function fotLeer(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (_) {
    const u = URL.createObjectURL(file);
    try {
      return await loadImg(u);
    } finally {
      URL.revokeObjectURL(u);
    }
  }
}
function fotEsc(src, max) {
  const w0 = src.width || src.naturalWidth,
    h0 = src.height || src.naturalHeight,
    s = Math.min(1, max / Math.max(w0, h0)),
    cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w0 * s));
  cv.height = Math.max(1, Math.round(h0 * s));
  const g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}
function fotSello(cv, lineas) {
  const g = cv.getContext('2d'),
    z = Math.max(14, Math.round(Math.min(cv.width, cv.height) / 30)),
    pad = Math.round(z * 0.5),
    hb = lineas.length * z * 1.3 + pad * 2;
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, cv.height - hb, cv.width, hb);
  g.fillStyle = '#fff';
  g.textBaseline = 'top';
  lineas.forEach((t, i) => {
    g.font = (i ? '' : 'bold ') + z + 'px Arial,Helvetica,sans-serif';
    let s = t;
    while (s.length > 4 && g.measureText(s).width > cv.width - pad * 2) s = s.slice(0, -2);
    if (s !== t) s = s.slice(0, -1) + '…';
    g.fillText(s, pad, cv.height - hb + pad + i * z * 1.3);
  });
}
const cvBlob = (cv, q) => new Promise(ok => cv.toBlob(ok, 'image/jpeg', q));
function fotNom(k, r) {
  if (k === 'c') {
    const c = (S.clr || []).find(x => x.id == r);
    return c ? 'Checklist ' + c.nombre + (c.cli ? ' · ' + c.cli : '') : 'Checklist borrada';
  }
  if (k === 'p') {
    const p = S.pres.find(x => x.id == r);
    return p ? 'Presupuesto' + (p.num ? ' P' + p.num : '') + ' · ' + p.cliente : 'Presupuesto borrado';
  }
  const o = obra(r);
  return o ? o.nombre + (o.desc ? ' · ' + o.desc : '') : 'Obra borrada';
}
const fotHora = fo => String(fo.f || '').slice(11, 16);
const fotFecha = fo => fD(String(fo.f || '').slice(0, 10)) + (fotHora(fo) ? ' ' + fotHora(fo) : '');
function fotAhora() {
  const d = new Date();
  return dstr(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
}
// Guarda una foto (un File o Blob de imagen). Devuelve los datos de la foto.
async function fotAdd(k, r, file, tipo, nota) {
  const im = await fotLeer(file),
    fo = {
      id: uid(),
      k,
      r,
      f: fotAhora(),
      tipo: tipo || 'Otra',
      nota: String(nota || '').trim(),
      dev: fotDev()
    };
  const big = fotEsc(im, 2560);
  if (im.close) im.close();
  fotSello(big, [fotFecha(fo) + ' · ' + fo.tipo, fotNom(k, r)]);
  const v = fotEsc(big, 1280),
    t = fotEsc(big, 320);
  await fPut(fo.id, 'g', await cvBlob(big, 0.86));
  await fPut(fo.id, 'v', await cvBlob(v, 0.8));
  await fPut(fo.id, 't', await cvBlob(t, 0.72));
  fo.w = v.width;
  fo.h = v.height;
  FOTS().push(fo);
  return fo;
}
// Botón «📷 Fotos» para la obra o el presupuesto
function fotBtn(k, r, ancho) {
  const n = fotDe(k, r).length;
  return `<button class="btn" ${ancho ? 'style="width:100%;margin-bottom:8px" ' : ''}onclick="fotGal('${k}',${r})">📷 ${k === 'p' ? 'Fotos de la visita' : 'Fotos'}${n ? ' (' + n + ')' : ''}</button>`;
}
// Al aceptar un presupuesto, sus fotos pasan a la obra (y en Drive, a la carpeta de la obra)
function fotMover(k, r, k2, r2) {
  FOTS().forEach(x => {
    if (x.k === k && x.r == r) {
      x.k = k2;
      x.r = r2;
    }
  });
}
// Hacer una foto (cam = abre la cámara) o elegir varias de la galería
function fotNueva(k, r, cam) {
  const i = document.createElement('input');
  i.type = 'file';
  i.accept = 'image/*';
  if (cam) i.capture = 'environment';
  else i.multiple = true;
  i.onchange = () => {
    const fs = [...i.files];
    if (!fs.length) return;
    form(
      fs.length > 1 ? `${fs.length} fotos` : 'Foto',
      [
        { k: 'tipo', l: '¿Qué es?', o: FOT_TIPOS, v: 'Instalación oculta' },
        { k: 'nota', l: 'Nota (opcional): por dónde va, qué se ve…' }
      ],
      d => {
        fotGuardar(k, r, fs, d.tipo, d.nota);
      }
    );
  };
  i.click();
}
async function fotGuardar(k, r, fs, tipo, nota) {
  toast(fs.length > 1 ? `Guardando ${fs.length} fotos…` : 'Guardando la foto…');
  let n = 0;
  for (const fi of fs)
    try {
      await fotAdd(k, r, fi, tipo, nota);
      n++;
    } catch (e) {
      toast('No se pudo leer una de las fotos', 1);
    }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  save();
  render();
  fotRefresh();
  if (n) toast(n > 1 ? `${n} fotos guardadas` : 'Foto guardada' + (drvOn() ? ': se sube a Drive' : ''));
  drvSync();
}
/* --- galería --- */
let FOTG = null; // { k, r, t: filtro de tipo }
const FOTU = [];
const fotSoltar = () => FOTU.splice(0).forEach(u => URL.revokeObjectURL(u));
function fotGal(k, r) {
  FOTG = { k, r, t: '' };
  drvPrecarga();
  let o = $('ov-fot');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-fot';
    document.body.appendChild(o);
    o.addEventListener('click', fotClick);
  }
  fotDraw();
}
function fotEstado(fo) {
  return fo.drv ? '☁️' : fo.dev === fotDev() ? '⏳' : '📱';
}
function drvLinea(pend) {
  if (!drvCid() || !drvOn())
    return `<p class="m" style="margin:8px 0">Las fotos se guardan en este móvil. Para que se suban solas a Google Drive, actívalo en ⚙️ <b>Fotos y Drive</b>.</p>`;
  if (!pend)
    return `<p class="m" style="margin:8px 0">☁️ Todas las fotos están en tu Drive (carpeta ControlObras › Fotos).</p>`;
  return `<div class="row" style="margin:8px 0;gap:8px"><span class="m">⏳ ${pend} foto${pend > 1 ? 's' : ''} por subir a Drive${DRV.busy ? ' · subiendo…' : DRV.err ? ' · ' + esc(DRV.err) : ''}</span>${DRV.busy ? '' : '<button type="button" class="btn p" data-a="subir">☁️ Subir ahora</button>'}</div>`;
}
const fotPend = () => FOTS().filter(x => !x.del && !x.drv && x.dev === fotDev()).length;
function fotDraw() {
  const o = $('ov-fot');
  if (!o || !FOTG) return;
  fotSoltar();
  const { k, r, t } = FOTG,
    L = fotDe(k, r),
    tipos = [...new Set(L.map(x => x.tipo))],
    V = t ? L.filter(x => x.tipo === t) : L;
  o.innerHTML = `<div class="box" style="max-width:640px"><div class="row"><b style="font-size:17px">📷 Fotos</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m" style="margin:4px 0 10px">${esc(fotNom(k, r))}</p>
 <div style="display:flex;flex-wrap:wrap;gap:6px"><button type="button" class="btn p" data-a="cam">📷 Hacer foto</button><button type="button" class="btn" data-a="gal">🖼️ De la galería</button>${L.length ? '<button type="button" class="btn" data-a="pdf">📄 Reportaje PDF</button>' : ''}</div>
 ${drvLinea(fotPend())}
 ${tipos.length > 1 ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">${['', ...tipos].map(x => `<button type="button" class="btn${x === t ? ' p' : ''}" data-a="tipo" data-t="${esc(x)}">${x ? esc(x) : 'Todas'} (${x ? L.filter(f => f.tipo === x).length : L.length})</button>`).join('')}</div>` : ''}
 ${V.length ? `<div class="fot-g">${V.map(fo => `<button type="button" class="fot-t" data-a="ver" data-id="${fo.id}"><img data-th="${fo.id}" alt=""><span class="fot-b">${fotEstado(fo)}</span><span class="fot-l">${esc(fo.tipo)}<br>${esc(fotFecha(fo))}</span></button>`).join('')}</div>` : '<p class="m" style="margin:14px 0">Aún no hay fotos. Haz fotos antes de tapar las instalaciones, del cuadro y de cómo estaba todo antes de empezar.</p>'}</div>`;
  o.querySelectorAll('img[data-th]').forEach(async im => {
    const b = await fGet(im.dataset.th, 't');
    if (b) {
      const u = URL.createObjectURL(b);
      FOTU.push(u);
      im.src = u;
    } else im.parentNode.classList.add('fot-n');
  });
}
const fotRefresh = () => {
  if ($('ov-fot')) fotDraw();
};
function fotClick(e) {
  const b = e.target.closest('[data-a]');
  if (!b || !FOTG) return;
  const a = b.dataset.a,
    { k, r } = FOTG;
  if (a === 'x') {
    fotSoltar();
    FOTG = null;
    $('ov-fot').remove();
    render();
  } else if (a === 'cam') fotNueva(k, r, 1);
  else if (a === 'gal') fotNueva(k, r, 0);
  else if (a === 'tipo') {
    FOTG.t = b.dataset.t;
    fotDraw();
  } else if (a === 'ver') fotVer(+b.dataset.id);
  else if (a === 'subir') drvSync(true);
  else if (a === 'pdf') fotPdfAbrir(k, r, FOTG.t);
}
/* --- ver una foto --- */
// La imagen para ver: la del móvil o, si se liberó espacio o se hizo en otro móvil, la de Drive
async function fotImgVer(fo, pedir) {
  const b = (await fGet(fo.id, 'v')) || (await fGet(fo.id, 'g'));
  if (b || !fo.drv) return b;
  if (!drvTokOk()) {
    if (pedir) drvPedir();
    return null;
  }
  const im = await fotLeer(await (await drvF(DAPI + '/' + fo.drv + '?alt=media')).blob()),
    v = fotEsc(im, 1280),
    bv = await cvBlob(v, 0.8);
  await fPut(fo.id, 'v', bv);
  if (!(await fGet(fo.id, 't'))) await fPut(fo.id, 't', await cvBlob(fotEsc(v, 320), 0.72));
  return bv;
}
async function fotVer(id) {
  const fo = FOTS().find(x => x.id == id);
  if (!fo) return;
  let o = $('ov-fotv');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-fotv';
    document.body.appendChild(o);
  }
  const est = fo.drv
    ? `☁️ En tu Drive · <a href="https://drive.google.com/file/d/${esc(fo.drv)}/view" target="_blank" rel="noopener" style="color:#38bdf8">abrir en Drive</a>`
    : fo.dev === fotDev()
      ? '⏳ Solo en este móvil, pendiente de subir a Drive'
      : '📱 Está en el móvil donde se hizo (aún no se ha subido a Drive)';
  o.innerHTML = `<div class="box" style="max-width:720px"><div class="row"><b>${esc(fo.tipo)}</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <div class="fot-v" id="fotv-i"><span class="m">Cargando…</span></div>
 <p style="margin:8px 0 2px">${esc(fotFecha(fo))} · ${esc(fotNom(fo.k, fo.r))}</p>${fo.nota ? `<p style="margin:2px 0">📝 ${esc(fo.nota)}</p>` : ''}<p class="m" style="margin:4px 0 10px">${est}</p>
 <div style="display:flex;flex-wrap:wrap;gap:6px"><button type="button" class="btn" data-a="ed">✏️ Tipo o nota</button><button type="button" class="btn" data-a="sh">📤 Compartir</button><button type="button" class="btn ko" data-a="del">🗑️ Borrar</button></div></div>`;
  o.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') o.remove();
    else if (a === 'ed')
      form(
        'Cambiar la foto',
        [
          { k: 'tipo', l: '¿Qué es?', o: FOT_TIPOS, v: fo.tipo },
          { k: 'nota', l: 'Nota', v: fo.nota }
        ],
        d => {
          fo.tipo = d.tipo;
          fo.nota = String(d.nota || '').trim();
          if (fo.drv) fo.dmeta = 1;
          setTimeout(() => {
            fotVer(fo.id);
            fotRefresh();
            drvSync();
          });
        }
      );
    else if (a === 'sh') {
      const bl = (await fGet(fo.id, 'g')) || (await fotImgVer(fo, 1));
      if (bl) dl(fotArch(fo), bl, true);
    } else if (a === 'del') fotBorrar(fo);
  };
  const b = await fotImgVer(fo, 0).catch(() => null),
    c = $('fotv-i');
  if (!c) return;
  if (b) {
    const u = URL.createObjectURL(b);
    c.innerHTML = `<img src="${u}" alt="${esc(fo.tipo)}">`;
    c.querySelector('img').onload = () => setTimeout(() => URL.revokeObjectURL(u), 1000);
  } else
    c.innerHTML = fo.drv
      ? '<button type="button" class="btn p" id="fotv-d">☁️ Traer la foto de Drive</button>'
      : '<span class="m">Esta foto está en el móvil donde se hizo.</span>';
  const bd = $('fotv-d');
  if (bd)
    bd.onclick = async () => {
      if (!drvTokOk()) return drvPedir();
      bd.textContent = 'Trayendo…';
      try {
        await fotImgVer(fo, 0);
        fotVer(fo.id);
        fotRefresh();
      } catch (e) {
        bd.textContent = 'No se pudo traer: ' + e.message;
      }
    };
}
function fotBorrar(fo) {
  if (!confirm('¿Borrar esta foto?')) return;
  const deDrive =
    fo.drv &&
    confirm(
      '¿La borro también de tu Google Drive?\n\nAceptar = sí, también de Drive\nCancelar = solo de la app'
    );
  ['g', 'v', 't'].forEach(v => fDel(fo.id, v));
  if (deDrive) fo.del = 1;
  else S.fotos = FOTS().filter(x => x !== fo);
  save();
  $('ov-fotv')?.remove();
  fotRefresh();
  render();
  if (deDrive) drvSync();
}
const fotArch = fo =>
  (
    String(fo.f || '')
      .replace('T', ' ')
      .replace(':', '-') +
    ' ' +
    fo.tipo
  ).replace(/[\\/:*?"<>|]/g, '-') + '.jpg';
/* --- reportaje fotográfico en PDF (2 fotos por hoja, con fecha, tipo y nota) --- */
async function fotPdfAbrir(k, r, t) {
  const L = fotDe(k, r)
    .filter(x => !t || x.tipo === t)
    .sort((a, b) => String(a.f).localeCompare(String(b.f)));
  toast('Preparando el reportaje…');
  const items = [];
  let falta = 0;
  for (const fo of L) {
    const b = await fotImgVer(fo, 0).catch(() => null);
    if (b) items.push({ fo, b });
    else falta++;
  }
  if (!items.length)
    return toast(
      'No hay fotos en este móvil para el reportaje' + (falta ? ' (conecta Drive para traerlas)' : ''),
      1
    );
  const bl = await fotPdf(fotNom(k, r), items);
  dl(
    'Reportaje_fotos_' +
      fotNom(k, r)
        .replace(/[^\wáéíóúñÁÉÍÓÚÑ]+/g, '_')
        .slice(0, 40) +
      '.pdf',
    bl,
    true
  );
  if (falta)
    toast(`${falta} foto${falta > 1 ? 's no están' : ' no está'} en este móvil y no van en el reportaje`, 1);
}
async function fotPdf(titulo, items) {
  const W = 595.28,
    H = 841.89,
    M = 40,
    CW = W - 2 * M,
    e = S.emp,
    cx = document.createElement('canvas').getContext('2d'),
    X = n => n.toFixed(2);
  const mw = (q, z, b) => {
    cx.font = (b ? 'bold ' : '') + z + 'px Arial,Helvetica,sans-serif';
    return cx.measureText(String(q)).width;
  };
  const wrap = (q, w, z) => {
    const out = [];
    let l = '';
    String(q || '')
      .split(/\s+/)
      .forEach(p => {
        const t = l ? l + ' ' + p : p;
        if (mw(t, z) > w && l) {
          out.push(l);
          l = p;
        } else l = t;
      });
    if (l) out.push(l);
    return out;
  };
  const imgs = [];
  for (const { b } of items) {
    const u = new Uint8Array(await b.arrayBuffer());
    let s = '';
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    const im = await fotLeer(b);
    imgs.push({ s, w: im.width || im.naturalWidth, h: im.height || im.naturalHeight });
    if (im.close) im.close();
  }
  const P = [];
  for (let i = 0; i < items.length; i += 2) P.push([i, i + 1].filter(j => j < items.length));
  const pages = P.map((idx, pi) => {
    const c = [],
      tx = (q, x, y, z, b, col, al) => {
        q = String(q ?? '');
        if (al === 'r') x -= mw(q, z, b);
        c.push(
          `BT /${b ? 'F2' : 'F1'} ${z} Tf ${col || '0.1 0.1 0.1'} rg ${X(x)} ${X(H - y)} Td (${pdfEnc(q)}) Tj ET`
        );
      };
    tx('REPORTAJE FOTOGRÁFICO', M, 46, 14, 1, '0.122 0.227 0.373');
    tx(e.nombre || '', W - M, 46, 9, 1, '0.42 0.48 0.55', 'r');
    tx(titulo, M, 64, 10, 0);
    c.push(`0.835 0.859 0.89 RG 0.6 w ${X(M)} ${X(H - 74)} m ${X(W - M)} ${X(H - 74)} l S`);
    const slot = (H - 74 - 50) / 2;
    idx.forEach((j, n) => {
      const { fo } = items[j],
        im = imgs[j],
        top = 86 + n * slot,
        nl = fo.nota ? Math.min(3, wrap(fo.nota, CW, 9).length) : 0,
        maxH = slot - 34 - nl * 12,
        s = Math.min(CW / im.w, maxH / im.h),
        w = im.w * s,
        h = im.h * s,
        x = M + (CW - w) / 2;
      c.push(`q ${X(w)} 0 0 ${X(h)} ${X(x)} ${X(H - top - h)} cm /I${j} Do Q`);
      tx(`${j + 1}. ${fotFecha(fo)} · ${fo.tipo}`, M, top + h + 14, 10, 1);
      (fo.nota ? wrap(fo.nota, CW, 9).slice(0, 3) : []).forEach((l, q) =>
        tx(l, M, top + h + 27 + q * 12, 9, 0, '0.3 0.3 0.3')
      );
    });
    tx('Página ' + (pi + 1) + ' de ' + P.length, W - M, H - 24, 8, 0, '0.42 0.48 0.55', 'r');
    return { cs: c.join('\n'), idx };
  });
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const off = [0],
    add = (n, body) => {
      off[n] = out.length;
      out += n + ' 0 obj\n' + body + '\nendobj\n';
    },
    base = 5 + imgs.length;
  add(1, '<< /Type /Catalog /Pages 2 0 R >>');
  add(
    2,
    `<< /Type /Pages /Kids [${pages.map((_, i) => base + i * 2 + ' 0 R').join(' ')}] /Count ${pages.length} >>`
  );
  add(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  imgs.forEach((im, j) =>
    add(
      5 + j,
      `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.s.length} >>\nstream\n${im.s}\nendstream`
    )
  );
  pages.forEach((pg, i) => {
    const pn = base + i * 2;
    add(
      pn,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${pg.idx.map(j => `/I${j} ${5 + j} 0 R`).join(' ')} >> >> /Contents ${pn + 1} 0 R >>`
    );
    add(pn + 1, `<< /Length ${pg.cs.length} >>\nstream\n${pg.cs}\nendstream`);
  });
  const n = base + pages.length * 2,
    xr = out.length;
  out +=
    `xref\n0 ${n}\n0000000000 65535 f \n` +
    off
      .slice(1)
      .map(o => String(o).padStart(10, '0') + ' 00000 n \n')
      .join('') +
    `trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
  const u = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255;
  return new Blob([u], { type: 'application/pdf' });
}
/* ---------- Google Drive ---------- */
const DAPI = 'https://www.googleapis.com/drive/v3/files',
  DRV_SC = 'https://www.googleapis.com/auth/drive.file',
  DRV = { tok: null, exp: 0, cli: null, busy: false, err: '' };
const drvCid = () =>
  localStorage.getItem('drvCid') || (typeof DRIVE_CLIENT_ID !== 'undefined' && DRIVE_CLIENT_ID) || '';
const drvOn = () => localStorage.getItem('drvOn') === '1' && !!drvCid();
const drvTokOk = () => !!DRV.tok && Date.now() < DRV.exp - 60000;
const drvGis = () =>
  window.google && google.accounts && google.accounts.oauth2
    ? Promise.resolve()
    : new Promise((ok, ko) => {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.onload = ok;
        s.onerror = () => ko(new Error('No se pudo cargar Google (¿sin internet?)'));
        document.head.appendChild(s);
      });
// Carga Google antes de que haga falta: pedir el permiso tiene que ir pegado al toque del botón
const drvPrecarga = () => {
  if (drvCid() && navigator.onLine) drvGis().catch(() => {});
};
// Pide el permiso de Google. que = 'drv' (fotos en Drive) o 'cal' (Google Calendar): se piden a la vez los permisos
// de lo que ya está activado más lo nuevo, así un mismo permiso vale para las dos cosas.
const CAL_SC = 'https://www.googleapis.com/auth/calendar.app.created',
  calOn = () => localStorage.getItem('calOn') === '1' && !!drvCid();
function gScopes(que) {
  const L = [];
  if (drvOn() || que === 'drv') L.push(DRV_SC);
  if (calOn() || que === 'cal') L.push(CAL_SC);
  return L.length ? L : [DRV_SC];
}
function drvPedir(que) {
  if (!drvCid()) return toast('Falta el ID de cliente de Google: ponlo en ⚙️ Fotos y Drive', 1);
  if (!(window.google && google.accounts && google.accounts.oauth2)) {
    toast('Cargando Google… vuelve a tocar en un momento');
    return drvGis().catch(e => toast(e.message, 1));
  }
  const sc = gScopes(que).join(' ');
  DRV.que = que || DRV.que || '';
  if (!DRV.cli || DRV.cli._cid !== drvCid() || DRV.cli._sc !== sc) {
    DRV.cli = google.accounts.oauth2.initTokenClient({
      client_id: drvCid(),
      scope: sc,
      callback: r => {
        const ok = x => !r.error && google.accounts.oauth2.hasGrantedAllScopes(r, x),
          q = DRV.que;
        DRV.que = '';
        if (r.error || (!ok(DRV_SC) && !ok(CAL_SC))) {
          DRV.err = 'Google no ha dado permiso';
          toast('Google no ha dado permiso', 1);
          return fotRefresh();
        }
        DRV.tok = r.access_token;
        DRV.exp = Date.now() + (+r.expires_in || 3600) * 1000;
        DRV.err = '';
        localStorage.setItem('drvTok', JSON.stringify({ t: DRV.tok, e: DRV.exp }));
        if (q === 'drv' || drvOn()) {
          if (!ok(DRV_SC)) toast('Google no ha dado permiso para guardar las fotos en Drive', 1);
          else if (localStorage.getItem('drvOn') !== '1') {
            localStorage.setItem('drvOn', '1');
            toast('☁️ Conectado con Google Drive');
          }
        }
        if (q === 'cal' || calOn()) {
          if (!ok(CAL_SC)) toast('Google no ha dado permiso para el calendario', 1);
          else if (localStorage.getItem('calOn') !== '1') {
            localStorage.setItem('calOn', '1');
            toast('📅 Conectado con Google Calendar');
            gArranque();
          }
        }
        fotRefresh();
        if ($('ov-drv')) fFotCfg();
        if ($('ov-cal') && typeof fCalCfg === 'function') fCalCfg();
        drvSync();
        if (typeof calSync === 'function') calSync();
      },
      error_callback: er => {
        DRV.err =
          er && er.type === 'popup_closed' ? 'Ventana de Google cerrada' : 'No se pudo conectar con Google';
        toast(DRV.err, 1);
        fotRefresh();
      }
    });
    DRV.cli._cid = drvCid();
    DRV.cli._sc = sc;
  }
  DRV.cli.requestAccessToken({ prompt: '' });
}
async function drvF(url, opt = {}) {
  const r = await fetch(url, {
    ...opt,
    headers: { Authorization: 'Bearer ' + DRV.tok, ...(opt.headers || {}) }
  });
  if (r.status === 401) {
    DRV.tok = null;
    localStorage.removeItem('drvTok');
    throw new Error('el permiso de Google ha caducado: vuelve a tocar el botón');
  }
  if (!r.ok) {
    const er = new Error('Google respondió ' + r.status);
    er.st = r.status;
    throw er;
  }
  return r;
}
const drvDirs = () => JSON.parse(localStorage.getItem('drvDir') || '{}');
async function drvCarpeta(nom, padre) {
  const q = `name='${nom.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${padre}' in parents`;
  const j = await (await drvF(DAPI + '?fields=files(id)&q=' + encodeURIComponent(q))).json();
  if (j.files && j.files.length) return j.files[0].id;
  const c = await (
    await drvF(DAPI + '?fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nom, mimeType: 'application/vnd.google-apps.folder', parents: [padre] })
    })
  ).json();
  return c.id;
}
// Carpeta de Drive de una obra o presupuesto: ControlObras › Fotos › <obra>
async function drvDirDe(k, r) {
  const D = drvDirs(),
    key = k + r;
  if (D[key]) return D[key];
  D.root = D.root || (await drvCarpeta('ControlObras', 'root'));
  D.fotos = D.fotos || (await drvCarpeta('Fotos', D.root));
  const nom = fotNom(k, r)
    .replace(' · ', ' - ')
    .replace(/[\\/:*?"<>|]/g, '-')
    .slice(0, 90);
  D[key] = await drvCarpeta(nom, D.fotos);
  localStorage.setItem('drvDir', JSON.stringify(D));
  return D[key];
}
const drvDesc = fo => [fo.tipo, fo.nota, fotNom(fo.k, fo.r)].filter(Boolean).join(' · ');
async function drvSubir(fo) {
  const b = (await fGet(fo.id, 'g')) || (await fGet(fo.id, 'v'));
  if (!b) return false;
  const par = await drvDirDe(fo.k, fo.r),
    bd = 'co' + Date.now().toString(36),
    meta = { name: fotArch(fo), parents: [par], description: drvDesc(fo), mimeType: 'image/jpeg' },
    body = new Blob([
      `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: image/jpeg\r\n\r\n`,
      b,
      `\r\n--${bd}--`
    ]);
  const j = await (
    await drvF('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/related; boundary=' + bd },
      body
    })
  ).json();
  fo.drv = j.id;
  fo.dp = par;
  fo.dkey = fo.k + fo.r;
  save();
  await fDel(fo.id, 'g');
  return true;
}
// Lo que falta por hacer en Drive: subir, mover de carpeta (presupuesto aceptado), cambiar la nota o borrar
const drvTareas = () =>
  FOTS().filter(fo => (fo.del ? fo.drv : fo.drv ? fo.dkey !== fo.k + fo.r || fo.dmeta : fo.dev === fotDev()));
async function drvSync(manual) {
  if (typeof facDrvSync === 'function') setTimeout(() => facDrvSync(manual), 0); // y las facturas
  if (typeof tkSync === 'function') setTimeout(tkSync, 0); // y las fotos de los tickets
  if (DRV.busy || !drvOn() || !navigator.onLine) return;
  const T = drvTareas();
  if (!T.length) return;
  if (
    !manual &&
    localStorage.getItem('drvWifi') === '1' &&
    navigator.connection &&
    navigator.connection.type === 'cellular'
  )
    return;
  if (!drvTokOk()) {
    if (manual) drvPedir();
    return fotRefresh();
  }
  DRV.busy = true;
  fotRefresh();
  let n = 0;
  try {
    for (const fo of T) {
      if (fo.del) {
        await drvF(DAPI + '/' + fo.drv, { method: 'DELETE' }).catch(e => {
          if (e.st !== 404) throw e;
        });
        S.fotos = FOTS().filter(x => x !== fo);
        save();
      } else if (!fo.drv) {
        if (await drvSubir(fo)) n++;
      } else {
        const key = fo.k + fo.r,
          mueve = fo.dkey !== key,
          par = mueve ? await drvDirDe(fo.k, fo.r) : null;
        await drvF(
          DAPI + '/' + fo.drv + '?fields=id' + (mueve ? `&addParents=${par}&removeParents=${fo.dp}` : ''),
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: fotArch(fo), description: drvDesc(fo) })
          }
        );
        if (mueve) {
          fo.dp = par;
          fo.dkey = key;
        }
        delete fo.dmeta;
        save();
      }
    }
    DRV.err = '';
    if (n && manual) toast(`☁️ ${n} foto${n > 1 ? 's subidas' : ' subida'} a Drive`);
  } catch (e) {
    DRV.err = e.message;
    if (e.st === 404) localStorage.removeItem('drvDir'); // alguna carpeta se borró en Drive: se vuelve a crear
  } finally {
    DRV.busy = false;
    fotRefresh();
    if ($('ov-drv')) fFotCfg();
  }
}
// Al abrir la app: recupera el permiso de Google si aún vale y deja en marcha la subida de fotos y el calendario
let GTIM = null;
function gArranque() {
  if (GTIM || !(drvOn() || calOn())) return;
  drvPrecarga();
  const tic = () => {
    drvSync();
    if (typeof calSync === 'function') calSync();
  };
  tic();
  GTIM = setInterval(() => {
    if (document.visibilityState === 'visible') tic();
  }, 60000);
  window.addEventListener('online', tic);
}
function drvArranque() {
  try {
    const t = JSON.parse(localStorage.getItem('drvTok') || 'null');
    if (t && t.e > Date.now()) {
      DRV.tok = t.t;
      DRV.exp = t.e;
    }
  } catch (_) {}
  gArranque();
}
if (typeof window !== 'undefined') window.addEventListener('load', () => setTimeout(drvArranque, 2500));
/* --- ajustes: ⚙️ Fotos y Drive --- */
async function fFotCfg() {
  drvPrecarga();
  let o = $('ov-drv');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-drv';
    document.body.appendChild(o);
  }
  const L = FOTS().filter(x => !x.del),
    enD = L.filter(x => x.drv).length,
    pend = fotPend(),
    cid = drvCid(),
    on = drvOn();
  let esp = '';
  try {
    const q = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
    if (q && q.usage != null)
      esp = `<br>Espacio que usa la app en este móvil: <b>${nEs(r2(q.usage / 1048576))} MB</b>`;
  } catch (_) {}
  o.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">📷 Fotos y Google Drive</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m" style="margin:8px 0">Fotos: <b>${L.length}</b> · en Drive: <b>${enD}</b> · por subir desde este móvil: <b>${pend}</b>${esp}</p>
 <p class="m" style="margin:0 0 8px">🧾 Facturas: se guardan en PDF en <b>ControlObras › Facturas › año</b> al hacerlas o modificarlas${typeof facDrvPend === 'function' && facDrvPend().length ? ` · <b>${facDrvPend().length}</b> por guardar` : ''}.</p>
 ${
   !cid
     ? `<p style="margin:10px 0 4px">Para que las fotos se suban solas a tu Drive hace falta el <b>ID de cliente</b> de Google (se crea una vez en la consola de Google Cloud).</p><label class="m">ID de cliente de Google</label><input id="drv-cid" placeholder="123456-abc.apps.googleusercontent.com" autocomplete="off"><button type="button" class="btn p" style="margin-top:8px" data-a="cid">Guardar</button>`
     : !on
       ? `<p style="margin:10px 0">Conecta tu cuenta de Google para que las fotos se suban solas a la carpeta <b>ControlObras › Fotos</b> de tu Drive. La app solo podrá ver los archivos que cree ella.</p><button type="button" class="btn p" style="width:100%" data-a="con">☁️ Conectar con Google Drive</button>`
       : `<p style="margin:10px 0">☁️ <b>Conectado.</b> Las fotos se suben solas a <b>ControlObras › Fotos</b> en tu Drive mientras la app está abierta.${drvTokOk() ? '' : '<br><span class="m">El permiso de Google dura una hora: si hay fotos por subir, toca «Subir ahora».</span>'}${DRV.err ? `<br><span style="color:#fb7185">${esc(DRV.err)}</span>` : ''}</p>
 <div style="display:flex;flex-wrap:wrap;gap:6px"><button type="button" class="btn p" data-a="subir"${pend || drvTareas().length ? '' : ' disabled'}>☁️ Subir ahora</button><button type="button" class="btn" data-a="des">Desconectar</button></div>
 <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" data-a="wifi" style="width:auto"${localStorage.getItem('drvWifi') === '1' ? ' checked' : ''}> Subir solo con wifi (en Android; en iPhone no se puede saber)</label>`
 }
 ${enD ? `<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--b)"><b>🧹 Liberar espacio</b><p class="m" style="margin:4px 0 8px">Borra de este móvil las fotos que ya están en Drive (se queda la miniatura). Al abrir una, se trae de Drive.</p><button type="button" class="btn" data-a="lib">Liberar espacio</button></div>` : ''}
 ${cid ? `<details style="margin-top:12px"><summary class="m" style="cursor:pointer">Avanzado: ID de cliente de Google</summary><input id="drv-cid" value="${esc(cid)}" autocomplete="off" style="margin-top:6px"><button type="button" class="btn" style="margin-top:6px" data-a="cid">Guardar</button></details>` : ''}</div>`;
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') o.remove();
    else if (a === 'cid') {
      const v = $('drv-cid').value.trim();
      if (v && !/\.apps\.googleusercontent\.com$/.test(v))
        return toast('Ese no parece un ID de cliente: termina en .apps.googleusercontent.com', 1);
      if (v) localStorage.setItem('drvCid', v);
      else localStorage.removeItem('drvCid');
      DRV.cli = null;
      toast(v ? 'ID de cliente guardado' : 'ID de cliente borrado');
      drvPrecarga();
      fFotCfg();
    } else if (a === 'con' || a === 'subir') {
      if (a === 'con') drvPedir('drv');
      else if (!drvTokOk()) drvPedir();
      else drvSync(true);
    } else if (a === 'des') {
      if (!confirm('¿Desconectar Google Drive? Las fotos que ya están en Drive se quedan allí.')) return;
      localStorage.removeItem('drvOn');
      if (!calOn()) {
        try {
          if (DRV.tok && window.google) google.accounts.oauth2.revoke(DRV.tok, () => {});
        } catch (_) {}
        DRV.tok = null;
        localStorage.removeItem('drvTok');
      }
      DRV.cli = null;
      fFotCfg();
    } else if (a === 'wifi') {
      localStorage.setItem('drvWifi', b.checked ? '1' : '0');
    } else if (a === 'lib') fotLiberar();
  };
}
async function fotLiberar() {
  const L = FOTS().filter(x => x.drv && !x.del);
  if (
    !confirm(
      `¿Borrar de este móvil ${L.length} foto${L.length > 1 ? 's' : ''} que ya ${L.length > 1 ? 'están' : 'está'} en Drive? Se quedan las miniaturas.`
    )
  )
    return;
  for (const fo of L) {
    await fDel(fo.id, 'v');
    await fDel(fo.id, 'g');
  }
  toast('Espacio liberado');
  fFotCfg();
}
