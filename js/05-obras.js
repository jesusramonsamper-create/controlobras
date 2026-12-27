/* ---------- obras ---------- */
function fObra(id) {
  const o = obra(id) || {};
  form(
    id ? 'Editar obra' : 'Nueva obra por administración',
    [
      { k: 'nombre', l: 'Cliente', v: o.nombre, r: 1 },
      { k: 'desc', l: 'Descripción de la obra (ej: Cableado cocina)', v: o.desc },
      { k: 'tel', l: 'Teléfono', v: o.tel },
      { k: 'mail', l: 'Email (opcional)', v: o.mail },
      { k: 'dir', l: 'Dirección', v: o.dir },
      { k: 'nif', l: 'NIF cliente', v: o.nif },
      { k: 'iva', l: 'IVA %', o: [21, 10, 4, 0], v: o.iva ?? S.emp.iva },
      { k: 'irpf', l: 'Retención IRPF % (si facturas a empresa)', o: [0, 7, 15], v: o.irpf || 0 }
    ],
    d => {
      const x = {
        nombre: d.nombre,
        desc: String(d.desc || '').trim(),
        tel: d.tel,
        mail: d.mail,
        dir: d.dir,
        nif: d.nif,
        iva: +d.iva,
        irpf: +d.irpf
      };
      if (o.id) {
        Object.assign(o, x);
      } else {
        S.obras.push({ id: uid(), ...x, pres: 0, estado: 'En Proceso', fecha: hoy(), cobros: [], fac: null });
        tab = 'proc';
      }
    }
  );
}
function fMat(oid, id) {
  if (lk(oid)) return;
  const m = S.mats.find(x => x.id == id);
  if (m)
    return form(
      'Editar material de la obra',
      [
        { k: 'c', l: 'Cantidad', t: 'number', v: m.cant, r: 1 },
        { k: 'pc', l: 'Precio de compra sin IVA (tu coste)', t: 'number', v: m.pc, r: 1 },
        { k: 'pv', l: 'Precio de venta unitario sin IVA (lo que se factura)', t: 'number', v: m.pv, r: 1 }
      ],
      d => {
        const c = +d.c;
        if (!(c > 0)) return false;
        const s = stk(m.mid);
        if (s) s.cantidad = r2(s.cantidad - (c - m.cant));
        m.cant = c;
        m.pc = +d.pc || 0;
        m.pv = +d.pv || 0;
      }
    );
  if (!S.stock.length) return toast('Añade material al stock', 1);
  form(
    'Añadir material a la obra (precio de compra)',
    [
      {
        k: 'mid',
        l: 'Material (escribe para buscar)',
        b: S.stock.map(s => [
          s.id,
          `${s.nombre} · stock ${s.cantidad} ${s.unidad} · compra ${f(s.precioCompra)}`
        ])
      },
      { k: 'c', l: 'Cantidad', t: 'number', r: 1 }
    ],
    d => {
      const s = stk(d.mid),
        c = +d.c;
      if (!(c > 0)) return false;
      s.cantidad = r2(s.cantidad - c);
      S.mats.push({
        id: uid(),
        obra: oid,
        mid: s.id,
        nom: s.nombre,
        cant: c,
        pc: s.precioCompra,
        pv: s.precioVenta,
        ivaC: s.ivaC ?? 21,
        f: hoy()
      });
    }
  );
}
function fHora(oid, hid) {
  if (!S.obras.length) return toast('Crea una obra primero', 1);
  const h = S.horas.find(x => x.id == hid) || {};
  form(
    hid ? 'Editar horas' : 'Registrar horas',
    [
      ...(oid
        ? []
        : [
            {
              k: 'obra',
              l: 'Obra',
              o: S.obras.map(o => [o.id, o.nombre + (o.desc ? ' · ' + o.desc : '')]),
              v: h.obra
            }
          ]),
      { k: 'h', l: 'Horas', t: 'number', v: h.h, r: 1 },
      { k: 'ph', l: '€/hora (solo para facturar por administración)', t: 'number', v: h.ph ?? S.emp.tarifa },
      { k: 'des', l: 'Descripción', v: h.des },
      { k: 'f', l: 'Fecha', t: 'date', v: h.f || hoy() }
    ],
    d => {
      const ob = oid || +d.obra;
      if (!(+d.h > 0)) return false;
      const x = { obra: ob, h: +d.h, ph: +d.ph || 0, des: d.des, f: d.f };
      if (h.id) Object.assign(h, x);
      else S.horas.push({ id: uid(), ...x, nc: !!obra(ob)?.fac });
    }
  );
}
function fGO(oid) {
  if (lk(oid)) return;
  form(
    'Gasto extra en la obra',
    [
      { k: 'con', l: 'Concepto', r: 1 },
      { k: 'imp', l: 'Importe sin IVA', t: 'number', r: 1 },
      { k: 'iva', l: 'IVA de la compra %', o: [21, 10, 4, 0], v: 21 },
      { k: 'f', l: 'Fecha', t: 'date', v: hoy() }
    ],
    d => {
      if (!(+d.imp > 0)) return false;
      S.gobra.push({ id: uid(), obra: oid, con: d.con, imp: +d.imp, iva: +d.iva, f: d.f });
    }
  );
}
function fCob(oid) {
  const o = obra(oid),
    pen = antPend(o) ? r2(antImp(o) - cobrado(o)) : r2(otot(o).t - cobrado(o)),
    dp = typeof docsO === 'function' ? docsO(o).find(d => d.pen > 0.005) : null;
  form(
    dp ? 'Cobro de la ' + facLbl(o, dp, 1).replace(/^F/, 'f') : 'Registrar cobro / anticipo',
    [
      { k: 'i', l: 'Importe cobrado (con IVA)', t: 'number', v: pen > 0 ? pen : '', r: 1 },
      { k: 'f', l: 'Fecha de cobro', t: 'date', v: hoy() }
    ],
    d => {
      if (!(+d.i > 0)) return false;
      const ae = antPend(o);
      o.cobros.push({ f: d.f, i: +d.i });
      if (ae && !antPend(o)) {
        toast('💶 Anticipo cobrado. Confírmaselo al cliente');
        setTimeout(() => fAntConf(o.id), 0);
      }
    }
  );
}
