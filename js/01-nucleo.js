const K = 'elec_v16',
  $ = id => document.getElementById(id),
  Y = new Date().getFullYear();
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
/* redondeo a céntimos: medio céntimo hacia arriba y simétrico en negativos (toFixed(8) quita el error binario: 36.855*100 = 3685.4999…) */
const r2 = n => {
    n = +n || 0;
    const a = Math.round(+(Math.abs(n) * 100).toFixed(8)) / 100;
    return n < 0 && a ? -a : a;
  },
  /* importes en formato español: 1.234,50 € */
  f = n => {
    const [e, d] = Math.abs(r2(n)).toFixed(2).split('.');
    return (r2(n) < 0 ? '-' : '') + e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + d + ' €';
  },
  sub = l => r2(l.cant * l.pu);
/* cantidades con coma decimal y «viajes» en plural */
const nEs = n => String(r2(n)).replace('.', ',');
const uPl = (u, c) => (u === 'viaje' && +c !== 1 ? 'viajes' : u || '');
let _u = 0;
const uid = () => Date.now() * 1000 + (_u++ % 1000),
  hoy = () => new Date().toISOString().slice(0, 10);
const DEF = () => ({
  v: 2,
  emp: {
    nombre: 'Electricista Autónomo',
    nif: '',
    dir: '',
    tel: '',
    iban: '',
    tarifa: 35,
    iva: 21,
    irpf: 0,
    logo: ''
  },
  pres: [],
  obras: [],
  stock: [],
  packs: [],
  horas: [],
  mats: [],
  gobra: [],
  dobra: [],
  gen: [],
  herr: [],
  cont: {},
  age: [],
  maq: [],
  clm: [],
  clr: [],
  cn: {},
  partes: [],
  pcl: [],
  cuad: [],
  cuadTpl: [],
  cuadVin: {},
  eanStk: {},
  cmp: [],
  dias: [],
  ayud: [],
  aypag: [],
  emc: [],
  fotos: [],
  fijos: [],
  veh: [],
  calcs: [],
  hpag: {},
  fijNew: [],
  cuadPx: {},
  lastBackup: ''
});
let S = DEF(),
  tab = 'home',
  per = 'all',
  sb = false;
const T = [
  ['pres', 'Presup.'],
  ['rech', 'Rechaz.'],
  ['proc', 'En proceso'],
  ['term', 'Terminadas'],
  ['agenda', 'Agenda'],
  ['stock', 'Stock'],
  ['herr', 'Herramientas'],
  ['gastos', 'Gastos'],
  ['bal', 'Balance'],
  ['rent', 'Rentab.'],
  ['est', 'Estadíst.'],
  ['rep', 'Reparaciones'],
  ['cv', 'Compra-venta'],
  ['chk', 'Checklists']
];
const stk = id => S.stock.find(s => s.id == id),
  obra = id => S.obras.find(o => o.id == id);
const wa = t =>
  `<a href="https://wa.me/34${esc(String(t).replace(/\D/g, ''))}" target="_blank" rel="noopener" style="color:#34d399">💬 ${esc(t)}</a>`;
const cobrado = o => r2(o.cobros.reduce((a, c) => a + c.i, 0));

function migrar(d) {
  if (d.v === 2) return Object.assign(DEF(), d);
  const n = DEF(),
    e = d.empresa || {};
  n.emp = {
    ...n.emp,
    nombre: e.nombre || n.emp.nombre,
    nif: e.nif || '',
    dir: e.direccion || '',
    tel: e.telefono || '',
    tarifa: e.tarifaHora || 35,
    iva: e.ivaPorcentaje || 21,
    logo: e.logoBase64 || ''
  };
  n.stock = (d.stock || []).map(s => ({ ...s, ivaC: 21 }));
  n.pres = (d.presupuestos || []).map(p => ({
    id: p.id,
    cliente: p.cliente,
    tel: p.telefono || '',
    dir: p.direccion || '',
    nif: '',
    estado: p.estado,
    iva: n.emp.iva,
    dto: 0,
    val: 30,
    fecha: p.fecha || hoy(),
    horas: p.horasEst || 0,
    ph: p.precioHoraEst || n.emp.tarifa,
    otros: p.otrosGastosEst || 0,
    lin: [
      ...(p.itemsStock || []).map(i => ({ mid: i.materialId, cant: i.cantidad })),
      ...(p.itemsLibres || []).map(i => ({ con: i.concepto, cant: i.cantidad, pv: i.precioVentaUnitario }))
    ]
  }));
  n.obras = (d.obras || []).map(o => ({
    id: o.id,
    nombre: o.nombre,
    tel: o.telefono || '',
    dir: o.direccion || '',
    nif: '',
    pres: o.presupuesto || 0,
    estado: o.estado,
    iva: n.emp.iva,
    irpf: 0,
    fecha: o.fecha || hoy(),
    cobros: [],
    fac: o.numFactura ? { num: o.numFactura, f: o.fecha || hoy(), v: '', pago: 'Transferencia' } : null,
    _c: o.estadoCobro === 'Cobrado'
  }));
  n.mats = (d.materialesObra || []).map(m => {
    const s = n.stock.find(x => x.id === m.materialId);
    return {
      id: m.id,
      obra: m.obraId,
      mid: m.materialId,
      nom: m.nombre,
      cant: m.cantidad,
      pc: m.precioCompra,
      pv: s ? s.precioVenta : m.precioCompra,
      ivaC: 21,
      f: hoy()
    };
  });
  n.horas = (d.horas || []).map(h => ({
    id: h.id,
    obra: h.obraId,
    h: h.horas,
    ph: h.precioHora,
    des: h.descripcion,
    f: h.fecha || hoy()
  }));
  n.gobra = (d.gastosObra || []).map(g => ({
    id: g.id,
    obra: g.obraId,
    con: g.concepto,
    imp: g.importe,
    iva: 21,
    f: g.fecha || hoy()
  }));
  n.gen = (d.gastosGenerales || []).map(g => ({
    id: g.id,
    cat: g.categoria,
    con: g.concepto,
    prov: '',
    imp: g.importe,
    iva: 21,
    f: g.fecha || hoy()
  }));
  return n;
}
function load() {
  try {
    const d = localStorage.getItem(K) || localStorage.getItem('elec_app_data_v15');
    if (d) {
      S = migrar(JSON.parse(d));
      S.obras.forEach(o => {
        if (o._c) {
          o.cobros = [{ f: o.fecha, i: otot(o).t }];
          delete o._c;
        }
      });
      S.pres.forEach(syncP);
    }
  } catch (e) {
    try {
      localStorage.setItem('elec_corrupt', localStorage.getItem(K) || '');
    } catch (_) {}
    S = DEF();
    toast('Datos dañados: se ha guardado una copia en "elec_corrupt" y se inicia vacío', 1);
  }
}
function save() {
  S.pres.forEach(tagTr);
  syncTouch();
  if (typeof ptPubAuto === 'function') ptPubAuto();
  if (USE_IDB) {
    schedule();
    return;
  }
  try {
    localStorage.setItem(K, JSON.stringify(S));
  } catch (e) {
    toast('⚠️ Almacenamiento lleno: haz copia y quita el logo', 1);
  }
}
function toast(m, err) {
  const t = document.createElement('div');
  t.textContent = m;
  t.style.cssText =
    'position:fixed;top:60px;left:50%;transform:translateX(-50%);padding:10px 16px;border-radius:8px;z-index:50;max-width:90%;background:' +
    (err ? '#9f1239' : '#047857');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

const norm = s =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
function form(title, fields, ok) {
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<form class="box"><h3 style="margin:0">${esc(title)}</h3>${fields
    .map(
      x =>
        /* sh: [campo, valor] = este campo solo se ve cuando ese otro desplegable tiene ese valor */
        (x.sh ? `<div data-sh="${x.sh[0]}" data-shv="${esc(x.sh[1])}">` : '') +
        `<label>${esc(x.l)}</label>` +
        (x.b
          ? `<input class="bq" data-k="${x.k}" placeholder="🔍 Escribe para buscar..." autocomplete="off"><input type="hidden" name="${x.k}"><div class="bl" data-k="${x.k}"></div>`
          : x.o
            ? `<select name="${x.k}">${x.o
                .map(v => {
                  const [a, b] = Array.isArray(v) ? v : [v, v];
                  return `<option value="${esc(a)}"${String(a) === String(x.v) ? ' selected' : ''}>${esc(b)}</option>`;
                })
                .join('')}</select>`
            : `<input name="${x.k}" type="${x.t || 'text'}"${x.t === 'number' ? ' step="any"' : ''} value="${esc(x.v ?? '')}"${x.r ? ' required' : ''}>`) +
        (x.sh ? '</div>' : '')
    )
    .join(
      ''
    )}<div class="row" style="margin-top:14px"><button type="button" class="btn" id="x">Cancelar</button><button class="btn p">Guardar</button></div></form>`;
  document.body.appendChild(o);
  o.querySelector('#x').onclick = () => o.remove();
  o.querySelectorAll('[data-sh]').forEach(w => {
    const s = o.querySelector(`select[name="${w.dataset.sh}"]`),
      ver = () => (w.style.display = s.value === w.dataset.shv ? '' : 'none');
    s.addEventListener('change', ver);
    ver();
  });
  o.querySelectorAll('.bq').forEach(q => {
    const k = q.dataset.k,
      items = fields.find(x => x.k === k).b,
      h = o.querySelector(`input[name="${k}"]`),
      l = o.querySelector(`.bl[data-k="${k}"]`);
    const pick = it => {
      h.value = it[0];
      q.value = it[1];
      l.innerHTML = '';
      l._r = null;
    };
    const show = () => {
      const w = norm(q.value).split(/\s+/).filter(Boolean);
      h.value = '';
      const r = items.filter(it => w.every(x => norm(it[1]).includes(x))).slice(0, 30);
      l._r = r;
      l.innerHTML = '';
      r.forEach(it => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'bi';
        b.textContent = it[1];
        b.onclick = () => pick(it);
        l.appendChild(b);
      });
      if (!r.length) l.innerHTML = '<div class="m" style="padding:8px">Sin coincidencias</div>';
    };
    q.oninput = q.onfocus = show;
    q.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (l._r && l._r[0]) pick(l._r[0]);
      }
    };
  });
  o.querySelector('form').onsubmit = e => {
    e.preventDefault();
    for (const x of fields)
      if (x.b && !o.querySelector(`input[name="${x.k}"]`).value)
        return toast('Elige un material de la lista', 1);
    if (ok(Object.fromEntries(new FormData(e.target))) !== false) {
      o.remove();
      save();
      render();
    }
  };
}
const ask = (m, fn) => {
  if (confirm(m)) {
    fn();
    save();
    render();
  }
};
