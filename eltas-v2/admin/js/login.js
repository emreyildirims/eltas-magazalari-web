'use strict';
(() => {
  const form = document.getElementById('giris-formu');
  const codeForm = document.getElementById('kod-formu');
  const err = document.getElementById('giris-hata');
  const codeErr = document.getElementById('kod-hata');
  let pendingToken = null;

  async function post(url, data) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), credentials: 'same-origin' });
    return { res, body: await res.json().catch(() => ({})) };
  }
  function busy(btn, on, label) { btn.disabled = on; btn.textContent = on ? 'Kontrol ediliyor…' : label; }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const btn = form.querySelector('button');
    if (!form.kullanici.value.trim() || !form.parola.value) { err.textContent = 'Kullanıcı adı ve parolayı girin.'; return; }
    busy(btn, true, 'Giriş yap');
    try {
      const { res, body } = await post('/yonetim/api/giris', { kullanici: form.kullanici.value, parola: form.parola.value });
      if (!res.ok) { err.textContent = body.error || 'Giriş yapılamadı.'; form.parola.value = ''; form.parola.focus(); return; }
      if (body.ikiAdim) {
        pendingToken = body.belirtec;
        document.getElementById('adim-parola').hidden = true;
        document.getElementById('adim-kod').hidden = false;
        codeForm.kod.focus();
        return;
      }
      location.replace('/yonetim');
    } catch { err.textContent = 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.'; }
    finally { busy(btn, false, 'Giriş yap'); }
  });

  codeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    codeErr.textContent = '';
    const btn = codeForm.querySelector('button');
    busy(btn, true, 'Doğrula ve gir');
    try {
      const { res, body } = await post('/yonetim/api/giris/kod', { belirtec: pendingToken, kod: codeForm.kod.value });
      if (!res.ok) {
        if (body.code === 'BASA_DON') { location.reload(); return; }
        codeErr.textContent = body.error || 'Kod doğrulanamadı.'; codeForm.kod.select(); return;
      }
      location.replace('/yonetim');
    } catch { codeErr.textContent = 'Sunucuya ulaşılamadı.'; }
    finally { busy(btn, false, 'Doğrula ve gir'); }
  });
})();
