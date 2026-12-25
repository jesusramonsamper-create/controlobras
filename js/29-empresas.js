/* ---------- trabajo por horas para empresas que te contratan (mantenimiento, ayudar en sus obras) ----------
   Cada empresa tiene su ficha con lo pactado (S.emc). Las horas se apuntan en «Apuntar el día» y van a una
   obra por administración de esa empresa y ese mes (o.emc = empresa, o.mes = 'AAAA-MM'), que se crea sola.
   Así la factura del mes, los cobros, el balance y la rentabilidad salen con lo que ya hay.
   El parte de horas del mes es un parte para cliente (S.pcl) con los días (p.dias) y se firma igual. */
const EMC = () => S.emc || (S.emc = []);
const emcF = id => EMC().find(e => e.id == id);
const emcMes = o => (o && o.emc && o.mes ? mesTxt(o.mes) : '');
/* obra de la empresa para el mes de la fecha: si no existe se crea con los datos de la ficha */
function emObra(eid, fe) {
  const e = emcF(eid),
    m = String(fe || lhoy()).slice(0, 7);
  let o = S.obras.find(x => x.emc == eid && x.mes === m);
  if (!o && e) {
    o = {
      id: uid(),
      nombre: e.nom,
      desc: 'Horas · ' + mesTxt(m),
      tel: e.tel || '',
      mail: e.mail || '',
      dir: e.dir || '',
      nif: e.nif || '',
      iva: S.emp.iva,
      irpf: +e.irpf || 0,
      pres: 0,
      estado: 'En Proceso',
      fecha: m + '-01',
      cobros: [],
      fac: null,
      emc: e.id,
      mes: m,
      dph: { 0: { ph: +e.ph || S.emp.tarifa } },
      ...(+e.dsp > 0 ? { dmem: { con: 'Desplazamiento', u: 'viaje', cant: 1, pu: +e.dsp } } : {})
    };
    S.obras.push(o);
  }
  return o;
}
const emVacia = o =>
  !o.fac &&
  !(o.ants || []).length &&
  !o.cobros.length &&
  ![S.horas, S.mats, S.gobra, DO()].some(L => L.some(x => x.obra == o.id));
/* líneas de la factura del mes: un renglón por día (y por persona), con el lugar */
function emLineas(o) {
  const e = emcF(o.emc) || {},
    G = new Map();
  S.horas
    .filter(h => h.obra == o.id && !h.nf)
    .forEach(h => {
      const k = h.f + '|' + (h.ay || 0) + '|' + (h.ph || 0);
      if (!G.has(k)) G.set(k, { f: h.f, ay: h.ay || 0, ph: h.ph || 0, h: 0 });
      G.get(k).h = r2(G.get(k).h + h.h);
    });
  return [...G.values()]
    .sort((a, b) => a.f.localeCompare(b.f) || a.ay - b.ay)
    .map(x => {
      const n = diaNota(o.id, x.f) || {},
        a = x.ay ? ayF(x.ay) : null;
      return {
        con:
          fD(x.f) +
          (n.lug ? ' · ' + n.lug : '') +
          (a ? ' · ayudante ' + a.nom : '') +
          (+e.phx > 0 && x.ph == +e.phx && +e.phx !== +e.ph ? ' · horas extra/festivo' : ''),
        cant: x.h,
        pu: x.ph,
        u: 'h'
      };
    });
}
/* días del mes para el parte: fecha, lugar, horario, trabajo y horas (yo y cada ayudante) */
function emDias(o) {
  const G = new Map();
  S.horas
    .filter(h => h.obra == o.id)
    .forEach(h => {
      const k = h.f + '|' + (h.ay || 0);
      if (!G.has(k)) G.set(k, { f: h.f, ay: h.ay || 0, h: 0 });
      G.get(k).h = r2(G.get(k).h + h.h);
    });
  return [...G.values()]
    .filter(x => x.h > 0)
    .sort((a, b) => a.f.localeCompare(b.f) || a.ay - b.ay)
    .map(x => {
      const n = diaNota(o.id, x.f) || {},
        a = x.ay ? ayF(x.ay) : null;
      return {
        f: x.f,
        h: x.h,
        lug: n.lug || '',
        he: x.ay ? '' : n.he || '',
        hs: x.ay ? '' : n.hs || '',
        trab:
          (a ? 'Ayudante: ' + a.nom + (n.nota ? '. ' : '') : '') + (n.nota || '').replace(/\s*\n\s*/g, '. ')
      };
    });
}
/* parte de horas del mes para firmar: se crea o se actualiza (si ya estaba firmado, pregunta) */
function emParte(oid) {
  const o = obra(oid);
  if (!o) return;
  const D = emDias(o);
  if (!D.length) return toast('Este mes no tiene horas apuntadas', 1);
  S.pcl = S.pcl || [];
  let p = S.pcl.find(x => x.emo == o.id);
  const iguales = p && JSON.stringify(p.dias) === JSON.stringify(D);
  if (p && p.firma && !iguales) {
    if (
      !confirm(
        'El parte de este mes ya está firmado y has cambiado horas. ¿Lo rehago? Habrá que firmarlo otra vez.'
      )
    )
      return pclVer(p.id);
    p.firma = null;
    p.estado = 'pendiente';
    p.fc = '';
    if (typeof enlEstadoPcl === 'function') enlEstadoPcl(p);
  }
  const datos = {
    cliente: o.nombre,
    tel: o.tel || '',
    dirT: o.dir || '',
    desc: 'Parte de horas · ' + mesTxt(o.mes),
    tipo: 'Mantenimiento',
    f: D[D.length - 1].f,
    h: r2(D.reduce((a, d) => a + d.h, 0)),
    dias: D,
    mes: o.mes,
    emo: o.id
  };
  if (p) Object.assign(p, datos);
  else {
    p = { id: uid(), num: pclNum(), estado: 'pendiente', obra: o.id, trab: '', mats: '', obs: '', ...datos };
    S.pcl.push(p);
  }
  save();
  render();
  pclVer(p.id);
}
/* resumen por empresa: horas y dinero sin facturar, facturado sin cobrar */
function emRes(e) {
  const O = S.obras.filter(o => o.emc == e.id),
    hs = o => r2(S.horas.filter(h => h.obra == o.id).reduce((a, h) => a + h.h, 0));
  let sf = 0,
    hsf = 0,
    pc = 0,
    venc = 0;
  O.forEach(o => {
    if (!o.fac) {
      sf = r2(sf + ototLive(o).b);
      hsf = r2(hsf + hs(o));
    } else {
      const pen = r2(otot(o).t - cobrado(o));
      if (pen > 0.005) {
        pc = r2(pc + pen);
        if (o.fac.v && o.fac.v < lhoy()) venc = r2(venc + pen);
      }
    }
  });
  return { O, sf, hsf, pc, venc };
}
const emBtn = (a, t, c) => `<button class="btn${c ? ' ' + c : ''}" onclick="${a}">${t}</button>`;
function rEmc() {
  const L = EMC(),
    cur = lhoy().slice(0, 7);
  const antes = S.obras.length;
  S.obras = S.obras.filter(o => !(o.emc && o.mes !== cur && emVacia(o)));
  if (S.obras.length !== antes) save();
  const T = L.map(emRes),
    tsf = r2(T.reduce((a, x) => a + x.sf, 0)),
    tpc = r2(T.reduce((a, x) => a + x.pc, 0));
  return `<div class="row"><h3>${NM.emc}</h3><button class="btn p" onclick="fEmc()">+ Empresa</button></div>
 <p class="m">Para cuando una empresa te contrata por horas (mantenimiento, ayudar en sus obras). Apuntas las horas en «Apuntar el día» eligiendo la empresa; cada mes se junta solo para el parte de horas y la factura.</p>
 ${L.length ? `<div class="kpis" style="margin:10px 0"><div><span class="m">Sin facturar</span><b style="color:#fbbf24">${f(tsf)}</b></div><div><span class="m">Facturado sin cobrar</span><b style="color:${tpc > 0 ? '#fb7185' : '#34d399'}">${f(tpc)}</b></div></div>` : ''}
 ${
   L.map((e, i) => {
     const r = T[i],
       M = r.O.slice().sort((a, b) => b.mes.localeCompare(a.mes));
     return `<details class="card ob" data-s="${esc(norm([e.nom, e.nif, e.tel].join(' ')))}"${ABR.has('e' + e.id) || L.length === 1 ? ' open' : ''} ontoggle="togDet('e${e.id}',this.open)"><summary><div class="row"><div><span class="cv">▸</span> <b>🏢 ${esc(e.nom)}</b><br><span class="m">${f(+e.ph || 0)}/h${+e.phx > 0 ? ' · extra ' + f(+e.phx) + '/h' : ''}${+e.dsp > 0 ? ' · desplazamiento ' + f(+e.dsp) : ''} · pago a ${e.plazo || 30} días</span></div><div style="text-align:right">${r.sf ? `<span class="tag" style="color:#fbbf24">Sin facturar ${f(r.sf)}</span>` : ''}${r.pc ? `<br><span class="tag" style="color:#fb7185">${r.venc ? '⚠️ Vencido ' + f(r.venc) : 'Por cobrar ' + f(r.pc)}</span>` : ''}</div></div></summary>
  <div class="acts" style="display:flex;gap:6px;flex-wrap:wrap">${emBtn('emDia(' + e.id + ')', '📒 Apuntar horas de hoy', 'p')}${emBtn('fEmc(' + e.id + ')', '✏️ Datos y precios')}${M.length ? '' : emBtn('emcDel(' + e.id + ')', '🗑️', 'ko')}</div>
  ${
    M.map(o => {
      const t = otot(o),
        hs = r2(S.horas.filter(h => h.obra == o.id).reduce((a, h) => a + h.h, 0)),
        pen = r2(t.t - cobrado(o)),
        pt = (S.pcl || []).find(x => x.emo == o.id),
        st = !o.fac
          ? '<span class="tag" style="color:#fbbf24">Sin facturar</span>'
          : pen > 0.005
            ? `<span class="tag" style="color:#fb7185">${o.fac.num} · por cobrar ${f(pen)}${o.fac.v && o.fac.v < lhoy() ? ' · vencida' : ''}</span>`
            : `<span class="tag" style="color:#34d399">${o.fac.num} · cobrada</span>`;
      return `<div class="card" style="margin:10px 0;padding:12px"><div class="row"><div><b>${esc(mesTxt(o.mes).replace(/^./, c => c.toUpperCase()))}</b><br><span class="m">${hTxt(hs)} · ${f(t.b)} sin IVA</span></div><div style="text-align:right">${st}${pt ? `<br><span class="tag" style="color:${pt.estado === 'conforme' ? '#34d399' : '#94a3b8'}">Parte ${pt.estado === 'conforme' ? 'firmado ✍️' : 'sin firmar'}</span>` : ''}</div></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${emBtn('fDia(null,' + o.id + ')', '📒 Apuntar')}${emBtn('emParte(' + o.id + ')', '📝 Parte de horas')}${o.fac ? emBtn('pdfFac(' + o.id + ')', '📄 Factura', 'ok') + (pen > 0.005 ? emBtn('fCob(' + o.id + ')', '💶 Cobro') : '') : emBtn('pdfBorr(' + o.id + ')', '👁️ Borrador') + emBtn('fFac(' + o.id + ')', '🧾 Facturar el mes', 'ok')}${emBtn('emVer(' + o.id + ')', 'Detalle')}</div></div>`;
    }).join('') || '<p class="m">Aún no hay horas. Pulsa «Apuntar horas de hoy».</p>'
  }</details>`;
   }).join('') ||
   '<div class="card"><p class="m">Aún no tienes ninguna empresa. Pulsa «+ Empresa» y pon lo que habéis pactado.</p></div>'
 }`;
}
const emDia = eid => {
  const o = emObra(eid, lhoy());
  save();
  fDia(null, o.id);
};
/* detalle completo del mes (materiales, horas, cobros…) con la tarjeta de obra de siempre */
function emVer(oid) {
  const o = obra(oid);
  if (!o) return;
  OBA.add(o.id);
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.id = 'ov-emv';
  ov.innerHTML = `<div class="box" style="max-width:640px"><div class="row"><b style="font-size:17px">${esc(o.nombre)} · ${esc(mesTxt(o.mes))}</b><button class="btn p" onclick="document.getElementById('ov-emv').remove();render()">Cerrar</button></div>${rObra(o, o.estado === 'Terminada')}</div>`;
  document.body.appendChild(ov);
}
function fEmc(id) {
  const e = id ? emcF(id) : {};
  form(
    id ? 'Empresa: ' + e.nom : 'Nueva empresa que te contrata por horas',
    [
      { k: 'nom', l: 'Nombre de la empresa', v: e.nom, r: 1 },
      { k: 'nif', l: 'CIF', v: e.nif },
      { k: 'dir', l: 'Dirección fiscal', v: e.dir },
      { k: 'tel', l: 'Teléfono (contacto o encargado)', t: 'tel', v: e.tel },
      { k: 'mail', l: 'Correo para enviar facturas', t: 'email', v: e.mail },
      { k: 'ph', l: 'Precio de tu hora pactado (€ sin IVA)', t: 'number', v: e.ph ?? S.emp.tarifa, r: 1 },
      { k: 'phx', l: 'Precio de la hora extra o festivo (opcional)', t: 'number', v: e.phx || '' },
      { k: 'dsp', l: 'Desplazamiento que cobras por día (opcional, €)', t: 'number', v: e.dsp || '' },
      { k: 'plazo', l: 'Te pagan a (días desde la factura)', t: 'number', v: e.plazo || 30 },
      {
        k: 'irpf',
        l: 'Retención de IRPF en la factura (si te la aplican; pregúntalo a tu gestor)',
        o: [
          [0, 'Sin retención'],
          [1, '1 %'],
          [7, '7 %'],
          [15, '15 %']
        ],
        v: e.irpf || 0
      }
    ],
    d => {
      const x = {
        nom: String(d.nom).trim(),
        nif: d.nif,
        dir: d.dir,
        tel: d.tel,
        mail: String(d.mail || '').trim(),
        ph: Math.max(0, +d.ph || 0),
        phx: Math.max(0, +d.phx || 0),
        dsp: Math.max(0, +d.dsp || 0),
        plazo: Math.max(0, Math.round(+d.plazo || 30)),
        irpf: +d.irpf || 0
      };
      if (!x.nom) return false;
      if (id) {
        Object.assign(e, x);
        /* los meses sin facturar se ponen al día con los datos nuevos */
        S.obras
          .filter(o => o.emc == id && !o.fac)
          .forEach(o =>
            Object.assign(o, {
              nombre: x.nom,
              tel: x.tel,
              mail: x.mail,
              dir: x.dir,
              nif: x.nif,
              irpf: x.irpf
            })
          );
      } else EMC().push({ id: uid(), ...x });
    }
  );
}

function emcDel(id) {
  const e = emcF(id);
  if (!e) return;
  if (S.obras.some(o => o.emc == id && !emVacia(o)))
    return toast('Tiene horas o facturas: no se puede borrar', 1);
  ask('¿Borrar la empresa «' + e.nom + '»?', () => {
    S.obras = S.obras.filter(o => o.emc != id);
    S.emc = EMC().filter(x => x.id != id);
  });
}
