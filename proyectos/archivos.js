/**
 * proyectos/archivos.js — ARCHIVOS Y PROYECTOS
 * Absorbe (esta fase): Árbol, Inventario, Local, nuevo/renombrar/borrar archivos. Pendiente: papelera, ZIP, importar/exportar, multiproyecto.
 * Un archivo es un documento de datos.js: { id, name, text, p, ts }.
 * Carpetas: el nombre de un archivo puede llevar carpetas ('css/estilos.css'); en la vista previa los enlaces relativos las respetan.
 * Importar: archivos de texto sueltos o ZIP (plataforma/zip.js, con defensas contra rutas peligrosas y bombas ZIP). Los binarios se omiten. Exportar: todo en un ZIP con sus carpetas.
 * Pantallas: #/proyectos (Mis proyectos): Abrir · Renombrar · Eliminar y botón Nuevo.   #/papelera: lo eliminado se guarda 30 días (máx. 30 archivos) y se puede restaurar.
 * Papelera: vive en este dispositivo (datos.kvSet 'papelera'). Restaurar crea el archivo de nuevo (el historial de versiones del original no se recupera).
 * API (app.use('archivos')): nuevo({nombre,texto}) renombrar(id,nombre) borrar(id) lista() pedirNombre(inicial) papelera() restaurar(id) quitar(id) vaciar() importar(archivos) elegirYImportar() informe(r) exportarZip() exportarArchivo(doc) entregar(nombre,bytes,tipo)
 * Evento: archivos:cambio
 */
import { esc } from '../main.js';
import { crearZip, leerZip, quitarRaiz, esTexto } from '../plataforma/zip.js';
/** Limpia un nombre de archivo y evita repetidos: 'a.html' -> 'a (2).html'. Sin extensión se añade .txt */
export function nombreValido(n, existentes = []) {
  const seg = String(n || '').trim().replace(/\\/g, '/').split('/').map(x => x.trim().replace(/[:*?"<>|]+/g, '-')).filter(x => x && x !== '.' && x !== '..');
  if (!seg.length) return null;                                                          // admite carpetas: 'css/estilos.css'
  const pre = seg.slice(0, -1).map(x => x.slice(0, 60)).join('/'), dir = pre ? pre + '/' : '', ult = seg.at(-1), tomado = x => existentes.some(q => q.toLowerCase() === x.toLowerCase());
  if (/^\.[\w-]+$/.test(ult) && !tomado(dir + ult)) return dir.length + ult.length <= 150 ? dir + ult : null;       // .gitignore, .env…
  const m = ult.match(/^(.*?)(\.\w+)?$/), e = m[2] || '.txt', base = m[1].slice(0, 60 - e.length) || 'archivo'; let s = dir + base + e;
  if ((dir + base + e).length > 150) return null; if (!tomado(s)) return s;
  let i = 2; while (tomado(`${dir}${base} (${i})${e}`)) i++; return `${dir}${base} (${i})${e}`;
}
let ultimoId = 0; const nuevoId = () => (ultimoId = Math.max(Date.now(), ultimoId + 1));   // ids únicos aunque se creen varios en el mismo milisegundo
/** 52 -> '52 B', 2048 -> '2.0 KB' */
export const tam = n => (n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB');
export default {
  name: 'archivos', deps: ['datos', 'lenguajes'],
  init(app) {
    const datos = app.use('datos'), L = app.use('lenguajes'), bus = app.bus, t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ui = () => (app.has('ui') ? app.use('ui') : null);
    const nombres = async omitir => (await datos.list()).filter(d => d.id !== omitir).map(d => d.name);
    async function nuevo({ nombre = 'archivo.html', texto } = {}) {
      const name = nombreValido(nombre, await nombres()); if (!name) return null;
      const d = await datos.save({ id: nuevoId(), name, text: texto ?? L.plantilla(L.porNombre(name)), p: '' }); bus.emit('archivos:cambio', { id: d.id }); return d;
    }
    const ACEPTA = '.zip,.html,.htm,.css,.js,.mjs,.json,.md,.txt,.py,.sql,.svg,.xml,.csv,.php,.ts,.java,.c,.cpp,.h,.sh,.yml,.yaml,text/*', MOTIVOS = { binario: 'Binario', 'demasiado-grande': 'Demasiado grande', 'ruta-insegura': 'Ruta no permitida', 'nombre-invalido': 'Nombre no válido' };
    const nombres0 = async () => (await datos.list()).map(d => d.name);
    /** Importa archivos de texto o ZIP. Devuelve { creados:[doc], omitidos:[{ruta,motivo}] }. */
    async function importar(archivos) {
      const entradas = [], omitidos = [];
      for (const f of [...archivos]) {
        const b = new Uint8Array(await f.arrayBuffer());
        if (/\.zip$/i.test(f.name) || (b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4)) {
          try { const r = await leerZip(b); entradas.push(...quitarRaiz(r.entradas)); omitidos.push(...r.omitidos.map(o => ({ ruta: `${f.name}: ${o.ruta}`, motivo: o.motivo }))); } catch (e) { omitidos.push({ ruta: f.name, motivo: 'zip-invalido' }); }
        } else entradas.push({ ruta: f.name, datos: b });
      }
      const creados = [], nombres = await nombres0(), dec = new TextDecoder('utf-8');
      for (const e of entradas) {
        if (e.datos.length > 2e6) { omitidos.push({ ruta: e.ruta, motivo: 'demasiado-grande' }); continue; } if (!esTexto(e.datos)) { omitidos.push({ ruta: e.ruta, motivo: 'binario' }); continue; }
        const name = nombreValido(e.ruta, nombres); if (!name) { omitidos.push({ ruta: e.ruta, motivo: 'nombre-invalido' }); continue; }
        nombres.push(name); creados.push(await datos.save({ id: nuevoId(), name, text: dec.decode(e.datos).replace(/^\uFEFF/, ''), p: '' }));
      }
      if (creados.length) bus.emit('archivos:cambio', { importados: creados.length }); return { creados, omitidos };
    }
    function elegirYImportar() {
      return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = ACEPTA; i.style.display = 'none'; document.body.appendChild(i);
        i.onchange = async () => { const r = i.files.length ? await importar(i.files) : null; i.remove(); res(r); }; i.addEventListener('cancel', () => { i.remove(); res(null); }); i.click(); });
    }
    function informe(r) {
      const n = r.creados.length, m = r.omitidos.length; app.toast(t('Importados: {n} · omitidos: {m}').replace('{n}', n).replace('{m}', m), 4500);
      if (m && ui()) ui().hoja({ titulo: 'Omitidos', html: `<div class="lista">${r.omitidos.map(o => `<div class="item"><span>${esc(o.ruta)}</span><small>${esc(t(MOTIVOS[o.motivo] || o.motivo))}</small></div>`).join('')}</div>` });
    }
    /** Entrega un archivo: en iPhone con la hoja de compartir del sistema; en el resto, descarga normal. */
    async function entregar(nombre, bytes, tipo = 'application/zip') {
      const f = new File([bytes], nombre, { type: tipo });
      if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return 'compartido'; } catch (e) { if (e.name === 'AbortError') return 'cancelado'; } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); return 'descargado';
    }
    async function exportarZip() { const l = await datos.list(); if (!l.length) return null; return { bytes: crearZip(l.map(d => ({ ruta: d.name, datos: d.text || '', fecha: d.ts }))), nombre: `mis-proyectos-${new Date().toISOString().slice(0, 10)}.zip`, n: l.length }; }
    const exportarArchivo = d => d && entregar(d.name.split('/').at(-1), new TextEncoder().encode(d.text || ''), 'text/plain');
    async function renombrar(id, nombre) {
      const d = await datos.get(id); if (!d) return null; const name = nombreValido(nombre, await nombres(id)); if (!name) return null;
      const r = await datos.save({ ...d, name }); bus.emit('archivos:cambio', { id }); return r;
    }
    const DIAS = 30, MAXP = 30, MAXC = 15e5, vigente = x => Date.now() - x.borrado < DIAS * 864e5;
    const papelera = async () => (await datos.kvGet('papelera', [])).filter(vigente);
    async function borrar(id) {
      const d = await datos.get(id);
      if (d) { let tot = 0; const l = [{ id: d.id, name: d.name, text: d.text || '', p: d.p || '', borrado: Date.now() }, ...(await papelera()).filter(x => x.id !== id)].slice(0, MAXP).filter(x => (tot += x.text.length) <= MAXC || x.id === d.id); await datos.kvSet('papelera', l); }
      await datos.remove(id); bus.emit('archivos:cambio', { id, borrado: true });
    }
    async function restaurar(id) { const l = await papelera(), x = l.find(i => i.id === id); if (!x) return null; await datos.kvSet('papelera', l.filter(i => i.id !== id)); return nuevo({ nombre: x.name, texto: x.text }); }
    const quitar = async id => datos.kvSet('papelera', (await papelera()).filter(i => i.id !== id)), vaciar = () => datos.kvSet('papelera', []);
    function pantallaPapelera(el) {
      const pinta = async () => {
        const l = await papelera();
        el.innerHTML = `<section class="home"><header><h1>${esc(t('Papelera'))}</h1><p class="sub">${esc(t('Los archivos se borran de la papelera a los 30 días'))}</p></header>${l.length ? `<button class="btn btn-peligro" data-a="vaciar">${esc(t('Vaciar papelera'))}</button><div class="lista-arch">${l.map(d => `<div class="arch"><div class="arch-i"><b>${esc(d.name)}</b><small>${esc(new Date(d.borrado).toLocaleString())} · ${tam(d.text.length)}</small></div><button class="btn" data-a="rest" data-id="${esc(d.id)}">${esc(t('Restaurar'))}</button><button class="btn btn-peligro" data-a="def" data-id="${esc(d.id)}">${esc(t('Eliminar definitivamente'))}</button></div>`).join('')}</div>` : `<p class="vacio">${esc(t('La papelera está vacía'))}</p>`}</section>`;
      };
      const click = async e => {
        const b = e.target.closest('[data-a]'); if (!b) return; const id = +b.dataset.id || b.dataset.id;
        if (b.dataset.a === 'rest') { if (await restaurar(id)) app.toast(t('Archivo restaurado')); } else if (b.dataset.a === 'def') await quitar(id);
        else if (b.dataset.a === 'vaciar' && await ui()?.confirmar('¿Vaciar la papelera?', 'Vaciar papelera', true)) await vaciar();
        pinta();
      };
      pinta(); el.addEventListener('click', click); return () => el.removeEventListener('click', click);
    }
    async function pedirNombre(inicial = 'archivo.html', titulo = 'Nuevo archivo') {
      const r = await ui()?.dialogo({ titulo, campos: [{ id: 'n', label: 'Nombre del archivo', valor: inicial }], ok: titulo === 'Renombrar' ? 'Renombrar' : 'Crear' }); return r?.n ?? null;
    }
    function proyectos(el) {
      const pinta = async () => {
        const docs = await datos.list();
        el.innerHTML = `<section class="home"><header><h1>${esc(t('Mis proyectos'))}</h1></header><div class="acc-fila"><button class="btn btn-primario" data-a="nuevo">${esc(t('Nuevo archivo'))}</button><button class="btn" data-a="imp">${esc(t('Importar'))}</button><button class="btn" data-a="zip">${esc(t('Exportar todo (ZIP)'))}</button></div><p class="mini">${esc(t('Puedes soltar aquí archivos o un ZIP'))}</p>
          ${docs.length ? `<div class="lista-arch">${docs.map(d => `<div class="arch"><a href="#/ide/${esc(d.id)}"><b>${esc(d.name)}</b><small>${esc(new Date(d.ts).toLocaleString())} · ${tam((d.text || '').length)}</small></a>
            <button class="btn" data-a="ren" data-id="${esc(d.id)}">${esc(t('Renombrar'))}</button><button class="btn btn-peligro" data-a="del" data-id="${esc(d.id)}">${esc(t('Eliminar'))}</button></div>`).join('')}</div>` : `<p class="sub">${esc(t('Todavía no tienes archivos'))}</p>`}</section>`;
      };
      const click = async e => {
        const b = e.target.closest('[data-a]'); if (!b) return; const id = +b.dataset.id || b.dataset.id;
        if (b.dataset.a === 'imp') { const r = await elegirYImportar(); if (r) { informe(r); pinta(); } }
        else if (b.dataset.a === 'zip') { const x = await exportarZip(); if (x) await entregar(x.nombre, x.bytes); else app.toast(t('No hay archivos para exportar')); }
        else if (b.dataset.a === 'nuevo') { const n = await pedirNombre(); if (n) { const d = await nuevo({ nombre: n }); if (d) app.navigate('ide/' + d.id); } }
        else if (b.dataset.a === 'ren') { const d = await datos.get(id), n = await pedirNombre(d?.name, 'Renombrar'); if (n) { await renombrar(id, n); pinta(); } }
        else if (b.dataset.a === 'del' && await ui()?.confirmar('¿Eliminar este archivo?', 'Eliminar', true)) { await borrar(id); pinta(); }
      };
      const encima = e => { e.preventDefault(); el.classList.add('arrastrando'); }, fuera = () => el.classList.remove('arrastrando');
      const suelta = async e => { e.preventDefault(); fuera(); if (e.dataTransfer?.files?.length) { informe(await importar(e.dataTransfer.files)); pinta(); } };
      pinta(); el.addEventListener('click', click); el.addEventListener('dragover', encima); el.addEventListener('dragleave', fuera); el.addEventListener('drop', suelta);
      return () => { el.removeEventListener('click', click); el.removeEventListener('dragover', encima); el.removeEventListener('dragleave', fuera); el.removeEventListener('drop', suelta); fuera(); };
    }
    return { nuevo, renombrar, borrar, lista: () => datos.list(), pedirNombre, papelera, restaurar, quitar, vaciar, importar, elegirYImportar, informe, exportarZip, exportarArchivo, entregar, _proyectos: proyectos, _papelera: pantallaPapelera };
  },
  routes: { proyectos: (el, ctx, app) => app.use('archivos')._proyectos(el), papelera: (el, ctx, app) => app.use('archivos')._papelera(el) }
};
