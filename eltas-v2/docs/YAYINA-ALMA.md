# Yeni siteyi yayına alma

Bu rehber, yeni Eltaş sitesini bugünkü `www.eltasmagazalari.com.tr` adresinin yerine koymak içindir. Şirket e-postaları etkilenmeden geçiş yapılabilir.

## Bugünkü durum

Aralık 2026'da DNS kayıtlarından ve sunucu yanıtlarından görülen:

| | |
|---|---|
| Barındırma | Güzel Hosting (guzelhosting.com) |
| Sunucu | Windows, Plesk paneli, IIS 10 / ASP.NET (paylaşımlı hosting) |
| Alan adı sunucuları (DNS) | `ns45.guzelhosting.com`, `ns46.guzelhosting.com` |
| Site ve e-posta | İkisi de aynı sunucuda: `104.247.167.202` (`mail.eltasmagazalari.com.tr`) |

## Yeni sitenin ihtiyacı

- **Node.js 22.13 veya üstü** ve sürekli çalışan bir Node süreci.
- Yazılabilir disk: veritabanı `data/eltas.db`, yüklenen görseller `uploads/`.
- HTTPS. Yönetim paneli yalnızca HTTPS'te çalışır; oturum çerezi `Secure` işaretli.

Windows paylaşımlı hosting paketleri genellikle bunu karşılamaz. İki yol var.

## Yol 1 (önerilen): Küçük bir Linux sunucu

2 GB bellekli bir Linux VPS (Ubuntu 24.04) yeterlidir. Güzel Hosting'e VPS seçenekleri sorulabilir; başka bir sağlayıcı da olur. Siteyi VPS'e taşıyınca e-posta Güzel Hosting'de kalmaya devam eder.

### 1. Sunucuyu hazırlayın

```bash
# Node.js 22 (NodeSource) ve SQLite yedek aracı
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
sudo apt-get install -y nodejs sqlite3 git
# Caddy: HTTPS sertifikasını kendisi alır ve yeniler
sudo apt-get install -y caddy
sudo adduser --system --group --home /srv/eltas eltas
```

### 2. Kodu kurun

```bash
sudo -u eltas git clone <depo adresi> /srv/eltas/app
cd /srv/eltas/app/eltas-v2
sudo -u eltas npm ci --omit=dev
sudo -u eltas cp .env.ornek .env    # sonra .env içini doldurun
sudo chmod 600 .env
sudo -u eltas node --env-file=.env scripts/create-admin.js <kullanıcı-adı> "<Ad Soyad>"
```

### 3. Servis olarak çalıştırın

`/etc/systemd/system/eltas.service`:

```ini
[Unit]
Description=Eltaş web sitesi
After=network.target

[Service]
User=eltas
WorkingDirectory=/srv/eltas/app/eltas-v2
EnvironmentFile=/srv/eltas/app/eltas-v2/.env
ExecStart=/usr/bin/node server.js
Restart=always
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/srv/eltas/app/eltas-v2/data /srv/eltas/app/eltas-v2/uploads

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now eltas
```

`/etc/caddy/Caddyfile`:

```
www.eltasmagazalari.com.tr {
  reverse_proxy 127.0.0.1:3000
}
eltasmagazalari.com.tr {
  redir https://www.eltasmagazalari.com.tr{uri} permanent
}
```

```bash
sudo systemctl reload caddy
```

### 4. Gece yedeği

```bash
# crontab -e (eltas kullanıcısı): her gece 03:30'da veritabanı ve görseller
30 3 * * * sqlite3 /srv/eltas/app/eltas-v2/data/eltas.db ".backup /srv/eltas/yedek/eltas-$(date +\%a).db" && tar -czf /srv/eltas/yedek/uploads-$(date +\%a).tgz -C /srv/eltas/app/eltas-v2 uploads
```

Bu komut haftanın her günü için bir kopya tutar. Yedekleri ayrıca sunucu dışına da (ör. bir bulut depolama) kopyalayın.

## Yol 2: Güzel Hosting'deki mevcut paket

Önce Güzel Hosting'e şunu sorun:

> "Paketimizde Plesk üzerinden Node.js uygulaması çalıştırabilir miyiz? Node.js 22.13 veya üstü sürüm seçilebiliyor mu, uygulama klasörüne (veritabanı ve görsel yüklemeleri için) yazma izni var mı?"

Cevap evetse Plesk'te Node.js uygulaması tanımlanır:

- Uygulama kökü `eltas-v2`, başlangıç dosyası `server.js`.
- Ortam değişkenleri `.env.ornek`teki değerlerdir.
- HTTPS için Plesk'in Let's Encrypt eklentisi kullanılır.

Bu yol bu çalışmada denenmedi. Windows sunucularda Node.js bazen eski sürümle gelir ya da süreci sık yeniden başlatır. Cevap hayırsa ya da emin değilseniz Yol 1 daha güvenlidir.

## DNS geçişi: e-postayı bozmadan

1. Geçişten bir gün önce Güzel Hosting DNS panelinde `@` ve `www` kayıtlarının TTL değerini 300 saniyeye indirin.
2. Yeni sunucu hazır olunca yalnızca şu iki kaydı yeni sunucunun IP adresine çevirin:
   - `eltasmagazalari.com.tr` (A)
   - `www.eltasmagazalari.com.tr` (A ya da CNAME)
3. **`mail` kaydına ve MX kaydına dokunmayın.** Böylece e-postalar Güzel Hosting'de çalışmaya devam eder.
4. Alan adı sunucularını (NS) başka bir firmaya taşırsanız, MX ve `mail` kayıtlarını orada aynen yeniden oluşturun.

Eski sayfa adresleri yeni siteye kendiliğinden yönlenir (301). Google'daki kayıtlar ve paylaşılmış bağlantılar boşa gitmez:

| Eski adres | Yeni adres |
|---|---|
| `/sube-bozuyuk.html` | `/subeler/bozuyuk` (diğer şubeler aynı şekilde) |
| `/blog.html` | `/blog` |
| `/kilavuzlar.html` | `/blog#kilavuzlar` |
| `/hakkimizda.html` | `/hakkimizda` |
| `/iletisim.html` | `/#talep` |
| `/urunler.html` | `/#kampanyalar` |
| `/gizlilik.html` | `/kvkk.html` |

## Yeni talep e-postası

1. Güzel Hosting Plesk panelinde bildirimler için ayrı bir posta kutusu açın, ör. `bildirim@eltasmagazalari.com.tr`.
2. `.env` dosyasına `SMTP_` değerlerini ve genel alıcıyı (`NOTIFY_EMAIL`) yazıp servisi yeniden başlatın:

   ```bash
   sudo systemctl restart eltas
   ```
3. Panelde **Şubeler ve saatler** ekranından her şubeye kendi bildirim adresini girin ve **Deneme e-postası gönder** düğmesiyle sınayın.

E-posta yalnızca talep türünü, şubeyi ve müşterinin formda yazdıklarını içerir; konu satırında müşteri bilgisi yoktur. E-posta gönderilemezse talep yine kaydedilir ve panelde görünür.

**SMS bildirimi** henüz yok. Netgsm, İleti Merkezi gibi bir SMS firmasıyla hesap açılırsa eklenebilir. Bunun için firmanın API belgesi ve bir test hesabı gerekir.

## Yayından sonra

- **Google Search Console:** Alan adını ekleyin, `https://www.eltasmagazalari.com.tr/sitemap.xml` adresini site haritası olarak gönderin.
- **Google İşletme Profili:** Her şubenin web sitesi bağlantısını kendi sayfasına çevirin, ör. `/subeler/bozuyuk`.
- **KVKK metni:** Aydınlatma metni bir taslaktır; yayından önce hukukçuya onaylatın.
- **Fotoğraflar:** Yer tutucu fotoğrafları mağaza ve ürün fotoğraflarıyla değiştirin.

## Ortam değişkenleri

| Değişken | Gerekli mi | Açıklama |
|---|---|---|
| `NODE_ENV` | Evet | `production` |
| `PORT` | Hayır | Varsayılan `3000` |
| `TRUST_PROXY` | Ters vekil arkasında | `1` |
| `SITE_URL` | Önerilir | `https://www.eltasmagazalari.com.tr` |
| `ELTAS_IP_SALT` | Evet | Rastgele, sabit bir değer |
| `ELTAS_DB` | Hayır | Veritabanı yolu, varsayılan `data/eltas.db` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | E-posta için | 465 numaralı port SSL, 587 STARTTLS kullanır. `SMTP_SECURE=1` ile SSL zorlanır. |
| `NOTIFY_EMAIL` | Hayır | Şubeye özel adres yoksa bildirimin gideceği adres(ler) |
