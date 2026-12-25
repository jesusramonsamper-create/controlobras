/* ---------- entrada de compra: meter una factura o un albarán entero en el almacén ----------
   Se puede leer el PDF de la factura (probado con las de Obramat), traer la lista de la compra o meter líneas a mano.
   Cada línea va a un material del almacén, a uno nuevo, a Herramientas o a ninguna parte.
   S.eanStk recuerda, por código de barras (o por descripción si no lo hay), a dónde fue cada artículo y cuántas
   unidades de stock trae (un rollo de 100 m son 100 metros; una caja de 5 schukos son 5 unidades).
   S.cmp guarda las entradas hechas: proveedor, fecha, nº de factura y líneas. */
const CMP_UN = ['unidades', 'metros', 'cajas', 'rollos'];
const CMP_HERR =
  /\b(ASPIRADOR|TALADRO|ATORNILLADOR|AMOLADORA|RADIAL|ROZADORA|MARTILLO PERCUTOR|DETECTOR DE METALES|ESCALERA|ESC TIJERA|ESC\.? DE|CARRO|CARRETILLA|MULTIMETRO|PINZA AMPERIM|TELUROMETRO|MEDIDOR DE AISLAMIENTO|SIERRA|INGLETADORA|NIVEL LASER|CAJA DE HERRAMIENTAS|MALETIN|LINTERNA|FRONTAL LED|PISTOLA)\b/;
const CMP_MET =
  /\b(HILO|CABLE|MANGUERA|TUBO|CORRUGADO|CANAL|MINICANAL|CANALETA|BANDEJA|CINTA|FLEJE|CADENA|GUIA)\b/;
let CMP = null;
const cmpNum = s => {
  s = String(s).trim().replace(/[€\s]/g, '');
  if (s.includes(',') && s.includes('.'))
    s =
      s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? +s : NaN;
};
const r4 = v => Math.round(v * 10000) / 10000;
const cmpKey = l => (l.ean ? 'e:' + l.ean : 'd:' + norm(l.d).replace(/\s+/g, ' ').trim());
// Se recuerda por código de barras Y por descripción: si cambia el código o el albarán no lo trae, se reconoce por el nombre
const cmpKeys = l =>
  [l.ean && 'e:' + l.ean, l.d && 'd:' + norm(l.d).replace(/\s+/g, ' ').trim()].filter(Boolean);
const cmpMem = l => {
  const M = S.eanStk || {};
  for (const k of cmpKeys(l)) if (M[k] && (!M[k].id || stk(M[k].id))) return M[k];
  return null;
};
const MESES = [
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

// Lee las líneas de una factura a partir del texto del PDF con su posición: pages = [[{s,x,y}]]
const CMP_NO = /^(ART[IÍ]CULO|REFERENCIA|DESCRIPCI[OÓ]N|DESGLOSE|TOTAL|BASE IMPONIBLE|CANT)/i;
function cmpParse(pages) {
  const all = pages.flat(),
    txt = all.map(i => i.s).join('\n'),
    out = { prov: '', f: '', num: '', ls: [] };
  const fa =
    txt.match(/FACTURA\s+(?:N[ºo.]*\s*)?([A-Z0-9][\w\-\/]{3,})/i) ||
    txt.match(/ALBAR[AÁ]N\s+(?:N[ºo.]*\s*)?([A-Z0-9][\w\-\/]{3,})/i);
  if (fa) out.num = fa[1];
  const fl = txt.match(
      /\b(\d{1,2})\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+(\d{4})\b/i
    ),
    fn = txt.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  if (fl)
    out.f = `${fl[3]}-${String(MESES.indexOf(fl[2].toLowerCase()) + 1).padStart(2, '0')}-${fl[1].padStart(2, '0')}`;
  else if (fn) out.f = `${fn[3]}-${fn[2]}-${fn[1]}`;
  const pv = txt.match(
    /\b(OBRAMAT|LEROY MERLIN|BRICOMART|BRICOMAN|SONEPAR|REXEL|SALTOKI|ELECTRO ?STOCKS|GRUPO ELECTRO STOCKS|FEGIME|DIELECTRO|CODELSA|AMAZON)\b/i
  );
  out.prov = pv ? pv[1].replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()) : '';
  if (/BRICOMAN/i.test(txt) && /OBRAMAT/i.test(txt)) out.prov = 'Obramat';
  for (const items of pages) {
    const pct = items.filter(i => /^\d{1,2}([.,]\d+)?\s?%$/.test(i.s.trim()));
    for (const P of pct) {
      const row = items.filter(i => Math.abs(i.y - P.y) <= 3).sort((a, b) => a.x - b.x),
        k = row.indexOf(P),
        izq = row
          .slice(0, k)
          .map(i => cmpNum(i.s))
          .filter(v => !isNaN(v)),
        der = row
          .slice(k + 1)
          .map(i => cmpNum(i.s))
          .filter(v => !isNaN(v));
      if (izq.length < 2 || der.length < 2) continue;
      const q = izq[izq.length - 2],
        pSin = izq[izq.length - 1],
        iva = cmpNum(P.s.replace('%', '')),
        tot = der[der.length - 1],
        pCon = der[0],
        dto = der.length >= 3 ? der[1] : 0;
      if (!(q > 0) || !(tot > 0)) continue;
      if (
        Math.abs(q * pCon - tot) > 0.02 + tot * 0.01 &&
        Math.abs(q * (pSin - dto) * (1 + iva / 100) - tot) > 0.02 + tot * 0.01
      )
        continue;
      // La descripción puede ocupar varios renglones: se coge todo lo que está a la izquierda entre la fila de arriba y la de abajo
      const arr = pct.filter(o => o.y > P.y + 3).reduce((m, o) => Math.min(m, o.y), P.y + 48),
        abj = pct.filter(o => o.y < P.y - 3).reduce((m, o) => Math.max(m, o.y), P.y - 48);
      const top = Math.min(P.y + 26, (P.y + arr) / 2),
        bot = Math.max(P.y - 26, (P.y + abj) / 2);
      const xq = row[row.findIndex(i => !isNaN(cmpNum(i.s)))].x;
      let zona = items.filter(
        i => i.x < xq - 4 && i.y < top && i.y > bot && i.s.trim() && !CMP_NO.test(i.s.trim())
      );
      // Solo los renglones seguidos (sin huecos grandes) alrededor de la fila: así no se cuela el pie de página
      const ys = [...new Set(zona.map(i => Math.round(i.y)))].sort((a, b) => b - a);
      let c = ys.reduce((m, y, j) => (Math.abs(y - P.y) < Math.abs(ys[m] - P.y) ? j : m), 0),
        lo = c,
        hi = c;
      while (lo > 0 && ys[lo - 1] - ys[lo] <= 14) lo--;
      while (hi < ys.length - 1 && ys[hi] - ys[hi + 1] <= 14) hi++;
      zona = zona
        .filter(i => {
          const y = Math.round(i.y);
          return y <= ys[lo] && y >= ys[hi];
        })
        .sort((a, b) => b.y - a.y || a.x - b.x);
      const ean = (zona.find(i => /^\d{8,14}$/.test(i.s.trim())) || {}).s,
        d = zona
          .filter(i => !/^\d{8,14}$/.test(i.s.trim()))
          .map(i => i.s.trim())
          .join(' ')
          .replace(/\s+/g, ' ');
      if (!d) continue;
      out.ls.push({ d, ean: ean ? ean.trim() : '', q, pc: r4(pSin - dto), iva, tot });
    }
  }
  return out;
}
async function cmpPdfLib() {
  if (window.__pdfjs) return window.__pdfjs;
  const u = (src, rel) =>
    src
      ? URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))
      : new URL(rel, location.href).href;
  // En el HTML de un solo archivo el lector no va dentro (pesa mucho): se descarga de internet al leer la primera factura
  const cdn = window.__PDFJS_CDN;
  let m;
  try {
    m = await import(cdn ? cdn + 'pdf.min.mjs' : u(window.__PDFJS_SRC, 'js/vendor/pdfjs/pdf.min.js'));
  } catch (e) {
    throw new Error(
      cdn
        ? 'Para leer el PDF en esta versión de un solo archivo hace falta conexión a internet. Sin conexión puedes meter las líneas a mano, o usar la app instalada, que sí las lee sin conexión.'
        : e.message
    );
  }
  m.GlobalWorkerOptions.workerSrc = cdn
    ? cdn + 'pdf.worker.min.mjs'
    : u(window.__PDFJS_WORKER, 'js/vendor/pdfjs/pdf.worker.min.js');
  return (window.__pdfjs = m);
}
async function cmpLeerPdf(file) {
  const lib = await cmpPdfLib(),
    doc = await lib.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      isEvalSupported: false,
      disableFontFace: true
    }).promise,
    pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    pages.push(
      tc.items
        .filter(it => it.str && it.str.trim())
        .map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5] }))
    );
  }
  return cmpParse(pages);
}
// Qué hacer con cada línea: lo recordado, o una suposición
const CMP_SIN = {
  az: 'azul',
  azl: 'azul',
  ngr: 'negro',
  neg: 'negro',
  nrg: 'negro',
  bco: 'blanco',
  blc: 'blanco',
  bl: 'blanco',
  gr: 'gris',
  gris: 'gris',
  mar: 'marron',
  mrr: 'marron',
  marr: 'marron',
  vde: 'verde',
  vd: 'verde',
  am: 'amarillo',
  amar: 'amarillo',
  hilo: 'cable',
  rv: 'manguera',
  conductor: 'cable',
  automatico: 'magnetotermico',
  auto: 'magnetotermico',
  pia: 'magnetotermico',
  magneto: 'magnetotermico',
  dif: 'diferencial',
  interrup: 'interruptor',
  int: 'interruptor',
  inter: 'interruptor',
  schuko: 'enchufe',
  base: 'enchufe',
  ench: 'enchufe',
  conm: 'conmutador',
  corrug: 'corrugado',
  tub: 'tubo',
  reg: 'registro',
  emp: 'empotrar',
  empo: 'empotrar',
  sup: 'superficie',
  superf: 'superficie',
  led: 'led'
};
const CMP_FUERA = new Set([
  'mm2',
  'mm',
  'm',
  'ud',
  'uds',
  'u',
  'de',
  'con',
  'para',
  'el',
  'la',
  'los',
  'las',
  'y',
  'x'
]);
function cmpWords(s) {
  return norm(s)
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9.]+/g, ' ')
    .split(' ')
    .map(w => w.replace(/\.$/, ''))
    .filter(w => w && !CMP_FUERA.has(w) && (w.length > 1 || /\d/.test(w)))
    .map(
      w =>
        CMP_SIN[w] ||
        (w.length > 5 && /[rlndz]es$/.test(w)
          ? w.slice(0, -2)
          : w.length > 4 && /[^s]s$/.test(w)
            ? w.slice(0, -1)
            : w)
    )
    .map(w => CMP_SIN[w] || w)
    .reduce((o, w, i, A) => {
      o.push(w);
      if (w === 'amarillo' && A.includes('verde') && !A.includes('tierra')) o.push('tierra');
      return o;
    }, []);
}
const CMP_COL = new Set(['azul', 'negro', 'marron', 'gris', 'blanco', 'verde', 'amarillo', 'tierra', 'rojo']);
const cmpNums = ws => ws.filter(w => /^\d+(\.\d+)?$/.test(w));
// Parecidos: por palabras (con números que tienen que cuadrar: 1,5 no es 2,5) y por los nombres de factura que ya recuerda cada material
function cmpScore(a, b) {
  const A = new Set(a),
    B = new Set(b);
  if (!A.size || !B.size) return 0;
  const c = [...B].filter(x => A.has(x)).length;
  let sc = (2 * c) / (A.size + B.size);
  const nb = cmpNums([...B]);
  if (nb.length && cmpNums([...A]).length && !nb.every(x => A.has(x))) sc *= 0.3;
  const cb = [...B].filter(x => CMP_COL.has(x)),
    ca = [...A].filter(x => CMP_COL.has(x));
  if (cb.length && ca.length && !cb.every(x => A.has(x))) sc *= 0.3;
  return sc;
}
function cmpSug(d) {
  const w = cmpWords(d);
  if (!w.length) return [];
  const best = new Map(),
    put = (s, v) => {
      if (s && v > (best.get(s) || 0)) best.set(s, v);
    };
  S.stock.forEach(s => put(s, cmpScore(w, cmpWords(s.nombre))));
  for (const [k, v] of Object.entries(S.eanStk || {}))
    if (v && v.id && k.startsWith('d:')) put(stk(v.id), cmpScore(w, cmpWords(v.d || k.slice(2))) * 0.98);
  return [...best.entries()]
    .filter(x => x[1] >= 0.34)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(x => x[0]);
}
function cmpLinea(x) {
  const l = {
    id: uid(),
    d: x.d || '',
    ean: x.ean || '',
    q: +x.q || 1,
    pc: +x.pc || 0,
    iva: x.iva ?? 21,
    tot: x.tot || 0,
    dest: 'n',
    sid: '',
    fac: 1,
    u: 'unidades',
    nom: '',
    pv: 0
  };
  const D = l.d.toUpperCase(),
    met = D.match(/\b(\d+(?:[.,]\d+)?)\s?M\b/),
    cnt = D.match(/^(\d+)\s+\D/);
  if (met && CMP_MET.test(D)) {
    l.fac = cmpNum(met[1]) || 1;
    l.u = 'metros';
  } else if (cnt && +cnt[1] > 1) {
    l.fac = +cnt[1];
  }
  l.nom = (cnt && l.fac === +cnt[1] ? l.d.replace(/^\d+\s+/, '') : l.d).trim();
  const r = cmpMem(l);
  if (r && r.h) {
    l.dest = 'h';
    l.how = 'r';
  } else if (r && r.x) {
    l.dest = 'x';
    l.how = 'r';
  } else if (r && r.id && stk(r.id)) {
    l.dest = 'm';
    l.sid = r.id;
    l.fac = r.fac || 1;
    l.how = 'r';
  } else if (x.sid && stk(x.sid)) {
    l.dest = 'm';
    l.sid = x.sid;
  } else if (CMP_HERR.test(D)) l.dest = 'h';
  else {
    const s = cmpSug(l.d)[0];
    if (s) {
      l.dest = 'm';
      l.sid = s.id;
      l.how = 's';
      if (s.unidad !== 'metros' && l.u === 'metros' && !met) l.fac = 1;
    }
  }
  if (l.dest === 'm') {
    const s = stk(l.sid);
    l.u = s.unidad;
  }
  return l;
}
function cmpNuevo() {
  return { prov: '', f: hoy(), num: '', mg: S.cmpMg ?? 30, ls: [], tot: 0 };
}
function fCompra(pre) {
  CMP = pre || CMP || cmpNuevo();
  let o = $('ov-cmp');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-cmp';
    document.body.appendChild(o);
    o.addEventListener('input', cmpIn);
    o.addEventListener('change', cmpCh);
    o.addEventListener('click', cmpCl);
  }
  cmpDraw();
}
const cmpCoste = l => (l.fac > 0 ? r4(l.pc / l.fac) : l.pc);
function cmpHow(l, s) {
  const b = (c, t) => `<div style="font-size:13px;margin-top:4px;color:${c}">${t}</div>`;
  if (l.how === 'r')
    return b(
      '#34d399',
      l.dest === 'm' && s
        ? `✅ Recordado: es tu «${esc(s.nombre)}»`
        : l.dest === 'h'
          ? '✅ Recordado: herramienta'
          : '✅ Recordado: no se apunta'
    );
  if (l.how === 's' && l.dest === 'm' && s)
    return b('#fbbf24', `🤔 Parece tu «${esc(s.nombre)}». Compruébalo: al guardar quedará recordado.`);
  if (l.how === 'u') return b('#38bdf8', '💾 Al guardar se recordará para la próxima factura.');
  if (l.dest === 'n' && S.stock.length)
    return b('var(--m)', 'Si ya lo tienes con otro nombre, elígelo en «Va a» y la app lo recordará.');
  return '';
}
function cmpLn(l, i) {
  const s = l.dest === 'm' && stk(l.sid),
    sug = cmpSug(l.d).filter(x => x.id != l.sid),
    otros = [...S.stock].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const op = (v, t, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
  const sel = `<select data-k="dest" aria-label="A dónde va">${op('n', '➕ Material nuevo', l.dest === 'n')}${op('h', '🧰 Herramienta (no va al almacén)', l.dest === 'h')}${op('x', '✖ No apuntar', l.dest === 'x')}${s ? `<optgroup label="Elegido">${op('m:' + s.id, s.nombre + ' · hay ' + s.cantidad + ' ' + s.unidad, 1)}</optgroup>` : ''}${sug.length ? `<optgroup label="Parecidos">${sug.map(x => op('m:' + x.id, x.nombre)).join('')}</optgroup>` : ''}<optgroup label="Todo el almacén">${otros
    .filter(x => x.id != l.sid)
    .map(x => op('m:' + x.id, x.nombre))
    .join('')}</optgroup></select>`;
  const ent = l.dest === 'm' || l.dest === 'n',
    cu = cmpCoste(l),
    pvv = l.dest === 'm' ? s.precioVenta : l.pv,
    mal = ent && pvv > 0 && pvv < cu;
  return `<div class="card cmpl" data-i="${i}" style="margin:8px 0;padding:10px">
 ${l.d ? `<div style="font-weight:600;font-size:14px">${esc(l.d)}</div>${l.ean ? `<div class="m" style="font-size:12px">${esc(l.ean)}</div>` : ''}` : ''}
 ${l.d ? cmpHow(l, s) : ''}
 <div class="cmpg"><label>Cantidad<input data-k="q" type="number" step="any" min="0" inputmode="decimal" value="${l.q}"></label><label>Precio unidad sin IVA<input data-k="pc" type="number" step="any" min="0" inputmode="decimal" value="${l.pc}"></label><label class="w">Va a${sel}</label>
 ${l.dest === 'n' ? `<label class="w">Nombre en el almacén<input data-k="nom" value="${esc(l.nom)}"></label>` : ''}
 ${ent ? `<label>Trae cada unidad<span style="display:flex;gap:6px;align-items:center"><input data-k="fac" type="number" step="any" min="0" inputmode="decimal" value="${l.fac}" style="width:80px">${l.dest === 'n' ? `<select data-k="u" style="flex:1">${CMP_UN.map(u => op(u, u, u === l.u)).join('')}</select>` : `<span class="m">${esc(s.unidad)}</span>`}</span></label>` : ''}
 ${l.dest === 'n' ? `<label>Venta por ${esc(l.u.replace(/s$/, '').replace(/de$/, 'd'))} sin IVA<input data-k="pv" type="number" step="any" min="0" inputmode="decimal" value="${l.pv}"></label>` : ''}</div>
 <div class="m" style="font-size:13px;margin-top:4px">${ent ? `Entran <b>${nfq(r4(l.q * l.fac))} ${esc(l.dest === 'm' ? s.unidad : l.u)}</b> · coste ${f4(cu)} · venta ${pvv ? f4(pvv) : '—'}${l.dest === 'm' ? ` · ahora hay ${nfq(s.cantidad)}` : ''}` : l.dest === 'h' ? `Se apunta${l.q > 1 ? 'n ' + nfq(l.q) + ' herramientas' : ' una herramienta'} de ${f(l.pc)} en Herramientas (cuenta como gasto)` : 'No se apunta en ningún sitio'} · total ${f(r2(l.q * l.pc))} sin IVA</div>
 ${mal ? `<div style="color:#f87171;font-size:13px;margin-top:2px">⚠️ El precio de venta (${f4(pvv)}) queda por debajo del coste.</div>` : ''}
 <div style="text-align:right"><button type="button" class="lnk" data-a="rm">Quitar línea</button></div></div>`;
}
const nfq = v => (+v).toLocaleString('es-ES', { maximumFractionDigits: 3 });
const f4 = v =>
  (+v).toLocaleString('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: v < 1 ? 4 : 2
  });
function cmpResumen() {
  const L = CMP.ls,
    n = k => L.filter(l => l.dest === k || (k === 'a' && (l.dest === 'm' || l.dest === 'n'))).length,
    b = r2(L.reduce((a, l) => a + l.q * l.pc, 0)),
    c = r2(L.reduce((a, l) => a + l.q * l.pc * (1 + l.iva / 100), 0));
  const dup = cmpDup();
  return `<b>${L.length} línea${L.length === 1 ? '' : 's'}</b> · ${n('a')} al almacén · ${n('h')} herramienta${n('h') === 1 ? '' : 's'} · ${n('x')} sin apuntar<br>Total ${f(b)} sin IVA · ${f(c)} con IVA${CMP.tot ? ` · la factura dice ${f(CMP.tot)}` : ''}${dup ? `<div style="color:#fbbf24;margin-top:4px">⚠️ La factura ${esc(CMP.num)} ya se metió el ${esc(fD(dup.f))}.</div>` : ''}`;
}
// ¿Esta compra ya se metió? Por el nº de factura; sin número, mismo proveedor, fecha e importe
function cmpDup() {
  const b = r2(CMP.ls.filter(l => l.q > 0).reduce((a, l) => a + l.q * l.pc, 0));
  return (S.cmp || []).find(
    x =>
      norm(x.prov) === norm(CMP.prov) &&
      (CMP.num ? x.num === CMP.num : !x.num && x.f === CMP.f && Math.abs(x.b - b) < 0.01)
  );
}
function cmpHist() {
  const H = (S.cmp || []).slice(-15).reverse();
  if (!H.length) return '';
  return `<details style="margin-top:12px"><summary class="m" style="cursor:pointer">Compras ya metidas (${(S.cmp || []).length}) · deshacer una</summary>${H.map(x => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--b)"><span style="font-size:13px">${esc(fD(x.f))} · ${esc(x.prov || 'Sin proveedor')}${x.num ? ' · ' + esc(x.num) : ''}<br><span class="m">${x.ls.length} línea${x.ls.length === 1 ? '' : 's'} · ${f(x.b)} sin IVA</span></span><button type="button" class="btn" data-a="undo" data-id="${x.id}">↩️ Deshacer</button></div>`).join('')}</details>`;
}
// Quita del almacén lo que sumó una entrada (por si se metió dos veces o por error)
function cmpDeshacer(id) {
  const e = (S.cmp || []).find(x => x.id == id);
  if (!e) return;
  if (
    !confirm(
      `¿Deshacer la compra ${[e.prov, e.num].filter(Boolean).join(' ')} del ${fD(e.f)}? Se restará del almacén lo que sumó.`
    )
  )
    return;
  const fuera = new Set();
  for (const r of e.ls) {
    if ((r.a === 'm' || r.a === 'n') && r.id) {
      const s = stk(r.id);
      if (!s) continue;
      s.cantidad = r2(Math.max(0, s.cantidad - r.c));
      if (r.a === 'm' && r.pp != null) s.precioCompra = r.pp;
      if (r.a === 'n' && s.cantidad <= 0) {
        S.stock = S.stock.filter(x => x !== s);
        fuera.add(s.id);
      }
    } else if (r.a === 'h' && r.hs) S.herr = (S.herr || []).filter(h => !r.hs.includes(h.id));
  }
  for (const k in S.eanStk || {}) if (fuera.has(S.eanStk[k].id)) delete S.eanStk[k];
  S.cmp = S.cmp.filter(x => x !== e);
  save();
  cmpDraw();
  render();
  toast('Compra deshecha: se ha restado del almacén');
}
function cmpDraw() {
  const o = $('ov-cmp');
  if (!o) return;
  o.innerHTML = `<div class="box" style="max-width:640px"><div class="row"><b style="font-size:17px">📥 Meter compra en el almacén</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m" style="margin:6px 0 10px">Carga el PDF de la factura y revisa cada línea: a qué material va, cuánto trae cada unidad (un rollo de 100 m son 100 metros) y el precio. Lo que elijas se recuerda para la próxima factura.</p>
 <div style="display:flex;flex-wrap:wrap;gap:6px"><label class="btn p" style="cursor:pointer">📄 Leer factura PDF<input type="file" accept="application/pdf,.pdf" data-k="pdf" style="display:none"></label><button type="button" class="btn" data-a="lista">🛒 Traer la lista de la compra</button><button type="button" class="btn" data-a="add">+ Línea a mano</button></div>
 <div class="cmpg" style="margin-top:10px"><label>Proveedor<input data-c="prov" value="${esc(CMP.prov)}" placeholder="Obramat"></label><label>Fecha<input data-c="f" type="date" value="${esc(CMP.f)}"></label><label>Nº de factura o albarán<input data-c="num" value="${esc(CMP.num)}"></label><label>Margen para materiales nuevos (%)<input data-c="mg" type="number" step="1" min="0" inputmode="decimal" value="${CMP.mg}"></label></div>
 <div id="cmp-st" class="m" role="status" style="margin-top:6px"></div>
 <div id="cmp-ls">${CMP.ls.map(cmpLn).join('') || '<p class="m" style="margin:16px 0">Todavía no hay líneas.</p>'}</div>
 ${CMP.ls.length ? `<div class="card" id="cmp-res" style="margin-top:8px">${cmpResumen()}</div><button type="button" class="btn ok" data-a="ok" style="width:100%;margin-top:8px">✅ Guardar la entrada</button>` : ''}
 <div style="text-align:center;margin-top:8px"><button type="button" class="lnk" data-a="vaciar">Empezar de nuevo</button></div>${cmpHist()}</div>`;
}
function cmpUpd(i) {
  const c = document.querySelector(`#ov-cmp .cmpl[data-i="${i}"]`);
  if (c) {
    const a = document.activeElement,
      k = a && a.dataset.k,
      pos = a && a.selectionStart;
    const n = document.createElement('div');
    n.innerHTML = cmpLn(CMP.ls[i], i);
    c.replaceWith(n.firstElementChild);
    if (k && k !== 'dest') {
      const e = document.querySelector(`#ov-cmp .cmpl[data-i="${i}"] [data-k="${k}"]`);
      if (e) {
        e.focus();
        try {
          e.setSelectionRange(pos, pos);
        } catch (_) {}
      }
    }
  }
  const r = $('cmp-res');
  if (r) r.innerHTML = cmpResumen();
}
function cmpIn(e) {
  const t = e.target;
  if (t.dataset.c) {
    CMP[t.dataset.c] = t.dataset.c === 'mg' ? +t.value || 0 : t.value;
    if (t.dataset.c !== 'mg') {
      const r = $('cmp-res');
      if (r) r.innerHTML = cmpResumen();
    }
    return;
  }
  const c = t.closest('.cmpl');
  if (!c || !t.dataset.k || t.tagName === 'SELECT') return;
  const l = CMP.ls[+c.dataset.i],
    k = t.dataset.k;
  if (k === 'nom') l.nom = t.value;
  else {
    const v = cmpNum(t.value);
    if (isNaN(v)) return;
    l[k] = v;
    if (l.dest === 'n' && (k === 'pc' || k === 'fac')) l.pv = r4(cmpCoste(l) * (1 + CMP.mg / 100));
  }
  if (k !== 'nom') {
    clearTimeout(cmpIn.t);
    cmpIn.t = setTimeout(() => cmpUpd(+c.dataset.i), 350);
  }
}
async function cmpCh(e) {
  const t = e.target;
  if (t.dataset.k === 'pdf') {
    const fl = t.files[0];
    t.value = '';
    if (!fl) return;
    const st = $('cmp-st');
    st.textContent = 'Leyendo la factura…';
    try {
      const r = await cmpLeerPdf(fl);
      if (!r.ls.length) {
        st.textContent = 'No he encontrado líneas de artículos en este PDF. Puedes meterlas a mano.';
        return;
      }
      const ex = new Set(CMP.ls.map(cmpKey));
      CMP.prov = CMP.prov || r.prov;
      CMP.num = r.num || CMP.num;
      if (r.f) CMP.f = r.f;
      CMP.tot = r2((CMP.tot || 0) + r.ls.reduce((a, l) => a + l.tot, 0));
      for (const x of r.ls) {
        const l = cmpLinea(x);
        if (l.dest === 'n') l.pv = r4(cmpCoste(l) * (1 + CMP.mg / 100));
        CMP.ls.push(l);
      }
      cmpDraw();
      $('cmp-st').textContent =
        `Leídas ${r.ls.length} líneas de la factura${r.num ? ' ' + r.num : ''}. Revísalas y pulsa «Guardar la entrada».`;
    } catch (err) {
      console.error(err);
      st.textContent = 'No se ha podido leer el PDF: ' + ((err && err.message) || err);
    }
    return;
  }
  if (t.dataset.c === 'mg') {
    CMP.ls.forEach(l => {
      if (l.dest === 'n') l.pv = r4(cmpCoste(l) * (1 + CMP.mg / 100));
    });
    cmpDraw();
    return;
  }
  const c = t.closest('.cmpl');
  if (!c) return;
  const i = +c.dataset.i,
    l = CMP.ls[i];
  if (t.dataset.k === 'dest') {
    const v = t.value;
    l.how = 'u';
    if (v.startsWith('m:')) {
      l.dest = 'm';
      l.sid = +v.slice(2);
      const s = stk(l.sid);
      if (s.unidad !== 'metros' && l.u === 'metros') l.fac = 1;
      l.u = s.unidad;
    } else {
      l.dest = v;
      if (v === 'n') {
        l.pv = l.pv || r4(cmpCoste(l) * (1 + CMP.mg / 100));
        if (!l.nom) l.nom = l.d;
      }
    }
    cmpUpd(i);
  } else if (t.dataset.k === 'u') {
    l.u = t.value;
    cmpUpd(i);
  } else if (t.dataset.k && t.dataset.k !== 'nom') {
    clearTimeout(cmpIn.t);
    cmpUpd(i);
  }
}
function cmpCl(e) {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a;
  if (a === 'x') {
    $('ov-cmp').remove();
    render();
    return;
  }
  if (a === 'undo') {
    cmpDeshacer(b.dataset.id);
    return;
  }
  if (a === 'rm') {
    CMP.ls.splice(+b.closest('.cmpl').dataset.i, 1);
    cmpDraw();
    return;
  }
  if (a === 'add') {
    const l = cmpLinea({ d: '', q: 1, pc: 0 });
    l.dest = S.stock.length ? 'm' : 'n';
    if (l.dest === 'm') {
      l.sid = [...S.stock].sort((x, y) => x.nombre.localeCompare(y.nombre))[0].id;
      const s = stk(l.sid);
      l.u = s.unidad;
      l.pc = s.precioCompra;
    }
    CMP.ls.push(l);
    cmpDraw();
    const c = document.querySelector(`#ov-cmp .cmpl[data-i="${CMP.ls.length - 1}"]`);
    if (c) {
      c.scrollIntoView({ block: 'center' });
      c.querySelector('[data-k="dest"]').focus();
    }
    return;
  }
  if (a === 'lista') {
    const L = bajos();
    if (!L.length) return toast('No hay nada bajo mínimo en la lista de la compra');
    cmpLista(L.map(s => ({ id: s.id, q: comprar(s) })));
    return;
  }
  if (a === 'vaciar') {
    if (CMP.ls.length && !confirm('¿Borrar las líneas y empezar de nuevo?')) return;
    CMP = cmpNuevo();
    cmpDraw();
    return;
  }
  if (a === 'ok') cmpGuardar();
}
function cmpLista(arr) {
  CMP = CMP || cmpNuevo();
  for (const x of arr) {
    const s = stk(x.id);
    if (!s || !(x.q > 0)) continue;
    const l = cmpLinea({ d: '', q: x.q, pc: s.precioCompra, iva: s.ivaC ?? 21, sid: s.id });
    l.dest = 'm';
    l.sid = s.id;
    l.fac = 1;
    l.u = s.unidad;
    CMP.ls.push(l);
  }
  fCompra(CMP);
}
function cmpGuardar() {
  const L = CMP.ls.filter(l => l.q > 0);
  if (!L.length) return toast('No hay líneas con cantidad', 1);
  const sinNom = L.find(l => l.dest === 'n' && !String(l.nom).trim());
  if (sinNom) return toast('Pon nombre a los materiales nuevos', 1);
  const dup = cmpDup();
  if (dup && !confirm(`La factura ${CMP.num} ya se metió el ${fD(dup.f)}. ¿Sumarla otra vez al almacén?`))
    return;
  S.eanStk = S.eanStk || {};
  S.herr = S.herr || [];
  S.cmp = S.cmp || [];
  const reg = [];
  let na = 0,
    nn = 0,
    nh = 0;
  for (const l of L) {
    const K = l.d ? cmpKeys(l) : [],
      mem = v => K.forEach(k => (S.eanStk[k] = { ...v, ...(l.d ? { d: l.d } : {}) })),
      fac = l.fac > 0 ? l.fac : 1,
      cu = r4(l.pc / fac);
    if (l.dest === 'm') {
      const s = stk(l.sid);
      if (!s) continue;
      const pp = s.precioCompra;
      s.cantidad = r2(s.cantidad + l.q * fac);
      if (l.pc > 0) s.precioCompra = cu;
      s.ivaC = l.iva;
      mem({ id: s.id, fac });
      na++;
      reg.push({ d: l.d || s.nombre, q: l.q, pc: l.pc, iva: l.iva, a: 'm', id: s.id, c: r4(l.q * fac), pp });
    } else if (l.dest === 'n') {
      const s = {
        id: uid(),
        nombre: String(l.nom).trim(),
        unidad: l.u,
        cantidad: r4(l.q * fac),
        precioCompra: cu,
        precioVenta: +l.pv || 0,
        ivaC: l.iva,
        stockMinimo: 5
      };
      S.stock.push(s);
      mem({ id: s.id, fac });
      nn++;
      reg.push({ d: l.d || s.nombre, q: l.q, pc: l.pc, iva: l.iva, a: 'n', id: s.id, c: s.cantidad });
    } else if (l.dest === 'h') {
      const hs = [];
      for (let j = 0; j < Math.max(1, Math.round(l.q)); j++) {
        const id = uid();
        hs.push(id);
        S.herr.push({
          id,
          nom: l.nom || l.d || 'Herramienta',
          pr: l.pc,
          iva: l.iva,
          f: CMP.f || hoy(),
          des: [CMP.prov, CMP.num].filter(Boolean).join(' · '),
          ub: 'Taller',
          ob: ''
        });
      }
      mem({ h: 1 });
      nh++;
      reg.push({ d: l.d, q: l.q, pc: l.pc, a: 'h', hs });
    } else {
      mem({ x: 1 });
      reg.push({ d: l.d, q: l.q, pc: l.pc, a: 'x' });
    }
  }
  S.cmpMg = CMP.mg;
  S.cmp.push({
    id: uid(),
    prov: CMP.prov,
    f: CMP.f || hoy(),
    num: CMP.num,
    b: r2(L.reduce((a, l) => a + l.q * l.pc, 0)),
    ls: reg
  });
  CMP = null;
  save();
  $('ov-cmp').remove();
  render();
  const pz = [
    na && `${na} material${na === 1 ? '' : 'es'} sumado${na === 1 ? '' : 's'}`,
    nn && `${nn} material${nn === 1 ? '' : 'es'} nuevo${nn === 1 ? '' : 's'}`,
    nh && `${nh} herramienta${nh === 1 ? '' : 's'}`
  ].filter(Boolean);
  toast('Entrada guardada: ' + (pz.join(', ') || 'nada que sumar'));
}
