/* ---------- calculadoras: sección, fases, potencia, previsión, tierra, cortocircuito, tubo ----------
   Mismas tablas y fórmulas que la app de cuadros. Los datos de cada calculadora se guardan en este
   navegador (localStorage 'calcS'); lo que guardas en una obra va a S.calcs {id,obra,k,tit,txt,f}. */
const CALS = () => S.calcs || (S.calcs = []);
let CS = {};
try {
  CS = JSON.parse(localStorage.getItem('calcS') || '{}') || {};
} catch (_) {
  CS = {};
}
const csSave = () => {
  try {
    localStorage.setItem('calcS', JSON.stringify(CS));
  } catch (_) {}
};
const nfc = (v, d = 2) => Number(v).toLocaleString('es-ES', { maximumFractionDigits: d });
const C_SECS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];
/* UNE-HD 60364-5-52: intensidades admisibles, cobre, 30 °C en aire (20 °C enterrado). [2 o 3 conductores cargados][método] */
const C_IZ = {
  PVC: {
    2: {
      A1: [14.5, 19.5, 26, 34, 46, 61, 80, 99, 119],
      A2: [14, 18.5, 25, 32, 43, 57, 75, 92, 110],
      B1: [17.5, 24, 32, 41, 57, 76, 101, 125, 151],
      B2: [16.5, 23, 30, 38, 52, 69, 90, 111, 133],
      C: [19.5, 27, 36, 46, 63, 85, 112, 138, 168],
      D: [22, 29, 38, 47, 63, 81, 104, 125, 148]
    },
    3: {
      A1: [13.5, 18, 24, 31, 42, 56, 73, 89, 108],
      A2: [13, 17.5, 23, 29, 39, 52, 68, 83, 99],
      B1: [15.5, 21, 28, 36, 50, 68, 89, 110, 134],
      B2: [15, 20, 27, 34, 46, 62, 80, 99, 118],
      C: [17.5, 24, 32, 41, 57, 76, 96, 119, 144],
      D: [18, 24, 31, 39, 52, 67, 86, 103, 122]
    }
  },
  XLPE: {
    2: {
      A1: [19, 26, 35, 45, 61, 81, 106, 131, 158],
      A2: [18.5, 25, 33, 42, 57, 76, 99, 121, 145],
      B1: [23, 31, 42, 54, 75, 100, 133, 164, 198],
      B2: [22, 30, 40, 51, 69, 91, 119, 146, 175],
      C: [24, 33, 45, 58, 80, 107, 138, 171, 209],
      D: [25, 33, 43, 53, 71, 91, 116, 139, 164]
    },
    3: {
      A1: [17, 23, 31, 40, 54, 73, 95, 117, 141],
      A2: [16.5, 22, 30, 38, 51, 68, 89, 109, 130],
      B1: [20, 28, 37, 48, 66, 88, 117, 144, 175],
      B2: [19.5, 26, 35, 44, 60, 80, 105, 128, 154],
      C: [22, 30, 40, 51, 70, 94, 119, 148, 180],
      D: [21, 28, 36, 44, 58, 75, 96, 115, 135]
    }
  }
};
const C_MET = {
  A1: 'A1 · Conductores en tubo empotrado en pared aislante',
  A2: 'A2 · Cable multiconductor en tubo en pared aislante',
  B1: 'B1 · Conductores en tubo sobre pared o empotrado en obra',
  B2: 'B2 · Cable multiconductor en tubo sobre pared',
  C: 'C · Cable sobre pared o bandeja, sin tubo',
  D: 'D · Enterrado bajo tubo'
};
/* factores de corrección: temperatura del aire (tabla B.52.14) y agrupamiento de circuitos (B.52.17, fila 1) */
const C_KT = {
  PVC: { 10: 1.22, 15: 1.17, 20: 1.12, 25: 1.06, 30: 1, 35: 0.94, 40: 0.87, 45: 0.79, 50: 0.71 },
  XLPE: { 10: 1.15, 15: 1.12, 20: 1.08, 25: 1.04, 30: 1, 35: 0.96, 40: 0.91, 45: 0.87, 50: 0.82 }
};
const C_KG = { 1: 1, 2: 0.8, 3: 0.7, 4: 0.65, 5: 0.6, 6: 0.57, 7: 0.54, 8: 0.52, 9: 0.5 };
const C_IN = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];
/* ITC-BT-21 tabla 5: Ø exterior mínimo del tubo empotrado según sección y nº de conductores (1 a 5) */
const C_TUBO = {
  1.5: [12, 12, 16, 16, 16],
  2.5: [12, 16, 20, 20, 20],
  4: [12, 16, 20, 20, 20],
  6: [12, 16, 25, 25, 25],
  10: [16, 25, 25, 32, 32],
  16: [16, 25, 32, 32, 32],
  25: [20, 32, 32, 40, 40]
};
const cTubo = (s, n) => {
  const t = C_TUBO[s];
  return t ? t[Math.min(5, Math.max(1, n)) - 1] : 0;
};
const C_SMIN = { 6: 1.5, 10: 1.5, 16: 2.5, 20: 4, 25: 6, 32: 6, 40: 10, 50: 16, 63: 16 }; // mínimos por calibre en viviendas (ITC-BT-25), como en la app de cuadros
const cPE = s => (s <= 16 ? s : s <= 35 ? 16 : s / 2); // ITC-BT-19 tabla 2
const CDU = [
  [3, '3 % · circuitos interiores de vivienda y alumbrado'],
  [5, '5 % · otros usos (fuerza, motores) en locales'],
  [1.5, '1,5 % · derivación individual (contadores concentrados por plantas)'],
  [1, '1 % · derivación individual (contadores totalmente concentrados)'],
  [0.5, '0,5 % · línea general de alimentación']
];

/* ===== 1. Sección de cable ===== */
const cSecD = () =>
  (CS.sec = Object.assign(
    {
      sis: 'm',
      modo: 'P',
      P: 3500,
      I: 16,
      cos: 1,
      L: 20,
      met: 'B1',
      ais: 'PVC',
      T: 30,
      agr: 1,
      du: 3,
      In: 'auto',
      neu: 1,
      viv: 1
    },
    CS.sec || {}
  ));
function cSecCalc(d = cSecD()) {
  const tri = d.sis === 't',
    U = tri ? 400 : 230,
    cos = Math.min(1, Math.max(0.1, +d.cos || 1)),
    L = Math.max(0, +d.L || 0);
  const Ib = d.modo === 'P' ? (+d.P || 0) / (tri ? Math.sqrt(3) * U * cos : U * cos) : +d.I || 0;
  if (!(Ib > 0)) return null;
  const In = d.In === 'auto' ? C_IN.find(x => x >= Ib) || 0 : +d.In,
    tab = C_IZ[d.ais][tri ? 3 : 2][d.met],
    k = (d.met === 'D' ? 1 : C_KT[d.ais][d.T] || 1) * (C_KG[d.agr] || 1),
    g = d.ais === 'XLPE' ? 44 : 48;
  const du = s => (((tri ? Math.sqrt(3) : 2) * L * Ib * cos) / (g * s) / U) * 100;
  const smin = +d.viv ? C_SMIN[In] || (In > 63 ? 25 : 1.5) : 1.5,
    R = C_SECS.map((s, i) => ({ s, iz: r2(tab[i] * k), du: du(s) })).map(x => ({
      ...x,
      okI: In > 0 && x.iz >= In && x.s >= smin,
      okU: x.du <= +d.du
    }));
  const sI = (R.find(x => x.okI) || {}).s,
    sU = (R.find(x => x.okU) || {}).s,
    best = R.find(x => x.okI && x.okU);
  const nC = tri ? (+d.neu ? 5 : 4) : 3;
  return {
    tri,
    U,
    Ib,
    In,
    k,
    R,
    smin,
    sI,
    sU,
    best,
    nC,
    inMal: d.In !== 'auto' && In < Ib,
    tubo: best ? cTubo(best.s, nC) : 0
  };
}
function cSecTxt(r, d) {
  if (!r || !r.best) return '';
  const s = r.best.s,
    pe = cPE(s);
  return `Sección: ${d.sis === 't' ? 'trifásica 400 V' : 'monofásica 230 V'}, ${d.modo === 'P' ? nfc(d.P, 0) + ' W' : nfc(d.I) + ' A'}, cos φ ${nfc(d.cos)}, ${nfc(d.L)} m, ${C_MET[d.met].split(' · ')[0]}, ${d.ais}.
Intensidad ${nfc(r.Ib, 1)} A · protección ${r.In} A.
Cable: ${r.tri ? (+d.neu ? '3 fases + neutro' : '3 fases') : 'fase + neutro'} de ${nfc(s)} mm² + tierra de ${nfc(pe)} mm² (Cu ${d.ais}).
Admite ${nfc(r.best.iz, 1)} A · caída de tensión ${nfc(r.best.du)} % (máx. ${nfc(d.du)} %).${
    r.tubo
      ? `
Tubo empotrado: Ø ${r.tubo} mm como mínimo.`
      : ''
  }`;
}
function cSecRes() {
  const d = cSecD(),
    r = cSecCalc(d);
  if (!r) return '<p class="m">Pon la potencia o la intensidad.</p>';
  const s = r.best && r.best.s;
  return `${r.inMal ? `<p style="color:#fb7185">⚠️ La protección de ${r.In} A es menor que la intensidad de ${nfc(r.Ib, 1)} A: saltaría.</p>` : ''}
 <div class="pnl"><div class="pk"><span class="m">Intensidad</span><b>${nfc(r.Ib, 1)} A</b><span class="m">${r.tri ? 'por fase' : ''}</span></div><div class="pk"><span class="m">Protección</span><b>${r.In || '—'} A</b><span class="m">${d.In === 'auto' ? 'calibre siguiente' : 'elegida'}</span></div>
 <div class="pk"><span class="m">Sección</span><b style="color:${s ? '#34d399' : '#fb7185'}">${s ? nfc(s) + ' mm²' : 'más de 50'}</b><span class="m">${s ? 'tierra ' + nfc(cPE(s)) + ' mm²' : 'consulta tablas'}</span></div></div>
 ${s ? `<p class="m" style="margin:8px 0">Por calentamiento${+d.viv && r.smin > 1.5 ? ' y mínimo de vivienda' : ''} haría falta <b>${nfc(r.sI)} mm²</b>${r.sU ? ` y por caída de tensión <b>${nfc(r.sU)} mm²</b>` : ''}: manda la mayor. Con ${nfc(s)} mm² admite ${nfc(r.best.iz, 1)} A${r.k !== 1 ? ` (ya con factor ${nfc(r.k)})` : ''} y cae un ${nfc(r.best.du)} %.${r.tubo ? ` Tubo empotrado Ø ${r.tubo} mm (${r.nC} conductores).` : ''}</p>` : '<p class="m">Ni con 50 mm² se cumple: acorta la línea, sube la caída admisible o consulta tablas de secciones mayores.</p>'}
 <details class="chk"><summary>📋 Todas las secciones</summary><div class="ln m"><span>mm²</span><span>Admite · caída</span></div>${r.R.map(x => `<div class="ln"${x.s === s ? ' style="font-weight:700"' : ''}><span>${nfc(x.s)}</span><span>${nfc(x.iz, 1)} A ${x.okI ? '✓' : '✗'} · ${nfc(x.du)} % ${x.okU ? '✓' : '✗'}</span></div>`).join('')}</details>
 ${s ? cBtns('sec') : ''}`;
}
function rCSec() {
  const d = cSecD();
  return `<h3>📏 Sección de cable</h3><div class="card" data-cf="sec">
 ${cSel(
   'sis',
   'Sistema',
   [
     ['m', 'Monofásico 230 V'],
     ['t', 'Trifásico 400 V']
   ],
   d.sis
 )}${cSel(
   'modo',
   'Sé la',
   [
     ['P', 'Potencia (W)'],
     ['I', 'Intensidad (A)']
   ],
   d.modo
 )}
 ${d.modo === 'P' ? cNum('P', 'Potencia (W)', d.P) : cNum('I', 'Intensidad (A)', d.I)}${cNum('cos', 'cos φ (1 resistivo · 0,85 motores)', d.cos)}${cNum('L', 'Longitud de la línea (m)', d.L)}
 ${cSel('met', 'Cómo va instalado', Object.entries(C_MET), d.met)}${cSel(
   'ais',
   'Aislamiento del cable',
   [
     ['PVC', 'PVC (H07V, 70 °C)'],
     ['XLPE', 'XLPE (RZ1-K, 90 °C)']
   ],
   d.ais
 )}
 ${
   d.met === 'D'
     ? ''
     : cSel(
         'T',
         'Temperatura ambiente',
         Object.keys(C_KT.PVC).map(t => [t, t + ' °C']),
         d.T
       )
 }${cSel(
   'agr',
   'Circuitos juntos en el mismo tubo o canal',
   Object.keys(C_KG).map(n => [n, n == 1 ? 'Solo este' : n]),
   d.agr
 )}
 ${cSel('du', 'Caída de tensión máxima', CDU, d.du)}${cSel('In', 'Protección', [['auto', 'La que toque (calibre siguiente)'], ...C_IN.map(x => [x, x + ' A'])], d.In)}
 ${cSel(
   'viv',
   'Secciones mínimas de vivienda (ITC-BT-25)',
   [
     [1, 'Sí: 16 A → 2,5 · 20 A → 4 · 25 A → 6…'],
     [0, 'No: solo por cálculo']
   ],
   d.viv
 )}${
   d.sis === 't'
     ? cSel(
         'neu',
         '¿Lleva neutro?',
         [
           [1, 'Sí'],
           [0, 'No']
         ],
         d.neu
       )
     : ''
 }</div>
 <div class="card" id="cres">${cSecRes()}</div>
 <p class="m">Cobre, intensidades de la UNE-HD 60364-5-52 (ITC-BT-19) y caída de tensión con el conductor caliente. Orientativo: comprueba con tus tablas en casos dudosos.</p>`;
}

/* ===== 2. Compensador de fases ===== */
const cFasD = () =>
  (CS.fas = Object.assign(
    {
      m: 'c',
      L: [
        { n: 'Horno', w: 3500, t: 0 },
        { n: 'Termo', w: 2000, t: 0 },
        { n: 'Aire acondicionado', w: 3000, t: 0 },
        { n: 'Tomas cocina', w: 3450, t: 0 },
        { n: 'Alumbrado', w: 1000, t: 0 }
      ],
      i1: '',
      i2: '',
      i3: ''
    },
    CS.fas || {}
  ));
const FAS = ['L1', 'L2', 'L3'];
function cFasCalc(L) {
  const tri = L.filter(x => +x.t && +x.w > 0),
    mono = L.map((x, i) => ({ ...x, w: +x.w, i }))
      .filter(x => !+x.t && x.w > 0)
      .sort((a, b) => b.w - a.w),
    ld = [0, 0, 0],
    as = {};
  tri.forEach(x => {
    for (let k = 0; k < 3; k++) ld[k] += x.w / 3;
  });
  const sp = () => Math.max(...ld) - Math.min(...ld);
  mono.forEach(x => {
    const k = ld.indexOf(Math.min(...ld));
    as[x.i] = k;
    ld[k] += x.w;
  });
  // mejora: mover o intercambiar cargas mientras baje la diferencia entre la fase más cargada y la menos
  for (let it = 0; it < 200; it++) {
    const cur = sp();
    let best = null;
    const probar = (cambio, deshacer, hacer) => {
      cambio();
      const v = sp();
      deshacer();
      if (v < cur - 1e-9 && (!best || v < best.v)) best = { v, hacer };
    };
    for (const a of mono) {
      const fa = as[a.i];
      for (let fb = 0; fb < 3; fb++)
        if (fb !== fa)
          probar(
            () => {
              ld[fa] -= a.w;
              ld[fb] += a.w;
            },
            () => {
              ld[fb] -= a.w;
              ld[fa] += a.w;
            },
            () => {
              ld[fa] -= a.w;
              ld[fb] += a.w;
              as[a.i] = fb;
            }
          );
      for (const b of mono) {
        const fb = as[b.i];
        if (fb === fa || b.i <= a.i) continue;
        const dl = b.w - a.w;
        probar(
          () => {
            ld[fa] += dl;
            ld[fb] -= dl;
          },
          () => {
            ld[fa] -= dl;
            ld[fb] += dl;
          },
          () => {
            ld[fa] += dl;
            ld[fb] -= dl;
            as[a.i] = fb;
            as[b.i] = fa;
          }
        );
      }
    }
    if (!best) break;
    best.hacer();
  }
  return { ld, as };
}
const cDes = v => {
  const avg = (v[0] + v[1] + v[2]) / 3,
    mx = Math.max(...v);
  return avg ? ((mx - avg) / avg) * 100 : 0;
};
const cIN = ([a, b, c]) => Math.sqrt(Math.max(0, a * a + b * b + c * c - a * b - b * c - c * a));
function cFasRes() {
  const d = cFasD();
  if (d.m === 'p') {
    const I = [+d.i1 || 0, +d.i2 || 0, +d.i3 || 0];
    if (!I.some(x => x > 0)) return '<p class="m">Pon lo que marca la pinza en cada fase.</p>';
    const des = cDes(I),
      mx = I.indexOf(Math.max(...I)),
      mn = I.indexOf(Math.min(...I)),
      mv = (I[mx] - I[mn]) / 2;
    return `<div class="pnl">${FAS.map((f, i) => `<div class="pk"><span class="m">${f}</span><b${i === mx ? ' style="color:#fbbf24"' : ''}>${nfc(I[i], 1)} A</b><span class="m">≈ ${nfc((I[i] * 230) / 1000, 1)} kW</span></div>`).join('')}</div>
  <p style="margin:10px 0">Desequilibrio <b style="color:${des > 20 ? '#fb7185' : des > 10 ? '#fbbf24' : '#34d399'}">${nfc(des, 0)} %</b> · corriente por el neutro ≈ <b>${nfc(cIN(I), 1)} A</b> (con cargas resistivas).</p>
  ${des > 10 ? `<p>👉 Pasa unos <b>${nfc(mv, 1)} A</b> (≈ ${nfc(mv * 230, 0)} W) de <b>${FAS[mx]}</b> a <b>${FAS[mn]}</b>.</p>` : '<p>👍 Está bien repartido.</p>'}${cBtns('fas')}`;
  }
  const r = cFasCalc(d.L),
    tot = r.ld.reduce((a, b) => a + b, 0);
  if (!tot) return '<p class="m">Añade las cargas con su potencia.</p>';
  const des = cDes(r.ld),
    I = r.ld.map(w => w / 230);
  return `<div class="pnl">${FAS.map((f, i) => `<div class="pk"><span class="m">${f}</span><b>${nfc(r.ld[i], 0)} W</b><span class="m">${nfc(I[i], 1)} A</span></div>`).join('')}</div>
 <p style="margin:10px 0">Desequilibrio <b style="color:${des > 20 ? '#fb7185' : des > 10 ? '#fbbf24' : '#34d399'}">${nfc(des, 0)} %</b> · neutro ≈ ${nfc(cIN(I), 1)} A</p>
 ${FAS.map(
   (f, k) =>
     `<div class="ln"><b>${f}</b><span style="text-align:right">${
       d.L.map((x, i) => (r.as[i] === k ? esc(x.n || 'Carga ' + (i + 1)) + ' (' + nfc(x.w, 0) + ' W)' : ''))
         .filter(Boolean)
         .join('<br>') || '—'
     }</span></div>`
 ).join('')}
 ${
   d.L.some(x => +x.t)
     ? `<p class="m">Las cargas trifásicas (${d.L.filter(x => +x.t)
         .map(x => esc(x.n))
         .join(', ')}) se reparten a partes iguales en las tres fases.</p>`
     : ''
 }${cBtns('fas')}`;
}
function cFasTxt() {
  const d = cFasD();
  if (d.m === 'p') {
    const I = [+d.i1 || 0, +d.i2 || 0, +d.i3 || 0],
      mx = I.indexOf(Math.max(...I)),
      mn = I.indexOf(Math.min(...I));
    return `Fases medidas con pinza: L1 ${nfc(I[0], 1)} A · L2 ${nfc(I[1], 1)} A · L3 ${nfc(I[2], 1)} A. Desequilibrio ${nfc(cDes(I), 0)} %, neutro ≈ ${nfc(cIN(I), 1)} A.${cDes(I) > 10 ? ` Pasar ≈ ${nfc((I[mx] - I[mn]) / 2, 1)} A de ${FAS[mx]} a ${FAS[mn]}.` : ''}`;
  }
  const r = cFasCalc(d.L);
  return (
    `Reparto de fases (desequilibrio ${nfc(cDes(r.ld), 0)} %):\n` +
    FAS.map(
      (f, k) =>
        `${f} (${nfc(r.ld[k], 0)} W): ${
          d.L.map((x, i) => (r.as[i] === k ? x.n || 'Carga ' + (i + 1) : ''))
            .filter(Boolean)
            .join(', ') || '—'
        }`
    ).join('\n') +
    (d.L.some(x => +x.t)
      ? `\nTrifásicas en las tres fases: ${d.L.filter(x => +x.t)
          .map(x => x.n)
          .join(', ')}`
      : '')
  );
}
function rCFas() {
  const d = cFasD();
  return `<h3>⚖️ Compensador de fases</h3><div style="display:flex;gap:6px;margin-bottom:10px"><button class="btn${d.m !== 'p' ? ' p' : ''}" data-cm="c">Repartir cargas</button><button class="btn${d.m === 'p' ? ' p' : ''}" data-cm="p">Medido con pinza</button></div>
 <div class="card" data-cf="fas">${
   d.m === 'p'
     ? `<p class="m" style="margin-top:0">Mide con la pinza la corriente de cada fase con la instalación funcionando.</p>${cNum('i1', 'L1 (A)', d.i1)}${cNum('i2', 'L2 (A)', d.i2)}${cNum('i3', 'L3 (A)', d.i3)}`
     : `<p class="m" style="margin-top:0">Pon cada circuito o receptor con su potencia. Los monofásicos se reparten para que las tres fases queden lo más iguales posible.</p>
 ${d.L.map((x, i) => `<div style="display:flex;gap:6px;align-items:center;margin:6px 0"><input data-li="${i}" data-lk="n" value="${esc(x.n)}" placeholder="Nombre" aria-label="Nombre de la carga" style="flex:2;min-width:0;margin:0"><input data-li="${i}" data-lk="w" type="number" inputmode="decimal" value="${esc(x.w)}" placeholder="W" aria-label="Potencia en W" style="flex:1;min-width:0;margin:0"><select data-li="${i}" data-lk="t" aria-label="Tipo" style="flex:0 0 auto;width:auto;margin:0"><option value="0"${+x.t ? '' : ' selected'}>1F</option><option value="1"${+x.t ? ' selected' : ''}>3F</option></select><button class="btn ko" data-ldel="${i}" aria-label="Quitar">✕</button></div>`).join('')}
 <button class="btn" data-ladd="1" style="width:100%;margin-top:6px">+ Carga</button>`
 }</div>
 <div class="card" id="cres">${cFasRes()}</div>
 <p class="m">Desequilibrio = lo que se pasa la fase más cargada sobre la media de las tres. Por encima del 10-20 % conviene repartir mejor.</p>`;
}

/* ===== 3. Potencia y corriente ===== */
const cPotD = () => (CS.pot = Object.assign({ sis: 'm', U: 230, cos: 1, de: 'P', v: 3450 }, CS.pot || {}));
function cPotCalc(d = cPotD()) {
  const tri = d.sis === 't',
    U = +d.U || (tri ? 400 : 230),
    cos = Math.min(1, Math.max(0.1, +d.cos || 1)),
    k = tri ? Math.sqrt(3) * U : U,
    v = +d.v || 0;
  let I = 0;
  if (d.de === 'P') I = v / (k * cos);
  else if (d.de === 'S') I = (v * 1000) / k;
  else I = v;
  const S = k * I,
    P = S * cos;
  return { I, P, S, U, tri, cos, In: C_IN.find(x => x >= I) || 0 };
}
function cPotRes() {
  const d = cPotD(),
    r = cPotCalc(d);
  if (!(r.I > 0)) return '<p class="m">Pon un valor.</p>';
  return `<div class="pnl"><div class="pk"><span class="m">Potencia activa</span><b>${nfc(r.P / 1000)} kW</b><span class="m">${nfc(r.P, 0)} W</span></div><div class="pk"><span class="m">Intensidad</span><b>${nfc(r.I, 1)} A</b><span class="m">${r.tri ? 'por fase' : ''}</span></div><div class="pk"><span class="m">Potencia aparente</span><b>${nfc(r.S / 1000)} kVA</b><span class="m">protección ${r.In || '>125'} A</span></div></div>${cBtns('pot')}`;
}
const cPotTxt = () => {
  const d = cPotD(),
    r = cPotCalc(d);
  return `${r.tri ? 'Trifásico' : 'Monofásico'} ${r.U} V, cos φ ${nfc(r.cos)}: ${nfc(r.P / 1000)} kW · ${nfc(r.I, 1)} A · ${nfc(r.S / 1000)} kVA.`;
};
function rCPot() {
  const d = cPotD();
  return `<h3>🔌 Potencia y corriente</h3><div class="card" data-cf="pot">${cSel(
    'sis',
    'Sistema',
    [
      ['m', 'Monofásico'],
      ['t', 'Trifásico']
    ],
    d.sis
  )}${cNum('U', 'Tensión (V)', d.U)}${cNum('cos', 'cos φ', d.cos)}
 ${cSel(
   'de',
   'Lo que sabes',
   [
     ['P', 'Potencia activa (W)'],
     ['I', 'Intensidad (A)'],
     ['S', 'Potencia aparente (kVA)']
   ],
   d.de
 )}${cNum('v', { P: 'Potencia (W)', I: 'Intensidad (A)', S: 'Potencia aparente (kVA)' }[d.de], d.v)}</div>
 <div class="card" id="cres">${cPotRes()}</div>`;
}

/* ===== 4. Previsión de cargas (ITC-BT-10) ===== */
const C_SIM = [
  0, 1, 2, 3, 3.8, 4.6, 5.4, 6.2, 7, 7.8, 8.5, 9.2, 9.9, 10.6, 11.3, 11.9, 12.5, 13.1, 13.7, 14.3, 14.8, 15.3
];
const cSim = n => (n <= 0 ? 0 : n <= 21 ? C_SIM[n] : 15.3 + (n - 21) * 0.5);
const C_PNORM = [3450, 4600, 5750, 6900, 8050, 9200, 10350, 11500, 14490];
const cPrevD = () =>
  (CS.prev = Object.assign({ nb: 1, ne: 0, sg: 0, loc: 0, gar: 0, gv: 'nat' }, CS.prev || {}));
function cPrevCalc(d = cPrevD()) {
  const nb = Math.max(0, Math.round(+d.nb || 0)),
    ne = Math.max(0, Math.round(+d.ne || 0)),
    nv = nb + ne,
    media = nv ? (nb * 5750 + ne * 9200) / nv : 0,
    k = cSim(nv),
    pv = media * k;
  const sg = +d.sg || 0,
    pl = +d.loc > 0 ? Math.max(3450, 100 * d.loc) : 0,
    pg = +d.gar > 0 ? Math.max(3450, (d.gv === 'for' ? 20 : 10) * d.gar) : 0,
    tot = pv + sg + pl + pg;
  return { nv, media, k, pv, sg, pl, pg, tot, I: tot / (Math.sqrt(3) * 400 * 0.9) };
}
function cPrevRes() {
  const d = cPrevD(),
    r = cPrevCalc(d);
  if (!r.tot) return '<p class="m">Pon cuántas viviendas hay.</p>';
  const una = r.nv === 1 && !r.sg && !r.pl && !r.pg,
    pc = C_PNORM.find(x => x >= r.tot);
  return `<div class="pnl"><div class="pk"><span class="m">Potencia prevista</span><b>${nfc(r.tot / 1000)} kW</b><span class="m">${nfc(r.tot, 0)} W</span></div>${una ? `<div class="pk"><span class="m">Protección general</span><b>${r.tot > 5750 ? 40 : 25} A</b><span class="m">${r.tot > 5750 ? 'elevada' : 'básica'}</span></div>` : `<div class="pk"><span class="m">Intensidad (400 V, cos 0,9)</span><b>${nfc(r.I, 1)} A</b></div>`}</div>
 ${r.nv ? `<div class="ln"><span>${pl(r.nv, 'vivienda', 'viviendas')} · media ${nfc(r.media, 0)} W × simultaneidad ${nfc(r.k, 1)}</span><b>${nfc(r.pv, 0)} W</b></div>` : ''}${r.sg ? `<div class="ln"><span>Servicios generales</span><b>${nfc(r.sg, 0)} W</b></div>` : ''}${r.pl ? `<div class="ln"><span>Locales (100 W/m², mín. 3.450)</span><b>${nfc(r.pl, 0)} W</b></div>` : ''}${r.pg ? `<div class="ln"><span>Garaje (${d.gv === 'for' ? 20 : 10} W/m², mín. 3.450)</span><b>${nfc(r.pg, 0)} W</b></div>` : ''}
 ${una && pc ? `<p class="m">Potencia normalizada para contratar como mínimo: <b>${nfc(pc / 1000)} kW</b> (monofásico).</p>` : ''}${cBtns('prev')}`;
}
const cPrevTxt = () => {
  const d = cPrevD(),
    r = cPrevCalc(d);
  return `Previsión de cargas (ITC-BT-10): ${+d.nb || 0} viviendas básicas y ${+d.ne || 0} elevadas (simultaneidad ${nfc(r.k, 1)}) = ${nfc(r.pv, 0)} W${r.sg ? `; servicios generales ${nfc(r.sg, 0)} W` : ''}${r.pl ? `; locales ${nfc(r.pl, 0)} W` : ''}${r.pg ? `; garaje ${nfc(r.pg, 0)} W` : ''}. Total ${nfc(r.tot / 1000)} kW, ${nfc(r.I, 1)} A a 400 V.`;
};
function rCPrev() {
  const d = cPrevD();
  return `<h3>🏢 Previsión de cargas</h3><div class="card" data-cf="prev">${cNum('nb', 'Viviendas con electrificación básica (5.750 W)', d.nb)}${cNum('ne', 'Viviendas con electrificación elevada (9.200 W)', d.ne)}${cNum('sg', 'Servicios generales: ascensor, alumbrado, bombas… (W)', d.sg)}${cNum('loc', 'Locales comerciales y oficinas (m²)', d.loc)}${cNum('gar', 'Garaje (m²)', d.gar)}${
    +d.gar > 0
      ? cSel(
          'gv',
          'Ventilación del garaje',
          [
            ['nat', 'Natural (10 W/m²)'],
            ['for', 'Forzada (20 W/m²)']
          ],
          d.gv
        )
      : ''
  }</div>
 <div class="card" id="cres">${cPrevRes()}</div><p class="m">ITC-BT-10: coeficiente de simultaneidad de la tabla 1 según el número de viviendas.</p>`;
}

/* ===== 5. Diferencial y tierra ===== */
const C_TER = [
  [50, 'Terrenos cultivables y fértiles, terraplenes compactos y húmedos (50 Ω·m)'],
  [500, 'Terraplenes cultivables poco fértiles y otros terraplenes (500 Ω·m)'],
  [3000, 'Suelos pedregosos desnudos, arenas secas permeables (3.000 Ω·m)']
];
const cTieD = () => (CS.tie = Object.assign({ R: '', ia: 30, ul: 50, rho: 500, lp: 2, an: 0 }, CS.tie || {}));
function cTieCalc(d = cTieD()) {
  const ia = (+d.ia || 30) / 1000,
    ul = +d.ul || 50,
    rmax = ul / ia,
    rho = +d.rho || 500,
    lp = +d.lp || 2,
    La = +d.an || 0,
    Rp = rho / lp,
    Ga = La > 0 ? La / (2 * rho) : 0;
  const obj = Math.min(rmax, 37),
    need = Math.max(0, Math.ceil(Rp * (1 / obj - Ga)));
  const R = +d.R;
  return { ia, ul, rmax, obj, Rp, Ga, need, R, ok: R > 0 ? R <= rmax : null, uc: R > 0 ? R * ia : 0 };
}
function cTieRes() {
  const d = cTieD(),
    r = cTieCalc(d);
  return `<div class="pnl"><div class="pk"><span class="m">Resistencia máxima</span><b>${nfc(r.rmax, 0)} Ω</b><span class="m">${r.ul} V / ${nfc(r.ia * 1000, 0)} mA</span></div>${r.R > 0 ? `<div class="pk"><span class="m">Tu tierra</span><b style="color:${r.ok ? '#34d399' : '#fb7185'}">${nfc(r.R, 1)} Ω ${r.ok ? '✓' : '✗'}</b><span class="m">contacto ${nfc(r.uc, 1)} V</span></div>` : ''}</div>
 ${r.R > 0 ? `<p>${r.ok ? '👍 Cumple: con un defecto la tensión de contacto no pasa de ' + r.ul + ' V.' : '⚠️ No cumple: mejora la tierra (más picas, más conductor enterrado) o usa un diferencial más sensible.'}</p>` : ''}
 <p class="m" style="margin:8px 0 4px">Si tuvieras que hacerla nueva en ese terreno: cada pica de ${nfc(+d.lp || 2)} m da unos ${nfc(r.Rp, 0)} Ω${+d.an > 0 ? ` y los ${nfc(+d.an)} m de conductor enterrado unos ${nfc((2 * (+d.rho || 500)) / +d.an, 0)} Ω` : ''}.</p>
 <p>${r.need ? `Para no pasar de <b>${nfc(r.obj, 0)} Ω</b> harían falta ${r.need == 1 ? '<b>1 pica</b>' : `unas <b>${r.need} picas</b>`}${+d.an > 0 ? ' además del conductor' : ''}${r.need > 1 ? ' (separadas al menos el doble de su longitud)' : ''}.` : `Con lo que pones ya bajas de ${nfc(r.obj, 0)} Ω.`}</p>
 ${r.rmax > 37 ? `<p class="m">Se calcula para 37 Ω y no para los ${nfc(r.rmax, 0)} Ω del diferencial: es el valor que se suele pedir en edificios (15 Ω con pararrayos). Si la resistencia del terreno sube con el tiempo, así sigues cumpliendo.</p>` : ''}${cBtns('tie')}`;
}
const cTieTxt = () => {
  const d = cTieD(),
    r = cTieCalc(d);
  return `Tierra: máximo ${nfc(r.rmax, 0)} Ω para diferencial de ${nfc(r.ia * 1000, 0)} mA y ${r.ul} V.${r.R > 0 ? ` Medido ${nfc(r.R, 1)} Ω: ${r.ok ? 'cumple' : 'NO cumple'} (contacto ${nfc(r.uc, 1)} V).` : ''}`;
};
function rCTie() {
  const d = cTieD();
  return `<h3>🌍 Diferencial y tierra</h3><div class="card" data-cf="tie">${cNum('R', 'Resistencia de tierra medida (Ω), si la tienes', d.R)}${cSel(
    'ia',
    'Sensibilidad del diferencial',
    [
      [10, '10 mA'],
      [30, '30 mA'],
      [100, '100 mA'],
      [300, '300 mA'],
      [500, '500 mA']
    ],
    d.ia
  )}${cSel(
    'ul',
    'Tensión de contacto límite',
    [
      [50, '50 V · local seco'],
      [24, '24 V · local húmedo o mojado']
    ],
    d.ul
  )}
 <p class="m" style="margin:12px 0 0"><b>Para calcular una tierra nueva</b> (ITC-BT-18)</p>${cSel('rho', 'Terreno', C_TER, d.rho)}${cNum('lp', 'Longitud de cada pica (m)', d.lp)}${cNum('an', 'Conductor de cobre enterrado (m), si lo hay', d.an)}</div>
 <div class="card" id="cres">${cTieRes()}</div><p class="m">Ra × IΔn ≤ U límite (ITC-BT-24). Pica: R = ρ/L; conductor enterrado: R = 2ρ/L (ITC-BT-18, tabla 5). Valores de terreno orientativos: lo bueno es medir.</p>`;
}

/* ===== 6. Cortocircuito ===== */
const cIccD = () =>
  (CS.icc = Object.assign({ ic0: 6, L: 25, s: 2.5, In: 16, cu: 'C', pdc: 6 }, CS.icc || {}));
const C_K = { B: 5, C: 10, D: 20 };
function cIccCalc(d = cIccD()) {
  const ic0 = (+d.ic0 || 0) * 1000,
    L = +d.L || 0,
    s = +d.s || 2.5,
    R0 = ic0 > 0 ? (0.8 * 230) / ic0 : 0,
    Rl = (2 * L) / s;
  const max = (0.8 * 230) / (R0 + Rl / 56),
    min = (0.8 * 230) / ((R0 * 56) / 48 + Rl / 48),
    need = (C_K[d.cu] || 10) * (+d.In || 16);
  return { ic0, max, min, need, okM: min >= need, okP: (+d.pdc || 6) * 1000 >= ic0 };
}
function cIccRes() {
  const d = cIccD(),
    r = cIccCalc(d);
  if (!(r.ic0 > 0))
    return '<p class="m">Pon el cortocircuito al principio de la línea (lo da la distribuidora o el cálculo del cuadro; en viviendas suele estar entre 3 y 6 kA).</p>';
  return `<div class="pnl"><div class="pk"><span class="m">Al final de la línea</span><b>${nfc(r.max / 1000)} kA</b><span class="m">máximo</span></div><div class="pk"><span class="m">Mínimo (conductor caliente)</span><b style="color:${r.okM ? '#34d399' : '#fb7185'}">${nfc(r.min, 0)} A</b><span class="m">hace falta ${nfc(r.need, 0)} A</span></div></div>
 <p>${r.okM ? `👍 El magnetotérmico ${d.cu}${d.In} dispara en instantáneo al final de la línea.` : `⚠️ El ${d.cu}${d.In} no dispara en instantáneo al final de la línea: usa curva ${d.cu === 'D' ? 'C o B' : 'B'}, más sección o menos longitud.`}</p>
 <p>${r.okP ? `👍 Poder de corte de ${d.pdc} kA suficiente para los ${nfc(r.ic0 / 1000)} kA del origen.` : `⚠️ El poder de corte de ${d.pdc} kA es menor que los ${nfc(r.ic0 / 1000)} kA del origen.`}</p>${cBtns('icc')}`;
}
const cIccTxt = () => {
  const d = cIccD(),
    r = cIccCalc(d);
  return `Cortocircuito: ${nfc(r.ic0 / 1000)} kA en origen; al final de ${nfc(+d.L)} m de ${nfc(+d.s)} mm² ≈ ${nfc(r.max / 1000)} kA máx. y ${nfc(r.min, 0)} A mín. ${d.cu}${d.In}: ${r.okM ? 'dispara en instantáneo' : 'NO dispara en instantáneo'} (necesita ${nfc(r.need, 0)} A). Poder de corte ${d.pdc} kA ${r.okP ? 'suficiente' : 'insuficiente'}.`;
};
function rCIcc() {
  const d = cIccD();
  return `<h3>⚡ Cortocircuito</h3><div class="card" data-cf="icc">${cNum('ic0', 'Cortocircuito al principio de la línea (kA)', d.ic0)}${cNum('L', 'Longitud de la línea (m)', d.L)}${cSel(
    's',
    'Sección (mm²)',
    C_SECS.map(x => [x, nfc(x)]),
    d.s
  )}
 ${cSel(
   'cu',
   'Curva del magnetotérmico',
   [
     ['B', 'B (5 × In)'],
     ['C', 'C (10 × In)'],
     ['D', 'D (20 × In)']
   ],
   d.cu
 )}${cSel(
   'In',
   'Calibre',
   C_IN.map(x => [x, x + ' A']),
   d.In
 )}${cSel(
   'pdc',
   'Poder de corte',
   [
     [4.5, '4,5 kA'],
     [6, '6 kA'],
     [10, '10 kA'],
     [15, '15 kA'],
     [25, '25 kA']
   ],
   d.pdc
 )}</div>
 <div class="card" id="cres">${cIccRes()}</div><p class="m">Icc = 0,8·U / R (Guía técnica del REBT, anexo 3), monofásico fase-neutro, cobre a 20 °C para el máximo y a 70 °C para el mínimo.</p>`;
}

/* ===== 7. Tubo ===== */
const cTubD = () => (CS.tub = Object.assign({ s: 2.5, n: 3 }, CS.tub || {}));
function cTubRes() {
  const d = cTubD(),
    t = cTubo(+d.s, +d.n);
  return `<div class="pnl"><div class="pk"><span class="m">Tubo empotrado</span><b>${t ? 'Ø ' + t + ' mm' : '—'}</b><span class="m">${d.n} × ${nfc(+d.s)} mm²</span></div></div>
 <table style="width:100%;margin-top:10px;border-collapse:collapse;font-size:14px"><tr><th style="text-align:left">mm²</th>${[1, 2, 3, 4, 5].map(n => `<th>${n}</th>`).join('')}</tr>${Object.entries(
   C_TUBO
 )
   .map(
     ([s, L]) =>
       `<tr${+s === +d.s ? ' style="font-weight:700;color:#38bdf8"' : ''}><td>${nfc(+s)}</td>${L.map(v => `<td style="text-align:center">${v}</td>`).join('')}</tr>`
   )
   .join('')}</table>${cBtns('tub')}`;
}
const cTubTxt = () => {
  const d = cTubD();
  return `Tubo empotrado para ${d.n} conductores de ${nfc(+d.s)} mm²: Ø ${cTubo(+d.s, +d.n)} mm como mínimo (ITC-BT-21, tabla 5).`;
};
function rCTub() {
  const d = cTubD();
  return `<h3>🧵 Tubo</h3><div class="card" data-cf="tub">${cSel(
    's',
    'Sección de los conductores',
    Object.keys(C_TUBO).map(x => [x, nfc(+x) + ' mm²']),
    d.s
  )}${cSel(
    'n',
    'Número de conductores (contando tierra)',
    [1, 2, 3, 4, 5].map(n => [n, n]),
    d.n
  )}</div>
 <div class="card" id="cres">${cTubRes()}</div><p class="m">ITC-BT-21, tabla 5: diámetro exterior mínimo de tubos en canalizaciones empotradas.</p>`;
}

/* ===== común: campos, botones, guardar en la obra ===== */
const cNum = (k, l, v) =>
  `<label>${esc(l)}</label><input type="number" inputmode="decimal" step="any" data-c="${k}" value="${esc(v ?? '')}" style="display:block;width:100%;box-sizing:border-box">`;
const cSel = (k, l, o, v) =>
  `<label>${esc(l)}</label><select data-c="${k}" style="display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;text-overflow:ellipsis">${o.map(([a, b]) => `<option value="${esc(a)}"${String(a) === String(v) ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
const cBtns = k =>
  `<div class="row" style="margin-top:10px"><span><button class="btn" data-cc="${k}">📋 Copiar</button><button class="btn" data-cw="${k}">💬 WhatsApp</button></span><button class="btn p" data-cs="${k}">💾 Guardar en una obra</button></div>`;
const CK = {
  sec: {
    n: 'Sección de cable',
    ic: '📏',
    r: rCSec,
    res: cSecRes,
    txt: () => cSecTxt(cSecCalc(), cSecD()),
    d: cSecD,
    sub: 'Calentamiento, caída de tensión y protección'
  },
  fas: {
    n: 'Compensador de fases',
    ic: '⚖️',
    r: rCFas,
    res: cFasRes,
    txt: cFasTxt,
    d: cFasD,
    sub: 'Repartir cargas o corregir con la pinza'
  },
  pot: {
    n: 'Potencia y corriente',
    ic: '🔌',
    r: rCPot,
    res: cPotRes,
    txt: cPotTxt,
    d: cPotD,
    sub: 'kW, A y kVA'
  },
  prev: {
    n: 'Previsión de cargas',
    ic: '🏢',
    r: rCPrev,
    res: cPrevRes,
    txt: cPrevTxt,
    d: cPrevD,
    sub: 'Viviendas, locales y garaje (ITC-BT-10)'
  },
  tie: {
    n: 'Diferencial y tierra',
    ic: '🌍',
    r: rCTie,
    res: cTieRes,
    txt: cTieTxt,
    d: cTieD,
    sub: '¿Cumple la tierra? ¿Cuántas picas?'
  },
  icc: {
    n: 'Cortocircuito',
    ic: '⚡',
    r: rCIcc,
    res: cIccRes,
    txt: cIccTxt,
    d: cIccD,
    sub: 'Al final de la línea y curva del magnetotérmico'
  },
  tub: {
    n: 'Tubo',
    ic: '🧵',
    r: rCTub,
    res: cTubRes,
    txt: cTubTxt,
    d: cTubD,
    sub: 'Diámetro según sección y conductores'
  }
};
let calcK = null;
function rCalc() {
  if (calcK && CK[calcK])
    return `<button class="lnk" onclick="calcK=null;render()" style="color:#38bdf8;padding:0 0 8px">← Todas las calculadoras</button><div id="calc">${CK[calcK].r()}</div>`;
  const T = ([k, x]) => tileA(`calcK='${k}';render();window.scrollTo(0,0)`, x.ic, x.n, x.sub),
    E = Object.entries(CK);
  return `<h3>🧮 Calculadoras</h3><div class="hg">${E.filter(([, x]) => !x.g)
    .map(T)
    .join('')}</div>${
    E.some(([, x]) => x.g === 'r')
      ? `<h3 style="margin-top:18px">📘 Comprobaciones del REBT</h3><div class="hg">${E.filter(
          ([, x]) => x.g === 'r'
        )
          .map(T)
          .join('')}</div>`
      : ''
  }<p class="m">Cada calculadora recuerda los últimos datos que pusiste. El resultado lo puedes copiar, mandar por WhatsApp o guardar en una obra.</p>`;
}
function calcUpd() {
  const el = $('cres');
  if (el && calcK) el.innerHTML = CK[calcK].res();
  csSave();
}
document.addEventListener('input', e => {
  const t = e.target;
  if (tab !== 'calc' || !calcK || !t.closest('#calc')) return;
  const d = CK[calcK].d();
  if (t.dataset.c) {
    d[t.dataset.c] = t.value;
    if (
      t.tagName === 'SELECT' &&
      ['sis', 'modo', 'met', 'gar', 'de', ...(CK[calcK].rr || [])].includes(t.dataset.c)
    ) {
      csSave();
      return render();
    }
    calcUpd();
  } else if (t.dataset.li != null) {
    const x = d.L[+t.dataset.li],
      lk = t.dataset.lk;
    if (x) {
      x[lk] = ['n', ...(CK[calcK].tk || [])].includes(lk) ? t.value : t.value === '' ? '' : +t.value || 0;
      if (t.tagName === 'SELECT' && (CK[calcK].rrl || []).includes(lk)) {
        csSave();
        return render();
      }
      calcUpd();
    }
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (
    tab === 'calc' &&
    calcK &&
    t.closest('#calc') &&
    (t.dataset.c === 'gar' || (t.type === 'checkbox' && t.dataset.c))
  ) {
    if (t.type === 'checkbox') {
      CK[calcK].d()[t.dataset.c] = t.checked ? 1 : 0;
    }
    csSave();
    render();
  }
});
document.addEventListener('click', e => {
  if (tab !== 'calc' || !calcK) return;
  const b = e.target.closest('button');
  if (!b || !b.closest('#calc')) return;
  const d = CK[calcK].d();
  if (b.dataset.cm) {
    d.m = b.dataset.cm;
    csSave();
    render();
  } else if (b.dataset.ladd) {
    d.L.push(CK[calcK].nuevo ? CK[calcK].nuevo(b.dataset.ladd) : { n: '', w: '', t: 0 });
    csSave();
    render();
    const i = document.querySelectorAll('#calc [data-lk="n"]');
    i[i.length - 1] && i[i.length - 1].focus();
  } else if (b.dataset.ldel != null) {
    d.L.splice(+b.dataset.ldel, 1);
    csSave();
    render();
  } else if (b.dataset.cc) {
    const t = CK[b.dataset.cc].txt();
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      () => toast('Copiado'),
      () => toast('No se ha podido copiar', 1)
    );
  } else if (b.dataset.cw)
    window.open('https://wa.me/?text=' + encodeURIComponent(CK[b.dataset.cw].txt()), '_blank');
  else if (b.dataset.cs) calcGuardar(b.dataset.cs);
});
function calcGuardar(k) {
  const O = S.obras
      .filter(o => o.estado !== 'Terminada')
      .concat(S.obras.filter(o => o.estado === 'Terminada')),
    txt = CK[k].txt();
  if (!O.length) return toast('No tienes obras todavía', 1);
  form(
    'Guardar «' + CK[k].n + '» en una obra',
    [
      {
        k: 'o',
        l: 'Obra',
        o: O.map(o => [
          o.id,
          o.nombre + (o.desc ? ' · ' + o.desc : '') + (o.estado === 'Terminada' ? ' (terminada)' : '')
        ])
      },
      { k: 'tit', l: 'Para qué es (ej: línea al garaje, cuadro de la nave)', v: CK[k].n }
    ],
    d => {
      CALS().push({ id: uid(), obra: +d.o, k, tit: d.tit || CK[k].n, txt, f: lhoy() });
      setTimeout(() => toast('Guardado en la obra'));
    }
  );
}
const delCalc = id =>
  ask('¿Borrar este cálculo de la obra?', () => (S.calcs = CALS().filter(x => x.id != id)));
function calcObra(o) {
  const L = CALS().filter(x => x.obra == o.id),
    ins =
      o.insp && typeof inspSig === 'function'
        ? `<div class="ln" style="align-items:center"><span>📋 Inspección periódica cada ${o.insp.a} años<br><span class="m">Última: ${esc(fD(o.insp.f))} · próxima: <b>${esc(fD(inspSig(o)))}</b></span></span><span><button class="btn" onclick="inspHecha(${o.id})">Hecha</button><button class="btn ko" aria-label="Quitar aviso" onclick="inspQuitar(${o.id})">🗑️</button></span></div>`
        : '';
  if (!L.length) return ins;
  return (
    ins +
    `<details class="chk"${ABR.has('k' + o.id) ? ' open' : ''} ontoggle="togDet('k${o.id}',this.open)"><summary>🧮 Cálculos · ${L.length}</summary>${L.map(x => `<div class="ln" style="align-items:flex-start"><span>${(CK[x.k] || {}).ic || '🧮'} <b>${esc(x.tit)}</b> <span class="m">${esc(fD(x.f))}</span><br><span class="m" style="white-space:pre-line">${esc(x.txt)}</span></span><span><button class="btn ko" aria-label="Borrar cálculo" onclick="delCalc(${x.id})">🗑️</button></span></div>`).join('')}</details>`
  );
}
