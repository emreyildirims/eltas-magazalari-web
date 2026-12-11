'use strict';
// Eski siteden taşınan içerik: blog yazıları, kullanım videoları, şube tanıtımları ve sık sorulan sorular.
// Bu dosyadaki HTML bizim yazdığımız sabit içeriktir; kullanıcıdan gelen veri buraya girmez.

const BLOG_CATEGORIES = {
  'beyaz-esya': 'Beyaz eşya',
  'bakim-servis': 'Bakım ve servis',
  'ceyiz-rehberi': 'Çeyiz rehberi',
  'yerel-rehber': 'Yerel rehber',
};

const BLOG_POSTS = [
  {
    slug: 'buzdolabi-alirken-dikkat-edilmesi-gerekenler',
    category: 'beyaz-esya',
    title: 'Buzdolabı alırken dikkat edilmesi gerekenler',
    date: '2026-05-12',
    minutes: 4,
    image: '/images/foto/urun-buzdolabi.webp',
    excerpt: 'Kapasiteden enerji sınıfına, No-Frost teknolojisinden gürültü seviyesine kadar yeni buzdolabı alırken sorgulamanız gereken maddeler.',
    html: `
<h2>Kapasite</h2>
<p>Hane halkı sayınıza göre 1–2 kişilik evler için 300–400 litre, kalabalık aileler için 500 litre ve üzeri modeller genellikle daha rahat bir kullanım sağlar.</p>
<h2>Enerji sınıfı</h2>
<p>A veya B sınıfı ürünler uzun vadede elektrik faturanıza olumlu yansır. Günlük kapı açılma sıklığınızı da göz önünde bulundurun.</p>
<h2>No-Frost teknolojisi</h2>
<p>Buzlanmayı önleyen No-Frost sistemler, düzenli buz çözme zahmetini ortadan kaldırır ve gıdaların daha dengeli soğutulmasını sağlar.</p>
<h2>Gürültü seviyesi ve yerleşim</h2>
<p>Açık mutfaklarda düşük desibel değerine sahip modelleri tercih etmek günlük konforu artırır. Ürünün etrafında havalandırma için yeterli boşluk bırakılmasına dikkat edin.</p>
<p>Mağazalarımızda farklı marka ve kapasitedeki modelleri yerinde inceleyebilir, ihtiyacınıza en uygun seçeneği ekibimizle birlikte belirleyebilirsiniz.</p>`,
  },
  {
    slug: 'camasir-makinesi-enerji-sinifi-nasil-secilir',
    category: 'beyaz-esya',
    title: 'Çamaşır makinesi enerji sınıfı nasıl seçilir?',
    date: '2026-06-03',
    minutes: 3,
    image: '/images/foto/kat-beyaz-esya.webp',
    excerpt: 'Devir sayısı, kapasite ve enerji etiketi arasındaki dengeyi kurarak uzun vadede en ekonomik seçimi nasıl yaparsınız?',
    html: `
<h2>Enerji etiketini okumak</h2>
<p>Enerji etiketindeki sınıf, yıllık elektrik ve su tüketimini doğrudan gösterir. Sık çamaşır yıkayan haneler için üst sınıf modeller birkaç yıl içinde aradaki fiyat farkını telafi edebilir.</p>
<h2>Kapasite ve devir sayısı</h2>
<p>7–8 kg kapasite orta ölçekli aileler için idealdir. Yüksek devir (1200–1400) daha az nemli çamaşır bırakır ve kurutma süresini kısaltır.</p>
<h2>Programlar</h2>
<p>Kısa program, ekonomik program ve hassas yıkama seçenekleri günlük kullanımda pratiklik sağlar. İhtiyacınız olmayan fazla programlar için ekstra ücret ödemeyin.</p>
<p>Şubelerimizde enerji sınıfına göre karşılaştırmalı model önerileri için ekibimizden destek alabilirsiniz.</p>`,
  },
  {
    slug: 'beyaz-esyanin-omrunu-uzatan-bakim-onerileri',
    category: 'bakim-servis',
    title: 'Beyaz eşyanın ömrünü uzatan bakım önerileri',
    date: '2026-06-20',
    minutes: 5,
    image: '/images/foto/kat-kucuk-ev-aletleri.webp',
    excerpt: 'Düzenli temizlik ve doğru kullanım alışkanlıklarıyla beyaz eşyalarınızın ömrünü nasıl uzatabileceğinizi anlatıyoruz.',
    html: `
<h2>Buzdolabı bakımı</h2>
<p>Arka taraftaki radyatör ve fanların tozdan arındırılması, cihazın daha az enerjiyle daha verimli çalışmasını sağlar. Kapı contalarının düzenli kontrolü soğutma kaybını önler.</p>
<h2>Çamaşır makinesi bakımı</h2>
<p>Deterjan çekmecesinin ve kauçuk contanın düzenli temizliği küf oluşumunu engeller. Ayda bir boş, yüksek sıcaklıkta program çalıştırmak tamburu hijyenik tutar.</p>
<h2>Bulaşık makinesi bakımı</h2>
<p>Filtrelerin haftalık temizliği ve düzenli kireç çözücü kullanımı, hem yıkama performansını korur hem de arıza riskini azaltır.</p>
<p>Periyodik bakım için şubelerimizden randevu alabilirsiniz.</p>`,
  },
  {
    slug: 'yeni-eve-tasinirken-alinmasi-gereken-urunler',
    category: 'ceyiz-rehberi',
    title: 'Yeni eve taşınırken alınması gereken temel ürünler',
    date: '2026-07-08',
    minutes: 4,
    image: '/images/foto/kat-ceyiz.webp',
    excerpt: 'Yeni evinize taşınırken öncelik sırasına koymanız gereken beyaz eşya ve küçük ev aletlerinden oluşan pratik bir çeyiz rehberi.',
    html: `
<h2>Önce beyaz eşya</h2>
<p>Buzdolabı, çamaşır makinesi ve fırın günlük yaşamın vazgeçilmezleridir; taşınmadan önce bu üç kalemi netleştirmek işinizi kolaylaştırır.</p>
<h2>Küçük ev aletleri</h2>
<p>Kahve makinesi, blender ve ütü gibi sık kullanılan küçük ev aletlerini ihtiyaç sırasına göre listeleyin; bütçenizi bu önceliğe göre planlayın.</p>
<h2>Mutfak ve ev tekstili</h2>
<p>Nevresim takımı, havlu seti ve mutfak tekstili gibi ürünleri de çeyiz listenize eklemeyi unutmayın.</p>
<p>Listenizi <a href="/?tur=ceyiz#talep">çeyiz formuyla</a> gönderirseniz mağazamız tüm ürünler için tek seferde fiyat verir.</p>`,
  },
  {
    slug: 'mevsimsel-bakim-klima-ve-isitici',
    category: 'bakim-servis',
    title: 'Mevsimsel bakım: klima ve ısıtıcı',
    date: '2026-07-22',
    minutes: 3,
    image: '/images/foto/kat-ev-tekstili.webp',
    excerpt: 'Sezon geçişlerinde klima ve ısıtıcılarınızın bakımını yaptırmanın verim ve sağlık açısından neden önemli olduğunu anlatıyoruz.',
    html: `
<h2>Klima bakımı</h2>
<p>Yaz sezonu öncesinde filtre temizliği ve gaz kontrolü yaptırmak, hem enerji verimliliğini artırır hem de iç ortam hava kalitesini korur.</p>
<h2>Isıtıcı bakımı</h2>
<p>Kış öncesinde ısıtıcı ve soba gibi cihazların kontrolü, ani arızaların önüne geçer ve güvenli kullanım sağlar.</p>
<h2>Ne zaman randevu almalı?</h2>
<p>Sezon başlangıcından en az birkaç hafta önce randevu planlamak, yoğunluk nedeniyle bekleme sürelerini azaltır.</p>
<p>Mevsimsel bakım randevusu için şubelerimizi arayabilir veya <a href="/?tur=servis#talep">servis formunu</a> doldurabilirsiniz.</p>`,
  },
  {
    slug: 'bilecikte-ev-esyasi-alirken-nelere-dikkat-etmeli',
    category: 'yerel-rehber',
    title: "Bilecik'te ev eşyası alırken nelere dikkat etmeli?",
    date: '2026-07-01',
    minutes: 4,
    image: '/images/foto/hero-mutfak.webp',
    excerpt: 'Bilecik ve ilçelerinde beyaz eşya, televizyon veya çeyiz alışverişi planlıyorsanız yerinde inceleme, teslimat ve servis konusunda bilmeniz gerekenler.',
    html: `
<h2>Yerinde inceleme avantajı</h2>
<p>İnternetten fiyat karşılaştırması faydalı olsa da, buzdolabı veya çamaşır makinesi gibi uzun yıllar kullanacağınız ürünleri yerinde görüp incelemek yanlış seçim riskini azaltır. Bilecik Merkez, Bozüyük, Osmaneli, Gölpazarı ve Söğüt'teki mağazalarımızda modelleri çalışır halde görebilirsiniz.</p>
<h2>Teslimat ve kurulum bölgesi</h2>
<p>Satın aldığınız mağazanın bulunduğunuz ilçeye teslimat ve kurulum yapıp yapmadığını mutlaka sorun. Eltaş olarak Bilecik'in tüm ilçelerine ve çevre köylere teslimat ve ücretsiz kurulum hizmeti sunuyoruz.</p>
<h2>Servis ağı yakınlığı</h2>
<p>Arıza durumunda İstanbul veya Eskişehir'den servis beklemek yerine, yerel yetkili servis noktası olan bir mağazadan alışveriş yapmak çözüm süresini ciddi şekilde kısaltır.</p>
<h2>Ziyaret saatlerini planlayın</h2>
<p>Mağazalarımızın güncel çalışma saatlerini ve şu an açık olup olmadıklarını <a href="/#magazalar">Mağazalar</a> bölümünde görebilirsiniz.</p>`,
  },
];

// Eski "Kullanım kılavuzları" sayfasındaki marka videoları (YouTube araması)
const GUIDES = [
  { brand: 'Vestel', product: 'Çamaşır makinesi', title: 'İlk kurulum ve kullanım', desc: 'Nakliye vidalarının sökülmesi, su bağlantısı ve ilk yıkama.', url: 'https://www.youtube.com/results?search_query=Vestel+%C3%A7ama%C5%9F%C4%B1r+makinesi+kullan%C4%B1m' },
  { brand: 'Vestel', product: 'Buzdolabı', title: 'Verimli kullanım önerileri', desc: 'Sıcaklık ayarları, yerleşim ve enerji tasarrufu.', url: 'https://www.youtube.com/results?search_query=Vestel+buzdolab%C4%B1+kullan%C4%B1m' },
  { brand: 'Samsung', product: 'Çamaşır makinesi', title: 'Program rehberi', desc: 'EcoBubble ve hızlı yıkama programlarının doğru kullanımı.', url: 'https://www.youtube.com/results?search_query=Samsung+%C3%A7ama%C5%9F%C4%B1r+makinesi+program+rehberi' },
  { brand: 'Samsung', product: 'Smart TV', title: 'İlk kurulum', desc: 'Kanal arama, Wi-Fi bağlantısı ve uygulama kurulumu.', url: 'https://www.youtube.com/results?search_query=Samsung+smart+tv+kurulum' },
  { brand: 'Philips', product: 'Airfryer', title: 'Kullanım ve temizlik', desc: 'İlk kullanım öncesi hazırlık, pişirme süreleri ve temizlik.', url: 'https://www.youtube.com/results?search_query=Philips+airfryer+kullan%C4%B1m' },
  { brand: 'Uğur', product: 'Derin dondurucu', title: 'Yerleşim ve bakım', desc: 'Doğru yerleşim, buz çözme ve uzun ömür için bakım.', url: 'https://www.youtube.com/results?search_query=U%C4%9Fur+derin+dondurucu+kullan%C4%B1m' },
];

const BRANCH_INTROS = {
  merkez: "Gazipaşa Mahallesi'nde, şehir merkezinin kalbinde. Pazar günleri de açık olan tek mağazamız.",
  bozuyuk: "İsmet İnönü Caddesi üzerinde, Bozüyük'ün merkezinde.",
  osmaneli: "Camikebir Mahallesi'nde, Osmaneli merkezinde.",
  golpazari: 'Mareşal Fevzi Çakmak Caddesi üzerinde, Gölpazarı merkezinde.',
  sogut: "Ertuğrul Gazi Caddesi üzerinde, tarihi Söğüt'ün merkezinde.",
};

// Eski iletişim sayfasındaki sık sorulan sorular
const FAQ = [
  ['Ürünlerin kurulumu ücretli mi?', 'Buzdolabı, çamaşır makinesi, bulaşık makinesi gibi ürünlerde standart kurulum tüm şubelerimizde ücretsizdir. Kurulum, teslimatla aynı gün içinde planlanır.'],
  ['Teslimat ne kadar sürede yapılır?', 'Stokta bulunan ürünlerde teslimat genellikle aynı gün veya bir sonraki iş günü içinde tamamlanır. Yoğun dönemlerde güncel süre için şubenizle görüşün.'],
  ['Hangi bölgelere teslimat yapılıyor?', 'Bilecik Merkez, Bozüyük, Osmaneli, Gölpazarı, Söğüt ve çevre köylere düzenli teslimat yapıyoruz.'],
  ['Senetle taksit seçeneği var mı?', 'Evet. Kredi kartı limitinize takılmadan elden, senetle taksitli alışveriş yapabilirsiniz. Koşullar için şubelerimize uğrayın.'],
  ['Garanti süresi ne kadar?', 'Tüm ürünler ilgili markanın resmi distribütör garantisi kapsamındadır. Süre ürün kategorisine göre değişir; garanti belgeniz satış anında teslim edilir.'],
  ['Servis randevusu nasıl alınır?', 'Size en yakın şubeyi arayabilir ya da bu sayfadaki formdan "Servis veya arıza" seçerek talebinizi iletebilirsiniz. Ekibimiz sizi arayıp uygun günü belirler.'],
  ['Arızalı ürün değişimi nasıl yapılır?', 'Garanti kapsamındaki arızalarda önce yetkili servis değerlendirmesi yapılır. Değişim gerektiren durumlar, marka garanti şartlarına göre şubemiz aracılığıyla yürütülür.'],
  ['Kurulum sırasında eski ürünüm ne olacak?', 'İsterseniz teslimat ekibimiz kurulumla birlikte eski ürününüzün evden alınması konusunda bilgi verir. Ayrıntılar şubeye göre değişebilir.'],
  ['Şubeler arası ürün transferi mümkün mü?', 'Bir şubede bulunmayan ürünü başka bir şubemizden getirebiliriz. Stok durumu için bize ulaşın.'],
  ['Fatura veya garanti belgemi kaybettim, ne yapmalıyım?', 'Ad soyad, alış tarihi ve ürün bilgisiyle şubemize başvurun; kayıtlarımızdan belgelerinizin bir kopyasını düzenleriz.'],
];

module.exports = { BLOG_CATEGORIES, BLOG_POSTS, GUIDES, BRANCH_INTROS, FAQ };
