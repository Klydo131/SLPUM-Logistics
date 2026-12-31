import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { backupOf, base32, codeAt, isSecret, lock, newCodes, newSecret, stepAt, stepOf, unlock } from '../lib/second.mjs';

// The key and the times of RFC 6238, appendix B, with the last 6 of its 8 numbers.
const secret = base32(Buffer.from('12345678901234567890'));
test('the codes are those of the standard', () => {
  assert.equal(secret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  for (const [at, code] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']]) assert.equal(codeAt(secret, stepAt(at * 1000)), code);
});
test('a clock may be half a minute wrong, and no more', () => { const ms = 1234567890e3, now = stepAt(ms); for (const n of [-1, 0, 1]) assert.equal(stepOf(secret, codeAt(secret, now + n), ms), now + n); for (const n of [-2, 2]) assert.equal(stepOf(secret, codeAt(secret, now + n), ms), null); for (const bad of ['', null, '0059245', {}]) assert.equal(stepOf(secret, bad, ms), null); });
test('secrets and backup codes are long, and all different', () => { assert.ok(isSecret(newSecret())); assert.notEqual(newSecret(), newSecret()); const codes = newCodes(); assert.equal(new Set(codes).size, 8); assert.match(codes[0], /^([A-Z2-7]{4}-){3}[A-Z2-7]{4}$/); assert.equal(backupOf(codes, ' ' + codes[3].toLowerCase().replaceAll('-', '')), 3); assert.equal(backupOf(codes, ''), -1); });
test('only the right key opens the lock, and a changed text does not open at all', () => { const key = randomBytes(32), text = lock(key, { a: 1 }); assert.deepEqual(unlock(key, text), { a: 1 }); assert.throws(() => unlock(randomBytes(32), text)); const bad = Buffer.from(text, 'base64'); bad[30] ^= 1; assert.throws(() => unlock(key, bad.toString('base64'))); });
