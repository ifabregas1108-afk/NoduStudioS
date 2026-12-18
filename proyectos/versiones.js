/**
 * proyectos/versiones.js — HISTORIAL DE VERSIONES
 * Absorbe (esta fase): Old.js. Pendiente: Tempmark, Changelog, Timelapse (línea de tiempo y novedades del proyecto).
 * Qué hace: guarda copias (versiones) de cada archivo, las compara línea a línea y permite restaurar una.
 * Cuándo se guarda una versión:
 *   - Automática: tras editar, como mucho una cada 5 minutos (y la primera al crear el archivo).
 *   - Manual: Ctrl+S en el editor o el botón "Guardar versión ahora".
 *   - De seguridad: antes de Formatear, Limpiar, Reemplazar todo y Restaurar (así siempre se puede deshacer).
 * Si pulsas "Guardar versión ahora" sin haber cambiado nada, no se duplica: solo se aplica la etiqueta a la última.
 * Límites: 30 versiones por archivo y ~800.000 caracteres en total por archivo (se borran las más antiguas). No se repite una versión idéntica.
 * Dónde: solo en este dispositivo (datos.kvSet, clave 'v:<id>'). Pantalla: #/versiones/ID
 * API (app.use('versiones')): guardar(doc,{etiqueta,minMs}) lista(id) obtener(id,ts) restaurar(id,ts) borrar(id)
 * Funciones puras exportadas: diff(a,b) resumen(ops) htmlDiff(ops,contexto,t) recortar(lista)
 */
import { esc } from '../main.js';
/** 52 -> '52 B', 2048 -> '2.0 KB' */
export const tam = n => (n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB');
export const MAX_VERSIONES = 30, MAX_CHARS = 8e5, AUTO_MS = 5 * 60 * 1000;
/** Diferencias línea a línea: devuelve [[' '|'+'|'-', línea], ...] o null si es demasiado grande para comparar. */
export function diff(A, B) {
  const a = A.split('\n'), b = B.split('\n'); let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let ea = a.length, eb = b.length; while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  const x = a.slice(s, ea), y = b.slice(s, eb); if (x.length * y.length > 4e6) return null;
  const n = x.length, m = y.length, W = m + 1, L = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = x[i] === y[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  const o = []; for (let i = 0; i < s; i++) o.push([' ', a[i]]);
  let i = 0, j = 0; while (i < n && j < m) { if (x[i] === y[j]) { o.push([' ', x[i]]); i++; j++; } else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) o.push(['-', x[i++]]); else o.push(['+', y[j++]]); }
  while (i < n) o.push(['-', x[i++]]); while (j < m) o.push(['+', y[j++]]); for (let k = ea; k < a.length; k++) o.push([' ', a[k]]); return o;
}
export const resumen = ops => { let a = 0, d = 0; for (const o of ops) { if (o[0] === '+') a++; else if (o[0] === '-') d++; } return { a, d }; };
/** HTML del diff con 'ctx' líneas de contexto; lo que no cambia se pliega. Todo escapado. */
export function htmlDiff(ops, ctx = 2, t = k => k) {
  if (!ops) return `<p class="vacio">${esc(t('Demasiado grande para comparar'))}</p>`;
  const ch = ops.map(o => o[0] !== ' '); if (!ch.includes(true)) return `<p class="vacio">${esc(t('Sin diferencias'))}</p>`;
  let h = '', gap = 0; const cierra = () => { if (gap) { h += `<div class="dg">⋯ ${gap} ${esc(t('líneas sin cambios'))}</div>`; gap = 0; } };
  ops.forEach((o, i) => { let cerca = false; for (let k = Math.max(0, i - ctx); k <= Math.min(ops.length - 1, i + ctx); k++) if (ch[k]) { cerca = true; break; } if (!cerca) { gap++; return; } cierra(); h += `<div class="${o[0] === '+' ? 'da' : o[0] === '-' ? 'dr' : ''}">${esc(o[0] + ' ' + o[1])}</div>`; });
  cierra(); return h;
}
/** Lista de más nueva a más antigua: conserva MAX_VERSIONES y MAX_CHARS (la más nueva siempre se queda). */
export function recortar(lista) { let tot = 0; const out = []; for (const v of lista) { tot += v.text.length; if (out.length >= MAX_VERSIONES || (out.length && tot > MAX_CHARS)) break; out.push(v); } return out; }

export default {
  name: 'versiones', deps: ['datos'],
  init(app) {
    const datos = app.use('datos'), bus = app.bus, t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ui = () => (app.has('ui') ? app.use('ui') : null), ico = n => (ui() ? ui().ico(n) : '');
    const clave = id => 'v:' + id, lista = id => datos.kvGet(clave(id), []), timers = new Map();
    async function guardar(doc, { etiqueta = 'Guardado manual', minMs = 0, renombrar = false } = {}) {
      if (!doc || doc.id == null) return null; const l = await lista(doc.id), tx = doc.text || '';
      if (l[0] && l[0].text === tx) {                                                    // idéntica a la última: no se repite
        if (renombrar && l[0].e !== etiqueta) { l[0].e = etiqueta; await datos.kvSet(clave(doc.id), l); bus.emit('versiones:cambio', { id: doc.id }); return l[0]; }   // pero la etiqueta propia sí se aplica
        return null;
      } if (minMs && l[0] && Date.now() - l[0].ts < minMs) return null;
      const v = { ts: Math.max(Date.now(), (l[0]?.ts || 0) + 1), text: tx, e: etiqueta };
      await datos.kvSet(clave(doc.id), recortar([v, ...l])); bus.emit('versiones:cambio', { id: doc.id }); return v;
    }
    const obtener = async (id, ts) => (await lista(id)).find(v => v.ts === ts);
    async function restaurar(id, ts) {
      const d = await datos.get(id), v = await obtener(id, ts); if (!d || !v) return null;
      await guardar(d, { etiqueta: 'Antes de restaurar' }); const r = await datos.save({ ...d, text: v.text }); bus.emit('versiones:restaurado', { id }); return r;
    }
    const borrar = id => datos.kvDel(clave(id));
    bus.on('datos:saved', ({ id }) => { clearTimeout(timers.get(id)); timers.set(id, setTimeout(async () => { const d = await datos.get(id); if (d) guardar(d, { etiqueta: 'Automática', minMs: AUTO_MS }); }, 1000)); });
    bus.on('archivos:cambio', e => { if (e?.borrado) borrar(e.id); });

    async function pantalla(el, ctx) {
      const id = +ctx.params[0] || ctx.params[0]; let sel = null, modo = 'actual', vivo = true; const doc = await datos.get(id);
      if (!doc) { el.innerHTML = `<section class="home"><p class="sub">${esc(t('Todavía no tienes archivos'))}</p><a class="btn" href="#/proyectos">${esc(t('Mis proyectos'))}</a></section>`; return; }
      const fecha = ts => new Date(ts).toLocaleString();
      const pinta = async () => {
        const l = await lista(id); if (!vivo) return; if (!l.some(v => v.ts === sel)) sel = l[0]?.ts ?? null;
        const filas = l.map((v, i) => { const p = l[i + 1], ok = p && v.text.length < 1e5 && p.text.length < 1e5, r = ok ? resumen(diff(p.text, v.text) || []) : null;
          return `<div class="ver-it ${v.ts === sel ? 'on' : ''}" data-ts="${v.ts}"><div><b>${esc(fecha(v.ts))}</b><small>${esc(t(v.e))} · ${tam(v.text.length)}${r ? ` · <span class="mas">+${r.a}</span> <span class="menos">−${r.d}</span>` : ''}</small></div>
            <div class="g"><button class="btn" data-a="comp">${esc(t('Comparar'))}</button><button class="btn" data-a="rest">${esc(t('Restaurar'))}</button></div></div>`; }).join('');
        const i = l.findIndex(v => v.ts === sel), v = l[i]; let d = '';
        if (v) { const [A, B] = modo === 'actual' ? [v.text, doc.text || ''] : [l[i + 1]?.text ?? '', v.text]; d = htmlDiff(diff(A, B), 2, t); }
        el.innerHTML = `<section class="ver"><header class="ver-cab"><a class="ib" href="#/ide/${esc(id)}" aria-label="${esc(t('Volver'))}">${ico('back')}</a><div><h1>${esc(t('Historial de versiones'))}</h1><small>${esc(doc.name)}</small></div></header>
          <div class="ver-cols"><div class="ver-lista"><button class="btn btn-primario" data-a="nueva">${esc(t('Guardar versión ahora'))}</button>${filas || `<p class="vacio">${esc(t('Sin versiones todavía'))}</p>`}</div>
          <div class="ver-diff"><label class="f-rx">${esc(t('Comparar con'))} <select data-modo><option value="actual" ${modo === 'actual' ? 'selected' : ''}>${esc(t('Versión actual'))}</option><option value="anterior" ${modo === 'anterior' ? 'selected' : ''}>${esc(t('Versión anterior'))}</option></select></label><div class="df">${d}</div></div></div></section>`;
      };
      const click = async e => {
        const b = e.target.closest('[data-a]'), it = e.target.closest('.ver-it'); if (!b && !it) return; const a = b?.dataset.a, ts = +it?.dataset.ts;
        if (a === 'nueva') { const r = await ui()?.dialogo({ titulo: 'Guardar versión ahora', campos: [{ id: 'e', label: 'Etiqueta (opcional)' }], ok: 'Guardar' }); if (r) { const v = await guardar(await datos.get(id), { etiqueta: r.e.trim().slice(0, 40) || 'Guardado manual', renombrar: !!r.e.trim() }); app.toast(t(v ? 'Versión guardada' : 'Sin cambios desde la última versión')); pinta(); } }
        else if (a === 'rest') { if (await ui()?.confirmar('Restaurar', 'Restaurar')) { await restaurar(id, ts); app.toast(t('Versión restaurada')); app.navigate('ide/' + id); } }
        else if (it) { sel = ts; await pinta(); if (innerWidth < 900) el.querySelector('.ver-diff')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      };
      const cambia = e => { if (e.target.matches('[data-modo]')) { modo = e.target.value; pinta(); } };
      el.addEventListener('click', click); el.addEventListener('change', cambia); await pinta();
      return () => { vivo = false; el.removeEventListener('click', click); el.removeEventListener('change', cambia); };
    }
    return { guardar, lista, obtener, restaurar, borrar, _pantalla: pantalla };
  },
  routes: { versiones: (el, ctx, app) => app.use('versiones')._pantalla(el, ctx) }
};
