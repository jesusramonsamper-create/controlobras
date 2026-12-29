/* ---------- clientes: ficha con todo su historial ----------
   No hay una lista aparte: los clientes salen de las obras, averías, reparaciones, presupuestos y partes.
   Se juntan los que tienen el mismo teléfono o el mismo nombre (sin tildes ni mayúsculas).
   S.cliN = { clave: 'nota del cliente' } (la nota se guarda con cada clave del cliente, para no perderla
   si luego se añade el teléfono). */
let CLIA = null; // cliente abierto (una de sus claves)
const cliTel = t =>
  String(t || '')
    .replace(/\D/g, '')
    .slice(-9);
const cliNomK = n =>
  'N' +
  norm(n || '')
    .replace(/\s+/g, ' ')
    .trim();
function cliRegs() {
  const R = [];
  S.obras.forEach(o =>
    R.push({
      t: 'o',
      x: o,
      nom: o.nombre,
      tel: o.tel,
      dir: o.dir,
      mail: o.mail,
      nif: o.nif,
      f: o.fecha || ''
    })
  );
  S.pres
    .filter(p => p.estado !== 'Aceptado' || !S.obras.some(o => o.presId == p.id))
    .forEach(p =>
      R.push({
        t: 'p',
        x: p,
        nom: p.cliente,
        tel: p.tel,
        dir: p.dir,
        mail: p.mail,
        nif: p.nif,
        f: p.fecha || ''
      })
    );
  (S.pcl || [])
    .filter(p => !p.dias)
    .forEach(p => {
      const o = p.obra != null ? obra(p.obra) : null;
      R.push({
        t: 'c',
        x: p,
        nom: o ? o.nombre : p.cliente,
        tel: o ? o.tel : p.tel,
        dir: p.dirT || (o && o.dir),
        f: p.f || ''
      });
    });
  return R.filter(r => String(r.nom || '').trim());
}
/* agrupa por teléfono o nombre */
function cliTodos() {
  const R = cliRegs(),
    par = R.map((_, i) => i),
    raiz = i => (par[i] === i ? i : (par[i] = raiz(par[i]))),
    une = (a, b) => (par[raiz(a)] = raiz(b)),
    vis = {};
  R.forEach((r, i) => {
    r.ks = [cliNomK(r.nom)];
    if (cliTel(r.tel).length === 9) r.ks.push('T' + cliTel(r.tel));
    r.ks.forEach(k => (k in vis ? une(i, vis[k]) : (vis[k] = i)));
  });
  const G = {};
  R.forEach((r, i) => (G[raiz(i)] = G[raiz(i)] || []).push(r));
  return Object.values(G).map(L => {
    L.sort((a, b) => String(b.f).localeCompare(String(a.f)));
    const uniq = (k, f = x => x) => [
        ...new Set(
          L.map(r => String(r[k] || '').trim())
            .filter(Boolean)
            .map(f)
        )
      ],
      O = L.filter(r => r.t === 'o').map(r => r.x),
      D = O.flatMap(o => (typeof docsO === 'function' ? docsO(o) : []));
    return {
      k: L[0].ks[L[0].ks.length - 1],
      ks: [...new Set(L.flatMap(r => r.ks))],
      /* el nombre: el de su último trabajo (obra o avería) y, si no hay, el más reciente */
      nom: (L.find(r => r.t === 'o') || L[0]).nom.trim(),
      tels: uniq('tel'),
      dirs: uniq('dir'),
      mail: uniq('mail')[0] || '',
      nif: uniq('nif')[0] || '',
      L,
      O,
      ult: L[0].f,
      fact: r2(D.reduce((a, d) => a + d.t, 0)),
      pen: r2(D.reduce((a, d) => a + d.pen, 0)),
      cob: r2(O.reduce((a, o) => a + cobrado(o), 0)),
      h: r2(S.horas.filter(h => O.some(o => o.id == h.obra)).reduce((a, h) => a + h.h, 0))
    };
  });
}
const cliDe = k => cliTodos().find(c => c.ks.includes(k));
/* el cliente de una obra, presupuesto o parte (para el botón «👤 Cliente») */
const cliDeObra = o => cliDe(cliTel(o.tel).length === 9 ? 'T' + cliTel(o.tel) : cliNomK(o.nombre));
const cliNota = c => {
  const N = S.cliN || {};
  for (const k of c.ks) if (N[k]) return N[k];
  return '';
};
function cliNotaSet(k, v) {
  const c = cliDe(k);
  if (!c) return;
  S.cliN = S.cliN || {};
  c.ks.forEach(x => {
    if (v.trim()) S.cliN[x] = v.trim().slice(0, 2000);
    else delete S.cliN[x];
  });
  save();
  toast('Nota guardada');
}
const cliAbrir = k => {
  CLIA = k;
  tab = 'clientes';
  render();
  scrollTo(0, 0);
};
/* ir a la obra dentro de su apartado */
function cliIrObra(id) {
  const o = obra(id);
  if (!o) return;
  const act = o.estado !== 'Terminada';
  tab = o.aver
    ? act
      ? 'aver'
      : 'averterm'
    : o.rep
      ? o.rt === 'adm'
        ? act
          ? 'rsp'
          : 'rspterm'
        : act
          ? 'rproc'
          : 'rterm'
      : act
        ? 'proc'
        : 'term';
  if (['rproc', 'rsp', 'aver'].includes(tab)) rpf = 'all';
  OBA.add(o.id);
  render();
  setTimeout(() => {
    const e = [...document.querySelectorAll('#m details.ob')].find(
      d => d.open && d.getAttribute('ontoggle').includes('(' + o.id + ',')
    );
    if (e) e.scrollIntoView({ block: 'start' });
  }, 120);
}
const cliTipo = o =>
  o.aver ? '🚨 Avería' : o.rep ? '⚙️ Reparación' : o.pres > 0 ? '🏗️ Obra' : '🛠️ Por administración';
function cliHist(c) {
  return c.L.map(r => {
    const x = r.x;
    if (r.t === 'o') {
      const d = typeof docsO === 'function' ? docsO(x) : [],
        pen = r2(d.reduce((a, z) => a + z.pen, 0)),
        tot = d.length ? r2(d.reduce((a, z) => a + z.t, 0)) : otot(x).t,
        mq = x.maqId && typeof mqN === 'function' && S.maq.find(m => m.id == x.maqId);
      return `<button type="button" class="ln" onclick="cliIrObra(${x.id})" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer;align-items:center"><span>${cliTipo(x)} · ${esc(fD(r.f))}<br><b>${esc(x.desc || '—')}</b><br><span class="m">${esc(x.estado || '')}${x.fac ? ' · factura ' + esc(x.fac.num) : ''}${mq ? ' · ⚙️ ' + esc(mqN(mq)) : ''}${x.dir ? ' · 📍 ' + esc(x.dir) : ''}</span></span><span style="text-align:right;white-space:nowrap"><b>${f(tot)}</b>${pen > 0.005 ? `<br><span style="color:#fbbf24">debe ${f(pen)}</span>` : d.length ? '<br><span class="m">✅ cobrada</span>' : ''}</span></button>`;
    }
    if (r.t === 'p')
      return `<button type="button" class="ln" onclick="pdfPres(${x.id})" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer;align-items:center"><span>📝 Presupuesto P${esc(x.num || '')} · ${esc(fD(r.f))}<br><b>${esc(x.desc || '—')}</b><br><span class="m">${esc(x.estado || '')}</span></span><span>›</span></button>`;
    return `<button type="button" class="ln" onclick="pclVer(${typeof x.id === 'string' ? "'" + esc(x.id) + "'" : x.id})" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer;align-items:center"><span>📄 Parte ${esc(x.num || '')} · ${esc(fD(r.f))}<br><b>${esc(
      String(x.trab || x.desc || '—')
        .split('\n')[0]
        .slice(0, 90)
    )}</b><br><span class="m">${x.firma ? '✍️ firmado por ' + esc(x.firma.n) : 'sin firmar'}</span></span><span>›</span></button>`;
  }).join('');
}
function rCliFicha(c) {
  const tel = c.tels[0] || '',
    box = (t, v, col) =>
      `<div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">${t}</div><b${col ? ` style="color:${col}"` : ''}>${v}</b></div>`;
  return `<div class="row"><button class="btn" onclick="CLIA=null;render()">‹ Clientes</button></div>
 <div class="card"><b style="font-size:20px">👤 ${esc(c.nom)}</b>
 ${c.tels.map(t => `<div style="margin-top:6px">📞 <a href="tel:${esc(t.replace(/\s/g, ''))}" style="color:#38bdf8">${esc(t)}</a> · ${wa(t)}</div>`).join('')}
 ${c.dirs.map(d => `<div style="margin-top:6px">📍 <a href="https://maps.google.com/?q=${encodeURIComponent(d)}" target="_blank" rel="noopener" style="color:#38bdf8">${esc(d)}</a></div>`).join('')}
 ${c.mail ? `<div style="margin-top:6px">✉️ ${esc(c.mail)}</div>` : ''}${c.nif ? `<div class="m" style="margin-top:6px">NIF ${esc(c.nif)}</div>` : ''}
 <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:12px 0">${box('Facturado', f(c.fact))}${box('Cobrado', f(c.cob))}${box('Te debe', f(c.pen), c.pen > 0.005 ? '#fbbf24' : '#34d399')}</div>
${cliDebe(c)}
 <p class="m" style="margin:0">${c.O.length} trabajo${c.O.length == 1 ? '' : 's'} · ${hTxt(c.h)} trabajadas${c.ult ? ' · último el ' + esc(fD(c.ult)) : ''}</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn ok" onclick="avRapida(cliDe('${esc(c.k)}'))">⚡ Avería rápida</button><button class="btn p" onclick="cliPres('${esc(c.k)}')">📝 Presupuesto</button></div>
 <label for="cli-n" style="margin-top:12px">📌 Nota del cliente (solo para ti)</label><textarea id="cli-n" rows="2" style="width:100%;padding:10px;border:1px solid var(--b);border-radius:10px;background:var(--bg);color:inherit;font:inherit;box-sizing:border-box" placeholder="Ej.: la llave la tiene la vecina del 2º, tiene perro" onchange="cliNotaSet('${esc(c.k)}',this.value)">${esc(cliNota(c))}</textarea></div>
 ${typeof cliRevs === 'function' ? cliRevs(c) : ''}
 <h3 style="margin-top:16px">Historial · ${c.L.length}</h3><div class="card" style="padding:4px 12px">${cliHist(c)}</div>`;
}
/* presupuesto nuevo con sus datos */
function cliPres(k) {
  const c = cliDe(k);
  if (!c) return;
  fPres();
  setTimeout(() => {
    const s = (n, v) => {
      const x = document.querySelector(`.ov [name="${n}"]`);
      if (x && v) x.value = v;
    };
    s('cliente', c.nom);
    s('tel', c.tels[0]);
    s('dir', c.dirs[0]);
    s('mail', c.mail);
    s('nif', c.nif);
  }, 30);
}
function rClientes() {
  const C = cliTodos();
  if (CLIA) {
    const c = C.find(x => x.ks.includes(CLIA));
    if (c) return rCliFicha(c);
    CLIA = null;
  }
  C.sort((a, b) => String(b.ult).localeCompare(String(a.ult)) || a.nom.localeCompare(b.nom));
  const debe = C.filter(c => c.pen > 0.005);
  return `<div class="row"><h3>👥 Clientes · ${C.length}</h3><button class="btn ok" onclick="avRapida()">⚡ Avería rápida</button></div>
 <input id="cli-q" type="search" placeholder="🔍 Nombre, teléfono o dirección" autocomplete="off" oninput="cliFiltra(this.value)" style="margin:8px 0;width:100%;box-sizing:border-box">
 ${debe.length ? `<p class="m" style="margin:0 0 8px">💶 ${debe.length} te deben dinero: ${f(debe.reduce((a, c) => a + c.pen, 0))}</p>` : ''}
 <div id="cli-l">${
   C.map(
     c =>
       `<button type="button" class="card" data-s="${esc(norm([c.nom, ...c.tels, ...c.tels.map(cliTel), ...c.dirs, c.mail].join(' ')))}" onclick="cliAbrir('${esc(c.k)}')" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin:8px 0"><div class="row"><b>${esc(c.nom)}</b>${c.pen > 0.005 ? `<span class="tag" style="color:#fbbf24">debe ${f(c.pen)}</span>` : ''}</div><div class="m">${[c.tels[0], c.dirs[0]].filter(Boolean).map(esc).join(' · ') || '—'}</div><div class="m">${c.O.length} trabajo${c.O.length == 1 ? '' : 's'}${c.ult ? ' · último el ' + esc(fD(c.ult)) : ''}</div></button>`
   ).join('') ||
   '<div class="card"><p class="m" style="margin:0">Aún no hay clientes. Salen solos de tus obras, averías, presupuestos y partes.</p></div>'
 }</div>`;
}
function cliFiltra(v) {
  const w = norm(v).split(/\s+/).filter(Boolean);
  document.querySelectorAll('#cli-l [data-s]').forEach(e => {
    e.style.display = w.every(p => e.dataset.s.includes(p)) ? '' : 'none';
  });
}

/* facturas que te debe, con el botón de recordar (mismo mensaje que en «Pendiente de cobro») */
function cliDebe(c) {
  const L = facPend().filter(x => c.O.includes(x.o));
  if (!L.length) return '';
  return `<div style="margin:0 0 10px">${L.map(({ o, d, pen, ven }) => {
    const nq = JSON.stringify(d.num).replace(/"/g, "'"),
      rc = (d.ant || d.fac).rec || [];
    return `<div class="ln" style="align-items:center"><span>${ven ? '🔴' : '⏳'} ${esc(d.num)} · ${f(pen)}<br><span class="m">${d.v ? (ven ? 'venció el ' : 'vence el ') + esc(fD(d.v)) : 'emitida el ' + esc(fD(d.f))}${rc.length ? ' · recordado ' + pl(rc.length, 'vez', 'veces') : ''}</span></span><span><button class="btn ok" onclick="recWa(${o.id},${esc(nq)})">💬 Recordar</button><button class="btn p" onclick="fCob(${o.id})">+ Cobro</button></span></div>`;
  }).join('')}</div>`;
}
