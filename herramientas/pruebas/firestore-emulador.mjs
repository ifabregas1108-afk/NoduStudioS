/** Regresión de F-02 contra Firestore Emulator. Requiere firebase, firebase-tools y @firebase/rules-unit-testing. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const modules = process.env.NODU_TEST_MODULES || resolve(aqui, '../../node_modules');
const require = createRequire(resolve(modules, '..', '__nodustudio_firestore_test__.cjs'));
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { collection, doc, getCountFromServer, getDoc, setDoc, updateDoc } = require('firebase/firestore');
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) throw new Error('Ejecuta este test con Firebase Emulator; falta FIRESTORE_EMULATOR_HOST.');
const [emulatorHost, emulatorPort] = host.split(':');
const env = await initializeTestEnvironment({
  projectId: 'demo-nodustudio',
  firestore: {
    host: emulatorHost,
    port: Number(emulatorPort),
    rules: await readFile(resolve(aqui, '../../firestore.rules'), 'utf8')
  }
});

try {
  const uid = 'auditor-f02', db = env.authenticatedContext(uid, { email_verified: true }).firestore();
  await assertSucceeds(setDoc(doc(db, 'profiles', uid), { name: 'Auditor', ts: Date.now() }));
  const post = doc(db, 'wall', 'counter-probe');
  await assertSucceeds(setDoc(post, { uid, name: 'Auditor', title: 'F-02', desc: '', likes: 0 }));
  await assertFails(updateDoc(post, { comments: 1 }));
  await assertFails(updateDoc(post, { comments: -1 }));

  await assertSucceeds(setDoc(doc(db, 'wall', 'counter-probe', 'comments', 'comment-probe'), {
    uid, name: 'Auditor', text: 'Comentario de prueba local', owner: uid, ts: Date.now()
  }));
  const total = await getCountFromServer(collection(db, 'wall', 'counter-probe', 'comments'));
  const storedPost = await getDoc(post);
  assert.equal(total.data().count, 1, 'el total derivado debe reflejar el comentario creado');
  assert.equal('comments' in storedPost.data(), false, 'la publicación no almacena un contador de comentarios');
  console.log('firestore-emulador.mjs: F-02 bloquea incrementos/decrementos arbitrarios y deriva el conteo del subárbol comments');
} finally {
  await env.cleanup();
}
