/**
 * editor/ide.js — EDITOR
 * Absorbe (esta fase): editor con resaltado, pestañas, guardado automático, autoindentado, autocierre, atajos, vista previa.
 * Búsqueda: en el archivo (Ctrl+F) y en TODOS los archivos (botón «En todos los archivos»). Modo Zen: menú ⋯ (se sale con la X o con Escape).
 * Pendiente: minimapa, curado.
 * Pantalla: #/ide  o  #/ide/ID  (sin ID abre el último archivo; si no hay ninguno, crea index.html con plantilla).
 * Cómo funciona: un <textarea> transparente encima de un <pre> que pinta los colores (lenguajes.resaltar). Se sincronizan al hacer scroll.
 * Guardado: en cada cambio, datos.saveSoon (600 ms) -> solo dispositivo. Al salir de la pantalla se guarda lo pendiente. La nube es manual.
 * Atajos: Tab (4 espacios) · Ctrl/Cmd+Enter ejecutar · Ctrl/Cmd+S guardar ahora.   Móvil: barra de símbolos y cursor táctil (movil.attach).
 * Depende de: datos, lenguajes.  Opcionales: archivos (nuevo/renombrar/borrar), ejecutar (vista previa), ui (menús y diálogos), movil, idiomas.
 */
import { esc } from '../main.js';
import { crearMinimapa } from './minimapa.js';
/** Busca en TODOS los archivos. docs: [{id,name,text}], re: RegExp. Devuelve [{id,name,linea,txt}] (máx. max). Pura: se prueba sin navegador. */
export function buscarEnTodos(docs, re, max = 200) {
  const r = []; for (const d of docs) { const L = String(d.text || '').split('\n'); for (let i = 0; i < L.length; i++) { re.lastIndex = 0; if (re.test(L[i])) { r.push({ id: d.id, name: d.name, linea: i, txt: L[i].trim().slice(0, 90) }); if (r.length >= max) return r; } } } return r;
}
const PAR = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
export default {
  name: 'ide', deps: ['datos', 'lenguajes'],
  init(app) {
    const datos = app.use('datos'), L = app.use('lenguajes'), bus = app.bus;
    /* ---------- Ventana «¿Qué vas a programar?» al tocar IDE (se puede desactivar con «No volver a preguntar» o en Ajustes) ---------- */
    const tr = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k);
    async function elegirLenguaje() {
      const a = app.has('archivos') ? app.use('archivos') : null, ultimo = (await datos.list()).sort((x, y) => y.ts - x.ts)[0], langs = L.lista().filter(l => l.id !== 'txt');
      const h = app.use('ui').hoja({ titulo: '¿Qué vas a programar?', html: `${ultimo ? `<button class="btn btn-primario" data-cont>${esc(tr('Continuar donde lo dejaste'))}: <b>${esc(ultimo.name)}</b></button>` : ''}<div class="leng-grid">${langs.map(l => `<button class="leng" data-l="${esc(l.id)}"><b>${esc(l.nombre)}</b><small>.${esc(l.ext[0])}</small></button>`).join('')}</div><label class="chk"><input type="checkbox" data-no> ${esc(tr('No volver a preguntar'))}</label>` });
      h.el.addEventListener('click', async e => {
        const b = e.target.closest('[data-l],[data-cont]'); if (!b) return; if (h.el.querySelector('[data-no]')?.checked) await datos.setSetting('preguntar_lenguaje', false); h.cerrar();
        if (b.dataset.cont) app.navigate('ide/' + ultimo.id); else { const f = await a?.nuevo({ nombre: L.base(b.dataset.l), texto: L.plantilla(b.dataset.l) }); app.navigate('ide/' + (f ? f.id : '')); }
      });
    }
    document.addEventListener('click', e => {
      const b = e.target.closest?.('[data-r=ide], a[href="#/ide"]'); if (!b || e.defaultPrevented || /^#\/ide/.test(location.hash) || datos.setting('preguntar_lenguaje') === false || !app.has('ui')) return;
      e.preventDefault(); e.stopPropagation(); elegirLenguaje();
    }, true);
    const t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ico = n => (app.has('ui') ? app.use('ui').ico(n) : n), ui = () => (app.has('ui') ? app.use('ui') : null);
    const arch = () => (app.has('archivos') ? app.use('archivos') : null), ej = () => (app.has('ejecutar') ? app.use('ejecutar') : null), mv = () => (app.has('movil') ? app.use('movil') : null);

    async function ide(el, ctx) {
      let activo = true, doc = null, lang = 'txt', abiertos = (datos.setting('ide_abiertos') || []).slice(), vivo = null, detach = null, rf, tpv, pendiente = false, mm = null;
      el.innerHTML = `<div class="ide"><div class="ide-bar"><div class="ide-tabs" role="tablist"></div><button class="ib" data-a="nuevo" aria-label="${esc(t('Nuevo archivo'))}">${ico('plus')}</button></div>
        <div class="ide-sub"><span class="ide-estado"></span><span class="grow"></span><button class="ib" data-a="insertar" aria-label="${esc(t('Insertar'))}">${ico('sym')}</button><button class="ib" data-a="buscar" aria-label="${esc(t('Buscar'))}">${ico('search')}</button><button class="ib" data-a="run" aria-label="${esc(t('Ejecutar'))}">${ico('play')}</button><button class="ib" data-a="mas" aria-label="${esc(t('Más'))}">${ico('dots')}</button></div>
        <div class="ide-find" hidden><input class="campo f-q" placeholder="${esc(t('Buscar'))}" aria-label="${esc(t('Buscar'))}"><input class="campo f-r" placeholder="${esc(t('Reemplazar por'))}" aria-label="${esc(t('Reemplazar por'))}">
          <label class="f-rx"><input type="checkbox" class="f-x"> ${esc(t('Expresión regular'))}</label><button class="btn" data-a="f-sig">${esc(t('Siguiente'))}</button><button class="btn" data-a="f-rep">${esc(t('Reemplazar'))}</button><button class="btn" data-a="f-todo">${esc(t('Todo'))}</button><button class="btn" data-a="f-todos">${esc(t('En todos los archivos'))}</button><button class="ib" data-a="f-x" aria-label="${esc(t('Cerrar'))}">${ico('x')}</button><span class="f-n"></span></div><div class="f-res" hidden></div>
        <div class="ide-main"><div class="ed"><pre class="gut" aria-hidden="true"></pre><div class="cw"><pre class="hl" aria-hidden="true"><code></code></pre><textarea class="ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Editor"></textarea></div></div><div class="pv" hidden></div></div></div>`;
      const $ = s => el.querySelector(s), root = $('.ide'), ta = $('.ta'), code = $('.hl code'), hl = $('.hl'), pv = $('.pv'), estado = $('.ide-estado'), gutEl = $('.gut');
      root.classList.toggle('nums', !!datos.setting('ide_nums'));
      const gut = () => { if (root.classList.contains('nums')) gutEl.textContent = Array.from({ length: ta.value.split('\n').length }, (_, i) => i + 1).join('\n'); };
      const pinta = () => { code.innerHTML = L.resaltar(ta.value, lang) + '\n'; gut(); mm?.actualizar(); };
      const mmQuiere = () => { const v = datos.setting('minimapa'); return v === undefined || v === null ? innerWidth >= 900 : !!v; };
      const aplicarMM = () => { if (mmQuiere() && !mm) { mm = crearMinimapa({ ta, ed: $('.ed'), texto: () => ta.value, tokens: () => L.tokens(ta.value, lang) }); mm.actualizar(); } else if (!mmQuiere() && mm) { mm.destruir(); mm = null; } };
      const sync = () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; gutEl.scrollTop = ta.scrollTop; };
      const ins = (txt, back = 0) => { ta.focus(); if (!document.execCommand('insertText', false, txt)) { ta.setRangeText(txt, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } if (back) ta.selectionStart = ta.selectionEnd = ta.selectionEnd - back; };

      const setText = v => { ta.focus(); ta.select(); if (!document.execCommand('insertText', false, v)) { ta.value = v; ta.dispatchEvent(new Event('input')); } };
      /* ---- Buscar y reemplazar ---- */
      const f = { res: $('.f-res'), bar: $('.ide-find'), q: $('.f-q'), r: $('.f-r'), x: $('.f-x'), n: $('.f-n') };
      const rx = () => { const q = f.q.value; if (!q) return null; try { return new RegExp(f.x.checked ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); } catch (e) { f.n.textContent = t('Expresión regular') + ' ✗'; return null; } };
      const ver = (a, b) => { ta.focus(); ta.setSelectionRange(a, b); ta.scrollTop = Math.max(0, ta.scrollHeight * a / Math.max(1, ta.value.length) - ta.clientHeight / 3); sync(); };
      const buscaSig = () => {
        const re = rx(); if (!re) return false; re.lastIndex = ta.selectionEnd; let m = re.exec(ta.value); if (!m) { re.lastIndex = 0; m = re.exec(ta.value); }
        if (!m || !m[0].length) { f.n.textContent = t('Sin resultados'); return false; } ver(m.index, m.index + m[0].length); f.n.textContent = ''; return true;
      };
      const reemplazar = () => { const re = rx(); if (!re) return; const s = ta.value.slice(ta.selectionStart, ta.selectionEnd); re.lastIndex = 0; const m = re.exec(s); if (s && m && m[0] === s) ins(f.x.checked ? s.replace(new RegExp(re.source, 'i'), f.r.value) : f.r.value); buscaSig(); };
      const todo = async () => { const re = rx(); if (!re) return; const n = (ta.value.match(re) || []).length; if (n) await snap('Antes de reemplazar'); if (n) setText(ta.value.replace(re, f.x.checked ? f.r.value : () => f.r.value)); f.n.textContent = n + ' ' + t('reemplazos'); };
      async function buscaTodos() {
        const re = rx(); if (!re) return; const docs = (await datos.list()).map(d => (doc && d.id === doc.id ? { ...d, text: doc.text } : d)), r = buscarEnTodos(docs, re);
        f.res.hidden = false; f.n.textContent = r.length ? `${r.length}${r.length >= 200 ? '+' : ''} ${t(r.length === 1 ? 'resultado' : 'resultados')}` : t('Sin resultados');
        f.res.innerHTML = r.map((x, i) => `<button class="f-it" data-i="${i}"><b>${esc(x.name)}</b><small>${x.linea + 1}</small><span>${esc(x.txt)}</span></button>`).join(''); f.res._r = r;
      }
      async function irA(x) { if (!doc || doc.id !== x.id) await abrir(x.id); const L = ta.value.split('\n'), a = L.slice(0, x.linea).reduce((s, l) => s + l.length + 1, 0); ver(a, a + (L[x.linea] || '').length); }
      const offIr = bus.on('ide:ir', async x => { const d = (await datos.list()).find(q => q.name === x.name && !q.deleted); if (d) irA({ id: d.id, linea: Math.max(0, x.linea - 1) }); });   // clic en «archivo:línea» de la consola
      const abrirInsertar = () => app.has('insertar') && app.use('insertar').abrir({ lang, seleccion: ta.value.slice(ta.selectionStart, ta.selectionEnd), ins }), abrirBuscar = () => { f.bar.hidden = false; const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); if (sel && !sel.includes('\n')) f.q.value = sel; f.q.focus(); f.q.select(); };
      f.bar.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); buscaSig(); } else if (e.key === 'Escape') { f.bar.hidden = true; f.res.hidden = true; ta.focus(); } });
      async function tabs() {
        const m = new Map((await datos.list()).map(d => [d.id, d.name])); if (!activo || !$('.ide-tabs')) return; abiertos = abiertos.filter(id => m.has(id));
        $('.ide-tabs').innerHTML = abiertos.map(id => `<div class="itab ${doc && id === doc.id ? 'on' : ''}" role="tab" data-id="${esc(id)}"><span>${esc(m.get(id))}</span><b data-x="${esc(id)}" aria-label="${esc(t('Cerrar'))}">×</b></div>`).join('');
      }
      async function abrir(id) {
        const d = await datos.get(id); if (!d || !activo) return false;
        if (doc && pendiente) await datos.save(doc);
        if (!activo) return false;
        doc = { ...d }; pendiente = false; lang = L.porNombre(doc.name); ta.value = doc.text || ''; ta.scrollTop = 0; pinta();
        if (!abiertos.includes(doc.id)) abiertos.push(doc.id);
        datos.setSetting('ide_abiertos', abiertos); datos.setSetting('ide_ultimo', doc.id); estado.textContent = doc.name;
        history.replaceState(null, '', '#/ide/' + doc.id); await tabs();
        detach?.(); detach = mv()?.attach(ta, { lenguaje: L.simbolos(lang) }) ?? null; if (!pv.hidden) ejecutar(); return true;
      }
      async function ejecutar() {
        if (!activo || !ej() || !doc) return; pv.hidden = false; root.classList.add('con-pv');
        if (!vivo) { vivo = ej().montar(pv, { fresco: async () => (doc ? [{ ...doc, text: ta.value }, await datos.list()] : null) }); pv.insertAdjacentHTML('afterbegin', `<button class="ib pv-x" data-a="cerrarpv" aria-label="${esc(t('Cerrar'))}">${ico('x')}</button>`); }
        const todos = await datos.list(); if (activo) vivo.run(doc, todos);
      }
      const snap = e => (doc && app.has('versiones') ? app.use('versiones').guardar(doc, { etiqueta: e }) : null);   // versión de seguridad
      const guardar = async () => { if (doc) { clearTimeout(tpv); await datos.save(doc); pendiente = false; await snap('Guardado manual'); estado.textContent = t('Guardado'); } };

      ta.addEventListener('input', () => {
        doc.text = ta.value; pendiente = true; estado.textContent = t('Guardando…'); datos.saveSoon(doc); cancelAnimationFrame(rf); rf = requestAnimationFrame(pinta);
        if (!pv.hidden) { clearTimeout(tpv); tpv = setTimeout(ejecutar, 500); }
      });
      aplicarMM();
      ta.addEventListener('scroll', sync);
      ta.addEventListener('dragover', e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
      ta.addEventListener('drop', async e => { if (!e.dataTransfer?.files?.length || !arch()) return; e.preventDefault(); const r = await arch().importar(e.dataTransfer.files); arch().informe(r); if (r.creados[0]) abrir(r.creados[0].id); });
      ta.addEventListener('keydown', e => {
        const m = e.ctrlKey || e.metaKey;
        if (m && e.key.toLowerCase() === 'f') { e.preventDefault(); abrirBuscar(); } else if (e.key === 'Tab') { e.preventDefault(); ins('    '); } else if (m && e.key === 'Enter') { e.preventDefault(); ejecutar(); } else if (m && e.key === 's') { e.preventDefault(); guardar(); }
      });
      ta.addEventListener('beforeinput', e => {
        const v = ta.value, s = ta.selectionStart, f = ta.selectionEnd, c = e.data, cod = lang !== 'txt' && lang !== 'md';
        if (e.inputType === 'insertLineBreak') {
          e.preventDefault(); const ls = v.lastIndexOf('\n', s - 1) + 1, ind = v.slice(ls, s).match(/^\s*/)[0], p = v[s - 1], n = v[s];
          if (cod && (p === '{' || p === '[') && (n === '}' || n === ']')) ins('\n' + ind + '    \n' + ind, ind.length + 1); else ins('\n' + ind + (cod && p && '{[('.includes(p) ? '    ' : '')); return;
        }
        if (e.inputType !== 'insertText' || !c || c.length !== 1 || !cod) return;
        if (s === f && v[s] === c && ')]}"\'`'.includes(c)) { e.preventDefault(); ta.selectionStart = ta.selectionEnd = s + 1; return; }
        if (PAR[c]) { if ('"\'`'.includes(c) && /\w/.test(v[s - 1] || '')) return; e.preventDefault(); const sel = v.slice(s, f); ins(c + sel + PAR[c], sel ? 0 : 1); }
      });
      const siguiente = async () => { if (!(await abrir(abiertos[0] ?? (await datos.list())[0]?.id))) app.navigate('proyectos'); };
      const click = async e => {
        const fi = e.target.closest('.f-it'); if (fi) { irA(f.res._r[+fi.dataset.i]); return; }
        const x = e.target.closest('[data-x]'), tb = e.target.closest('.itab'), a = e.target.closest('[data-a]')?.dataset.a;
        if (x) { e.stopPropagation(); const id = +x.dataset.x || x.dataset.x; abiertos = abiertos.filter(i => i !== id); datos.setSetting('ide_abiertos', abiertos); if (doc && id === doc.id) await siguiente(); else tabs(); }
        else if (tb) abrir(+tb.dataset.id || tb.dataset.id);
        else if (a === 'run') ejecutar();
        else if (a === 'insertar') abrirInsertar(); else if (a === 'buscar') abrirBuscar(); else if (a === 'f-sig') buscaSig(); else if (a === 'f-rep') reemplazar(); else if (a === 'f-todo') todo(); else if (a === 'f-todos') buscaTodos(); else if (a === 'f-x') { f.bar.hidden = true; f.res.hidden = true; ta.focus(); }
        else if (a === 'cerrarpv') { vivo?.stop(); pv.hidden = true; root.classList.remove('con-pv'); }
        else if (a === 'nuevo' && arch()) { const n = await arch().pedirNombre(); if (n) { const d = await arch().nuevo({ nombre: n }); if (d) abrir(d.id); } }
        else if (a === 'mas' && ui()) ui().menu({ titulo: doc?.name || 'Archivo', items: [
          { ico: 'sym', txt: 'Insertar', fn: abrirInsertar }, { ico: 'hist', txt: 'Historial de versiones', fn: async () => { await guardar(); app.navigate('versiones/' + doc.id); } }, { ico: 'search', txt: 'Buscar y reemplazar', fn: abrirBuscar }, { ico: 'wand', txt: 'Formatear', fn: async () => { await snap('Antes de formatear'); setText(L.formatear(ta.value, lang)); } }, { ico: 'broom', txt: 'Limpiar caracteres raros', fn: async () => { await snap('Antes de limpiar'); setText(L.limpiar(ta.value)); } },
          { ico: 'list', txt: 'Números de línea', fn: () => { const v = !root.classList.contains('nums'); root.classList.toggle('nums', v); datos.setSetting('ide_nums', v); gut(); sync(); } },
          { ico: 'map', txt: mm ? 'Ocultar minimapa' : 'Minimapa', fn: async () => { await datos.setSetting('minimapa', !mm); aplicarMM(); } },
          { ico: 'zen', txt: 'Modo Zen', fn: () => ui().modo('zen', true) },
          { ico: 'folder', txt: 'Importar archivos…', fn: async () => { const r = await arch()?.elegirYImportar(); if (r) { arch().informe(r); if (r.creados[0]) abrir(r.creados[0].id); } } },
          { ico: 'file', txt: 'Exportar este archivo', fn: () => arch()?.exportarArchivo(doc) },
          { ico: 'edit', txt: 'Renombrar', fn: async () => { const n = await arch()?.pedirNombre(doc.name, 'Renombrar'); if (n) { await guardar(); await arch().renombrar(doc.id, n); abrir(doc.id); } } },
          { ico: 'trash', txt: 'Eliminar', peligro: true, fn: async () => { if (await ui().confirmar('¿Eliminar este archivo?', 'Eliminar', true)) { await arch().borrar(doc.id); abiertos = abiertos.filter(i => i !== doc.id); doc = null; await siguiente(); } } },
          { ico: 'folder', txt: 'Mis proyectos', ruta: 'proyectos' }] });
      };
      el.addEventListener('click', click);
      const off = bus.on('datos:saved', ({ id }) => { if (doc && id === doc.id && !pendiente) estado.textContent = t('Guardado'); else if (doc && id === doc.id) { pendiente = false; estado.textContent = t('Guardado'); } });
      const off2 = bus.on('archivos:cambio', () => tabs());

      let id = +ctx.params[0] || ctx.params[0] || datos.setting('ide_ultimo');
      if (!id || !(await abrir(id))) {
        const primero = (await datos.list())[0]; if (primero) await abrir(primero.id); else { const d = await arch()?.nuevo({ nombre: 'index.html' }); if (d) await abrir(d.id); }
      }
      return () => { activo = false; el.removeEventListener('click', click); off(); off2(); offIr(); detach?.(); vivo?.destroy(); mm?.destruir(); clearTimeout(tpv); if (doc && pendiente) datos.save(doc); };
    }
    return { _ide: ide };
  },
  routes: { ide: (el, ctx, app) => app.use('ide')._ide(el, ctx) }
};
