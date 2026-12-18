/**
 * biblioteca/recursos.js — BIBLIOTECA DE RECURSOS
 * Absorbe (esta fase): Biblioteca.js, Tutorial.js (como ejemplos). Pendiente: Marketplace (fase 2), tutoriales largos.
 * Pantalla: #/biblioteca con dos pestañas:
 *   Ejemplos   — fragmentos, plantillas y scripts incluidos (biblioteca/datos/ejemplos.js). Funcionan sin conexión.
 *   Comunidad  — lo que comparten otras personas (colección "library" de Firestore). Se lee sin cuenta; compartir pide cuenta con correo verificado.
 * Cada recurso se puede: copiar · guardar en tus fragmentos (aparece en Insertar del editor) · guardar como archivo y abrirlo en el IDE.
 * Los de la comunidad tienen además likes y comentarios (la pantalla de detalle es la de comunidad/muro-foro.js: #/social/post/library/ID).
 * Depende de: datos, lenguajes.  Opcionales: muroforo (pestaña Comunidad), archivos, ui, idiomas.
 * API (app.use('recursos')): ejemplos() guardarFragmento(item) guardarArchivo(item)      Funciones puras: filtrar(items,{q,lang}) extPara(lang)
 */
import { esc } from '../main.js';
import { EJEMPLOS } from './datos/ejemplos.js';
export const CATS_LIB = ['Utilidad', 'Plantilla', 'Script', 'Ejemplo', 'Estilo', 'Otro'];
/** Filtra por texto (título, descripción, etiquetas, categoría y código) y por lenguaje. */
export const filtrar = (items, { q = '', lang = '' } = {}) => { const s = q.trim().toLowerCase(); return items.filter(i => (!lang || i.lang === lang) && (!s || [i.title, i.desc, i.tags, i.cat, i.code].some(x => String(x || '').toLowerCase().includes(s)))); };
const corto = (s, n, lineas = 99) => { s = String(s || ''); const l = s.split('\n').slice(0, lineas).join('\n'); return l.length > n || l.length < s.length ? l.slice(0, n).trimEnd() + '…' : l; };
const slug = s => String(s || 'recurso').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'recurso';

export default {
  name: 'recursos', deps: ['datos', 'lenguajes'],
  init(app) {
    const datos = app.use('datos'), L = app.use('lenguajes'), t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), ui = () => (app.has('ui') ? app.use('ui') : null), ico = n => (ui() ? ui().ico(n) : '');
    const mf = () => (app.has('muroforo') ? app.use('muroforo') : null), arch = () => (app.has('archivos') ? app.use('archivos') : null);
    const extPara = lang => L.lista().find(l => l.id === lang)?.ext[0] || 'txt';
    async function guardarFragmento(i) { const l = datos.setting('fragmentos', []); await datos.setSetting('fragmentos', [...l, { id: 'u' + Date.now(), n: String(i.title).slice(0, 40), l: i.lang || '*', t: i.code, p: 1 }]); return true; }
    async function guardarArchivo(i) { return arch()?.nuevo({ nombre: `${slug(i.title)}.${extPara(i.lang)}`, texto: i.code }) ?? null; }

    function compartir(hecho) {
      const m = mf(); if (!m || !ui()) return; const langs = L.lista();
      const h = ui().hoja({ titulo: 'Compartir fragmento', html: `<form class="comp"><label class="l">${esc(t('Título'))}<input class="campo" name="title" maxlength="100" required></label><label class="l">${esc(t('Descripción'))}<textarea class="campo" name="desc" rows="2" maxlength="3000"></textarea></label>
        <label class="l">${esc(t('Categoría'))}<select class="campo" name="cat">${CATS_LIB.map(c => `<option value="${c}">${esc(t(c))}</option>`).join('')}</select></label>
        <label class="l">${esc(t('Lenguaje'))}<select class="campo" name="lang">${langs.map(l => `<option value="${esc(l.id)}">${esc(l.nombre)}</option>`).join('')}</select></label>
        <label class="l">${esc(t('Código'))}<textarea class="campo cod" name="code" rows="7" maxlength="20000" spellcheck="false" required></textarea></label>
        <label class="l">${esc(t('Etiquetas (separadas por comas)'))}<input class="campo" name="tags" maxlength="80"></label><p class="err" role="alert"></p><button class="btn btn-primario">${esc(t('Compartir'))}</button></form>` });
      const form = h.el.querySelector('form'); form.addEventListener('submit', async e => {
        e.preventDefault(); const b = form.querySelector('button'); b.disabled = true;
        try { const r = await m.publicar('library', Object.fromEntries(new FormData(form))); if (r.error) { form.querySelector('.err').textContent = t(r.error); b.disabled = false; } else { h.cerrar(); app.toast(t('Publicado')); hecho?.(); } }
        catch (x) { b.disabled = false; h.cerrar(); m.aviso(x); }
      });
    }

    function pantalla(el) {
      let tab = 'ej', q = '', lang = '', com = [], ultimo = null, hayMas = false, error = false, vivo = true, cargando = false;
      const base = () => (tab === 'ej' ? EJEMPLOS : com), vista = () => filtrar(base(), { q, lang });
      el.innerHTML = `<section class="soc rec-pant"><header class="soc-cab"><h1>${esc(t('Biblioteca'))}</h1><nav class="ins-tabs"><button class="chip on" data-tab="ej">${esc(t('Ejemplos'))}</button>${mf() ? `<button class="chip" data-tab="co">${esc(t('Comunidad'))}</button>` : ''}</nav>
        <div class="soc-bar"><input class="campo rec-q" type="search" placeholder="${esc(t('Buscar'))}" aria-label="${esc(t('Buscar'))}">${mf() ? `<button class="btn btn-primario rec-comp" data-a="compartir" hidden>${ico('plus')}${esc(t('Compartir'))}</button>` : ''}</div><div class="ins-tabs rec-langs"></div></header><div class="soc-lista rec-lista"></div><div class="rec-mas"></div></section>`;
      const $ = s => el.querySelector(s);
      const card = i => `<article class="post rec" data-k="${esc(i.id)}"><header><div><b>${esc(i.title)}</b><small>${esc(L.nombre(i.lang))}${i.name ? ' · ' + esc(i.name) : ''}</small></div>${i.cat ? `<span class="chip on">${esc(t(i.cat))}</span>` : ''}</header>
        ${i.desc ? `<p class="desc">${esc(corto(i.desc, 160))}</p>` : ''}<pre class="codigo"><code>${L.resaltar(corto(i.code, 420, 8), i.lang || 'txt')}</code></pre>${i.tags ? `<small class="tags">${esc(i.tags)}</small>` : ''}
        <footer class="rec-acc"><button class="btn" data-a="copiar">${ico('copy')}${esc(t('Copiar'))}</button><button class="btn" data-a="frag">${ico('mark')}${esc(t('Guardar en mis fragmentos'))}</button><button class="btn" data-a="arch">${ico('file')}${esc(t('Guardar en mis archivos'))}</button>${tab === 'co' ? `<button class="ib" data-a="ver" aria-label="${esc(t('Comentarios'))}">${ico('chat')}<span>${Number(i.comments) || 0}</span></button>` : ''}</footer></article>`;
      const pintaLista = () => {
        const v = vista(); $('.rec-lista').innerHTML = error ? `<p class="vacio">${esc(t('No se pudo cargar'))}</p>` : v.map(card).join('') || `<p class="vacio">${esc(t(cargando ? 'Cargando…' : 'Sin resultados'))}</p>`;
        $('.rec-mas').innerHTML = tab === 'co' && hayMas ? `<button class="btn" data-a="mas">${esc(t('Cargar más'))}</button>` : '';
      };
      const pintaFiltros = () => {
        el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); const c = $('.rec-comp'); if (c) c.hidden = tab !== 'co';
        const ls = [...new Set(base().map(i => i.lang).filter(Boolean))]; $('.rec-langs').innerHTML = ls.length > 1 ? `<button class="chip ${lang ? '' : 'on'}" data-l="">${esc(t('Todos'))}</button>` + ls.map(l => `<button class="chip ${lang === l ? 'on' : ''}" data-l="${esc(l)}">${esc(L.nombre(l))}</button>`).join('') : '';
      };
      const cargaCom = async (mas = false) => {
        cargando = true; pintaLista();
        try { const r = await mf().listar('library', 'recientes', mas ? ultimo : null); if (!vivo) return; com = mas ? [...com, ...r.items] : r.items; ultimo = r.ultimo; hayMas = r.hayMas; error = false; }
        catch (e) { console.warn('[biblioteca]', e); error = true; } cargando = false; if (vivo) { pintaFiltros(); pintaLista(); }
      };
      const click = async e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, card = b.closest('.post'), item = card && base().find(i => i.id === card.dataset.k);
        if (d.tab) { tab = d.tab; lang = ''; error = false; pintaFiltros(); pintaLista(); if (tab === 'co' && !com.length) cargaCom(); }
        else if (d.l !== undefined) { lang = d.l; pintaFiltros(); pintaLista(); }
        else if (d.a === 'compartir') compartir(() => cargaCom());
        else if (d.a === 'mas') cargaCom(true);
        else if (d.a === 'copiar' && item) { try { await navigator.clipboard.writeText(item.code); app.toast(t('Código copiado')); } catch (x) { app.toast(t('Sin permiso')); } }
        else if (d.a === 'frag' && item) { await guardarFragmento(item); app.toast(t('Guardado en tus fragmentos')); }
        else if (d.a === 'arch' && item) { const f = await guardarArchivo(item); if (f) app.navigate('ide/' + f.id); }
        else if (d.a === 'ver' && item) app.navigate(`social/post/library/${item.id}`);
      };
      const escribe = e => { if (e.target.matches('.rec-q')) { q = e.target.value; pintaLista(); } };
      pintaFiltros(); pintaLista(); el.addEventListener('click', click); el.addEventListener('input', escribe);
      return () => { vivo = false; el.removeEventListener('click', click); el.removeEventListener('input', escribe); };
    }
    return { ejemplos: () => EJEMPLOS, guardarFragmento, guardarArchivo, extPara, _biblioteca: pantalla };
  },
  routes: { biblioteca: (el, ctx, app) => app.use('recursos')._biblioteca(el) }
};
