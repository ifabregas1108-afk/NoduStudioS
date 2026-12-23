/**
 * interfaz/ui.js — CAPA DE INTERFAZ: estructura de la app
 * Absorbe: Menús.js, Ux.js, Zen.js, Simple.js
 *
 * Qué hace:
 *   - Navegación fija: barra inferior en móvil, barra lateral en tablet/PC. El perfil va abajo a la izquierda.
 *   - Campanita de notificaciones (arriba a la derecha).
 *   - Pantalla de inicio (#/inicio): landing de producto, IDE · Social · Biblioteca, proyecto reciente, estado y novedades.
 *   - Motor de menús y hojas (menu, hoja), diálogos (dialogo, confirmar), modos Zen y Simple.
 *   - Pantallas provisionales para las secciones cuyo módulo aún no existe (PENDIENTES).
 * API (app.use('ui')): dialogo(o) confirmar(txt) menu({titulo,items}) hoja({titulo,html}) modo(nombre,bool) badge(n) ico(nombre)
 * Escucha: route · auth:modo · auth:user · notif:count     Opcionales: cuenta, notificaciones, idiomas
 * Seguridad: todo texto dinámico se escapa con esc().
 */
import { esc, $, VERSION } from '../main.js';

const P = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10', code: 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14', chat: 'M4 5h16v11H9l-5 4z', book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0', folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5', mark: 'M6 3h12v18l-6-4-6 4z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', out: 'M9 4H5v16h4M16 8l4 4-4 4M20 12H9', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', cal: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', zen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', map: 'M9 4 4 6v14l5-2 6 2 5-2V4l-5 2-6-2zM9 4v14M15 6v14', heart: 'M12 21s-7-4.6-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.4-9 9-9 9z', flag: 'M5 21V4h11l-1.5 4L16 12H5', copy: 'M9 9h11v11H9zM5 15V4h11', back: 'M15 6l-6 6 6 6', hist: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 8v4l3 2', sym: 'M5 19h4v-2a7 7 0 1 1 6 0v2h4', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4', wand: 'M4 20L15 9M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z', broom: 'M14 4l6 6M4 20l7-7M9 9l6 6-4 5H4v-4z', list: 'M4 6h16M4 12h16M4 18h10', play: 'M7 4l13 8-13 8z', stop: 'M6 6h12v12H6z', dots: 'M5 12h.01M12 12h.01M19 12h.01', edit: 'M4 20h4L19 9l-4-4L4 16z', sync: 'M4 4v6h6M20 20v-6h-6M20 10a8 8 0 0 0-14-3M4 14a8 8 0 0 0 14 3'
};
export const ico = (k, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k] || ''}"/></svg>`;
export const SECCIONES = [['inicio', 'home', 'Inicio'], ['ide', 'code', 'IDE'], ['social', 'chat', 'Social'], ['biblioteca', 'book', 'Biblioteca']];
/** Registro visible en Inicio. Al publicar una versión nueva, actualiza VERSION y añade aquí sus cambios concretos. */
export const CHANGELOG = [
  { version: '1.0.1-beta', changes: [
    { type: 'Mejora', text: 'Inicio rediseñado con accesos directos, continuidad del proyecto y presentación más clara.' },
    { type: 'Corrección', text: 'El precache offline incluye las dependencias del editor y las traducciones.' },
    { type: 'Seguridad', text: 'Los comentarios se cuentan desde sus documentos y ya no se guarda un contador manipulable.' },
    { type: 'Seguridad', text: 'La vista previa segura bloquea las imágenes y los medios remotos.' }
  ] },
  { version: '1.0.0-beta', changes: [
    { type: 'Versión base', text: 'Base beta con editor, ejecución de proyectos, biblioteca de recursos y comunidad.' }
  ] }
];
/** Rutas cuyo módulo aún no existe: nombre -> [título, archivo que las traerá] */
export const PENDIENTES = {
  ide: ['IDE', 'editor/ide.js'], social: ['Social', 'comunidad/muro-foro.js'], biblioteca: ['Biblioteca', 'biblioteca/recursos.js'], proyectos: ['Mis proyectos', 'proyectos/archivos.js'],
  publicaciones: ['Mis publicaciones', 'comunidad/muro-foro.js'], guardados: ['Guardados', 'biblioteca/recursos.js'], papelera: ['Papelera', 'proyectos/archivos.js'], ajustes: ['Ajustes', 'interfaz/temas.js']
};
/** Elementos del menú del avatar ("Mis cosas") según el modo de acceso */
export const itemsMisCosas = (modo, admin = false) => [
  { ico: 'user', txt: 'Mi perfil', ruta: 'perfil' }, { ico: 'folder', txt: 'Mis proyectos', ruta: 'proyectos' },
  ...(modo === 'nube' ? [{ ico: 'file', txt: 'Mis publicaciones', ruta: 'publicaciones' }] : []),
  { ico: 'mark', txt: 'Mis fragmentos', ruta: 'guardados' }, { ico: 'trash', txt: 'Papelera', ruta: 'papelera' }, { ico: 'cal', txt: 'Plazos de proyectos', ruta: 'plazos' }, { ico: 'chat', txt: 'Enviar comentarios', ruta: 'comentarios' }, { ico: 'gear', txt: 'Ajustes', ruta: 'ajustes' },
  ...(admin ? [{ ico: 'flag', txt: 'Moderación', ruta: 'admin' }] : []),
  modo === 'nube' ? { ico: 'out', txt: 'Cerrar sesión', accion: 'salir' } : { ico: 'out', txt: 'Iniciar sesión o crear cuenta', accion: 'salir' }
];
/** HTML de la pantalla de inicio (función pura: se prueba sin navegador) */
export function homeHTML(nombre, t = k => k, version = VERSION) {
  const tarj = (r, i, tit, d, n) => `<a class="tarj" href="#/${r}"><span class="tarj-top"><span class="tarj-icon">${ico(i)}</span><span class="tarj-num">${n}</span></span><h3>${esc(t(tit))}</h3><p>${esc(t(d))}</p><span class="tarj-link">${esc(t('Explorar'))}<span aria-hidden="true">↗</span></span></a>`;
  const historial = CHANGELOG.map((r, i) => `<article class="release-card"><header class="release-head"><div class="release-version"><span class="release-dot"></span><b>v${esc(r.version)}</b>${i === 0 ? `<span class="release-current">${esc(t('Actual'))}</span>` : ''}</div>${i === 0 ? `<span class="release-label">${esc(t('Versión actual'))}</span>` : ''}</header>
    <ul class="release-changes">${r.changes.map(c => `<li><span class="change-kind">${esc(t(c.type))}</span><span>${esc(t(c.text))}</span></li>`).join('')}</ul></article>`).join('');
  return `<section class="home">
    <header class="home-hero">
      <div class="home-copy">
        <p class="home-kicker"><span class="home-kicker-dot"></span>${esc(t('Tu espacio creativo'))}</p>
        <p class="home-greeting">${esc(t('Hola'))}, <b>${esc(nombre)}</b></p>
        <h1>${esc(t('Tu próxima gran idea empieza aquí'))}</h1>
        <p class="home-lede">${esc(t('Crea, prueba y guarda tus proyectos en un mismo espacio, estés donde estés.'))}</p>
        <div class="home-actions"><a class="btn btn-primario home-cta" href="#/ide">${ico('code')}<span>${esc(t('Empezar a programar'))}</span><span class="home-cta-arrow" aria-hidden="true">↗</span></a>
          <a class="home-secondary" href="#/biblioteca">${esc(t('Explorar la biblioteca'))}<span aria-hidden="true">→</span></a></div>
      </div>
      <div class="home-showcase" aria-hidden="true">
        <div class="home-orbit home-orbit-a"></div><div class="home-orbit home-orbit-b"></div>
        <div class="home-window">
          <div class="home-window-bar"><span class="window-dots"><i></i><i></i><i></i></span><span class="window-file">mi-proyecto.js</span><span class="window-status"><i></i>${esc(t('Listo para ejecutar'))}</span></div>
          <div class="home-code">
            <div><span class="code-line">01</span><span><em>const</em> idea <b>=</b> <strong>"tu próxima idea"</strong>;</span></div>
            <div><span class="code-line">02</span><span><em>function</em> <strong>crear</strong>() <b>{</b></span></div>
            <div><span class="code-line">03</span><span class="code-indent"><em>return</em> <strong>"hecho"</strong>;</span></div>
            <div><span class="code-line">04</span><span><b>}</b></span></div>
            <div><span class="code-line">05</span><span class="code-blank">&nbsp;</span></div>
            <div><span class="code-line">06</span><span><em>console</em>.<strong>log</strong>(crear());</span></div>
          </div>
          <div class="home-window-foot"><span>HTML</span><span>CSS</span><span>JS</span><span class="window-run">${ico('play')}${esc(t('Vista previa'))}</span></div>
        </div>
        <div class="home-float-card"><span class="float-icon">${ico('sync')}</span><span><b>${esc(t('Tu proyecto, siempre contigo'))}</b><small>${esc(t('Listo para continuar'))}</small></span></div>
      </div>
    </header>
    <div id="cont" class="home-resume"></div>
    <section class="home-tools"><div class="home-section-head"><div><p class="home-kicker">${esc(t('Todo en un mismo lugar'))}</p><h2>${esc(t('De la idea al proyecto terminado'))}</h2></div><p>${esc(t('Programa, comparte y aprende'))}</p></div>
      <div class="hub">${tarj('ide', 'code', 'IDE', 'Programa, ejecuta y guarda tus proyectos', '01')}${tarj('social', 'chat', 'Social', 'Muro y foro: comparte tu código y habla con otros', '02')}${tarj('biblioteca', 'book', 'Biblioteca', 'Fragmentos, plantillas y ejemplos listos para usar', '03')}</div>
    </section>
    <section class="home-history"><div class="home-history-head"><div><p class="home-kicker">${esc(t('Novedades'))}</p><h2>${esc(t('Versiones de NoduStudio'))}</h2><p>${esc(t('Consulta las mejoras, correcciones y funciones que llegan en cada versión.'))}</p></div>
        <div class="home-current-version"><small>${esc(t('Versión actual'))}</small><strong>v${esc(version)}</strong></div></div>
      <div class="release-list">${historial}</div>
    </section>
    <div id="estado" class="estado"></div>
  </section>`;
}

export default {
  name: 'ui', deps: ['datos'],
  async init(app) {
    const datos = app.use('datos'), bus = app.bus, t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k);
    const cuenta = () => (app.has('cuenta') ? app.use('cuenta') : null);
    await datos.localOnly();                                              // espera a que los ajustes estén cargados

    /* ---------- Diálogos y hojas ---------- */
    function capa(clase, cuerpo) {
      const d = document.createElement('div'); d.className = clase; d.innerHTML = cuerpo;
      const cerrar = v => { d.remove(); removeEventListener('keydown', k); d._fin?.(v); }, k = e => e.key === 'Escape' && cerrar(null);
      addEventListener('keydown', k); d.addEventListener('click', e => e.target === d && cerrar(null)); document.body.appendChild(d); return { el: d, cerrar };
    }
    function dialogo({ titulo, texto = '', campos = [], ok = 'Aceptar', peligro = false }) {
      return new Promise(res => {
        const { el, cerrar } = capa('dlg', `<form><h2>${esc(t(titulo))}</h2>${texto ? `<p>${esc(t(texto))}</p>` : ''}${campos.map(c => `<label class="l" for="d_${c.id}">${esc(t(c.label))}</label><input class="campo" id="d_${c.id}" type="${c.tipo || 'text'}" value="${esc(c.valor || '')}" autocomplete="off">`).join('')}
          <div class="fila"><button type="button" class="btn btn-ghost" data-n>${esc(t('Cancelar'))}</button><button class="btn ${peligro ? 'btn-peligro' : 'btn-primario'}">${esc(t(ok))}</button></div></form>`);
        el._fin = res; el.querySelector('[data-n]').onclick = () => cerrar(null);
        el.querySelector('form').onsubmit = e => { e.preventDefault(); cerrar(Object.fromEntries(campos.map(c => [c.id, el.querySelector('#d_' + c.id).value]))); };
        el.querySelector('input')?.focus();
      });
    }
    const confirmar = (texto, ok = 'Aceptar', peligro = false) => dialogo({ titulo: texto, ok, peligro }).then(r => !!r);
    function hoja({ titulo = '', html = '' }) {
      const { el, cerrar } = capa('hoja-fondo', `<div class="hoja" role="dialog" aria-label="${esc(t(titulo))}"><div class="hoja-cab"><b>${esc(t(titulo))}</b><button class="x" data-x aria-label="${esc(t('Cerrar'))}">${ico('x')}</button></div>${html}</div>`);
      el.querySelector('[data-x]').onclick = () => cerrar(null); return { el, cerrar };
    }
    function menu({ titulo, items }) {                                     // items: [{ico,txt,ruta|accion|fn,peligro}]
      const { el, cerrar } = hoja({ titulo, html: `<div class="lista">${items.map((it, i) => `<button class="item ${it.peligro ? 'peligro' : ''}" data-i="${i}">${ico(it.ico)}<span>${esc(t(it.txt))}</span></button>`).join('')}</div>` });
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i]; cerrar();
        if (it.fn) it.fn(); else if (it.ruta) app.navigate(it.ruta); else if (it.accion) cuenta()?.[it.accion]?.();
      }); return { cerrar };
    }

    /* ---------- Modos Zen y Simple ---------- */
    const modo = async (n, v) => { document.body.classList.toggle(n, !!v); if (n !== 'zen') await datos.setSetting('modo_' + n, !!v); };   // el modo Zen dura solo la sesión: al reabrir la app vuelves a ver la navegación
    if (datos.setting('modo_simple')) document.body.classList.add('simple');

    /* ---------- Estructura fija: navegación y campana ---------- */
    const nav = document.createElement('nav'); nav.id = 'nav'; nav.setAttribute('aria-label', t('Navegación'));
    nav.innerHTML = `<button class="n-av" data-n="menu" aria-label="${esc(t('Mis cosas'))}"><span id="n-ini">?</span></button>` + SECCIONES.map(([r, i, x]) => `<button data-r="${r}" aria-label="${esc(t(x))}">${ico(i)}<span>${esc(t(x))}</span></button>`).join('');
    const campana = document.createElement('button'); campana.id = 'campana'; campana.setAttribute('aria-label', t('Notificaciones')); campana.innerHTML = ico('bell') + '<b id="c-n" hidden></b>';
    const salirZen = document.createElement('button'); salirZen.id = 'zx'; salirZen.setAttribute('aria-label', t('Salir del modo Zen')); salirZen.innerHTML = ico('x');
    document.body.append(nav, campana, salirZen);
    salirZen.onclick = () => modo('zen', false); addEventListener('keydown', e => e.key === 'Escape' && document.body.classList.contains('zen') && modo('zen', false));
    nav.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.r) app.navigate(b.dataset.r); else if (b.dataset.n === 'menu') menu({ titulo: 'Mis cosas', items: itemsMisCosas(cuenta()?.modo(), cuenta()?.usuario()?.admin) }); });
    campana.onclick = async () => {
      const nt = app.has('notificaciones') ? app.use('notificaciones') : null, lista = (await nt?.lista()) ?? [];
      const h = hoja({ titulo: 'Notificaciones', html: lista.length ? `<div class="lista">${lista.map(n => `<a class="item" href="#/${esc(n.ruta || 'inicio')}"><span>${esc(n.texto)}</span><small>${esc(new Date(n.ts).toLocaleString())}</small></a>`).join('')}</div>` : `<p class="vacio">${esc(t('Todo al día'))}</p>` });
      h.el.addEventListener('click', e => { if (e.target.closest('a')) h.cerrar(); }); nt?.marcarLeidas();
    };
    const badge = n => { const b = $('#c-n'); if (!b) return; b.hidden = !n; b.textContent = n > 99 ? '99+' : n; };
    function pinta(ctx) {
      const m = cuenta()?.modo(), u = cuenta()?.usuario(), nombre = u?.nombre || u?.email || '';
      document.body.classList.toggle('sin-nav', !m || ctx?.name === 'login');
      $('#n-ini').textContent = nombre ? nombre[0].toUpperCase() : m ? '·' : '?';
      const act = ctx?.name; nav.querySelectorAll('[data-r]').forEach(b => b.toggleAttribute('aria-current', b.dataset.r === act));
    }
    bus.on('route', pinta); bus.on('auth:modo', () => pinta({ name: location.hash.slice(2).split(/[/?]/)[0] })); bus.on('notif:count', badge);
    if (globalThis.visualViewport) visualViewport.addEventListener('resize', () => document.body.classList.toggle('teclado', visualViewport.height < innerHeight * 0.75));

    /* ---------- Rutas ---------- */
    const pendiente = n => el => { const [tit, mod] = PENDIENTES[n]; el.innerHTML = `<section class="home"><h1>${esc(t(tit))}</h1><p class="sub">${esc(t('Esta sección llega con'))} <code>${esc(mod)}</code></p><a class="btn" href="#/inicio">${esc(t('Volver al inicio'))}</a></section>`; };
    bus.on('ready', () => { for (const n of Object.keys(PENDIENTES)) if (!app.routes.has(n)) app.routes.set(n, pendiente(n)); });
    const inicio = el => {
      const u = cuenta()?.usuario(); el.innerHTML = homeHTML(u?.nombre || u?.email?.split('@')[0] || t('Invitado'), t);
      (async () => {
        const [docs, st] = await Promise.all([datos.list(), datos.status()]), c = $('#cont'), s = $('#estado'); if (!c || !s) return;
        if (docs[0]) c.innerHTML = `<a class="cont" href="#/ide/${esc(docs[0].id)}"><span class="cont-icon">${ico('file')}</span><span class="cont-copy"><small>${esc(t('Continúa donde lo dejaste'))}</small><b>${esc(docs[0].name)}</b><span>${esc(new Date(docs[0].ts).toLocaleString())}</span></span><span class="cont-arrow" aria-hidden="true">↗</span></a>`;
        s.innerHTML = `<span class="badge">${esc(t(st.sesion ? 'Con sesión' : 'Modo sin cuenta'))}</span>` + (st.pendientes && st.sesion ? `<button class="btn" data-a="sync">${ico('sync')}${esc(st.pendientes + ' ' + t('por subir'))}</button>` : '');
        if (app.has('plazos')) { const pz = await app.use('plazos').proximo(); if (pz) { const cab = s.closest('.home')?.querySelector('.home-hero'), html = `<a class="badge plazo-${pz.estado}" href="#/plazos">${ico('cal')} ${esc(pz.nombre)} · ${esc(pz.texto)}</a>`; cab ? cab.insertAdjacentHTML('afterend', html) : s.insertAdjacentHTML('beforebegin', html); } }
      })();
      const click = async e => { if (e.target.closest('[data-a=sync]')) { const r = await datos.sync(); app.toast(t(r.ok ? 'Sincronizado' : 'No se pudo sincronizar')); const cf = r.conflictos || []; if (cf.length) setTimeout(() => app.toast(cf.length === 1 ? t('Cambios en otro dispositivo: se guardó una copia de la nube como «{n}»').replace('{n}', cf[0].name) : t('Se guardaron {n} copias por cambios en otro dispositivo (busca «conflicto» en Mis proyectos)').replace('{n}', cf.length), 9000), 1800); app.render(); } };
      el.addEventListener('click', click); return () => el.removeEventListener('click', click);
    };
    return { dialogo, confirmar, menu, hoja, modo, badge, ico, _inicio: inicio };
  },
  routes: { inicio: (el, ctx, app) => app.use('ui')._inicio(el) }
};
