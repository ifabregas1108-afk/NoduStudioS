/**
 * comunidad/muro-foro.js — MURO Y FORO
 * Absorbe: Muro.js, Foro.js (y el perfil público mínimo: nombre de quien publica). Pendiente: perfil público completo, seguir, mensajes.
 * Pantallas: #/social (muro) · #/social/foro · #/social/post/COL/ID (publicación con sus comentarios) · #/publicaciones (las tuyas)
 * Datos (ver servidor/LEEME.md): wall|forum/{id} {uid,name,title,desc,ts,likes,comments,code?,lang?,cat?}
 *   + likes/{uid} {owner,name,ts} + comments/{id} {uid,name,text,owner,ts}; "owner" = dueño de la publicación (para la campanita).
 * Quién puede qué: leer, cualquiera (también sin cuenta). Publicar, comentar y dar like: con sesión y correo verificado.
 * Antes de la primera acción crea tu perfil público (profiles/{uid}); las reglas exigen que tu nombre coincida con él.
 * La biblioteca de la comunidad (colección library) reutiliza publicar, likes, comentarios y el detalle de esta pantalla.
 * API (app.use('muroforo')): aviso listar publicar meGusta alternarLike comentarios comentar borrarComentario borrarPost denunciar
 * Seguridad: todo lo que viene de la base de datos se escapa con esc() (también las categorías); el código se pinta con lenguajes.resaltar.
 */
import { esc } from '../main.js';
export const COLS = { wall: 'Muro', forum: 'Foro', library: 'Biblioteca' };   // library: solo pantalla de detalle (la lista la pinta biblioteca/recursos.js)
export const CATS = ['Pregunta', 'Idea', 'Ayuda', 'Proyecto', 'Otro'], CATS_LIB = ['Utilidad', 'Plantilla', 'Script', 'Ejemplo', 'Estilo', 'Otro'];
const PAG = 15;
export const nombrePublico = u => String(u?.nombre || u?.email?.split('@')[0] || 'Anónimo').replace(/[<>]/g, '').trim().slice(0, 30) || 'Anónimo';
export const corto = (s, n, lineas = 99) => { s = String(s || ''); const l = s.split('\n').slice(0, lineas).join('\n'); return l.length > n || l.length < s.length ? l.slice(0, n).trimEnd() + '…' : l; };
export const slug = s => String(s || 'codigo').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'codigo';
/** Valida el formulario con los mismos límites que firestore.rules. Devuelve { datos } o { error }. */
export function validarPost(f, col, langs = []) {
  const title = String(f.title || '').trim(), desc = String(f.desc || '').trim(), code = String(f.code || '');
  if (!title || title.length > 100 || desc.length > 3000 || code.length > 20000) return { error: 'Revisa el título (1–100), la descripción (máx. 3000) y el código (máx. 20.000)' };
  const d = { title, desc, ts: Date.now(), likes: 0 };
  if (code.trim()) { d.code = code; d.lang = langs.includes(f.lang) ? f.lang : 'txt'; }
  if (col === 'forum') d.cat = CATS.includes(f.cat) ? f.cat : 'Otro';
  if (col === 'library') { d.cat = CATS_LIB.includes(f.cat) ? f.cat : 'Otro'; const tg = String(f.tags || '').replace(/[<>&"']/g, '').trim().slice(0, 80); if (tg) d.tags = tg; }
  return { datos: d };
}
const num = v => Number(v) || 0, fecha = ts => new Date(num(ts)).toLocaleString();

export default {
  name: 'muroforo', deps: ['datos', 'lenguajes'],
  init(app) {
    const datos = app.use('datos'), L = app.use('lenguajes'), bus = app.bus;
    const t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ui = () => (app.has('ui') ? app.use('ui') : null), ico = n => (ui() ? ui().ico(n) : '');
    const cuenta = () => (app.has('cuenta') ? app.use('cuenta') : null), yo = () => cuenta()?.usuario(), arch = () => (app.has('archivos') ? app.use('archivos') : null);
    let F = null; const fb = async () => F || (F = await datos.firebase(true));   // true: se puede LEER sin cuenta
    const falla = c => Object.assign(new Error(c), { code: c });
    const requiere = () => { const u = yo(); if (!u) throw falla('login'); if (!u.verificado) throw falla('verificar'); return u; };
    async function perfil(u) { const { f, db } = await fb(), r = f.doc(db, 'profiles', u.uid), n = nombrePublico(u), s = await f.getDoc(r); if (!s.exists() || s.data().name !== n) await f.setDoc(r, { name: n, ts: Date.now() }, { merge: true }); }

    async function listar(col, orden = 'recientes', despues = null) {
      const { f, db } = await fb(), cs = [f.orderBy(orden === 'top' ? 'likes' : 'ts', 'desc')]; if (despues) cs.push(f.startAfter(despues)); cs.push(f.limit(PAG));
      const s = await f.getDocs(f.query(f.collection(db, col), ...cs)), items = await itemsConConteo(col, s.docs.map(d => ({ id: d.id, col, ...d.data() })));
      return { items, ultimo: s.docs.at(-1) || null, hayMas: s.docs.length === PAG };
    }
    async function meGusta(col, items) {
      const u = yo(); if (!u || !items.length) return new Set(); const { f, db } = await fb();
      const r = await Promise.all(items.map(async p => { try { return (await f.getDoc(f.doc(db, col, p.id, 'likes', u.uid))).exists() ? p.id : null; } catch (e) { return null; } })); return new Set(r.filter(Boolean));
    }
    async function publicar(col, form) {
      const u = requiere(), v = validarPost(form, col, L.lista().map(l => l.id)); if (v.error) return { error: v.error };
      await perfil(u); const { f, db } = await fb(), r = await f.addDoc(f.collection(db, col), { uid: u.uid, name: nombrePublico(u), ...v.datos });
      bus.emit('social:publicado', { col, id: r.id }); return { ok: true, id: r.id };
    }
    async function alternarLike(col, p, yaLeGusta) {
      const u = requiere(); await perfil(u); const { f, db } = await fb(), rl = f.doc(db, col, p.id, 'likes', u.uid), rp = f.doc(db, col, p.id), b = f.writeBatch(db);
      if (yaLeGusta) { b.delete(rl); b.update(rp, { likes: f.increment(-1) }); } else { b.set(rl, { owner: p.uid, name: nombrePublico(u), ts: Date.now() }); b.update(rp, { likes: f.increment(1) }); }
      await b.commit(); return !yaLeGusta;
    }
    async function comentarios(col, id) { const { f, db } = await fb(), s = await f.getDocs(f.query(f.collection(db, col, id, 'comments'), f.orderBy('ts', 'asc'), f.limit(100))); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
    async function contarComentarios(col, id) { const { f, db } = await fb(), s = await f.getCountFromServer(f.collection(db, col, id, 'comments')); return s.data().count; }
    async function itemsConConteo(col, items) { return Promise.all(items.map(async p => ({ ...p, comments: await contarComentarios(col, p.id) }))); }
    async function comentar(col, p, texto) {
      const u = requiere(), x = String(texto || '').trim(); if (!x || x.length > 1000) return { error: 'Escribe un comentario' };
      await perfil(u); const { f, db } = await fb(), rc = await f.addDoc(f.collection(db, col, p.id, 'comments'), { uid: u.uid, name: nombrePublico(u), text: x, owner: p.uid, ts: Date.now() }); return { ok: true, id: rc.id };
    }
    async function borrarComentario(col, p, c) { requiere(); const { f, db } = await fb(); await f.deleteDoc(f.doc(db, col, p.id, 'comments', c.id)); }
    async function borrarPost(col, p) {
      requiere(); const { f, db } = await fb();
      for (const sub of ['comments', 'likes']) { const s = await f.getDocs(f.collection(db, col, p.id, sub)); for (let i = 0; i < s.docs.length; i += 400) { const b = f.writeBatch(db); s.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); } }
      await f.deleteDoc(f.doc(db, col, p.id)); bus.emit('social:borrado', { col, id: p.id });
    }
    async function denunciar(col, p, motivo) { const u = requiere(), m = String(motivo || '').trim().slice(0, 300); if (!m) return false; const { f, db } = await fb(); await f.addDoc(f.collection(db, 'reports'), { uid: u.uid, reason: m, ref: `${col}/${p.id}`, ts: Date.now() }); return true; }

    /* ---------- Interfaz ---------- */
    /** Devuelve { reason, ts } si tu cuenta está suspendida (bans/{uid}); si no, null. */
    async function suspension() { const u = yo(); if (!u) return null; try { const { f, db } = await fb(), s = await f.getDoc(f.doc(db, 'bans', u.uid)); return s.exists() ? s.data() : null; } catch (e) { return null; } }
    const aviso = async e => {
      if (e.code === 'login') { if (await ui()?.confirmar('Inicia sesión para participar', 'Entrar')) cuenta()?.salir(); }
      else if (e.code === 'verificar') app.toast(t('Verifica tu correo para participar'));
      else if (e.code === 'permission-denied') { const b = await suspension(); app.toast(b ? `${t('Tu cuenta está suspendida')}: ${b.reason}` : t('Sin permiso')); } else app.toast(String(e.message || e));
    };
    const tarjeta = (p, liked, detalle = false, conteo = p.comments) => `<article class="post" data-id="${esc(p.id)}"><header><b class="av-mini">${esc(String(p.name || '?')[0])}</b><div><b>${esc(p.name)}</b><small>${esc(fecha(p.ts))}</small></div>${p.cat ? `<span class="chip on">${esc(t(p.cat))}</span>` : ''}</header>
      <h3>${esc(p.title)}</h3>${p.desc ? `<p class="desc">${esc(detalle ? p.desc : corto(p.desc, 220))}</p>` : ''}${p.code ? `<pre class="codigo"><code>${L.resaltar(detalle ? p.code : corto(p.code, 400, 6), p.lang || 'txt')}</code></pre>` : ''}
      <footer><button class="ib ${liked ? 'on' : ''}" data-a="like" aria-label="Like" aria-pressed="${!!liked}">${ico('heart')}<span>${num(p.likes)}</span></button><button class="ib" data-a="abrir" aria-label="${esc(t('Comentarios'))}">${ico('chat')}<span>${num(conteo)}</span></button></footer></article>`;

    async function componer(col, hecho) {
      if (!ui()) return; try { requiere(); } catch (e) { return aviso(e); }
      const langs = L.lista(), h = ui().hoja({ titulo: 'Publicar', html: `<form class="comp"><label class="l">${esc(t('Título'))}<input class="campo" name="title" maxlength="100" required></label>
        <label class="l">${esc(t('Descripción'))}<textarea class="campo" name="desc" rows="3" maxlength="3000"></textarea></label>
        ${col === 'forum' ? `<label class="l">${esc(t('Categoría'))}<select class="campo" name="cat">${CATS.map(c => `<option value="${c}">${esc(t(c))}</option>`).join('')}</select></label>` : ''}
        <label class="l">${esc(t('Lenguaje'))}<select class="campo" name="lang">${langs.map(l => `<option value="${esc(l.id)}">${esc(l.nombre)}</option>`).join('')}</select></label>
        <label class="l">${esc(t('Código (opcional)'))}<textarea class="campo cod" name="code" rows="6" maxlength="20000" spellcheck="false"></textarea></label><p class="err" role="alert"></p><button class="btn btn-primario">${esc(t('Publicar'))}</button></form>` });
      const form = h.el.querySelector('form'); form.addEventListener('submit', async e => {
        e.preventDefault(); const b = form.querySelector('button'); b.disabled = true;
        try { const r = await publicar(col, Object.fromEntries(new FormData(form))); if (r.error) { form.querySelector('.err').textContent = t(r.error); b.disabled = false; } else { h.cerrar(); app.toast(t('Publicado')); hecho?.(); } }
        catch (x) { b.disabled = false; h.cerrar(); aviso(x); }
      });
    }

    function feed(el, col) {
      let orden = 'recientes', items = [], likes = new Set(), ultimo = null, hayMas = false, vivo = true, error = false;
      const pinta = () => {
        el.innerHTML = `<section class="soc"><header class="soc-cab"><h1>${esc(t('Social'))}</h1><nav class="ins-tabs"><a class="chip ${col === 'wall' ? 'on' : ''}" href="#/social">${esc(t('Muro'))}</a><a class="chip ${col === 'forum' ? 'on' : ''}" href="#/social/foro">${esc(t('Foro'))}</a></nav>
          <div class="soc-bar"><div class="ins-tabs"><button class="chip ${orden === 'recientes' ? 'on' : ''}" data-o="recientes">${esc(t('Recientes'))}</button><button class="chip ${orden === 'top' ? 'on' : ''}" data-o="top">${esc(t('Populares'))}</button></div><button class="btn btn-primario" data-a="nuevo">${ico('plus')}${esc(t('Publicar'))}</button></div></header>
          <div class="soc-lista">${error ? `<p class="vacio">${esc(t('No se pudo cargar'))}</p>` : items.map(p => tarjeta(p, likes.has(p.id))).join('') || `<p class="vacio">${esc(t('Aún no hay publicaciones'))}</p>`}</div>${hayMas ? `<button class="btn" data-a="mas">${esc(t('Cargar más'))}</button>` : ''}</section>`;
      };
      const carga = async (mas = false) => {
        try { const r = await listar(col, orden, mas ? ultimo : null); if (!vivo) return; const nuevos = mas ? r.items : r.items; items = mas ? [...items, ...nuevos] : nuevos; ultimo = r.ultimo; hayMas = r.hayMas; error = false;
          const g = await meGusta(col, nuevos); g.forEach(i => likes.add(i)); } catch (e) { console.warn('[social]', e); error = true; }
        if (vivo) pinta();
      };
      const click = async e => {
        const b = e.target.closest('button'), card = e.target.closest('.post'); const id = card?.dataset.id, p = items.find(x => x.id === id);
        if (b?.dataset.o) { orden = b.dataset.o; items = []; likes = new Set(); pinta(); carga(); }
        else if (b?.dataset.a === 'nuevo') componer(col, () => carga()); else if (b?.dataset.a === 'mas') carga(true);
        else if (b?.dataset.a === 'like' && p) {
          const ya = likes.has(id); ya ? likes.delete(id) : likes.add(id); p.likes = num(p.likes) + (ya ? -1 : 1); pinta();      // se pinta ya y se corrige si falla
          try { await alternarLike(col, { ...p, likes: undefined }, ya); } catch (x) { ya ? likes.add(id) : likes.delete(id); p.likes = num(p.likes) + (ya ? 1 : -1); pinta(); aviso(x); }
        } else if (card && p) app.navigate(`social/post/${col}/${id}`);
      };
      pinta(); carga(); el.addEventListener('click', click); return () => { vivo = false; el.removeEventListener('click', click); };
    }

    async function detalle(el, col, id) {
      let p = null, cms = [], totalComentarios = 0, liked = false, vivo = true;
      const volver = col === 'library' ? '#/biblioteca' : `#/social${col === 'forum' ? '/foro' : ''}`, u = () => yo(), admin = () => false;
      const pinta = () => {
        const mio = u() && p.uid === u().uid;
        el.innerHTML = `<section class="soc"><header class="soc-cab"><a class="ib" href="${volver}" aria-label="${esc(t('Volver'))}">${ico('back')}</a></header>${tarjeta(p, liked, true, totalComentarios)}
          <div class="acc-post">${p.code ? `<button class="btn" data-a="copiar">${ico('copy')}${esc(t('Copiar código'))}</button><button class="btn" data-a="guardar">${ico('file')}${esc(t('Guardar en mis archivos'))}</button>` : ''}
          ${mio || admin() ? `<button class="btn btn-peligro" data-a="borrar">${ico('trash')}${esc(t('Eliminar'))}</button>` : `<button class="btn" data-a="denunciar">${ico('flag')}${esc(t('Denunciar'))}</button>`}</div>
          <h2 class="soc-h2">${esc(t('Comentarios'))} (${totalComentarios})</h2><div class="soc-lista">${cms.map(c => `<div class="coment" data-c="${esc(c.id)}"><b>${esc(c.name)}</b> <small>${esc(fecha(c.ts))}</small><p>${esc(c.text)}</p>${u() && (c.uid === u().uid || mio) ? `<button class="ib" data-a="delc" aria-label="${esc(t('Eliminar'))}">${ico('trash')}</button>` : ''}</div>`).join('') || `<p class="vacio">${esc(t('Sin comentarios todavía'))}</p>`}</div>
          <form class="nuevo-c"><textarea class="campo" name="t" rows="2" maxlength="1000" placeholder="${esc(t('Escribe un comentario…'))}" aria-label="${esc(t('Comentar'))}"></textarea><button class="btn btn-primario">${esc(t('Comentar'))}</button></form></section>`;
      };
      const recarga = async () => {
        const { f, db } = await fb(), s = await f.getDoc(f.doc(db, col, id));
        if (s.exists()) p = { id, col, ...s.data() };
        [cms, totalComentarios] = await Promise.all([comentarios(col, id), contarComentarios(col, id)]);
        if (vivo) pinta();
      };
      try {
        const { f, db } = await fb(), s = await f.getDoc(f.doc(db, col, id)); if (!s.exists()) throw falla('no-existe');
        p = { id, col, ...s.data() };
        [cms, totalComentarios] = await Promise.all([comentarios(col, id), contarComentarios(col, id)]);
        liked = (await meGusta(col, [p])).has(id);
      }
      catch (e) { el.innerHTML = `<section class="soc"><p class="vacio">${esc(t('No se pudo cargar'))}</p><a class="btn" href="${volver}">${esc(t('Volver'))}</a></section>`; return; }
      pinta();
      const click = async e => {
        const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
        try {
          if (a === 'like') { await alternarLike(col, p, liked); liked = !liked; await recarga(); }
          else if (a === 'copiar') { await navigator.clipboard.writeText(p.code); app.toast(t('Código copiado')); }
          else if (a === 'guardar') { const ext = (L.lista().find(l => l.id === p.lang)?.ext[0]) || 'txt', d = await arch()?.nuevo({ nombre: `${slug(p.title)}.${ext}`, texto: p.code }); if (d) { app.toast(t('Guardado')); app.navigate('ide/' + d.id); } }
          else if (a === 'borrar') { if (await ui()?.confirmar('¿Eliminar esta publicación?', 'Eliminar', true)) { await borrarPost(col, p); app.navigate(col === 'library' ? 'biblioteca' : 'social' + (col === 'forum' ? '/foro' : '')); } }
          else if (a === 'denunciar') { const r = await ui()?.dialogo({ titulo: 'Denunciar', campos: [{ id: 'm', label: 'Motivo' }], ok: 'Enviar' }); if (r && await denunciar(col, p, r.m)) app.toast(t('Denuncia enviada')); }
          else if (a === 'delc') { if (await ui()?.confirmar('¿Eliminar este comentario?', 'Eliminar', true)) { await borrarComentario(col, p, { id: b.closest('.coment').dataset.c }); await recarga(); } }
        } catch (x) { aviso(x); }
      };
      const envia = async e => { e.preventDefault(); const f = e.target; try { const r = await comentar(col, p, f.t.value); if (r.error) return app.toast(t(r.error)); await recarga(); } catch (x) { aviso(x); } };
      el.addEventListener('click', click); el.addEventListener('submit', envia); return () => { vivo = false; el.removeEventListener('click', click); el.removeEventListener('submit', envia); };
    }
    /** Gancho de 'Eliminar cuenta': borra tus publicaciones (con sus comentarios y likes) del muro, foro y biblioteca. Tus comentarios en publicaciones ajenas no se pueden localizar desde el navegador. */
    async function limpiarCuenta(uid) { const { f, db } = await fb(); for (const col of Object.keys(COLS)) { const s = await f.getDocs(f.query(f.collection(db, col), f.where('uid', '==', uid))); for (const d of s.docs) await borrarPost(col, { id: d.id }); } }
    if (app.has('cuenta')) app.use('cuenta').alEliminar?.(limpiarCuenta);
    async function misPublicaciones() {
      const u = yo(); if (!u) return []; const { f, db } = await fb();
      const r = await Promise.all(Object.keys(COLS).map(async col => itemsConConteo(col, (await f.getDocs(f.query(f.collection(db, col), f.where('uid', '==', u.uid)))).docs.map(d => ({ id: d.id, col, ...d.data() })))));
      return r.flat().sort((a, b) => num(b.ts) - num(a.ts));
    }
    function mias(el) {
      let vivo = true; const cab = () => `<section class="soc"><header class="soc-cab"><h1>${esc(t('Mis publicaciones'))}</h1></header>`;
      const pinta = async () => {
        if (!yo()) { el.innerHTML = cab() + `<p class="vacio">${esc(t('Inicia sesión para ver tus publicaciones'))}</p><button class="btn btn-primario" data-a="entrar">${esc(t('Iniciar sesión o crear cuenta'))}</button></section>`; return; }
        el.innerHTML = cab() + `<p class="vacio">${esc(t('Cargando…'))}</p></section>`; let l = [];
        try { l = await misPublicaciones(); } catch (e) { if (vivo) el.innerHTML = cab() + `<p class="vacio">${esc(t('No se pudo cargar'))}</p></section>`; return; } if (!vivo) return;
        el.innerHTML = cab() + (l.length ? `<div class="soc-lista">${l.map(p => `<a class="post" href="#/social/post/${esc(p.col)}/${esc(p.id)}"><header><div><b>${esc(p.title)}</b><small>${esc(t(COLS[p.col]))} · ${esc(fecha(p.ts))}</small></div></header><footer><span class="ib">${ico('heart')}<span>${num(p.likes)}</span></span><span class="ib">${ico('chat')}<span>${num(p.comments)}</span></span></footer></a>`).join('')}</div>` : `<p class="vacio">${esc(t('Aún no has publicado nada'))}</p>`) + '</section>';
      };
      const click = e => { if (e.target.closest('[data-a=entrar]')) cuenta()?.salir(); };
      pinta(); el.addEventListener('click', click); return () => { vivo = false; el.removeEventListener('click', click); };
    }
    const social = (el, ctx) => { const [a, col, id] = ctx.params; if (a === 'post' && COLS[col] && id) return detalle(el, col, id); return feed(el, a === 'foro' ? 'forum' : 'wall'); };
    return { suspension, misPublicaciones, limpiarCuenta, aviso, listar, publicar, meGusta, alternarLike, comentarios, comentar, borrarComentario, borrarPost, denunciar, _social: social, _mias: mias };
  },
  routes: { social: (el, ctx, app) => app.use('muroforo')._social(el, ctx), publicaciones: (el, ctx, app) => app.use('muroforo')._mias(el) }
};
