/** Pruebas de los iconos y del manifiesto de la app instalable. Uso: node herramientas/pruebas/iconos.mjs */
const root = new URL('../../', import.meta.url).pathname; const fs = await import('fs');
let ok = 0; const T = (c, m) => { if (!c) { console.log('FALLA:', m); process.exitCode = 1; } else ok++; };
const png = p => { const b = fs.readFileSync(root + p); return { firma: b.subarray(0, 8).toString('hex'), w: b.readUInt32BE(16), h: b.readUInt32BE(20), tipoColor: b[25] }; };
const man = JSON.parse(fs.readFileSync(root + 'manifest.json', 'utf8'));
T(man.icons.every(i => { const p = png(i.src); return p.firma === '89504e470d0a1a0a' && `${p.w}x${p.h}` === i.sizes; }), 'cada icono del manifiesto existe, es PNG y mide lo que declara');
T(['any', 'maskable'].every(pp => [192, 512].every(s => man.icons.some(i => i.purpose === pp && i.sizes === `${s}x${s}`))), 'hay iconos «any» y «maskable» de 192 y 512');
T(man.icons.filter(i => i.purpose === 'maskable').every(i => png(i.src).tipoColor === 2), 'los adaptables (maskable) no tienen transparencia: ocupan todo el cuadrado');
const ap = png('assets/iconos/apple-touch-icon.png'); T(ap.w === 180 && ap.h === 180 && ap.tipoColor === 2, 'apple-touch-icon: 180×180 y sin transparencia (iOS pinta de negro lo transparente)');
const f = png('assets/iconos/favicon-32.png'), f16 = png('assets/iconos/favicon-16.png'); T(f.w === 32 && f16.w === 16 && f.tipoColor === 6, 'favicons de 32 y 16 px, con transparencia');
const html = fs.readFileSync(root + 'index.html', 'utf8'); T([...html.matchAll(/href="(assets\/iconos\/[^"]+)"/g)].every(m => fs.existsSync(root + m[1])) && html.includes('apple-touch-icon') && html.includes('manifest.json'), 'index.html enlaza iconos y manifiesto que existen');
const sw = fs.readFileSync(root + 'sw.js', 'utf8'); T(sw.includes('assets/iconos/marca.png') && fs.existsSync(root + 'assets/iconos/marca.png') && png('assets/iconos/marca.png').tipoColor === 6, 'la marca del acceso está en la caché sin conexión y es transparente');
T(man.theme_color === man.background_color && /^#[0-9a-f]{6}$/i.test(man.theme_color) && man.display === 'standalone' && man.start_url && man.name && man.short_name.length <= 12, 'manifiesto: colores, modo standalone, nombre y nombre corto (≤ 12)');
globalThis.__NO_AUTOSTART = 1; const { APP } = await import(root + 'main.js');
T(man.name === APP.nombre && man.short_name === APP.nombre && html.includes(`<title>${APP.nombre}</title>`) && html.includes(`apple-mobile-web-app-title" content="${APP.nombre}"`) && man.description === APP.lema, 'el nombre y el lema coinciden en main.js, manifest.json e index.html');
T(!/IDE Social Click/.test(JSON.stringify(man) + html + sw), 'ya no queda el nombre antiguo en el manifiesto, la página ni el service worker');
console.log('iconos.mjs:', ok, 'comprobaciones OK');
