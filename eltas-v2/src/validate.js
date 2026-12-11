'use strict';
// Sunucu tarafı doğrulama. İstemciden gelen hiçbir veriye güvenilmez.

class ValidationError extends Error {
  constructor(field, message) { super(message); this.field = field; this.status = 400; }
}

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

function text(value, field, { min = 0, max = 200, required = true, multiline = false } = {}) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string' && typeof value !== 'number') throw new ValidationError(field, 'Geçersiz değer.');
  let v = String(value).replace(CONTROL, '');
  v = multiline ? v.replace(/\r\n/g, '\n').trim() : v.replace(/\s+/g, ' ').trim();
  if (required && v.length === 0) throw new ValidationError(field, 'Bu alan boş bırakılamaz.');
  if (v.length < min) throw new ValidationError(field, `En az ${min} karakter olmalı.`);
  if (v.length > max) throw new ValidationError(field, `En fazla ${max} karakter olabilir.`);
  return v;
}

function oneOf(value, field, allowed) {
  if (!allowed.includes(value)) throw new ValidationError(field, 'Listeden bir seçim yapın.');
  return value;
}

/** Türkiye cep telefonu: 05xx xxx xx xx -> +905xxxxxxxxx */
function phoneTR(value, field = 'telefon') {
  const digits = String(value || '').replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('90') && local.length === 12) local = local.slice(2);
  if (local.startsWith('0') && local.length === 11) local = local.slice(1);
  if (!/^5\d{9}$/.test(local)) throw new ValidationError(field, 'Cep telefonunu 05xx xxx xx xx biçiminde yazın.');
  return '+90' + local;
}

function isoDate(value, field, { required = true } = {}) {
  if (!value && !required) return null;
  const v = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new ValidationError(field, 'Tarihi GG.AA.YYYY olarak seçin.');
  const d = new Date(v + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new ValidationError(field, 'Böyle bir tarih yok.');
  return v;
}

/** "12.999,90" ya da "12999.9" ya da 12999 -> kuruş (1299990) */
function priceKurus(value, field, { required = true } = {}) {
  if (value === '' || value === undefined || value === null) {
    if (required) throw new ValidationError(field, 'Fiyat girin.');
    return null;
  }
  let s = String(value).trim().replace(/\s|₺|TL/gi, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n > 10_000_000) throw new ValidationError(field, 'Geçerli bir fiyat girin.');
  return Math.round(n * 100);
}

function int(value, field, { min, max, required = true } = {}) {
  if ((value === '' || value === undefined || value === null) && !required) return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new ValidationError(field, `${min} ile ${max} arasında bir sayı girin.`);
  return n;
}

function time(value, field) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''))) throw new ValidationError(field, 'Saati SS:DD biçiminde yazın.');
  return value;
}

/** Virgülle ayrılmış en fazla 3 e-posta adresi. Boşsa ''. */
function emailList(value, field) {
  const raw = text(value, field, { max: 300, required: false });
  if (!raw) return '';
  const list = [...new Set(raw.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
  if (list.length > 3) throw new ValidationError(field, 'En fazla 3 e-posta adresi girin.');
  for (const e of list) {
    if (e.length > 120 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e)) throw new ValidationError(field, `Geçerli bir e-posta adresi yazın: ${e}`);
  }
  return list.join(', ');
}

module.exports = { ValidationError, text, oneOf, phoneTR, isoDate, priceKurus, int, time, emailList };
