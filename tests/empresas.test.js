// Empresas que te contratan por horas: ficha, horas en «Apuntar el día», obra del mes, factura por días, parte mensual firmable.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { abrirApp } = require('./_app');

let app;
before(async () => { app = await abrirApp(); await app.reset(); });
after(async () => { await app.cerrar(); });

test('1. la empresa se da de alta y las horas del diario van a su obra del mes', async () => {
  const r = await app.run(() => {
    fEmc(); const fm = document.querySelector('.ov form');
    fm.querySelector('[name=nom]').value = 'Mantenimientos Demo SL'; fm.querySelector('[name=ph]').value = '30';
    fm.querySelector('[name=phx]').value = '45'; fm.querySelector('[name=dsp]').value = '10'; fm.querySelector('[name=plazo]').value = '60';
    fm.querySelector('[name=irpf]').value = '15'; fm.requestSubmit();
    const e = EMC()[0];
    fDia('2026-11-03');
    const ov = document.getElementById('ov-dia');
    ov.querySelector(`[data-a="emc"][data-id="${e.id}"]`).click();
    const set = (k, v) => { const i = ov.querySelector(`[data-k="${k}"]`); i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); };
    set('lug', 'Nave Norte'); set('he', '08:00'); set('hs', '16:30');
    const h1 = diaH(DIA.oid, '2026-11-03', 0);
    ov.querySelector('[data-a="desp"]').click();
    // otro día con horas extra
    set('f', '2026-11-08'); const o1 = DIA.oid;
    ov.querySelector('[data-k="h"]').value = '4'; ov.querySelector('[data-k="h"]').dispatchEvent(new Event('change', { bubbles: true }));
    const hx = ov.querySelector('[data-k="hx"]'); hx.checked = true; hx.dispatchEvent(new Event('change', { bubbles: true }));
    // cambiar a diciembre crea la obra del mes siguiente
    set('f', '2026-12-01'); const o2 = DIA.oid;
    ov.querySelector('[data-a="x"]').click();
    const o = obra(o1);
    return { h1, mismo: o1 !== o2, mes: o.mes, emc: o.emc === e.id, irpf: o.irpf, ls: autoLines(o).map(l => [l.con, l.cant, l.pu]), enElec: (AR = 'elec', S.obras.filter(arO).some(x => x.emc)) };
  });
  assert.equal(r.h1, 8.5, 'de 8:00 a 16:30 son 8,5 h');
  assert.ok(r.mismo, 'otro mes, otra obra'); assert.equal(r.mes, '2026-11'); assert.ok(r.emc); assert.equal(r.irpf, 15);
  assert.deepEqual(r.ls, [['03/11/2026 · Nave Norte', 8.5, 30], ['08/11/2026 · horas extra/festivo', 4, 45], ['Desplazamiento', 1, 10]]);
  assert.equal(r.enElec, false, 'no se mezcla con las obras de electricidad');
});

test('2. el parte del mes lleva cada día con lugar y horario, se firma y la factura usa el plazo de la empresa', async () => {
  const r = await app.run(async () => {
    const o = S.obras.find(x => x.mes === '2026-11');
    emParte(o.id);
    const p = S.pcl.find(x => x.emo == o.id), t = pclDoc(p), h = docHtml(t);
    const pdf = await (await pdfBlob(t)).text();
    document.querySelectorAll('.ov').forEach(x => x.remove());
    fFac(o.id); const v = document.querySelector('.ov form [name=v]').value, fv = document.querySelector('.ov form [name=f]').value;
    document.querySelector('.ov form').requestSubmit();
    document.querySelectorAll('.ov').forEach(x => x.remove());
    tab = 'emc'; render();
    return { tit: t.tit, h: p.h, dias: p.dias.length, horario: h.includes('08:00 - 16:30'), lug: h.includes('Nave Norte'), pdf: pdf.startsWith('%PDF'), dif: (new Date(v) - new Date(fv)) / 864e5, fac: !!o.fac, irpf: o.fac.snap.irpf, txt: document.getElementById('m').innerText };
  });
  assert.equal(r.tit, 'PARTE DE HORAS'); assert.equal(r.h, 12.5); assert.equal(r.dias, 2);
  assert.ok(r.horario && r.lug && r.pdf);
  assert.equal(r.dif, 60, 'vence a los 60 días pactados');
  assert.ok(r.fac); assert.equal(r.irpf, 66.75, "15 % de 445 €");
  assert.match(r.txt, /Mantenimientos Demo SL/); assert.match(r.txt, /Noviembre 2026/); assert.match(r.txt, /por cobrar/);
});
