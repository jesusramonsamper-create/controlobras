/* ---------- informe para el cliente (sale de una checklist) ----------
   Cada paso sale en el informe (👤) o es solo para ti (🔒): p.yo = 1 solo para ti, p.yo = 0 para el cliente.
   Lo que está mal lleva la gravedad que eliges tú (p.gr: g grave, l leve, r recomendación) y qué hay que hacer (p.fix).
   En la checklist: r.concl (conclusión escrita a mano), r.prox (años hasta la próxima revisión), r.firma (cliente), r.inum. */
const CL_GR = {
  g: ['Grave', '#d64545', [0.839, 0.271, 0.271]],
  l: ['Leve', '#e08a1e', [0.878, 0.541, 0.118]],
  r: ['Recomendación', '#2f7dd1', [0.184, 0.49, 0.82]]
};
/* ¿esta checklist tiene informe? (las de antes miran su modelo) */
const clConInf = r => !!(r.pdf || (S.clm.find(m => m.id == r.mid) || {}).pdf);
/* por defecto: las tareas, cantidades, notas y datos del cliente son solo para ti */
const clCli = p =>
  p.t !== 'sec' &&
  p.t !== 'info' &&
  (p.yo != null
    ? !p.yo
    : !(
        p.t === 'tarea' ||
        p.t === 'cant' ||
        p.t === 'nota' ||
        (p.cf && p.cf !== 'desc') ||
        (p.t === 'dato' && /^defectos/i.test(p.txt || ''))
      ));
function clCliTog(rid, pid) {
  const [, p] = clFind(rid, pid);
  p.yo = clCli(p) ? 1 : 0;
  save();
  render();
}
function clGr(rid, pid, g) {
  const [, p] = clFind(rid, pid);
  p.gr = p.gr === g ? '' : g;
  save();
  render();
}
function clFix(rid, pid, v) {
  const [, p] = clFind(rid, pid);
  p.fix = String(v).trim();
  save();
}
/* botón 👤/🔒 al lado del texto del paso */
const clCliBt = (r, p) => {
  const c = clCli(p);
  return ` <button type="button" class="lnk" style="text-decoration:none;font-size:13px;padding:0 2px" aria-label="${c ? 'Sale en el informe del cliente' : 'Solo para ti, no sale en el informe'}: ${esc(p.txt)}" onclick="clCliTog(${r.id},${p.id})">${c ? '👤' : '🔒'}</button>`;
};
/* gravedad y qué hay que hacer, debajo de lo que está mal */
const clDefBox = (r, p) => {
  if (!clCli(p))
    return '<div class="m" style="font-size:12px;margin-top:6px">🔒 Solo para ti: no sale en el informe.</div>';
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px"><span class="m" style="font-size:13px">Gravedad:</span>${Object.entries(
    CL_GR
  )
    .map(
      ([k, [n, col]]) =>
        `<button type="button" class="btn" aria-pressed="${p.gr === k}" aria-label="Gravedad ${n}: ${esc(p.txt)}" style="min-height:36px;padding:4px 10px;${p.gr === k ? `background:${col};border-color:${col};color:#fff;font-weight:700` : `border-color:${col};color:${col}`}" onclick="clGr(${r.id},${p.id},'${k}')">${n}</button>`
    )
    .join(
      ''
    )}${p.gr ? '' : '<span class="m" style="font-size:12px">← elige una</span>'}</div><input type="text" value="${esc(p.fix || '')}" onchange="clFix(${r.id},${p.id},this.value)" aria-label="Qué hay que hacer: ${esc(p.txt)}" placeholder="Qué hay que hacer (sale en el informe)" style="width:100%;margin-top:6px;box-sizing:border-box;${clIn}">`;
};
/* ---- contenido del informe ---- */
const clExig = p =>
  p.mn != null && p.mx != null
    ? `${nEs(p.mn)} – ${nEs(p.mx)} ${p.u || ''}`.trim()
    : p.mn != null
      ? `mín. ${nEs(p.mn)} ${p.u || ''}`.trim()
      : p.mx != null
        ? `máx. ${nEs(p.mx)} ${p.u || ''}`.trim()
        : p.ref || '';
const MES_L = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
];
const clProxTxt = r => {
  const a = +r.prox;
  if (!a) return '';
  const [y, m] = String(r.f || hoy()).split('-');
  const t = MES_L[+m - 1] + ' de ' + (+y + a);
  return t[0].toUpperCase() + t.slice(1);
};
const nPal = (n, a, b) => (n === 1 ? 'un ' + a : n + ' ' + b);
function clInf(r) {
  const lb = r.lb || ['Bien', 'Mal'],
    has = p => String(p.val || '').trim() !== '',
    vis = r.pasos.filter(clCli),
    ord = { g: 0, l: 1, r: 2 };
  /* defectos: lo que está mal y sale al cliente, de más grave a menos */
  const defs = clMal(r)
    .filter(clCli)
    .map((p, i) => ({ p, i, gr: CL_GR[p.gr] ? p.gr : 'l', sin: !CL_GR[p.gr] }))
    .sort((a, b) => ord[a.gr] - ord[b.gr] || a.i - b.i)
    .map((d, k) => ({
      n: k + 1,
      gr: d.gr,
      sin: d.sin,
      id: d.p.id,
      tit: d.p.t !== 'medida' && has(d.p) ? d.p.val : d.p.txt,
      pto: d.p.t !== 'medida' && has(d.p) ? d.p.txt : '',
      desc:
        d.p.t === 'medida'
          ? `Medido: ${d.p.val} ${d.p.u || ''}. Valor exigido: ${clExig(d.p) || '—'}.`.replace(/ +\./g, '.')
          : '',
      fix: d.p.fix || '',
      fotos: clFotIds(r, d.p.id)
    }));
  const nDef = id => {
    const d = defs.find(x => x.id === id);
    return d ? (d.gr === 'r' ? 'Recomendación ' : 'Defecto ') + d.n : '';
  };
  const datos = [],
    med = [],
    comp = [],
    notas = [];
  let sec = null;
  r.pasos.forEach(p => {
    if (p.t === 'sec') {
      sec = p.txt;
      return;
    }
    if (!clCli(p)) return;
    const st = clSt(p);
    if ((p.t === 'dato' || p.t === 'sel') && has(p)) datos.push([p.txt, p.val]);
    else if (p.t === 'cant' && clNum(p.val) > 0) datos.push([p.txt, nEs(clNum(p.val)) + ' ' + (p.u || 'ud')]);
    else if (p.t === 'medida' && has(p) && st !== 'na' && !clExig(p))
      datos.push([p.txt, `${p.val} ${p.u || ''}`.trim()]);
    else if (p.t === 'medida' && has(p) && st !== 'na') {
      const v = clMv(p);
      med.push({
        txt: p.txt,
        val: `${p.val} ${p.u || ''}`.trim(),
        exig: clExig(p),
        res: v === 'mal' ? 'mal' : v === 'ok' ? 'ok' : '',
        n: nDef(p.id)
      });
    } else if ((p.t === 'check' || p.t === 'tarea') && st) {
      if (sec !== null && !comp.some(x => x.hd === sec)) comp.push({ hd: sec });
      comp.push({
        txt: p.txt,
        res: st,
        lab: st === 'ok' ? (p.t === 'tarea' ? 'Hecho' : lb[0]) : st === 'na' ? 'No aplica' : '',
        n: nDef(p.id)
      });
    } else if (p.t === 'nota' && has(p)) notas.push([p.txt, p.val]);
  });
  /* quita los títulos de sección que se quedaron sin nada debajo */
  const comp2 = comp.filter((x, i) => !x.hd || (comp[i + 1] && !comp[i + 1].hd));
  const c = { g: 0, l: 0, r: 0 };
  defs.forEach(d => c[d.gr]++);
  const nd = c.g + c.l,
    medMal = med.some(m => m.res === 'mal');
  const res = nd
    ? {
        k: c.g ? 'g' : 'l',
        t: 'Defectos a corregir: ' + nd,
        s: c.g
          ? 'Hay ' +
            (c.g === 1 ? 'un defecto grave que conviene' : c.g + ' defectos graves que conviene') +
            ' reparar cuanto antes.'
          : 'No hay defectos graves, pero conviene corregir lo indicado.'
      }
    : c.r
      ? {
          k: 'r',
          t: 'Correcto, con recomendaciones',
          s: 'No hay defectos. Se indican algunas mejoras recomendables.'
        }
      : { k: 'ok', t: 'Todo correcto', s: 'No se han encontrado defectos en lo revisado.' };
  const A = [];
  if (med.length)
    A.push(
      medMal
        ? 'Algunas mediciones están fuera de los valores exigidos.'
        : 'Las mediciones realizadas están dentro de los valores exigidos.'
    );
  if (!nd)
    A.push(
      c.r
        ? 'No se han encontrado defectos.'
        : 'No se han encontrado defectos: todo lo revisado está correcto.'
    );
  else {
    const q = [
      c.g ? nPal(c.g, 'defecto grave', 'defectos graves') : '',
      c.l ? nPal(c.l, 'defecto leve', 'defectos leves') : ''
    ]
      .filter(Boolean)
      .join(' y ');
    A.push(
      'Se ha encontrado ' +
        q +
        '.' +
        (c.g
          ? (c.g === 1 ? ' El defecto grave debe repararse' : ' Los defectos graves deben repararse') +
            ' cuanto antes.'
          : '')
    );
  }
  if (c.r)
    A.push(
      c.r === 1
        ? 'Además se hace una recomendación de mejora.'
        : `Además se hacen ${c.r} recomendaciones de mejora.`
    );
  return {
    sub: r.nombre,
    res,
    cnt: c,
    sinGr: defs.filter(d => d.sin).length,
    datos,
    med,
    comp: comp2,
    defs,
    notas,
    auto: A.join(' '),
    concl: String(r.concl || '').trim() || A.join(' '),
    prox: clProxTxt(r),
    firma: r.firma || null,
    firmaT: S.emp.firmaT || null,
    lb,
    vacio: !vis.length,
    /* fotos de los puntos que salen al cliente y no son defectos */
    fotos: vis
      .filter(p => !defs.some(d => d.id === p.id))
      .flatMap(p => clFotIds(r, p.id).map(id => ({ id, txt: p.txt }))),
    rep: clRepTxt(r)
  };
}
/* tarjeta «Informe para el cliente» en la pantalla de la checklist */
function clInfCard(r) {
  const I = clInf(r),
    col = I.res.k === 'ok' ? '#10b981' : CL_GR[I.res.k][1];
  return `<div class="card"><b>📄 Informe para el cliente</b><div style="margin-top:8px;padding:8px 10px;border-radius:8px;border-left:4px solid ${col};background:var(--bg)"><b style="color:${col}">${esc(I.res.t)}</b>${
    I.defs.length
      ? `<br><span class="m" style="font-size:13px">${['g', 'l', 'r']
          .filter(k => I.cnt[k])
          .map(k => I.cnt[k] + ' ' + CL_GR[k][0].toLowerCase())
          .join(' · ')}</span>`
      : ''
  }</div>${I.sinGr ? `<p style="margin:8px 0 0;color:#f59e0b;font-size:13px">⚠️ ${I.sinGr === 1 ? 'Hay 1 defecto sin gravedad: saldrá como leve' : 'Hay ' + I.sinGr + ' defectos sin gravedad: saldrán como leves'}.</p>` : ''}
<p class="m" style="font-size:12px;margin:8px 0 0">👤 sale en el informe · 🔒 solo para ti. Toca el icono de cada punto para cambiarlo.</p>
<label>Conclusión <span class="m">(si la dejas vacía se escribe sola)</span></label><textarea rows="3" aria-label="Conclusión del informe" placeholder="${esc(I.auto)}" onchange="clConcl(${r.id},this.value)" style="width:100%;box-sizing:border-box;${clIn}">${esc(r.concl || '')}</textarea>
<label>Próxima revisión recomendada</label><select aria-label="Próxima revisión recomendada" onchange="clProx(${r.id},this.value)" style="width:100%;box-sizing:border-box;${clIn}">${[
    ['', 'No poner'],
    ['1', 'Dentro de 1 año'],
    ['2', 'Dentro de 2 años'],
    ['3', 'Dentro de 3 años'],
    ['5', 'Dentro de 5 años']
  ]
    .map(
      ([v, n]) =>
        `<option value="${v}"${String(r.prox || '') === v ? ' selected' : ''}>${n}${v ? ' (' + clProxTxt({ f: r.f, prox: v }) + ')' : ''}</option>`
    )
    .join('')}</select>
<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn" onclick="clFirmar(${r.id})">✍️ ${r.firma ? 'Cambiar firma del cliente' : 'Firma del cliente'}</button><button class="btn" onclick="clFirmaT(${r.id})">✍️ ${S.emp.firmaT ? 'Cambiar tu firma' : 'Tu firma'}</button></div>${r.firma ? `<p class="m" style="font-size:12px;margin:6px 0 0">Firmado por ${esc(r.firma.n)} el ${esc(fD(r.firma.f))}.</p>` : ''}
${I.defs.length ? `<button class="btn" style="width:100%;margin-top:10px;min-height:44px" onclick="clRepPres(${r.id})">📝 ${I.rep ? 'Actualizar el presupuesto ' + esc(I.rep) + ' de las reparaciones' : 'Presupuestar las reparaciones (' + I.defs.length + ')'}</button>` : ''}
<button class="btn ok" style="width:100%;margin-top:10px;min-height:48px" onclick="clPdf(${r.id})">📄 Ver y enviar el informe</button></div>`;
}
function clConcl(rid, v) {
  const r = S.clr.find(x => x.id == rid);
  r.concl = String(v).trim();
  save();
}
function clProx(rid, v) {
  const r = S.clr.find(x => x.id == rid);
  r.prox = v ? +v : 0;
  save();
}
/* recuadro para firmar con el dedo (sirve para el cliente y para ti) */
function firmaPad(o) {
  let st = [],
    cur = null;
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = `<div class="box" style="max-width:520px"><div class="row"><b style="font-size:17px">✍️ ${esc(o.tit)}</b><button type="button" class="btn" data-a="x">Cancelar</button></div><p class="m">${esc(o.txt)}</p>
 <label>Nombre de quien firma</label><input id="fn" autocomplete="off" value="${esc(o.n || '')}">
 <canvas id="fc" width="600" height="240" style="width:100%;aspect-ratio:5/2;background:#fff;border:1px solid var(--b);border-radius:10px;touch-action:none;margin-top:12px;display:block"></canvas>
 <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-a="cl">🧽 Borrar</button>${o.prev ? '<button type="button" class="btn" data-a="rm">Quitar firma guardada</button>' : ''}<button type="button" class="btn ok" data-a="ok">Guardar firma</button></div></div>`;
  document.body.appendChild(ov);
  const cv = ov.querySelector('#fc'),
    cx = cv.getContext('2d');
  const draw = () => {
    cx.clearRect(0, 0, 600, 240);
    cx.strokeStyle = '#cbd5e1';
    cx.lineWidth = 1;
    cx.beginPath();
    cx.moveTo(30, 200);
    cx.lineTo(570, 200);
    cx.stroke();
    cx.strokeStyle = '#111';
    cx.lineWidth = 3;
    cx.lineCap = 'round';
    cx.lineJoin = 'round';
    [...st, ...(cur ? [cur] : [])].forEach(a => {
      cx.beginPath();
      cx.moveTo(a[0][0], a[0][1]);
      if (a.length === 1) cx.lineTo(a[0][0] + 0.1, a[0][1]);
      a.slice(1).forEach(q => cx.lineTo(q[0], q[1]));
      cx.stroke();
    });
  };
  const pt = e => {
    const b = cv.getBoundingClientRect();
    return [
      Math.round(((e.clientX - b.left) * 600) / b.width),
      Math.round(((e.clientY - b.top) * 240) / b.height)
    ];
  };
  cv.onpointerdown = e => {
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    cur = [pt(e)];
    draw();
  };
  cv.onpointermove = e => {
    if (!cur) return;
    const q = pt(e),
      l = cur[cur.length - 1];
    if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) >= 2) {
      cur.push(q);
      draw();
    }
  };
  cv.onpointerup = cv.onpointercancel = () => {
    if (cur) {
      st.push(cur);
      cur = null;
      draw();
    }
  };
  draw();
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') return ov.remove();
    if (a === 'cl') {
      st = [];
      cur = null;
      return draw();
    }
    if (a === 'rm') {
      o.ok(null);
      ov.remove();
      return;
    }
    if (!st.length) return toast('Falta la firma', 1);
    o.ok({ n: ov.querySelector('#fn').value.trim() || o.n || '', f: lhoy(), s: st, w: 600, h: 240 });
    ov.remove();
  };
}
function clFirmar(rid) {
  const r = S.clr.find(x => x.id == rid);
  firmaPad({
    tit: 'Firma del cliente',
    txt: 'El cliente firma con el dedo dentro del recuadro. La firma sale en el informe.',
    n: (r.firma && r.firma.n) || r.cli || '',
    prev: r.firma,
    ok: F => {
      r.firma = F;
      save();
      render();
      toast(F ? 'Firma guardada' : 'Firma quitada');
    }
  });
}
function clFirmaT() {
  firmaPad({
    tit: 'Tu firma',
    txt: 'Se guarda una vez y sale en todos tus informes.',
    n: (S.emp.firmaT && S.emp.firmaT.n) || S.emp.nombre || '',
    prev: S.emp.firmaT,
    ok: F => {
      S.emp.firmaT = F;
      save();
      render();
      toast(F ? 'Tu firma queda guardada' : 'Firma quitada');
    }
  });
}
const firmaSvg = F =>
  F && F.s && F.s.length
    ? `<svg viewBox="0 0 ${F.w} ${F.h}" style="height:70px;max-width:100%">${F.s.map(a => (a.length > 1 ? `<polyline points="${a.map(q => q.join(',')).join(' ')}" fill="none" stroke="#1f3a5f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : `<circle cx="${a[0][0]}" cy="${a[0][1]}" r="1.8" fill="#1f3a5f"/>`)).join('')}</svg>`
    : '';
/* abre el informe (vista, PDF, WhatsApp, email) */
function clPdf(rid) {
  const r = S.clr.find(x => x.id == rid);
  if (!r.inum) {
    S.infN = (S.infN || 0) + 1;
    r.inum = 'INF-' + String(r.f || hoy()).slice(0, 4) + '-' + String(S.infN).padStart(4, '0');
    save();
  }
  const ob = r.link && r.link.k === 'obra' ? obra(r.link.id) : null,
    tel = (r.pasos.find(p => p.cf === 'tel' && p.val) || {}).val || (ob && ob.tel) || '',
    mail = (r.pasos.find(p => p.cf === 'mail' && p.val) || {}).val || (ob && ob.mail) || '';
  const t = {
    inf: clInf(r),
    pro: 1,
    ck: 1,
    tit: 'INFORME',
    num: r.inum,
    f: r.f,
    c: {
      nombre: (r.pasos.find(p => p.cf === 'cliente' && p.val) || {}).val || r.cli || '',
      dir: r.dir || '',
      tel
    },
    meta: [
      ['Número', r.inum],
      ['Fecha', r.f]
    ],
    ls: [],
    b: 0,
    iva: 0,
    irpf: 0,
    t: 0
  };
  showDoc(docHtml(t), t, {
    tel,
    mail,
    sub: 'Informe · ' + r.nombre + ' · ' + S.emp.nombre,
    msg: 'Hola, te envío el informe: ' + r.nombre + '. Un saludo, ' + S.emp.nombre
  });
  clFotCargar(document.getElementById('ov-doc'), 1);
}
/* ---- vista en pantalla (y para imprimir) ---- */
function infHtml(t) {
  const I = t.inf,
    c = t.c,
    rc = I.res.k === 'ok' ? '#1d8a4e' : CL_GR[I.res.k][1],
    bg = I.res.k === 'ok' ? '#e8f6ee' : I.res.k === 'r' ? '#eaf2fc' : I.res.k === 'l' ? '#fdf3e6' : '#fdecec',
    ok = '#1d8a4e',
    ko = '#c62828',
    h2 = s =>
      `<div style="font-size:12px;font-weight:700;color:#1f3a5f;margin:18px 0 6px;padding-bottom:3px;border-bottom:1px solid #d5dbe3;text-transform:uppercase;letter-spacing:.5px;break-after:avoid">${s}</div>`,
    chip = k =>
      `<span style="display:inline-block;font-size:10.5px;border-radius:9px;padding:1px 8px;color:#fff;background:${CL_GR[k][1]}">${CL_GR[k][0]}</span>`,
    rs = (x, def) =>
      x === 'mal'
        ? /^Recom/.test(def || '')
          ? `<b style="color:${CL_GR.r[1]}">${def}</b>`
          : `<b style="color:${ko}">✖ ${def || 'Mal'}</b>`
        : x === 'ok'
          ? `<b style="color:${ok}">✔ ${esc(def || 'Correcto')}</b>`
          : x === 'na'
            ? '<span style="color:#8a96a3">No aplica</span>'
            : '';
  let h = `<div class="dc-meta"><div class="dc-box"><div class="dc-lb">Cliente</div><b>${esc(c.nombre || '—')}</b>${c.tel ? '<br>Tel: ' + esc(c.tel) : ''}</div><div class="dc-box"><div class="dc-lb">Lugar de la instalación</div><b>${esc(c.dir || '—')}</b><br><span style="color:#6b7a8c">${esc(I.sub)}</span></div></div>`;
  h += `<div style="display:flex;gap:12px;align-items:center;border-radius:8px;padding:12px 14px;margin:4px 0 8px;background:${bg};border:1.5px solid ${rc};break-inside:avoid"><div style="font-size:28px;line-height:1">${I.res.k === 'ok' ? '✅' : I.res.k === 'r' ? 'ℹ️' : '⚠️'}</div><div><b style="font-size:17px;color:${rc}">${esc(I.res.t)}</b><div>${esc(I.res.s)}</div>${
    I.defs.length
      ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:5px">${['g', 'l', 'r']
          .filter(k => I.cnt[k])
          .map(
            k =>
              `<span style="font-size:10.5px;border-radius:9px;padding:1px 8px;color:#fff;background:${CL_GR[k][1]}">${I.cnt[k]} ${CL_GR[k][0].toLowerCase()}</span>`
          )
          .join('')}</div>`
      : ''
  }</div></div>`;
  if (I.datos.length)
    h +=
      h2('Datos') +
      `<table class="dc-t"><thead><tr><th style="width:50%">Dato</th><th>Valor</th></tr></thead><tbody>${I.datos.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>`;
  I.notas.forEach(([a, b]) => {
    h += h2(esc(a)) + `<div style="line-height:1.5">${esc(b).replace(/\n/g, '<br>')}</div>`;
  });
  if (I.med.length)
    h +=
      h2('Mediciones') +
      `<table class="dc-t"><thead><tr><th>Medición</th><th class="r">Medido</th><th class="r">Exigido</th><th class="r">Resultado</th></tr></thead><tbody>${I.med.map(m => `<tr><td>${esc(m.txt)}</td><td class="r">${esc(m.val)}</td><td class="r" style="white-space:normal">${esc(m.exig)}</td><td class="r">${rs(m.res, m.res === 'mal' ? m.n : '')}</td></tr>`).join('')}</tbody></table>`;
  if (I.comp.length)
    h +=
      h2('Comprobaciones') +
      `<table class="dc-t"><thead><tr><th>Punto revisado</th><th class="r">Resultado</th></tr></thead><tbody>${I.comp.map(x => (x.hd !== undefined ? `<tr><td colspan="2" style="background:#eaf0f8;box-shadow:inset 3px 0 0 #1f3a5f;font-weight:700;color:#1f3a5f">${esc(x.hd)}</td></tr>` : `<tr><td>${esc(x.txt)}</td><td class="r">${rs(x.res, x.res === 'mal' ? x.n : x.lab)}</td></tr>`)).join('')}</tbody></table>`;
  if (I.defs.length)
    h +=
      h2('Defectos y recomendaciones') +
      I.defs
        .map(
          d =>
            `<div style="border:1px solid #d5dbe3;border-left:5px solid ${CL_GR[d.gr][1]};border-radius:6px;padding:9px 11px;margin:8px 0;break-inside:avoid">${chip(d.gr)}<div style="font-weight:700;font-size:13.5px;margin-top:4px">${d.n}. ${esc(d.tit)}</div>${d.pto ? `<div style="color:#6b7a8c;font-size:11.5px">Punto revisado: ${esc(d.pto)}</div>` : ''}${d.desc ? `<div style="margin-top:3px">${esc(d.desc)}</div>` : ''}${d.fix ? `<div style="margin-top:3px"><b style="color:#1f3a5f">Qué hay que hacer:</b> ${esc(d.fix)}</div>` : ''}${d.fotos.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${d.fotos.map(id => `<img data-fid="${id}" alt="Foto del defecto ${d.n}" style="width:200px;max-width:100%;height:140px;object-fit:cover;border-radius:4px;border:1px solid #c9d1db">`).join('')}</div>` : ''}</div>`
        )
        .join('');
  if (I.fotos.length)
    h +=
      h2('Fotos') +
      `<div style="display:flex;gap:10px;flex-wrap:wrap">${I.fotos.map(x => `<figure style="margin:0;width:calc(50% - 5px);min-width:200px;break-inside:avoid"><img data-fid="${x.id}" alt="${esc(x.txt)}" style="width:100%;height:180px;object-fit:cover;border-radius:4px;border:1px solid #c9d1db"><figcaption style="font-size:11px;color:#6b7a8c">${esc(x.txt)}</figcaption></figure>`).join('')}</div>`;
  h +=
    h2('Conclusión') +
    `<div style="background:#f7f9fb;border:1px solid #d5dbe3;border-radius:6px;padding:10px 12px;line-height:1.5">${esc(I.concl).replace(/\n/g, '<br>')}</div>`;
  if (I.prox || I.rep)
    h += `<div class="dc-meta" style="margin-top:10px">${I.prox ? `<div class="dc-box"><div class="dc-lb">Próxima revisión recomendada</div><b>${esc(I.prox)}</b></div>` : ''}${I.rep ? `<div class="dc-box"><div class="dc-lb">Presupuesto de las reparaciones</div><b>${esc(I.rep)}</b></div>` : ''}</div>`;
  const fb = (lb, F, n) =>
    `<div style="flex:1;min-width:200px;border:1px solid #c9d1db;border-radius:6px;min-height:100px;padding:7px 10px;color:#6b7a8c;font-size:11px"><b>${lb}</b>${n ? ': ' + esc(n) : ''}${F ? `<br>${firmaSvg(F)}${F.f ? `<div>${esc(fD(F.f))}</div>` : ''}` : ''}</div>`;
  h += `<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:16px;break-inside:avoid">${fb('El técnico', I.firmaT, (I.firmaT && I.firmaT.n) || S.emp.nombre)}${fb('Recibí, el cliente', I.firma, (I.firma && I.firma.n) || c.nombre)}</div>`;
  h += `<p style="font-size:10.5px;color:#6b7a8c;margin-top:12px">${esc(INF_PIE)}</p>`;
  return h;
}
const INF_PIE =
  'Este informe recoge el estado de lo revisado en la fecha indicada, según las comprobaciones y mediciones que aparecen en él. No sustituye a la inspección periódica oficial cuando sea obligatoria.';
/* ---- PDF A4 del informe (mismo estilo que el presupuesto) ---- */
async function infPdf(t) {
  const I = t.inf,
    e = S.emp,
    W = 595.28,
    H = 841.89,
    M = 42,
    CW = W - 2 * M,
    BOT = H - M - 34,
    cx = document.createElement('canvas').getContext('2d');
  const NV = [0.122, 0.227, 0.373],
    INK = [0.1, 0.1, 0.1],
    GR = [0.42, 0.48, 0.55],
    ZB = [0.969, 0.976, 0.984],
    LN = [0.835, 0.859, 0.89],
    WH = [1, 1, 1],
    TB = [0.925, 0.945, 0.975],
    OK = [0.114, 0.541, 0.306],
    KO = [0.776, 0.157, 0.157],
    NA = [0.54, 0.59, 0.64];
  const mw = (q, z, b) => {
    cx.font = (b ? 'bold ' : '') + z + 'px Arial,Helvetica,sans-serif';
    return cx.measureText(String(q)).width;
  };
  const wrap = (q, w, z, b) => {
    const out = [];
    String(q ?? '')
      .split(/\r?\n/)
      .forEach(par => {
        let cur = '';
        par
          .split(/\s+/)
          .filter(Boolean)
          .forEach(wd => {
            while (mw(wd, z, b) > w && wd.length > 1) {
              let k = wd.length;
              while (k > 1 && mw(wd.slice(0, k), z, b) > w) k--;
              if (cur) out.push(cur);
              cur = '';
              out.push(wd.slice(0, k));
              wd = wd.slice(k);
            }
            const tr = cur ? cur + ' ' + wd : wd;
            if (mw(tr, z, b) <= w) cur = tr;
            else {
              out.push(cur);
              cur = wd;
            }
          });
        out.push(cur);
      });
    return out.length ? out : [''];
  };
  const P = [];
  let c, y;
  const X = n => n.toFixed(2),
    fl = a => a.join(' ') + ' rg',
    sk = a => a.join(' ') + ' RG',
    mix = (a, k) => a.map(v => 1 - (1 - v) * k);
  const rect = (x, yy, w, h, col) => c.push(`${fl(col)} ${X(x)} ${X(H - yy - h)} ${X(w)} ${X(h)} re f`);
  const box = (x, yy, w, h, col, lc, lw) =>
    c.push(`${fl(col)} ${sk(lc)} ${lw || 0.7} w ${X(x)} ${X(H - yy - h)} ${X(w)} ${X(h)} re B`);
  const hl = (x1, x2, yy, w, col) =>
    c.push(`${sk(col)} ${w} w ${X(x1)} ${X(H - yy)} m ${X(x2)} ${X(H - yy)} l S`);
  const tx = (q, x, yy, z, b, col, al) => {
    q = String(q ?? '');
    if (al === 'r') x -= mw(q, z, b);
    c.push(`BT /${b ? 'F2' : 'F1'} ${z} Tf ${fl(col)} ${X(x)} ${X(H - yy)} Td (${pdfEnc(q)}) Tj ET`);
  };
  const np = () => {
    c = [];
    P.push(c);
    y = M;
    rect(0, 0, W, 8, NV);
  };
  const cont = () => {
    np();
    tx('INFORME ' + t.num + ' · ' + (t.c.nombre || ''), M, y + 10, 9, 1, GR);
    y += 26;
  };
  const room = h => {
    if (y + h > BOT) {
      cont();
      return 1;
    }
    return 0;
  };
  /* firma dibujada dentro de un recuadro */
  const firma = (F, x0, y0, w, h) => {
    if (!F || !F.s || !F.s.length) return;
    let x1 = 1e9,
      y1 = 1e9,
      x2 = -1e9,
      y2 = -1e9;
    F.s.forEach(a =>
      a.forEach(q => {
        x1 = Math.min(x1, q[0]);
        x2 = Math.max(x2, q[0]);
        y1 = Math.min(y1, q[1]);
        y2 = Math.max(y2, q[1]);
      })
    );
    const bw = Math.max(x2 - x1, 1),
      bh = Math.max(y2 - y1, 1),
      sc = Math.min(w / bw, h / bh, 0.5),
      ox = x0 + (w - bw * sc) / 2 - x1 * sc,
      oy = y0 + (h - bh * sc) / 2 - y1 * sc,
      pt = q => X(ox + q[0] * sc) + ' ' + X(H - (oy + q[1] * sc));
    c.push(sk(NV) + ' 1.3 w 1 J 1 j');
    F.s.forEach(a => {
      const b = a.length > 1 ? a : [a[0], [a[0][0] + 0.1, a[0][1]]];
      c.push(
        pt(b[0]) +
          ' m ' +
          b
            .slice(1)
            .map(q => pt(q) + ' l')
            .join(' ') +
          ' S'
      );
    });
  };
  /* logo */
  let img = null;
  if (e.logo) {
    try {
      const im = await loadImg(e.logo),
        cv = document.createElement('canvas'),
        nw = im.naturalWidth,
        nh = im.naturalHeight;
      cv.width = nw;
      cv.height = nh;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, nw, nh);
      g.drawImage(im, 0, 0);
      const w = Math.min(150, (nw * Math.min(46, nh)) / nh);
      img = { b: atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]), pw: nw, ph: nh, w, h: (w * nh) / nw };
    } catch (_) {
      img = null;
    }
  }
  /* fotos: hasta 2 por defecto y 8 del resto (la buena del móvil, de Drive o la miniatura) */
  const FI = {};
  let nIm = img ? 1 : 0;
  for (const id of [...I.defs.flatMap(d => d.fotos.slice(0, 2)), ...I.fotos.slice(0, 8).map(x => x.id)]) {
    try {
      const F = await pdfFoto(id);
      if (!F) continue;
      FI[id] = { ...F, nm: 'Im' + ++nIm };
    } catch (_) {
      /* sin esa foto */
    }
  }
  const foto = (id, x, yy, mw2, mh) => {
    const f = FI[id];
    let w = mw2,
      h = (mw2 * f.ph) / f.pw;
    if (h > mh) {
      h = mh;
      w = (mh * f.pw) / f.ph;
    }
    c.push(`q ${X(w)} 0 0 ${X(h)} ${X(x)} ${X(H - yy - h)} cm /${f.nm} Do Q`);
    c.push(`${sk(LN)} 0.6 w ${X(x)} ${X(H - yy - h)} ${X(w)} ${X(h)} re S`);
    return [w, h];
  };
  const fotoH = (id, mw2, mh) => Math.min(mh, (mw2 * FI[id].ph) / FI[id].pw);
  /* cabecera */
  np();
  const y0 = y;
  let yy = y;
  if (img) {
    c.push(`q ${X(img.w)} 0 0 ${X(img.h)} ${X(M)} ${X(H - yy - img.h)} cm /Im1 Do Q`);
    yy += img.h + 8;
  }
  tx(e.nombre || '', M, yy + 12, 14, 1, NV);
  yy += 18;
  empLin(e)
    .flatMap(l => wrap(l, 290, 9, 0))
    .forEach(l => {
      tx(l, M, yy + 9, 9, 0, GR);
      yy += 12;
    });
  tx('INFORME', W - M, y0 + 24, 24, 1, NV, 'r');
  let yr = y0 + 40;
  wrap(I.sub, 220, 9.5, 0).forEach(q => {
    tx(q, W - M, yr, 9.5, 0, GR, 'r');
    yr += 12;
  });
  yr += 4;
  const vw = Math.max(...t.meta.map(([, v]) => mw(fDoc(v) || '—', 9.5, 1)));
  t.meta.forEach(([k, v]) => {
    tx(fDoc(v) || '—', W - M, yr, 9.5, 1, INK, 'r');
    tx(k, W - M - vw - 12, yr, 9, 0, GR, 'r');
    yr += 13;
  });
  y = Math.max(yy, yr) + 6;
  hl(M, W - M, y, 0.8, LN);
  hl(M, M + 60, y, 2.6, NV);
  y += 16;
  /* cliente y lugar */
  const bw = (CW - 12) / 2,
    L1 = [
      ...wrap(t.c.nombre || '—', bw - 20, 10.5, 1).map(q => [q, 1]),
      ...(t.c.tel ? [['Tel: ' + t.c.tel, 0]] : [])
    ],
    L2 = [
      ...wrap(t.c.dir || '—', bw - 20, 10, 1).map(q => [q, 1]),
      ...wrap(I.sub, bw - 20, 9, 0).map(q => [q, 0])
    ],
    bh = 26 + Math.max(L1.length, L2.length) * 13;
  [
    ['CLIENTE', L1, M],
    ['LUGAR DE LA INSTALACIÓN', L2, M + bw + 12]
  ].forEach(([lb, L, x]) => {
    box(x, y, bw, bh, ZB, ZB);
    rect(x, y, 3, bh, NV);
    tx(lb, x + 10, y + 14, 7.5, 1, GR);
    L.forEach(([q, b], i) => tx(q, x + 10, y + 28 + i * 13, b ? 10 : 9, b, b ? INK : GR));
  });
  y += bh + 12;
  /* resultado */
  const RC = I.res.k === 'ok' ? OK : CL_GR[I.res.k][2],
    sl = wrap(I.res.s, CW - 70, 9.5, 0),
    rh = 30 + sl.length * 12 + (I.defs.length ? 20 : 0);
  box(M, y, CW, rh, mix(RC, 0.1), RC, 1.2);
  rect(M, y, 5, rh, RC);
  /* icono: círculo con ✓ o ! */
  const ix = M + 30,
    iy = y + rh / 2,
    rr = 13,
    k = 0.5523 * rr;
  c.push(
    `${fl(RC)} ${X(ix + rr)} ${X(H - iy)} m ${X(ix + rr)} ${X(H - iy + k)} ${X(ix + k)} ${X(H - iy + rr)} ${X(ix)} ${X(H - iy + rr)} c ${X(ix - k)} ${X(H - iy + rr)} ${X(ix - rr)} ${X(H - iy + k)} ${X(ix - rr)} ${X(H - iy)} c ${X(ix - rr)} ${X(H - iy - k)} ${X(ix - k)} ${X(H - iy - rr)} ${X(ix)} ${X(H - iy - rr)} c ${X(ix + k)} ${X(H - iy - rr)} ${X(ix + rr)} ${X(H - iy - k)} ${X(ix + rr)} ${X(H - iy)} c f`
  );
  if (I.res.k === 'ok')
    c.push(
      `${sk(WH)} 2.4 w 1 J 1 j ${X(ix - 6)} ${X(H - iy)} m ${X(ix - 1.5)} ${X(H - iy - 5)} l ${X(ix + 6.5)} ${X(H - iy + 5)} l S`
    );
  else {
    const s = I.res.k === 'r' ? 'i' : '!';
    tx(s, ix - mw(s, 17, 1) / 2, iy + 6, 17, 1, WH);
  }
  const tx0 = M + 54;
  tx(I.res.t, tx0, y + 20, 14, 1, RC);
  sl.forEach((q, i) => tx(q, tx0, y + 34 + i * 12, 9.5, 0, INK));
  if (I.defs.length) {
    let cxp = tx0;
    ['g', 'l', 'r']
      .filter(q => I.cnt[q])
      .forEach(q => {
        const lab = I.cnt[q] + ' ' + CL_GR[q][0].toLowerCase(),
          w = mw(lab, 8, 1) + 14;
        rect(cxp, y + rh - 20, w, 13, CL_GR[q][2]);
        tx(lab, cxp + 7, y + rh - 10.5, 8, 1, WH);
        cxp += w + 6;
      });
  }
  y += rh + 4;
  /* títulos y tablas */
  const h2 = (s, need) => {
    room(28 + (need || 40));
    y += 16;
    tx(s.toUpperCase(), M, y, 10.5, 1, NV);
    hl(M, W - M, y + 4, 0.6, LN);
    y += 10;
  };
  const table = (cols, rows) => {
    /* cols: [{h, w, al}] — la primera se ajusta al ancho que queda */
    const fixed = cols.slice(1).reduce((a, q) => a + q.w, 0),
      w0 = CW - fixed;
    const head = () => {
      rect(M, y, CW, 18, NV);
      let x = M;
      cols.forEach((q, i) => {
        const w = i ? q.w : w0;
        tx(q.h, q.al === 'r' ? x + w - 6 : x + 6, y + 12.5, 8, 1, WH, q.al);
        x += w;
      });
      y += 18;
    };
    head();
    rows.forEach((r, ri) => {
      if (r.hd !== undefined) {
        if (y + 38 > BOT) {
          cont();
          head();
        }
        rect(M, y, CW, 18, TB);
        rect(M, y, 3, 18, NV);
        tx(wrap(r.hd, CW - 20, 9, 1)[0], M + 8, y + 12.5, 9, 1, NV);
        y += 18;
        return;
      }
      const cells = r.c.map((v, i) => wrap(v, (i ? cols[i].w : w0) - 12, 9, i ? 1 : 0)),
        n = Math.max(...cells.map(q => q.length)),
        h = n * 11.5 + 9;
      if (y + h > BOT) {
        cont();
        head();
      }
      if (ri % 2) rect(M, y, CW, h, ZB);
      let x = M;
      cells.forEach((L, i) => {
        const w = i ? cols[i].w : w0,
          col = (r.col && r.col[i]) || INK;
        L.forEach((q, k2) =>
          tx(
            q,
            cols[i].al === 'r' ? x + w - 6 : x + 6,
            y + 13 + k2 * 11.5,
            9,
            i && r.col && r.col[i] ? 1 : 0,
            col,
            cols[i].al
          )
        );
        x += w;
      });
      hl(M, W - M, y + h, 0.5, LN);
      y += h;
    });
  };
  const resTx = (x, def, lab) =>
    x === 'mal'
      ? [def || 'Mal', /^Recom/.test(def || '') ? CL_GR.r[2] : KO]
      : x === 'ok'
        ? [lab || 'Correcto', OK]
        : x === 'na'
          ? ['No aplica', NA]
          : ['', INK];
  if (I.datos.length) {
    h2('Datos', 40);
    table(
      [
        { h: 'DATO', w: 0 },
        { h: 'VALOR', w: CW * 0.5 }
      ],
      I.datos.map(([a, b]) => ({ c: [a, b] }))
    );
  }
  I.notas.forEach(([a, b]) => {
    const L = wrap(b, CW, 9.5, 0);
    h2(a, Math.min(L.length, 4) * 12.5 + 6);
    y += 4;
    L.forEach(q => {
      room(13);
      tx(q, M, y + 10, 9.5, 0, INK);
      y += 12.5;
    });
  });
  if (I.med.length) {
    h2('Mediciones', 40);
    table(
      [
        { h: 'MEDICIÓN', w: 0 },
        { h: 'MEDIDO', w: 72, al: 'r' },
        { h: 'EXIGIDO', w: 96, al: 'r' },
        { h: 'RESULTADO', w: 82, al: 'r' }
      ],
      I.med.map(m => {
        const [a, col] = resTx(m.res, m.n);
        return { c: [m.txt, m.val, m.exig, a], col: [null, null, null, col] };
      })
    );
  }
  if (I.comp.length) {
    h2('Comprobaciones', 40);
    table(
      [
        { h: 'PUNTO REVISADO', w: 0 },
        { h: 'RESULTADO', w: 96, al: 'r' }
      ],
      I.comp.map(x => {
        if (x.hd !== undefined) return { hd: x.hd };
        const [a, col] = resTx(x.res, x.n, x.lab);
        return { c: [x.txt, a], col: [null, col] };
      })
    );
  }
  if (I.defs.length) {
    h2('Defectos y recomendaciones', 70);
    I.defs.forEach(d => {
      const fs = d.fotos.filter(id => FI[id]).slice(0, 2),
        PW = 150,
        w = CW - 26 - (fs.length ? PW + 12 : 0),
        fh = fs.reduce((a, id) => a + fotoH(id, PW, 112) + 6, 0),
        tl = wrap(d.n + '. ' + d.tit, w, 10.5, 1),
        pl = d.pto ? wrap('Punto revisado: ' + d.pto, w, 8.5, 0) : [],
        dl = d.desc ? wrap(d.desc, w, 9.2, 0) : [],
        fq = 'Qué hay que hacer: ',
        fw = mw(fq, 9.2, 1),
        fl1 = d.fix ? wrap(fq + d.fix, w, 9.2, 0) : [],
        h =
          36 +
          tl.length * 13 +
          pl.length * 11 +
          dl.length * 11.5 +
          (fl1.length ? 4 + fl1.length * 11.5 : 0) -
          1,
        hb = Math.max(h, fh + 14),
        col = CL_GR[d.gr][2];
      room(hb + 8);
      y += 6;
      box(M, y, CW, hb, WH, LN);
      rect(M, y, 5, hb, col);
      let fy = y + 8;
      fs.forEach(id => {
        fy += foto(id, W - M - 8 - PW, fy, PW, 112)[1] + 6;
      });
      const lab = CL_GR[d.gr][0],
        cw = mw(lab, 8, 1) + 14;
      rect(M + 14, y + 9, cw, 13, col);
      tx(lab, M + 21, y + 18.5, 8, 1, WH);
      let q = y + 36;
      tl.forEach(s => {
        tx(s, M + 14, q, 10.5, 1, INK);
        q += 13;
      });
      pl.forEach(s => {
        tx(s, M + 14, q - 1, 8.5, 0, GR);
        q += 11;
      });
      dl.forEach(s => {
        tx(s, M + 14, q, 9.2, 0, INK);
        q += 11.5;
      });
      if (fl1.length) {
        q += 4;
        fl1.forEach((s, i) => {
          if (!i) {
            tx(fq.trim(), M + 14, q, 9.2, 1, NV);
            tx(s.slice(fq.length), M + 14 + fw, q, 9.2, 0, INK);
          } else tx(s, M + 14, q, 9.2, 0, INK);
          q += 11.5;
        });
      }
      y += hb;
    });
  }
  /* otras fotos, de dos en dos */
  const OF = I.fotos.filter(x => FI[x.id]).slice(0, 8);
  if (OF.length) {
    const cw = (CW - 12) / 2;
    h2('Fotos', 200);
    y += 6;
    for (let i = 0; i < OF.length; i += 2) {
      const fila = OF.slice(i, i + 2),
        caps = fila.map(x => wrap(x.txt, cw, 8.5, 0).slice(0, 2)),
        ih = Math.max(...fila.map(x => fotoH(x.id, cw, 170))),
        rh = ih + 6 + Math.max(...caps.map(q => q.length)) * 10.5 + 10;
      room(rh);
      fila.forEach((x, k) => {
        const x0 = M + k * (cw + 12);
        foto(x.id, x0, y, cw, 170);
        caps[k].forEach((q, j) => tx(q, x0, y + ih + 14 + j * 10.5, 8.5, 0, GR));
      });
      y += rh;
    }
  }
  /* conclusión */
  const cl = wrap(I.concl, CW - 24, 9.5, 0),
    ch = cl.length * 13 + 16;
  h2('Conclusión', ch + 4);
  y += 4;
  box(M, y, CW, ch, ZB, LN);
  cl.forEach((s, i) => tx(s, M + 12, y + 17 + i * 13, 9.5, 0, INK));
  y += ch;
  if (I.prox || I.rep) {
    room(50);
    y += 10;
    [
      ['PRÓXIMA REVISIÓN RECOMENDADA', I.prox],
      ['PRESUPUESTO DE LAS REPARACIONES', I.rep]
    ]
      .filter(q => q[1])
      .forEach(([a, b], k) => {
        const x0 = M + k * ((CW - 12) / 2 + 12);
        box(x0, y, (CW - 12) / 2, 38, [0.933, 0.957, 0.984], [0.788, 0.863, 0.941]);
        tx(a, x0 + 10, y + 13, 7.5, 1, GR);
        tx(b, x0 + 10, y + 29, 11, 1, INK);
      });
    y += 38;
  }
  /* firmas */
  const fh = 92,
    fw2 = (CW - 14) / 2,
    pie = wrap(INF_PIE, CW, 8, 0);
  room(fh + 20 + pie.length * 10 + 12);
  y += 16;
  [
    ['EL TÉCNICO', I.firmaT, (I.firmaT && I.firmaT.n) || e.nombre || ''],
    ['RECIBÍ, EL CLIENTE', I.firma, (I.firma && I.firma.n) || t.c.nombre || '']
  ].forEach(([lb, F, n], i) => {
    const x = M + i * (fw2 + 14);
    box(x, y, fw2, fh, WH, LN);
    tx(lb, x + 10, y + 14, 7.5, 1, GR);
    if (n) tx(wrap(n, fw2 - 20, 9, 0)[0], x + 10, y + 27, 9, 0, INK);
    firma(F, x + 10, y + 32, fw2 - 20, fh - 48);
    hl(x + 10, x + fw2 - 10, y + fh - 16, 0.6, LN);
    tx(F && F.f ? 'Fecha: ' + fD(F.f) : 'Firma', x + 10, y + fh - 5, 7.5, 0, GR);
  });
  y += fh + 12;
  pie.forEach(s => {
    tx(s, M, y, 8, 0, GR);
    y += 10;
  });
  /* pie de página */
  P.forEach((pc, i) => {
    c = pc;
    hl(M, W - M, H - 38, 0.6, LN);
    tx(
      [e.nombre, e.nif ? 'NIF ' + e.nif : '', 'Informe ' + t.num].filter(Boolean).join(' · '),
      M,
      H - 26,
      8,
      0,
      GR
    );
    tx('Página ' + (i + 1) + ' de ' + P.length, W - M, H - 26, 8, 0, GR, 'r');
  });
  /* montar el PDF */
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const off = [0],
    add = (n, body) => {
      off[n] = out.length;
      out += n + ' 0 obj\n' + body + '\nendobj\n';
    },
    XL = [...(img ? [{ ...img, nm: 'Im1' }] : []), ...Object.values(FI)],
    base = 5 + XL.length,
    xo = XL.map((x, i) => `/${x.nm} ${5 + i} 0 R`).join(' ');
  add(1, '<< /Type /Catalog /Pages 2 0 R >>');
  add(2, `<< /Type /Pages /Kids [${P.map((_, i) => base + i * 2 + ' 0 R').join(' ')}] /Count ${P.length} >>`);
  add(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  XL.forEach((x, i) =>
    add(
      5 + i,
      `<< /Type /XObject /Subtype /Image /Width ${x.pw} /Height ${x.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${x.b.length} >>\nstream\n${x.b}\nendstream`
    )
  );
  P.forEach((pc, i) => {
    const cs = pc.join('\n'),
      pn = base + i * 2;
    add(
      pn,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo ? ' /XObject << ' + xo + ' >>' : ''} >> /Contents ${pn + 1} 0 R >>`
    );
    add(pn + 1, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
  });
  const n = base + P.length * 2,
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
