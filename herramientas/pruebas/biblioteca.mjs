/** Pruebas de la biblioteca: validez de los ejemplos incluidos, filtros, guardado en fragmentos/archivos y compartir en la comunidad. Uso: node herramientas/pruebas/biblioteca.mjs */
globalThis.__NO_AUTOSTART = 1; const root = new URL('../../', import.meta.url).pathname;
const { createApp } = await import(root + 'main.js'), { crearFalso } = await import(root + 'herramientas/firestore-falso.js');
const datosMod = (await import(root + 'plataforma/datos.js')).default, Len = await import(root + 'editor/lenguajes.js'), R = await import(root + 'biblioteca/recursos.js'), MF = await import(root + 'comunidad/muro-foro.js'), { EJEMPLOS } = await import(root + 'biblioteca/datos/ejemplos.js');
let ok = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; };
T(new Set(EJEMPLOS.map(e => e.id)).size === EJEMPLOS.length && EJEMPLOS.length >= 16, 'ids únicos');
T(EJEMPLOS.every(e => Len.LENGUAJES[e.lang] && R.CATS_LIB.includes(e.cat)), 'cada ejemplo tiene lenguaje y categoría conocidos');
T(EJEMPLOS.every(e => e.title.length <= 100 && e.desc.length <= 3000 && e.code.length > 0 && e.code.length <= 20000 && e.tags.length <= 80 && !/[<>&"']/.test(e.tags)), 'cumplen los límites de las reglas (también para compartirlos)');
const roto = EJEMPLOS.filter(e => { try { if (e.lang === 'js') new Function(e.code); if (e.lang === 'json') JSON.parse(e.code); return false; } catch (x) { return true; } }).map(e => e.id); T(!roto.length, 'los ejemplos de JS compilan y los de JSON son válidos ' + roto);
T(EJEMPLOS.every(e => e.code.endsWith('\n')) && EJEMPLOS.filter(e => e.lang === 'html' && /<!DOCTYPE html>/i.test(e.code)).length >= 1, 'terminan en salto de línea; hay plantilla HTML con doctype');
T(R.filtrar(EJEMPLOS, { q: 'debounce' }).length === 1 && R.filtrar(EJEMPLOS, { q: 'DEBOUNCE' }).length === 1, 'búsqueda por texto sin distinguir mayúsculas');
T(R.filtrar(EJEMPLOS, { lang: 'css' }).length === 4 && R.filtrar(EJEMPLOS, { lang: 'css', q: 'grid' }).length === 1 && R.filtrar(EJEMPLOS, { q: 'zzzz' }).length === 0, 'filtro por lenguaje y combinado');
T(R.filtrar(EJEMPLOS, { q: 'portapapeles' }).length === 1 && R.filtrar(EJEMPLOS, { q: 'Script' }).length >= 2, 'busca también en etiquetas y categoría');
// validarPost para la biblioteca
const v = MF.validarPost({ title: 'T', code: 'x', lang: 'js', cat: 'Script', tags: 'a, <b>b</b>, "c"' }, 'library', ['js']).datos;
T(v.cat === 'Script' && v.tags === 'a, bb/b, c' && !/[<>&"']/.test(v.tags) && v.lang === 'js', 'compartir: categoría y etiquetas saneadas');
T(MF.validarPost({ title: 'T', cat: 'Hack' }, 'library').datos.cat === 'Otro' && !('cat' in MF.validarPost({ title: 'T' }, 'wall').datos) && !('tags' in MF.validarPost({ title: 'T', tags: 'x' }, 'wall').datos), 'categoría desconocida -> Otro; el muro no lleva etiquetas');
// módulo + Firestore falso
const falso = crearFalso(), app = createApp(); app.render = () => {}; const toasts = []; app.toast = x => toasts.push(x); const dat = datosMod.init(app); dat._test.setFirebase(falso.F);
let actual = null; const creados = []; const apis = { datos: dat, lenguajes: Len.default.init(app), cuenta: { usuario: () => actual }, archivos: { nuevo: async x => { creados.push(x); return { id: 7, ...x }; } } }; app.use = n => apis[n]; app.has = n => n in apis;
apis.muroforo = MF.default.init(app); const rec = R.default.init(app); apis.recursos = rec;
T(rec.ejemplos().length === EJEMPLOS.length && rec.extPara('py') === 'py' && rec.extPara('desconocido') === 'txt', 'API básica');
await rec.guardarFragmento(EJEMPLOS[0]); const fr = dat.setting('fragmentos', []); T(fr.length === 1 && fr[0].n === 'Debounce' && fr[0].l === 'js' && fr[0].t === EJEMPLOS[0].code && fr[0].p === 1 && /^u\d+$/.test(fr[0].id), 'guardar en fragmentos: mismo formato que usa Insertar');
await rec.guardarArchivo(EJEMPLOS[8]); T(creados[0].nombre === 'centrar-con-grid.css' && creados[0].texto === EJEMPLOS[8].code, 'guardar como archivo: nombre y extensión');
const ent = (uid, verified = true) => { falso.entrarComo({ uid, email: uid + '@x.com', nombre: uid, verified }); actual = { uid, email: uid + '@x.com', nombre: uid, verificado: verified }; };
ent('ana'); const r = await apis.muroforo.publicar('library', { title: 'Mi script', desc: 'sirve', code: 'print(1)', lang: 'py', cat: 'Script', tags: 'python, demo' });
T(r.ok && falso.store.get('wall/' + r.id) === undefined && falso.store.get('library/' + r.id).cat === 'Script' && falso.store.get('library/' + r.id).tags === 'python, demo', 'compartir en la comunidad pasa las reglas (library)');
const l = await apis.muroforo.listar('library'); T(l.items.length === 1 && l.items[0].title === 'Mi script', 'la comunidad lista lo compartido');
const p = { id: r.id, uid: 'ana' }; ent('bob'); await apis.muroforo.alternarLike('library', p, false); await apis.muroforo.comentar('library', p, 'útil'); T(falso.store.get('library/' + r.id).likes === 1 && !('comments' in falso.store.get('library/' + r.id))
  && (await apis.muroforo.listar('library')).items[0].comments === 1, 'likes y conteo real de comentarios también en la biblioteca');
ent('ana'); await apis.muroforo.borrarPost('library', p); T(![...falso.store.keys()].some(k => k.startsWith('library/')), 'borrar un recurso propio elimina sus likes y comentarios');
console.log('biblioteca.mjs:', ok, 'comprobaciones OK');
