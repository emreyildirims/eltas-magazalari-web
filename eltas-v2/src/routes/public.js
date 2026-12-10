'use strict';
const express = require('express');
const { db } = require('../db');
const v = require('../validate');
const { rateLimiter, hashIp } = require('../security');
const { REQUEST_TYPES, CEYIZ_ITEMS, branchSlugs, branches, liveCampaigns, installmentRates } = require('../content');
const { renderHome } = require('../render');

const router = express.Router();
const requestLimiter = rateLimiter({ windowMs: 60 * 60 * 1000, max: 5 }); // IP başına saatte 5 talep

router.get('/', (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.type('html').send(renderHome());
});

router.get('/api/kampanyalar', (req, res) => {
  const list = liveCampaigns().map(({ created_by, created_at, updated_at, status, ...c }) => c);
  res.json(list);
});
router.get('/api/subeler', (req, res) => res.json(branches()));
router.get('/api/taksit-oranlari', (req, res) => res.json(installmentRates()));

router.post('/api/talep', express.json({ limit: '8kb' }), (req, res, next) => {
  try {
    const body = req.body || {};
    // Bal küpü alanı: insanlar görmez, botlar doldurur.
    if (body.website) return res.status(200).json({ ok: true });

    const limit = requestLimiter.hit(req.ip);
    if (!limit.allowed) {
      res.set('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({ error: 'Kısa sürede çok fazla talep gönderildi. Lütfen bizi telefonla arayın.' });
    }

    if (body.kvkk !== true) throw new v.ValidationError('kvkk', 'Devam etmek için aydınlatma metnini onaylayın.');
    const type = v.oneOf(body.tur, 'tur', Object.keys(REQUEST_TYPES));
    const name = v.text(body.ad, 'ad', { min: 3, max: 80 });
    const phone = v.phoneTR(body.telefon);
    const branch = v.oneOf(body.sube, 'sube', branchSlugs());
    const message = v.text(body.mesaj, 'mesaj', { max: 1000, required: false, multiline: true });
    const preferred = (type === 'kurulum' || type === 'servis') ? v.isoDate(body.tarih, 'tarih', { required: false }) : null;
    let items = [];
    if (type === 'ceyiz') {
      items = Array.isArray(body.urunler) ? body.urunler.filter((i) => CEYIZ_ITEMS.includes(i)) : [];
      if (!items.length) throw new v.ValidationError('urunler', 'Listeden en az bir ürün seçin.');
    }
    if (type === 'servis' && !message) throw new v.ValidationError('mesaj', 'Arızayı kısaca anlatın: ürün, marka ve sorun.');

    const now = Date.now();
    db.prepare(`INSERT INTO requests (type, name, phone, branch, message, items, preferred_date, ip_hash, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(type, name, phone, branch, message, JSON.stringify(items), preferred, hashIp(req.ip), now, now);
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
