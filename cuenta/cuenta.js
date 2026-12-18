/**
 * cuenta/cuenta.js — CAPA DE CUENTA
 * Absorbe: Auth.js, perfiles.js (perfil propio)
 *
 * Qué hace: acceso (Google, correo, sin cuenta), sesión, perfil, exportar datos, eliminar cuenta.
 * Pantallas (rutas): #/login  #/perfil
 * Modos:  'nube' (con sesión) · 'invitado' (sin cuenta, todo local) · null (sin elegir -> va a #/login)
 * Emite:  auth:user  ({uid,email,nombre,verificado,proveedores} | null)  ·  auth:modo
 * API (app.use('cuenta')): usuario() modo() invitado() loginGoogle() correo() salir() exportar() borrar(clave) alEliminar(fn)
 *   - alEliminar(fn): otros módulos (muro, foro...) registran aquí su limpieza; se ejecuta antes de borrar la cuenta.
 * Guard: define app.guard() -> sin modo elegido solo se puede ver #/login; con modo no se vuelve a #/login.
 * Firebase solo se carga si el usuario ya tenía sesión o pulsa un botón de acceso (en modo invitado no se descarga nada).
 * Seguridad: todo texto se escapa con esc(). Datos locales nunca se borran al cerrar sesión o eliminar la cuenta.
 */
import { esc, APP } from '../main.js';

const P = { // iconos (trazo)
  logo: 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0'
};
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
const ERR = {
  'auth/invalid-credential': 'Correo o contraseña incorrectos', 'auth/user-not-found': 'Correo o contraseña incorrectos', 'auth/wrong-password': 'Correo o contraseña incorrectos',
  'auth/email-already-in-use': 'Ese correo ya tiene una cuenta', 'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres', 'auth/invalid-email': 'Correo no válido',
  'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/popup-blocked': 'El navegador bloqueó la ventana: permite las ventanas emergentes',
  'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase', 'auth/network-request-failed': 'Sin conexión', 'auth/too-many-requests': 'Demasiados intentos: espera un momento',
  'auth/operation-not-allowed': 'Este método de acceso no está activado en Firebase', 'auth/requires-recent-login': 'Vuelve a iniciar sesión para hacer esto', 'modo-local': 'Estás en modo sin cuenta'
};
const iosPWA = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent) && (navigator.standalone || matchMedia('(display-mode: standalone)').matches);

export default {
  name: 'cuenta', deps: ['datos'],
  async init(app) {
    const datos = app.use('datos'), bus = app.bus, ganchos = [], t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k);
    const errMsg = e => t(ERR[e?.code] ?? e?.code ?? e?.message ?? 'Error');
    let user = null, modo = null, F = null, enlazado = false, esperando = false;
    const ir = p => { if (location.hash === '#/' + p) app.render(); else location.hash = '#/' + p; };
    const emitir = () => { bus.emit('auth:user', user); bus.emit('auth:modo', modo); };
    const aviso = e => { const m = errMsg(e); if (m) app.toast(m); };

    /* ---------- Firebase Auth ---------- */
    async function nube() {
      await datos.localOnly(false); F = await datos.firebase();
      if (!enlazado) {
        enlazado = true;
        F.u.onAuthStateChanged(F.auth, x => {
          esperando = false;
          user = x ? { uid: x.uid, email: x.email, nombre: x.displayName || '', verificado: x.emailVerified, proveedores: x.providerData.map(p => p.providerId) } : null;
          if (x) modo = 'nube'; else if (modo === 'nube') modo = null;
          if (x) x.getIdTokenResult?.().then(r => { if (user && user.uid === x.uid && !!r.claims.admin !== !!user.admin) { user.admin = !!r.claims.admin; emitir(); if (user.admin) app.render(); } }).catch(() => {});   // reclamo admin (lo pone servidor/set-admin.js)
          emitir(); app.render();
        });
        F.u.getRedirectResult?.(F.auth).catch(aviso);
      }
      return F;
    }
    async function loginGoogle() {
      try {
        const f = await nube(), p = new f.u.GoogleAuthProvider(); await datos.setSetting('sesion', true);
        if (iosPWA()) return await f.u.signInWithRedirect(f.auth, p);        // iPhone con la app instalada: la ventana emergente falla
        await f.u.signInWithPopup(f.auth, p); return true;
      } catch (e) { await datos.setSetting('sesion', !!user); aviso(e); return false; }
    }
    async function correo(tipo, email, clave, nombre) {
      try {
        const f = await nube(); await datos.setSetting('sesion', true);
        if (tipo === 'nuevo') {
          const c = await f.u.createUserWithEmailAndPassword(f.auth, email, clave);
          if (nombre) await ponerNombre(nombre, c.user);
          await f.u.sendEmailVerification(c.user).catch(() => {}); app.toast(t('Cuenta creada. Revisa tu correo para verificarla'));
        } else await f.u.signInWithEmailAndPassword(f.auth, email, clave);
        return true;
      } catch (e) { await datos.setSetting('sesion', !!user); aviso(e); return false; }
    }
    async function olvido(email) { try { const f = await nube(); await f.u.sendPasswordResetEmail(f.auth, email); app.toast(t('Si el correo existe, te hemos enviado un enlace')); } catch (e) { aviso(e); } }
    async function invitado() { await datos.localOnly(true); await datos.setSetting('sesion', false); user = null; modo = 'invitado'; emitir(); ir('inicio'); }
    async function salir() {
      if (modo === 'invitado') { await datos.localOnly(false); modo = null; emitir(); return ir('login'); }
      try { await F.u.signOut(F.auth); await datos.setSetting('sesion', false); } catch (e) { aviso(e); }
    }
    async function ponerNombre(nombre, raw) {
      nombre = nombre.trim().slice(0, 30); const f = F, u = raw || f.auth.currentUser;
      await f.u.updateProfile(u, { displayName: nombre });
      await f.f.setDoc(f.f.doc(f.db, 'profiles', u.uid), { name: nombre, ts: Date.now() }, { merge: true });  // perfil público (lo leerá el muro)
      if (user) { user.nombre = nombre; }
    }

    /* ---------- Exportar y eliminar ---------- */
    async function exportar() {
      const docs = await datos.list();
      return { exportado: new Date().toISOString(), usuario: user ? { email: user.email, nombre: user.nombre } : 'invitado', documentos: docs.map(({ id, name, text, p, ts }) => ({ id, name, text, p, ts })) };
    }
    async function borrar(clave) {
      if (!user || !F) throw new Error('sin-sesion'); const { u, f, db, auth } = F, raw = auth.currentUser;
      if (user.proveedores.includes('password')) await u.reauthenticateWithCredential(raw, u.EmailAuthProvider.credential(user.email, clave));
      else await u.reauthenticateWithPopup(raw, new u.GoogleAuthProvider());
      for (const fn of ganchos) await fn(user.uid);                                       // limpieza de otros módulos (publicaciones, comentarios...)
      const snap = await f.getDocs(f.collection(db, 'users', user.uid, 'docs'));
      for (let i = 0; i < snap.docs.length; i += 400) { const b = f.writeBatch(db); snap.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
      const b = f.writeBatch(db); b.delete(f.doc(db, 'profiles', user.uid)); await b.commit();
      await u.deleteUser(raw); await datos.setSetting('sesion', false); return true;
    }
    const bajar = (nombre, obj) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); };

    /* ---------- Diálogo (pasará a interfaz/ui.js) ---------- */
    const dialogo = o => (app.has('ui') ? app.use('ui').dialogo(o) : dialogoLocal(o));   // si existe interfaz/ui.js se usa su diálogo
    function dialogoLocal({ titulo, texto = '', campos = [], ok = 'Aceptar', peligro = false }) {
      return new Promise(res => {
        const d = document.createElement('div'); d.className = 'dlg';
        d.innerHTML = `<form><h2>${esc(t(titulo))}</h2>${texto ? `<p>${esc(t(texto))}</p>` : ''}${campos.map(c => `<label class="l" for="d_${c.id}">${esc(t(c.label))}</label><input class="campo" id="d_${c.id}" type="${c.tipo || 'text'}" value="${esc(c.valor || '')}" autocomplete="off">`).join('')}
          <div class="fila"><button type="button" class="btn btn-ghost" data-n>${esc(t('Cancelar'))}</button><button class="btn ${peligro ? 'btn-peligro' : 'btn-primario'}">${esc(t(ok))}</button></div></form>`;
        const cerrar = v => { d.remove(); removeEventListener('keydown', esc2); res(v); }, esc2 = e => e.key === 'Escape' && cerrar(null);
        d.querySelector('form').onsubmit = e => { e.preventDefault(); cerrar(Object.fromEntries(campos.map(c => [c.id, d.querySelector('#d_' + c.id).value]))); };
        d.querySelector('[data-n]').onclick = () => cerrar(null); d.onclick = e => e.target === d && cerrar(null); addEventListener('keydown', esc2);
        document.body.appendChild(d); d.querySelector('input')?.focus();
      });
    }

    /* ---------- Pantalla de acceso ---------- */
    function login(el) {
      let vista = 'inicio', tipo = 'entrar';
      const pinta = () => {
        el.innerHTML = vista === 'inicio'
          ? `<section class="auth"><div class="auth-card"><img class="logo-marca" src="assets/iconos/marca.png" alt="" width="132" height="78"><h1>${esc(APP.nombre)}</h1><p class="sub">${esc(t('Programa, comparte y aprende'))}</p>
              <button class="btn btn-claro" data-a="google">${G}${esc(t('Continuar con Google'))}</button>
              <button class="btn i" data-a="correo">${ico('mail')}${esc(t('Continuar con correo'))}</button>
              <div class="sep"><span>${esc(t('o'))}</span></div>
              <button class="btn btn-ghost" data-a="invitado">${esc(t('Entrar sin cuenta'))}</button>
              <p class="mini">${esc(t('Sin cuenta, tus proyectos se guardan solo en este dispositivo.'))}</p>
              <p class="mini legal-min">${esc(t('Al continuar aceptas los {t} y la {p}')).replace('{t}', `<a href="#/legal/terminos">${esc(t('Términos'))}</a>`).replace('{p}', `<a href="#/legal/privacidad">${esc(t('Política de privacidad'))}</a>`)}</p></div></section>`
          : `<section class="auth"><form class="auth-card" data-f><div class="tabs2"><button type="button" data-t="entrar" class="${tipo === 'entrar' ? 'on' : ''}">${esc(t('Entrar'))}</button><button type="button" data-t="nuevo" class="${tipo === 'nuevo' ? 'on' : ''}">${esc(t('Crear cuenta'))}</button></div>
              ${tipo === 'nuevo' ? `<label class="l" for="n">${esc(t('Nombre de usuario'))}</label><input class="campo" id="n" maxlength="30" autocomplete="nickname">` : ''}
              <label class="l" for="e">${esc(t('Correo'))}</label><input class="campo" id="e" type="email" autocomplete="email" required>
              <label class="l" for="c">${esc(t('Contraseña'))}</label><input class="campo" id="c" type="password" minlength="6" autocomplete="${tipo === 'nuevo' ? 'new-password' : 'current-password'}" required>
              <p class="err" id="err"></p><button class="btn btn-primario" id="ok">${esc(t(tipo === 'nuevo' ? 'Crear cuenta' : 'Entrar'))}</button>
              ${tipo === 'entrar' ? `<button type="button" class="enlace" data-a="olvido">${esc(t('Olvidé mi contraseña'))}</button>` : ''}<button type="button" class="enlace" data-a="atras">${esc(t('Volver'))}</button></form></section>`;
      };
      const click = async e => {
        const b = e.target.closest('[data-a],[data-t]'); if (!b) return;
        if (b.dataset.t) { tipo = b.dataset.t; return pinta(); }
        const a = b.dataset.a;
        if (a === 'google') { b.disabled = true; await loginGoogle(); b.disabled = false; }
        else if (a === 'correo') { vista = 'correo'; pinta(); } else if (a === 'atras') { vista = 'inicio'; pinta(); }
        else if (a === 'invitado') invitado();
        else if (a === 'olvido') { const m = el.querySelector('#e').value.trim(); if (m) olvido(m); else el.querySelector('#err').textContent = t('Escribe tu correo arriba'); }
      };
      const envia = async e => {
        e.preventDefault(); const ok = el.querySelector('#ok'); ok.disabled = true;
        await correo(tipo, el.querySelector('#e').value.trim(), el.querySelector('#c').value, el.querySelector('#n')?.value); ok.disabled = false;
      };
      pinta(); el.addEventListener('click', click); el.addEventListener('submit', envia);
      return () => { el.removeEventListener('click', click); el.removeEventListener('submit', envia); };
    }

    /* ---------- Perfil ---------- */
    function perfil(el) {
      const nube_ = modo === 'nube', conClave = nube_ && user.proveedores.includes('password');
      const nombre = user?.nombre || (nube_ ? user.email.split('@')[0] : t('Invitado'));
      el.innerHTML = `<section class="perfil"><div class="avatar">${esc(nombre[0].toUpperCase())}</div><h1>${esc(nombre)}</h1>
        ${nube_ ? `<span class="badge ${user.verificado ? 'ok' : ''}">${esc(user.email)} · ${esc(t(user.verificado ? 'verificado' : 'sin verificar'))}</span>` : `<span class="badge">${esc(t('Modo sin cuenta: tus proyectos están solo en este dispositivo'))}</span>`}
        ${nube_ ? `<button class="btn" data-a="nombre">${esc(t('Cambiar nombre'))}</button>` : ''}
        ${nube_ && !user.verificado && conClave ? `<button class="btn" data-a="verif">${esc(t('Reenviar correo de verificación'))}</button>` : ''}
        ${conClave ? `<button class="btn" data-a="clave">${esc(t('Cambiar contraseña'))}</button>` : ''}
        <button class="btn" data-a="exportar">${esc(t('Exportar mis datos'))}</button><button class="btn" data-a="zip">${esc(t('Copia de seguridad (ZIP)'))}</button><p class="mini legal-min"><a href="#/legal/privacidad">${esc(t('Privacidad'))}</a> · <a href="#/legal/terminos">${esc(t('Términos'))}</a> · <a href="#/legal/faq">${esc(t('Preguntas frecuentes'))}</a></p>
        ${nube_ ? `<button class="btn" data-a="salir">${esc(t('Cerrar sesión'))}</button><button class="btn btn-peligro" data-a="borrar">${esc(t('Eliminar cuenta'))}</button>` : `<button class="btn btn-primario" data-a="salir">${esc(t('Iniciar sesión o crear cuenta'))}</button>`}</section>`;
      const click = async e => {
        const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
        try {
          if (a === 'salir') await salir();
          else if (a === 'zip') { const A = app.has('archivos') ? app.use('archivos') : null, x = A && await A.exportarZip(); if (x) await A.entregar(x.nombre, x.bytes); else app.toast(t('No hay archivos para exportar')); }
          else if (a === 'exportar') { bajar('mis-datos.json', await exportar()); }
          else if (a === 'nombre') { const r = await dialogo({ titulo: 'Cambiar nombre', campos: [{ id: 'n', label: 'Nombre de usuario', valor: user.nombre }], ok: 'Guardar' }); if (r?.n.trim()) { await ponerNombre(r.n); app.render(); } }
          else if (a === 'verif') { await F.u.sendEmailVerification(F.auth.currentUser); app.toast(t('Correo enviado')); }
          else if (a === 'clave') {
            const r = await dialogo({ titulo: 'Cambiar contraseña', campos: [{ id: 'a', label: 'Contraseña actual', tipo: 'password' }, { id: 'n', label: 'Contraseña nueva', tipo: 'password' }], ok: 'Guardar' });
            if (r) { await F.u.reauthenticateWithCredential(F.auth.currentUser, F.u.EmailAuthProvider.credential(user.email, r.a)); await F.u.updatePassword(F.auth.currentUser, r.n); app.toast(t('Contraseña cambiada')); }
          } else if (a === 'borrar') {
            const r = await dialogo({ titulo: 'Eliminar cuenta', texto: 'Se borrarán tu cuenta, tus datos en la nube y tus publicaciones. Tus proyectos de este dispositivo se conservan. Escribe ELIMINAR (o DELETE) para confirmar.', peligro: true, ok: 'Eliminar',
              campos: [{ id: 'x', label: 'Confirmación' }, ...(conClave ? [{ id: 'k', label: 'Contraseña', tipo: 'password' }] : [])] });
            if (r && ['ELIMINAR', 'DELETE'].includes(r.x.trim().toUpperCase())) { await borrar(r.k); app.toast(t('Cuenta eliminada')); }
          }
        } catch (x) { aviso(x); }
      };
      el.addEventListener('click', click); return () => el.removeEventListener('click', click);
    }

    /* ---------- Arranque ---------- */
    app.guard = ctx => {
      if (esperando) return null;
      if (!modo && ctx.name !== 'login' && ctx.name !== 'legal') return 'login';
      if (modo && ctx.name === 'login') return 'inicio';
      return null;
    };
    if (await datos.localOnly()) { modo = 'invitado'; emitir(); }
    else if (datos.setting('sesion')) {                                          // tenía sesión: se restaura sin parpadeo de login
      esperando = true;
      nube().catch(() => { esperando = false; modo = 'invitado'; emitir(); app.toast(t('Sin conexión: trabajas en modo local')); app.render(); });
    }
    return { usuario: () => user, modo: () => modo, invitado, loginGoogle, correo, olvido, salir, exportar, borrar, alEliminar: fn => ganchos.push(fn), _login: login, _perfil: perfil };
  },
  routes: { login: (el, ctx, app) => app.use('cuenta')._login?.(el), perfil: (el, ctx, app) => app.use('cuenta')._perfil?.(el) }
};
