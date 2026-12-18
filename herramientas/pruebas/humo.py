"""Recorrido completo de la app en Chromium (móvil). Necesita: pip install playwright && playwright install chromium
Uso:  (dentro de la carpeta del proyecto)  python3 -m http.server 8765 &   y luego   python3 herramientas/pruebas/humo.py"""
import os, sys
from playwright.sync_api import sync_playwright
B = os.environ.get('URL', 'http://127.0.0.1:8765/index.html'); fallos = 0
def ok(c, m):
    global fallos; fallos += (not c); print(('✓ ' if c else '✗ FALLA: ') + m)
ANA = "{uid:'ana',email:'ana@x.com',nombre:'Ana',verified:true}"; BOB = "{uid:'bob',email:'bob@x.com',nombre:'Bob',verified:true}"
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 800}, locale='es-ES'); pg = ctx.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    W = pg.wait_for_timeout
    def texto(s):  # reemplaza todo el texto del editor
        pg.locator('.ta').evaluate("(e,t)=>{e.focus();e.select();document.execCommand('insertText',false,t)}", s); W(250)
    pg.goto(B); pg.wait_for_function('window.__app', timeout=15000); ok('Continuar con Google' in pg.inner_text('#view'), 'pantalla de acceso')
    try:
        pg.wait_for_function("(()=>{const i=document.querySelector('.logo-marca');return !!i&&i.complete&&i.naturalWidth>0})()", timeout=6000); ok(True, 'el logo se ve en la pantalla de acceso')
    except Exception: ok(False, 'el logo se ve en la pantalla de acceso')
    ok(pg.locator('.legal-min a').count() == 2, 'el acceso enlaza Términos y Política de privacidad'); pg.click('.legal-min a >> nth=1'); W(500)
    ok('Política de privacidad' in pg.inner_text('.legal-cab h1') and '#/legal/privacidad' in pg.evaluate('location.hash') and pg.locator('.legal-cuerpo h2').count() == 9, 'la información legal se abre sin haber entrado')
    pg.click('.legal .chip >> text=Preguntas frecuentes'); W(300); pg.click('.legal details >> nth=0 >> summary'); W(200); ok(pg.locator('.legal details[open]').count() == 1, 'FAQ desplegable'); pg.click('.legal-cab a'); W(500); ok('Continuar con Google' in pg.inner_text('#view'), 'volver lleva al acceso')
    pg.click('text=Entrar sin cuenta'); W(600); ok(pg.is_visible('#nav') and 'Hola' in pg.inner_text('#view'), 'entrar sin cuenta: inicio y navegación')
    pg.evaluate("__app.use('datos').setSetting('preguntar_lenguaje', false)")   # la ventana de lenguaje se prueba más abajo; aquí estorbaría
    pg.click('#nav [data-r=ide]'); W(900); ok(pg.locator('.itab.on').inner_text().startswith('index.html'), 'IDE abre index.html')
    texto('<!DOCTYPE html><h1>Hola</h1>'); pg.click('[data-a=run]'); W(900); ok(pg.frame_locator('.pv-if').locator('h1').inner_text() == 'Hola', 'vista previa'); pg.click('[data-a=cerrarpv]')
    pg.click('[data-a=insertar]'); W(300); ok(pg.locator('.hoja .frag').count() > 0, 'Insertar: fragmentos'); pg.click('.hoja .x')
    pg.locator('.ta').click(); pg.keyboard.press('Control+f'); W(200); ok(pg.locator('.ide-find').is_visible(), 'búsqueda (Ctrl+F)')
    pg.fill('.f-q', 'Hola'); pg.click('[data-a=f-todos]'); W(400); ok(pg.locator('.f-res .f-it').count() >= 1 and 'index.html' in pg.inner_text('.f-res'), 'búsqueda en todos los archivos (%s)' % pg.inner_text('.f-n'))
    pg.click('.f-res .f-it >> nth=0'); W(400); ok(pg.evaluate("(()=>{const t=document.querySelector('.ta');return t.value.slice(t.selectionStart,t.selectionEnd)})()").startswith('<!DOCTYPE'), 'tocar un resultado abre el archivo y selecciona la línea')
    pg.locator('.f-q').press('Escape'); W(200); ok(not pg.is_visible('.f-res'), 'al cerrar la búsqueda se ocultan también los resultados')
    pg.click('[data-a=mas]'); W(300); pg.click('.hoja .item >> text=Modo Zen'); W(400); ok(pg.evaluate('document.body.classList.contains("zen")') and not pg.is_visible('#nav') and not pg.is_visible('.ide-bar') and pg.is_visible('#zx'), 'Modo Zen: se ocultan navegación y barras')
    pg.reload(); pg.wait_for_function('window.__app'); W(800); ok(not pg.evaluate('document.body.classList.contains("zen")'), 'el Zen no se queda activado al reabrir la app'); pg.click('#nav [data-r=ide]'); W(800); pg.click('[data-a=mas]'); W(300); pg.click('.hoja .item >> text=Modo Zen'); W(300); pg.click('#zx'); W(300); ok(pg.is_visible('#nav') and pg.is_visible('.ide-bar'), 'salir del Zen con la X')
    pg.locator('.ta').press('Control+s'); W(300); pg.click('[data-a=mas]'); W(300); pg.click('.hoja .item >> text=Historial de versiones'); W(900); ok(pg.locator('.ver-it').count() >= 1, 'historial de versiones')
    pg.goto(B + '#/proyectos'); W(700); ok(pg.locator('.arch').count() >= 1, 'Mis proyectos')
    # importar un proyecto en ZIP (con carpetas, una imagen y una ruta peligrosa) y exportarlo todo
    import zipfile, tempfile
    zp = tempfile.mkdtemp() + '/miweb.zip'
    with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('miweb/index.html', '<!DOCTYPE html><link rel="stylesheet" href="css/estilos.css"><h1>Hola ZIP</h1>'); z.writestr('miweb/css/estilos.css', 'h1{color:rgb(1,2,3)}'); z.writestr('miweb/logo.png', b'\x89PNG\0\0\0'); z.writestr('../evil.txt', 'x')
    with pg.expect_file_chooser() as fc: pg.click('[data-a=imp]')
    fc.value.set_files(zp); W(1000)
    ok('Importados: 2 · omitidos: 2' in pg.inner_text('#toast') and pg.locator('.hoja .item').count() == 2, 'importar ZIP: 2 archivos entran, la imagen y la ruta peligrosa se omiten y se explica (%s)' % pg.inner_text('#toast')[:40]); pg.click('.hoja .x'); W(300)
    ok('css/estilos.css' in pg.inner_text('#view') and 'index (2).html' in pg.inner_text('#view'), 'las carpetas se conservan y no se pisa lo que ya había')
    pg.click('.arch a >> text=index (2).html'); W(900); pg.click('[data-a=run]'); W(900)
    ok(pg.frames[-1].evaluate("getComputedStyle(document.querySelector('h1')).color") == 'rgb(1, 2, 3)', 'la vista previa aplica css/estilos.css (rutas con carpeta)'); pg.click('[data-a=cerrarpv]')
    pg.goto(B + '#/proyectos'); W(700)
    with pg.expect_download() as dl: pg.click('[data-a=zip]')
    d = dl.value
    with zipfile.ZipFile(d.path()) as z: nombres = z.namelist(); mal = z.testzip()
    ok(d.suggested_filename.startswith('mis-proyectos-') and 'css/estilos.css' in nombres and 'index (2).html' in nombres and mal is None, 'exportar todo en un ZIP válido con sus carpetas (%d archivos)' % len(nombres))
    pg.evaluate("async()=>{const A=__app.use('archivos');const d=await A.nuevo({nombre:'tmp.txt',texto:'adiós'});await A.borrar(d.id)}"); pg.goto(B + '#/papelera'); W(700); ok(pg.locator('.arch').count() == 1 and 'tmp.txt' in pg.inner_text('.arch'), 'papelera: el archivo borrado aparece')
    pg.click('.arch [data-a=rest]'); W(500); ok(pg.locator('.vacio').count() == 1, 'papelera: restaurar'); pg.goto(B + '#/proyectos'); W(600); ok('tmp.txt' in pg.inner_text('#view'), 'el archivo restaurado vuelve a Mis proyectos')
    pg.goto(B + '#/guardados'); W(500); ok('Aún no tienes fragmentos' in pg.inner_text('#view'), 'fragmentos: vacío al principio')
    pg.goto(B + '#/ajustes'); W(600); pg.click('label.tema:has-text("Claro")'); W(300); ok(pg.evaluate('document.documentElement.dataset.tema') == 'claro', 'tema claro')
    V = lambda k: pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('%s').trim()" % k)
    pg.fill('input[data-k=c3]', '#ff0000'); W(300); ok(V('--c3') == '#ff0000', 'color propio para las palabras clave')
    pg.fill('input[data-k=c1]', '#fefefe'); W(300); ok(pg.is_visible('#aviso-cont'), 'avisa de poco contraste con el fondo')
    pg.click('[data-a=reset-cod]'); W(300); ok(V('--c3') != '#ff0000' and not pg.is_visible('#aviso-cont'), 'restablecer colores del código')
    pg.fill('input[data-k=c3]', '#ff0000'); W(300); pg.check('#mm'); W(200)
    pg.click('#nav [data-r=ide]'); W(1000); ok(pg.evaluate("getComputedStyle(document.querySelector('.hl .k3')).color") == 'rgb(255, 0, 0)', 'el editor usa el color elegido')
    ok(pg.is_visible('.mm') and pg.evaluate("(()=>{const c=document.querySelector('.mm canvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]>0)return true;return false})()"), 'minimapa visible y dibujado')
    pg.locator('.ta').evaluate("(e,t)=>{e.focus();e.select();document.execCommand('insertText',false,t)}", '\n'.join('const v%d = "texto" + %d;' % (i, i) for i in range(300))); W(500)
    bb = pg.locator('.mm').bounding_box(); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] - 8); W(300); ok(pg.evaluate("document.querySelector('.ta').scrollTop") > 100, 'tocar el minimapa desplaza el editor')
    pg.click('[data-a=mas]'); W(300); pg.click('.hoja .item >> text=Ocultar minimapa'); W(300); ok(pg.locator('.mm').count() == 0, 'ocultar el minimapa desde el menú')
    pg.goto(B + '#/ajustes'); W(500); pg.click('[data-a=reset-cod]'); W(200); ok(not pg.is_checked('#mm'), 'el ajuste del minimapa se recuerda (apagado)')
    # temas de serie y personalización: Dracula, fuente, tamaño e imagen de fondo
    import zlib, struct, tempfile
    def png(w, h):
        raw = b''.join(b'\0' + b''.join(bytes((x * 255 // w, y * 255 // h, 160)) for x in range(w)) for y in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
        return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
    foto = tempfile.mkdtemp() + '/fondo.png'; open(foto, 'wb').write(png(320, 200))
    pg.click('label.tema:has-text("Dracula")'); W(300); ok(pg.evaluate('document.documentElement.dataset.tema') == 'dracula' and V('--bg') == '#282a36', 'tema Dracula')
    pg.click('label.tema:has-text("Consola")'); W(300); ok(pg.evaluate("getComputedStyle(document.body).fontFamily").lower().startswith('ui-monospace') or 'mono' in pg.evaluate("getComputedStyle(document.body).fontFamily").lower(), 'tema Consola: toda la interfaz con letra de terminal')
    pg.select_option('#f-cod', 'courier'); pg.fill('#tam', '18'); W(300); ok(V('--tam-codigo') == '18px' and 'Courier' in V('--fuente-codigo'), 'fuente y tamaño del código')
    with pg.expect_file_chooser() as fc: pg.click('[data-a=img]')
    fc.value.set_files(foto); W(1500); ok(pg.evaluate('document.body.classList.contains("con-fondo")') and V('--fondo-img').startswith('url("data:image/jpeg'), 'imagen de fondo elegida (se reduce y se guarda como JPEG)')
    pg.click('#nav [data-r=ide]'); W(900); fx = pg.evaluate("(()=>{const a=getComputedStyle(document.querySelector('.ta')),b=getComputedStyle(document.querySelector('.hl'));return [a.fontSize,b.fontSize,a.fontFamily.includes('Courier'),b.fontFamily.includes('Courier'),a.lineHeight==b.lineHeight]})()")
    ok(fx == ['18px', '18px', True, True, True], 'el editor usa la fuente y el tamaño elegidos (texto y resaltado alineados) %s' % fx)
    pg.screenshot(path='/tmp/s_personalizado.png'); pg.reload(); pg.wait_for_function('window.__app'); W(1200); ok(pg.evaluate('document.body.classList.contains("con-fondo")') and V('--tam-codigo') == '18px', 'la personalización se conserva al reabrir la app')
    pg.goto(B + '#/ajustes'); W(500); pg.click('[data-a=img-x]'); W(300); ok(not pg.evaluate('document.body.classList.contains("con-fondo")'), 'quitar la imagen de fondo')
    pg.click('[data-a=reset-pers]'); W(400); ok(V('--tam-codigo') == '' and V('--fuente-codigo') == '', 'restablecer fuentes y fondo'); pg.click('label.tema:has-text("Claro")'); W(300)
    pg.goto(B + '#/perfil'); W(600); ok('Modo sin cuenta' in pg.inner_text('#view'), 'perfil sin cuenta')
    # con cuenta (Firebase simulado)
    pg.evaluate("async()=>{const m=await import('/herramientas/firestore-falso.js');window.__fake=m.crearFalso();__app.use('datos')._test.setFirebase(__fake.F);__fake.preparar(%s)}" % ANA)
    pg.click('[data-a=salir]'); W(600); pg.click('text=Continuar con Google'); W(900); ok(pg.is_visible('#nav') and '#/login' not in pg.evaluate('location.hash'), 'login con Google (simulado)')
    pg.click('#nav [data-r=social]'); W(700); pg.click('[data-a=nuevo]'); W(400); pg.fill('.comp [name=title]', 'Prueba'); pg.fill('.comp [name=code]', 'let a = 1'); pg.click('.comp button'); W(900)
    ok(pg.locator('.post').count() == 1, 'publicar en el muro'); pg.goto(B + '#/publicaciones'); W(900); ok(pg.locator('a.post').count() == 1 and 'Prueba' in pg.inner_text('a.post'), 'Mis publicaciones lista la mía'); pg.goto(B + '#/social'); W(700); pg.click('.post [data-a=like]'); W(500); ok(pg.locator('.post [data-a=like] span').inner_text() == '1', 'like')
    pg.evaluate("__fake.entrarComo(%s)" % BOB); W(500); pg.goto(B + '#/social'); W(900); pg.click('.post h3'); W(700); pg.fill('.nuevo-c textarea', 'hola'); pg.click('.nuevo-c button'); W(800)
    pg.evaluate("__fake.entrarComo(%s)" % ANA); W(1300); ok(pg.is_visible('#c-n') and pg.inner_text('#c-n') == '1', 'campanita avisa del comentario (%s)' % pg.inner_text('#c-n'))
    # biblioteca
    pg.click('#nav [data-r=biblioteca]'); W(700); ok(pg.locator('.rec').count() == 18, 'biblioteca: 18 ejemplos incluidos')
    pg.fill('.rec-q', 'debounce'); W(300); ok(pg.locator('.rec').count() == 1, 'búsqueda por texto'); pg.fill('.rec-q', ''); W(200)
    pg.click('.rec-langs [data-l=css]'); W(300); ok(pg.locator('.rec').count() == 4, 'filtro por lenguaje (CSS)'); pg.click('.rec-langs [data-l=""]'); W(200)
    pg.fill('.rec-q', 'debounce'); pg.click('.rec [data-a=frag]'); W(400); ok('fragmentos' in pg.inner_text('#toast'), 'guardar en mis fragmentos')
    pg.goto(B + '#/guardados'); W(500); ok('Debounce' in pg.inner_text('.arch'), 'Mis fragmentos lista lo guardado'); pg.click('.arch [data-a=rm]'); W(300); ok('Aún no tienes fragmentos' in pg.inner_text('#view'), 'borrar un fragmento'); pg.goto(B + '#/biblioteca'); W(600); pg.fill('.rec-q', 'debounce'); pg.click('.rec [data-a=frag]'); W(300)   # se vuelve a guardar para el paso siguiente
    pg.click('.rec [data-a=arch]'); W(1000); ok('debounce.js' in pg.locator('.itab.on').inner_text() and 'function debounce' in pg.locator('.ta').input_value(), 'guardar como archivo y abrirlo en el IDE')
    pg.click('[data-a=insertar]'); W(300); ok('Debounce' in pg.locator('.hoja .frag').all_inner_texts().__str__(), 'el fragmento guardado aparece en Insertar'); pg.click('.hoja .x')
    pg.goto(B + '#/biblioteca'); W(700); pg.click('[data-tab=co]'); W(700); ok(pg.is_visible('.rec-comp'), 'pestaña Comunidad con botón Compartir')
    pg.click('.rec-comp'); W(400); pg.fill('.comp [name=title]', 'Mi utilidad'); pg.select_option('.comp [name=cat]', 'Script'); pg.fill('.comp [name=code]', 'echo hola'); pg.fill('.comp [name=tags]', 'bash, demo'); pg.click('.comp button'); W(1000)
    ok(pg.locator('.rec').count() == 1 and 'Mi utilidad' in pg.inner_text('.rec') and 'Script' in pg.inner_text('.rec .chip'), 'compartir en la comunidad y verlo en la lista')
    pg.click('.rec [data-a=ver]'); W(800); ok('/social/post/library/' in pg.evaluate('location.hash') and pg.get_attribute('.soc-cab a', 'href') == '#/biblioteca', 'detalle con likes y comentarios; volver a la biblioteca')
    # conflicto de sincronización: cambios locales pendientes + cambio posterior en la nube
    pg.evaluate("async()=>{const A=__app.use('archivos'),D=__app.use('datos');const d=await A.nuevo({nombre:'conflicto.txt',texto:'base'});await D.sync();await new Promise(r=>setTimeout(r,5));const x=await D.get(d.id);await D.save({...x,text:'MI CAMBIO LOCAL'});__fake.store.set('users/ana/docs/'+d.id,{name:'conflicto.txt',text:'CAMBIO REMOTO',p:'',ts:Date.now()+5000});window.__cid=d.id}")
    pg.goto(B + '#/inicio'); W(700); pg.click('[data-a=sync]'); W(3200)
    ok('conflicto (conflicto).txt' in pg.inner_text('#toast'), 'conflicto: la pantalla avisa y dice cómo se llama la copia (%s)' % pg.inner_text('#toast')[:70])
    ok(pg.evaluate("__app.use('datos').get(__cid).then(d=>d.text)") == 'MI CAMBIO LOCAL', 'conflicto: mi cambio local sigue intacto')
    pg.goto(B + '#/proyectos'); W(700); ok('conflicto (conflicto).txt' in pg.inner_text('#view'), 'conflicto: la versión de la nube aparece como copia en Mis proyectos')
    # ventana «¿Qué vas a programar?» al tocar IDE
    import datetime
    D = lambda: pg.evaluate("__app.use('datos').setting('preguntar_lenguaje')")
    pg.evaluate("__app.use('datos').setSetting('preguntar_lenguaje', true)"); pg.goto(B + '#/inicio'); W(500); pg.click('#nav [data-r=ide]'); W(500)
    ok(pg.is_visible('.leng-grid') and pg.locator('.leng').count() == 22, 'al tocar IDE aparece la ventana con los lenguajes (%d)' % pg.locator('.leng').count())
    pg.click('.leng[data-l=go]'); W(900); ok('main.go' in pg.locator('.itab.on').inner_text() and 'package main' in pg.locator('.ta').input_value() and pg.locator('.hl .k3').count() > 0, 'elegir Go crea main.go con su plantilla ya coloreada')
    pg.click('#nav [data-r=ide]'); W(300); ok(not pg.is_visible('.leng-grid'), 'estando ya en el IDE, tocar IDE no vuelve a preguntar')
    pg.goto(B + '#/inicio'); W(500); pg.click('.card[href="#/ide"], a[href="#/ide"]'); W(500); ok(pg.is_visible('.leng-grid'), 'la tarjeta IDE de Inicio también abre la ventana')
    pg.check('[data-no]'); pg.click('[data-cont]'); W(800); ok(D() is False and pg.evaluate('location.hash').startswith('#/ide/'), '«No volver a preguntar» + continuar donde lo dejaste')
    pg.goto(B + '#/inicio'); W(400); pg.click('#nav [data-r=ide]'); W(500); ok(not pg.is_visible('.leng-grid') and pg.evaluate('location.hash').startswith('#/ide'), 'ya no pregunta y entra directo')
    pg.goto(B + '#/ajustes'); W(500); pg.check('#ask'); W(200); ok(D() is not False, 'Ajustes permite volver a activar la pregunta')
    pg.goto(B + '#/inicio'); W(400); pg.click('#nav [data-r=ide]'); W(400); ok(pg.is_visible('.leng-grid'), 'y la ventana vuelve a salir'); pg.click('.hoja .x'); W(200); pg.evaluate("__app.use('datos').setSetting('preguntar_lenguaje', false)")
    # plazos de proyecto
    dos = (datetime.date.today() + datetime.timedelta(days=2)).isoformat()
    pg.click('#nav .n-av'); W(300); pg.click('.hoja .item >> text=Plazos de proyectos'); W(500); ok('Aún no tienes plazos' in pg.inner_text('#view'), 'plazos: pantalla vacía al principio')
    pg.click('[data-a=nuevo]'); W(300); pg.fill('form [name=nombre]', 'Entrega web'); pg.fill('form [name=fecha]', dos); pg.fill('form [name=nota]', 'Revisar el formulario, la web y los textos'); pg.click('form button'); W(700)
    ok(pg.locator('.plazo').count() == 1 and 'Entrega web' in pg.inner_text('.plazo') and 'Faltan 2 días' in pg.inner_text('.plazo'), 'plazos: se crea con cuenta atrás (%s)' % pg.inner_text('.plazo .chip'))
    pg.goto(B + '#/inicio'); W(900); ok(pg.is_visible('.badge.plazo-pronto') and 'Entrega web' in pg.inner_text('.badge.plazo-pronto'), 'Inicio muestra el próximo plazo')
    pg.goto(B + '#/plazos'); W(500)
    with pg.expect_download() as dl: pg.click('[data-a=ics]')
    ic = open(dl.value.path(), encoding='utf-8').read(); ok(dl.value.suggested_filename == 'entrega-web.ics' and 'BEGIN:VCALENDAR' in ic and 'SUMMARY:Plazo: Entrega web' in ic and 'TRIGGER:-P1D' in ic and ('DTSTART;VALUE=DATE:' + dos.replace('-', '')) in ic, 'plazos: «Añadir al calendario» descarga un .ics correcto')
    pg.click('[data-a=editar]'); W(300); pg.fill('form [name=nombre]', 'Entrega web v2'); pg.click('form button'); W(600); ok('Entrega web v2' in pg.inner_text('.plazo'), 'plazos: editar')
    pg.click('[data-a=hecho]'); W(400); ok(pg.inner_text('.plazo .chip').strip() == 'Terminado', 'plazos: marcar como terminado')
    pg.goto(B + '#/inicio'); W(800); ok(pg.locator('.badge[href="#/plazos"]').count() == 0, 'un plazo terminado deja de salir en Inicio')
    pg.goto(B + '#/plazos'); W(500); pg.click('[data-a=borrar]'); W(300); pg.click('.dlg .btn-peligro'); W(500); ok('Aún no tienes plazos' in pg.inner_text('#view'), 'plazos: eliminar')
    pg.evaluate('__app.use("datos").setSetting("idioma","en")'); pg.reload(); W(1500); ok('Home' in pg.inner_text('#nav'), 'cambio de idioma a inglés')
    malos = [e for e in errs if 'Failed to load resource' not in e and 'gstatic' not in e and 'ERR_' not in e]; ok(not malos, 'sin errores de consola %s' % malos[:2]); b.close()
print('\nhumo.py:', 'TODO BIEN' if not fallos else f'{fallos} FALLOS'); sys.exit(1 if fallos else 0)
