/**
 * interfaz/temas.js — TEMAS Y AJUSTES DE APARIENCIA
 * Modos: automático (sigue al sistema) · oscuro · claro · consola (negro y verde) · lectura (cálido)
 *        daltonismo (2 variantes) · alto contraste (AAA) · personalizado (3 colores)
 * Temas de serie: automático, oscuro, claro, consola (letra de terminal), Dracula, lectura, 2 de daltonismo, alto contraste y personalizado.
 *   Personalización (sobre cualquier tema): fuente del código y de la interfaz (solo del sistema), tamaño del texto del código (para todos), imagen de fondo
 *   (se guarda reducida en este dispositivo; con velo y editor translúcido para que se lea) y colores del resaltado. Las fuentes, la imagen y los colores pasarán a premium.
 * Pantalla: #/ajustes  (apariencia, editor [minimapa y colores propios del código], idioma, reducir animaciones)
 *   Colores del código: 5 colores (palabras clave, textos, números, comentarios, signos) que se aplican por encima del tema (--c0..--c4); avisa si tienen poco contraste.
 * Cómo: pone data-tema en <html>; los colores de cada tema están en styles.css (variables).
 *       El tema se copia en localStorage para que index.html lo aplique antes de pintar (sin destello).
 * API (app.use('temas')): lista() actual() aplicar(id) personalizar({bg,texto,acento}) reducirMovimiento(bool)
 * Premium: 'personalizado' pide app.use('planes').tiene('personalizar') si existe el módulo de planes; la comprobación real va en el servidor.
 * Pendiente: colores del resaltado del editor (Colorestexto) -> llegará con editor/ide.js.
 */
import { esc } from '../main.js';
export const TEMAS = [['auto', 'Automático (sistema)', '#6c8cff'], ['oscuro', 'Oscuro', '#0b0d12'], ['claro', 'Claro', '#f4f6fb'], ['consola', 'Consola', '#39ff7a'], ['dracula', 'Dracula', '#bd93f9'], ['monokai', 'Monokai', '#a6e22e'], ['nord', 'Nord', '#88c0d0'], ['solarizado', 'Solarized oscuro', '#268bd2'], ['solarizadoc', 'Solarized claro', '#fdf6e3'], ['gruvbox', 'Gruvbox', '#fabd2f'], ['tokyo', 'Tokyo Night', '#7aa2f7'], ['ambar', 'Ámbar', '#ffb000'], ['lectura', 'Lectura', '#f6ecd0'],
  ['dalt1', 'Daltonismo: sin rojo ni verde', '#56b4e9'], ['dalt2', 'Daltonismo: sin azul ni amarillo', '#cc79a7'], ['aaa', 'Alto contraste', '#ffe600'], ['personalizado', 'Personalizado', '#b36cff']];
/** Variables de CSS que genera el tema personalizado a partir de 3 colores */
export function varsPersonalizado({ bg = '#0b0d12', texto = '#e8ecf4', acento = '#6c8cff' } = {}) {
  const mix = (a, b, p) => `color-mix(in srgb,${a} ${p}%,${b})`;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(acento.slice(i, i + 2), 16) || 0), claro = (r * 299 + g * 587 + b * 114) / 1000 > 150;   // texto negro o blanco según el acento
  return { '--sobre-acento': claro ? '#000' : '#fff', '--bg': bg, '--texto': texto, '--acento': acento, '--panel': mix(bg, texto, 90), '--panel-2': mix(bg, texto, 82), '--vidrio': mix(bg, texto, 90), '--borde': mix(bg, texto, 75), '--suave': mix(texto, bg, 62) };
}
/** Lee '#rgb', '#rrggbb', 'rgb()' o 'color(srgb r g b)' y devuelve [r,g,b] (0-255), o null. */
export function aRgb(c) {
  const s = String(c || '').trim().toLowerCase(); let m;
  if ((m = s.match(/^#([0-9a-f]{3})$/))) return [...m[1]].map(x => parseInt(x + x, 16));
  if ((m = s.match(/^#([0-9a-f]{6})$/))) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
  if ((m = s.match(/^rgba?\(\s*(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/))) return [+m[1], +m[2], +m[3]];
  if ((m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/))) return [+m[1] * 255, +m[2] * 255, +m[3] * 255];
  return null;
}
export const aHex = c => { const r = aRgb(c); return r ? '#' + r.map(x => Math.round(x).toString(16).padStart(2, '0')).join('') : null; };
/** Contraste entre dos colores (1 a 21, como en las pautas WCAG); null si no se entiende alguno. */
export function contraste(a, b) {
  const A = aRgb(a), B = aRgb(b); if (!A || !B) return null;
  const lum = ([r, g, bl]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl); };
  const x = lum(A), y = lum(B); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Fuentes de serie (solo del sistema: funcionan sin conexión y no se descargan). id -> [nombre, pila CSS] */
export const FUENTES = { sistema: ['Del sistema (monoespaciada)', 'ui-monospace, Menlo, Consolas, "Liberation Mono", monospace'], courier: ['Courier (máquina de escribir)', '"Courier New", Courier, monospace'], consolas: ['Consolas / Lucida Console', 'Consolas, "Lucida Console", "Liberation Mono", monospace'], sans: ['Sans-serif (proporcional)', 'system-ui, -apple-system, "Segoe UI", sans-serif'], serif: ['Serif (proporcional)', 'Georgia, "Times New Roman", serif'] };
export const FUENTES_UI = { sistema: ['Del sistema', 'system-ui, -apple-system, "Segoe UI", sans-serif'], serif: ['Serif', 'Georgia, "Times New Roman", serif'], mono: ['Monoespaciada', 'ui-monospace, Menlo, Consolas, "Courier New", monospace'] };
export const TAM_MIN = 12, TAM_MAX = 24, limitaTam = n => Math.min(TAM_MAX, Math.max(TAM_MIN, Math.round(Number(n)) || 14));
/** Variables de CSS de la personalización. El tamaño del texto del código es para todos (accesibilidad); las fuentes solo si premium. */
export function varsExtra(x = {}, premium = true) {
  const v = {}; if (x.tamanoCodigo != null) v['--tam-codigo'] = limitaTam(x.tamanoCodigo) + 'px';
  if (premium && FUENTES[x.fuenteCodigo] && x.fuenteCodigo !== 'sistema') v['--fuente-codigo'] = FUENTES[x.fuenteCodigo][1];
  if (premium && FUENTES_UI[x.fuenteUI] && x.fuenteUI !== 'sistema') v['--fuente-ui'] = FUENTES_UI[x.fuenteUI][1]; return v;
}
/** Valida la imagen de fondo elegida: devuelve null si vale o el motivo ('imagen-invalida' | 'imagen-grande'). */
export const validarImagen = f => (!f || !/^image\/(png|jpe?g|webp|gif)$/.test(f.type || '') ? 'imagen-invalida' : f.size > 12e6 ? 'imagen-grande' : null);
/** La reduce a 1600 px y la pasa a JPEG (≤ ~700 KB) para guardarla en el dispositivo. Solo navegador. */
export async function escalarImagen(f, max = 1600) {
  const bm = await createImageBitmap(f), k = Math.min(1, max / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height); bm.close?.();
  let q = 0.85, u = c.toDataURL('image/jpeg', q); while (u.length > 900000 && q > 0.4) { q -= 0.1; u = c.toDataURL('image/jpeg', q); } if (u.length > 900000) throw new Error('imagen-grande'); return u;
}
export const CODIGO = [['c3', 'Palabras clave'], ['c1', 'Textos'], ['c2', 'Números'], ['c0', 'Comentarios'], ['c4', 'Signos']];
export const resolver = (id, claro) => (id === 'auto' ? (claro ? 'claro' : 'oscuro') : id);

export default {
  name: 'temas', deps: ['datos'],
  async init(app) {
    const datos = app.use('datos'), t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), root = document.documentElement; await datos.localOnly();
    const claro = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: light)').matches;
    let pref = datos.setting('tema') || 'auto', pers = datos.setting('tema_pers') || {};
    const puedePers = () => (app.has('planes') ? !!app.use('planes').tiene?.('personalizar') : true);
    const guardaLocal = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: no pasa nada */ } };
    let cod = datos.setting('resaltado') || {};
    const aplicaCodigo = () => { for (const [k] of CODIGO) { const v = cod[k]; v && puedePers() && /^#[0-9a-f]{6}$/i.test(v) ? root.style.setProperty('--' + k, v) : root.style.removeProperty('--' + k); } };
    const ponerResaltado = async c => { for (const [k, v] of Object.entries(c)) if (CODIGO.some(x => x[0] === k) && /^#[0-9a-f]{6}$/i.test(v)) cod = { ...cod, [k]: v.toLowerCase() }; await datos.setSetting('resaltado', cod); aplicaCodigo(); };
    const reiniciarResaltado = async () => { cod = {}; await datos.setSetting('resaltado', {}); aplicaCodigo(); };
    let ex = datos.setting('pers_extra') || {}, fondo = await datos.kvGet('fondo_img', null);
    const EXTRA = ['--fuente-codigo', '--fuente-ui', '--tam-codigo'], FONDO = ['--fondo-img', '--velo', '--ed-op'];
    const aplicaExtra = () => {
      const v = varsExtra(ex, puedePers()); for (const k of EXTRA) v[k] ? root.style.setProperty(k, v[k]) : root.style.removeProperty(k); guardaLocal('gms_pers2', Object.keys(v).length ? JSON.stringify(v) : null);
      const on = !!(fondo && puedePers()); document.body.classList.toggle('con-fondo', on);
      if (on) { root.style.setProperty('--fondo-img', `url("${fondo}")`); root.style.setProperty('--velo', String((ex.velo ?? 55) / 100)); root.style.setProperty('--ed-op', String((ex.editor ?? 88) / 100)); } else for (const k of FONDO) root.style.removeProperty(k);
    };
    const ponerExtra = async c => {
      const n = {}; if (FUENTES[c.fuenteCodigo]) n.fuenteCodigo = c.fuenteCodigo; if (FUENTES_UI[c.fuenteUI]) n.fuenteUI = c.fuenteUI; if (c.tamanoCodigo != null) n.tamanoCodigo = limitaTam(c.tamanoCodigo);
      if (c.velo != null) n.velo = Math.min(90, Math.max(0, Math.round(+c.velo) || 0)); if (c.editor != null) n.editor = Math.min(100, Math.max(50, Math.round(+c.editor) || 88));
      ex = { ...ex, ...n }; await datos.setSetting('pers_extra', ex); aplicaExtra();
    };
    const ponerFondo = async url => { fondo = url || null; if (url) await datos.kvSet('fondo_img', url); else await datos.kvDel('fondo_img'); aplicaExtra(); };
    const reiniciarExtra = async () => { ex = {}; await datos.setSetting('pers_extra', {}); await ponerFondo(null); };
    function pinta() {
      const real = resolver(pref === 'personalizado' && !puedePers() ? 'auto' : pref, claro()), vars = real === 'personalizado' ? varsPersonalizado(pers) : null;
      root.dataset.tema = real; root.dataset.pref = pref;
      for (const k of Object.keys(varsPersonalizado())) vars ? root.style.setProperty(k, vars[k]) : root.style.removeProperty(k);
      guardaLocal('gms_tema', real); guardaLocal('gms_pers', vars ? JSON.stringify(vars) : null);
      const m = document.querySelector('meta[name=theme-color]'); if (m && typeof getComputedStyle !== 'undefined') m.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#0b0d12';
      aplicaCodigo(); aplicaExtra(); app.bus.emit('tema:cambio', { pref, real });
    }
    const aplicar = async id => { if (!TEMAS.some(x => x[0] === id)) return; pref = id; await datos.setSetting('tema', id); pinta(); };
    const personalizar = async c => { pers = { ...pers, ...c }; await datos.setSetting('tema_pers', pers); if (pref === 'personalizado') pinta(); };
    const reducirMovimiento = async v => { document.body.classList.toggle('sin-mov', !!v); await datos.setSetting('sin_mov', !!v); };
    if (typeof matchMedia !== 'undefined') matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => pref === 'auto' && pinta());
    pinta(); if (datos.setting('sin_mov')) document.body.classList.add('sin-mov');

    function ajustes(el) {
      const idi = app.has('idiomas') ? app.use('idiomas') : null, p = { bg: '#0b0d12', texto: '#e8ecf4', acento: '#6c8cff', ...pers };
      el.innerHTML = `<div class="aj"><h1>${esc(t('Ajustes'))}</h1>
        <section><h2>${esc(t('Apariencia'))}</h2><div class="temas">${TEMAS.map(([id, n, c]) => `<label class="tema"><input type="radio" name="tema" value="${id}" ${id === pref ? 'checked' : ''} ${id === 'personalizado' && !puedePers() ? 'disabled' : ''}><span class="mu" style="background:${c}"></span>${esc(t(n))}</label>`).join('')}</div>
          <div class="pers" ${pref === 'personalizado' ? '' : 'hidden'}>${[['bg', 'Fondo'], ['texto', 'Texto'], ['acento', 'Acento']].map(([k, n]) => `<label>${esc(t(n))}<input type="color" data-c="${k}" value="${esc(p[k])}"></label>`).join('')}</div></section>
        ${idi ? `<section><h2>${esc(t('Idioma'))}</h2><select id="idioma" aria-label="${esc(t('Idioma'))}">${idi.lista().map(([c, n]) => `<option value="${c}" ${c === idi.idioma() ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></section>` : ''}
        ${app.has('movil') && app.use('movil').instalable() ? `<section><button class="btn btn-primario" data-inst>${esc(t('Instalar la app'))}</button></section>` : ''}
        <section><h2>${esc(t('Editor'))}</h2><div class="fila-aj"><span>${esc(t('Minimapa'))}</span><input type="checkbox" id="mm" ${(datos.setting('minimapa') ?? (typeof innerWidth !== 'undefined' && innerWidth >= 900)) ? 'checked' : ''} style="width:22px;height:22px"></div>
          <div class="fila-aj"><span>${esc(t('Preguntar el lenguaje al abrir el IDE'))}</span><input type="checkbox" id="ask" ${datos.setting('preguntar_lenguaje') === false ? '' : 'checked'} style="width:22px;height:22px"></div>
          <label class="l">${esc(t('Internet en la vista previa'))}<select class="campo" id="red"><option value="seguro" ${datos.setting('preview_red') === 'abierto' ? '' : 'selected'}>${esc(t('Segura (sin conexiones a internet)'))}</option><option value="abierto" ${datos.setting('preview_red') === 'abierto' ? 'selected' : ''}>${esc(t('Abierta (permite conexiones https)'))}</option></select></label>
          <p class="mini">${esc(t('En modo seguro el proyecto no puede hacer peticiones, enviar formularios ni abrir ventanas; sí carga imágenes, estilos y librerías de CDN conocidas (cdnjs, jsDelivr, unpkg, jQuery, Google Fonts).'))}</p>
          <h3>${esc(t('Colores del código'))}</h3><div class="pers cod">${CODIGO.map(([k, n]) => `<label>${esc(t(n))}<input type="color" data-k="${k}" value="${esc(cod[k] || aHex(getComputedStyle(root).getPropertyValue('--' + k)) || '#888888')}"></label>`).join('')}</div>
          <pre class="codigo muestra"><code><span class="k0">// ${esc(t('Comentarios'))}</span>\n<span class="k3">function</span> saludar(nombre) {\n  <span class="k3">return</span> <span class="k1">"Hola, "</span> + nombre + <span class="k2">42</span><span class="k4">;</span>\n}</code></pre>
          <p class="aviso-dev" id="aviso-cont" hidden>${esc(t('Algún color tiene poco contraste con el fondo y puede costar leerlo'))}</p><p class="mini" ${['dalt1', 'dalt2', 'aaa'].includes(pref) ? '' : 'hidden'}>${esc(t('Los temas de daltonismo y alto contraste usan colores pensados para verse bien; si los cambias, pierdes esa ayuda'))}</p>
          <button class="btn" data-a="reset-cod">${esc(t('Restablecer colores'))}</button></section>
        <section><h2>${esc(t('Personalización'))}</h2>
          <label class="l">${esc(t('Fuente del código'))}<select class="campo" id="f-cod">${Object.entries(FUENTES).map(([k, [n]]) => `<option value="${k}" ${(ex.fuenteCodigo || 'sistema') === k ? 'selected' : ''}>${esc(t(n))}</option>`).join('')}</select></label>
          <label class="l">${esc(t('Fuente de la interfaz'))}<select class="campo" id="f-ui">${Object.entries(FUENTES_UI).map(([k, [n]]) => `<option value="${k}" ${(ex.fuenteUI || 'sistema') === k ? 'selected' : ''}>${esc(t(n))}</option>`).join('')}</select></label>
          <label class="l">${esc(t('Tamaño del texto del código'))}: <b id="tam-v">${limitaTam(ex.tamanoCodigo ?? 14)}</b> px<input type="range" id="tam" min="${TAM_MIN}" max="${TAM_MAX}" value="${limitaTam(ex.tamanoCodigo ?? 14)}"></label>
          <h3>${esc(t('Imagen de fondo'))}</h3><p class="mini" id="fondo-est">${esc(t(fondo ? 'Imagen activa' : 'Sin imagen'))}</p>
          <div class="acc-fila"><button class="btn" data-a="img">${esc(t('Elegir imagen'))}</button><button class="btn" data-a="img-x">${esc(t('Quitar imagen'))}</button></div>
          <label class="l">${esc(t('Oscurecer el fondo'))}<input type="range" id="velo" min="0" max="90" value="${ex.velo ?? 55}"></label>
          <label class="l">${esc(t('Opacidad del editor'))}<input type="range" id="edop" min="50" max="100" value="${ex.editor ?? 88}"></label>
          <p class="mini">${esc(t('La imagen se guarda solo en este dispositivo y no se sube a ningún sitio'))}</p><button class="btn" data-a="reset-pers">${esc(t('Restablecer fuentes y fondo'))}</button></section>
        <section><div class="fila-aj"><span>${esc(t('Reducir animaciones'))}</span><input type="checkbox" id="mov" ${datos.setting('sin_mov') ? 'checked' : ''} style="width:22px;height:22px"></div></section></div>`;
      const avisoContraste = () => { const f = getComputedStyle(root).getPropertyValue('--panel'), pr = document.createElement('i'); pr.style.background = f; el.append(pr); const fondo = getComputedStyle(pr).backgroundColor; pr.remove(); el.querySelector('#aviso-cont').hidden = !CODIGO.some(([k]) => { const c = contraste(getComputedStyle(root).getPropertyValue('--' + k), fondo); return c !== null && c < 3; }); };
      const elegirImagen = () => {
        const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png,image/jpeg,image/webp,image/gif'; i.style.display = 'none'; document.body.appendChild(i);
        i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; const err = validarImagen(f); if (err) { app.toast(t(err === 'imagen-grande' ? 'La imagen es demasiado grande' : 'Imagen no válida')); return; }
          try { await ponerFondo(await escalarImagen(f)); el.querySelector('#fondo-est').textContent = t('Imagen activa'); app.toast(t('Imagen de fondo aplicada')); } catch (e) { app.toast(t(e.message === 'imagen-grande' ? 'La imagen es demasiado grande' : 'Imagen no válida')); } };
        i.addEventListener('cancel', () => i.remove()); i.click();
      };
      let tg; const guardaCodigo = k => { ponerResaltado({ [k.dataset.k]: k.value }); clearTimeout(tg); tg = setTimeout(avisoContraste, 50); };
      const cambia = async e => {
        const x = e.target; if (x.closest?.('[data-inst]')) return app.use('movil').instalar();
        if (x.name === 'tema') { await aplicar(x.value); el.querySelector('.pers').hidden = x.value !== 'personalizado'; }
        else if (x.id === 'idioma') idi.cambiar(x.value); else if (x.id === 'mov') reducirMovimiento(x.checked); else if (x.id === 'mm') datos.setSetting('minimapa', x.checked); else if (x.id === 'ask') datos.setSetting('preguntar_lenguaje', x.checked); else if (x.id === 'red') datos.setSetting('preview_red', x.value); else if (x.dataset.k) guardaCodigo(x); else if (x.id === 'f-cod') ponerExtra({ fuenteCodigo: x.value }); else if (x.id === 'f-ui') ponerExtra({ fuenteUI: x.value }); else if (x.id === 'tam') { el.querySelector('#tam-v').textContent = limitaTam(x.value); ponerExtra({ tamanoCodigo: x.value }); } else if (x.id === 'velo') ponerExtra({ velo: x.value }); else if (x.id === 'edop') ponerExtra({ editor: x.value }); else if (x.dataset.c) personalizar({ [x.dataset.c]: x.value });
      };
      el.addEventListener('change', cambia); el.addEventListener('click', async e => { if (e.target.closest('[data-inst]')) app.use('movil').instalar(); else if (e.target.closest('[data-a=img]')) elegirImagen(); else if (e.target.closest('[data-a=img-x]')) { await ponerFondo(null); el.querySelector('#fondo-est').textContent = t('Sin imagen'); }
        else if (e.target.closest('[data-a=reset-pers]')) { await reiniciarExtra(); ajustes(el); }
        else if (e.target.closest('[data-a=reset-cod]')) { await reiniciarResaltado(); el.querySelectorAll('[data-k]').forEach(i => (i.value = aHex(getComputedStyle(root).getPropertyValue('--' + i.dataset.k)) || '#888888')); avisoContraste(); } }); el.addEventListener('input', e => (e.target.dataset?.c || e.target.dataset?.k || ['tam', 'velo', 'edop'].includes(e.target.id)) && cambia(e)); avisoContraste();
      return () => el.removeEventListener('change', cambia);
    }
    return { lista: () => TEMAS, actual: () => ({ pref, real: root.dataset.tema }), aplicar, personalizar, reducirMovimiento, ponerResaltado, reiniciarResaltado, ponerExtra, ponerFondo, reiniciarExtra, extra: () => ({ ...ex }), resaltado: () => ({ ...cod }), _ajustes: ajustes };
  },
  routes: { ajustes: (el, ctx, app) => app.use('temas')._ajustes(el) }
};
