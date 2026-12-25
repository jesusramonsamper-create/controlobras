/* ---------- avisos en Google Calendar ----------
   La app crea en tu Google Calendar un calendario aparte, «ControlObras», y mantiene en él (al abrir la app y cada
   minuto mientras está abierta) los avisos: citas de la agenda, vencimientos de facturas, plazos de impuestos y
   fechas de la furgoneta. Google avisa en el móvil aunque la app esté cerrada.
   El permiso es «calendar.app.created»: la app solo ve y toca el calendario que crea ella, no tus eventos.
   S.emp.gcal: lo que se pasa {ag,co,im,ve: 1/0, min: aviso de las citas con hora (minutos antes), h: hora del resto}
   S.gcal:     { id: calendario de Google, ev: { clave: [id del evento, huella] } } (se sincroniza entre dispositivos,
               así dos móviles no crean el mismo evento dos veces). */
const CAPI = 'https://www.googleapis.com/calendar/v3',
  CAL = { busy: false, err: '', pend: 0, ult: 0 };
const GC = () => S.gcal || (S.gcal = { id: '', ev: {} }),
  GCF = () => ({ ag: 1, co: 1, im: 1, ve: 1, min: 60, h: '08:00', ...(S.emp.gcal || {}) });
const calHuella = s => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
// '2026-12-23', '10:30', +minutos → '2026-12-23T11:00:00' (hora de aquí)
function calMas(f, h, min) {
  const d = new Date(f + 'T' + h + ':00');
  d.setMinutes(d.getMinutes() + min);
  return dstr(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':00';
}
function calEv(sum, f, h, dur, avisos, desc, loc, rep) {
  const tz = 'Europe/Madrid',
    b = {
      summary: sum,
      description: [desc, 'Aviso de ControlObras'].filter(Boolean).join('\n\n'),
      start: { dateTime: calMas(f, h, 0), timeZone: tz },
      end: { dateTime: calMas(f, h, dur), timeZone: tz },
      reminders: { useDefault: false, overrides: avisos.map(m => ({ method: 'popup', minutes: m })) }
    };
  if (loc) b.location = loc;
  if (rep) b.recurrence = ['RRULE:' + rep];
  return b;
}
/* una cita de la agenda en Google Calendar: con su horario (o todo el día, o varios días), para quién es y todo lo
   que hace falta en la descripción (teléfono, mapa, tareas y material de la orden de trabajo, nota) */
function calAgEv(e, c) {
  const o = e.obra ? obra(e.obra) : null,
    cli = agCli(e),
    tel = agTel(e),
    dir = agDirE(e),
    pt = e.parte && (S.partes || []).find(x => x.id == e.parte),
    lis = (t, L) => (L.length ? t + ':\n' + L.map(x => '• ' + x).join('\n') : ''),
    tit =
      (AG_ICO[e.tipo] || '📌') + ' ' + e.tit + (cli && !norm(e.tit).includes(norm(cli)) ? ' · ' + cli : ''),
    desc = [
      [e.tipo, agHor(e)].filter(Boolean).join(' · '),
      [cli ? 'Cliente: ' + cli : '', tel ? 'Tel. ' + tel : ''].filter(Boolean).join('\n'),
      dir
        ? 'Dirección: ' +
          dir +
          '\nMapa: https://www.google.com/maps/search/?api=1&query=' +
          encodeURIComponent(dir)
        : '',
      o
        ? 'Obra: ' +
          o.nombre +
          (o.desc ? ' · ' + o.desc : '') +
          (o.tel && o.tel !== tel ? ' · Tel. ' + o.tel : '')
        : '',
      pt && pt.quien ? 'Quién va: ' + pt.quien : '',
      pt
        ? lis(
            'Tareas',
            (pt.tareas || []).map(x => x.t)
          )
        : '',
      pt
        ? lis('Llevar', [
            ...(pt.mats || []).map(
              m =>
                m.nom + (m.cant ? ' (' + String(m.cant).replace('.', ',') + (m.u ? ' ' + m.u : '') + ')' : '')
            ),
            ...(pt.herr || []).map(h => h.nom)
          ])
        : '',
      e.nota
    ]
      .filter(Boolean)
      .join('\n\n'),
    varios = e.ff && e.ff > e.f && !e.rep,
    dias = varios ? Math.round((new Date(e.ff + 'T12:00') - new Date(e.f + 'T12:00')) / 864e5) + 1 : 1;
  /* todo el día (o varios días seguidos): aviso el día antes a la hora de los avisos */
  if (e.todo && !e.hora) {
    const [hh, mm] = String(c.h || '08:00')
        .split(':')
        .map(Number),
      b = {
        summary: tit,
        description: [desc, 'Aviso de ControlObras'].filter(Boolean).join('\n\n'),
        start: { date: e.f },
        end: { date: addD(e.ff && e.ff > e.f ? e.ff : e.f, 1) },
        reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 1440 - (hh * 60 + mm) }] }
      };
    if (dir) b.location = dir;
    if (RR[e.rep]) b.recurrence = ['RRULE:' + RR[e.rep]];
    return b;
  }
  if (e.hora) {
    const ini = +e.hora.slice(0, 2) * 60 + +e.hora.slice(3, 5),
      fin = e.hf ? +e.hf.slice(0, 2) * 60 + +e.hf.slice(3, 5) : 0,
      dur = fin > ini ? fin - ini : 60;
    /* varios días con horario: el mismo horario cada día */
    return calEv(
      tit,
      e.f,
      e.hora,
      dur,
      [+c.min || 0],
      desc,
      dir,
      varios ? 'FREQ=DAILY;COUNT=' + dias : RR[e.rep]
    );
  }
  return calEv(tit, e.f, c.h, 15, [0], desc, dir, varios ? 'FREQ=DAILY;COUNT=' + dias : RR[e.rep]);
}
// Lo que tiene que haber en el calendario ahora mismo
function calDeseados() {
  const c = GCF(),
    D = {},
    hoyD = lhoy(),
    desde = lhoy(-30);
  if (c.ag)
    (S.age || []).forEach(e => {
      if (!e.f || (!e.rep && (e.ok || (e.ff || e.f) < desde))) return;
      D['a' + e.id] = calAgEv(e, c);
    });
  if (c.co)
    S.obras.flatMap(docsO).forEach(d => {
      if (!d.v || !(d.pen > 0.005) || d.v < lhoy(-60)) return;
      D['c' + d.o.id + '-' + d.num] = calEv(
        '💶 Vence la factura ' + d.num + ' · ' + d.o.nombre + ' · ' + f(d.pen),
        d.v,
        c.h,
        15,
        [0],
        'Pendiente de cobro: ' + f(d.pen) + (d.o.tel ? '\nTel. ' + d.o.tel : ''),
        ''
      );
    });
  if (c.im && typeof impQ === 'function') {
    const k = qKey(hoyD);
    [qPrev(k), k].forEach(q => {
      if (HPAG()[q]) return;
      const p = impQ(q);
      if (p.plazo < hoyD) return;
      D['i' + q] = calEv(
        '🏛️ Impuestos del ' + qNom(q) + ': plazo hasta el ' + fD(p.plazo),
        addD(p.plazo, -5),
        c.h,
        15,
        [0],
        `IVA (modelo 303): ${f(Math.max(0, p.iva))}` +
          (S.emp.no130 ? '' : `\nIRPF (modelo 130): ${f(p.irpf)}`) +
          `\nA apartar: ${f(p.tot)}\n(Cifras orientativas de la app; se actualizan solas)`,
        ''
      );
    });
  }
  if (c.ve && typeof VEH === 'function')
    VEH().forEach(v =>
      VEN.forEach(([k, nom]) => {
        const x = (v.ven || {})[k];
        if (!x || !x.f || x.f < desde) return;
        D['v' + v.id + k] = calEv(
          '🚐 ' + nom + ' · ' + v.nom + (v.mat ? ' (' + v.mat + ')' : ''),
          x.f,
          c.h,
          15,
          [0, 15 * 1440],
          k === 'rev' && x.km ? 'O a los ' + fKm(x.km) : '',
          ''
        );
      })
    );
  return D;
}
function calCambios() {
  const D = calDeseados(),
    E = GC().ev,
    C = [];
  for (const k in D) {
    const h = calHuella(JSON.stringify(D[k]));
    if (!E[k]) C.push(['n', k, D[k], h]);
    else if (E[k][1] !== h) C.push(['u', k, D[k], h]);
  }
  for (const k in E) if (!D[k]) C.push(['d', k]);
  return C;
}
const calJ = b => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
async function calSync(manual) {
  if (CAL.busy || !calOn() || !navigator.onLine) return;
  let C = calCambios();
  CAL.pend = C.length;
  if (!C.length && GC().id) return calPinta();
  if (!drvTokOk()) {
    if (manual) drvPedir();
    return calPinta();
  }
  CAL.busy = true;
  calPinta();
  try {
    const st = GC();
    if (!st.id) {
      const j = await (
        await drvF(
          CAPI + '/calendars',
          Object.assign(
            { method: 'POST' },
            calJ({
              summary: 'ControlObras',
              description: 'Avisos de la app ControlObras',
              timeZone: 'Europe/Madrid'
            })
          )
        )
      ).json();
      st.id = j.id;
      st.ev = {};
      save();
      C = calCambios();
    }
    const U = CAPI + '/calendars/' + encodeURIComponent(st.id) + '/events';
    for (const [t, k, b, h] of C) {
      try {
        if (t === 'd') {
          await drvF(U + '/' + st.ev[k][0], { method: 'DELETE' }).catch(e => {
            if (e.st !== 404 && e.st !== 410) throw e;
          });
          delete st.ev[k];
        } else {
          let j = null;
          if (t === 'u')
            j = await drvF(U + '/' + st.ev[k][0], Object.assign({ method: 'PUT' }, calJ(b)))
              .then(r => r.json())
              .catch(e => {
                if (e.st !== 404 && e.st !== 410) throw e;
                return null; // lo borraron en Google: se vuelve a crear
              });
          if (!j) j = await (await drvF(U, Object.assign({ method: 'POST' }, calJ(b)))).json();
          st.ev[k] = [j.id, h];
        }
      } catch (e) {
        if (e.st === 404 && t !== 'u') {
          // el calendario se borró en Google: se crea otro la próxima vez
          st.id = '';
          st.ev = {};
        }
        throw e;
      }
    }
    save();
    CAL.err = '';
    CAL.ult = Date.now();
    if (manual) toast('📅 Calendario al día');
  } catch (e) {
    CAL.err = e.message;
    save();
  } finally {
    CAL.busy = false;
    CAL.pend = calCambios().length;
    calPinta();
  }
}
function calPinta() {
  if ($('ov-cal')) fCalCfg();
  const x = $('cal-st');
  if (x) x.outerHTML = calLinea();
}
// Línea de estado en la agenda
function calLinea() {
  if (!calOn())
    return `<p class="m" id="cal-st" style="margin:4px 0 8px">📅 Para que Google te avise de las citas aunque la app esté cerrada: <button class="lnk" style="color:#38bdf8;padding:0" onclick="fCalCfg()">pasar a Google Calendar</button></p>`;
  const p = CAL.pend;
  return `<div class="row m" id="cal-st" style="margin:4px 0 8px;gap:8px"><span>📅 Google Calendar: ${CAL.busy ? 'actualizando…' : p ? p + ' cambio' + (p > 1 ? 's' : '') + ' por pasar' : 'al día'}${CAL.err ? ' · ' + esc(CAL.err) : ''}</span>${p && !CAL.busy ? '<button class="btn p" onclick="calSync(true)">Sincronizar</button>' : ''}</div>`;
}
function fCalCfg() {
  drvPrecarga();
  let o = $('ov-cal');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ov-cal';
    document.body.appendChild(o);
  }
  const c = GCF(),
    on = calOn(),
    chk = (k, t) =>
      `<label style="display:flex;gap:8px;align-items:center;margin:6px 0;color:var(--tx);font-size:15px"><input type="checkbox" data-k="${k}" style="width:auto"${c[k] ? ' checked' : ''}> ${t}</label>`;
  o.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">📅 Avisos en Google Calendar</b><button type="button" class="btn" data-a="x">Cerrar</button></div>
 ${
   !drvCid()
     ? '<p>Falta el ID de cliente de Google: ponlo en ⚙️ Fotos y Drive.</p>'
     : !on
       ? `<p style="margin:10px 0">La app crea en tu Google Calendar un calendario aparte, <b>ControlObras</b>, con tus citas, vencimientos de facturas, impuestos y fechas de la furgoneta. Google te avisa en el móvil aunque la app esté cerrada.</p><p class="m">La app solo puede ver y tocar ese calendario, no tus eventos personales.</p><button type="button" class="btn p" style="width:100%" data-a="con">📅 Conectar con Google Calendar</button>`
       : `<p style="margin:10px 0">📅 <b>Conectado.</b> Los avisos van al calendario <b>ControlObras</b> de tu Google Calendar.<br><span class="m">${CAL.busy ? 'Actualizando…' : CAL.pend ? CAL.pend + ' cambio' + (CAL.pend > 1 ? 's' : '') + ' por pasar' : 'Todo al día'}${CAL.ult ? ' · última vez ' + new Date(CAL.ult).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : ''}</span>${CAL.err ? `<br><span style="color:#fb7185">${esc(CAL.err)}</span>` : ''}</p>
 <div style="display:flex;flex-wrap:wrap;gap:6px"><button type="button" class="btn p" data-a="sync"${CAL.pend ? '' : ' disabled'}>🔄 Sincronizar ahora</button><button type="button" class="btn" data-a="des">Desconectar</button></div>`
 }
 <div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--b)"><b>Qué se pasa al calendario</b>
 ${chk('ag', '📅 Citas y llamadas de la agenda')}${chk('co', '💶 Vencimientos de facturas sin cobrar')}${chk('im', '🏛️ Impuestos: 5 días antes del plazo')}${chk('ve', '🚐 Furgoneta: ITV, seguro, impuesto y revisión (aviso 15 días antes y el día)')}
 <label>Aviso de las citas con hora</label><select data-k="min">${[
   [15, '15 minutos antes'],
   [30, '30 minutos antes'],
   [60, '1 hora antes'],
   [120, '2 horas antes'],
   [1440, 'El día antes']
 ]
   .map(([v, t]) => `<option value="${v}"${+c.min === v ? ' selected' : ''}>${t}</option>`)
   .join('')}</select>
 <label>Hora de los demás avisos (citas sin hora, cobros, impuestos, furgoneta)</label><input type="time" data-k="h" value="${esc(c.h)}">
 <button type="button" class="btn p" style="margin-top:10px" data-a="guarda">Guardar</button></div></div>`;
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'x') o.remove();
    else if (a === 'con') drvPedir('cal');
    else if (a === 'sync') calSync(true);
    else if (a === 'guarda') {
      const g = k => o.querySelector(`[data-k="${k}"]`);
      S.emp.gcal = {
        ag: g('ag').checked ? 1 : 0,
        co: g('co').checked ? 1 : 0,
        im: g('im').checked ? 1 : 0,
        ve: g('ve').checked ? 1 : 0,
        min: +g('min').value,
        h: g('h').value || '08:00'
      };
      save();
      toast('Guardado');
      CAL.pend = calCambios().length;
      calSync();
      fCalCfg();
    } else if (a === 'des') calDesconectar();
  };
}
async function calDesconectar() {
  if (!confirm('¿Dejar de pasar avisos a Google Calendar?')) return;
  const st = GC();
  if (
    st.id &&
    drvTokOk() &&
    confirm(
      '¿Borro también el calendario «ControlObras» de tu Google Calendar?\n\nAceptar = sí, borrarlo\nCancelar = dejarlo como está'
    )
  )
    try {
      await drvF(CAPI + '/calendars/' + encodeURIComponent(st.id), { method: 'DELETE' });
      S.gcal = { id: '', ev: {} };
    } catch (e) {
      toast('No se pudo borrar el calendario: ' + e.message, 1);
    }
  localStorage.removeItem('calOn');
  if (!drvOn()) {
    try {
      if (DRV.tok && window.google) google.accounts.oauth2.revoke(DRV.tok, () => {});
    } catch (_) {}
    DRV.tok = null;
    localStorage.removeItem('drvTok');
  }
  DRV.cli = null;
  save();
  fCalCfg();
  render();
}
