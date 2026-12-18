/**
 * plataforma/datos.js — CAPA DE DATOS
 *
 * Absorbe: Localstoraje.js, Offline.js, Sincronizador firebase.js, Firebase.js
 *
 * REGLA DE ORO: el trabajo se guarda SIEMPRE en el dispositivo (IndexedDB) y a la nube
 * solo cuando el usuario guarda o sincroniza. Nunca una llamada a Firebase por pulsación.
 *
 * Documento local:  { id, name, text, p (proyecto), ts (última edición), dirty, synced (ts que tenía la nube en la última sincronización), deleted? }
 * Nube (Firestore): users/{uid}/docs/{id}  -> { name, text, p, ts, deleted? }
 *   - Las reglas actuales (users/{uid}/**) ya lo cubren: solo el dueño lee y escribe.
 * Conflictos: NUNCA se pisan cambios pendientes. Si un documento tiene cambios locales sin subir y la nube cambió desde la última sincronización
 *   (otro dispositivo), lo local se conserva y la versión de la nube se guarda como copia «nombre (conflicto).ext» (evento datos:conflicto). Ver pull().
 *   Borrar = marca (deleted) para que otros dispositivos se enteren; si se editó en otro sitio después, gana la edición.
 *
 * API (app.use('datos')):
 *   save(doc) · saveSoon(doc,ms) · get(id) · list() · remove(id)
 *   setting(k,def) · setSetting(k,v) · kvGet(k,def) · kvSet(k,v) · kvDel(k)   (almacén local genérico, no se sincroniza)
 *   push() · pull() · sync() · status() · localOnly(bool?) · firebase() · estimate()
 *
 * Eventos (app.bus): datos:dirty {id} · datos:saved {id} · datos:pulled {ids} · datos:pushed {n} · datos:conflicto {id,copia,name} · datos:online bool
 * Escucha: auth:user (lo emite cuenta.js al iniciar o cerrar sesión).
 */
const FBC = { // Configuración PÚBLICA de Firebase (no es secreta: se protege con las reglas y dominios autorizados)
  apiKey: 'AIzaSyC2Bavc1X5BKHoEOOY4EEMXkflS1jNxpWs', authDomain: 'compilador-a4ec1.firebaseapp.com', projectId: 'compilador-a4ec1',
  storageBucket: 'compilador-a4ec1.firebasestorage.app', messagingSenderId: '853625777261', appId: '1:853625777261:web:3026f49ce940a196f1a364'
};
const SDK = 'https://www.gstatic.com/firebasejs/13.0.0/', MAX_TEXT = 9e5, LOTE = 400; // Firestore: 1 MB por documento y 500 por lote

/* ---------- Almacén local: IndexedDB con respaldo en memoria (Safari privado, pruebas) ---------- */
function makeLocal() {
  let db = null; const mem = { kv: new Map(), docs: new Map() };
  const ready = new Promise(ok => {
    try {
      const q = indexedDB.open('godsuite', 1);
      q.onupgradeneeded = () => { q.result.createObjectStore('kv'); q.result.createObjectStore('docs', { keyPath: 'id' }); };
      q.onsuccess = () => { db = q.result; ok(); }; q.onerror = q.onblocked = () => ok();
      setTimeout(ok, 3000);                                              // si el navegador no responde, se trabaja en memoria
    } catch (e) { ok(); }
  });
  const tx = (s, m, f) => new Promise((ok, ko) => { const t = db.transaction(s, m), r = f(t.objectStore(s)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => ko(t.error); });
  return {
    async get(s, k) { await ready; return db ? tx(s, 'readonly', o => o.get(k)) : mem[s].get(k); },
    async put(s, v, k) { await ready; if (db) return tx(s, 'readwrite', o => (s === 'kv' ? o.put(v, k) : o.put(v))); s === 'kv' ? mem.kv.set(k, v) : mem.docs.set(v.id, v); },
    async del(s, k) { await ready; if (db) return tx(s, 'readwrite', o => o.delete(k)); mem[s].delete(k); },
    async all(s) { await ready; return db ? tx(s, 'readonly', o => o.getAll()) : [...mem[s].values()]; }
  };
}

export default {
  name: 'datos', deps: [],
  init(app) {
    const local = makeLocal(), bus = app.bus, timers = new Map();
    let user = null, fb = null, fbStub = null, solo = false, ajustes = {};

    const ready = (async () => { solo = !!(await local.get('kv', 'soloLocal')); ajustes = (await local.get('kv', 'ajustes')) || {}; })();

    /* ---------- Documentos ---------- */
    async function save(doc) {
      await ready;
      if (!doc.id) throw new Error('save: falta id');
      const prev = await local.get('docs', doc.id), d = { name: 'sin-nombre', text: '', p: '', ...doc, synced: prev?.synced ?? doc.synced, ts: Date.now(), dirty: true };   // 'synced' se conserva siempre del guardado anterior
      await local.put('docs', d); bus.emit('datos:saved', { id: d.id }); bus.emit('datos:dirty', { id: d.id }); return d;
    }
    function saveSoon(doc, ms = 600) { clearTimeout(timers.get(doc.id)); timers.set(doc.id, setTimeout(() => save(doc).catch(e => bus.emit('error', { error: e })), ms)); }
    async function get(id) { await ready; const d = await local.get('docs', id); return d && !d.deleted ? d : undefined; }
    async function list() { await ready; return (await local.all('docs')).filter(d => !d.deleted).sort((a, b) => b.ts - a.ts); }
    async function remove(id) { await ready; const d = await local.get('docs', id); if (!d) return; await local.put('docs', { id, deleted: true, ts: Date.now(), dirty: true, synced: d.synced }); bus.emit('datos:dirty', { id }); }

    /* ---------- Ajustes (un solo objeto) ---------- */
    const setting = (k, def) => (k in ajustes ? ajustes[k] : def);
    async function setSetting(k, v) { await ready; ajustes[k] = v; await local.put('kv', ajustes, 'ajustes'); }

    /* ---------- Almacén local genérico (otros módulos: historial de versiones, etc.) ---------- */
    const kvGet = async (k, def) => { await ready; const v = await local.get('kv', 'x:' + k); return v === undefined ? def : v; };
    const kvSet = async (k, v) => { await ready; await local.put('kv', v, 'x:' + k); };
    const kvDel = async k => { await ready; await local.del('kv', 'x:' + k); };

    /* ---------- Modo solo local: sin Firebase, sin login ---------- */
    async function localOnly(v) { await ready; if (v === undefined) return solo; solo = !!v; await local.put('kv', solo, 'soloLocal'); return solo; }

    /* ---------- Firebase: se carga solo cuando hace falta ---------- */
    async function firebase(forzar = false) {          // forzar: leer lo público (muro, foro) aunque estés en modo sin cuenta
      if (fbStub) return fbStub; if (solo && !forzar) throw new Error('modo-local');
      if (!fb) fb = (async () => {
        const [a, u, f] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(n => import(SDK + n)));
        const appFb = a.initializeApp(FBC); let db; try { db = f.initializeFirestore(appFb, { localCache: f.persistentLocalCache() }); } catch (e) { db = f.getFirestore(appFb); }
        return { a, u, f, db, auth: u.getAuth(appFb) };
      })();
      return fb;
    }

    /* ---------- Sincronización ---------- */
    const puede = () => (user ? (navigator.onLine === false ? 'sin-conexion' : solo ? 'modo-local' : null) : 'sin-sesion');
    /** Se sube lo pendiente. Se usa siempre DESPUÉS de pull() (sync y push lo hacen), para no pisar lo que otro dispositivo haya cambiado. */
    async function subir() {
      await ready; const motivo = puede(); if (motivo) return { ok: false, motivo };
      const sucios = (await local.all('docs')).filter(d => d.dirty), saltados = [], F = await firebase(), { f, db } = F; let n = 0;
      for (let i = 0; i < sucios.length; i += LOTE) {
        const trozo = sucios.slice(i, i + LOTE).filter(d => d.deleted || (d.text || '').length <= MAX_TEXT || (saltados.push(d.id), false)), b = f.writeBatch(db);
        for (const d of trozo) b.set(f.doc(db, 'users', user.uid, 'docs', String(d.id)), d.deleted ? { deleted: true, ts: d.ts } : { name: d.name, text: d.text, p: d.p || '', ts: d.ts });
        if (trozo.length) await b.commit();
        for (const d of trozo) { if (d.deleted) await local.del('docs', d.id); else await local.put('docs', { ...d, dirty: false, synced: d.ts }); n++; }
      }
      bus.emit('datos:pushed', { n }); return { ok: true, n, saltados };
    }
    /** Nombre de la copia que guarda la versión de la nube cuando hay conflicto: 'app.js' -> 'app (conflicto).js' */
    const nombreCopia = (nombre, existentes) => {
      const m = String(nombre || 'archivo').match(/^(.*?)(\.[^./]+)?$/), base = m[1] || 'archivo', e = m[2] || '', tomado = x => existentes.some(q => q.toLowerCase() === x.toLowerCase()); let s = `${base} (conflicto)${e}`, i = 2;
      while (tomado(s)) s = `${base} (conflicto ${i++})${e}`; return s;
    };
    async function idLibre() { let i = Date.now(); while (await local.get('docs', i)) i++; return i; }
    /**
     * Baja los cambios de la nube SIN perder nada:
     *  - documento local limpio y la nube más nueva  -> se actualiza.
     *  - documento local con cambios pendientes (dirty):
     *      · la nube no ha cambiado desde la última sincronización (r.ts <= synced) -> se deja; lo mío sube después.
     *      · la nube SÍ cambió (otro dispositivo): CONFLICTO -> lo mío se queda y la versión de la nube se guarda como copia «nombre (conflicto).ext».
     *      · mismo contenido -> no hay conflicto.
     *      · borrado en un sitio y editado en el otro -> gana la edición (nunca se pierde texto).
     * 'synced' = fecha (ts) que tenía la nube la última vez que sincronizamos este documento.
     */
    async function pull() {
      await ready; const motivo = puede(); if (motivo) return { ok: false, motivo };
      const { f, db } = await firebase(), snap = await f.getDocs(f.collection(db, 'users', user.uid, 'docs')), ids = [], conflictos = [];
      for (const s of snap.docs) {
        const r = s.data(), id = isNaN(+s.id) ? s.id : +s.id, l = await local.get('docs', id);
        if (l && l.dirty) {
          const base = l.synced ?? l.ts;                                   // documentos anteriores a este arreglo no tienen 'synced': se usa su última edición (lo más prudente)
          if (r.ts <= base) continue;
          if (l.deleted) { if (r.deleted) await local.del('docs', id); else await local.put('docs', { id, name: r.name, text: r.text, p: r.p || '', ts: r.ts, dirty: false, synced: r.ts }); ids.push(id); continue; }   // la borré aquí pero la editaron allí: gana la edición
          if (r.deleted) { await local.put('docs', { ...l, synced: r.ts }); continue; }                     // la borraron allí pero la edité aquí: gana lo mío
          if (r.text === l.text) { await local.put('docs', { ...l, synced: r.ts, dirty: r.name !== l.name }); continue; }
          const copia = await idLibre(), nombre = nombreCopia(r.name || l.name, (await local.all('docs')).filter(d => !d.deleted).map(d => d.name));
          await local.put('docs', { id: copia, name: nombre, text: r.text, p: r.p || '', ts: Date.now(), dirty: true }); await local.put('docs', { ...l, synced: r.ts });
          conflictos.push({ id, copia, name: nombre }); bus.emit('datos:conflicto', { id, copia, name: nombre }); ids.push(copia); continue;
        }
        if (l && l.ts >= r.ts) continue;                                   // lo local es igual o más nuevo
        if (r.deleted) { if (l) { await local.del('docs', id); ids.push(id); } continue; }
        await local.put('docs', { id, name: r.name, text: r.text, p: r.p || '', ts: r.ts, dirty: false, synced: r.ts }); ids.push(id);
      }
      if (ids.length) bus.emit('datos:pulled', { ids }); return { ok: true, ids, conflictos };
    }
    async function push() { const a = await pull(); if (!a.ok) return a; return { ...(await subir()), conflictos: a.conflictos }; }
    async function sync() { const a = await pull(); if (!a.ok) return a; const b = await subir(); return { ok: b.ok, pulled: a.ids, pushed: b.n, saltados: b.saltados, motivo: b.motivo, conflictos: a.conflictos }; }
    async function status() { await ready; return { online: navigator.onLine !== false, sesion: !!user, soloLocal: solo, pendientes: (await local.all('docs')).filter(d => d.dirty).length }; }
    async function estimate() { try { return await navigator.storage.estimate(); } catch (e) { return null; } }

    bus.on('auth:user', u => { user = u ? { uid: u.uid } : null; if (user) pull().catch(e => bus.emit('error', { error: e })); });  // al entrar solo se LEE; subir es manual
    if (typeof window !== 'undefined') {
      addEventListener('online', () => bus.emit('datos:online', true)); addEventListener('offline', () => bus.emit('datos:online', false));
      navigator.storage?.persist?.();                                       // pide que el navegador no borre los datos
    }
    return { save, saveSoon, get, list, remove, setting, setSetting, kvGet, kvSet, kvDel, localOnly, firebase, push, pull, sync, status, estimate, _test: { setFirebase: s => { fbStub = s; }, putRaw: d => local.put('docs', d) } };
  }
};
