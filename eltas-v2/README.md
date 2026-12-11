# Eltaş Mağazaları — v2 (örnek)

Mevcut statik sitenin yerine önerilen yeni sürüm: yönetilebilir kampanyalar, güvenli yönetim paneli ve mağazaya müşteri getiren birkaç yeni araç.

![Ana sayfa](docs/ekran/home-top.png)

## Neler var?

**Sitede (müşteri tarafı)**
- **Vitrin etiketi:** Öne çıkan kampanya, giriş bölümünde iple asılı bir fiyat etiketi olarak gösterilir.
- **Kategori balonları ve kampanya kartları:** Fotoğraflı yuvarlak kategoriler tıklanınca kampanyaları süzer. Şube çipleri ve kategori seçimi birlikte çalışır. Kartta indirim çıkartması, senetle aylık tutar ve son gün yer alır.
- **Kampanyalar panelden gelir:** Başlangıç ve bitiş tarihine göre sitede kendiliğinden görünür ve kalkar. Kampanyalar sunucuda HTML olarak basıldığı için Google'da da görünür.
- **Senetle taksit hesaplayıcı:** Fiyat yazılır, vade seçilir, aylık tutar görünür. Vade oranlarını mağaza panelden girer. Kredi kartı istemeden satış Eltaş'ın en güçlü farkı.
- **Şu an açık mı?** Her şube için Türkiye saatine göre canlı "açık / kapalı, yarın 09:00'da açılıyor" bilgisi. Beş Google Maps iframe'i yerine tek tıkla yol tarifi, böylece sayfa çok daha hızlı açılır.
- **Randevu, servis, teklif ve çeyiz listesi formu:** Talep seçilen şubeye düşer. Çeyiz listesinde müşteri ürünleri işaretler, mağaza tek seferde toplu fiyat verir.
- **Duyuru bandı:** Bayram saatleri gibi kısa haberler için panelden açılıp kapatılır.
- **Çeyiz bölümü, hizmet kartları (kurulum, teslimat, servis) ve müşteri yorumları.** Hizmet kartlarındaki bağlantılar formu doğru talep türüyle açar.
- KVKK onay kutusu ve aydınlatma metni taslağı (hukukçuya onaylatılmalı). Fontlar Google'a gitmeden siteden sunulur.

**Yönetim panelinde** (`/yonetim`)
- Genel bakış: bekleyen talepler, yayındaki kampanyalar, 7 gün içinde bitecek kampanyalar, şube ve tür bazında talep dağılımı.
- Kampanya ekleme ve düzenleme, **sitede nasıl görüneceğini canlı gösteren önizlemeyle**. Taslak, yayın, vitrin ve şube seçimi, görsel yükleme.
- Talep kutusu: durum (yeni, arandı, tamamlandı, iptal), personel notu, tek tıkla arama ve WhatsApp, Excel için CSV dışa aktarma.
- Şube çalışma saatleri, telefon ve not düzenleme.
- Kullanıcılar: yönetici ve şube personeli. Şube personeli yalnızca kendi şubesinin taleplerini ve kampanyalarını görür.
- İşlem kaydı: kim, ne zaman, ne yaptı.

## Tasarım

Hedef, beyaz eşya ve ev ürünleri satan yurt dışı perakendecilerin (Coolblue, Elkjøp, MADE, Bosch Home, English Home, Karaca) ortak dilini Eltaş'a uyarlamaktı: fotoğraf ağırlıklı, yumuşak köşeli, sakin ama sıcak.

- **Renk:** Beyaz zemin ve nötr açık gri bölümler. Eltaş kırmızısı (`#D7191F`) yalnızca ana butonda ve fiyatta kullanılır, böylece fiyat hep ilk bakılan yer olur. Çeyiz ve vitrin için pudra pembesi, indirim çıkartması için sarı.
- **Yazı:** Başlıklarda Fraunces (yuvarlak hatlı, sıcak bir serif), metin ve arayüzde Figtree. İkisi de siteden sunulur, Google Fonts'a istek gitmez.
- **Biçim:** 20–28 px yuvarlatılmış fotoğraf ve kartlar, hap biçimli butonlar, yalnızca havada duran öğelerde (kart, etiket) yumuşak gölge.
- **Hareket:** Sayfa açılırken tek bir hareket var: fotoğraf yerine oturur, başlık kartı yükselir, fiyat etiketi sallanıp durur. "Hareketi azalt" ayarı açık olan cihazlarda kapalıdır.
- **Teknoloji:** Çerçeve kullanılmadı; sunucuda basılan HTML, tek CSS dosyası ve küçük bir JS dosyası. Sayfa hızlı açılır, sıkı içerik güvenliği politikası (CSP) korunur.

### Fotoğraflar

`public/images/foto/` altındaki fotoğraflar, ticari kullanımı serbest olan Shopify Burst arşivinden alınmış **yer tutucu** görsellerdir. Yayına almadan önce Eltaş mağazalarının ve ürünlerinin gerçek fotoğraflarıyla değiştirilmesi önerilir. Kampanya görseli yüklenmezse kart, kategorinin fotoğrafını kullanır.

| Dosya | Kaynak |
|---|---|
| `hero-mutfak.webp` | [modern white tiled kitchen](https://burst.shopifycdn.com/photos/modern-white-tiled-kitchen.jpg) |
| `kat-beyaz-esya.webp` | [washing machine start button](https://burst.shopifycdn.com/photos/washing-machine-start-button.jpg) |
| `kat-elektronik.webp` | [home tv stand shelves](https://burst.shopifycdn.com/photos/home-tv-stand-shelves.jpg) |
| `kat-kucuk-ev-aletleri.webp` | [espresso maker on white stone counter](https://burst.shopifycdn.com/photos/espresso-maker-on-white-stone-counter.jpg) |
| `kat-zuccaciye.webp` | [green vine between place settings](https://burst.shopifycdn.com/photos/green-vine-between-place-settings.jpg) |
| `kat-ev-tekstili.webp` | [book in bedroom](https://burst.shopifycdn.com/photos/book-in-bedroom.jpg) |
| `kat-ceyiz.webp` | [folded dusty blue and pink towels](https://burst.shopifycdn.com/photos/folded-dusty-blue-and-pink-towels.jpg) |
| `ceyiz-sofra.webp` | [celebration table](https://burst.shopifycdn.com/photos/celebration-table.jpg) |
| `hizmet-teslimat.webp` | [receiving shipping box](https://burst.shopifycdn.com/photos/receiving-shipping-box.jpg) |
| `hizmet-kurulum.webp` | [tools for carpentry](https://burst.shopifycdn.com/photos/tools-for-carpentry.jpg) |
| `hizmet-servis.webp` | [stainless steel washing machine door](https://burst.shopifycdn.com/photos/stainless-steel-washing-machine-door.jpg) |
| `urun-buzdolabi.webp` | [bright modern kitchen](https://burst.shopifycdn.com/photos/bright-modern-kitchen.jpg) |
| `urun-ankastre.webp` | [kitchen counter and cabinets](https://burst.shopifycdn.com/photos/kitchen-counter-and-cabinets.jpg) |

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
