// The second step when signing in: codes that change every 30 seconds (TOTP, RFC 6238), which any authenticator app makes, and backup codes for a lost phone.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes) {
  let out = '', bits = 0, value = 0;
  for (const b of bytes) { value = (value << 8 | b) & 0xffff; bits += 8; while (bits >= 5) { out += LETTERS[value >> (bits -= 5) & 31]; } }
  return bits ? out + LETTERS[value << 5 - bits & 31] : out;
}
function bytesOf(text) {
  const out = []; let bits = 0, value = 0;
  for (const c of text) { value = (value << 5 | LETTERS.indexOf(c)) & 0xffff; bits += 5; if (bits >= 8) out.push(value >> (bits -= 8) & 255); }
  return Buffer.from(out);
}
export const newSecret = () => base32(randomBytes(20));
export const isSecret = text => /^[A-Z2-7]{32}$/.test(text);
// 80 bits each, in groups that can be copied by hand.
export const newCodes = () => Array.from({ length: 8 }, () => base32(randomBytes(10)).match(/.{4}/g).join('-'));

export const stepAt = ms => Math.floor(ms / 30000);
export function codeAt(secret, step) {
  const count = Buffer.alloc(8); count.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', bytesOf(secret)).update(count).digest(), at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const tidy = raw => String(raw ?? '').slice(0, 60).toUpperCase().replace(/[\s-]/g, '');
// One step early or late is allowed, because clocks of phones differ. Returns the step, or null.
export function stepOf(secret, raw, ms) {
  const code = tidy(raw), now = stepAt(ms);
  return [now, now - 1, now + 1].find(step => equal(codeAt(secret, step), code)) ?? null;
}
export const backupOf = (codes, raw) => codes.findIndex(c => equal(tidy(c), tidy(raw)));

// Locked with a key that only the right password gives.
export function lock(key, data) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv), body = Buffer.concat([c.update(JSON.stringify(data)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export function unlock(key, text) {
  const all = Buffer.from(text, 'base64'), d = createDecipheriv('aes-256-gcm', key, all.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(all.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(all.subarray(28)), d.final()]));
}
