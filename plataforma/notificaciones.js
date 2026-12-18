/**
 * plataforma/notificaciones.js — LA CAMPANITA
 * Qué hace: avisa de comentarios y likes en TUS publicaciones. Sin servidor: consulta, con la sesión iniciada, los likes y comentarios
 *   que llevan owner = tu uid (consulta de grupo; necesita los índices de servidor/firestore.indexes.json).
 * Cuándo mira: al iniciar sesión, al volver a la pestaña y cada 90 s con la app visible. Tus propias acciones no cuentan.
 * "Leídas": se guarda en este dispositivo (la marca no se comparte entre dispositivos).
 * API (app.use('notificaciones')): lista() contador() refrescar() marcarLeidas()      Evento: notif:count (número sin leer)
 * La campanita (interfaz/ui.js) muestra lista() y llama a marcarLeidas() al abrirse.
 */
const MAX = 30, CADA = 90000;
/** 'wall/abc/comments/xyz' -> 'social/post/wall/abc' */
export const rutaDe = path => { const s = String(path).split('/'); return `social/post/${s[0]}/${s[1]}`; };
export default {
  name: 'notificaciones', deps: ['datos'],
  init(app) {
    const datos = app.use('datos'), bus = app.bus, t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), yo = () => (app.has('cuenta') ? app.use('cuenta').usuario() : null);
    let items = [], visto = 0, n = 0;
    const emitir = () => { n = items.filter(i => i.ts > visto).length; bus.emit('notif:count', n); };
    const clave = u => 'notif_visto:' + u.uid;
    async function refrescar() {
      const u = yo(); if (!u) { items = []; visto = 0; emitir(); return items; }
      try {
        const { f, db } = await datos.firebase(), q = c => f.query(f.collectionGroup(db, c), f.where('owner', '==', u.uid), f.orderBy('ts', 'desc'), f.limit(20));
        const [a, b] = await Promise.all([f.getDocs(q('comments')), f.getDocs(q('likes'))]); visto = await datos.kvGet(clave(u), 0);
        const x = [...a.docs.filter(d => d.data().uid !== u.uid).map(d => ({ tipo: 'comentario', quien: d.data().name, ts: Number(d.data().ts) || 0, ruta: rutaDe(d.ref.path) })),
          ...b.docs.filter(d => d.id !== u.uid).map(d => ({ tipo: 'like', quien: d.data().name, ts: Number(d.data().ts) || 0, ruta: rutaDe(d.ref.path) }))];
        items = x.sort((p, q2) => q2.ts - p.ts).slice(0, MAX).map(i => ({ ...i, texto: `${i.quien} ${t(i.tipo === 'like' ? 'dio like a tu publicación' : 'comentó en tu publicación')}` })); emitir();
      } catch (e) { console.warn('[notificaciones]', e.message); }
      return items;
    }
    async function marcarLeidas() { const u = yo(); if (!u) return; visto = Math.max(visto, Date.now(), ...items.map(i => i.ts)); await datos.kvSet(clave(u), visto); emitir(); }
    bus.on('auth:user', u => { if (u) refrescar(); else { items = []; emitir(); } });
    if (typeof document !== 'undefined') { setInterval(() => { if (!document.hidden && yo()) refrescar(); }, CADA); document.addEventListener('visibilitychange', () => { if (!document.hidden && yo()) refrescar(); }); }
    return { lista: async () => items, contador: () => n, refrescar, marcarLeidas };
  }
};
