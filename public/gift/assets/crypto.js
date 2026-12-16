/* تشفير المحتوى — بيستخدمه التطبيق ولوحة التعديل.
   الكلمة بتتحول لمفتاح بـ PBKDF2، والمحتوى بيتشفر بـ AES-GCM. */

const HK = (() => {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function b64(bytes) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  }
  function unb64(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function derive(password, saltB64, iterations) {
    const salt = unb64(saltB64);
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }

  async function encryptJSON(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: b64(iv), data: b64(new Uint8Array(ct)) };
  }

  async function decryptJSON(key, ivB64, dataB64) {
    const iv = unb64(ivB64);
    const ct = unb64(dataB64);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return JSON.parse(dec.decode(pt));
  }

  async function encryptBytes(key, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
    return { iv: b64(iv), bytes: new Uint8Array(ct) };
  }

  async function decryptBytes(key, ivB64, bytes) {
    const iv = unb64(ivB64);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, bytes));
  }

  function newSalt() {
    const s = crypto.getRandomValues(new Uint8Array(16));
    return b64(s);
  }

  return { b64, unb64, derive, encryptJSON, decryptJSON, encryptBytes, decryptBytes, newSalt };
})();
