'use strict';
// Sunucu tarafında HTML üretimi: kampanyalar arama motorlarında görünsün, JS kapalıyken de çalışsın.
const fs = require('node:fs');
const path = require('node:path');
const { getSetting } = require('./db');
const { CATEGORIES, CATEGORY_IMAGES, REQUEST_TYPES, CEYIZ_ITEMS, branches, liveCampaigns, installmentRates, monthlyPayment } = require('./content');
const { BLOG_CATEGORIES, BLOG_POSTS, GUIDES, BRANCH_INTROS, FAQ } = require('./sayfalar');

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
    <h3 class="store__name"><a href="/subeler/${esc(b.slug)}">${esc(b.name)}</a></h3>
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

// Arama motorları ve paylaşım önizlemeleri için sitenin asıl adresi
const SITE_URL = (process.env.SITE_URL || 'https://www.eltasmagazalari.com.tr').replace(/\/+$/, '');
const HOME_TITLE = "Eltaş Mağazaları | Bilecik'te beyaz eşya, elektronik, züccaciye ve çeyiz";
const HOME_DESC = "Bilecik Merkez, Bozüyük, Osmaneli, Gölpazarı ve Söğüt'te 5 mağaza. Güncel kampanyalar, senetle taksitli satış, ücretsiz kurulum ve hızlı teslimat.";

// JSON-LD veri bloğu: tarayıcıda çalışmaz, "<" kaçışlanır ki </script> ile kapanamasın.
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

const ORG = {
  '@type': 'Organization', '@id': `${SITE_URL}/#eltas`, name: 'Eltaş Mağazaları', url: `${SITE_URL}/`,
  logo: `${SITE_URL}/images/logo.png`, telephone: '+905462282345', email: 'info@eltasmagazalari.com.tr',
  sameAs: ['https://www.instagram.com/eltas_magazalari'],
};

/** Her sayfada ortak: başlık, açıklama, kanonik adres, paylaşım etiketleri, duyuru bandı, alt bilgi. */
function finish(html, { title, description, path: urlPath, ld = [] }) {
  const all = branches();
  const duyuru = getSetting('duyuru');
  const announcement = duyuru.aktif && duyuru.metin
    ? `<div class="announce" role="note"><div class="wrap">${esc(duyuru.metin)}</div></div>` : '';
  const url = SITE_URL + urlPath;
  const meta = `
  <link rel="canonical" href="${esc(url)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Eltaş Mağazaları">
  <meta property="og:locale" content="tr_TR">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(url)}">
  <meta property="og:image" content="${esc(SITE_URL)}/images/foto/hero-mutfak.webp">
  ${ld.map(jsonLd).join('\n  ')}
</head>`;
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(description)}">`)
    .replace('</head>', meta)
    .replace('<!--@DUYURU-->', announcement)
    .replace('<!--@ALT_SUBELER-->', all.map((b) => `<li><a href="/subeler/${esc(b.slug)}">${esc(b.name)}</a></li>`).join(''))
    .replace('@YIL', String(new Date().getFullYear()));
}

/** Ana sayfa dışındaki sayfalar: aynı üst menü ve alt bilgi, farklı <main>. */
function renderPage(main, opts) {
  const tpl = template();
  const a = tpl.indexOf('<main id="icerik">');
  const b = tpl.indexOf('</main>') + '</main>'.length;
  return finish(`${tpl.slice(0, a)}<main id="icerik">${main}</main>${tpl.slice(b)}`, opts);
}

const crumbs = (items) => `<nav class="crumbs" aria-label="Bulunduğunuz yer"><ol>${items.map(([label, href], i) =>
  (i === items.length - 1 ? `<li aria-current="page">${esc(label)}</li>` : `<li><a href="${esc(href)}">${esc(label)}</a></li>`)).join('')}</ol></nav>`;

const pageHead = (items, title, lead, kicker = '') => `
<section class="page-head"><div class="wrap">
  ${crumbs(items)}
  ${kicker ? `<p class="page-head__kicker">${kicker}</p>` : ''}
  <h1 class="page-head__title">${esc(title)}</h1>
  ${lead ? `<p class="page-head__lead">${lead}</p>` : ''}
</div></section>`;

const isoTR = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${AYLAR[m - 1]} ${y}`; };
const DAY_NAMES = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const SCHEMA_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function renderHome() {
  const all = branches();
  const rates = installmentRates();
  const campaigns = liveCampaigns();
  const featured = campaigns.find((c) => c.featured) || campaigns[0];
  const counts = campaigns.reduce((acc, c) => { acc[c.category] = (acc[c.category] || 0) + 1; return acc; }, {});

  const tabs = [`<button type="button" class="cat-tab" data-category="" aria-pressed="true">Tümü<span>${campaigns.length}</span></button>`]
    .concat(Object.entries(CATEGORIES).map(([slug, name]) =>
      `<button type="button" class="cat-tab" data-category="${esc(slug)}" aria-pressed="false">${esc(name)}<span>${counts[slug] || 0}</span></button>`)).join('');
  const branchOptions = all.map((b) => `<option value="${esc(b.slug)}">${esc(b.name)}</option>`).join('');
  const typeRadios = Object.entries(REQUEST_TYPES).map(([k, v], i) =>
    `<label class="seg"><input type="radio" name="tur" value="${esc(k)}"${i === 0 ? ' checked' : ''}><span>${esc(v)}</span></label>`).join('');
  const ceyiz = CEYIZ_ITEMS.map((it) => `<label class="pick"><input type="checkbox" name="urunler" value="${esc(it)}"><span>${esc(it)}</span></label>`).join('');
  const faq = FAQ.map(([q, a]) => `<details class="faq__item"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');

  const html = template()
    .replace('<!--@VITRIN-->', featured ? heroFeature(featured, all, rates) : heroFallback())
    .replace('<!--@KATEGORI_SEKMELERI-->', tabs)
    .replace('<!--@KAMPANYA_SAYISI-->', String(campaigns.length))
    .replace('<!--@KAMPANYALAR-->', campaigns.map((c) => dealCard(c, all, rates)).join(''))
    .replace('<!--@SUBE_FILTRELERI-->', branchOptions)
    .replace('<!--@SUBELER-->', all.map(storeRow).join(''))
    .replace('<!--@SUBE_SECENEKLERI-->', branchOptions)
    .replace('<!--@TALEP_TURLERI-->', typeRadios)
    .replace('<!--@CEYIZ-->', ceyiz)
    .replace('<!--@SSS-->', faq);

  return finish(html, {
    title: HOME_TITLE, description: HOME_DESC, path: '/',
    ld: [{ '@context': 'https://schema.org', ...ORG },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
  });
}

/** Şube sayfası: /subeler/:slug */
function renderBranch(slug) {
  const all = branches();
  const b = all.find((x) => x.slug === slug);
  if (!b) return null;
  const rates = installmentRates();
  const campaigns = liveCampaigns().filter((c) => !c.branches.length || c.branches.includes(slug));
  const dir = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.maps_query);
  const tel = b.phone.replace(/[^\d+]/g, '');
  const wa = 'https://wa.me/' + tel.replace(/\D/g, '');
  const rows = DAY_NAMES.map((d, i) => {
    const h = b.hours[i + 1];
    return `<tr data-day="${i + 1}"><th scope="row">${d}</th><td>${h ? `${esc(h[0])} – ${esc(h[1])}` : 'Kapalı'}</td></tr>`;
  }).join('');
  const intro = BRANCH_INTROS[slug] || '';

  const main = `
${pageHead([['Ana sayfa', '/'], ['Mağazalar', '/#magazalar'], [b.name, '']], `Eltaş ${b.name}`, esc(intro), 'Mağaza')}
<section class="section section--tight">
  <div class="wrap branch">
    <div class="branch__info" data-hours="${esc(JSON.stringify(b.hours))}">
      <p class="branch__now"><span class="store__status" aria-live="polite"></span><span class="store__today"></span></p>
      ${b.note ? `<p class="branch__note">${esc(b.note)}</p>` : ''}
      <dl class="facts">
        <div><dt>Adres</dt><dd>${esc(b.address)}</dd></div>
        <div><dt>Telefon</dt><dd><a href="tel:${esc(tel)}">${esc(phoneTR(b.phone))}</a></dd></div>
        <div><dt>Çalışma saatleri</dt><dd><table class="hours-table">${rows}</table></dd></div>
      </dl>
      <div class="branch__actions">
        <a class="btn btn--primary" href="${esc(dir)}" target="_blank" rel="noopener">Yol tarifi al</a>
        <a class="btn btn--line" href="tel:${esc(tel)}">Mağazayı ara</a>
        <a class="btn btn--line" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>
      </div>
    </div>
    <aside class="branch__aside">
      <h2 class="h-sm">Bu mağazada</h2>
      <ul class="ticks">
        <li>Senetle taksit, kredi kartı gerekmez</li>
        <li>Ücretsiz kurulum ve hızlı teslimat</li>
        <li>Arıza ve garanti işlemlerinde yetkili servis takibi</li>
        <li>Çeyiz listesine tek seferde toplu fiyat</li>
      </ul>
      <a class="btn btn--primary btn--block" href="/?sube=${esc(slug)}#talep">Randevu veya fiyat teklifi isteyin</a>
    </aside>
  </div>
</section>
${campaigns.length ? `
<section class="section section--soft">
  <div class="wrap">
    <div class="section__head"><div><h2>${esc(b.name)} mağazasındaki kampanyalar</h2><p class="section__sub">${campaigns.length} kampanya</p></div><a class="link-arrow" href="/#kampanyalar">Tüm kampanyalar</a></div>
    <div class="deals">${campaigns.map((c) => dealCard(c, all, rates)).join('')}</div>
  </div>
</section>` : ''}
<section class="section">
  <div class="wrap">
    <h2 class="h-sm">Diğer mağazalarımız</h2>
    <ul class="branch-links">${all.filter((x) => x.slug !== slug).map((x) => `<li><a href="/subeler/${esc(x.slug)}"><strong>${esc(x.name)}</strong><span>${esc(x.address)}</span></a></li>`).join('')}</ul>
  </div>
</section>`;

  const opening = Object.entries(b.hours).filter(([, h]) => h).map(([d, h]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: SCHEMA_DAYS[d - 1], opens: h[0], closes: h[1] }));
  return renderPage(main, {
    title: `Eltaş ${b.name} mağazası | Adres, çalışma saatleri ve kampanyalar`,
    description: `Eltaş Mağazaları ${b.name} şubesi: ${b.address}. Çalışma saatleri, telefon, yol tarifi ve bu mağazadaki güncel kampanyalar.`,
    path: `/subeler/${slug}`,
    ld: [{
      '@context': 'https://schema.org', '@type': 'HomeGoodsStore', name: `Eltaş Mağazaları ${b.name}`, url: `${SITE_URL}/subeler/${slug}`,
      telephone: b.phone, image: `${SITE_URL}/images/logo.png`, parentOrganization: { '@id': ORG['@id'] },
      address: { '@type': 'PostalAddress', streetAddress: b.address, addressRegion: 'Bilecik', addressCountry: 'TR' },
      openingHoursSpecification: opening,
    }],
  });
}

const postsByDate = () => [...BLOG_POSTS].sort((a, b) => b.date.localeCompare(a.date));
const postCard = (p, level = 'h2') => `
<li class="post">
  <a class="post__link" href="/blog/${esc(p.slug)}">
    <span class="post__media"><img src="${esc(p.image)}" alt="" loading="lazy" width="600" height="400"></span>
    <span class="post__meta">${esc(BLOG_CATEGORIES[p.category])} · ${isoTR(p.date)} · ${p.minutes} dk</span>
    <${level} class="post__title">${esc(p.title)}</${level}>
    <span class="post__excerpt">${esc(p.excerpt)}</span>
  </a>
</li>`;

/** Blog: /blog */
function renderBlog() {
  const guides = GUIDES.map((g) => `
<li class="guide">
  <p class="guide__meta">${esc(g.brand)} · ${esc(g.product)}</p>
  <h3 class="guide__title">${esc(g.title)}</h3>
  <p class="guide__desc">${esc(g.desc)}</p>
  <a class="link-arrow" href="${esc(g.url)}" target="_blank" rel="noopener">YouTube'da izle</a>
</li>`).join('');
  const main = `
${pageHead([['Ana sayfa', '/'], ['Blog', '']], 'Blog', 'Beyaz eşya seçiminden bakıma, çeyiz hazırlığından mevsimsel ipuçlarına kadar işinize yarayacak yazılar.')}
<section class="section section--tight">
  <div class="wrap"><ul class="posts">${postsByDate().map((p) => postCard(p)).join('')}</ul></div>
</section>
<section id="kilavuzlar" class="section section--soft" aria-labelledby="kilavuz-baslik">
  <div class="wrap">
    <div class="section__head"><div><h2 id="kilavuz-baslik">Kullanım videoları</h2><p class="section__sub">Sattığımız markaların kurulum ve bakım videoları. Bağlantılar YouTube'da açılır.</p></div></div>
    <ul class="guides">${guides}</ul>
  </div>
</section>`;
  return renderPage(main, {
    title: 'Blog | Eltaş Mağazaları',
    description: 'Beyaz eşya seçimi, bakım önerileri, çeyiz rehberi ve marka kullanım videoları. Eltaş Mağazaları blogu.',
    path: '/blog',
  });
}

/** Blog yazısı: /blog/:slug */
function renderPost(slug) {
  const p = BLOG_POSTS.find((x) => x.slug === slug);
  if (!p) return null;
  const others = postsByDate().filter((x) => x.slug !== slug).slice(0, 3);
  const main = `
<article>
  ${pageHead([['Ana sayfa', '/'], ['Blog', '/blog'], [p.title, '']], p.title, '', `${esc(BLOG_CATEGORIES[p.category])} · ${isoTR(p.date)} · ${p.minutes} dk okuma`)}
  <div class="wrap article">
    <figure class="article__media"><img src="${esc(p.image)}" alt="" width="1400" height="700"></figure>
    <div class="article__grid">
      <div class="prose"><p class="prose__lead">${esc(p.excerpt)}</p>${p.html}</div>
      <aside class="article__cta">
        <p class="h-sm">Mağazamıza sorun</p>
        <p>Model, fiyat ya da stok için bize yazın; seçtiğiniz mağaza sizi arasın.</p>
        <a class="btn btn--primary btn--block" href="/?tur=teklif#talep">Fiyat ve stok sorun</a>
        <a class="btn btn--line btn--block" href="https://wa.me/905462282345" target="_blank" rel="noopener">WhatsApp'tan yazın</a>
      </aside>
    </div>
  </div>
</article>
<section class="section section--soft">
  <div class="wrap">
    <div class="section__head"><div><h2>Diğer yazılar</h2></div><a class="link-arrow" href="/blog">Tüm yazılar</a></div>
    <ul class="posts">${others.map((x) => postCard(x, 'h3')).join('')}</ul>
  </div>
</section>`;
  return renderPage(main, {
    title: `${p.title} | Eltaş Mağazaları`,
    description: p.excerpt,
    path: `/blog/${slug}`,
    ld: [{
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.excerpt,
      datePublished: p.date, image: SITE_URL + p.image, mainEntityOfPage: `${SITE_URL}/blog/${slug}`,
      author: { '@id': ORG['@id'] }, publisher: { '@id': ORG['@id'] },
    }],
  });
}

/** Hakkımızda: /hakkimizda */
function renderAbout() {
  const all = branches();
  const main = `
${pageHead([['Ana sayfa', '/'], ['Hakkımızda', '']], 'Biz kimiz?', "Yılların tecrübesi, Bilecik'in beş ilçesinde beş mağaza.")}
<section class="section section--tight">
  <div class="wrap feature">
    <figure class="feature__media"><img src="/images/foto/hero-mutfak.webp" alt="Beyaz dolaplı, aydınlık bir mutfak" width="1200" height="900"></figure>
    <div class="feature__text">
      <h2>Satıştan sonra da yanınızdayız</h2>
      <p>Eltaş Mağazaları olarak Bilecik Merkez, Bozüyük, Osmaneli, Gölpazarı ve Söğüt'teki beş mağazamızla yıllardır binlerce ailenin evini beyaz eşyadan züccaciyeye, ev tekstilinden elektroniğe kadar donatıyoruz.</p>
      <p>Müşteri memnuniyetini merkeze alıyoruz: yalnızca satışta değil; kurulumda, teknik serviste ve satış sonrası destekte de yanınızdayız.</p>
    </div>
  </div>
</section>
<section class="section section--soft">
  <div class="wrap">
    <div class="services">
      <article class="service"><h3>Senetle taksit</h3><p>Kredi kartı limitinize takılmadan, elden senetle taksitli alışverişle ihtiyacınızı ertelemeden alın.</p><a href="/#magazalar">Size en yakın mağaza</a></article>
      <article class="service"><h3>Geniş servis ağı</h3><p>Beş mağazamızdan tüm ilçelere hızlı teslimat, yetkili servis güvencesi ve ücretsiz kurulum.</p><a href="/?tur=kurulum#talep" data-talep-tur="kurulum">Kurulum günü seçin</a></article>
      <article class="service"><h3>Güvenilir markalar</h3><p>Türkiye'nin ve dünyanın seçkin markaları tek çatı altında. Garantili, orijinal ürünler.</p><a href="/#kampanyalar">Güncel kampanyalar</a></article>
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <h2 class="h-sm">Mağazalarımız</h2>
    <ul class="branch-links">${all.map((x) => `<li><a href="/subeler/${esc(x.slug)}"><strong>${esc(x.name)}</strong><span>${esc(x.address)}</span></a></li>`).join('')}</ul>
  </div>
</section>`;
  return renderPage(main, {
    title: 'Hakkımızda | Eltaş Mağazaları',
    description: "Eltaş Mağazaları: Bilecik'in beş ilçesinde beyaz eşya, elektronik, züccaciye ve ev tekstili. Senetle taksit, ücretsiz kurulum ve yetkili servis.",
    path: '/hakkimizda',
    ld: [{ '@context': 'https://schema.org', ...ORG }],
  });
}

/** KVKK aydınlatma metni: /kvkk.html (eski bağlantılar bozulmasın diye adres aynı kaldı) */
function renderKvkk() {
  const main = `
${pageHead([['Ana sayfa', '/'], ['KVKK aydınlatma metni', '']], 'KVKK aydınlatma metni', 'Taslak: yayına almadan önce hukuk danışmanınıza onaylatın.')}
<section class="section section--tight"><div class="wrap"><div class="doc">
  <h2 class="doc__first">Veri sorumlusu</h2>
  <p>Eltaş Mağazaları, Gazipaşa, Dağıstanlı Sk. No:4, 11100 Bilecik Merkez/Bilecik.</p>
  <h2>Hangi verileri, neden işliyoruz?</h2>
  <p>Randevu, servis, teklif ve çeyiz listesi formunda verdiğiniz ad soyad, telefon, şube tercihi ve mesajınızı; kurulum ve servis taleplerinde ayrıca adresinizi ve tercih ettiğiniz günü yalnızca talebinizi yanıtlamak, sizinle iletişime geçmek ve teslimat, kurulum ya da servis ziyaretini planlamak için işliyoruz.</p>
  <p>Kötüye kullanımı önlemek amacıyla IP adresinizin geri döndürülemez bir özeti saklanır.</p>
  <h2>Saklama süresi ve aktarım</h2>
  <p>Talebiniz, seçtiğiniz şubenin şirket e-posta adresine bildirilir ve yalnızca yetkili personelimizce görülür. Talepler, işlem tamamlandıktan sonra en fazla 2 yıl saklanır ve üçüncü kişilerle paylaşılmaz.</p>
  <h2>Haklarınız</h2>
  <p>6698 sayılı Kanun'un 11. maddesi kapsamındaki başvurularınızı <a href="mailto:info@eltasmagazalari.com.tr">info@eltasmagazalari.com.tr</a> adresine iletebilirsiniz.</p>
</div></div></section>`;
  return renderPage(main, {
    title: 'KVKK aydınlatma metni | Eltaş Mağazaları',
    description: 'Eltaş Mağazaları kişisel verilerin korunması aydınlatma metni.',
    path: '/kvkk.html',
  });
}

/** Arama motorları için site haritası */
function renderSitemap() {
  const urls = ['/', '/hakkimizda', '/blog', ...branches().map((b) => `/subeler/${b.slug}`), ...BLOG_POSTS.map((p) => `/blog/${p.slug}`), '/kvkk.html'];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(SITE_URL + u)}</loc></url>`).join('\n')}\n</urlset>\n`;
}

/** Bulunamayan sayfa: site düzeninde */
function renderNotFound() {
  const main = `
${pageHead([['Ana sayfa', '/'], ['Sayfa bulunamadı', '']], 'Aradığınız sayfa bulunamadı', 'Adres değişmiş ya da sayfa kaldırılmış olabilir.')}
<section class="section section--tight"><div class="wrap">
  <div class="branch__actions"><a class="btn btn--primary" href="/">Ana sayfaya dönün</a><a class="btn btn--line" href="/#kampanyalar">Kampanyalara bakın</a></div>
</div></section>`;
  return renderPage(main, { title: 'Sayfa bulunamadı | Eltaş Mağazaları', description: HOME_DESC, path: '/' })
    .replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n  <meta name="theme-color"');
}

module.exports = { renderHome, renderBranch, renderBlog, renderPost, renderAbout, renderKvkk, renderSitemap, renderNotFound, SITE_URL, esc, tl };
