/**
 * interfaz/idiomas.js — IDIOMAS
 * Idiomas: es (base), en, fr, de, zh, ja, it, pt.
 * Cómo funciona: en el código los textos se escriben en español y se pasan por T('texto en español').
 *   - es: devuelve el mismo texto. Otros: busca el texto en interfaz/i18n/<codigo>.js (clave = español).
 *   - Si falta la traducción se muestra el español y se anota en faltan() para completarla.
 * Al cambiar de idioma se guarda el ajuste y se recarga la página (los textos fijos de la navegación se repintan).
 * API (app.use('idiomas')): T(clave) · idioma() · lista() · cambiar(codigo) · faltan()
 * Para añadir un idioma: crear i18n/<codigo>.js y añadirlo a IDIOMAS.
 */
export const IDIOMAS = [['es', 'Español'], ['en', 'English'], ['fr', 'Français'], ['de', 'Deutsch'], ['zh', '中文'], ['ja', '日本語'], ['it', 'Italiano'], ['pt', 'Português']];
export const detectar = (nav = globalThis.navigator?.language || 'es') => { const c = String(nav).slice(0, 2).toLowerCase(); return IDIOMAS.some(i => i[0] === c) ? c : 'es'; };
export function crearT(dic, faltan = new Set()) { return k => { if (!dic) return k; const v = dic[k]; if (v !== undefined) return v; faltan.add(k); return k; }; }

export default {
  name: 'idiomas', deps: ['datos'],
  async init(app) {
    const datos = app.use('datos'), faltan = new Set(); await datos.localOnly();
    let cod = datos.setting('idioma') || detectar(), dic = null;
    const cargar = async c => { try { dic = c === 'es' ? null : (await import(`./i18n/${c}.js`)).default; cod = c; } catch (e) { dic = null; cod = 'es'; console.warn('[idiomas] no se pudo cargar', c); } if (typeof document !== 'undefined') document.documentElement.lang = cod; };
    await cargar(cod);
    let T = crearT(dic, faltan);
    return {
      T: k => T(k), idioma: () => cod, lista: () => IDIOMAS, faltan: () => [...faltan],
      async cambiar(c) { await datos.setSetting('idioma', c); await cargar(c); T = crearT(dic, faltan); app.bus.emit('idioma:cambio', c); if (typeof location !== 'undefined' && location.reload) location.reload(); }
    };
  }
};
