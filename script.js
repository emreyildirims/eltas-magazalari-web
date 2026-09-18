
const WEB3FORMS_ACCESS_KEY = "BURAYA_WEB3FORMS_ANAHTARINIZI_YAPISTIRIN";

async function sendViaWeb3Forms(form, subject) {
    if (!WEB3FORMS_ACCESS_KEY || WEB3FORMS_ACCESS_KEY.startsWith("BURAYA_")) {
        return { success: false, configured: false };
    }
    const formData = new FormData(form);
    formData.append("access_key", WEB3FORMS_ACCESS_KEY);
    formData.append("subject", subject);
    formData.append("from_name", "Eltaş Mağazaları Web Sitesi");
    try {
        const res = await fetch("https://api.web3forms.com/submit", {
            method: "POST",
            headers: { Accept: "application/json" },
            body: formData
        });
        const data = await res.json();
        return { success: !!data.success, configured: true };
    } catch (err) {
        return { success: false, configured: true };
    }
}

function showFormAlert(form, type, text) {
    const existing = form.parentNode.querySelector(".form-alert");
    if (existing) existing.remove();
    const el = document.createElement("div");
    el.className = "form-alert " + (type === "success" ? "success-message" : "form-error-message");
    el.setAttribute("role", "alert");
    el.textContent = text;
    form.parentNode.insertBefore(el, form);
    if (type === "success") setTimeout(() => el.remove(), 6000);
}

const Navigation = (() => {
    const mobileMenuBtn = document.getElementById('mobile-menu');
    const navList = document.getElementById('nav-list');
    const navLinks = document.querySelectorAll('#nav-list li a');

    const init = () => {
        if (mobileMenuBtn) {
            mobileMenuBtn.addEventListener('click', toggleMenu);
        }
        navLinks.forEach(link => {
            link.addEventListener('click', closeMenu);
        });
    };

    const toggleMenu = () => {
        navList?.classList.toggle('active');
        mobileMenuBtn?.setAttribute('aria-expanded', 
            navList?.classList.contains('active') ? 'true' : 'false');
    };

    const closeMenu = () => {
        if (window.innerWidth <= 768) {
            navList?.classList.remove('active');
            mobileMenuBtn?.setAttribute('aria-expanded', 'false');
        }
    };

    return { init };
})();

const Services = (() => {
    const servicesData = [
        {
            icon: '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>',
            title: "Ücretsiz Kurulum",
            desc: "Yetkili ekiplerimizce tüm ilçelere."
        },
        {
            icon: '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>',
            title: "Teknik Servis",
            desc: "Satış sonrası güvenilir destek."
        },
        {
            icon: '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>',
            title: "Garanti Desteği",
            desc: "Resmi distribütör garantisi."
        },
        {
            icon: '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>',
            title: "Hızlı Teslimat",
            desc: "Bekletmeden kapınıza teslim."
        }
    ];

    const init = () => {
        const container = document.getElementById("services-container");
        if (container) {
            renderServices(container);
        }
    };

    const renderServices = (container) => {
        container.innerHTML = servicesData.map(service => `
            <div class="service-card">
                <div class="service-icon">${service.icon}</div>
                <h3>${service.title}</h3>
                <p>${service.desc}</p>
            </div>
        `).join('');
    };

    return { init };
})();

const Blog = (() => {
    const blogData = [
        {
            id: 1,
            category: "Beyaz Eşya",
            tags: ["Buzdolabı", "Enerji Sınıfı"],
            icon: "❄️",
            title: "Buzdolabı Alırken Dikkat Edilmesi Gerekenler",
            date: "12 Mayıs 2026",
            readTime: "4 dk okuma",
            excerpt: "Kapasiteden enerji sınıfına, No-Frost teknolojisinden gürültü seviyesine kadar yeni buzdolabı alırken sorgulamanız gereken maddeler.",
            content: `
                <h3>Kapasite</h3>
                <p>Hane halkı sayınıza göre 1-2 kişilik evler için 300-400 litre, kalabalık aileler için 500 litre ve üzeri modeller genellikle daha rahat bir kullanım sağlar.</p>
                <h3>Enerji Sınıfı</h3>
                <p>A veya B sınıfı ürünler uzun vadede elektrik faturanıza olumlu yansır. Günlük kapı açılma sıklığınızı da göz önünde bulundurun.</p>
                <h3>No-Frost Teknolojisi</h3>
                <p>Buzlanmayı önleyen No-Frost sistemler, düzenli buz çözme zahmetini ortadan kaldırır ve gıdaların daha dengeli soğutulmasını sağlar.</p>
                <h3>Gürültü Seviyesi ve Yerleşim</h3>
                <p>Açık mutfak konseptlerinde düşük desibel değerine sahip modelleri tercih etmek günlük konforu artırır. Ürünün etrafında havalandırma için yeterli boşluk bırakılmasına dikkat edin.</p>
                <p>Mağazalarımızda farklı marka ve kapasitedeki modelleri yerinde inceleyebilir, ihtiyacınıza en uygun seçeneği uzman ekibimizle birlikte belirleyebilirsiniz.</p>
            `
        },
        {
            id: 2,
            category: "Beyaz Eşya",
            tags: ["Çamaşır Makinesi", "Enerji Sınıfı"],
            icon: "🌀",
            title: "Çamaşır Makinesi Enerji Sınıfı Nasıl Seçilir?",
            date: "3 Haziran 2026",
            readTime: "3 dk okuma",
            excerpt: "Devir sayısı, kapasite ve enerji etiketi arasındaki dengeyi kurarak uzun vadede en ekonomik seçimi nasıl yaparsınız?",
            content: `
                <h3>Enerji Etiketini Okumak</h3>
                <p>Enerji etiketindeki sınıf, yıllık elektrik ve su tüketimini doğrudan gösterir. Sık çamaşır yıkayan haneler için üst sınıf modeller birkaç yıl içinde aradaki fiyat farkını telafi edebilir.</p>
                <h3>Kapasite ve Devir Sayısı</h3>
                <p>7-8 kg kapasite orta ölçekli aileler için idealdir. Yüksek devir (1200-1400) daha az nemli çamaşır bırakır ve kurutma süresini kısaltır.</p>
                <h3>Programlar</h3>
                <p>Kısa program, ekonomik program ve hassas yıkama seçenekleri günlük kullanımda pratiklik sağlar. İhtiyacınız olmayan fazla programlar için ekstra ücret ödemeyin.</p>
                <p>Şubelerimizde enerji sınıfına göre karşılaştırmalı model önerileri için ekibimizden destek alabilirsiniz.</p>
            `
        },
        {
            id: 3,
            category: "Bakım & Servis",
            tags: ["Bakım", "Beyaz Eşya"],
            icon: "🛠️",
            title: "Beyaz Eşyanın Ömrünü Uzatan Bakım Önerileri",
            date: "20 Haziran 2026",
            readTime: "5 dk okuma",
            excerpt: "Düzenli temizlik ve doğru kullanım alışkanlıklarıyla beyaz eşyalarınızın ömrünü nasıl uzatabileceğinizi anlatıyoruz.",
            content: `
                <h3>Buzdolabı Bakımı</h3>
                <p>Arka tarafındaki radyatör ve fanların tozdan arındırılması, cihazın daha az enerjiyle daha verimli çalışmasını sağlar. Kapı contalarının düzenli kontrolü soğutma kaybını önler.</p>
                <h3>Çamaşır Makinesi Bakımı</h3>
                <p>Deterjan çekmecesinin ve kauçuk contanın düzenli temizliği küf oluşumunu engeller. Ayda bir boş yüksek sıcaklık programı çalıştırmak tamburu hijyenik tutar.</p>
                <h3>Bulaşık Makinesi Bakımı</h3>
                <p>Filtrelerin haftalık temizliği ve düzenli kireç çözücü kullanımı, hem yıkama performansını korur hem de arıza riskini azaltır.</p>
                <p>Yetkili servis ekibimiz, periyodik bakım konusunda şubelerimizden randevu alarak size destek olabilir.</p>
            `
        },
        {
            id: 4,
            category: "Çeyiz Rehberi",
            tags: ["Çeyiz", "Yeni Ev"],
            icon: "🏠",
            title: "Yeni Eve Taşınırken Alınması Gereken Temel Ürünler",
            date: "8 Temmuz 2026",
            readTime: "4 dk okuma",
            excerpt: "Yeni evinize taşınırken öncelik sırasına koymanız gereken beyaz eşya ve küçük ev aletlerinden oluşan pratik bir çeyiz rehberi.",
            content: `
                <h3>Önce Beyaz Eşya</h3>
                <p>Buzdolabı, çamaşır makinesi ve fırın günlük yaşamın vazgeçilmezleridir; taşınma öncesinde bu üç kalemi netleştirmek işinizi kolaylaştırır.</p>
                <h3>Küçük Ev Aletleri</h3>
                <p>Kahve makinesi, blender ve ütü gibi sık kullanılan küçük ev aletlerini ihtiyaç sırasına göre listeleyin; bütçenizi bu önceliğe göre planlayın.</p>
                <h3>Mutfak ve Ev Tekstili</h3>
                <p>Nevresim takımı, havlu seti ve mutfak tekstili gibi ürünleri de çeyiz listenize eklemeyi unutmayın.</p>
                <p>Mağazalarımızdaki çeyiz danışmanlarımız, bütçenize uygun paket önerileriyle size yol gösterebilir.</p>
            `
        },
        {
            id: 5,
            category: "Bakım & Servis",
            tags: ["Klima", "Isıtıcı", "Mevsimsel"],
            icon: "☀️",
            title: "Mevsimsel Bakım: Klima ve Isıtıcı Bakımı",
            date: "22 Temmuz 2026",
            readTime: "3 dk okuma",
            excerpt: "Sezon geçişlerinde klima ve ısıtıcı cihazlarınızın bakımını yaptırmanın verim ve sağlık açısından neden önemli olduğunu anlatıyoruz.",
            content: `
                <h3>Klima Bakımı</h3>
                <p>Yaz sezonu öncesinde filtre temizliği ve gaz kontrolü yaptırmak, hem enerji verimliliğini artırır hem de iç ortam hava kalitesini korur.</p>
                <h3>Isıtıcı Bakımı</h3>
                <p>Kış öncesinde ısıtıcı ve soba gibi cihazların kontrolü, ani arızaların önüne geçer ve güvenli kullanım sağlar.</p>
                <h3>Ne Zaman Randevu Almalı?</h3>
                <p>Sezon başlangıcından en az birkaç hafta önce randevu planlamak, yoğunluk nedeniyle bekleme sürelerini azaltır.</p>
                <p>Mevsimsel bakım randevusu için şubelerimizi arayabilir veya iletişim formumuzu doldurabilirsiniz.</p>
            `
        },
        {
            id: 6,
            category: "Yerel Rehber",
            tags: ["Bilecik", "Alışveriş Rehberi"],
            icon: "📍",
            title: "Bilecik'te Ev Eşyası Alırken Nelere Dikkat Etmeli?",
            date: "1 Temmuz 2026",
            readTime: "4 dk okuma",
            excerpt: "Bilecik ve ilçelerinde beyaz eşya, televizyon veya çeyiz alışverişi planlıyorsanız yerinde inceleme, teslimat ve servis konusunda bilmeniz gerekenler.",
            content: `
                <h3>Yerinde İnceleme Avantajı</h3>
                <p>İnternetten fiyat karşılaştırması faydalı olsa da, buzdolabı veya çamaşır makinesi gibi uzun yıllar kullanacağınız ürünleri yerinde görüp incelemek yanlış seçim riskini azaltır. Bilecik Merkez, Bozüyük, Osmaneli, Gölpazarı ve Söğüt'teki mağazalarımızda tüm modelleri çalışır halde görebilirsiniz.</p>
                <h3>Teslimat ve Kurulum Bölgesi</h3>
                <p>Satın aldığınız mağazanın bulunduğunuz ilçeye teslimat ve kurulum yapıp yapmadığını mutlaka sorun. Eltaş olarak Bilecik'in tüm ilçelerine ve çevre köylere teslimat ve ücretsiz kurulum hizmeti sunuyoruz.</p>
                <h3>Servis Ağı Yakınlığı</h3>
                <p>Arıza durumunda İstanbul veya Eskişehir'den servis beklemek yerine, yerel yetkili servis noktası olan bir mağazadan alışveriş yapmak çözüm süresini ciddi şekilde kısaltır.</p>
                <h3>Ziyaret Saatlerini Planlayın</h3>
                <p>Merkez mağazamız pazar günleri 12:00 - 18:00 saatleri arasında açıktır; diğer şubelerimiz pazar günleri kapalıdır. Hafta içi ve cumartesi günleri tüm şubelerimiz gün boyu hizmet verir.</p>
                <p>Şubelerimizin adres ve çalışma saatlerine <a href="index.html#subelerimiz">Şubelerimiz</a> bölümünden ulaşabilirsiniz.</p>
            `
        }
    ];

    let activeFilter = 'Tümü';

    const init = () => {
        const container = document.getElementById('blog-container');
        const filterContainer = document.getElementById('blog-filters');

        if (container && filterContainer) {
            renderFilters(filterContainer);
            renderCards(container, activeFilter);
        }

        const closeBtn = document.getElementById('blog-modal-close');
        const modal = document.getElementById('blog-modal');

        if (closeBtn) {
            closeBtn.addEventListener('click', closeModal);
        }
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeModal();
            });
        }
    };

    const renderFilters = (container) => {
        const categories = ['Tümü', ...new Set(blogData.map(p => p.category))];

        container.innerHTML = categories.map(cat => `
            <button class="filter-btn ${cat === activeFilter ? 'active' : ''}" data-filter="${cat}">
                ${cat}
            </button>
        `).join('');

        container.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                activeFilter = e.target.dataset.filter;
                container.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                renderCards(document.getElementById('blog-container'), activeFilter);
            });
        });
    };

    const applyTagFilter = (tag) => {
        activeFilter = tag;
        const filterContainer = document.getElementById('blog-filters');
        filterContainer.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        renderCards(document.getElementById('blog-container'), activeFilter);
        document.getElementById('blog-container').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const renderCards = (container, filter) => {
        const filtered = filter === 'Tümü'
            ? blogData
            : blogData.filter(p => p.category === filter || p.tags.includes(filter));

        container.innerHTML = filtered.map(post => `
            <article class="blog-card">
                <div class="blog-image">${post.icon}</div>
                <div class="blog-info">
                    <div class="blog-category">${post.category}</div>
                    <h3 class="blog-title">${post.title}</h3>
                    <p class="blog-excerpt">${post.excerpt}</p>
                    <div class="blog-tags">
                        ${post.tags.map(tag => `<button class="blog-tag" data-tag="${tag}">${tag}</button>`).join('')}
                    </div>
                    <div class="blog-meta">${post.date} · ${post.readTime}</div>
                    <button class="blog-readmore" data-id="${post.id}">Devamını Oku →</button>
                </div>
            </article>
        `).join('');

        container.querySelectorAll('.blog-readmore').forEach(btn => {
            btn.addEventListener('click', (e) => openModal(Number(e.target.dataset.id)));
        });

        container.querySelectorAll('.blog-tag').forEach(btn => {
            btn.addEventListener('click', (e) => applyTagFilter(e.target.dataset.tag));
        });
    };

    const openModal = (postId) => {
        const post = blogData.find(p => p.id === postId);
        if (!post) return;

        const modal = document.getElementById('blog-modal');
        const modalBody = document.getElementById('blog-modal-body');

        if (modal && modalBody) {
            modalBody.innerHTML = `
                <div class="blog-modal-content">
                    <div class="blog-category">${post.category}</div>
                    <h2>${post.title}</h2>
                    <div class="blog-modal-meta">${post.date} · ${post.readTime}</div>
                    ${post.content}
                </div>
            `;
            modal.classList.add('active');
        }
    };

    const closeModal = () => {
        const modal = document.getElementById('blog-modal');
        if (modal) modal.classList.remove('active');
    };

    return { init, openModal, closeModal };
})();

const Guides = (() => {
    const guidesData = [
        {
            brand: "Vestel",
            category: "Çamaşır Makinesi",
            title: "Vestel Çamaşır Makinesi İlk Kurulum ve Kullanım",
            desc: "Nakliye vidalarının sökülmesi, su bağlantısı ve ilk yıkama adımları.",
            videoId: "",
            channelUrl: "https://www.youtube.com/results?search_query=Vestel+%C3%A7ama%C5%9F%C4%B1r+makinesi+kullan%C4%B1m"
        },
        {
            brand: "Vestel",
            category: "Buzdolabı",
            title: "Vestel Buzdolabı Verimli Kullanım Önerileri",
            desc: "Sıcaklık ayarları, yerleşim ve enerji tasarrufu ipuçları.",
            videoId: "",
            channelUrl: "https://www.youtube.com/results?search_query=Vestel+buzdolab%C4%B1+kullan%C4%B1m"
        },
        {
            brand: "Samsung",
            category: "Çamaşır Makinesi",
            title: "Samsung Çamaşır Makinesi Program Rehberi",
            desc: "EcoBubble ve hızlı yıkama programlarının doğru kullanımı.",
            videoId: "",
            channelUrl: "https://www.youtube.com/results?search_query=Samsung+%C3%A7ama%C5%9F%C4%B1r+makinesi+program+rehberi"
        },
        {
            brand: "Samsung",
            category: "Televizyon",
            title: "Samsung Smart TV İlk Kurulum",
            desc: "Kanal arama, Wi-Fi bağlantısı ve uygulama kurulumu adımları.",
            videoId: "",
            channelUrl: "https://www.youtube.com/results?search_query=Samsung+smart+tv+kurulum"
        },
        {
            brand: "Philips",
            category: "Küçük Ev Aletleri",
            title: "Philips Airfryer Kullanım ve Temizlik",
            desc: "İlk kullanım öncesi hazırlık, pişirme süreleri ve temizlik önerileri.",
            videoId: "",
            channelUrl: "https://www.youtube.com/results?search_query=Philips+airfryer+kullan%C4%B1m"
        },
        {
            brand: "Uğur",
            category: "Derin Dondurucu",
            title: "Uğur Derin Dondurucu Yerleşim ve Bakım",
            desc: "Doğru yerleşim, buz çözme ve uzun ömür için bakım adımları.",
            videoId: "",
            channelUrl: "https://www.youtube.com/results?search_query=U%C4%9Fur+derin+dondurucu+kullan%C4%B1m"
        }
    ];

    let activeFilter = 'Tümü';

    const init = () => {
        const container = document.getElementById('guides-container');
        const filterContainer = document.getElementById('guide-filters');
        if (!container || !filterContainer) return;
        renderFilters(filterContainer);
        renderGuides(container, activeFilter);
    };

    const renderFilters = (container) => {
        const brands = ['Tümü', ...new Set(guidesData.map(g => g.brand))];
        container.innerHTML = brands.map(b => `
            <button class="filter-btn ${b === activeFilter ? 'active' : ''}" data-filter="${b}">${b}</button>
        `).join('');

        container.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                activeFilter = e.target.dataset.filter;
                container.querySelectorAll('.filter-btn').forEach(x => x.classList.remove('active'));
                e.target.classList.add('active');
                renderGuides(document.getElementById('guides-container'), activeFilter);
            });
        });
    };

    const renderGuides = (container, filter) => {
        const filtered = filter === 'Tümü' ? guidesData : guidesData.filter(g => g.brand === filter);

        container.innerHTML = filtered.map(guide => `
            <article class="guide-card">
                <div class="video-embed">
                    ${guide.videoId
                        ? `<iframe src="https://www.youtube-nocookie.com/embed/${guide.videoId}" title="${guide.title}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
                        : `<a class="video-placeholder" href="${guide.channelUrl}" target="_blank" rel="noopener" aria-label="${guide.brand} resmi videolarını YouTube'da izleyin">
                               <span class="video-play-icon">▶</span>
                               <span>Resmi videoyu YouTube'da izle</span>
                           </a>`
                    }
                </div>
                <div class="guide-info">
                    <div class="blog-category">${guide.brand} · ${guide.category}</div>
                    <h3 class="blog-title">${guide.title}</h3>
                    <p class="blog-excerpt">${guide.desc}</p>
                </div>
            </article>
        `).join('');
    };

    return { init };
})();

const EnergyCalculator = (() => {
    const deviceProfiles = {
        buzdolabi: { label: "Buzdolabı", old: 450, new: 150 },
        camasir:   { label: "Çamaşır Makinesi", old: 220, new: 120 },
        bulasik:   { label: "Bulaşık Makinesi", old: 300, new: 190 },
        klima:     { label: "Klima", old: 900, new: 500 },
        derin:     { label: "Derin Dondurucu", old: 400, new: 180 }
    };

    const init = () => {
        const form = document.getElementById('energyCalcForm');
        if (!form) return;

        const deviceSelect = document.getElementById('calc-device');
        updateHint(deviceSelect.value);
        deviceSelect.addEventListener('change', (e) => updateHint(e.target.value));
        form.addEventListener('submit', calculate);
    };

    const updateHint = (device) => {
        const hint = document.getElementById('calc-old-hint');
        const profile = deviceProfiles[device];
        if (hint && profile) {
            hint.textContent = `Bilmiyorsanız boş bırakın; tipik eski bir ${profile.label.toLowerCase()} için ~${profile.old} kWh varsayılır.`;
        }
    };

    const formatTL = (value) => value.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' TL';

    const calculate = (e) => {
        e.preventDefault();
        const device = document.getElementById('calc-device').value;
        const profile = deviceProfiles[device];
        const oldInput = parseFloat(document.getElementById('calc-old').value);
        const price = parseFloat(document.getElementById('calc-price').value);

        if (!profile || isNaN(price) || price <= 0) return;

        const oldKwh = (!isNaN(oldInput) && oldInput > 0) ? oldInput : profile.old;
        const newKwh = Math.min(profile.new, oldKwh) === oldKwh
            ? oldKwh * (profile.new / profile.old)
            : profile.new;

        const oldCost = oldKwh * price;
        const newCost = newKwh * price;
        const saving = Math.max(0, oldCost - newCost);
        const percent = oldCost > 0 ? Math.round((saving / oldCost) * 100) : 0;

        document.getElementById('calc-old-cost').textContent = formatTL(oldCost);
        document.getElementById('calc-new-cost').textContent = formatTL(newCost);
        document.getElementById('calc-saving').textContent = `${formatTL(saving)} (%${percent})`;
        document.getElementById('calc-note').textContent =
            `${profile.label} için hesaplama: eski cihaz ~${Math.round(oldKwh)} kWh/yıl, yeni A+++ model ~${Math.round(newKwh)} kWh/yıl varsayımıyla yapılmıştır.`;
        document.getElementById('calc-result').hidden = false;
    };

    return { init };
})();

const Newsletter = (() => {
    const init = () => {
        const form = document.getElementById('newsletterForm');
        if (!form) return;
        form.addEventListener('submit', handleSubmit);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const form = e.target;
        const input = form.querySelector('input[type="email"]');
        const email = input.value.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        input.classList.remove('error');
        if (!emailRegex.test(email)) {
            input.classList.add('error');
            return;
        }

        const btn = form.querySelector('button[type="submit"]');
        const originalText = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Gönderiliyor...'; }

        const result = await sendViaWeb3Forms(form, 'Eltaş Web Sitesi — Yeni Bülten Kaydı');

        if (btn) { btn.disabled = false; btn.textContent = originalText; }

        if (result.success) {
            showFormAlert(form, 'success', '✓ Kaydınız alındı! Kampanya ve yeniliklerden sizi haberdar edeceğiz.');
            form.reset();
        } else if (!result.configured) {
            showFormAlert(form, 'error', 'Kayıt sistemi henüz aktif değil. Lütfen daha sonra tekrar deneyin.');
        } else {
            showFormAlert(form, 'error', 'Kayıt gönderilemedi. Lütfen tekrar deneyin.');
        }
    };

    return { init };
})();

const Forms = (() => {
    const init = () => {
        const quoteForm = document.getElementById("quoteForm");
        if (quoteForm) {
            quoteForm.addEventListener("submit", handleSubmit);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const form = e.target;
        
        if (validateForm(form)) {
            submitForm(form);
        }
    };

    const validateForm = (form) => {
        let isValid = true;
        const inputs = form.querySelectorAll('input, textarea');

        inputs.forEach(input => {
            input.classList.remove('error');
            
            if (!input.value.trim()) {
                input.classList.add('error');
                isValid = false;
            }

            if (input.type === 'tel' && input.value.trim()) {
                const phoneRegex = /^[0-9]{10,}$/;
                if (!phoneRegex.test(input.value.replace(/\D/g, ''))) {
                    input.classList.add('error');
                    isValid = false;
                }
            }
        });

        return isValid;
    };

    const submitForm = async (form) => {
        const btn = form.querySelector('button[type="submit"]');
        const originalText = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Gönderiliyor...'; }

        const result = await sendViaWeb3Forms(form, 'Eltaş Web Sitesi — Yeni İletişim Mesajı');

        if (btn) { btn.disabled = false; btn.textContent = originalText; }

        if (result.success) {
            showFormAlert(form, 'success', '✓ Mesajınız başarıyla gönderildi. En kısa sürede size dönüş yapacağız.');
            form.reset();
        } else if (!result.configured) {
            showFormAlert(form, 'error', 'Form henüz aktif değil. Lütfen telefon veya WhatsApp ile ulaşın.');
        } else {
            showFormAlert(form, 'error', 'Mesaj gönderilemedi. Lütfen telefon (+90 546 228 23 45) veya WhatsApp ile ulaşın.');
        }
    };

    return { init };
})();

const ScrollReveal = (() => {
    const init = () => {
        window.addEventListener("scroll", reveal);
        reveal();
    };

    const reveal = () => {
        document.querySelectorAll(".reveal").forEach(element => {
            const windowHeight = window.innerHeight;
            const elementTop = element.getBoundingClientRect().top;
            const elementVisible = 100;

            if (elementTop < windowHeight - elementVisible) {
                element.classList.add("active");
            }
        });
    };

    return { init };
})();

const WhatsAppFloat = (() => {
    const init = () => {
        if (document.querySelector('.whatsapp-float')) return;

        const button = document.createElement('a');
        button.className = 'whatsapp-float';
        button.href = 'https://wa.me/905462282345';
        button.target = '_blank';
        button.rel = 'noopener';
        button.setAttribute('aria-label', "Bize WhatsApp'tan Ulaşın");
        button.innerHTML = `
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16.04 3C8.87 3 3.05 8.8 3.05 15.95c0 2.28.6 4.51 1.73 6.48L3 29l6.73-1.76a12.9 12.9 0 0 0 6.3 1.62h.01c7.16 0 12.98-5.8 12.98-12.95C29.02 8.8 23.2 3 16.04 3Zm0 23.67h-.01a10.75 10.75 0 0 1-5.48-1.5l-.39-.23-3.99 1.04 1.07-3.88-.25-.4a10.68 10.68 0 0 1-1.65-5.75c0-5.93 4.84-10.76 10.79-10.76 2.88 0 5.59 1.12 7.63 3.16a10.68 10.68 0 0 1 3.16 7.6c0 5.93-4.84 10.72-10.88 10.72Zm5.92-8.02c-.32-.16-1.9-.94-2.2-1.05-.29-.1-.5-.16-.72.16-.21.32-.83 1.05-1.02 1.27-.19.21-.38.24-.7.08-.32-.16-1.36-.5-2.59-1.59-.96-.85-1.6-1.9-1.79-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.38.48-.57.16-.19.21-.32.32-.54.11-.21.05-.4-.03-.57-.08-.16-.72-1.73-.99-2.37-.26-.62-.53-.54-.72-.55h-.62c-.21 0-.56.08-.85.4-.29.32-1.12 1.1-1.12 2.68 0 1.58 1.15 3.1 1.31 3.31.16.21 2.26 3.45 5.48 4.84.77.33 1.37.53 1.84.68.77.24 1.47.21 2.02.13.62-.09 1.9-.78 2.17-1.53.27-.75.27-1.39.19-1.53-.08-.13-.29-.21-.62-.38Z"/></svg>
            <span>Bize WhatsApp'tan Ulaşın</span>
        `;

        document.body.appendChild(button);
    };

    return { init };
})();

document.addEventListener('DOMContentLoaded', () => {
    Navigation.init();
    Services.init();
    Blog.init();
    Guides.init();
    EnergyCalculator.init();
    Newsletter.init();
    Forms.init();
    ScrollReveal.init();
    WhatsAppFloat.init();
});
