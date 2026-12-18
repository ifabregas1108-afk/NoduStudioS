"""Recorrido de la moderación en Chromium (Firebase simulado). Uso: python3 herramientas/pruebas/moderacion.py  (con el servidor en marcha)"""
import os, sys
from playwright.sync_api import sync_playwright
B = os.environ.get('URL', 'http://127.0.0.1:8765/index.html'); fallos = 0
def ok(c, m):
    global fallos; fallos += (not c); print(('✓ ' if c else '✗ FALLA: ') + m)
U = lambda u, n, a='false': "{uid:'%s',email:'%s@x.com',nombre:'%s',verified:true,admin:%s}" % (u, u, n, a)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={'width': 390, 'height': 800}, locale='es-ES').new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e))); W = pg.wait_for_timeout
    def como(x): pg.evaluate("__fake.entrarComo(%s)" % x); W(900)
    def menu(): pg.click('#nav .n-av'); W(300); return pg.locator('.hoja .item').all_inner_texts()
    pg.goto(B); pg.wait_for_function('window.__app', timeout=15000)
    pg.evaluate("async()=>{const m=await import('/herramientas/firestore-falso.js');window.__fake=m.crearFalso();__app.use('datos')._test.setFirebase(__fake.F);__fake.preparar(%s)}" % U('ana', 'Ana'))
    pg.click('text=Continuar con Google'); W(900); pg.click('#nav [data-r=social]'); W(600); pg.click('[data-a=nuevo]'); W(400); pg.fill('.comp [name=title]', 'Contenido dudoso'); pg.click('.comp button'); W(900)
    ok(pg.locator('.post').count() == 1, 'Ana publica'); m = menu(); ok(not any('Moderación' in x for x in m), 'un usuario normal no ve «Moderación» en su menú'); pg.click('.hoja .x')
    como(U('bob', 'Bob')); pg.goto(B + '#/social'); W(800); pg.click('.post h3'); W(800); pg.click('[data-a=denunciar]'); W(300); pg.fill('.dlg input', 'es spam'); pg.click('.dlg .btn-primario'); W(700); ok('Denuncia enviada' in pg.inner_text('#toast'), 'Bob denuncia la publicación')
    pg.goto(B + '#/admin'); W(600); ok('Acceso restringido' in pg.inner_text('#view'), 'Bob no entra al panel')
    como(U('adm', 'Admin', 'true')); m = menu(); ok(any('Moderación' in x for x in m), 'el administrador ve «Moderación» en su menú'); pg.locator('.hoja .item >> text=Moderación').click(); W(1000)
    ok(pg.locator('article.post').count() == 1 and 'es spam' in pg.inner_text('article.post') and 'Contenido dudoso' in pg.inner_text('article.post'), 'el panel muestra la denuncia con el contenido (%d tarjetas: %s)' % (pg.locator('article.post').count(), pg.inner_text('#view')[:90].replace('\n', ' | ')))
    pg.screenshot(path='/tmp/s_moderacion.png')
    pg.click('[data-a=susp]'); W(300); pg.fill('.dlg input', 'spam repetido'); pg.click('.dlg .btn-peligro'); W(700); ok('Cuenta suspendida' in pg.inner_text('#toast'), 'suspender al autor')
    pg.click('[data-tab=s]'); W(700); ok('spam repetido' in pg.inner_text('#view') and pg.locator('[data-a=lev]').count() == 1, 'pestaña Suspendidos')
    como(U('ana', 'Ana')); pg.goto(B + '#/social'); W(800); pg.click('[data-a=nuevo]'); W(400); pg.fill('.comp [name=title]', 'intento'); pg.click('.comp button'); W(900)
    ok('suspendida' in pg.inner_text('#toast') and 'spam repetido' in pg.inner_text('#toast'), 'Ana suspendida: no publica y ve el motivo (%s)' % pg.inner_text('#toast')[:60])
    como(U('adm', 'Admin', 'true')); pg.goto(B + '#/admin'); W(900); pg.click('[data-a=elim]'); W(300); pg.click('.dlg .btn-peligro'); W(900); ok('No hay nada pendiente' in pg.inner_text('#view'), 'eliminar contenido limpia la denuncia')
    pg.click('[data-tab=s]'); W(600); pg.click('[data-a=lev]'); W(700); ok('No hay nada pendiente' in pg.inner_text('#view'), 'levantar la suspensión')
    como(U('ana', 'Ana')); pg.goto(B + '#/social'); W(700); ok(pg.locator('.post').count() == 0, 'el contenido eliminado ya no aparece en el muro')
    como(U('bob', 'Bob')); m = menu(); ok(any('Enviar comentarios' in x for x in m), 'el menú ofrece «Enviar comentarios»'); pg.locator('.hoja .item >> text=Enviar comentarios').click(); W(600)
    pg.select_option('form [name=tipo]', 'bug'); pg.fill('form [name=texto]', 'No me carga la biblioteca'); ok(pg.is_checked('form [name=tec]'), 'la información técnica viene marcada por defecto'); pg.check('form [name=correo]'); pg.click('form button'); W(900)
    ok('Gracias, lo hemos recibido' in pg.inner_text('#view'), 'Bob envía un comentario')
    como(U('adm', 'Admin', 'true')); pg.goto(B + '#/admin'); W(900); pg.click('[data-tab=c]'); W(800)
    ok(pg.locator('article.post').count() == 1 and 'Problema' in pg.inner_text('article.post') and 'No me carga la biblioteca' in pg.inner_text('article.post') and 'bob@x.com' in pg.inner_text('article.post') and pg.locator('article.post details').count() == 1, 'el panel muestra el comentario con su tipo, su correo y los datos técnicos')
    pg.click('[data-a=cr]'); W(700); ok('resuelto' in pg.inner_text('article.post .chip'), 'marcar como resuelto'); pg.click('[data-a=cd]'); W(300); pg.click('.dlg .btn-peligro'); W(800); ok('No hay nada pendiente' in pg.inner_text('#view'), 'eliminar el comentario')
    malos = [e for e in errs if 'Failed to load resource' not in e and 'gstatic' not in e and 'ERR_' not in e]; ok(not malos, 'sin errores de consola %s' % malos[:2]); b.close()
print('\nmoderacion.py:', 'TODO BIEN' if not fallos else f'{fallos} FALLOS'); sys.exit(1 if fallos else 0)
