document.getElementById('ver').textContent = 'Versión ' + APP_VERSION.replace(/^v/, '');
function render() {
  AR = areaOf(tab);
  RM = AR !== 'elec';
  const hm = tab === 'home',
    nv = $('nav');
  nv.style.display = hm ? 'none' : 'flex';
  nv.innerHTML = hm
    ? ''
    : `<button onclick="go('${PAR[tab] || 'home'}')" style="flex:0 0 auto;color:#38bdf8;font-weight:700;font-size:15px">← ${esc(NM[PAR[tab]] || 'Inicio')}</button>`;
  $('m').innerHTML = hm
    ? rHome()
    : {
        pres: rPres,
        rech: rRech,
        proc: rProc,
        term: rTerm,
        cobros: rCobros,
        sinfac: rSinFac,
        segp: rSegp,
        antp: rAntp,
        stock: rStock,
        herr: rHerr,
        gastos: rGastos,
        bal: rBal,
        agenda: rAgenda,
        rent: rRent,
        est: rEst,
        rpres: rPres,
        rrech: rRech,
        rproc: rProc,
        rterm: rTerm,
        averterm: rTerm,
        rspterm: rTerm,
        rep: () => rHub('rep'),
        aver: () => rHub('aver'),
        rsp: () => rHub('rsp'),
        elec: () => rHub('elec'),
        ges: () => rHub('ges'),
        cv: () => rHub('cv'),
        pend: () => rHub('pend'),
        tpend: rTpend,
        partes: rPartes,
        pcl: rPcl,
        diario: rDiario,
        equipo: rEquipo,
        clientes: rClientes,
        revis: rRevis,
        emc: rEmc,
        fijos: rFijos,
        calc: rCalc,
        veh: rVeh,
        hucha: rHucha,
        cvc: () => rCvL('c'),
        cvp: () => rCvL('p'),
        cvt: () => rCvL('t'),
        cvv: () => rCvL('v'),
        chk: rChkTab
      }[tab]();
  if (tab === 'stock') sl();
  if (tab === 'agenda') agBusca();
  if (tab === 'herr') hBar();
  filt();
}
$('m').innerHTML = '<p class="m" style="text-align:center;margin-top:40px">Cargando…</p>';
boot().then(() => {
  seedCl();
  migMaq();
  migFac();
  if (USE_IDB) schedule();
  render();
  resumenDia();
  syncInit();
  enlInit();
});
