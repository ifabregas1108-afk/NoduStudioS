/** Pruebas de la sincronización: que nunca se pierdan cambios pendientes ni cambios de otro dispositivo. Uso: node herramientas/pruebas/sincronizacion.mjs */
globalThis.__NO_AUTOSTART = 1; const root = new URL('../../', import.meta.url).pathname;
const { createApp } = await import(root + 'main.js'), { crearFalso } = await import(root + 'herramientas/firestore-falso.js'), datosMod = (await import(root + 'plataforma/datos.js')).default;
let ok = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; };
const falso = crearFalso(), app = createApp(); app.render = () => {}; app.toast = () => {}; const dat = datosMod.init(app); dat._test.setFirebase(falso.F); app.use = k => ({ datos: dat })[k]; app.has = k => k === 'datos';
falso.entrarComo({ uid: 'u1' }); app.bus.emit('auth:user', { uid: 'u1' }); await new Promise(r => setTimeout(r, 20));
const remoto = (id, d) => falso.store.set('users/u1/docs/' + id, d), nube = id => falso.store.get('users/u1/docs/' + id), todos = async () => (await dat.list()).sort((a, b) => a.id - b.id), sleep = ms => new Promise(r => setTimeout(r, ms));
const conflictos = []; app.bus.on('datos:conflicto', e => conflictos.push(e));
// ---- el caso del informe: cambios locales pendientes + la nube con una fecha posterior
await dat.save({ id: 1, name: 'app.js', text: 'versión base' }); await dat.sync(); await sleep(5);
const base = await dat.get(1); T(!base.dirty && base.synced === base.ts && nube(1).text === 'versión base', 'tras sincronizar: limpio y con la fecha de la última sincronización');
await sleep(5); await dat.save({ ...base, text: 'MI CAMBIO LOCAL pendiente' });                     // edito aquí (sin sincronizar)
remoto(1, { name: 'app.js', text: 'cambio hecho en OTRO dispositivo', p: '', ts: Date.now() + 1000 });  // y en otro dispositivo, más tarde
const r1 = await dat.pull(); const l1 = await dat.get(1);
T(l1.text === 'MI CAMBIO LOCAL pendiente' && l1.dirty === true, 'pull NO sobrescribe un documento local con cambios pendientes');
const copia = (await todos()).find(d => d.id !== 1); T(copia && copia.text === 'cambio hecho en OTRO dispositivo' && /^app \(conflicto\)\.js$/.test(copia.name) && copia.dirty === true, 'la versión de la nube se guarda como copia «app (conflicto).js»');
T(r1.conflictos?.length === 1 && conflictos.length === 1 && conflictos[0].name === copia.name && conflictos[0].id === 1, 'se avisa del conflicto (evento y resultado de pull)');
const r2 = await dat.pull(); T((await todos()).length === 2 && !(r2.conflictos || []).length, 'volver a hacer pull no crea más copias');
const s = await dat.sync(); T(nube(1).text === 'MI CAMBIO LOCAL pendiente' && nube(copia.id).text === 'cambio hecho en OTRO dispositivo' && (await dat.status()).pendientes === 0, 'al sincronizar suben ambas: tu cambio y la copia con lo de la nube (no se pierde nada)');
// ---- sin conflicto: no hay copias de más
await sleep(5); const b2 = await dat.get(1); await dat.save({ ...b2, text: 'otra edición mía' }); await dat.pull(); T((await todos()).length === 2 && (await dat.get(1)).text === 'otra edición mía', 'edición local y la nube sin cambios: no hay conflicto ni copia');
await dat.sync();
remoto(1, { ...nube(1), text: 'editado en la nube', ts: Date.now() + 5000 }); await dat.pull(); T((await dat.get(1)).text === 'editado en la nube' && !(await dat.get(1)).dirty && (await todos()).length === 2, 'local limpio y la nube más nueva: se actualiza sin copias (como antes)');
// ---- contenido idéntico
await sleep(5); const b3 = await dat.get(1); await dat.save({ ...b3, text: 'igual en los dos' }); remoto(1, { ...nube(1), text: 'igual en los dos', ts: Date.now() + 9000 }); const n0 = (await todos()).length; await dat.pull(); T((await todos()).length === n0 && !(await dat.get(1)).dirty, 'si la nube tiene exactamente lo mismo no hay conflicto: queda limpio');
// ---- borrados
await dat.sync(); await sleep(5); await dat.remove(copia.id); remoto(copia.id, { ...nube(copia.id), text: 'la edité en otro sitio después de borrarla aquí', ts: Date.now() + 20000 }); await dat.pull();
T((await dat.get(copia.id))?.text === 'la edité en otro sitio después de borrarla aquí' && !(await dat.get(copia.id)).deleted, 'borrada aquí pero editada después en otro dispositivo: se conserva la edición');
await sleep(5); const b4 = await dat.get(1); await dat.save({ ...b4, text: 'edito mientras la borran en otro dispositivo' }); remoto(1, { deleted: true, ts: Date.now() + 30000 }); await dat.pull(); T((await dat.get(1))?.text === 'edito mientras la borran en otro dispositivo' && (await dat.get(1)).dirty, 'editada aquí y borrada en otro dispositivo: se conserva lo mío (y volverá a subir)');
await dat.sync(); T(nube(1).text === 'edito mientras la borran en otro dispositivo' && !nube(1).deleted, 'la nube recupera el archivo');
await sleep(5); remoto(777, { name: 'nuevo-remoto.js', text: 'x', p: '', ts: Date.now() }); await dat.pull(); T((await dat.get(777)).text === 'x', 'archivos nuevos de la nube se bajan');
// ---- documentos antiguos (sin fecha de sincronización)
const idv = 55; await dat.save({ id: idv, name: 'viejo.txt', text: 'local viejo' }); const rawV = await dat.get(idv); delete rawV.synced; await dat._test.putRaw?.(rawV);
remoto(idv, { name: 'viejo.txt', text: 'remoto más nuevo', p: '', ts: Date.now() + 40000 }); await dat.pull(); const lv = await dat.get(idv); T(lv.text === 'local viejo' && (await todos()).some(d => d.text === 'remoto más nuevo' && /conflicto/.test(d.name)), 'documento anterior a este arreglo (sin fecha de sincronización): también se protege');
// ---- push directo también reconcilia antes de escribir
await dat.sync(); await sleep(5); const b5 = await dat.get(1); await dat.save({ ...b5, text: 'mío por push' }); remoto(1, { name: b5.name, text: 'de otro dispositivo (push)', p: '', ts: Date.now() + 50000 }); await dat.push();
T(nube(1).text === 'mío por push' && (await todos()).some(d => d.text === 'de otro dispositivo (push)' && /conflicto/.test(d.name)), 'push directo: lo de la nube no se pisa sin guardar antes una copia');
console.log('sincronizacion.mjs:', ok, 'comprobaciones OK');
