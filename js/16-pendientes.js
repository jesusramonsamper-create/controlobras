/* ---------- cosas pendientes ----------
   Lista rápida de cosas por hacer que todavía no tienen fecha (S.pdt). Con «📅 Poner fecha» pasan a la agenda (S.age)
   con día, hora de inicio y hora de final, y de ahí a Google Calendar como cualquier cita (js/32-calendario.js).
   Las citas que vienen de aquí llevan `pdt:1` y pueden volver a pendientes con ↩️. */
let pdTx = '';
const PDT = () => S.pdt || (S.pdt = []);
const pdSin = () => PDT().filter(x => !x.ok);
// las que ya tienen fecha y siguen sin hacer
const pdCon = () =>
  (S.age || [])
    .filter(e => e.pdt && !e.rep && !e.ok)
    .sort((a, b) => (a.f + (a.hora || '99')).localeCompare(b.f + (b.hora || '99')));
function pdAdd(ev) {
  ev.preventDefault();
  const t = pdTx.trim();
  if (!t) return toast('Escribe qué tienes que hacer', 1);
  PDT().unshift({ id: uid(), tit: t, nota: '', ts: Date.now(), ok: false });
  pdTx = '';
  save();
  render();
  $('pd-tx').focus();
}
function pdOk(id) {
  const x = PDT().find(y => y.id == id);
  x.ok = !x.ok;
  save();
  render();
}
const pdDel = id =>
  ask('¿Borrar esto de pendientes?', () => {
    S.pdt = PDT().filter(x => x.id != id);
  });
const pdLimpia = () =>
  ask('¿Borrar las cosas ya hechas de esta lista?', () => {
    S.pdt = pdSin();
  });
function pdEdit(id) {
  const x = PDT().find(y => y.id == id);
  form(
    'Editar pendiente',
    [
      { k: 'tit', l: 'Qué tienes que hacer', v: x.tit, r: 1 },
      { k: 'nota', l: 'Nota (opcional)', v: x.nota }
    ],
    d => {
      if (!d.tit.trim()) return (toast('Escribe qué tienes que hacer', 1), false);
      x.tit = d.tit.trim();
      x.nota = d.nota.trim();
    }
  );
}
// '09:30' + 60 → '10:30', sin pasar de las 23:59
const pdMas = (h, min) => {
  const t = Math.min(+h.slice(0, 2) * 60 + +h.slice(3, 5) + min, 1439);
  return p2(Math.floor(t / 60)) + ':' + p2(t % 60);
};
function pdFecha(id) {
  const x = PDT().find(y => y.id == id),
    ov = document.createElement('div');
  if (calOn()) drvPrecarga();
  ov.className = 'ov';
  ov.innerHTML = `<form class="box" style="max-width:520px"><b style="font-size:17px">📅 Poner fecha</b><p style="margin:8px 0 0">${esc(x.tit)}</p>
 <label>Día</label><input name="f" type="date" required value="${lhoy()}">
 <div style="display:flex;gap:10px"><div style="flex:1;min-width:0"><label>Hora de inicio</label><input name="hora" type="time" required></div><div style="flex:1;min-width:0"><label>Hora de final</label><input name="hf" type="time" required></div></div>
 <p class="m">${calOn() ? 'Se apunta en el Calendario de la app y en tu Google Calendar.' : 'Se apunta en el Calendario de la app. Google Calendar todavía no está conectado.'}</p>
 <div class="row" style="margin-top:14px"><button type="button" class="btn" data-a="x">Cancelar</button><button class="btn p">Guardar</button></div></form>`;
  document.body.appendChild(ov);
  const F = ov.querySelector('form'),
    q = n => F.elements[n];
  // al poner el inicio se propone una hora de duración
  q('hora').onchange = () => {
    if (q('hora').value && (!q('hf').value || q('hf').value <= q('hora').value))
      q('hf').value = pdMas(q('hora').value, 60);
  };
  ov.querySelector('[data-a="x"]').onclick = () => ov.remove();
  F.onsubmit = ev => {
    ev.preventDefault();
    const f0 = q('f').value,
      hora = q('hora').value,
      hf = q('hf').value;
    if (!f0 || !hora || !hf) return toast('Pon el día, la hora de inicio y la de final', 1);
    if (hf <= hora) return toast('La hora de final tiene que ser después de la de inicio', 1);
    const { ts, ok, ...r } = x;
    S.age = S.age || [];
    S.age.push({ tipo: 'Otro', ...r, f: f0, hora, hf, todo: 0, ff: '', rep: '', ok: false, pdt: 1 });
    S.pdt = PDT().filter(y => y.id != id);
    agD = f0;
    agM = f0.slice(0, 7);
    ov.remove();
    save();
    render();
    toast('📅 Apuntado: ' + dnom(f0) + ', ' + hora + ' – ' + hf);
    if (calOn()) calSync(true);
  };
}
// de la agenda otra vez a pendientes (se quita también de Google Calendar)
function pdVuelve(id) {
  const e = S.age.find(x => x.id == id),
    { f, hora, hf, todo, ff, rep, ok, hechos, pdt, ...r } = e;
  S.age = S.age.filter(x => x.id != id);
  PDT().unshift({ ...r, ts: Date.now(), ok: false });
  save();
  render();
  toast('↩️ Vuelve a pendientes, sin fecha');
  if (calOn()) calSync(true);
}
const pdRow = x =>
  `<div class="card" style="padding:12px 14px" data-s="${esc(norm(x.tit + ' ' + (x.nota || '')))}"><label style="display:flex;gap:10px;align-items:flex-start;margin:0;color:var(--tx);font-size:15px"><input type="checkbox"${x.ok ? ' checked' : ''} onchange="pdOk(${x.id})" style="width:20px;height:20px;flex:none;margin:1px 0 0"><span style="min-width:0;overflow-wrap:anywhere${x.ok ? ';text-decoration:line-through;color:var(--m)' : ''}">${esc(x.tit)}${x.nota ? `<br><span class="m">${esc(x.nota)}</span>` : ''}</span></label>
 <div style="display:flex;gap:8px;margin-top:10px">${x.ok ? '<span style="flex:1"></span>' : `<button class="btn p" style="flex:1" onclick="pdFecha(${x.id})">📅 Poner fecha</button>`}<button class="btn" style="flex:none" aria-label="Editar" onclick="pdEdit(${x.id})">✏️</button><button class="btn" style="flex:none" aria-label="Borrar" onclick="pdDel(${x.id})">🗑️</button></div></div>`;
function rPdt() {
  const A = pdSin(),
    C = pdCon(),
    H = PDT().filter(x => x.ok);
  return `<h3>🗒️ Cosas pendientes</h3>
 <form onsubmit="pdAdd(event)" style="display:flex;gap:8px;margin-bottom:8px"><input class="bsc" id="pd-tx" style="margin:0;flex:1;min-width:0" placeholder="¿Qué tienes que hacer?" aria-label="Qué tienes que hacer" value="${esc(pdTx)}" oninput="pdTx=this.value" autocomplete="off" enterkeyhint="done"><button class="btn p">Añadir</button></form>
 ${calLinea()}
 ${A.length > 7 || bq.pdt ? bx('pdt', 'Buscar pendiente...') : ''}
 <h3 style="margin-top:14px">Sin fecha · ${A.length}</h3>${A.map(pdRow).join('') || '<p class="m">No tienes nada sin fecha. Escribe arriba lo que se te ocurra y ya le pondrás día y hora.</p>'}
 ${C.length ? `<h3 style="margin-top:18px">Con fecha · ${C.length}</h3><div class="card">${C.map(e => agRow(e, 1)).join('')}</div>` : ''}
 ${H.length ? `<details style="margin-top:14px"><summary class="m" style="cursor:pointer;padding:8px 0">✅ Hechas · ${H.length}</summary>${H.map(pdRow).join('')}<button class="btn" onclick="pdLimpia()">Borrar las hechas</button></details>` : ''}`;
}
