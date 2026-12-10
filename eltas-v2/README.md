# Eltaş Mağazaları — v2 (örnek)

Mevcut statik sitenin yerine önerilen yeni sürüm: yönetilebilir kampanyalar, güvenli yönetim paneli ve mağazaya müşteri getiren birkaç yeni araç.

![Ana sayfa](docs/ekran/home-top.png)

## Neler var?

**Sitede (müşteri tarafı)**
- **Vitrin etiketi:** Öne çıkan kampanya, kırmızı panoya asılı bir fiyat etiketi olarak gösterilir. Kampanya listesi şube ve kategoriye göre süzülebilir.
- **Kampanyalar panelden gelir:** Başlangıç ve bitiş tarihine göre sitede kendiliğinden görünür ve kalkar. Kampanyalar sunucuda HTML olarak basıldığı için Google'da da görünür.
- **Senetle taksit hesaplayıcı:** Fiyat yazılır, vade seçilir, aylık tutar görünür. Vade oranlarını mağaza panelden girer. Kredi kartı istemeden satış Eltaş'ın en güçlü farkı.
- **Şu an açık mı?** Her şube için Türkiye saatine göre canlı "açık / kapalı, yarın 09:00'da açılıyor" bilgisi. Beş Google Maps iframe'i yerine tek tıkla yol tarifi, böylece sayfa çok daha hızlı açılır.
- **Randevu, servis, teklif ve çeyiz listesi formu:** Talep seçilen şubeye düşer. Çeyiz listesinde müşteri ürünleri işaretler, mağaza tek seferde toplu fiyat verir.
- **Duyuru bandı:** Bayram saatleri gibi kısa haberler için panelden açılıp kapatılır.
- KVKK onay kutusu ve aydınlatma metni taslağı (hukukçuya onaylatılmalı). Fontlar Google'a gitmeden siteden sunulur.

**Yönetim panelinde** (`/yonetim`)
- Genel bakış: bekleyen talepler, yayındaki kampanyalar, 7 gün içinde bitecek kampanyalar, şube ve tür bazında talep dağılımı.
- Kampanya ekleme ve düzenleme, **sitede nasıl görüneceğini canlı gösteren önizlemeyle**. Taslak, yayın, vitrin ve şube seçimi, görsel yükleme.
- Talep kutusu: durum (yeni, arandı, tamamlandı, iptal), personel notu, tek tıkla arama ve WhatsApp, Excel için CSV dışa aktarma.
- Şube çalışma saatleri, telefon ve not düzenleme.
- Kullanıcılar: yönetici ve şube personeli. Şube personeli yalnızca kendi şubesinin taleplerini ve kampanyalarını görür.
- İşlem kaydı: kim, ne zaman, ne yaptı.

## Güvenlik

| Önlem | Ayrıntı |
|---|---|
| Parola saklama | `scrypt` (N=2¹⁵), kullanıcı başına rastgele tuz. Düz parola hiçbir yerde tutulmaz. |
| Parola kuralı | En az 12 karakter, yaygın parolalar ve kullanıcı adını içeren parolalar reddedilir. |
| İlk giriş | Hesaplar rastgele geçici parolayla açılır. Kullanıcı kendi parolasını belirlemeden hiçbir işlem yapamaz. Varsayılan parola **yok**. |
| İki adımlı doğrulama | TOTP (Google veya Microsoft Authenticator). Aynı kod ikinci kez kullanılamaz. |
| Kaba kuvvet | 5 hatalı denemede hesap 15 dakika kilitlenir. IP başına 15 dakikada 20 giriş denemesi. Yanlış kullanıcı adı ile yanlış parola aynı mesajı ve aynı süreyi alır. |
| Oturum | `__Host-` önekli, `HttpOnly`, `Secure`, `SameSite=Strict` çerez. Veritabanında yalnızca özeti tutulur. 30 dakika hareketsizlikte, en geç 8 saatte kapanır. Parola değişince diğer cihazlar atılır. Açık oturumlar panelden görülüp kapatılabilir. |
| CSRF | Her yazma isteğinde oturuma bağlı belirteç ve köken (Origin) kontrolü. |
| XSS | Sıkı CSP (`script-src 'self'`, satır içi betik yok). Sunucu tarafında HTML kaçışı, panelde yalnızca `textContent`. |
| Dosya yükleme | En fazla 2 MB. Tür, uzantıya değil dosyanın ilk baytlarına bakılarak belirlenir (JPG, PNG, WEBP). Rastgele dosya adı. |
| Yetki | Rol ve şube kontrolü istemcide değil sunucuda yapılır. |
| Form spam'i | Bal küpü alanı ve IP başına saatte 5 talep sınırı. |
| KVKK | Formdan gelen IP ham hâliyle değil, tuzlu özet olarak saklanır. |
| CSV | Excel formül enjeksiyonuna karşı `=`, `+`, `-`, `@` ile başlayan hücreler etkisizleştirilir. |
| Başlıklar | HSTS (üretimde), `X-Content-Type-Options`, `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy. Panel `noindex`. |

Bu maddelerin 12 tanesi otomatik testlerle doğrulanır: `npm test`.

## Çalıştırma

Gereken: Node.js 22.13 veya üstü. Ek veritabanı sunucusu gerekmez, yerleşik SQLite kullanılır.

```bash
cd eltas-v2
npm install
npm run demo                                  # isteğe bağlı: örnek kampanya ve talepler
npm run yonetici-ekle -- emre "Emre Yıldırım"  # geçici parolayı ekrana yazar
npm start
```

- Site: http://localhost:3000
- Panel: http://localhost:3000/yonetim

> Oturum çerezi `Secure` olduğu için panel yalnızca HTTPS'te veya `localhost`'ta çalışır. Bu bilinçli bir tercih.

## Yayına alma notları

- Bir VPS'te (ör. Hetzner veya DigitalOcean) Node'u `systemd` ya da `pm2` ile çalıştırın. Önüne Caddy veya Nginx koyun; Caddy HTTPS sertifikasını kendisi alır.
- Ters vekil arkasında gerçek IP için `TRUST_PROXY=1`, ayrıca `NODE_ENV=production` ayarlayın.
- `ELTAS_IP_SALT` için sabit, rastgele bir değer verin.
- `data/eltas.db` ve `uploads/` klasörlerini her gece yedekleyin.
- Panel adresini ayrıca Cloudflare Access veya IP kısıtıyla da sarmak isteğe bağlı ikinci bir katmandır.

## Sırada ne olabilir?

- Eski sayfaların (blog, kılavuzlar, şube sayfaları) bu tasarıma taşınması.
- Yeni talep gelince şube telefonuna SMS veya WhatsApp bildirimi.
- Kurulum ekibi için günlük teslimat ve kurulum listesi.
- Kampanya bitince Instagram için hazır görsel üretimi (etiket tasarımından).
