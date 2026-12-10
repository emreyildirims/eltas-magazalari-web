'use strict';
// Sunucu tarafında HTML üretimi: kampanyalar arama motorlarında görünsün, JS kapalıyken de çalışsın.
const fs = require('node:fs');
const path = require('node:path');
const { getSetting } = require('./db');
const { CATEGORIES, REQUEST_TYPES, CEYIZ_ITEMS, branches, liveCampaigns, installmentRates, monthlyPayment } = require('./content');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const tl = (kurus) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: kurus % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(kurus / 100) + ' ₺';
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const trDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${AYLAR[m - 1]}`; };

function branchLabel(slugs, all) {
  if (!slugs.length || slugs.length === all.length) return 'Tüm şubelerde';
  const names = slugs.map((s) => all.find((b) => b.slug === s)?.name).filter(Boolean);
  return names.join(', ') + (names.length === 1 ? ' şubesinde' : ' şubelerinde');
}

function campaignTag(c, allBranches, rates, { hero = false } = {}) {
  const monthly = monthlyPayment(c.new_price, c.installment_months, rates);
  const discount = c.old_price && c.old_price > c.new_price ? Math.round((1 - c.new_price / c.old_price) * 100) : 0;
  const branchAttr = c.branches.length ? c.branches.join(' ') : allBranches.map((b) => b.slug).join(' ');
  const Tag = hero ? 'div' : 'article';
  return `
<${Tag} class="tag${hero ? ' tag--hero' : ''}" data-branches="${esc(branchAttr)}" data-category="${esc(c.category)}">
  <span class="tag__hole" aria-hidden="true"></span>
  ${c.image_path ? `<img class="tag__img" src="${esc(c.image_path)}" alt="" loading="lazy" width="320" height="200">` : ''}
  <p class="tag__brand">${esc(c.brand)}<span class="tag__cat">${esc(CATEGORIES[c.category] || '')}</span></p>
  <h3 class="tag__title">${esc(c.title)}</h3>
  ${c.description ? `<p class="tag__desc">${esc(c.description)}</p>` : ''}
  <p class="tag__price">
    ${c.old_price ? `<s aria-label="Eski fiyat">${tl(c.old_price)}</s>` : ''}
    <strong>${tl(c.new_price)}</strong>
    ${discount >= 5 ? `<span class="tag__off">%${discount} indirim</span>` : ''}
  </p>
  ${c.installment_months ? `<p class="tag__sticker">Senetle ${c.installment_months} ay${monthly ? `, aylık ${tl(monthly)}` : ' taksit'}</p>` : ''}
  <p class="tag__meta"><span>Son gün ${trDate(c.ends_on)}</span><span>${esc(branchLabel(c.branches, allBranches))}</span></p>
</${Tag}>`;
}

function branchRow(b) {
  const dir = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.maps_query);
  const tel = b.phone.replace(/[^\d+]/g, '');
  const days = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const hoursRows = days.map((d, i) => {
    const h = b.hours[i + 1];
    return `<tr data-day="${i + 1}"><th scope="row">${d}</th><td>${h ? `${esc(h[0])} – ${esc(h[1])}` : 'Kapalı'}</td></tr>`;
  }).join('');
  return `
<li class="branch" id="sube-${esc(b.slug)}" data-hours="${esc(JSON.stringify(b.hours))}">
  <h3 class="branch__name">${esc(b.name)}</h3>
  <p class="branch__address">${esc(b.address)}</p>
  <p class="branch__status" aria-live="polite"></p>
  ${b.note ? `<p class="branch__note">${esc(b.note)}</p>` : ''}
  <details class="branch__hours"><summary>Çalışma saatleri</summary><table>${hoursRows}</table></details>
  <p class="branch__actions">
    <a class="link-btn" href="${esc(dir)}" target="_blank" rel="noopener">Yol tarifi al</a>
    <a class="link-btn" href="tel:${esc(tel)}">Şubeyi ara</a>
  </p>
</li>`;
}

const TEMPLATE_PATH = path.join(__dirname, '..', 'public', 'index.html');
let templateCache = null;
function template() {
  if (!templateCache || process.env.NODE_ENV !== 'production') templateCache = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  return templateCache;
}

function renderHome() {
  const allBranches = branches();
  const rates = installmentRates();
  const campaigns = liveCampaigns();
  const featured = campaigns.find((c) => c.featured) || campaigns[0];
  const duyuru = getSetting('duyuru');

  const announcement = duyuru.aktif && duyuru.metin
    ? `<div class="announce" role="note"><div class="wrap">${esc(duyuru.metin)}</div></div>` : '';

  const heroTag = featured
    ? `<div class="hero__tag">${campaignTag(featured, allBranches, rates, { hero: true })}</div>`
    : `<div class="hero__tag hero__tag--empty"><p>Yeni kampanyalar yakında burada.</p></div>`;

  const grid = campaigns.length
    ? campaigns.map((c) => campaignTag(c, allBranches, rates)).join('')
    : '';

  const branchFilters = allBranches.map((b) => `<button type="button" class="chip" data-branch="${esc(b.slug)}" aria-pressed="false">${esc(b.name)}</button>`).join('');
  const categoryOptions = Object.entries(CATEGORIES).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('');
  const branchOptions = allBranches.map((b) => `<option value="${esc(b.slug)}">${esc(b.name)}</option>`).join('');
  const typeRadios = Object.entries(REQUEST_TYPES).map(([k, v], i) =>
    `<label class="seg"><input type="radio" name="tur" value="${esc(k)}"${i === 0 ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('');
  const ceyiz = CEYIZ_ITEMS.map((it) => `<label class="check"><input type="checkbox" name="urunler" value="${esc(it)}"><span>${esc(it)}</span></label>`).join('');
  const months = Object.keys(rates).map(Number).sort((a, b) => a - b);
  const monthButtons = months.map((m, i) => `<label class="seg seg--num"><input type="radio" name="ay" value="${m}"${i === months.length - 1 ? ' checked' : ''}><span>${m} ay</span></label>`).join('');

  return template()
    .replace('<!--@DUYURU-->', announcement)
    .replace('<!--@VITRIN-->', heroTag)
    .replace('<!--@KAMPANYA_SAYISI-->', String(campaigns.length))
    .replace('<!--@KAMPANYALAR-->', grid)
    .replace('<!--@SUBE_FILTRELERI-->', branchFilters)
    .replace('<!--@KATEGORILER-->', categoryOptions)
    .replace('<!--@SUBELER-->', allBranches.map(branchRow).join(''))
    .replace('<!--@SUBE_SECENEKLERI-->', branchOptions)
    .replace('<!--@TALEP_TURLERI-->', typeRadios)
    .replace('<!--@CEYIZ-->', ceyiz)
    .replace('<!--@AYLAR-->', monthButtons)
    .replace('@ORANLAR', esc(JSON.stringify(rates)))
    .replace('@YIL', String(new Date().getFullYear()));
}

module.exports = { renderHome, esc, tl };
