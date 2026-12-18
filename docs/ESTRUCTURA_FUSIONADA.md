# Estructura fusionada del proyecto

De la lista original (~90 archivos) a **31 JS** + `index.html` + `styles.css` + carpeta `servidor/` + `assets/`.
Cada archivo nuevo absorbe a varios de la lista; la tabla de la sección 3 dice a cuál va cada uno.

## 1. Árbol de carpetas

```
index.html
styles.css                      (tokens de diseño + estilos de todo)
main.js                         arranque, enrutador, registro de módulos
editor/
  ide.js                        núcleo del editor
  insertar.js                   todo lo que se inserta en el código
  lenguajes.js                  registro de lenguajes
  lenguajes/                    html.js css.js js.js json.js md.js sql.js php.js ... (uno por lenguaje)
proyectos/
  archivos.js                   árbol, pestañas de proyectos, inventario, papelera, ZIP, exportar
  versiones.js                  historial, hojas de ruta temporales, changelog
  notas.js                      documentación, notas, roadmap, recordatorios
  equipo.js                     equipos y enlaces temporales de solo lectura
ejecucion/
  ejecutar.js                   compilador, iframe, consola, modo quirks
  publicar.js                   proyectos temporales y servidor (futuro)
comunidad/
  muro-foro.js                  muro, foro, perfil público
  chat.js                       chat, chats privados, amigos y bloqueos
  portafolio.js                 cartera de desarrolladores
biblioteca/
  recursos.js                   biblioteca, tutoriales
  marketplace.js
  datos/                        un JSON por lenguaje (no son JS)
cuenta/
  cuenta.js                     login, registro, perfil, sesión
  seguridad.js                  cifrado de proyectos (premium)
  legal.js                      privacidad, FAQs, EULA y RGPD
interfaz/
  ui.js                         motor de menús, modos Zen y Simple, excepciones visuales
  temas.js                      modos de color, accesibilidad, colores de texto
  idiomas.js
  movil.js                      cursor táctil, teclado extra, herramientas móvil/tablet, PWA
  ayuda.js                      "?", reportes de bugs, novedades
  radio.js                      música de fondo
plataforma/
  datos.js                      almacenamiento local, modo sin conexión, sincronización Firebase
  notificaciones.js
  extensiones.js                plugins y cargador de librerías externas
negocio/
  planes.js                     freemium, límites, contador y Stripe
  recompensas.js                puntos diarios, referidos, donaciones
  dashboards.js                 paneles de métricas del usuario
ia/
  chatbot.js                    (provisional)
servidor/                       FUERA del navegador (ver sección 4)
  firestore.rules  storage.rules  functions/index.js
assets/
  iconos/ (favicon, PNG 180, 192, 512)  manifest.json  sw.js
```

## 2. Fases

- **Fase 1 (17 archivos):** `main`, `ide`, `insertar` (solo snippets, plantillas y símbolos), `lenguajes`, `archivos`, `versiones` (solo historial), `ejecutar`, `muro-foro`, `recursos`, `cuenta`, `legal`, `ui`, `temas`, `idiomas`, `movil`, `datos`, `notificaciones`.
- **Fase 2 (11):** `notas`, `equipo`, `publicar`, `chat`, `marketplace`, `seguridad`, `ayuda`, `radio`, `extensiones`, `planes`, `recompensas`, `dashboards`.
- **Fase 3 (3):** `portafolio`, `chatbot`, servidor propio dentro de `publicar`.

## 3. Dónde va cada archivo de la lista original

| Tu archivo | Va a | Nota |
|---|---|---|
| ide.js | editor/ide.js | núcleo |
| Lenguaje1.js … N | editor/lenguajes/*.js | uno por lenguaje, se registran en lenguajes.js |
| Idiomas.js | interfaz/idiomas.js | |
| Compresorzip.js | proyectos/archivos.js | |
| Exportador.js | proyectos/archivos.js | |
| Snippets.js | editor/insertar.js | |
| Compilador.js | ejecucion/ejecutar.js | |
| Minimap.js | editor/ide.js | |
| Iframe.js | ejecucion/ejecutar.js | |
| perfiles.js | cuenta/cuenta.js | el perfil público se muestra desde muro-foro |
| Biblioteca.js | biblioteca/recursos.js | |
| Foro.js | comunidad/muro-foro.js | |
| Notificaciones.js | plataforma/notificaciones.js | |
| Auth.js | cuenta/cuenta.js | |
| Sincronizador firebase.js | plataforma/datos.js | |
| Firebase.js | plataforma/datos.js | configuración pública; las reglas pasan a servidor/ |
| Bibliotecalenguaje1 … N | biblioteca/datos/*.json | datos, no código |
| Carteradevs.js | comunidad/portafolio.js | |
| Marketplace.js | biblioteca/marketplace.js | |
| Muro.js | comunidad/muro-foro.js | |
| Styles.css / Index.html | raíz | |
| Radio.js | interfaz/radio.js | |
| Team.js | proyectos/equipo.js | |
| Templinks.js | proyectos/equipo.js | |
| Curado.js | editor/ide.js | junto a Limpiador |
| Móvil.js | interfaz/movil.js | |
| Plantillas.js | editor/insertar.js | |
| Temprojects.js | ejecucion/publicar.js | |
| Chat.js | comunidad/chat.js | |
| Privatechats.js | comunidad/chat.js | |
| Amigos.js | comunidad/chat.js | |
| Old.js | proyectos/versiones.js | |
| Devnotes.js | proyectos/notas.js | |
| Json.js | editor/lenguajes/json.js | |
| Md.js | editor/lenguajes/md.js | |
| Tempmark.js | proyectos/versiones.js | |
| Roadmap.js (y Roadmaps.js) | proyectos/notas.js | son el mismo |
| Index.js (creador de HTML) | editor/lenguajes/html.js | |
| Css.js | editor/lenguajes/css.js | |
| Javas.js | editor/lenguajes/js.js | |
| Images.js | editor/insertar.js | |
| Zen.js | interfaz/ui.js | |
| Cursor.js | interfaz/movil.js | |
| Emojis.js | editor/insertar.js | |
| GIFs.js | editor/insertar.js | |
| Videos.js | editor/insertar.js | |
| Reproductor.js | editor/insertar.js | |
| Local.js | proyectos/archivos.js | abrir archivos locales |
| Offline.js | plataforma/datos.js | |
| Library.js | plataforma/extensiones.js | |
| Funcions.js | editor/lenguajes.js | compatibilidad y transformadores |
| Resaltado.js | editor/ide.js | |
| Búsqueda.js | editor/ide.js | |
| Menús.js | interfaz/ui.js | |
| Scripts.js | editor/insertar.js | |
| Etiquetas.js | editor/insertar.js | |
| Limpiador.js | editor/ide.js | |
| Console.js | ejecucion/ejecutar.js | |
| Donaciones.js | negocio/recompensas.js | |
| Calendario.js | negocio/recompensas.js | depende de planes.js |
| Invitacion.js | negocio/recompensas.js | |
| Retro.js | ejecucion/ejecutar.js | interruptor del modo quirks |
| Tecladoplus.js | interfaz/movil.js | |
| Status.js | interfaz/ayuda.js | |
| Changelog.js | proyectos/versiones.js | |
| Timelapse.js | proyectos/versiones.js | |
| Tutorial.js | biblioteca/recursos.js | |
| Secure.js | cuenta/seguridad.js | |
| Simple.js | interfaz/ui.js | |
| Ux.js | interfaz/ui.js | |
| Modos de color y accesibilidad | interfaz/temas.js | claro, oscuro, consola, lectura, daltonismo, AAA, personalizado |
| Colorestexto.js | interfaz/temas.js | |
| Localstoraje.js | plataforma/datos.js | |
| Colorcodigo.js | editor/insertar.js | |
| Árbol.js | proyectos/archivos.js | |
| Multiproyecto.js | proyectos/archivos.js | |
| Inventario.js | proyectos/archivos.js | |
| Trash.js | proyectos/archivos.js | |
| Qa.js | interfaz/ayuda.js | |
| PolityFAQs.js | cuenta/legal.js | |
| Eula&rgpduser.js | cuenta/legal.js | |
| Chatbot.js | ia/chatbot.js | provisional |
| Server.js | ejecucion/publicar.js | fase 3 |
| Plugins.js | plataforma/extensiones.js | |
| Dashboards.js | negocio/dashboards.js | |
| Clock.js | negocio/planes.js | |
| Recordatorios.js | proyectos/notas.js | |
| Notas.js | proyectos/notas.js | |
| Bd.js | editor/lenguajes/sql.js | |
| freemium.js | negocio/planes.js | solo la parte de cliente; la lógica va a servidor/ |
| Favicons y PNG 180 | assets/iconos/ | |

## 4. Lo que NO puede vivir en el navegador (carpeta `servidor/`)

Todo lo que aplique límites, planes o dinero debe decidirse en el servidor. Cualquiera puede editar el JS desde las herramientas del navegador.

- **Freemium y límites:** el plan del usuario se guarda en Firestore y solo lo escribe el servidor. Las reglas de Firestore bloquean que el usuario lo modifique. `planes.js` solo lee el plan y muestra el contador.
- **Stripe:** el pago se crea y se confirma en Cloud Functions (clave secreta solo allí). El cliente solo abre el enlace de pago. Un webhook de Stripe actualiza el plan en Firestore.
- **Calendario de puntos, referidos, Team y enlaces temporales:** Cloud Functions que validan y anotan en Firestore. Cada recompensa se concede una sola vez desde el servidor.
- **GIFs (Tenor) y otras claves:** si la clave debe ser secreta, pasar por una función. Las claves públicas (Firebase) se restringen por dominio.
- **Cifrado (`seguridad.js`):** puede hacerse en el navegador con Web Crypto. Si el usuario pierde la contraseña, no hay forma de recuperar el proyecto: avisarlo al activarlo.
- **Servidor propio (`Server.js`):** no se puede ejecutar un servidor real dentro de una página. Queda como tutorial o entorno simulado.
- **Modo quirks (`Retro.js`):** solo se puede aplicar a la vista previa (omitiendo el `<!DOCTYPE html>`). La app en sí debe seguir en modo estándar.

## 5. Solapes ya resueltos

- **Roadmap.js y Roadmaps.js** son el mismo archivo.
- **Old, Tempmark, Changelog y Timelapse** son historial: una sola pieza (`versiones.js`).
- **Devnotes, Notas, Recordatorios y Roadmap** son documentación y planificación: una sola pieza (`notas.js`).
- **Images, GIFs, Videos y Reproductor** son "medios a código": una sola pieza dentro de `insertar.js`.
- **Chat, Privatechats y Amigos** son mensajería: `chat.js`.
- **Templinks, Temprojects y Team** quedan en dos sitios por su naturaleza: compartir (`equipo.js`) y ejecutar (`publicar.js`).
- **Localstoraje, Offline, Firebase y Sincronizador** son la capa de datos: `datos.js`.
- **Library.js y Plugins.js** son extensiones: `extensiones.js`.
- **Ux, Simple, Zen y Menús** son el motor de interfaz: `ui.js`.
- **Qa, Status y Tutorial** son ayuda: `ayuda.js` (Tutorial va a `recursos.js` por ser contenido).
- **Calendario, Invitacion y Donaciones** son recompensas: `recompensas.js`.
- **Perfiles.js y Carteradevs.js** se separan: el perfil público vive con la cuenta y la cartera es fase 3.
- **Index.js, Css.js y Javas.js** pasan a ser módulos de lenguaje, no archivos aparte.

## 6. Notas para quien continúe

- Cada archivo termina con un comentario de cabecera: qué absorbe, qué expone y de qué depende.
- Un archivo nuevo solo se crea si no cabe en uno existente. La lista de la sección 3 es la referencia.
- Todo texto que venga de la base de datos se escapa antes de mostrarlo.
