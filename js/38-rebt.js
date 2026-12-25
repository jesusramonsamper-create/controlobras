/* ---------- comprobaciones del REBT (RD 842/2002, texto consolidado del BOE) ----------
   Se registran en CK (calculadoras) con g:'r'. Orientativas: el texto que manda es el del BOE. */
const cChk = (k, l, v) =>
  `<label style="display:flex;gap:10px;align-items:center;margin:10px 0 0;cursor:pointer"><input type="checkbox" data-c="${k}"${+v ? ' checked' : ''} style="width:22px;height:22px;flex-shrink:0;margin:0">${esc(l)}</label>`;
const rOK = (ok, t) =>
  `<div class="ln"><span>${ok === true ? '✅' : ok === false ? '❌' : 'ℹ️'} ${t}</span></div>`;

/* ===== 1 y 2. ¿Proyecto o memoria técnica? (ITC-BT-04) · Inspecciones (ITC-BT-05) ===== */
/* p: potencia (kW) a partir de la cual precisa proyecto (0 = siempre, null = nunca por sí sola); i: regla de inspección inicial */
const R04 = [
  ['viv', 'Vivienda unifamiliar', { p: 50 }],
  [
    'edif',
    'Edificio de viviendas, locales comerciales u oficinas (no de pública concurrencia)',
    { p: 100, cgp: 1, com: 1 }
  ],
  ['otro', 'Vivienda en bloque, local u oficina suelta (no de pública concurrencia)', { p: null }],
  ['ind', 'Industria en general', { p: 20, ii: 'ind' }],
  [
    'hum',
    'Local húmedo, polvoriento o con riesgo de corrosión; bombas de extracción o elevación de agua',
    { p: 10 }
  ],
  ['moj', 'Local mojado', { p: 10, ii: 25 }],
  ['gen', 'Generadores y convertidores; conductores aislados para caldeo (no en viviendas)', { p: 10 }],
  ['temp', 'Instalación temporal: maquinaria de obra, locales o emplazamientos abiertos', { p: 50 }],
  ['garF', 'Aparcamiento con ventilación forzada', { p: 0, gar: 1 }],
  ['garN', 'Aparcamiento con ventilación natural', { p: 'pl', gar: 1 }],
  ['pc', 'Local de pública concurrencia', { p: 0, ii: 0 }],
  [
    'esp',
    'Ascensores y montacargas, rótulos luminosos, cercas eléctricas, tensiones especiales, redes de distribución, líneas BT con apoyos comunes con AT',
    { p: 0 }
  ],
  ['ext', 'Alumbrado exterior', { p: 5, ii: 5 }],
  ['ries', 'Local con riesgo de incendio o explosión (no aparcamiento)', { p: 0, cl: 1 }],
  ['quir', 'Quirófanos y salas de intervención', { p: 0, ii: 0 }],
  ['pisc', 'Piscina', { p: 5, ii: 10 }],
  ['fuen', 'Fuente', { p: 5 }],
  ['ve', 'Recarga de vehículo eléctrico', { ve: 1 }]
];
const cDocD = () =>
  (CS.doc = Object.assign({ t: 'viv', P: '', pl: '', clI: 0, ext: 0, m4: 0, exi: 0 }, CS.doc || {}));
function cDocCalc(d = cDocD()) {
  const T = R04.find(x => x[0] === d.t) || R04[0],
    c = T[2],
    P = +d.P || 0,
    pl = +d.pl || 0,
    why = [];
  let pro = false,
    ins = false,
    per = 0;
  if (c.ve) {
    if (+d.m4) {
      pro = true;
      why.push('estación con modo de carga 4: siempre proyecto');
    } else if (+d.ext && P > 10) {
      pro = true;
      why.push('recarga en el exterior de más de 10 kW');
    } else if (P > 50) {
      pro = true;
      why.push('más de 50 kW');
    }
    if (!+d.m4 && +d.exi && !(P > 50 || (+d.ext && P > 10))) pro = false;
    ins = pro;
    if (ins) why.push('las estaciones de recarga que necesitan proyecto llevan inspección inicial');
  } else if (c.p === 0) {
    pro = true;
    why.push('siempre necesita proyecto, sea cual sea la potencia');
  } else if (c.p === 'pl') {
    pro = pl > 5;
    why.push(pl > 5 ? 'más de 5 plazas' : '5 plazas o menos');
  } else if (c.p != null) {
    pro = P > c.p;
    why.push(`proyecto a partir de ${nfc(c.p)} kW${c.cgp ? ' por caja general de protección' : ''}`);
  }
  if (c.ii === 'ind') ins = pro && P > 100;
  else if (c.ii === 0) ins = true;
  else if (typeof c.ii === 'number') ins = P > c.ii;
  if (c.gar || c.cl) {
    ins = !!+d.clI && !(c.gar && pl < 25);
  }
  if (ins) per = 5;
  else if (c.com && P > 100) per = 10;
  return { T, pro, ins, per, why };
}
function cDocRes() {
  const d = cDocD(),
    r = cDocCalc(d),
    c = r.T[2];
  return `<div class="pnl"><div class="pk"><span class="m">Documentación</span><b style="color:${r.pro ? '#fbbf24' : '#34d399'}">${r.pro ? 'Proyecto' : 'Memoria técnica'}</b><span class="m">${r.pro ? 'firmado por técnico competente' : 'de diseño (MTD)'}</span></div>
 <div class="pk"><span class="m">Inspección inicial</span><b style="color:${r.ins ? '#fbbf24' : '#34d399'}">${r.ins ? 'Sí' : 'No'}</b><span class="m">${r.ins ? 'por un organismo de control' : 'no hace falta OCA'}</span></div>
 <div class="pk"><span class="m">Inspección periódica</span><b>${r.per ? 'Cada ' + r.per + ' años' : 'No'}</b><span class="m">${r.per === 10 ? 'zonas comunes' : r.per ? 'por OCA' : ''}</span></div></div>
 <p class="m" style="margin:8px 0">${esc(r.T[1])}: ${r.why.join('; ')}.${c.gar || c.cl ? ` La inspección se pide a los locales con riesgo de incendio o explosión de <b>clase I</b>${c.gar ? ' (en aparcamientos, solo si tienen 25 plazas o más)' : ''}.` : ''}${c.com ? ' La revisión cada 10 años es para las zonas comunes de edificios de viviendas de más de 100 kW instalados en total.' : ''}</p>
 <p class="m" style="margin:0 0 8px">Para <b>ampliaciones</b>: necesitan proyecto si la instalación pasa del límite con la ampliación, si las ampliaciones superan el 50 % de la potencia del proyecto original, o si son de locales húmedos o mojados, aparcamientos, pública concurrencia, riesgo de incendio, quirófanos o instalaciones especiales. Si la instalación encaja en varios grupos, manda el más exigente.</p>
 ${r.per ? `<button class="btn ok" data-insp="${r.per}" style="width:100%;margin-bottom:8px">📅 Avisarme de la inspección de una obra</button>` : ''}${cBtns('doc')}`;
}
const cDocTxt = () => {
  const d = cDocD(),
    r = cDocCalc(d);
  return `${r.T[1]}${+d.P ? ', ' + nfc(+d.P) + ' kW' : ''}${+d.pl ? ', ' + d.pl + ' plazas' : ''}: ${r.pro ? 'necesita PROYECTO' : 'basta con memoria técnica de diseño'} (ITC-BT-04). Inspección inicial por OCA: ${r.ins ? 'sí' : 'no'}${r.per ? `; inspección periódica cada ${r.per} años` : ''} (ITC-BT-05).`;
};
function rCDoc() {
  const d = cDocD(),
    c = (R04.find(x => x[0] === d.t) || R04[0])[2];
  return `<h3>📑 ¿Proyecto o memoria? · Inspecciones</h3><div class="card" data-cf="doc">${cSel(
    't',
    'Tipo de instalación',
    R04.map(x => [x[0], x[1]]),
    d.t
  )}
 ${c.p === 'pl' || c.gar ? cNum('pl', 'Plazas de aparcamiento', d.pl) : ''}${(c.p !== 'pl' && c.p !== 0) || c.ve ? cNum('P', 'Potencia prevista (kW)', d.P) : ''}
 ${c.gar || c.cl ? cChk('clI', 'Está clasificado como local con riesgo de incendio o explosión de clase I', d.clI) : ''}
 ${c.ve ? cChk('ext', 'La recarga está en el exterior', d.ext) + cChk('m4', 'Hay estaciones de carga rápida (modo 4)', d.m4) + cChk('exi', 'Va en el garaje de un edificio de viviendas que ya existe', d.exi) : ''}</div>
 <div class="card" id="cres">${cDocRes()}</div><p class="m">ITC-BT-04 (apartado 3) y ITC-BT-05 (apartado 4), texto consolidado del BOE. La potencia es la prevista según la ITC-BT-10.</p>`;
}
/* aviso de inspección periódica en una obra: o.insp={a:años,f:última} */
function inspObra(a) {
  const O = S.obras;
  if (!O.length) return toast('No tienes obras todavía', 1);
  form(
    'Aviso de inspección periódica',
    [
      { k: 'o', l: 'Obra', o: O.map(o => [o.id, o.nombre + (o.desc ? ' · ' + o.desc : '')]) },
      { k: 'f', l: 'Fecha de la última inspección (o de la puesta en marcha)', t: 'date', v: lhoy(), r: 1 },
      {
        k: 'a',
        l: 'Cada',
        o: [
          [5, '5 años'],
          [10, '10 años']
        ],
        v: a
      }
    ],
    d => {
      const o = obra(+d.o);
      if (!o || !d.f) return false;
      o.insp = { a: +d.a, f: d.f };
      setTimeout(() => toast('Te avisará en Inicio 3 meses antes del ' + fD(addM(d.f, +d.a * 12))));
    }
  );
}
const inspSig = o => (o.insp && o.insp.f ? addM(o.insp.f, o.insp.a * 12) : '');
const inspAv = () => {
  const td = lhoy();
  return S.obras.filter(o => o.insp && dd(td, inspSig(o)) <= 90);
};
function inspHecha(id) {
  const o = obra(id);
  if (!o) return;
  form('Inspección hecha', [{ k: 'f', l: 'Fecha de la inspección', t: 'date', v: lhoy(), r: 1 }], d => {
    o.insp.f = d.f;
  });
}
const inspQuitar = id =>
  ask('¿Quitar el aviso de inspección de esta obra?', () => {
    delete obra(id).insp;
  });

/* ===== 3. Vivienda (ITC-BT-25) ===== */
const R25E = [
  ['vest', 'Vestíbulo'],
  ['salon', 'Salón o sala de estar'],
  ['dorm', 'Dormitorio'],
  ['bano', 'Baño o aseo'],
  ['pas', 'Pasillo o distribuidor'],
  ['coc', 'Cocina'],
  ['terr', 'Terraza o vestidor'],
  ['gar', 'Garaje']
];
const R25C = {
  C1: ['Iluminación', 10, 1.5, 16, 30],
  C2: ['Tomas de uso general', 16, 2.5, 20, 20],
  C3: ['Cocina y horno', 25, 6, 25, 2],
  C4: ['Lavadora, lavavajillas y termo', 20, 4, 20, 3],
  C5: ['Baño y bases auxiliares de cocina', 16, 2.5, 20, 6],
  C6: ['Adicional de iluminación (por cada 30 puntos de luz)', 10, 1.5, 16, 30],
  C7: ['Adicional de tomas (por cada 20 tomas o más de 160 m²)', 16, 2.5, 20, 20],
  C8: ['Calefacción', 25, 6, 25, 0],
  C9: ['Aire acondicionado', 25, 6, 25, 0],
  C10: ['Secadora', 16, 2.5, 20, 1],
  C11: ['Automatización, gestión de energía y seguridad', 10, 1.5, 16, 0],
  C12: ['Adicional de C3, C4 o C5', 0, 0, 0, 0],
  C13: ['Recarga de vehículo eléctrico (ITC-BT-52)', 0, 2.5, 20, 3]
};
const cVivD = () =>
  (CS.viv = Object.assign(
    {
      L: [
        { t: 'vest', m2: 4 },
        { t: 'salon', m2: 22 },
        { t: 'dorm', m2: 12 },
        { t: 'dorm', m2: 9 },
        { t: 'bano', m2: 5 },
        { t: 'pas', m2: 6 },
        { t: 'coc', m2: 10 }
      ],
      su: '',
      cal: 0,
      aa: 0,
      sec: 0,
      aut: 0,
      ve: 0
    },
    CS.viv || {}
  ));
function cVivEst(e, d) {
  const S2 = +e.m2 || 0,
    dos = S2 > 10 ? 2 : 1,
    x = { luz: 0, int: 0, c2: 0, c5: 0, c3: 0, c4: 0, c8: 0, c9: 0, c10: 0, c13: 0, tim: 0 };
  switch (e.t) {
    case 'vest':
      x.luz = 1;
      x.int = 1;
      x.c2 = 1;
      break;
    case 'salon':
    case 'dorm':
      x.luz = dos;
      x.int = dos;
      x.c2 = Math.max(3, Math.ceil(S2 / 6));
      x.c8 = +d.cal;
      x.c9 = +d.aa;
      break;
    case 'bano':
      x.luz = 1;
      x.int = 1;
      x.c5 = 1;
      x.c8 = +d.cal;
      break;
    case 'pas':
      x.luz = Math.max(1, Math.ceil(S2 / 5));
      x.int = 2;
      x.c2 = S2 > 5 ? 2 : 1;
      x.c8 = +d.cal;
      break;
    case 'coc':
      x.luz = dos;
      x.int = dos;
      x.c2 = 2;
      x.c3 = 1;
      x.c4 = 3;
      x.c5 = 3;
      x.c8 = +d.cal;
      x.c10 = +d.sec;
      break;
    case 'terr':
      x.luz = dos;
      x.int = dos;
      break;
    case 'gar':
      x.luz = dos;
      x.int = dos;
      x.c2 = dos;
      x.c13 = +d.ve;
      break;
  }
  return x;
}
function cVivCalc(d = cVivD()) {
  const E = d.L.map(e => ({ e, x: cVivEst(e, d) })),
    T = {};
  E.forEach(({ x }) => Object.entries(x).forEach(([k, v]) => (T[k] = (T[k] || 0) + v)));
  T.tim = 1;
  const su = +d.su || d.L.reduce((a, e) => a + (+e.m2 || 0), 0),
    nC1 = Math.max(1, Math.ceil(T.luz / 30)),
    nC2 = Math.max(1, Math.ceil(T.c2 / 20)),
    n7 = Math.max(nC2 - 1, su > 160 ? 1 : 0);
  const C = [
    ['C1', 1],
    ['C2', 1],
    ['C3', 1],
    ['C4', 1],
    ['C5', 1]
  ];
  if (nC1 > 1) C.push(['C6', nC1 - 1]);
  if (n7) C.push(['C7', n7]);
  if (+d.cal) C.push(['C8', 1]);
  if (+d.aa) C.push(['C9', 1]);
  if (+d.sec) C.push(['C10', 1]);
  if (+d.aut) C.push(['C11', 1]);
  if (T.c5 > 6) C.push(['C12', Math.ceil(T.c5 / 6) - 1]);
  if (+d.ve) C.push(['C13', 1]);
  const why = [];
  if (su > 160) why.push('más de 160 m² útiles');
  if (+d.cal) why.push('calefacción eléctrica');
  if (+d.aa) why.push('aire acondicionado');
  if (+d.aut) why.push('automatización');
  if (+d.ve) why.push('recarga de vehículo (unifamiliar)');
  if (+d.sec) why.push('secadora con circuito propio');
  if (nC1 > 1) why.push('más de 30 puntos de luz');
  if (nC2 > 1) why.push('más de 20 tomas de uso general');
  if (T.c5 > 6) why.push('más de 6 tomas en baños y cocina');
  const nc = C.reduce((a, [, n]) => a + n, 0);
  return { E, T, su, C, el: why.length > 0, why, nc, ndif: Math.ceil(nc / 5) };
}
function cVivRes() {
  const d = cVivD(),
    r = cVivCalc(d),
    nm = k => (R25E.find(x => x[0] === k) || ['', ''])[1];
  return `<div class="pnl"><div class="pk"><span class="m">Electrificación</span><b style="color:${r.el ? '#fbbf24' : '#34d399'}">${r.el ? 'Elevada' : 'Básica'}</b><span class="m">${r.el ? 'IGA según la capacidad (lo normal 40 A)' : '5.750 W · IGA 25 A'}</span></div><div class="pk"><span class="m">Circuitos</span><b>${r.nc}</b><span class="m">${pl(r.ndif, 'diferencial', 'diferenciales')} de 30 mA como mínimo</span></div></div>
 ${r.el ? `<p class="m" style="margin:8px 0">Es elevada por: ${r.why.join(', ')}.</p>` : ''}
 <b>Circuitos</b>${r.C.map(([k, n]) => {
   const c = R25C[k];
   return `<div class="ln"><span><b>${k}</b>${n > 1 ? ' × ' + n : ''} ${esc(c[0])}</span><span class="m" style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${c[1] ? c[1] + ' A · ' : ''}${c[2] ? nfc(c[2]) + ' mm²' : ''}${c[3] ? ' · Ø' + c[3] : ''}</span></div>`;
 }).join('')}
 <b style="display:block;margin-top:10px">Puntos mínimos por estancia</b>${r.E.map(({ e, x }) => `<div class="ln"><span>${esc(nm(e.t))}${+e.m2 ? ` <span class="m">${nfc(+e.m2)} ${e.t === 'pas' ? 'm' : 'm²'}</span>` : ''}</span><span class="m" style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${[x.luz && pl(x.luz, 'punto de luz', 'puntos de luz'), x.c2 && x.c2 + ' C2', x.c5 && x.c5 + ' C5', x.c3 && '1 C3', x.c4 && '3 C4', x.c8 && '1 calef.', x.c9 && '1 aire', x.c10 && '1 secadora', x.c13 && '1 recarga'].filter(Boolean).join(' · ')}</span></div>`).join('')}
 <div class="ln"><b>Total</b><span style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${r.T.luz} puntos de luz · ${r.T.c2} tomas C2 · ${r.T.c5} tomas C5 · timbre</span></div>
 <p class="m" style="margin:8px 0">Salón y dormitorios: 1 toma cada 6 m² (mínimo 3); la toma múltiple de la tele cuenta como una. Las 3 tomas C5 de cocina van encima de la encimera, a más de 0,5 m del fregadero y de la placa. En los pasillos, interruptor o conmutador en cada acceso.</p>${cBtns('viv')}`;
}
const cVivTxt = () => {
  const r = cVivCalc();
  return `Vivienda (ITC-BT-25), ${nfc(r.su)} m²: electrificación ${r.el ? 'ELEVADA (' + r.why.join(', ') + ')' : 'básica'}. Circuitos: ${r.C.map(([k, n]) => k + (n > 1 ? '×' + n : '')).join(', ')} (${r.nc} circuitos, ${r.ndif} diferenciales mínimo). Puntos: ${r.T.luz} de luz, ${r.T.c2} tomas C2, ${r.T.c5} tomas C5.`;
};
function rCViv() {
  const d = cVivD();
  return `<h3>🏠 Vivienda (ITC-BT-25)</h3><div class="card" data-cf="viv"><p class="m" style="margin-top:0">Añade las estancias con su superficie (en pasillos, la longitud en metros).</p>
 ${d.L.map((e, i) => `<div style="display:flex;gap:6px;align-items:center;margin:6px 0"><select data-li="${i}" data-lk="t" aria-label="Estancia" style="flex:2;min-width:0;margin:0">${R25E.map(([k, n]) => `<option value="${k}"${k === e.t ? ' selected' : ''}>${n}</option>`).join('')}</select><input data-li="${i}" data-lk="m2" type="number" inputmode="decimal" value="${esc(e.m2)}" placeholder="${e.t === 'pas' ? 'm' : 'm²'}" aria-label="Superficie" style="flex:1;min-width:0;margin:0"><button class="btn ko" data-ldel="${i}" aria-label="Quitar">✕</button></div>`).join('')}
 <button class="btn" data-ladd="1" style="width:100%;margin-top:6px">+ Estancia</button>
 ${cNum('su', 'Superficie útil total (m²) · vacío = suma de las estancias', d.su)}${cChk('cal', 'Calefacción eléctrica', d.cal)}${cChk('aa', 'Aire acondicionado', d.aa)}${cChk('sec', 'Secadora con su toma', d.sec)}${cChk('aut', 'Automatización, gestión de energía o seguridad', d.aut)}${cChk('ve', 'Plaza para recargar un coche eléctrico', d.ve)}</div>
 <div class="card" id="cres">${cVivRes()}</div><p class="m">ITC-BT-25, tablas 1 y 2, e ITC-BT-10. Son mínimos: puedes poner más.</p>`;
}

/* ===== 4. Baños (ITC-BT-27) ===== */
const R27V = [
  {
    n: 'Volumen 0',
    dim: 'El interior de la bañera o del plato de ducha. Ducha sin plato: hasta 5 cm del suelo, en un radio de 0,6 m del rociador fijo (1,2 m si es de mano).',
    ip: 'IPX7',
    cab: 'Solo el necesario para los aparatos fijos de este volumen.',
    mec: 'Ninguno.',
    ap: 'Solo aparatos hechos para ir en el volumen 0.'
  },
  {
    n: 'Volumen 1',
    dim: 'Encima de la bañera o ducha, hasta 2,25 m del suelo (ducha sin plato: radio de 0,6 m o 1,2 m).',
    ip: 'IPX4 (IPX5 en hidromasaje y en baños comunes con chorros de limpieza)',
    cab: 'Solo el de los aparatos fijos de los volúmenes 0 y 1.',
    mec: 'Ninguno, salvo interruptores de circuitos MBTS a 12 V CA o 30 V CC con la fuente fuera de los volúmenes 0, 1 y 2.',
    ap: 'Aparatos a MBTS de 12 V CA o 30 V CC. Termo o calentador, bomba de ducha e hidromasaje que cumplan su norma, con diferencial de 30 mA.'
  },
  {
    n: 'Volumen 2',
    dim: 'Franja de 0,6 m alrededor del volumen 1, hasta 2,25 m (si el techo es más alto, hasta el techo o 3 m).',
    ip: 'IPX4 (IPX5 en baños comunes con chorros de limpieza)',
    cab: 'Solo el de los aparatos fijos de los volúmenes 0, 1 y 2, y del volumen 3 bajo la bañera.',
    mec: 'Ninguno, salvo interruptores o bases MBTS con la fuente fuera de los volúmenes 0, 1 y 2, y bloques de alimentación de afeitadoras (UNE-EN 61558-2-5).',
    ap: 'Todo lo del volumen 1. Luminarias, ventiladores, calefactores e hidromasaje móvil que cumplan su norma, con diferencial de 30 mA.'
  },
  {
    n: 'Volumen 3',
    dim: 'Franja de 2,4 m más allá del volumen 2, hasta 2,25 m (o hasta el techo o 3 m). También el hueco bajo la bañera que solo se abre con herramienta.',
    ip: 'Sin mínimo especial (IPX5 en baños comunes con chorros de limpieza)',
    cab: 'Solo el de los aparatos fijos de los volúmenes 0 a 3.',
    mec: 'Bases solo con transformador de aislamiento, MBTS o diferencial de 30 mA.',
    ap: 'Con transformador de aislamiento, MBTS o diferencial de 30 mA.'
  }
];
/* qué se puede poner en cada volumen: [V0,V1,V2,V3] → true, false o texto de condición */
const R27A = [
  [
    'Enchufe (base de 230 V)',
    [0, 0, 'Solo bases MBTS o el bloque de afeitadora', 'Sí, con diferencial de 30 mA']
  ],
  [
    'Interruptor de 230 V',
    [
      0,
      'Solo interruptores MBTS 12 V (fuente fuera)',
      'Solo interruptores MBTS (fuente fuera)',
      'Sí, con diferencial de 30 mA'
    ]
  ],
  [
    'Luminaria de 230 V',
    [0, 'Solo a MBTS 12 V', 'Sí, con diferencial de 30 mA', 'Sí, con diferencial de 30 mA']
  ],
  [
    'Termo o calentador',
    [0, 'Sí, con diferencial de 30 mA', 'Sí, con diferencial de 30 mA', 'Sí, con diferencial de 30 mA']
  ],
  [
    'Extractor o ventilador de 230 V',
    [0, 'Solo a MBTS 12 V', 'Sí, con diferencial de 30 mA', 'Sí, con diferencial de 30 mA']
  ],
  [
    'Calefactor o toallero de 230 V',
    [0, 'Solo a MBTS 12 V', 'Sí, con diferencial de 30 mA', 'Sí, con diferencial de 30 mA']
  ],
  [
    'Bañera de hidromasaje',
    [0, 'Sí, con diferencial de 30 mA (IPX5)', 'Sí, con diferencial de 30 mA', 'Sí, con diferencial de 30 mA']
  ],
  ['Bloque de afeitadora', [0, 0, 'Sí (UNE-EN 61558-2-5)', 'Sí']]
];
const cBanD = () => (CS.ban = Object.assign({ v: 2 }, CS.ban || {}));
function cBanRes() {
  const d = cBanD(),
    v = +d.v,
    V = R27V[v],
    c = x => (x === 0 ? '<b style="color:#fb7185">No</b>' : `<span style="color:#34d399">${esc(x)}</span>`);
  return `<b style="font-size:17px">${V.n}</b><p class="m" style="margin:4px 0 8px">${esc(V.dim)}</p>
 <div class="ln"><span>Grado de protección</span><b style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${esc(V.ip)}</b></div><div class="ln"><span>Cables</span><span class="m" style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${esc(V.cab)}</span></div><div class="ln"><span>Mecanismos</span><span class="m" style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${esc(V.mec)}</span></div><div class="ln"><span>Aparatos fijos</span><span class="m" style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${esc(V.ap)}</span></div>
 <b style="display:block;margin-top:10px">¿Lo puedo poner aquí?</b>${R27A.map(([n, a]) => `<div class="ln"><span>${esc(n)}</span><span style="text-align:right;max-width:62%;min-width:0;overflow-wrap:anywhere">${c(a[v])}</span></div>`).join('')}
 <p class="m" style="margin:8px 0">En los volúmenes 1, 2 y 3 hay que hacer la conexión equipotencial suplementaria (tuberías, bañera metálica…). Las mamparas y los falsos techos no separan volúmenes. Encima del rociador fijo basta IPX2 para los mecanismos permitidos. Fuera de los volúmenes, lo normal de la vivienda (enchufe del baño en el C5).</p>${cBtns('ban')}`;
}
const cBanTxt = () => {
  const v = +cBanD().v,
    V = R27V[v];
  return `${V.n} (ITC-BT-27): ${V.dim} IP: ${V.ip}. Mecanismos: ${V.mec} Aparatos: ${V.ap}`;
};
function rCBan() {
  const d = cBanD();
  return `<h3>🛁 Baños (ITC-BT-27)</h3><div class="card" data-cf="ban"><label>¿En qué volumen está?</label><div style="display:flex;gap:6px;flex-wrap:wrap">${R27V.map((x, i) => `<button class="btn${+d.v === i ? ' p' : ''}" data-bv="${i}" style="flex:1">${i}</button>`).join('')}</div>
 <svg viewBox="0 0 320 120" style="width:100%;margin-top:10px" aria-label="Esquema de volúmenes"><rect x="0" y="0" width="320" height="120" fill="none"/>${[
   [3, '#1e3a5f', 0, 320],
   [2, '#1e4d7a', 96, 128],
   [1, '#2563eb', 122, 76]
 ]
   .map(
     ([n, c, x, w]) =>
       `<rect x="${x}" y="20" width="${w}" height="80" fill="${c}" opacity="${+d.v === n ? 1 : 0.45}"/>`
   )
   .join(
     ''
   )}<rect x="130" y="80" width="60" height="20" fill="#60a5fa" opacity="${+d.v === 0 ? 1 : 0.6}"/><text x="160" y="94" font-size="10" text-anchor="middle" fill="#fff">0</text><text x="160" y="50" font-size="11" text-anchor="middle" fill="#fff">1</text><text x="109" y="50" font-size="11" text-anchor="middle" fill="#fff">2</text><text x="211" y="50" font-size="11" text-anchor="middle" fill="#fff">2</text><text x="48" y="50" font-size="11" text-anchor="middle" fill="#fff">3</text><text x="272" y="50" font-size="11" text-anchor="middle" fill="#fff">3</text><text x="160" y="14" font-size="9" text-anchor="middle" fill="#94a3b8">2,25 m</text><text x="109" y="114" font-size="8" text-anchor="middle" fill="#94a3b8">0,6 m</text><text x="48" y="114" font-size="8" text-anchor="middle" fill="#94a3b8">2,4 m</text></svg></div>
 <div class="card" id="cres">${cBanRes()}</div><p class="m">ITC-BT-27, apartado 2 y tabla 1. Vale también para locales y oficinas con ducha.</p>`;
}
document.addEventListener('click', e => {
  if (tab !== 'calc') return;
  const b = e.target.closest('button');
  if (!b || !b.closest('#calc')) return;
  if (b.dataset.bv != null) {
    cBanD().v = +b.dataset.bv;
    csSave();
    render();
  } else if (b.dataset.insp) inspObra(+b.dataset.insp);
});

/* ===== 5. Recarga de vehículo eléctrico (ITC-BT-52, RD 1053/2014) ===== */
const R52T1M = { 10: 2300, 16: 3680, 20: 4600, 32: 7360, 40: 9200 },
  R52T1T = { 16: [11085, 3], 20: [13856, 4], 32: [22170, 6], 40: [27713, 8] },
  R52T2 = { 16: [11085, 3], 32: [22170, 6], 50: [34641, 9], 63: [43647, 12] };
const R52U = [
  ['uni', 'Vivienda unifamiliar'],
  ['edif', 'Aparcamiento de un edificio de viviendas'],
  ['otr', 'Otro (empresa, aparcamiento público, vía pública…)']
];
const cVeD = () =>
  (CS.ve = Object.assign(
    { u: 'uni', sis: 'm', In: 32, L: 15, met: 'B1', ais: 'PVC', pl: '', spl: 0, ext: 0 },
    CS.ve || {}
  ));
function cVeCalc(d = cVeD()) {
  const tri = d.sis === 't',
    In = +d.In || 16,
    U = tri ? Math.sqrt(3) * 400 : 230;
  let P = r2(U * In),
    est = 1;
  if (d.u === 'uni') {
    if (!tri && R52T1M[In]) P = R52T1M[In];
    if (tri && R52T1T[In]) [P, est] = R52T1T[In];
  } else if (tri && R52T2[In]) [P, est] = R52T2[In];
  const sec = cSecCalc({
    sis: tri ? 't' : 'm',
    modo: 'I',
    I: In,
    cos: 1,
    L: +d.L || 0,
    met: d.met,
    ais: d.ais,
    T: 30,
    agr: 1,
    du: 5,
    In: String(In),
    neu: 1,
    viv: 0
  });
  const esq =
    d.u === 'uni'
      ? '4a: circuito exclusivo C13 desde el cuadro de la vivienda'
      : d.u === 'edif'
        ? 'Cualquiera: 1 (contador principal), 2 (contador común con la vivienda), 3 (contador propio) o 4 (circuito adicional)'
        : '1a, 1b, 1c, 3 o 4b';
  const toma =
    d.u === 'otr'
      ? In >= 63
        ? 'Tipo 2 a 63 A (modo 3) dentro de un SAVE'
        : 'Tipo 2 (UNE-EN 62196-2) en modo 3, dentro de un SAVE. No vale la base doméstica.'
      : P > 3700
        ? 'Tipo 2 (UNE-EN 62196-2) en modo 3, dentro de un SAVE (obligatorio por encima de 3,7 kW)'
        : 'Tipo 2 en modo 3, o base doméstica UNE 20315 de 10 A en modo 1 o 2';
  const pro = (+d.ext && P / 1000 > 10) || P / 1000 > 50;
  const pl = +d.pl || 0;
  return {
    tri,
    In,
    P,
    est,
    sec,
    esq,
    toma,
    pro,
    prevG: pl ? 3680 * Math.ceil(pl * 0.1) : 0,
    mono9: !tri && P > 9200
  };
}
function cVeRes() {
  const d = cVeD(),
    r = cVeCalc(d),
    s = r.sec && r.sec.best;
  return `<div class="pnl"><div class="pk"><span class="m">Potencia del circuito</span><b>${nfc(r.P / 1000)} kW</b><span class="m">${r.est > 1 ? 'hasta ' + r.est + ' estaciones' : '1 estación'}</span></div><div class="pk"><span class="m">Sección</span><b style="color:${s ? '#34d399' : '#fb7185'}">${s ? nfc(Math.max(2.5, s.s)) + ' mm²' : 'más de 50'}</b><span class="m">${s ? 'caída ' + nfc(s.du) + ' % (máx. 5 %)' : ''}</span></div></div>
 ${r.mono9 ? rOK(false, 'Un C13 monofásico no puede pasar de 9.200 W (40 A).') : ''}
 ${rOK(null, '<b>Esquema</b>: ' + r.esq)}${rOK(null, '<b>Diferencial</b> de 30 mA <b>clase A</b> como mínimo, uno para cada punto de conexión.')}${rOK(null, '<b>Magnetotérmico curva C</b> para el circuito de recarga' + (r.In <= 16 ? ' (en modo 1 o 2 con base doméstica: 10 A, o 16 A si el fabricante de la base lo garantiza)' : '') + '.')}
 ${rOK(null, '<b>Protección contra sobretensiones temporales y transitorias</b>: obligatoria en todos los circuitos de recarga.')}${rOK(null, '<b>Toma</b>: ' + r.toma + '.')}${rOK(null, 'Altura de tomas y conectores: <b>60 cm</b> sobre el suelo como mínimo' + (d.u === 'otr' ? ' y 120 cm como máximo si es de uso público' : '') + '.')}
 ${rOK(null, 'Cobre de 2,5 mm² como mínimo (aluminio solo fuera de viviendas, desde 4 mm²). Caída de tensión ≤ 5 % hasta el punto de recarga. Circuito exclusivo para la recarga. Con neutro TN, solo TN-S.')}
 ${d.u === 'uni' ? rOK(null, 'La vivienda pasa a <b>electrificación elevada</b> (ITC-BT-10) y el C13 lleva su <b>diferencial exclusivo</b> (ITC-BT-25).') : ''}
 ${d.u === 'edif' && r.prevG ? rOK(null, `Previsión del garaje (ITC-BT-10): 3.680 W × 10 % de ${d.pl} plazas = <b>${nfc(r.prevG, 0)} W</b>.`) : ''}${d.u !== 'uni' ? rOK(null, 'Esquemas colectivos con sistema de protección de la línea general (SPL): la recarga cuenta con simultaneidad 0,3; sin SPL, 1.') : ''}
 ${rOK(r.pro ? false : true, r.pro ? 'Necesita <b>proyecto</b> e inspección inicial (más de 50 kW, o más de 10 kW en el exterior).' : 'Con esta potencia basta la memoria técnica (salvo carga rápida en modo 4, que siempre lleva proyecto).')}${cBtns('ve')}`;
}
const cVeTxt = () => {
  const d = cVeD(),
    r = cVeCalc(d),
    s = r.sec && r.sec.best;
  return `Recarga VE (ITC-BT-52), ${(R52U.find(x => x[0] === d.u) || [])[1]}: ${r.tri ? 'trifásico' : 'monofásico'} ${r.In} A, ${nfc(r.P / 1000)} kW${s ? `, cable de ${nfc(Math.max(2.5, s.s))} mm² (caída ${nfc(s.du)} %)` : ''}. Esquema ${r.esq}. Diferencial 30 mA clase A por punto, magnetotérmico curva C, protección contra sobretensiones transitorias y temporales. Toma: ${r.toma}.`;
};
function rCVe() {
  const d = cVeD();
  return `<h3>🚗 Recarga de vehículo eléctrico (ITC-BT-52)</h3><div class="card" data-cf="ve">${cSel('u', 'Dónde', R52U, d.u)}${cSel(
    'sis',
    'Alimentación',
    [
      ['m', 'Monofásica 230 V'],
      ['t', 'Trifásica 400 V']
    ],
    d.sis
  )}${cSel(
    'In',
    'Calibre del circuito',
    (d.sis === 't' ? [16, 20, 32, 40, 50, 63] : [10, 16, 20, 32, 40]).map(x => [x, x + ' A']),
    d.In
  )}
 ${cNum('L', 'Longitud desde el cuadro (m)', d.L)}${cSel('met', 'Cómo va instalado', Object.entries(C_MET), d.met)}${cSel(
   'ais',
   'Cable',
   [
     ['PVC', 'PVC (70 °C)'],
     ['XLPE', 'XLPE (90 °C)']
   ],
   d.ais
 )}
 ${d.u === 'edif' ? cNum('pl', 'Plazas del garaje (para la previsión)', d.pl) : ''}${d.u !== 'uni' ? cChk('ext', 'Está en el exterior', d.ext) : ''}</div>
 <div class="card" id="cres">${cVeRes()}</div><p class="m">ITC-BT-52 (RD 1053/2014), tablas 1 a 3, e ITC-BT-10 e ITC-BT-25 modificadas.</p>`;
}

/* ===== 6. Locales de pública concurrencia (ITC-BT-28) ===== */
const R28T = [
  [
    'esp',
    'Espectáculos y ocio: cine, teatro, auditorio, pabellón, discoteca, sala de fiestas, salón de juego',
    0
  ],
  [
    'reu',
    'Reunión, trabajo o sanitario: bar, restaurante, hotel, museo, templo, hospital, guardería, residencia de mayores, estación, zonas comunes de centro comercial',
    0
  ],
  ['gar', 'Aparcamiento cerrado y cubierto', 5],
  [
    'c50',
    'Comercio, oficina con público, academia o colegio, consultorio, gimnasio, biblioteca, centro cultural, club',
    50
  ],
  ['otro', 'Cualquier otro local', 100]
];
const R28R = [
  ['', 'Ninguno de estos'],
  ['hosp', 'Hospital, clínica, ambulatorio o centro de salud'],
  ['est', 'Estación de viajeros o aeropuerto'],
  ['gsub', 'Aparcamiento subterráneo de más de 100 vehículos'],
  ['com', 'Comercio o agrupación de más de 2.000 m²'],
  ['dep', 'Estadio o pabellón deportivo']
];
const cPcD = () =>
  (CS.pc = Object.assign({ t: 'c50', su: '', oc: '', nv: '', res: '', lum: '' }, CS.pc || {}));
function cPcCalc(d = cPcD()) {
  const T = R28T.find(x => x[0] === d.t) || R28T[0],
    oc = +d.oc || Math.floor((+d.su || 0) / 0.8),
    nv = +d.nv || 0,
    lim = T[2];
  const es = lim === 0 ? true : d.t === 'gar' ? nv > 5 : oc > lim,
    res = !!d.res,
    soc = !res && (d.t === 'esp' || (d.t !== 'gar' && oc > 300));
  const lum = +d.lum || 0;
  return { T, oc, es, res, soc, amb: oc > 100, lum };
}
function cPcRes() {
  const d = cPcD(),
    r = cPcCalc(d);
  if (!r.es)
    return `<p><b style="color:#34d399">No es de pública concurrencia</b> con ${d.t === 'gar' ? (+d.nv || 0) + ' plazas' : r.oc + ' personas'} (lo es a partir de ${d.t === 'gar' ? '6 vehículos' : r.T[2] + 1 + ' personas'}).</p>${rOK(null, 'Ocupación = superficie útil / 0,8 m² por persona, sin contar pasillos, vestíbulos ni aseos.')}${cBtns('pc')}`;
  return `<div class="pnl"><div class="pk"><span class="m">Pública concurrencia</span><b style="color:#fbbf24">Sí</b><span class="m">${d.t === 'gar' ? (+d.nv || 0) + ' vehículos' : r.oc + ' personas'}</span></div><div class="pk"><span class="m">Suministro complementario</span><b>${r.res ? 'Reserva' : r.soc ? 'Socorro' : 'No'}</b><span class="m">${r.res ? '25 % de la potencia' : r.soc ? '15 % de la potencia' : 'solo alumbrado de emergencia'}</span></div></div>
 ${rOK(null, 'Lleva <b>proyecto</b>, <b>inspección inicial</b> por un organismo de control e <b>inspección cada 5 años</b> (ITC-BT-04 y 05).')}
 ${rOK(null, '<b>Alumbrado de evacuación</b>: 1 lux en el suelo en el eje de los pasos principales y 5 lux en los equipos manuales contra incendios y en los cuadros de alumbrado. Máximo/mínimo menor de 40. Autonomía: 1 hora.')}
 ${r.amb ? rOK(null, '<b>Alumbrado antipánico</b> (más de 100 personas): 0,5 lux en todo el espacio, del suelo a 1 m de altura. 1 hora.') : ''}
 ${rOK(null, 'Emergencia también en salidas y señales, cambios de dirección, escaleras, aseos generales, primeros auxilios y en el exterior junto a la salida. Si hay zonas de alto riesgo: 15 lux o el 10 % del normal.')}
 ${rOK(null, `<b>Alumbrado general</b> repartido en ${r.lum ? `al menos <b>3 líneas</b> (máximo ${Math.floor(r.lum / 3) || 1} de tus ${r.lum} luminarias por línea)` : 'al menos <b>3 líneas</b>'}, para que si cae una no se apague más de un tercio. Cada línea con su protección y una placa que diga qué es.`)}
 ${rOK(null, 'Emergencia con fuente central: máximo 12 puntos por línea, repartidos en 2 líneas como mínimo, con protección de 10 A como máximo.')}
 ${rOK(null, '<b>Cuadro general</b> cerca de la entrada de la derivación y sin acceso del público, separado de zonas de riesgo con elementos resistentes al fuego. Receptores de más de 16 A, desde el cuadro general o secundarios.')}
 ${rOK(null, '<b>Cables</b> no propagadores del incendio y con baja emisión de humos (tipo «libre de halógenos»).')}
 ${r.res || r.soc ? rOK(null, `Suministro de <b>${r.res ? 'reserva' : 'socorro'}</b>: ${r.res ? 'potencia mínima del 25 %' : 'potencia mínima del 15 %'} de la contratada (art. 10 del REBT). No puede devolver tensión a la red.`) : ''}${cBtns('pc')}`;
}
const cPcTxt = () => {
  const d = cPcD(),
    r = cPcCalc(d);
  return r.es
    ? `Local de pública concurrencia (ITC-BT-28), ${d.t === 'gar' ? (+d.nv || 0) + ' vehículos' : r.oc + ' personas'}: proyecto, inspección inicial y cada 5 años. Alumbrado de evacuación 1 lux (5 lux en equipos PCI y cuadros), 1 h${r.amb ? '; antipánico 0,5 lux' : ''}. Alumbrado general en 3 líneas mínimo. Cables libres de halógenos. Suministro complementario: ${r.res ? 'reserva (25 %)' : r.soc ? 'socorro (15 %)' : 'no'}.`
    : `No es local de pública concurrencia (${r.oc} personas).`;
};
function rCPc() {
  const d = cPcD();
  return `<h3>🏛️ Pública concurrencia (ITC-BT-28)</h3><div class="card" data-cf="pc">${cSel(
    't',
    'Tipo de local',
    R28T.map(x => [x[0], x[1]]),
    d.t
  )}
 ${d.t === 'gar' ? cNum('nv', 'Número de vehículos', d.nv) : cNum('su', 'Superficie útil (m²), sin pasillos ni aseos', d.su) + cNum('oc', 'O la ocupación prevista (personas), si la sabes', d.oc)}
 ${cSel('res', '¿Es alguno de estos?', R28R, d.res)}${cNum('lum', 'Luminarias de alumbrado general (opcional)', d.lum)}</div>
 <div class="card" id="cres">${cPcRes()}</div><p class="m">ITC-BT-28 (apartados 1 a 4) y artículo 10 del REBT.</p>`;
}

/* ===== 7. Protocolo de verificaciones (ITC-BT-19 y UNE-HD 60364-6) ===== */
const cVerD = () =>
  (CS.ver = Object.assign(
    {
      U: '230',
      ul: 50,
      R: '',
      L: [
        { n: 'C1 Iluminación', ais: '', co: '', idn: 30, ti: 'G', it: '', t: '' },
        { n: 'C2 Tomas de uso general', ais: '', co: '', idn: 30, ti: 'G', it: '', t: '' }
      ]
    },
    CS.ver || {}
  ));
function cVerChk(x) {
  const idn = +x.idn || 30,
    a = x.ais === '' ? null : +x.ais >= 0.5,
    it = x.it === '' ? null : +x.it > idn * 0.5 && +x.it <= idn,
    tl = x.ti === 'S' ? [130, 500] : [0, 300],
    t = x.t === '' ? null : +x.t >= tl[0] && +x.t <= tl[1],
    co = x.co === '' ? null : x.co === 'Sí';
  const v = [a, co, it, t];
  return { a, co, it, t, ok: v.includes(false) ? false : v.every(z => z === true) ? true : null };
}
function cVerCalc(d = cVerD()) {
  const R = d.L.map(x => ({ x, c: cVerChk(x) })),
    ia = Math.max(...d.L.map(x => +x.idn || 30)) / 1000,
    rmax = (+d.ul || 50) / ia,
    tr = d.R === '' ? null : +d.R <= rmax;
  const all = [...R.map(z => z.c.ok), tr];
  return { R, ia, rmax, tr, ok: all.includes(false) ? false : all.every(z => z === true) ? true : null };
}
const vIc = v => (v === true ? '✅' : v === false ? '❌' : '·');
function cVerRes() {
  const d = cVerD(),
    r = cVerCalc(d);
  return `<div class="pnl"><div class="pk"><span class="m">Resultado</span><b style="color:${r.ok === true ? '#34d399' : r.ok === false ? '#fb7185' : '#fbbf24'}">${r.ok === true ? 'Todo cumple' : r.ok === false ? 'Hay fallos' : 'Faltan medidas'}</b></div><div class="pk"><span class="m">Tierra</span><b>${d.R === '' ? '—' : nfc(+d.R, 1) + ' Ω ' + vIc(r.tr)}</b><span class="m">máximo ${nfc(r.rmax, 0)} Ω</span></div></div>
 ${r.R.map(({ x, c }) => `<div class="ln"><span><b>${esc(x.n || 'Circuito')}</b><br><span class="m">Aislamiento ${x.ais === '' ? '—' : nfc(+x.ais) + ' MΩ'} ${vIc(c.a)} · continuidad PE ${x.co || '—'} ${vIc(c.co)} · diferencial ${x.idn} mA${x.ti === 'S' ? ' S' : ''}: dispara a ${x.it === '' ? '—' : x.it + ' mA'} ${vIc(c.it)}, ${x.t === '' ? '—' : x.t + ' ms'} ${vIc(c.t)}</span></span><span style="font-size:20px">${vIc(c.ok)}</span></div>`).join('')}
 <p class="m" style="margin:8px 0">Aislamiento ≥ 0,5 MΩ con 500 V en continua (ITC-BT-19, tabla 3; en MBTS ≥ 0,25 MΩ con 250 V). Diferencial: debe disparar por encima del 50 % y como mucho al 100 % de su sensibilidad, y en 300 ms o menos con IΔn (los selectivos «S», entre 130 y 500 ms). Tierra × sensibilidad ≤ ${d.ul} V.</p>
 <div class="row" style="margin-top:10px"><button class="btn p" data-vpdf="1">📄 Protocolo en PDF</button></div>${cBtns('ver')}`;
}
const cVerTxt = () => {
  const d = cVerD(),
    r = cVerCalc(d);
  return (
    `Verificaciones: ${r.ok === true ? 'todo cumple' : r.ok === false ? 'HAY FALLOS' : 'faltan medidas'}. Tierra ${d.R === '' ? 'sin medir' : nfc(+d.R, 1) + ' Ω (máx. ' + nfc(r.rmax, 0) + ' Ω)'}.\n` +
    r.R.map(
      ({ x, c }) =>
        `${x.n}: aislamiento ${x.ais || '—'} MΩ, PE ${x.co || '—'}, diferencial ${x.idn} mA dispara a ${x.it || '—'} mA en ${x.t || '—'} ms ${c.ok === true ? '✓' : c.ok === false ? '✗' : ''}`
    ).join('\n')
  );
};
function verPdf() {
  const O = S.obras;
  form(
    'Protocolo de verificaciones en PDF',
    [
      {
        k: 'o',
        l: 'Obra',
        o: [['', '(sin obra)'], ...O.map(o => [o.id, o.nombre + (o.desc ? ' · ' + o.desc : '')])]
      },
      { k: 'f', l: 'Fecha de las medidas', t: 'date', v: lhoy() },
      { k: 'eq', l: 'Equipo de medida (marca, modelo, nº de serie)' }
    ],
    d => {
      setTimeout(() => verProtDoc(d.o ? obra(+d.o) : null, d.f, d.eq));
    }
  );
}
function verProtDoc(o, fe, eq) {
  const d = cVerD(),
    r = cVerCalc(d),
    yn = v => (v === true ? 'Cumple' : v === false ? 'NO CUMPLE' : 'Sin medir'),
    rows = [];
  rows.push({ hd: 'PUESTA A TIERRA' });
  rows.push({
    con:
      'Resistencia de tierra (máximo ' +
      nfc(r.rmax, 0) +
      ' Ω para ' +
      d.ul +
      ' V y ' +
      nfc(r.ia * 1000, 0) +
      ' mA)',
    val: d.R === '' ? '—' : nfc(+d.R, 1) + ' Ω',
    res: yn(r.tr)
  });
  r.R.forEach(({ x, c }) => {
    rows.push({ hd: (x.n || 'Circuito').toUpperCase() });
    rows.push({
      con: 'Resistencia de aislamiento (≥ 0,5 MΩ a 500 V c.c.)',
      val: x.ais === '' ? '—' : nfc(+x.ais) + ' MΩ',
      res: yn(c.a)
    });
    rows.push({ con: 'Continuidad del conductor de protección', val: x.co || '—', res: yn(c.co) });
    rows.push({
      con: `Diferencial ${x.idn} mA${x.ti === 'S' ? ' selectivo' : ''}: corriente de disparo`,
      val: x.it === '' ? '—' : x.it + ' mA',
      res: yn(c.it)
    });
    rows.push({
      con: `Tiempo de disparo con IΔn (≤ ${x.ti === 'S' ? '500' : '300'} ms)`,
      val: x.t === '' ? '—' : x.t + ' ms',
      res: yn(c.t)
    });
  });
  const t = {
    tit: 'PROTOCOLO DE VERIFICACIONES',
    num: fD(fe),
    f: fe,
    meta: [['Fecha', fD(fe)], ['Tensión', d.U + ' V'], ...(eq ? [['Equipo', eq]] : [])],
    c: { nombre: o ? o.nombre : 'Instalación', dir: o ? o.dir || o.desc || '' : '' },
    ck: 1,
    ckL: ['Medida', 'Resultado'],
    ls: rows,
    b: 0,
    iva: 0,
    irpf: 0,
    t: 0,
    pie: `Resultado global: ${r.ok === true ? 'la instalación cumple en todas las medidas' : r.ok === false ? 'hay medidas que no cumplen' : 'faltan medidas'}. Criterios: ITC-BT-19 (aislamiento), UNE-HD 60364-6 y UNE-EN 61008/61009 (diferenciales), ITC-BT-24 y 18 (tierra).`
  };
  showDoc(docHtml(t), t, {
    tel: o ? o.tel : '',
    mail: o ? o.mail : '',
    sub: 'Protocolo de verificaciones · ' + S.emp.nombre,
    msg: 'Te adjunto el protocolo de verificaciones de la instalación.'
  });
}
function rCVer() {
  const d = cVerD(),
    W = (l, h) =>
      `<label class="m" style="flex:1;min-width:0;margin:0;font-size:12px;display:flex;flex-direction:column;gap:2px">${l}${h}</label>`,
    f = (i, k, v, ph) =>
      W(
        ph,
        `<input data-li="${i}" data-lk="${k}" type="number" inputmode="decimal" step="any" value="${esc(v)}" aria-label="${ph}" style="width:100%;min-width:0;margin:0;box-sizing:border-box">`
      ),
    sl = (i, k, o, v, l) =>
      W(
        l,
        `<select data-li="${i}" data-lk="${k}" aria-label="${l}" style="width:100%;min-width:0;margin:0;box-sizing:border-box">${o.map(([a, b]) => `<option value="${a}"${String(v) === String(a) ? ' selected' : ''}>${b}</option>`).join('')}</select>`
      );
  return `<h3>🔍 Protocolo de verificaciones</h3><div class="card" data-cf="ver">${cSel(
    'U',
    'Tensión de la instalación',
    [
      ['230', '230 V'],
      ['400', '400 V']
    ],
    d.U
  )}${cSel(
    'ul',
    'Tensión de contacto límite',
    [
      [50, '50 V · local seco'],
      [24, '24 V · local húmedo']
    ],
    d.ul
  )}${cNum('R', 'Resistencia de tierra medida (Ω)', d.R)}
 <p class="m" style="margin:12px 0 4px">Medidas de cada circuito. Deja vacío lo que no hayas medido.</p>
 ${d.L.map(
   (
     x,
     i
   ) => `<div style="border-top:1px solid var(--b);padding:8px 0"><div style="display:flex;gap:6px;align-items:center"><input data-li="${i}" data-lk="n" value="${esc(x.n)}" placeholder="Circuito" aria-label="Circuito" style="flex:1;min-width:0;margin:0"><button class="btn ko" data-ldel="${i}" aria-label="Quitar circuito">✕</button></div>
  <div style="display:flex;gap:6px;margin-top:6px">${f(i, 'ais', x.ais, 'Aislamiento (MΩ)')}${sl(
    i,
    'co',
    [
      ['', '—'],
      ['Sí', 'Sí'],
      ['No', 'No']
    ],
    x.co,
    'Continuidad PE'
  )}</div>
  <div style="display:flex;gap:6px;margin-top:6px">${sl(
    i,
    'idn',
    [
      [10, '10 mA'],
      [30, '30 mA'],
      [300, '300 mA']
    ],
    x.idn,
    'Diferencial'
  )}${sl(
    i,
    'ti',
    [
      ['G', 'Normal'],
      ['S', 'Selectivo']
    ],
    x.ti,
    'Tipo'
  )}</div><div style="display:flex;gap:6px;margin-top:6px">${f(i, 'it', x.it, 'Dispara a (mA)')}${f(i, 't', x.t, 'Tiempo (ms)')}</div></div>`
 ).join('')}
 <button class="btn" data-ladd="1" style="width:100%;margin-top:6px">+ Circuito</button></div>
 <div class="card" id="cres">${cVerRes()}</div>`;
}
document.addEventListener('click', e => {
  if (tab !== 'calc' || calcK !== 'ver') return;
  const b = e.target.closest('[data-vpdf]');
  if (b) verPdf();
});

Object.assign(CK, {
  doc: {
    g: 'r',
    n: '¿Proyecto o memoria? · Inspecciones',
    ic: '📑',
    r: rCDoc,
    res: cDocRes,
    txt: cDocTxt,
    d: cDocD,
    rr: ['t'],
    sub: 'ITC-BT-04 y 05: qué documentación y qué revisiones'
  },
  viv: {
    g: 'r',
    n: 'Vivienda',
    ic: '🏠',
    r: rCViv,
    res: cVivRes,
    txt: cVivTxt,
    d: cVivD,
    rrl: ['t'],
    tk: ['t'],
    nuevo: () => ({ t: 'dorm', m2: '' }),
    sub: 'ITC-BT-25: circuitos y puntos por estancia'
  },
  ve: {
    g: 'r',
    n: 'Recarga de vehículo eléctrico',
    ic: '🚗',
    r: rCVe,
    res: cVeRes,
    txt: cVeTxt,
    d: cVeD,
    rr: ['u', 'sis'],
    sub: 'ITC-BT-52: esquema, protecciones y sección'
  },
  pc: {
    g: 'r',
    n: 'Pública concurrencia',
    ic: '🏛️',
    r: rCPc,
    res: cPcRes,
    txt: cPcTxt,
    d: cPcD,
    rr: ['t'],
    sub: 'ITC-BT-28: emergencia, líneas y suministros'
  },
  ver: {
    g: 'r',
    n: 'Protocolo de verificaciones',
    ic: '🔍',
    r: rCVer,
    res: cVerRes,
    txt: cVerTxt,
    d: cVerD,
    tk: ['co', 'ti'],
    nuevo: () => ({ n: '', ais: '', co: '', idn: 30, ti: 'G', it: '', t: '' }),
    sub: 'Aislamiento, diferenciales y tierra, con PDF'
  },
  ban: {
    g: 'r',
    n: 'Baños',
    ic: '🛁',
    r: rCBan,
    res: cBanRes,
    txt: cBanTxt,
    d: cBanD,
    sub: 'ITC-BT-27: qué va en cada volumen'
  }
});
