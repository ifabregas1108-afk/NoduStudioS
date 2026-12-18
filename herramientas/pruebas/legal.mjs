/** Pruebas de la información legal: coherencia es/en, datos del responsable y que lo que dicen coincide con lo que hace la app. Uso: node herramientas/pruebas/legal.mjs */
globalThis.__NO_AUTOSTART = 1; const root = new URL('../../', import.meta.url).pathname; const fs = await import('fs');
const Lg = await import(root + 'cuenta/legal.js'), en = (await import(root + 'interfaz/i18n/en.js')).default;
let ok = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; };
T(Lg.IDS.every(i => Lg.DOCS[i]?.es && Lg.DOCS[i]?.en), 'los 4 documentos existen en español e inglés');
T(Lg.IDS.every(i => Lg.DOCS[i].es.s.length === Lg.DOCS[i].en.s.length && Lg.DOCS[i].es.s.every((x, k) => x[1].length === Lg.DOCS[i].en.s[k][1].length)), 'mismo número de secciones y párrafos en ambos idiomas');
const todo = Lg.IDS.flatMap(i => ['es', 'en'].flatMap(l => Lg.DOCS[i][l].s.flatMap(([h, ps]) => [h, ...ps])));
T(todo.every(x => !/[<>]/.test(x)), 'los textos no llevan HTML (se escapan igualmente)');
T(todo.every(x => [...x.matchAll(/\{(\w+)\}/g)].every(m => ['resp', 'correo', 'pais', 'edad'].includes(m[1]))), 'solo hay marcas conocidas ({resp}, {correo}, {pais}, {edad})');
T(Lg.pendiente() === true || !Object.values(Lg.LEGAL).some(v => String(v).startsWith('[')), 'pendiente() avisa mientras queden datos entre [corchetes]');
T(!/\{(resp|correo|pais|edad)\}/.test(Lg.rellena('{resp} {pais} {correo} {edad}')) && Lg.rellena('{edad}') === String(Lg.LEGAL.edad), 'rellena sustituye todas las marcas');
const d = Lg.documentoDe('faq', 'es'); T(d.secciones.length >= 8 && d.titulo === 'Preguntas frecuentes', 'FAQ en español con 8 preguntas o más');
T(Lg.documentoDe('faq', 'ja').titulo === Lg.DOCS.faq.en.t && Lg.documentoDe('xx') === null, 'otros idiomas muestran la versión en inglés; id desconocido -> null');
// lo que dicen los textos tiene que existir en la app
const cuenta = fs.readFileSync(root + 'cuenta/cuenta.js', 'utf8'), priv = JSON.stringify(Lg.DOCS.privacidad.es) + JSON.stringify(Lg.DOCS.faq.es);
for (const [txt, clave] of [['Exportar mis datos', 'Exportar mis datos'], ['Cambiar nombre', 'Cambiar nombre'], ['Eliminar cuenta', 'Eliminar cuenta']]) T(priv.includes(txt) && cuenta.includes(`'${clave}'`) && en[clave], `«${txt}» aparece en el texto legal, en el perfil y está traducido`);
T(JSON.stringify(Lg.DOCS.privacidad.en).includes('Export my data') && en['Exportar mis datos'] === 'Export my data' && JSON.stringify(Lg.DOCS.privacidad.en).includes('Delete account') && en['Eliminar cuenta'] === 'Delete account' && JSON.stringify(Lg.DOCS.privacidad.en).includes('Change name') && en['Cambiar nombre'] === 'Change name', 'los nombres de los botones del texto en inglés coinciden con la interfaz en inglés');
T(/alEliminar/.test(fs.readFileSync(root + 'comunidad/muro-foro.js', 'utf8')), 'al eliminar la cuenta se borran las publicaciones (lo que promete la política)');
console.log('legal.mjs:', ok, 'comprobaciones OK');
