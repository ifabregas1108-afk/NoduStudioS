/**
 * servidor/set-admin.js — HACE ADMINISTRADOR A UNA CUENTA (se ejecuta en TU ordenador, no en la web)
 * 1) npm i firebase-admin
 * 2) Firebase > Configuración del proyecto > Cuentas de servicio > "Generar nueva clave privada" -> guárdala como clave.json JUNTO a este archivo.
 *    ⚠ clave.json es SECRETA: no la subas a Netlify, no la pegues en ningún chat, no la guardes en el repositorio (añádela a .gitignore).
 * 3) node servidor/set-admin.js tu@correo.com            (para quitar el permiso:  node servidor/set-admin.js tu@correo.com quitar)
 * 4) Cierra sesión y vuelve a entrar en la app para que el permiso llegue a tu cuenta.
 */
const admin = require('firebase-admin');
admin.initializeApp({ credential: admin.credential.cert(require('./clave.json')) });
const [correo, accion] = process.argv.slice(2);
if (!correo) { console.log('Uso: node servidor/set-admin.js correo [quitar]'); process.exit(1); }
admin.auth().getUserByEmail(correo)
  .then(u => admin.auth().setCustomUserClaims(u.uid, { admin: accion !== 'quitar' }).then(() => console.log(`${correo}: administrador = ${accion !== 'quitar'}. Cierra sesión y vuelve a entrar.`)))
  .catch(e => { console.error('Error:', e.message); process.exit(1); });
