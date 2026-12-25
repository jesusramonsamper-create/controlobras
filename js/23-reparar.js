/* ---------- fotos en cada punto de la checklist y presupuesto de las reparaciones ----------
   Las fotos de un punto son fotos normales (S.fotos, ver 32-fotos.js) con cl = id de la checklist y pa = id del paso.
   Se guardan donde va la checklist: en su obra (k 'o'), en su presupuesto (k 'p') o, si no va a ninguno, en la propia
   checklist (k 'c'). Así salen también en la galería de la obra y suben a su carpeta de Drive.
   El presupuesto de las reparaciones es un presupuesto normal con una partida por defecto (rep = id de la checklist);
   la checklist lo guarda en r.presRep y el informe lo nombra. */
const clFotHome = r =>
  r.link && r.link.k === 'obra'
    ? ['o', r.link.id]
    : r.pres
      ? ['p', r.pres]
      : r.link && r.link.k === 'pres'
        ? ['p', r.link.id]
        : ['c', r.id];
const clFotos = (r, pid) =>
  FOTS()
    .filter(x => !x.del && x.cl == r.id && x.pa == pid)
    .sort((a, b) => String(a.f).localeCompare(String(b.f)));
const clFotIds = (r, pid) => clFotos(r, pid).map(x => x.id);
/* hacer la foto (cam) o elegirla de la galería, y guardarla en el punto */
function clFoto(rid, pid, cam) {
  const [r, p] = clFind(rid, pid),
    i = document.createElement('input');
  i.type = 'file';
  i.accept = 'image/*';
  if (cam) i.capture = 'environment';
  else i.multiple = true;
  i.onchange = () => clFotGuardar(r, p, [...i.files]);
  i.click();
}
async function clFotGuardar(r, p, fs) {
  if (!fs.length) return;
  const [k, id] = clFotHome(r),
    mal = clSt(p) === 'mal' || (p.t === 'medida' && clMv(p) === 'mal');
  toast(fs.length > 1 ? `Guardando ${fs.length} fotos…` : 'Guardando la foto…');
  let n = 0;
  for (const fi of fs)
    try {
      const fo = await fotAdd(k, id, fi, mal ? 'Daño o incidencia' : 'Otra', p.txt);
      fo.cl = r.id;
      fo.pa = p.id;
      n++;
    } catch (e) {
      toast('No se pudo leer una de las fotos', 1);
    }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  save();
  render();
  if (n) toast(n > 1 ? `${n} fotos guardadas en el punto` : 'Foto guardada en el punto');
  if (typeof drvSync === 'function') drvSync();
}
/* botón 📷 al lado del texto de cada punto */
const clFotBt = (r, p) =>
  ` <button type="button" class="lnk" style="text-decoration:none;font-size:13px;padding:0 2px" aria-label="Hacer foto: ${esc(p.txt)}" onclick="clFoto(${r.id},${p.id},1)">📷</button>`;
/* miniaturas del punto (se cargan después de pintar) */
function clFotRow(r, p) {
  const L = clFotos(r, p.id);
  if (!L.length) return '';
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px">${L.map(fo => `<img data-fid="${fo.id}" alt="Foto: ${esc(p.txt)}" onclick="fotVer(${fo.id})" style="width:64px;height:64px;object-fit:cover;border-radius:6px;border:1px solid var(--b);background:var(--bg);cursor:pointer">`).join('')}<button type="button" class="btn" style="min-height:36px;padding:4px 10px" aria-label="Añadir de la galería: ${esc(p.txt)}" onclick="clFoto(${r.id},${p.id},0)">🖼️ Galería</button></div>`;
}
/* rellena las <img data-fid> que haya dentro de root: miniatura (t) o la buena (v) */
const CLFU = [];
async function clFotCargar(root, v) {
  root = root || document;
  const L = [...root.querySelectorAll('img[data-fid]:not([src])')];
  if (!v) CLFU.splice(0).forEach(u => URL.revokeObjectURL(u));
  for (const im of L) {
    const id = +im.dataset.fid;
    let b = null;
    try {
      b = v ? (await fGet(id, 'v')) || (await fGet(id, 'g')) || (await fGet(id, 't')) : await fGet(id, 't');
    } catch (_) {
      b = null;
    }
    if (!b) {
      im.style.display = 'none';
      continue;
    }
    const u = URL.createObjectURL(b);
    CLFU.push(u);
    im.src = u;
  }
}
/* ---- presupuesto de las reparaciones ---- */
function clRepPres(rid) {
  const r = S.clr.find(x => x.id == rid),
    I = clInf(r),
    D = I.defs;
  if (!D.length) return toast('No hay defectos ni recomendaciones que presupuestar', 1);
  const prev = r.presRep && S.pres.find(x => x.id == r.presRep);
  if (prev && prev.estado !== 'Pendiente')
    return toast(`El presupuesto P${prev.num} ya está ${String(prev.estado).toLowerCase()}: no se cambia`, 1);
  const o = document.createElement('div');
  o.className = 'ov';
  const old = id => prev && (prev.lin || []).find(l => l.rep == r.id && l.def == id);
  o.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">📝 Presupuestar las reparaciones</b><button type="button" class="btn" data-a="x">Cancelar</button></div>
<p class="m">Una partida por cada defecto, con lo que pusiste en «Qué hay que hacer». Pon el precio sin IVA (material y mano de obra) o déjalo en 0 y lo cambias luego en el presupuesto.${prev ? ` Se actualiza el presupuesto P${prev.num}.` : ''}</p>
${D.map(d => {
  const l = old(d.id);
  return `<div class="card" style="margin:8px 0;border-left:4px solid ${CL_GR[d.gr][1]}"><label style="display:flex;gap:8px;align-items:center;margin:0"><input type="checkbox" data-d="${d.id}" ${!prev || l ? 'checked' : ''} style="width:20px;height:20px"><b>${d.n}. ${esc(CL_GR[d.gr][0])}</b></label><label>Concepto</label><input data-c="${d.id}" value="${esc(l ? l.con : d.fix || 'Reparar: ' + d.tit)}"><label>Precio sin IVA (€)</label><input data-p="${d.id}" type="number" inputmode="decimal" step="0.01" min="0" value="${l ? l.pv : ''}" placeholder="0"></div>`;
}).join('')}
<button type="button" class="btn ok" data-a="ok" style="width:100%;min-height:48px;margin-top:6px">${prev ? 'Actualizar el presupuesto' : 'Crear el presupuesto'}</button></div>`;
  document.body.appendChild(o);
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'x') return o.remove();
    const sel = D.filter(d => o.querySelector(`[data-d="${d.id}"]`).checked);
    if (!sel.length) return toast('Marca al menos un defecto', 1);
    const L = sel.map(d => ({
      con: o.querySelector(`[data-c="${d.id}"]`).value.trim() || d.tit,
      cant: 1,
      pv: Math.max(0, r2(clNum(o.querySelector(`[data-p="${d.id}"]`).value) || 0)),
      tr: d.gr === 'r' ? 'Mejoras recomendadas' : 'Reparación de defectos',
      rep: r.id,
      def: d.id
    }));
    o.remove();
    clRepHacer(r, L, prev);
  };
}
function clRepHacer(r, L, p) {
  const cf = k => ((r.pasos.find(x => x.cf === k) || {}).val || '').trim(),
    ob = r.link && r.link.k === 'obra' ? obra(r.link.id) : null;
  if (!p) {
    p = {
      id: uid(),
      num: nextNum(),
      estado: 'Pendiente',
      fecha: hoy(),
      horas: 0,
      ph: S.emp.tarifa,
      otros: 0,
      lin: [],
      hl: [],
      gl: [],
      trs: [],
      cliente: cf('cliente') || (ob && ob.nombre) || r.cli || 'Cliente',
      desc: 'Reparación de los defectos del informe ' + (r.inum || r.nombre),
      tel: cf('tel') || (ob && ob.tel) || '',
      mail: cf('mail') || (ob && ob.mail) || '',
      dir: cf('dir') || r.dir || (ob && ob.dir) || '',
      nif: cf('nif') || (ob && ob.nif) || '',
      iva: S.emp.iva,
      dto: 0,
      val: cond().val
    };
    S.pres.push(p);
  }
  p.lin = (p.lin || []).filter(l => l.rep != r.id);
  p.lin.push(...L);
  p.trs = [...new Set([...(p.trs || []), ...L.map(l => l.tr)])];
  syncP(p);
  r.presRep = p.id;
  save();
  tab = 'pres';
  PRA.add(p.id);
  render();
  window.scrollTo(0, 0);
  toast('Presupuesto P' + p.num + ' de las reparaciones listo');
  setTimeout(() => pdfPres(p.id), 0);
}
/* nombre del presupuesto de reparaciones para el informe */
const clRepTxt = r => {
  const p = r.presRep && S.pres.find(x => x.id == r.presRep);
  return p
    ? 'P' + p.num + (p.estado && p.estado !== 'Pendiente' ? ' · ' + String(p.estado).toLowerCase() : '')
    : '';
};
