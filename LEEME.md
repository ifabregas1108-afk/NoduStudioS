# NoduStudio — cómo ejecutar y cómo está organizado

## 1. Ejecutar la app (IMPORTANTE)
La app usa módulos de JavaScript (`import`). **Los navegadores no los cargan con doble clic (`file://`)**: la pantalla se queda en
"Cargando…" o muestra "La app no ha arrancado". Hay que servirla por HTTP:
- **Netlify:** arrastra la carpeta entera (o conecta el repositorio). No hace falta configurar nada más.
- **En local:** dentro de la carpeta ejecuta `python3 -m http.server 8000` (o `npx serve`) y abre http://localhost:8000
- **Dentro de otro editor con vista previa (srcdoc/iframe):** tampoco funciona: los archivos relativos no se encuentran.

## 2. Si algo falla
1. Abre la consola del navegador (F12). El arranque explica el problema en pantalla y en la consola.
2. Desde la consola puedes inspeccionar la app: `__app.use('datos').status()`, `__app.use('idiomas').faltan()` (textos sin traducir), `__app.routes`.
3. Antes de subir cambios: `node herramientas/auditar.mjs` revisa imports, módulos, dependencias, variables CSS, sw.js y traducciones.

## 3. Estructura (fase 1 completa + moderación y comentarios: 18 módulos y la librería zip)
- Raíz: `index.html` · `styles.css` · `main.js` (arranque, rutas, bus) · `sw.js` (sin conexión) · `manifest.json` · `_redirects` · `_headers`
- `plataforma/` datos (local + nube) · notificaciones (campanita) · zip (crear y leer ZIP, sin dependencias)
- `cuenta/` cuenta (acceso y perfil) · legal (privacidad, términos, cookies, FAQ)
- `interfaz/` ui (navegación, menús, diálogos) · temas · idiomas (+ `i18n/` 7 idiomas) · movil
- `editor/` ide · lenguajes · insertar · minimapa (librería)     `ejecucion/` ejecutar     `proyectos/` archivos · versiones
- `comunidad/` muro-foro     `biblioteca/` recursos (+ `datos/ejemplos.js`)     `negocio/` admin-moderacion (panel de administradores)     `ayuda/` comentarios (comentarios y reportes de problemas)
- `servidor/` reglas e índices de Firestore (se publican en Firebase, no en Netlify)
- `herramientas/` auditar.mjs · firestore-falso.js · pruebas/ (ver su LEEME)
- `MODULES` en `main.js` = lo que se carga. `PROXIMOS` = planificado (fase 2: equipo, publicar, chat, marketplace, IA, pagos…).

## 4. Añadir un módulo
1. Crear el archivo con `export default { name, deps, init(app){ return api }, routes:{ ruta(el,ctx,app){} } }`.
2. Mover su línea de `PROXIMOS` a `MODULES` en `main.js` y añadir su ruta a `ARCHIVOS` en `sw.js` (y subir `V`).
3. Textos nuevos: escribirlos en español dentro de `t('...')` y añadirlos a `interfaz/i18n/*.js`.
4. Ejecutar `node herramientas/auditar.mjs`.

## 5. Pasos pendientes en Firebase / Netlify
- Firebase > Authentication: activar Google y Correo/contraseña; añadir tu dominio de Netlify en "Dominios autorizados".
- Firestore: reglas de `servidor/firestore.rules` (cuando exista esa carpeta).
- **Login con Google en iPhone con la app instalada:** requiere `authDomain` propio. Pasos: (1) en `plataforma/datos.js` cambiar `authDomain` por tu dominio de Netlify;
  (2) añadir esa URL como URI de redirección autorizada en Google Cloud (credenciales OAuth del proyecto); (3) mantener `_redirects`. Hasta entonces, no tocar.

## 6. Antes de publicar (lista)
1. `cuenta/legal.js`: rellena el objeto `LEGAL` (responsable, correo, país, edad mínima) y pide que un abogado revise los textos.
2. Firebase: activa Google y Correo/contraseña, añade tu dominio de Netlify, pega `servidor/firestore.rules` y crea los 2 índices (ver `servidor/LEEME.md`). Para ver el panel de Moderación, hazte administrador con `servidor/set-admin.js`.
3. Iconos: `assets/iconos/` son provisionales; cámbialos por los tuyos (mismos nombres y tamaños).
4. Ejecuta las pruebas: `node herramientas/auditar.mjs` y el resto de `herramientas/pruebas/LEEME.md`.
5. Sube la carpeta a Netlify y prueba en tu iPhone (instalar con Compartir → Añadir a pantalla de inicio) y en una tablet.

## 7. Importar, exportar y carpetas
- Los nombres de archivo pueden llevar carpetas (`css/estilos.css`); la vista previa respeta los enlaces relativos.
- **Mis proyectos:** botones Importar (archivos de texto o un ZIP; también se pueden soltar encima) y Exportar todo (ZIP). En el editor: menú ⋯ → Importar archivos… / Exportar este archivo. En el Perfil: Copia de seguridad (ZIP).
- Al importar un ZIP se quita la carpeta raíz si todo viene dentro de una, no se pisa nada (se añade «(2)») y se informa de lo que se omite: binarios (imágenes…), archivos de más de 2 MB y rutas peligrosas.
- En iPhone el ZIP se entrega con la hoja de compartir del sistema (Guardar en Archivos); en el resto, descarga normal.

## 8. Minimapa y colores del código
- **Minimapa:** el código en pequeño a la derecha del editor, con los mismos colores del resaltado; tocar o arrastrar sobre él desplaza el editor. Se activa en Ajustes > Editor o en el menú ⋯ del editor. Por defecto solo está activo en pantallas anchas (≥ 900 px).
- **Colores del código:** en Ajustes > Editor eliges el color de palabras clave, textos, números, comentarios y signos (se aplican por encima del tema), con vista previa. Avisa si algún color tiene poco contraste con el fondo (< 3:1). Con los temas de daltonismo y alto contraste, cambiarlos hace perder esa ayuda y la pantalla lo recuerda.

## 9. Temas, nombre y personalización
- **Nombre de la app:** `APP` en `main.js` (NoduStudio). `index.html` y `manifest.json` no pueden leer ese archivo, así que hay que cambiarlos a mano también; la prueba `iconos.mjs` avisa si dejan de coincidir. Para cambiar el nombre bajo el icono hay que volver a añadir la app a la pantalla de inicio.
- **Temas de serie:** Automático, Oscuro, Claro, **Consola** (verde fosforito sobre negro y letra de terminal en toda la interfaz), **Dracula** (paleta oficial), Lectura, dos de daltonismo, Alto contraste y **Personalizado** (fondo, texto y acento a tu gusto).
- **Personalización** (Ajustes, sobre cualquier tema): fuente del código (5) y de la interfaz (3), todas del sistema (no se descargan); **tamaño del texto del código** (12–24 px, para todos por accesibilidad); **imagen de fondo** propia con velo y editor translúcido para que se lea (se reduce a 1600 px y se guarda solo en el dispositivo; no se sube a ningún sitio); y los colores del resaltado.
- **Premium más adelante:** fuentes, imagen, colores y tema Personalizado ya pasan por `puedePers()` en `interfaz/temas.js`; mientras no exista el módulo de planes, son para todos.

## 10. Lenguajes, ventana al abrir el IDE y plazos
- **Inicio y novedades:** landing con accesos directos al IDE, Social y Biblioteca, continuación del último archivo y estado de sincronización. La versión de la app se define en `main.js` (`VERSION`) y las notas visibles por versión en `interfaz/ui.js` (`CHANGELOG`); cada versión nueva debe incluir sus mejoras, correcciones y funciones terminadas.
- **22 lenguajes con resaltado** (+ texto plano): HTML, CSS, JavaScript, TypeScript, JSON, Markdown, Python, SQL, PHP, Java, C, C++, C#, Go, Rust, Ruby, Kotlin, Swift, Shell, YAML, XML y Lua. Solo se pueden **ejecutar** HTML, CSS y JavaScript; el resto se colorea y se edita. «Formatear» solo toca los que usan llaves o etiquetas (en Python, YAML… la sangría ya es parte del código). Para añadir uno: una entrada en `LENGUAJES` de `editor/lenguajes.js` (con el molde `mk()` son 3 líneas) y su prueba en `resaltado.mjs`.
- **Ventana «¿Qué vas a programar?»:** al tocar IDE (menú inferior o tarjeta de Inicio) sale la lista de lenguajes; al elegir uno se crea un archivo nuevo con su plantilla («Hola mundo») y se abre. También ofrece «Continuar donde lo dejaste». Se desactiva con «No volver a preguntar» y se reactiva en Ajustes > Editor.
- **Plazos de proyecto:** menú del avatar > Plazos de proyectos. Nombre, fecha límite y nota; cuenta atrás («Faltan N días», «Vence hoy», «Vencido hace N días»); marcar como terminado; «Añadir al calendario» descarga un .ics con aviso un día antes (así el calendario del móvil te avisa); el próximo plazo sale en Inicio. **Se guardan solo en este dispositivo** (aún no se sincronizan).
- **17 temas de serie:** Automático, Oscuro, Claro, Consola, Dracula, Monokai, Nord, Solarized oscuro y claro, Gruvbox, Tokyo Night, Ámbar, Lectura, 2 de daltonismo, Alto contraste y Personalizado. Una prueba comprueba el contraste de todos.

## 10. Más temas, más lenguajes, ventana de lenguaje y plazos
- **Temas (17):** además de los anteriores, Monokai, Nord, Solarized oscuro y claro, Gruvbox, Tokyo Night y Ámbar (terminal de fósforo ámbar).
- **Lenguajes (22 + texto):** se colorean HTML, CSS, JavaScript, TypeScript, JSON, Markdown, Python, SQL, PHP, Java, C, C++, C#, Go, Rust, Ruby, Kotlin, Swift, Shell, YAML, XML y Lua, cada uno con su plantilla de «Hola mundo». Ejecutar en la vista previa solo se puede HTML, CSS y JavaScript. «Formatear» no toca Python, YAML, Ruby, Shell, Lua, SQL ni Markdown (la sangría ya es significativa).
- **Ventana «¿Qué vas a programar?»:** al tocar IDE aparece un selector de lenguaje que crea un archivo nuevo con su plantilla, o continúa donde lo dejaste. Se desactiva con «No volver a preguntar» y se reactiva en Ajustes > Editor.
- **Plazos de proyecto:** menú del avatar > Plazos de proyectos. Nombre, fecha límite y nota; cuenta atrás («Faltan N días», «Vence hoy», «Vencido hace N días»); marcar como terminado; y «Añadir al calendario» (archivo .ics con aviso un día antes). El próximo plazo sale en Inicio. Se guardan solo en este dispositivo (aún no se sincronizan con la nube).

## 11. Ejecución segura de proyectos (vista previa)
Detalle técnico en la cabecera de `ejecucion/sandbox.js`. Resumen:
- **Aislamiento:** iframe `sandbox="allow-scripts allow-modals allow-forms"` (sin `allow-same-origin`, sin popups ni descargas), sin permisos y sin referrer; se **recrea** en cada ejecución. El código no puede leer tus archivos, tu sesión, IndexedDB ni la ventana principal.
- **Política de seguridad (CSP) en el documento:** modo **seguro** (por defecto): sin `fetch`/XHR/WebSocket/beacon, sin formularios, sin marcos ni `<base>`; carga imágenes y medios locales/incrustados, estilos, fuentes y scripts de cdnjs, jsDelivr, unpkg, jQuery y Google Fonts. Modo **abierto** (botón «Red» de la barra, con confirmación; o Ajustes > Editor): además https y wss.
- **JavaScript sin interfaz** (sin `document`, `window`, `alert`…): corre en un **Web Worker** dentro del iframe; «Detener» lo mata de verdad.
- **Guardián de bucles** para el JavaScript con interfaz: un `while`/`for`/`do-while` sin fin se corta con un error claro a los 4 s. **Vigilante:** si el iframe deja de latir se avisa a los 5 s y se elimina a los 12 s. **Consola:** máximo 300 mensajes por segundo, 1.000 en pantalla, con «archivo:línea» en los errores (un clic abre el archivo en esa línea).
- **Para que los proyectos reales funcionen:** `localStorage` (se conserva entre ejecuciones), cookies simuladas, `fetch('datos.json')` lee los archivos de tu proyecto, varias páginas HTML enlazadas con botón «volver», enlaces externos con confirmación.
- **Límites conocidos:** (1) un bloqueo sin bucles (una expresión regular catastrófica, `'x'.repeat(1e9)`) no lo corta el guardián, solo el vigilante, y solo si la página principal no se congela con él (no está garantizado en todos los navegadores, en especial Safari); (2) «Red abierta» permite solicitudes https y wss tras confirmación; (3) las CDN permitidas (jsDelivr, unpkg) pueden servir código de terceros: no son una garantía de confianza; (4) no hay módulos ES entre archivos, XHR a archivos del proyecto ni IndexedDB.

## 12. Python en el navegador (Pyodide)
- Un archivo `.py` se ejecuta con **Pyodide** (CPython compilado a WebAssembly) en un Web Worker dentro del mismo iframe aislado: un bucle infinito no congela la app y **Detener** lo mata. `print()` va a la consola; los errores indican **archivo y línea** (también los de módulos importados) y un clic abre esa línea.
- **Los archivos de tu proyecto están disponibles** para Python (con sus carpetas): `open('datos.csv')`, `import utilidades`. Los paquetes que Pyodide trae (numpy, pandas…) se instalan solos al detectar el `import`.
- **`input()`** lee del cuadro «Entrada» de la barra de la vista previa: una línea por cada `input()`. Si faltan líneas, el error lo explica (no hay entrada interactiva en medio de la ejecución).
- **Conexión:** la primera vez descarga Pyodide (unos 10 MB) de jsDelivr y queda en la caché del navegador. La política de seguridad abre las conexiones **solo** hacia esa dirección (y, en «Red: abierta», https para `micropip`).
- **Versión:** `PYODIDE_VERSION` en `ejecucion/sandbox.js` (hoy 0.26.4; compruébala y súbela si hace falta). **Alojarlo tú** (sin depender de jsDelivr, y con posibilidad de uso sin conexión): copia la carpeta `full` de Pyodide a tu sitio y pon el ajuste `py_url` (por ejemplo `__app.use('datos').setSetting('py_url','https://tu-dominio/pyodide/')`); debe terminar en «/» y contener `pyodide.js`. Solo se aceptan https (o http en localhost).
- **No incluido todavía:** gráficos de matplotlib, entrada interactiva de `input()`, instalación de paquetes de PyPI en modo seguro (en «Red: abierta» funciona `micropip`).
- **Qué está probado y qué no:** la tubería (worker, política, mensajes, entrada, errores con línea, Detener, carga fallida) se probó en Chromium con un Pyodide **simulado** (`herramientas/pruebas/fake-pyodide`), y el cliente en Node con otro. **No se ha probado con el Pyodide real** (mi entorno no tiene internet): probar en tu móvil un `print("hola")`, un `input()` con entrada, un error y un `import numpy`.

## 13. SQL y SQLite en el navegador
- Un archivo `.sql` se ejecuta con **sql.js** (SQLite compilado a WebAssembly, unos 600 KB) en un Web Worker dentro del iframe aislado, igual que Python. Cada sentencia del script se ejecuta en orden y **los resultados salen como tablas** (hasta 1.000 filas visibles; el recuento sigue hasta 100.000). El primer error se muestra con **archivo y línea** y detiene el script.
- **Base nueva o base del proyecto** (botón de la barra): «Base: nueva» empieza vacía en cada ejecución (ideal para aprender: el script siempre da lo mismo). «Base: del proyecto» **se guarda en este dispositivo** (hasta 50 MB) y cada ejecución continúa sobre ella (ideal para datos reales). «Reiniciar base» la borra.
- **Consola SQL** bajo la vista previa: SQL libre y comandos `.tables`, `.schema [tabla]`, `.columns tabla`, `.import archivo.csv tabla` (crea la tabla, detecta INTEGER/REAL/TEXT y sanea los nombres de columna; el CSV debe estar en tu proyecto y pesar menos de 1 MB entre todos los archivos), `.help`. Flecha arriba recupera el comando anterior.
- **Importar y exportar `.sqlite`:** botones de la barra. Se rechaza lo que no sea una base SQLite.
- **Seguridad:** igual que Python: la política abre las conexiones solo hacia la CDN de sql.js (jsDelivr, versión fijada en `SQLJS_VERSION` de `ejecucion/sandbox.js`; ajuste `sql_url` para alojarla tú). El contenido de las celdas se escribe como texto (nunca como HTML). El tamaño de la base está limitado (`max_page_count`).
- **Límites:** la base se carga entera en memoria; las bases grandes (cientos de MB) no son viables; las bases del proyecto **no se sincronizan con la nube** (solo viven en el dispositivo: exporta `.sqlite` para copias de seguridad); `PRAGMA foreign_keys` se conserva entre ejecuciones pero otros PRAGMA no; no hay extensiones; un CSV de más de 1 MB no se puede importar todavía.
- **Qué está probado y qué no:** el separador de sentencias, el importador de CSV, las tablas, la consola, los ejemplos de la biblioteca y el worker se probaron en Node contra un **SQLite real** (`node:sqlite`, necesita Node 22.5 o más); la tubería del navegador (worker, política, tablas, consola, base guardada, importar, exportar, fallo de carga) con un sql.js **simulado** en Chromium (`herramientas/pruebas/fake-sqljs`). **No se ha probado con el sql.js real** (mi entorno no tiene internet): probar en tu móvil la plantilla de SQL, una consulta, `.tables`, «Base: del proyecto» entre dos ejecuciones, y exportar/importar.
