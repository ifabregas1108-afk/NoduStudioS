# Pruebas del proyecto
Todas viven aquí para que no se pierdan. Se ejecutan desde la carpeta raíz del proyecto.
| Qué | Cómo | Qué comprueba |
|---|---|---|
| `node herramientas/auditar.mjs` | solo Node | imports, módulos, dependencias, CSS, sw.js y traducciones |
| `node herramientas/pruebas/base.mjs` | solo Node | módulos base: arranque, datos y sincronización, cuenta, idiomas, temas, lenguajes, archivos, papelera, versiones, móvil y ejecutar |
| `node herramientas/pruebas/social.mjs` | solo Node | muro, foro, likes, comentarios, notificaciones y las reglas de Firestore (con `herramientas/firestore-falso.js`) |
| `firestore-emulador.mjs` | Firebase Emulator + Java + dependencias Node temporales | F-02: las reglas rechazan escrituras al contador y la consulta de agregación cuenta los comentarios locales |
| `node herramientas/pruebas/biblioteca.mjs` | solo Node | los 16 ejemplos (JS compila, JSON válido, límites de las reglas), filtros, guardar en fragmentos/archivos y compartir en la comunidad |
| `node herramientas/pruebas/moderacion.mjs` | solo Node | denuncias, borrar contenido, suspensiones y que las reglas los protegen |
| `python3 herramientas/pruebas/moderacion.py` | Chromium + servidor | el panel de moderación de principio a fin (denunciar, suspender, eliminar, levantar) |
| `node herramientas/pruebas/ejecucion.mjs` | solo Node | ejecución segura: política CSP, guardián de bucles, documento y mapa de líneas, y el código que corre dentro del iframe y del worker |
| `python3 herramientas/pruebas/ejecucion.py` | Chromium + servidor | ejecución segura con código hostil: aislamiento, red bloqueada, bucles, enlaces, formularios, inundación de consola, vigilante (tarda ~1 min; incluye Python con un Pyodide simulado en `fake-pyodide/` y SQL con un sql.js simulado en `fake-sqljs/`) |
| `node --no-warnings herramientas/pruebas/sql.mjs` | solo Node 22.5+ | SQL: separador de sentencias, CSV, ejemplos y el worker contra un SQLite REAL (`node:sqlite`) |
| `node herramientas/pruebas/plazos.mjs` | solo Node | plazos de proyecto: fechas, estados, orden, calendario (.ics) y guardado |
| `node herramientas/pruebas/sincronizacion.mjs` | solo Node | que la sincronización nunca pierda cambios (conflictos, borrados, documentos antiguos) |
| `node herramientas/pruebas/iconos.mjs` | solo Node | iconos y manifiesto: tamaños, adaptables, iOS sin transparencia, caché |
| `node herramientas/pruebas/resaltado.mjs` | solo Node | minimapa y colores del código: tokens, trazado, contraste |
| `node herramientas/pruebas/ide.mjs` | solo Node | búsqueda en todos los archivos |
| `node herramientas/pruebas/comentarios.mjs` | solo Node | comentarios y reportes: validar, enviar, límite diario, reglas y gestión desde el panel |
| `node herramientas/pruebas/zip.mjs` | solo Node (Python opcional) | el ZIP: crear, leer, ataques (zip slip y bombas ZIP), importar y exportar proyectos |
| `node herramientas/pruebas/legal.mjs` | solo Node | textos legales: coherencia es/en, datos del responsable, y que lo que prometen existe en la app |
| `python3 herramientas/pruebas/humo.py` | Chromium + servidor (ver cabecera del archivo) | recorrido completo: acceso, IDE, vista previa, insertar, buscar, versiones, proyectos, temas, perfil, login simulado, social, campanita, idiomas |
`firestore-falso.js` copia a mano las reglas de `servidor/firestore.rules`: si cambias las reglas, cambia también la función `puede()` de ese archivo.

Para ejecutar la prueba contra el Emulator oficial sin instalar dependencias en el proyecto ni conectar con Firebase remoto:
```sh
npm install --prefix /tmp/nodu-firebase-test firebase firebase-tools @firebase/rules-unit-testing
NODU_TEST_MODULES=/tmp/nodu-firebase-test/node_modules /tmp/nodu-firebase-test/node_modules/.bin/firebase emulators:exec \
  --config herramientas/pruebas/firestore-emulador.json --project demo-nodustudio --only firestore \
  "NODU_TEST_MODULES=/tmp/nodu-firebase-test/node_modules node herramientas/pruebas/firestore-emulador.mjs"
```
La prueba carga `firestore.rules` directamente desde este repositorio y usa el proyecto local `demo-nodustudio`; no despliega reglas ni requiere credenciales.
| `python3 herramientas/pruebas/capturas.py CARPETA` | Chromium + servidor | capturas de las pantallas principales en móvil, tablet y PC para revisarlas a ojo |
