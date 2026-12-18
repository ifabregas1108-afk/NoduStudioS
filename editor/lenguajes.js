/**
 * editor/lenguajes.js — REGISTRO DE LENGUAJES Y RESALTADO
 * Absorbe: Lenguaje*.js, Resaltado.js, Json.js, Md.js, Index.js/Css.js/Javas.js (como lenguajes), Funcions.js (a futuro)
 * Cada lenguaje: { nombre, ext:[...], re (expresión del resaltado), map (grupo -> clase k0..k4), sim (símbolos del teclado móvil), plantilla, base (nombre del archivo nuevo) }
 * Hoy: HTML, CSS, JavaScript, TypeScript, JSON, Markdown, Python, SQL, PHP, Java, C, C++, C#, Go, Rust, Ruby, Kotlin, Swift, Shell, YAML, XML y Lua (se COLOREAN; ejecutar solo se puede HTML/CSS/JS).
 * Clases de color: k0 comentario · k1 texto/cadena · k2 número · k3 palabra clave/etiqueta · k4 signo
 * API (app.use('lenguajes')): porNombre(archivo) resaltar(texto,id) tokens(texto,id) plantilla(id) base(id) nombre(id) lista() registrar(id,def)
 * Añadir un lenguaje: registrar('go', {nombre,ext,re,map,sim,plantilla}) desde otro módulo, o añadirlo a LENGUAJES.
 */
import { esc } from '../main.js';
const KW = 'const|let|var|function|return|if|else|for|while|do|class|new|import|export|from|async|await|try|catch|finally|throw|true|false|null|undefined|this|switch|case|break|continue|of|in|typeof|extends';
const RE = {
  html: /(<!--[\s\S]*?-->)|("[^"]*"|'[^']*')|(\s[\w:@-]+(?==))|(<\/?[\w-]+)|(\/?>)/g,
  css: /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(#[\da-f]{3,8}\b|-?\b\d+\.?\d*(?:px|r?em|%|vh|vw|s|deg)?)|([\w-]+(?=\s*:)|@[\w-]+)|([{}();])/gi,
  js: new RegExp('(\\/\\/.*|\\/\\*[\\s\\S]*?\\*\\/)|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)|(\\b\\d+\\.?\\d*\\b)|(\\b(?:' + KW + ')\\b)|([{}()[\\]])', 'g'),
  json: /("(?:\\.|[^"\\\n])*"(?=\s*:))|("(?:\\.|[^"\\\n])*")|(-?\b\d+\.?\d*(?:e[+-]?\d+)?\b)|(\b(?:true|false|null)\b)|([{}[\]])/g,
  md: /(^#{1,6} .*$)|(```[\s\S]*?```|`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\[[^\]\n]+\]\([^)\n]+\))/gm,
  py: /(#.*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d+\.?\d*\b)|(\b(?:def|class|return|if|elif|else|for|while|in|import|from|as|try|except|finally|with|lambda|None|True|False|and|or|not|pass|break|continue|yield|raise|is)\b)|([()[\]{}])/g,
  sql: /(--.*|\/\*[\s\S]*?\*\/)|('(?:''|[^'])*')|(\b\d+\.?\d*\b)|(\b(?:select|from|where|insert|into|values|update|set|delete|create|table|drop|alter|join|left|right|inner|on|group|by|order|having|limit|and|or|not|null|as|distinct|union|primary|key)\b)|([(),;])/gi
};
const HTML5 = '<!DOCTYPE html>\n<html lang="es">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n  <title>Nuevo documento</title>\n</head>\n<body>\n  <h1>Hola mundo</h1>\n</body>\n</html>\n';
// ---- Lenguajes generados con un molde: (comentario) | (texto) | (número) | (palabra clave) | [grupos extra] | (signo)
const COM_C = String.raw`\/\/.*|\/\*[\s\S]*?\*\/`, STR = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`, NUM = String.raw`\b0x[\da-fA-F]+\b|\b\d+\.?\d*(?:[eE][+-]?\d+)?\b`;
const mk = ({ com = COM_C, str = STR, kw, extra = [], punct = String.raw`[{}()[\]]`, flags = 'g' }) => ({
  re: new RegExp('(' + com + ')|(' + str + ')|(' + NUM + ')|(\\b(?:' + kw + ')\\b)' + extra.map(e => '|(' + e[0] + ')').join('') + '|(' + punct + ')', flags),
  map: [0, 1, 2, 3, ...extra.map(e => e[1]), 4]
});
const KW_C = 'auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|int|long|register|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while|NULL|true|false';
const PRE = [String.raw`^[ \t]*#[ \t]*\w+`, 3];
const NUEVOS = {
  ts: { nombre: 'TypeScript', ext: ['ts', 'tsx'], base: 'main.ts', sim: 'js', plantilla: "const saludo: string = 'Hola mundo';\nconsole.log(saludo);\n", ...mk({ str: STR + String.raw`|\`(?:\\.|[^\`\\])*\``, kw: KW + '|interface|type|enum|implements|public|private|protected|readonly|abstract|namespace|declare|keyof|never|unknown|any|string|number|boolean|void|static' }) },
  php: { nombre: 'PHP', ext: ['php'], base: 'index.php', sim: 'js', plantilla: "<?php\n\necho 'Hola mundo';\n", ...mk({ com: String.raw`\/\/.*|#.*|\/\*[\s\S]*?\*\/`, kw: 'function|class|public|private|protected|static|return|if|else|elseif|foreach|for|while|do|switch|case|break|continue|new|echo|print|require|require_once|include|include_once|namespace|use|try|catch|finally|throw|true|false|null|array|isset|empty|extends|implements|interface|abstract|final|const|as|fn|match', extra: [[String.raw`<\?php|\?>`, 3], [String.raw`\$\w+`, 2]] }) },
  java: { nombre: 'Java', ext: ['java'], base: 'Main.java', sim: 'js', plantilla: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hola mundo");\n    }\n}\n', ...mk({ kw: 'abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|extends|final|finally|float|for|if|implements|import|instanceof|int|interface|long|native|new|null|package|private|protected|public|return|short|static|super|switch|synchronized|this|throw|throws|try|var|void|volatile|while|true|false|record' }) },
  c: { nombre: 'C', ext: ['c', 'h'], base: 'main.c', sim: 'js', plantilla: '#include <stdio.h>\n\nint main(void) {\n    printf("Hola mundo\\n");\n    return 0;\n}\n', ...mk({ kw: KW_C, extra: [PRE], flags: 'gm' }) },
  cpp: { nombre: 'C++', ext: ['cpp', 'cc', 'cxx', 'hpp'], base: 'main.cpp', sim: 'js', plantilla: '#include <iostream>\n\nint main() {\n    std::cout << "Hola mundo" << std::endl;\n    return 0;\n}\n', ...mk({ kw: KW_C + '|class|namespace|template|typename|public|private|protected|virtual|override|new|delete|using|try|catch|throw|bool|nullptr|constexpr|this|operator|inline|friend|explicit', extra: [PRE], flags: 'gm' }) },
  cs: { nombre: 'C#', ext: ['cs'], base: 'Program.cs', sim: 'js', plantilla: 'using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hola mundo");\n    }\n}\n', ...mk({ kw: 'abstract|as|base|bool|break|byte|case|catch|char|class|const|continue|decimal|default|delegate|do|double|else|enum|event|explicit|extern|false|finally|float|for|foreach|if|in|int|interface|internal|is|lock|long|namespace|new|null|object|operator|out|override|params|private|protected|public|readonly|ref|return|sealed|short|static|string|struct|switch|this|throw|true|try|typeof|using|var|virtual|void|volatile|while|async|await' }) },
  go: { nombre: 'Go', ext: ['go'], base: 'main.go', sim: 'js', plantilla: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hola mundo")\n}\n', ...mk({ str: STR + String.raw`|\`[^\`]*\``, kw: 'break|case|chan|const|continue|default|defer|else|fallthrough|for|func|go|goto|if|import|interface|map|package|range|return|select|struct|switch|type|var|true|false|nil' }) },
  rs: { nombre: 'Rust', ext: ['rs'], base: 'main.rs', sim: 'js', plantilla: 'fn main() {\n    println!("Hola mundo");\n}\n', ...mk({ str: String.raw`"(?:\\.|[^"\\])*"`, kw: 'as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|super|trait|true|type|unsafe|use|where|while' }) },
  rb: { nombre: 'Ruby', ext: ['rb'], base: 'main.rb', sim: 'py', plantilla: "puts 'Hola mundo'\n", ...mk({ com: '#.*', kw: 'def|end|class|module|if|elsif|else|unless|while|until|for|in|do|begin|rescue|ensure|return|yield|self|nil|true|false|and|or|not|require|require_relative|puts|attr_accessor|attr_reader|then|case|when', extra: [[String.raw`:\w+`, 2]] }) },
  kt: { nombre: 'Kotlin', ext: ['kt', 'kts'], base: 'Main.kt', sim: 'js', plantilla: 'fun main() {\n    println("Hola mundo")\n}\n', ...mk({ kw: 'fun|val|var|class|object|interface|if|else|when|for|while|do|return|break|continue|is|in|as|null|true|false|this|super|package|import|override|open|abstract|data|sealed|companion|private|public|protected|internal|suspend|try|catch|finally|throw' }) },
  swift: { nombre: 'Swift', ext: ['swift'], base: 'main.swift', sim: 'js', plantilla: 'print("Hola mundo")\n', ...mk({ kw: 'func|let|var|class|struct|enum|protocol|extension|if|else|guard|switch|case|default|for|while|repeat|return|break|continue|in|is|as|nil|true|false|self|super|init|import|public|private|internal|fileprivate|static|try|catch|throw|throws|async|await|where' }) },
  sh: { nombre: 'Shell', ext: ['sh', 'bash', 'zsh'], base: 'script.sh', sim: 'py', plantilla: '#!/bin/bash\necho "Hola mundo"\n', ...mk({ com: '#.*', kw: 'if|then|else|elif|fi|for|while|do|done|case|esac|function|in|return|exit|echo|export|local|source|read|set|unset|cd|test', extra: [[String.raw`\$\{?\w+\}?`, 2]] }) },
  yaml: { nombre: 'YAML', ext: ['yml', 'yaml'], base: 'config.yml', sim: 'py', plantilla: 'nombre: Proyecto\nactivo: true\nlista:\n  - uno\n  - dos\n', ...mk({ com: '#.*', kw: 'true|false|null|yes|no|on|off', extra: [[String.raw`^[ \t]*(?:-[ \t]+)?[\w.\/-]+(?=[ \t]*:)`, 3]], punct: String.raw`[\[\]{}]`, flags: 'gm' }) },
  xml: { nombre: 'XML', ext: ['xml', 'svg'], base: 'datos.xml', sim: 'html', plantilla: '<?xml version="1.0" encoding="UTF-8"?>\n<raiz>\n  <item id="1">Hola mundo</item>\n</raiz>\n', re: RE.html },
  lua: { nombre: 'Lua', ext: ['lua'], base: 'main.lua', sim: 'py', plantilla: "print('Hola mundo')\n", ...mk({ com: String.raw`--\[\[[\s\S]*?\]\]|--.*`, kw: 'and|break|do|else|elseif|end|false|for|function|goto|if|in|local|nil|not|or|repeat|return|then|true|until|while' }) }
};
export const LENGUAJES = {
  html: { base: 'index.html', nombre: 'HTML', ext: ['html', 'htm'], re: RE.html, sim: 'html', plantilla: HTML5 },
  css: { base: 'estilos.css', nombre: 'CSS', ext: ['css'], re: RE.css, sim: 'css', plantilla: '.contenedor {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n}\n' },
  js: { base: 'script.js', nombre: 'JavaScript', ext: ['js', 'mjs'], re: RE.js, sim: 'js', plantilla: "console.log('Hola mundo');\n" },
  json: { base: 'datos.json', nombre: 'JSON', ext: ['json'], re: RE.json, map: [3, 1, 2, 3, 4], sim: 'json', plantilla: '{\n  "nombre": "Proyecto",\n  "activo": true\n}\n' },
  md: { base: 'README.md', nombre: 'Markdown', ext: ['md', 'markdown'], re: RE.md, map: [3, 1, 2, 4], sim: 'md', plantilla: '# Título\n\nEscribe aquí.\n' },
  py: { base: 'main.py', nombre: 'Python', ext: ['py'], re: RE.py, sim: 'py', plantilla: "print('Hola mundo')\n" },
  sql: { base: 'consulta.sql', nombre: 'SQL', ext: ['sql'], re: RE.sql, sim: 'sql', plantilla: '-- Tu primera base de datos (la consola de abajo acepta más SQL y .tables, .schema, .import…)\nCREATE TABLE alumnos (id INTEGER PRIMARY KEY, nombre TEXT, nota REAL);\nINSERT INTO alumnos (nombre, nota) VALUES (\'Ana\', 8.5), (\'Luis\', 6), (\'Marta\', 9.25);\n\nSELECT nombre, nota FROM alumnos ORDER BY nota DESC;\nSELECT round(avg(nota), 2) AS media FROM alumnos;\n' },
  txt: { base: 'notas.txt', nombre: 'Texto', ext: ['txt'], re: null, sim: 'js', plantilla: '' }
};
Object.assign(LENGUAJES, NUEVOS); { const txt = LENGUAJES.txt; delete LENGUAJES.txt; LENGUAJES.txt = txt; }   // 'txt' siempre el último (es el lenguaje por defecto)
for (const k of Object.keys(LENGUAJES)) LENGUAJES[k] = { base: 'archivo.txt', ...LENGUAJES[k] };
const MAX = 2e5;
export const ext = n => (String(n).match(/\.([\w]+)$/) || [, ''])[1].toLowerCase();
export const porNombre = n => Object.keys(LENGUAJES).find(k => LENGUAJES[k].ext.includes(ext(n))) || 'txt';
/** Pinta un texto con una expresión: devuelve HTML con <span class="kN"> (todo escapado). */
export function pintar(t, re, map = [0, 1, 2, 3, 4]) {
  if (!re || t.length > MAX) return esc(t);
  let o = '', i = 0;
  t.replace(re, (m, ...g) => { const off = g[g.length - 2], k = g.slice(0, -2).findIndex(v => v !== undefined); o += esc(t.slice(i, off)) + `<span class="k${map[k] ?? k}">${esc(m)}</span>`; i = off + m.length; return m; });
  return o + esc(t.slice(i));
}
/** Los mismos tokens que colorea resaltar(), pero como datos: [{ ini, fin, k }] con posiciones absolutas (lo usa el minimapa). */
function tokensDe(t, re, map = [0, 1, 2, 3, 4], base = 0, out = []) {
  if (!re || t.length > MAX) return out;
  t.replace(re, (m, ...g) => { const off = g[g.length - 2], k = g.slice(0, -2).findIndex(v => v !== undefined); out.push({ ini: base + off, fin: base + off + m.length, k: map[k] ?? k }); return m; }); return out;
}
export function tokens(t, id) {
  const L = LENGUAJES[id]; if (!L) return []; if (id !== 'html') return tokensDe(t, L.re, L.map);
  const out = []; let i = 0;
  t.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(?=<\/\2>)/gi, (m, a, tg, b, off) => { tokensDe(t.slice(i, off + a.length), RE.html, undefined, i, out); tokensDe(b, tg.toLowerCase() === 'style' ? RE.css : RE.js, undefined, off + a.length, out); i = off + m.length; return m; });
  return tokensDe(t.slice(i), RE.html, undefined, i, out);
}
export function resaltar(t, id) {
  const L = LENGUAJES[id]; if (!L) return esc(t);
  if (id !== 'html') return pintar(t, L.re, L.map);
  let o = '', i = 0;                                                       // HTML: colorea también el CSS y el JS de <style> y <script>
  t.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(?=<\/\2>)/gi, (m, a, tg, b, off) => { o += pintar(t.slice(i, off + a.length), RE.html) + pintar(b, tg.toLowerCase() === 'style' ? RE.css : RE.js); i = off + m.length; return m; });
  return o + pintar(t.slice(i), RE.html);
}
/** Reindenta por llaves o por etiquetas. Un JSON válido se reformatea completo; uno roto se reindenta como código. */
const FORMATEABLES = new Set(['html', 'xml', 'css', 'js', 'json', 'ts', 'php', 'java', 'c', 'cpp', 'cs', 'go', 'rs', 'kt', 'swift']);   // el resto (Python, YAML, Ruby, Shell, Lua, SQL, Markdown…) no se toca: la sangría ya es significativa
export function formatear(t, id, tab = '    ') {
  if (!FORMATEABLES.has(id)) return t;
  if (id === 'json') { try { return JSON.stringify(JSON.parse(t), null, 2) + '\n'; } catch (e) { /* JSON roto: se trata como código */ } }
  const html = id === 'html' || id === 'xml', V = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|!doctype)$/i; let ind = 0;
  return t.split('\n').map(l => {
    l = l.trim(); if (!l) return l; let net = 0;
    if (html) for (const m of l.matchAll(/<(\/?)([\w!-]+)[^>]*?(\/?)>/g)) { if (m[3] || V.test(m[2])) continue; net += m[1] ? -1 : 1; }
    else { const c = l.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, ''); net = (c.match(/[{[(]/g) || []).length - (c.match(/[}\])]/g) || []).length; }
    const lead = html ? /^<\//.test(l) : /^[}\])]/.test(l), out = tab.repeat(Math.max(0, ind - (lead ? 1 : 0))) + l; ind = Math.max(0, ind + net); return out;
  }).join('\n');
}
/** Quita caracteres invisibles, espacios duros, comillas tipográficas, finales de línea de Windows y espacios al final de cada línea. */
export const limpiar = t => t.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '');
export default {
  name: 'lenguajes', deps: [],
  init() {
    return {
      porNombre, resaltar, tokens, ext, formatear, limpiar, lista: () => Object.entries(LENGUAJES).map(([id, l]) => ({ id, nombre: l.nombre, ext: l.ext, base: l.base })), base: id => LENGUAJES[id]?.base ?? 'archivo.txt',
      plantilla: id => LENGUAJES[id]?.plantilla ?? '', nombre: id => LENGUAJES[id]?.nombre ?? 'Texto', simbolos: id => LENGUAJES[id]?.sim ?? 'js',
      registrar: (id, def) => { LENGUAJES[id] = { ext: [], re: null, plantilla: '', sim: 'js', ...def }; }
    };
  }
};
