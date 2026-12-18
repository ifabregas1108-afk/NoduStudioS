/**
 * cuenta/legal.js — INFORMACIÓN LEGAL
 * Absorbe: PolityFAQs.js y Eula&rgpduser.js. Pantallas: #/legal/privacidad · #/legal/terminos · #/legal/almacenamiento · #/legal/faq
 * Se pueden ver SIN elegir modo de acceso (el guard de cuenta.js las deja pasar), para enlazarlas desde el acceso.
 * Idiomas: español y inglés (los demás idiomas muestran la versión en inglés).
 * ⚠ ANTES DE PUBLICAR: rellena el objeto LEGAL de abajo (responsable, correo, país). Mientras haya datos entre [corchetes] se muestra un
 *   aviso amarillo. Estos textos son una PLANTILLA ajustada a lo que hace la app; no son asesoramiento jurídico: pide que los revise un abogado.
 * Los textos describen el funcionamiento real: si añades analítica, publicidad, pagos u otros proveedores, actualiza las secciones afectadas.
 * API (app.use('legal')): documento(id) pendiente()      Funciones puras: rellena(texto) documentoDe(id, idioma)
 */
import { esc } from '../main.js';
export const LEGAL = { resp: '[NOMBRE O EMPRESA]', correo: '[CORREO DE CONTACTO]', pais: '[PAÍS]', edad: 14, actualizado: '2026-10-29' };
export const pendiente = () => Object.values(LEGAL).some(v => typeof v === 'string' && v.startsWith('['));
export const rellena = txt => txt.replace(/\{(resp|correo|pais|edad)\}/g, (_, k) => LEGAL[k]);
export const IDS = ['privacidad', 'terminos', 'almacenamiento', 'faq'];
export const DOCS = {
  privacidad: {
    es: { t: 'Política de privacidad', s: [
      ['Quién es el responsable', ['{resp} ({pais}) es responsable del tratamiento de tus datos. Contacto: {correo}.']],
      ['Qué datos tratamos', ['Cuenta: correo, nombre de usuario y, si entras con Google, tu nombre e identificador de Google.', 'Contenido: tus archivos (solo si sincronizas con la nube), tu perfil público, tus publicaciones, comentarios y likes, y las denuncias que envíes.', 'Datos técnicos: los proveedores de acceso y alojamiento (Google Firebase y Netlify) pueden registrar tu dirección IP y datos del dispositivo para que el servicio funcione y sea seguro.', 'Comentarios: si nos envías comentarios o reportas un problema, guardamos tu mensaje, su tipo y tu cuenta, y solo si lo marcas, datos técnicos (versión de la aplicación, navegador, tamaño de pantalla, idioma, pantalla actual y modo de uso) y tu correo para poder responderte.']],
      ['Qué es público y qué es privado', ['Son públicos tu nombre de usuario y lo que publiques, comentes o compartas en el muro, el foro y la biblioteca.', 'Son privados tus archivos, tu historial de versiones, tus fragmentos y tus ajustes: se guardan en tu dispositivo y, solo si sincronizas, en tu espacio privado de la nube.']],
      ['Para qué usamos tus datos', ['Para darte el servicio (cuenta, sincronización, publicar y comentar), mantenerlo seguro, moderar el contenido denunciado y cumplir obligaciones legales. No vendemos tus datos. Esta versión no incluye publicidad ni analítica de terceros.']],
      ['Con quién se comparten', ['Con nuestros proveedores técnicos: Google Firebase (acceso y base de datos) y Netlify (alojamiento). Pueden estar fuera del Espacio Económico Europeo, con las garantías que ofrecen esos proveedores. Si ejecutas Python o SQL, o tu proyecto usa librerías de una CDN, tu navegador descarga esos archivos de jsDelivr u otras CDN, que pueden ver tu dirección IP.']],
      ['Cuánto tiempo los conservamos', ['Mientras tengas la cuenta. Al eliminarla se borran tu perfil, tus archivos en la nube y tus publicaciones. Tus comentarios en publicaciones de otras personas pueden permanecer: bórralos antes, o escríbenos y los quitamos.', 'Los comentarios y reportes que nos envías se conservan mientras sirvan para resolver el problema y después se eliminan.']],
      ['Tus derechos', ['Puedes acceder a tus datos y descargarlos (Perfil → Exportar mis datos), corregirlos (Perfil → Cambiar nombre) y suprimirlos (Perfil → Eliminar cuenta). También puedes pedir por correo la limitación, la oposición o la portabilidad, y reclamar ante la autoridad de protección de datos de tu país.']],
      ['Menores', ['El servicio es para personas de {edad} años o más.']],
      ['Cambios', ['Si cambiamos esta política lo indicaremos aquí con una nueva fecha.']]] },
    en: { t: 'Privacy policy', s: [
      ['Who is responsible', ['{resp} ({pais}) is the controller of your data. Contact: {correo}.']],
      ['What data we process', ['Account: email, username and, if you sign in with Google, your Google name and identifier.', 'Content: your files (only if you sync to the cloud), your public profile, your posts, comments and likes, and any reports you send.', 'Technical data: our sign-in and hosting providers (Google Firebase and Netlify) may log your IP address and device data so the service works and stays secure.', 'Feedback: if you send feedback or report a problem, we store your message, its type and your account and, only if you tick the options, technical data (app version, browser, screen size, language, current screen and usage mode) and your email so we can reply.']],
      ['What is public and what is private', ['Your username and anything you post, comment or share on the wall, forum and library are public.', 'Your files, version history, snippets and settings are private: they are stored on your device and, only if you sync, in your private cloud space.']],
      ['What we use your data for', ['To provide the service (account, sync, posting and commenting), keep it secure, moderate reported content and meet legal obligations. We do not sell your data. This version includes no advertising or third-party analytics.']],
      ['Who we share it with', ['With our technical providers: Google Firebase (sign-in and database) and Netlify (hosting). They may be located outside the European Economic Area, under the safeguards those providers offer. If you run Python or SQL, or your project uses CDN libraries, your browser downloads those files from jsDelivr or other CDNs, which can see your IP address.']],
      ['How long we keep it', ['While you have an account. Deleting it removes your profile, cloud files and posts. Your comments on other people’s posts may remain: delete them first, or email us and we will remove them.', 'Feedback and problem reports you send are kept while they help resolve the issue and are then deleted.']],
      ['Your rights', ['You can access and download your data (Profile → Export my data), correct it (Profile → Change name) and delete it (Profile → Delete account). You can also ask by email for restriction, objection or portability, and complain to the data protection authority in your country.']],
      ['Minors', ['The service is for people aged {edad} or over.']],
      ['Changes', ['If we change this policy we will say so here with a new date.']]] }
  },
  terminos: {
    es: { t: 'Términos de uso', s: [
      ['Qué es este servicio', ['Es un editor de código en el navegador con un espacio social (muro y foro) y una biblioteca de recursos. Al usarlo aceptas estos términos.']],
      ['Tu cuenta', ['Eres responsable de tu cuenta y de lo que se haga con ella. Debes tener {edad} años o más y dar datos veraces. Puedes usar el editor sin cuenta.']],
      ['Tu contenido', ['Sigues siendo propietario de lo que creas. Al publicarlo en el muro, el foro o la biblioteca nos das permiso para mostrarlo y almacenarlo en el servicio mientras esté publicado. No publiques lo que no puedas compartir (código con una licencia que lo prohíba, datos personales de otras personas, claves o contraseñas).']],
      ['Conducta', ['No uses el servicio para malware, acoso, contenido ilegal u ofensivo, spam, suplantación de identidad ni para vulnerar derechos de otros. Podemos retirar contenido y suspender cuentas que incumplan estas normas. Puedes denunciar contenido con el botón Denunciar.']],
      ['Tu código', ['El código que ejecutas en la vista previa corre en tu dispositivo, en un entorno aislado. Eres responsable de lo que ejecutas y de tener copias de seguridad de tus archivos (puedes exportarlos desde el Perfil).']],
      ['Sin garantías', ['El servicio se ofrece «tal cual», sin garantía de disponibilidad ni de que esté libre de errores. En la medida que permita la ley, {resp} no responde de pérdidas de datos ni de daños indirectos.']],
      ['Fin del servicio', ['Puedes eliminar tu cuenta en cualquier momento desde el Perfil. Podemos modificar o cerrar el servicio avisando con antelación razonable.']],
      ['Ley aplicable y contacto', ['Estos términos se rigen por la ley de {pais}. Escríbenos a {correo}.']]] },
    en: { t: 'Terms of use', s: [
      ['What this service is', ['A browser-based code editor with a social space (wall and forum) and a library of resources. By using it you accept these terms.']],
      ['Your account', ['You are responsible for your account and what is done with it. You must be {edad} or older and give truthful details. You can use the editor without an account.']],
      ['Your content', ['You keep ownership of what you create. By posting it on the wall, forum or library you allow us to display and store it in the service while it is published. Do not post what you cannot share (code under a licence that forbids it, other people’s personal data, keys or passwords).']],
      ['Conduct', ['Do not use the service for malware, harassment, illegal or offensive content, spam, impersonation or to infringe others’ rights. We may remove content and suspend accounts that break these rules. You can report content with the Report button.']],
      ['Your code', ['Code you run in the preview runs on your device in an isolated environment. You are responsible for what you run and for keeping backups of your files (you can export them from Profile).']],
      ['No warranties', ['The service is provided “as is”, with no guarantee of availability or of being error-free. To the extent the law allows, {resp} is not liable for data loss or indirect damages.']],
      ['End of service', ['You can delete your account at any time from Profile. We may change or close the service with reasonable notice.']],
      ['Governing law and contact', ['These terms are governed by the law of {pais}. Write to us at {correo}.']]] }
  },
  almacenamiento: {
    es: { t: 'Cookies y almacenamiento', s: [
      ['Sin cookies de seguimiento', ['No usamos cookies de publicidad ni de análisis. Solo guardamos en tu dispositivo lo imprescindible para que la aplicación funcione, por lo que no necesita tu consentimiento previo.']],
      ['Qué guardamos en tu dispositivo', ['IndexedDB: tus archivos, historial de versiones, fragmentos y ajustes.', 'Almacenamiento local: tema, idioma y si tenías la sesión iniciada.', 'Caché de la aplicación: archivos para que funcione sin conexión.', 'Firebase: guarda tu sesión iniciada para no pedirte la contraseña cada vez.']],
      ['Cómo borrarlo', ['Desde los ajustes de tu navegador (datos del sitio). Ojo: si no has sincronizado ni exportado, borrar esos datos elimina tus archivos.']]] },
    en: { t: 'Cookies and storage', s: [
      ['No tracking cookies', ['We use no advertising or analytics cookies. We only store on your device what the app needs to work, so it does not require prior consent.']],
      ['What we store on your device', ['IndexedDB: your files, version history, snippets and settings.', 'Local storage: theme, language and whether you were signed in.', 'App cache: files so it works offline.', 'Firebase: keeps your session so you do not have to sign in every time.']],
      ['How to delete it', ['From your browser settings (site data). Careful: if you have not synced or exported, deleting that data deletes your files.']]] }
  },
  faq: {
    es: { t: 'Preguntas frecuentes', s: [
      ['¿Necesito una cuenta?', ['No. El editor funciona sin cuenta y sin conexión. La cuenta sirve para sincronizar con la nube y participar en el muro, el foro y la biblioteca.']],
      ['¿Dónde se guardan mis archivos?', ['En tu dispositivo. Solo se suben a la nube si inicias sesión y pulsas sincronizar.']],
      ['¿Qué pasa si pierdo mi dispositivo?', ['Si no sincronizaste ni exportaste, tus archivos se pierden. Sincroniza o exporta de vez en cuando.']],
      ['¿Cómo exporto mis datos?', ['En Perfil → Exportar mis datos descargas un archivo con todos tus archivos.']],
      ['¿Cómo elimino mi cuenta?', ['En Perfil → Eliminar cuenta. Se borran tu perfil, tus archivos en la nube y tus publicaciones; tus archivos del dispositivo se conservan.']],
      ['¿Quién ve lo que publico?', ['Cualquiera: el muro, el foro y la biblioteca son públicos. Tus archivos no, salvo lo que publiques o compartas.']],
      ['¿Es seguro ejecutar código aquí?', ['El código de la vista previa se ejecuta en un entorno aislado que no puede leer tus archivos ni tu sesión y que, por defecto, no puede conectarse a internet, enviar formularios ni abrir ventanas por su cuenta. Aun así, ejecuta solo código en el que confíes.']],
      ['¿Cómo denuncio algo?', ['Abre la publicación y pulsa Denunciar.']],
      ['¿Qué pasa si edito el mismo archivo en dos dispositivos?', ['No se pierde nada. Si cambiaste el archivo en los dos antes de sincronizar, se queda tu versión de este dispositivo y la otra se guarda como una copia llamada «nombre (conflicto)». Revisa las dos y borra la que no necesites.']],
      ['¿Cómo envío comentarios o reporto un problema?', ['En el menú de tu avatar → Enviar comentarios. Necesitas una cuenta con el correo verificado.']]] },
    en: { t: 'Frequently asked questions', s: [
      ['Do I need an account?', ['No. The editor works without an account and offline. An account lets you sync to the cloud and take part in the wall, forum and library.']],
      ['Where are my files stored?', ['On your device. They only go to the cloud if you sign in and press sync.']],
      ['What if I lose my device?', ['If you did not sync or export, your files are lost. Sync or export from time to time.']],
      ['How do I export my data?', ['In Profile → Export my data you download a file with all your files.']],
      ['How do I delete my account?', ['In Profile → Delete account. Your profile, cloud files and posts are deleted; files on your device are kept.']],
      ['Who sees what I post?', ['Anyone: the wall, forum and library are public. Your files are not, unless you post or share them.']],
      ['Is it safe to run code here?', ['Preview code runs in an isolated environment that cannot read your files or your session and that, by default, cannot connect to the internet, submit forms or open windows on its own. Still, only run code you trust.']],
      ['How do I report something?', ['Open the post and press Report.']],
      ['What if I edit the same file on two devices?', ['Nothing is lost. If you changed the file on both before syncing, your version on this device stays and the other one is saved as a copy named “name (conflict)”. Review both and delete the one you do not need.']],
      ['How do I send feedback or report a problem?', ['In your avatar menu → Send feedback. You need an account with a verified email.']]] }
  }
};
/** Devuelve el documento en el idioma pedido (es -> español; cualquier otro -> inglés) con los datos del responsable ya rellenos. */
export function documentoDe(id, idioma = 'es') {
  const d = DOCS[id]?.[idioma === 'es' ? 'es' : 'en']; if (!d) return null;
  return { id, titulo: d.t, secciones: d.s.map(([h, ps]) => ({ h, ps: ps.map(rellena) })) };
}
export default {
  name: 'legal', deps: [],
  init(app) {
    const t = k => (app.has('idiomas') ? app.use('idiomas').T(k) : k), idioma = () => (app.has('idiomas') ? app.use('idiomas').idioma() : 'es');
    const ui = () => (app.has('ui') ? app.use('ui') : null), ico = n => (ui() ? ui().ico(n) : '');
    const etiqueta = { privacidad: 'Privacidad', terminos: 'Términos', almacenamiento: 'Cookies', faq: 'Preguntas frecuentes' };
    function pantalla(el, ctx) {
      const id = IDS.includes(ctx.params[0]) ? ctx.params[0] : 'privacidad', d = documentoDe(id, idioma()), dentro = app.has('cuenta') && app.use('cuenta').modo();
      const cuerpo = id === 'faq' ? d.secciones.map(s => `<details><summary>${esc(s.h)}</summary>${s.ps.map(p => `<p>${esc(p)}</p>`).join('')}</details>`).join('')
        : d.secciones.map((s, i) => `<h2>${i + 1}. ${esc(s.h)}</h2>${s.ps.map(p => `<p>${esc(p)}</p>`).join('')}`).join('');
      el.innerHTML = `<section class="legal"><header class="legal-cab"><a class="ib" href="#/${dentro ? 'inicio' : 'login'}" aria-label="${esc(t('Volver'))}">${ico('back')}</a><div><h1>${esc(d.titulo)}</h1><small>${esc(t('Última actualización'))}: ${esc(LEGAL.actualizado)}</small></div></header>
        <nav class="ins-tabs">${IDS.map(k => `<a class="chip ${k === id ? 'on' : ''}" href="#/legal/${k}">${esc(t(etiqueta[k]))}</a>`).join('')}</nav>
        ${pendiente() ? `<p class="aviso-dev">Faltan datos del responsable: completa el objeto LEGAL en cuenta/legal.js antes de publicar.</p>` : ''}<div class="legal-cuerpo">${cuerpo}</div></section>`;
    }
    return { documento: id => documentoDe(id, idioma()), pendiente, _legal: pantalla };
  },
  routes: { legal: (el, ctx, app) => app.use('legal')._legal(el, ctx) }
};
