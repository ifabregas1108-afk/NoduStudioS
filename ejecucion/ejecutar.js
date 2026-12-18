/**
 * ejecucion/ejecutar.js — EJECUTAR Y PREVISUALIZAR (vista previa aislada con consola)
 * Absorbe: Compilador.js, Iframe.js, Console.js, Retro.js (modo quirks)
 * Qué hace: construye el documento de la vista previa (ejecucion/sandbox.js) y lo muestra en un iframe AISLADO que se recrea en cada ejecución.
 * Seguridad y límites: ver la cabecera de ejecucion/sandbox.js (sandbox sin allow-same-origin, política CSP, Web Worker para JavaScript sin interfaz,
 *   guardián de bucles, límite de mensajes, vigilante que elimina la vista previa si deja de responder, enlaces/ventanas/formularios bajo control).
 * Esta pantalla (la principal) controla: la barra (volver · detener · ejecutar · red segura/abierta · quirks), la consola con enlaces «archivo:línea»,
 *   el vigilante (aviso a los 5 s sin latido, se elimina a los 12 s), la navegación entre páginas HTML del proyecto, la confirmación de enlaces externos y
 *   el guardado de localStorage entre ejecuciones (por proyecto = carpeta de primer nivel, o «_» para archivos sueltos).
 * Reglas del documento: <!DOCTYPE html> del usuario se respeta; sin doctype se queda en modo quirks como en un navegador real; «Quirks» fuerza el modo quirks.
 * Soporta: html (con <link href> y <script src> de tus archivos), css, js (worker o iframe), py (Pyodide en un worker; input() lee el cuadro «Entrada»), sql (SQLite/sql.js en un worker), md, json, txt, xml, svg. TS: no se ejecuta.
 * SQL: tablas de resultados, consola SQL (.tables .schema .columns .import .help), «Base: nueva» (se pierde) o «Base: del proyecto» (se guarda en este dispositivo, máx. 50 MB), importar y exportar .sqlite.
 *   Ajustes: sql_modo = 'nueva' | 'proyecto'; sql_url = copia propia de sql.js (termina en «/», con sql-wasm.js y sql-wasm.wasm).
 * Red: ajuste preview_red = 'seguro' (por defecto) | 'abierto' (Ajustes > Editor o botón de la barra).
 * Python: ajuste py_url = dirección (https, o http en localhost) de una copia de Pyodide alojada por ti (por defecto jsDelivr); termina en «/» y contiene pyodide.js.
 * Eventos: emite ide:ir {name, linea} al pulsar una ubicación de la consola (el IDE abre el archivo en esa línea).
 * API (app.use('ejecutar')): documento(doc,todos,opciones) construir(doc,todos,opciones) montar(el) -> { run(doc,todos), stop(), destroy() }
 */
import { esc } from '../main.js';
import { construir, mapear, DT, LIMITE_BUCLE_MS } from './sandbox.js';
export const documento = (doc, todos = [], o = {}) => construir(doc, todos, o)?.html ?? null;
/** 'sitio/index.html' + '../otra.html#x' -> 'otra.html'. null si no hay ruta. */
export function resolverRuta(base, href) {
  let h; try { h = decodeURIComponent(String(href).split('#')[0].split('?')[0]); } catch (e) { return null; } if (!h) return null;
  const partes = (h.startsWith('/') ? h.slice(1) : (base.includes('/') ? base.slice(0, base.lastIndexOf('/') + 1) : '') + h).split('/'), out = [];
  for (const p of partes) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); } return out.length ? out.join('/') : null;
}
const TIPOS_OK = ['log', 'info', 'warn', 'error', 'debug'];
export default {
  name: 'ejecutar', deps: ['datos', 'lenguajes'],
  init(app) {
    const datos = app.use('datos'), t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ico = n => (app.has('ui') ? app.use('ui').ico(n) : ''), ui = () => (app.has('ui') ? app.use('ui') : null);
    /** opts.fresco: async () => [doc, todos] con el texto ACTUAL del editor; así «ejecutar» de la barra no repite una versión vieja del archivo. */
    function montar(el, opts = {}) {
      let quirks = false, ultimo = null, pila = [], tok = '', corriendo = false, ultLatido = 0, nMsgs = 0, tMsgs = 0, mapa = [], ifr = null, pidiendo = false, vigilante = 0, claveLS = '_';
      const red = () => (datos.setting('preview_red') === 'abierto' ? 'abierto' : 'seguro');
      el.innerHTML = `<div class="pv-bar"><button data-a="back" hidden aria-label="${esc(t('Volver'))}">${ico('back')}</button><button data-a="stop" aria-label="${esc(t('Detener'))}">${ico('stop')}</button><button data-a="run" aria-label="${esc(t('Ejecutar'))}">${ico('play')}</button><span class="pv-info"></span>
        <button class="pv-red" data-a="red"></button><label class="pv-q"><input type="checkbox" data-q> Quirks</label></div><div class="pv-bar2" hidden><button class="pv-red" data-a="dbmodo"></button><button class="pv-red" data-a="dbimp">${esc(t('Importar .sqlite'))}</button><button class="pv-red" data-a="dbexp">${esc(t('Exportar .sqlite'))}</button><button class="pv-red" data-a="dbreset">${esc(t('Reiniciar base'))}</button></div><textarea class="pv-stdin" rows="2" hidden aria-label="${esc(t('Entrada para input(): una línea por cada input()'))}" placeholder="${esc(t('Entrada para input(): una línea por cada input()'))}"></textarea><div class="pv-aviso" role="status" hidden></div><div class="pv-host"></div><div class="cons" aria-label="${esc(t('Consola'))}"></div><form class="pv-sqlrow" hidden><input class="pv-sqlin" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="SQL" placeholder="${esc(t('Escribe SQL o un comando (.tables .schema .columns .import .help)'))}"><button class="ib" aria-label="${esc(t('Ejecutar'))}">${ico('play')}</button></form>`;
      const host = el.querySelector('.pv-host'), cons = el.querySelector('.cons'), info = el.querySelector('.pv-info'), aviso = el.querySelector('.pv-aviso'), btnRed = el.querySelector('.pv-red'), btnBack = el.querySelector('[data-a=back]'), stdinEl = el.querySelector('.pv-stdin'), bar2 = el.querySelector('.pv-bar2'), sqlRow = el.querySelector('.pv-sqlrow'), sqlIn = el.querySelector('.pv-sqlin');
      let stdinDoc = '', tStdin = 0, esSql = false, modoDb = datos.setting('sql_modo') === 'proyecto' ? 'proyecto' : 'nueva', claveDb = '_', ultimoDb = null, hist = [], hi = 0, tDb = 0;
      const pintaRed = () => { btnRed.textContent = t(red() === 'abierto' ? 'Red: abierta' : 'Red: segura'); btnRed.classList.toggle('abierta', red() === 'abierto'); }, avisa = x => { aviso.hidden = !x; aviso.textContent = x || ''; };
      const mensajes = () => ({ noExiste: t('No existe el archivo'), noCarga: t('No se pudo cargar'), bloqueado: t('Bloqueado en la vista previa'), pistaRed: t('Para permitirlo activa «Red: abierta» en la barra de la vista previa.'), descargas: t('Descargas y ventanas emergentes bloqueadas en la vista previa.'),
        enlaceBloq: t('Enlace bloqueado en la vista previa.'), formulario: t('El formulario no se envía en la vista previa: procesa los datos con JavaScript.'), modales: t('Demasiados avisos seguidos (alert/confirm/prompt): se ignoraron.'),
        bucle: t('Bucle detenido: llevaba más de {n} segundos sin parar (¿bucle infinito?)').replace('{n}', LIMITE_BUCLE_MS / 1000), promesa: t('Promesa rechazada sin capturar'), omitidos: t('Se omitieron {n} mensajes (demasiados por segundo)'), hilo: t('Ejecutándose en un hilo aparte (se puede detener)'), pyCargando: t('Cargando Python (unos 10 MB la primera vez)…'), pyFin: t('Programa terminado'), pyFallo: t('No se pudo cargar Python. Hace falta conexión la primera vez'), pyPaquetes: t('No se pudieron instalar paquetes'), pyEntrada: t('No hay más datos de entrada: escribe una línea por cada input() en el cuadro «Entrada».'), lsGrande: t('localStorage demasiado grande: no se guarda'),
        sqlCargando: t('Cargando SQLite (unos 600 KB la primera vez)…'), sqlFin: t('Terminado'), sqlFallo: t('No se pudo cargar SQLite. Hace falta conexión la primera vez'), filasAfectadas: t('{n} filas afectadas'), csvListo: t('Tabla {t} importada: {n} filas'), sqlInvalida: t('El archivo no es una base SQLite válida: se usa una base nueva'),
        sqlNoExporta: t('No se pudo exportar la base'), sqlAyuda: t('.tables · .schema [tabla] · .columns tabla · .import archivo.csv tabla · .help'), sqlComando: t('Comando desconocido'), csvVacio: t('El CSV está vacío') });
      const entrada = d => {
        const div = document.createElement('div'); div.className = String(d.t); div.append(document.createTextNode(String(d.v).slice(0, 4000)));
        if (typeof d.l === 'number' && d.l > 0) { const o = typeof d.arch === 'string' ? { arch: d.arch.slice(0, 200), linea: d.l } : mapear(mapa, d.l); if (o) { const b = document.createElement('button'); b.className = 'loc'; b.dataset.arch = o.arch; b.dataset.linea = o.linea; b.textContent = `${o.arch}:${o.linea}`; div.append(b); } }
        cons.append(div); while (cons.childElementCount > 1000) cons.firstElementChild.remove(); cons.scrollTop = 1e9;
      };
      const nuevoIframe = () => { host.replaceChildren(); const f = document.createElement('iframe'); f.className = 'pv-if'; f.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms'); f.setAttribute('allow', ''); f.setAttribute('referrerpolicy', 'no-referrer'); f.title = t('Vista previa'); host.append(f); return f; };
      const parar = motivo => { corriendo = false; tok = ''; host.replaceChildren(); ifr = null; info.textContent = ''; avisa(''); if (motivo) entrada({ t: 'error', v: motivo }); };   // quitar el iframe elimina también sus workers
      const guardarLS = async d => { if (d && typeof d === 'object' && Object.values(d).every(v => typeof v === 'string') && JSON.stringify(d).length < 200000) await datos.kvSet('preview_ls:' + claveLS, d); };
      const abrirExterno = async url => {
        let u; try { u = new URL(url); } catch (e) { return; } if (!/^https?:$/.test(u.protocol) || pidiendo) return; pidiendo = true;
        try { if (await ui()?.confirmar(`${t('El proyecto quiere abrir un sitio externo')}:\n${u.host}`, t('Abrir'), false)) window.open(u.href, '_blank', 'noopener,noreferrer'); } finally { pidiendo = false; }
      };
      const navegar = href => {
        if (!ultimo) return; const [doc, todos] = ultimo, nombre = resolverRuta(pila.at(-1) || doc.name, href), d = nombre && todos.find(x => !x.deleted && x.name === nombre && /\.html?$/i.test(x.name));
        if (d) run(d, todos, 'nav'); else entrada({ t: 'error', v: t('No existe la página «{n}» en tu proyecto').replace('{n}', nombre || href) });
      };
      /* ---- SQL: tablas de resultados, base de datos del proyecto y consola ---- */
      const MAX_DB = 50e6, ES_SQLITE = b => b && b.length >= 16 && String.fromCharCode(...b.slice(0, 15)) === 'SQLite format 3';
      const pintaDb = () => { const b = el.querySelector('[data-a=dbmodo]'); b.textContent = t(modoDb === 'proyecto' ? 'Base: del proyecto' : 'Base: nueva'); b.classList.toggle('abierta', modoDb === 'proyecto'); };
      const entradaTabla = d => {
        if (!Array.isArray(d.cols) || !Array.isArray(d.filas)) return;
        const div = document.createElement('div'), cab = document.createElement('div'), sc = document.createElement('div'), tb = document.createElement('table'), pie = document.createElement('div'), n = Number(d.total) || d.filas.length; div.className = 'tabla'; cab.className = 'tabla-sql'; sc.className = 'tabla-sc'; pie.className = 'tabla-pie'; cab.textContent = String(d.sql || '').slice(0, 200);
        const fila = tb.createTHead().insertRow(); d.cols.slice(0, 100).forEach(c => { const th = document.createElement('th'); th.textContent = String(c).slice(0, 100); fila.append(th); });
        const cu = tb.createTBody(); d.filas.slice(0, 1000).forEach(f => { const r = cu.insertRow(); (Array.isArray(f) ? f : []).slice(0, 100).forEach(v => { const td = r.insertCell(); if (v === null) { td.textContent = 'NULL'; td.className = 'nulo'; } else { td.textContent = String(v).slice(0, 500); if (typeof v === 'number') td.className = 'num'; } }); });
        pie.textContent = (d.filas.length < n ? t('Mostrando {n} de {m} filas').replace('{n}', d.filas.length).replace('{m}', d.tope ? t('más de {n}').replace('{n}', n) : n) : t('{n} filas').replace('{n}', n)) + (d.ms ? ` · ${d.ms} ms` : '');
        sc.append(tb); div.append(cab, sc, pie); cons.append(div); while (cons.childElementCount > 1000) cons.firstElementChild.remove(); cons.scrollTop = 1e9;
      };
      const enviarDb = async () => {
        const mio = tok; let bytes = null; if (modoDb === 'proyecto') { const g = await datos.kvGet('sqlite:' + claveDb, null); if (g && g.length) bytes = g instanceof Uint8Array ? g : new Uint8Array(g); }
        if (mio === tok && ifr) ifr.contentWindow.postMessage({ n: tok, t: 'db', bytes }, '*', bytes ? [bytes.buffer] : []);
      };
      const guardarDb = bytes => {
        if (!(bytes instanceof Uint8Array)) return; if (bytes.length > MAX_DB) { entrada({ t: 'warn', v: t('La base es demasiado grande para guardarla en este dispositivo (máximo 50 MB)') }); return; }
        ultimoDb = bytes; if (modoDb === 'proyecto') { clearTimeout(tDb); tDb = setTimeout(() => datos.kvSet('sqlite:' + claveDb, bytes), 300); }
      };
      const msg = e => {
        const d = e.data; if (!ifr || e.source !== ifr.contentWindow || !d || !tok || d.n !== tok || typeof d.t !== 'string') return;
        const ahora = Date.now(); if (ahora - tMsgs > 1000) { tMsgs = ahora; nMsgs = 0; } if (++nMsgs > 800) { parar(t('Detenida: demasiados mensajes')); return; }
        if (d.t === 'latido') { ultLatido = ahora; avisa(''); } else if (d.t === 'clear') cons.replaceChildren(); else if (d.t === 'ls') guardarLS(d.d); else if (d.t === 'abrir') abrirExterno(String(d.url)); else if (d.t === 'navegar') navegar(String(d.href)); else if (d.t === 'tabla') entradaTabla(d); else if (d.t === 'pide-db') enviarDb(); else if (d.t === 'dbvolcado') guardarDb(d.bytes); else if (TIPOS_OK.includes(d.t) && d.v !== undefined) entrada(d);
      };
      addEventListener('message', msg);
      vigilante = setInterval(() => { if (!corriendo) return; const sin = Date.now() - ultLatido; if (sin > 12000) parar(t('Detenida: dejó de responder')); else if (sin > 5000) avisa(t('La vista previa no responde. ¿Bucle infinito?')); }, 1000);
      async function run(doc, todos = [], modo) {   // modo: undefined = empezar de cero · 'nav' = una página más en el historial · 'mantener' = recargar sin tocar el historial
        ultimo = [doc, todos]; pila = modo === 'nav' ? [...pila, doc.name] : modo === 'mantener' ? pila : [doc.name]; btnBack.hidden = pila.length < 2; cons.replaceChildren(); avisa(''); claveLS = doc.name.includes('/') ? doc.name.split('/')[0] : '_'; pintaRed();
        const token = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), ls = await datos.kvGet('preview_ls:' + claveLS, {});
        esSql = /\.sql$/i.test(doc.name); bar2.hidden = !esSql; sqlRow.hidden = !esSql; if (esSql) { claveDb = claveLS; ultimoDb = null; pintaDb(); }
        const esPy = /\.py$/i.test(doc.name); stdinEl.hidden = !esPy; if (esPy && stdinDoc !== doc.name) { stdinDoc = doc.name; stdinEl.value = await datos.kvGet('py_stdin:' + doc.name, ''); }
        const c = construir(doc, todos, { quirks, red: red(), token, ls, msg: mensajes(), pyUrl: datos.setting('py_url'), sqlUrl: datos.setting('sql_url'), stdin: esPy ? stdinEl.value : '' }); info.textContent = doc.name;
        if (!c) { parar(); info.textContent = doc.name; nuevoIframe().srcdoc = DT + '<body style="font:15px system-ui;padding:20px;color:#888">' + esc(t('No se puede ejecutar todavía')) + '</body>'; return; }
        tok = token; mapa = c.mapa; ifr = nuevoIframe(); ifr.srcdoc = c.html; corriendo = true; ultLatido = Date.now();
      }
      const refrescar = async () => {
        if (!ultimo) return; let [doc, todos] = ultimo; const nombre = pila.at(-1) || doc.name;
        if (opts.fresco) { const f = await opts.fresco(); if (f) { todos = f[1]; doc = nombre === f[0].name ? f[0] : todos.find(x => !x.deleted && x.name === nombre) || doc; } }
        run(doc, todos, 'mantener');
      };
      const clic = async e => {
        const loc = e.target.closest('.loc'); if (loc) { app.bus.emit('ide:ir', { name: loc.dataset.arch, linea: +loc.dataset.linea }); return; }
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (a === 'stop') parar(); else if (a === 'run') refrescar();
        else if (a === 'back' && pila.length > 1 && ultimo) { pila.pop(); const prev = ultimo[1].find(x => x.name === pila.at(-1)); if (prev) run(prev, ultimo[1], 'mantener'); }
        else if (a === 'dbmodo') { modoDb = modoDb === 'proyecto' ? 'nueva' : 'proyecto'; await datos.setSetting('sql_modo', modoDb); pintaDb(); refrescar(); }
        else if (a === 'dbexp') { if (!ultimoDb) { app.toast(t('Ejecuta el script primero')); return; } if (app.has('archivos')) await app.use('archivos').entregar((claveDb === '_' ? 'base' : claveDb) + '.sqlite', ultimoDb, 'application/vnd.sqlite3'); }
        else if (a === 'dbreset') { if (await ui()?.confirmar(t('¿Borrar la base guardada de este proyecto?'), t('Borrar'), true)) { await datos.kvDel('sqlite:' + claveDb); ultimoDb = null; refrescar(); } }
        else if (a === 'dbimp') {
          const i = document.createElement('input'); i.type = 'file'; i.accept = '.sqlite,.sqlite3,.db,application/vnd.sqlite3,application/x-sqlite3'; i.style.display = 'none'; document.body.appendChild(i);
          i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; if (f.size > MAX_DB) { app.toast(t('La base es demasiado grande para guardarla en este dispositivo (máximo 50 MB)')); return; } const b = new Uint8Array(await f.arrayBuffer());
            if (!ES_SQLITE(b)) { app.toast(t('El archivo no es una base de datos SQLite')); return; } await datos.kvSet('sqlite:' + claveDb, b); modoDb = 'proyecto'; await datos.setSetting('sql_modo', modoDb); pintaDb(); app.toast(t('Base importada')); refrescar(); };
          i.addEventListener('cancel', () => i.remove()); i.click();
        }
        else if (a === 'red') { const nuevo = red() === 'abierto' ? 'seguro' : 'abierto'; if (nuevo === 'abierto' && !(await ui()?.confirmar(t('¿Activar la red abierta? El proyecto podrá conectarse a internet (https). Hazlo solo con código en el que confíes.'), t('Activar'), true))) return; await datos.setSetting('preview_red', nuevo); pintaRed(); refrescar(); }
      };
      sqlRow.addEventListener('submit', e => { e.preventDefault(); const v = sqlIn.value.trim(); if (!v || !ifr || !tok) return; hist.push(v); hi = hist.length; entrada({ t: 'debug', v: '> ' + v }); ifr.contentWindow.postMessage({ n: tok, t: 'sql', sql: v }, '*'); sqlIn.value = ''; });
      sqlIn.addEventListener('keydown', e => { if (e.key === 'ArrowUp' && hi > 0) { e.preventDefault(); sqlIn.value = hist[--hi]; } else if (e.key === 'ArrowDown') { e.preventDefault(); sqlIn.value = hi < hist.length - 1 ? hist[++hi] : ((hi = hist.length), ''); } });
      stdinEl.addEventListener('input', () => { clearTimeout(tStdin); tStdin = setTimeout(() => { if (stdinDoc) datos.kvSet('py_stdin:' + stdinDoc, stdinEl.value); }, 400); });
      el.addEventListener('click', clic); el.addEventListener('change', e => { if (e.target.matches('[data-q]')) { quirks = e.target.checked; refrescar(); } }); pintaRed();
      return { run, stop: () => parar(), destroy: () => { removeEventListener('message', msg); clearInterval(vigilante); parar(); } };
    }
    return { documento, construir, montar };
  }
};
