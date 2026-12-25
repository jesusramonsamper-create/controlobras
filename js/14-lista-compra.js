/* ---------- lista de la compra ---------- */
const bajos = () => S.stock.filter(s => s.cantidad <= (s.stockMinimo ?? 5)),
  comprar = s => Math.max(1, Math.ceil((s.stockMinimo ?? 5) * 2 - s.cantidad));
function listaCompra() {
  const L = bajos().sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (!L.length) return toast('Todo el stock está por encima del mínimo');
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<div class="box"><h3 style="margin:0">🛒 Lista de la compra</h3><p class="m">Sugerencia: reponer hasta el doble del mínimo. Cambia las cantidades si quieres.</p>${L.map(s => `<div class="ln" style="align-items:center"><span>${esc(s.nombre)}<br><span class="m">Hay ${s.cantidad} ${esc(s.unidad)} · mínimo ${s.stockMinimo ?? 5}</span></span><span><input type="number" step="any" min="0" data-i="${s.id}" value="${comprar(s)}" style="width:72px"> <span class="m">${esc(s.unidad)}</span></span></div>`).join('')}<div class="row" style="margin-top:12px;flex-wrap:wrap;gap:6px"><span><button class="btn ok" id="lw">💬 WhatsApp</button><button class="btn" id="lc">📋 Copiar</button><button class="btn p" id="lr">📥 Ya lo he comprado</button></span><button class="btn" id="lx">Cerrar</button></div></div>`;
  document.body.appendChild(o);
  const txt = () =>
    '🛒 Lista de la compra\n' +
    [...o.querySelectorAll('input[data-i]')]
      .filter(i => +i.value > 0)
      .map(i => {
        const s = stk(i.dataset.i);
        return '• ' + s.nombre + ': ' + i.value + ' ' + s.unidad;
      })
      .join('\n');
  o.querySelector('#lx').onclick = () => o.remove();
  o.querySelector('#lr').onclick = () => {
    const a = [...o.querySelectorAll('input[data-i]')]
      .map(i => ({ id: +i.dataset.i, q: +i.value }))
      .filter(x => x.q > 0);
    o.remove();
    CMP = null;
    cmpLista(a);
  };
  o.querySelector('#lw').onclick = () =>
    window.open('https://wa.me/?text=' + encodeURIComponent(txt()), '_blank');
  o.querySelector('#lc').onclick = () => {
    (navigator.clipboard ? navigator.clipboard.writeText(txt()) : Promise.reject())
      .then(() => toast('Lista copiada'))
      .catch(() => toast('No se pudo copiar', 1));
  };
}
