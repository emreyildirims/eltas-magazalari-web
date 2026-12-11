'use strict';
// DEMO verisi: yalnızca deneme için. Fiyatlar ve kampanyalar örnektir, gerçek değildir.
const { db, todayTR } = require('../src/db');

const t = todayTR();
const plus = (n) => { const d = new Date(t + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const now = Date.now();

if (db.prepare('SELECT COUNT(*) n FROM campaigns').get().n === 0) {
  const ins = db.prepare(`INSERT INTO campaigns (title, brand, category, description, old_price, new_price, installment_months, branches, starts_on, ends_on, featured, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'yayinda', ?, ?)`);
  const rows = [
    ['No-Frost buzdolabı, 540 lt', 'Vestel', 'beyaz-esya', 'A++ enerji sınıfı, inox kapı. Kurulum ve eski cihazın alınması ücretsiz.', 3899900, 3249900, 12, '[]', plus(-3), plus(18), 1],
    ['9 kg çamaşır makinesi', 'Altus', 'beyaz-esya', '1200 devir, buhar programı.', 2299900, 1899900, 9, '[]', plus(-1), plus(5), 0],
    ['55 inç 4K Smart TV', 'Samsung', 'elektronik', 'Duvar montajı dahil.', 3499900, 2999900, 12, '["merkez","bozuyuk"]', plus(-2), plus(25), 0],
    ['Çeyiz başlangıç paketi', 'Karaca', 'ceyiz', '24 parça yemek takımı, 7 parça tencere seti ve 36 parça çatal kaşık seti bir arada.', 1849000, 1399000, 6, '[]', plus(-5), plus(40), 0],
    ['Toz torbasız süpürge', 'Fakir', 'kucuk-ev-aletleri', '', 649900, 499900, null, '["sogut","osmaneli","golpazari"]', plus(-1), plus(12), 0],
    ['Çift kişilik nevresim takımı', 'Taç', 'ev-tekstili', 'Ranforce, %100 pamuk.', 189900, 139900, null, '[]', plus(0), plus(30), 0],
    ['Ankastre fırın + ocak seti', 'Ferre', 'beyaz-esya', 'Montaj dahil. Stoklarla sınırlıdır.', 2240000, 1875000, 9, '[]', plus(-2), plus(14), 0],
    ['Türk kahvesi makinesi', 'Arzum', 'kucuk-ev-aletleri', 'Taslak örneği: sitede görünmez.', 279900, 229900, null, '[]', plus(2), plus(20), 0],
  ];
  rows.forEach((r, i) => ins.run(...r, now - i * 1000, now - i * 1000));
  db.prepare("UPDATE campaigns SET status='taslak' WHERE title = 'Türk kahvesi makinesi'").run();
}

// Demo kampanyalara örnek ürün fotoğrafı (gerçekte panelden ürün görseli yüklenir)
const demoImages = { 'No-Frost buzdolabı, 540 lt': '/images/foto/urun-buzdolabi.webp', 'Ankastre fırın + ocak seti': '/images/foto/urun-ankastre.webp' };
for (const [title, img] of Object.entries(demoImages)) {
  db.prepare('UPDATE campaigns SET image_path = ? WHERE title = ? AND image_path IS NULL').run(img, title);
}

if (db.prepare('SELECT COUNT(*) n FROM requests').get().n === 0) {
  const ins = db.prepare(`INSERT INTO requests (type, name, phone, branch, message, items, preferred_date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const h = 3600e3;
  ins.run('ceyiz', 'Deneme Müşteri A', '+905550000001', 'bozuyuk', 'Haziran\'da düğünümüz var, paket fiyat rica ediyoruz.', JSON.stringify(['Buzdolabı', 'Çamaşır makinesi', 'Bulaşık makinesi', 'Televizyon', 'Yemek takımı', 'Nevresim takımı']), null, 'yeni', now - 2 * h, now - 2 * h);
  ins.run('kurulum', 'Deneme Müşteri B', '+905550000002', 'merkez', 'Dün aldığımız bulaşık makinesinin kurulumu için.', '[]', plus(1), 'yeni', now - 5 * h, now - 5 * h);
  ins.run('servis', 'Deneme Müşteri C', '+905550000003', 'sogut', 'Buzdolabı alt rafta su biriktiriyor, 2 yıllık.', '[]', null, 'yeni', now - 26 * h, now - 26 * h);
  ins.run('teklif', 'Deneme Müşteri D', '+905550000004', 'osmaneli', '65 inç televizyon fiyatı ve senetle taksit seçenekleri.', '[]', null, 'arandi', now - 50 * h, now - 30 * h);
  ins.run('kurulum', 'Deneme Müşteri E', '+905550000005', 'golpazari', '', '[]', plus(-2), 'tamamlandi', now - 96 * h, now - 70 * h);
}
console.log('Demo verisi hazır (örnek kampanyalar ve talepler).');
