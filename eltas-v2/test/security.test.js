'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eltas-test-'));
process.env.ELTAS_DB = path.join(tmp, 'test.db');

const sec = require('../src/security');
const { db } = require('../src/db');
const app = require('../server');

let base;
let server;
test.before(async () => {
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
  const now = Date.now();
  const add = db.prepare('INSERT INTO users (username, display_name, password_hash, role, branch, must_change_password, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  add.run('patron', 'Patron Test', sec.hashPassword('dogru-parola-123!'), 'yonetici', null, 0, now);
  add.run('yeni', 'Yeni Kişi', sec.hashPassword('gecici-parola-123'), 'editor', 'merkez', 1, now);
  add.run('kurban', 'Kilit Test', sec.hashPassword('baska-parola-456!'), 'editor', null, 0, now);
  add.run('sube', 'Şube Personeli', sec.hashPassword('sube-parola-789!!'), 'editor', 'bozuyuk', 0, now);
});
test.after(() => { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

const json = (method, url, body, headers = {}) => fetch(base + url, {
  method, headers: { 'Content-Type': 'application/json', Origin: base, ...headers }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual',
});
async function login(kullanici, parola) {
  const res = await json('POST', '/yonetim/api/giris', { kullanici, parola });
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  const me = cookie ? await (await fetch(base + '/yonetim/api/ben', { headers: { Cookie: cookie } })).json() : null;
  return { res, cookie, csrf: me?.csrf };
}

test('parola özeti doğrulanır, yanlış parola reddedilir', () => {
  const h = sec.hashPassword('bir parola cümlesi');
  assert.ok(h.startsWith('scrypt$'));
  assert.equal(sec.verifyPassword('bir parola cümlesi', h), true);
  assert.equal(sec.verifyPassword('bir parola cumlesi', h), false);
  assert.match(sec.passwordProblem('kisa'), /12 karakter/);
  assert.match(sec.passwordProblem('ahmet-guzel-parola', 'ahmet'), /kullanıcı adını/);
  assert.equal(sec.passwordProblem('mavi-bisiklet-sogut-1299'), null);
});

test('TOTP: RFC 6238 test vektörü ve tekrar kullanım engeli', () => {
  const secret = sec.base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(secret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(sec.hotp(secret, 1), '287082'); // RFC: T=59s -> 94287082
  const step = sec.verifyTotp(secret, '287082', 0, 59_000);
  assert.equal(step, 1);
  assert.equal(sec.verifyTotp(secret, '287082', step, 59_000), null, 'aynı kod ikinci kez kabul edilmemeli');
  assert.equal(sec.verifyTotp(secret, '12345a', 0, 59_000), null);
});

test('oturum olmadan panel ve API kapalı', async () => {
  const page = await fetch(base + '/yonetim', { redirect: 'manual' });
  assert.equal(page.status, 303);
  assert.equal(page.headers.get('location'), '/yonetim/giris');
  const api = await fetch(base + '/yonetim/api/kampanyalar');
  assert.equal(api.status, 401);
  const html = await fetch(base + '/yonetim/static/panel.html');
  assert.equal(html.status, 404, 'panel kabuğu statik olarak sızmamalı');
});

test('yanlış parola ve olmayan kullanıcı aynı mesajı alır', async () => {
  const a = await (await json('POST', '/yonetim/api/giris', { kullanici: 'patron', parola: 'yanlis' })).json();
  const b = await (await json('POST', '/yonetim/api/giris', { kullanici: 'olmayan', parola: 'yanlis' })).json();
  assert.equal(a.error, b.error);
});

test('5 hatalı denemeden sonra hesap kilitlenir, doğru parola da reddedilir', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await json('POST', '/yonetim/api/giris', { kullanici: 'kurban', parola: 'hatali' + i })).status, 401);
  const r = await json('POST', '/yonetim/api/giris', { kullanici: 'kurban', parola: 'baska-parola-456!' });
  assert.equal(r.status, 423);
});

test('giriş çerezi HttpOnly, Secure, SameSite=Strict ve __Host- önekli', async () => {
  const res = await json('POST', '/yonetim/api/giris', { kullanici: 'patron', parola: 'dogru-parola-123!' });
  assert.equal(res.status, 200);
  const c = res.headers.get('set-cookie');
  assert.match(c, /^__Host-eltas_oturum=/);
  assert.match(c, /HttpOnly/); assert.match(c, /Secure/); assert.match(c, /SameSite=Strict/); assert.match(c, /Path=\//);
  assert.doesNotMatch(c, /Domain=/);
});

test('geçici parolayla giren kullanıcı parolasını değiştirmeden işlem yapamaz', async () => {
  const { cookie, csrf } = await login('yeni', 'gecici-parola-123');
  const r = await fetch(base + '/yonetim/api/ozet', { headers: { Cookie: cookie } });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).code, 'SIFRE_DEGISTIR');
  const weak = await json('POST', '/yonetim/api/sifre', { mevcut: 'gecici-parola-123', yeni: 'kisa' }, { Cookie: cookie, 'X-CSRF-Token': csrf });
  assert.equal(weak.status, 400);
  const ok = await json('POST', '/yonetim/api/sifre', { mevcut: 'gecici-parola-123', yeni: 'mavi-bisiklet-sogut-1299' }, { Cookie: cookie, 'X-CSRF-Token': csrf });
  assert.equal(ok.status, 200);
  assert.equal((await fetch(base + '/yonetim/api/ozet', { headers: { Cookie: cookie } })).status, 200);
});

test('CSRF belirteci olmadan ve yabancı kökenden yazma reddedilir', async () => {
  const { cookie, csrf } = await login('patron', 'dogru-parola-123!');
  const noToken = await json('PUT', '/yonetim/api/ayarlar/duyuru', { aktif: false, metin: '' }, { Cookie: cookie });
  assert.equal(noToken.status, 403);
  const wrongToken = await json('PUT', '/yonetim/api/ayarlar/duyuru', { aktif: false, metin: '' }, { Cookie: cookie, 'X-CSRF-Token': 'x'.repeat(43) });
  assert.equal(wrongToken.status, 403);
  const evil = await json('PUT', '/yonetim/api/ayarlar/duyuru', { aktif: false, metin: '' }, { Cookie: cookie, 'X-CSRF-Token': csrf, Origin: 'https://kotu-site.example' });
  assert.equal(evil.status, 403);
  const good = await json('PUT', '/yonetim/api/ayarlar/duyuru', { aktif: false, metin: '' }, { Cookie: cookie, 'X-CSRF-Token': csrf });
  assert.equal(good.status, 200);
});

test('şube personeli yönetici sayfalarına giremez, başka şubeye kampanya giremez', async () => {
  const { cookie, csrf } = await login('sube', 'sube-parola-789!!');
  assert.equal((await fetch(base + '/yonetim/api/kullanicilar', { headers: { Cookie: cookie } })).status, 403);
  assert.equal((await fetch(base + '/yonetim/api/kayitlar', { headers: { Cookie: cookie } })).status, 403);
  const fd = new FormData();
  Object.entries({ baslik: 'Başka şube', marka: 'Vestel', kategori: 'beyaz-esya', fiyat: '1000', baslangic: '2026-01-01', bitis: '2026-12-31', durum: 'yayinda' }).forEach(([k, v]) => fd.append(k, v));
  fd.append('subeler', 'merkez');
  const r = await fetch(base + '/yonetim/api/kampanyalar', { method: 'POST', body: fd, headers: { Cookie: cookie, 'X-CSRF-Token': csrf, Origin: base } });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).field, 'subeler');
});

test('kampanya başlığındaki HTML ana sayfada kaçışlanır; taslak görünmez', async () => {
  const { cookie, csrf } = await login('patron', 'dogru-parola-123!');
  const send = (fields) => {
    const fd = new FormData();
    Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
    return fetch(base + '/yonetim/api/kampanyalar', { method: 'POST', body: fd, headers: { Cookie: cookie, 'X-CSRF-Token': csrf, Origin: base } });
  };
  const common = { marka: 'Vestel', kategori: 'beyaz-esya', fiyat: '12.999', baslangic: '2020-01-01', bitis: '2099-12-31' };
  assert.equal((await send({ ...common, baslik: '<img src=x onerror=alert(1)>', durum: 'yayinda' })).status, 201);
  assert.equal((await send({ ...common, baslik: 'Gizli taslak kampanya', durum: 'taslak' })).status, 201);
  const html = await (await fetch(base + '/')).text();
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('Gizli taslak kampanya'));
  // Görsel yerine sahte dosya yüklemesi reddedilir
  const fd = new FormData();
  Object.entries({ ...common, baslik: 'Dosya testi', durum: 'taslak' }).forEach(([k, v]) => fd.append(k, v));
  fd.append('gorsel', new Blob(['<?php echo 1; ?>'], { type: 'image/png' }), 'resim.png');
  const up = await fetch(base + '/yonetim/api/kampanyalar', { method: 'POST', body: fd, headers: { Cookie: cookie, 'X-CSRF-Token': csrf, Origin: base } });
  assert.equal(up.status, 400);
});

test('talep formu: doğrulama, bal küpü ve CSV formül koruması', async () => {
  const bad = await json('POST', '/api/talep', { tur: 'teklif', ad: 'Ali Veli', telefon: '123', sube: 'merkez', kvkk: true });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).field, 'telefon');
  const noConsent = await json('POST', '/api/talep', { tur: 'teklif', ad: 'Ali Veli', telefon: '0555 000 00 00', sube: 'merkez', kvkk: false });
  assert.equal(noConsent.status, 400);
  const before = db.prepare('SELECT COUNT(*) n FROM requests').get().n;
  await json('POST', '/api/talep', { tur: 'teklif', ad: 'Bot', telefon: '05550000000', sube: 'merkez', kvkk: true, website: 'http://spam' });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM requests').get().n, before, 'bal küpü dolduran kaydedilmemeli');
  const ok = await json('POST', '/api/talep', { tur: 'teklif', ad: '=HYPERLINK("http://x")', telefon: '0555 000 00 00', sube: 'merkez', mesaj: 'Fiyat', kvkk: true });
  assert.equal(ok.status, 201);
  const { cookie } = await login('patron', 'dogru-parola-123!');
  const csv = await (await fetch(base + '/yonetim/api/talepler.csv', { headers: { Cookie: cookie } })).text();
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
});

test('güvenlik başlıkları gönderiliyor', async () => {
  const r = await fetch(base + '/');
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-powered-by'), null);
});
