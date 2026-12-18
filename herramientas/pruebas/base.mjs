/** Pruebas de los módulos base: arranque, datos, cuenta, idiomas, temas, lenguajes, archivos, versiones, móvil y ejecutar. Uso: node herramientas/pruebas/base.mjs */
globalThis.__NO_AUTOSTART = 1; const root = new URL('../../', import.meta.url).pathname;
const cls = new Set(), store = {}, vars = {}; let reloads = 0;
globalThis.document = { body: { classList: { toggle: (c, v) => ((v === undefined ? !cls.has(c) : v) ? cls.add(c) : cls.delete(c)), add: c => cls.add(c), contains: c => cls.has(c) } }, querySelector: () => null, documentElement: { dataset: {}, style: { setProperty: (k, v) => (vars[k] = v), removeProperty: k => delete vars[k] } } };
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: k => delete store[k] }; let claro = false; globalThis.matchMedia = () => ({ matches: claro, addEventListener() {} }); globalThis.location = { hash: '', reload: () => reloads++ };
Object.defineProperty(globalThis, 'navigator', { value: { language: 'es-CO', onLine: true }, configurable: true });
const M = await import(root + 'main.js'), { crearFalso } = await import(root + 'herramientas/firestore-falso.js'), I = (p) => import(root + p);
const datosMod = (await I('plataforma/datos.js')).default, cuentaMod = (await I('cuenta/cuenta.js')).default, idiMod = await I('interfaz/idiomas.js'), temMod = await I('interfaz/temas.js'), Len = await I('editor/lenguajes.js'), Arc = await I('proyectos/archivos.js'), Ver = await I('proyectos/versiones.js'), Mov = await I('interfaz/movil.js'), Eje = await I('ejecucion/ejecutar.js');
let ok = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; }; const espera = ms => new Promise(r => setTimeout(r, ms));
// ---- main.js
T(JSON.stringify(M.parseHash('#/ide/a%20b?x=1')) === '{"name":"ide","params":["a b"],"q":{"x":"1"}}' && M.parseHash('').name === 'inicio', 'rutas: parseHash');
T(M.order([{ name: 'b', deps: ['a'] }, { name: 'a', deps: [] }, { name: 'c', deps: ['zz'] }]).map(d => d.name).join() === 'a,b', 'módulos: orden por dependencias y omite los que no tienen la suya');
let ciclo = false; try { M.order([{ name: 'x', deps: ['y'] }, { name: 'y', deps: ['x'] }]); } catch (e) { ciclo = true; } T(ciclo, 'módulos: ciclo detectado');
const bus = M.createBus(); let n = 0; const off = bus.on('e', v => (n += v)); bus.emit('e', 2); off(); bus.emit('e', 5); T(n === 2, 'bus: on/off'); T(M.esc('<a href="x">&\'') === '&lt;a href=&quot;x&quot;&gt;&amp;&#39;', 'esc escapa HTML');
// ---- lenguajes
T(Len.porNombre('a.HTML') === 'html' && Len.porNombre('x.py') === 'py' && Len.porNombre('sin') === 'txt', 'lenguajes: por extensión'); T(!Len.resaltar('<script>alert(1)</script>', 'txt').includes('<script'), 'resaltar escapa');
T(Len.formatear('if(a){\nx;\n}', 'js') === 'if(a){\n    x;\n}' && Len.formatear('{"a":1}', 'json') === '{\n  "a": 1\n}\n' && Len.limpiar('a\u00A0b “q”  \r\n') === 'a b "q"\n', 'lenguajes: formatear y limpiar');
// ---- archivos (nombres)
T(Arc.nombreValido('a.html', ['A.html']) === 'a (2).html' && Arc.nombreValido('x'.repeat(100) + '.js').length <= 60 && Arc.nombreValido('mi/archivo?') === 'mi/archivo-.txt' && Arc.nombreValido('css\\estilos.css') === 'css/estilos.css' && Arc.nombreValido('../../etc/pasa.txt') === 'etc/pasa.txt' && Arc.nombreValido('.gitignore') === '.gitignore' && Arc.nombreValido('  ') === null, 'archivos: nombres válidos y sin repetir');
// ---- datos
const falso = crearFalso(), app = M.createApp(); app.render = () => {}; const avisos = []; app.toast = x => avisos.push(x);
const dat = datosMod.init(app); dat._test.setFirebase(falso.F); const apis = { datos: dat, lenguajes: Len.default.init(app) }; app.use = k => apis[k]; app.has = k => k in apis;
await dat.save({ id: 1, name: 'a.js', text: 'uno' }); await dat.save({ id: 2, name: 'b.css', text: 'x' });
T((await dat.list()).length === 2 && (await dat.get(1)).dirty === true && (await dat.status()).pendientes === 2, 'datos: guardar, listar y pendientes');
T((await dat.push()).motivo === 'sin-sesion', 'datos: sin sesión no sube'); await dat.setSetting('tema', 'x'); T(dat.setting('tema') === 'x', 'datos: ajustes');
await dat.kvSet('k', { a: 1 }); T((await dat.kvGet('k')).a === 1 && (await dat.kvGet('no', 7)) === 7, 'datos: almacén genérico'); falso.entrarComo({ uid: 'u1' }); app.bus.emit('auth:user', { uid: 'u1' }); await espera(20);
const r = await dat.sync(); T(r.ok && r.pushed === 2 && falso.store.get('users/u1/docs/1').text === 'uno' && (await dat.status()).pendientes === 0, 'datos: sincroniza y queda sin pendientes');
falso.store.set('users/u1/docs/3', { name: 'c.js', text: 'remoto', p: '', ts: Date.now() + 5 }); await dat.pull(); T((await dat.get(3))?.text === 'remoto', 'datos: baja lo nuevo');
falso.store.set('users/u1/docs/2', { name: 'b.css', text: 'viejo', p: '', ts: 1 }); await dat.pull(); T((await dat.get(2)).text === 'x', 'datos: gana lo más reciente');
await dat.remove(1); await dat.push(); T(falso.store.get('users/u1/docs/1').deleted === true && !(await dat.get(1)), 'datos: borrar deja marca en la nube');
await dat.save({ id: 9, name: 'big', text: 'x'.repeat(950000) }); T((await dat.push()).saltados.includes(9), 'datos: más de 900 KB se salta'); await dat.localOnly(true); T((await dat.push()).motivo === 'modo-local', 'datos: modo solo local');
let guardados = 0; app.bus.on('datos:saved', () => guardados++); dat.saveSoon({ id: 5, name: 'q.txt', text: 'a' }, 30); dat.saveSoon({ id: 5, name: 'q.txt', text: 'ab' }, 30); await espera(120); T(guardados === 1 && (await dat.get(5)).text === 'ab', 'datos: saveSoon junta varios cambios en un guardado'); await dat.localOnly(false);
// ---- cuenta
const app2 = M.createApp(); app2.render = () => {}; const av2 = []; app2.toast = x => av2.push(x); const f2 = crearFalso(), d2 = datosMod.init(app2); d2._test.setFirebase(f2.F); const ap2 = { datos: d2 }; app2.use = k => ap2[k]; app2.has = k => k in ap2;
const cu = await cuentaMod.init(app2); ap2.cuenta = cu; const users = []; app2.bus.on('auth:user', u => users.push(u));
T(app2.guard({ name: 'inicio' }) === 'login' && app2.guard({ name: 'login' }) === null && app2.guard({ name: 'legal' }) === null, 'cuenta: sin modo solo se ve el acceso y lo legal');
await cu.invitado(); T(cu.modo() === 'invitado' && app2.guard({ name: 'login' }) === 'inicio', 'cuenta: entrar sin cuenta'); await cu.salir(); T(cu.modo() === null, 'cuenta: salir del modo invitado');
f2.preparar({ uid: 'g1', email: 'g@x.com', nombre: 'Gus', verified: true }); T(await cu.loginGoogle() && cu.modo() === 'nube' && cu.usuario().email === 'g@x.com' && users.at(-1).uid === 'g1', 'cuenta: Google, estado y evento'); await cu.salir(); T(cu.modo() === null, 'cuenta: cerrar sesión');
T(await cu.correo('nuevo', 'n@x.com', 'clave1', 'Nora') && cu.usuario().verificado === false && f2.store.get('profiles/uid-n@x.com').name === 'Nora', 'cuenta: crear con correo (sin verificar) y perfil público'); await cu.salir();
T(!(await cu.correo('nuevo', 'n@x.com', 'otra')) && /ya tiene/.test(av2.at(-1)), 'cuenta: correo repetido'); T(!(await cu.correo('entrar', 'n@x.com', 'mal')) && /incorrectos/.test(av2.at(-1)), 'cuenta: contraseña incorrecta'); T(await cu.correo('entrar', 'n@x.com', 'clave1') && cu.modo() === 'nube', 'cuenta: entrar con correo');
await d2.save({ id: 1, name: 'a', text: 'x' }); T((await cu.exportar()).documentos.length === 1, 'cuenta: exportar datos'); let limpio = null; cu.alEliminar(async uid => { limpio = uid; }); f2.store.set('users/uid-n@x.com/docs/8', { name: 'y', text: 'z', ts: 1 });
T(await cu.borrar('clave1') && limpio === 'uid-n@x.com' && ![...f2.store.keys()].some(k => k.startsWith('users/uid-n@x.com/docs/') || k.startsWith('profiles/uid-n@x.com')) && (await d2.get(1)), 'cuenta: eliminar borra la nube, avisa a otros módulos y conserva lo local');
// ---- idiomas
T(idiMod.detectar('en-US') === 'en' && idiMod.detectar('xx') === 'es', 'idiomas: detectar'); const ap3 = { datos: d2 }; const app3 = M.createApp(); app3.use = k => ap3[k]; app3.has = k => k in ap3;
const idi = await idiMod.default.init(app3); T(idi.T('Inicio') === 'Inicio', 'idiomas: español base'); await idi.cambiar('en'); T(idi.T('Inicio') === 'Home' && reloads === 1, 'idiomas: inglés y recarga'); await idi.cambiar('ja'); T(idi.T('Cerrar sesión') === 'ログアウト', 'idiomas: japonés');
idi.T('texto nuevo'); T(idi.faltan().includes('texto nuevo'), 'idiomas: anota lo que falta'); await idi.cambiar('xx'); T(idi.idioma() === 'es', 'idiomas: idioma inexistente vuelve a español'); await idi.cambiar('es');
// ---- temas
const vv = temMod.varsPersonalizado({ bg: '#101010', texto: '#fff', acento: '#ffe600' }); T(Object.keys(vv).length === 9 && vv['--sobre-acento'] === '#000' && temMod.varsPersonalizado({ acento: '#101080' })['--sobre-acento'] === '#fff', 'temas: personalizado con texto legible');
const tm = await temMod.default.init(Object.assign(app3, { has: k => k in ap3 })); T(document.documentElement.dataset.tema === 'oscuro', 'temas: por defecto oscuro'); await tm.aplicar('claro'); T(document.documentElement.dataset.tema === 'claro' && store.gms_tema === 'claro', 'temas: claro y se recuerda');
await tm.aplicar('personalizado'); T(vars['--bg'] && JSON.parse(store.gms_pers)['--acento'], 'temas: personalizado'); await tm.aplicar('oscuro'); T(!vars['--bg'], 'temas: salir de personalizado limpia'); await tm.aplicar('nada'); T(tm.actual().pref === 'oscuro', 'temas: id inválido se ignora');
claro = true; await tm.aplicar('auto'); T(document.documentElement.dataset.tema === 'claro', 'temas: automático sigue al sistema'); await tm.reducirMovimiento(true); T(cls.has('sin-mov'), 'temas: reducir animaciones');
await tm.ponerResaltado({ c3: '#FF0000', c1: 'rojo', c9: '#00ff00', c2: 'javascript:1' }); T(vars['--c3'] === '#ff0000' && !vars['--c1'] && !vars['--c9'] && !vars['--c2'] && tm.resaltado().c3 === '#ff0000' && d2.setting('resaltado').c3 === '#ff0000', 'colores del código: solo #rrggbb y solo c0..c4; se aplican y se guardan');
await tm.aplicar('oscuro'); T(vars['--c3'] === '#ff0000', 'colores del código: sobreviven al cambio de tema'); await tm.reiniciarResaltado(); T(!vars['--c3'] && Object.keys(tm.resaltado()).length === 0 && Object.keys(d2.setting('resaltado')).length === 0, 'colores del código: restablecer')
// ---- personalización (fuentes, tamaño, fondo)
await tm.aplicar('dracula'); T(document.documentElement.dataset.tema === 'dracula' && store.gms_tema === 'dracula', 'temas: Dracula');
await tm.ponerExtra({ fuenteCodigo: 'courier', fuenteUI: 'serif', tamanoCodigo: 99, velo: 200, editor: 10, hack: 'x', fuenteInventada: 'y' });
T(vars['--fuente-codigo'].includes('Courier') && vars['--fuente-ui'].includes('Georgia') && vars['--tam-codigo'] === '24px' && tm.extra().velo === 90 && tm.extra().editor === 50 && !('hack' in tm.extra()), 'personalización: fuentes, tamaño limitado a 12–24 px, velo 0–90 y editor 50–100; lo desconocido se ignora');
const mirror = JSON.parse(store.gms_pers2); T(mirror['--tam-codigo'] === '24px' && mirror['--fuente-codigo'].includes('Courier'), 'personalización: se copia a localStorage para aplicarla antes de que cargue la app (sin parpadeo)');
await tm.ponerExtra({ fuenteCodigo: 'inventada', tamanoCodigo: 'abc' }); T(vars['--fuente-codigo'].includes('Courier') && vars['--tam-codigo'] === '14px', 'personalización: fuente inventada se ignora y un tamaño no numérico vuelve a 14 px');
await tm.ponerFondo('data:image/jpeg;base64,AAAA'); T(vars['--fondo-img'] === 'url("data:image/jpeg;base64,AAAA")' && cls.has('con-fondo') && vars['--velo'] === '0.9' && vars['--ed-op'] === '0.5' && (await d2.kvGet('fondo_img')) === 'data:image/jpeg;base64,AAAA', 'fondo: se aplica con velo y editor translúcido, y se guarda en el dispositivo');
await tm.aplicar('claro'); T(vars['--fondo-img'] && cls.has('con-fondo') && vars['--fuente-codigo'], 'personalización: sobrevive al cambio de tema');
await tm.ponerFondo(null); T(!vars['--fondo-img'] && !vars['--velo'] && !cls.has('con-fondo') && (await d2.kvGet('fondo_img', 'nada')) === 'nada', 'fondo: quitar lo borra del todo');
await tm.reiniciarExtra(); T(!vars['--fuente-codigo'] && !vars['--fuente-ui'] && !vars['--tam-codigo'] && Object.keys(tm.extra()).length === 0 && store.gms_pers2 === undefined, 'personalización: restablecer'); await tm.aplicar('oscuro');
// ---- papelera
ap3.lenguajes = Len.default.init(app3); const AR = Arc.default.init(app3); const t1 = await AR.nuevo({ nombre: 'papelera.js', texto: 'contenido importante' }); await AR.borrar(t1.id);
T(!(await d2.get(t1.id)) && (await AR.papelera()).length === 1 && (await AR.papelera())[0].text === 'contenido importante', 'papelera: lo borrado se guarda con su texto');
const rs = await AR.restaurar(t1.id); T(rs.name === 'papelera.js' && rs.text === 'contenido importante' && (await AR.papelera()).length === 0, 'papelera: restaurar recupera nombre y texto');
const t2 = await AR.nuevo({ nombre: 'otro.js', texto: 'x' }); await AR.borrar(t2.id); await AR.quitar(t2.id); T((await AR.papelera()).length === 0, 'papelera: eliminar definitivamente');
await d2.kvSet('papelera', [{ id: 1, name: 'viejo', text: 'x', p: '', borrado: Date.now() - 31 * 864e5 }, { id: 2, name: 'nuevo', text: 'y', p: '', borrado: Date.now() }]); T((await AR.papelera()).length === 1 && (await AR.papelera())[0].name === 'nuevo', 'papelera: a los 30 días caduca');
for (let i = 0; i < 40; i++) { const x = await AR.nuevo({ nombre: `m${i}.txt`, texto: 'z' }); await AR.borrar(x.id); } T((await AR.papelera()).length === 30, 'papelera: máximo 30 archivos');
const gordo = await AR.nuevo({ nombre: 'gordo.txt', texto: 'x'.repeat(900000) }); const g2 = await AR.nuevo({ nombre: 'gordo2.txt', texto: 'x'.repeat(900000) }); await AR.borrar(gordo.id); await AR.borrar(g2.id); T((await AR.papelera()).reduce((a, x) => a + x.text.length, 0) <= 15e5 + 900000 && (await AR.papelera())[0].name === 'gordo2.txt', 'papelera: tope de tamaño, lo último borrado siempre se conserva');
await AR.vaciar(); T((await AR.papelera()).length === 0, 'papelera: vaciar');
// ---- versiones, móvil, ejecutar
const f = ops => ops && ops.filter(o => o[0] !== ' ').map(o => o[0] + o[1]).join('|'); T(f(Ver.diff('a\nb\nc', 'a\nB\nc')) === '-b|+B' && Ver.diff('x\n'.repeat(3000), 'y\n'.repeat(3000)) === null, 'versiones: diff'); T(Ver.recortar(Array.from({ length: 50 }, (_, i) => ({ ts: i, text: 'x', e: '' }))).length === 30, 'versiones: máximo 30');
const ver = Ver.default.init(app3); ap3.versiones = ver; const dd = await d2.save({ id: 20, name: 'v.js', text: 'uno' }); await ver.guardar(dd); const d3 = await d2.save({ ...dd, text: 'dos' }); await ver.guardar(d3, { etiqueta: 'x' });
T((await ver.lista(20)).length === 2 && (await ver.guardar(d3)) === null, 'versiones: guarda y no repite'); const viejo = (await ver.lista(20)).at(-1); await ver.restaurar(20, viejo.ts); T((await d2.get(20)).text === 'uno', 'versiones: restaurar');
const tx = 'ab\ncd\nef'; T(Mov.posLinea(tx, 4, -1) === 1 && Mov.posLinea(tx, 4, 1) === 7 && Mov.insertarEn('hola mundo', 5, 5, '!').valor === 'hola !mundo' && Mov.simbolos('sql').includes("'"), 'móvil: cursor por líneas, insertar y símbolos');
const CSPM = '<meta http-equiv="Content-Security-Policy"'; T(Eje.documento({ name: 'a.html', text: '<!DOCTYPE html><p>x</p>' }).startsWith('<!DOCTYPE html>' + CSPM) && Eje.documento({ name: 'a.html', text: '<p>x</p>' }).startsWith(CSPM) && Eje.documento({ name: 'a.js', text: '1' }).startsWith('<!DOCTYPE html>') && Eje.documento({ name: 'a.rb', text: '1' }) === null && Eje.documento({ name: 'a.py', text: '1' }).includes('pyodide'), 'ejecutar: doctype del usuario primero y la política de seguridad justo detrás; sin doctype se queda en quirks; lenguajes no ejecutables');
console.log('base.mjs:', ok, 'comprobaciones OK');
