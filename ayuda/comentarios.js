/**
 * ayuda/comentarios.js — COMENTARIOS Y REPORTES DE PROBLEMAS
 * Absorbe (esta fase): Qa.js y Status.js (parte de reportes). Pendiente de ayuda.js: novedades, guía rápida.
 * Pantalla: #/comentarios (menú del avatar > Enviar comentarios): tipo (Problema · Idea · Otro), mensaje y, si la persona lo marca,
 *   información técnica (versión, navegador, tamaño de pantalla, idioma, pantalla actual, modo, instalada o no, conexión) y su correo.
 * Los comentarios van a la colección "feedback" de Firestore: los crea cualquier cuenta con correo verificado y no suspendida;
 *   solo un administrador los lee, cambia su estado (nuevo · visto · resuelto) y los borra (pestaña «Comentarios» del panel de moderación).
 * Límite de 5 por día y dispositivo (en el cliente; contra abusos serios haría falta App Check o una Cloud Function).
 * ⚠ Lo que se guarda está descrito en la política de privacidad (cuenta/legal.js): si cambias lo que se recoge, actualiza ese texto.
 * API (app.use('comentarios')): enviar({tipo,texto},{tec,correo})      Funciones puras: validar(form) tecnico(entorno)
 */
import { esc } from '../main.js';
export const TIPOS = ['bug', 'idea', 'otro'], NOMBRE_TIPO = { bug: 'Problema', idea: 'Idea', otro: 'Otro' }, MAX = 1500, LIMITE_DIA = 5;
export function validar(f) {
  const texto = String(f?.texto ?? '').trim(); if (!texto) return { error: 'Escribe un mensaje' }; if (texto.length > MAX) return { error: 'El mensaje es demasiado largo' };
  return { ok: true, tipo: TIPOS.includes(f?.tipo) ? f.tipo : 'otro', texto };
}
/** Datos técnicos recortados a lo que aceptan las reglas. */
export function tecnico(e = {}) {
  const s = (x, n) => String(x ?? '').slice(0, n);
  return { v: s(e.version, 20), ua: s(e.ua, 250), vp: s(`${e.ancho || 0}x${e.alto || 0}`, 20), idioma: s(e.idioma, 20), ruta: s(e.ruta, 100), modo: s(e.modo, 20), standalone: !!e.standalone, online: e.online !== false };
}
export default {
  name: 'comentarios', deps: ['datos'],
  init(app) {
    const datos = app.use('datos'), t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), cuenta = () => (app.has('cuenta') ? app.use('cuenta') : null), yo = () => cuenta()?.usuario();
    const entorno = () => ({ version: app.version, ua: navigator.userAgent, ancho: innerWidth, alto: innerHeight, idioma: app.has('idiomas') ? app.use('idiomas').idioma() : '', ruta: location.hash, modo: cuenta()?.modo() || '', standalone: !!(matchMedia?.('(display-mode: standalone)').matches || navigator.standalone), online: navigator.onLine });
    async function enviar(form, { tec = true, correo = false } = {}) {
      const v = validar(form); if (v.error) return { error: v.error };
      const u = yo(); if (!u) throw Object.assign(new Error('login'), { code: 'login' }); if (!u.verificado) throw Object.assign(new Error('verificar'), { code: 'verificar' });
      const dia = new Date().toISOString().slice(0, 10), reg = await datos.kvGet('feedback_dia', {}), n = reg.dia === dia ? reg.n : 0;
      if (n >= LIMITE_DIA) return { error: 'Has enviado muchos comentarios hoy. Inténtalo mañana' };
      const { f, db } = await datos.firebase(), doc = { uid: u.uid, tipo: v.tipo, texto: v.texto, ts: Date.now(), estado: 'nuevo' };
      if (u.nombre) doc.name = String(u.nombre).slice(0, 60); if (tec) doc.tec = tecnico(entorno()); if (correo && u.email) doc.correo = String(u.email).slice(0, 120);
      await f.addDoc(f.collection(db, 'feedback'), doc); await datos.kvSet('feedback_dia', { dia, n: n + 1 }); return { ok: true };
    }
    function pantalla(el) {
      const u = yo(), ui = app.has('ui') ? app.use('ui') : null;
      if (!u) { el.innerHTML = `<section class="home"><header><h1>${esc(t('Enviar comentarios'))}</h1></header><p class="sub">${esc(t('Inicia sesión para enviar comentarios'))}</p><button class="btn btn-primario" data-a="entrar">${esc(t('Iniciar sesión o crear cuenta'))}</button></section>`;
        const c = e => { if (e.target.closest('[data-a=entrar]')) cuenta()?.salir(); }; el.addEventListener('click', c); return () => el.removeEventListener('click', c); }
      el.innerHTML = `<section class="home"><header><h1>${esc(t('Enviar comentarios'))}</h1><p class="sub">${esc(t('Cuéntanos qué pasa o qué te gustaría mejorar'))}</p></header>
        <form class="comp"><label class="l">${esc(t('Tipo'))}<select class="campo" name="tipo">${TIPOS.map(k => `<option value="${k}">${esc(t(NOMBRE_TIPO[k]))}</option>`).join('')}</select></label>
        <label class="l">${esc(t('Tu mensaje'))}<textarea class="campo" name="texto" rows="7" maxlength="${MAX}" required></textarea></label>
        <label class="chk"><input type="checkbox" name="tec" checked> ${esc(t('Incluir información técnica (navegador, pantalla, idioma, pantalla actual)'))}</label>
        ${u.email ? `<label class="chk"><input type="checkbox" name="correo"> ${esc(t('Puedes contestarme a mi correo'))}</label>` : ''}<p class="err" role="alert"></p><button class="btn btn-primario">${esc(t('Enviar'))}</button></form></section>`;
      const form = el.querySelector('form'), err = form.querySelector('.err');
      const enviado = async e => {
        e.preventDefault(); const b = form.querySelector('button'); b.disabled = true; err.textContent = '';
        try { const d = new FormData(form), r = await enviar({ tipo: d.get('tipo'), texto: d.get('texto') }, { tec: !!d.get('tec'), correo: !!d.get('correo') });
          if (r.error) { err.textContent = t(r.error); b.disabled = false; } else { el.innerHTML = `<section class="home"><h1>${esc(t('Gracias, lo hemos recibido'))}</h1><a class="btn btn-primario" href="#/inicio">${esc(t('Inicio'))}</a></section>`; }
        } catch (x) { b.disabled = false; err.textContent = t(x.code === 'verificar' ? 'Verifica tu correo para participar' : x.code === 'login' ? 'Inicia sesión para enviar comentarios' : x.code === 'permission-denied' ? 'Sin permiso' : 'No se pudo enviar'); }
      };
      form.addEventListener('submit', enviado); return () => form.removeEventListener('submit', enviado);
    }
    return { enviar, _comentarios: pantalla };
  },
  routes: { comentarios: (el, ctx, app) => app.use('comentarios')._comentarios(el) }
};
