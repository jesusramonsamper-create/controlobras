/* ---------- clientes: ficha con todo su historial ----------
   No hay una lista aparte: los clientes salen de las obras, averías, reparaciones, presupuestos y partes.
   Se juntan los que tienen el mismo teléfono o el mismo nombre (sin tildes ni mayúsculas).
   S.cliN = { clave: 'nota del cliente' } (la nota se guarda con cada clave del cliente, para no perderla
   si luego se añade el teléfono). */
let CLIA = null; // cliente abierto (una de sus claves)
/* S.clis = fichas guardadas: { id, nom, nif, tipo, cont, tel, tel2, mail, dir, dirF, iva, pago, nota, f, al: [claves que tenía] } */
const CLS = () => S.clis || (S.clis = []);
const CLI_TIPOS = ['Particular', 'Empresa', 'Comunidad de vecinos', 'Administración'];
const CLI_TIPO_IC = { Particular: '👤', Empresa: '🏢', 'Comunidad de vecinos': '🏘️', Administración: '🏛️' };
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
  /* clientes guardados a mano (ficha con sus datos) */
  CLS().forEach(c =>
    R.push({
      t: 'k',
      x: c,
      nom: c.nom,
      tel: c.tel,
      tel2: c.tel2,
      dir: c.dir,
      mail: c.mail,
      nif: c.nif,
      f: c.f || ''
    })
  );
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
    [r.tel, r.tel2].forEach(t => cliTel(t).length === 9 && r.ks.push('T' + cliTel(t)));
    if (r.t === 'k') r.ks.push('K' + r.x.id, ...(r.x.al || []));
    r.ks.forEach(k => (k in vis ? une(i, vis[k]) : (vis[k] = i)));
  });
  const G = {};
  R.forEach((r, i) => (G[raiz(i)] = G[raiz(i)] || []).push(r));
  return Object.values(G).map(T => {
    T.sort((a, b) => String(b.f).localeCompare(String(a.f)));
    /* la ficha guardada manda; el resto de datos salen de sus trabajos */
    const K = (T.find(r => r.t === 'k') || {}).x,
      L = T.filter(r => r.t !== 'k'),
      uniq = k => [
        ...new Set(
          [...(K ? [K[k], k === 'tel' ? K.tel2 : ''] : []), ...L.map(r => r[k])]
            .map(x => String(x || '').trim())
            .filter(Boolean)
        )
      ],
      O = L.filter(r => r.t === 'o').map(r => r.x),
      D = O.flatMap(o => (typeof docsO === 'function' ? docsO(o) : []));
    return {
      k: K ? 'K' + K.id : T[0].ks.find(x => x[0] === 'T') || T[0].ks[0],
      ks: [...new Set(T.flatMap(r => r.ks))],
      K,
      /* el nombre: el de la ficha; si no hay, el de su último trabajo (obra o avería) o el más reciente */
      nom: (K ? K.nom : (L.find(r => r.t === 'o') || L[0]).nom).trim(),
      tels: uniq('tel'),
      dirs: uniq('dir'),
      mail: uniq('mail')[0] || '',
      nif: uniq('nif')[0] || '',
      iva: K && K.iva !== '' && K.iva != null ? +K.iva : null,
      pago: (K && K.pago) || '',
      L,
      O,
      ult: (L[0] || {}).f || '',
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
  if (c.K && c.K.nota) return c.K.nota;
  const N = S.cliN || {};
  for (const k of c.ks) if (N[k]) return N[k];
  return '';
};
function cliNotaSet(k, v) {
  const c = cliDe(k);
  if (!c) return;
  if (c.K) {
    c.K.nota = v.trim().slice(0, 2000);
    save();
    return toast('Nota guardada');
  }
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
 <div class="card"><div class="row" style="align-items:flex-start;flex-wrap:nowrap"><b style="font-size:20px">${CLI_TIPO_IC[(c.K && c.K.tipo) || ''] || '👤'} ${esc(c.nom)}</b><button class="btn p" onclick="fCli('${esc(c.k)}')">✏️ Editar datos</button></div>
 ${c.K && c.K.tipo ? `<div class="m" style="margin-top:2px">${esc(c.K.tipo)}</div>` : ''}${c.K && c.K.cont ? `<div style="margin-top:6px">🙋 Contacto: <b>${esc(c.K.cont)}</b></div>` : ''}
 ${c.tels.map(t => `<div style="margin-top:6px">📞 <a href="tel:${esc(t.replace(/\s/g, ''))}" style="color:#38bdf8">${esc(t)}</a> · ${wa(t)}</div>`).join('')}
 ${c.dirs.map(d => `<div style="margin-top:6px">📍 <a href="https://maps.google.com/?q=${encodeURIComponent(d)}" target="_blank" rel="noopener" style="color:#38bdf8">${esc(d)}</a></div>`).join('')}
 ${c.mail ? `<div style="margin-top:6px">✉️ <a href="mailto:${esc(c.mail)}" style="color:#38bdf8">${esc(c.mail)}</a></div>` : ''}${c.K && c.K.dirF ? `<div style="margin-top:6px">🏛️ Dirección fiscal: ${esc(c.K.dirF)}</div>` : ''}${c.nif ? `<div style="margin-top:6px">🪪 NIF/CIF: <b>${esc(c.nif)}</b></div>` : ''}${c.iva != null || c.pago ? `<div class="m" style="margin-top:6px">${[c.iva != null ? 'IVA habitual ' + c.iva + ' %' : '', c.pago ? 'Paga por ' + esc(c.pago) : ''].filter(Boolean).join(' · ')}</div>` : ''}${!c.K ? `<p class="m" style="margin:8px 0 0">Estos datos salen de sus trabajos. Con «✏️ Editar datos» completas su ficha.</p>` : ''}
 <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:12px 0">${box('Facturado', f(c.fact))}${box('Cobrado', f(c.cob))}${box('Te debe', f(c.pen), c.pen > 0.005 ? '#fbbf24' : '#34d399')}</div>
${cliDebe(c)}
 <p class="m" style="margin:0">${c.O.length} trabajo${c.O.length == 1 ? '' : 's'} · ${hTxt(c.h)} trabajadas${c.ult ? ' · último el ' + esc(fD(c.ult)) : ''}</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn ok" onclick="avRapida(cliDe('${esc(c.k)}'))">⚡ Avería rápida</button><button class="btn p" onclick="cliPres('${esc(c.k)}')">📝 Presupuesto</button></div>
 <label for="cli-n" style="margin-top:12px">📌 Nota del cliente (solo para ti)</label><textarea id="cli-n" rows="2" style="width:100%;padding:10px;border:1px solid var(--b);border-radius:10px;background:var(--bg);color:inherit;font:inherit;box-sizing:border-box" placeholder="Ej.: la llave la tiene la vecina del 2º, tiene perro" onchange="cliNotaSet('${esc(c.k)}',this.value)">${esc(cliNota(c))}</textarea></div>
 ${typeof cliRevs === 'function' ? cliRevs(c) : ''}
 ${cliFacs(c)}${cliMaqs(c)}${cliFotos(c)}
 <h3 style="margin-top:16px">Historial · ${c.L.length}</h3><div class="card" style="padding:4px 12px">${cliHist(c) || '<p class="m">Aún no tiene trabajos.</p>'}</div>
 ${c.K && !c.L.length ? `<button class="btn ko" style="margin-top:12px" onclick="cliBorrar(${c.K.id})">🗑️ Borrar este cliente</button>` : ''}`;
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
  return `<div class="row"><h3>👥 Clientes · ${C.length}</h3><span><button class="btn p" onclick="fCli()">➕ Nuevo cliente</button> <button class="btn ok" onclick="avRapida()">⚡ Avería</button></span></div>
 <input id="cli-q" type="search" placeholder="🔍 Nombre, teléfono o dirección" autocomplete="off" oninput="cliFiltra(this.value)" style="margin:8px 0;width:100%;box-sizing:border-box">
 ${debe.length ? `<p class="m" style="margin:0 0 8px">💶 ${debe.length} te deben dinero: ${f(debe.reduce((a, c) => a + c.pen, 0))}</p>` : ''}
 <div id="cli-l">${
   C.map(
     c =>
       `<button type="button" class="card" data-s="${esc(norm([c.nom, ...c.tels, ...c.tels.map(cliTel), ...c.dirs, c.mail].join(' ')))}" onclick="cliAbrir('${esc(c.k)}')" style="display:block;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin:8px 0"><div class="row"><b>${esc(c.nom)}</b>${c.pen > 0.005 ? `<span class="tag" style="color:#fbbf24">debe ${f(c.pen)}</span>` : ''}</div><div class="m">${[c.tels[0], c.dirs[0]].filter(Boolean).map(esc).join(' · ') || '—'}</div><div class="m">${c.O.length} trabajo${c.O.length == 1 ? '' : 's'}${c.ult ? ' · último el ' + esc(fD(c.ult)) : ''}</div></button>`
   ).join('') ||
   '<div class="card"><p class="m" style="margin:0">Aún no hay clientes. Salen solos de tus obras, averías, presupuestos y partes, o créalos con «➕ Nuevo cliente».</p></div>'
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

/* --- editar / crear la ficha --- */
function fCli(k) {
  const c = k ? cliDe(k) : null,
    K = (c && c.K) || {},
    v = (a, b) => (K[a] != null && K[a] !== '' ? K[a] : b || '');
  form(
    c ? 'Datos del cliente' : 'Nuevo cliente',
    [
      { k: 'nom', l: 'Nombre o razón social', v: v('nom', c && c.nom), r: 1 },
      { k: 'tipo', l: 'Tipo de cliente', o: CLI_TIPOS, v: v('tipo', 'Particular') },
      { k: 'nif', l: 'NIF / CIF', v: v('nif', c && c.nif) },
      { k: 'cont', l: 'Persona de contacto (presidente, encargado…)', v: v('cont') },
      { k: 'tel', l: 'Teléfono', t: 'tel', v: v('tel', c && c.tels[0]) },
      { k: 'tel2', l: 'Otro teléfono', t: 'tel', v: v('tel2', c && c.tels[1]) },
      { k: 'mail', l: 'Email', t: 'email', v: v('mail', c && c.mail) },
      { k: 'dir', l: 'Dirección (vivienda u obra)', v: v('dir', c && c.dirs[0]) },
      { k: 'dirF', l: 'Dirección fiscal (si es distinta)', v: v('dirF') },
      {
        k: 'iva',
        l: 'IVA habitual',
        o: [
          ['', 'El de mi empresa'],
          [21, '21 %'],
          [10, '10 % (reforma de vivienda)'],
          [4, '4 %'],
          [0, '0 %']
        ],
        v: v('iva')
      },
      {
        k: 'pago',
        l: 'Forma de pago habitual',
        o: [['', '—'], 'Efectivo', 'Bizum', 'Tarjeta', 'Transferencia'],
        v: v('pago')
      }
    ],
    d => {
      const x = c && c.K ? c.K : { id: uid(), f: hoy(), nota: c ? cliNota(c) : '' },
        old = c ? { nom: c.nom, tel: c.tels[0] || '', mail: c.mail, nif: c.nif, dir: c.dirs[0] || '' } : null;
      Object.assign(x, {
        nom: d.nom.trim(),
        tipo: d.tipo,
        nif: d.nif.trim().toUpperCase(),
        cont: d.cont.trim(),
        tel: d.tel.trim(),
        tel2: d.tel2.trim(),
        mail: String(d.mail || '').trim(),
        dir: d.dir.trim(),
        dirF: d.dirF.trim(),
        iva: d.iva === '' ? '' : +d.iva,
        pago: d.pago
      });
      /* guarda las claves que tenía, para que sigan juntos sus trabajos aunque cambie el nombre o el teléfono */
      x.al = [...new Set([...(x.al || []), ...(c ? c.ks.filter(z => z[0] !== 'K') : [])])].slice(-30);
      if (!c || !c.K) CLS().push(x);
      CLIA = 'K' + x.id;
      tab = 'clientes';
      if (c) setTimeout(() => cliPropaga(x, old, c), 50);
      else toast('Cliente creado');
    }
  );
}
/* pasar los datos nuevos a sus trabajos que aún no tienen factura */
function cliPropaga(x, old, c) {
  const O = c.O.filter(o => !o.fac),
    P = c.L.filter(r => r.t === 'p' && r.x.estado !== 'Aceptado').map(r => r.x),
    cambia = ['nom', 'tel', 'mail', 'nif', 'dir'].some(k => String(x[k] || '') !== String(old[k] || ''));
  if (!cambia || !(O.length + P.length)) return toast('Datos guardados');
  ask(
    `Datos guardados. ¿Los cambio también en ${pl(O.length + P.length, 'trabajo', 'trabajos')} sin factura (${[O.length ? pl(O.length, 'obra o avería', 'obras o averías') : '', P.length ? pl(P.length, 'presupuesto', 'presupuestos') : ''].filter(Boolean).join(' y ')})? Las facturas ya hechas no cambian.`,
    () => {
      const pon = (o, kn) => {
        o[kn] = x.nom;
        if (x.tel) o.tel = x.tel;
        if (x.mail) o.mail = x.mail;
        if (x.nif) o.nif = x.nif;
        if (x.dir && (!o.dir || o.dir === old.dir)) o.dir = x.dir;
      };
      O.forEach(o => pon(o, 'nombre'));
      P.forEach(p => pon(p, 'cliente'));
      toast('Cambiado en sus trabajos');
    }
  );
}
const cliBorrar = id =>
  ask('¿Borrar la ficha de este cliente?', () => {
    S.clis = CLS().filter(c => c.id != id);
    CLIA = null;
  });
/* --- más cosas en la ficha --- */
function cliFacs(c) {
  const D = c.O.flatMap(o => (typeof docsO === 'function' ? docsO(o) : [])).sort((a, b) =>
    String(b.f).localeCompare(String(a.f))
  );
  if (!D.length) return '';
  return `<h3 style="margin-top:16px">📄 Facturas · ${D.length}</h3><div class="card" style="padding:4px 12px">${D.map(
    d => {
      const nq = JSON.stringify(d.num).replace(/"/g, "'");
      return `<button type="button" class="ln" onclick="verDoc(${d.o.id},${esc(nq)})" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer;align-items:center"><span>${esc(d.num)} · ${esc(fD(d.f))}<br><span class="m">${esc(d.o.desc || '')}</span></span><span style="text-align:right;white-space:nowrap"><b>${f(d.t)}</b><br>${d.pen > 0.005 ? `<span style="color:#fbbf24">debe ${f(d.pen)}</span>` : '<span class="m">✅ cobrada</span>'}</span></button>`;
    }
  ).join('')}</div>`;
}
function cliMaqs(c) {
  const M = [...new Set(c.O.map(o => o.maqId).filter(Boolean))]
    .map(id => (S.maq || []).find(m => m.id == id))
    .filter(Boolean);
  if (!M.length) return '';
  return `<h3 style="margin-top:16px">⚙️ Máquinas · ${M.length}</h3><div class="card" style="padding:4px 12px">${M.map(
    m => {
      const o = c.O.filter(x => x.maqId == m.id).sort((a, b) =>
        String(b.fecha).localeCompare(String(a.fecha))
      )[0];
      return `<button type="button" class="ln" onclick="cliIrObra(${o.id})" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer"><span>${esc(typeof mqN === 'function' ? mqN(m) : m.tipo || 'Máquina')}${m.serie ? `<br><span class="m">Nº serie ${esc(m.serie)}</span>` : ''}</span><span class="m">${pl(c.O.filter(x => x.maqId == m.id).length, 'reparación', 'reparaciones')} ›</span></button>`;
    }
  ).join('')}</div>`;
}
function cliFotos(c) {
  if (typeof fotDe !== 'function') return '';
  const L = c.O.map(o => [o, fotDe('o', o.id).length]).filter(x => x[1]);
  if (!L.length) return '';
  return `<h3 style="margin-top:16px">📷 Fotos · ${L.reduce((a, x) => a + x[1], 0)}</h3><div style="display:flex;gap:6px;flex-wrap:wrap">${L.map(([o, n]) => `<button class="btn" onclick="fotGal('o',${o.id})">📷 ${esc(o.desc || 'Trabajo del ' + fD(o.fecha))} (${n})</button>`).join('')}</div>`;
}
/* --- al crear una obra, avería, reparación o presupuesto: elegir el cliente y que se rellenen sus datos --- */
function cliAuto(ov, i) {
  if (!i || i.getAttribute('list')) return;
  const C = cliTodos(),
    id = 'cl-dl' + Date.now();
  i.setAttribute('list', id);
  i.setAttribute('autocomplete', 'off');
  i.insertAdjacentHTML(
    'afterend',
    `<datalist id="${id}">${C.map(x => `<option value="${esc(x.nom)}">${esc([x.tels[0], x.dirs[0]].filter(Boolean).join(' · '))}</option>`).join('')}</datalist>`
  );
  i.addEventListener('change', () => {
    const x = C.find(z => norm(z.nom) === norm(i.value));
    if (!x) return;
    const pon = (n, v) => {
      const e = ov.querySelector(`[name="${n}"]`);
      if (e && v != null && v !== '' && !e.value) e.value = v;
    };
    pon('tel', x.tels[0]);
    pon('mail', x.mail);
    pon('dir', x.dirs[0]);
    pon('nif', x.nif);
    const iv = ov.querySelector('select[name="iva"]');
    if (iv && x.iva != null) iv.value = String(x.iva);
  });
}
if (typeof form === 'function' && !form._cli) {
  const _form = form;
  form = function (title, fields, ok) {
    const r = _form(title, fields, ok),
      fc = fields.find(x => /^(nombre|cliente|cli)$/.test(x.k) && x.l === 'Cliente' && !x.v);
    if (fc) {
      const ov = [...document.querySelectorAll('.ov')].pop();
      cliAuto(ov, ov && ov.querySelector(`[name="${fc.k}"]`));
    }
    return r;
  };
  form._cli = 1;
}
