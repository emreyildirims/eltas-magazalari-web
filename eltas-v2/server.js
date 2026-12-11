'use strict';
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const { ValidationError } = require('./src/validate');

const app = express();
const PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

app.disable('x-powered-by');
// Nginx/Caddy gibi bir ters vekil arkasında gerçek IP'yi almak için (ör. TRUST_PROXY=1)
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'"],
      'style-src': ["'self'"],
      'img-src': ["'self'", 'data:', 'blob:'],
      'font-src': ["'self'"],
      'connect-src': ["'self'"],
      'frame-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'form-action': ["'self'"],
      'base-uri': ["'none'"],
      'object-src': ["'none'"],
      ...(PROD ? { 'upgrade-insecure-requests': [] } : {}),
    },
  },
  strictTransportSecurity: PROD ? { maxAge: 63072000, includeSubDomains: true } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginEmbedderPolicy: false,
}));
app.use((req, res, next) => { res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'); next(); });

app.use('/yonetim', require('./src/routes/admin'));
app.use(require('./src/routes/public'));

const staticOpts = { index: false, maxAge: PROD ? '7d' : 0 };
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { ...staticOpts, dotfiles: 'deny' }));
app.use(express.static(path.join(__dirname, 'public'), staticOpts));

app.get('/robots.txt', (req, res) => res.type('text').send('User-agent: *\nDisallow: /yonetim\nDisallow: /api/\n'));

app.use((req, res) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/yonetim/api')) return res.status(404).json({ error: 'Bulunamadı.' });
  res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><title>Sayfa bulunamadı</title><p>Aradığınız sayfa bulunamadı. <a href="/">Ana sayfaya dönün</a>.</p>');
});

// Hata ayrıntıları istemciye sızdırılmaz
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err instanceof ValidationError) return res.status(400).json({ error: err.message, field: err.field });
  if (err.type === 'entity.too.large' || err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Gönderilen veri çok büyük. Görseller en fazla 2 MB olabilir.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'İstek okunamadı.' });
  console.error(err);
  res.status(500).json({ error: 'Beklenmeyen bir hata oluştu. Tekrar deneyin.' });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Eltaş sitesi: http://localhost:${PORT}  |  Yönetim: http://localhost:${PORT}/yonetim`));
}
module.exports = app;
