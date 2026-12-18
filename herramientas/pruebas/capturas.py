"""Hace capturas de las pantallas principales en móvil, tablet y PC para revisarlas a ojo.
Uso (con el servidor en marcha):  python3 herramientas/pruebas/capturas.py CARPETA_DE_SALIDA"""
import os, sys
from playwright.sync_api import sync_playwright
B = os.environ.get('URL', 'http://127.0.0.1:8765/index.html'); out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/caps'; os.makedirs(out, exist_ok=True)
VPS = {'movil': (390, 800), 'tablet': (820, 1180), 'pc': (1280, 800)}
ANA = "{uid:'ana',email:'ana@x.com',nombre:'Ana',verified:true}"
with sync_playwright() as p:
    b = p.chromium.launch()
    for nom, (w, h) in VPS.items():
        pg = b.new_context(viewport={'width': w, 'height': h}, locale='es-ES').new_page(); W = pg.wait_for_timeout
        S = lambda n: pg.screenshot(path=f'{out}/{nom}_{n}.png')
        pg.goto(B); pg.wait_for_function('window.__app'); W(500); S('01_login')
        pg.click('text=Entrar sin cuenta'); W(700); S('02_inicio')
        pg.evaluate("__app.use('datos').setSetting('preguntar_lenguaje', false)")
        pg.click('#nav [data-r=ide]'); W(900)
        pg.locator('.ta').evaluate("(e,t)=>{e.focus();e.select();document.execCommand('insertText',false,t)}", '<!DOCTYPE html>\n<html>\n<body>\n  <h1>Hola mundo</h1>\n  <p>Probando el editor</p>\n</body>\n</html>'); W(300); S('03_ide')
        pg.click('[data-a=run]'); W(800); S('04_ide_preview'); pg.click('[data-a=cerrarpv]')
        pg.click('[data-a=insertar]'); W(400); S('05_insertar'); pg.click('.hoja .x')
        pg.click('[data-a=mas]'); W(400); pg.click('.hoja .item >> text=Historial de versiones'); W(900); S('06_versiones')
        pg.goto(B + '#/proyectos'); W(700); S('07_proyectos')
        pg.goto(B + '#/biblioteca'); W(900); S('08_biblioteca')
        pg.goto(B + '#/ajustes'); W(600); S('09_ajustes')
        pg.goto(B + '#/perfil'); W(600); S('10_perfil')
        pg.goto(B + '#/legal/privacidad'); W(600); S('11_legal')
        pg.evaluate("async()=>{const m=await import('/herramientas/firestore-falso.js');window.__fake=m.crearFalso();__app.use('datos')._test.setFirebase(__fake.F);__fake.preparar(%s)}" % ANA)
        pg.goto(B + '#/perfil'); W(500); pg.click('[data-a=salir]'); W(600)   # sale del modo invitado -> pantalla de acceso
        pg.click('text=Continuar con Google'); W(900); pg.click('#nav [data-r=social]'); W(600); pg.click('[data-a=nuevo]'); W(400)
        pg.fill('.comp [name=title]', 'Mi primer código'); pg.fill('.comp [name=desc]', 'Probando el muro con una descripción algo más larga para ver cómo se ajusta.'); pg.fill('.comp [name=code]', "function hola() {\n  console.log('hola');\n}\nhola();"); pg.select_option('.comp [name=lang]', 'js'); W(200); S('12_publicar'); pg.click('.comp button'); W(900); S('13_muro')
        pg.click('.post h3'); W(800); pg.fill('.nuevo-c textarea', 'Muy buen código'); pg.click('.nuevo-c button'); W(700); S('14_detalle')
        pg.evaluate("__app.use('temas').aplicar('oscuro')"); W(400); pg.goto(B + '#/inicio'); W(700); S('15_inicio_oscuro'); pg.goto(B + '#/ide'); W(900); S('16_ide_oscuro')
        pg.context.close()
    b.close()
print('capturas en', out)
