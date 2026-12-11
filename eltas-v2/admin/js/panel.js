'use strict';
// Yönetim paneli. Kullanıcıdan gelen hiçbir veri innerHTML ile basılmaz: tüm DOM h() ile kurulur.
(() => {
  /* ---------- Yardımcılar ---------- */
  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const tl = (kurus) => (kurus == null ? '' : new Intl.NumberFormat('tr-TR', { minimumFractionDigits: kurus % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(kurus / 100) + ' ₺');
  const tlInput = (kurus) => (kurus == null ? '' : new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(kurus / 100));
  const dt = (ms) => new Date(ms).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const d = (iso) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const todayTR = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
  const addDays = (iso, n) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

  let me = null;
  const view = $('#gorunum');

  function toast(text, type = 'ok') {
    $$('.toast').forEach((t) => t.remove());
    const t = h('div', { class: `toast${type === 'error' ? ' toast--error' : ''}`, role: 'status' }, text);
    document.body.append(t);
    setTimeout(() => t.remove(), 3500);
  }

  async function api(method, url, data) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (me) opts.headers['X-CSRF-Token'] = me.csrf;
    if (data instanceof FormData) opts.body = data;
    else if (data !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(data); }
    const res = await fetch('/yonetim/api' + url, opts);
    if (res.status === 401) { location.replace('/yonetim/giris'); throw new Error('oturum'); }
    const body = await res.json().catch(() => ({}));
    if (res.status === 403 && body.code === 'SIFRE_DEGISTIR') { renderForcePassword(); throw new Error('sifre'); }
    if (!res.ok) { const e = new Error(body.error || 'İşlem tamamlanamadı.'); e.field = body.field; throw e; }
    return body;
  }

  function fieldError(form, err) {
    $$('.field.has-error', form).forEach((f) => f.classList.remove('has-error'));
    $$('.field__error', form).forEach((e) => e.remove());
    const input = err.field && form.querySelector(`[name="${CSS.escape(err.field)}"]`);
    const field = input && input.closest('.field');
    if (field) { field.classList.add('has-error'); field.append(h('span', { class: 'field__error' }, err.message)); input.focus(); }
    else toast(err.message, 'error');
  }

  function head(title, sub, ...actions) {
    return h('div', { class: 'main__head' }, h('div', {}, h('h1', {}, title), sub ? h('p', {}, sub) : null), actions.length ? h('div', { class: 'row-actions' }, actions) : null);
  }

  const isAdmin = () => me.rol === 'yonetici';
  const branchName = (slug) => me.sabitler.subeler.find((b) => b.slug === slug)?.ad || slug;

  /* ---------- Yönlendirme ---------- */
  const routes = { genel: renderDashboard, kampanyalar: renderCampaigns, talepler: renderRequests, plan: renderPlan, subeler: renderBranches, ayarlar: renderSettings, kullanicilar: renderUsers, kayitlar: renderAudit, guvenlik: renderSecurity };
  async function route() {
    const key = (location.hash.slice(1) || 'genel').split('?')[0];
    const fn = routes[key] || renderDashboard;
    $$('.side a[href^="#"]').forEach((a) => (a.getAttribute('href') === '#' + key ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    view.replaceChildren(h('p', { class: 'muted' }, 'Yükleniyor…'));
    try { await fn(); view.focus({ preventScroll: true }); } catch (e) { if (!['oturum', 'sifre'].includes(e.message)) view.replaceChildren(h('div', { class: 'panel' }, e.message)); }
  }

  async function refreshBadge() {
    try {
      const o = await api('GET', '/ozet');
      const b = $('#rozet-talep');
      b.hidden = !o.yeniTalep; b.textContent = o.yeniTalep;
      return o;
    } catch { return null; }
  }

  /* ---------- Genel bakış ---------- */
  async function renderDashboard() {
    const o = await refreshBadge();
    const bars = (rows, labelFn) => {
      if (!rows.length) return h('p', { class: 'muted' }, 'Son 30 günde talep yok.');
      const max = Math.max(...rows.map((r) => r.n));
      return h('div', { class: 'bars' }, rows.sort((a, b) => b.n - a.n).map((r) => {
        const fill = h('div', { class: 'bar__fill' }); fill.style.width = `${(r.n / max) * 100}%`;
        return h('div', { class: 'bar' }, h('span', {}, labelFn(r)), h('div', { class: 'bar__track' }, fill), h('b', {}, r.n));
      }));
    };
    view.replaceChildren(
      head(`Merhaba ${me.ad.split(' ')[0]}`, 'Bugün sitede neler oluyor:'),
      h('div', { class: 'stats' },
        h('a', { class: `stat${o.yeniTalep ? ' stat--alert' : ''}`, href: '#talepler' }, h('b', {}, o.yeniTalep), h('span', {}, 'aranmayı bekleyen talep')),
        h('a', { class: 'stat', href: '#kampanyalar' }, h('b', {}, o.aktifKampanya), h('span', {}, 'kampanya şu an sitede')),
        h('a', { class: 'stat', href: '#kampanyalar' }, h('b', {}, o.bitecekler.length), h('span', {}, 'kampanya 7 gün içinde bitiyor'))),
      h('div', { class: 'grid2' },
        h('section', { class: 'panel' }, h('h2', {}, 'Bekleyen talepler'),
          o.sonTalepler.length
            ? h('table', { class: 'data' }, h('tbody', {}, o.sonTalepler.map((t) => h('tr', {},
              h('td', {}, h('div', { class: 'cell-title' }, t.name), h('div', { class: 'cell-sub' }, me.sabitler.talepTurleri[t.type])),
              h('td', {}, branchName(t.branch)), h('td', { class: 'num cell-sub' }, dt(t.created_at))))))
            : h('p', { class: 'muted' }, 'Bekleyen talep yok.'),
          h('p', {}, h('a', { href: '#talepler' }, 'Tüm talepleri aç'))),
        h('section', { class: 'panel' }, h('h2', {}, 'Bitmek üzere olan kampanyalar'),
          o.bitecekler.length
            ? h('table', { class: 'data' }, h('tbody', {}, o.bitecekler.map((c) => h('tr', {}, h('td', { class: 'cell-title' }, c.title), h('td', { class: 'num' }, d(c.ends_on))))))
            : h('p', { class: 'muted' }, 'Önümüzdeki 7 günde biten kampanya yok.'))),
      h('div', { class: 'grid2' },
        h('section', { class: 'panel' }, h('h2', {}, 'Son 30 gün: şubelere gelen talepler'), bars(o.talepSube, (r) => branchName(r.branch))),
        h('section', { class: 'panel' }, h('h2', {}, 'Son 30 gün: talep türleri'), bars(o.talepTur, (r) => me.sabitler.talepTurleri[r.type]))),
    );
  }

  /* ---------- Kampanyalar ---------- */
  function campaignState(c) {
    const t = todayTR();
    if (c.status === 'taslak') return ['Taslak', 'draft'];
    if (c.ends_on < t) return ['Süresi doldu', 'ended'];
    if (c.starts_on > t) return [`${d(c.starts_on)} başlıyor`, 'planned'];
    return ['Yayında', 'live'];
  }

  async function renderCampaigns() {
    const list = await api('GET', '/kampanyalar');
    const addBtn = h('button', { class: 'btn btn--primary', type: 'button', onclick: () => openCampaign() }, 'Kampanya ekle');
    view.replaceChildren(head('Kampanyalar', 'Yayındaki kampanyalar, başlangıç ve bitiş tarihlerine göre sitede otomatik görünür ve kalkar.', addBtn));
    if (!list.length) {
      view.append(h('div', { class: 'panel empty-state' }, h('strong', {}, 'Henüz kampanya yok'), 'İlk kampanyanızı ekleyin; ana sayfanın girişinde ve kampanya listesinde görünsün.'));
      return;
    }
    view.append(h('div', { class: 'panel table-wrap' }, h('table', { class: 'data' },
      h('thead', {}, h('tr', {}, ['Kampanya', 'Fiyat', 'Tarih', 'Şubeler', 'Durum', ''].map((x) => h('th', {}, x)))),
      h('tbody', {}, list.map((c) => {
        const [label, cls] = campaignState(c);
        return h('tr', {},
          h('td', {}, h('div', { class: 'cell-title' }, c.title, c.featured ? h('span', { class: 'pill', title: 'Ana sayfa vitrininde' }, ' Vitrin') : null), h('div', { class: 'cell-sub' }, `${c.brand}, ${me.sabitler.kategoriler[c.category]}`)),
          h('td', { class: 'num' }, h('div', { class: 'cell-title' }, tl(c.new_price)), c.old_price ? h('div', { class: 'cell-sub' }, h('s', {}, tl(c.old_price))) : null),
          h('td', { class: 'num' }, h('div', {}, d(c.starts_on)), h('div', { class: 'cell-sub' }, `${d(c.ends_on)} bitiyor`)),
          h('td', {}, c.branches.length ? c.branches.map(branchName).join(', ') : 'Tümü'),
          h('td', {}, h('span', { class: `pill pill--${cls}` }, label)),
          h('td', {}, h('div', { class: 'row-actions' },
            h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => openSocial(c), title: 'Instagram için hazır görsel' }, 'Instagram'),
            h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => openCampaign(c) }, 'Düzenle'),
            h('button', { class: 'btn btn--sm btn--danger', type: 'button', onclick: () => deleteCampaign(c) }, 'Sil'))));
      })))));
  }

  async function deleteCampaign(c) {
    if (!confirm(`"${c.title}" kampanyası silinsin mi? Bu işlem geri alınamaz.`)) return;
    try { await api('DELETE', `/kampanyalar/${c.id}`); toast('Kampanya silindi.'); renderCampaigns(); } catch (e) { toast(e.message, 'error'); }
  }

  function openCampaign(c = null) {
    const dlg = $('#kampanya-diyalog');
    const t = todayTR();
    const restricted = me.rol === 'editor' && me.sube;
    const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { class: 'field__label' }, label), input, hint ? h('span', { class: 'hint' }, hint) : null);
    const branchChecks = h('div', { class: 'inline-checks' }, me.sabitler.subeler.map((b) => {
      const checked = restricted ? b.slug === me.sube : (!c || !c.branches.length || c.branches.includes(b.slug));
      return h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'subeler', value: b.slug, checked, disabled: restricted && b.slug !== me.sube }), h('span', {}, b.ad));
    }));
    const preview = h('div', { class: 'dlg__previewTag' });
    let previewUrl = null;
    const form = h('form', { class: 'dlg__form', novalidate: true },
      h('h2', { id: 'kampanya-diyalog-baslik' }, c ? 'Kampanyayı düzenle' : 'Yeni kampanya'),
      field('Kampanya başlığı', h('input', { name: 'baslik', required: true, maxlength: 90, value: c?.title || '', placeholder: 'Ör. No-Frost buzdolabı 540 lt' })),
      h('div', { class: 'row2' },
        field('Marka', h('input', { name: 'marka', required: true, maxlength: 40, value: c?.brand || '', list: 'marka-listesi' })),
        field('Kategori', h('select', { name: 'kategori' }, Object.entries(me.sabitler.kategoriler).map(([k, v]) => h('option', { value: k, selected: c?.category === k }, v))))),
      h('datalist', { id: 'marka-listesi' }, ['Altus', 'Vestel', 'Samsung', 'Uğur', 'Ferre', 'Philips', 'Arzum', 'Fakir', 'Arnica', 'Karaca', 'Taç', 'Acar', 'Cottonbox'].map((m) => h('option', { value: m }))),
      field('Kısa açıklama', h('textarea', { name: 'aciklama', rows: 2, maxlength: 280 }, c?.description || ''), 'En fazla 280 karakter. Ürünün öne çıkan özelliği veya kampanya şartı.'),
      h('div', { class: 'row3' },
        field('Kampanya fiyatı', h('input', { name: 'fiyat', inputmode: 'decimal', required: true, value: tlInput(c?.new_price) })),
        field('Eski fiyat', h('input', { name: 'eskiFiyat', inputmode: 'decimal', value: tlInput(c?.old_price) }), 'Boş bırakılabilir'),
        field('Senetle taksit (ay)', h('input', { name: 'taksit', type: 'number', min: 2, max: 24, value: c?.installment_months ?? '' }), 'Boş bırakılabilir')),
      h('div', { class: 'row2' },
        field('Başlangıç', h('input', { name: 'baslangic', type: 'date', required: true, value: c?.starts_on || t })),
        field('Bitiş', h('input', { name: 'bitis', type: 'date', required: true, value: c?.ends_on || addDays(t, 14) }))),
      h('fieldset', { class: 'field' }, h('legend', { class: 'field__label' }, 'Hangi şubelerde geçerli?'), branchChecks, h('input', { type: 'hidden', name: 'subelerAlan' })),
      field('Görsel', h('input', { name: 'gorsel', type: 'file', accept: 'image/jpeg,image/png,image/webp' }), c?.image_path ? 'Yeni görsel seçerseniz eskisinin yerini alır.' : 'İsteğe bağlı. JPG, PNG veya WEBP, en fazla 2 MB.'),
      c?.image_path ? h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'gorselKaldir', value: '1' }), h('span', {}, 'Mevcut görseli kaldır')) : null,
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'vitrin', checked: !!c?.featured }), h('span', {}, 'Ana sayfanın girişinde "Haftanın kampanyası" olarak göster')),
      h('fieldset', { class: 'field' }, h('legend', { class: 'field__label' }, 'Durum'),
        h('div', { class: 'segs' },
          h('label', { class: 'seg' }, h('input', { type: 'radio', name: 'durum', value: 'yayinda', checked: !c || c.status === 'yayinda' }), h('span', {}, 'Yayınla')),
          h('label', { class: 'seg' }, h('input', { type: 'radio', name: 'durum', value: 'taslak', checked: c?.status === 'taslak' }), h('span', {}, 'Taslak olarak sakla')))),
      h('div', { class: 'dlg__actions' },
        h('button', { class: 'btn btn--plain', type: 'button', onclick: () => dlg.close() }, 'Vazgeç'),
        h('button', { class: 'btn btn--primary', type: 'submit' }, c ? 'Değişiklikleri kaydet' : 'Kampanyayı kaydet')));

    const renderPreview = () => {
      const f = new FormData(form);
      const parse = (s) => { s = String(s || '').replace(/\s|₺/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,](?=\d{3}(\D|$))/g, ''); const n = Number(s); return n > 0 ? Math.round(n * 100) : null; };
      const price = parse(f.get('fiyat')); const old = parse(f.get('eskiFiyat'));
      const months = Number(f.get('taksit')) || null;
      const off = price && old && old > price ? Math.round((1 - price / old) * 100) : 0;
      const sel = f.getAll('subeler');
      const file = form.gorsel.files[0];
      if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
      if (file && /^image\/(jpeg|png|webp)$/.test(file.type)) previewUrl = URL.createObjectURL(file);
      const keepOld = c?.image_path && !(form.gorselKaldir && form.gorselKaldir.checked);
      const img = previewUrl || (keepOld ? c.image_path : me.sabitler.kategoriGorselleri[f.get('kategori')]);
      const rates = me.sabitler.taksitOranlari || {};
      const monthly = months && price && rates[months] != null ? Math.ceil((price * (1 + Number(rates[months]) / 100)) / months / 100) * 100 : null;
      const fit = previewUrl || (keepOld && c.image_path.startsWith('/uploads/')) ? 'contain' : 'cover';
      const where = sel.length === me.sabitler.subeler.length ? 'Tüm şubelerde' : sel.map(branchName).join(', ');
      preview.replaceChildren(h('article', { class: 'deal' },
        h('div', { class: 'deal__media', 'data-fit': fit },
          h('img', { src: img, alt: '' }),
          off >= 5 ? h('span', { class: 'deal__off' }, `%${off}`) : null),
        h('p', { class: 'deal__brand' }, f.get('marka') || 'Marka'),
        h('h3', { class: 'deal__title' }, f.get('baslik') || 'Kampanya başlığı'),
        f.get('aciklama') ? h('p', { class: 'deal__desc' }, f.get('aciklama')) : null,
        h('p', { class: 'deal__price' }, h('strong', {}, price ? tl(price) : '0 ₺'), old ? h('s', {}, tl(old)) : null),
        months ? h('p', { class: 'deal__senet' }, monthly ? `Senetle ${months} × ${tl(monthly)}` : `Senetle ${months} ay taksit`) : null,
        h('p', { class: 'deal__meta' }, `Son gün ${d(f.get('bitis'))}. ${where}`)));
    };
    form.addEventListener('input', renderPreview);
    form.addEventListener('change', renderPreview);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      if (restricted) { fd.delete('subeler'); fd.append('subeler', me.sube); }
      if (!fd.getAll('subeler').length) { fieldError(form, { field: 'subelerAlan', message: 'En az bir şube seçin.' }); return; }
      fd.set('vitrin', form.vitrin.checked ? '1' : '0');
      fd.delete('subelerAlan');
      if (!form.gorsel.files.length) fd.delete('gorsel');
      const btn = $('button[type="submit"]', form); btn.disabled = true;
      try {
        await api(c ? 'PUT' : 'POST', c ? `/kampanyalar/${c.id}` : '/kampanyalar', fd);
        dlg.close();
        toast(fd.get('durum') === 'yayinda' ? 'Kampanya kaydedildi ve yayında.' : 'Kampanya taslak olarak kaydedildi.');
        renderCampaigns();
      } catch (err) { fieldError(form, err); } finally { btn.disabled = false; }
    });

    dlg.replaceChildren(h('div', { class: 'dlg' }, form, h('aside', { class: 'dlg__preview' }, h('p', {}, 'Sitede böyle görünecek'), preview)));
    renderPreview();
    dlg.showModal();
    $('input[name="baslik"]', form).focus();
  }


  /* ---------- Kurulum ve servis planı ---------- */
  const PLANNABLE = ['kurulum', 'servis'];
  const dLong = (iso) => { const x = new Date(iso + 'T12:00:00'); return `${x.toLocaleDateString('tr-TR', { weekday: 'long' })}, ${d(iso)}`; };
  const slotShort = (k) => (me.sabitler.planSaatleri[k] || '').replace(/\s*\(.*\)/, '');
  const slotRange = (k) => ((me.sabitler.planSaatleri[k] || '').match(/\((.*)\)/) || [])[1] || '';
  const phoneFmt = (p) => p.replace(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/, '0$1 $2 $3 $4');
  const slotSelect = (value) => h('select', { 'aria-label': 'Saat aralığı' }, Object.entries(me.sabitler.planSaatleri).map(([k, v]) => h('option', { value: k, selected: k === value }, v)));
  const jobText = (r) => [me.sabitler.talepTurleri[r.type], r.items.length ? r.items.join(', ') : '', r.message].filter(Boolean).join('. ');

  async function setPlan(r, tarih, saat, after) {
    try {
      await api('PATCH', `/talepler/${r.id}/plan`, { tarih, saat });
      toast(tarih ? `${r.name}: ${d(tarih)}, ${slotShort(saat).toLocaleLowerCase('tr')} planlandı.` : `${r.name} plandan çıkarıldı.`);
      after();
    } catch (e) { toast(e.message, 'error'); }
  }

  /** Talep kartında: kurulum/servis gününü ve saat aralığını seç */
  function planControls(r, after) {
    const date = h('input', { type: 'date', value: r.plan_date || r.preferred_date || '', 'aria-label': 'Plan günü' });
    const slot = slotSelect(r.plan_slot || 'sabah');
    const save = h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => (date.value ? setPlan(r, date.value, slot.value, after) : toast('Önce günü seçin.', 'error')) }, r.plan_date ? 'Planı güncelle' : 'Plana ekle');
    const remove = r.plan_date ? h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => setPlan(r, null, null, after) }, 'Plandan çıkar') : null;
    return h('div', { class: 'plan-box' },
      h('p', { class: 'plan-box__title' }, r.plan_date ? `Planlandı: ${d(r.plan_date)}, ${slotShort(r.plan_slot).toLocaleLowerCase('tr')}` : 'Kurulum / servis günü'),
      h('div', { class: 'plan-box__row' }, date, slot), h('div', { class: 'row-actions' }, remove, save));
  }

  async function renderPlan() {
    const params = new URLSearchParams(location.hash.split('?')[1] || '');
    const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('tarih') || '') ? params.get('tarih') : todayTR();
    const data = await api('GET', `/plan?tarih=${date}`);
    const go = (iso) => { location.hash = `plan?tarih=${iso}`; };
    const dateIn = h('input', { type: 'date', value: date, 'aria-label': 'Gün seçin' });
    dateIn.addEventListener('change', () => { if (dateIn.value) go(dateIn.value); });
    const nav = h('div', { class: 'plan-nav no-print' },
      h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => go(addDays(date, -1)) }, '‹ Önceki gün'),
      dateIn,
      h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => go(addDays(date, 1)) }, 'Sonraki gün ›'),
      date !== todayTR() ? h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => go(todayTR()) }, 'Bugün') : null);
    const printBtn = h('button', { class: 'btn btn--primary', type: 'button', onclick: () => window.print() }, 'Yazdır');
    view.replaceChildren(
      head('Kurulum ve servis planı', 'Ekibin gün içinde gideceği adresler. Talepler ekranından ya da aşağıdaki listeden güne ekleyin.', printBtn),
      nav,
      h('p', { class: 'plan-date' }, dLong(date)));

    const byBranch = {};
    data.planli.forEach((r) => { (byBranch[r.branch] = byBranch[r.branch] || []).push(r); });
    const reload = () => renderPlan();
    if (!data.planli.length) {
      view.append(h('div', { class: 'panel empty-state' }, h('strong', {}, 'Bu güne planlanmış iş yok'), 'Aşağıdaki bekleyen taleplerden ekleyebilirsiniz.'));
    }
    me.sabitler.subeler.filter((b) => byBranch[b.slug]).forEach((b) => {
      const rows = byBranch[b.slug];
      view.append(h('section', { class: 'panel plan-day' },
        h('h2', {}, `${b.ad} şubesi`, h('span', { class: 'muted' }, ` · ${rows.length} iş`)),
        h('table', { class: 'data plan-table' },
          h('thead', {}, h('tr', {}, ['Saat', 'Müşteri', 'Adres', 'İş', 'Not', ''].map((x, i) => h('th', { class: i === 5 ? 'no-print' : null }, x)))),
          h('tbody', {}, rows.map((r) => h('tr', {},
            h('td', { class: 'num' }, h('strong', {}, slotShort(r.plan_slot)), h('div', { class: 'cell-sub' }, slotRange(r.plan_slot))),
            h('td', {}, h('div', { class: 'cell-title' }, r.name), h('a', { href: `tel:${r.phone}` }, phoneFmt(r.phone))),
            h('td', { class: 'plan-addr' }, r.address || h('span', { class: 'muted' }, 'Adres yok, arayıp sorun')),
            h('td', {}, jobText(r)),
            h('td', {}, r.staff_note || ''),
            h('td', { class: 'no-print' }, h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => setPlan(r, null, null, reload) }, 'Çıkar'))))))));
    });

    const waiting = h('section', { class: 'panel no-print' },
      h('h2', {}, 'Planlanmayı bekleyen kurulum ve servis talepleri'),
      data.bekleyen.length ? null : h('p', { class: 'muted' }, 'Bekleyen kurulum ya da servis talebi yok.'));
    if (data.bekleyen.length) {
      waiting.append(h('table', { class: 'data' }, h('tbody', {}, data.bekleyen.map((r) => {
        const slot = slotSelect('sabah');
        const wanted = r.preferred_date === date;
        return h('tr', { class: wanted ? 'is-wanted' : null },
          h('td', {}, h('div', { class: 'cell-title' }, r.name), h('div', { class: 'cell-sub' }, `${me.sabitler.talepTurleri[r.type]}, ${branchName(r.branch)}`)),
          h('td', {}, r.preferred_date ? h('span', {}, `İstenen gün: ${d(r.preferred_date)}`, wanted ? h('strong', {}, ' (bu gün)') : null) : h('span', { class: 'muted' }, 'Gün belirtmemiş')),
          h('td', { class: 'plan-addr' }, r.address || ''),
          h('td', {}, h('div', { class: 'row-actions' }, slot, h('button', { class: 'btn btn--sm btn--dark', type: 'button', onclick: () => setPlan(r, date, slot.value, reload) }, 'Bu güne ekle'))));
      }))));
    }
    view.append(waiting);
  }

  /* ---------- Instagram görseli ---------- */
  const loadImg = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Görsel yüklenemedi.')); i.src = src; });
  function roundRectPath(ctx, x, y, w, hgt, r) { ctx.beginPath(); ctx.roundRect(x, y, w, hgt, r); }
  function wrapLines(ctx, text, maxW, maxLines) {
    const words = String(text).split(/\s+/); const lines = []; let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      let last = kept[maxLines - 1];
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
      kept[maxLines - 1] = `${last.trim()}…`;
      return kept;
    }
    return lines;
  }

  async function drawSocial(canvas, c, story) {
    const W = 1080; const H = story ? 1920 : 1350; const M = 72;
    canvas.width = W; canvas.height = H;
    await Promise.all(['400 40px', '500 40px', '600 80px'].map((f) => document.fonts.load(`${f} "Instrument Sans"`)));
    const ctx = canvas.getContext('2d');
    const F = (w, px) => `${w} ${px}px "Instrument Sans", system-ui, sans-serif`;
    const INK = '#111214'; const GREY = '#565B62';
    ctx.fillStyle = '#F6F6F5'; ctx.fillRect(0, 0, W, H);

    const logo = await loadImg('/images/logo.png');
    const lw = 220; const lh = lw * logo.naturalHeight / logo.naturalWidth;
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(logo, M, M, lw, lh); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = GREY; ctx.font = F(500, 30); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText('eltasmagazalari.com.tr', W - M, M + lh / 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

    // Ürün görseli: yüklenen ürün fotoğrafı beyaz zeminde kırpılmadan, diğerleri kutuyu doldurarak
    const top = M + lh + 36; const boxW = W - 2 * M; const boxH = story ? 1010 : 560;
    const upload = c.image_path && c.image_path.startsWith('/uploads/');
    const img = await loadImg(c.image_path || me.sabitler.kategoriGorselleri[c.category]);
    ctx.save(); roundRectPath(ctx, M, top, boxW, boxH, 18); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.clip();
    const s = upload ? Math.min(boxW * 0.84 / img.naturalWidth, boxH * 0.84 / img.naturalHeight) : Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight);
    const iw = img.naturalWidth * s; const ih = img.naturalHeight * s;
    if (upload) ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(img, M + (boxW - iw) / 2, top + (boxH - ih) / 2, iw, ih);
    ctx.restore();

    const off = c.old_price && c.old_price > c.new_price ? Math.round((1 - c.new_price / c.old_price) * 100) : 0;
    if (off >= 5) {
      ctx.font = F(600, 40); const label = `%${off} indirim`; const tw = ctx.measureText(label).width;
      ctx.fillStyle = '#D7191F'; roundRectPath(ctx, M + 28, top + 28, tw + 48, 72, 10); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.fillText(label, M + 52, top + 64); ctx.textBaseline = 'alphabetic';
    }

    let y = top + boxH + (story ? 96 : 66);
    ctx.fillStyle = GREY; ctx.font = F(500, 34); ctx.fillText(c.brand, M, y);
    ctx.fillStyle = INK; ctx.font = F(600, story ? 72 : 60); ctx.letterSpacing = '-1.5px';
    const lineH = story ? 80 : 68;
    wrapLines(ctx, c.title, boxW, 2).forEach((line) => { y += lineH; ctx.fillText(line, M, y); });
    y += story ? 150 : 118;
    ctx.font = F(650, story ? 132 : 112); ctx.letterSpacing = '-3px';
    const price = tl(c.new_price); ctx.fillText(price, M, y);
    const pw = ctx.measureText(price).width; ctx.letterSpacing = '0px';
    if (c.old_price) {
      ctx.font = F(400, 44); ctx.fillStyle = '#8D9197'; const old = tl(c.old_price); const ow = ctx.measureText(old).width;
      const ox = M + pw + 32; const oy = y - 10; ctx.fillText(old, ox, oy);
      ctx.fillRect(ox, oy - 15, ow, 3);
    }
    const rates = me.sabitler.taksitOranlari || {};
    const months = c.installment_months;
    if (months) {
      const monthly = rates[months] != null ? Math.ceil((c.new_price * (1 + Number(rates[months]) / 100)) / months / 100) * 100 : null;
      y += story ? 84 : 66; ctx.fillStyle = INK; ctx.font = F(500, 40);
      ctx.fillText(monthly ? `Senetle ${months} × ${tl(monthly)}` : `Senetle ${months} ay taksit`, M, y);
    }

    const fy = H - M;
    ctx.fillStyle = '#CDCDC9'; ctx.fillRect(M, fy - 58, boxW, 2);
    const where = !c.branches.length || c.branches.length === me.sabitler.subeler.length ? 'Tüm şubelerde' : `${c.branches.map(branchName).join(', ')} şubelerinde`;
    ctx.fillStyle = GREY; ctx.font = F(500, 30); ctx.fillText(`Son gün ${d(c.ends_on)}`, M, fy);
    ctx.textAlign = 'right'; ctx.fillStyle = INK; ctx.font = F(600, 30); ctx.fillText(where, W - M, fy); ctx.textAlign = 'left';
  }

  function openSocial(c) {
    const dlg = $('#gorsel-diyalog');
    let story = false;
    const canvas = h('canvas', { class: 'social__canvas', width: 1080, height: 1350, role: 'img', 'aria-label': `${c.title} kampanya görseli önizlemesi` });
    const fmtBtns = [['Gönderi (4:5)', false], ['Hikâye (9:16)', true]].map(([label, val]) =>
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(val === story), onclick: async () => { story = val; fmtBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === (story ? 1 : 0)))); await redraw(); } }, label));
    const slug = c.title.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    const download = h('button', { class: 'btn btn--primary', type: 'button' }, 'PNG olarak indir');
    download.addEventListener('click', () => canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: `eltas-${slug}-${story ? 'hikaye' : 'gonderi'}.png` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, 'image/png'));
    const redraw = async () => { try { await drawSocial(canvas, c, story); } catch (e) { toast(e.message, 'error'); } };
    dlg.replaceChildren(h('div', { class: 'social' },
      h('h2', { id: 'gorsel-diyalog-baslik' }, 'Instagram görseli'),
      h('p', { class: 'muted' }, 'Kampanyanın fiyatı, indirimi ve son günüyle hazır görsel. İndirip Instagram\'a yükleyin.'),
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Görsel biçimi' }, fmtBtns),
      h('div', { class: 'social__stage' }, canvas),
      h('div', { class: 'dlg__actions' }, h('button', { class: 'btn btn--plain', type: 'button', onclick: () => dlg.close() }, 'Kapat'), download)));
    dlg.showModal();
    redraw();
  }

  /* ---------- Talepler ---------- */
  async function renderRequests() {
    const params = new URLSearchParams(location.hash.split('?')[1] || '');
    const status = params.get('durum') || 'yeni';
    const list = await api('GET', `/talepler${status === 'tumu' ? '' : `?durum=${encodeURIComponent(status)}`}`);
    refreshBadge();
    const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'Duruma göre süz' },
      [['yeni', 'Yeni'], ['arandi', 'Arandı'], ['tamamlandi', 'Tamamlandı'], ['iptal', 'İptal'], ['tumu', 'Tümü']].map(([k, v]) =>
        h('a', { class: 'chip', href: `#talepler?durum=${k}`, 'aria-pressed': String(k === status) }, v)));
    const exportBtn = h('a', { class: 'btn btn--plain', href: '/yonetim/api/talepler.csv' }, 'Excel için indir (CSV)');
    view.replaceChildren(head('Talepler', me.rol === 'editor' && me.sube ? `${branchName(me.sube)} şubesine gelen randevu, servis, teklif ve çeyiz talepleri.` : 'Sitedeki formdan gelen randevu, servis, teklif ve çeyiz talepleri.', exportBtn), tabs);
    if (!list.length) {
      view.append(h('div', { class: 'panel empty-state' }, h('strong', {}, status === 'yeni' ? 'Bekleyen talep yok' : 'Bu durumda talep yok'), status === 'yeni' ? 'Yeni bir talep geldiğinde burada ve menüdeki rozette görünür.' : ''));
      return;
    }
    list.forEach((r) => {
      const sel = h('select', { 'aria-label': 'Durum' }, Object.entries(me.sabitler.talepDurumlari).map(([k, v]) => h('option', { value: k, selected: r.status === k }, v)));
      const note = h('textarea', { rows: 2, maxlength: 500, placeholder: 'Personel notu (müşteri görmez)', 'aria-label': 'Personel notu' }, r.staff_note);
      const save = h('button', { class: 'btn btn--sm btn--dark', type: 'button' }, 'Kaydet');
      save.addEventListener('click', async () => {
        save.disabled = true;
        try { await api('PATCH', `/talepler/${r.id}`, { durum: sel.value, not: note.value }); toast('Talep güncellendi.'); renderRequests(); } catch (e) { toast(e.message, 'error'); save.disabled = false; }
      });
      const wa = 'https://wa.me/' + r.phone.replace(/\D/g, '');
      view.append(h('article', { class: `req${r.status === 'yeni' ? ' req--yeni' : ''}` },
        h('div', {},
          h('div', { class: 'req__head' }, h('span', { class: 'req__name' }, r.name), h('a', { class: 'req__phone', href: `tel:${r.phone}` }, r.phone.replace(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/, '0$1 $2 $3 $4')), h('a', { href: wa, target: '_blank', rel: 'noopener' }, 'WhatsApp'), h('span', { class: `pill pill--${r.status}` }, me.sabitler.talepDurumlari[r.status])),
          h('p', { class: 'req__meta' }, `${me.sabitler.talepTurleri[r.type]}, ${branchName(r.branch)} şubesi, ${dt(r.created_at)}`, r.preferred_date ? `. Tercih edilen gün: ${d(r.preferred_date)}` : ''),
          r.address ? h('p', { class: 'req__addr' }, h('strong', {}, 'Adres: '), r.address) : null,
          r.message ? h('p', { class: 'req__msg' }, r.message) : null,
          r.items.length ? h('ul', { class: 'req__items', 'aria-label': 'Çeyiz listesi' }, r.items.map((i) => h('li', {}, i))) : null),
        h('div', { class: 'req__side' }, sel, note, save, PLANNABLE.includes(r.type) ? planControls(r, renderRequests) : null)));
    });
  }

  /* ---------- Şubeler ---------- */
  async function renderBranches() {
    const list = await api('GET', '/subeler');
    const days = ['', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
    view.replaceChildren(head('Şubeler ve saatler', 'Sitedeki "şu an açık" bilgisi bu saatlere göre hesaplanır. Bayram ve özel günlerde not ekleyin. Her şube kendi bildirim e-postasını alabilir.'));
    list.filter((b) => isAdmin() || !me.sube || b.slug === me.sube).forEach((b) => {
      const rows = [1, 2, 3, 4, 5, 6, 7].map((day) => {
        const hrs = b.hours[day];
        const open = h('input', { type: 'time', value: hrs?.[0] || '09:00', disabled: !hrs, 'aria-label': `${days[day]} açılış` });
        const close = h('input', { type: 'time', value: hrs?.[1] || '19:00', disabled: !hrs, 'aria-label': `${days[day]} kapanış` });
        const on = h('input', { type: 'checkbox', checked: !!hrs });
        on.addEventListener('change', () => { open.disabled = close.disabled = !on.checked; });
        return { day, on, open, close, el: h('div', { class: 'hours__row' }, h('strong', {}, days[day]), h('label', { class: 'check' }, on, h('span', {}, 'Açık')), open, close) };
      });
      const phone = h('input', { name: 'telefon', value: b.phone.replace(/^\+90/, '0'), inputmode: 'tel' });
      const note = h('input', { name: 'not', value: b.note, maxlength: 120, placeholder: 'Ör. Bayramın 1. günü kapalıyız' });
      const mail = h('input', { name: 'bildirimEposta', value: b.notify_email || '', type: 'text', inputmode: 'email', autocomplete: 'off', placeholder: 'ornek@eltasmagazalari.com.tr' });
      const testBtn = h('button', { class: 'btn btn--plain', type: 'button' }, 'Deneme e-postası gönder');
      testBtn.addEventListener('click', async () => {
        testBtn.disabled = true;
        try { const r = await api('POST', `/subeler/${b.slug}/bildirim-deneme`); toast(`Deneme e-postası gönderildi: ${r.alici.join(', ')}`); } catch (err) { toast(err.message, 'error'); } finally { testBtn.disabled = false; }
      });
      const form = h('form', { class: 'panel', novalidate: true },
        h('h2', {}, b.name), h('p', { class: 'muted' }, b.address),
        h('div', { class: 'hours' }, rows.map((r) => r.el)),
        h('div', { class: 'row2' }, h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Şube telefonu'), phone), h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Sitede görünecek not'), note)),
        h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Yeni talep bildirimi gidecek e-posta'), mail,
          h('span', { class: 'hint' }, me.sabitler.bildirim.eposta ? 'Formdan bu şubeye talep gelince bu adrese e-posta gider. En fazla 3 adres, virgülle ayırın. Kaydettikten sonra deneyin.' : 'E-posta sunucusu (SMTP) henüz ayarlı değil: adres kaydedilir ama e-posta gitmez. Kurulum rehberindeki SMTP ayarlarına bakın.')),
        h('div', { class: 'dlg__actions' }, testBtn, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Kaydet')));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const saatler = {}; rows.forEach((r) => { saatler[r.day] = r.on.checked ? [r.open.value, r.close.value] : null; });
        try { await api('PUT', `/subeler/${b.slug}`, { saatler, telefon: phone.value, not: note.value, bildirimEposta: mail.value }); toast(`${b.name} şubesi kaydedildi.`); } catch (err) { fieldError(form, err); }
      });
      view.append(form);
    });
  }

  /* ---------- Duyuru ve taksit ---------- */
  async function renderSettings() {
    const s = await api('GET', '/ayarlar');
    const aktif = h('input', { type: 'checkbox', checked: s.duyuru.aktif });
    const metin = h('input', { name: 'metin', maxlength: 140, value: s.duyuru.metin, placeholder: 'Ör. Kurban Bayramı boyunca tüm şubelerimiz açık' });
    const dForm = h('form', { class: 'panel', novalidate: true },
      h('h2', {}, 'Duyuru bandı'), h('p', { class: 'muted' }, 'Sitenin en üstünde kırmızı bant olarak görünür. Bayram saatleri, taşınma, yeni şube gibi kısa haberler için.'),
      h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Duyuru metni'), metin, h('span', { class: 'hint' }, 'En fazla 140 karakter.')),
      h('label', { class: 'check' }, aktif, h('span', {}, 'Duyuruyu sitede göster')),
      h('div', { class: 'dlg__actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Duyuruyu kaydet')));
    dForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api('PUT', '/ayarlar/duyuru', { aktif: aktif.checked, metin: metin.value }); toast(aktif.checked ? 'Duyuru yayında.' : 'Duyuru kaydedildi, sitede gizli.'); } catch (err) { fieldError(dForm, err); }
    });
    view.replaceChildren(head('Duyuru ve taksit', null), dForm);

    const rows = Object.entries(s.taksitOranlari).map(([m, r]) => ({ m, r }));
    const box = h('div', { class: 'hours' });
    const drawRows = () => box.replaceChildren(...rows.map((row, i) => {
      const mi = h('input', { type: 'number', min: 2, max: 24, value: row.m, 'aria-label': 'Ay', disabled: !isAdmin() });
      const ri = h('input', { type: 'number', min: 0, max: 100, step: '0.5', value: row.r, 'aria-label': 'Vade farkı yüzdesi', disabled: !isAdmin() });
      mi.addEventListener('input', () => { row.m = mi.value; }); ri.addEventListener('input', () => { row.r = ri.value; });
      [mi, ri].forEach((x) => { x.className = 'num-input'; });
      return h('div', { class: 'rates__row' }, h('span', {}, 'Vade (ay)'), mi, h('span', {}, 'Toplam vade farkı %'), ri,
        isAdmin() ? h('button', { class: 'btn btn--sm btn--danger', type: 'button', onclick: () => { rows.splice(i, 1); drawRows(); } }, 'Kaldır') : null);
    }));
    drawRows();
    const tForm = h('form', { class: 'panel', novalidate: true },
      h('h2', {}, 'Senetli satış vade oranları'),
      h('p', { class: 'muted' }, 'Sitedeki kampanya kartlarında ve vitrinde görünen senetle aylık tutar bu oranlarla hesaplanır.' + (isAdmin() ? '' : ' Oranları yalnızca yönetici değiştirebilir.')),
      box,
      isAdmin() ? h('div', { class: 'dlg__actions' },
        h('button', { class: 'btn btn--plain', type: 'button', onclick: () => { rows.push({ m: '', r: '' }); drawRows(); } }, 'Vade ekle'),
        h('button', { class: 'btn btn--primary', type: 'submit' }, 'Oranları kaydet')) : null);
    tForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const oranlar = {}; rows.forEach((r) => { if (r.m !== '') oranlar[r.m] = r.r === '' ? 0 : Number(r.r); });
      try { await api('PUT', '/ayarlar/taksit', { oranlar }); toast('Vade oranları kaydedildi.'); } catch (err) { toast(err.message, 'error'); }
    });
    view.append(tForm);
  }

  /* ---------- Kullanıcılar ---------- */
  async function renderUsers() {
    if (!isAdmin()) { view.replaceChildren(h('div', { class: 'panel' }, 'Bu sayfa yalnızca yöneticiler içindir.')); return; }
    const users = await api('GET', '/kullanicilar');
    const showSecret = (title, pw) => {
      const box = h('div', { class: 'secret', role: 'status' }, title, h('code', {}, pw), h('span', { class: 'hint' }, 'Bu parola bir daha gösterilmez. Kişiye yüz yüze ya da telefonla iletin; ilk girişte kendi parolasını belirleyecek.'));
      view.insertBefore(box, view.children[1]);
      box.scrollIntoView({ block: 'center' });
    };
    const act = async (u, islem, confirmText) => {
      if (confirmText && !confirm(confirmText)) return;
      try {
        const r = await api('PATCH', `/kullanicilar/${u.id}`, { islem });
        await renderUsers();
        if (r.geciciParola) showSecret(`${u.display_name} için geçici parola:`, r.geciciParola); else toast('Kullanıcı güncellendi.');
      } catch (e) { toast(e.message, 'error'); }
    };
    const form = h('form', { class: 'panel', novalidate: true },
      h('h2', {}, 'Personel ekle'),
      h('div', { class: 'row3' },
        h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Ad soyad'), h('input', { name: 'ad', required: true })),
        h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Kullanıcı adı'), h('input', { name: 'kullanici', required: true, autocapitalize: 'none', placeholder: 'ör. ayse.bozuyuk' })),
        h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Yetki'), h('select', { name: 'rol' },
          h('option', { value: 'editor' }, 'Şube personeli'), h('option', { value: 'yonetici' }, 'Yönetici')))),
      h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Şube'), h('select', { name: 'sube' }, h('option', { value: '' }, 'Tüm şubeler'), me.sabitler.subeler.map((b) => h('option', { value: b.slug }, b.ad))),
        h('span', { class: 'hint' }, 'Şube personeli yalnızca seçilen şubenin taleplerini ve kampanyalarını görür.')),
      h('div', { class: 'dlg__actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Personeli ekle')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      try { const r = await api('POST', '/kullanicilar', f); await renderUsers(); showSecret(`${f.ad} eklendi. Geçici parola:`, r.geciciParola); } catch (err) { fieldError(form, err); }
    });
    view.replaceChildren(head('Kullanıcılar', 'Herkesin kendi hesabı olsun; ortak parola kullanmayın. İşlem kaydı kimin ne yaptığını gösterir.'),
      h('div', { class: 'panel table-wrap' }, h('table', { class: 'data' },
        h('thead', {}, h('tr', {}, ['Kişi', 'Yetki', 'İki adımlı doğrulama', 'Son giriş', ''].map((x) => h('th', {}, x)))),
        h('tbody', {}, users.map((u) => h('tr', {},
          h('td', {}, h('div', { class: 'cell-title' }, u.display_name), h('div', { class: 'cell-sub' }, u.username, u.disabled ? ' (pasif)' : '', u.locked_until > Date.now() ? ' (kilitli)' : '')),
          h('td', {}, u.role === 'yonetici' ? 'Yönetici' : `Şube personeli${u.branch ? `, ${branchName(u.branch)}` : ''}`),
          h('td', {}, u.totp_enabled ? h('span', { class: 'pill pill--live' }, 'Açık') : h('span', { class: 'pill pill--ended' }, 'Kapalı')),
          h('td', { class: 'num cell-sub' }, u.last_login_at ? dt(u.last_login_at) : 'Hiç giriş yapmadı'),
          h('td', {}, u.username === me.kullanici ? h('span', { class: 'cell-sub' }, 'Siz') : h('div', { class: 'row-actions' },
            h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => act(u, 'parola-sifirla', `${u.display_name} için yeni geçici parola oluşturulsun mu? Açık oturumları kapanır.`) }, 'Parola sıfırla'),
            u.totp_enabled ? h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => act(u, 'iki-adim-sifirla', `${u.display_name} için iki adımlı doğrulama sıfırlansın mı? Telefonunu kaybettiyse kullanın.`) }, '2FA sıfırla') : null,
            u.disabled
              ? h('button', { class: 'btn btn--sm btn--plain', type: 'button', onclick: () => act(u, 'aktif') }, 'Etkinleştir')
              : h('button', { class: 'btn btn--sm btn--danger', type: 'button', onclick: () => act(u, 'pasif', `${u.display_name} pasifleştirilsin mi? Hemen oturumu kapanır ve giriş yapamaz.`) }, 'Pasifleştir')))))))),
      form);
  }

  /* ---------- İşlem kaydı ---------- */
  const ACTIONS = {
    giris: 'Giriş yaptı', cikis: 'Çıkış yaptı', hatali_giris: 'Hatalı parola denemesi', hesap_kilitlendi: 'Hesap kilitlendi (5 hatalı deneme)',
    parola_degisti: 'Parolasını değiştirdi', iki_adim_acildi: 'İki adımlı doğrulamayı açtı', iki_adim_kapatildi: 'İki adımlı doğrulamayı kapattı', oturum_kapatildi: 'Bir oturumu kapattı',
    kampanya_eklendi: 'Kampanya ekledi', kampanya_guncellendi: 'Kampanya güncelledi', kampanya_silindi: 'Kampanya sildi',
    talep_guncellendi: 'Talep durumunu değiştirdi', talepler_disa_aktarildi: 'Talepleri dışa aktardı', sube_guncellendi: 'Şube bilgisini güncelledi',
    duyuru_guncellendi: 'Duyuruyu güncelledi', taksit_oranlari_guncellendi: 'Vade oranlarını güncelledi', kullanici_eklendi: 'Kullanıcı ekledi',
    parola_sifirlandi: 'Kullanıcı parolasını sıfırladı', kullanici_pasif: 'Kullanıcıyı pasifleştirdi', kullanici_aktif: 'Kullanıcıyı etkinleştirdi', 'kullanici_iki-adim-sifirla': 'Kullanıcının 2FA kaydını sıfırladı',
  };
  async function renderAudit() {
    if (!isAdmin()) { view.replaceChildren(h('div', { class: 'panel' }, 'Bu sayfa yalnızca yöneticiler içindir.')); return; }
    const rows = await api('GET', '/kayitlar');
    const detail = (r) => { try { const x = JSON.parse(r.detail || 'null'); return x?.baslik || x?.username || x?.durum || ''; } catch { return ''; } };
    view.replaceChildren(head('İşlem kaydı', 'Paneldeki her giriş ve değişiklik burada tutulur. Kayıtlar silinemez.'),
      h('div', { class: 'panel table-wrap' }, h('table', { class: 'data' },
        h('thead', {}, h('tr', {}, ['Zaman', 'Kişi', 'İşlem', 'Ayrıntı', 'IP'].map((x) => h('th', {}, x)))),
        h('tbody', {}, rows.map((r) => h('tr', {},
          h('td', { class: 'num cell-sub' }, dt(r.created_at)), h('td', {}, r.username || '—'),
          h('td', {}, ['hatali_giris', 'hesap_kilitlendi'].includes(r.action) ? h('strong', { class: 'form-msg is-error' }, ACTIONS[r.action]) : (ACTIONS[r.action] || r.action)),
          h('td', { class: 'cell-sub' }, detail(r)), h('td', { class: 'num cell-sub' }, r.ip || '')))))));
  }

  /* ---------- Parola ve güvenlik ---------- */
  function passwordForm({ forced = false } = {}) {
    const form = h('form', { class: 'panel', novalidate: true },
      h('h2', {}, forced ? 'Yeni parolanızı belirleyin' : 'Parolayı değiştir'),
      forced ? h('p', { class: 'muted' }, 'Size verilen geçici parolayı kendi parolanızla değiştirmeden devam edemezsiniz.') : null,
      h('label', { class: 'field' }, h('span', { class: 'field__label' }, forced ? 'Geçici parola' : 'Mevcut parola'), h('input', { name: 'mevcut', type: 'password', autocomplete: 'current-password', required: true })),
      h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Yeni parola'), h('input', { name: 'yeni', type: 'password', autocomplete: 'new-password', minlength: 12, required: true }),
        h('span', { class: 'hint' }, 'En az 12 karakter. Akılda kalan birkaç kelimeden oluşan bir cümle iyi bir seçimdir.')),
      h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Yeni parola (tekrar)'), h('input', { name: 'tekrar', type: 'password', autocomplete: 'new-password', required: true })),
      h('div', { class: 'dlg__actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Parolayı değiştir')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.yeni.value !== form.tekrar.value) { fieldError(form, { field: 'tekrar', message: 'Parolalar aynı değil.' }); return; }
      try {
        await api('POST', '/sifre', { mevcut: form.mevcut.value, yeni: form.yeni.value });
        toast('Parolanız değiştirildi. Diğer cihazlardaki oturumlar kapatıldı.');
        if (forced) { location.hash = '#guvenlik'; await boot(); } else form.reset();
      } catch (err) { fieldError(form, err); }
    });
    return form;
  }

  function renderForcePassword() {
    $('.side').hidden = true;
    view.replaceChildren(head('Hoş geldiniz', null), passwordForm({ forced: true }));
  }

  async function renderSecurity() {
    const sessions = await api('GET', '/oturumlar');
    const twofa = h('section', { class: 'panel' }, h('h2', {}, 'İki adımlı doğrulama'));
    const draw2fa = () => {
      twofa.replaceChildren(h('h2', {}, 'İki adımlı doğrulama'));
      if (me.ikiAdim) {
        const pw = h('input', { name: 'parola', type: 'password', autocomplete: 'current-password' });
        const f = h('form', { novalidate: true }, h('p', {}, h('span', { class: 'pill pill--live' }, 'Açık'), ' Girişte parolanızın yanında telefonunuzdaki kod da isteniyor.'),
          h('div', { class: 'row2' }, h('label', { class: 'field' }, h('span', { class: 'field__label' }, 'Kapatmak için parolanız'), pw), h('div', {})),
          h('div', { class: 'dlg__actions' }, h('button', { class: 'btn btn--danger', type: 'submit' }, 'İki adımlı doğrulamayı kapat')));
        f.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('POST', '/iki-adim/kapat', { parola: pw.value }); me.ikiAdim = false; toast('İki adımlı doğrulama kapatıldı.'); draw2fa(); } catch (err) { fieldError(f, err); } });
        twofa.append(f);
      } else {
        const start = h('button', { class: 'btn btn--primary', type: 'button' }, 'Kurulumu başlat');
        twofa.append(h('p', {}, 'Parolanız ele geçse bile hesabınıza girilemesin. Telefonunuza Google Authenticator veya Microsoft Authenticator kurun, sonra buradaki karekodu okutun.'), start);
        start.addEventListener('click', async () => {
          const r = await api('POST', '/iki-adim/baslat');
          const code = h('input', { name: 'kod', class: 'code-input', inputmode: 'numeric', maxlength: 6, autocomplete: 'one-time-code' });
          const f = h('form', { novalidate: true },
            h('div', { class: 'qr' }, h('img', { src: r.qr, alt: 'Doğrulama uygulaması için karekod', width: 180, height: 180 }),
              h('div', {}, h('p', {}, '1. Uygulamada "Hesap ekle" deyip karekodu okutun.'), h('p', { class: 'hint' }, 'Karekod okutamıyorsanız bu anahtarı elle girin:'), h('code', {}, r.sir))),
            h('label', { class: 'field' }, h('span', { class: 'field__label' }, '2. Uygulamada görünen 6 haneli kodu girin'), code),
            h('div', { class: 'dlg__actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, 'Doğrula ve aç')));
          f.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('POST', '/iki-adim/onayla', { kod: code.value }); me.ikiAdim = true; toast('İki adımlı doğrulama açıldı.'); draw2fa(); } catch (err) { fieldError(f, err); } });
          twofa.replaceChildren(h('h2', {}, 'İki adımlı doğrulamayı kur'), f);
          code.focus();
        });
      }
    };
    draw2fa();
    view.replaceChildren(head('Parola ve güvenlik', null), twofa, passwordForm(),
      h('section', { class: 'panel table-wrap' }, h('h2', {}, 'Açık oturumlar'),
        h('p', { class: 'muted' }, 'Oturumlar 30 dakika işlem yapılmazsa, her durumda da 8 saat sonra kendiliğinden kapanır.'),
        h('table', { class: 'data' }, h('thead', {}, h('tr', {}, ['Cihaz', 'IP', 'Son işlem', ''].map((x) => h('th', {}, x)))),
          h('tbody', {}, sessions.map((s) => h('tr', {},
            h('td', { class: 'cell-sub' }, (s.user_agent || '').slice(0, 70)), h('td', { class: 'num' }, s.ip), h('td', { class: 'num' }, dt(s.last_seen_at)),
            h('td', {}, s.buOturum ? h('span', { class: 'pill' }, 'Bu cihaz') : h('button', { class: 'btn btn--sm btn--danger', type: 'button', onclick: async () => { await api('DELETE', `/oturumlar/${s.public_id}`); toast('Oturum kapatıldı.'); renderSecurity(); } }, 'Oturumu kapat'))))))));
  }

  /* ---------- Başlangıç ---------- */
  async function boot() {
    me = await fetch('/yonetim/api/ben', { credentials: 'same-origin' }).then((r) => { if (r.status === 401) { location.replace('/yonetim/giris'); throw new Error('oturum'); } return r.json(); });
    $('#kullanici-ad').textContent = me.ad;
    $('#kullanici-rol').textContent = me.rol === 'yonetici' ? 'Yönetici' : `Şube personeli${me.sube ? `, ${branchName(me.sube)}` : ''}`;
    $$('[data-rol="yonetici"]').forEach((el) => { el.hidden = me.rol !== 'yonetici'; });
    if (me.sifreDegistir) { renderForcePassword(); return; }
    $('.side').hidden = false;
    if (!me.ikiAdim && !sessionStorage.getItem('2fa-hatirlatma')) { sessionStorage.setItem('2fa-hatirlatma', '1'); setTimeout(() => toast('Hesabınızı korumak için iki adımlı doğrulamayı açın: Parola ve güvenlik.'), 600); }
    route();
  }

  $('#cikis').addEventListener('click', async () => { try { await api('POST', '/cikis'); } finally { location.replace('/yonetim/giris'); } });
  window.addEventListener('hashchange', route);
  boot().catch(() => {});
})();
