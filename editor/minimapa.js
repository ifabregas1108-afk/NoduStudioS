/**
 * editor/minimapa.js — MINIMAPA DEL EDITOR (librería: cálculo puro + dibujo)
 * Dibuja el código en pequeño, con los mismos colores del resaltado (--c0..--c4), a la derecha del editor, con un recuadro que marca lo que se ve.
 * Tocar o arrastrar sobre él desplaza el editor. Se activa en Ajustes > Editor o en el menú ⋯ del editor (por defecto, solo en pantallas anchas).
 *
 * trazar(texto, tokens, maxCols)   -> { lineas, rects:[{l, c, n, k}] }   k = -1 texto normal, 0..4 el color del token. Pura: se prueba sin navegador.
 * crearMinimapa({ ta, ed, texto, tokens })  -> { actualizar(), destruir() }   (necesita navegador)
 * Con archivos muy largos solo se dibuja una de cada N líneas; los de más de 200.000 caracteres no se colorean (como el resaltado).
 */
export const COL_PX = 0.6, LINEA_PX = 3, ANCHO = 72, MAX_LINEAS_DIBUJO = 4000;
export function trazar(texto, tokens = [], maxCols = 110) {
  const lineas = String(texto).split('\n'), inicios = []; let o = 0; for (const l of lineas) { inicios.push(o); o += l.length + 1; }
  const lineaDe = off => { let a = 0, b = inicios.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (inicios[m] <= off) a = m; else b = m - 1; } return a; };
  const rects = [];
  lineas.forEach((l, i) => { const a = l.search(/\S/); if (a < 0 || a >= maxCols) return; rects.push({ l: i, c: a, n: Math.min(l.trimEnd().length, maxCols) - a, k: -1 }); });
  for (const tk of tokens) {
    let ini = tk.ini;
    while (ini < tk.fin) {
      const l = lineaDe(ini), finL = inicios[l] + lineas[l].length, fin = Math.min(tk.fin, finL), c = ini - inicios[l], n = fin - ini;
      if (n > 0 && c < maxCols && lineas[l].slice(c, c + n).trim()) rects.push({ l, c, n: Math.min(n, maxCols - c), k: tk.k });
      ini = finL + 1;
    }
  }
  return { lineas: lineas.length, rects };
}
export function crearMinimapa({ ta, ed, texto, tokens }) {
  const cont = document.createElement('div'), cv = document.createElement('canvas'), vp = document.createElement('div'); cont.className = 'mm'; cont.setAttribute('aria-hidden', 'true'); vp.className = 'mm-vp'; cont.append(cv, vp); ed.append(cont);
  let traza = { lineas: 0, rects: [] }, H = 0, t = 0;
  const colores = () => { const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim() || '#888'; return { '-1': v('--texto'), 0: v('--c0'), 1: v('--c1'), 2: v('--c2'), 3: v('--c3'), 4: v('--c4') }; };
  function mover() { const sh = ta.scrollHeight || 1, h = Math.min(H || 10, Math.max(10, ta.clientHeight / sh * H)); vp.style.top = Math.min(ta.scrollTop / sh * H, Math.max(0, H - h)) + 'px'; vp.style.height = h + 'px'; }
  function dibujar() {
    const dpr = devicePixelRatio || 1, alto = cont.clientHeight, w = cont.clientWidth; if (!alto || !w) return; cv.width = w * dpr; cv.height = alto * dpr; cv.style.width = w + 'px'; cv.style.height = alto + 'px';
    const ctx = cv.getContext('2d'), salto = Math.max(1, Math.ceil(traza.lineas / MAX_LINEAS_DIBUJO)), esc = Math.min(1, alto / Math.max(1, traza.lineas * LINEA_PX)), col = colores(); ctx.scale(dpr, dpr); H = traza.lineas * LINEA_PX * esc;
    for (const r of traza.rects) { if (r.l % salto) continue; ctx.globalAlpha = r.k < 0 ? 0.35 : 0.9; ctx.fillStyle = col[r.k]; ctx.fillRect(3 + r.c * COL_PX, r.l * LINEA_PX * esc, Math.max(1, r.n * COL_PX), Math.max(1, 2 * esc)); }
    mover();
  }
  const actualizar = () => { clearTimeout(t); t = setTimeout(() => { traza = trazar(texto(), tokens()); dibujar(); }, 120); };
  const saltar = e => { const y = e.clientY - cont.getBoundingClientRect().top; ta.scrollTop = (H ? y / H : 0) * ta.scrollHeight - ta.clientHeight / 2; };
  cont.addEventListener('pointerdown', e => { cont.setPointerCapture(e.pointerId); saltar(e); }); cont.addEventListener('pointermove', e => { if (cont.hasPointerCapture(e.pointerId)) saltar(e); });
  ta.addEventListener('scroll', mover); const ro = new ResizeObserver(dibujar); ro.observe(cont);
  return { actualizar, destruir() { clearTimeout(t); ta.removeEventListener('scroll', mover); ro.disconnect(); cont.remove(); } };
}
