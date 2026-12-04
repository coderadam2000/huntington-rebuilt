'use strict';
// Ed25519 (RFC 8032, the same as gv/vendor/ed25519.js), SHA-256 helpers.
const crypto = require('crypto');

const PKCS8 = Buffer.from('302e020100300506032b657004220420', 'hex');
const SPKI = Buffer.from('302a300506032b6570032100', 'hex');

function fromSeed(seed) {
  seed = Buffer.isBuffer(seed) ? seed : Buffer.from(seed, 'hex');
  if (seed.length !== 32) throw new Error('ed25519 seed must be 32 bytes');
  const priv = crypto.createPrivateKey({ key: Buffer.concat([PKCS8, seed]), format: 'der', type: 'pkcs8' });
  const pub = crypto.createPublicKey(priv).export({ format: 'der', type: 'spki' }).subarray(12);
  return { priv, pubHex: pub.toString('hex') };
}
function sign(kp, msg) { return crypto.sign(null, Buffer.from(String(msg), 'utf8'), kp.priv).toString('hex'); }
function verify(pubHex, msg, sigHex) {
  try {
    if (!/^[0-9a-f]{64}$/.test(pubHex) || !/^[0-9a-f]{128}$/.test(sigHex)) return false;
    const key = crypto.createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(pubHex, 'hex')]), format: 'der', type: 'spki' });
    return crypto.verify(null, Buffer.from(String(msg), 'utf8'), key, Buffer.from(sigHex, 'hex'));
  } catch (e) { return false; }
}
const sha256hex = (s) => crypto.createHash('sha256').update(s).digest('hex');
const randHex = (n) => crypto.randomBytes(n).toString('hex');
// The keys a recovery key stands for (gv/core.js begin()): userId = sha256(key), keypair from sha256('gv-seed|' + key).
function fromRecoveryKey(key) {
  const kp = fromSeed(crypto.createHash('sha256').update('gv-seed|' + key).digest());
  return { userId: sha256hex(key), kp, pub: kp.pubHex };
}
// Leading zero bits of sha256(prefix + nonce) (gv/core.js proofOfWork()).
function powBits(prefix, nonce) {
  const h = crypto.createHash('sha256').update(prefix + nonce).digest();
  let z = 0;
  for (const b of h) { if (b === 0) { z += 8; continue; } z += Math.clz32(b) - 24; break; }
  return z;
}
module.exports = { fromSeed, sign, verify, sha256hex, randHex, fromRecoveryKey, powBits };
