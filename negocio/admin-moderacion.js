/**
 * negocio/admin-moderacion.js — PANEL DE MODERACIÓN (solo administradores)
 * Absorbe (esta fase): Moderacion.js y la parte de denuncias de Admin.js. Pendiente: analítica y soporte.
 * Pantalla: #/admin con tres pestañas:
 *   Denuncias           — lo que ha denunciado la gente, con el contenido denunciado al lado. Acciones: ver · eliminar contenido · suspender al autor · descartar.
 *   Contenido reciente  — lo último publicado en muro, foro y biblioteca, para revisar sin esperar denuncias.
 *   Suspendidos         — cuentas bloqueadas, con botón para levantar la suspensión.
 *   Comentarios         — lo que envía la gente desde «Enviar comentarios» (ayuda/comentarios.js): marcar visto o resuelto, o borrar.
 * Quién es administrador: lo decide Firebase con un reclamo (custom claim) "admin": true en tu cuenta (servidor/set-admin.js). La interfaz solo lo OCULTA
 *   para los demás; lo que lo impide de verdad son las reglas de Firestore (servidor/firestore.rules): leer denuncias, borrar contenido ajeno y suspender.
 * Suspender = crear bans/{uid}. Una cuenta suspendida no puede publicar, comentar, dar like ni denunciar (las reglas lo comprueban); puede seguir leyendo y usando el editor.
 * El panel está solo en español (lo usa el responsable del servicio).
 * API (app.use('moderacion')): esAdmin() denuncias() recientes() comentarios() estadoComentario(id,estado) borrarComentario(id) eliminarContenido(denuncia) descartar(id) suspender(uid,motivo) suspendidos() levantar(uid) suspendido(uid)
 */
import { esc } from '../main.js';
export const COLS = ['wall', 'forum', 'library'], NOM = { wall: 'Muro', forum: 'Foro', library: 'Biblioteca' };
/** 'wall/abc' -> { col:'wall', id:'abc' }; null si no es una referencia válida */
export const parseRef = ref => { const [col, id] = String(ref || '').split('/'); return COLS.includes(col) && id ? { col, id } : null; };
const corto = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }, fecha = ts => new Date(Number(ts) || 0).toLocaleString();

export default {
  name: 'moderacion', deps: ['datos', 'muroforo'],
  init(app) {
    const datos = app.use('datos'), mf = () => app.use('muroforo'), ui = () => (app.has('ui') ? app.use('ui') : null), ico = n => (ui() ? ui().ico(n) : '');
    const yo = () => (app.has('cuenta') ? app.use('cuenta').usuario() : null), esAdmin = () => !!yo()?.admin;
    const fb = () => datos.firebase(true);
    async function denuncias() {
      const { f, db } = await fb(), s = await f.getDocs(f.query(f.collection(db, 'reports'), f.orderBy('ts', 'desc'), f.limit(50))), out = [];
      for (const d of s.docs) { const r = { id: d.id, ...d.data() }, ref = parseRef(r.ref); let post = null; if (ref) { const p = await f.getDoc(f.doc(db, ref.col, ref.id)); if (p.exists()) post = { ...ref, ...p.data() }; } out.push({ ...r, ref, post }); }
      return out;
    }
    async function recientes() {
      const { f, db } = await fb(), r = await Promise.all(COLS.map(async col => (await f.getDocs(f.query(f.collection(db, col), f.orderBy('ts', 'desc'), f.limit(10)))).docs.map(d => ({ col, id: d.id, ...d.data() }))));
      return r.flat().sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0)).slice(0, 20);
    }
    async function descartar(id) { const { f, db } = await fb(); await f.deleteDoc(f.doc(db, 'reports', id)); }
    /** Borra la publicación (con sus comentarios y likes) y todas las denuncias que apuntan a ella. */
    async function eliminarContenido({ col, id }) {
      await mf().borrarPost(col, { id }); const { f, db } = await fb(), s = await f.getDocs(f.query(f.collection(db, 'reports'), f.where('ref', '==', `${col}/${id}`)));
      for (const d of s.docs) await f.deleteDoc(d.ref);
    }
    async function comentarios() { const { f, db } = await fb(), s = await f.getDocs(f.query(f.collection(db, 'feedback'), f.orderBy('ts', 'desc'), f.limit(50))); return s.docs.map(d => ({ id: d.id, ...d.data() })); }
    async function estadoComentario(id, estado) { const { f, db } = await fb(); await f.updateDoc(f.doc(db, 'feedback', id), { estado }); }
    async function borrarComentario(id) { const { f, db } = await fb(); await f.deleteDoc(f.doc(db, 'feedback', id)); }
    async function suspender(uid, motivo) { const { f, db } = await fb(); await f.setDoc(f.doc(db, 'bans', uid), { reason: String(motivo || '').trim().slice(0, 200) || 'Sin motivo', ts: Date.now(), by: yo().uid }); }
    async function suspendidos() { const { f, db } = await fb(), s = await f.getDocs(f.query(f.collection(db, 'bans'), f.limit(100))); return s.docs.map(d => ({ uid: d.id, ...d.data() })); }
    async function levantar(uid) { const { f, db } = await fb(); await f.deleteDoc(f.doc(db, 'bans', uid)); }
    async function suspendido(uid) { const { f, db } = await fb(); return (await f.getDoc(f.doc(db, 'bans', uid))).exists(); }

    function pantalla(el) {
      if (!esAdmin()) { el.innerHTML = `<section class="home"><h1>Moderación</h1><p class="sub">Acceso restringido a administradores.</p><a class="btn" href="#/inicio">Volver al inicio</a></section>`; return; }
      let pes = 'd', datosPes = [], vivo = true, cargando = true, error = false;
      const contenido = p => p ? `<a class="mod-post" href="#/social/post/${esc(p.col)}/${esc(p.id)}"><b>${esc(p.title)}</b><small>${esc(NOM[p.col])} · ${esc(p.name)} · ${esc(fecha(p.ts))}</small>${p.desc ? `<span>${esc(corto(p.desc, 160))}</span>` : ''}${p.code ? `<pre class="codigo">${esc(corto(p.code, 200))}</pre>` : ''}</a>` : '<p class="sub">El contenido ya no existe.</p>';
      const fila = x => {
        if (pes === 'd') return `<article class="post" data-id="${esc(x.id)}"><header><b>Denuncia</b><small>${esc(fecha(x.ts))} · de ${esc(corto(x.uid, 10))}</small></header><p class="desc"><b>Motivo:</b> ${esc(x.reason)}</p>${contenido(x.post)}
          <footer class="rec-acc">${x.post ? `<button class="btn btn-peligro" data-a="elim">Eliminar contenido</button><button class="btn" data-a="susp" data-u="${esc(x.post.uid)}">Suspender autor</button>` : ''}<button class="btn" data-a="desc">Descartar denuncia</button></footer></article>`;
        if (pes === 'c') return `<article class="post" data-id="${esc(x.id)}"><header><b>${esc({ bug: 'Problema', idea: 'Idea', otro: 'Otro' }[x.tipo] || x.tipo)}</b><span class="chip ${x.estado === 'nuevo' ? 'on' : ''}">${esc(x.estado)}</span><small>${esc(fecha(x.ts))} · ${esc(x.name || corto(x.uid, 10))}</small></header><p class="desc">${esc(x.texto)}</p>${x.correo ? `<small class="tags">Responder a: ${esc(x.correo)}</small>` : ''}${x.tec ? `<details><summary>Datos técnicos</summary><pre class="codigo">${esc(Object.entries(x.tec).map(([k, v]) => `${k}: ${v}`).join('\n'))}</pre></details>` : ''}<footer class="rec-acc"><button class="btn" data-a="cv">Visto</button><button class="btn" data-a="cr">Resuelto</button><button class="btn btn-peligro" data-a="cd">Eliminar</button></footer></article>`;
        if (pes === 'r') return `<article class="post" data-id="${esc(x.id)}" data-col="${esc(x.col)}">${contenido(x)}<footer class="rec-acc"><button class="btn btn-peligro" data-a="elim2">Eliminar</button><button class="btn" data-a="susp" data-u="${esc(x.uid)}">Suspender autor</button></footer></article>`;
        return `<article class="post"><header><b>${esc(x.uid)}</b><small>${esc(fecha(x.ts))}</small></header><p class="desc">${esc(x.reason)}</p><footer class="rec-acc"><button class="btn" data-a="lev" data-u="${esc(x.uid)}">Levantar suspensión</button></footer></article>`;
      };
      const pinta = () => {
        const tab = (k, n) => `<button class="chip ${pes === k ? 'on' : ''}" data-tab="${k}">${n}</button>`;
        el.innerHTML = `<section class="soc"><header class="soc-cab"><h1>Moderación</h1><nav class="ins-tabs">${tab('d', 'Denuncias')}${tab('r', 'Contenido reciente')}${tab('s', 'Suspendidos')}${tab('c', 'Comentarios')}</nav></header>
          <div class="soc-lista">${error ? '<p class="vacio">No se pudo cargar (¿faltan las reglas o el índice?).</p>' : cargando ? '<p class="vacio">Cargando…</p>' : datosPes.map(fila).join('') || '<p class="vacio">No hay nada pendiente.</p>'}</div></section>`;
      };
      const carga = async () => { cargando = true; error = false; pinta(); try { datosPes = pes === 'd' ? await denuncias() : pes === 'r' ? await recientes() : pes === 'c' ? await comentarios() : await suspendidos(); } catch (e) { console.warn('[moderacion]', e); error = true; } cargando = false; if (vivo) pinta(); };
      const click = async e => {
        const b = e.target.closest('button'); if (!b) return; const card = b.closest('.post'), x = card && datosPes.find(i => i.id === card.dataset.id), d = b.dataset;
        try {
          if (d.tab) { pes = d.tab; datosPes = []; carga(); }
          else if (d.a === 'desc' && x) { await descartar(x.id); app.toast('Denuncia descartada'); carga(); }
          else if ((d.a === 'elim' || d.a === 'elim2') && await ui()?.confirmar('¿Eliminar esta publicación con sus comentarios y likes?', 'Eliminar', true)) { await eliminarContenido(d.a === 'elim' ? x.post : x); app.toast('Contenido eliminado'); carga(); }
          else if (d.a === 'susp') { const r = await ui()?.dialogo({ titulo: 'Suspender cuenta', texto: 'No podrá publicar, comentar ni dar like.', campos: [{ id: 'm', label: 'Motivo' }], ok: 'Suspender', peligro: true }); if (r) { await suspender(d.u, r.m); app.toast('Cuenta suspendida'); } }
          else if (d.a === 'cv' && x) { await estadoComentario(x.id, 'visto'); carga(); }
          else if (d.a === 'cr' && x) { await estadoComentario(x.id, 'resuelto'); carga(); }
          else if (d.a === 'cd' && x && await ui()?.confirmar('¿Eliminar este comentario?', 'Eliminar', true)) { await borrarComentario(x.id); app.toast('Comentario eliminado'); carga(); }
          else if (d.a === 'lev') { await levantar(d.u); app.toast('Suspensión levantada'); carga(); }
        } catch (x2) { app.toast('Error: ' + (x2.code || x2.message)); }
      };
      pinta(); carga(); el.addEventListener('click', click); return () => { vivo = false; el.removeEventListener('click', click); };
    }
    return { comentarios, estadoComentario, borrarComentario, esAdmin, denuncias, recientes, eliminarContenido, descartar, suspender, suspendidos, levantar, suspendido, _admin: pantalla };
  },
  routes: { admin: (el, ctx, app) => app.use('moderacion')._admin(el) }
};
