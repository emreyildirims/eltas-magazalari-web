'use strict';
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');
const QRCode = require('qrcode');
const { db, getSetting, setSetting, audit, todayTR } = require('../db');
const v = require('../validate');
const sec = require('../security');
const { CATEGORIES, CATEGORY_IMAGES, installmentRates, REQUEST_TYPES, REQUEST_STATUSES, PLAN_SLOTS, branchSlugs, branches, rowToCampaign } = require('../content');
const notify = require('../notify');

const router = express.Router();
const ADMIN_DIR = path.join(__dirname, '..', '..', 'admin');
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const PROD = process.env.NODE_ENV === 'production';
// __Host- öneki: çerez yalnızca HTTPS'te, yalnızca bu alan adında ve tüm yolda geçerli olur.
const COOKIE = '__Host-eltas_oturum';
const cookieAttrs = `Path=/; HttpOnly; Secure; SameSite=Strict`;

const loginIpLimiter = sec.rateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });
const twoFaLimiter = sec.rateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });

/* ---------- Ortak katmanlar ---------- */
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  const token = sec.parseCookies(req.headers.cookie)[COOKIE];
  req.sessionToken = token;
  req.session = token ? sec.loadSession(token) : null;
  next();
});

function setSessionCookie(res, token) { res.append('Set-Cookie', `${COOKIE}=${token}; ${cookieAttrs}; Max-Age=${sec.ABSOLUTE_MS / 1000}`); }
function clearSessionCookie(res) { res.append('Set-Cookie', `${COOKIE}=; ${cookieAttrs}; Max-Age=0`); }

// Durum değiştiren her istekte: aynı köken + CSRF belirteci
function sameOrigin(req) {
  const origin = req.get('origin');
  if (!origin) return !PROD; // tarayıcılar POST'ta Origin gönderir; üretimde zorunlu
  try { return new URL(origin).host === req.get('host'); } catch { return false; }
}
function guardUnsafe(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (!sameOrigin(req)) return res.status(403).json({ error: 'İstek kaynağı doğrulanamadı.' });
  next();
}
router.use(guardUnsafe);

function requireAuth(req, res, next) {
  if (!req.session) return res.status(401).json({ error: 'Oturumunuz kapandı. Lütfen yeniden giriş yapın.' });
  if (!['GET', 'HEAD'].includes(req.method) && !sec.safeEqual(req.get('x-csrf-token'), req.session.csrf_token)) {
    return res.status(403).json({ error: 'Güvenlik belirteci geçersiz. Sayfayı yenileyin.' });
  }
  req.user = { id: req.session.user_id, username: req.session.username, role: req.session.role, branch: req.session.branch };
  // İlk girişte geçici parolayı değiştirmeden başka işlem yapılamaz
  const allowed = ['/api/ben', '/api/sifre', '/api/cikis'];
  if (req.session.must_change_password && !allowed.includes(req.path)) {
    return res.status(403).json({ error: 'Devam etmeden önce parolanızı değiştirin.', code: 'SIFRE_DEGISTIR' });
  }
  next();
}
const requireRole = (role) => (req, res, next) => (req.user.role === role ? next() : res.status(403).json({ error: 'Bu işlem için yönetici yetkisi gerekiyor.' }));
const json = express.json({ limit: '20kb' });

/* ---------- Sayfalar ---------- */
router.get('/giris', (req, res) => {
  if (req.session) return res.redirect(303, '/yonetim');
  res.sendFile(path.join(ADMIN_DIR, 'login.html'));
});
router.get('/', (req, res) => {
  if (!req.session) return res.redirect(303, '/yonetim/giris');
  res.sendFile(path.join(ADMIN_DIR, 'panel.html'));
});
router.use('/static/css', express.static(path.join(ADMIN_DIR, 'css'), { index: false, fallthrough: false }));
router.use('/static/js', express.static(path.join(ADMIN_DIR, 'js'), { index: false, fallthrough: false }));

/* ---------- Giriş / çıkış ---------- */
function finishLogin(req, res, user) {
  sec.registerSuccess(user.id);
  sec.purgeExpiredSessions();
  const token = sec.createSession(user.id, req.ip, req.get('user-agent'));
  setSessionCookie(res, token);
  audit({ user, action: 'giris', ip: req.ip });
  res.json({ ok: true });
}

router.post('/api/giris', json, (req, res) => {
  const lim = loginIpLimiter.hit(req.ip);
  if (!lim.allowed) { res.set('Retry-After', String(lim.retryAfterSec)); return res.status(429).json({ error: 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.' }); }

  const username = typeof req.body?.kullanici === 'string' ? req.body.kullanici.trim().slice(0, 50) : '';
  const password = typeof req.body?.parola === 'string' ? req.body.parola.slice(0, 200) : '';
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  const GENERIC = 'Kullanıcı adı veya parola hatalı.';

  if (!user) { sec.verifyPassword(password, sec.DUMMY_HASH); return res.status(401).json({ error: GENERIC }); }
  if (user.locked_until > Date.now()) {
    sec.verifyPassword(password, sec.DUMMY_HASH);
    return res.status(423).json({ error: 'Hesap çok fazla hatalı deneme nedeniyle geçici olarak kilitlendi. 15 dakika sonra tekrar deneyin.' });
  }
  if (!sec.verifyPassword(password, user.password_hash) || user.disabled) {
    const locked = user.disabled ? 0 : sec.registerFailure(user);
    audit({ user, action: locked ? 'hesap_kilitlendi' : 'hatali_giris', ip: req.ip });
    return res.status(401).json({ error: GENERIC });
  }
  if (user.totp_enabled) return res.json({ ikiAdim: true, belirtec: sec.createPending2fa(user.id) });
  finishLogin(req, res, user);
});

router.post('/api/giris/kod', json, (req, res) => {
  const lim = twoFaLimiter.hit(req.ip);
  if (!lim.allowed) return res.status(429).json({ error: 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.' });
  const pending = sec.getPending2fa(String(req.body?.belirtec || ''));
  if (!pending) return res.status(401).json({ error: 'Doğrulama süresi doldu. Yeniden giriş yapın.', code: 'BASA_DON' });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(pending.userId);
  const step = user && !user.disabled ? sec.verifyTotp(user.totp_secret, String(req.body?.kod || '').replace(/\s/g, ''), user.totp_last_step) : null;
  if (!step) {
    pending.attempts++;
    if (pending.attempts >= 5) { sec.consumePending2fa(req.body.belirtec); if (user) sec.registerFailure(user); return res.status(401).json({ error: 'Çok fazla hatalı kod girildi. Yeniden giriş yapın.', code: 'BASA_DON' }); }
    return res.status(401).json({ error: 'Kod hatalı ya da süresi geçmiş. Uygulamadaki güncel kodu girin.' });
  }
  sec.consumePending2fa(req.body.belirtec);
  db.prepare('UPDATE users SET totp_last_step = ? WHERE id = ?').run(step, user.id);
  finishLogin(req, res, user);
});

router.post('/api/cikis', requireAuth, (req, res) => {
  audit({ user: req.user, action: 'cikis', ip: req.ip });
  sec.destroySession(req.sessionToken);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/api/ben', requireAuth, (req, res) => {
  const s = req.session;
  res.json({
    kullanici: s.username, ad: s.display_name, rol: s.role, sube: s.branch,
    ikiAdim: !!s.totp_enabled, sifreDegistir: !!s.must_change_password, csrf: s.csrf_token,
    sabitler: { kategoriler: CATEGORIES, kategoriGorselleri: CATEGORY_IMAGES, taksitOranlari: installmentRates(), talepTurleri: REQUEST_TYPES, talepDurumlari: REQUEST_STATUSES, planSaatleri: PLAN_SLOTS, bildirim: notify.status(), subeler: branches().map((b) => ({ slug: b.slug, ad: b.name })) },
  });
});

/* ---------- Hesap güvenliği ---------- */
router.post('/api/sifre', requireAuth, json, (req, res, next) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!sec.verifyPassword(String(req.body?.mevcut || ''), user.password_hash)) throw new v.ValidationError('mevcut', 'Mevcut parola hatalı.');
    const yeni = String(req.body?.yeni || '');
    const problem = sec.passwordProblem(yeni, user.username);
    if (problem) throw new v.ValidationError('yeni', problem);
    if (sec.verifyPassword(yeni, user.password_hash)) throw new v.ValidationError('yeni', 'Yeni parola eskisiyle aynı olamaz.');
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(sec.hashPassword(yeni), user.id);
    sec.destroyUserSessions(user.id, sec.sha256(req.sessionToken)); // diğer cihazlardaki oturumları kapat
    audit({ user: req.user, action: 'parola_degisti', ip: req.ip });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

const totpSetup = new Map(); // userId -> geçici sır (onaylanana kadar)
router.post('/api/iki-adim/baslat', requireAuth, async (req, res) => {
  const secret = sec.generateTotpSecret();
  totpSetup.set(req.user.id, { secret, expires: Date.now() + 10 * 60 * 1000 });
  const uri = sec.totpUri(secret, req.user.username);
  res.json({ sir: secret.match(/.{1,4}/g).join(' '), qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) });
});
router.post('/api/iki-adim/onayla', requireAuth, json, (req, res) => {
  const pending = totpSetup.get(req.user.id);
  if (!pending || Date.now() > pending.expires) return res.status(400).json({ error: 'Kurulum süresi doldu. Yeniden başlatın.' });
  const step = sec.verifyTotp(pending.secret, String(req.body?.kod || '').replace(/\s/g, ''));
  if (!step) return res.status(400).json({ error: 'Kod hatalı. Uygulamadaki güncel 6 haneli kodu girin.', field: 'kod' });
  db.prepare('UPDATE users SET totp_secret = ?, totp_enabled = 1, totp_last_step = ? WHERE id = ?').run(pending.secret, step, req.user.id);
  totpSetup.delete(req.user.id);
  audit({ user: req.user, action: 'iki_adim_acildi', ip: req.ip });
  res.json({ ok: true });
});
router.post('/api/iki-adim/kapat', requireAuth, json, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!sec.verifyPassword(String(req.body?.parola || ''), user.password_hash)) return res.status(400).json({ error: 'Parola hatalı.', field: 'parola' });
  db.prepare('UPDATE users SET totp_secret = NULL, totp_enabled = 0 WHERE id = ?').run(user.id);
  audit({ user: req.user, action: 'iki_adim_kapatildi', ip: req.ip });
  res.json({ ok: true });
});

router.get('/api/oturumlar', requireAuth, (req, res) => {
  const current = sec.sha256(req.sessionToken);
  const rows = db.prepare('SELECT token_hash, public_id, ip, user_agent, created_at, last_seen_at FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC').all(req.user.id);
  res.json(rows.map(({ token_hash, ...r }) => ({ ...r, buOturum: token_hash === current })));
});
router.delete('/api/oturumlar/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE public_id = ? AND user_id = ?').run(String(req.params.id), req.user.id);
  audit({ user: req.user, action: 'oturum_kapatildi', ip: req.ip });
  res.json({ ok: true });
});

/* ---------- Genel bakış ---------- */
router.get('/api/ozet', requireAuth, (req, res) => {
  const today = todayTR();
  const in7 = todayTR(new Date(Date.now() + 7 * 864e5));
  const since30 = Date.now() - 30 * 864e5;
  res.json({
    aktifKampanya: db.prepare("SELECT COUNT(*) n FROM campaigns WHERE status='yayinda' AND starts_on<=? AND ends_on>=?").get(today, today).n,
    yeniTalep: db.prepare("SELECT COUNT(*) n FROM requests WHERE status='yeni'").get().n,
    bitecekler: db.prepare("SELECT id, title, ends_on FROM campaigns WHERE status='yayinda' AND ends_on>=? AND ends_on<=? ORDER BY ends_on").all(today, in7),
    talepSube: db.prepare('SELECT branch, COUNT(*) n FROM requests WHERE created_at>=? GROUP BY branch').all(since30),
    talepTur: db.prepare('SELECT type, COUNT(*) n FROM requests WHERE created_at>=? GROUP BY type').all(since30),
    sonTalepler: db.prepare("SELECT id, type, name, branch, created_at FROM requests WHERE status='yeni' ORDER BY created_at DESC LIMIT 5").all(),
  });
});

/* ---------- Kampanyalar ---------- */
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 20 } });

// Dosya uzantısına değil, içeriğin ilk baytlarına bakarak tür tespiti
function sniffImage(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

function parseCampaign(body, user) {
  const branchesIn = [].concat(body.subeler || []).filter(Boolean);
  const valid = branchSlugs();
  if (branchesIn.some((b) => !valid.includes(b))) throw new v.ValidationError('subeler', 'Geçersiz şube seçimi.');
  // Şube personeli yalnızca kendi şubesi için kampanya girebilir
  if (user.role === 'editor' && user.branch && (branchesIn.length !== 1 || branchesIn[0] !== user.branch)) {
    throw new v.ValidationError('subeler', 'Yalnızca kendi şubeniz için kampanya ekleyebilirsiniz.');
  }
  const c = {
    title: v.text(body.baslik, 'baslik', { min: 3, max: 90 }),
    brand: v.text(body.marka, 'marka', { max: 40 }),
    category: v.oneOf(body.kategori, 'kategori', Object.keys(CATEGORIES)),
    description: v.text(body.aciklama, 'aciklama', { max: 280, required: false, multiline: true }),
    old_price: v.priceKurus(body.eskiFiyat, 'eskiFiyat', { required: false }),
    new_price: v.priceKurus(body.fiyat, 'fiyat'),
    installment_months: v.int(body.taksit, 'taksit', { min: 2, max: 24, required: false }),
    branches: JSON.stringify(branchesIn.length === valid.length ? [] : branchesIn),
    starts_on: v.isoDate(body.baslangic, 'baslangic'),
    ends_on: v.isoDate(body.bitis, 'bitis'),
    featured: body.vitrin === 'on' || body.vitrin === true || body.vitrin === '1' ? 1 : 0,
    status: v.oneOf(body.durum, 'durum', ['taslak', 'yayinda']),
  };
  if (c.old_price && c.old_price <= c.new_price) throw new v.ValidationError('eskiFiyat', 'Eski fiyat, kampanya fiyatından yüksek olmalı.');
  if (c.ends_on < c.starts_on) throw new v.ValidationError('bitis', 'Bitiş tarihi başlangıçtan önce olamaz.');
  return c;
}

function storeImage(file) {
  if (!file) return null;
  const ext = sniffImage(file.buffer);
  if (!ext) throw new v.ValidationError('gorsel', 'Görsel JPG, PNG veya WEBP olmalı.');
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), file.buffer, { mode: 0o644 });
  return `/uploads/${name}`;
}
function removeImage(p) {
  if (!p || !/^\/uploads\/[a-f0-9]{24}\.(jpg|png|webp)$/.test(p)) return;
  fs.rm(path.join(UPLOAD_DIR, path.basename(p)), { force: true }, () => {});
}

function canTouch(user, campaign) {
  if (user.role === 'yonetici' || !user.branch) return true;
  const b = JSON.parse(campaign.branches);
  return b.length === 1 && b[0] === user.branch;
}

router.get('/api/kampanyalar', requireAuth, (req, res) => {
  const rows = db.prepare(`SELECT c.*, u.display_name AS created_by_name FROM campaigns c LEFT JOIN users u ON u.id = c.created_by ORDER BY c.updated_at DESC`).all();
  res.json(rows.map(rowToCampaign));
});

router.post('/api/kampanyalar', requireAuth, upload.single('gorsel'), (req, res, next) => {
  try {
    const c = parseCampaign(req.body, req.user);
    const image = storeImage(req.file);
    const now = Date.now();
    const r = db.prepare(`INSERT INTO campaigns (title, brand, category, description, old_price, new_price, installment_months, image_path, branches, starts_on, ends_on, featured, status, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(c.title, c.brand, c.category, c.description, c.old_price, c.new_price, c.installment_months, image, c.branches, c.starts_on, c.ends_on, c.featured, c.status, req.user.id, now, now);
    audit({ user: req.user, action: 'kampanya_eklendi', target: `kampanya:${r.lastInsertRowid}`, detail: { baslik: c.title, durum: c.status }, ip: req.ip });
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  } catch (e) { next(e); }
});

router.put('/api/kampanyalar/:id', requireAuth, upload.single('gorsel'), (req, res, next) => {
  try {
    const existing = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(Number(req.params.id));
    if (!existing) return res.status(404).json({ error: 'Kampanya bulunamadı.' });
    if (!canTouch(req.user, existing)) return res.status(403).json({ error: 'Bu kampanyayı düzenleme yetkiniz yok.' });
    const c = parseCampaign(req.body, req.user);
    let image = existing.image_path;
    if (req.file) { image = storeImage(req.file); removeImage(existing.image_path); }
    else if (req.body.gorselKaldir === '1') { removeImage(existing.image_path); image = null; }
    db.prepare(`UPDATE campaigns SET title=?, brand=?, category=?, description=?, old_price=?, new_price=?, installment_months=?, image_path=?, branches=?, starts_on=?, ends_on=?, featured=?, status=?, updated_at=? WHERE id=?`)
      .run(c.title, c.brand, c.category, c.description, c.old_price, c.new_price, c.installment_months, image, c.branches, c.starts_on, c.ends_on, c.featured, c.status, Date.now(), existing.id);
    audit({ user: req.user, action: 'kampanya_guncellendi', target: `kampanya:${existing.id}`, detail: { baslik: c.title, durum: c.status }, ip: req.ip });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.delete('/api/kampanyalar/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(Number(req.params.id));
  if (!existing) return res.status(404).json({ error: 'Kampanya bulunamadı.' });
  if (!canTouch(req.user, existing)) return res.status(403).json({ error: 'Bu kampanyayı silme yetkiniz yok.' });
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(existing.id);
  removeImage(existing.image_path);
  audit({ user: req.user, action: 'kampanya_silindi', target: `kampanya:${existing.id}`, detail: { baslik: existing.title }, ip: req.ip });
  res.json({ ok: true });
});

/* ---------- Talepler (randevu, servis, teklif, çeyiz) ---------- */
function requestScope(user) { return user.role === 'editor' && user.branch ? user.branch : null; }

router.get('/api/talepler', requireAuth, (req, res) => {
  const scope = requestScope(req.user);
  const status = Object.keys(REQUEST_STATUSES).includes(req.query.durum) ? req.query.durum : null;
  const where = []; const args = [];
  if (scope) { where.push('branch = ?'); args.push(scope); }
  if (status) { where.push('status = ?'); args.push(status); }
  const rows = db.prepare(`SELECT id, type, name, phone, branch, message, items, preferred_date, address, plan_date, plan_slot, status, staff_note, created_at, updated_at FROM requests
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 500`).all(...args);
  res.json(rows.map((r) => ({ ...r, items: JSON.parse(r.items) })));
});

router.patch('/api/talepler/:id', requireAuth, json, (req, res, next) => {
  try {
    const r = db.prepare('SELECT * FROM requests WHERE id = ?').get(Number(req.params.id));
    const scope = requestScope(req.user);
    if (!r || (scope && r.branch !== scope)) return res.status(404).json({ error: 'Talep bulunamadı.' });
    const status = v.oneOf(req.body?.durum, 'durum', Object.keys(REQUEST_STATUSES));
    const note = v.text(req.body?.not, 'not', { max: 500, required: false, multiline: true });
    db.prepare('UPDATE requests SET status = ?, staff_note = ?, updated_at = ? WHERE id = ?').run(status, note, Date.now(), r.id);
    audit({ user: req.user, action: 'talep_guncellendi', target: `talep:${r.id}`, detail: { durum: status }, ip: req.ip });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// CSV dışa aktarma (Excel'de formül enjeksiyonuna karşı korumalı)
/* ---------- Kurulum ve servis planı ---------- */
const PLANNABLE = ['kurulum', 'servis'];
router.patch('/api/talepler/:id/plan', requireAuth, json, (req, res, next) => {
  try {
    const r = db.prepare('SELECT * FROM requests WHERE id = ?').get(Number(req.params.id));
    const scope = requestScope(req.user);
    if (!r || (scope && r.branch !== scope)) return res.status(404).json({ error: 'Talep bulunamadı.' });
    if (!PLANNABLE.includes(r.type)) return res.status(400).json({ error: 'Yalnızca kurulum ve servis talepleri plana eklenir.' });
    const date = req.body?.tarih ? v.isoDate(req.body.tarih, 'tarih') : null;
    const slot = date ? v.oneOf(req.body?.saat, 'saat', Object.keys(PLAN_SLOTS)) : null;
    db.prepare('UPDATE requests SET plan_date = ?, plan_slot = ?, updated_at = ? WHERE id = ?').run(date, slot, Date.now(), r.id);
    audit({ user: req.user, action: date ? 'talep_planlandi' : 'talep_plandan_cikarildi', target: `talep:${r.id}`, detail: date ? { tarih: date, saat: slot } : null, ip: req.ip });
    res.json({ ok: true });
  } catch (e) { next(e); }
});
router.get('/api/plan', requireAuth, (req, res, next) => {
  try {
    const date = req.query.tarih ? v.isoDate(req.query.tarih, 'tarih') : todayTR();
    const scope = requestScope(req.user);
    const cols = 'id, type, name, phone, branch, message, items, preferred_date, address, plan_date, plan_slot, status, staff_note, created_at';
    const scoped = scope ? ' AND branch = ?' : '';
    const args = scope ? [scope] : [];
    const parse = (r) => ({ ...r, items: JSON.parse(r.items) });
    const planned = db.prepare(`SELECT ${cols} FROM requests WHERE plan_date = ? AND status != 'iptal'${scoped}
      ORDER BY branch, CASE plan_slot WHEN 'sabah' THEN 1 WHEN 'ogle' THEN 2 ELSE 3 END, id`).all(date, ...args).map(parse);
    const waiting = db.prepare(`SELECT ${cols} FROM requests WHERE plan_date IS NULL AND type IN ('kurulum','servis') AND status IN ('yeni','arandi')${scoped}
      ORDER BY preferred_date IS NULL, preferred_date, created_at LIMIT 200`).all(...args).map(parse);
    res.json({ tarih: date, planli: planned, bekleyen: waiting });
  } catch (e) { next(e); }
});

router.get('/api/talepler.csv', requireAuth, (req, res) => {
  const scope = requestScope(req.user);
  const rows = db.prepare(`SELECT * FROM requests ${scope ? 'WHERE branch = ?' : ''} ORDER BY created_at DESC`).all(...(scope ? [scope] : []));
  const cell = (val) => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const head = ['No', 'Tarih', 'Tür', 'Ad Soyad', 'Telefon', 'Şube', 'Tercih edilen gün', 'Planlanan gün', 'Saat aralığı', 'Adres', 'Ürünler', 'Mesaj', 'Durum', 'Personel notu'];
  const lines = rows.map((r) => [r.id, new Date(r.created_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }), REQUEST_TYPES[r.type], r.name, r.phone, r.branch,
    r.preferred_date || '', r.plan_date || '', PLAN_SLOTS[r.plan_slot] || '', r.address || '', JSON.parse(r.items).join(', '), r.message, REQUEST_STATUSES[r.status], r.staff_note].map(cell).join(';'));
  audit({ user: req.user, action: 'talepler_disa_aktarildi', detail: { adet: rows.length }, ip: req.ip });
  res.set('Content-Disposition', `attachment; filename="eltas-talepler-${todayTR()}.csv"`);
  res.type('text/csv; charset=utf-8').send('﻿' + [head.map(cell).join(';'), ...lines].join('\r\n'));
});

/* ---------- Şubeler ve ayarlar ---------- */
router.get('/api/subeler', requireAuth, (req, res) => res.json(branches()));
router.put('/api/subeler/:slug', requireAuth, json, (req, res, next) => {
  try {
    const slug = String(req.params.slug);
    if (!branchSlugs().includes(slug)) return res.status(404).json({ error: 'Şube bulunamadı.' });
    if (req.user.role === 'editor' && req.user.branch && req.user.branch !== slug) return res.status(403).json({ error: 'Yalnızca kendi şubenizi düzenleyebilirsiniz.' });
    const hours = {};
    for (let d = 1; d <= 7; d++) {
      const h = req.body?.saatler?.[d];
      if (h === null || h === undefined) { hours[d] = null; continue; }
      const open = v.time(h[0], `saat-${d}-acilis`); const close = v.time(h[1], `saat-${d}-kapanis`);
      if (close <= open) throw new v.ValidationError(`saat-${d}-kapanis`, 'Kapanış saati açılıştan sonra olmalı.');
      hours[d] = [open, close];
    }
    const phone = v.phoneTR(req.body?.telefon, 'telefon');
    const note = v.text(req.body?.not, 'not', { max: 120, required: false });
    const notifyEmail = v.emailList(req.body?.bildirimEposta, 'bildirimEposta');
    db.prepare('UPDATE branches SET hours = ?, phone = ?, note = ?, notify_email = ? WHERE slug = ?').run(JSON.stringify(hours), phone, note, notifyEmail, slug);
    audit({ user: req.user, action: 'sube_guncellendi', target: `sube:${slug}`, ip: req.ip });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

const testMailLimiter = sec.rateLimiter({ windowMs: 60 * 60 * 1000, max: 10 });
router.post('/api/subeler/:slug/bildirim-deneme', requireAuth, async (req, res) => {
  const slug = String(req.params.slug);
  if (!branchSlugs().includes(slug)) return res.status(404).json({ error: 'Şube bulunamadı.' });
  if (req.user.role === 'editor' && req.user.branch && req.user.branch !== slug) return res.status(403).json({ error: 'Yalnızca kendi şubenizi deneyebilirsiniz.' });
  if (!testMailLimiter.hit(`u${req.user.id}`).allowed) return res.status(429).json({ error: 'Çok fazla deneme yapıldı. Bir saat sonra tekrar deneyin.' });
  const result = await notify.sendTest(slug);
  audit({ user: req.user, action: 'bildirim_denendi', target: `sube:${slug}`, detail: { ok: result.ok }, ip: req.ip });
  if (!result.ok) return res.status(400).json({ error: result.error });
  res.json({ ok: true, alici: result.to });
});

router.get('/api/ayarlar', requireAuth, (req, res) => res.json({ taksitOranlari: getSetting('taksit_oranlari'), duyuru: getSetting('duyuru') }));
router.put('/api/ayarlar/duyuru', requireAuth, json, (req, res, next) => {
  try {
    const value = { aktif: req.body?.aktif === true, metin: v.text(req.body?.metin, 'metin', { max: 140, required: req.body?.aktif === true }) };
    setSetting('duyuru', value);
    audit({ user: req.user, action: 'duyuru_guncellendi', detail: value, ip: req.ip });
    res.json({ ok: true });
  } catch (e) { next(e); }
});
router.put('/api/ayarlar/taksit', requireAuth, requireRole('yonetici'), json, (req, res, next) => {
  try {
    const input = req.body?.oranlar || {};
    const out = {};
    for (const [m, r] of Object.entries(input)) {
      const months = v.int(m, 'oranlar', { min: 2, max: 24 });
      const rate = Number(r);
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new v.ValidationError(`oran-${m}`, 'Oran 0 ile 100 arasında olmalı.');
      out[months] = Math.round(rate * 100) / 100;
    }
    if (!Object.keys(out).length || Object.keys(out).length > 8) throw new v.ValidationError('oranlar', '1 ile 8 arasında vade seçeneği girin.');
    setSetting('taksit_oranlari', out);
    audit({ user: req.user, action: 'taksit_oranlari_guncellendi', detail: out, ip: req.ip });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ---------- Kullanıcılar (yalnızca yönetici) ---------- */
router.get('/api/kullanicilar', requireAuth, requireRole('yonetici'), (req, res) => {
  res.json(db.prepare('SELECT id, username, display_name, role, branch, totp_enabled, disabled, must_change_password, created_at, last_login_at, locked_until FROM users ORDER BY id').all());
});
router.post('/api/kullanicilar', requireAuth, requireRole('yonetici'), json, (req, res, next) => {
  try {
    const username = v.text(req.body?.kullanici, 'kullanici', { min: 3, max: 32 });
    if (!/^[a-z0-9._-]+$/i.test(username)) throw new v.ValidationError('kullanici', 'Yalnızca harf, rakam, nokta, tire ve alt çizgi kullanın.');
    if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) throw new v.ValidationError('kullanici', 'Bu kullanıcı adı alınmış.');
    const name = v.text(req.body?.ad, 'ad', { min: 3, max: 60 });
    const role = v.oneOf(req.body?.rol, 'rol', ['yonetici', 'editor']);
    const branch = role === 'editor' && req.body?.sube ? v.oneOf(req.body.sube, 'sube', branchSlugs()) : null;
    const temp = sec.generateTempPassword();
    const r = db.prepare('INSERT INTO users (username, display_name, password_hash, role, branch, must_change_password, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
      .run(username, name, sec.hashPassword(temp), role, branch, Date.now());
    audit({ user: req.user, action: 'kullanici_eklendi', target: `kullanici:${r.lastInsertRowid}`, detail: { username, role, branch }, ip: req.ip });
    res.status(201).json({ id: Number(r.lastInsertRowid), geciciParola: temp });
  } catch (e) { next(e); }
});
router.patch('/api/kullanicilar/:id', requireAuth, requireRole('yonetici'), json, (req, res) => {
  const id = Number(req.params.id);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!target) return res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
  if (id === req.user.id) return res.status(400).json({ error: 'Kendi hesabınızı buradan değiştiremezsiniz.' });
  const action = req.body?.islem;
  if (action === 'pasif' || action === 'aktif') {
    if (action === 'pasif' && target.role === 'yonetici' && db.prepare("SELECT COUNT(*) n FROM users WHERE role='yonetici' AND disabled=0").get().n <= 1) {
      return res.status(400).json({ error: 'Son aktif yönetici pasifleştirilemez.' });
    }
    db.prepare('UPDATE users SET disabled = ? WHERE id = ?').run(action === 'pasif' ? 1 : 0, id);
    if (action === 'pasif') sec.destroyUserSessions(id);
  } else if (action === 'parola-sifirla') {
    const temp = sec.generateTempPassword();
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1, failed_count = 0, locked_until = 0 WHERE id = ?').run(sec.hashPassword(temp), id);
    sec.destroyUserSessions(id);
    audit({ user: req.user, action: 'parola_sifirlandi', target: `kullanici:${id}`, ip: req.ip });
    return res.json({ ok: true, geciciParola: temp });
  } else if (action === 'iki-adim-sifirla') {
    db.prepare('UPDATE users SET totp_secret = NULL, totp_enabled = 0 WHERE id = ?').run(id);
    sec.destroyUserSessions(id);
  } else return res.status(400).json({ error: 'Bilinmeyen işlem.' });
  audit({ user: req.user, action: `kullanici_${action}`, target: `kullanici:${id}`, ip: req.ip });
  res.json({ ok: true });
});

/* ---------- İşlem kaydı ---------- */
router.get('/api/kayitlar', requireAuth, requireRole('yonetici'), (req, res) => {
  res.json(db.prepare('SELECT id, username, action, target, detail, ip, created_at FROM audit_log ORDER BY id DESC LIMIT 300').all());
});

module.exports = router;
