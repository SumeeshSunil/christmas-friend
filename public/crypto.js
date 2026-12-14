const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const authString = bytes => encode(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function derive(passphrase, salt) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, material, 512));
  return { wrapping: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), auth: authString(bits.slice(32)) };
}

export async function createIdentity(passphrase) {
  const keys = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const { wrapping, auth } = await derive(passphrase, salt);
  const privateKey = await crypto.subtle.exportKey('pkcs8', keys.privateKey);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapping, privateKey);
  return { publicKey: await crypto.subtle.exportKey('jwk', keys.publicKey), envelope: { salt: encode(salt), iv: encode(iv), data: encode(data) }, auth };
}

export async function unlockIdentity(passphrase, envelope) {
  const { wrapping, auth } = await derive(passphrase, decode(envelope.salt));
  let raw;
  try { raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(envelope.iv) }, wrapping, decode(envelope.data)); }
  catch { throw new Error('That passphrase didn’t unlock your invitation. Check it and try again.'); }
  const privateKey = await crypto.subtle.importKey('pkcs8', raw, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  return { privateKey, auth };
}

export async function decryptResult(ciphertext, privateKey) {
  const keyBytes = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, decode(ciphertext.key));
  const resultKey = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(ciphertext.iv) }, resultKey, decode(ciphertext.data));
  return JSON.parse(new TextDecoder().decode(data));
}
