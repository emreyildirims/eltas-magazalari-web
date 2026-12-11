'use strict';
// Sunucu tarafında HTML üretimi: kampanyalar arama motorlarında görünsün, JS kapalıyken de çalışsın.
const fs = require('node:fs');
const path = require('node:path');
const { getSetting } = require('./db');
const { CATEGORIES, CATEGORY_IMAGES, REQUEST_TYPES, CEYIZ_ITEMS, branches, liveCampaigns, installmentRates, monthlyPayment } = require('./content');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const tl = (kurus) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: kurus % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(kurus / 100) + ' ₺';
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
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

/** Giriş bölümündeki asılı fiyat etiketi (vitrin) */
function heroTag(c, all, rates) {
  const off = discountOf(c);
  const senet = senetText(c, rates);
  return `
<a class="tag" href="#kampanyalar" aria-label="${esc(`${c.brand} ${c.title}, ${tl(c.new_price)}`)}">
  <span class="tag__hole" aria-hidden="true"></span>
  <span class="tag__brand">${esc(c.brand)}</span>
  <span class="tag__title">${esc(c.title)}</span>
  <span class="tag__price">${c.old_price ? `<s>${tl(c.old_price)}</s>` : ''}<strong>${tl(c.new_price)}</strong></span>
  ${senet ? `<span class="tag__senet">${esc(senet)}</span>` : ''}
  <span class="tag__meta">${off >= 5 ? `%${off} indirim, ` : ''}son gün ${trDate(c.ends_on)}</span>
</a>`;
}

/** Kampanya kartı */
function dealCard(c, all, rates) {
  const off = discountOf(c);
  const senet = senetText(c, rates);
  const img = c.image_path || CATEGORY_IMAGES[c.category];
  return `
<article class="deal" data-branches="${esc(branchAttr(c, all))}" data-category="${esc(c.category)}">
  <div class="deal__media">
    <img src="${esc(img)}" alt="" loading="lazy" width="480" height="360">
    ${off >= 5 ? `<span class="deal__off">%${off}</span>` : ''}
  </div>
  <div class="deal__body">
    <p class="deal__brand">${esc(c.brand)}<span>${esc(CATEGORIES[c.category] || '')}</span></p>
    <h3 class="deal__title">${esc(c.title)}</h3>
    ${c.description ? `<p class="deal__desc">${esc(c.description)}</p>` : ''}
    <p class="deal__price">${c.old_price ? `<s aria-label="Eski fiyat">${tl(c.old_price)}</s>` : ''}<strong>${tl(c.new_price)}</strong></p>
    ${senet ? `<p class="deal__senet">${esc(senet)}</p>` : ''}
    <p class="deal__meta"><span>Son gün ${trDate(c.ends_on)}</span><span>${esc(branchLabel(c.branches, all))}</span></p>
  </div>
</article>`;
}

function categoryBubble([slug, name], counts) {
  const n = counts[slug] || 0;
  return `
<li><button type="button" class="bubble" data-category="${esc(slug)}" aria-pressed="false">
  <span class="bubble__img"><img src="${esc(CATEGORY_IMAGES[slug])}" alt="" loading="lazy" width="160" height="160"></span>
  <span class="bubble__name">${esc(name)}</span>
  <span class="bubble__count">${n ? `${n} kampanya` : 'Mağazada'}</span>
</button></li>`;
}

function storeCard(b) {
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
  <p class="store__address">${esc(b.address)}</p>
  <p class="store__today"></p>
  ${b.note ? `<p class="store__note">${esc(b.note)}</p>` : ''}
  <details class="store__hours"><summary>Haftalık çalışma saatleri</summary><table>${rows}</table></details>
  <div class="store__actions">
    <a class="btn btn--soft btn--sm" href="${esc(dir)}" target="_blank" rel="noopener">Yol tarifi al</a>
    <a class="btn btn--line btn--sm" href="tel:${esc(tel)}">Şubeyi ara</a>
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
  const showcase = featured
    ? heroTag(featured, all, rates)
    : '<p class="showcase__empty">Yeni kampanyalar çok yakında burada.</p>';

  const branchChips = all.map((b) => `<button type="button" class="chip" data-branch="${esc(b.slug)}" aria-pressed="false">${esc(b.name)}</button>`).join('');
  const categoryOptions = Object.entries(CATEGORIES).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('');
  const branchOptions = all.map((b) => `<option value="${esc(b.slug)}">${esc(b.name)}</option>`).join('');
  const typeRadios = Object.entries(REQUEST_TYPES).map(([k, v], i) =>
    `<label class="seg"><input type="radio" name="tur" value="${esc(k)}"${i === 0 ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('');
  const ceyiz = CEYIZ_ITEMS.map((it) => `<label class="pick"><input type="checkbox" name="urunler" value="${esc(it)}"><span>${esc(it)}</span></label>`).join('');
  const months = Object.keys(rates).map(Number).sort((a, b) => a - b);
  const monthButtons = months.map((m, i) => `<label class="seg seg--num"><input type="radio" name="ay" value="${m}"${i === months.length - 1 ? ' checked' : ''}><span>${m} ay</span></label>`).join('');

  return template()
    .replace('<!--@DUYURU-->', announcement)
    .replace('<!--@VITRIN-->', showcase)
    .replace('<!--@KATEGORI_BALONLARI-->', Object.entries(CATEGORIES).map((e) => categoryBubble(e, counts)).join(''))
    .replace('<!--@KAMPANYA_SAYISI-->', String(campaigns.length))
    .replace('<!--@KAMPANYALAR-->', campaigns.map((c) => dealCard(c, all, rates)).join(''))
    .replace('<!--@SUBE_FILTRELERI-->', branchChips)
    .replace('<!--@KATEGORILER-->', categoryOptions)
    .replace('<!--@SUBELER-->', all.map(storeCard).join(''))
    .replace('<!--@SUBE_SECENEKLERI-->', branchOptions)
    .replace('<!--@TALEP_TURLERI-->', typeRadios)
    .replace('<!--@CEYIZ-->', ceyiz)
    .replace('<!--@AYLAR-->', monthButtons)
    .replace('@ORANLAR', esc(JSON.stringify(rates)))
    .replace('@YIL', String(new Date().getFullYear()));
}

module.exports = { renderHome, esc, tl };
