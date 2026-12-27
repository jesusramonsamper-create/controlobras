/* ---------- jornada del ayudante ----------
   En su página apunta cada día la entrada, la salida y el descanso (campo dias del documento pub tipo 'ay').
   Esas horas son las que le cuentan para pagarle. Las de sus partes van a cada obra. Si la jornada es mayor que lo
   puesto en partes ese día, la diferencia es tiempo sin parte (nave, carga, aparcar, recoger): se avisa.
   Se copian a la ficha del ayudante (a.jor = { 'AAAA-MM-DD': {he, hs, des, h, lug, nota, ts} }) para no perderlas
   si se anula su enlace. a.jorVisto = último día de tiempo perdido que ya has visto. */
const JOR_MIN = 0.25; // a partir de un cuarto de hora se avisa
const ayJor = a => (a && a.jor) || {};
const jorFecha = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '');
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
/* el día de un ayudante: jornada, partes y tiempo sin parte */
function ayDia(id, f) {
  const j = ayJor(ayF(id))[f],
    par = ayParteH(id, f),
    jh = j ? r2(+j.h || 0) : null;
  return { f, j, jh, par, perd: jh != null && jh - par >= JOR_MIN ? r2(jh - par) : 0 };
}
/* días con jornada entre dos fechas (incluidas), del más nuevo al más viejo */
const ayDiasEntre = (id, de, a) =>
  Object.keys(ayJor(ayF(id)))
    .filter(f => jorFecha(f) && f >= de && f <= a)
    .sort()
    .reverse()
    .map(f => ayDia(id, f));
const lunesDe = fe => addD(fe, -((new Date(fe + 'T12:00').getDay() + 6) % 7));
/* tiempo perdido sin ver (para el aviso del menú y la tarjeta) */
const ayPerdNuevos = id => {
  const a = ayF(id);
  return ayDiasEntre(id, addD(lhoy(), -30), lhoy()).filter(d => d.perd && d.f > (a.jorVisto || ''));
};
/* copia las jornadas de su página a la ficha y avisa si hay tiempo sin parte */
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
      const v = {
        he: String(d.he || '').slice(0, 5),
        hs: String(d.hs || '').slice(0, 5),
        des: Math.max(0, Math.min(600, Math.round(+d.des || 0))),
        h: Math.max(0, Math.min(24, r2(+d.h || 0))),
        lug: String(d.lug || '').slice(0, 200),
        nota: String(d.nota || '').slice(0, 1000),
        ts: +d.ts || 0
      };
      const old = a.jor[f];
      if (old && old.ts >= v.ts) return;
      a.jor[f] = v;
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
const ayJorVisto = id => {
  const a = ayF(id);
  a.jorVisto = lhoy();
  save();
  render();
};
/* tarjeta en «Ayudantes»: tiempo sin parte de la semana y del mes, y los últimos días */
function ayJorHtml(a) {
  const td = lhoy(),
    sem = ayDiasEntre(a.id, lunesDe(td), td),
    mes = ayDiasEntre(a.id, td.slice(0, 8) + '01', td),
    sp = L => r2(L.reduce((x, d) => x + d.perd, 0)),
    ult = ayDiasEntre(a.id, addD(td, -6), td),
    nv = ayPerdNuevos(a.id);
  if (!Object.keys(ayJor(a)).length) return '';
  return `<div style="margin-top:8px"><b${nv.length ? ' style="color:#fb923c"' : ''}>⏱️ Tiempo sin parte: esta semana ${hTxt(sp(sem))} · este mes ${hTxt(sp(mes))}</b>${ult
    .map(
      d =>
        `<div class="ln"><span>${esc(DSEM[new Date(d.f + 'T12:00').getDay()])} ${esc(fD(d.f))}<br><span class="m">${esc(d.j.he)}–${esc(d.j.hs)}${d.j.des ? ' · descanso ' + d.j.des + ' min' : ''}${d.j.lug ? ' · ' + esc(d.j.lug) : ''}</span></span><span style="text-align:right">${hTxt(d.jh)}<br><span class="m"${d.perd ? ' style="color:#fb923c"' : ''}>${d.perd ? '🔸 ' + hTxt(d.perd) + ' sin parte' : 'partes ' + hTxt(d.par)}</span></span></div>`
    )
    .join(
      ''
    )}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn" onclick="ayJorVer(${a.id})">🕐 Ver sus días</button>${nv.length ? `<button class="btn" onclick="ayJorVisto(${a.id})">✔️ Visto</button>` : ''}</div></div>`;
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
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">En partes</div><b>${hTxt(s('par'))}</b></div>
  <div style="background:var(--bg);border-radius:10px;padding:8px;text-align:center"><div class="m" style="font-size:12px">Sin parte</div><b style="color:${s('perd') ? '#fb923c' : '#34d399'}">${hTxt(s('perd'))}</b></div>
 </div>
 ${L.map(d => `<div class="ln"><span>${esc(DSEM[new Date(d.f + 'T12:00').getDay()])} ${esc(fD(d.f))}<br><span class="m">${esc(d.j.he)}–${esc(d.j.hs)}${d.j.des ? ' · descanso ' + d.j.des + ' min' : ''}${d.j.lug ? ' · ' + esc(d.j.lug) : ''}${d.j.nota ? '<br>📝 ' + esc(d.j.nota) : ''}</span></span><span style="text-align:right"><b>${hTxt(d.jh)}</b><br><span class="m">partes ${hTxt(d.par)}</span>${d.perd ? `<br><span style="color:#fb923c">🔸 ${hTxt(d.perd)} sin parte</span>` : ''}</span></div>`).join('') || '<p class="m">No ha apuntado ningún día este mes.</p>'}
 <p class="m">Le cuentan las horas de su jornada. Las de los partes van a cada obra; la diferencia es el tiempo de nave, carga, aparcar y recoger.</p></div>`;
  ov.querySelector('[data-a=x]').onclick = () => ov.remove();
  const sm = ov.querySelector('[data-a=mes]');
  if (sm) sm.onchange = () => ayJorVer(id, sm.value);
}
