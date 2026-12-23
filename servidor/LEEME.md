# Servidor: reglas de Firestore e índices

Estos archivos **no se ejecutan en Netlify**: se publican en Firebase. (Dentro del ZIP solo sirven como copia de seguridad y documentación; las reglas no son secretas, la seguridad no depende de ocultarlas.)

## 1. Dónde poner las reglas  (2 minutos)
1. Entra en https://console.firebase.google.com y abre el proyecto **compilador-a4ec1**.
2. Menú izquierdo: **Build > Firestore Database** > pestaña **Reglas**.
3. Borra lo que haya, pega **todo** el contenido de `firestore.rules` y pulsa **Publicar**.
4. Si Firebase marca un error rojo en alguna línea, cópiamelo tal cual y lo corrijo.

## 2. Dónde poner los índices (para la campanita de notificaciones)
Opción A (a mano): **Firestore Database > pestaña Índices > Compuestos > Añadir índice**, dos veces:
| ID de colección | Ámbito | Campos |
|---|---|---|
| `comments` | **Grupo de colecciones** | `owner` Ascendente, `ts` Descendente |
| `likes` | **Grupo de colecciones** | `owner` Ascendente, `ts` Descendente |

Opción B (más fácil): cuando la campanita haga su primera consulta, la consola del navegador (F12) mostrará un error con un **enlace**; púlsalo y Firebase crea el índice. Tarda unos minutos en estar listo.

Opción C (consola de comandos): `npm i -g firebase-tools`, `firebase login`, y dentro de la carpeta `firebase deploy --only firestore` (usa `firestore.rules` y `firestore.indexes.json`).

## 3. Qué protegen
- **Tus archivos** (`users/{uid}/...`): solo tú.
- **Publicar, comentar y dar like**: solo con sesión y **correo verificado** (Google ya viene verificado). Nadie puede firmar con el uid o el nombre de otra persona (el nombre tiene que coincidir con el de su perfil).
- **Contador de likes**: solo se mueve de 1 en 1 y exige crear o borrar el documento de like de esa persona. El contador visible de comentarios se calcula con una consulta de agregación sobre `comments/`; las reglas bloquean cualquier escritura cliente al campo `comments`.
- **Borrar**: cada uno lo suyo (y el dueño puede *listar* los likes de su publicación para borrarlos); el dueño de una publicación borra también sus comentarios y likes; un administrador puede borrar cualquiera.
- **Texto peligroso**: los campos cortos (lenguaje, categoría, etiquetas) rechazan `< > & " '`. El resto se escapa siempre al mostrarlo.
- **Campanita**: cada like y comentario guarda `owner` (dueño de la publicación). La consulta de grupo solo deja leer lo dirigido a ti.
- **Denuncias**: cualquiera con correo verificado las crea; solo un administrador las lee.
- **Comentarios y reportes** (`feedback`): los crea cualquier cuenta con correo verificado y no suspendida (5 al día por dispositivo, límite solo del cliente); **solo un administrador** los lee, cambia su estado o los borra, desde el panel de Moderación > Comentarios.
- **Suspensiones** (`bans/{uid}`): solo un administrador las crea. Una cuenta suspendida **no puede publicar, comentar, dar like ni denunciar**, pero sí leer y usar el editor; puede ver el motivo de su suspensión.

## 4. Datos que debe escribir la app (para que las reglas los acepten)
| Colección | Campos permitidos |
|---|---|
| `profiles/{uid}` | `name` (1–30, sin `<>`), `bio` (≤200), `photo` (`data:image/…` o `https://…`, <60 KB), `ts` |
| `wall|forum|library/{id}` | **obligatorios** `uid`, `name`, `title` (1–100), `desc` (≤3000), `likes: 0` · opcionales `ts`, `code` (≤20.000), `lang` (≤20), `cat` (≤30), `tags` (texto ≤80); `comments: 0` solo se admite para publicaciones de clientes antiguos |
| `…/{id}/likes/{uid}` | `owner`, `name`, `ts` |
| `…/{id}/comments/{cid}` | `uid`, `name`, `text` (1–1000), `owner`, `ts` |
| `reports/{id}` | `uid`, `reason` (≤300), opcional `ref`, `ts` |
| `feedback/{id}` | `uid`, `tipo` (bug/idea/otro), `texto` (≤1500), `ts`, `estado` (nuevo/visto/resuelto), opcional `name`, `correo`, `tec` (datos técnicos) |
| `bans/{uid}` | `reason` (≤200), `ts`, `by` (solo administradores) |
| `shares/{id}` | `uid`, `files` (≤50), … |
**Antes de publicar, comentar o dar like por primera vez, la app tiene que haber creado `profiles/{uid}`** (las reglas comparan tu nombre con el del perfil). `muro-foro.js` lo hará solo.
Una publicación hecha con la versión antigua (monolito v10) no tiene `owner` en likes ni comentarios: esas acciones fallarán hasta usar la versión nueva.

## 5. Probarlas (Simulador de reglas)
En la pestaña **Reglas** > **Simulador de reglas**. Para "autenticado" usa un uid cualquiera y en *Proveedor* elige google (eso marca `email_verified`).
| Prueba | Debe dar |
|---|---|
| Obtener `/wall/x` sin autenticar | Permitido |
| Crear `/wall/x` sin autenticar | **Denegado** |
| Crear `/wall/x` autenticado con `uid` propio, `name` igual al de su perfil, `likes:0`, `title`, `desc` | Permitido (antes crea `/profiles/uid` con ese `name`; `comments:0` es opcional solo por compatibilidad antigua) |
| Lo mismo con `likes: 5` | **Denegado** |
| Lo mismo con el `uid` de otra persona | **Denegado** |
| Obtener `/users/OTRO/docs/1` autenticado como otro uid | **Denegado** |
| Obtener `/reports/x` autenticado normal | **Denegado** |
| Listar (consulta de grupo) `comments` sin filtrar por `owner` | **Denegado** |
`node herramientas/pruebas/social.mjs` prueba el comportamiento con reglas simuladas. Para ejecutar la regresión de F-02 contra el Emulator oficial (solo local, sin desplegar ni contactar el proyecto real), instala `firebase`, `firebase-tools` y `@firebase/rules-unit-testing` en un directorio temporal y sigue los pasos de `herramientas/pruebas/LEEME.md`.

## 6. Administrador y moderación
Las reglas tienen `isAdmin()` (reclamo `admin: true` en la cuenta). Con él ves el panel **Moderación** (menú del avatar > Moderación, o `#/admin`): denuncias con el contenido al lado, contenido reciente, y suspender o levantar cuentas. Para darte el permiso:
1. `npm i firebase-admin`
2. Firebase > Configuración del proyecto > Cuentas de servicio > **Generar nueva clave privada** y guárdala como `servidor/clave.json`.
   **⚠ Esa clave es secreta: no la subas a Netlify, no la pegues en ningún chat y no la guardes en un repositorio.**
3. `node servidor/set-admin.js tu@correo.com` (para quitarlo: añade `quitar`).
4. Cierra sesión y vuelve a entrar en la app.
La interfaz solo oculta el panel a los demás; lo que lo impide de verdad son las reglas.

## 7. Límites conocidos
- Las reglas **no pueden limitar la frecuencia** (spam de comentarios). Remedio futuro: Cloud Functions o App Check.
- El conteo agregado de comentarios realiza una lectura de agregación por publicación listada; listas grandes aumentan el número de consultas facturables.
- Quien borra su cuenta puede borrar sus propios comentarios y likes, pero no se pueden listar sin una consulta de grupo propia: `cuenta.borrar()` ya ofrece el gancho `alEliminar()` para que `muro-foro.js` los limpie.
