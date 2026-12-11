'use strict';
// Sunucu tarafında HTML üretimi: kampanyalar arama motorlarında görünsün, JS kapalıyken de çalışsın.
const fs = require('node:fs');
const path = require('node:path');
const { getSetting } = require('./db');
const { CATEGORIES, CATEGORY_IMAGES, REQUEST_TYPES, CEYIZ_ITEMS, branches, liveCampaigns, installmentRates, monthlyPayment } = require('./content');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const tl = (kurus) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: kurus % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(kurus / 100) + ' ₺';
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// +905462282345 -> 0546 228 23 45
const phoneTR = (p) => {
  let d = String(p).replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) d = '0' + d.slice(2);
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : String(p);
};
const trDate = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${AYLAR[m - 1]}`; };

function branchLabel(slugs, all) {
  if (!slugs.length || slugs.length === all.length) return 'Tüm şubelerde';
  const names = slugs.map((s) => all.find((b) => b.slug === s)?.name).filter(Boolean);
  return names.join(', ') + (names.length === 1 ? ' şubesinde' : ' şubelerinde');
}

const discountOf = (c) => (c.old_price && c.old_price > c.new_price ? Math.round((1 - c.new_price / c.old_price) * 100) : 0);
const branchAttr = (c, all) => (c.branches.length ? c.branches.join(' ') : all.map((b) => b.slug).join(' '));
const senetText = (c, rates) => {
  if (!c.installment_months) return '';
  const monthly = monthlyPayment(c.new_price, c.installment_months, rates);
  return monthly ? `Senetle ${c.installment_months} × ${tl(monthly)}` : `Senetle ${c.installment_months} ay taksit`;
};
// Panelden yüklenen ürün görselleri genelde beyaz zeminli: kırpmadan, zemine oturtarak göster.
const imageOf = (c) => ({ src: c.image_path || CATEGORY_IMAGES[c.category], fit: c.image_path && c.image_path.startsWith('/uploads/') ? 'contain' : 'cover' });

/** Giriş: haftanın kampanyası */
function heroFeature(c, all, rates) {
  const off = discountOf(c);
  const senet = senetText(c, rates);
  const img = imageOf(c);
  return `
<div class="hero__text">
  <p class="hero__kicker">Haftanın kampanyası</p>
  <p class="hero__brand">${esc(c.brand)}</p>
  <h2 class="hero__title">${esc(c.title)}</h2>
  ${c.description ? `<p class="hero__desc">${esc(c.description)}</p>` : ''}
  <p class="hero__price"><strong>${tl(c.new_price)}</strong>${c.old_price ? `<s aria-label="Eski fiyat">${tl(c.old_price)}</s>` : ''}</p>
  <p class="hero__terms">${senet ? `${esc(senet)}. ` : ''}Son gün ${trDate(c.ends_on)}, ${esc(branchLabel(c.branches, all).toLocaleLowerCase('tr'))}.</p>
  <div class="hero__actions">
    <a class="btn btn--primary" href="#kampanyalar">Tüm kampanyalar</a>
    <a class="btn btn--line" href="#talep" data-talep-tur="teklif">Fiyat ve stok sorun</a>
  </div>
</div>
<figure class="hero__media" data-fit="${img.fit}">
  <img src="${esc(img.src)}" alt="" width="1200" height="900" fetchpriority="high">
  ${off >= 5 ? `<span class="hero__off">%${off} indirim</span>` : ''}
</figure>`;
}

function heroFallback() {
  return `
<div class="hero__text">
  <p class="hero__kicker">Eltaş Mağazaları</p>
  <h2 class="hero__title">Evinize ne gerekiyorsa, Bilecik'in beş ilçesinde.</h2>
  <p class="hero__desc">Beyaz eşya, elektronik, züccaciye ve çeyiz. Senetle taksit, ücretsiz kurulum, hızlı teslimat.</p>
  <div class="hero__actions">
    <a class="btn btn--primary" href="#magazalar">Mağazanızı bulun</a>
    <a class="btn btn--line" href="#talep">Bize ulaşın</a>
  </div>
</div>
<figure class="hero__media" data-fit="cover"><img src="/images/foto/hero-mutfak.webp" alt="" width="1200" height="900" fetchpriority="high"></figure>`;
}

/** Kampanya kartı */
function dealCard(c, all, rates) {
  const off = discountOf(c);
  const senet = senetText(c, rates);
  const img = imageOf(c);
  return `
<article class="deal" data-branches="${esc(branchAttr(c, all))}" data-category="${esc(c.category)}">
  <div class="deal__media" data-fit="${img.fit}">
    <img src="${esc(img.src)}" alt="" loading="lazy" width="600" height="600">
    ${off >= 5 ? `<span class="deal__off">%${off}</span>` : ''}
  </div>
  <p class="deal__brand">${esc(c.brand)}</p>
  <h3 class="deal__title">${esc(c.title)}</h3>
  ${c.description ? `<p class="deal__desc">${esc(c.description)}</p>` : ''}
  <p class="deal__price"><strong>${tl(c.new_price)}</strong>${c.old_price ? `<s aria-label="Eski fiyat">${tl(c.old_price)}</s>` : ''}</p>
  ${senet ? `<p class="deal__senet">${esc(senet)}</p>` : ''}
  <p class="deal__meta">Son gün ${trDate(c.ends_on)}. ${esc(branchLabel(c.branches, all))}</p>
</article>`;
}

function storeRow(b) {
  const dir = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.maps_query);
  const tel = b.phone.replace(/[^\d+]/g, '');
  const days = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const rows = days.map((d, i) => {
    const h = b.hours[i + 1];
    return `<tr data-day="${i + 1}"><th scope="row">${d}</th><td>${h ? `${esc(h[0])} – ${esc(h[1])}` : 'Kapalı'}</td></tr>`;
  }).join('');
  return `
<li class="store" id="sube-${esc(b.slug)}" data-hours="${esc(JSON.stringify(b.hours))}">
  <div class="store__head">
    <h3 class="store__name">${esc(b.name)}</h3>
    <span class="store__status" aria-live="polite"></span>
  </div>
  <div class="store__info">
    <p class="store__address">${esc(b.address)}</p>
    ${b.note ? `<p class="store__note">${esc(b.note)}</p>` : ''}
  </div>
  <div class="store__time">
    <p class="store__today"></p>
    <details class="store__hours"><summary>Haftalık saatler</summary><table>${rows}</table></details>
  </div>
  <div class="store__actions">
    <a class="btn btn--line btn--sm" href="${esc(dir)}" target="_blank" rel="noopener">Yol tarifi</a>
    <a class="btn btn--line btn--sm" href="tel:${esc(tel)}">${esc(phoneTR(b.phone))}</a>
  </div>
</li>`;
}

const TEMPLATE_PATH = path.join(__dirname, '..', 'public', 'index.html');
let templateCache = null;
function template() {
  if (!templateCache || process.env.NODE_ENV !== 'production') templateCache = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  return templateCache;
}

function renderHome() {
  const all = branches();
  const rates = installmentRates();
  const campaigns = liveCampaigns();
  const featured = campaigns.find((c) => c.featured) || campaigns[0];
  const duyuru = getSetting('duyuru');
  const counts = campaigns.reduce((acc, c) => { acc[c.category] = (acc[c.category] || 0) + 1; return acc; }, {});

  const announcement = duyuru.aktif && duyuru.metin
    ? `<div class="announce" role="note"><div class="wrap">${esc(duyuru.metin)}</div></div>` : '';

  const tabs = [`<button type="button" class="cat-tab" data-category="" aria-pressed="true">Tümü<span>${campaigns.length}</span></button>`]
    .concat(Object.entries(CATEGORIES).map(([slug, name]) =>
      `<button type="button" class="cat-tab" data-category="${esc(slug)}" aria-pressed="false">${esc(name)}<span>${counts[slug] || 0}</span></button>`)).join('');
  const branchOptions = all.map((b) => `<option value="${esc(b.slug)}">${esc(b.name)}</option>`).join('');
  const typeRadios = Object.entries(REQUEST_TYPES).map(([k, v], i) =>
    `<label class="seg"><input type="radio" name="tur" value="${esc(k)}"${i === 0 ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('');
  const ceyiz = CEYIZ_ITEMS.map((it) => `<label class="pick"><input type="checkbox" name="urunler" value="${esc(it)}"><span>${esc(it)}</span></label>`).join('');
  const months = Object.keys(rates).map(Number).sort((a, b) => a - b);
  const monthButtons = months.map((m, i) => `<label class="seg seg--num"><input type="radio" name="ay" value="${m}"${i === months.length - 1 ? ' checked' : ''}><span>${m} ay</span></label>`).join('');

  return template()
    .replace('<!--@DUYURU-->', announcement)
    .replace('<!--@VITRIN-->', featured ? heroFeature(featured, all, rates) : heroFallback())
    .replace('<!--@KATEGORI_SEKMELERI-->', tabs)
    .replace('<!--@KAMPANYA_SAYISI-->', String(campaigns.length))
    .replace('<!--@KAMPANYALAR-->', campaigns.map((c) => dealCard(c, all, rates)).join(''))
    .replace('<!--@SUBE_FILTRELERI-->', branchOptions)
    .replace('<!--@SUBELER-->', all.map(storeRow).join(''))
    .replace('<!--@SUBE_SECENEKLERI-->', branchOptions)
    .replace('<!--@TALEP_TURLERI-->', typeRadios)
    .replace('<!--@CEYIZ-->', ceyiz)
    .replace('<!--@AYLAR-->', monthButtons)
    .replace('@ORANLAR', esc(JSON.stringify(rates)))
    .replace('@YIL', String(new Date().getFullYear()));
}

module.exports = { renderHome, esc, tl };
