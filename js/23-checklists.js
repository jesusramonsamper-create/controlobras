/* ---------- checklists ----------
   Tipos de paso: sec (título), info (texto de ayuda), check (Bien / Mal / No aplica), tarea (Hecho / No aplica),
   dato (se escribe), sel (elegir una opción), medida (valor con unidad y rango correcto mn–mx),
   cant (cantidad para el presupuesto, con precio pz), nota (texto libre).
   cf: el dato va a esa casilla del presupuesto (cliente, tel, mail, dir, nif, desc, iva, ant, val). */
let clv = 'curso',
  clOpen = null,
  clBack = null;
/* abrir una checklist desde una obra, presupuesto o máquina, y volver allí */
function clAbrir(rid) {
  clBack = tab !== 'chk' ? { tab, n: NM[tab] || 'Volver' } : null;
  clOpen = rid;
  tab = 'chk';
  render();
  window.scrollTo(0, 0);
}
function clVolver() {
  const b = clBack;
  clBack = null;
  clOpen = null;
  if (b) tab = b.tab;
  render();
  window.scrollTo(0, 0);
}
/* checklists de una obra (también las que se hicieron con su presupuesto) o de un presupuesto o máquina */
const clDe = (k, id) => {
  const o = k === 'obra' ? obra(id) : null,
    pid = k === 'pres' ? id : o && o.presId;
  return (S.clr || []).filter(
    r =>
      (r.link && r.link.k === k && r.link.id == id) ||
      (pid && (r.pres == pid || (r.link && r.link.k === 'pres' && r.link.id == pid)))
  );
};
const CLC = new Set(),
  clTogL = (k, o) => {
    o ? CLC.delete(k) : CLC.add(k);
    togDet(k, o);
  };
function clLista(k, id) {
  const L = clDe(k, id).sort((a, b) => b.f.localeCompare(a.f)),
    key = 'c' + k[0] + id;
  const pb = typeof clParBt === 'function' ? clParBt(k, id) : '';
  return `<details class="chk"${CLC.has(key) ? '' : L.length || pb || ABR.has(key) ? ' open' : ''} ontoggle="clTogL('${key}',this.open)"><summary>☑️ Checklists · ${L.length}</summary>${
    L.map(r => {
      const [d, t] = clProg(r),
        ml = clMal(r).length;
      return `<div class="ln" style="align-items:center"><span><b>${esc(r.nombre)}</b><br><span class="m">${esc(fD(r.f))} · ${d}/${t}${r.estado === 'hecha' ? ' · terminada' : ''}</span>${ml ? ` <span class="tag" style="color:#fb7185">⚠️ ${ml} mal</span>` : ''}</span><span style="flex-shrink:0"><button class="btn p" onclick="clAbrir(${r.id})">Abrir</button>${clConInf(r) ? `<button class="btn" aria-label="PDF de ${esc(r.nombre)}" onclick="clPdf(${r.id})">📄</button>` : r.pres && S.pres.some(x => x.id == r.pres) ? `<button class="btn" aria-label="Presupuesto de ${esc(r.nombre)}" onclick="pdfPres(${r.pres})">📄</button>` : ''}<button class="btn ko" aria-label="Borrar ${esc(r.nombre)}" onclick="clDel(${r.id})">🗑️</button></span></div>`;
    }).join('') || '<p class="m">Ninguna todavía.</p>'
  }${pb}<button class="btn" style="width:100%;margin-top:8px" onclick="usarClSel('${k}',${id})">+ Nueva checklist</button></details>`;
}
/* firmas de los modelos de antes (v48): si siguen sin tocar se cambian por los nuevos */
const CL_OLD = {
  'proceso de presupuesto': 'pfux4',
  'herramientas basicas a llevar a obra': 'k5bu23',
  'revision electrica de vivienda': '1hi4oks',
  'revision de comunidad (zonas comunes)': 'zkl4lo',
  'puesta en marcha de cuadro': 'bam7ln',
  'recepcion de maquina para reparar': '1v631lg',
  'diagnostico de motor o maquina': 'jmgytd',
  'entrega y cierre de obra': '1rmqgn5',
  'presupuesto de vivienda': '1noo8ly',
  'presupuesto de cuadro industrial': 'm2qiz0',
  'reparacion de vivienda': '35vgw4',
  'reparacion de maquinaria': '12580w5',
  'boletin (cie)': 'tw8pvd',
  'punto de recarga ve': 'frq49u',
  'seguridad antes de trabajar': 'sfw3k8',
  'entrega y cobro': 'hlkt5t',
  'comunidades (visita y presupuesto)': 'kf7ed6',
  furgoneta: '1cykej9',
  'mantenimiento industrial': '1c9jq7f',
  'presupuesto de local comercial': 'zcqog',
  'climatizacion y aerotermia': '1jtwcek',
  'primera visita': '14yunke'
};
const clSig = m => {
  let h = 5381;
  const s = (m.pasos || [])
    .filter(p => p.t !== 'sec' && p.t !== 'nota')
    .map(p => p.txt)
    .join('|');
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
/* referencias que se repiten */
const R_TIE = { u: 'Ω', ref: '≤ 37 Ω (edificio sin pararrayos; ≤ 15 Ω con pararrayos)', mx: 37 },
  R_AIS = { u: 'MΩ', ref: '≥ 0,5 MΩ medido a 500 V', mn: 0.5 },
  R_DI = { u: 'mA', ref: 'Debe disparar entre 15 y 30 mA', mn: 15, mx: 30 },
  R_DT = { u: 'ms', ref: '≤ 300 ms a 30 mA', mx: 300 },
  R_V = { u: 'V', ref: '230 V ± 7 % (214 a 246 V)', mn: 214, mx: 246 },
  R_CP = { u: 'Ω', ref: 'Tiene que haber continuidad en todos los enchufes (valor bajo)' },
  R_MOT = { u: 'MΩ', ref: 'Orientativo: ≥ 1 MΩ medido a 500 V', mn: 1 };
const CLI = (sec, extra) => [
  [sec, 'Nombre del cliente', 'd', { cf: 'cliente' }],
  [sec, 'Teléfono', 'd', { cf: 'tel' }],
  [sec, 'Correo', 'd', { cf: 'mail' }],
  [sec, 'Dirección de la obra', 'd', { cf: 'dir' }],
  [sec, 'NIF / DNI', 'd', { cf: 'nif' }],
  ...(extra || [])
];
const COND = sec => [
  [
    sec,
    'Anticipo al aceptar',
    'm',
    { u: '%', cf: 'ant', ref: 'Si lo dejas vacío se usa el de tus condiciones' }
  ],
  [sec, 'Validez del presupuesto', 'm', { u: 'días', cf: 'val' }]
];
const IVA = sec => [
  sec,
  'IVA',
  's',
  {
    ops: ['10 % (reforma de vivienda)', '21 %'],
    cf: 'iva',
    ref: '10 % si es vivienda de un particular con más de 2 años y el material que pones no pasa del 40 % del total'
  }
];
const HOR = sec => [
  [sec, 'Horas de oficial', 'q', { u: 'h' }],
  [sec, 'Horas de ayudante', 'q', { u: 'h' }],
  [sec, 'Desplazamientos', 'q', { u: 'viaje' }]
];
/* modelos: n nombre, c categoría (el trabajo), t papel, par pareja, pdf con informe para el cliente, solo = solo para ti
   (no pide cliente), dsc descripción del presupuesto, was nombre de antes (para actualizar), lb textos de Bien/Mal,
   f filas [apartado, texto, tipo, extra].
   Papeles: 'pres' 1️⃣ presupuesto (saca el presupuesto, nada al cliente) · 'mont' 2️⃣ montaje y verificación (saca el
   informe; al empezarlo desde la obra trae «Lo presupuestado») · 'rev' revisión (saca defectos, informe y presupuesto
   de las reparaciones; su montaje es «Reparación de defectos y verificación») · 'yo' solo para ti.
   Tipos de fila: c comprobación (Bien / Mal: lo que está mal es un defecto) · t tarea (solo para ti salvo yo: 0) ·
   d / s / m datos y medidas · n texto libre (con yo: 0 lo lee el cliente) · q cantidad para el presupuesto · i ayuda. */
const YO = { yo: 1 },
  CLIENTE = { yo: 0 };
const INFO_Q =
  'Pon cuántas unidades lleva cada cosa. La primera vez toca «poner precio»: se queda guardado para la próxima.';
const DATOS = (s, cli) => [
  [s, cli || 'Cliente', 'd', { cf: 'cliente' }],
  [s, 'Dirección', 'd', { cf: 'dir' }]
];
/* pruebas finales de una instalación (ITC-BT-19 y 25) */
const PRU = s => [
  [s, 'Aislamiento (el circuito más bajo)', 'm', R_AIS],
  [s, 'Continuidad del conductor de protección (el peor punto)', 'm', R_CP],
  [s, 'Resistencia de tierra', 'm', R_TIE],
  [s, 'Diferencial: corriente de disparo', 'm', R_DI],
  [s, 'Diferencial: tiempo de disparo', 'm', R_DT],
  [s, 'Tensión fase-neutro', 'm', R_V],
  [s, 'Cada diferencial salta con su botón de prueba', 'c'],
  [s, 'Todos los circuitos funcionan', 'c'],
  [s, 'Valores apuntados en la hoja de verificaciones', 't']
];
/* entrega al cliente */
const ENT = (s, quien) => [
  [s, quien || 'Explicado el cuadro: qué es cada circuito y cómo rearmar', 't', CLIENTE],
  [s, 'Diferenciales probados delante del cliente', 't', CLIENTE],
  [s, 'Entregados esquema, garantías y manuales', 't', CLIENTE],
  [s, 'Zona limpia y escombro retirado', 't', CLIENTE],
  [s, 'Fotos del trabajo terminado (y de antes de cerrar rozas y tapas)', 't'],
  [s, 'Herramienta recogida y material sobrante devuelto al almacén', 't']
];
const CIE = s => [
  [s, 'Memoria técnica y boletín (CIE) registrados en Industria', 't'],
  [s, 'Copia del boletín (CIE) para el titular', 't', CLIENTE]
];
const HECHO = s => [[s, 'Trabajo realizado', 'n', CLIENTE]];
const CL2 = [
  /* ---------------- vivienda ---------------- */
  {
    n: 'Presupuesto de vivienda',
    c: 'Vivienda',
    t: 'pres',
    par: 'viv',
    dsc: 'Instalación eléctrica de vivienda',
    f: [
      ...CLI('Datos del cliente', [
        [
          'Datos del cliente',
          'Tipo de trabajo',
          's',
          { ops: ['Obra nueva', 'Reforma total', 'Reforma parcial', 'Ampliación'], cf: 'desc' }
        ],
        IVA('Datos del cliente')
      ]),
      ['Vivienda', 'Superficie útil', 'm', { u: 'm²' }],
      ['Vivienda', 'Dormitorios', 'm'],
      ['Vivienda', 'Baños', 'm'],
      ['Vivienda', 'Plano o croquis de la vivienda (pedirlo o hacerlo en la visita)', 't'],
      ['Vivienda', 'Fotos del cuadro, del contador y de las estancias', 't'],
      [
        'Potencia',
        'Grado de electrificación',
        's',
        {
          ops: ['Básica (5.750 W)', 'Elevada (9.200 W)'],
          ref: 'Elevada si pasa de 160 m² o lleva calefacción eléctrica, aire acondicionado, secadora, domótica, más de 30 puntos de luz o más de 20 enchufes'
        }
      ],
      ['Potencia', 'Potencia contratada ahora', 'm', { u: 'kW' }],
      ['Potencia', 'Potencia que va a necesitar', 'm', { u: 'kW' }],
      ['Potencia', 'Aparatos grandes (aire, aerotermia, inducción, horno, secadora, termo, coche)', 'd'],
      ['Estado actual (si es reforma)', 'Contador y caja general accesibles y en buen estado', 'c'],
      [
        'Estado actual (si es reforma)',
        'Derivación individual de 6 mm² o más, con conductor de protección',
        'c'
      ],
      ['Estado actual (si es reforma)', 'Tiene toma de tierra', 'c'],
      ['Estado actual (si es reforma)', 'Resistencia de tierra', 'm', R_TIE],
      ['Estado actual (si es reforma)', 'Qué se aprovecha y qué hay que cambiar', 'd'],
      [
        'Lo que pide el reglamento (ITC-BT-25 y 27)',
        'Prever los circuitos mínimos: C1 luz, C2 enchufes, C3 cocina y horno, C4 lavadora, lavavajillas y termo, C5 baño y cocina',
        't'
      ],
      [
        'Lo que pide el reglamento (ITC-BT-25 y 27)',
        'Si es elevada: prever los que hagan falta de C6 a C12, y C13 si hay coche eléctrico',
        't'
      ],
      [
        'Lo que pide el reglamento (ITC-BT-25 y 27)',
        'Si es elevada: un diferencial de 30 mA por cada 5 circuitos como mínimo',
        't'
      ],
      [
        'Lo que pide el reglamento (ITC-BT-25 y 27)',
        'Baño: respetar los volúmenes 0, 1, 2 y 3 y prever la conexión equipotencial',
        't'
      ],
      [
        'Cuadro y derivación',
        'Pon cuántas unidades lleva cada cosa. La primera vez toca «poner precio» y elige un pack, un material del almacén o un precio fijo: se queda guardado para la próxima.',
        'i'
      ],
      [
        'Cuadro y derivación',
        'Cuadro de vivienda montado (IGA, diferenciales y magnetotérmicos)',
        'q',
        { u: 'ud' }
      ],
      ['Cuadro y derivación', 'Protector contra sobretensiones', 'q', { u: 'ud' }],
      ['Cuadro y derivación', 'Derivación individual', 'q', { u: 'm' }],
      ['Cuadro y derivación', 'Toma de tierra (pica y conductor)', 'q', { u: 'ud' }],
      [
        'Puntos de luz y enchufes',
        'Cuenta estancia por estancia. Los mínimos por estancia están en Calculadoras → Vivienda.',
        'i'
      ],
      ...[
        'Punto de luz sencillo',
        'Punto de luz conmutado',
        'Punto de luz de cruzamiento',
        'Enchufe 16 A',
        'Enchufe 25 A (cocina u horno)',
        'Punto de luz exterior estanco',
        'Luminarias (si las pones tú)'
      ].map(t => ['Puntos de luz y enchufes', t, 'q', { u: 'ud' }]),
      ...[
        'Línea de aire acondicionado (C9)',
        'Línea de calefacción o aerotermia (C8)',
        'Línea de secadora (C10)',
        'Línea de recarga de coche (C13)'
      ].map(t => ['Circuitos especiales', t, 'q', { u: 'ud' }]),
      ...['Toma de TV', 'Toma de datos (RJ45)', 'Portero o videoportero'].map(t => [
        'Telecomunicaciones',
        t,
        'q',
        { u: 'ud' }
      ]),
      [
        'Obra civil',
        'Rozas y tapado',
        's',
        { ops: ['Las hago yo', 'Las hace el albañil', 'Las hace el cliente'] }
      ],
      ['Obra civil', 'Rozas y tapado', 'q', { u: 'm' }],
      ['Obra civil', 'Retirada de la instalación vieja y del escombro', 'q', { u: 'ud' }],
      ...HOR('Mano de obra'),
      ['Legalización', 'Memoria técnica y boletín (CIE)', 'q', { u: 'ud' }],
      ['Legalización', 'Tasas de registro', 'q', { u: 'ud' }],
      ['Legalización', 'Alta o aumento de potencia con la compañía', 't'],
      ...COND('Condiciones'),
      ['Condiciones', 'Plazo de ejecución', 'd'],
      ['Condiciones', 'Opcionales que van aparte (domótica, LED, mecanismos de gama alta)', 'd']
    ]
  },
  {
    n: 'Montaje y verificación de vivienda',
    c: 'Vivienda',
    t: 'mont',
    par: 'viv',
    pdf: true,
    f: [
      ...DATOS('Datos', 'Titular'),
      ...HECHO('Trabajo hecho'),
      ['Cuadro', 'Cuadro montado con IGA, diferenciales y magnetotérmicos según el esquema', 'c'],
      ['Cuadro', 'Circuitos rotulados en el cuadro', 'c'],
      ['Cuadro', 'Protector contra sobretensiones (si va)', 'c'],
      ['Cuadro', 'Bornes apretados y tapa con protección contra contactos', 'c'],
      [
        'Derivación y tierra',
        'Derivación individual de la sección prevista, con conductor de protección',
        'c'
      ],
      ['Derivación y tierra', 'Toma de tierra unida al cuadro y a todos los circuitos', 'c'],
      ['Circuitos', 'Circuitos mínimos C1 a C5 (y los de electrificación elevada que tocan)', 'c'],
      ['Circuitos', 'Secciones y magnetotérmicos según cada circuito', 'c'],
      ['Circuitos', 'Colores: marrón, negro o gris fase; azul neutro; verde-amarillo tierra', 'c'],
      ['Circuitos', 'Empalmes dentro de cajas, con bornas', 'c'],
      ['Circuitos', 'Baño: volúmenes respetados y conexión equipotencial', 'c'],
      ['Circuitos', 'Mecanismos bien fijados, nivelados y funcionando', 'c'],
      ['Circuitos', 'Telecomunicaciones (TV, datos, portero) funcionan', 'c'],
      ...PRU('Pruebas y mediciones'),
      ...ENT('Entrega'),
      ...CIE('Legalización')
    ]
  },
  /* ---------------- punto de recarga ---------------- */
  {
    n: 'Presupuesto de punto de recarga',
    was: 'Punto de recarga VE',
    c: 'Recarga de coche',
    t: 'pres',
    par: 've',
    dsc: 'Punto de recarga de coche eléctrico',
    f: [
      ...CLI('Datos del cliente', [
        [
          'Datos del cliente',
          'Dónde va',
          's',
          { ops: ['Vivienda unifamiliar', 'Garaje comunitario'], cf: 'desc' }
        ],
        IVA('Datos del cliente')
      ]),
      ['Coche y cargador', 'Modelo de coche', 'd'],
      ['Coche y cargador', 'Carga que admite el coche', 's', { ops: ['Monofásica', 'Trifásica'] }],
      ['Coche y cargador', 'Potencia del cargador', 's', { ops: ['3,7 kW', '7,4 kW', '11 kW', '22 kW'] }],
      ['Coche y cargador', 'El cargador', 's', { ops: ['Lo presupuesto yo', 'Lo compra el cliente'] }],
      ['Coche y cargador', 'Cargador con conector tipo 2 (con manguera o base)', 't'],
      ['Suministro', 'Potencia contratada', 'm', { u: 'kW' }],
      ['Suministro', '¿Hay que subir la potencia?', 's', { ops: ['No', 'Sí'] }],
      ['Suministro', 'Hay hueco en el cuadro o en la centralización', 'c'],
      ['Recorrido', 'Distancia del cuadro o contador a la plaza', 'm', { u: 'm' }],
      ['Recorrido', 'Por dónde va la línea y pasos de muro o forjado', 'd'],
      [
        'Esquema y protecciones (ITC-BT-52)',
        'Esquema',
        's',
        {
          ops: [
            'Vivienda: circuito C13 desde su cuadro',
            'Garaje: línea desde su contador',
            'Garaje: contador nuevo propio'
          ]
        }
      ],
      [
        'Esquema y protecciones (ITC-BT-52)',
        'Diferencial 30 mA: tipo A si el cargador detecta continua de 6 mA; si no, tipo B',
        't'
      ],
      ['Esquema y protecciones (ITC-BT-52)', 'Prever protección contra sobretensiones', 't'],
      ['Esquema y protecciones (ITC-BT-52)', 'Gestor de carga para que no salte el IGA (si hace falta)', 't'],
      [
        'Comunidad (garaje)',
        'Comunicación previa a la comunidad (basta con avisar, no tienen que aprobarlo)',
        't'
      ],
      ['Comunidad (garaje)', 'Se puede pasar por zonas comunes hasta la centralización', 'c'],
      ['Comunidad (garaje)', '¿Hay preinstalación en el garaje?', 's', { ops: ['Sí', 'No'] }],
      ['Material y trabajo', INFO_Q, 'i'],
      ['Material y trabajo', 'Cargador', 'q', { u: 'ud' }],
      [
        'Material y trabajo',
        'Línea hasta la plaza',
        'q',
        { u: 'm', ref: 'La sección la sacas en Calculadoras → Recarga VE' }
      ],
      ['Material y trabajo', 'Tubo o bandeja', 'q', { u: 'm' }],
      ['Material y trabajo', 'Protecciones (magnetotérmico y diferencial)', 'q', { u: 'ud' }],
      ['Material y trabajo', 'Protector contra sobretensiones', 'q', { u: 'ud' }],
      ['Material y trabajo', 'Gestor de carga', 'q', { u: 'ud' }],
      ['Material y trabajo', 'Pasos de muro o forjado', 'q', { u: 'ud' }],
      ...HOR('Mano de obra'),
      [
        'Legalización',
        'Memoria técnica y boletín (CIE)',
        'q',
        { u: 'ud', ref: 'Hace falta proyecto si pasa de 50 kW, o si está en exterior y pasa de 10 kW' }
      ],
      ['Legalización', 'Mirar ayudas y deducciones vigentes', 't'],
      ...COND('Condiciones')
    ]
  },
  {
    n: 'Montaje y verificación de punto de recarga',
    c: 'Recarga de coche',
    t: 'mont',
    par: 've',
    pdf: true,
    f: [
      ...DATOS('Datos'),
      ['Datos', 'Modelo de coche', 'd'],
      ['Datos', 'Potencia del cargador', 's', { ops: ['3,7 kW', '7,4 kW', '11 kW', '22 kW'] }],
      ...HECHO('Trabajo hecho'),
      ['Montaje', 'Línea tendida y bien sujeta, con la sección calculada', 'c'],
      ['Montaje', 'Tubo o bandeja adecuados (en exterior, resistente al sol)', 'c'],
      ['Montaje', 'Diferencial 30 mA del tipo correcto (A con detección de continua de 6 mA; si no, B)', 'c'],
      ['Montaje', 'Magnetotérmico según la potencia del cargador', 'c'],
      ['Montaje', 'Protección contra sobretensiones', 'c'],
      ['Montaje', 'Cargador bien fijado y conexionado', 'c'],
      ['Montaje', 'Gestor de carga instalado y probado (si va)', 'c'],
      ['Montaje', 'En garaje: conexión en la centralización y paso por zonas comunes correctos', 'c'],
      ['Pruebas y mediciones', 'Aislamiento de la línea', 'm', R_AIS],
      ['Pruebas y mediciones', 'Continuidad del conductor de protección hasta el cargador', 'm', R_CP],
      ['Pruebas y mediciones', 'Resistencia de tierra', 'm', R_TIE],
      ['Pruebas y mediciones', 'Diferencial: corriente de disparo', 'm', R_DI],
      ['Pruebas y mediciones', 'Diferencial: tiempo de disparo', 'm', R_DT],
      ['Pruebas y mediciones', 'Tensión en el cargador', 'm', R_V],
      ['Pruebas y mediciones', 'Potencia de carga con el coche', 'm', { u: 'kW' }],
      ['Pruebas y mediciones', 'Carga real con el coche correcta', 'c'],
      ['Entrega', 'App del cargador configurada', 't', CLIENTE],
      ['Entrega', 'Carga programada en las horas más baratas', 't', CLIENTE],
      ['Entrega', 'Explicado al cliente cómo cargar y qué hacer si salta', 't', CLIENTE],
      ['Entrega', 'Entregados garantía, manual y documentación para ayudas y deducciones', 't', CLIENTE],
      ['Entrega', 'Fotos del montaje', 't'],
      ...CIE('Legalización')
    ]
  },
  /* ---------------- local comercial ---------------- */
  {
    n: 'Presupuesto de local comercial',
    c: 'Locales',
    t: 'pres',
    par: 'loc',
    dsc: 'Instalación eléctrica de local',
    f: [
      ...CLI('Datos del cliente'),
      ['Local', 'Actividad del local', 'd', { cf: 'desc' }],
      ['Local', 'Superficie', 'm', { u: 'm²' }],
      ['Local', 'Aforo', 'm', { u: 'personas' }],
      [
        'Local',
        '¿Es de pública concurrencia? (ITC-BT-28)',
        's',
        {
          ops: ['No', 'Sí'],
          ref: 'Depende de la actividad y del aforo. Si es que sí: alumbrado de emergencia, más circuitos y revisión periódica'
        }
      ],
      ['Local', 'Documentación', 's', { ops: ['Memoria técnica (MTD)', 'Proyecto'] }],
      ['Local', 'Preguntar en el ayuntamiento qué piden para la licencia de actividad', 't'],
      ['Potencia', 'Potencia contratada', 'm', { u: 'kW' }],
      ['Potencia', 'Potencia prevista', 'm', { u: 'kW' }],
      ['Potencia', 'Maquinaria, climatización, cámaras frigoríficas, rótulos', 'd'],
      ['Estado actual', 'Cuadro existente en buen estado', 'c'],
      ['Estado actual', 'Tiene toma de tierra', 'c'],
      ['Estado actual', 'Resistencia de tierra', 'm', R_TIE],
      ['Estado actual', 'Qué se aprovecha y qué hay que cambiar', 'd'],
      ['Cuadro', INFO_Q, 'i'],
      ['Cuadro', 'Cuadro general montado', 'q', { u: 'ud' }],
      ['Cuadro', 'Subcuadros', 'q', { u: 'ud' }],
      ['Cuadro', 'Protector contra sobretensiones', 'q', { u: 'ud' }],
      ['Cuadro', 'Derivación individual', 'q', { u: 'm' }],
      ...[
        'Puntos de luz',
        'Luminarias',
        'Alumbrado de escaparate',
        'Rótulo con reloj horario',
        'Luces de emergencia y señalización de salidas'
      ].map(t => ['Alumbrado', t, 'q', { u: 'ud' }]),
      ...['Enchufes 16 A', 'Tomas trifásicas', 'Líneas para máquinas o climatización'].map(t => [
        'Enchufes y fuerza',
        t,
        'q',
        { u: 'ud' }
      ]),
      ...['Tomas de datos (RJ45)', 'Cámaras', 'Preinstalación de alarma'].map(t => [
        'Datos y seguridad',
        t,
        'q',
        { u: 'ud' }
      ]),
      ['Aseos', 'Extractores', 'q', { u: 'ud' }],
      ['Aseos', 'Si hay ducha: respetar los volúmenes del baño', 't'],
      ...HOR('Mano de obra'),
      ['Legalización', 'Memoria técnica o proyecto y boletín (CIE)', 'q', { u: 'ud' }],
      ['Legalización', 'Tasas de registro', 'q', { u: 'ud' }],
      ...COND('Condiciones'),
      [
        'Condiciones',
        'Horario de trabajo',
        's',
        { ops: ['Con el local cerrado', 'Con el local abierto', 'Fuera del horario de apertura'] }
      ],
      ['Condiciones', 'Fecha de apertura', 'd']
    ]
  },
  {
    n: 'Montaje y verificación de local comercial',
    c: 'Locales',
    t: 'mont',
    par: 'loc',
    pdf: true,
    f: [
      ...DATOS('Datos', 'Titular'),
      ['Datos', 'Actividad del local', 'd'],
      ...HECHO('Trabajo hecho'),
      ['Cuadros', 'Cuadro general y subcuadros montados según el esquema', 'c'],
      ['Cuadros', 'Circuitos rotulados', 'c'],
      ['Cuadros', 'Protector contra sobretensiones (si va)', 'c'],
      ['Cuadros', 'Bornes apretados y tapas puestas', 'c'],
      ['Alumbrado', 'Alumbrado funciona por zonas', 'c'],
      ['Alumbrado', 'Emergencias: encienden al cortar y duran al menos 1 hora', 'c'],
      ['Alumbrado', 'Señalización de salidas', 'c'],
      ['Alumbrado', 'Rótulo y escaparate con reloj horario', 'c'],
      ['Fuerza', 'Enchufes y tomas trifásicas funcionan', 'c'],
      ['Fuerza', 'Líneas de máquinas y climatización según su potencia', 'c'],
      [
        'Fuerza',
        'Si es de pública concurrencia: circuitos repartidos y alumbrado de emergencia (ITC-BT-28)',
        'c'
      ],
      ...PRU('Pruebas y mediciones'),
      ...ENT('Entrega'),
      ['Legalización', 'Memoria técnica o proyecto y boletín (CIE) registrados', 't'],
      ['Legalización', 'Documentación para la licencia de actividad entregada', 't', CLIENTE]
    ]
  },
  /* ---------------- climatización ---------------- */
  {
    n: 'Presupuesto de climatización y aerotermia',
    was: 'Climatización y aerotermia',
    c: 'Climatización',
    t: 'pres',
    par: 'cli',
    dsc: 'Parte eléctrica de climatización',
    f: [
      ...CLI('Datos del cliente', [IVA('Datos del cliente')]),
      ['Equipo', 'Marca y modelo', 'd', { cf: 'desc' }],
      ['Equipo', 'Alimentación', 's', { ops: ['Monofásica', 'Trifásica'] }],
      ['Equipo', 'Potencia eléctrica del equipo', 'm', { u: 'kW' }],
      ['Equipo', 'Unidades interiores', 'm'],
      ['Equipo', 'Unidades exteriores', 'm'],
      ['Equipo', 'Dónde va cada unidad', 'd'],
      ['Potencia', 'Potencia contratada', 'm', { u: 'kW' }],
      ['Potencia', '¿Basta la potencia contratada?', 's', { ops: ['Sí', 'Hay que subirla'] }],
      [
        'Circuito',
        'Prever circuito propio (C9 aire, C8 calefacción) con sección y magnetotérmico según la placa',
        't'
      ],
      ['Circuito', 'Diferencial de 30 mA del tipo que pida el fabricante', 't'],
      ['Circuito', 'Interruptor de corte junto a la unidad exterior', 't'],
      ['Aerotermia', 'Resistencias de apoyo (calefacción y agua caliente)', 'm', { u: 'kW' }],
      ['Aerotermia', 'Prever alimentación del depósito de agua caliente, bombas y termostatos', 't'],
      ['Coordinación', 'La parte frigorífica la hace un instalador habilitado (RITE y gases fluorados)', 't'],
      ['Coordinación', 'Presentar la parte eléctrica separada de la de climatización', 't'],
      ['Material y trabajo', INFO_Q, 'i'],
      ['Material y trabajo', 'Línea al equipo', 'q', { u: 'm' }],
      ['Material y trabajo', 'Magnetotérmico y diferencial', 'q', { u: 'ud' }],
      ['Material y trabajo', 'Interruptor de corte exterior', 'q', { u: 'ud' }],
      ['Material y trabajo', 'Cable de comunicación y termostatos', 'q', { u: 'm' }],
      ...HOR('Mano de obra'),
      ['Legalización', 'Boletín (CIE) si hay circuito nuevo o más potencia', 'q', { u: 'ud' }],
      ...COND('Condiciones')
    ]
  },
  {
    n: 'Montaje y verificación de climatización',
    c: 'Climatización',
    t: 'mont',
    par: 'cli',
    pdf: true,
    f: [
      ...DATOS('Datos'),
      ['Datos', 'Marca y modelo', 'd'],
      ...HECHO('Trabajo hecho'),
      ['Montaje', 'Circuito propio con sección y magnetotérmico según la placa', 'c'],
      ['Montaje', 'Diferencial de 30 mA del tipo que pide el fabricante', 'c'],
      ['Montaje', 'Interruptor de corte junto a la unidad exterior', 'c'],
      ['Montaje', 'Línea exterior con tubo resistente al sol y bien sujeta', 'c'],
      ['Montaje', 'Cable de comunicación y termostatos conectados', 'c'],
      ['Montaje', 'Aerotermia: depósito, bombas y resistencias de apoyo alimentados (si hay)', 'c'],
      ['Pruebas y mediciones', 'Aislamiento de la línea', 'm', R_AIS],
      ['Pruebas y mediciones', 'Continuidad del conductor de protección hasta la unidad', 'm', R_CP],
      ['Pruebas y mediciones', 'Diferencial: tiempo de disparo', 'm', R_DT],
      ['Pruebas y mediciones', 'Tensión en la unidad', 'm', R_V],
      ['Pruebas y mediciones', 'Consumo en marcha', 'm', { u: 'A' }],
      ['Pruebas y mediciones', 'El equipo arranca y funciona en todos los modos', 'c'],
      ['Coordinación', 'Coordinado con el frigorista para la puesta en marcha', 't'],
      ['Entrega', 'Explicado el uso del equipo y del interruptor de corte', 't', CLIENTE],
      ['Entrega', 'Entregados garantía y manuales', 't', CLIENTE],
      ['Entrega', 'Zona limpia', 't', CLIENTE],
      ['Entrega', 'Fotos del montaje', 't'],
      ...CIE('Legalización (si hay circuito nuevo o más potencia)')
    ]
  },
  /* ---------------- cuadro industrial ---------------- */
  {
    n: 'Presupuesto de cuadro industrial',
    c: 'Cuadros industriales',
    t: 'pres',
    par: 'cua',
    dsc: 'Cuadro eléctrico',
    f: [
      ['Datos del cliente', 'Empresa', 'd', { cf: 'cliente' }],
      ['Datos del cliente', 'Persona de contacto', 'd'],
      ['Datos del cliente', 'Teléfono', 'd', { cf: 'tel' }],
      ['Datos del cliente', 'Correo', 'd', { cf: 'mail' }],
      ['Datos del cliente', 'Dirección de la nave', 'd', { cf: 'dir' }],
      ['Datos del cliente', 'CIF', 'd', { cf: 'nif' }],
      ['Datos del cliente', 'Para cuándo lo necesita', 'd'],
      [
        'Máquina',
        'Tipo de trabajo',
        's',
        {
          ops: ['Cuadro nuevo', 'Modificar un cuadro existente'],
          cf: 'desc',
          ref: 'Si se modifica una máquina, puede afectar a su marcado CE'
        }
      ],
      ['Máquina', 'Qué hace la máquina, paso a paso', 'd'],
      [
        'Alimentación',
        'Tensión de red',
        's',
        { ops: ['400 V trifásica con neutro', '400 V trifásica sin neutro', '230 V monofásica'] }
      ],
      ['Alimentación', 'Potencia disponible', 'm', { u: 'kW' }],
      ['Alimentación', 'Distancia al cuadro general', 'm', { u: 'm' }],
      ['Motores', 'Número de motores', 'm'],
      ['Motores', 'Datos de placa de cada motor (kW, intensidad, tensión)', 'd'],
      [
        'Motores',
        'Arranque',
        's',
        {
          ops: ['Directo', 'Estrella-triángulo', 'Arrancador suave', 'Variador de frecuencia', 'Varios tipos']
        }
      ],
      ['Motores', 'Sentido de giro', 's', { ops: ['Uno', 'Dos (inversor)'] }],
      ['Mando', 'Tensión de mando', 's', { ops: ['24 V continua', '24 V alterna', '230 V alterna'] }],
      ['Mando', 'Pulsadores, pilotos y selectores que van en la puerta', 'd'],
      ['Seguridad', 'Prever paradas de emergencia (setas) donde hagan falta', 't'],
      ['Seguridad', 'Prever relé de seguridad y rearme manual', 't'],
      ['Seguridad', 'Prever resguardos con interruptor de seguridad', 't'],
      ['Seguridad', 'Diseñar según UNE-EN 60204-1 (equipo eléctrico) y UNE-EN 61439 (cuadro)', 't'],
      [
        'Armario',
        'Grado IP',
        's',
        { ops: ['IP54 (interior con polvo)', 'IP55', 'IP65 (agua o lavado)', 'Otro'] }
      ],
      ['Armario', 'Ventilación', 's', { ops: ['No hace falta', 'Ventilador con filtro', 'Climatizador'] }],
      ['Armario', 'Dejar reserva de espacio del 20 al 30 %', 't'],
      ['Material del cuadro', INFO_Q, 'i'],
      ...[
        'Armario o envolvente',
        'Interruptor general o seccionador',
        'Magnetotérmicos',
        'Diferenciales',
        'Guardamotores',
        'Contactores',
        'Arrancadores estrella-triángulo',
        'Arrancadores suaves',
        'Variadores de frecuencia',
        'Protector contra sobretensiones',
        'Fuente de alimentación 24 V',
        'Relés auxiliares',
        'Setas de emergencia',
        'Relé de seguridad',
        'Pulsadores y pilotos',
        'Bornas, canaleta, carril y etiquetas'
      ].map(t => ['Material del cuadro', t, 'q', { u: 'ud' }]),
      ['Cableado en campo', 'Manguera a motores', 'q', { u: 'm' }],
      ['Cableado en campo', 'Manguera apantallada (con variador)', 'q', { u: 'm' }],
      ['Cableado en campo', 'Bandeja o tubo', 'q', { u: 'm' }],
      ...[
        'Horas de esquemas',
        'Horas de montaje del cuadro',
        'Horas de cableado en campo',
        'Horas de pruebas y puesta en marcha'
      ].map(t => ['Mano de obra', t, 'q', { u: 'h' }]),
      ['Mano de obra', 'Desplazamientos', 'q', { u: 'viaje' }],
      ...COND('Condiciones'),
      ['Condiciones', 'Plazo de entrega del material (los variadores pueden tardar)', 'd'],
      ['Condiciones', 'Garantía', 'd']
    ]
  },
  {
    n: 'Montaje y puesta en marcha de cuadro',
    was: 'Puesta en marcha de cuadro',
    c: 'Cuadros industriales',
    t: 'mont',
    par: 'cua',
    pdf: true,
    f: [
      ...DATOS('Datos', 'Empresa'),
      ['Datos', 'Cuadro o máquina', 'd'],
      ...HECHO('Trabajo hecho'),
      ['Montaje', 'Armario con el grado IP previsto y ventilación (si va)', 'c'],
      ['Montaje', 'Protecciones y calibres según el esquema', 'c'],
      ['Montaje', 'Cableado identificado y etiquetado', 'c'],
      ['Montaje', 'Reserva de espacio para ampliaciones', 'c'],
      ['Antes de dar tensión', 'Bornes apretados', 'c'],
      ['Antes de dar tensión', 'Tapas y protecciones contra contactos puestas', 'c'],
      [
        'Antes de dar tensión',
        'Continuidad del conductor de protección',
        'm',
        { u: 'Ω', ref: 'Tiene que haber continuidad hasta cada masa (valor bajo)' }
      ],
      ['Antes de dar tensión', 'Resistencia de aislamiento', 'm', R_AIS],
      [
        'Con tensión',
        'Tensión entre fases (si es trifásico)',
        'm',
        { u: 'V', ref: '400 V ± 7 % (372 a 428 V)', mn: 372, mx: 428 }
      ],
      ['Con tensión', 'Tensión fase-neutro', 'm', R_V],
      ['Con tensión', 'Los diferenciales saltan con el botón de prueba', 'c'],
      ['Con tensión', 'Diferencial: tiempo de disparo', 'm', R_DT],
      ['Con tensión', 'Maniobras y pilotos correctos', 'c'],
      ['Con tensión', 'Las paradas de emergencia cortan y el rearme es manual', 'c'],
      ['Con tensión', 'Relé de seguridad y resguardos funcionan', 'c'],
      ['Con tensión', 'Sentido de giro de los motores correcto', 'c'],
      ['Con tensión', 'Consumo de los motores en marcha según la placa', 'c'],
      ['Entrega', 'Esquema actualizado dentro del cuadro', 't', CLIENTE],
      ['Entrega', 'Funcionamiento explicado al encargado', 't', CLIENTE],
      ['Entrega', 'Entregados esquemas, lista de material y manuales', 't', CLIENTE],
      ['Entrega', 'Copia de parámetros de variadores guardada', 't', CLIENTE],
      ['Entrega', 'Fotos del cuadro terminado', 't']
    ]
  },
  /* ---------------- comunidades ---------------- */
  {
    n: 'Presupuesto de comunidad',
    c: 'Comunidades',
    t: 'pres',
    par: 'com',
    dsc: 'Instalación eléctrica de zonas comunes',
    f: [
      ['Datos del cliente', 'Comunidad o administrador', 'd', { cf: 'cliente' }],
      ['Datos del cliente', 'Persona de contacto (presidente o administrador)', 'd'],
      ['Datos del cliente', 'Teléfono', 'd', { cf: 'tel' }],
      ['Datos del cliente', 'Correo', 'd', { cf: 'mail' }],
      ['Datos del cliente', 'Dirección', 'd', { cf: 'dir' }],
      ['Datos del cliente', 'CIF de la comunidad', 'd', { cf: 'nif' }],
      [
        'Datos del cliente',
        'Qué hay que hacer',
        's',
        {
          ops: [
            'Cambio a LED de la escalera',
            'Alumbrado de emergencia',
            'Cuadro de servicios comunes',
            'Garaje',
            'Portero o videoportero',
            'Recarga de coches en el garaje',
            'Varios trabajos'
          ],
          cf: 'desc'
        }
      ],
      IVA('Datos del cliente'),
      ['Edificio', 'Viviendas', 'm'],
      ['Edificio', 'Plantas', 'm'],
      ['Edificio', 'Garaje', 's', { ops: ['No tiene', 'Menos de 25 plazas', '25 plazas o más'] }],
      ['Estado actual', 'Cuadro de servicios comunes en buen estado', 'c'],
      ['Estado actual', 'Centralización de contadores en buen estado', 'c'],
      ['Estado actual', 'Alumbrado de escalera funciona en todas las plantas', 'c'],
      ['Estado actual', 'Hay alumbrado de emergencia', 'c'],
      ['Estado actual', 'Qué se aprovecha y qué hay que cambiar', 'd'],
      ['Organización', 'Pedir llaves y acceso a cuartos al administrador', 't'],
      ['Organización', 'Acuerdo de la junta o visto bueno del administrador', 't'],
      ['Organización', 'Horario de trabajo y aviso a los vecinos de los cortes de luz', 't'],
      ['Material y trabajo', INFO_Q, 'i'],
      ...[
        'Luminarias LED de escalera',
        'Detectores de presencia',
        'Luces de emergencia',
        'Señalización de salidas',
        'Cuadro de servicios comunes',
        'Reloj astronómico o interruptor crepuscular',
        'Luminarias estancas de garaje',
        'Portero o videoportero'
      ].map(t => ['Material y trabajo', t, 'q', { u: 'ud' }]),
      ['Material y trabajo', 'Línea o cableado nuevo', 'q', { u: 'm' }],
      ...HOR('Mano de obra'),
      ['Legalización', 'Memoria técnica y boletín (CIE) si hace falta', 'q', { u: 'ud' }],
      ...COND('Condiciones'),
      ['Condiciones', 'Plazo de ejecución', 'd']
    ]
  },
  {
    n: 'Montaje y verificación en comunidad',
    c: 'Comunidades',
    t: 'mont',
    par: 'com',
    pdf: true,
    f: [
      ...DATOS('Datos', 'Comunidad o administrador'),
      ...HECHO('Trabajo hecho'),
      ['Cuadro de servicios comunes', 'Cuadro montado, rotulado y con tapa', 'c'],
      ['Cuadro de servicios comunes', 'Diferenciales y magnetotérmicos según cada circuito', 'c'],
      ['Alumbrado', 'Escalera: alumbrado funciona en todas las plantas', 'c'],
      ['Alumbrado', 'Detectores bien orientados y tiempo ajustado', 'c'],
      ['Alumbrado', 'Emergencias: encienden al cortar y duran al menos 1 hora', 'c'],
      ['Alumbrado', 'Señalización de salidas', 'c'],
      ['Alumbrado', 'Alumbrado exterior con reloj o crepuscular ajustado', 'c'],
      ['Garaje', 'Alumbrado del garaje (si hay)', 'c'],
      ['Garaje', 'Ventilación y detección de CO funcionan (si las hay)', 'c'],
      ['Otros', 'Portero o videoportero funciona en todas las viviendas (si se tocó)', 'c'],
      ['Pruebas y mediciones', 'Resistencia de tierra del edificio', 'm', R_TIE],
      ['Pruebas y mediciones', 'Aislamiento del circuito de alumbrado', 'm', R_AIS],
      ['Pruebas y mediciones', 'Diferencial: tiempo de disparo', 'm', R_DT],
      ['Pruebas y mediciones', 'Cada diferencial salta con su botón de prueba', 'c'],
      ['Entrega', 'Explicado al presidente o al administrador', 't', CLIENTE],
      ['Entrega', 'Entregados esquema, garantías y manuales', 't', CLIENTE],
      ['Entrega', 'Zonas comunes limpias y escombro retirado', 't', CLIENTE],
      ['Entrega', 'Fotos del trabajo terminado', 't'],
      ...CIE('Legalización (si hace falta)')
    ]
  },
  /* ---------------- averías de vivienda ---------------- */
  {
    n: 'Diagnóstico y presupuesto de avería',
    was: 'Reparación de vivienda',
    c: 'Averías',
    t: 'pres',
    par: 'ave',
    dsc: 'Reparación eléctrica',
    f: [
      ['Aviso', 'Nombre del cliente', 'd', { cf: 'cliente' }],
      ['Aviso', 'Teléfono', 'd', { cf: 'tel' }],
      ['Aviso', 'Dirección', 'd', { cf: 'dir' }],
      ['Aviso', '¿Es urgente?', 's', { ops: ['Sí, está sin luz', 'No'] }],
      [
        'Aviso',
        'Qué pasa',
        's',
        {
          ops: [
            'Sin luz',
            'Salta el diferencial',
            'Salta un magnetotérmico',
            'Chispazo u olor a quemado',
            'Otro'
          ],
          cf: 'desc'
        }
      ],
      ['Aviso', 'Desde cuándo y si coincide con algo (lluvia, aparato nuevo, obras)', 'd'],
      ['Aviso', 'Pedir fotos o vídeo del cuadro y de la zona antes de ir', 't'],
      ['Aviso', 'Edad de la instalación y si tiene boletín', 'd'],
      ['Aviso', 'Decir el precio del desplazamiento y de la primera hora antes de ir', 't'],
      ['Diagnóstico', 'Qué protección salta y en qué circuito', 'd'],
      ['Diagnóstico', 'Desconectar aparatos para descartar uno averiado', 't'],
      ['Diagnóstico', 'Aislamiento del circuito', 'm', R_AIS],
      ['Diagnóstico', 'Continuidad del conductor de protección', 'm', R_CP],
      ['Diagnóstico', 'Cajas, empalmes, enchufes y mecanismos sin quemaduras', 'c'],
      ['Diagnóstico', 'El diferencial salta con el botón de prueba', 'c'],
      ['Diagnóstico', 'Causa de la avería', 'n'],
      ['Diagnóstico', 'Avisar si la reparación obliga a adaptar la instalación al reglamento', 't'],
      ['Reparación', INFO_Q, 'i'],
      ['Reparación', 'Mecanismos a cambiar', 'q', { u: 'ud' }],
      ['Reparación', 'Cable', 'q', { u: 'm' }],
      ['Reparación', 'Magnetotérmicos', 'q', { u: 'ud' }],
      ['Reparación', 'Diferenciales', 'q', { u: 'ud' }],
      ['Reparación', 'Horas de oficial', 'q', { u: 'h' }],
      ['Reparación', 'Desplazamientos', 'q', { u: 'viaje' }]
    ]
  },
  {
    n: 'Reparación y verificación de avería',
    c: 'Averías',
    t: 'mont',
    par: 'ave',
    pdf: true,
    f: [
      ['Datos', 'Cliente', 'd', { cf: 'cliente' }],
      ['Datos', 'Dirección', 'd', { cf: 'dir' }],
      [
        'Datos',
        'Qué pasa',
        's',
        {
          ops: [
            'Sin luz',
            'Salta el diferencial',
            'Salta un magnetotérmico',
            'Chispazo u olor a quemado',
            'Otro'
          ]
        }
      ],
      ['Datos', 'Qué protección salta y en qué circuito', 'd'],
      ['Avería', 'Causa de la avería', 'n', CLIENTE],
      ['Avería', 'Trabajo realizado', 'n', CLIENTE],
      ['Avería', 'Avería reparada y circuito funcionando', 'c'],
      ['Avería', 'Cajas, empalmes y mecanismos del circuito en buen estado', 'c'],
      ['Pruebas y mediciones', 'Aislamiento del circuito', 'm', R_AIS],
      ['Pruebas y mediciones', 'Continuidad del conductor de protección', 'm', R_CP],
      ['Pruebas y mediciones', 'Diferencial: corriente de disparo', 'm', R_DI],
      ['Pruebas y mediciones', 'Diferencial: tiempo de disparo', 'm', R_DT],
      ['Pruebas y mediciones', 'El diferencial dispara bien después de la reparación', 'c'],
      [
        'Estado general de la instalación',
        'Si algo falta, márcalo Mal y elige Recomendación: así sale en el informe como mejora.',
        'i'
      ],
      ['Estado general de la instalación', 'Tiene toma de tierra', 'c'],
      ['Estado general de la instalación', 'Diferencial de 30 mA en todos los circuitos', 'c'],
      [
        'Estado general de la instalación',
        'Cuadro en buen estado (sin fusibles antiguos ni partes a la vista)',
        'c'
      ],
      ['Estado general de la instalación', 'Protección contra sobretensiones', 'c'],
      ['Cierre', 'Fotos del antes y el después', 't'],
      ['Cierre', 'Garantía del trabajo', 'd']
    ]
  },
  /* ---------------- máquinas ---------------- */
  {
    n: 'Diagnóstico y presupuesto de máquina',
    was: 'Reparación de maquinaria',
    c: 'Máquinas',
    t: 'pres',
    par: 'maq',
    dsc: 'Reparación de máquina',
    f: [
      ['Aviso', 'Empresa o cliente', 'd', { cf: 'cliente' }],
      ['Aviso', 'Teléfono', 'd', { cf: 'tel' }],
      ['Aviso', 'Dónde está la máquina', 'd', { cf: 'dir' }],
      ['Aviso', '¿Está parada la producción?', 's', { ops: ['Sí, es urgente', 'No'] }],
      ['Aviso', 'Horario en que se puede trabajar', 'd'],
      ['Máquina', 'Marca y modelo', 'd', { cf: 'desc' }],
      ['Máquina', 'Número de serie y año', 'd'],
      ['Máquina', 'Datos de placa (kW, V, A)', 'd'],
      ['Máquina', 'Pedir esquemas y manual antes de ir', 't'],
      ['Máquina', 'Si viene al taller: fotos del estado al recibirla', 't'],
      ['Máquina', 'Si viene al taller: accesorios que deja', 'd'],
      ['Máquina', 'Acordar si el diagnóstico se cobra', 't'],
      ['Avería', 'Síntoma y código de error (pantalla o variador)', 'd'],
      ['Avería', 'Cuándo empezó y averías anteriores', 'd'],
      ['Seguridad', 'Máquina consignada (bloqueo y etiqueta) con el responsable', 't'],
      ['Seguridad', 'Ausencia de tensión comprobada', 't'],
      ['Diagnóstico', 'Alimentación, protecciones, contactores, relés y fusibles', 'c'],
      ['Diagnóstico', 'Sensores, finales de carrera, setas y circuito de seguridad', 'c'],
      ['Diagnóstico', 'Variador: alarmas y parámetros (copia antes de tocar)', 'c'],
      [
        'Motor',
        'Resistencia de bobinado U-V',
        'm',
        { u: 'Ω', ref: 'Las tres tienen que salir casi iguales' }
      ],
      ['Motor', 'Resistencia de bobinado V-W', 'm', { u: 'Ω' }],
      ['Motor', 'Resistencia de bobinado U-W', 'm', { u: 'Ω' }],
      ['Motor', 'Aislamiento a masa', 'm', R_MOT],
      ['Motor', 'Rodamientos sin ruido ni holgura', 'c'],
      ['Diagnóstico', 'Causa de la avería', 'n'],
      ['Presupuesto', INFO_Q, 'i'],
      ['Presupuesto', 'Horas de diagnóstico', 'q', { u: 'h' }],
      ['Presupuesto', 'Horas de reparación', 'q', { u: 'h' }],
      ['Presupuesto', 'Repuestos', 'q', { u: 'ud' }],
      ['Presupuesto', 'Desplazamientos', 'q', { u: 'viaje' }],
      ['Presupuesto', 'Repuestos: referencia, plazo y alternativas', 'd'],
      ['Presupuesto', 'Arreglo provisional mientras llega el repuesto', 'd']
    ]
  },
  {
    n: 'Reparación y prueba de máquina',
    c: 'Máquinas',
    t: 'mont',
    par: 'maq',
    pdf: true,
    f: [
      ['Datos', 'Empresa o cliente', 'd', { cf: 'cliente' }],
      ['Datos', 'Dónde está la máquina', 'd', { cf: 'dir' }],
      ['Datos', 'Marca y modelo', 'd'],
      ['Datos', 'Número de serie y año', 'd'],
      ['Seguridad', 'Máquina consignada (bloqueo y etiqueta) con el responsable', 't'],
      ['Seguridad', 'Ausencia de tensión comprobada', 't'],
      ['Reparación', 'Causa de la avería', 'n', CLIENTE],
      ['Reparación', 'Trabajo realizado y piezas cambiadas', 'n', CLIENTE],
      ['Reparación', 'Protecciones y ajustes según la placa', 'c'],
      ['Motor', 'Aislamiento a masa', 'm', R_MOT],
      ['Motor', 'Intensidad en marcha', 'm', { u: 'A' }],
      ['Motor', 'Intensidad nominal (placa)', 'm', { u: 'A' }],
      ['Motor', 'Temperatura y ruido normales en marcha', 'c'],
      ['Prueba', 'Prueba con el operario, paradas de emergencia incluidas', 'c'],
      ['Prueba', 'Sensores, finales de carrera y circuito de seguridad funcionan', 'c'],
      ['Prueba', 'Copia de parámetros del variador guardada', 't', CLIENTE],
      [
        'Prueba',
        'Sin desgaste que pida mantenimiento preventivo',
        'c',
        { ref: 'Si hay desgaste, márcalo Mal y elige Recomendación' }
      ],
      ['Cierre', 'Fotos del antes y el después', 't'],
      ['Cierre', 'Garantía del trabajo', 'd']
    ]
  },
  /* ---------------- revisiones: sacan defectos y el presupuesto de las reparaciones ---------------- */
  {
    n: 'Revisión de vivienda y boletín (CIE)',
    c: 'Revisiones',
    t: 'rev',
    par: 'def',
    pdf: true,
    f: [
      ['Datos', 'Titular', 'd', { cf: 'cliente' }],
      ['Datos', 'Dirección', 'd', { cf: 'dir' }],
      ['Datos', 'CUPS (está en la factura de la luz)', 'd'],
      ['Datos', 'Referencia catastral', 'd'],
      [
        'Datos',
        'Motivo',
        's',
        {
          ops: [
            'Revisión del estado',
            'Boletín para alta o cambio de titular',
            'Aumento de potencia',
            'Compraventa o alquiler'
          ],
          cf: 'desc'
        }
      ],
      ['Datos', 'Potencia contratada', 'm', { u: 'kW' }],
      ['Datos', 'Potencia a certificar', 'm', { u: 'kW' }],
      ['Datos', 'Grado de electrificación', 's', { ops: ['Básica (5.750 W)', 'Elevada (9.200 W)'] }],
      ['Acometida y cuadro', 'Caja general y contador en buen estado y accesibles', 'c'],
      ['Acometida y cuadro', 'Derivación individual de 6 mm² o más, con conductor de protección', 'c'],
      ['Acometida y cuadro', 'Cuadro cerca de la entrada y entre 1,4 y 2 m de altura', 'c'],
      ['Acometida y cuadro', 'Tapa puesta y circuitos rotulados', 'c'],
      ['Acometida y cuadro', 'IGA según la potencia', 'c'],
      ['Acometida y cuadro', 'Diferencial de 30 mA en todos los circuitos', 'c'],
      ['Acometida y cuadro', 'Magnetotérmico de cada circuito según su sección', 'c'],
      ['Acometida y cuadro', 'Conexiones sin señales de calentamiento', 'c'],
      [
        'Acometida y cuadro',
        'Protección contra sobretensiones',
        'c',
        { ref: 'Si no tiene, márcalo como Recomendación' }
      ],
      ['Circuitos', 'Secciones correctas (1,5 / 2,5 / 4 / 6 mm²)', 'c'],
      ['Circuitos', 'Colores: marrón, negro o gris fase; azul neutro; verde-amarillo tierra', 'c'],
      ['Circuitos', 'Todos los enchufes con tierra', 'c'],
      ['Circuitos', 'Sin cables a la vista ni empalmes fuera de cajas', 'c'],
      ['Circuitos', 'Los interruptores cortan la fase, no el neutro', 'c'],
      ['Circuitos', 'Baño: volúmenes 0, 1, 2 y 3 respetados', 'c'],
      ['Circuitos', 'Baño: conexión equipotencial', 'c'],
      ['Circuitos', 'Mecanismos en buen estado', 'c'],
      ['Mediciones', 'Tensión fase-neutro', 'm', R_V],
      ['Mediciones', 'Resistencia de tierra', 'm', R_TIE],
      ['Mediciones', 'Continuidad del conductor de protección (el peor enchufe)', 'm', R_CP],
      ['Mediciones', 'Aislamiento: circuito de luz', 'm', R_AIS],
      ['Mediciones', 'Aislamiento: circuito de enchufes', 'm', R_AIS],
      ['Mediciones', 'Aislamiento: resto de circuitos (el más bajo)', 'm', R_AIS],
      ['Mediciones', 'Diferencial: corriente de disparo', 'm', R_DI],
      ['Mediciones', 'Diferencial: tiempo de disparo', 'm', R_DT],
      ['Mediciones', 'Cada diferencial salta con su botón de prueba', 'c'],
      ['Documentación (si es para boletín)', 'Esquema unifilar y croquis de circuitos', 't'],
      ['Documentación (si es para boletín)', 'Memoria técnica de diseño (MTD)', 't'],
      ['Documentación (si es para boletín)', 'Hoja de verificaciones con los valores medidos', 't'],
      ['Documentación (si es para boletín)', 'Boletín (CIE) registrado en Industria y tasas pagadas', 't'],
      ['Documentación (si es para boletín)', 'Copia para el titular', 't', CLIENTE]
    ]
  },
  {
    n: 'Revisión de comunidad',
    c: 'Revisiones',
    t: 'rev',
    par: 'def',
    pdf: true,
    f: [
      ['Datos', 'Comunidad o administrador', 'd', { cf: 'cliente' }],
      ['Datos', 'Teléfono', 'd', { cf: 'tel' }],
      ['Datos', 'Dirección', 'd', { cf: 'dir' }],
      ['Datos', 'Viviendas', 'm'],
      ['Datos', 'Plantas', 'm'],
      ['Datos', 'Garaje', 's', { ops: ['No tiene', 'Menos de 25 plazas', '25 plazas o más'] }],
      ['Cuadro de servicios comunes', 'Estado, tapa y circuitos rotulados', 'c'],
      ['Cuadro de servicios comunes', 'Los diferenciales saltan con el botón de prueba', 'c'],
      ['Cuadro de servicios comunes', 'Magnetotérmicos según la sección', 'c'],
      ['Centralización de contadores', 'Caja general, línea general y contadores en buen estado', 'c'],
      ['Centralización de contadores', 'Cuarto accesible, ventilado y sin trastos', 'c'],
      ['Alumbrado', 'Escalera: temporizadores o detectores funcionan', 'c'],
      ['Alumbrado', 'Luminarias en buen estado', 'c'],
      [
        'Alumbrado',
        'Alumbrado de bajo consumo (LED)',
        'c',
        { ref: 'Si no lo es, márcalo como Recomendación' }
      ],
      ['Alumbrado', 'Emergencias: encienden al cortar y duran al menos 1 hora', 'c'],
      ['Alumbrado', 'Señalización de salidas', 'c'],
      ['Garaje', 'Alumbrado del garaje', 'c'],
      ['Garaje', 'Ventilación y detección de CO funcionan (si las hay)', 'c'],
      ['Garaje', 'Preinstalación de recarga de coche', 's', { ops: ['Sí', 'No'] }],
      ['Exterior y otros', 'Portero o videoportero', 'c'],
      ['Exterior y otros', 'Puerta de garaje automática', 'c'],
      ['Exterior y otros', 'Alumbrado exterior con reloj o crepuscular', 'c'],
      ['Mediciones', 'Resistencia de tierra del edificio', 'm', R_TIE],
      ['Mediciones', 'Aislamiento del circuito de alumbrado', 'm', R_AIS],
      ['Mediciones', 'Diferencial: tiempo de disparo', 'm', R_DT],
      [
        'Inspección por OCA',
        'Le toca',
        's',
        {
          ops: [
            'No le toca',
            'Cada 10 años (zonas comunes de más de 100 kW en total)',
            'Garaje de 25 plazas o más: cada 5 años'
          ]
        }
      ],
      ['Inspección por OCA', 'Fecha de la última inspección', 'd'],
      ['Después', 'Ofrecer contrato de mantenimiento', 't']
    ]
  },
  {
    n: 'Mantenimiento industrial',
    c: 'Revisiones',
    t: 'rev',
    par: 'def',
    pdf: true,
    f: [
      ['Datos', 'Empresa', 'd', { cf: 'cliente' }],
      ['Datos', 'Dirección', 'd', { cf: 'dir' }],
      ['Cuadros', 'Limpieza interior, ventiladores y filtros', 'c'],
      ['Cuadros', 'Bornas de potencia reapretadas (sin tensión)', 'c'],
      ['Cuadros', 'Termografía con carga sin puntos calientes', 'c'],
      ['Cuadros', 'Los diferenciales saltan con el botón de prueba', 'c'],
      ['Cuadros', 'Diferencial: tiempo de disparo', 'm', R_DT],
      ['Cuadros', 'Contactores sin contactos picados', 'c'],
      ['Motores', 'Consumo fase L1', 'm', { u: 'A' }],
      ['Motores', 'Consumo fase L2', 'm', { u: 'A' }],
      ['Motores', 'Consumo fase L3', 'm', { u: 'A' }],
      ['Motores', 'Temperatura y ruido de rodamientos normales', 'c'],
      ['Motores', 'Aislamiento del bobinado', 'm', R_MOT],
      ['Variadores', 'Ventiladores limpios y girando', 'c'],
      ['Variadores', 'Alarmas en el historial', 'd'],
      ['Variadores', 'Copia de parámetros guardada', 't', CLIENTE],
      ['Seguridad', 'Setas de emergencia', 'c'],
      ['Seguridad', 'Tirones de cable', 'c'],
      ['Seguridad', 'Resguardos e interruptores de seguridad', 'c'],
      ['Seguridad', 'Relés de seguridad', 'c'],
      ['Alumbrado', 'Alumbrado de nave', 'c'],
      ['Alumbrado', 'Alumbrado de emergencia (enciende al cortar)', 'c'],
      ['Tierra', 'Puesta a tierra', 'm', { u: 'Ω' }],
      ['Condensadores', 'Batería de condensadores en buen estado', 'c'],
      [
        'Condensadores',
        'Factor de potencia (cos φ)',
        'm',
        { u: '', ref: 'Por encima de 0,95 para no pagar energía reactiva', mn: 0.95 }
      ],
      ['Trabajos', 'Trabajos realizados en esta visita', 'n', CLIENTE],
      ['Registro', 'Comparado con la revisión anterior', 't']
    ]
  },
  {
    n: 'Reparación de defectos y verificación',
    c: 'Revisiones',
    t: 'mont',
    par: 'def',
    pdf: true,
    f: [
      ...DATOS('Datos'),
      ...HECHO('Trabajo hecho'),
      [
        'Pruebas y mediciones',
        'Repite las medidas que fallaron en la revisión (salen arriba, en «Defectos a corregir»).',
        'i'
      ],
      ['Pruebas y mediciones', 'Cada diferencial salta con su botón de prueba', 'c'],
      ['Pruebas y mediciones', 'Todos los circuitos funcionan', 'c'],
      ['Entrega', 'Explicado al cliente lo que se ha corregido', 't', CLIENTE],
      ['Entrega', 'Zona limpia y escombro retirado', 't', CLIENTE],
      ['Entrega', 'Fotos del antes y el después', 't']
    ]
  },
  /* ---------------- solo para ti ---------------- */
  {
    n: 'Primera visita',
    c: 'Para ti',
    t: 'yo',
    solo: true,
    f: [
      ['Llamada', 'Nombre del cliente', 'd', { cf: 'cliente' }],
      ['Llamada', 'Teléfono', 'd', { cf: 'tel' }],
      ['Llamada', 'Dirección', 'd', { cf: 'dir' }],
      ['Llamada', 'Cómo te ha conocido', 'd'],
      ['Llamada', 'Qué necesita y para cuándo', 'd', { cf: 'desc' }],
      ['Llamada', 'Tipo de inmueble', 's', { ops: ['Vivienda', 'Comunidad', 'Local', 'Nave', 'Máquina'] }],
      [
        'Llamada',
        'Quién decide y quién paga',
        's',
        { ops: ['Propietario', 'Inquilino', 'Administrador', 'Empresa'] }
      ],
      ['Llamada', 'Pedir fotos o vídeo: cuadro, zona del trabajo, placa de la máquina', 't'],
      ['Llamada', 'Potencia contratada (factura de la luz)', 'm', { u: 'kW' }],
      ['Llamada', 'Precio de la visita y si se descuenta del trabajo', 'd'],
      ['Antes de ir', 'Cita apuntada en la agenda', 't'],
      ['Antes de ir', 'Horario, acceso, aparcamiento, llaves o portero', 'd'],
      ['Antes de ir', 'Medidores y herramienta para la visita', 't'],
      ['En la visita', 'Ver la instalación existente', 't'],
      ['En la visita', 'Medidas, fotos y croquis', 't'],
      ['En la visita', 'Apuntar todo lo que pide el cliente', 't'],
      [
        'En la visita',
        'Si ves riesgos o defectos graves, avisar al cliente por escrito (con una revisión)',
        't'
      ],
      ['En la visita', 'Rellenar la checklist de presupuesto que toque (vivienda, recarga, comunidad…)', 't'],
      ['Después', 'Día en que enviarás el presupuesto', 'd'],
      ['Después', 'Presupuesto enviado (y marcado como enviado)', 't'],
      ['Después', 'Llamar a los 7 días si no contesta', 't']
    ]
  },
  {
    n: 'Seguridad antes de trabajar',
    c: 'Para ti',
    t: 'yo',
    solo: true,
    f: [
      ['5 reglas de oro (RD 614/2001)', '1. Desconectar todas las fuentes de tensión (corte visible)', 't'],
      [
        '5 reglas de oro (RD 614/2001)',
        '2. Evitar que se vuelva a conectar: candado, bloqueo y etiqueta',
        't'
      ],
      [
        '5 reglas de oro (RD 614/2001)',
        '3. Comprobar que no hay tensión (probar el comprobador antes y después)',
        't'
      ],
      ['5 reglas de oro (RD 614/2001)', '4. Poner a tierra y en cortocircuito cuando haga falta', 't'],
      ['5 reglas de oro (RD 614/2001)', '5. Señalizar y delimitar la zona de trabajo', 't'],
      ['Equipo de protección', 'Guantes aislantes en buen estado', 'c'],
      ['Equipo de protección', 'Gafas o pantalla', 'c'],
      ['Equipo de protección', 'Calzado de seguridad y ropa sin partes metálicas', 'c'],
      ['Herramienta', 'Herramienta aislada de 1000 V en buen estado', 'c'],
      ['Herramienta', 'Comprobador de tensión probado', 'c'],
      ['Herramienta', 'Medidores calibrados (aislamiento, tierra, diferenciales)', 'c'],
      ['Entorno', 'Escalera o andamio en buen estado', 'c'],
      ['Entorno', 'Coordinado con otros gremios que trabajen en la obra', 'c'],
      ['Entorno', 'Sin humedad ni espacios cerrados peligrosos', 'c']
    ]
  },
  {
    n: 'Furgoneta y herramienta',
    c: 'Para ti',
    t: 'yo',
    solo: true,
    lb: ['Lo llevo', 'Falta'],
    f: [
      ...[
        'Destornilladores y alicates aislados de 1000 V',
        'Pelacables, alicates universales y de corte',
        'Cinta métrica y nivel',
        'Linterna o frontal',
        'Guía pasacables'
      ].map(t => ['Herramienta de mano', t, 'c']),
      ...[
        'Taladro, martillo percutor, brocas y coronas',
        'Atornillador y baterías cargadas',
        'Rozadora',
        'Alargador y regleta',
        'Escalera'
      ].map(t => ['Herramienta eléctrica', t, 'c']),
      ...[
        'Comprobador de tensión',
        'Multímetro y pinza amperimétrica',
        'Medidor de aislamiento, telurómetro y comprobador de diferenciales (calibración al día)',
        'Pilas de repuesto'
      ].map(t => ['Medida', t, 'c']),
      ...[
        'Magnetotérmicos y diferenciales de repuesto',
        'Cable de 1,5 / 2,5 / 4 / 6 mm² en los tres colores',
        'Mecanismos, cajas de registro y de mecanismo',
        'Regletas y bornas rápidas',
        'Tubo corrugado, grapas y bridas',
        'Cinta aislante, termorretráctil y terminales',
        'Lámparas LED y fusibles'
      ].map(t => ['Material', t, 'c']),
      ...['Guantes, gafas y calzado', 'Candados y etiquetas de consignación', 'Extintor y botiquín'].map(
        t => ['Seguridad', t, 'c']
      ),
      ['Papeles', 'Hojas de verificación, partes de trabajo y tarjetas', 'c'],
      ['Vehículo', 'ITV y seguro al día', 'c'],
      ['Vehículo', 'Ruedas y niveles', 'c']
    ]
  }
];
const CL_CATS = [
  'Vivienda',
  'Recarga de coche',
  'Locales',
  'Climatización',
  'Cuadros industriales',
  'Comunidades',
  'Averías',
  'Máquinas',
  'Revisiones',
  'Para ti'
];
const CL_PAPEL = {
  pres: '1️⃣ Presupuesto',
  mont: '2️⃣ Montaje y verificación',
  rev: '🔍 Revisión',
  yo: '🔒 Solo para ti'
};

const CL_T = { c: 'check', t: 'tarea', d: 'dato', n: 'nota', m: 'medida', s: 'sel', q: 'cant', i: 'info' };
function clBuild(M) {
  const pasos = [];
  let ap = null;
  for (const [a, txt, t, x] of M.f) {
    if (a !== ap) {
      pasos.push({ id: uid(), t: 'sec', txt: a });
      ap = a;
    }
    const o = x || {};
    pasos.push({
      id: uid(),
      t: CL_T[t],
      txt,
      u: o.u || '',
      ref: o.ref || '',
      ...(o.mn != null ? { mn: o.mn } : {}),
      ...(o.mx != null ? { mx: o.mx } : {}),
      ...(o.ops ? { ops: o.ops } : {}),
      ...(o.cf ? { cf: o.cf } : {}),
      ...(o.yo != null ? { yo: o.yo } : {})
    });
  }
  pasos.push({ id: uid(), t: 'nota', txt: 'Notas', u: '', ref: '' });
  return {
    id: uid(),
    nombre: M.n,
    cat: M.c,
    pdf: !!M.pdf,
    ...(M.t ? { t: M.t } : {}),
    ...(M.par ? { par: M.par } : {}),
    ...(M.solo ? { solo: true } : {}),
    ...(M.dsc ? { dsc: M.dsc } : {}),
    ...(M.lb ? { lb: M.lb } : {}),
    pasos
  };
}
/* firmas de los modelos de la v49 a la v66: si siguen sin tocar se cambian por los nuevos (v67) */
const CL_V2 = {
  'presupuesto de vivienda': '1csv3j7',
  'presupuesto de cuadro industrial': '3bfp9m',
  'punto de recarga ve': 'uw5ioe',
  'presupuesto de local comercial': '1liaqkn',
  'climatizacion y aerotermia': 'brkqrj',
  'primera visita': '1ob130y',
  'entrega de obra y cobro': '10n9b71',
  'revision de vivienda y boletin (cie)': '1nze5tn',
  'revision de comunidad': '1ejayr5',
  'puesta en marcha de cuadro': '27or72',
  'reparacion de vivienda': '1l6ct3d',
  'reparacion de maquinaria': '14yuohd',
  'mantenimiento industrial': '15ttp6l',
  'seguridad antes de trabajar': '1ts4bf9',
  'furgoneta y herramienta': '26ohd'
};
/* firmas de los modelos de la v67 y v68: si siguen sin tocar se cambian por los de la v69 */
const CL_V3 = {
  'presupuesto de vivienda': '1reu3ri',
  'presupuesto de cuadro industrial': '1ter8zs',
  'punto de recarga ve': 'jbcdnc',
  'presupuesto de local comercial': '5fpdh9',
  'climatizacion y aerotermia': '7y6hcv',
  'primera visita': 'sku21l',
  'entrega de obra y cobro': 'b1k5mg',
  'revision de vivienda y boletin (cie)': 'lbsgmg',
  'revision de comunidad': '1icb1l9',
  'puesta en marcha de cuadro': '1lchctn',
  'reparacion de vivienda': '1mv1av',
  'reparacion de maquinaria': 'fr3p05',
  'mantenimiento industrial': '15s1lwa',
  'seguridad antes de trabajar': '1ts4bf9',
  'furgoneta y herramienta': '26ohd'
};
/* lo marcado antes de la v70 no tenía fecha: se le pone la de la checklist (o la de terminarla) */
function clFhMig() {
  if (S.clFhV) return;
  (S.clr || []).forEach(r =>
    (r.pasos || []).forEach(p => {
      if (!p.fh && (p.st || ((p.t === 'nota' || p.t === 'medida') && p.val))) p.fh = r.ff || r.f;
    })
  );
  S.clFhV = 1;
}
function seedCl() {
  clFhMig();
  if (S.clmV >= 4) return;
  S.clm = S.clm || [];
  const viejos = {},
    F = S.clmV === 3 ? CL_V3 : S.clmV === 2 ? CL_V2 : null;
  /* los modelos de antes que no has tocado se cambian por los nuevos; los que editaste se quedan */
  if (F)
    S.clm = S.clm.filter(m => {
      const k = norm(m.nombre);
      if (F[k] !== clSig(m)) return true;
      viejos[k] = m;
      return false;
    });
  else if (S.clmInit || S.clmXls) S.clm = S.clm.filter(m => CL_OLD[norm(m.nombre)] !== clSig(m));
  const nuevos = new Set(CL2.map(M => norm(M.n)));
  S.clm.forEach(m => {
    if (nuevos.has(norm(m.nombre))) m.nombre += ' (tuya)';
  });
  CL2.forEach(M => {
    const m = clBuild(M),
      v = viejos[norm(M.n)] || (M.was && viejos[norm(M.was)]);
    /* mismo modelo de antes: se quedan su id, el de los pasos que no cambian y los precios que pusiste */
    if (v) {
      m.id = v.id;
      m.pasos.forEach(p => {
        const o = v.pasos.find(q => q.t === p.t && q.txt === p.txt);
        if (!o) return;
        p.id = o.id;
        if (o.pz) p.pz = o.pz;
      });
    }
    S.clm.push(m);
  });
  S.clmV = 4;
  S.clmInit = S.clmXls = true;
}
/* ---- estado de cada paso ---- */
const clSt = p => p.st || (p.ok ? 'ok' : '');
const clNum = v => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return isFinite(n) ? n : null;
};
const clMv = p => {
  const v = clNum(p.val);
  if (v == null || (p.mn == null && p.mx == null)) return '';
  return (p.mn != null && v < p.mn) || (p.mx != null && v > p.mx) ? 'mal' : 'ok';
};
const CL_CUENTA = new Set(['check', 'tarea', 'medida', 'dato', 'sel']);
const clProg = r => {
  const L = r.pasos.filter(p => CL_CUENTA.has(p.t));
  return [
    L.filter(
      p => clSt(p) || ((p.t === 'medida' || p.t === 'dato' || p.t === 'sel') && String(p.val || '').trim())
    ).length,
    L.length
  ];
};
const clMal = r =>
  r.pasos.filter(
    p => (p.t === 'check' && clSt(p) === 'mal') || (p.t === 'medida' && clSt(p) !== 'na' && clMv(p) === 'mal')
  );
const clFind = (rid, pid) => {
  const r = S.clr.find(x => x.id == rid);
  return [r, r.pasos.find(p => p.id == pid)];
};
const clTog = (rid, pid) => clSet(rid, pid, 'ok');
function clSet(rid, pid, v) {
  const [r, p] = clFind(rid, pid);
  p.st = clSt(p) === v ? '' : v;
  p.ok = p.st === 'ok';
  p.fh = p.st ? lhoy() : '';
  if (p.t === 'check' && p.st !== 'mal') p.val = '';
  save();
  render();
}
function clVal(rid, pid, v) {
  const [r, p] = clFind(rid, pid);
  p.val = String(v).trim();
  if (p.t === 'nota' || p.t === 'medida') p.fh = p.val ? lhoy() : '';
  if (p.cf === 'cliente' && p.val) r.cli = p.val;
  if (p.cf === 'dir' && p.val) r.dir = p.val;
  if (p.cf && ['iva', 'ant', 'val', 'tel', 'mail', 'dir', 'nif'].includes(p.cf)) clSync(r);
  save();
  const [d, t] = clProg(r),
    b = $('clb'),
    x = $('clt');
  if (b) b.style.width = (t ? Math.round((d / t) * 100) : 0) + '%';
  if (x) x.textContent = d + '/' + t + ' completados';
  const pr = p.pp && $('clppna');
  if (pr && typeof clPpNa === 'function') pr.innerHTML = clPpNa(r);
}
const clValR = (rid, pid, v) => {
  clVal(rid, pid, v);
  render();
};
/* ---- cantidades y precios ---- */
const clDesp = p => p.u === 'viaje' || p.u === 'km' || /desplaz/i.test(p.txt || '');
const clPzOf = p =>
  p.pz ||
  (p.u === 'h'
    ? { k: 'h', ph: S.emp.tarifa }
    : clDesp(p) && S.emp.dp && S.emp.dp.pu > 0 && S.emp.dp.u === (p.u === 'km' ? 'km' : 'viaje')
      ? { k: 'pv', pv: +S.emp.dp.pu }
      : null);
const clPu = pz => {
  if (!pz) return null;
  if (pz.k === 'h') return +pz.ph || 0;
  if (pz.k === 'pv') return +pz.pv || 0;
  if (pz.k === 'stk') {
    const s = stk(pz.id);
    return s ? s.precioVenta : null;
  }
  if (pz.k === 'pack') {
    const k = S.packs.find(x => x.id == pz.id);
    return k ? packTot(k) : null;
  }
  return null;
};
const clPzTxt = pz =>
  !pz
    ? ''
    : pz.k === 'h'
      ? 'horas'
      : pz.k === 'pv'
        ? 'precio fijo'
        : pz.k === 'stk'
          ? 'almacén: ' + (stk(pz.id)?.nombre || '(borrado)')
          : 'pack «' + (S.packs.find(x => x.id == pz.id)?.nombre || 'borrado') + '»';
function clQ(rid, pid, d) {
  const [r, p] = clFind(rid, pid);
  p.val = String(Math.max(0, r2((clNum(p.val) || 0) + d)));
  clSync(r);
  save();
  render();
}
const clQv = (rid, pid, v) => {
  const [r, p] = clFind(rid, pid);
  const n = clNum(v);
  p.val = n > 0 ? String(r2(n)) : '';
  clSync(r);
  save();
  render();
};
const clTot = r =>
  r2(
    r.pasos
      .filter(p => p.t === 'cant' && clNum(p.val) > 0)
      .reduce((a, p) => a + clNum(p.val) * (clPu(clPzOf(p)) || 0), 0)
  );
function clPz(rid, pid) {
  const [r, p] = clFind(rid, pid),
    u = p.u || 'ud';
  const guarda = pz => {
    p.pz = pz;
    const m = S.clm.find(x => x.id == r.mid),
      mp = m && m.pasos.find(x => x.id == p.sid);
    if (mp) mp.pz = pz;
    clSync(r);
  };
  const kinds = [
    ...(S.packs.length ? [['pack', 'Con un pack (materiales y horas juntos)']] : []),
    ...(S.stock.length ? [['stk', 'Un material del almacén']] : []),
    ['pv', 'Precio fijo por ' + u],
    ['h', 'Son horas de trabajo (precio por hora)']
  ];
  form(
    'Precio de: ' + p.txt,
    [
      {
        k: 'k',
        l: '¿Cómo lo cobras?',
        o: kinds,
        v: (p.pz && p.pz.k) || (u === 'h' ? 'h' : clDesp(p) ? 'pv' : kinds[0][0])
      }
    ],
    d => {
      setTimeout(() => {
        if (d.k === 'pack')
          form(
            'Elige el pack',
            [
              {
                k: 'id',
                l: 'Pack (precio de 1 unidad)',
                o: S.packs.map(k => [k.id, k.nombre + ' · ' + f(packTot(k))]),
                v: p.pz && p.pz.id
              }
            ],
            x => {
              guarda({ k: 'pack', id: +x.id });
            }
          );
        else if (d.k === 'stk')
          form(
            'Material del almacén',
            [
              {
                k: 'id',
                l: 'Material (escribe para buscar)',
                b: S.stock.map(s => [s.id, s.nombre + ' · ' + f(s.precioVenta)])
              }
            ],
            x => {
              guarda({ k: 'stk', id: +x.id });
            }
          );
        else if (d.k === 'h')
          form(
            'Precio de la hora',
            [
              {
                k: 'ph',
                l: '€ por hora sin IVA',
                t: 'number',
                v: p.pz && p.pz.k === 'h' ? p.pz.ph : S.emp.tarifa,
                r: 1
              }
            ],
            x => {
              guarda({ k: 'h', ph: +x.ph || 0 });
            }
          );
        else
          form(
            'Precio fijo',
            [
              {
                k: 'pv',
                l: '€ por ' + u + ' sin IVA',
                t: 'number',
                v: p.pz && p.pz.k === 'pv' ? p.pz.pv : '',
                r: 1
              }
            ],
            x => {
              guarda({ k: 'pv', pv: +x.pv || 0 });
            }
          );
      }, 0);
    }
  );
}
/* ---- pasar la checklist a un presupuesto ---- */
function clPres(rid) {
  const r = S.clr.find(x => x.id == rid),
    Q = r.pasos.filter(p => p.t === 'cant' && clNum(p.val) > 0);
  if (!Q.length) return toast('Pon alguna cantidad antes de crear el presupuesto', 1);
  let p =
    S.pres.find(x => x.id == r.pres) ||
    (r.link && r.link.k === 'pres' ? S.pres.find(x => x.id == r.link.id) : null);
  if (p && p.estado !== 'Pendiente') p = null;
  const sin = Q.filter(q => clPu(clPzOf(q)) == null).length;
  ask(
    (p
      ? `Se ponen las partidas de esta checklist en el presupuesto ${p.num ? 'P' + p.num + ' ' : ''}de ${p.cliente} (si ya las habías pasado, se cambian por las de ahora; las que cambiaste a mano con el ✏️ se respetan).`
      : 'Se crea un presupuesto nuevo con estas partidas.') +
      (sin ? `\n\n${sin} partida(s) no tienen precio: irán a 0 € y las puedes cambiar después.` : '') +
      '\n\n¿Seguir?',
    () => clPresHacer(r, p)
  );
}
function clPresHacer(r, p, solo) {
  const cf = k => {
    const s = r.pasos.find(x => x.cf === k);
    return s ? String(s.val || '').trim() : '';
  };
  if (!p) {
    p = {
      id: uid(),
      num: nextNum(),
      estado: 'Pendiente',
      fecha: hoy(),
      horas: 0,
      ph: S.emp.tarifa,
      otros: 0,
      lin: [],
      hl: [],
      gl: [],
      trs: [],
      cliente: cf('cliente') || r.cli || 'Cliente',
      desc: [r.dsc, cf('desc')].filter(Boolean).join(' · '),
      tel: cf('tel'),
      mail: cf('mail'),
      dir: cf('dir') || r.dir || '',
      nif: cf('nif'),
      iva: S.emp.iva,
      dto: 0,
      val: cond().val
    };
    S.pres.push(p);
  } else {
    ['tel', 'mail', 'dir', 'nif'].forEach(k => {
      if (!p[k] && cf(k)) p[k] = cf(k);
    });
    if (!p.desc) p.desc = [r.dsc, cf('desc')].filter(Boolean).join(' · ');
  }
  const iv = clNum(cf('iva'));
  if (iv != null) p.iva = iv;
  const an = clNum(cf('ant'));
  if (an != null) p.ant = Math.min(100, Math.max(0, an));
  const va = clNum(cf('val'));
  if (va > 0) p.val = Math.round(va);
  ['lin', 'hl', 'gl'].forEach(k => (p[k] = (p[k] || []).filter(l => l.ckr != r.id || l.mano)));
  p.trs = p.trs || [];
  let sec = '';
  const L = [];
  r.pasos.forEach(s => {
    if (s.t === 'sec') sec = s.txt;
    else if (s.t === 'cant' && clNum(s.val) > 0) L.push([s, sec]);
  });
  for (const [s, tr] of L) {
    if (!p.trs.includes(tr)) p.trs.push(tr);
    const q = clNum(s.val),
      pz = clPzOf(s);
    const lin = o => {
      if (
        p.lin.some(
          l => l.ckr == r.id && l.mano && l.tr === tr && l.k0 === (o.mid != null ? 'm' + o.mid : 'c' + o.con)
        )
      )
        return;
      const e = p.lin.find(
        l =>
          l.ckr == r.id &&
          !l.mano &&
          l.tr === tr &&
          (o.mid != null ? l.mid == o.mid : l.mid == null && l.con === o.con && l.pv == o.pv)
      );
      if (e) e.cant = r2(e.cant + o.cant);
      else p.lin.push({ ...o, tr, ckr: r.id });
    };
    const hor = (h, ph) => {
      if (p.hl.some(l => l.ckr == r.id && l.mano && l.tr === tr && l.k0 === 'h' + s.txt)) return;
      const e = p.hl.find(l => l.ckr == r.id && !l.mano && l.tr === tr && l.con === s.txt && l.ph == ph);
      if (e) e.h = r2(e.h + h);
      else p.hl.push({ h, ph, con: s.txt, tr, ckr: r.id });
    };
    const dsp = (c, pu) => {
      if (p.gl.some(l => l.ckr == r.id && l.mano && l.tr === tr && l.k0 === 'd' + s.txt)) return;
      const u = s.u === 'km' ? 'km' : 'viaje',
        e = p.gl.find(
          l => l.ckr == r.id && !l.mano && l.desp && l.tr === tr && l.con === s.txt && l.pu == pu
        );
      if (e) {
        e.cant = r2(e.cant + c);
        e.imp = r2(e.cant * e.pu);
      } else p.gl.push({ con: s.txt, desp: 1, u, cant: c, pu, imp: r2(c * pu), tr, ckr: r.id });
    };
    if (clDesp(s) && (!pz || pz.k === 'pv')) {
      dsp(q, pz ? +pz.pv || 0 : 0);
      continue;
    }
    const pk = pz && pz.k === 'pack' ? S.packs.find(x => x.id == pz.id) : null,
      st = pz && pz.k === 'stk' ? stk(pz.id) : null;
    if (pz && pz.k === 'h') hor(q, +pz.ph || 0);
    else if (pz && pz.k === 'pv') lin({ con: s.txt, cant: q, pv: +pz.pv || 0 });
    else if (st) lin({ mid: st.id, cant: q, pv: st.precioVenta, nom: st.nombre });
    else if (pk)
      pk.items.forEach(it => {
        const c = r2(it.cant * q);
        if (pkH(it)) hor(c, pkPv(it));
        else if (it.mid != null) {
          const m = stk(it.mid);
          if (m) lin({ mid: m.id, cant: c, pv: m.precioVenta, nom: m.nombre });
        } else lin({ con: it.con, cant: c, pv: it.pv || 0 });
      });
    else lin({ con: s.txt, cant: q, pv: 0 });
  }
  syncP(p);
  r.pres = p.id;
  if (solo) return;
  tab = p.rep ? 'rpres' : 'pres';
  PRA.add(p.id);
  window.scrollTo(0, 0);
  toast('Presupuesto ' + (p.num ? 'P' + p.num + ' ' : '') + 'creado. Desde aquí lo descargas o lo envías');
  setTimeout(() => pdfPres(p.id), 0);
}
/* si la checklist ya tiene su presupuesto (pendiente), cada cambio de cantidad, precio o datos se pasa solo */
function clSync(r) {
  if (!r || !r.pres) return;
  const p = S.pres.find(x => x.id == r.pres);
  if (!p || p.estado !== 'Pendiente') return;
  clPresHacer(r, p, 1);
}
/* ---- usar, datos, terminar ---- */
function usarCl(mid, lk) {
  const m = S.clm.find(x => x.id == mid);
  const mk = (cli, dir, link, pre) => {
    const r = {
      id: uid(),
      mid: m.id,
      nombre: m.nombre,
      pdf: !!m.pdf,
      ...(m.t ? { t: m.t } : {}),
      ...(m.par ? { par: m.par } : {}),
      ...(m.dsc ? { dsc: m.dsc } : {}),
      ...(m.lb ? { lb: m.lb } : {}),
      cli,
      dir,
      f: hoy(),
      estado: 'curso',
      obs: '',
      link: link || null,
      pasos: m.pasos.map(p => ({
        ...JSON.parse(JSON.stringify(p)),
        id: uid(),
        sid: p.id,
        ok: false,
        st: '',
        val: p.cf && pre && pre[p.cf] ? String(pre[p.cf]) : ''
      }))
    };
    if (link && link.k === 'pres') r.pres = link.id;
    if (m.t === 'mont' && link && link.k !== 'maq' && typeof clTraer === 'function') clTraer(r, link);
    S.clr.push(r);
    clBack = link && tab !== 'chk' ? { tab, n: NM[tab] || 'Volver' } : null;
    clOpen = r.id;
    clv = 'curso';
    tab = 'chk';
    save();
    render();
    window.scrollTo(0, 0);
  };
  if (lk) {
    const it =
      lk.k === 'obra'
        ? obra(lk.id)
        : lk.k === 'maq'
          ? S.maq.find(x => x.id == lk.id)
          : S.pres.find(x => x.id == lk.id);
    const cli =
      lk.k === 'obra'
        ? it.nombre + (it.desc ? ' · ' + it.desc : '')
        : lk.k === 'maq'
          ? (it.cli || 'Máquina propia') + ' · ' + mqN(it)
          : it.cliente + (it.desc ? ' · ' + it.desc : '');
    const pre =
      lk.k === 'maq'
        ? { cliente: it.cli || '' }
        : {
            cliente: lk.k === 'obra' ? it.nombre : it.cliente,
            tel: it.tel,
            mail: it.mail,
            dir: it.dir,
            nif: it.nif
          };
    return mk(cli, it.dir || '', lk, pre);
  }
  /* las que son solo para ti (furgoneta, seguridad, primera visita) no piden cliente */
  if (m.solo) return mk('', '', null, {});
  form(
    'Usar: ' + m.nombre,
    [
      { k: 'cli', l: 'Cliente / obra', r: 1 },
      { k: 'dir', l: 'Dirección' }
    ],
    d => {
      mk(d.cli, d.dir, null, { cliente: d.cli, dir: d.dir });
    }
  );
}
const usarClSel = (k, id) => {
  if (!S.clm.length) return toast('Primero crea un modelo en Checklists', 1);
  form('Elegir checklist', [{ k: 'm', l: 'Modelo', o: S.clm.map(m => [m.id, m.nombre]) }], d => {
    usarCl(+d.m, { k, id });
  });
};
const fClDatos = rid => {
  const r = S.clr.find(x => x.id == rid);
  form(
    'Datos del checklist',
    [
      { k: 'cli', l: 'Cliente / obra', v: r.cli },
      { k: 'dir', l: 'Dirección', v: r.dir },
      { k: 'f', l: 'Fecha', t: 'date', v: r.f },
      { k: 'obs', l: 'Observaciones generales (salen en el PDF)', v: r.obs }
    ],
    d => {
      Object.assign(r, { cli: d.cli, dir: d.dir, f: d.f, obs: d.obs });
    }
  );
};
const clFin = rid => {
  const r = S.clr.find(x => x.id == rid),
    [d, t] = clProg(r);
  ask(
    d < t ? `Quedan ${t - d} puntos sin completar. ¿Terminar igualmente?` : '¿Marcar como terminado?',
    () => {
      r.estado = 'hecha';
      r.ff = hoy();
      clOpen = null;
      clv = 'hecha';
    }
  );
};
const clReab = rid => {
  const r = S.clr.find(x => x.id == rid);
  r.estado = 'curso';
  clv = 'curso';
};
const clReset = rid =>
  ask('¿Desmarcar todo y borrar lo apuntado?', () => {
    S.clr
      .find(x => x.id == rid)
      .pasos.forEach(p => {
        p.ok = false;
        p.st = '';
        delete p.gr;
        delete p.fix;
        if (!p.cf) p.val = '';
      });
  });
/* borrar una checklist: si pasó partidas a un presupuesto pendiente, pregunta si quitarlas también */
function clDel(rid) {
  const r = S.clr.find(x => x.id == rid);
  if (!r || !confirm('¿Borrar la checklist «' + r.nombre + '»?')) return;
  const p = r.pres && S.pres.find(x => x.id == r.pres),
    n = p ? ['lin', 'hl', 'gl'].reduce((a, k) => a + (p[k] || []).filter(l => l.ckr == r.id).length, 0) : 0;
  if (
    n &&
    p.estado === 'Pendiente' &&
    confirm(
      'Pasó ' +
        n +
        ' partida' +
        (n > 1 ? 's' : '') +
        ' al presupuesto P' +
        p.num +
        '. ¿Las quito también del presupuesto?\n\nAceptar = quitarlas · Cancelar = dejarlas'
    )
  ) {
    ['lin', 'hl', 'gl'].forEach(k => (p[k] = (p[k] || []).filter(l => l.ckr != r.id)));
    syncP(p);
  }
  S.clr = S.clr.filter(x => x.id != rid);
  const dentro = clOpen == rid;
  save();
  toast('Checklist borrada');
  if (dentro) clVolver();
  else render();
}
const clDup = mid => {
  const m = JSON.parse(JSON.stringify(S.clm.find(x => x.id == mid)));
  m.id = uid();
  m.nombre += ' (copia)';
  m.pasos.forEach(p => (p.id = uid()));
  S.clm.push(m);
  save();
  render();
};
const clDelMod = mid =>
  ask('¿Borrar este modelo? Los checklists ya creados no se pierden.', () => {
    S.clm = S.clm.filter(x => x.id != mid);
  });
const fClNew = () =>
  form(
    'Nuevo modelo de checklist',
    [
      { k: 'n', l: 'Nombre (ej: Revisión de nave industrial)', r: 1 },
      { k: 'c', l: 'Categoría (ej: Revisiones)' },
      {
        k: 'p',
        l: '¿Tiene informe para el cliente? (No si es solo para ti, como la furgoneta)',
        o: [
          ['1', 'Sí'],
          ['0', 'No']
        ],
        v: '1'
      }
    ],
    d => {
      const m = { id: uid(), nombre: d.n.trim(), cat: d.c.trim(), pdf: d.p === '1', pasos: [] };
      S.clm.push(m);
      setTimeout(() => fClEd(m.id), 0);
    }
  );
const CL_TIPOS = [
  ['check', 'Comprobación (Bien / Mal / No aplica)'],
  ['tarea', 'Tarea (Hecho / No aplica)'],
  ['dato', 'Dato a rellenar (se escribe a mano)'],
  ['sel', 'Elegir una opción'],
  ['medida', 'Medida (se anota un valor)'],
  ['cant', 'Cantidad para el presupuesto'],
  ['nota', 'Texto libre'],
  ['info', 'Texto de ayuda'],
  ['sec', 'Título de sección']
];
function fPaso(m, i, after) {
  const p = i != null ? m.pasos[i] : {};
  form(
    i != null ? 'Editar paso' : 'Nuevo paso',
    [
      { k: 't', l: 'Tipo', o: CL_TIPOS, v: p.t || 'check' },
      { k: 'txt', l: 'Texto', v: p.txt, r: 1 },
      { k: 'u', l: 'Unidad (medidas y cantidades: Ω, MΩ, V, mA, ms, m, ud, h...)', v: p.u },
      { k: 'ref', l: 'Valor de referencia o aclaración (opcional)', v: p.ref },
      { k: 'mn', l: 'Medida: valor mínimo correcto (opcional)', t: 'number', v: p.mn ?? '' },
      { k: 'mx', l: 'Medida: valor máximo correcto (opcional)', t: 'number', v: p.mx ?? '' },
      { k: 'ops', l: 'Elegir una opción: opciones separadas por /', v: (p.ops || []).join(' / ') },
      {
        k: 'yo',
        l: '¿Sale en el informe del cliente?',
        o: [
          ['', 'Lo normal para este tipo de paso'],
          ['0', '👤 Sí, sale en el informe'],
          ['1', '🔒 No, solo para mí']
        ],
        v: p.yo == null ? '' : String(p.yo)
      }
    ],
    d => {
      const x = { t: d.t, txt: d.txt.trim(), u: d.u.trim(), ref: d.ref.trim() },
        mn = clNum(d.mn),
        mx = clNum(d.mx),
        ops = String(d.ops || '')
          .split('/')
          .map(s => s.trim())
          .filter(Boolean);
      if (d.t === 'sel' && !ops.length) {
        toast('Escribe las opciones separadas por /', 1);
        return false;
      }
      const tgt = i != null ? m.pasos[i] : { id: uid() };
      Object.assign(tgt, x);
      delete tgt.mn;
      delete tgt.mx;
      delete tgt.ops;
      delete tgt.yo;
      if (d.yo !== '' && d.yo != null) tgt.yo = +d.yo;
      if (mn != null) tgt.mn = mn;
      if (mx != null) tgt.mx = mx;
      if (d.t === 'sel') tgt.ops = ops;
      if (i == null) m.pasos.push(tgt);
      after();
    }
  );
}
function fClEd(id) {
  const m = S.clm.find(x => x.id == id);
  if (!m) return;
  const o = document.createElement('div');
  o.className = 'ov';
  const sync = () => {
    const n = o.querySelector('#cn'),
      c = o.querySelector('#cc'),
      p = o.querySelector('#cp');
    if (n && n.value.trim()) m.nombre = n.value.trim();
    if (c) m.cat = c.value.trim();
    if (p) m.pdf = p.checked;
    save();
  };
  const ico = p =>
    ({ sec: '▸', medida: '📏', dato: '✍️', nota: '📝', sel: '🔘', cant: '🔢', tarea: '☑️', info: 'ℹ️' })[
      p.t
    ] || '✅';
  const det = p => {
    const a = [];
    if (p.u) a.push(p.u);
    if (p.ref) a.push('ref ' + p.ref);
    if (p.ops) a.push(p.ops.join(' / '));
    if (p.t === 'cant' && p.pz) a.push(clPzTxt(p.pz));
    return a.length ? ` <span class="m">(${esc(a.join(' · '))})</span>` : '';
  };
  const draw = () => {
    o.innerHTML = `<div class="box" style="max-width:560px"><div class="row"><b style="font-size:17px">✏️ Editar modelo</b><button type="button" class="btn p" data-a="ok">Hecho</button></div><label>Nombre</label><input id="cn" value="${esc(m.nombre)}"><label>Categoría</label><input id="cc" value="${esc(m.cat || '')}"><label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input id="cp" type="checkbox" ${m.pdf ? 'checked' : ''} style="width:20px;height:20px"> Tiene informe para el cliente</label><label>Pasos</label>
 ${m.pasos.map((p, i) => `<div class="ln" data-i="${i}" style="align-items:center"><span style="${p.t === 'sec' ? 'font-weight:700' : ''}">${ico(p)} ${esc(p.txt)}${det(p)}${p.t !== 'sec' && p.t !== 'info' && !clCli(p) ? ' 🔒' : ''}</span><span style="flex-shrink:0"><button type="button" class="btn" data-a="up" aria-label="Subir">↑</button><button type="button" class="btn" data-a="dn" aria-label="Bajar">↓</button><button type="button" class="btn" data-a="ed" aria-label="Editar">✏️</button><button type="button" class="btn ko" data-a="rm" aria-label="Quitar">✕</button></span></div>`).join('') || '<p class="m">Sin pasos todavía.</p>'}
 <button type="button" class="btn" data-a="add" style="width:100%;margin-top:10px">+ Paso</button></div>`;
  };
  o.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a,
      ln = b.closest('.ln'),
      i = ln ? +ln.dataset.i : -1;
    if (a === 'ok') {
      sync();
      o.remove();
      render();
    } else if (a === 'add') {
      sync();
      fPaso(m, null, draw);
    } else if (a === 'ed') {
      sync();
      fPaso(m, i, draw);
    } else if (a === 'rm') {
      sync();
      m.pasos.splice(i, 1);
      save();
      draw();
    } else if (a === 'up' && i > 0) {
      sync();
      [m.pasos[i - 1], m.pasos[i]] = [m.pasos[i], m.pasos[i - 1]];
      save();
      draw();
    } else if (a === 'dn' && i < m.pasos.length - 1) {
      sync();
      [m.pasos[i + 1], m.pasos[i]] = [m.pasos[i], m.pasos[i + 1]];
      save();
      draw();
    }
  };
  document.body.appendChild(o);
  draw();
}
/* ---- pantalla de la checklist ---- */
const clIn =
  'padding:8px;border-radius:8px;border:1px solid var(--b);background:var(--bg);color:var(--tx);font-size:16px';
const clBt = (on, cls, lab, js, lbl) =>
  `<button type="button" class="btn${on ? ' ' + cls : ''}" aria-pressed="${on}" ${lbl ? `aria-label="${esc(lbl)}"` : ''} style="min-height:42px;padding:6px 14px${on ? ';font-weight:700' : ''}" onclick="${js}">${lab}</button>`;
const clRef = p => (p.ref ? `<br><span class="m">${esc(p.ref)}</span>` : '');
const clBox = (x, st) =>
  `<div style="padding:10px 0;border-bottom:1px solid var(--b)${st === 'na' ? ';opacity:.6' : ''}">${x}</div>`;
function clPaso0(r, p) {
  const st = clSt(p),
    A = v => `clSet(${r.id},${p.id},'${v}')`,
    lb = r.lb || ['Bien', 'Mal'];
  if (p.t === 'sec') return `<div class="m" style="margin:16px 0 2px"><b>${esc(p.txt)}</b></div>`;
  if (p.t === 'info') return `<p class="m" style="margin:4px 0;font-size:13px">ℹ️ ${esc(p.txt)}</p>`;
  if (p.t === 'check')
    return clBox(
      `<div>${esc(p.txt)}${clRef(p)}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${clBt(st === 'ok', 'ok', '✓ ' + lb[0], A('ok'), p.txt + ': ' + lb[0])}${clBt(st === 'mal', 'ko', '✗ ' + lb[1], A('mal'), p.txt + ': ' + lb[1])}${clBt(st === 'na', 'p', 'No aplica', A('na'), p.txt + ': no aplica')}</div>${st === 'mal' ? `<input type="text" value="${esc(p.val || '')}" onchange="clVal(${r.id},${p.id},this.value)" aria-label="Qué está mal: ${esc(p.txt)}" placeholder="¿Qué está mal? (sale en el informe)" style="width:100%;margin-top:8px;box-sizing:border-box;${clIn}">` : ''}`,
      st
    );
  if (p.t === 'tarea')
    return clBox(
      `<div style="${st === 'ok' ? 'text-decoration:line-through;color:var(--m)' : ''}">${esc(p.txt)}${clRef(p)}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${clBt(st === 'ok', 'ok', '✓ Hecho', A('ok'), p.txt + ': hecho')}${clBt(st === 'na', 'p', 'No aplica', A('na'), p.txt + ': no aplica')}</div>${st === 'na' && p.pp ? `<input type="text" value="${esc(p.val || '')}" onchange="clVal(${r.id},${p.id},this.value)" aria-label="Por qué no se hizo: ${esc(p.txt)}" placeholder="¿Por qué? (no se hizo, se cambió, va aparte…)" style="width:100%;margin-top:8px;box-sizing:border-box;${clIn}">` : ''}`,
      st
    );
  if (p.t === 'dato')
    return clBox(
      `<div>${esc(p.txt)}${clRef(p)}</div><input type="text" value="${esc(p.val || '')}" onchange="clVal(${r.id},${p.id},this.value)" aria-label="${esc(p.txt)}" placeholder="Escribe aquí…" style="width:100%;margin-top:6px;box-sizing:border-box;${clIn}">`
    );
  if (p.t === 'sel')
    return clBox(
      `<div>${esc(p.txt)}${clRef(p)}</div><select onchange="clValR(${r.id},${p.id},this.value)" aria-label="${esc(p.txt)}" style="width:100%;margin-top:6px;box-sizing:border-box;${clIn}"><option value="">— Elegir —</option>${(p.ops || []).map(o => `<option${o === p.val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
    );
  if (p.t === 'medida') {
    const v = st === 'na' ? '' : clMv(p);
    return clBox(
      `<div>${esc(p.txt)}${clRef(p)}</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px"><input type="text" inputmode="decimal" value="${esc(p.val || '')}" onchange="clValR(${r.id},${p.id},this.value)" aria-label="${esc(p.txt)}" ${st === 'na' ? 'disabled' : ''} style="width:96px;text-align:right;${clIn}"><span class="m">${esc(p.u)}</span>${v === 'ok' ? '<span class="tag" style="color:#34d399">✓ Correcto</span>' : v === 'mal' ? '<span class="tag" style="color:#fb7185">✗ Fuera de rango</span>' : ''}${p.ref || p.mn != null || p.mx != null || st === 'na' ? `<span style="margin-left:auto">${clBt(st === 'na', 'p', 'No aplica', A('na'), p.txt + ': no aplica')}</span>` : ''}</div>`,
      st
    );
  }
  if (p.t === 'cant') {
    const q = clNum(p.val) || 0,
      pz = clPzOf(p),
      pu = clPu(pz),
      u = p.u || 'ud';
    return clBox(`<div style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span>${esc(p.txt)}${clRef(p)}</span><span style="display:flex;gap:4px;align-items:center;flex-shrink:0"><button type="button" class="btn" aria-label="Quitar uno: ${esc(p.txt)}" style="${cBtn}" onclick="clQ(${r.id},${p.id},-1)">−</button><input type="number" inputmode="decimal" step="any" min="0" value="${q || ''}" placeholder="0" aria-label="Cantidad: ${esc(p.txt)}" style="${cInp}" onchange="clQv(${r.id},${p.id},this.value)"><button type="button" class="btn p" aria-label="Añadir uno: ${esc(p.txt)}" style="${cBtn}" onclick="clQ(${r.id},${p.id},1)">+</button><span class="m" style="min-width:30px">${esc(u)}</span></span></div>
  <div class="m" style="margin-top:4px;font-size:13px">${pu != null ? `💶 ${f(pu)}/${esc(u)} · ${esc(clPzTxt(pz))}${q > 0 ? ` · <b style="color:var(--tx)">${f(r2(q * pu))}</b>` : ''}` : 'Sin precio'} · <button type="button" class="lnk" onclick="clPz(${r.id},${p.id})">${pu != null ? 'cambiar precio' : 'poner precio'}</button></div>`);
  }
  return clBox(
    `<div class="m">${esc(p.txt)}</div><textarea rows="2" onchange="clVal(${r.id},${p.id},this.value)" aria-label="${esc(p.txt)}" style="width:100%;margin-top:4px;box-sizing:border-box;${clIn}">${esc(p.val || '')}</textarea>`
  );
}
/* cada paso con su 👤/🔒, y lo que está mal con su gravedad */
function clPaso(r, p) {
  const h = clPaso0(r, p);
  if (p.t === 'sec' || p.t === 'info') return h;
  const inf = clConInf(r),
    lab = esc(p.txt),
    i = h.indexOf(lab);
  let x =
    i < 0
      ? h
      : h.slice(0, i + lab.length) + (inf ? clCliBt(r, p) : '') + clFotBt(r, p) + h.slice(i + lab.length);
  const st = clSt(p),
    mal =
      inf && ((p.t === 'check' && st === 'mal') || (p.t === 'medida' && st !== 'na' && clMv(p) === 'mal')),
    sinF = !clFotos(r, p.id).length;
  const extra =
    (mal ? clDefBox(r, p) : '') +
    (mal && sinF && clCli(p)
      ? `<button type="button" class="btn" style="margin-top:6px;min-height:40px" onclick="clFoto(${r.id},${p.id},1)">📷 Foto del defecto</button>`
      : '') +
    clFotRow(r, p);
  if (extra) x = x.replace(/<\/div>$/, extra + '</div>');
  return x;
}
function rClRun(r) {
  setTimeout(() => clFotCargar(document.getElementById('m')), 0);
  const [dn, tt] = clProg(r),
    hecha = r.estado === 'hecha',
    mal = clMal(r),
    hasQ = r.pasos.some(p => p.t === 'cant'),
    tot = hasQ ? clTot(r) : 0,
    pr = r.pres && S.pres.find(x => x.id == r.pres);
  if (pr && pr.estado === 'Pendiente' && (r.sync || 0) < 2) {
    clSync(r);
    r.sync = 2;
    delete r.sync1;
    save();
  }
  const presBtn = hasQ
    ? `<div class="card"><div class="row"><span><b>Total estimado</b><br><span class="m">sin IVA · ${r.pasos.filter(p => p.t === 'cant' && clNum(p.val) > 0).length} partidas</span></span><b style="color:#10b981;font-size:18px">${f(tot)}</b></div><button class="btn p" style="width:100%;margin-top:10px;min-height:48px" onclick="clPres(${r.id})">📝 ${pr && pr.estado === 'Pendiente' ? 'Actualizar el presupuesto' + (pr.num ? ' P' + esc(pr.num) : '') : 'Crear el presupuesto'}</button>${pr ? `<div class="m" style="margin-top:12px">Presupuesto${pr.num ? ' P' + esc(pr.num) : ''} · ${esc(pr.estado)} · ${f(pbase(pr))} sin IVA</div><div class="bg2" style="margin-top:6px"><button class="btn ok" onclick="pdfPres(${pr.id})">📄 PDF del presupuesto</button>${pr.estado === 'Pendiente' && typeof enlEnviar === 'function' ? `<button class="btn" onclick="enlEnviar(${pr.id})">🔗 Enviar enlace</button>` : ''}<button class="btn" onclick="clBack=null;clOpen=null;tab='${pr.rep ? 'rpres' : 'pres'}';PRA.add(${pr.id});render();window.scrollTo(0,0)">Ver el presupuesto</button></div>` : ''}</div>`
    : '';
  const bk = clBack && NM[clBack.tab] ? clBack : null;
  return `<div class="row"><button class="btn" onclick="clVolver()">← ${bk ? esc(bk.n) : 'Checklists'}</button><span style="display:flex;gap:6px">${clConInf(r) ? `<button class="btn ok" onclick="clPdf(${r.id})">📄 PDF</button>` : ''}<button class="btn ko" aria-label="Borrar checklist" onclick="clDel(${r.id})">🗑️</button></span></div>
 <div class="card" style="margin-top:10px"><b>${esc(r.nombre)}</b>${hecha ? ' <span class="tag" style="color:#34d399">Terminado</span>' : ''}<br><span class="m">${esc(r.cli || '—')}${r.dir ? ' · ' + esc(r.dir) : ''} · ${esc(fD(r.f))}</span>${r.obs ? `<p class="m" style="margin:6px 0 0">${esc(r.obs)}</p>` : ''}<div class="bar"><i id="clb" style="width:${tt ? Math.round((dn / tt) * 100) : 0}%"></i></div><span class="m" id="clt">${dn}/${tt} completados</span>${mal.length ? ` <span class="tag" style="color:#fb7185">⚠️ ${mal.length} mal</span>` : ''}${hasQ && tot ? ` <span class="tag">💶 ${f(tot)}</span>` : ''}<div style="margin-top:8px"><button class="btn" onclick="fClDatos(${r.id})">✏️ Datos</button></div>${hasQ ? (pr && pr.estado === 'Pendiente' ? `<div style="margin-top:10px;padding:10px;border-radius:10px;background:var(--bg)"><span class="m">📝 Va al presupuesto${pr.num ? ' <b>P' + esc(pr.num) + '</b>' : ''} (${f(pbase(pr))} sin IVA). Se actualiza solo al cambiar cantidades o precios.</span><div class="bg2" style="margin-top:8px"><button class="btn ok" onclick="pdfPres(${pr.id})">📄 PDF del presupuesto</button><button class="btn" onclick="clBack=null;clOpen=null;tab='${pr.rep ? 'rpres' : 'pres'}';PRA.add(${pr.id});render();window.scrollTo(0,0)">Ver el presupuesto</button></div></div>` : `<button class="btn p" style="width:100%;margin-top:10px" onclick="clPres(${r.id})">📝 Crear el presupuesto${tot ? ' (' + f(tot) + ')' : ''}</button>`) : ''}</div>
 <div class="card">${clConInf(r) ? '<p class="m" style="font-size:12px;margin:0 0 4px">👤 sale en el informe del cliente · 🔒 solo para ti (toca el icono para cambiarlo)</p>' : ''}${r.pasos.map(p => clPaso(r, p)).join('')}</div>${typeof clPpRes === 'function' ? clPpRes(r) : ''}${presBtn}${clConInf(r) ? clInfCard(r) : ''}
 <div class="acts">${hecha ? `<button class="btn" onclick="clReab(${r.id})">↩️ Reabrir</button>` : `<button class="btn ok" onclick="clFin(${r.id})">✅ Terminar checklist</button>`}<button class="btn" onclick="clReset(${r.id})">Desmarcar todo</button><div style="text-align:center"><button class="lnk" onclick="clDel(${r.id})">Borrar checklist</button></div></div>`;
}
function rChkTab() {
  if (clOpen) {
    const r = S.clr.find(x => x.id == clOpen);
    if (r) return rClRun(r);
    clOpen = null;
  }
  const T3 = [
    ['curso', 'En curso'],
    ['hecha', 'Terminados'],
    ['mod', 'Modelos']
  ];
  const head = `<div class="row"><h3>Checklists</h3>${clv === 'mod' ? '<button class="btn p" onclick="fClNew()">+ Modelo</button>' : ''}</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${T3.map(([k, n]) => `<button class="btn${k === clv ? ' p' : ''}" onclick="clv='${k}';render()">${n}${k === 'mod' ? ' · ' + S.clm.length : ' · ' + S.clr.filter(r => r.estado === k).length}</button>`).join('')}</div>${bx('chk', 'Buscar checklist, cliente o modelo...')}`;
  if (clv === 'mod') {
    const ci = c => (CL_CATS.includes(c) ? CL_CATS.indexOf(c) : c === 'Para ti' ? 99 : 50),
      cats = [...new Set(S.clm.map(m => m.cat || 'Sin categoría'))].sort(
        (a, b) => ci(a) - ci(b) || a.localeCompare(b)
      );
    return (
      head +
      (cats
        .map(
          c =>
            `<div class="sec">${esc(c)}</div>` +
            S.clm
              .filter(m => (m.cat || 'Sin categoría') === c)
              .map(
                m =>
                  `<div class="card" data-s="${esc(norm(m.nombre + ' ' + (m.cat || '')))}"><b>${esc(m.nombre)}</b><br><span class="m">${[CL_PAPEL[m.t] || '', m.pasos.filter(p => p.t !== 'sec' && p.t !== 'info').length + ' pasos', m.pasos.some(p => p.t === 'cant') ? '📝 crea presupuesto' : '', m.pdf ? '📄 informe para el cliente' : m.solo ? '' : m.t ? '' : '🔒 sin informe'].filter(Boolean).join(' · ')}</span><div class="acts"><div class="row"><span><button class="btn ok" onclick="usarCl(${m.id})">▶ Usar</button><button class="btn" onclick="fClEd(${m.id})">✏️ Editar</button><button class="btn" onclick="clDup(${m.id})">Duplicar</button></span></div><div style="text-align:center"><button class="lnk" onclick="clDelMod(${m.id})">Borrar modelo</button></div></div></div>`
              )
              .join('')
        )
        .join('') || '<p class="m">No hay modelos. Crea uno con «+ Modelo».</p>')
    );
  }
  return (
    head +
    (S.clr
      .filter(r => r.estado === clv)
      .sort((a, b) => b.f.localeCompare(a.f))
      .map(r => {
        const [d, t] = clProg(r),
          ml = clMal(r).length;
        return `<div class="card" data-s="${esc(norm([r.nombre, r.cli, r.dir].join(' ')))}" style="cursor:pointer" onclick="clOpen=${r.id};render();window.scrollTo(0,0)"><div class="row"><div><b>${esc(r.nombre)}</b><br><span class="m">${esc(r.cli || '—')} · ${esc(fD(r.f))}</span></div><span>${ml ? `<span class="tag" style="color:#fb7185">⚠️ ${ml}</span> ` : ''}<span class="tag">${d}/${t}</span> <button class="btn ko" aria-label="Borrar ${esc(r.nombre)}" onclick="event.stopPropagation();clDel(${r.id})">🗑️</button></span></div><div class="bar"><i style="width:${t ? Math.round((d / t) * 100) : 0}%"></i></div></div>`;
      })
      .join('') ||
      `<p class="m">${clv === 'curso' ? 'No hay checklists en curso. Entra en «Modelos» y pulsa «Usar».' : 'Aún no hay checklists terminados.'}</p>`)
  );
}
