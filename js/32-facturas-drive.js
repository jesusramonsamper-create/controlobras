/* ---------- facturas en Google Drive, como las fotos ----------
   Cada factura (final, de anticipo y rectificativas) se sube en PDF a ControlObras › Facturas › <año> en cuanto se hace,
   y se vuelve a subir (mismo archivo, Drive guarda las versiones) cuando se modifica. En cada factura: drv = id del
   archivo en Drive, drvH = huella de lo subido (si no coincide con la factura de ahora, está pendiente). Las borradas
   van a la papelera de Drive (S.drvDel). Usa el mismo permiso de Google que las fotos. */
let DOC_CAP = null; // mientras se prepara el PDF para Drive, showDoc entrega la factura aquí en vez de enseñarla
const FDRV = { busy: false, err: '' };
const facDrvH = d =>
  String(
    [...JSON.stringify([d.f, d.v || '', d.pago || '', d.snap, d.rect ? d.rect.num : ''])].reduce(
      (h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0,
      7
    )
  );
/* todas las facturas, con cómo sacar su PDF */
function facDrvDocs() {
  const L = [];
  S.obras.forEach(o => {
    if (o.fac && o.fac.snap) L.push({ d: o.fac, o, pdf: () => pdfFac(o.id) });
    (o.ants || []).forEach((a, i) => {
      if (a.snap) L.push({ d: a, o, pdf: () => pdfAnt(o.id, i) });
      if (a.rect && a.rect.snap) L.push({ d: a.rect, o, pdf: () => pdfRectAnt(o.id, i) });
    });
    (o.facH || []).forEach((h, j) => {
      if (h.rect && h.rect.snap) L.push({ d: h.rect, o, pdf: () => pdfRect(o.id, j) });
    });
  });
  return L;
}
const facDrvPend = () => facDrvDocs().filter(x => x.d.drvH !== facDrvH(x.d));
/* el documento tal como sale en el PDF (sin «cobrado/pendiente», que cambia con el tiempo) */
function facDrvT(x) {
  let t = null;
  DOC_CAP = v => (t = v);
  try {
    x.pdf();
  } finally {
    DOC_CAP = null;
  }
  return t ? { ...t, cob: 0 } : null;
}
async function facDrvDir(y) {
  const D = drvDirs(),
    k = 'fac' + y;
  if (D[k]) return D[k];
  D.root = D.root || (await drvCarpeta('ControlObras', 'root'));
  D.facs = D.facs || (await drvCarpeta('Facturas', D.root));
  D[k] = await drvCarpeta(String(y), D.facs);
  localStorage.setItem('drvDir', JSON.stringify(D));
  return D[k];
}
async function facDrvSubir(x) {
  const t = facDrvT(x);
  if (!t) return false;
  const blob = await pdfBlob(t),
    bd = 'cof' + Date.now().toString(36),
    meta = {
      name: nameDoc({ ...t, num: x.d.num }),
      description: [t.tit.toLowerCase(), x.d.num, t.c.nombre, f(t.t)].join(' · '),
      mimeType: 'application/pdf'
    },
    cuerpo = m =>
      new Blob([
        `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(m)}\r\n--${bd}\r\nContent-Type: application/pdf\r\n\r\n`,
        blob,
        `\r\n--${bd}--`
      ]),
    H = { 'Content-Type': 'multipart/related; boundary=' + bd },
    UP = 'https://www.googleapis.com/upload/drive/v3/files';
  let id = null;
  if (x.d.drv) {
    /* ya estaba: se cambia el contenido del mismo archivo */
    id = await drvF(UP + '/' + x.d.drv + '?uploadType=multipart&fields=id', {
      method: 'PATCH',
      headers: H,
      body: cuerpo(meta)
    })
      .then(r => r.json())
      .then(j => j.id)
      .catch(e => {
        if (e.st === 404) return null; // lo borraron en Drive: se sube de nuevo
        throw e;
      });
  }
  if (!id) {
    const par = await facDrvDir(String(x.d.f || hoy()).slice(0, 4));
    id = (
      await (
        await drvF(UP + '?uploadType=multipart&fields=id', {
          method: 'POST',
          headers: H,
          body: cuerpo({ ...meta, parents: [par] })
        })
      ).json()
    ).id;
  }
  x.d.drv = id;
  x.d.drvH = facDrvH(x.d);
  save();
  return true;
}
async function facDrvSync(manual) {
  if (FDRV.busy || !drvOn() || !navigator.onLine) return;
  const P = facDrvPend(),
    B = S.drvDel || [];
  if (!P.length && !B.length) return;
  if (!drvTokOk()) {
    if (manual) drvPedir('drv');
    return;
  }
  FDRV.busy = true;
  let n = 0;
  try {
    for (const id of [...B]) {
      await drvF(DAPI + '/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true })
      }).catch(e => {
        if (e.st !== 404) throw e;
      });
      S.drvDel = (S.drvDel || []).filter(x => x !== id);
      save();
    }
    for (const x of P) if (await facDrvSubir(x)) n++;
    FDRV.err = '';
    if (n && manual) toast(`☁️ ${n} factura${n > 1 ? 's guardadas' : ' guardada'} en Drive`);
  } catch (e) {
    FDRV.err = e.message;
    if (e.st === 404) localStorage.removeItem('drvDir');
    if (manual) toast('No se pudo guardar en Drive: ' + e.message, 1);
  } finally {
    FDRV.busy = false;
    if (n && ['proc', 'term', 'rterm', 'rproc', 'cobros'].includes(tab)) render();
  }
}
/* al borrar una factura, su PDF va a la papelera de Drive */
const facDrvBorra = d => {
  if (d && d.drv) {
    S.drvDel = [...(S.drvDel || []), d.drv];
    setTimeout(() => facDrvSync(), 300);
  }
};
/* lo que se ve en cada factura */
function facDrvTxt(d) {
  if (!d || !d.snap) return '';
  if (!drvOn()) return '';
  const ok = d.drv && d.drvH === facDrvH(d);
  return ok
    ? `<span class="m">☁️ En tu Drive · <a href="https://drive.google.com/file/d/${esc(d.drv)}/view" target="_blank" rel="noopener" style="color:#38bdf8">abrir</a></span>`
    : `<span class="m">⏳ ${d.drv ? 'Cambiada: pendiente de actualizar en Drive' : 'Pendiente de guardar en Drive'}${FDRV.err ? ' · ' + esc(FDRV.err) : ''} · <button class="btn p" style="padding:4px 10px;font-size:13px" onclick="facDrvSync(true)">☁️ Guardar ahora</button></span>`;
}
/* después de hacer, modificar o rectificar una factura */
const facDrvLuego = () => setTimeout(() => facDrvSync(), 400);
