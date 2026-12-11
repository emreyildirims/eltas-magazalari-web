'use strict';
// Veritabanı: Node'un yerleşik SQLite modülü (ek native bağımlılık yok).
process.removeAllListeners('warning');
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.ELTAS_DB || path.join(__dirname, '..', 'data', 'eltas.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('yonetici','editor')),
  branch TEXT,
  totp_secret TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  totp_last_step INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_login_at INTEGER
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  old_price INTEGER,
  new_price INTEGER NOT NULL,
  installment_months INTEGER,
  image_path TEXT,
  branches TEXT NOT NULL DEFAULT '[]',
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('taslak','yayinda')),
  created_by INTEGER REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  branch TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL DEFAULT '[]',
  preferred_date TEXT,
  status TEXT NOT NULL DEFAULT 'yeni' CHECK (status IN ('yeni','arandi','tamamlandi','iptal')),
  staff_note TEXT NOT NULL DEFAULT '',
  ip_hash TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS branches (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  maps_query TEXT NOT NULL,
  phone TEXT NOT NULL,
  hours TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  username TEXT,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  ip TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_campaigns_live ON campaigns(status, starts_on, ends_on);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
`);

// Sonradan eklenen sütunlar: eski veritabanları da kendiliğinden güncellenir.
function addColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
addColumn('requests', 'address', "TEXT NOT NULL DEFAULT ''");
addColumn('requests', 'plan_date', 'TEXT');   // kurulum/servis için planlanan gün (YYYY-MM-DD)
addColumn('requests', 'plan_slot', 'TEXT');   // sabah | ogle | aksam
addColumn('branches', 'notify_email', "TEXT NOT NULL DEFAULT ''"); // yeni talep bildirimi
db.exec('CREATE INDEX IF NOT EXISTS idx_requests_plan ON requests(plan_date)');

// Şubeler: mevcut siteden alınan gerçek bilgiler. Saatler: [açılış, kapanış] ya da null (kapalı).
// Gün anahtarları: 1=Pazartesi ... 7=Pazar
const MAIN_PHONE = '+905462282345';
const weekday = (open, close) => ({ 1: [open, close], 2: [open, close], 3: [open, close], 4: [open, close], 5: [open, close], 6: [open, close] });
const DEFAULT_BRANCHES = [
  { slug: 'merkez', name: 'Merkez', address: 'Gazipaşa, Dağıstanlı Sk. No:4, 11100 Bilecik Merkez/Bilecik', maps_query: 'Gazipaşa, Dağıstanlı Sk. No:4, Bilecik', hours: { ...weekday('09:00', '19:00'), 7: ['12:00', '18:00'] } },
  { slug: 'bozuyuk', name: 'Bozüyük', address: 'Yeni, İsmet İnönü Cd. 52/A, 11300 Bozüyük/Bilecik', maps_query: 'Yeni, İsmet İnönü Cd. 52/A, Bozüyük', hours: { ...weekday('09:00', '19:00'), 7: null } },
  { slug: 'osmaneli', name: 'Osmaneli', address: 'Camikebir, Dr. Yunus Söylet Caddesi, 11500 Osmaneli/Bilecik', maps_query: 'Camikebir, Dr. Yunus Söylet Caddesi, Osmaneli', hours: { ...weekday('09:00', '18:30'), 7: null } },
  { slug: 'golpazari', name: 'Gölpazarı', address: 'Orta, Maraşal Fevzi Çakmak Cd. No:15, 11700 Gölpazarı/Bilecik', maps_query: 'Orta, Maraşal Fevzi Çakmak Cd. No:15, Gölpazarı', hours: { ...weekday('09:00', '18:00'), 7: null } },
  { slug: 'sogut', name: 'Söğüt', address: 'Kayhan, Ertuğrul Gazi Cd. No:25, 11600 Söğüt/Bilecik', maps_query: 'Kayhan, Ertuğrul Gazi Cd. No:25, Söğüt', hours: { ...weekday('09:00', '19:00'), 7: null } },
];

const branchCount = db.prepare('SELECT COUNT(*) AS n FROM branches').get().n;
if (branchCount === 0) {
  const ins = db.prepare('INSERT INTO branches (slug, name, address, maps_query, phone, hours, sort) VALUES (?, ?, ?, ?, ?, ?, ?)');
  DEFAULT_BRANCHES.forEach((b, i) => ins.run(b.slug, b.name, b.address, b.maps_query, MAIN_PHONE, JSON.stringify(b.hours), i));
}

const DEFAULT_SETTINGS = {
  // Ay sayısı -> toplam vade farkı yüzdesi. Mağaza kendi oranlarını panelden girer.
  taksit_oranlari: { 3: 0, 6: 6, 9: 10, 12: 14 },
  duyuru: { aktif: false, metin: '' },
};
const insSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) insSetting.run(k, JSON.stringify(v));

function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? JSON.parse(row.value) : DEFAULT_SETTINGS[key];
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
}

function audit({ user, action, target = null, detail = null, ip = null }) {
  db.prepare('INSERT INTO audit_log (user_id, username, action, target, detail, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(user ? user.id : null, user ? user.username : null, action, target, detail ? JSON.stringify(detail) : null, ip, Date.now());
}

// Türkiye saatine göre bugünün tarihi (YYYY-MM-DD)
function todayTR(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

module.exports = { db, getSetting, setSetting, audit, todayTR, MAIN_PHONE };
