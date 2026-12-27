/* ---------- condiciones del presupuesto (validez y forma de pago) y seguimiento ---------- */
const COND0 = { val: 7, aviso: 3, ant: 60, plazo: 7, extra: '', cAnt: 1, cMod: 1 };
const cond = () => ({ ...COND0, ...(S.emp.cond || {}) });
const presVal = p => (+p.val > 0 ? +p.val : cond().val);
/* anticipo: un desplegable claro (sin anticipo, 30, 40, 50 %, otro) y el porcentaje solo si eliges «Otro» */
const ANT_OP = [0, 30, 40, 50];
const antCampos = (v, l) => {
  v = +v || 0;
  const otro = !ANT_OP.includes(v);
  return [
    {
      k: 'ant',
      l: l || '¿Pides anticipo al aceptar?',
      o: [
        [0, 'Sin anticipo: todo al final'],
        ...ANT_OP.slice(1).map(n => [n, 'Sí, el ' + n + ' % al aceptar']),
        ['o', 'Otro porcentaje']
      ],
      v: otro ? 'o' : v
    },
    {
      k: 'antO',
      l: 'Porcentaje de anticipo (% del total con IVA)',
      t: 'number',
      v: otro ? v : '',
      sh: ['ant', 'o']
    }
  ];
};
const antDe = d => Math.min(100, Math.max(0, d.ant === 'o' ? +d.antO || 0 : +d.ant || 0));
const presAnt = p => (p.ant != null && p.ant !== '' ? +p.ant : cond().ant);
/* la validez cuenta desde el envío (si aún no se ha enviado, desde hoy) */
const presIni = p => String(p.env || lhoy()).slice(0, 10);
const presVence = p => addD(presIni(p), presVal(p));
function condTxt(p, tot) {
  return condList(p, tot).join('\n');
}
function condList(p, tot) {
  const c = cond(),
    a = presAnt(p),
    ai = r2((tot * a) / 100),
    ri = r2(tot - ai),
    L = [];
  L.push(`Validez: ${presVal(p)} días desde su envío (hasta el ${fD(presVence(p))} incluido).`);
  if (a > 0 && a < 100)
    L.push(
      `Forma de pago: el ${a} % (${f(ai)}) a la aceptación del presupuesto. El ${100 - a} % restante (${f(ri)}) a la finalización de los trabajos, una vez firmado el parte de conformidad, en un plazo máximo de ${c.plazo} días desde la fecha de la factura.`
    );
  else if (a >= 100) L.push(`Forma de pago: el 100 % (${f(tot)}) a la aceptación del presupuesto.`);
  else
    L.push(
      `Forma de pago: a la finalización de los trabajos, una vez firmado el parte de conformidad, en un plazo máximo de ${c.plazo} días desde la fecha de la factura.`
    );
  if (a > 0 && c.cAnt)
    L.push(
      `El presupuesto se considerará aceptado cuando se reciba el pago del anticipo${a < 100 ? ' del ' + a + ' %' : ''} (${f(ai)}). Hasta ese momento no se reserva fecha de inicio ni se encarga el material.`
    );
  L.push(
    'Los precios de las partidas no llevan IVA: el total sí lo incluye.' +
      (c.cMod
        ? ' Cualquier modificación o trabajo que no figure en este presupuesto y se pida durante la obra se presupuestará y cobrará aparte, una vez aceptado por el cliente (vale por escrito o por WhatsApp).'
        : ' Los trabajos no incluidos expresamente se presupuestarán aparte.')
  );
  if (String(c.extra || '').trim()) L.push(String(c.extra).trim());
  return L;
}
function presMsg(p, tot, url) {
  const a = presAnt(p);
  return `Hola ${p.cliente}, te envío el presupuesto${p.desc ? ' de ' + p.desc : ''} por importe de ${f(tot)} (IVA incluido). Es válido hasta el ${fD(presVence(p))}.${a > 0 && a < 100 ? ` Para empezar los trabajos se abona el ${a} % (${f(r2((tot * a) / 100))}) al aceptarlo y el resto al terminar.` : ''}${a > 0 && cond().cAnt ? ' El presupuesto queda confirmado al recibir el anticipo.' : ''}${url ? `\n\nPuedes verlo, descargarlo y aceptarlo aquí:\n${url}` : ''}\n\nUn saludo, ${S.emp.nombre}`;
}
function fCond() {
  const c = cond();
  form(
    'Condiciones de los presupuestos',
    [
      { k: 'val', l: 'Validez del presupuesto (días desde que lo envías)', t: 'number', v: c.val, r: 1 },
      { k: 'aviso', l: 'Avisarme si no contestan en (días)', t: 'number', v: c.aviso, r: 1 },
      ...antCampos(c.ant, 'Anticipo que pides normalmente al aceptar'),
      { k: 'plazo', l: 'Plazo para pagar la factura final (días)', t: 'number', v: c.plazo, r: 1 },
      {
        k: 'cAnt',
        l: 'Poner que el presupuesto queda aceptado al recibir el anticipo',
        o: [
          ['1', 'Sí'],
          ['0', 'No']
        ],
        v: c.cAnt ? '1' : '0'
      },
      {
        k: 'cMod',
        l: 'Poner que los cambios y trabajos de más se cobran aparte',
        o: [
          ['1', 'Sí'],
          ['0', 'No']
        ],
        v: c.cMod ? '1' : '0'
      },
      { k: 'extra', l: 'Texto adicional al pie del presupuesto (opcional)', v: c.extra }
    ],
    d => {
      const n = (k, mi, ma) => Math.min(ma, Math.max(mi, Math.round(+d[k] || 0)));
      S.emp.cond = {
        val: n('val', 1, 365),
        aviso: n('aviso', 1, 60),
        ant: antDe(d),
        plazo: n('plazo', 0, 365),
        extra: String(d.extra || '').trim(),
        cAnt: d.cAnt === '1' ? 1 : 0,
        cMod: d.cMod === '1' ? 1 : 0
      };
      toast('Condiciones guardadas');
    }
  );
}
/* avisos del calendario al enviar (o renovar) un presupuesto */
function envAgenda(p) {
  S.age = S.age || [];
  const id = p.id,
    d = presIni(p),
    rv = addD(d, cond().aviso);
  S.age = S.age.filter(e => !(e.pres == id && e.tipo === 'Llamada' && !e.ok));
  if (!S.age.some(e => e.pres == id && e.tipo === 'Otro' && e.f === d))
    S.age.push({
      id: uid(),
      ok: true,
      tit: 'Presupuesto enviado · ' + p.cliente,
      tipo: 'Otro',
      f: d,
      hora: '',
      rep: '',
      dir: '',
      obra: '',
      nota: '',
      pres: id
    });
  S.age.push({
    id: uid(),
    ok: false,
    tit: 'Llamar a ' + p.cliente + (p.desc ? ' (' + p.desc + ')' : '') + ' · revisar presupuesto',
    tipo: 'Llamada',
    f: rv,
    hora: '',
    rep: '',
    dir: '',
    obra: '',
    nota: p.tel ? 'Tel ' + p.tel : '',
    pres: id,
    tel: p.tel || ''
  });
  return rv;
}
function marcarEnvAuto(id) {
  const p = S.pres.find(x => x.id == id);
  if (!p || p.estado !== 'Pendiente' || p.env) return;
  p.env = lhoy();
  delete p.seg;
  envAgenda(p);
  save();
  render();
  toast('📤 Marcado como enviado. Válido hasta el ' + fD(presVence(p)));
}
/* seguimiento: sin respuesta (aviso), caduca pronto (último día o el anterior), caducado */
function segEst(p) {
  if (p.estado !== 'Pendiente' || !p.env) return null;
  const dv = -diasDesde(presVence(p));
  if (dv < 0) return 'cad';
  if (dv <= 1) return 'pronto';
  const a = cond().aviso,
    base = [String(p.env), String(p.seg || '')].sort().pop();
  return diasDesde(p.env) >= a && diasDesde(base) >= a ? 'sin' : null;
}
const segL = k =>
  S.pres.filter(p => segEst(p) === k).sort((a, b) => String(a.env).localeCompare(String(b.env)));
let segF = 'sin';
const segVis = p => {
  const x = pubDe(p);
  if (!x) return '';
  return x.vistas
    ? `👁️ Abierto ${pl(x.vistas, 'vez', 'veces')}${x.ult ? ', la última el ' + fDH(x.ult) : ''}${x.pdfs ? ` · 📄 PDF descargado ${pl(x.pdfs, 'vez', 'veces')}` : ''}`
    : '👁️ Aún no ha abierto el enlace';
};
function preguntar(id) {
  const p = S.pres.find(x => x.id == id);
  if (!p.tel) return toast('Este presupuesto no tiene teléfono', 1);
  const x = pubDe(p),
    u = x && !x.anulado ? enlUrl(p.lnk) : '',
    st = segEst(p),
    dv = -diasDesde(presVence(p)),
    de = p.desc ? ' de ' + p.desc : '';
  let m;
  if (st === 'pronto')
    m = `Hola ${p.cliente}, te recuerdo que el presupuesto${de} (${f(pTot(p))}, IVA incluido) es válido hasta ${dv === 0 ? 'hoy' : 'mañana'}, ${fD(presVence(p))}. Si quieres seguir adelante${u ? ', puedes aceptarlo aquí: ' + u : ', dímelo'}. Un saludo, ${S.emp.nombre}`;
  else if (x && !x.vistas)
    m = `Hola ${p.cliente}, el ${fD(p.env)} te envié el presupuesto${de}, ¿te ha llegado? Te lo dejo otra vez por si acaso${u ? ': ' + u : ''}. Un saludo, ${S.emp.nombre}`;
  else
    m = `Hola ${p.cliente}, ¿qué te ha parecido el presupuesto${de} por ${f(pTot(p))} (IVA incluido)? Si tienes cualquier duda o quieres cambiar algo, dímelo. Es válido hasta el ${fD(presVence(p))}.${u ? ' Puedes aceptarlo aquí: ' + u : ''} Un saludo, ${S.emp.nombre}`;
  waOpen(p.tel, m);
  p.seg = lhoy();
  save();
  render();
  toast('Apuntado');
}
const posponer = id => {
  S.pres.find(x => x.id == id).seg = lhoy();
  save();
  render();
};
function renovar(id) {
  const p = S.pres.find(x => x.id == id);
  p.env = lhoy();
  delete p.seg;
  envAgenda(p);
  save();
  render();
  toast('Validez renovada hasta el ' + fD(presVence(p)) + '. Envíaselo de nuevo.');
  if (p.lnk && enlOk()) enlEnviar(id, 1);
  else pdfPres(id);
}
const verPres = id => {
  const p = S.pres.find(x => x.id == id);
  PRA.add(p.id);
  go(p.rep ? 'rpres' : 'pres');
};
function segCard(p, k) {
  const dv = -diasDesde(presVence(p)),
    vis = segVis(p),
    x = pubDe(p),
    noVisto = x && !x.vistas;
  const est =
    k === 'cad'
      ? `⌛ Caducó el ${fD(presVence(p))}`
      : k === 'pronto'
        ? `⏰ Caduca ${dv === 0 ? 'hoy' : 'mañana'} (${fD(presVence(p))})`
        : `📄 Enviado hace ${pl(diasDesde(p.env), 'día', 'días')} · válido hasta el ${fD(presVence(p))}`;
  const B =
    k === 'cad'
      ? [
          `<button class="btn ok" onclick="renovar(${p.id})">🔄 Renovar</button>`,
          `<button class="btn ko" onclick="setPres(${p.id},'Rechazado')">❌ Rechazado</button>`,
          `<button class="btn" onclick="aceptar(${p.id})">✅ Aceptado</button>`
        ]
      : [
          noVisto && p.tel
            ? `<button class="btn ok" onclick="enlEnviar(${p.id},1)">🔗 Reenviar enlace</button>`
            : '',
          `<button class="btn${noVisto ? '' : ' ok'}" onclick="preguntar(${p.id})">💬 ${k === 'pronto' ? 'Avisar' : 'Preguntar'}</button>`,
          `<button class="btn" onclick="aceptar(${p.id})">✅ Aceptado</button>`,
          `<button class="btn" onclick="setPres(${p.id},'Rechazado')">❌ Rechazado</button>`,
          k === 'sin' ? `<button class="btn" onclick="posponer(${p.id})">⏳ Esperar</button>` : ''
        ];
  return `<div class="card"${k === 'cad' ? ' style="border-left:4px solid #fb7185"' : k === 'pronto' ? ' style="border-left:4px solid #fbbf24"' : ''}><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(p.cliente)}</b>${p.num ? ` <span class="tag">P${esc(p.num)}</span>` : ''}${p.desc ? `<br><span class="m">🔨 ${esc(p.desc)}</span>` : ''}<br><span class="m">${est}${p.seg ? ' · preguntaste el ' + esc(fD(p.seg)) : ''}</span>${vis ? `<br><span class="m">${vis}</span>` : ''}</div><b>${f(pTot(p))}</b></div>
 <div class="row" style="margin-top:8px"><span>${B.join('')}<button class="btn" onclick="verPres(${p.id})">Ver</button></span></div></div>`;
}
function rSegp() {
  const c = cond(),
    G = { sin: segL('sin'), pronto: segL('pronto'), cad: segL('cad') },
    T = { pronto: '⏰ Caducan pronto', sin: '📄 Sin respuesta', cad: '⌛ Caducados' },
    D = {
      pronto: 'Es su último día o el anterior: buen momento para recordárselo.',
      sin: `Enviados hace ${c.aviso} días o más sin respuesta. Si no ha abierto el enlace, reenvíaselo; si lo ha abierto, pregúntale.`,
      cad:
        'Ha pasado la validez. Renuévalo (se reenvía con ' + c.val + ' días nuevos) o márcalo como rechazado.'
    };
  const ord = [segF, ...['pronto', 'sin', 'cad'].filter(k => k !== segF)],
    sinEnv = S.pres.filter(p => p.estado === 'Pendiente' && !p.env).length,
    tot = G.sin.length + G.pronto.length + G.cad.length;
  return `<h3>📄 Seguimiento de presupuestos</h3><p class="m">Validez: ${c.val} días desde el envío · aviso a los ${c.aviso} días. <button class="lnk" onclick="fCond()">Cambiar</button></p>
 ${ord.map(k => (G[k].length ? `<h3 style="margin-top:16px">${T[k]} · ${G[k].length}</h3><p class="m">${D[k]}</p>${G[k].map(p => segCard(p, k)).join('')}` : '')).join('')}
 ${tot ? '' : '<p class="m">No hay presupuestos esperando respuesta. 👍</p>'}${sinEnv ? `<p class="m" style="margin-top:14px">📝 ${pl(sinEnv, 'presupuesto pendiente', 'presupuestos pendientes')} sin enviar: el seguimiento empieza cuando lo envías.</p>` : ''}`;
}
