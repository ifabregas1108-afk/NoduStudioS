/** Pruebas de los plazos de proyecto: fechas, estados, orden, validación, calendario (.ics) y guardado. Uso: node herramientas/pruebas/plazos.mjs */
globalThis.__NO_AUTOSTART = 1; const root = new URL('../../', import.meta.url).pathname;
const { createApp } = await import(root + 'main.js'), datosMod = (await import(root + 'plataforma/datos.js')).default, P = await import(root + 'proyectos/plazos.js');
let ok = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; };
T(P.hoyISO(new Date(2026, 0, 5)) === '2026-01-05' && P.hoyISO(new Date(2026, 11, 31)) === '2026-12-31', 'hoyISO: día natural con ceros');
T(['2026-02-28', '2028-02-29', '2000-01-01'].every(P.fechaValida) && ['2026-02-29', '2026-13-01', '2026-04-31', '26-01-01', '', null, undefined, '1999-12-31', '2101-01-01', '2026-1-1'].every(x => !P.fechaValida(x)), 'fechaValida: reales sí; 29 de febrero solo en bisiesto; meses y días imposibles no');
T(P.diasHasta('2026-03-02', '2026-02-27') === 3 && P.diasHasta('2026-01-01', '2025-12-31') === 1 && P.diasHasta('2026-02-27', '2026-02-27') === 0 && P.diasHasta('2026-02-25', '2026-02-27') === -2 && P.diasHasta('2028-03-01', '2028-02-28') === 2, 'diasHasta: cambio de mes, de año y año bisiesto');
T(P.diasHasta('2026-03-29', '2026-03-28') === 1 && P.diasHasta('2026-10-26', '2026-10-25') === 1, 'diasHasta no se rompe con el cambio de hora (verano/invierno)');
const e = (f, h = false) => P.estadoPlazo({ fecha: f, hecho: h }, '2026-06-10'); T(e('2026-06-09') === 'vencido' && e('2026-06-10') === 'hoy' && e('2026-06-11') === 'pronto' && e('2026-06-13') === 'pronto' && e('2026-06-14') === 'semana' && e('2026-06-17') === 'semana' && e('2026-06-18') === 'ok' && e('2026-01-01', true) === 'terminado', 'estados: vencido · hoy · pronto (≤3) · semana (≤7) · ok · terminado');
T(P.restante(0).k === 'Vence hoy' && P.restante(1).k === 'Vence mañana' && P.restante(5).k === 'Faltan {n} días' && P.restante(5).n === 5 && P.restante(-1).k === 'Vencido ayer' && P.restante(-4).k === 'Vencido hace {n} días' && P.restante(-4).n === 4, 'restante: frases para hoy, mañana, futuro, ayer y pasado');
const L = [{ id: 'a', nombre: 'Zeta', fecha: '2026-07-01' }, { id: 'b', nombre: 'Beta', fecha: '2026-06-01' }, { id: 'c', nombre: 'Alfa', fecha: '2026-06-01' }, { id: 'd', nombre: 'Hecho viejo', fecha: '2026-01-01', hecho: true }, { id: 'e', nombre: 'Hecho nuevo', fecha: '2026-05-01', hecho: true }];
T(P.ordenar(L).map(x => x.id).join('') === 'cbaed', 'ordenar: pendientes por fecha (y nombre) y luego los terminados, el más reciente primero');
T(P.validar({ nombre: '  Mi   web  ', fecha: '2026-06-01', nota: ' x ' }).nombre === 'Mi web' && P.validar({ nombre: '', fecha: '2026-06-01' }).error && P.validar({ nombre: 'a'.repeat(61), fecha: '2026-06-01' }).error && P.validar({ nombre: 'a', fecha: '2026-02-30' }).error && P.validar({ nombre: 'a', fecha: '2026-06-01', nota: 'n'.repeat(201) }).error === 'La nota es demasiado larga', 'validar: nombre 1–60 (espacios limpios), fecha real y nota ≤ 200');
// calendario
const x = P.ics({ id: 'p1', nombre: 'Entrega; web, v2', fecha: '2026-12-31', nota: 'Línea 1\nLínea 2' }, new Date('2026-06-01T10:20:30.456Z')), ls = x.split('\r\n');
T(ls[0] === 'BEGIN:VCALENDAR' && ls.at(-2) === 'END:VCALENDAR' && ls.at(-1) === '' && !/[^\r]\n/.test(x), 'ics: empieza y acaba bien y todas las líneas terminan en CRLF');
T(x.includes('DTSTART;VALUE=DATE:20261231') && x.includes('DTEND;VALUE=DATE:20270101') && x.includes('DTSTAMP:20260601T102030Z') && x.includes('UID:plazo-p1@nodustudio'), 'ics: evento de todo el día (el final es el día siguiente, también a fin de año) con identificador y sello de hora');
T(x.includes('SUMMARY:Plazo: Entrega\\; web\\, v2') && x.includes('DESCRIPTION:Línea 1\\nLínea 2') && x.includes('TRIGGER:-P1D') && x.includes('BEGIN:VALARM'), 'ics: escapa ; , y saltos de línea, y avisa un día antes');
T(P.ics({ id: 'q', nombre: 'a', fecha: '2028-02-28' }).includes('DTEND;VALUE=DATE:20280229') && P.ics({ id: 'q', nombre: 'a', fecha: '2026-02-28' }).includes('DTEND;VALUE=DATE:20260301'), 'ics: el día siguiente respeta los años bisiestos');
const largo = P.ics({ id: 'z', nombre: 'n', fecha: '2026-06-01', nota: 'palabra '.repeat(30) }).split('\r\n'); T(largo.every(l => l.length <= 71) && largo.some(l => l.startsWith(' ')) && largo.filter(l => l.startsWith('DESCRIPTION:palabra')).length === 1, 'ics: las líneas largas se pliegan (continúan con un espacio)');
// módulo con almacenamiento
const app = createApp(); app.toast = () => {}; const dat = datosMod.init(app); app.use = k => ({ datos: dat })[k]; app.has = k => k === 'datos';
const pz = P.default.init(app); let cambios = 0; app.bus.on('plazos:cambio', () => cambios++);
T((await pz.lista()).length === 0 && (await pz.proximo()) === null, 'sin plazos: lista vacía y ningún próximo');
const hoy = P.hoyISO(), suma = n => P.hoyISO(new Date(Date.now() + n * 864e5));
T((await pz.guardar({ nombre: 'Web', fecha: suma(2), nota: 'n' })).ok && (await pz.guardar({ nombre: 'App', fecha: suma(10) })).ok && (await pz.guardar({ nombre: 'Viejo', fecha: suma(-3) })).ok && cambios === 3, 'guardar: tres plazos y se avisa de los cambios');
T((await pz.guardar({ nombre: '', fecha: suma(1) })).error && (await pz.lista()).length === 3, 'un formulario inválido no guarda nada');
const l1 = await pz.lista(); T(l1.map(p => p.nombre).join() === 'Viejo,Web,App', 'lista: el vencido primero, luego por fecha');
const prox = await pz.proximo(); T(prox.nombre === 'Viejo' && prox.estado === 'vencido' && prox.dias === -3 && prox.texto === 'Vencido hace 3 días', 'proximo: lo más urgente (aquí un vencido) con su texto');
await pz.alternar(l1[0].id); T((await pz.proximo()).nombre === 'Web' && (await pz.proximo()).texto === 'Faltan 2 días' && (await pz.lista()).at(-1).nombre === 'Viejo', 'terminar un plazo: deja de ser el próximo y pasa al final');
await pz.alternar(l1[0].id); T((await pz.proximo()).nombre === 'Viejo', 'reabrir lo devuelve a pendientes');
T((await pz.guardar({ nombre: 'Web 2', fecha: suma(5) }, l1[1].id)).ok && (await pz.lista()).some(p => p.nombre === 'Web 2' && p.nota === '') && (await pz.guardar({ nombre: 'x', fecha: suma(1) }, 'noexiste')).error, 'editar cambia nombre, fecha y nota; un id que no existe da error');
const ic = await pz.ics(l1[2].id); T(ic.includes('SUMMARY:Plazo: App') && (await pz.ics('noexiste')) === null, 'ics por id');
await pz.borrar(l1[0].id); T((await pz.lista()).length === 2, 'borrar');
await dat.kvSet('plazos', [{ id: 'ok', nombre: 'Bien', fecha: '2026-06-01' }, { id: 'mal', nombre: 'Fecha rota', fecha: '2026-02-30' }, null, { nombre: 'sin id', fecha: '2026-06-01' }]); T((await pz.lista()).map(p => p.id).join() === 'ok', 'datos corruptos en el almacén: se ignoran sin romper nada');
await dat.kvSet('plazos', Array.from({ length: 100 }, (_, i) => ({ id: 'i' + i, nombre: 'p' + i, fecha: '2026-06-01' }))); T((await pz.guardar({ nombre: 'uno más', fecha: suma(1) })).error === 'Has llegado al máximo de plazos', 'máximo 100 plazos');
console.log('plazos.mjs:', ok, 'comprobaciones OK');
