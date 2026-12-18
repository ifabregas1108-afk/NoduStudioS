/** Pruebas del editor: búsqueda en todos los archivos. Uso: node herramientas/pruebas/ide.mjs */
globalThis.__NO_AUTOSTART = 1; const root = new URL('../../', import.meta.url).pathname; const { buscarEnTodos } = await import(root + 'editor/ide.js');
let ok = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; };
const docs = [{ id: 1, name: 'a.js', text: 'let x = 1;\nconsole.log(x)\nlet y = 2;' }, { id: 2, name: 'css/b.css', text: 'h1 { color: red }\n\nH1:hover {}' }, { id: 3, name: 'vacio.txt', text: '' }, { id: 4, name: 'sin.txt' }];
const r1 = buscarEnTodos(docs, /let/gi); T(r1.length === 2 && r1[0].name === 'a.js' && r1[0].linea === 0 && r1[1].linea === 2 && r1[0].txt === 'let x = 1;', 'encuentra por archivo y línea (empezando en 0)');
T(buscarEnTodos(docs, /h1/gi).map(x => x.name + ':' + x.linea).join() === 'css/b.css:0,css/b.css:2', 'no distingue mayúsculas con la marca i, también al reutilizar la misma expresión (lastIndex)');
T(buscarEnTodos(docs, /nada/gi).length === 0 && buscarEnTodos([], /x/g).length === 0 && buscarEnTodos(docs, /x/g).every(x => x.id !== 3 && x.id !== 4), 'sin resultados, sin archivos, archivos vacíos o sin texto');
T(buscarEnTodos([{ id: 9, name: 'z', text: 'a\n'.repeat(500) }], /a/g, 200).length === 200, 'tope de resultados');
T(buscarEnTodos([{ id: 9, name: 'z', text: 'x'.repeat(300) }], /x/g)[0].txt.length === 90 && buscarEnTodos(docs, /console\.log\(x\)/g).length === 1, 'recorta líneas largas a 90 caracteres y admite expresiones regulares');
console.log('ide.mjs:', ok, 'comprobaciones OK');
