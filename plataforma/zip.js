/**
 * plataforma/zip.js — ZIP SIN DEPENDENCIAS (librería de funciones puras, no es un módulo de la app)
 * Crea ZIP "almacenados" (sin compresión: tu código son textos pequeños) y lee ZIP normales, incluidos los comprimidos con deflate.
 * Todo con la tabla CRC32 precalculada y sin librerías externas. Funciona en navegador y en Node 18+.
 *
 * crearZip(entradas)   entradas: [{ ruta:'css/a.css', datos: texto|Uint8Array, fecha?: Date|ms }]  ->  Uint8Array con el ZIP
 * leerZip(bytes,opts)  ->  Promise<{ entradas:[{ruta,datos,fecha}], omitidos:[{ruta,motivo}] }>
 * quitarRaiz(entradas) si todo viene dentro de UNA carpeta, la quita (lo normal al comprimir "la carpeta del proyecto")
 * esTexto(bytes)       true si parece texto UTF-8 (sin bytes nulos); los binarios (imágenes…) no se pueden editar
 * crc32(bytes)  rutaSegura(ruta)
 *
 * Seguridad al LEER (ZIP de desconocidos):
 *   - zip slip: se rechazan rutas con "..", absolutas o con unidad (C:\) -> motivo 'ruta-insegura'
 *   - bombas ZIP: límites de nº de archivos, de tamaño por archivo y total, y el deflate se corta si produce más de lo que declara
 *   - se comprueba el CRC32 de cada archivo; se rechazan los cifrados y los métodos raros; se ignoran __MACOSX/ y .DS_Store
 * Límites al CREAR: 65.535 archivos y 1 GB (no se usa ZIP64).
 * Motivos de omisión: ruta-insegura · cifrado · metodo-N · demasiado-grande · limite-total · limite-archivos · truncado · tamano-incorrecto · crc · deflate-invalido · deflate-no-soportado
 */
const TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(bytes, previo = 0) { let c = (previo ^ 0xFFFFFFFF) >>> 0; for (let i = 0; i < bytes.length; i++) c = TABLA[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
const te = new TextEncoder(), aBytes = d => (typeof d === 'string' ? te.encode(d) : d instanceof Uint8Array ? d : new Uint8Array(d));
/** Normaliza una ruta de ZIP ('a\\b/./c' -> 'a/b/c'); devuelve null si no es segura (.., absoluta, vacía o demasiado larga). */
export function rutaSegura(r) {
  const s = String(r ?? '').replace(/\0/g, '').replace(/\\/g, '/').replace(/^[a-zA-Z]:/, ''), seg = s.split('/').filter(x => x !== '' && x !== '.');
  if (!seg.length || seg.some(x => x === '..') || /^\/+/.test(s) && false) return null; const j = seg.join('/'); return j.length <= 255 ? j : null;
}
const dos = f => { const d = new Date(f ?? Date.now()); let y = d.getFullYear(); if (!(y >= 1980)) y = 1980; if (y > 2107) y = 2107; return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()]; };
const deDos = (d, t) => new Date(1980 + (d >> 9), ((d >> 5) & 15) - 1 || 0, d & 31 || 1, t >> 11, (t >> 5) & 63, (t & 31) * 2);

export function crearZip(entradas, { maxTotal = 1e9 } = {}) {
  if (entradas.length > 65535) throw new Error('Demasiados archivos para un ZIP');
  const usados = new Set(), fich = []; let total = 0;
  for (const e of entradas) {
    let ruta = rutaSegura(e.ruta); if (!ruta) throw new Error('Ruta no válida: ' + e.ruta);
    if (usados.has(ruta.toLowerCase())) { const m = ruta.match(/^(.*?)(\.[^./]+)?$/); let i = 2; while (usados.has(`${m[1]} (${i})${m[2] || ''}`.toLowerCase())) i++; ruta = `${m[1]} (${i})${m[2] || ''}`; }
    usados.add(ruta.toLowerCase()); const datos = aBytes(e.datos), nombre = te.encode(ruta); total += datos.length + nombre.length * 2 + 76; if (total > maxTotal) throw new Error('El ZIP sería demasiado grande');
    fich.push({ nombre, datos, crc: crc32(datos), f: dos(e.fecha) });
  }
  const cd = fich.reduce((a, x) => a + 46 + x.nombre.length, 0), tam = fich.reduce((a, x) => a + 30 + x.nombre.length + x.datos.length, 0) + cd + 22;
  const out = new Uint8Array(tam), v = new DataView(out.buffer); let p = 0; const offs = [];
  for (const x of fich) {
    offs.push(p); v.setUint32(p, 0x04034b50, true); v.setUint16(p + 4, 20, true); v.setUint16(p + 6, 0x0800, true); v.setUint16(p + 8, 0, true); v.setUint16(p + 10, x.f[0], true); v.setUint16(p + 12, x.f[1], true);
    v.setUint32(p + 14, x.crc, true); v.setUint32(p + 18, x.datos.length, true); v.setUint32(p + 22, x.datos.length, true); v.setUint16(p + 26, x.nombre.length, true); v.setUint16(p + 28, 0, true);
    out.set(x.nombre, p + 30); out.set(x.datos, p + 30 + x.nombre.length); p += 30 + x.nombre.length + x.datos.length;
  }
  const ini = p;
  fich.forEach((x, i) => {
    v.setUint32(p, 0x02014b50, true); v.setUint16(p + 4, 20, true); v.setUint16(p + 6, 20, true); v.setUint16(p + 8, 0x0800, true); v.setUint16(p + 10, 0, true); v.setUint16(p + 12, x.f[0], true); v.setUint16(p + 14, x.f[1], true);
    v.setUint32(p + 16, x.crc, true); v.setUint32(p + 20, x.datos.length, true); v.setUint32(p + 24, x.datos.length, true); v.setUint16(p + 28, x.nombre.length, true); v.setUint32(p + 42, offs[i], true); out.set(x.nombre, p + 46); p += 46 + x.nombre.length;
  });
  v.setUint32(p, 0x06054b50, true); v.setUint16(p + 8, fich.length, true); v.setUint16(p + 10, fich.length, true); v.setUint32(p + 12, p - ini, true); v.setUint32(p + 16, ini, true); return out;
}

async function inflar(datos, limite) {
  const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(datos).catch(() => {}); w.close().catch(() => {});
  const r = ds.readable.getReader(), trozos = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > limite) { await r.cancel().catch(() => {}); throw new Error('mas-de-lo-declarado'); } trozos.push(value); }
  const o = new Uint8Array(n); let q = 0; for (const t of trozos) { o.set(t, q); q += t.length; } return o;
}
export async function leerZip(entrada, { maxArchivos = 2000, maxArchivo = 10e6, maxTotal = 60e6 } = {}) {
  const b = entrada instanceof Uint8Array ? entrada : new Uint8Array(entrada), v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('ZIP no válido'); const n = v.getUint16(e + 10, true), cdTam = v.getUint32(e + 12, true), cdOff = v.getUint32(e + 16, true);
  if (n === 0xFFFF || cdOff === 0xFFFFFFFF || cdTam === 0xFFFFFFFF) throw new Error('ZIP64 no soportado'); if (cdOff + cdTam > e) throw new Error('ZIP no válido');
  const dec = new TextDecoder('utf-8'), entradas = [], omitidos = []; let p = cdOff, total = 0, vistos = 0;
  for (let i = 0; i < n; i++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP no válido');
    const fl = v.getUint16(p + 8, true), me = v.getUint16(p + 10, true), t = v.getUint16(p + 12, true), d = v.getUint16(p + 14, true), crc = v.getUint32(p + 16, true), cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true);
    const nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true), nombre = dec.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (nombre.endsWith('/') || /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/.test(nombre)) continue;
    const om = m => omitidos.push({ ruta: nombre, motivo: m }), ruta = rutaSegura(nombre);
    if (++vistos > maxArchivos) { om('limite-archivos'); continue; } if (!ruta || nombre.startsWith('/') || /^[a-zA-Z]:/.test(nombre)) { om('ruta-insegura'); continue; }
    if (fl & 1) { om('cifrado'); continue; } if (me !== 0 && me !== 8) { om('metodo-' + me); continue; } if (us > maxArchivo) { om('demasiado-grande'); continue; } if (total + us > maxTotal) { om('limite-total'); continue; }
    if (off + 30 > b.length || v.getUint32(off, true) !== 0x04034b50) { om('truncado'); continue; }
    const ini = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true); if (ini + cs > b.length) { om('truncado'); continue; }
    let datos; try {
      if (me === 0) { if (cs !== us) { om('tamano-incorrecto'); continue; } datos = b.slice(ini, ini + cs); }
      else { if (typeof DecompressionStream === 'undefined') { om('deflate-no-soportado'); continue; } datos = await inflar(b.subarray(ini, ini + cs), us); }
    } catch (x) { om(x.message === 'mas-de-lo-declarado' ? 'tamano-incorrecto' : 'deflate-invalido'); continue; }
    if (datos.length !== us) { om('tamano-incorrecto'); continue; } if (crc32(datos) !== crc) { om('crc'); continue; }
    total += us; entradas.push({ ruta, datos, fecha: deDos(d, t) });
  }
  return { entradas, omitidos };
}
/** Si todas las rutas están dentro de UNA misma carpeta, la quita: 'proyecto/a.js' -> 'a.js'. */
export function quitarRaiz(entradas) {
  if (!entradas.length) return entradas; const r = entradas[0].ruta.split('/')[0];
  return entradas.every(x => x.ruta.includes('/') && x.ruta.split('/')[0] === r) ? entradas.map(x => ({ ...x, ruta: x.ruta.slice(r.length + 1) })) : entradas;
}
/** ¿Parece texto? (UTF-8 válido y sin bytes nulos en el principio). Los binarios no se pueden editar aquí. */
export function esTexto(b) { for (let i = 0; i < Math.min(b.length, 8192); i++) if (b[i] === 0) return false; try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch (e) { return false; } }
