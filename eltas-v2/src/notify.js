'use strict';
// Yeni talep bildirimi: talep gelince ilgili şubenin e-posta adresine kısa bir e-posta gider.
// SMTP ayarlı değilse hiçbir şey gönderilmez; talep yine kaydedilir ve panelde görünür.
// Bildirim hatası müşterinin talebini asla bozmaz: hatalar yalnızca sunucu günlüğüne yazılır.
const nodemailer = require('nodemailer');
const { REQUEST_TYPES, branches } = require('./content');

const SITE_URL = (process.env.SITE_URL || 'https://www.eltasmagazalari.com.tr').replace(/\/+$/, '');

function smtpConfig() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  return {
    host, port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === '1' : port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } : undefined,
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
  };
}

// Testlerde gerçek e-posta yerine sahte bir gönderici takılabilir
let sender = null;
function getSender() {
  if (sender) return sender;
  const cfg = smtpConfig();
  if (!cfg) return null;
  const transport = nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.secure, auth: cfg.auth, disableFileAccess: true, disableUrlAccess: true });
  sender = (mail) => transport.sendMail({ from: cfg.from, ...mail });
  return sender;
}
function setSender(fn) { sender = fn; }

/** Bu şubenin bildirimi kime gider: şubeye yazılan adres, yoksa genel adres (NOTIFY_EMAIL). */
function recipientsFor(branchSlug) {
  const b = branches().find((x) => x.slug === branchSlug);
  const list = (b?.notify_email || process.env.NOTIFY_EMAIL || '').split(',').map((s) => s.trim()).filter(Boolean);
  return [...new Set(list)];
}

function status() {
  return { eposta: !!(sender || smtpConfig()), genelAdres: !!process.env.NOTIFY_EMAIL };
}

const phoneTR = (p) => String(p).replace(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/, '0$1 $2 $3 $4');

function requestMail(r) {
  const b = branches().find((x) => x.slug === r.branch);
  const branchName = b ? b.name : r.branch;
  const lines = [
    `${REQUEST_TYPES[r.type]} talebi, ${branchName} şubesi.`,
    '',
    `Ad soyad: ${r.name}`,
    `Telefon: ${phoneTR(r.phone)}`,
    r.preferred_date ? `Tercih edilen gün: ${r.preferred_date.split('-').reverse().join('.')}` : null,
    r.address ? `Adres: ${r.address}` : null,
    r.items && r.items.length ? `Ürünler: ${r.items.join(', ')}` : null,
    r.message ? `\nMesaj:\n${r.message}` : null,
    '',
    `Panelde açmak için: ${SITE_URL}/yonetim#talepler`,
  ].filter((x) => x !== null);
  return {
    // Konu yalnızca sabit metinlerden oluşur; müşterinin yazdığı hiçbir şey başlığa girmez.
    subject: `Yeni talep: ${REQUEST_TYPES[r.type]} (${branchName})`,
    text: lines.join('\n'),
  };
}

/** Talep kaydedildikten sonra çağrılır. Hiçbir zaman hata fırlatmaz. */
async function notifyNewRequest(r) {
  try {
    const send = getSender();
    const to = recipientsFor(r.branch);
    if (!send || !to.length) return { sent: false };
    await send({ to, ...requestMail(r) });
    return { sent: true, to };
  } catch (err) {
    console.error('Talep bildirimi gönderilemedi:', err.message);
    return { sent: false, error: err.message };
  }
}

/** Paneldeki "deneme e-postası gönder" düğmesi için. Hata mesajını geri döndürür. */
async function sendTest(branchSlug) {
  const send = getSender();
  if (!send) return { ok: false, error: 'E-posta sunucusu (SMTP) ayarlı değil. Kurulum rehberindeki SMTP_ ayarlarını girin.' };
  const to = recipientsFor(branchSlug);
  if (!to.length) return { ok: false, error: 'Bu şube için bildirim e-postası girilmemiş.' };
  try {
    await send({ to, subject: 'Eltaş site bildirimi: deneme', text: `Bu bir deneme e-postasıdır. Bu adres, sitedeki formdan gelen yeni talepleri alacak.\n\n${SITE_URL}/yonetim#talepler` });
    return { ok: true, to };
  } catch (err) {
    return { ok: false, error: `Gönderilemedi: ${err.message}` };
  }
}

module.exports = { notifyNewRequest, sendTest, setSender, status, recipientsFor, requestMail };
