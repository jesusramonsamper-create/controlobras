/* ---------- herramientas ---------- */
const ubT = h =>
  h.ub === 'Obra'
    ? 'En obra: ' +
      (obra(h.ob) ? obra(h.ob).nombre + (obra(h.ob).desc ? ' · ' + obra(h.ob).desc : '') : '(obra borrada)') +
      (h.lleva
        ? (h.lleva.q === 'Yo' ? ' · 🚚 te la llevaste el ' : ' · 🚚 se la llevó ' + h.lleva.q + ' el ') +
          fD(h.lleva.f)
        : '')
    : h.ub || 'Sin ubicación';
const ubF = h => [
  { k: 'ub', l: '¿Dónde está?', o: ['Taller', 'Furgoneta', 'Obra'], v: h.ub || 'Taller' },
  {
    k: 'ob',
    l: 'Si está en una obra, elige cuál',
    o: [['', '— ninguna —'], ...S.obras.map(o => [o.id, o.nombre + (o.desc ? ' · ' + o.desc : '')])],
    v: h.ob || ''
  }
];
const ubV = d => {
  if (d.ub === 'Obra' && !d.ob) {
    toast('Elige en qué obra está', 1);
    return null;
  }
  return { ub: d.ub, ob: d.ub === 'Obra' ? +d.ob : '', lleva: undefined, ant: undefined };
};
function fHerr(id) {
  const h = (S.herr || []).find(x => x.id == id) || {};
  form(
    id ? 'Editar herramienta' : 'Nueva herramienta',
    [
      { k: 'nom', l: 'Nombre', v: h.nom, r: 1 },
      { k: 'pr', l: 'Precio € (sin IVA)', t: 'number', v: h.pr, r: 1 },
      { k: 'iva', l: 'IVA %', o: [21, 10, 4, 0], v: h.iva ?? 21 },
      { k: 'f', l: 'Fecha de compra', t: 'date', v: h.f || hoy() },
      { k: 'des', l: 'Descripción breve', v: h.des },
      ...ubF(h)
    ],
    d => {
      const u = ubV(d);
      if (!u) return false;
      const x = { nom: d.nom, pr: +d.pr || 0, iva: +d.iva, f: d.f, des: d.des, ...u };
      S.herr = S.herr || [];
      if (h.id) Object.assign(h, x);
      else S.herr.push({ id: uid(), ...x });
    }
  );
}
function fUbi(id) {
  const h = S.herr.find(x => x.id == id);
  form('¿Dónde está: ' + h.nom + '?', ubF(h), d => {
    const u = ubV(d);
    if (!u) return false;
    Object.assign(h, u);
  });
}

const delHerr = id =>
  ask('¿Borrar herramienta?', () => {
    S.herr = S.herr.filter(h => h.id != id);
    HS.delete(id);
  });
const HS = new Set();
let hf = 'all';
const hUb = h => h.ub || 'none';
function hSel(id, on) {
  on ? HS.add(id) : HS.delete(id);
  hBar();
}
function hBar() {
  const e = $('hbar');
  if (!e) return;
  e.innerHTML = HS.size
    ? `<div class="card" style="margin:0;display:flex;gap:8px;align-items:center;justify-content:space-between;box-shadow:0 6px 20px #000a"><b>${HS.size} seleccionada${HS.size == 1 ? '' : 's'}</b><span style="display:flex;gap:8px"><button class="btn p" onclick="hMover()">📍 Mover</button><button class="btn" aria-label="Quitar selección" onclick="HS.clear();render()">✕</button></span></div>`
    : '';
}
function hAll() {
  const rows = [...document.querySelectorAll('#hl [data-id]')].filter(x => x.style.display !== 'none'),
    all = rows.length > 0 && rows.every(x => HS.has(+x.dataset.id));
  rows.forEach(x => {
    const id = +x.dataset.id;
    all ? HS.delete(id) : HS.add(id);
    x.querySelector('input').checked = !all;
  });
  hBar();
}
function hMover() {
  if (!HS.size) return;
  form('Mover ' + HS.size + ' herramienta' + (HS.size == 1 ? '' : 's'), ubF({}), d => {
    const u = ubV(d);
    if (!u) return false;
    HS.forEach(id => {
      const h = S.herr.find(x => x.id == id);
      if (h) Object.assign(h, u);
    });
    HS.clear();
  });
}
function rHerr() {
  const A = [...(S.herr || [])].sort((a, b) => String(b.f).localeCompare(String(a.f))),
    tot = r2(A.reduce((a, h) => a + h.pr, 0)),
    cn = k => A.filter(h => hUb(h) === k).length,
    L = hf === 'all' ? A : A.filter(h => hUb(h) === hf),
    chips = [
      ['all', 'Todas', A.length],
      ['Taller', '🏠 Taller', cn('Taller')],
      ['Furgoneta', '🚐 Furgoneta', cn('Furgoneta')],
      ['Obra', '🏗️ En obra', cn('Obra')],
      ['none', '❓ Sin ubicar', cn('none')]
    ];
  return `<div class="row"><h3>Herramientas</h3><button class="btn p" onclick="fHerr()">+ Herramienta</button></div><p class="m">${A.length} herramienta${A.length === 1 ? '' : 's'} · Total invertido: <b>${f(tot)}</b> (cuenta como gasto en el Balance)</p>
 <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${chips.map(([k, n, c]) => `<button class="btn${k === hf ? ' p' : ''}" onclick="hf='${k}';HS.clear();render()">${n} · ${c}</button>`).join('')}</div>
 ${bx('herr', 'Buscar herramienta, obra o lugar...')}<div style="margin:4px 0 8px"><button class="btn" onclick="hAll()">☑️ Marcar / desmarcar todas las que se ven</button></div>
 <div class="card" id="hl">${L.map(h => `<div class="ln" data-id="${h.id}" data-s="${esc(norm([h.nom, h.des, ubT(h)].join(' ')))}"><span style="display:flex;gap:12px;align-items:flex-start"><input type="checkbox" ${HS.has(h.id) ? 'checked' : ''} onchange="hSel(${h.id},this.checked)" aria-label="Seleccionar" style="width:24px;height:24px;flex-shrink:0;margin-top:2px"><span><b>${esc(h.nom)}</b><br><span class="m">📍 ${esc(ubT(h))}</span><br><span class="m" style="white-space:nowrap"><b style="color:#fbbf24">${f(h.pr)}</b> · ${esc(h.f || '—')}</span>${h.des ? `<br><span class="m">${esc(h.des)}</span>` : ''}</span></span><span><button class="btn" aria-label="Cambiar ubicación" onclick="fUbi(${h.id})">📍</button> <button class="btn" aria-label="Editar" onclick="fHerr(${h.id})">✏️</button> <button class="btn ko" aria-label="Borrar" onclick="delHerr(${h.id})">🗑️</button></span></div>`).join('') || '<p class="m">No hay herramientas aquí.</p>'}</div><div id="hbar" style="position:sticky;bottom:10px;z-index:3"></div>`;
}
