/* ---------- PDF real A4 (vectorial) y envío ---------- */
function pdfEnc(s) {
  let o = '';
  for (const ch of String(s ?? '').replace(/[\r\n]+/g, ' ')) {
    const c = ch.codePointAt(0);
    let b;
    if (c === 937) {
      o += 'ohm';
      continue;
    }
    if (c < 128) b = c;
    else if (c >= 160 && c <= 255) b = c;
    else
      b =
        {
          0x20ac: 128,
          0x2026: 133,
          0x2018: 145,
          0x2019: 146,
          0x201c: 147,
          0x201d: 148,
          0x2022: 149,
          0x2013: 150,
          0x2014: 151
        }[c] || 63;
    if (b < 32) b = 32;
    o += b === 40 || b === 41 || b === 92 ? '\\' + String.fromCharCode(b) : String.fromCharCode(b);
  }
  return o;
}
const loadImg = src =>
  new Promise((ok, ko) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = ko;
    im.src = src;
  });
/* foto para un PDF: a 900 px y calidad media, para que el PDF pese poco al mandarlo por WhatsApp */
async function pdfFoto(id) {
  const fo = FOTS().find(q => q.id == id);
  let bl = fo ? await fotImgVer(fo, false).catch(() => null) : null;
  if (!bl) bl = await fGet(id, 't');
  if (!bl) return null;
  const bm = await createImageBitmap(bl),
    k = Math.min(1, 900 / Math.max(bm.width, bm.height));
  if (k < 1) {
    const cv = document.createElement('canvas');
    cv.width = Math.round(bm.width * k);
    cv.height = Math.round(bm.height * k);
    cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
    bl = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.72));
  }
  const pw = k < 1 ? Math.round(bm.width * k) : bm.width,
    ph = k < 1 ? Math.round(bm.height * k) : bm.height,
    u8 = new Uint8Array(await bl.arrayBuffer());
  if (bm.close) bm.close();
  let b = '';
  for (let i = 0; i < u8.length; i += 8192) b += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return { b, pw, ph };
}
async function pdfBlob(t) {
  if (t.inf) return infPdf(t);
  const e = t.e ? { ...S.emp, ...t.e } : S.emp,
    fa = t.tit.startsWith('FACTURA'),
    meta = t.meta || [['Fecha', t.f]],
    W = 595.28,
    H = 841.89,
    M = 42,
    CW = W - 2 * M,
    cx = document.createElement('canvas').getContext('2d');
  const NV = [0.122, 0.227, 0.373],
    INK = [0.1, 0.1, 0.1],
    GR = [0.42, 0.48, 0.55],
    ZB = [0.969, 0.976, 0.984],
    LN = [0.835, 0.859, 0.89],
    WH = [1, 1, 1],
    TB = [0.925, 0.945, 0.975];
  const mw = (q, z, b) => {
    cx.font = (b ? 'bold ' : '') + z + 'px Arial,Helvetica,sans-serif';
    return cx.measureText(String(q)).width;
  };
  const wrap = (q, w, z, b) => {
    const out = [];
    String(q ?? '')
      .split(/\r?\n/)
      .forEach(par => {
        let cur = '';
        par
          .split(/\s+/)
          .filter(Boolean)
          .forEach(wd => {
            while (mw(wd, z, b) > w) {
              let k = wd.length;
              while (k > 1 && mw(wd.slice(0, k), z, b) > w) k--;
              if (cur) {
                out.push(cur);
                cur = '';
              }
              out.push(wd.slice(0, k));
              wd = wd.slice(k);
            }
            const tr = cur ? cur + ' ' + wd : wd;
            if (mw(tr, z, b) <= w) cur = tr;
            else {
              out.push(cur);
              cur = wd;
            }
          });
        out.push(cur);
      });
    return out.length ? out : [''];
  };
  const P = [];
  let c, y;
  const np = () => {
    c = [];
    P.push(c);
    y = M;
    rect(0, 0, W, 8, NV);
  };
  const X = n => n.toFixed(2),
    fl = a => a.join(' ') + ' rg',
    sk = a => a.join(' ') + ' RG';
  const rect = (x, yy, w, h, col) => c.push(`${fl(col)} ${X(x)} ${X(H - yy - h)} ${X(w)} ${X(h)} re f`);
  const box = (x, yy, w, h, col, lc) =>
    c.push(`${fl(col)} ${sk(lc)} 0.7 w ${X(x)} ${X(H - yy - h)} ${X(w)} ${X(h)} re B`);
  const hl = (x1, x2, yy, w, col) =>
    c.push(`${sk(col)} ${w} w ${X(x1)} ${X(H - yy)} m ${X(x2)} ${X(H - yy)} l S`);
  const tx = (q, x, yy, z, b, col, al) => {
    q = String(q ?? '');
    if (al === 'r') x -= mw(q, z, b);
    c.push(`BT /${b ? 'F2' : 'F1'} ${z} Tf ${fl(col)} ${X(x)} ${X(H - yy)} Td (${pdfEnc(q)}) Tj ET`);
  };
  let img = null;
  if (e.logo) {
    try {
      const im = await loadImg(e.logo),
        cv = document.createElement('canvas'),
        nw = im.naturalWidth,
        nh = im.naturalHeight;
      cv.width = nw;
      cv.height = nh;
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, nw, nh);
      g.drawImage(im, 0, 0);
      const bin = atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]),
        w = Math.min(150, (nw * Math.min(46, nh)) / nh);
      img = { b: bin, pw: nw, ph: nh, w, h: (w * nh) / nw };
    } catch (_) {
      img = null;
    }
  }
  let frI = null;
  if (typeof docFrOk === 'function' && docFrOk(t)) {
    try {
      frI = { b: atob(t.fr.img.split(',')[1]), pw: Math.round(+t.fr.w), ph: Math.round(+t.fr.h) };
    } catch (_) {
      frI = null;
    }
  }
  /* fotos del parte de trabajo (la buena del móvil, de Drive o la miniatura) */
  const FT = {},
    FTL = [];
  for (const x of (t.fotos || []).slice(0, 8)) {
    try {
      const F = await pdfFoto(x.id);
      if (!F) continue;
      FT[x.id] = { ...F, nm: 'Fo' + (FTL.length + 1) };
      FTL.push(x.id);
    } catch (_) {
      /* sin esa foto */
    }
  }
  /* presupuesto profesional: capítulos numerados, resumen, anticipo, condiciones y firmas */
  function proBody() {
    const d = t.det,
      BOT = H - M - 30,
      rImp = W - M - 6,
      rPre = rImp - 80,
      rCan = rPre - 72,
      xn = M + 6,
      xd = M + 34,
      wc = (d ? rCan - 56 : rImp - 90) - xd;
    const cont = () => {
      np();
      tx(t.tit + ' ' + t.num + ' · ' + (t.c.nombre || ''), M, y + 10, 9, 1, GR);
      y += 26;
    };
    const th = () => {
      rect(M, y, CW, 20, NV);
      tx('Nº', xn, y + 13.5, 8, 1, WH);
      tx('DESCRIPCIÓN', xd, y + 13.5, 8, 1, WH);
      if (d) {
        tx('CANT.', rCan, y + 13.5, 8, 1, WH, 'r');
        tx('PRECIO', rPre, y + 13.5, 8, 1, WH, 'r');
      }
      tx('IMPORTE', rImp, y + 13.5, 8, 1, WH, 'r');
      y += 20;
    };
    const room = h => {
      if (y + h > BOT) {
        cont();
        th();
      }
    };
    th();
    t.ls.forEach(l => {
      if (l.hd !== undefined) {
        room(42);
        rect(M, y, CW, 20, TB);
        rect(M, y, 3, 20, NV);
        tx(l.n || '', xn, y + 14, 9.5, 1, NV);
        tx(wrap(String(l.hd).toUpperCase(), CW - 40, 9.5, 1)[0], xd, y + 14, 9.5, 1, NV);
        y += 20;
        return;
      }
      if (l.st) {
        room(20);
        tx(l.con, xd, y + 13, 9, 1, INK);
        tx(f(l.imp), rImp, y + 13, 9, 1, INK, 'r');
        hl(M, W - M, y + 19, 1.1, LN);
        y += 22;
        return;
      }
      const ln = wrap(l.con, wc, 9.5, 0),
        rh = ln.length * 12.5 + 8;
      room(rh);
      tx(l.n || '', xn, y + 13, 9, 0, GR);
      ln.forEach((q, k) => tx(q, xd, y + 13 + k * 12.5, 9.5, 0, INK));
      if (d && l.cant != null && l.cant !== '')
        tx(nEs(l.cant) + (l.u ? ' ' + l.u : ''), rCan, y + 13, 9.5, 0, INK, 'r');
      if (d && l.pu != null && l.pu !== '') tx(f(l.pu), rPre, y + 13, 9.5, 0, INK, 'r');
      tx(f(l.imp), rImp, y + 13, 9.5, l.n === '' ? 1 : 0, INK, 'r');
      hl(M, W - M, y + rh, 0.5, LN);
      y += rh;
    });
    /* resumen y totales */
    const tw = 220,
      tx0 = W - M - tw,
      R = t.res || [],
      hT = 18 * 2 + 34 + (t.antL ? 26 : 0),
      hR = R.length ? 16 + R.length * 15 : 0;
    if (y + 14 + Math.max(hT, hR) > BOT) cont();
    y += 14;
    const ys = y;
    if (R.length) {
      const rw = tx0 - 18 - M;
      tx('RESUMEN', M, y + 9, 7.5, 1, GR);
      let ry = y + 16;
      R.forEach(([a, b]) => {
        tx(wrap(a, rw - 70, 9, 0)[0], M, ry + 10, 9, 0, INK);
        tx(f(b), M + rw, ry + 10, 9, 0, INK, 'r');
        hl(M, M + rw, ry + 14, 0.4, LN);
        ry += 15;
      });
    }
    [
      ['Base imponible', f(t.b)],
      ['IVA (' + t.iva + ' %)', f((t.b * t.iva) / 100)]
    ].forEach(([k, v]) => {
      tx(k, tx0 + 8, y + 12, 9.5, 0, GR);
      tx(v, W - M - 8, y + 12, 9.5, 0, INK, 'r');
      y += 18;
    });
    rect(tx0, y + 2, tw, 28, NV);
    tx('TOTAL', tx0 + 8, y + 20, 12, 1, WH);
    tx(f(t.t), W - M - 8, y + 20, 12, 1, WH, 'r');
    y += 34;
    if (t.antL) {
      box(tx0, y + 2, tw, 20, [0.992, 0.965, 0.89], [0.878, 0.647, 0.149]);
      tx(t.antL[0], tx0 + 8, y + 15.5, 9, 0, INK);
      tx(f(t.antL[1]), W - M - 8, y + 15.5, 9, 1, INK, 'r');
      y += 26;
    }
    y = Math.max(y, ys + hR);
    /* condiciones numeradas */
    const C = t.conds || [];
    if (C.length) {
      const L = C.map((q, i) => [i + 1, wrap(q, CW - 16, 8.5, 0)]),
        hC = L.reduce((a, [, w]) => a + w.length * 11 + 2, 0);
      if (y + 40 + Math.min(hC, 120) > BOT) cont();
      y += 20;
      tx('CONDICIONES', M, y, 7.5, 1, GR);
      y += 13;
      L.forEach(([n, w]) => {
        if (y + w.length * 11 > BOT + 10) cont();
        tx(n + '.', M, y, 8.5, 0, GR);
        w.forEach(q => {
          tx(q, M + 14, y, 8.5, 0, GR);
          y += 11;
        });
        y += 2;
      });
    }
    /* firmas */
    if (t.firm) {
      const fh = 70,
        fw = (CW - 14) / 2;
      if (y + 12 + fh > H - 48) cont();
      y += 12;
      [
        ['CONFORME, EL CLIENTE', 'Firma y fecha', M],
        ['POR LA EMPRESA', 'Firma', M + fw + 14]
      ].forEach(([a, b], i) => {
        const x = i ? M + fw + 14 : M;
        box(x, y, fw, fh, WH, LN);
        tx(a, x + 10, y + 14, 7.5, 1, GR);
        if (!i) tx('Nombre y DNI:', x + 10, y + 28, 8.5, 0, GR);
        hl(x + 10, x + fw - 10, y + fh - 20, 0.6, GR);
        tx(b, x + 10, y + fh - 8, 8, 0, GR);
      });
      y += fh;
    }
  }
  np();
  const y0 = y;
  let yy = y;
  if (img) {
    c.push(`q ${X(img.w)} 0 0 ${X(img.h)} ${X(M)} ${X(H - yy - img.h)} cm /Im1 Do Q`);
    yy += img.h + 8;
  }
  tx(e.nombre, M, yy + 12, 14, 1, NV);
  yy += 18;
  const det = empLin(e).flatMap(l => wrap(l, 290, 9, 0));
  det.forEach(l => {
    tx(l, M, yy + 9, 9, 0, GR);
    yy += 12;
  });
  tx(t.tit, W - M, y0 + 24, t.tit.length > 12 ? 16 : 24, 1, NV, 'r');
  let yr = y0 + 46;
  if (t.pro) {
    const vw = Math.max(...meta.map(([, v]) => mw(fDoc(v) || '—', 9.5, 1)));
    yr = y0 + 42;
    meta.forEach(([k, v]) => {
      tx(fDoc(v) || '—', W - M, yr, 9.5, 1, INK, 'r');
      tx(k, W - M - vw - 12, yr, 9, 0, GR, 'r');
      yr += 13;
    });
  } else tx(t.num, W - M, y0 + 40, 10.5, 0, GR, 'r');
  y = Math.max(yy, yr) + 8;
  hl(M, W - M, y, 0.8, LN);
  hl(M, M + 60, y, 2.6, NV);
  y += 18;
  const bw = (CW - 12) / 2;
  if (t.pro) {
    const L1 = [
        ...wrap(t.c.nombre || '', bw - 20, 10.5, 1).map(q => [q, 1]),
        ...(t.c.nif ? [['NIF: ' + t.c.nif, 0]] : []),
        ...(t.c.tel ? [['Tel: ' + t.c.tel, 0]] : [])
      ],
      L2 = [
        ...wrap(t.c.dir || '—', bw - 20, 9.5, 0).map(q => [q, 0]),
        ...(t.c.desc ? wrap(t.c.desc, bw - 20, 9.5, 1).map(q => [q, 1]) : [])
      ],
      bh = 26 + Math.max(L1.length, L2.length) * 13;
    [
      ['CLIENTE', L1, M],
      ['LUGAR DE LA OBRA', L2, M + bw + 12]
    ].forEach(([lb, L, x]) => {
      box(x, y, bw, bh, ZB, ZB);
      rect(x, y, 3, bh, NV);
      tx(lb, x + 10, y + 14, 7.5, 1, GR);
      L.forEach(([q, b], i) => tx(q, x + 10, y + 28 + i * 13, b ? 10 : 9.5, b, INK));
    });
    y += bh + 16;
    if (t.obj) {
      tx('OBJETO DEL PRESUPUESTO', M, y, 7.5, 1, GR);
      y += 13;
      wrap(t.obj, CW, 9.5, 0).forEach(q => {
        tx(q, M, y, 9.5, 0, INK);
        y += 12.5;
      });
      y += 8;
    }
    proBody();
  } else {
    const nl = wrap(t.c.nombre || '', bw - 20, 10.5, 1),
      dl2 = wrap(t.c.dir || '', bw - 20, 9.5, 0),
      dsl = t.c.desc ? wrap('Obra: ' + t.c.desc, bw - 20, 9.5, 1) : [],
      h1 = 14 + nl.length * 13 + (t.c.nif ? 12 : 0) + dl2.length * 12 + dsl.length * 12 + 12,
      h2 = 12 + meta.length * 16 + 6,
      bh = Math.max(h1, h2);
    box(M, y, bw, bh, ZB, ZB);
    box(M + bw + 12, y, bw, bh, ZB, ZB);
    rect(M, y, 3, bh, NV);
    rect(M + bw + 12, y, 3, bh, NV);
    let by = y + 14;
    tx(t.cL ? t.cL.toUpperCase() : fa ? 'FACTURAR A' : 'CLIENTE', M + 10, by, 7.5, 1, GR);
    by += 14;
    nl.forEach(l => {
      tx(l, M + 10, by, 10.5, 1, INK);
      by += 13;
    });
    if (t.c.nif) {
      tx('NIF: ' + t.c.nif, M + 10, by, 9.5, 0, INK);
      by += 12;
    }
    dl2.forEach(l => {
      if (l) {
        tx(l, M + 10, by, 9.5, 0, INK);
        by += 12;
      }
    });
    dsl.forEach(l => {
      if (l) {
        tx(l, M + 10, by, 9.5, 1, INK);
        by += 12;
      }
    });
    by = y + 18;
    meta.forEach(([k, v]) => {
      tx(k, M + bw + 22, by, 9, 0, GR);
      tx(fDoc(v) || '—', M + 2 * bw + 2, by, 9.5, 1, INK, 'r');
      by += 16;
    });
    y += bh + 18;
    const gr = t.gr,
      rImp = W - M - 8,
      rIva = rImp - 82,
      rPre = gr ? rIva - 58 : rImp - 92,
      rCan = gr ? rPre - 72 : rPre - 82,
      x0 = M + 8,
      wc = t.ck ? rPre - 60 - x0 : t.hm ? rImp - 90 - x0 : rCan - (gr ? 60 : 70) - x0;
    const th = () => {
      rect(M, y, CW, 20, NV);
      tx('CONCEPTO', x0, y + 13.5, 8, 1, WH);
      if (t.ck) tx(t.ckL ? t.ckL[0].toUpperCase() : 'VALOR', rPre, y + 13.5, 8, 1, WH, 'r');
      else if (!t.hm) {
        tx('CANT.', rCan, y + 13.5, 8, 1, WH, 'r');
        tx('PRECIO', rPre, y + 13.5, 8, 1, WH, 'r');
      }
      tx(t.ck ? (t.ckL ? t.ckL[1].toUpperCase() : 'RESULTADO') : 'IMPORTE', rImp, y + 13.5, 8, 1, WH, 'r');
      if (gr) tx('IVA', rIva, y + 13.5, 8, 1, WH, 'r');
      y += 20;
    };
    const cont = () => {
      np();
      tx(t.tit + ' ' + t.num + ' · ' + (t.c.nombre || ''), M, y + 10, 9, 1, GR);
      y += 26;
    };
    th();
    grp(t).forEach((l, i) => {
      if (l.hd !== undefined) {
        if (y + 22 > H - M - 30) {
          cont();
          th();
        }
        rect(M, y, CW, 20, TB);
        rect(M, y, 3, 20, NV);
        tx(l.hd, x0, y + 14, 9.5, 1, NV);
        y += 22;
        return;
      }
      const gp = gr || t.hm,
        ind = gp && l.k ? 10 : 0,
        ln = wrap(l.con, wc - ind, 9.5, 0),
        rh = ln.length * 12.5 + 10;
      if (y + rh > H - M - 30) {
        cont();
        th();
      }
      if (!gp && i % 2) rect(M, y, CW, rh, ZB);
      ln.forEach((q, k) => tx(q, x0 + ind, y + 14 + k * 12.5, 9.5, 0, INK));
      if (gr) tx(t.iva + '%', rIva, y + 14, 9.5, 0, INK, 'r');
      if (t.ck) tx(l.val || '', rPre, y + 14, 9.5, 0, INK, 'r');
      else if (!t.hm) {
        tx(String(l.cant) + (l.u ? ' ' + l.u : ''), rCan, y + 14, 9.5, 0, INK, 'r');
        tx(f(l.pu), rPre, y + 14, 9.5, 0, INK, 'r');
      }
      tx(t.ck ? l.res || '' : t.hm ? f(l.imp) : f(sub(l)), rImp, y + 14, 9.5, 1, INK, 'r');
      hl(M, W - M, y + rh, 0.6, LN);
      y += rh;
    });
    if (!t.ck) {
      const rows = [
          ['Base imponible', f(t.b)],
          ['IVA (' + t.iva + '%)', f((t.b * t.iva) / 100)],
          ...(t.irpf ? [['Retención IRPF (' + t.irpf + '%)', '-' + f((t.b * t.irpf) / 100)]] : [])
        ],
        tw = 230,
        tx0 = W - M - tw;
      const need = rows.length * 18 + 34 + (t.cob > 0 ? 36 : 0) + 10;
      if (y + need > H - M - 30) cont();
      y += 14;
      rows.forEach(([k, v]) => {
        tx(k, tx0 + 8, y + 12, 9.5, 0, GR);
        tx(v, W - M - 8, y + 12, 9.5, 0, INK, 'r');
        y += 18;
      });
      rect(tx0, y + 2, tw, 28, NV);
      tx('TOTAL', tx0 + 8, y + 20, 12, 1, WH);
      tx(f(t.t), W - M - 8, y + 20, 12, 1, WH, 'r');
      y += 34;
      if (t.cob > 0) {
        tx('Cobrado', tx0 + 8, y + 12, 9.5, 0, GR);
        tx(f(t.cob), W - M - 8, y + 12, 9.5, 0, INK, 'r');
        y += 18;
        tx('Pendiente', tx0 + 8, y + 12, 9.5, 1, INK);
        tx(f(t.t - t.cob), W - M - 8, y + 12, 9.5, 1, INK, 'r');
        y += 18;
      }
    }
    const FL = (t.fotos || []).filter(x => FT[x.id]);
    if (FL.length) {
      const cw = (CW - 12) / 2,
        fh = id => Math.min(170, (cw * FT[id].ph) / FT[id].pw);
      if (y + 60 > H - M - 30) cont();
      y += 16;
      rect(M, y, CW, 18, TB);
      rect(M, y, 3, 18, NV);
      tx('FOTOS', x0, y + 12.5, 9.5, 1, NV);
      y += 26;
      for (let i = 0; i < FL.length; i += 2) {
        const fila = FL.slice(i, i + 2),
          caps = fila.map(x => wrap(x.txt || '', cw, 8.5, 0).slice(0, 2)),
          ih = Math.max(...fila.map(x => fh(x.id))),
          rh = ih + 6 + Math.max(...caps.map(q => q.length)) * 10.5 + 10;
        if (y + rh > H - M - 30) cont();
        fila.forEach((x, k) => {
          const F = FT[x.id],
            xa = M + k * (cw + 12);
          let w = cw,
            h = (cw * F.ph) / F.pw;
          if (h > 170) {
            h = 170;
            w = (170 * F.pw) / F.ph;
          }
          c.push(`q ${X(w)} 0 0 ${X(h)} ${X(xa)} ${X(H - y - h)} cm /${F.nm} Do Q`);
          c.push(`${sk(LN)} 0.6 w ${X(xa)} ${X(H - y - h)} ${X(w)} ${X(h)} re S`);
          caps[k].forEach((q, j) => tx(q, xa, y + ih + 14 + j * 10.5, 8.5, 0, GR));
        });
        y += rh;
      }
    }
    if (t.conf) {
      const cf = t.conf,
        bq = 92;
      if (y + bq + 40 > H - M - 30) cont();
      y += 16;
      rect(M, y, CW, 18, TB);
      rect(M, y, 3, 18, NV);
      tx('CONFORMIDAD DEL CLIENTE', x0, y + 12.5, 9.5, 1, NV);
      y += 18;
      box(M, y, CW, bq, WH, LN);
      const lx = M + 12,
        ax = M + CW * 0.46,
        aw = W - M - 12 - ax;
      tx('Nombre:', lx, y + 22, 9, 0, GR);
      if (cf.n) tx(wrap(cf.n, ax - lx - 60, 9.5, 1)[0], lx + 44, y + 22, 9.5, 1, INK);
      else hl(lx + 44, ax - 14, y + 23, 0.6, LN);
      tx('Fecha:', lx, y + 44, 9, 0, GR);
      if (cf.f) tx(cf.f, lx + 44, y + 44, 9.5, 1, INK);
      else hl(lx + 44, ax - 14, y + 45, 0.6, LN);
      wrap(
        cf.ok ? 'Trabajo recibido conforme.' : 'Trabajo realizado, pendiente de conformidad.',
        ax - lx - 14,
        8.5,
        0
      ).forEach((q, i) => tx(q, lx, y + 66 + i * 11, 8.5, 0, GR));
      tx('Firma', ax, y + 14, 7.5, 1, GR);
      hl(ax, ax + aw, y + bq - 14, 0.7, INK);
      if (cf.s && cf.s.length) {
        const aH = bq - 34;
        let x1 = 1e9,
          y1 = 1e9,
          x2 = -1e9,
          y2 = -1e9;
        cf.s.forEach(a =>
          a.forEach(q => {
            x1 = Math.min(x1, q[0]);
            x2 = Math.max(x2, q[0]);
            y1 = Math.min(y1, q[1]);
            y2 = Math.max(y2, q[1]);
          })
        );
        const bw2 = Math.max(x2 - x1, 1),
          bh2 = Math.max(y2 - y1, 1),
          sc = Math.min((aw - 10) / bw2, aH / bh2, 0.5),
          ox = ax + (aw - bw2 * sc) / 2 - x1 * sc,
          oy = y + 16 + aH - bh2 * sc - y1 * sc,
          pt = q => X(ox + q[0] * sc) + ' ' + X(H - (oy + q[1] * sc));
        c.push(sk(INK) + ' 1.3 w 1 J 1 j');
        cf.s.forEach(a => {
          const b = a.length > 1 ? a : [a[0], [a[0][0] + 0.1, a[0][1]]];
          c.push(
            pt(b[0]) +
              ' m ' +
              b
                .slice(1)
                .map(q => pt(q) + ' l')
                .join(' ') +
              ' S'
          );
        });
      }
      y += bq + 10;
    }
    if (t.pie) {
      const pl = wrap(t.pie, CW, 8.5, 0);
      if (y + pl.length * 11 + 34 > H - M - 20) cont();
      y += 22;
      hl(M, W - M, y, 0.7, LN);
      y += 14;
      pl.forEach(q => {
        tx(q, M, y, 8.5, 0, GR);
        y += 11;
      });
    }
  }
  if (frI) {
    np();
    tx(t.tit + ' ' + t.num + ' · ' + (t.c.nombre || ''), M, y + 10, 9, 1, GR);
    y += 26;
    rect(M, y, CW, 20, TB);
    rect(M, y, 3, 20, NV);
    tx('VISTA FRONTAL DEL CUADRO ELÉCTRICO', M + 8, y + 14, 9.5, 1, NV);
    y += 32;
    const mh = H - M - 50 - y,
      sc = Math.min(CW / frI.pw, mh / frI.ph),
      iw = frI.pw * sc,
      ih = frI.ph * sc;
    c.push(`q ${X(iw)} 0 0 ${X(ih)} ${X(M + (CW - iw) / 2)} ${X(H - y - ih)} cm /Im2 Do Q`);
    c.push(`${sk(LN)} 0.7 w ${X(M + (CW - iw) / 2)} ${X(H - y - ih)} ${X(iw)} ${X(ih)} re S`);
    y += ih;
  }
  P.forEach((pc, i) => {
    c = pc;
    hl(M, W - M, H - 38, 0.6, LN);
    tx([e.nombre, e.nif ? 'NIF ' + e.nif : '', e.tel].filter(Boolean).join(' · '), M, H - 26, 8, 0, GR);
    tx('Página ' + (i + 1) + ' de ' + P.length, W - M, H - 26, 8, 0, GR, 'r');
  });
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const off = [0],
    add = (n, body) => {
      off[n] = out.length;
      out += n + ' 0 obj\n' + body + '\nendobj\n';
    },
    nLogo = img ? 5 : 0,
    nFr = frI ? 5 + (img ? 1 : 0) : 0,
    nFo = 5 + (img ? 1 : 0) + (frI ? 1 : 0),
    base = nFo + FTL.length,
    xo =
      (img ? ` /Im1 ${nLogo} 0 R` : '') +
      (frI ? ` /Im2 ${nFr} 0 R` : '') +
      FTL.map((id, i) => ` /${FT[id].nm} ${nFo + i} 0 R`).join('');
  add(1, '<< /Type /Catalog /Pages 2 0 R >>');
  add(2, `<< /Type /Pages /Kids [${P.map((_, i) => base + i * 2 + ' 0 R').join(' ')}] /Count ${P.length} >>`);
  add(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  if (img)
    add(
      5,
      `<< /Type /XObject /Subtype /Image /Width ${img.pw} /Height ${img.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.b.length} >>\nstream\n${img.b}\nendstream`
    );
  if (frI)
    add(
      nFr,
      `<< /Type /XObject /Subtype /Image /Width ${frI.pw} /Height ${frI.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${frI.b.length} >>\nstream\n${frI.b}\nendstream`
    );
  FTL.forEach((id, i) =>
    add(
      nFo + i,
      `<< /Type /XObject /Subtype /Image /Width ${FT[id].pw} /Height ${FT[id].ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${FT[id].b.length} >>\nstream\n${FT[id].b}\nendstream`
    )
  );
  P.forEach((pc, i) => {
    const cs = pc.join('\n'),
      pn = base + i * 2;
    add(
      pn,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo ? ' /XObject <<' + xo + ' >>' : ''} >> /Contents ${pn + 1} 0 R >>`
    );
    add(pn + 1, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
  });
  const n = base + P.length * 2,
    xr = out.length;
  out +=
    `xref\n0 ${n}\n0000000000 65535 f \n` +
    off
      .slice(1)
      .map(o => String(o).padStart(10, '0') + ' 00000 n \n')
      .join('') +
    `trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
  const u = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255;
  return new Blob([u], { type: 'application/pdf' });
}
const nameDoc = t =>
  (t.tit === 'FACTURA RECTIFICATIVA'
    ? 'Factura_rectificativa_'
    : t.tit === 'FACTURA'
      ? 'Factura_'
      : t.tit === 'FACTURA DE ANTICIPO'
        ? 'Factura_anticipo_'
        : t.tit === 'BORRADOR DE FACTURA'
          ? 'Borrador_factura_'
          : t.tit === 'ORDEN DE TRABAJO'
            ? 'Orden_'
            : t.tit === 'RESUMEN DEL MES'
              ? 'Resumen_'
              : t.tit === 'PROTOCOLO DE VERIFICACIONES'
                ? 'Verificaciones_'
                : t.ck
                  ? t.ckL
                    ? 'Parte_'
                    : 'Informe_'
                  : 'Presupuesto_') +
  [t.num, t.c.nombre]
    .map(q =>
      String(q)
        .replace(/[^\wÁ-ú]+/g, '_')
        .replace(/^_+|_+$/g, '')
    )
    .join('_') +
  '.pdf';
async function sendDoc(t, x, via) {
  try {
    const blob = await pdfBlob(t),
      name = nameDoc(t);
    if (via === 'dl') {
      dl(name, blob);
      toast('PDF descargado');
      return;
    }
    const fi = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [fi] })) {
      try {
        await navigator.share({ files: [fi], title: x.sub || name, text: x.msg || '' });
        if (x.onSent) x.onSent(via);
        return;
      } catch (er) {
        if (er && er.name === 'AbortError') return;
      }
    }
    dl(name, blob);
    const ph = String(x.tel || '').replace(/\D/g, ''),
      num = ph ? (ph.length > 9 ? ph : '34' + ph) : '';
    setTimeout(() => {
      if (via === 'wa')
        window.open(
          'https://wa.me/' + num + '?text=' + encodeURIComponent((x.msg || '') + '\n(Te adjunto el PDF)'),
          '_blank'
        );
      else
        location.href =
          'mailto:' +
          (x.mail || '') +
          '?subject=' +
          encodeURIComponent(x.sub || name) +
          '&body=' +
          encodeURIComponent((x.msg || '') + '\n\n(Adjunta el PDF descargado: ' + name + ')');
    }, 700);
    toast('PDF descargado: adjúntalo en el mensaje');
    if (x.onSent) setTimeout(() => x.onSent(via), 800);
  } catch (er) {
    toast('No se pudo generar el PDF', 1);
  }
}
