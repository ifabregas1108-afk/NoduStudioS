/**
 * herramientas/firestore-falso.js — FIRESTORE Y AUTH SIMULADOS (solo para pruebas; no forma parte de la app)
 * Imita lo mínimo del SDK de Firebase que usa la app y APLICA UNA COPIA de servidor/firestore.rules, para comprobar que la app
 * escribe justo lo que las reglas aceptan. No es el emulador oficial: si cambias las reglas, cambia también aquí `puede()`.
 * Uso:  const falso = crearFalso();  datos._test.setFirebase(falso.F);  falso.entrarComo({ uid, email, nombre, verified });
 */
const COM = ['wall', 'forum', 'library'], clon = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
export function crearFalso() {
  const store = new Map(), cbs = [], cuentas = new Map(); let auth = null, siguiente = null, n = 0;
  const err = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  const seg = p => p.split('/'), nuevoId = () => 'id' + (++n), ref = (...s) => ({ path: s.join('/'), id: s.at(-1) });
  const quien = () => auth && ({ uid: auth.uid, email: auth.email, displayName: auth.nombre || '', emailVerified: !!auth.verified, getIdTokenResult: async () => ({ claims: { admin: !!auth.admin } }), providerData: [{ providerId: 'google.com' }], metadata: {} });
  const emitir = () => cbs.forEach(cb => cb(quien()));

  /* ---- copia de servidor/firestore.rules ---- */
  function puede(op, path, antes, despues, existeDespues, grupo) {
    const s = seg(path), a = auth, ver = !!(a && a.verified && !store.has('bans/' + a.uid)), yo = a && a.uid, admin = !!(a && a.admin), g = p => store.get(p);
    const nombre = () => g('profiles/' + yo)?.name, dueno = () => g(s[0] + '/' + s[1])?.uid, texto = (v, m) => typeof v === 'string' && v.length <= m, limpio = (v, m) => texto(v, m) && !/[<>&"']/.test(v);
    const solo = (o, l) => Object.keys(o).every(k => l.includes(k)), todos = (o, l) => l.every(k => k in o);
    if (s[0] === 'users') return !!a && s[1] === yo;
    if (s[0] === 'profiles') { if (op === 'get' || op === 'list') return true; if (op === 'delete') return !!a && (s[1] === yo || admin);
      return !!a && s[1] === yo && solo(despues, ['name', 'bio', 'photo', 'ts']) && typeof despues.name === 'string' && despues.name.length >= 1 && despues.name.length <= 30 && !/[<>]/.test(despues.name) && (!('bio' in despues) || texto(despues.bio, 200)); }
    if (s[0] === 'bans') { if (op === 'get') return !!a && (s[1] === yo || admin); if (op === 'list') return admin; return admin && (op === 'delete' || (solo(despues, ['reason', 'ts', 'by']) && texto(despues.reason, 200))); }
    if (s[0] === 'feedback') {
      if (op === 'create') { const t = despues.tec, okT = t === undefined || (t && typeof t === 'object' && solo(t, ['v', 'ua', 'vp', 'idioma', 'ruta', 'modo', 'standalone', 'online']) && ['v', 'idioma', 'modo', 'vp'].every(k => !(k in t) || texto(t[k], 20)) && (!('ua' in t) || texto(t.ua, 250)) && (!('ruta' in t) || texto(t.ruta, 100)) && ['standalone', 'online'].every(k => !(k in t) || typeof t[k] === 'boolean'));
        return ver && solo(despues, ['uid', 'name', 'tipo', 'texto', 'ts', 'estado', 'tec', 'correo']) && todos(despues, ['uid', 'tipo', 'texto', 'ts', 'estado']) && despues.uid === yo && ['bug', 'idea', 'otro'].includes(despues.tipo) && typeof despues.texto === 'string' && despues.texto.length > 0 && despues.texto.length <= 1500 && despues.estado === 'nuevo' && typeof despues.ts === 'number' && (!('name' in despues) || texto(despues.name, 60)) && (!('correo' in despues) || texto(despues.correo, 120)) && okT; }
      if (op === 'update') return admin && Object.keys({ ...antes, ...despues }).every(k => k === 'estado' || JSON.stringify(antes[k]) === JSON.stringify(despues[k])) && ['nuevo', 'visto', 'resuelto'].includes(despues.estado);
      return admin && ['get', 'list', 'delete'].includes(op);
    }
    if (s[0] === 'reports') return op === 'create' ? ver && despues.uid === yo && texto(despues.reason, 300) : admin && ['get', 'list', 'delete'].includes(op);
    if (!COM.includes(s[0])) return grupo ? false : false;
    if (s.length === 2) {
      if (op === 'get' || op === 'list') return true;
      const valido = d => typeof d.title === 'string' && d.title.length > 0 && d.title.length <= 100 && texto(d.desc, 3000) && (!('code' in d) || texto(d.code, 20000)) && (!('lang' in d) || limpio(d.lang, 20)) && (!('cat' in d) || limpio(d.cat, 30)) && (!('tags' in d) || limpio(d.tags, 80));
      if (op === 'create') return ver && solo(despues, ['uid', 'name', 'title', 'desc', 'ts', 'likes', 'comments', 'code', 'lang', 'cat', 'tags']) && todos(despues, ['uid', 'name', 'title', 'desc', 'likes']) && despues.uid === yo && despues.name === nombre() && despues.likes === 0 && (!('comments' in despues) || despues.comments === 0) && valido(despues);
      if (op === 'delete') return !!a && (antes.uid === yo || admin);
      const cambios = Object.keys(despues).filter(k => JSON.stringify(despues[k]) !== JSON.stringify(antes[k])), delta = c => Math.abs(despues[c] - antes[c]) === 1;
      return ver && ((antes.uid === yo && cambios.every(k => ['title', 'desc', 'code', 'lang', 'cat', 'tags'].includes(k)) && valido(despues))
        || (cambios.length === 1 && cambios[0] === 'likes' && delta('likes') && (despues.likes > antes.likes) === existeDespues(s[0] + '/' + s[1] + '/likes/' + yo)));
    }
    if (s[2] === 'likes') {
      if (op === 'get') return !!a && s[3] === yo; if (op === 'list') return !!a && (dueno() === yo || admin);
      if (op === 'create') return ver && s[3] === yo && solo(despues, ['ts', 'owner', 'name']) && todos(despues, ['owner', 'name']) && despues.owner === dueno() && despues.name === nombre();
      if (op === 'delete') return !!a && (s[3] === yo || dueno() === yo || admin); return false;
    }
    if (s[2] === 'comments') {
      if (op === 'get' || op === 'list') return true;
      if (op === 'create') return ver && solo(despues, ['uid', 'name', 'text', 'ts', 'owner']) && todos(despues, ['uid', 'name', 'text', 'owner']) && despues.uid === yo && despues.owner === dueno() && despues.name === nombre() && typeof despues.text === 'string' && despues.text.length >= 1 && despues.text.length <= 1000;
      if (op === 'delete') return !!a && (antes.uid === yo || dueno() === yo || admin); return false;
    }
    return false;
  }
  /* ---- escrituras (en lote) ---- */
  const aplica = (v, d) => { const o = { ...(v || {}) }; for (const [k, x] of Object.entries(d)) o[k] = x && x.__inc !== undefined ? (o[k] || 0) + x.__inc : x; return o; };
  async function lote(ops) {
    const fin = new Map(store); for (const o of ops) { const a = fin.get(o.path); if (o.t === 'delete') fin.delete(o.path); else if (o.t === 'update') { if (!a) throw Object.assign(new Error('not-found'), { code: 'not-found' }); fin.set(o.path, aplica(a, o.d)); } else fin.set(o.path, o.merge ? aplica(a, o.d) : aplica({}, o.d)); }
    const existe = p => fin.has(p);
    for (const o of ops) { const antes = store.get(o.path), despues = fin.get(o.path), op = o.t === 'delete' ? 'delete' : antes ? 'update' : 'create';
      if (!puede(op, o.path, clon(antes), clon(despues), existe)) throw err(); }
    fin.forEach((v, k) => store.set(k, clon(v))); [...store.keys()].filter(k => !fin.has(k)).forEach(k => store.delete(k));
  }
  const snap = (path, d) => ({ id: path.split('/').at(-1), ref: { path }, exists: () => d !== undefined, data: () => clon(d) });
  const f = {
    doc: (a, ...s) => (a && a.col && !s.length ? ref(a.path, nuevoId()) : ref(...s)), collection: (db, ...s) => ({ path: s.join('/'), col: true }), collectionGroup: (db, name) => ({ grupo: name }),
    increment: v => ({ __inc: v }), where: (c, op, v) => ({ t: 'w', c, op, v }), orderBy: (c, dir = 'asc') => ({ t: 'o', c, dir }), limit: v => ({ t: 'l', v }), startAfter: s => ({ t: 's', s }),
    query: (base, ...cs) => ({ base, cs }),
    setDoc: (r, d, o) => lote([{ t: 'set', path: r.path, d, merge: !!o?.merge }]), updateDoc: (r, d) => lote([{ t: 'update', path: r.path, d }]), deleteDoc: r => lote([{ t: 'delete', path: r.path }]),
    addDoc: async (c, d) => { const r = ref(c.path, nuevoId()); await lote([{ t: 'set', path: r.path, d }]); return r; },
    writeBatch: () => { const ops = []; return { set: (r, d, o) => ops.push({ t: 'set', path: r.path, d, merge: !!o?.merge }), update: (r, d) => ops.push({ t: 'update', path: r.path, d }), delete: r => ops.push({ t: 'delete', path: r.path }), commit: () => lote(ops) }; },
    getDoc: async r => { if (!puede('get', r.path, store.get(r.path), store.get(r.path), p => store.has(p))) throw err(); return snap(r.path, store.get(r.path)); },
    getDocs: async q => {
      const base = q.base || q, cs = q.cs || []; let docs;
      if (base.grupo) { if (!auth || !['comments', 'likes'].includes(base.grupo) || !cs.some(c => c.t === 'w' && c.c === 'owner' && c.op === '==' && c.v === auth.uid)) throw err();
        docs = [...store].filter(([k]) => seg(k).at(-2) === base.grupo); }
      else { if (!puede('list', base.path + '/_', undefined, undefined, p => store.has(p))) throw err(); const m = seg(base.path).length + 1; docs = [...store].filter(([k]) => k.startsWith(base.path + '/') && seg(k).length === m); }
      for (const c of cs.filter(c => c.t === 'w')) docs = docs.filter(([, d]) => ({ '==': d[c.c] === c.v, '>': d[c.c] > c.v, '>=': d[c.c] >= c.v, '<': d[c.c] < c.v }[c.op]));
      const o = cs.find(c => c.t === 'o'); if (o) docs.sort((a, b) => (a[1][o.c] < b[1][o.c] ? -1 : a[1][o.c] > b[1][o.c] ? 1 : 0) * (o.dir === 'desc' ? -1 : 1));
      const s = cs.find(c => c.t === 's'); if (s) { const i = docs.findIndex(([k]) => k === s.s.ref.path); docs = docs.slice(i + 1); }
      const l = cs.find(c => c.t === 'l'); if (l) docs = docs.slice(0, l.v);
      const ds = docs.map(([k, d]) => snap(k, d)); return { docs: ds, empty: !ds.length, size: ds.length };
    },
    getCountFromServer: async q => { const s = await f.getDocs(q); return { data: () => ({ count: s.size }) }; }
  };
  const u = {
    onAuthStateChanged: (a, cb) => { cbs.push(cb); cb(quien()); }, GoogleAuthProvider: class {}, EmailAuthProvider: { credential: (e, c) => ({ e, c }) },
    signInWithPopup: async () => { if (!siguiente) throw Object.assign(new Error('popup cerrado'), { code: 'auth/popup-closed-by-user' }); auth = { ...siguiente }; emitir(); },
    createUserWithEmailAndPassword: async (x, e, c) => { if (cuentas.has(e)) throw Object.assign(new Error('en uso'), { code: 'auth/email-already-in-use' }); cuentas.set(e, c); auth = { uid: 'uid-' + e, email: e, verified: false }; emitir(); return { user: quien() }; },
    signInWithEmailAndPassword: async (x, e, c) => { if (cuentas.get(e) !== c) throw Object.assign(new Error('mal'), { code: 'auth/invalid-credential' }); auth = { uid: 'uid-' + e, email: e, verified: true }; emitir(); },
    reauthenticateWithPopup: async () => {}, reauthenticateWithCredential: async (x, cr) => { if (cuentas.get(auth?.email) !== cr.c) throw Object.assign(new Error('mal'), { code: 'auth/invalid-credential' }); }, deleteUser: async () => { cuentas.delete(auth?.email); auth = null; emitir(); }, updatePassword: async (x, c) => { cuentas.set(auth.email, c); }, sendPasswordResetEmail: async () => {},
    signOut: async () => { auth = null; emitir(); }, updateProfile: async (x, v) => { if (auth) auth.nombre = v.displayName; }, sendEmailVerification: async () => {}, getRedirectResult: async () => null, signInWithRedirect: async () => {}
  };
  const db = {}; return {
    F: { u, f, db, auth: { get currentUser() { return quien(); } } }, store,
    entrarComo(x) { auth = x ? { admin: false, verified: true, ...x } : null; emitir(); }, preparar(x) { siguiente = x; }, usuario: () => auth,
    escribirComoServidor: (path, d) => store.set(path, clon(d))
  };
}
