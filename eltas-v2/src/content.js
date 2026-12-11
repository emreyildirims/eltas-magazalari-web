'use strict';
const { db, getSetting, todayTR } = require('./db');

const CATEGORIES = {
  'beyaz-esya': 'Beyaz eşya',
  'elektronik': 'Televizyon ve elektronik',
  'kucuk-ev-aletleri': 'Küçük ev aletleri',
  'zuccaciye': 'Züccaciye',
  'ev-tekstili': 'Ev tekstili',
  'ceyiz': 'Çeyiz paketi',
};

// Kampanyanın kendi görseli yoksa kategorinin fotoğrafı kullanılır
const CATEGORY_IMAGES = {
  'beyaz-esya': '/images/foto/kat-beyaz-esya.webp',
  'elektronik': '/images/foto/kat-elektronik.webp',
  'kucuk-ev-aletleri': '/images/foto/kat-kucuk-ev-aletleri.webp',
  'zuccaciye': '/images/foto/kat-zuccaciye.webp',
  'ev-tekstili': '/images/foto/kat-ev-tekstili.webp',
  'ceyiz': '/images/foto/kat-ceyiz.webp',
};

const REQUEST_TYPES = {
  kurulum: 'Kurulum randevusu',
  servis: 'Servis veya arıza',
  teklif: 'Fiyat teklifi',
  ceyiz: 'Çeyiz listesi',
};

const REQUEST_STATUSES = { yeni: 'Yeni', arandi: 'Arandı', tamamlandi: 'Tamamlandı', iptal: 'İptal' };

// Kurulum ve servis planında gün içi zaman aralıkları
const PLAN_SLOTS = { sabah: 'Sabah (09:00 – 12:00)', ogle: 'Öğle (12:00 – 15:00)', aksam: 'Akşam (15:00 – 19:00)' };

const CEYIZ_ITEMS = [
  'Buzdolabı', 'Çamaşır makinesi', 'Bulaşık makinesi', 'Ankastre set', 'Televizyon', 'Süpürge',
  'Ütü', 'Kahve makinesi', 'Tost makinesi', 'Yemek takımı', 'Tencere seti', 'Çatal kaşık seti',
  'Bardak seti', 'Nevresim takımı', 'Havlu seti', 'Battaniye / yorgan',
];

function branches() {
  return db.prepare('SELECT slug, name, address, maps_query, phone, hours, note, notify_email FROM branches ORDER BY sort').all()
    .map((b) => ({ ...b, hours: JSON.parse(b.hours) }));
}
function branchSlugs() { return branches().map((b) => b.slug); }

function rowToCampaign(r) {
  return { ...r, branches: JSON.parse(r.branches), featured: !!r.featured };
}

/** Yayında olan ve tarihi geçerli kampanyalar (Türkiye saatine göre) */
function liveCampaigns() {
  const today = todayTR();
  return db.prepare(`SELECT * FROM campaigns WHERE status = 'yayinda' AND starts_on <= ? AND ends_on >= ?
                     ORDER BY featured DESC, ends_on ASC, id DESC`).all(today, today).map(rowToCampaign);
}

function installmentRates() { return getSetting('taksit_oranlari'); }

/** Aylık taksit tutarı (kuruş). Oran tablosunda yoksa null. */
function monthlyPayment(priceKurus, months, rates = installmentRates()) {
  if (!months || !(String(months) in rates)) return null;
  const total = priceKurus * (1 + Number(rates[months]) / 100);
  return Math.ceil(total / months / 100) * 100; // tam liraya yuvarla
}

module.exports = { CATEGORIES, CATEGORY_IMAGES, REQUEST_TYPES, REQUEST_STATUSES, PLAN_SLOTS, CEYIZ_ITEMS, branches, branchSlugs, liveCampaigns, rowToCampaign, installmentRates, monthlyPayment };
