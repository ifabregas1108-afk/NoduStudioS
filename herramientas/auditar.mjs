/**
 * herramientas/auditar.mjs — revisa que el entramado del proyecto esté completo. No forma parte de la app.
 * Uso (desde la carpeta del proyecto):  node herramientas/auditar.mjs
 * Comprueba: imports que existen · módulos de MODULES (archivo, nombre, dependencias) · app.use() de módulos inexistentes
 *            · variables CSS usadas y definidas · archivos que enlaza index.html · lista de sw.js · claves de idiomas.
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'fs';
import { join, dirname, resolve } from 'path';
const R = process.cwd(); let err = 0, av = 0;
const E = m => { err++; console.log('✗', m); }, W = m => { av++; console.log('!', m); }, OK = m => console.log('✓', m);
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? (['herramientas', 'node_modules', '.git'].includes(f) ? [] : walk(p)) : [p]; });
const rel = f => f.replace(R + '/', '');
const js = walk(R).filter(f => f.endsWith('.js') && !f.includes('/i18n/') && !f.endsWith('sw.js'));
for (const f of js) for (const m of readFileSync(f, 'utf8').matchAll(/^\s*import\s[^'"\n]*['"]([^'"]+)['"]/gm)) if (!existsSync(resolve(dirname(f), m[1]))) E(`${rel(f)}: import «${m[1]}» no existe`);
const main = readFileSync(join(R, 'main.js'), 'utf8'), lista = n => [...(main.match(new RegExp(`export const ${n} = \\[([\\s\\S]*?)\\n\\];`))?.[1] || '').matchAll(/\['(\w+)', '([^']+)'\]/g)].map(m => [m[1], m[2]]);
const act = lista('MODULES'), nombres = new Set(act.map(a => a[0]));
for (const [n, ruta] of act) {
  const f = resolve(R, ruta); if (!existsSync(f)) { E(`MODULES: «${n}» apunta a ${ruta}, que no existe`); continue; }
  const s = readFileSync(f, 'utf8'), nom = s.match(/name:\s*'(\w+)'/)?.[1], deps = (s.match(/deps:\s*\[([^\]]*)\]/)?.[1] || '').match(/\w+/g) || [];
  if (nom !== n) E(`${ruta}: name «${nom}» no coincide con «${n}» de MODULES`);
  for (const d of deps) if (!nombres.has(d)) E(`${ruta}: depende de «${d}», que no está en MODULES`);
}
for (const [n, ruta] of lista('PROXIMOS')) if (existsSync(resolve(R, ruta))) W(`«${n}» (${ruta}) ya existe: muévelo de PROXIMOS a MODULES`);
for (const f of js) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (/^\s*(\*|\/\/|\/\*)/.test(l)) return; for (const m of l.matchAll(/app\.use\('(\w+)'\)/g)) if (!nombres.has(m[1]) && !/has\('/.test(l)) W(`${rel(f)}:${i + 1}: app.use('${m[1]}') sin comprobar que exista`); });
const css = readFileSync(join(R, 'styles.css'), 'utf8'), usadas = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map(m => m[1])), def = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
// variables que pone el JavaScript (setProperty('--x', ...)) y que en el CSS siempre se usan con un valor de reserva: var(--x, valor)
for (const f of js) for (const m of readFileSync(f, 'utf8').matchAll(/setProperty\('(--[\w-]+)'/g)) def.add(m[1]);
for (const f of js) for (const m of readFileSync(f, 'utf8').matchAll(/'(--[\w-]+)'/g)) def.add(m[1]);
for (const v of usadas) if (!def.has(v)) E(`styles.css: usa ${v} y no está definida`);
const html = readFileSync(join(R, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:href|src)="([^":#]+)"/g)) if (!existsSync(resolve(R, m[1]))) W(`index.html enlaza «${m[1]}», que no existe todavía`);
if (existsSync(join(R, 'sw.js'))) {
  const sw = readFileSync(join(R, 'sw.js'), 'utf8'), lista = sw.match(/const ARCHIVOS = \[([\s\S]*?)\];/)?.[1] || '';
  const precache = new Set([...lista.matchAll(/'([^']+)'/g)].map(m => m[1].replace(/^\.\//, '')));
  for (const [n, ruta] of act) if (!precache.has(ruta.replace(/^\.\//, ''))) E(`sw.js no precachea ${ruta}`);
  const pendientes = [join(R, 'main.js'), ...act.map(([, ruta]) => resolve(R, ruta))], vistos = new Set();
  while (pendientes.length) {
    const f = pendientes.pop(); if (vistos.has(f) || !existsSync(f)) continue; vistos.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/^\s*import\s[^'"\n]*['"]([^'"]+\.js)['"]/gm)) {
      const destino = resolve(dirname(f), m[1]);
      if (!destino.startsWith(R + '/') || !existsSync(destino)) continue;
      const ruta = rel(destino);
      if (!precache.has(ruta)) E(`sw.js no precachea dependencia ${ruta} (importada por ${rel(f)})`);
      pendientes.push(destino);
    }
  }
  for (const c of ['en', 'fr', 'de', 'zh', 'ja', 'it', 'pt']) if (!precache.has(`interfaz/i18n/${c}.js`)) E(`sw.js no precachea interfaz/i18n/${c}.js`);
}
else W('no hay sw.js (la app no funcionará sin conexión)');
const idi = {}; for (const c of ['en', 'fr', 'de', 'zh', 'ja', 'it', 'pt']) { const p = join(R, `interfaz/i18n/${c}.js`); if (existsSync(p)) idi[c] = Object.keys((await import(p)).default).join('|'); }
new Set(Object.values(idi)).size > 1 ? E('i18n: los idiomas no tienen las mismas claves') : OK(`i18n: ${Object.keys(idi).length} idiomas con las mismas claves`);
// textos escritos en el código que no están en las traducciones (se verían en español en los otros idiomas).
// El panel de moderación (admin-moderacion.js) se excluye: es solo en español porque lo usa el responsable del servicio.
{ const dic = new Set(Object.keys((await import(join(R, 'interfaz/i18n/en.js'))).default)), falta = new Set();
  for (const f of js.filter(x => !x.endsWith('admin-moderacion.js'))) { const src = readFileSync(f, 'utf8').split('\n').filter(l => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
    for (const m of src.matchAll(/\b[tT]\(([^()]*?)\)/g)) for (const q of m[1].matchAll(/'((?:\\.|[^'\\\n])+)'/g)) if (/[A-Za-zÁÉÍÓÚáéíóúñ]/.test(q[1]) && !dic.has(q[1])) falta.add(q[1]);
    for (const m of src.matchAll(/\b(?:titulo|label|ok|txt|texto)\s*:\s*'((?:\\.|[^'\\\n])+)'|\bconfirmar\('((?:\\.|[^'\\\n])+)'(?:,\s*'((?:\\.|[^'\\\n])+)')?/g)) for (const x of m.slice(1)) if (x && /[A-Za-zÁÉÍÓÚáéíóúñ]/.test(x) && !dic.has(x)) falta.add(x); }
  [...falta].filter(x => !/^[\w.:/#-]+$/.test(x) || /\s/.test(x)).forEach(x => W(`sin traducir: «${x}»`)); }
OK(`${act.length} módulos activos revisados, ${js.length} archivos JS`); console.log(`\n${err} errores, ${av} avisos`); process.exit(err ? 1 : 0);
