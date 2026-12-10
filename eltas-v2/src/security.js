'use strict';
const crypto = require('node:crypto');
const { db } = require('./db');

/* ---------- Parola (scrypt, yerleşik crypto) ---------- */
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 };

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: SCRYPT.maxmem });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), expected.length, { N: +N, r: +r, p: +p, maxmem: SCRYPT.maxmem });
  return crypto.timingSafeEqual(actual, expected);
}

// Kullanıcı yoksa da aynı süreyi harcamak için (kullanıcı adı tahminini zorlaştırır)
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

const COMMON = new Set(['123456789012', 'qwertyuiopas', 'password1234', 'parola123456', 'eltas1234567', 'eltasmagazalari', 'bilecik11000', 'sifre1234567', 'administrator']);
function passwordProblem(password, username = '') {
  if (typeof password !== 'string' || password.length < 12) return 'Parola en az 12 karakter olmalı.';
  if (password.length > 200) return 'Parola en fazla 200 karakter olabilir.';
  if (COMMON.has(password.toLowerCase())) return 'Bu parola çok yaygın, başka bir parola seçin.';
  if (username && password.toLowerCase().includes(username.toLowerCase())) return 'Parola kullanıcı adını içeremez.';
  if (new Set(password).size < 6) return 'Parola çok fazla tekrar eden karakter içeriyor.';
  return null;
}

function generateTempPassword() {
  // Okunması kolay, karışabilecek karakterler (0/O, 1/l/I) çıkarılmış
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(16);
  let out = '';
  for (let i = 0; i < 16; i++) out += alphabet[bytes[i] % alphabet.length];
  return out.replace(/(.{4})(?!$)/g, '$1-');
}

/* ---------- İki adımlı doğrulama (TOTP, RFC 6238) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(str) {
  const clean = String(str).toUpperCase().replace(/=+$/, '').replace(/\s/g, '');
  let bits = 0, value = 0; const out = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx === -1) throw new Error('geçersiz base32');
    value = (value << 5) | idx; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function generateTotpSecret() { return base32Encode(crypto.randomBytes(20)); }

function hotp(secretB32, counter) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', base32Decode(secretB32)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, '0');
}

/** Doğruysa kullanılan zaman adımını döndürür, değilse null. lastStep: tekrar kullanımı engeller. */
function verifyTotp(secretB32, code, lastStep = 0, now = Date.now()) {
  if (!/^\d{6}$/.test(String(code || ''))) return null;
  const step = Math.floor(now / 1000 / 30);
  for (const s of [step - 1, step, step + 1]) {
    if (s <= lastStep) continue;
    const expected = hotp(secretB32, s);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(code)))) return s;
  }
  return null;
}

function totpUri(secret, username) {
  const label = encodeURIComponent(`Eltaş Yönetim:${username}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('Eltaş Yönetim')}&algorithm=SHA1&digits=6&period=30`;
}

/* ---------- Oturumlar ---------- */
const IDLE_MS = 30 * 60 * 1000;          // 30 dk hareketsizlik
const ABSOLUTE_MS = 8 * 60 * 60 * 1000;  // en fazla 8 saat
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function createSession(userId, ip, userAgent) {
  const token = crypto.randomBytes(32).toString('base64url');
  const csrf = crypto.randomBytes(32).toString('base64url');
  const publicId = crypto.randomBytes(9).toString('base64url');
  const now = Date.now();
  db.prepare('INSERT INTO sessions (token_hash, public_id, user_id, csrf_token, ip, user_agent, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(sha256(token), publicId, userId, csrf, ip, String(userAgent || '').slice(0, 200), now, now);
  return token;
}

function loadSession(token) {
  if (!token || typeof token !== 'string' || token.length > 100) return null;
  const hash = sha256(token);
  const row = db.prepare(`
    SELECT s.*, u.username, u.display_name, u.role, u.branch, u.totp_enabled, u.must_change_password, u.disabled
    FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).get(hash);
  if (!row) return null;
  const now = Date.now();
  if (row.disabled || now - row.last_seen_at > IDLE_MS || now - row.created_at > ABSOLUTE_MS) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash);
    return null;
  }
  // Her istekte yazmamak için en fazla dakikada bir güncelle
  if (now - row.last_seen_at > 60_000) db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').run(now, hash);
  return row;
}

function destroySession(token) { if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token)); }
function destroyUserSessions(userId, exceptTokenHash = null) {
  if (exceptTokenHash) db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, exceptTokenHash);
  else db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}
function purgeExpiredSessions() {
  const now = Date.now();
  db.prepare('DELETE FROM sessions WHERE last_seen_at < ? OR created_at < ?').run(now - IDLE_MS, now - ABSOLUTE_MS);
}

/* ---------- Basit hız sınırlayıcı (bellek içi, sabit pencere) ---------- */
function rateLimiter({ windowMs, max }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now > v.reset) hits.delete(k); }, windowMs).unref();
  return {
    hit(key) {
      const now = Date.now();
      let e = hits.get(key);
      if (!e || now > e.reset) { e = { count: 0, reset: now + windowMs }; hits.set(key, e); }
      e.count++;
      return { allowed: e.count <= max, retryAfterSec: Math.ceil((e.reset - now) / 1000) };
    },
    reset(key) { hits.delete(key); },
  };
}

/* ---------- Hesap kilitleme ---------- */
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
function registerFailure(user) {
  const failed = user.failed_count + 1;
  const lockedUntil = failed >= MAX_FAILED ? Date.now() + LOCK_MS : 0;
  db.prepare('UPDATE users SET failed_count = ?, locked_until = ? WHERE id = ?').run(failed >= MAX_FAILED ? 0 : failed, lockedUntil, user.id);
  return lockedUntil;
}
function registerSuccess(userId) {
  db.prepare('UPDATE users SET failed_count = 0, locked_until = 0, last_login_at = ? WHERE id = ?').run(Date.now(), userId);
}

/* ---------- 2FA bekleyen girişler (parola doğru, kod bekleniyor) ---------- */
const pending2fa = new Map();
setInterval(() => { const now = Date.now(); for (const [k, v] of pending2fa) if (now > v.expires) pending2fa.delete(k); }, 60_000).unref();
function createPending2fa(userId) {
  const token = crypto.randomBytes(24).toString('base64url');
  pending2fa.set(token, { userId, expires: Date.now() + 5 * 60 * 1000, attempts: 0 });
  return token;
}
function getPending2fa(token) {
  const p = pending2fa.get(token);
  if (!p || Date.now() > p.expires) { pending2fa.delete(token); return null; }
  return p;
}
function consumePending2fa(token) { pending2fa.delete(token); }

/* ---------- Yardımcılar ---------- */
function safeEqual(a, b) {
  const ba = Buffer.from(String(a || '')); const bb = Buffer.from(String(b || ''));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!(k in out)) out[k] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

// IP adresini ham hâliyle saklamak yerine tuzlu özetini saklıyoruz (KVKK: veri minimizasyonu)
const IP_SALT = process.env.ELTAS_IP_SALT || crypto.randomBytes(16).toString('hex');
const hashIp = (ip) => sha256(IP_SALT + String(ip || '')).slice(0, 32);

module.exports = {
  hashPassword, verifyPassword, DUMMY_HASH, passwordProblem, generateTempPassword,
  generateTotpSecret, verifyTotp, totpUri, hotp, base32Encode, base32Decode,
  createSession, loadSession, destroySession, destroyUserSessions, purgeExpiredSessions, sha256,
  rateLimiter, registerFailure, registerSuccess, MAX_FAILED, LOCK_MS,
  createPending2fa, getPending2fa, consumePending2fa,
  safeEqual, parseCookies, hashIp, IDLE_MS, ABSOLUTE_MS,
};
