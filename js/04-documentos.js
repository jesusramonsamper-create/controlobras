/* ---------- documentos PDF ---------- */
const grp = t => {
  if (!t.gr && !t.hm) return t.ls;
  const R = [];
  let cur = null;
  t.ls.forEach(l => {
    if (l.k) {
      if (l.tr !== cur) {
        R.push({ hd: l.tr });
        cur = l.tr;
      }
    } else cur = null;
    R.push(l);
  });
  return R;
};
/* fechas del documento en formato español (las guardadas van como AAAA-MM-DD) */
const fDoc = v =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) ? String(v).split('-').reverse().join('/') : v;
/* datos de la empresa en la cabecera (nº de instalador y correo si los tienes) */
const empLin = e =>
  [
    [e.nif ? 'NIF: ' + e.nif : '', e.inst ? 'Instalador autorizado nº ' + e.inst : '']
      .filter(Boolean)
      .join(' · '),
    e.dir || '',
    [e.tel ? 'Tel: ' + e.tel : '', e.mail || ''].filter(Boolean).join(' · ')
  ].filter(Boolean);
function docHtml(t) {
  const e = t.e ? { ...S.emp, ...t.e } : S.emp,
    fa = t.tit.startsWith('FACTURA'),
    meta = t.meta || [['Fecha', t.f]],
    mt = `<table class="dc-mt">${meta.map(([a, b]) => `<tr><td>${a}</td><td><b>${esc(fDoc(b) || '—')}</b></td></tr>`).join('')}</table>`,
    br = q => esc(q).replace(/\n/g, '<br>');
  const top = `<div class="dc-top"><div>${e.logo ? `<img src="${e.logo}" class="dc-logo" alt="">` : ''}<div class="dc-nom">${esc(e.nombre)}</div><div class="dc-sm">${empLin(e).map(esc).join('<br>')}</div></div><div class="dc-tit"><div class="dc-h"${t.tit.length > 12 ? ' style="font-size:18px"' : ''}>${t.tit}</div>${t.pro ? `<div class="dc-pm">${mt}</div>` : `<div class="dc-num">${esc(t.num)}</div>`}</div></div>`;
  if (t.pro) return top + (t.inf ? infHtml(t) : docPro(t, br));
  return `${top}
<div class="dc-meta"><div class="dc-box"><div class="dc-lb">${t.cL || (fa ? 'Facturar a' : 'Cliente')}</div><b>${esc(t.c.nombre)}</b>${t.c.nif ? '<br>NIF: ' + esc(t.c.nif) : ''}${t.c.dir ? '<br>' + br(t.c.dir) : ''}${t.c.desc ? '<br><b>Obra:</b> ' + esc(t.c.desc) : ''}</div><div class="dc-box">${mt}</div></div>
<table class="dc-t"><thead><tr><th>Concepto</th>${t.ck ? `<th class="r">${t.ckL ? esc(t.ckL[0]) : 'Valor'}</th>` : t.hm ? '' : '<th class="r">Cant.</th><th class="r">Precio</th>'}${t.gr ? '<th class="r">IVA</th>' : ''}<th class="r">${t.ck ? (t.ckL ? esc(t.ckL[1]) : 'Resultado') : 'Importe'}</th></tr></thead><tbody>${grp(
    t
  )
    .map(l =>
      l.hd !== undefined
        ? `<tr><td colspan="${t.gr ? 5 : t.ck ? 3 : t.hm ? 2 : 4}" style="background:#eaf0f8;box-shadow:inset 3px 0 0 #1f3a5f;font-weight:700;color:#1f3a5f">${esc(l.hd)}</td></tr>`
        : `<tr><td${(t.gr || t.hm) && l.k ? ' style="padding-left:18px"' : ''}>${esc(l.con)}</td>${t.ck ? `<td class="r">${esc(l.val || '')}</td>` : t.hm ? '' : `<td class="r">${l.cant + (l.u ? ' ' + esc(l.u) : '')}</td><td class="r">${f(l.pu)}</td>`}${t.gr ? `<td class="r">${t.iva}%</td>` : ''}<td class="r">${t.ck ? esc(l.res || '') : t.hm ? f(l.imp) : f(sub(l))}</td></tr>`
    )
    .join('')}</tbody></table>
${t.fotos && t.fotos.length ? `<div class="dc-lb" style="margin-top:16px;font-weight:700;color:#1f3a5f">FOTOS</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px">${t.fotos.map(x => `<figure style="margin:0;break-inside:avoid"><img data-fid="${x.id}" alt="" style="width:100%;max-height:240px;object-fit:contain;border:1px solid #d5dbe3;background:#f4f6f9"><figcaption style="font-size:11px;color:#6b7a8c">${esc(x.txt || '')}</figcaption></figure>`).join('')}</div>` : ''}${t.conf ? pclConfHtml(t.conf) : ''}<div class="dc-tot"${t.ck ? ' style="display:none"' : ''}><div><span>Base imponible</span><span>${f(t.b)}</span></div><div><span>IVA (${t.iva}%)</span><span>${f((t.b * t.iva) / 100)}</span></div>${t.irpf ? `<div><span>Retención IRPF (${t.irpf}%)</span><span>-${f((t.b * t.irpf) / 100)}</span></div>` : ''}<div class="g"><span>TOTAL</span><span>${f(t.t)}</span></div>${t.cob > 0 ? `<div><span>Cobrado</span><span>${f(t.cob)}</span></div><div><span><b>Pendiente</b></span><span><b>${f(t.t - t.cob)}</b></span></div>` : ''}</div>
${t.pie ? `<div class="dc-pie">${esc(t.pie)}</div>` : ''}${docFr(t)}`;
}
/* presupuesto profesional: cliente y obra, objeto, capítulos numerados, resumen, anticipo, condiciones y firmas */
function docPro(t, br) {
  const c = t.c,
    d = t.det,
    nc = d ? 5 : 3,
    q = l => (l.cant == null || l.cant === '' ? '' : nEs(l.cant) + (l.u ? ' ' + esc(l.u) : ''));
  const rows = t.ls
    .map(l =>
      l.hd !== undefined
        ? `<tr class="dc-cap"><td>${esc(l.n || '')}</td><td colspan="${nc - 1}">${esc(String(l.hd).toUpperCase())}</td></tr>`
        : l.st
          ? `<tr class="dc-st"><td></td><td colspan="${nc - 2}">${esc(l.con)}</td><td class="r">${f(l.imp)}</td></tr>`
          : `<tr><td class="dc-n">${esc(l.n || '')}</td><td>${esc(l.con)}</td>${d ? `<td class="r">${q(l)}</td><td class="r">${l.pu == null || l.pu === '' ? '' : f(l.pu)}</td>` : ''}<td class="r">${f(l.imp)}</td></tr>`
    )
    .join('');
  const tot = `<div class="dc-tot"><div><span>Base imponible</span><span>${f(t.b)}</span></div><div><span>IVA (${t.iva} %)</span><span>${f((t.b * t.iva) / 100)}</span></div><div class="g"><span>TOTAL</span><span>${f(t.t)}</span></div>${t.antL ? `<div class="dc-ant"><span>${esc(t.antL[0])}</span><b>${f(t.antL[1])}</b></div>` : ''}</div>`;
  return `<div class="dc-meta"><div class="dc-box"><div class="dc-lb">Cliente</div><b>${esc(c.nombre)}</b>${c.nif ? '<br>NIF: ' + esc(c.nif) : ''}${c.tel ? '<br>Tel: ' + esc(c.tel) : ''}</div><div class="dc-box"><div class="dc-lb">Lugar de la obra</div>${c.dir ? br(c.dir) : '—'}${c.desc ? '<br><b>' + esc(c.desc) + '</b>' : ''}</div></div>
${t.obj ? `<div class="dc-obj"><div class="dc-lb">Objeto del presupuesto</div>${br(t.obj)}</div>` : ''}
<table class="dc-t dc-pro"><thead><tr><th>Nº</th><th>Descripción</th>${d ? '<th class="r">Cant.</th><th class="r">Precio</th>' : ''}<th class="r">Importe</th></tr></thead><tbody>${rows}</tbody></table>
<div class="dc-fin">${t.res ? `<div class="dc-res"><div class="dc-lb">Resumen</div>${t.res.map(([a, b]) => `<div><span>${esc(a)}</span><span>${f(b)}</span></div>`).join('')}</div>` : '<div></div>'}${tot}</div>
${t.conds && t.conds.length ? `<div class="dc-pie"><div class="dc-lb">Condiciones</div><ol>${t.conds.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : t.pie ? `<div class="dc-pie">${esc(t.pie)}</div>` : ''}
${t.firm ? '<div class="dc-firm"><div><div class="dc-lb">Conforme, el cliente</div>Nombre y DNI:<span>Firma y fecha</span></div><div><div class="dc-lb">Por la empresa</div><span>Firma</span></div></div>' : ''}${docFr(t)}`;
}
/* vista frontal del cuadro eléctrico (solo la imagen, sin materiales) */
const docFrOk = t =>
  !!(
    t &&
    t.fr &&
    typeof t.fr.img === 'string' &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(t.fr.img) &&
    +t.fr.w > 0 &&
    +t.fr.h > 0
  );
const docFr = t =>
  docFrOk(t)
    ? `<div class="dc-fr" style="margin-top:22px;break-inside:avoid;page-break-inside:avoid"><div class="dc-lb" style="margin-bottom:6px">Vista frontal del cuadro eléctrico</div><img src="${t.fr.img}" alt="Vista frontal del cuadro eléctrico" style="display:block;width:100%;height:auto;max-height:240mm;object-fit:contain;border:1px solid #d5d9df;border-radius:6px"></div>`
    : '';
function showDoc(h, t, x) {
  if (typeof DOC_CAP === 'function') return DOC_CAP(t); // se prepara el PDF para Drive: no se enseña
  x = x || {};
  const o = document.createElement('div');
  o.className = 'ov';
  o.id = 'ov-doc';
  o.innerHTML = `<div class="box" style="max-width:794px"><div class="row np" style="flex-wrap:wrap;gap:6px"><span style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ok" onclick="print()">🖨️ Imprimir</button>${x.lnk ? '<button class="btn p" data-a="ln">🔗 Enlace</button>' : ''}${t ? '<button class="btn" data-a="dl">📄 Descargar PDF</button><button class="btn" data-a="wa">💬 WhatsApp</button><button class="btn" data-a="ml">✉️ Email</button>' : ''}</span><button class="btn" data-a="x">Cerrar</button></div><div id="doc">${h}</div></div>`;
  document.body.appendChild(o);
  o.querySelector('[data-a=x]').onclick = () => o.remove();
  if (t) {
    o.querySelector('[data-a=dl]').onclick = () => sendDoc(t, x, 'dl');
    o.querySelector('[data-a=wa]').onclick = () => sendDoc(t, x, 'wa');
    o.querySelector('[data-a=ml]').onclick = () => sendDoc(t, x, 'ml');
  }
  if (x.lnk)
    o.querySelector('[data-a=ln]').onclick = () => {
      o.remove();
      x.lnk();
    };
}
function presDoc(p) {
  const b = pbase(p),
    tot = r2(b + (b * p.iva) / 100),
    a = presAnt(p),
    det = !p.res,
    R = presRows(p, det);
  return {
    tit: 'PRESUPUESTO',
    num: 'Nº P' + p.num,
    f: p.fecha,
    pro: 1,
    det: det ? 1 : 0,
    meta: [
      ['Número', 'P' + p.num],
      ['Fecha', p.fecha],
      ['Válido hasta', fD(presVence(p))]
    ],
    c: { nombre: p.cliente, desc: p.desc, nif: p.nif, dir: p.dir, tel: p.tel },
    obj: String(p.obj || '').trim(),
    hm: 1,
    ls: R.ls,
    res: R.res,
    b,
    iva: p.iva,
    irpf: 0,
    t: tot,
    ...(a > 0
      ? {
          antL: [
            'Anticipo al aceptar' + (a < 100 ? ' (' + a + ' %)' : ''),
            r2((tot * Math.min(100, a)) / 100)
          ]
        }
      : {}),
    pie: condTxt(p, tot),
    conds: condList(p, tot),
    firm: 1,
    ...(a > 0 && cond().cAnt
      ? {
          antN:
            'Tu aceptación queda confirmada cuando recibamos el anticipo de ' +
            f(r2((tot * Math.min(100, a)) / 100)) +
            '.'
        }
      : {}),
    ...(typeof cuadFr === 'function' && cuadFr(p) ? { fr: cuadFr(p) } : {})
  };
}
function pdfPres(id) {
  const p = S.pres.find(x => x.id == id),
    t = presDoc(p);
  showDoc(docHtml(t), t, {
    tel: p.tel,
    mail: p.mail,
    sub: 'Presupuesto · ' + S.emp.nombre,
    msg: presMsg(p, t.t),
    onSent: () => marcarEnvAuto(p.id),
    lnk: p.estado === 'Pendiente' ? () => enlEnviar(p.id) : null
  });
}
function pdfFac(id) {
  const o = obra(id),
    sn = o.fac.snap,
    tt = sn,
    dc = docsO(o).find(x => x.fac),
    c = dc ? r2(dc.t - dc.pen) : 0,
    t = facT(sn, {
      tit: 'FACTURA',
      num: 'Nº ' + o.fac.num,
      f: o.fac.f,
      meta: [
        ['Fecha', o.fac.f],
        ['Vencimiento', o.fac.v],
        ['Forma de pago', o.fac.pago]
      ].filter(m => m[1]),
      cob: c,
      pie: sn.e.iban ? 'Datos para el pago · IBAN: ' + sn.e.iban : ''
    });
  showDoc(docHtml(t), t, {
    tel: o.tel,
    mail: o.mail,
    sub: 'Factura ' + o.fac.num + ' · ' + S.emp.nombre,
    msg: `Hola ${o.nombre}, te envío la factura ${o.fac.num} por importe de ${f(tt.t)}${sn.e.iban ? '. Puedes pagarla por transferencia al IBAN ' + sn.e.iban : ''}. Un saludo, ${sn.e.nombre}`
  });
}
