/**
 * editor/insertar.js — INSERTAR EN EL CÓDIGO
 * Absorbe (esta fase): Snippets.js, Plantillas.js, Emojis.js (símbolos), Colorcodigo.js.
 * Pendiente (fase 2): Images.js, GIFs.js, Videos.js, Reproductor.js, Scripts.js, Etiquetas.js.
 * Qué hace: una hoja "Insertar" con cuatro pestañas — Fragmentos (propios y de ejemplo, filtrados por el lenguaje del archivo),
 *   Símbolos, Colores (hex) y Plantilla del lenguaje. Lo elegido se escribe en el cursor del editor.
 * Datos: los fragmentos propios se guardan en los ajustes del dispositivo (datos.setSetting('fragmentos')). No se sincronizan con la nube todavía.
 * Pantalla #/guardados ("Mis fragmentos"): lista tus fragmentos propios para copiarlos o borrarlos.
 * API (app.use('insertar')): abrir({ lang, seleccion, ins })   donde ins(texto) escribe en el editor.
 */
import { esc } from '../main.js';
export const FRAGMENTOS = [
  { id: 'd1', n: 'console.log', l: 'js', t: "console.log('Depurando…');\n" },
  { id: 'd2', n: 'Función flecha', l: 'js', t: 'const nombre = (a, b) => {\n    return a + b;\n};\n' },
  { id: 'd3', n: 'fetch JSON', l: 'js', t: "fetch('https://ejemplo.com/api')\n    .then(r => r.json())\n    .then(d => console.log(d))\n    .catch(e => console.error(e));\n" },
  { id: 'd4', n: 'Bucle for', l: 'js', t: 'for (let i = 0; i < 10; i++) {\n    \n}\n' },
  { id: 'd5', n: 'Div con clase', l: 'html', t: '<div class="contenedor">\n    \n</div>\n' },
  { id: 'd6', n: 'Enlazar CSS y JS', l: 'html', t: '<link rel="stylesheet" href="estilos.css">\n<script src="app.js"></script>\n' },
  { id: 'd7', n: 'Flexbox centrado', l: 'css', t: 'display: flex;\njustify-content: center;\nalign-items: center;\n' },
  { id: 'd8', n: 'Media query móvil', l: 'css', t: '@media (max-width: 600px) {\n    \n}\n' },
  { id: 'd9', n: 'Variables CSS', l: 'css', t: ':root {\n    --color: #6c8cff;\n    --radio: 12px;\n}\n' },
  { id: 'd10', n: 'SELECT básico', l: 'sql', t: 'SELECT *\nFROM tabla\nWHERE condicion;\n' },
  { id: 'd11', n: 'Función Python', l: 'py', t: 'def nombre(a, b):\n    return a + b\n' }
];
export const CATEGORIAS = {
  Flechas: ['←', '→', '↑', '↓', '↔', '↕', '⇐', '⇒', '⇑', '⇓', '↩', '↪'], Matemáticas: ['±', '×', '÷', '≠', '≈', '≤', '≥', '∞', '√', '∑', '∫', '°', '%', '‰'],
  Monedas: ['$', '€', '£', '¥', '¢', '₹', '₽', '₿', '₩', '₺'], Griego: ['α', 'β', 'γ', 'δ', 'ε', 'λ', 'μ', 'π', 'σ', 'φ', 'ω', 'Δ', 'Σ', 'Ω'],
  Emojis: ['😀', '😂', '😍', '🤔', '😎', '👍', '👏', '🔥', '❤️', '⭐', '🚀', '💡', '📌', '📁', '💻', '⚡', '✅', '❌', '⚠️', '🎉']
};
export const PALETA = ['#000000', '#ffffff', '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#64748b', '#1e293b', '#0f172a', '#fef3c7', '#dbeafe'];
/** '#FFF' -> '#ffffff'; devuelve null si no es un color hexadecimal válido */
export const normalizarHex = h => { h = String(h || '').trim().toLowerCase().replace(/^#?/, '#'); if (/^#[0-9a-f]{3}$/.test(h)) h = '#' + [...h.slice(1)].map(c => c + c).join(''); return /^#[0-9a-f]{6}$/.test(h) ? h : null; };
export const fragmentosPara = (lista, lang) => lista.filter(s => s.l === '*' || s.l === lang);

export default {
  name: 'insertar', deps: ['datos', 'lenguajes'],
  init(app) {
    const datos = app.use('datos'), L = app.use('lenguajes'), t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ui = () => (app.has('ui') ? app.use('ui') : null);
    const propios = () => datos.setting('fragmentos', []);
    const todos = () => [...FRAGMENTOS, ...propios()];
    function abrir({ lang = 'txt', seleccion = '', ins }) {
      if (!ui()) return null; let pestana = 'f', cat = 'Flechas';
      const h = ui().hoja({ titulo: 'Insertar', html: '<div class="ins"></div>' }), box = h.el.querySelector('.ins');
      const pinta = () => {
        const pes = [['f', 'Fragmentos'], ['s', 'Símbolos'], ['c', 'Colores'], ['p', 'Plantilla']];
        let c = '';
        if (pestana === 'f') {
          const l = fragmentosPara(todos(), lang);
          c = `<div class="lista">${l.map(s => `<div class="frag"><button class="item" data-f="${esc(s.id)}"><span>${esc(s.n)}</span><small>${esc(s.l)}</small></button>${s.p ? `<button class="ib" data-df="${esc(s.id)}" aria-label="${esc(t('Eliminar'))}">×</button>` : ''}</div>`).join('') || `<p class="vacio">${esc(t('Sin fragmentos para este lenguaje'))}</p>`}</div>
            <button class="btn" data-a="guardar" ${seleccion ? '' : 'disabled'}>${esc(t('Guardar selección como fragmento'))}</button>${seleccion ? '' : `<p class="mini">${esc(t('Selecciona texto en el editor para guardarlo'))}</p>`}`;
        } else if (pestana === 's') {
          c = `<div class="ins-tabs">${Object.keys(CATEGORIAS).map(k => `<button class="chip ${k === cat ? 'on' : ''}" data-cat="${k}">${esc(t(k))}</button>`).join('')}</div><div class="sym-grid">${CATEGORIAS[cat].map(s => `<button data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
        } else if (pestana === 'c') {
          c = `<div class="sw-grid">${PALETA.map(x => `<button class="sw" data-hex="${x}" style="background:${x}" aria-label="${x}"></button>`).join('')}</div>
            <div class="ins-col"><input type="color" class="ins-c" value="#6c8cff" aria-label="${esc(t('Colores'))}"><input class="campo ins-h" value="#6c8cff" maxlength="7" aria-label="hex"><button class="btn btn-primario" data-a="color">${esc(t('Insertar color'))}</button></div>`;
        } else c = `<button class="btn btn-primario" data-a="plantilla" ${L.plantilla(lang) ? '' : 'disabled'}>${esc(t('Insertar plantilla'))} · ${esc(L.nombre(lang))}</button><pre class="ins-pre">${esc(L.plantilla(lang))}</pre>`;
        box.innerHTML = `<div class="ins-tabs">${pes.map(([k, n]) => `<button class="chip ${k === pestana ? 'on' : ''}" data-tab="${k}">${esc(t(n))}</button>`).join('')}</div>${c}`;
      };
      h.el.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if (d.tab) { pestana = d.tab; pinta(); } else if (d.cat) { cat = d.cat; pinta(); }
        else if (d.f) { ins(todos().find(s => s.id === d.f).t); h.cerrar(); } else if (d.s) ins(d.s); else if (d.hex) { ins(d.hex); h.cerrar(); }
        else if (d.df) { await datos.setSetting('fragmentos', propios().filter(s => s.id !== d.df)); pinta(); }
        else if (d.a === 'plantilla') { ins(L.plantilla(lang)); h.cerrar(); }
        else if (d.a === 'color') { const x = normalizarHex(box.querySelector('.ins-h').value); if (x) { ins(x); h.cerrar(); } else box.querySelector('.ins-h').focus(); }
        else if (d.a === 'guardar') { const r = await ui().dialogo({ titulo: 'Guardar selección como fragmento', campos: [{ id: 'n', label: 'Nombre del fragmento' }], ok: 'Guardar' }); if (r?.n.trim()) { await datos.setSetting('fragmentos', [...propios(), { id: 'u' + Date.now(), n: r.n.trim().slice(0, 40), l: lang, t: seleccion, p: 1 }]); pinta(); } }
      });
      h.el.addEventListener('input', e => { if (e.target.matches('.ins-c')) box.querySelector('.ins-h').value = e.target.value; });
      pinta(); return h;
    }
    function pantalla(el) {
      const pinta = () => {
        const l = propios(); el.innerHTML = `<section class="home"><header><h1>${esc(t('Mis fragmentos'))}</h1></header>${l.length ? `<div class="lista-arch">${l.map(s => `<div class="arch"><div class="arch-i"><b>${esc(s.n)}</b><small>${esc(L.nombre(s.l))}</small><pre class="codigo">${esc(s.t.slice(0, 160))}</pre></div><button class="btn" data-a="cp" data-id="${esc(s.id)}">${esc(t('Copiar'))}</button><button class="btn btn-peligro" data-a="rm" data-id="${esc(s.id)}">${esc(t('Eliminar'))}</button></div>`).join('')}</div>` : `<p class="vacio">${esc(t('Aún no tienes fragmentos guardados. Guárdalos desde la Biblioteca o desde el editor.'))}</p>`}</section>`;
      };
      const click = async e => {
        const b = e.target.closest('[data-a]'); if (!b) return; const s = propios().find(x => x.id === b.dataset.id);
        if (b.dataset.a === 'cp' && s) { try { await navigator.clipboard.writeText(s.t); app.toast(t('Código copiado')); } catch (x) { app.toast(t('Sin permiso')); } }
        else if (b.dataset.a === 'rm' && s) { await datos.setSetting('fragmentos', propios().filter(x => x.id !== s.id)); pinta(); }
      };
      pinta(); el.addEventListener('click', click); return () => el.removeEventListener('click', click);
    }
    return { abrir, fragmentos: () => todos(), _guardados: pantalla };
  },
  routes: { guardados: (el, ctx, app) => app.use('insertar')._guardados(el) }
};
