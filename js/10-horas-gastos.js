/* ---------- horas y gastos ---------- */
function rHoras() {
  const hs = S.horas.filter(h => inP(h.f)),
    th = r2(hs.reduce((a, h) => a + h.h, 0)),
    te = r2(hs.filter(h => !h.nf).reduce((a, h) => a + h.h * h.ph, 0));
  return `<div class="row"><h3>Horas</h3>${perSel()}<button class="btn p" onclick="fHora()">+ Horas</button></div><p class="m">Total periodo: ${th}h (${f(te)})</p><div class="card">${
    hs
      .map(h => {
        const o = obra(h.obra);
        return `<div class="ln"><span>${esc(o ? o.nombre : 'Obra')} <span class="m">${esc(fD(h.f))}</span><br><span class="m">${h.h}h × ${h.ph}€ · ${esc(h.des)}${h.nf ? ' · no se cobra' : ''}</span></span><span><b>${f(h.h * h.ph)}</b> <button class="btn" aria-label="Editar" onclick="fHora(null,${h.id})">✏️</button> <button class="btn ko" aria-label="Borrar" onclick="delHora(${h.id})">🗑️</button></span></div>`;
      })
      .join('') || '<p class="m">Sin horas en este periodo.</p>'
  }</div>`;
}
function fGen(id) {
  const g = id ? S.gen.find(x => x.id == id) : {},
    V = S.veh || [];
  form(
    id ? 'Editar gasto' : 'Gasto general',
    [
      {
        k: 'cat',
        l: 'Categoría',
        o: ['Furgoneta / Gasolina', 'Comidas / Dietas', 'Seguros / Autónomo', 'Varios / Otros'],
        v: g.cat
      },
      { k: 'con', l: 'Concepto', v: g.con, r: 1 },
      { k: 'prov', l: 'Proveedor', v: g.prov },
      { k: 'imp', l: 'Importe sin IVA', t: 'number', v: g.imp, r: 1 },
      {
        k: 'iva',
        l: 'IVA % (0 si no deducible: cuota autónomo, seguros...)',
        o: [21, 10, 4, 0],
        v: g.iva ?? 21
      },
      { k: 'f', l: 'Fecha', t: 'date', v: g.f || hoy() },
      ...(g.rep
        ? [
            { k: 'km', l: 'Km del cuentakilómetros', t: 'number', v: g.km },
            { k: 'l', l: 'Litros', t: 'number', v: g.l }
          ]
        : []),
      ...(V.length
        ? [
            {
              k: 'veh',
              l: '¿Es de un vehículo? (para su coste por km)',
              o: [['', 'No'], ...V.map(v => [v.id, v.nom])],
              v: g.veh ?? ''
            }
          ]
        : [])
    ],
    d => {
      const x = { cat: d.cat, con: d.con, prov: d.prov, imp: +d.imp || 0, iva: +d.iva, f: d.f };
      if (g.rep) {
        x.km = +d.km || 0;
        x.l = +d.l || 0;
      }
      if (V.length) {
        if (d.veh) x.veh = +d.veh;
        else delete g.veh;
      }
      if (id) Object.assign(g, x);
      else S.gen.push({ id: uid(), ...x });
    }
  );
}
const delGen = id => ask('¿Borrar gasto?', () => (S.gen = S.gen.filter(g => g.id != id)));
function rGastos() {
  fijosAuto();
  const gs = S.gen.filter(g => inP(g.f)).sort((a, b) => String(b.f).localeCompare(String(a.f))),
    tg = r2(gs.reduce((a, g) => a + g.imp, 0)),
    hu = hucha(),
    fa = FIJ().filter(x => !x.off),
    va = VEH().flatMap(vehAv);
  return `<div class="hg" style="margin-bottom:12px">${tileA("go('hucha')", '🐷', 'Hucha de impuestos', hu.deb > hu.ap ? 'Aparta ' + f(r2(hu.deb - hu.ap)) : 'Cubierto 👍')}${tileA("go('fijos')", '🔁', 'Gastos fijos', fa.length ? pl(fa.length, 'fijo', 'fijos') + ' · ' + f(r2(fa.reduce((a, x) => a + fijoMes(x), 0))) + '/mes' : 'Autónomo, seguros…')}${tileA("go('veh')", '🚐', 'Furgoneta', va.length ? '⚠️ ' + pl(va.length, 'aviso', 'avisos') : VEH().length ? 'Consumo y vencimientos' : 'Añádela')}</div>
 <div class="row"><h3>Gastos generales</h3>${perSel()}<span>${VEH().length ? '<button class="btn" onclick="fRepo()">⛽ Repostaje</button> ' : ''}<button class="btn ok" onclick="tkFoto()">🧾 Foto del ticket</button> <button class="btn ko" onclick="fGen()">+ Gasto</button></span></div><p class="m">Total periodo (sin IVA): ${f(tg)}</p>${bx('gastos', 'Buscar gasto (concepto, categoría, proveedor)...')}<div class="card">${gs.map(g => `<div class="ln" data-s="${esc(norm([g.con, g.cat, g.prov, g.f].join(' ')))}"><span>${g.fijo ? '🔁 ' : g.rep ? '⛽ ' : g.tk ? '🧾 ' : ''}${esc(g.con)} <span class="m">${esc(fD(g.f))}</span><br><span class="m">${esc(g.cat)}${g.prov ? ' · ' + esc(g.prov) : ''} · IVA ${g.iva}%${g.rep ? ' · ' + fN(g.l) + ' l · ' + fKm(g.km) : ''}${g.fijo ? ' · fijo, apuntado solo' : ''}</span></span><span><b style="color:#fb7185">-${f(g.imp)}</b>${typeof tkBtn === 'function' ? tkBtn(g.tk) : ''} <button class="btn" aria-label="Editar" onclick="fGen(${g.id})">✏️</button> <button class="btn ko" aria-label="Borrar" onclick="delGen(${g.id})">🗑️</button></span></div>`).join('') || '<p class="m">Sin gastos en este periodo.</p>'}</div>`;
}
