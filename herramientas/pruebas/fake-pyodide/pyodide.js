/* PYODIDE FALSO solo para las pruebas. NO es Python: imita la API que usa NoduStudio (loadPyodide, setStdout/Stderr/Stdin, FS, loadPackagesFromImports, runPythonAsync)
   con un mini-intérprete de unas pocas instrucciones:  print("x") · v = input() · import modulo · raise Algo · files() · while True: pass */
function tb(n, extra, msg) { return 'Traceback (most recent call last):\n  File "/lib/python312.zip/_pyodide/_base.py", line 574, in eval_code_async\n    await CodeRunner(\n  File "<exec>", line ' + n + ', in <module>\n' + (extra || '') + msg; }
self.loadPyodide = async function (opts) {
  const FS = new Map(); let out = function () {}, err = function () {}, inp = function () { return null; };
  function ejecutar(code, esModulo, nombre) {
    const L = code.split('\n');
    for (let i = 0; i < L.length; i++) {
      const l = L[i].trim(); let m;
      if ((m = /^print\((['"])(.*)\1\)$/.exec(l))) out(m[2]);
      else if (/^\w+ = input\(\)$/.test(l)) { const v = inp(); if (v === null) throw new Error(tb(i + 1, '', 'EOFError: EOF when reading a line')); out('leí: ' + v); }
      else if ((m = /^import (\w+)$/.exec(l))) { const f = '/home/pyodide/' + m[1] + '.py'; if (FS.has(f)) { try { ejecutar(FS.get(f), true, f); } catch (e) { if (e.modulo) throw new Error(tb(i + 1, '  File "' + f + '", line ' + e.linea + ', in <module>\n', e.msg)); throw e; } } }
      else if (l === 'while True: pass') { for (;;) {} }
      else if (l.startsWith('raise ')) { if (esModulo) { const e = new Error('x'); e.modulo = true; e.linea = i + 1; e.msg = l.slice(6); throw e; } throw new Error(tb(i + 1, '', l.slice(6))); }
      else if (l === 'files()') out(Array.from(FS.keys()).sort().join(','));
      else if (l === 'warn()') err('aviso en stderr');
    }
  }
  return {
    setStdout: function (o) { out = o.batched; }, setStderr: function (o) { err = o.batched; }, setStdin: function (o) { inp = o.stdin; },
    FS: { mkdirTree: function () {}, writeFile: function (n, t) { FS.set(n, t); } },
    loadPackagesFromImports: async function () {},
    runPythonAsync: async function (code) { ejecutar(code, false, '<exec>'); }
  };
};
