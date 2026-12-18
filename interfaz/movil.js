/**
 * interfaz/movil.js — MÓVIL Y APP INSTALABLE
 * Absorbe: Móvil.js, Cursor.js, Tecladoplus.js (+ PWA)
 *
 * Qué hace:
 *   - Registra sw.js (funcionamiento sin conexión) y avisa al perder o recuperar la conexión.
 *   - Instalación como app: instalable() / instalar() (en iPhone no hay botón: se explica cómo añadirla desde Compartir).
 *   - Altura real con el teclado abierto: variable CSS --vvh.
 *   - attach(textarea,{lenguaje}): barra de símbolos sobre el teclado según el lenguaje + "cursor con el dedo"
 *     (arrastra el botón ‹› para mover el cursor sin tener que acertar entre dos letras).
 * API (app.use('movil')): instalable() instalar() standalone() attach(ta,opts) -> detach()
 * Funciones puras exportadas (se prueban sin navegador): SIMBOLOS, simbolos(l), posLinea(texto,pos,delta), insertarEn(valor,ini,fin,txt)
 */
import { esc } from '../main.js';
export const SIMBOLOS = {
  html: ['<', '>', '/', '"', '=', '!', '-', ':', '#', '{', '}'], css: ['{', '}', ':', ';', '#', '.', '(', ')', '%', ',', '-'],
  js: ['{', '}', '(', ')', '[', ']', ';', '=', '>', '"', "'", '`', '$', '.', '!', '&', '|'], json: ['{', '}', '[', ']', '"', ':', ','],
  md: ['#', '*', '-', '`', '[', ']', '(', ')', '>', '_'], py: [':', '(', ')', '[', ']', '"', "'", '#', '_', '=', '.'], sql: ["'", '(', ')', ',', '*', '=', ';', '.', '%']
};
export const simbolos = l => SIMBOLOS[l] || SIMBOLOS.js;
/** Sube o baja líneas (delta) conservando la columna. */
export function posLinea(t, pos, delta) {
  const ini = t.lastIndexOf('\n', pos - 1) + 1, col = pos - ini; let p = ini;
  const fin = q => { const f = t.indexOf('\n', q); return f < 0 ? t.length : f; };
  for (let i = 0; i < Math.abs(delta); i++) {
    if (delta < 0) { if (p === 0) return Math.min(col, fin(0)); const e = p - 1; p = e === 0 ? 0 : t.lastIndexOf('\n', e - 1) + 1; }
    else { const f = t.indexOf('\n', p); if (f < 0) return t.length; p = f + 1; }
  }
  return Math.min(p + col, fin(p));
}
export const insertarEn = (v, ini, fin, txt) => ({ valor: v.slice(0, ini) + txt + v.slice(fin), pos: ini + txt.length });

export default {
  name: 'movil', deps: ['datos'],
  init(app) {
    const t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k); let pedido = null;
    const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(e => console.warn('[movil] sin service worker:', e.message));
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; app.bus.emit('movil:instalable', true); });
    addEventListener('appinstalled', () => { pedido = null; app.toast(t('Instalar la app') + ' ✓'); });
    app.bus.on('datos:online', ok => app.toast(t(ok ? 'Conexión recuperada' : 'Sin conexión')));
    const vv = globalThis.visualViewport, alto = () => document.documentElement.style.setProperty('--vvh', (vv ? vv.height : innerHeight) + 'px');
    alto(); vv?.addEventListener('resize', alto);

    function attach(ta, { lenguaje = 'js' } = {}) {
      const b = document.createElement('div'); b.className = 'tplus'; b.hidden = true;
      b.innerHTML = `<button data-k="tab">Tab</button><button class="mv" data-k="mover" aria-label="${esc(t('Mover cursor'))}">‹ ›</button>` + simbolos(lenguaje).map(s => `<button data-s="${esc(s)}">${esc(s)}</button>`).join('');
      document.body.appendChild(b);
      const coarse = matchMedia('(pointer:coarse)'), poner = txt => { ta.focus(); if (!document.execCommand('insertText', false, txt)) { const r = insertarEn(ta.value, ta.selectionStart, ta.selectionEnd, txt); ta.value = r.valor; ta.setSelectionRange(r.pos, r.pos); ta.dispatchEvent(new Event('input', { bubbles: true })); } };
      const sube = () => { b.style.bottom = Math.max(0, innerHeight - (vv ? vv.height + vv.offsetTop : innerHeight)) + 'px'; };
      const foco = () => { if (coarse.matches) { b.hidden = false; sube(); } }, fuera = () => setTimeout(() => { if (document.activeElement !== ta) b.hidden = true; }, 150);
      let x0 = 0, y0 = 0, arrastra = false;
      b.addEventListener('pointerdown', e => { if (e.target.closest('[data-k=mover]')) { arrastra = true; x0 = e.clientX; y0 = e.clientY; e.target.setPointerCapture?.(e.pointerId); } e.preventDefault(); });
      b.addEventListener('pointermove', e => {
        if (!arrastra) return; const dx = Math.trunc((e.clientX - x0) / 10), dy = Math.trunc((e.clientY - y0) / 26); let p = ta.selectionStart;
        if (dx) { p = Math.max(0, Math.min(ta.value.length, p + dx)); x0 = e.clientX; } if (dy) { p = posLinea(ta.value, p, dy); y0 = e.clientY; }
        if (dx || dy) { ta.focus(); ta.setSelectionRange(p, p); }
      });
      b.addEventListener('pointerup', () => { arrastra = false; });
      b.addEventListener('click', e => { const k = e.target.closest('button'); if (!k) return; if (k.dataset.s) poner(k.dataset.s); else if (k.dataset.k === 'tab') poner('    '); });
      ta.addEventListener('focus', foco); ta.addEventListener('blur', fuera); vv?.addEventListener('resize', sube); vv?.addEventListener('scroll', sube);
      return () => { b.remove(); ta.removeEventListener('focus', foco); ta.removeEventListener('blur', fuera); vv?.removeEventListener('resize', sube); vv?.removeEventListener('scroll', sube); };
    }
    return {
      standalone, attach, instalable: () => !standalone() && (!!pedido || ios),
      async instalar() {
        if (pedido) { pedido.prompt(); await pedido.userChoice; pedido = null; }
        else if (ios) app.toast(t('En iPhone: Compartir → Añadir a pantalla de inicio'), 6000);
      }
    };
  }
};
