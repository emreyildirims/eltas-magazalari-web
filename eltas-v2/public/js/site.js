'use strict';
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const tl = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(n) + ' ₺';

  /* Mobil menü */
  const menuBtn = $('.top__menu');
  const nav = $('#ana-menu');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    $$('a', nav).forEach((a) => a.addEventListener('click', () => { nav.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); }));
  }

  /* Üst çubuk: kaydırınca ince çizgi */
  const top = $('.top');
  if (top) {
    const onScroll = () => top.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* Kampanya süzgeci: şube çipleri, kategori seçimi ve kategori balonları birlikte çalışır */
  const list = $('#kampanya-listesi');
  if (list) {
    const chips = $$('.filters .chip');
    const bubbles = $$('.bubble');
    const catSel = $('#kategori-filtre');
    const counter = $('#kampanya-sayac');
    const empty = $('#kampanya-bos');
    let branch = '';
    const apply = () => {
      let shown = 0;
      $$('.deal', list).forEach((d) => {
        const ok = (!branch || d.dataset.branches.split(' ').includes(branch)) && (!catSel.value || d.dataset.category === catSel.value);
        d.hidden = !ok; if (ok) shown++;
      });
      bubbles.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.category === catSel.value)));
      counter.textContent = shown;
      empty.hidden = shown > 0;
    };
    chips.forEach((c) => c.addEventListener('click', () => {
      branch = c.dataset.branch;
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
      apply();
    }));
    bubbles.forEach((b) => b.addEventListener('click', () => {
      catSel.value = catSel.value === b.dataset.category ? '' : b.dataset.category;
      apply();
      $('#kampanyalar').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }));
    catSel.addEventListener('change', apply);
    apply();
  }

  /* Yorumlar: önceki ve sonraki düğmeleri */
  const quotes = $('#yorumlar');
  if (quotes) {
    $$('[data-scroll]').forEach((btn) => btn.addEventListener('click', () => {
      const card = quotes.firstElementChild;
      const step = card ? card.getBoundingClientRect().width + 20 : 320;
      quotes.scrollBy({ left: step * Number(btn.dataset.scroll), behavior: 'smooth' });
    }));
  }

  /* Taksit hesaplayıcı */
  const calc = $('#taksit-formu');
  if (calc) {
    const rates = JSON.parse(calc.dataset.oranlar || '{}');
    const priceIn = $('#taksit-fiyat');
    const outMonthly = $('#taksit-aylik');
    const outDetail = $('#taksit-detay');
    const parse = (s) => Number(String(s).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''));
    const update = () => {
      const price = parse(priceIn.value);
      const months = Number(($('input[name="ay"]:checked', calc) || {}).value);
      if (!price || !months) { outMonthly.textContent = '—'; outDetail.textContent = 'Fiyatı yazın, vadeyi seçin.'; return; }
      const rate = Number(rates[months] || 0);
      const total = price * (1 + rate / 100);
      const monthly = Math.ceil(total / months);
      outMonthly.textContent = `${months} × ${tl(monthly)}`;
      outDetail.textContent = rate > 0 ? `Toplam ${tl(monthly * months)}, vade farkı %${String(rate).replace('.', ',')}` : `Toplam ${tl(monthly * months)}, vade farksız`;
    };
    priceIn.addEventListener('input', () => {
      const digits = priceIn.value.replace(/\D/g, '').slice(0, 8);
      priceIn.value = digits ? new Intl.NumberFormat('tr-TR').format(Number(digits)) : '';
      update();
    });
    calc.addEventListener('change', update);
    calc.addEventListener('submit', (e) => e.preventDefault());
    update();
  }

  /* Şubeler: şu an açık mı? (Türkiye saati) */
  const branches = $$('.store');
  if (branches.length) {
    const nowTR = () => {
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(new Date()).map((p) => [p.type, p.value]));
      const day = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[parts.weekday];
      return { day, time: `${parts.hour}:${parts.minute}` };
    };
    const dayNames = ['', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
    const render = () => {
      const { day, time } = nowTR();
      let openCount = 0;
      branches.forEach((b) => {
        const hours = JSON.parse(b.dataset.hours);
        const today = hours[day];
        const status = $('.store__status', b);
        const todayEl = $('.store__today', b);
        todayEl.textContent = today ? `Bugün ${today[0]} – ${today[1]} arası açık` : 'Bugün kapalı';
        $$('tr', b).forEach((tr) => tr.classList.toggle('is-today', Number(tr.dataset.day) === day));
        if (today && time >= today[0] && time < today[1]) {
          openCount++;
          status.className = 'store__status is-open';
          status.textContent = 'Şu an açık';
        } else {
          status.className = 'store__status is-closed';
          status.textContent = 'Şu an kapalı';
          if (today && time < today[0]) { todayEl.textContent = `Bugün ${today[0]}'da açılıyor, ${today[1]}'a kadar`; return; }
          for (let i = 1; i <= 7; i++) {
            const d = ((day - 1 + i) % 7) + 1;
            if (hours[d]) { todayEl.textContent = `${i === 1 ? 'Yarın' : dayNames[d]} ${hours[d][0]}'da açılıyor`; return; }
          }
        }
      });
      const summary = $('#sube-ozet');
      if (summary) summary.textContent = openCount ? `Bilecik'in beş ilçesinde, şu an ${openCount} mağazamız açık.` : "Bilecik'in beş ilçesinde. Şu an tüm mağazalarımız kapalı, WhatsApp'tan yazabilirsiniz.";
    };
    render();
    setInterval(render, 60_000);
  }

  /* Talep formu */
  const form = $('#talep-formu');
  if (form) {
    const msg = $('#talep-mesaj');
    const submit = $('button[type="submit"]', form);
    const msgLabel = $('#mesaj-etiket');
    const syncType = () => {
      const type = $('input[name="tur"]:checked', form).value;
      $$('[data-show-for]', form).forEach((el) => { el.hidden = !el.dataset.showFor.split(' ').includes(type); });
      msgLabel.textContent = type === 'servis' ? 'Arızayı kısaca anlatın (ürün, marka, sorun)' : type === 'teklif' ? 'Hangi ürünler için fiyat istiyorsunuz?' : 'Mesajınız (isteğe bağlı)';
    };
    form.addEventListener('change', (e) => { if (e.target.name === 'tur') syncType(); });
    syncType();
    $$('[data-talep-tur]').forEach((a) => a.addEventListener('click', () => {
      const radio = $(`input[name="tur"][value="${a.dataset.talepTur}"]`, form);
      if (radio) { radio.checked = true; syncType(); }
    }));
    const dateIn = $('input[name="tarih"]', form);
    if (dateIn) dateIn.min = new Date().toISOString().slice(0, 10);

    const clearErrors = () => { $$('.field.has-error', form).forEach((f) => f.classList.remove('has-error')); $$('.field__error', form).forEach((e) => e.remove()); };
    const showFieldError = (name, text) => {
      const input = form.elements[name];
      const field = (input && (input.closest ? input.closest('.field') : input[0]?.closest('.field'))) || null;
      if (!field) return false;
      field.classList.add('has-error');
      const p = document.createElement('span'); p.className = 'field__error'; p.textContent = text;
      field.appendChild(p);
      return true;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors();
      msg.className = 'form-msg'; msg.textContent = '';
      const data = {
        tur: $('input[name="tur"]:checked', form).value,
        ad: form.elements.ad.value, telefon: form.elements.telefon.value, sube: form.elements.sube.value,
        tarih: form.elements.tarih.value || null, mesaj: form.elements.mesaj.value,
        urunler: $$('input[name="urunler"]:checked', form).map((i) => i.value),
        kvkk: form.elements.kvkk.checked, website: form.elements.website.value,
      };
      if (!data.sube) { showFieldError('sube', 'Size en yakın şubeyi seçin.'); return; }
      submit.disabled = true; submit.textContent = 'Gönderiliyor…';
      try {
        const res = await fetch('/api/talep', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (!(body.field && showFieldError(body.field, body.error))) { msg.className = 'form-msg is-error'; msg.textContent = body.error || 'Talep gönderilemedi. Lütfen bizi arayın.'; }
          return;
        }
        form.reset(); syncType();
        msg.className = 'form-msg is-ok';
        msg.textContent = 'Talebiniz alındı. Seçtiğiniz şube mesai saatleri içinde sizi arayacak.';
      } catch {
        msg.className = 'form-msg is-error';
        msg.textContent = 'Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin ya da 0546 228 23 45 numarasını arayın.';
      } finally {
        submit.disabled = false; submit.textContent = 'Talebi gönder';
      }
    });
  }
})();
