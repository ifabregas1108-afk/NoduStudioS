# Plan de rediseño: IDE SOCIAL CLICK (v10 revisada)

> Documento para pasar a otra sesión de Claude. Sube junto a él **`index.html`** (v10 revisada) y **`firestore.rules`**. Dile: "Lee todo el archivo y el plan. Trabaja por fases, una entrega por fase."

## 0. Contexto y restricciones

- **App:** editor de código + red social + biblioteca, en **un solo `index.html`** (HTML, CSS y JS juntos). Sin build ni dependencias. Se sube a **Netlify** (estático).
- **Firebase** (proyecto `compilador-a4ec1`): Auth (Google y correo/contraseña) + Firestore. SDK 13.0.0 por `import()` desde `gstatic.com`. El `firebaseConfig` ya está en el archivo.
- **Debe funcionar bien en:** iPhone, Android, tablet y PC. Funciona sin conexión (PWA). Sin fuentes ni librerías externas para la interfaz.
- **Idiomas:** es, en, fr, de, zh, ja, it, pt. Diccionario `D` indexado por el texto en español y función `T(clave)`. **Toda cadena nueva debe añadirse a `D` en los 8 idiomas.**
- **Arquitectura actual:** variables globales (`tabs`, `act`, `cp` = proyecto actual, `user`, `FB`, `trash`, `shares`, `S` = estado social). Acciones por delegación: `<button data-a="x" data-id="y">` llama a `A.x(id)`. `SOC` se mezcla en `A` con `Object.assign`. Helpers: `$`, `esc`/`E`, `msg`, `persist`, `idb`, `ico()` (iconos SVG por nombre en el objeto `IC`), `panel()`, `acct()`.
- **Datos en Firestore:**
  - `users/{uid}/tabs`, `trash`, `meta/state`, `meta/profile` (privado).
  - `profiles/{uid}` (público).
  - `wall`, `forum`, `library/{id}` con subcolecciones `likes/{uid}` y `comments/{cid}`.
  - `shares/{id}` y `reports/{id}`.
- **Reglas de seguridad al escribir código:**
  - Todo texto que venga de la base de datos se escapa con `E()`. **`T()` devuelve la clave tal cual si no está en el diccionario: nunca insertar `T(datoDeUsuario)` en `innerHTML` sin `E()`.**
  - Cada cambio en el modelo de datos exige actualizar `firestore.rules`.
- **Método de trabajo:** parchear con scripts de Python y aserciones (no reescribir el archivo entero), comprobar con `node --check` sobre el JS extraído y decir siempre qué no se ha podido probar.

## 1. Decisiones ya tomadas

1. Al abrir: **pantalla de login** moderna. Botones: "Continuar con Google" (logo G) y "Continuar con correo" (icono de sobre). Añadir un tercero discreto: **"Entrar sin cuenta"** (modo invitado: IDE local; social y biblioteca en solo lectura).
2. Con sesión iniciada **no se vuelve a mostrar el login**; se entra directo al inicio.
3. **Pantalla de inicio** con tres opciones grandes: **IDE**, **Social** (muro + foro) y **Biblioteca**. Incluir una tarjeta "Continúa donde lo dejaste" (último proyecto y archivo).
4. **Perfil abajo a la izquierda** (avatar) que abre el menú **"Mis cosas"**. **Campanita de notificaciones arriba a la derecha.**
5. **Quitar del IDE** lo innecesario (lista en la fase 2).
6. Navegación adaptativa y diseño moderno (sección 2).

## 2. Sistema de diseño (todas las fases)

- **Tokens CSS** (colores, radios, sombras, espaciado, tiempos) en variables. Temas: oscuro (por defecto, negro real), claro y los actuales del editor. Un solo acento.
- **Espaciado** en rejilla de 4/8 px. **Radios** 12–20 px. **Sombras** suaves y superficies con `backdrop-filter` (con alternativa sin blur).
- **Tipografía:** pila del sistema (`system-ui`, `-apple-system`, `Segoe UI`). Entradas de 16 px mínimo (evita el zoom automático de iOS).
- **Iconos:** un solo estilo (trazo 1,75 px, 24 px), siempre SVG. **Cero emojis.** Incluir logo G de Google y sobre de correo.
- **Movimiento:** 150–250 ms, y respetar `prefers-reduced-motion`.
- **Componentes:** botones (primario, secundario, fantasma, peligro), tarjetas, hojas inferiores (móvil) y modales (PC), chips, avisos (toast), esqueletos de carga y estados vacíos con ilustración sencilla.
- **Accesibilidad:** foco visible, `aria-label`, contraste AA, zonas táctiles de 44 px.
- **Adaptación:**
  - Menos de 600 px (móvil): barra inferior (Inicio, IDE, Social, Biblioteca) + avatar abajo a la izquierda.
  - 600–1024 px (tablet): barra lateral estrecha, IDE con vista previa dividida.
  - Más de 1024 px (PC): barra lateral ancha, IDE con árbol de archivos + editor + vista previa redimensionables. Reponer atajos de teclado (Ctrl+S, Ctrl+F, Ctrl+K, etc.).
  - Siempre: `100dvh`, `env(safe-area-inset-*)`, `visualViewport` para el teclado, y botón Atrás de Android gestionado con la API de historial (rutas por hash: `#/inicio`, `#/ide`, `#/social`, `#/biblioteca`, `#/perfil`).

## 3. Fases

### Fase 1: Diseño, login, inicio y navegación
- Sistema de diseño (sección 2) y estructura de pantallas.
- Pantalla de login (diseño cuidado: fondo con degradado, logo, tres botones, enlace de privacidad). El formulario de correo en una hoja, con crear cuenta y "olvidé mi contraseña". Mostrar errores claros.
- Modo invitado y flujo de sesión (login → inicio, persistente).
- Pantalla de inicio con tres tarjetas + "Continúa donde lo dejaste".
- Barra de navegación adaptativa, avatar abajo a la izquierda, campanita arriba a la derecha (por ahora vacía, con su panel).
- **Arreglo del login en iPhone:** con la app instalada en pantalla de inicio la ventana emergente de Google falla. Usar `signInWithRedirect` en esos casos, con `authDomain` apuntando al dominio propio, y un archivo `_redirects` en Netlify: `/__/auth/*  https://compilador-a4ec1.firebaseapp.com/__/auth/:splat  200`. Añadir el dominio en Firebase > Authentication > Dominios autorizados.
- Ajustes de Netlify: `sw.js` con `Cache-Control: no-cache`.

### Fase 2: Limpieza del IDE y diseño para PC y tablet
- **Quitar o mover a Ajustes:**
  - Código muerto: `saveas` y `auto` (no tienen entrada en el menú).
  - "Nuevo archivo Python" (usar "Nuevo" con plantillas) y "Compartir…" del archivo (unir con compartir proyecto).
  - Texto menor/mayor (queda el pellizco), Tabulación, Barra abajo/arriba, Minimapa (apagado por defecto en móvil).
  - Exportar/importar copia y "Generar PWA": **incluir `manifest.json`, `sw.js` e iconos ya hechos** en la entrega, sin generador.
  - La pantalla de perfil duplicada: hoy hay `acct()` y el perfil social. **Unificar en una sola** ("Mis cosas").
- **Menú del IDE:** de ~50 entradas a ~25 en cuatro grupos: Archivo, Editar, Ver, Herramientas.
- **Barra superior del IDE:** volver al inicio, nombre del archivo, Guardar, Ejecutar, ⋯.
- **PC/tablet:** árbol de archivos por proyecto, paneles redimensionables, vista previa al lado, pestañas con scroll.
- Mantener lo que funciona: resaltado, Emmet, sugerencias, diff, historial, buscar en todas las pestañas, ejecución de HTML/JS/CSS/MD/Python/SQL/TS, snippets, imagen a código.

### Fase 3: Social, Biblioteca y "Mis cosas"
- Rediseño visual de muro, foro y biblioteca (tarjetas, chips de categoría, cabeceras, esqueletos). Social con dos pestañas: Muro | Foro.
- **"Mis cosas"** (menú del avatar): Mis proyectos, Mis publicaciones, Guardados (favoritos de la biblioteca + snippets), Papelera, Ajustes (idioma, tema, texto, tabulación, copia de seguridad, exportar datos, cambiar contraseña, eliminar cuenta), Cerrar sesión.
- **Mejoras de lo ya hecho:**
  - "Cargar más" (paginación con `startAfter`) en listados y comentarios.
  - Editar la propia publicación (las reglas ya lo permiten).
  - Mostrar el estado de like con una consulta de grupo, no con una lectura por tarjeta.
  - Moderación mínima: ocultar contenido reportado y panel para el administrador.
  - Al borrar la cuenta, quitar también comentarios y likes en publicaciones ajenas (consulta de grupo o Cloud Function).

### Fase 4: Notificaciones (sin Cloud Functions)
- Añadir a cada documento de `comments` y `likes` los campos `owner` (uid del dueño de la publicación), `name` y `ts`. Las reglas verifican que `owner` coincide con `get(parent).data.uid`.
- La campanita consulta con **consultas de grupo** (`collectionGroup('comments')` y `('likes')`) `where('owner','==',uid)` y `ts > lastSeen`, que se guarda en `users/{uid}/meta/notif`. Muestra contador, panel con "X comentó en…" / "X dio like a…", y marcar como leídas.
- **Reglas nuevas** (versión 2): `match /{path=**}/comments/{cid}` y `/{path=**}/likes/{lid}` con lectura solo si `resource.data.owner == request.auth.uid`.
- **Índices:** crear en Firebase el índice de grupo (`owner` asc, `ts` desc) para `comments` y `likes`.

### Fase 5: Repaso de calidad
- Pruebas en iPhone (Safari y app instalada), iPad, Android y PC. Teclado, rotación, modo claro/oscuro, sin conexión, idiomas largos (alemán) y escritura derecha-izquierda no necesaria.
- Lista de comprobación: login (Google, correo, invitado, cerrar sesión), crear/editar/ejecutar archivos, sincronización entre dos dispositivos, publicar/comentar/like, notificaciones, papelera, exportar datos, eliminar cuenta, instalación como PWA.

## 4. Errores ya corregidos en la v10 revisada (no repetir)

1. `go()` estaba definida dos veces (la del buscador pisada por la de secciones): ahora `goLine`.
2. XSS por `T(it.cat)` sin escapar en muro, foro y biblioteca: ahora `E(T(...))`.
3. Foto de perfil limitada a `data:image` o `https`.
4. Service worker: ya no cachea Firestore ni CDN, solo GET del mismo origen.
5. Doble toque en like contaba 2: bloqueado mientras se procesa.
6. Borrar publicación o cuenta dejaba likes huérfanos.
7. La vista previa iba en modo quirks (el script de consola iba antes del doctype): ahora los documentos generados llevan `<!DOCTYPE html>` y en HTML el script va después de tu doctype.

## 5. Errores y mejoras pendientes (revisar en cualquier fase)

- **Suplantación de nombre:** el nombre va copiado en cada publicación; las reglas lo igualan al del perfil, pero dos usuarios pueden llamarse igual.
- Cada tarjeta del muro hace una lectura extra para saber si diste like (hasta 40 por carga).
- Solo se cargan 40 publicaciones y 100 comentarios.
- `lint()` marca error en JS con `await` al nivel superior.
- Las marcas de borrado (tombstones) de pestañas se acumulan en Firestore.
- Una pestaña borrada en otro dispositivo puede quedar en la papelera local hasta que caduque.
- La vista previa va sin acceso a `localStorage` (a propósito, por seguridad).
- La copia de seguridad (`bk`) no incluye papelera, idioma ni enlaces compartidos.

## 6. Reglas de Firestore y Firebase: recordatorio

- Usar el `firestore.rules` entregado como base y ampliarlo en la fase 4.
- En Firebase: activar Google y Correo/contraseña, añadir el dominio de Netlify a dominios autorizados, crear los índices de la fase 4.
- **Nunca** pegar claves privadas de servicio en el código.

## 7. Qué debe entregar cada fase

- Un `index.html` completo y, si cambia, `firestore.rules`, `_redirects` y los archivos PWA.
- Resumen corto: qué se hizo, qué no se pudo probar y qué queda.
- Comprobación de sintaxis (`node --check`) y todas las cadenas nuevas traducidas a los 8 idiomas.
