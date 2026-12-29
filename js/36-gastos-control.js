/* ---------- control de gastos: gastos fijos, furgoneta, hucha de impuestos y avisos ----------
   S.fijos: gastos que se repiten {id,con,cat,prov,imp,iva,cada(meses),f0(primer cargo),ult(último apuntado),off}
   S.veh:   vehículos {id,nom,mat,ven:{itv,seg,imp,rev:{f,km}}}; los repostajes son gastos generales con veh,km,l,rep:1
   S.hpag:  impuestos ya pagados por trimestre {'2026-T1':{iva,irpf,f}};  S.emp.hap: lo que tienes apartado */
const FIJ = () => S.fijos || (S.fijos = []),
  VEH = () => S.veh || (S.veh = []),
  HPAG = () => S.hpag || (S.hpag = {});
const CATS = ['Furgoneta / Gasolina', 'Comidas / Dietas', 'Seguros / Autónomo', 'Varios / Otros'];
const fN = n => String(r2(n)).replace('.', ',');
const f3 = n => (+n || 0).toFixed(3).replace('.', ',') + ' €',
  fKm = n => Math.round(n).toLocaleString('es-ES') + ' km';

/* ===== Gastos fijos ===== */
const addM = (ds, n) => {
  const [y, m, d] = ds.split('-').map(Number),
    t = new Date(y, m - 1 + n, 1),
    dm = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return dstr(new Date(t.getFullYear(), t.getMonth(), Math.min(d, dm), 12));
};
const CADA = { 1: 'Cada mes', 2: 'Cada 2 meses', 3: 'Cada 3 meses', 6: 'Cada 6 meses', 12: 'Cada año' };
const fijoSig = x => {
  for (let k = 0; k < 1200; k++) {
    const d = addM(x.f0, k * x.cada);
    if (!x.ult || d > x.ult) return d;
  }
  return '';
};
const fijoMes = x => r2(x.imp / x.cada);
function fijosAuto() {
  const td = lhoy(),
    nw = [];
  FIJ().forEach(x => {
    if (x.off || !x.f0) return;
    for (let k = 0; k < 1200; k++) {
      const d = addM(x.f0, k * x.cada);
      if (d > td) break;
      if (x.ult && d <= x.ult) continue;
      const g = {
        id: uid(),
        cat: x.cat,
        con: x.con,
        prov: x.prov || '',
        imp: x.imp,
        iva: x.iva,
        f: d,
        fijo: x.id
      };
      S.gen.push(g);
      nw.push(g.id);
      x.ult = d;
    }
  });
  if (nw.length) {
    S.fijNew = [...(S.fijNew || []), ...nw];
    save();
  }
  return nw.length;
}
function fFijo(id) {
  const x = id ? FIJ().find(z => z.id == id) : {};
  form(
    id ? 'Editar gasto fijo' : 'Nuevo gasto fijo',
    [
      { k: 'con', l: 'Concepto (ej: cuota de autónomo, seguro RC, gestoría, móvil)', v: x.con, r: 1 },
      { k: 'cat', l: 'Categoría', o: CATS, v: x.cat || 'Seguros / Autónomo' },
      { k: 'prov', l: 'Proveedor', v: x.prov },
      { k: 'imp', l: 'Importe sin IVA (€)', t: 'number', v: x.imp, r: 1 },
      { k: 'iva', l: 'IVA % (0 en cuota de autónomo y seguros)', o: [21, 10, 4, 0], v: x.iva ?? 0 },
      { k: 'cada', l: 'Se paga', o: Object.entries(CADA), v: x.cada || 1 },
      {
        k: 'f0',
        l: id
          ? 'Fecha del primer cargo'
          : 'Fecha del próximo cargo (si es de este mes y ya ha pasado, se apunta ya)',
        t: 'date',
        v: x.f0 || lhoy(),
        r: 1
      }
    ],
    d => {
      const y = {
        con: d.con.trim(),
        cat: d.cat,
        prov: d.prov,
        imp: +d.imp || 0,
        iva: +d.iva,
        cada: +d.cada || 1,
        f0: d.f0
      };
      if (!y.con || !(y.imp > 0) || !y.f0) return false;
      if (id) Object.assign(x, y);
      else FIJ().push({ id: uid(), ...y });
      const n = fijosAuto();
      if (n)
        setTimeout(() =>
          toast(pl(n, 'gasto apuntado', 'gastos apuntados') + ' ya, porque su fecha ha pasado')
        );
    }
  );
}
const fijoPausa = id => {
  const x = FIJ().find(z => z.id == id);
  if (!x) return;
  if (x.off) {
    delete x.off;
    x.ult = addD(lhoy(), -1);
  } else x.off = 1;
  save();
  render();
};
const delFijo = id =>
  ask(
    '¿Borrar este gasto fijo? Los gastos que ya se apuntaron se quedan.',
    () => (S.fijos = FIJ().filter(z => z.id != id))
  );
function rFijos() {
  const L = FIJ(),
    act = L.filter(x => !x.off),
    mes = r2(act.reduce((a, x) => a + fijoMes(x), 0));
  return `<div class="row"><h3>🔁 Gastos fijos</h3><button class="btn p" onclick="fFijo()">+ Gasto fijo</button></div>
 <p class="m">Los gastos que se repiten (cuota de autónomo, seguros, gestoría, móvil, renting…) se apuntan solos en su fecha y te sale un aviso en Inicio. Si un mes cambia el importe, lo corriges en Gastos.</p>
 ${act.length ? `<p class="m">Te cuestan unos <b>${f(mes)} al mes</b> (${f(r2(mes * 12))} al año, sin IVA).</p>` : ''}
 <div class="card">${L.map(x => `<div class="ln"><span>${esc(x.con)}${x.off ? ' <span class="m">· en pausa</span>' : ''}<br><span class="m">${esc(CADA[x.cada] || '')} · ${esc(x.cat)}${x.prov ? ' · ' + esc(x.prov) : ''} · IVA ${x.iva}%${x.off ? '' : ' · próximo: ' + esc(fD(fijoSig(x)))}</span></span><span><b>${f(x.imp)}</b> <button class="btn" aria-label="${x.off ? 'Reanudar' : 'Pausar'}" title="${x.off ? 'Reanudar' : 'Pausar'}" onclick="fijoPausa(${x.id})">${x.off ? '▶️' : '⏸️'}</button><button class="btn" aria-label="Editar" onclick="fFijo(${x.id})">✏️</button><button class="btn ko" aria-label="Borrar" onclick="delFijo(${x.id})">🗑️</button></span></div>`).join('') || '<p class="m">Aún no tienes gastos fijos.</p>'}</div>`;
}

/* ===== Furgoneta ===== */
const VEN = [
  ['itv', 'ITV', 21],
  ['seg', 'Seguro', 0],
  ['imp', 'Impuesto de circulación', 0],
  ['rev', 'Revisión / aceite', 21]
];
const vehR = v =>
  S.gen
    .filter(g => g.veh == v.id && g.rep && g.km > 0)
    .sort((a, b) => a.km - b.km || String(a.f).localeCompare(b.f));
const vehKm = v => Math.max(v.km || 0, ...vehR(v).map(g => g.km));
function vehStats(v) {
  const R = vehR(v);
  if (R.length < 2) return null;
  const a = R[0],
    z = R[R.length - 1],
    km = z.km - a.km;
  if (km <= 0) return null;
  const P = R.slice(1),
    l = P.reduce((s, g) => s + (g.l || 0), 0),
    comb = P.reduce((s, g) => s + g.imp, 0),
    otros = S.gen
      .filter(g => g.veh == v.id && !g.rep && g.f >= a.f && g.f <= z.f)
      .reduce((s, g) => s + g.imp, 0);
  return {
    km,
    l100: l ? r2((l / km) * 100) : 0,
    ckm: r4(comb / km),
    tkm: r4((comb + otros) / km),
    desde: a.f,
    hasta: z.f
  };
}
function vehAv(v) {
  const td = lhoy(),
    km = vehKm(v),
    L = [];
  VEN.forEach(([k, n]) => {
    const x = (v.ven || {})[k];
    if (!x) return;
    if (x.f) {
      const d = dd(td, x.f);
      if (d <= 30)
        L.push({
          k,
          txt: `${n}: ${d < 0 ? 'caducó el ' + fD(x.f) : d === 0 ? 'vence hoy' : 'vence el ' + fD(x.f) + ' (en ' + pl(d, 'día', 'días') + ')'}`,
          mal: d < 0
        });
    }
    if (x.km && km && x.km - km <= 1000)
      L.push({
        k,
        txt: `${n}: ${km >= x.km ? 'te has pasado (' + fKm(km) + ' de ' + fKm(x.km) + ')' : 'a los ' + fKm(x.km) + ' (te quedan ' + fKm(x.km - km) + ')'}`,
        mal: km >= x.km
      });
  });
  return L;
}
function fVeh(id) {
  const v = id ? VEH().find(x => x.id == id) : {},
    ve = v.ven || {};
  form(
    id ? 'Editar vehículo' : 'Nuevo vehículo',
    [
      { k: 'nom', l: 'Nombre (ej: Furgoneta)', v: v.nom || 'Furgoneta', r: 1 },
      { k: 'mat', l: 'Matrícula', v: v.mat },
      { k: 'km', l: 'Km que marca ahora el cuentakilómetros', t: 'number', v: vehKm(v) || '' },
      { k: 'itv', l: 'Próxima ITV (fecha)', t: 'date', v: (ve.itv || {}).f },
      { k: 'seg', l: 'Vencimiento del seguro', t: 'date', v: (ve.seg || {}).f },
      { k: 'imp', l: 'Impuesto de circulación (fecha de pago)', t: 'date', v: (ve.imp || {}).f },
      { k: 'revf', l: 'Próxima revisión (fecha, si la sabes)', t: 'date', v: (ve.rev || {}).f },
      { k: 'revk', l: 'Próxima revisión a los km', t: 'number', v: (ve.rev || {}).km }
    ],
    d => {
      if (!d.nom.trim()) return false;
      const nv = {
        itv: d.itv ? { f: d.itv } : null,
        seg: d.seg ? { f: d.seg } : null,
        imp: d.imp ? { f: d.imp } : null,
        rev: d.revf || +d.revk ? { f: d.revf || '', km: +d.revk || 0 } : null
      };
      Object.keys(nv).forEach(k => {
        if (!nv[k]) delete nv[k];
      });
      const x = { nom: d.nom.trim(), mat: d.mat.trim(), km: +d.km || 0, ven: nv };
      if (id) Object.assign(v, x);
      else VEH().push({ id: uid(), ...x });
    }
  );
}
const delVeh = id =>
  ask(
    '¿Borrar este vehículo? Sus repostajes y gastos se quedan en Gastos.',
    () => (S.veh = VEH().filter(x => x.id != id))
  );
function fRepo(vid) {
  if (!VEH().length) {
    toast('Primero añade tu furgoneta');
    return fVeh();
  }
  const v0 = VEH().find(x => x.id == vid) || VEH()[0];
  form(
    '⛽ Repostaje',
    [
      ...(VEH().length > 1 ? [{ k: 'veh', l: 'Vehículo', o: VEH().map(x => [x.id, x.nom]), v: v0.id }] : []),
      { k: 'f', l: 'Fecha', t: 'date', v: lhoy(), r: 1 },
      { k: 'km', l: 'Km del cuentakilómetros (los que marca ahora)', t: 'number', r: 1 },
      { k: 'l', l: 'Litros', t: 'number', r: 1 },
      { k: 't', l: 'Importe del ticket (con IVA)', t: 'number', r: 1 },
      { k: 'iva', l: 'IVA %', o: [21, 0], v: 21 },
      { k: 'prov', l: 'Gasolinera (opcional)' }
    ],
    d => {
      const v = VEH().find(x => x.id == (d.veh || v0.id)),
        km = +d.km || 0,
        t = +d.t || 0;
      if (!(km > 0) || !(t > 0) || !(+d.l > 0)) return false;
      const R = vehR(v),
        ant = R.filter(g => g.f <= d.f).slice(-1)[0];
      if (ant && km < ant.km) {
        toast(`Los km no pueden ser menos que en el repostaje anterior (${fKm(ant.km)})`, 1);
        return false;
      }
      S.gen.push({
        id: uid(),
        cat: 'Furgoneta / Gasolina',
        con: 'Repostaje · ' + v.nom,
        prov: d.prov || '',
        imp: r2(t / (1 + +d.iva / 100)),
        iva: +d.iva,
        f: d.f,
        veh: v.id,
        km,
        l: +d.l,
        rep: 1
      });
      setTimeout(() => {
        const s = vehStats(v);
        toast(
          ant && s
            ? `Guardado · ${fN(r2((+d.l / (km - ant.km)) * 100))} l/100 km desde el anterior`
            : 'Repostaje guardado. Con el siguiente ya verás el consumo.'
        );
      });
    }
  );
}
function fVenOk(vid, k) {
  const v = VEH().find(x => x.id == vid),
    n = VEN.find(z => z[0] === k),
    x = (v.ven || {})[k] || {},
    km = vehKm(v);
  form(
    n[1] + ': hecho',
    [
      { k: 'f', l: 'Próxima fecha', t: 'date', v: x.f ? addM(x.f, 12) : addM(lhoy(), 12) },
      ...(k === 'rev'
        ? [
            {
              k: 'km',
              l: 'Próxima revisión a los km (vacío si no)',
              t: 'number',
              v: x.km ? x.km + 15000 : km ? Math.round(km / 1000) * 1000 + 15000 : ''
            }
          ]
        : []),
      { k: 'imp', l: 'Lo que te ha costado sin IVA (vacío si no lo quieres apuntar)', t: 'number' },
      { k: 'iva', l: 'IVA %', o: [21, 10, 4, 0], v: n[2] }
    ],
    d => {
      v.ven = v.ven || {};
      v.ven[k] = { f: d.f || '', ...(k === 'rev' && +d.km ? { km: +d.km } : {}) };
      if (+d.imp > 0)
        S.gen.push({
          id: uid(),
          cat: 'Furgoneta / Gasolina',
          con: n[1] + ' · ' + v.nom,
          prov: '',
          imp: +d.imp,
          iva: +d.iva,
          f: lhoy(),
          veh: v.id
        });
    }
  );
}
function rVeh() {
  const L = VEH(),
    dp = S.emp.dp;
  return `<div class="row"><h3>🚐 Furgoneta</h3><span><button class="btn" onclick="fVeh()">+ Vehículo</button> ${L.length ? '<button class="btn p" onclick="fRepo()">⛽ Repostaje</button>' : ''}</span></div>
 ${L.length ? '' : '<div class="card"><p class="m" style="margin:0 0 8px">Añade tu furgoneta con las fechas de ITV, seguro y revisión: te avisará en Inicio un mes antes. Si apuntas los km en cada repostaje, verás lo que gasta y lo que te cuesta cada km.</p><button class="btn p" onclick="fVeh()">+ Añadir mi furgoneta</button></div>'}
 ${L.map(v => {
   const s = vehStats(v),
     R = vehR(v),
     km = vehKm(v),
     av = vehAv(v),
     ve = v.ven || {},
     G = S.gen.filter(g => g.veh == v.id).sort((a, b) => String(b.f).localeCompare(a.f));
   return `<div class="card"><div class="row"><b style="font-size:17px">${esc(v.nom)}${v.mat ? ' <span class="m">· ' + esc(v.mat) + '</span>' : ''}</b><span><button class="btn" aria-label="Editar vehículo" onclick="fVeh(${v.id})">✏️</button><button class="btn ko" aria-label="Borrar vehículo" onclick="delVeh(${v.id})">🗑️</button></span></div>
  ${km ? `<p class="m" style="margin:4px 0">Cuentakilómetros: <b>${fKm(km)}</b></p>` : ''}
  ${
    s
      ? `<div class="pnl" style="margin:8px 0"><div class="pk"><span class="m">⛽ Consumo</span><b>${fN(s.l100)} l</b><span class="m">cada 100 km</span></div><div class="pk"><span class="m">Combustible</span><b>${f3(s.ckm)}</b><span class="m">por km</span></div><div class="pk"><span class="m">Todo incluido</span><b>${f3(s.tkm)}</b><span class="m">por km</span></div></div>
   <p class="m" style="margin:0 0 6px">Con ${fKm(s.km)} entre el ${esc(fD(s.desde))} y el ${esc(fD(s.hasta))}. «Todo incluido» suma también taller, ITV, seguro… apuntados en ese tiempo. Importes sin IVA.${dp && dp.u === 'km' && dp.pu ? ` Cobras el desplazamiento a <b>${String(dp.pu).replace('.', ',')} €/km</b>${dp.pu < s.tkm ? ' <b style="color:#fb7185">: menos de lo que te cuesta</b>' : ''}.` : ''}</p>`
      : `<p class="m">${R.length ? 'Con el próximo repostaje verás el consumo y el coste por km.' : 'Apunta los repostajes con los km del cuentakilómetros y verás el consumo y el coste por km.'}</p>`
  }
  <b>📅 Vencimientos</b>${VEN.map(([k, n]) => {
    const x = ve[k],
      a = av.find(z => z.k === k);
    return `<div class="ln"><span>${n}<br><span class="m"${a ? ` style="color:${a.mal ? '#fb7185' : '#fbbf24'}"` : ''}>${x ? [x.f && fD(x.f), x.km && 'a los ' + fKm(x.km)].filter(Boolean).join(' o ') + (a ? ' ⚠️' : '') : 'Sin fecha'}</span></span><span>${x ? `<button class="btn ok" onclick="fVenOk(${v.id},'${k}')">✅ Hecho</button>` : `<button class="btn" onclick="fVeh(${v.id})">Poner fecha</button>`}</span></div>`;
  }).join('')}
  <details class="chk" style="margin-top:8px"><summary>🧾 Repostajes y gastos de ${esc(v.nom)} (${G.length})</summary>${G.map(g => `<div class="ln"><span>${esc(g.con)} <span class="m">${esc(fD(g.f))}</span>${g.rep ? `<br><span class="m">${fN(g.l)} l · ${fKm(g.km)}</span>` : ''}</span><span><b>${f(g.imp)}</b> <button class="btn" aria-label="Editar" onclick="fGen(${g.id})">✏️</button></span></div>`).join('') || '<p class="m">Nada todavía.</p>'}</details></div>`;
 }).join('')}`;
}

/* ===== Impuestos: IVA (303) e IRPF (130) por trimestre ===== */
const qKey = ds => ds.slice(0, 4) + '-T' + (Math.floor((+ds.slice(5, 7) - 1) / 3) + 1);
const qRng = k => {
  const y = +k.slice(0, 4),
    q = +k.slice(-1);
  return [`${y}-${p2(q * 3 - 2)}-01`, addD(`${q === 4 ? y + 1 : y}-${p2(q === 4 ? 1 : q * 3 + 1)}-01`, -1)];
};
const qPrev = k => {
  const y = +k.slice(0, 4),
    q = +k.slice(-1);
  return q === 1 ? y - 1 + '-T4' : y + '-T' + (q - 1);
};
const qPlazo = k => {
  const y = +k.slice(0, 4),
    q = +k.slice(-1);
  return q === 4 ? y + 1 + '-01-30' : `${y}-${p2(q * 3 + 1)}-20`;
};
const qNom = k => k.slice(-2) + ' ' + k.slice(0, 4);
/* importes del rango [a,b]: o = solo obras con IVA (como el balance global, para el 303); todas para el IRPF */
function impRng(a, b, soloIva) {
  const inR = d => d && d >= a && d <= b,
    io = o => o && +o.iva !== 0,
    ivo = x => +(x.ivaP ?? (obra(x.obra) || {}).iva) !== 0;
  const F = FR().filter(x => inR(x.f) && (!soloIva || ivo(x))),
    ok = id => !soloIva || io(obra(id));
  const G = [
    ...S.mats.filter(m => inR(m.f) && ok(m.obra) && matFis(m)).map(m => [m.cant * m.pc, m.ivaC]),
    ...S.gobra.filter(g => inR(g.f) && ok(g.obra)).map(g => [g.imp, g.iva]),
    ...S.horas.filter(h => h.ay && inR(h.f) && ok(h.obra)).map(h => [h.h * (h.ch || 0), ayIva(h.ay)]),
    ...S.gen.filter(g => inR(g.f)).map(g => [g.imp, g.iva]),
    ...(S.herr || []).filter(h => inR(h.f)).map(h => [h.pr, h.iva ?? 21]),
    ...cmpGas(inR).map(g => [g.b, g.i])
  ];
  const s = k => r2(F.reduce((t, x) => t + (+x[k] || 0), 0));
  return {
    ing: s('b'),
    ivr: s('iva'),
    ret: s('irpf'),
    gas: r2(G.reduce((t, g) => t + g[0], 0)),
    ivs: r2(G.reduce((t, g) => t + (g[0] * (+g[1] || 0)) / 100, 0))
  };
}
function impQ(k) {
  const [a, b] = qRng(k),
    v = impRng(a, b, 1),
    iva = r2(v.ivr - v.ivs);
  let irpf = 0,
    ben = 0;
  if (!S.emp.no130) {
    const y = k.slice(0, 4),
      q = +k.slice(-1),
      ac = impRng(y + '-01-01', b, 0);
    ben = r2(ac.ing - ac.gas);
    let prev = 0;
    for (let i = 1; i < q; i++) {
      const kk = y + '-T' + i,
        p = HPAG()[kk];
      prev += p && p.irpf != null ? p.irpf : impQ(kk).irpf;
    }
    irpf = Math.max(0, r2(ben * 0.2 - ac.ret - prev));
  }
  return { k, iva, irpf, ben, tot: r2(Math.max(0, iva) + irpf), plazo: qPlazo(k), ...v };
}
function impPend(td = lhoy()) {
  const k = qKey(td),
    pk = qPrev(k),
    p = impQ(pk);
  return !HPAG()[pk] && td <= p.plazo && p.tot > 0 ? p : null;
}
function fImpPag(k) {
  const q = impQ(k);
  form(
    'Impuestos del ' + qNom(k) + ' pagados',
    [
      { k: 'iva', l: 'IVA pagado (modelo 303)', t: 'number', v: Math.max(0, q.iva) },
      ...(S.emp.no130 ? [] : [{ k: 'irpf', l: 'IRPF pagado (modelo 130)', t: 'number', v: q.irpf }]),
      { k: 'f', l: 'Fecha', t: 'date', v: lhoy() }
    ],
    d => {
      HPAG()[k] = { iva: +d.iva || 0, irpf: S.emp.no130 ? 0 : +d.irpf || 0, f: d.f };
      const ap = r2((S.emp.hap || 0) - (+d.iva || 0) - (+d.irpf || 0));
      S.emp.hap = Math.max(0, ap);
    }
  );
}
const impNoPag = k => ask('¿Quitar la marca de pagado del ' + qNom(k) + '?', () => delete HPAG()[k]);
function fHap() {
  form(
    'Lo que tienes apartado para impuestos',
    [{ k: 'v', l: 'Dinero apartado ahora (€)', t: 'number', v: S.emp.hap || 0 }],
    d => {
      S.emp.hap = Math.max(0, +d.v || 0);
    }
  );
}
const tg130 = () => {
  S.emp.no130 = S.emp.no130 ? 0 : 1;
  save();
  render();
};
function hucha(td = lhoy()) {
  const c = impQ(qKey(td)),
    p = impPend(td);
  return { c, p, deb: r2(c.tot + (p ? p.tot : 0)), ap: S.emp.hap || 0 };
}
function rHucha() {
  const { c, p, deb, ap } = hucha(),
    pc = deb > 0 ? Math.min(100, Math.round((ap / deb) * 100)) : 100,
    falta = r2(deb - ap),
    ys = k => k.slice(0, 4),
    anios = [...new Set([qKey(lhoy()).slice(0, 4), ...Object.keys(HPAG()).map(ys)])].sort().reverse();
  const blk = (q, tit) => `<div class="card"><b>${tit}</b>
  <div class="ln"><span>IVA cobrado en facturas</span><span>+${f(q.ivr)}</span></div><div class="ln"><span>IVA pagado en gastos</span><span>-${f(q.ivs)}</span></div>
  <div class="ln"><b>IVA a pagar (303)</b><b>${q.iva < 0 ? f(0) + ' <span class="m">(a compensar ' + f(-q.iva) + ')</span>' : f(q.iva)}</b></div>
  ${S.emp.no130 ? '' : `<div class="ln"><span>Beneficio del año hasta el ${esc(fD(qRng(q.k)[1]))}<br><span class="m">20 %, menos retenciones (${f(impRng(q.k.slice(0, 4) + '-01-01', qRng(q.k)[1], 0).ret)}) y lo pagado antes este año</span></span><span>${f(q.ben)}</span></div><div class="ln"><b>IRPF a pagar (130)</b><b>${f(q.irpf)}</b></div>`}
  <p class="m" style="margin:6px 0 0">Plazo para presentarlo: hasta el <b>${esc(fD(q.plazo))}</b>.</p></div>`;
  return `<h3>🐷 Hucha de impuestos</h3>
 <div class="card" style="border-left:4px solid ${falta > 0 ? '#fbbf24' : '#34d399'}"><b>Deberías tener apartado</b><div style="font-size:26px;font-weight:800;margin:4px 0">${f(deb)}</div>
  <p class="m" style="margin:0">${p ? `${f(p.tot)} del ${qNom(p.k)} (pagar antes del ${esc(fD(p.plazo))}) + ` : ''}${f(c.tot)} de lo que llevas del ${qNom(c.k)}.</p>
  <div style="height:12px;border-radius:6px;background:var(--b);margin:10px 0 6px;overflow:hidden"><div style="height:100%;width:${pc}%;background:${falta > 0 ? '#fbbf24' : '#34d399'}"></div></div>
  <div class="row"><span class="m">Tienes apartado <b>${f(ap)}</b>${falta > 0 ? ` · te faltan <b style="color:#fbbf24">${f(falta)}</b>` : ' · 👍 cubierto'}</span><button class="btn" onclick="fHap()">✏️ Cambiar</button></div></div>
 ${p ? blk(p, `📌 ${qNom(p.k)}: toca presentarlo`) + `<button class="btn ok" style="width:100%;margin:-4px 0 12px" onclick="fImpPag('${p.k}')">✅ Ya lo he pagado</button>` : ''}
 ${blk(c, `📆 ${qNom(c.k)} (lo que llevas)`)}
 <label class="m" style="display:flex;gap:10px;align-items:center;margin:10px 0;cursor:pointer"><input type="checkbox" onchange="tg130()"${S.emp.no130 ? ' checked' : ''} style="width:22px;height:22px;flex-shrink:0">No presento el modelo 130 (más del 70 % de lo que facturo lleva retención de IRPF)</label>
 ${
   Object.keys(HPAG()).length
     ? `<div class="card"><b>✅ Trimestres pagados</b>${Object.entries(HPAG())
         .sort((a, b) => b[0].localeCompare(a[0]))
         .map(
           ([k, x]) =>
             `<div class="ln"><span>${qNom(k)}<br><span class="m">IVA ${f(x.iva)}${S.emp.no130 ? '' : ' · IRPF ' + f(x.irpf)} · ${esc(fD(x.f))}</span></span><span><button class="btn" onclick="impNoPag('${k}')" aria-label="Quitar marca de pagado">↩️</button></span></div>`
         )
         .join('')}</div>`
     : ''
 }
 <p class="m">Cálculo orientativo con lo que tienes apuntado en la app (facturas por su fecha, gastos con su IVA). Confírmalo con tu gestor. Cuando pagues un trimestre, márcalo como pagado y se descuenta de lo apartado.</p>`;
}

/* ===== Cobros: cuándo toca recordar ===== */
const recUlt = d => {
  const r = (d.ant || d.fac).rec || [];
  return r[r.length - 1] || '';
};
const tocaRec = x =>
  (x.ven || (!x.d.v && diasDesde(x.d.f) > 30)) && (!recUlt(x.d) || diasDesde(recUlt(x.d)) >= 7);
const cobAge = L => {
  const b = [0, 0, 0];
  L.filter(x => x.ven).forEach(x => {
    const n = diasDesde(x.d.v);
    b[n <= 30 ? 0 : n <= 60 ? 1 : 2] += x.pen;
  });
  return b.map(r2);
};

/* ===== Avisos en Inicio ===== */
const fijVale = () => {
  S.fijNew = [];
  save();
  render();
};
function rAvisos() {
  fijosAuto();
  const L = [],
    td = lhoy();
  const nw = (S.fijNew || []).map(id => S.gen.find(g => g.id == id)).filter(Boolean);
  if (nw.length)
    L.push(
      `<div class="ln"><span>🔁 Se ${nw.length == 1 ? 'ha' : 'han'} apuntado solos: ${(M =>
        [...M]
          .slice(0, 3)
          .map(([c, L]) => esc(c) + ' ' + (L.length > 1 ? L.length + ' × ' : '') + f(L[0].imp))
          .join(', ') + (M.size > 3 ? ' y ' + (M.size - 3) + ' más' : ''))(
        nw.reduce((m, g) => m.set(g.con, [...(m.get(g.con) || []), g]), new Map())
      )}</span><span><button class="btn" onclick="fijVale()">Vale</button><button class="btn" onclick="S.fijNew=[];go('gastos')">Ver</button></span></div>`
    );
  const R = facPend().filter(tocaRec);
  if (R.length)
    L.push(
      `<div class="ln"><span>🔔 Toca recordar el pago: ${pl(R.length, 'factura', 'facturas')} (${f(sumE(R, x => x.pen))})</span><span><button class="btn ok" onclick="cobF='rec';go('cobros')">Ver</button></span></div>`
    );
  VEH().forEach(v =>
    vehAv(v).forEach(a =>
      L.push(
        `<div class="ln"><span${a.mal ? ' style="color:#fb7185"' : ''}>🚐 ${esc(v.nom)} · ${esc(a.txt)}</span><span><button class="btn" onclick="go('veh')">Ver</button></span></div>`
      )
    )
  );
  if (typeof inspAv === 'function')
    inspAv().forEach(o => {
      const n = inspSig(o),
        dv = dd(td, n);
      L.push(
        `<div class="ln"><span${dv < 0 ? ' style="color:#fb7185"' : ''}>📋 Inspección de ${esc(o.nombre)}${o.desc ? ' · ' + esc(o.desc) : ''}: ${dv < 0 ? 'tocaba el ' + fD(n) : 'toca el ' + fD(n)} (cada ${o.insp.a} años)</span><span>${o.tel ? `<button class="btn ok" onclick="waOpen('${esc(o.tel)}','Hola '+${esc(JSON.stringify(o.nombre)).replace(/"/g, "'")}+', te escribo porque a tu instalación le toca la inspección periódica obligatoria el ${fD(n)}. Si quieres, te ayudo a prepararla. Un saludo.')">💬</button>` : ''}<button class="btn" onclick="inspHecha(${o.id})">Hecha</button></span></div>`
      );
    });
  if (typeof revToca === 'function') {
    const T = revToca().filter(r => !r.cita);
    if (T.length)
      L.push(
        `<div class="ln"><span>🔁 ${T.length == 1 ? 'Toca una revisión' : 'Tocan ' + T.length + ' revisiones'}: ${T.slice(
          0,
          3
        )
          .map(r => esc(r.cli) + ' (' + esc(fD(r.sig)) + ')')
          .join(
            ', '
          )}${T.length > 3 ? ' y ' + (T.length - 3) + ' más' : ''}</span><span><button class="btn" onclick="go('revis')">Ver</button></span></div>`
      );
  }
  const p = impPend(td);
  if (p && dd(td, p.plazo) <= 15)
    L.push(
      `<div class="ln"><span>🏛️ Impuestos del ${qNom(p.k)}: ${f(p.tot)} antes del ${esc(fD(p.plazo))}</span><span><button class="btn" onclick="go('hucha')">Ver</button></span></div>`
    );
  return L.length
    ? `<div class="card" style="border-left:4px solid #fbbf24"><b>🔔 Avisos</b>${L.join('')}</div>`
    : '';
}
