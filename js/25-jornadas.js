/* ---------- jornada del ayudante ----------
   En su página apunta cada día las horas, dónde ha estado (obra, nave, comprando…) y el material gastado
   (campo dias del documento pub tipo 'ay'). Esas horas son las que le cuentan para pagarle; las de sus partes van a
   cada obra. Si la jornada es mayor que lo puesto en partes ese día, la diferencia es tiempo sin parte: se avisa y
   tú decides si esas horas van a una obra o se quedan como tiempo perdido.
   Se copian a la ficha (a.jor = { 'AAAA-MM-DD': {...} }). Lo que viene de él: h, oid, obra, lug, nota, mats, ts
   (y he, hs, des de la v88). Lo tuyo: hOwn (horas corregidas), res (tiempo perdido aceptado), matsOk (obra donde
   metiste el material). */
const JOR_MIN = 0.25; // a partir de un cuarto de hora se avisa
const JOR_SUYO = ['h', 'oid', 'obra', 'lug', 'nota', 'mats', 'he', 'hs', 'des', 'ts'];
const ayJor = a => (a && a.jor) || {};
const jorFecha = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '');
const jorH = j => (j ? r2(j.hOwn != null ? +j.hOwn : +j.h || 0) : 0);
const jorSitio = j => (j ? (j.oid != null && obra(j.oid) ? onom(obra(j.oid)) : j.obra || j.lug || '') : '');
/* horas puestas en partes ese día: aceptadas (en las obras), enviadas sin aceptar y partes sueltos sin guardar */
function ayParteH(id, f) {
  const ac = S.horas.filter(h => h.ay == id && h.f === f).reduce((x, h) => x + h.h, 0),
    pend = (S.partes || [])
      .filter(p => p.ay == id && p.f === f)
      .reduce((x, p) => {
        const R = typeof ptRep === 'function' ? ptRep(p) : null;
        return x + (R ? +R.r.h || 0 : 0);
      }, 0),
    sue = (typeof ayPcs === 'function' ? ayPcs(id) : [])
      .filter(p => p.f === f)
      .reduce((x, p) => x + (+p.h || 0), 0);
  return r2(ac + pend + sue);
}
/* el día de un ayudante: jornada, partes, tiempo sin parte y lo que te falta por decidir */
function ayDia(id, f) {
  const j = ayJor(ayF(id))[f],
    par = ayParteH(id, f),
    jh = j ? jorH(j) : null,
    perd = jh != null && jh - par >= JOR_MIN ? r2(jh - par) : 0,
    mats = j && Array.isArray(j.mats) ? j.mats : [];
  return { f, j, jh, par, perd, mats, pendH: perd > 0 && !j.res, pendM: mats.length > 0 && !j.matsOk };
}
const ayDiasEntre = (id, de, a) =>
  Object.keys(ayJor(ayF(id)))
    .filter(f => jorFecha(f) && f >= de && f <= a)
    .sort()
    .reverse()
    .map(f => ayDia(id, f));
const lunesDe = fe => addD(fe, -((new Date(fe + 'T12:00').getDay() + 6) % 7));
/* días con algo por decidir (horas sin parte o material sin meter), del último mes y medio */
const ayPerdNuevos = id => ayDiasEntre(id, addD(lhoy(), -45), lhoy()).filter(d => d.pendH || d.pendM);
/* copia las jornadas de su página a la ficha (sin tocar lo que hayas decidido tú) y avisa */
function ayJorSync() {
  let ch = false;
  AY().forEach(a => {
    const X = a.lnk && PUB[a.lnk];
    if (!X || X.tipo !== 'ay' || !X.dias) return;
    let D = {};
    try {
      D = JSON.parse(X.dias) || {};
    } catch (_) {
      return;
    }
    a.jor = a.jor || {};
    Object.entries(D).forEach(([f, d]) => {
      if (!jorFecha(f) || !d || typeof d !== 'object') return;
      const T = (v, n) => String(v == null ? '' : v).slice(0, n),
        v = {
          h: Math.max(0, Math.min(24, r2(+d.h || 0))),
          oid: d.oid != null && obra(d.oid) ? obra(d.oid).id : null,
          obra: T(d.obra, 120),
          lug: T(d.lug, 200),
          nota: T(d.nota, 1000),
          mats: (Array.isArray(d.mats) ? d.mats : [])
            .slice(0, 100)
            .map(m => [
              m && m[0] != null && stk(m[0]) ? m[0] : null,
              T(m && m[1], 120),
              Math.max(0, r2(+(m && m[2]) || 0)),
              T(m && m[3], 12)
            ]),
          he: T(d.he, 5),
          hs: T(d.hs, 5),
          des: Math.max(0, Math.min(600, Math.round(+d.des || 0))),
          ts: +d.ts || 0
        },
        old = a.jor[f];
      if (old && old.ts >= v.ts) return;
      a.jor[f] = { ...(old || {}), ...v };
      /* si ha cambiado las horas, tu corrección deja de valer */
      if (old && old.h !== v.h) delete a.jor[f].hOwn;
      ch = true;
      const x = ayDia(a.id, f);
      if (x.perd)
        toast(
          `⏱️ ${a.nom}: el ${fD(f)} jornada de ${hTxt(x.jh)} y ${hTxt(x.par)} en partes → ${hTxt(x.perd)} sin parte`,
          1
        );
      else if (!old) toast(`🕐 ${a.nom} ha apuntado su día (${fD(f)}): ${hTxt(v.h)}`);
    });
  });
  if (ch) save();
}
const jorLn = (a, d) =>
  `<button type="button" class="ln" onclick="ayJorDia(${a.id},'${d.f}')" style="width:100%;background:none;border:0;border-bottom:1px solid var(--b);color:inherit;font:inherit;text-align:left;cursor:pointer;align-items:center"><span>${esc(DSEM[new Date(d.f + 'T12:00').getDay()])} ${esc(fD(d.f))}<br><span class="m">${esc(jorSitio(d.j)) || '—'}${d.mats.length ? ' · 📦 ' + d.mats.length : ''}${d.j.hOwn != null ? ' · ✏️ corregido' : ''}</span></span><span style="text-align:right">${hTxt(d.jh)}<br><span class="m"${d.pendH || d.pendM ? ' style="color:#fb923c"' : ''}>${d.pendH ? '🔸 ' + hTxt(d.perd) + ' sin parte' : d.perd ? hTxt(d.perd) + ' perdidas' : 'partes ' + hTxt(d.par)}${d.pendM ? '<br>📦 material por meter' : ''}</span></span></button>`;
/* tarjeta en «Ayudantes»: tiempo sin parte de la semana y del mes, y los últimos días */
function ayJorHtml(a) {
  if (!Object.keys(ayJor(a)).length) return '';
  const td = lhoy(),
    sp = L => r2(L.reduce((x, d) => x + d.perd, 0)),
    sem = ayDiasEntre(a.id, lunesDe(td), td),
    mes = ayDiasEntre(a.id, td.slice(0, 8) + '01', td),
    pend = ayPerdNuevos(a.id),
    ult = ayDiasEntre(a.id, addD(td, -6), td),
    L = [...pend.filter(d => !ult.some(u => u.f === d.f)), ...ult];
  return `<div style="margin-top:8px"><b${pend.length ? ' style="color:#fb923c"' : ''}>⏱️ Tiempo sin parte: esta semana ${hTxt(sp(sem))} · este mes ${hTxt(sp(mes))}</b>${pend.length ? `<p class="m" style="margin:2px 0 0">Toca un día para decidir dónde van esas horas y el material.</p>` : ''}${L.map(d => jorLn(a, d)).join('')}<div style="margin-top:6px"><button class="btn" onclick="ayJorVer(${a.id})">🕐 Ver sus días</button></div></div>`;
}
/* un día: corregir las horas, repartir las que no tienen parte y meter el material en la obra */
function ayJorDia(id, f) {
  const a = ayF(id),
    d = ayDia(id, f);
  if (!a || !d.j) return;
  const ob0 = d.j.oid != null ? obra(d.j.oid) : null;
  let ov = $('ov-jd');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'ov';
    ov.id = 'ov-jd';
    document.body.appendChild(ov);
  }
  const HS = S.horas.filter(h => h.ay == id && h.f === f);
  ov.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">🕐 ${esc(a.nom)} · ${esc(DSEM[new Date(f + 'T12:00').getDay()])} ${esc(fD(f))}</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 <p class="m" style="margin:6px 0 0">📍 ${esc(jorSitio(d.j)) || '—'}${d.j.he ? ' · ' + esc(d.j.he) + '–' + esc(d.j.hs) : ''}${d.j.nota ? '<br>📝 ' + esc(d.j.nota) : ''}</p>
 <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:10px 0">
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">Jornada</div><b>${hTxt(d.jh)}</b></div>
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">En obras / partes</div><b>${hTxt(d.par)}</b></div>
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">Sin parte</div><b style="color:${d.pendH ? '#fb923c' : '#34d399'}">${hTxt(d.perd)}</b></div>
 </div>
 ${HS.length ? `<p class="m" style="margin:0">Ya en obras: ${HS.map(h => esc(onom(obra(h.obra))) + ' ' + hTxt(h.h)).join(' · ')}</p>` : ''}
 <label for="jd-h">Horas de su jornada ${d.j.hOwn != null ? `<span class="m">(él puso ${hTxt(d.j.h)})</span>` : ''}</label>
 <div style="display:flex;gap:8px"><input id="jd-h" type="number" inputmode="decimal" step="0.25" min="0" max="24" value="${d.jh}" style="flex:1"><button type="button" class="btn" data-a="h">Corregir</button></div>
 ${
   d.perd
     ? `<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--b)"><b>¿Dónde van las ${hTxt(d.perd)} sin parte?</b>
 <label for="jd-o">Obra</label><select id="jd-o">${obraOpts(ob0)}</select>
 <label for="jd-hh">Horas</label><input id="jd-hh" type="number" inputmode="decimal" step="0.25" min="0" value="${d.perd}">
 <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><button type="button" class="btn ok" data-a="asig">➕ Añadir esas horas a la obra</button>${d.j.res ? '<p class="m" style="margin:0">✔️ Las dejaste como tiempo perdido.</p>' : '<button type="button" class="btn" data-a="res">Dejarlas como tiempo perdido (nave, material, desplazamientos)</button>'}</div></div>`
     : ''
 }
 ${
   d.mats.length
     ? `<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--b)"><b>📦 Material que ha gastado</b>${d.mats.map(m => `<div class="ln"><span>${esc(m[1])}${m[0] == null ? ' <span class="m">(escrito a mano)</span>' : ''}</span><span>${String(m[2]).replace('.', ',')} ${esc(m[3] || 'ud.')}</span></div>`).join('')}
 ${d.j.matsOk ? `<p class="m">✔️ Metido en ${esc(onom(obra(d.j.matsOk)))}.</p>` : `<label for="jd-mo">¿En qué obra?</label><select id="jd-mo">${obraOpts(ob0)}</select><button type="button" class="btn ok" data-a="mat" style="width:100%;margin-top:8px">📦 Meter el material en la obra</button><p class="m" style="margin:4px 0 0">Lo del almacén se descuenta del stock.</p>`}</div>`
     : ''
 }</div>`;
  const g = s => ov.querySelector(s),
    otra = () => setTimeout(() => ayJorDia(id, f));
  ov.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const k = b.dataset.a,
      j = ayJor(a)[f];
    if (k === 'x') {
      ov.remove();
      return render();
    }
    if (k === 'h') {
      const v = Math.max(0, Math.min(24, r2(+g('#jd-h').value || 0)));
      if (v === r2(+j.h || 0)) delete j.hOwn;
      else j.hOwn = v;
      save();
      toast('Jornada del ' + fD(f) + ': ' + hTxt(v));
      return otra();
    }
    if (k === 'asig') {
      const oid = +g('#jd-o').value,
        h = r2(+g('#jd-hh').value || 0);
      if (!oid || !obra(oid)) return toast('Elige la obra', 1);
      if (!(h > 0)) return toast('Pon las horas', 1);
      diaSetH(oid, f, id, r2(diaH(oid, f, id) + h));
      save();
      toast(hTxt(h) + ' de ' + a.nom + ' en ' + onom(obra(oid)));
      return otra();
    }
    if (k === 'res') {
      j.res = 1;
      save();
      toast('Quedan como tiempo perdido');
      return otra();
    }
    if (k === 'mat') {
      const oid = +g('#jd-mo').value,
        o = obra(oid);
      if (!o) return toast('Elige la obra', 1);
      d.mats
        .filter(m => m[2] > 0)
        .forEach(m => {
          if (m[0] != null && stk(m[0])) diaSetQ(oid, f, m[0], r2(diaQ(oid, f, m[0]) + m[2]));
          else
            S.mats.push({
              id: uid(),
              obra: oid,
              mid: null,
              nom: m[1] + (m[3] ? ' (' + m[3] + ')' : ''),
              cant: m[2],
              pc: 0,
              pv: 0,
              ivaC: 21,
              f
            });
        });
      j.matsOk = oid;
      save();
      toast('Material metido en ' + onom(o));
      return otra();
    }
  };
}
/* todos sus días, por meses */
function ayJorVer(id, mes) {
  const a = ayF(id);
  if (!a) return;
  const M = [
    ...new Set(
      Object.keys(ayJor(a))
        .filter(jorFecha)
        .map(f => f.slice(0, 7))
    )
  ]
    .sort()
    .reverse();
  mes = mes || M[0] || lhoy().slice(0, 7);
  const L = ayDiasEntre(id, mes + '-01', mes + '-31'),
    s = k => r2(L.reduce((x, d) => x + (d[k] || 0), 0));
  let ov = $('ov-jor');
  if (!ov) {
    ov = document.createElement('div');
    ov.className = 'ov';
    ov.id = 'ov-jor';
    document.body.appendChild(ov);
  }
  ov.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">🕐 Días de ${esc(a.nom)}</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 ${M.length > 1 ? `<select data-a="mes" style="margin-top:8px">${M.map(m => `<option value="${m}"${m === mes ? ' selected' : ''}>${esc(mesTxt(m))}</option>`).join('')}</select>` : `<p class="m" style="text-transform:capitalize">${esc(mesTxt(mes))}</p>`}
 <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:10px 0">
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">Jornada</div><b>${hTxt(s('jh'))}</b></div>
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">En obras / partes</div><b>${hTxt(s('par'))}</b></div>
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">Sin parte</div><b style="color:${s('perd') ? '#fb923c' : '#34d399'}">${hTxt(s('perd'))}</b></div>
 </div>
 ${L.map(d => jorLn(a, d)).join('') || '<p class="m">No ha apuntado ningún día este mes.</p>'}
 <p class="m">Le cuentan las horas de su jornada. Las de los partes van a cada obra; la diferencia es el tiempo de nave, material, aparcar y recoger. Toca un día para repartirlo.</p></div>`;
  ov.onclick = e => {
    if (e.target.closest('[data-a=x]')) ov.remove();
    else if (e.target.closest('.ln')) ov.remove();
  };
  const sm = ov.querySelector('[data-a=mes]');
  if (sm) sm.onchange = () => ayJorVer(id, sm.value);
}
