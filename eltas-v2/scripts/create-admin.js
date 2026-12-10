'use strict';
// Kullanım: npm run yonetici-ekle -- <kullanici_adi> "<Ad Soyad>"
// Güçlü bir geçici parola üretir; ilk girişte değiştirilmesi zorunludur.
const { db } = require('../src/db');
const sec = require('../src/security');

const [username, displayName] = process.argv.slice(2);
if (!username || !displayName || !/^[a-z0-9._-]{3,32}$/i.test(username)) {
  console.error('Kullanım: npm run yonetici-ekle -- <kullanici_adi> "<Ad Soyad>"');
  process.exit(1);
}
if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username)) {
  console.error(`"${username}" zaten var.`);
  process.exit(1);
}
const temp = process.env.ELTAS_TEMP_PASSWORD || sec.generateTempPassword();
db.prepare('INSERT INTO users (username, display_name, password_hash, role, must_change_password, created_at) VALUES (?, ?, ?, ?, 1, ?)')
  .run(username, displayName, sec.hashPassword(temp), 'yonetici', Date.now());
console.log(`Yönetici oluşturuldu: ${username}\nGeçici parola: ${temp}\nİlk girişte yeni parola belirlemeniz istenecek.`);
