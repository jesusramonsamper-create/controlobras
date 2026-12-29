/* ---------- revisiones periódicas ----------
   S.rev = [{ id, cli, tel, dir, que, cada (meses), sig (próxima fecha), nota, av (último aviso), cita, hist:[fechas], obra (avería abierta para hacerla) }]
   Avisa en Inicio 15 días antes. Desde cada revisión: avisar por WhatsApp, poner cita, hacerla (crea la avería y abre
   «Terminar avería»; al terminarla queda hecha) o marcarla hecha sin cobrar. */
const REV_CADA = [
  [1, 'Cada mes'],
  [3, 'Cada 3 meses'],
  [6, 'Cada 6 meses'],
  [12, 'Cada año'],
  [24, 'Cada 2 años'],
  [60, 'Cada 5 años']
];
const REV_DIAS = 15;
const revs = () => (S.rev = S.rev || []);
const revR = id => revs().find(r => r.id == id);
const revCada = n => (REV_CADA.find(x => x[0] == n) || [0, 'Cada ' + n + ' meses'])[1];
const revDv = r => dd(lhoy(), r.sig); // días que faltan (negativo = pasada)
const revToca = () => revs().filter(r => r.sig && revDv(r) <= REV_DIAS);
/* revisiones de un cliente de la ficha */
const revDeCli = c =>
  revs().filter(
    r => c.ks.includes(cliNomK(r.cli)) || (cliTel(r.tel).length === 9 && c.ks.includes('T' + cliTel(r.tel)))
  );
function fRev(id, ck) {
  const r = id ? revR(id) : null,
    c = !r && ck ? cliDe(ck) : null,
    C = cliTodos();
  form(
    r ? 'Revisión periódica' : 'Nueva revisión periódica',
    [
      { k: 'cli', l: 'Cliente', v: r ? r.cli : c ? c.nom : '', r: 1 },
      { k: 'tel', l: 'Teléfono', t: 'tel', v: r ? r.tel : c ? c.tels[0] || '' : '' },
      { k: 'dir', l: 'Dirección', v: r ? r.dir : c ? c.dirs[0] || '' : '' },
      { k: 'que', l: '¿Qué hay que revisar?', v: r ? r.que : '', r: 1 },
      { k: 'cada', l: '¿Cada cuánto?', o: REV_CADA, v: r ? r.cada : 12 },
      { k: 'sig', l: 'Próxima revisión', t: 'date', v: r ? r.sig : addM(lhoy(), 12), r: 1 },
      { k: 'nota', l: 'Nota (opcional)', v: r ? r.nota || '' : '' }
    ],
    d => {
      const x = r || { id: uid(), hist: [] };
      Object.assign(x, {
        cli: d.cli.trim(),
        tel: d.tel.trim(),
        dir: d.dir.trim(),
        que: d.que.trim(),
        cada: +d.cada || 12,
        sig: d.sig,
        nota: d.nota.trim()
      });
      if (!r) revs().push(x);
      toast(
        r ? 'Revisión guardada' : 'Revisión creada: te aviso ' + REV_DIAS + ' días antes del ' + fD(x.sig)
      );
    }
  );
  /* el cliente se puede elegir de los que ya tienes */
  setTimeout(() => {
    const ov = [...document.querySelectorAll('.ov')].pop(),
      i = ov && ov.querySelector('[name=cli]');
    if (!i) return;
    i.setAttribute('list', 'rev-cl');
    i.setAttribute('autocomplete', 'off');
    i.insertAdjacentHTML(
      'afterend',
      `<datalist id="rev-cl">${C.map(x => `<option value="${esc(x.nom)}">`).join('')}</datalist>`
    );
    const cada = ov.querySelector('[name=cada]'),
      sig = ov.querySelector('[name=sig]');
    if (!r) cada.onchange = () => (sig.value = addM(lhoy(), +cada.value));
    i.onchange = () => {
      const x = C.find(z => norm(z.nom) === norm(i.value));
      if (!x) return;
      const t = ov.querySelector('[name=tel]'),
        a = ov.querySelector('[name=dir]');
      if (!t.value) t.value = x.tels[0] || '';
      if (!a.value) a.value = x.dirs[0] || '';
    };
  }, 30);
}
function revMsg(r) {
  return `Hola ${r.cli}, soy ${S.emp.nombre || 'tu electricista'}. Te escribo porque ${revDv(r) < 0 ? 'ya toca' : 'el ' + fD(r.sig) + ' toca'} la revisión de ${r.que}${r.dir ? ' (' + r.dir + ')' : ''}. ¿Qué día te viene bien que me pase? Un saludo.`;
}
function revWa(id) {
  const r = revR(id);
  if (!r.tel) return toast('Pon el teléfono en la revisión', 1);
  waOpen(r.tel, revMsg(r));
  r.av = lhoy();
  save();
  render();
}
function revCita(id) {
  const r = revR(id);
  form(
    'Cita para la revisión',
    [
      { k: 'f', l: 'Día', t: 'date', v: r.sig >= lhoy() ? r.sig : lhoy(), r: 1 },
      { k: 'h', l: 'Hora (opcional)', t: 'time', v: '' }
    ],
    d => {
      S.age = S.age || [];
      S.age.push({
        id: uid(),
        ok: false,
        tit: 'Revisión · ' + r.cli,
        tipo: 'Visita',
        f: d.f,
        hora: d.h || '',
        rep: '',
        dir: r.dir,
        obra: r.obra || null,
        nota: r.que,
        rev: r.id
      });
      r.cita = d.f;
      toast('Cita en el calendario el ' + fD(d.f));
    }
  );
}
/* marcar hecha: la siguiente se calcula desde ese día */
function revHecha(id, fe) {
  const r = revR(id);
  if (!r) return;
  const hecha = fx => {
    r.hist = [...(r.hist || []), fx].slice(-30);
    r.sig = addM(fx, r.cada);
    delete r.av;
    delete r.cita;
    delete r.obra;
    (S.age || []).forEach(e => {
      if (e.rev == r.id && !e.ok) e.ok = true;
    });
  };
  if (fe) return hecha(fe);
  form('Revisión hecha', [{ k: 'f', l: 'Día que la hiciste', t: 'date', v: lhoy(), r: 1 }], d => {
    hecha(d.f);
    toast('Hecha · la próxima el ' + fD(r.sig));
  });
}
/* hacerla ahora: avería con los datos del cliente y a terminar (parte, factura y cobro) */
function revHacer(id) {
  const r = revR(id);
  let o = r.obra && obra(r.obra);
  if (!o || o.fac) {
    const c = cliDe(cliTel(r.tel).length === 9 ? 'T' + cliTel(r.tel) : cliNomK(r.cli)),
      prev = c && c.O[0];
    o = {
      id: uid(),
      aver: true,
      nombre: r.cli,
      desc: 'Revisión periódica: ' + r.que,
      tel: r.tel,
      mail: (c && c.mail) || '',
      dir: r.dir,
      nif: (c && c.nif) || '',
      pres: 0,
      estado: 'En Proceso',
      iva: prev ? prev.iva : S.emp.iva,
      irpf: prev ? prev.irpf || 0 : S.emp.irpf || 0,
      fecha: hoy(),
      cobros: [],
      fac: null,
      revId: r.id
    };
    S.obras.push(o);
    r.obra = o.id;
    save();
  }
  avTerminar(o.id);
}
const revBorrar = id =>
  ask('¿Quitar esta revisión periódica?', () => {
    S.rev = revs().filter(r => r.id != id);
  });
function revCard(r) {
  const dv = revDv(r),
    col = dv < 0 ? '#fb7185' : dv <= REV_DIAS ? '#fbbf24' : '',
    st =
      dv < 0
        ? `Tocaba hace ${pl(-dv, 'día', 'días')}`
        : dv === 0
          ? 'Toca hoy'
          : `Faltan ${pl(dv, 'día', 'días')}`;
  return `<div class="card"${col ? ` style="border-left:4px solid ${col}"` : ''}><div class="row" style="align-items:flex-start;flex-wrap:nowrap"><div style="flex:1;min-width:0"><b>${esc(r.cli)}</b><br>🔁 ${esc(r.que)}<br><span class="m">${esc(revCada(r.cada))}${r.dir ? ' · 📍 ' + esc(r.dir) : ''}${r.nota ? '<br>📌 ' + esc(r.nota) : ''}</span></div><div style="text-align:right;white-space:nowrap"><b${col ? ` style="color:${col}"` : ''}>${esc(fD(r.sig))}</b><br><span class="m">${st}</span></div></div>
 <p class="m" style="margin:6px 0">${r.av ? '💬 Avisado el ' + esc(fD(r.av)) : ''}${r.av && r.cita ? ' · ' : ''}${r.cita ? '📅 Cita el ' + esc(fD(r.cita)) : ''}${(r.hist || []).length ? `${r.av || r.cita ? ' · ' : ''}Última hecha: ${esc(fD(r.hist[r.hist.length - 1]))}` : ''}</p>
 <div style="display:flex;gap:6px;flex-wrap:wrap">${r.tel ? `<button class="btn ok" onclick="revWa(${r.id})">💬 Avisar</button>` : ''}<button class="btn" onclick="revCita(${r.id})">📅 Cita</button><button class="btn p" onclick="revHacer(${r.id})">🔧 Hacerla</button><button class="btn" onclick="revHecha(${r.id})">✅ Ya hecha</button><button class="btn" onclick="fRev(${r.id})" aria-label="Editar">✏️</button><button class="btn ko" onclick="revBorrar(${r.id})" aria-label="Quitar">🗑️</button></div></div>`;
}
function rRevis() {
  const L = [...revs()].sort((a, b) => String(a.sig).localeCompare(String(b.sig))),
    t = revToca().length;
  return `<div class="row"><h3>🔁 Revisiones periódicas · ${L.length}</h3><button class="btn p" onclick="fRev()">➕ Nueva</button></div>
 <p class="m">Mantenimientos que repites a tus clientes (el cuadro de una comunidad, la máquina de un taller, la puesta a tierra de un local…). Te aviso en Inicio ${REV_DIAS} días antes${t ? ` · <b style="color:#fbbf24">ahora tocan ${t}</b>` : ''}.</p>
 ${L.map(revCard).join('') || '<div class="card"><p class="m" style="margin:0">No tienes revisiones. Crea una aquí o desde la ficha del cliente.</p></div>'}`;
}
/* en la ficha del cliente */
function cliRevs(c) {
  const L = revDeCli(c);
  return `<h3 style="margin-top:16px">🔁 Revisiones periódicas · ${L.length}</h3>${L.map(revCard).join('')}<button class="btn p" onclick="fRev(null,'${esc(c.k)}')">➕ Revisión periódica</button>`;
}
