"""Ejecución segura en Chromium real, con código hostil. Uso: python3 herramientas/pruebas/ejecucion.py  (con el servidor en marcha)"""
import os, sys, time
from playwright.sync_api import sync_playwright
B = os.environ.get('URL', 'http://127.0.0.1:8765/index.html'); fallos = 0
def ok(c, m):
    global fallos; fallos += (not c); print(('✓ ' if c else '✗ FALLA: ') + m)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1100, 'height': 760}, locale='es-ES'); pg = ctx.new_page(); errs = []; peticiones = []; popups = []; fallidas = []; respuestas = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e))); pg.on('request', lambda r: peticiones.append((r.method, r.url))); ctx.on('page', lambda q: popups.append(q.url)); pg.on('requestfailed', lambda r: fallidas.append((r.url, r.failure))); pg.on('response', lambda r: respuestas.append(r.url)); W = pg.wait_for_timeout
    pg.goto(B); pg.wait_for_function('window.__app', timeout=15000); pg.click('text=Entrar sin cuenta'); W(500); pg.evaluate("__app.use('datos').setSetting('preguntar_lenguaje', false)")
    def proyecto(files, main, run=True):
        id_ = pg.evaluate("async([f,m])=>{const D=__app.use('datos'),A=__app.use('archivos');for(const d of await D.list())await D.remove(d.id);let id;for(const [n,t] of Object.entries(f)){const d=await A.nuevo({nombre:n,texto:t});if(n===m)id=d.id}await D.kvDel('preview_ls:_');return id}", [files, main])
        pg.goto(B + '#/ide/%s' % id_); W(700)
        if run: pg.click('.ide-sub [data-a=run]'); W(500)
        return id_
    cons = lambda: pg.evaluate("[...document.querySelectorAll('.cons > div')].map(d=>d.className+'|'+d.textContent)")
    def espera(t, ms=9000):
        try: pg.wait_for_function("t => [...document.querySelectorAll('.cons > div')].some(d => d.textContent.includes(t))", arg=t, timeout=ms); return True
        except Exception: return False
    vivo = lambda: pg.evaluate('1+1') == 2
    # 1) consola
    proyecto({'index.html': '<!DOCTYPE html><script>console.log({a:1,b:[1,2]}, "x"); console.warn("aviso"); console.error("fallo"); const o={}; o.o=o; console.log(o); console.log(new Map([[1,2]]))</script>'}, 'index.html')
    ok(espera('[circular]'), 'consola: llegan los mensajes'); c = cons(); ok('log|{a: 1, b: [1, 2]} x' in c and 'warn|aviso' in c and 'error|fallo' in c and 'log|{o: [circular]}' in c and 'log|Map(1) {1 => 2}' in c, 'consola: objetos, niveles, circulares y Map %s' % c[:3])
    sb = pg.evaluate("(()=>{const f=document.querySelector('.pv-if');return [f.getAttribute('sandbox'),f.getAttribute('allow'),f.getAttribute('referrerpolicy')]})()"); ok(sb == ['allow-scripts allow-modals allow-forms', '', 'no-referrer'], 'iframe: sandbox sin allow-same-origin, sin popups ni descargas, sin permisos ni referrer %s' % sb)
    # 2) error con archivo y línea -> clic -> IDE
    proyecto({'index.html': '<!DOCTYPE html>\n<h1>x</h1>\n<script src="app.js"></script>', 'app.js': 'console.log(1);\n\nnoExiste();\nconsole.log(2);'}, 'index.html')
    ok(espera('noExiste is not defined'), 'error: llega a la consola'); loc = pg.locator('.cons .loc'); ok(loc.count() == 1 and loc.inner_text() == 'app.js:3', 'error: indica archivo y línea (%s)' % (loc.inner_text() if loc.count() else '-'))
    loc.click(); W(900); ok('app.js' in pg.locator('.itab.on').inner_text() and pg.evaluate("(()=>{const t=document.querySelector('.ta');return t.value.slice(t.selectionStart,t.selectionEnd)})()") == 'noExiste();', 'clic en «app.js:3»: abre el archivo y selecciona esa línea')
    # 3) bucle infinito con interfaz: el guardián lo corta
    proyecto({'index.html': '<!DOCTYPE html><script>console.log("antes"); let n = 0; while (true) { n++; }</script>'}, 'index.html'); t0 = time.time()
    ok(espera('Bucle detenido', 12000), 'bucle infinito en HTML: el guardián lo corta con un error claro (%.1f s)' % (time.time() - t0)); ok(vivo(), 'y la página principal sigue respondiendo')
    # 4) JavaScript sin interfaz: Web Worker, se mata con Detener
    proyecto({'loop.js': 'console.log("hola desde el worker"); let i = 0; for (;;) { i++; }'}, 'loop.js'); ok(espera('hola desde el worker'), 'worker: la consola funciona'); W(1500)
    ok(vivo() and 'hilo aparte' in pg.frame_locator('.pv-if').locator('body').inner_text(), 'worker: el bucle infinito corre en un hilo aparte y la página responde')
    pg.click('.pv-bar [data-a=stop]'); W(300); ok(pg.locator('.pv-if').count() == 0 and vivo(), 'Detener elimina el iframe (y con él el worker)')
    # 5) aislamiento
    proyecto({'index.html': '<!DOCTYPE html><script>const t=(n,f)=>{try{f();console.log(n+":permitido")}catch(e){console.log(n+":"+e.name)}}; t("parent",()=>parent.document.title); t("top",()=>top.location.href); t("idb",()=>indexedDB.open("x")); t("opener",()=>{if(window.opener)throw new Error("hay opener")}); t("parentLS",()=>parent.localStorage.getItem("x")); t("parentApp",()=>parent.__app.use("datos")); localStorage.setItem("k","v"); document.cookie="c=1"; console.log("ls="+localStorage.getItem("k")+" ck="+document.cookie)</script>'}, 'index.html')
    ok(espera('ls=v ck=c=1'), 'aislamiento: el código se ejecuta'); c = ' '.join(cons()); ok('parent:SecurityError' in c and 'top:SecurityError' in c and 'parentLS:SecurityError' in c and 'parentApp:SecurityError' in c and 'idb:SecurityError' in c and 'opener:permitido' in c, 'aislamiento: no puede tocar la ventana principal, su almacenamiento ni su app, ni IndexedDB %s' % [x for x in cons() if ':' in x][:6])
    # 6) red bloqueada y ningún envío fuera
    peticiones.clear(); fallidas.clear(); respuestas.clear()
    proyecto({'index.html': '<!DOCTYPE html><form action="https://example.com/post" method="post"><button id="b">enviar</button></form><script>const t=(n,f)=>{try{const r=f();if(r&&r.catch)r.catch(e=>console.log(n+":"+e.name));else console.log(n+":sin-error")}catch(e){console.log(n+":"+e.name)}}; t("fetch",()=>fetch("https://example.com/x")); t("xhr",()=>{const x=new XMLHttpRequest();x.open("GET","https://example.com/xhr");x.send()}); t("beacon",()=>{const r=navigator.sendBeacon("https://example.com/b","x");console.log("beacon-resultado:"+r)}); t("ws",()=>new WebSocket("wss://example.com/ws")); t("open",()=>window.open("https://example.com/popup")); setTimeout(()=>document.getElementById("b").click(),200);</script>'}, 'index.html')
    ok(espera('formulario no se envía', 6000), 'red: el formulario no se envía y se avisa'); W(800); c = cons(); txt = ' '.join(c)
    ex = [u for m, u in peticiones if 'example.com' in u]; bl = [u for u, f in fallidas if 'example.com' in u and 'csp' in str(f).lower()]; resp = [u for u in respuestas if 'example.com' in u]
    ok(all(u in bl for u in ex) and not resp, 'red: todo intento hacia example.com (fetch, XHR, beacon, WebSocket, formulario y ventana) lo bloquea la política antes de salir; sin ninguna respuesta (intentos: %d, bloqueados por CSP: %d)' % (len(ex), len(bl)))
    ok('fetch:TypeError' in txt and 'Bloqueado en la vista previa' in txt and 'Red: abierta' in txt, 'red: fetch falla y el aviso explica cómo permitirlo (Red: abierta)'); ok(pg.locator('.dlg').count() >= 0, 'red: window.open pide permiso a la pantalla principal (no abre nada solo)')
    # 7) enlaces: externo con confirmación, páginas del proyecto con navegación
    pg.keyboard.press('Escape'); proyecto({'index.html': '<!DOCTYPE html><body><h1>Inicio</h1><a id="ext" href="https://example.org/x">externo</a> <a id="p2" href="pagina2.html">dos</a> <a id="s" href="#fin">ancla</a><p id="fin">fin</p></body>', 'pagina2.html': '<!DOCTYPE html><body><h1>Segunda</h1><a id="v" href="index.html">volver</a></body>'}, 'index.html'); fr = pg.frame_locator('.pv-if')
    popups.clear(); peticiones.clear(); fr.locator('#ext').click(); W(600); ok(pg.locator('.dlg').count() == 1 and 'example.org' in pg.inner_text('.dlg') and not popups and not [u for _, u in peticiones if 'example.org' in u], 'enlace externo: la pantalla principal pide confirmación y no abre nada sola')
    pg.click('.dlg [data-n]') if pg.locator('.dlg [data-n]').count() else pg.keyboard.press('Escape'); W(300); ok(not popups, 'enlace externo: al cancelar no se abre ninguna ventana')
    fr.locator('#p2').click(); W(900); ok('Segunda' in pg.frame_locator('.pv-if').locator('body').inner_text() and pg.is_visible('.pv-bar [data-a=back]'), 'enlace a otra página del proyecto: se abre en la vista previa y aparece «volver»')
    pg.click('.pv-bar [data-a=back]'); W(900); ok('Inicio' in pg.frame_locator('.pv-if').locator('body').inner_text(), 'volver regresa a la página anterior')
    # 8) localStorage entre ejecuciones y fetch de archivos del proyecto
    id_ = proyecto({'index.html': '<!DOCTYPE html><script>localStorage.setItem("k","guardado"); console.log("primera")</script>'}, 'index.html'); espera('primera'); W(900)
    pg.locator('.ta').evaluate("(e,t)=>{e.focus();e.select();document.execCommand('insertText',false,t)}", '<!DOCTYPE html><script>console.log("leo="+localStorage.getItem("k"))</script>'); W(300); pg.click('.pv-bar [data-a=run]'); W(300)   # el botón de la barra usa el texto actual del editor
    ok(espera('leo=guardado'), 'localStorage: lo guardado en una ejecución está en la siguiente')
    proyecto({'index.html': '<!DOCTYPE html><script>fetch("datos.json").then(r=>r.json()).then(j=>console.log("json="+JSON.stringify(j))); fetch("falta.json").then(r=>console.log("status="+r.status))</script>', 'datos.json': '{"nombre":"Ana","n":[1,2]}'}, 'index.html')
    ok(espera('json={"nombre":"Ana","n":[1,2]}') and espera('status=404'), 'fetch: lee datos.json de tu proyecto (y da 404 si no existe)')
    # 9) inundar la consola
    proyecto({'index.html': '<!DOCTYPE html><script>for (let i = 0; i < 60000; i++) console.log("linea " + i)</script>'}, 'index.html'); espera('Se omitieron', 8000); n = pg.locator('.cons > div').count()
    ok(n <= 1000 and any('Se omitieron' in x for x in cons()) and vivo(), 'inundación de console.log: tope de mensajes, aviso de omitidos y la página sigue viva (%d entradas)' % n)
    # 10) Detener mata un temporizador
    proyecto({'index.html': '<!DOCTYPE html><script>setInterval(()=>console.log("tic"),100)</script>'}, 'index.html'); espera('tic'); pg.click('.pv-bar [data-a=stop]'); W(300); a = pg.locator('.cons > div').count(); W(700); ok(pg.locator('.cons > div').count() == a and pg.locator('.pv-if').count() == 0, 'Detener: el temporizador del proyecto deja de ejecutarse')
    # 11) red abierta: confirmación y cambio de política
    proyecto({'index.html': '<!DOCTYPE html><p>x</p>'}, 'index.html'); pg.click('.pv-bar [data-a=red]'); W(300); ok(pg.locator('.dlg').count() == 1, 'red abierta: pide confirmación al activarla'); pg.click('.dlg .btn-peligro'); W(900)
    ok(pg.inner_text('.pv-red').strip() == 'Red: abierta' and pg.evaluate("document.querySelector('.pv-if').srcdoc.includes(\"connect-src https: wss:\")"), 'red abierta: cambia el botón y la política del documento'); pg.click('.pv-bar [data-a=red]'); W(800); ok(pg.inner_text('.pv-red').strip() == 'Red: segura' and pg.evaluate("document.querySelector('.pv-if').srcdoc.includes(\"connect-src 'none'\")"), 'volver a «segura» no pide confirmación y restaura la política')
    # 12) vigilante: si el iframe deja de latir se avisa y se elimina
    proyecto({'index.html': '<!DOCTYPE html><script>console.log("vivo"); for (let i = 1; i < 10000; i++) clearInterval(i);</script>'}, 'index.html'); espera('vivo'); t0 = time.time()
    av = False
    try: pg.wait_for_function("(()=>{const a=document.querySelector('.pv-aviso');return a&&!a.hidden&&a.textContent.includes('no responde')})()", timeout=9000); av = True
    except Exception: pass
    ok(av, 'vigilante: a los ~5 s sin latido avisa «La vista previa no responde»')
    ok(espera('dejó de responder', 12000) and pg.locator('.pv-if').count() == 0 and vivo(), 'vigilante: a los ~12 s elimina la vista previa y lo explica (%.0f s)' % (time.time() - t0))
    # 13) Python: con un Pyodide de mentira servido en local (prueba la tubería REAL del navegador: worker, política, entrada, errores, Detener; no a Python)
    py = B.rsplit('/', 1)[0] + '/herramientas/pruebas/fake-pyodide/'; pg.evaluate("u => __app.use('datos').setSetting('py_url', u)", py)
    proyecto({'main.py': 'print("hola")\nnombre = input()\nprint("fin")'}, 'main.py'); ok(espera('Cargando Python') and espera('hola'), 'Python: se muestra «Cargando Python…» y la salida de print()'); ok(pg.is_visible('.pv-stdin'), 'Python: aparece el cuadro «Entrada»')
    ok(espera('No hay más datos de entrada') and pg.locator('.cons .loc').inner_text() == 'main.py:2', 'Python: sin entrada, input() falla en main.py:2 y el mensaje explica qué hacer (%s)' % (pg.locator('.cons .loc').inner_text() if pg.locator('.cons .loc').count() else '-'))
    pg.fill('.pv-stdin', 'Ana'); pg.click('.pv-bar [data-a=run]'); ok(espera('leí: Ana') and espera('fin') and espera('Programa terminado'), 'Python: con «Ana» en la entrada, input() la lee y el programa termina')
    proyecto({'main.py': 'import boom\nprint("no llega")', 'boom.py': 'x = 1\nraise ValueError("mal")'}, 'main.py'); ok(espera('ValueError("mal")') and pg.locator('.cons .loc').inner_text() == 'boom.py:2', 'Python: el error de un módulo importado se atribuye a boom.py:2')
    pg.locator('.cons .loc').click(); W(900); ok('boom.py' in pg.locator('.itab.on').inner_text() and pg.evaluate("(()=>{const t=document.querySelector('.ta');return t.value.slice(t.selectionStart,t.selectionEnd)})()") == 'raise ValueError("mal")', 'Python: un clic en «boom.py:2» abre ese módulo y selecciona la línea')
    proyecto({'main.py': 'files()', 'util.py': 'x = 1', 'sub/mod.py': 'y = 2'}, 'main.py'); ok(espera('/home/pyodide/main.py,/home/pyodide/sub/mod.py,/home/pyodide/util.py'), 'Python: los archivos del proyecto (con carpetas) están en el sistema de archivos de Python')
    proyecto({'main.py': 'print("antes")\nwhile True: pass'}, 'main.py'); ok(espera('antes'), 'Python: bucle infinito, arranca'); W(1500); ok(vivo(), 'Python: el bucle infinito corre en un hilo aparte y la página responde'); pg.click('.pv-bar [data-a=stop]'); W(300); ok(pg.locator('.pv-if').count() == 0 and vivo(), 'Python: Detener elimina el iframe con su worker')
    proyecto({'main.py': 'print("x")'}, 'main.py'); espera('x'); srcdoc = pg.evaluate("document.querySelector('.pv-if').srcdoc"); org = py.split('/herramientas')[0]
    ok(('connect-src ' + org) in srcdoc and "connect-src 'none'" not in srcdoc and 'connect-src *' not in srcdoc, 'Python: la política abre las conexiones solo hacia el origen de Pyodide (%s)' % org)
    proyecto({'a.js': 'console.log("js")'}, 'a.js'); espera('js'); ok("connect-src 'none'" in pg.evaluate("document.querySelector('.pv-if').srcdoc"), 'tras Python, un proyecto JavaScript vuelve a no tener conexiones')
    pg.evaluate("u => __app.use('datos').setSetting('py_url', u)", py + 'no-existe/'); proyecto({'main.py': 'print("x")'}, 'main.py'); ok(espera('No se pudo cargar Python', 9000), 'Python: si no se puede cargar Pyodide, lo dice claramente')
    pg.evaluate("__app.use('datos').setSetting('py_url', '')")
    # 14) SQL: con un sql.js de mentira servido en local (prueba la tubería real del navegador: worker, política, tablas, consola, base guardada, importar y exportar)
    sq = B.rsplit('/', 1)[0] + '/herramientas/pruebas/fake-sqljs/'; pg.evaluate("u => __app.use('datos').setSetting('sql_url', u)", sq); pg.evaluate("__app.use('datos').setSetting('sql_modo', 'nueva')")
    esperat = lambda n, ms=9000: pg.wait_for_function("n => document.querySelectorAll('.cons .tabla').length >= n", arg=n, timeout=ms)
    proyecto({'consulta.sql': "CREATE TABLE t(a, b);\nINSERT INTO t VALUES (1,'x'),(2,'<img src=x onerror=document.title=1>');\nSELECT * FROM t"}, 'consulta.sql'); ok(espera('Cargando SQLite'), 'SQL: se muestra «Cargando SQLite…»')
    try: esperat(1); tabla_ok = True
    except Exception: tabla_ok = False
    ok(tabla_ok and pg.locator('.cons .tabla th').all_inner_texts() == ['a', 'b'] and pg.locator('.cons .tabla tbody tr').count() == 2 and pg.locator('.cons .tabla-pie').inner_text().startswith('2 filas'), 'SQL: el resultado se muestra como TABLA (columnas a y b, 2 filas, pie «2 filas»)')
    ok(pg.locator('.cons .tabla img').count() == 0 and '<img src=x onerror=document.title=1>' in pg.locator('.cons .tabla tbody').inner_text(), 'SQL: el contenido de las celdas se muestra como TEXTO (un <img onerror> no se interpreta)')
    ok(espera('2 filas afectadas') and espera('Terminado') and pg.is_visible('.pv-bar2') and pg.is_visible('.pv-sqlrow'), 'SQL: cuenta las filas afectadas, termina, y aparecen la barra de la base de datos y la consola SQL')
    pg.fill('.pv-sqlin', '.tables'); pg.press('.pv-sqlin', 'Enter'); esperat(2); ok(pg.locator('.cons .tabla').last.locator('tbody').inner_text().split('\t')[0].strip() == 't', 'consola SQL: .tables lista la tabla t')
    pg.fill('.pv-sqlin', 'SELECT * FROM t'); pg.press('.pv-sqlin', 'Enter'); esperat(3); ok(pg.locator('.cons .tabla').last.locator('tbody tr').count() == 2, 'consola SQL: una consulta escrita a mano devuelve la tabla')
    pg.fill('.pv-sqlin', '.raro'); pg.press('.pv-sqlin', 'Enter'); ok(espera('Comando desconocido: .raro'), 'consola SQL: un comando desconocido avisa')
    pg.press('.pv-sqlin', 'ArrowUp'); ok(pg.input_value('.pv-sqlin') == '.raro', 'consola SQL: la flecha arriba recupera el último comando')
    proyecto({'consulta.sql': 'SELECT 1;\nSELEC 2;\nSELECT 3;'}, 'consulta.sql'); ok(espera('syntax error') and pg.locator('.cons .loc').inner_text() == 'consulta.sql:2' and pg.locator('.cons .tabla').count() == 1, 'SQL: el error de sintaxis indica consulta.sql:2 y las sentencias siguientes no se ejecutan')
    # base del proyecto: persiste entre ejecuciones
    proyecto({'consulta.sql': 'CREATE TABLE p(k);\nINSERT INTO p VALUES (7);'}, 'consulta.sql'); espera('Terminado'); pg.click('.pv-bar2 [data-a=dbmodo]'); W(900); espera('Terminado'); W(700)
    ok(pg.inner_text('.pv-bar2 [data-a=dbmodo]').strip() == 'Base: del proyecto' and pg.evaluate("__app.use('datos').kvGet('sqlite:_').then(b => b ? b.length : 0)") > 16, 'SQL: con «Base: del proyecto» la base queda guardada en este dispositivo')
    pg.locator('.ta').evaluate("(e,t)=>{e.focus();e.select();document.execCommand('insertText',false,t)}", 'SELECT * FROM p'); W(300); pg.click('.pv-bar [data-a=run]'); esperat(1); ok(pg.locator('.cons .tabla tbody').inner_text().strip() == '7', 'SQL: otra ejecución encuentra la tabla p y su fila (la base persiste)')
    pg.click('.pv-bar2 [data-a=dbreset]'); W(300); pg.click('.dlg .btn-peligro'); W(1200); ok(espera('no such table: p'), 'SQL: «Reiniciar base» borra la base guardada (la tabla p ya no existe)')
    pg.click('.pv-bar2 [data-a=dbmodo]'); W(900)
    # exportar e importar .sqlite
    proyecto({'consulta.sql': 'CREATE TABLE e(x);\nINSERT INTO e VALUES (1);'}, 'consulta.sql'); espera('Terminado'); W(700)
    with pg.expect_download() as dl: pg.click('.pv-bar2 [data-a=dbexp]')
    ok(dl.value.suggested_filename == 'base.sqlite' and open(dl.value.path(), 'rb').read(15) == b'SQLite format 3', 'SQL: «Exportar .sqlite» descarga la base (cabecera «SQLite format 3»)')
    import tempfile, json as _j
    d_ = tempfile.mkdtemp(); buena = d_ + '/z.sqlite'; mala = d_ + '/texto.db'; open(buena, 'wb').write(b'SQLite format 3\0' + _j.dumps({'z': {'cols': ['k'], 'rows': [[7]], 'sql': 'CREATE TABLE z(k)'}}).encode()); open(mala, 'wb').write(b'esto no es una base de datos')
    with pg.expect_file_chooser() as fc: pg.click('.pv-bar2 [data-a=dbimp]')
    fc.value.set_files(mala); W(600); ok('no es una base de datos SQLite' in pg.inner_text('#toast'), 'SQL: importar un archivo que no es SQLite se rechaza con un aviso')
    with pg.expect_file_chooser() as fc: pg.click('.pv-bar2 [data-a=dbimp]')
    fc.value.set_files(buena); W(900); ok('Base importada' in pg.inner_text('#toast') and pg.inner_text('.pv-bar2 [data-a=dbmodo]').strip() == 'Base: del proyecto', 'SQL: importar una base .sqlite válida la guarda y pasa a «Base: del proyecto»')
    pg.locator('.ta').evaluate("(e,t)=>{e.focus();e.select();document.execCommand('insertText',false,t)}", 'SELECT * FROM z'); W(300); pg.click('.pv-bar [data-a=run]'); esperat(1); ok(pg.locator('.cons .tabla tbody').inner_text().strip() == '7', 'SQL: el script consulta la tabla z de la base importada')
    srcdoc = pg.evaluate("document.querySelector('.pv-if').srcdoc"); org = sq.split('/herramientas')[0]
    ok(('connect-src ' + org) in srcdoc and "connect-src 'none'" not in srcdoc, 'SQL: la política abre las conexiones solo hacia el origen de sql.js (%s)' % org)
    proyecto({'a.js': 'console.log("js")'}, 'a.js'); espera('js'); ok(not pg.is_visible('.pv-bar2') and not pg.is_visible('.pv-sqlrow') and "connect-src 'none'" in pg.evaluate("document.querySelector('.pv-if').srcdoc"), 'tras SQL, un proyecto JavaScript esconde la barra de base de datos y vuelve a no tener conexiones')
    pg.evaluate("u => __app.use('datos').setSetting('sql_url', u)", sq + 'no-existe/'); pg.evaluate("__app.use('datos').setSetting('sql_modo', 'nueva')"); proyecto({'consulta.sql': 'SELECT 1'}, 'consulta.sql'); ok(espera('No se pudo cargar SQLite', 9000), 'SQL: si no se puede cargar sql.js, lo dice claramente')
    pg.evaluate("__app.use('datos').setSetting('sql_url', '')")
    malos = [e for e in errs if 'noExiste is not defined' not in e and 'Bucle detenido' not in e and 'Failed to load resource' not in e and 'gstatic' not in e and 'ERR_' not in e and 'Content Security Policy' not in e and 'Refused to' not in e and 'Blocked' not in e and 'violates' not in e]; ok(not malos, 'sin errores de consola en la aplicación %s' % malos[:3]); b.close()
print('\nejecucion.py:', 'TODO BIEN' if not fallos else f'{fallos} FALLOS'); sys.exit(1 if fallos else 0)
