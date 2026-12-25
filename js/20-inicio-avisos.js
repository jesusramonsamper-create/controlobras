function bkInfo() {
  if (!(S.obras.length || S.pres.length)) return null;
  const ts = S.lastBackupTs || (S.lastBackup ? new Date(S.lastBackup).getTime() : 0),
    dias = ts ? Math.floor((Date.now() - ts) / 864e5) : null,
    nf = FR().filter(x => (x.ts || 0) > ts).length;
  if (ts && dias < 7 && !nf) return null;
  const z = S.bkSnz;
  if (z && Date.now() < z.h && nf <= z.n) return null;
  return { dias, nf };
}
const bkLater = () => {
  const b = bkInfo();
  S.bkSnz = { h: Date.now() + 864e5, n: b ? b.nf : 0 };
  save();
  render();
};
function rBk() {
  const b = bkInfo();
  if (!b) return '';
  const t =
    b.dias == null
      ? 'Todavía no has hecho ninguna copia de seguridad.'
      : `Tu última copia es ${b.dias == 0 ? 'de hoy' : b.dias == 1 ? 'de ayer' : 'de hace ' + b.dias + ' días'} (${esc(fD(S.lastBackup))}).`;
  return `<div class="card" style="border-left:4px solid #fbbf24"><b>💾 Copia de seguridad pendiente</b><p class="m" style="margin:6px 0">${t}${b.nf ? ` ${b.dias == null ? 'Llevas' : 'Desde entonces llevas'} <b>${b.nf}</b> factura${b.nf == 1 ? '' : 's'} emitida${b.nf == 1 ? '' : 's'} sin copia.` : ''} Tus datos solo están en este navegador: si se borra o pierdes el móvil, se pierden.</p>
 <div class="row"><button class="btn p" onclick="expJSON()">💾 Hacer copia ahora</button><button class="btn" onclick="bkLater()">Recordar mañana</button></div></div>`;
}
const vacio = () => !S.obras.length && !S.pres.length && !S.stock.length && !(S.gen || []).length;
const rWel = () =>
  vacio() && !(syOn() && SY.st === 'login')
    ? `<div class="card" style="border-left:4px solid #38bdf8"><b>👋 ¿Vienes de otra versión o de otro móvil?</b><p class="m" style="margin:6px 0">Cada navegador y cada app instalada guardan sus datos por separado. Para traer tus datos, haz una copia de seguridad en la versión antigua y restáurala aquí.</p><div class="row"><button class="btn p" onclick="$('fj').click()">📥 Restaurar copia</button></div></div>`
    : '';
