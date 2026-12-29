# ControlObras

App para electricista autónomo: presupuestos, obras, facturas, cobros, stock, agenda, reparaciones y partes.
Es una **PWA sin dependencias**: HTML, CSS y JavaScript normales, sin compilar. Los datos se guardan
solo en el dispositivo (IndexedDB) y se mueven con las copias de seguridad (JSON).

En línea: https://controlobras-app.netlify.app

## Carpetas

```
index.html            Estructura de la página. Carga css/app.css y los js/NN-*.js en orden.
ver.html              Página pública de los enlaces (el cliente ve/acepta el presupuesto o firma el parte). Usa js/ver.js.
manifest.webmanifest  Nombre, colores e iconos de la app instalada.
sw.js                 Service worker: guarda la app para usarla sin conexión y avisa de versiones nuevas.
css/app.css           Todos los estilos (tema oscuro y claro, documentos, impresión).
icons/                Iconos de la app.
js/tema.js            Tema claro/oscuro antes de pintar y aviso de errores en pantalla.
js/00-version.js      Versión (la pone tools/release.py).
js/01-nucleo.js       Estado S, DEF() (datos vacíos), r2/f (dinero), formularios, migración de datos antiguos.
js/02-calculos.js     ★ Líneas y totales de presupuestos y obras (lines, pbase, budLines, autoLines, otot).
js/03-presupuestos.js Presupuestos: crear, líneas, trabajos, aceptar (crea la obra), rechazar.
js/04-documentos.js   Documento HTML de presupuesto/factura (docHtml) y pantalla de envío.
js/05-obras.js        Obras: formularios de materiales, horas, gastos y cobros.
js/06-facturas.js     ★ Facturas: numeración, emisión congelada, rectificativas, líneas de factura, tarjeta de obra.
js/07…/27…            Resto de pantallas (stock, balance, agenda, máquinas, checklists, partes, PWA…), una por archivo.
js/28-sync.js         Sincronización con Firebase (ver abajo).
js/30-condiciones.js  Condiciones del presupuesto (validez desde el envío, anticipo, plazo) y seguimiento.
js/31-anticipos.js    ★ Facturas de anticipo y lo pendiente de cobro por factura (docsO).
js/32-enlaces.js      Enlaces públicos: crear/actualizar, vistas, aceptación y firma a distancia.
js/33-cuadros.js      Instalación eléctrica de cada obra: abre cuadros.html a pantalla completa (ver abajo).
cuadros.html          App de cuadros eléctricos (cuadro, unifilar, planta, REBT, memoria, CIE, verificaciones, PDF).
                      Funciona sola o integrada con ?embed=1. Se edita aparte y se copia aquí tal cual.
js/39-arranque.js     render() y arranque. Va siempre el último.
js/ver.js             Lógica de ver.html (sin SDK: API REST de Firestore).
tests/                Pruebas automáticas (npm test).
tools/release.py      Prepara y publica una versión nueva.
tools/entregar.py     Versión + HTML de un solo archivo + Zip del proyecto, en un paso.
```

Los archivos `js/` son scripts normales que comparten el ámbito global (los botones usan `onclick="fFac(5)"`).
Por eso **el orden importa**: un archivo puede usar en sus funciones lo que define otro, pero el código
que se ejecuta al cargar (fuera de funciones) solo puede usar lo de archivos anteriores.
Para añadir un archivo, ponle número (`js/33-algo.js`, antes del 39) y ejecuta `tools/release.py`: lo añade solo.

## Datos (`S`)

| Clave | Qué guarda |
|---|---|
| `emp` | Empresa: nombre, NIF, dirección, IBAN, tarifa, IVA, IRPF, logo. `cond` = condiciones de presupuesto `{val, aviso, ant, plazo, extra}` |
| `pres` | Presupuestos. `lin` materiales (con `pv` y `nom` fijados al añadir), `hl` horas, `gl` otros gastos, `trs` trabajos. `val` días de validez, `ant` % de anticipo, `env` fecha de envío (desde ahí cuenta la validez), `seg` última vez que se preguntó, `lnk` token del enlace público, `accRem` aceptado por el cliente desde el enlace |
| `obras` | Obras y reparaciones. `pres>0` = por presupuesto; `0` = por administración. `fac` = factura vigente con `snap` (contenido congelado); `facH` = facturas anuladas con su rectificativa; `ants` = facturas de anticipo (`rect` si se anuló); `antP` = % de anticipo acordado. `mvFac` {material: cantidad} = lo gastado de más que ya pasaste a la factura (`js/36-material-vs.js`: gastado frente a presupuestado; al aceptar un presupuesto el almacén no se toca) |
| `fr` | **Registro de facturas emitidas** (F y R; `ant:1` = factura de anticipo). Nunca se borra; sale en el CSV y en el Balance |
| `fcn` | Último número de cada serie de facturas (`F2026`, `R2026`) |
| `cn` | Último número de presupuesto por año |
| `horas`, `mats`, `gobra`, `dobra` | Horas, materiales, gastos y desplazamientos de cada obra (`obra` = id) |
| `stock`, `packs`, `herr`, `gen` | Almacén, packs de materiales, herramientas, gastos generales |
| `age` | Agenda. Cada cita: `f` día, `hora` y `hf` (desde y hasta), `todo` (todo el día), `ff` último día si dura varios, `cli` y `tel` (para quién es), `dir`, `obra`, `parte` (orden de trabajo), `rep`, `nota`. En Google Calendar va con su horario y todo en la descripción (`calAgEv` en `js/32-calendario.js`) |
| `maq` | Máquinas (reparaciones y compra-venta) |
| `emc` | Empresas que te contratan por horas: `ph` hora pactada, `phx` hora extra/festivo, `dsp` desplazamiento por día, `plazo` días de pago, `irpf`. Sus horas van a una obra por administración por mes (`o.emc`, `o.mes`); el parte mensual es un `pcl` con `dias` y `emo` |
| `fotos` | Fotos de obras (`k:"o"`), presupuestos (`k:"p"`) y checklists sin obra (`k:"c"`); las de un punto de checklist llevan `cl` y `pa`, con `r` (id), `f` fecha y hora, `tipo`, `nota`, `dev` (móvil donde se hizo) y `drv`/`dp`/`dkey` (archivo y carpeta en Drive). Las imágenes van aparte, en la base IndexedDB `controlobras-fotos` (`id:g` buena calidad hasta subirla, `id:v` para ver, `id:t` miniatura). Ver `js/32-fotos.js` |
| `gcal` | Avisos en Google Calendar: `id` del calendario «ControlObras» y `ev` {clave: [id del evento, huella]}. Qué se pasa y a qué hora, en `emp.gcal`. Ver `js/32-calendario.js` |
| `clm`, `clr` | Modelos de checklist y checklists hechas/en curso. `pdf` = tiene informe para el cliente. `t` = papel (`pres` 1️⃣ presupuesto, `mont` 2️⃣ montaje y verificación, `rev` revisión, `yo` solo para ti) y `par` = pareja (el presupuesto y el montaje del mismo trabajo; `def` = revisiones y su reparación de defectos); `solo` = no pide cliente. `clmV` 4 = modelos por parejas de la v69 (los de antes sin tocar se cambiaron guardando id y precios). Al empezar un montaje desde la obra se traen las partidas del presupuesto como tareas con `pp` (o los defectos a corregir) y `desde` = id del presupuesto; cada una lleva `imp` (lo que vale) y `ajFac` guarda las ya llevadas a la factura con «Ajustar la factura»; ver `js/23-pareja.js`. `clFhV` 1 = a lo marcado antes de la v70 se le puso la fecha de su checklist. Cada paso: `yo` (1 solo para ti, 0 sale al cliente; sin poner, según el tipo), y lo que está mal `gr` (g grave, l leve, r recomendación) y `fix` (qué hay que hacer). La checklist: `concl`, `prox` (años), `firma` del cliente e `inum` (nº de informe). Tu firma en `emp.firmaT`; contador `infN`. `presRep` = presupuesto de las reparaciones (sus partidas llevan `rep` y `def`). Fotos de un punto: en `fotos` con `cl` y `pa`. Ver `js/23-informe.js` y `js/23-reparar.js` |
| `partes`, `pcl` | Partes de trabajo internos y partes de conformidad para el cliente (`lnk` = enlace para firmar; `firma.rem` = firmado desde el enlace). Desde la v70 el parte sale solo de un día de la obra (`auto` = obra y día): checklist (los pasos guardan `fh`, el día en que se marcan), tareas de la obra (`fok`), diario y fotos. También `dsp` desplazamientos, `fin` (`ok` terminado, `pend` queda pendiente), `pend` lo que falta (pasa a tareas de la obra con `pcl`) y `fotos` (ids). Ver `js/26-partes-auto.js` |
| `partes` (órdenes) | Desde la v76, sin PDF: hoja para el móvil (`js/25-ordenes.js`). `ok` en `herr`/`mats` = cargado en la furgoneta. `env` {a, t, id, f, solo, txt, nv = veces abierta, vis = horas de apertura apuntadas} = a qué ayudante se mandó; `lnk` = enlace público tipo `ot` (lo ve el ayudante en `ver.html` y desde la v78 rellena ahí su parte: campo `rep` del documento público, que no se puede cambiar una vez que el dueño pone `repOk`) y `lnkH` = huella de lo publicado: al guardar, si la orden cambia, el enlace se actualiza solo. Los ayudantes (`ayud`) llevan `tel`. Desde la v78: `ay` = id del ayudante que la hace; `repV` = hora del último parte avisado; `cierre.rep` = cerrada al aceptar el parte del ayudante |
| `rep` (parte del ayudante, v79) | JSON en el documento público de la orden: `env` 0 = borrador (solo casillas de carga), 1 = enviado; `carga` {h, m} = nombres de herramientas y material que se lleva (pasan a `ok` en la orden y las herramientas a «En obra» con `lleva` {p, ay, q, f} y `ant` = dónde estaban); `pc` {cli, trab, fin, pend, obs} = parte para el cliente; `fir` = su firma. En la orden: `cargaH` y `repK` = huellas de lo ya recibido. Pantalla «Ayudantes» = pestaña `equipo` |
| `ayud` (página del ayudante) | v78, `js/25-equipo.js`: `lnk` = enlace público tipo `ay` (`ver.html#a=…`) con sus órdenes y el almacén (nombre y unidad, sin precios); `lnkH` = huella de lo publicado. Al aceptar su parte: horas al diario como suyas, material descontado, tareas hechas, orden cerrada y, si firmó el cliente, parte de conformidad firmado (`pcl`) |
| `lastBackup`, `lastBackupTs`, `bkSnz` | Última copia de seguridad y aviso aplazado |

Se guarda en IndexedDB una entrada por clave (solo las que cambian). `__meta` y `__prev`
(copia automática antes de restaurar) son internas.

## Reglas que no se deben romper

- **Dinero**: redondear siempre con `r2()` (medio céntimo hacia arriba, simétrico en negativos).
- **Facturas modificables (v83)**: todo se lee de `o.fac.snap` / `o.ants[i].snap`, que no cambian solos al tocar la obra. Se cambian con «✏️ Modificar factura» (`js/31-facturas-editar.js`): mismo número, `ver` = versiones anteriores, `mod` = fecha del cambio; un anticipo cambiado actualiza su descuento en la final. Solo se borra la última de la serie (`S.fcn` baja uno: el número se reutiliza, sin huecos). La rectificativa queda como opción. La app no es para presentar a Hacienda.
- **Numeración**: series propias sin huecos; fecha nunca anterior a la última ni futura.
- **Una obra con factura vigente (o de anticipo) no se borra.**
- **Anticipos**: van en la serie F. La factura final los descuenta (línea «Anticipo según factura…» en negativo).
  No se hacen anticipos después de la factura final, ni se rectifica un anticipo mientras exista la final.
  Los cobros de la obra se aplican a sus facturas por orden (`docsO`).

Todas tienen pruebas en `tests/dinero.test.js`.

## Sincronización entre dispositivos (Firebase)

`js/28-sync.js`. La app sigue guardando todo en el dispositivo y funciona sin conexión; además cada registro
(obra, presupuesto, factura, gasto…) es un documento en Firestore: `users/{uid}/d/{clave~id}` con
`{k, i, j (JSON), x (borrado), t, dev}`. Al guardar se envían solo los registros cambiados (se comparan
huellas de lo último sincronizado, guardadas en IndexedDB como `__sync`). Lo que llega de otro dispositivo
se aplica registro a registro. Si el mismo registro cambia en dos sitios, gana el último. Los borrados se
marcan para que no reaparezcan. Si dos dispositivos sin conexión emiten la misma numeración de factura,
la app avisa.

- Configuración: `js/00-config.js` (`FB_CONFIG`; `null` = desactivada). No es secreta.
- Seguridad: `firestore.rules` (cada usuario solo su carpeta). Se publica en la consola de Firebase.
- Librería: `js/vendor/firebase.js`, generada con esbuild del paquete npm `firebase`. Solo se carga si hay `FB_CONFIG`.
- Enlaces públicos: colección `pub/{token}` (token aleatorio de 24 caracteres). Las reglas dejan a cualquiera con el
  enlace leerlo, sumar 1 vista o 1 descarga y aceptar/firmar una sola vez dentro de la validez; el resto, solo el dueño.
  Las vistas no se guardan en `S` (solo en memoria, `PUB`). Si el cliente acepta, un único dispositivo del dueño crea
  la obra (lo reserva con una transacción en el campo `proc`). En los dispositivos donde se usa la app no cuentan las vistas.
- Claves que no se sincronizan (propias de cada dispositivo): `v`, `lastBackup`, `lastBackupTs`, `bkSnz`.

## Pruebas

```
npm test
```

Necesita Node 18+ y Playwright con Chromium (`npm i -D playwright && npx playwright install chromium` si no lo tienes).
- `tests/dinero.test.js`: presupuestos, obras, IVA/IRPF, facturas congeladas, numeración, rectificativas, cobros, migración.
- `tests/pantallas.test.js`: abre todas las pantallas y genera presupuesto, factura y PDF sin errores.
- `tests/pwa.test.js`: instalable, funciona sin conexión y todos los archivos están en la caché.
- `tests/sync.test.js` (`npm run test:sync`, necesita Java 21+): dos y tres dispositivos contra los emuladores de
  Firebase: alta, recepción, cambios en vivo, sin conexión en los dos, borrados, reapertura sin pisar datos,
  «usar los de la nube» y que otra cuenta no puede leer tus datos. Sin emuladores, estas pruebas se saltan.
- `tests/enlaces.test.js` (también con emuladores): enviar enlace, vistas y descargas, las del dueño no cuentan,
  reglas contra trampas, aceptación con dos dispositivos (una sola obra), caducado, rechazado y firma del parte.

## Formato del código

El código se formatea con Prettier (`.prettierrc.json`: líneas de 110, comillas simples).
Después de tocar `js/`:

```
npx -y prettier@3 --write "js/*.js"
```

El HTML de las pantallas va en plantillas `` `...` `` y esas líneas pueden quedar largas: Prettier no las parte
porque cambiaría el texto que sale en pantalla.

## Entregar una versión sin publicar

```
python3 tools/entregar.py v55
```

Pasa las pruebas, crea `dist/ControlObras-v55.zip` y deja en `../entrega/v55/` el HTML de un solo archivo
(`ControlObras-v55.html`, se abre sin internet) y `ControlObras-proyecto-v55.zip` (código + HTML + cuadros, para Drive).
No sube nada a Netlify.

## Publicar una versión nueva

```
python3 tools/release.py v31 --publicar
```

Sube la versión, rehace las listas de archivos, pasa las pruebas (si fallan, se para), crea
`dist/ControlObras-v30.zip` y lo publica en Netlify (necesita `NETLIFY_AUTH_TOKEN`).
Sin `--publicar`, solo crea el zip. En los móviles aparecerá «Hay una versión nueva → Actualizar».

## Instalación eléctrica (cuadros.html)

En la tarjeta de cada obra hay un bloque **⚡ Instalación eléctrica**. «Crear/Abrir instalación» abre
`cuadros.html?embed=1` en un iframe a pantalla completa (js/33-cuadros.js). Se hablan por `postMessage`:

| Mensaje | Sentido | Contenido |
|---|---|---|
| `cuadros:hola` | ControlObras → cuadros | al cargar el iframe |
| `cuadros:listo` | cuadros → ControlObras | la app está lista |
| `cuadros:abrir` | ControlObras → cuadros | `proyecto` (o null si es nueva), `datos` de la obra y la empresa, `plantillas` |
| `cuadros:cambio` | cuadros → ControlObras | `proyecto`, `resumen` (potencias, circuitos, avisos, verificaciones, kWp FV) y `material` |
| `cuadros:plantillas` | cuadros → ControlObras | lista de plantillas propias tras guardar o borrar una |

Datos: `S.cuad=[{id,obra,p,r,mat,t}]` (uno por obra) y `S.cuadTpl` (plantillas). Se sincronizan solos
como cualquier lista con `id`. El logo de la empresa no se guarda dentro del proyecto (se vuelve a poner al
abrir) para no pasar del límite de 1 MiB por documento de Firestore; si una instalación pasa de ~900 KB, avisa.
En modo integrado la app de cuadros no escribe sus proyectos en el navegador: todo queda en la obra.
«📦 Material a preparar» pasa la lista de materiales del cuadro a la lista de preparación de la obra.
Al borrar la obra se borra su instalación.

**Presupuestos.** El presupuesto también tiene su bloque ⚡ (registro con `pres` en lugar de `obra`). Al abrirlo
desde un presupuesto, ControlObras pide a la app la vista frontal del cuadro en JPEG (`cuadros:frontal`, y
`cuadros:frontal?` al pulsar «Volver») y la guarda en `fj`. Esa imagen, sin materiales, va al final del documento
del presupuesto (`presDoc` → `t.fr`), en el PDF (hoja aparte, `/Im2`) y en el enlace del cliente.
«📦 Material → presupuesto» mete el material del cuadro como líneas del presupuesto (marcadas con `cz`, se
sustituyen si se repite): lo vinculado al almacén con su precio de venta y descontándose del stock al aceptar.
Al aceptar (`cuadAcepta`), el registro pasa a la obra y se guarda en `base` lo presupuestado.

**Extras.** En la obra se compara la instalación con `base`: circuitos nuevos (por id) y puntos de la planta de
más (por tipo). «💶 Pasar extras a la factura» añade líneas a la factura personalizada (`o.fl`) marcadas con `cx`,
así no se pasan dos veces. Los precios usados se recuerdan en `S.cuadPx`.

**Almacén.** «📦 Material y almacén» compara cada material del cuadro con el stock: vínculo guardado en
`S.cuadVin` (clave descripción|referencia → `{mid, pv}`), o la referencia dentro del nombre del stock, o el
mismo nombre. Muestra lo que falta y saca la lista para pedirlo por WhatsApp o copiarla.

## v84
- **Facturas en Google Drive** (`js/32-facturas-drive.js`): con Drive conectado (⚙️ Fotos y Drive), cada factura (final, anticipo, rectificativa) se sube en PDF a `ControlObras › Facturas › año` al hacerla; al modificarla se actualiza el mismo archivo (Drive guarda versiones); al borrarla va a la papelera de Drive. En la factura: `drv` (id) y `drvH` (huella de lo subido). `showDoc` entrega el documento a `DOC_CAP` para sacar el PDF sin enseñarlo.
- **Partes sueltos del ayudante**: en su página, «📝 Nuevo parte para el cliente» (cliente/obra, horario, tipo, trabajo realizado, cómo queda, firma). Se guardan en el campo `pcs` del documento `pub` tipo `ay` (nueva regla en `firestore.rules`: hay que volver a publicarlas). En «Ayudantes» salen para «💾 Guardar» como parte para el cliente; el dueño apunta los guardados en `pcOk`.

## v88
- **Jornada del ayudante** (`js/25-jornadas.js`): en su página, «🕐 Apuntar mi día» (entrada, salida, descanso, dónde, nota) → campo `dias` del documento `pub` tipo `ay` (nueva regla: hay que volver a publicar `firestore.rules`). Se copian a `a.jor`. Lo que le cuenta para pagarle (`ayPagoDias`: cuenta, semana, mes) es su jornada si la apuntó; si no, las horas de sus partes. Si la jornada supera lo puesto en partes ese día (aceptados + enviados + sueltos), la diferencia es «tiempo sin parte»: aviso (toast, menú, tarjeta en Ayudantes, «🕐 Ver sus días»). Los partes sueltos guardados con obra ponen sus horas en la obra.

## v89
- **Día del ayudante**: solo horas (número), dónde ha estado (sus obras, nave, comprando material u otro) y el material gastado (buscador del almacén o escrito a mano). En «Ayudantes», al tocar un día (`ayJorDia`): corregir sus horas (`hOwn`), repartir las horas sin parte a una obra (`diaSetH`) o dejarlas como tiempo perdido (`res`), y meter el material en la obra (`matsOk`; lo del almacén descuenta stock). El aviso sale mientras quede algo por decidir.

## v90
- **Clientes** (`js/40-clientes.js`): salen de obras, averías, reparaciones, presupuestos y partes, juntados por teléfono o nombre. Lista con buscador y ficha: teléfono/WhatsApp, dirección (mapa), facturado/cobrado/te debe, nota (`S.cliN`), historial que lleva a cada trabajo, botones de avería rápida y presupuesto. Botón «👤 Cliente» en cada obra.
- **Avería rápida** (`js/40-averia-rapida.js`): aviso en 3 toques (con los clientes que ya tienes) y «✅ Terminar avería» en una pantalla: horas, desplazamiento, material, trabajo, firma, forma de pago → horas/material/desplazamiento en la avería, parte firmado, factura, cobro (`via`) y avería terminada.
- **Revisiones periódicas** (`js/40-revisiones.js`, `S.rev`): mantenimientos que se repiten (cada mes… cada 5 años). Aviso en Inicio 15 días antes (si no tiene cita). Avisar por WhatsApp, cita en el calendario, «🔧 Hacerla» (avería + Terminar avería; al terminar calcula la siguiente) o «✅ Ya hecha». En la ficha del cliente y en Inicio › Revisiones.
- **Recordar pagos**: el mensaje sube de tono (1.º amable, 2.º insiste, 3.º serio), lleva IBAN y Bizum (nuevo campo en Empresa); también avisa de facturas sin vencimiento con más de 30 días; botón en la ficha del cliente.
- **Foto del ticket** (`js/40-tickets.js`, `S.tick`): la foto se lee con Google Drive (OCR al convertir a documento, se baja el texto y se borra) → proveedor, fecha, total, IVA. Se guarda como gasto de la empresa o gasto de una obra (se factura a coste), con la foto en el móvil y en Drive (ControlObras › Tickets › año). Sin Drive, los datos se ponen a mano viendo la foto.

## v91
- IVA elegible en la avería rápida (aviso y «Terminar avería»); la casilla «Urgente» bien colocada.

## v92
- **Ficha de cliente con datos propios** (`S.clis`): «➕ Nuevo cliente» y «✏️ Editar datos» (nombre, tipo, NIF/CIF, contacto, 2 teléfonos, email, dirección, dirección fiscal, IVA y forma de pago habituales). La ficha manda sobre lo que sale de los trabajos; guarda las claves antiguas (`al`) para que sigan juntos aunque cambie el nombre o el teléfono. Al editar, pregunta si cambiarlo en sus trabajos sin factura.
- En la ficha: facturas (abrir cada una), máquinas y fotos.
- Al crear obra, avería, reparación o presupuesto, el campo «Cliente» sugiere tus clientes y rellena teléfono, email, dirección, NIF e IVA (envoltorio de `form`). La avería rápida usa su IVA y su forma de pago.
