# Eltaş Mağazaları — v2 (örnek)

Mevcut statik sitenin yerine önerilen yeni sürüm: yönetilebilir kampanyalar, güvenli yönetim paneli ve mağazaya müşteri getiren birkaç yeni araç.

![Ana sayfa](docs/ekran/home-top.png)

## Neler var?

**Sitede (müşteri tarafı)**
- **Haftanın kampanyası:** Panelde "vitrin" işaretlenen kampanya, sayfanın girişinde büyük ürün görseli, fiyat, eski fiyat ve senetle aylık tutarla gösterilir.
- **Kategori sekmeleri ve kampanya ızgarası:** Sekmeler (her birinde kampanya sayısıyla) ve şube seçimi birlikte çalışır. Kartta indirim oranı, fiyat, senetle aylık tutar ve son gün yer alır.
- **Kampanyalar panelden gelir:** Başlangıç ve bitiş tarihine göre sitede kendiliğinden görünür ve kalkar. Kampanyalar sunucuda HTML olarak basıldığı için Google'da da görünür.
- **Şu an açık mı?** Her şube için Türkiye saatine göre canlı "açık / kapalı, yarın 09:00'da açılıyor" bilgisi. Beş Google Maps iframe'i yerine tek tıkla yol tarifi, böylece sayfa çok daha hızlı açılır.
- **Randevu, servis, teklif ve çeyiz listesi formu:** Talep seçilen şubeye düşer ve şubeye e-postayla bildirilir. Kurulum ve servis için adres alınır. Çeyiz listesinde müşteri ürünleri işaretler, mağaza tek seferde toplu fiyat verir.
- **Şube sayfaları** (`/subeler/bozuyuk` gibi): adres, canlı açık/kapalı bilgisi, haftalık saatler, yol tarifi, o mağazadaki kampanyalar. Google için mağaza bilgisi (schema.org) içerir.
- **Blog ve kullanım videoları** (`/blog`), **Hakkımızda** ve **sık sorulan sorular**: eski sitedeki içerik yeni tasarıma taşındı.
- **Eski adresler korunur:** `sube-bozuyuk.html`, `blog.html` gibi eski bağlantılar 301 ile yeni sayfalara yönlenir. `sitemap.xml` kendiliğinden üretilir.
- **Duyuru bandı:** Bayram saatleri gibi kısa haberler için panelden açılıp kapatılır.
- **Çeyiz bölümü (üç adımda liste), hizmetler (kurulum, mağazalar, servis) ve müşteri yorumları.** Hizmet bağlantıları formu doğru talep türüyle açar.
- KVKK onay kutusu ve aydınlatma metni taslağı (hukukçuya onaylatılmalı). Fontlar Google'a gitmeden siteden sunulur.

**Yönetim panelinde** (`/yonetim`)
- Genel bakış: bekleyen talepler, yayındaki kampanyalar, 7 gün içinde bitecek kampanyalar, şube ve tür bazında talep dağılımı.
- Kampanya ekleme ve düzenleme, **sitede nasıl görüneceğini canlı gösteren önizlemeyle**. Taslak, yayın, vitrin ve şube seçimi, görsel yükleme.
- Talep kutusu: durum (yeni, arandı, tamamlandı, iptal), personel notu, tek tıkla arama ve WhatsApp, Excel için CSV dışa aktarma.
- **Kurulum planı:** Kurulum ve servis taleplerini güne ve saat aralığına (sabah, öğle, akşam) yerleştirme. Gün gün, şube şube adres listesi; ekip için yazdırılabilir.
- **Instagram görseli:** Her kampanyadan tek tıkla gönderi (4:5) ve hikâye (9:16) boyutunda hazır PNG: ürün görseli, indirim, fiyat, senetle aylık tutar, son gün.
- **Yeni talep e-postası:** Her şubeye ayrı bildirim adresi ve deneme düğmesi.
- Şube çalışma saatleri, telefon ve not düzenleme.
- Kullanıcılar: yönetici ve şube personeli. Şube personeli yalnızca kendi şubesinin taleplerini ve kampanyalarını görür.
- İşlem kaydı: kim, ne zaman, ne yaptı.

## Tasarım

Yön: Dyson, Bosch Home, Apple ve Coolblue gibi markaların sade, ürünü öne çıkaran perakende dili. Süs yok; düzeni ızgara, ince çizgiler ve büyük ürün görselleri kuruyor.

- **Yazı:** Tek aile, Instrument Sans (değişken genişlik). Başlıklar biraz daraltılmış ve sıkı aralıklı, metin normal genişlikte. Font siteden sunulur, Google Fonts'a istek gitmez (SIL Open Font License, `public/fonts/instrument-sans-OFL.txt`).
- **Renk:** Siyah, beyaz ve sıcak açık gri. Eltaş kırmızısı (`#D7191F`) yalnızca indirim oranında ve üstteki "Bize ulaşın" butonunda; ana butonlar siyah.
- **Biçim:** 6–8 px köşeler, gölge yerine 1 px çizgiler, kart yerine satır düzeni (mağazalar, iletişim bilgileri).
- **Ürün görselleri:** Panelden yüklenen görseller beyaz fonlu ürün fotoğrafı (distribütör görseli) varsayılır; gri kutunun içinde kırpılmadan, boşluklu ve fona karışarak gösterilir. Diğer görseller kutuyu doldurur.
- **Hareket:** Yalnızca sayfa açılırken giriş görseli ve metni yerine oturur. "Hareketi azalt" ayarı açık cihazlarda kapalıdır.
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

## Yayına alma

Adım adım rehber: [docs/YAYINA-ALMA.md](docs/YAYINA-ALMA.md). Rehberde şunlar var: bugünkü Güzel Hosting kurulumu, Linux sunucu seçeneği, e-postayı bozmadan DNS geçişi, eski adreslerin yönlendirmesi ve e-posta bildirimi ayarları. Ayar şablonu: [`.env.ornek`](.env.ornek).

## Sırada ne olabilir?

- Yeni talepte şubeye SMS bildirimi (Netgsm, İleti Merkezi gibi bir firmayla hesap açılınca).
- Gerçek mağaza ve ürün fotoğrafları; şube sayfalarına mağaza içi fotoğraf.
- Kurulum ekibine plan bağlantısını telefondan açabilecekleri salt okunur bir görünüm.
