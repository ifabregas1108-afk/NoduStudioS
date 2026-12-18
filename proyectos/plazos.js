/**
 * proyectos/plazos.js — PLAZOS DE PROYECTO (fecha límite o plazo esperado de finalización)
 * Pantalla: #/plazos (menú del avatar > Plazos de proyectos). Cada plazo: nombre, fecha límite, nota y si está terminado.
 *   · Se ordenan por urgencia (los vencidos primero) y muestran «Faltan N días», «Vence hoy», «Vencido hace N días»…
 *   · «Añadir al calendario» descarga un archivo .ics (con aviso un día antes) que abre el calendario del móvil o del ordenador: así recibes el recordatorio del sistema.
 *   · En Inicio aparece el próximo plazo pendiente.
 * Los plazos se guardan en este dispositivo (datos.kvSet 'plazos'); todavía NO se sincronizan con la nube. Máximo 100.
 * Fechas: 'AAAA-MM-DD' (día natural, sin horas ni zonas horarias, para que «hoy» sea siempre el día del usuario).
 * API (app.use('plazos')): lista() proximo() guardar(form, id?) borrar(id) alternar(id) ics(id)
 * Funciones puras: hoyISO fechaValida diasHasta estadoPlazo restante ordenar validar ics
 */
import { esc } from '../main.js';
export const MAX_PLAZOS = 100;
export const hoyISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const aUTC = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export function fechaValida(iso) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return false; const [y, m, d] = iso.split('-').map(Number), x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d && y >= 2000 && y <= 2100; }
/** Días que faltan (negativo si ya pasó). */
export const diasHasta = (fecha, hoy = hoyISO()) => Math.round((aUTC(fecha) - aUTC(hoy)) / 864e5);
/** terminado · vencido · hoy · pronto (≤ 3 días) · semana (≤ 7) · ok */
export function estadoPlazo(p, hoy = hoyISO()) { if (p.hecho) return 'terminado'; const n = diasHasta(p.fecha, hoy); return n < 0 ? 'vencido' : n === 0 ? 'hoy' : n <= 3 ? 'pronto' : n <= 7 ? 'semana' : 'ok'; }
/** Frase (clave de traducción) para n días: { k, n? }. */
export const restante = n => (n === 0 ? { k: 'Vence hoy' } : n === 1 ? { k: 'Vence mañana' } : n > 1 ? { k: 'Faltan {n} días', n } : n === -1 ? { k: 'Vencido ayer' } : { k: 'Vencido hace {n} días', n: -n });
/** Pendientes primero (por fecha, los vencidos arriba) y después los terminados (los más recientes primero). */
export function ordenar(lista) {
  const pend = lista.filter(p => !p.hecho).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre)), hechos = lista.filter(p => p.hecho).sort((a, b) => b.fecha.localeCompare(a.fecha));
  return [...pend, ...hechos];
}
export function validar(f) {
  const nombre = String(f?.nombre ?? '').trim().replace(/\s+/g, ' '), nota = String(f?.nota ?? '').trim();
  if (!nombre || nombre.length > 60 || !fechaValida(f?.fecha)) return { error: 'Escribe un nombre y elige una fecha válida' }; if (nota.length > 200) return { error: 'La nota es demasiado larga' };
  return { ok: true, nombre, fecha: f.fecha, nota };
}
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const plegar = l => { const o = []; while (l.length > 70) { o.push(l.slice(0, 70)); l = ' ' + l.slice(70); } o.push(l); return o.join('\r\n'); };   // RFC 5545: líneas largas continúan con un espacio
/** Evento de calendario (.ics) de todo el día, con aviso un día antes. */
export function ics(p, ahora = new Date()) {
  const dia = d => new Date(aUTC(d)).toISOString().slice(0, 10).replace(/-/g, ''), sig = d => new Date(aUTC(d) + 864e5).toISOString().slice(0, 10).replace(/-/g, ''), ts = ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NoduStudio//Plazos//ES', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:plazo-${p.id}@nodustudio`, `DTSTAMP:${ts}`, `DTSTART;VALUE=DATE:${dia(p.fecha)}`, `DTEND;VALUE=DATE:${sig(p.fecha)}`,
    plegar(`SUMMARY:${icsEsc('Plazo: ' + p.nombre)}`), ...(p.nota ? [plegar(`DESCRIPTION:${icsEsc(p.nota)}`)] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Plazo de proyecto', 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
export default {
  name: 'plazos', deps: ['datos'],
  init(app) {
    const datos = app.use('datos'), t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ui = () => (app.has('ui') ? app.use('ui') : null), ico = n => (ui() ? ui().ico(n) : '');
    const cargar = async () => { const l = await datos.kvGet('plazos', []); return Array.isArray(l) ? l.filter(p => p && p.id && fechaValida(p.fecha)) : []; };
    const guardarTodo = async l => { await datos.kvSet('plazos', l); app.bus.emit('plazos:cambio', {}); };
    const frase = n => { const r = restante(n); return t(r.k).replace('{n}', r.n); };
    const lista = async () => ordenar(await cargar());
    async function proximo() { const p = (await lista()).find(x => !x.hecho); if (!p) return null; const n = diasHasta(p.fecha); return { id: p.id, nombre: p.nombre, dias: n, estado: estadoPlazo(p), texto: frase(n) }; }
    async function guardar(f, id) {
      const v = validar(f); if (v.error) return v; const l = await cargar();
      if (id) { const i = l.findIndex(p => p.id === id); if (i < 0) return { error: 'No se encontró el plazo' }; l[i] = { ...l[i], nombre: v.nombre, fecha: v.fecha, nota: v.nota }; }
      else { if (l.length >= MAX_PLAZOS) return { error: 'Has llegado al máximo de plazos' }; l.push({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nombre: v.nombre, fecha: v.fecha, nota: v.nota, hecho: false, creado: Date.now() }); }
      await guardarTodo(l); return { ok: true };
    }
    const borrar = async id => guardarTodo((await cargar()).filter(p => p.id !== id));
    const alternar = async id => guardarTodo((await cargar()).map(p => (p.id === id ? { ...p, hecho: !p.hecho } : p)));
    const icsDe = async id => { const p = (await cargar()).find(x => x.id === id); return p ? ics(p) : null; };

    function pantalla(el) {
      let vivo = true, lis = [];
      const fecha = iso => new Date(aUTC(iso)).toLocaleDateString(undefined, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
      const tarjeta = (p, hoy) => { const n = diasHasta(p.fecha, hoy), est = estadoPlazo(p, hoy);
        return `<article class="post plazo plazo-${est}" data-id="${esc(p.id)}"><header><b>${esc(p.nombre)}</b><span class="chip ${est === 'terminado' ? '' : 'on'}">${esc(est === 'terminado' ? t('Terminado') : frase(n))}</span></header><small>${esc(fecha(p.fecha))}</small>${p.nota ? `<p class="desc">${esc(p.nota)}</p>` : ''}
          <footer class="rec-acc"><button class="btn" data-a="hecho">${esc(t(p.hecho ? 'Reabrir' : 'Terminado'))}</button><button class="btn" data-a="editar">${esc(t('Editar plazo'))}</button><button class="btn" data-a="ics">${esc(t('Añadir al calendario'))}</button><button class="btn btn-peligro" data-a="borrar">${esc(t('Eliminar'))}</button></footer></article>`; };
      const pinta = async () => {
        lis = await lista(); if (!vivo) return; const hoy = hoyISO();
        el.innerHTML = `<section class="home"><header><h1>${esc(t('Plazos de proyectos'))}</h1></header><button class="btn btn-primario" data-a="nuevo">${esc(t('Nuevo plazo'))}</button>` + (lis.length ? `<div class="lista-arch">${lis.map(p => tarjeta(p, hoy)).join('')}</div>` : `<p class="vacio">${esc(t('Aún no tienes plazos. Añade la fecha en la que quieres terminar un proyecto.'))}</p>`) + '</section>';
      };
      function formulario(p) {
        const h = ui().hoja({ titulo: p ? 'Editar plazo' : 'Nuevo plazo', html: `<form class="comp"><label class="l">${esc(t('Nombre del proyecto'))}<input class="campo" name="nombre" maxlength="60" required value="${esc(p?.nombre || '')}"></label><label class="l">${esc(t('Fecha límite'))}<input class="campo" type="date" name="fecha" required min="2000-01-01" max="2100-12-31" value="${esc(p?.fecha || '')}"></label>
          <label class="l">${esc(t('Nota (opcional)'))}<textarea class="campo" name="nota" rows="3" maxlength="200">${esc(p?.nota || '')}</textarea></label><p class="err" role="alert"></p><button class="btn btn-primario">${esc(t('Guardar'))}</button></form>` });
        const form = h.el.querySelector('form'); form.addEventListener('submit', async e => { e.preventDefault(); const r = await guardar(Object.fromEntries(new FormData(form)), p?.id); if (r.error) form.querySelector('.err').textContent = t(r.error); else { h.cerrar(); app.toast(t('Plazo guardado')); pinta(); } });
      }
      const click = async e => {
        const b = e.target.closest('[data-a]'); if (!b) return; const card = b.closest('.plazo'), p = card && lis.find(x => x.id === card.dataset.id), a = b.dataset.a;
        if (a === 'nuevo') formulario(); else if (!p) return;
        else if (a === 'editar') formulario(p); else if (a === 'hecho') { await alternar(p.id); pinta(); }
        else if (a === 'borrar') { if (await ui()?.confirmar('¿Eliminar este plazo?', 'Eliminar', true)) { await borrar(p.id); pinta(); } }
        else if (a === 'ics' && app.has('archivos')) { await app.use('archivos').entregar((p.nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plazo') + '.ics', new TextEncoder().encode(ics(p)), 'text/calendar'); }
      };
      pinta(); el.addEventListener('click', click); return () => { vivo = false; el.removeEventListener('click', click); };
    }
    return { lista, proximo, guardar, borrar, alternar, ics: icsDe, _plazos: pantalla };
  },
  routes: { plazos: (el, ctx, app) => app.use('plazos')._plazos(el) }
};
