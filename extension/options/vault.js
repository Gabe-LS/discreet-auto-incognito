// Encryption for the readable copy of the list (settings page only).
//
// - An ECDH P-256 key pair is created with the password.
// - The private key is stored encrypted with AES-GCM under PBKDF2(password).
// - Entries are sealed to the public key (ephemeral ECDH + AES-GCM), so new
//   entries can be added while locked. Only the password can open them.

import { enc, toB64, fromB64 } from '../lib.js';

const ITER = 600000;
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
const AES = { name: 'AES-GCM', length: 256 };
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const S = crypto.subtle;

async function passwordKey(password, salt, iterations) {
  const base = await S.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, AES, false, ['encrypt', 'decrypt']);
}

async function encrypt(key, bytes) {
  const iv = rnd(12);
  return { iv: toB64(iv), ct: toB64(await S.encrypt({ name: 'AES-GCM', iv }, key, bytes)) };
}
const decrypt = (key, { iv, ct }) => S.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, key, fromB64(ct));

async function wrapPrivate(privateKey, password) {
  const salt = rnd(16);
  const pkcs8 = await S.exportKey('pkcs8', privateKey);
  return { kdf: { salt: toB64(salt), iter: ITER }, priv: await encrypt(await passwordKey(password, salt, ITER), pkcs8) };
}

/** New vault. Returns the storage fields and the in-memory private key. */
export async function createVault(password) {
  const kp = await S.generateKey(ECDH, true, ['deriveKey']);
  const fields = {
    ...(await wrapPrivate(kp.privateKey, password)),
    pub: toB64(await S.exportKey('raw', kp.publicKey)),
    hkey: toB64(rnd(32)), // HMAC key for the matching hashes
    vault: [],
    hashes: [],
    depth: 0,
  };
  return { fields, privateKey: kp.privateKey };
}

/** Private key, or null if the password is wrong. */
export async function unlock(password, { kdf, priv }) {
  try {
    const key = await passwordKey(password, fromB64(kdf.salt), kdf.iter);
    return await S.importKey('pkcs8', await decrypt(key, priv), ECDH, true, ['deriveKey']);
  } catch {
    return null;
  }
}

/** The private key as base64 PKCS#8 (kept only in memory-only session storage). */
export const exportPrivate = async (privateKey) => toB64(await S.exportKey('pkcs8', privateKey));
export const importPrivate = (b64) => S.importKey('pkcs8', fromB64(b64), ECDH, true, ['deriveKey']);

/** Storage fields for a new password (the list itself does not change). */
export const changePassword = (privateKey, password) => wrapPrivate(privateKey, password);

export async function seal(pubB64, value) {
  const pub = await S.importKey('raw', fromB64(pubB64), ECDH, false, []);
  const eph = await S.generateKey(ECDH, true, ['deriveKey']);
  const key = await S.deriveKey({ name: 'ECDH', public: pub }, eph.privateKey, AES, false, ['encrypt']);
  return { epk: toB64(await S.exportKey('raw', eph.publicKey)), ...(await encrypt(key, enc.encode(JSON.stringify(value)))) };
}

export async function open(privateKey, box) {
  const epk = await S.importKey('raw', fromB64(box.epk), ECDH, false, []);
  const key = await S.deriveKey({ name: 'ECDH', public: epk }, privateKey, AES, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await decrypt(key, box)));
}
