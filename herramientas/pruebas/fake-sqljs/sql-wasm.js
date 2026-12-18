/* SQL.JS FALSO solo para las pruebas. NO es SQLite: imita la API de sql.js que usa NoduStudio (initSqlJs, Database, prepare/step/get/free/run, exec, export,
   getRowsModified) con un mini-motor de pocas sentencias: CREATE TABLE t(a,b) · INSERT INTO t VALUES (1,'x'),(2,'y') · SELECT * FROM t · SELECT 5 [AS x] ·
   y lo imprescindible de sqlite_master/PRAGMA table_info para .tables, .schema y .columns. Las «bases» se guardan como cabecera «SQLite format 3\0» + JSON. */
self.initSqlJs = async function (o) {
  function Database(bytes) {
    this.t = {}; this.mod = 0;
    if (bytes) { let j; try { j = JSON.parse(new TextDecoder().decode(bytes.slice(16))); } catch (e) { throw new Error('file is not a database'); } this.t = j; }
  }
  Database.prototype.exec = function () {};
  Database.prototype.getRowsModified = function () { return this.mod; };
  Database.prototype.export = function () { const h = new TextEncoder().encode('SQLite format 3\0'), j = new TextEncoder().encode(JSON.stringify(this.t)), b = new Uint8Array(h.length + j.length); b.set(h); b.set(j, h.length); return b; };
  Database.prototype.prepare = function (sql) {
    const db = this, q = sql.trim().replace(/\s+/g, ' ');
    const sin = () => ({ getColumnNames: () => [], step: () => false, get: () => [], free() {}, run() {} });
    const con = (cols, filas) => { let i = 0; return { getColumnNames: () => cols, step: () => i < filas.length, get() { return filas[i++]; }, free() {}, run() {} }; };
    let m;
    if (/^(pragma|begin|commit|rollback)\b/i.test(q) && !/^pragma table_info/i.test(q)) return sin();
    if ((m = /^create table (\w+) ?\(([^)]*)\)$/i.exec(q))) { db.t[m[1]] = { cols: m[2].split(',').map(x => x.trim().split(' ')[0]), rows: [], sql: 'CREATE TABLE ' + m[1] + '(' + m[2] + ')' }; db.mod = 0; return sin(); }
    if ((m = /^insert into (\w+) values (.+)$/i.exec(q))) {
      const t = db.t[m[1]]; if (!t) throw new Error('no such table: ' + m[1]); let n = 0;
      for (const tp of m[2].matchAll(/\(([^)]*)\)/g)) { t.rows.push(tp[1].split(',').map(v => { v = v.trim(); return /^'.*'$/.test(v) ? v.slice(1, -1) : isNaN(+v) ? v : +v; })); n++; }
      return { getColumnNames: () => [], step() { db.mod = n; return false; }, get: () => [], free() {}, run() {} };
    }
    if ((m = /^select \* from (\w+)( order by \w+)?$/i.exec(q))) { const t = db.t[m[1]]; if (!t) throw new Error('no such table: ' + m[1]); return con(t.cols, t.rows.slice()); }
    if ((m = /^select (\d+)(?: as (\w+))?$/i.exec(q))) return con([m[2] || m[1]], [[+m[1]]]);
    if (/from sqlite_master/i.test(q) && /AS tabla/i.test(q)) return con(['tabla', 'tipo'], Object.keys(db.t).sort().map(k => [k, 'table']));
    if (/from sqlite_master/i.test(q)) { const n = /name = '([^']+)'/.exec(q); return con(['sql'], Object.keys(db.t).filter(k => !n || k === n[1]).sort().map(k => [db.t[k].sql])); }
    if ((m = /^pragma table_info\("([^"]+)"\)$/i.exec(q))) { const t = db.t[m[1]]; if (!t) return con(['cid', 'name', 'type', 'notnull', 'dflt_value', 'pk'], []); return con(['cid', 'name', 'type', 'notnull', 'dflt_value', 'pk'], t.cols.map((c, i) => [i, c, '', 0, null, 0])); }
    throw new Error('near "' + q.split(' ')[0] + '": syntax error');
  };
  return { Database: Database };
};
