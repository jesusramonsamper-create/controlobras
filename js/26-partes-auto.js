/* ---------- el parte del cliente sale solo de lo que ya apuntas ----------
   pclAuto(obra, día) junta lo de ese día: horas, entrada y salida, nota, materiales y desplazamientos del diario;
   lo que marcaste hecho en las checklists de montaje o reparación (y «Lo presupuestado») y en las tareas de la obra;
   y las fotos de la obra de ese día. Al guardar, lo que queda pendiente pasa a tareas de la obra.
   pclFac(parte) lleva el parte firmado a la factura de su obra (o crea la obra si el parte se hizo a mano). */

function pclAuto(oid, fe) {
  const o = obra(oid);
  if (!o) return {};
  const n = (typeof diaNota === 'function' && diaNota(oid, fe)) || {},
    h = r2(S.horas.filter(x => x.obra == oid && x.f === fe).reduce((a, x) => a + x.h, 0)),
    trab = [],
    vistos = new Set(),
    add = x => {
      const k = norm(x);
      if (x && !vistos.has(k)) {
        vistos.add(k);
        trab.push(x);
      }
    };
  /* checklists de la obra (no las de presupuesto ni las tuyas): lo hecho de verdad va línea a línea;
     las comprobaciones y medidas, en una sola línea con el número del informe */
  const ver = [];
  clDe('obra', oid)
    .filter(r => !['pres', 'yo'].includes(typeof clRT === 'function' ? clRT(r) : ''))
    .forEach(r => {
      let ok = 0,
        mal = 0;
      r.pasos.forEach(p => {
        if (p.fh !== fe || !clCli(p)) {
          if (p.fh === fe && p.pp && p.st === 'ok') add(p.txt.replace(/ · ([\d.,]+) (\S+)$/, ' ($1 $2)'));
          return;
        }
        if (p.t === 'tarea' && p.st === 'ok') add(p.txt);
        else if (p.t === 'nota' && p.val)
          pclL(p.val).forEach(x => add(/^causa/i.test(p.txt) ? p.txt + ': ' + x : x));
        else if (p.t === 'check' && p.st === 'ok') ok++;
        else if (p.t === 'check' && p.st === 'mal') mal++;
        else if (p.t === 'medida' && p.val && clSt(p) !== 'na') clMv(p) === 'mal' ? mal++ : ok++;
      });
      if (ok + mal)
        ver.push(
          'Verificaciones: ' +
            ok +
            ' correcta' +
            (ok === 1 ? '' : 's') +
            (mal ? ' · ' + mal + ' a corregir' : '') +
            (r.inum ? ' · informe ' + r.inum : ' · ' + r.nombre)
        );
    });
  (o.tareas || []).filter(t => t.ok && t.fok === fe).forEach(t => add(t.t));
  pclL(n.nota).forEach(add);
  ver.forEach(add);
  const mats = S.mats
      .filter(m => m.obra == oid && m.f === fe)
      .map(m => {
        const s = stk(m.mid);
        return `${String(m.cant).replace('.', ',')}${s && s.unidad && s.unidad !== 'unidades' ? ' ' + s.unidad : ''} ${m.nom}`;
      }),
    dsp = (typeof DO === 'function' ? DO() : [])
      .filter(d => d.obra == oid && d.f === fe)
      .map(d => (d.con || 'Desplazamiento') + ': ' + dspTxt(d)),
    fotos = fotDe('o', oid)
      .filter(fo => String(fo.f || '').startsWith(fe))
      .map(fo => fo.id)
      .reverse();
  return {
    h: h || '',
    hi: n.he || '',
    hf: n.hs || '',
    trab: trab.join('\n'),
    mats: mats.join('\n'),
    dsp: dsp.join('\n'),
    f: fe,
    fotos,
    auto: { o: oid, f: fe }
  };
}
/* días con algo apuntado en la obra, del más reciente al más antiguo */
function pclDias(oid) {
  const o = obra(oid),
    D = new Set([lhoy()]);
  S.horas.forEach(x => x.obra == oid && x.f && D.add(x.f));
  S.mats.forEach(x => x.obra == oid && x.f && D.add(x.f));
  (typeof DIAS === 'function' ? DIAS() : []).forEach(x => x.obra == oid && x.f && D.add(x.f));
  (o.tareas || []).forEach(t => t.fok && D.add(t.fok));
  clDe('obra', oid).forEach(r => r.pasos.forEach(p => p.fh && D.add(p.fh)));
  fotDe('o', oid).forEach(fo => fo.f && D.add(String(fo.f).slice(0, 10)));
  return [...D].sort().reverse().slice(0, 21);
}
/* botón de la obra: elige el día y abre el parte ya rellenado */
function pclDia(oid, fe) {
  if (fe) return fPcl(oid, null, pclAuto(oid, fe));
  const D = pclDias(oid),
    hecho = new Set((S.pcl || []).filter(p => p.obra == oid && !p.dias).map(p => p.f));
  form(
    '📝 Parte del día',
    [
      {
        k: 'f',
        l: 'Día del trabajo (sale con lo que apuntaste ese día)',
        o: [
          ...D.map(d => [
            d,
            fD(d) + (d === lhoy() ? ' · hoy' : '') + (hecho.has(d) ? ' · ya tiene parte' : '')
          ]),
          ['', 'En blanco, a mano']
        ]
      }
    ],
    d => {
      setTimeout(() => (d.f ? fPcl(oid, null, pclAuto(oid, d.f)) : fPcl(oid)), 0);
    }
  );
}
/* fotos para elegir en el parte */
function pclFotSel(L, sel) {
  if (!L.length) return '<p class="m" style="margin:4px 0 0">No hay fotos de la obra ese día.</p>';
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${L.map(id => {
    const fo = FOTS().find(x => x.id == id);
    return `<label style="position:relative;margin:0;cursor:pointer"><img data-fid="${id}" alt="${esc((fo && (fo.nota || fo.tipo)) || 'Foto')}" style="width:76px;height:76px;object-fit:cover;border-radius:8px;border:1px solid var(--b);background:#0b1220;display:block"><input type="checkbox" data-fo="${id}"${sel.includes(id) ? ' checked' : ''} aria-label="Poner en el parte la foto ${esc((fo && (fo.nota || fo.tipo)) || '')}" style="position:absolute;top:4px;left:4px;width:22px;height:22px"></label>`;
  }).join('')}</div>`;
}
/* lo pendiente pasa a tareas de la obra (sin repetir las que ya están por hacer) */
function pclPend(p) {
  const o = p.obra && obra(p.obra);
  if (!o || p.fin !== 'pend') return 0;
  o.tareas = o.tareas || [];
  let n = 0;
  pclL(p.pend).forEach(t => {
    if (o.tareas.some(x => !x.ok && norm(x.t) === norm(t))) return;
    o.tareas.push({ id: uid(), t, ok: false, pcl: p.id });
    n++;
  });
  return n;
}
/* del parte firmado a la factura */
function pclFac(id) {
  const p = pclF(id);
  if (!p) return;
  let o = p.obra && obra(p.obra);
  if (o && o.emc) return toast('Es de una empresa por horas: se factura con el resumen del mes', 1);
  if (o && o.fac) return toast('Esta obra ya tiene la factura ' + o.fac.num, 1);
  if (!o) {
    /* parte hecho a mano: se crea la obra con sus horas y materiales para facturarla */
    o = {
      id: uid(),
      nombre: p.cliente,
      dir: p.dirT || '',
      tel: p.tel || '',
      desc: p.desc || p.tipo || 'Trabajo',
      mail: '',
      nif: '',
      pres: 0,
      estado: 'Terminada',
      iva: S.emp.iva,
      irpf: 0,
      fecha: p.f,
      cobros: [],
      fac: null
    };
    S.obras.push(o);
    if (p.h > 0)
      S.horas.push({
        id: uid(),
        obra: o.id,
        h: p.h,
        ph: S.emp.tarifa,
        des: 'Mano de obra ' + fD(p.f),
        f: p.f
      });
    let cero = 0;
    pclL(p.mats).forEach(ln => {
      /* «3 enchufes», «15 m cable 2,5»: la cantidad del principio y el resto es el material */
      const m = ln.match(/^(\d+(?:[.,]\d+)?)\s*(m|ml|metros?|ud|uds|unidades?|u)?\.?\s+(.+)$/i),
        cant = m ? +m[1].replace(',', '.') : 1,
        nom = m ? m[3].trim() : ln,
        k = norm(nom),
        s =
          S.stock.find(x => k === norm(x.nombre)) ||
          S.stock.find(x => k.includes(norm(x.nombre)) || norm(x.nombre).includes(k));
      if (!s) cero++;
      S.mats.push({
        id: uid(),
        obra: o.id,
        mid: s ? s.id : null,
        nom: s ? s.nombre : nom,
        cant,
        pc: s ? s.precioCompra : 0,
        pv: s ? s.precioVenta : 0,
        ivaC: 21,
        f: p.f
      });
    });
    p.facCero = cero;
    p.obra = o.id;
    save();
    toast(
      'Obra creada con las horas y materiales del parte' +
        (p.facCero
          ? ` · ⚠️ ${p.facCero} material${p.facCero === 1 ? '' : 'es'} sin precio (a 0 €): pónselo en la obra antes de emitir`
          : ': revisa y emite la factura'),
      !!p.facCero
    );
  } else
    toast(
      o.pres > 0
        ? 'La factura sale del presupuesto aceptado: revísala y emítela'
        : 'La factura lleva las horas, materiales y desplazamientos apuntados: revísala y emítela'
    );
  ABR.add('f' + o.id);
  verObra(o.id);
  setTimeout(() => {
    const d = [...document.querySelectorAll('#m details.chk')].find(x =>
      /Factura/.test(x.querySelector('summary').textContent)
    );
    if (d) d.scrollIntoView({ block: 'start' });
  }, 50);
}
