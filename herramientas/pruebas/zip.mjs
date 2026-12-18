/** Pruebas del ZIP (crear, leer, ataques) y de importar/exportar archivos. Usa Python (zipfile) como segunda opinión si está instalado. Uso: node herramientas/pruebas/zip.mjs */
globalThis.__NO_AUTOSTART = 1; const root = new URL('../../', import.meta.url).pathname; const { execFileSync } = await import('child_process'), fs = await import('fs');
const Z = await import(root + 'plataforma/zip.js'), { createApp } = await import(root + 'main.js'), datosMod = (await import(root + 'plataforma/datos.js')).default, Len = (await import(root + 'editor/lenguajes.js')).default, Arc = await import(root + 'proyectos/archivos.js');
let ok = 0, saltadas = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; }; const te = new TextEncoder(), td = new TextDecoder();
let py = true; try { execFileSync('python3', ['-c', '1']); } catch (e) { py = false; }
const python = (codigo) => execFileSync('python3', ['-c', codigo], { encoding: 'utf8' });
// ---- CRC32 y rutas
T(Z.crc32(te.encode('123456789')) === 0xCBF43926 && Z.crc32(new Uint8Array(0)) === 0 && Z.crc32(te.encode('a')) === 0xE8B7BE43, 'crc32: valores de referencia');
T(Z.crc32(te.encode('456789'), Z.crc32(te.encode('123'))) === Z.crc32(te.encode('123456789')), 'crc32: se puede calcular por trozos');
T(Z.rutaSegura('a\\b/./c') === 'a/b/c' && Z.rutaSegura('../x') === null && Z.rutaSegura('a/../../b') === null && Z.rutaSegura('') === null && Z.rutaSegura('C:\\win.txt') === 'win.txt' && Z.rutaSegura('x'.repeat(300)) === null, 'rutaSegura');
// ---- crear y leer (ida y vuelta)
const base = [{ ruta: 'index.html', datos: '<h1>ñandú 日本語</h1>' }, { ruta: 'css/estilos.css', datos: 'h1{color:red}' }, { ruta: 'vacio.txt', datos: '' }, { ruta: 'img/pixel.bin', datos: new Uint8Array([0, 1, 2, 255, 254]) }, { ruta: 'Index.html', datos: 'repetido' }];
const zip = Z.crearZip(base.map(x => ({ ...x, fecha: new Date(2024, 4, 17, 13, 45, 30) }))); const r = await Z.leerZip(zip);
T(r.entradas.map(e => e.ruta).join() === 'index.html,css/estilos.css,vacio.txt,img/pixel.bin,Index (2).html' && !r.omitidos.length, 'ida y vuelta: rutas con carpetas y nombre repetido renombrado');
T(td.decode(r.entradas[0].datos) === '<h1>ñandú 日本語</h1>' && r.entradas[2].datos.length === 0 && r.entradas[3].datos.join() === '0,1,2,255,254', 'ida y vuelta: UTF-8, archivo vacío y binarios');
T(r.entradas[0].fecha.getFullYear() === 2024 && r.entradas[0].fecha.getMonth() === 4 && r.entradas[0].fecha.getDate() === 17 && r.entradas[0].fecha.getHours() === 13, 'la fecha de cada archivo se conserva');
T((() => { try { Z.crearZip([{ ruta: '../x', datos: '' }]); return false; } catch (e) { return true; } })() && (() => { try { Z.crearZip([{ ruta: 'a', datos: 'x'.repeat(100) }], { maxTotal: 50 }); return false; } catch (e) { return true; } })(), 'crear: rechaza rutas peligrosas y tamaños excesivos');
T((await Z.leerZip(Z.crearZip([]))).entradas.length === 0, 'ZIP vacío');
// ---- Python como segunda opinión
const tmp = fs.mkdtempSync((await import('os')).tmpdir() + '/zip-prueba-');
if (py) {
  fs.writeFileSync(tmp + '/mio.zip', zip); const o = python(`import zipfile\nz=zipfile.ZipFile('${tmp}/mio.zip')\nprint(z.testzip())\nprint('|'.join(i.filename for i in z.infolist()))\nprint(z.read('index.html').decode())\nprint(z.infolist()[0].date_time[:3])`).split('\n');
  T(o[0] === 'None' && o[1].startsWith('index.html|css/estilos.css') && o[2] === '<h1>ñandú 日本語</h1>' && o[3] === '(2024, 5, 17)', 'Python abre nuestro ZIP, los CRC cuadran y los nombres con ñ y 日本語 se leen bien');
  python(`import zipfile,zlib,os\nz=zipfile.ZipFile('${tmp}/py.zip','w',zipfile.ZIP_DEFLATED)\nz.writestr('proyecto/index.html','<p>hola '*200)\nz.writestr('proyecto/css/a.css','a{}')\nz.writestr('proyecto/',b'')\nz.writestr('__MACOSX/proyecto/._index.html','x')\nz.writestr('proyecto/.DS_Store','x')\nz.close()\nz=zipfile.ZipFile('${tmp}/ataques.zip','w',zipfile.ZIP_STORED)\nfor n in ['../evil.txt','/abs.txt','C:\\\\win.txt','a/../../b.txt','ok/bien.txt']: z.writestr(n,'x')\nz.close()\nz=zipfile.ZipFile('${tmp}/bomba.zip','w',zipfile.ZIP_DEFLATED)\nz.writestr('cero.bin',b'\\0'*(50*1024*1024))\nz.writestr('pequeno.txt','hola')\nz.close()`);
  const d = await Z.leerZip(fs.readFileSync(tmp + '/py.zip')); T(d.entradas.length === 2 && d.entradas[0].datos.length === 1600 && !d.omitidos.length, 'lee ZIP comprimidos con deflate (hechos con Python), ignora carpetas, __MACOSX y .DS_Store');
  T(Z.quitarRaiz(d.entradas).map(e => e.ruta).join() === 'index.html,css/a.css', 'quitarRaiz: si todo está en una carpeta, la quita');
  const a = await Z.leerZip(fs.readFileSync(tmp + '/ataques.zip')); T(a.entradas.map(e => e.ruta).join() === 'ok/bien.txt' && a.omitidos.length === 4 && a.omitidos.every(o => o.motivo === 'ruta-insegura'), 'zip slip: rutas con .., absolutas o con unidad se rechazan; la buena pasa');
  const bo = await Z.leerZip(fs.readFileSync(tmp + '/bomba.zip')); T(bo.omitidos.some(o => o.ruta === 'cero.bin' && o.motivo === 'demasiado-grande') && bo.entradas.some(e => e.ruta === 'pequeno.txt'), 'bomba ZIP (50 MB de ceros en unos KB): se omite sin descomprimirla');
  // falsificada: declara 10 bytes pero el flujo deflate produce 1 MB
  python(`import zipfile\nz=zipfile.ZipFile('${tmp}/falsa.zip','w',zipfile.ZIP_DEFLATED)\nz.writestr('x.bin',b'\\0'*1000000)\nz.close()`); const fb = new Uint8Array(fs.readFileSync(tmp + '/falsa.zip')), fv = new DataView(fb.buffer);
  for (let i = 0; i < fb.length - 4; i++) if (fv.getUint32(i, true) === 0x02014b50) fv.setUint32(i + 24, 10, true); const f2 = await Z.leerZip(fb); T(f2.omitidos.length === 1 && f2.omitidos[0].motivo === 'tamano-incorrecto' && !f2.entradas.length, 'bomba falsificada (declara 10 bytes y produce 1 MB): se corta');
} else saltadas += 6;
// ---- manipulados a mano
const m1 = Z.crearZip([{ ruta: 'a.txt', datos: 'hola mundo' }]); const mal = m1.slice(); mal[30 + 5] ^= 0xFF; const c1 = await Z.leerZip(mal); T(c1.omitidos[0]?.motivo === 'crc', 'un byte cambiado se detecta por el CRC');
const cif = m1.slice(), cv = new DataView(cif.buffer); for (let i = 0; i < cif.length - 4; i++) if (cv.getUint32(i, true) === 0x02014b50) cv.setUint16(i + 8, cv.getUint16(i + 8, true) | 1, true); T((await Z.leerZip(cif)).omitidos[0]?.motivo === 'cifrado', 'los cifrados se omiten');
const raro = m1.slice(), rv = new DataView(raro.buffer); for (let i = 0; i < raro.length - 4; i++) if (rv.getUint32(i, true) === 0x02014b50) rv.setUint16(i + 10, 12, true); T((await Z.leerZip(raro)).omitidos[0]?.motivo === 'metodo-12', 'los métodos de compresión raros se omiten');
const mu = async x => { try { await Z.leerZip(x); return false; } catch (e) { return /ZIP/.test(e.message); } }; T(await mu(te.encode('esto no es un zip')) && await mu(m1.slice(0, 40)) && await mu(new Uint8Array(0)), 'basura, ZIP cortado y vacío: error claro, sin romperse');
const muchos = Z.crearZip(Array.from({ length: 5 }, (_, i) => ({ ruta: `f${i}.txt`, datos: 'x' }))); const lim = await Z.leerZip(muchos, { maxArchivos: 2 }); T(lim.entradas.length === 2 && lim.omitidos.length === 3 && lim.omitidos[0].motivo === 'limite-archivos', 'límite de nº de archivos');
const lim2 = await Z.leerZip(Z.crearZip([{ ruta: 'a', datos: 'x'.repeat(100) }, { ruta: 'b', datos: 'x'.repeat(100) }]), { maxTotal: 150 }); T(lim2.entradas.length === 1 && lim2.omitidos[0].motivo === 'limite-total', 'límite de tamaño total');
T(Z.esTexto(te.encode('hola ñ')) && !Z.esTexto(new Uint8Array([104, 0, 105])) && !Z.esTexto(new Uint8Array([0xff, 0xfe, 0x41])), 'esTexto distingue texto de binario');
// ---- importar / exportar con el módulo archivos
const app = createApp(); const toasts = []; app.toast = x => toasts.push(x); const dat = datosMod.init(app); const apis = { datos: dat, lenguajes: Len.init(app) }; app.use = k => apis[k]; app.has = k => k in apis; const A = Arc.default.init(app);
const F = (nombre, datos) => new File([typeof datos === 'string' ? te.encode(datos) : datos], nombre);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13]);
let i1 = await A.importar([F('suelto.js', '\uFEFFconsole.log(1)'), F('foto.png', PNG), F('grande.txt', 'x'.repeat(2e6 + 1))]);
T(i1.creados.length === 1 && i1.creados[0].text === 'console.log(1)' && i1.omitidos.map(o => o.motivo).sort().join() === 'binario,demasiado-grande', 'importar sueltos: texto sí (sin BOM); binario y archivo enorme se omiten');
const proyecto = Z.crearZip([{ ruta: 'miweb/index.html', datos: '<link rel="stylesheet" href="css/estilos.css">' }, { ruta: 'miweb/css/estilos.css', datos: 'h1{}' }, { ruta: 'miweb/logo.png', datos: PNG }]);
const i2 = await A.importar([F('miweb.zip', proyecto)]); const nombres = (await A.lista()).map(d => d.name).sort();
T(i2.creados.map(d => d.name).sort().join() === 'css/estilos.css,index.html' && i2.omitidos.length === 1 && i2.omitidos[0].motivo === 'binario' && nombres.includes('css/estilos.css'), 'importar ZIP de proyecto: quita la carpeta raíz, conserva css/estilos.css y omite la imagen');
const i3 = await A.importar([F('miweb.zip', proyecto)]); T(i3.creados.map(d => d.name).sort().join() === 'css/estilos (2).css,index (2).html', 'importarlo otra vez no pisa nada: nombres con (2)');
T((await A.importar([F('roto.zip', te.encode('PK\x03\x04basura'))])).omitidos[0].motivo === 'zip-invalido', 'ZIP roto: se informa, no se rompe');
const ex = await A.exportarZip(); const lz = await Z.leerZip(ex.bytes); T(ex.n === (await A.lista()).length && lz.entradas.length === ex.n && lz.entradas.some(e => e.ruta === 'css/estilos.css' && td.decode(e.datos) === 'h1{}') && /^mis-proyectos-\d{4}-\d{2}-\d{2}\.zip$/.test(ex.nombre), 'exportar todo: un ZIP con todos los archivos y sus carpetas');
if (py) { fs.writeFileSync(tmp + '/export.zip', ex.bytes); T(python(`import zipfile\nz=zipfile.ZipFile('${tmp}/export.zip')\nprint(z.testzip())`).trim() === 'None', 'el ZIP exportado lo abre Python sin errores'); } else saltadas++;
for (const d of await A.lista()) await A.borrar(d.id); T(await A.exportarZip() === null, 'sin archivos no hay nada que exportar');
console.log('zip.mjs:', ok, 'comprobaciones OK' + (saltadas ? ` (${saltadas} saltadas: no hay Python)` : ''));
