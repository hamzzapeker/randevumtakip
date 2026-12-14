// Tanıtım sitesi metinleri — Türkçe (varsayılan dil).
// Yeni bir metin eklerken aynı anahtarı en.js dosyasına da ekle.

const tr = {
  meta: {
    lang: 'tr',
    locale: 'tr-TR',
    title: 'RandevumTakip – Online randevu sistemi',
    description:
      'Berber, kuaför, güzellik salonu ve randevuyla çalışan her işletme için online randevu sayfası ve yönetim paneli.',
  },

  header: {
    nav: [
      { href: '#sektorler', label: 'Kimler için' },
      { href: '#nasil-calisir', label: 'Nasıl çalışır' },
      { href: '#ozellikler', label: 'Özellikler' },
      { href: '#sorular', label: 'Sorular' },
    ],
    mainMenu: 'Ana menü',
    mobileMenu: 'Mobil menü',
    openMenu: 'Menüyü aç',
    closeMenu: 'Menüyü kapat',
    panel: 'Panele gir',
    apply: 'Başvur',
    language: 'Dil',
    theme: 'Tema',
    toDark: 'Karanlık temaya geç',
    toLight: 'Açık temaya geç',
    light: 'Açık',
    dark: 'Karanlık',
  },

  hero: {
    pill: 'Berberden diyetisyene, saatle çalışan herkes için',
    title: 'Telefon susar, takvim dolar.',
    lead:
      'Müşterilerin boş saatleri kendi telefonundan görür ve randevusunu kendisi alır. Sen makası bırakmadan bütün günü panelinden yönetirsin.',
    primary: 'Başvuru bırak',
  },

  // Hero'daki tanıtım filmi (sessiz, döngüde)
  heroVideo: {
    label: 'RandevumTakip tanıtım filmi',
    soundOn: 'Sesi aç',
    soundOff: 'Sesi kapat',
    play: 'Tanıtım filmini oynat',
    pause: 'Tanıtım filmini duraklat',
    languageTag: '',
    languageNote: '',
  },

  // "Nasıl çalışır?" bölümündeki kullanım videosu
  usageVideo: {
    title: 'Nasıl çalışır?',
    lead: 'Üç dakikalık turda müşterinin randevu almasını ve senin panelini adım adım izle.',
    label: 'RandevumTakip kullanım videosu',
    play: 'Kullanım videosunu oynat',
    duration: '3 dk 15 sn',
    chaptersTitle: 'Bölümler',
    chaptersHint: 'Bir bölüme dokun, video oradan başlasın.',
    subtitles: 'Altyazı',
    subtitlesOn: 'Açık',
    subtitlesOff: 'Kapalı',
    subtitleLabel: 'Türkçe',
    languageTag: '',
    languageNote: '',
    chapters: [
      'Açılış',
      'Müşteri randevuyu nasıl alır',
      'Panele giriş',
      'Genel bakış',
      'Randevular: görüntüle, ekle, ertele, iptal et',
      'Müşteriler ve müşteri kartı',
      'Hizmet ekleme ve düzenleme',
      'Personel, program ve izinler',
      'Çalışma saatleri ve tatil günleri',
      'İşletme ayarları ve bildirimler',
      'Kapanış',
    ],
  },

  band: {
    title: 'Saatle, sırayla, randevuyla çalışan işletmeler',
    marqueeAria: 'Sektörler',
    facts: [
      'İlk kurulum birlikte',
      'Her cihazda açılır',
      'Sorunda arayabileceğin bir numara',
    ],
  },

  sectors: [
    'Berber',
    'Kuaför',
    'Güzellik merkezi',
    'Tırnak ve kirpik',
    'Cilt bakımı',
    'Spa ve masaj',
    'Diyetisyen',
    'Psikolog',
    'Fizyoterapi',
    'Diş kliniği',
    'Veteriner',
    'Kişisel antrenör',
    'Pilates stüdyosu',
    'Dövme stüdyosu',
    'Oto yıkama',
    'Fotoğraf stüdyosu',
    'Özel ders',
    'Danışmanlık',
  ],

  pains: {
    title: 'Kağıt deftere veda',
    lead: 'Defterle çalışan işletmelerde her gün aynı dört şey yaşanır. Hepsinin bir karşılığı var.',
    items: [
      {
        icon: 'phone',
        pain: 'Müşteri ararken elin başka bir müşteride',
        fix: 'Arayıp saat soran yerine boş saati kendisi seçen müşteri. Telefonun sesi kısılır.',
      },
      {
        icon: 'bell',
        pain: 'Verilen saat unutuluyor, koltuk boş bekliyor',
        fix: 'Randevudan birkaç saat önce giden kısa bir mesaj, unutanı yola çıkarır.',
      },
      {
        icon: 'note',
        pain: 'Aynı saate iki isim yazılıyor',
        fix: 'Dolan saat listeden düşer; ikinci kişi o saati hiç göremez.',
      },
      {
        icon: 'users',
        pain: 'Kim, ne zaman, ne yaptırdı? Hatırlayan yok',
        fix: 'Her müşterinin geçmiş randevuları ve senin notların tek bir kartta.',
      },
    ],
  },

  notebook: {
    day: 'Perşembe',
    lines: [
      { text: '10:00 Emre - saç' },
      { text: '10:00 Mert sakal', struck: true },
      { text: '↳ aynı saat?!', note: true },
      { text: '11:30 Can ????' },
      { text: '13:00 Burak', struck: true },
      { text: '14:00 Ali tel: 0532…' },
      { text: 'gelmedi, aramadı', note: true },
    ],
    badge: 'Çakışma yok',
    screen: [
      { time: '10:00', text: 'Emre, saç kesimi' },
      { time: '10:30', text: 'Mert, sakal' },
      { time: '11:30', text: 'Can, kesim ve sakal' },
      { time: '14:00', text: 'Ali, saç kesimi' },
    ],
  },

  showcase: {
    customer: {
      for: 'Müşterinin gördüğü',
      title: 'Bağlantıya dokun, saati seç, bitti',
      text:
        'İşletmenin kendi adresi olur. Instagram biyografine, harita kaydına ya da kartvizitine eklersin; müşteri oradan gelir.',
      checks: [
        'Sadece gerçekten boş olan saatler listelenir',
        'Numarasına gelen kodla giriş',
        'Randevusunu kendisi takip eder, gerekirse iptal eder',
      ],
    },
    owner: {
      for: 'Senin gördüğün',
      title: 'Bütün ekibin günü tek ekranda',
      text:
        'Kim hangi saatte dolu, kim boş; bir bakışta görürsün. Mesajlar zamanı gelince kendiliğinden gider.',
      checks: [
        'Çalışan başına saat, izin ve hizmet ayarı',
        'Onay, hatırlatma ve değişiklik mesajları',
        'Müşteri geçmişi ve sana özel notlar',
      ],
    },
  },

  mini: {
    initials: 'LT',
    businessName: 'Lale Tırnak Stüdyosu',
    sample: 'Örnek işletme',
    chips: ['Kalıcı oje', 'Protez', 'Bakım'],
    cta: 'Bu saati al',
  },

  staffCalendar: {
    day: 'Salı',
    staff: [
      {
        name: 'Deniz',
        tone: 'green',
        blocks: [
          { label: 'Röfle', top: 0, height: 3 },
          { label: 'Kesim', top: 4, height: 1 },
        ],
      },
      {
        name: 'Ece',
        tone: 'sun',
        blocks: [
          { label: 'Kaş', top: 0, height: 1 },
          { label: 'Ağda', top: 2, height: 2 },
          { label: 'Cilt bakımı', top: 5, height: 2 },
        ],
      },
      {
        name: 'Kaan',
        tone: 'ink',
        blocks: [
          { label: 'Sakal', top: 1, height: 1 },
          { label: 'Perma', top: 3, height: 3 },
        ],
      },
    ],
    toastTitle: 'Mesaj gitti',
    toastText: 'Ece’nin 16:00 müşterisine hatırlatma',
  },

  features: {
    title: 'Panelde seni neler bekliyor',
    lead: 'Gün içinde lazım olan her şey; hepsi telefondan da açılır.',
    tablistAria: 'Özellik grupları',
    groups: [
      {
        key: 'booking',
        label: 'Randevu',
        items: [
          { icon: 'link', title: 'Kendi randevu adresin', text: 'Sana ait bir internet adresi. Paylaştığın her yerden müşteri gelir, saatini kendisi seçer.' },
          { icon: 'user', title: 'Çalışan seçimi', text: 'Müşteri ister çalışanını seçer, ister “fark etmez” der; o saatte boş olan çalışana yazılır.' },
          { icon: 'shield', title: 'Çakışma koruması', text: 'İki kişi aynı anda aynı saati seçse bile sistem yalnızca birine verir.' },
          { icon: 'clock', title: 'Hizmet süreleri', text: 'Saç kesimi 30, boya 90 dakika. Süreye göre yalnızca sığan saatler görünür.' },
          { icon: 'phone', title: 'Telefonla geleni de ekle', text: 'Arayan müşterinin randevusunu panelden iki dokunuşla sen eklersin.' },
          { icon: 'swap', title: 'Saat değiştirme ve iptal', text: 'Randevuyu başka saate taşı ya da iptal et; müşterine haber gider.' },
        ],
      },
      {
        key: 'customers',
        label: 'Müşteri',
        items: [
          { icon: 'lock', title: 'Şifresiz giriş', text: 'Müşteri hesap açmaz, şifre hatırlamaz; numarasına gelen tek kullanımlık kodu yazar.' },
          { icon: 'spark', title: '6 ay hatırlanır', text: 'Aynı telefondan tekrar geldiğinde kod istenmez, randevusunu saniyeler içinde alır.' },
          { icon: 'list', title: 'Müşteri listesi', text: 'Kim kaç kez geldi, en son ne zaman, hangi hizmeti aldı. Arama ve sıralama dahil.' },
          { icon: 'note', title: 'Müşteriye özel not', text: '“Kısa sever”, “alerjisi var” gibi notlarını yaz; müşteri görmez, sen her gelişte görürsün.' },
          { icon: 'calendar', title: 'Müşteri kendi randevularını görür', text: 'Yaklaşan ve geçmiş randevularını kendi sayfasından takip eder.' },
          { icon: 'off', title: 'İptal kuralını sen koyarsın', text: 'Randevuya kaç saat kala artık online iptal edilemeyeceğine sen karar verirsin.' },
        ],
      },
      {
        key: 'team',
        label: 'Ekip ve takvim',
        items: [
          { icon: 'users', title: 'Ekibin günü yan yana', text: 'Her çalışanın programı ayrı sütunda; kimin hangi saatte boş olduğu tek bakışta belli.' },
          { icon: 'clock', title: 'Çalışana özel saatler', text: 'Biri sabah, biri öğleden sonra mı çalışıyor? Her çalışanın saatini ayrı gir.' },
          { icon: 'off', title: 'İzin ve kapalı günler', text: 'Tatil, öğle arası, çalışanın izni. Kapalı saatler müşteriye hiç görünmez.' },
          { icon: 'check', title: 'Kim hangi hizmeti verir', text: 'Boyayı yalnızca uzman çalışanın alabilmesini sağla.' },
          { icon: 'calendar', title: 'Gün ve liste görünümü', text: 'Bugünü saat saat gör ya da önümüzdeki randevuları liste halinde tara.' },
          { icon: 'list', title: 'Genel bakış', text: 'Bugünkü ve yaklaşan randevular, paylaşma bağlantın ve kısa özet tek ekranda.' },
        ],
      },
      {
        key: 'messages',
        label: 'Bildirimler',
        items: [
          { icon: 'check', title: 'Randevu onayı', text: 'Randevu alınınca müşterine onay mesajı gider.' },
          { icon: 'bell', title: 'Hatırlatma', text: 'Randevudan 1 ile 48 saat önce, seçtiğin zamanda hatırlatma gider.' },
          { icon: 'swap', title: 'İptal ve değişiklik bildirimi', text: 'Saati değişen ya da iptal edilen randevuyu müşteri hemen öğrenir.' },
          { icon: 'phone', title: 'Sana yeni randevu haberi', text: 'İstersen online randevu ya da iptal geldiğinde sana da mesaj gelir.' },
          { icon: 'list', title: 'Mesaj geçmişi', text: 'Hangi müşteriye hangi mesajın ne zaman gittiğini panelinden görürsün.' },
          { icon: 'spark', title: 'Hangisi gitsin, sen seç', text: 'Her bildirimi ayrı ayrı açıp kapatabilirsin.' },
        ],
      },
      {
        key: 'security',
        label: 'Güvenlik',
        items: [
          { icon: 'shield', title: 'Verin yalnızca sende', text: 'Her işletmenin müşterileri ve randevuları ayrı tutulur; başka işletme göremez.' },
          { icon: 'lock', title: 'Şifreler saklanmaz', text: 'Şifreler ve doğrulama kodları geri çözülemeyecek şekilde şifrelenir.' },
          { icon: 'user', title: 'Şifre tahmine karşı koruma', text: 'Art arda yanlış şifre girilirse giriş bir süre kilitlenir.' },
          { icon: 'clock', title: 'Her yerden erişim', text: 'Telefon, tablet ya da bilgisayar; tarayıcısı olan her cihazdan panelin açılır.' },
        ],
      },
    ],
  },

  how: {
    title: 'Başlamak bir telefon kadar kolay',
    steps: [
      { title: 'Formu doldur', text: 'Bilgilerini bırak; seni arayıp sistemi canlı olarak gösterelim.' },
      { title: 'Birlikte kuralım', text: 'Hizmet listeni, sürelerini, çalışanlarını ve saatlerini beraber girelim.' },
      { title: 'Adresini paylaş', text: 'Bağlantını müşterilerine gönder; ilk online randevun aynı gün gelebilir.' },
    ],
    primary: 'Sistemi bana göster',
    call: 'Bizi ara',
  },

  faq: {
    title: 'Merak edilenler',
    lead: 'Cevabını bulamadığın bir şey olursa formdan yaz, seni arayalım.',
    items: [
      { q: 'Bilgisayarla aram iyi değil, yine de kullanabilir miyim?', a: 'Evet. İlk ayarları seninle birlikte biz yapıyoruz. Sonrasında yapacağın şey, telefonundan gelen randevulara bakmak; bir mesaj uygulaması kadar basit.' },
      { q: 'Müşterim bir şey indirecek mi?', a: 'Hayır. Bağlantına dokunur, numarasını yazar, gelen kodu girer. Aynı telefondan 6 ay boyunca kod tekrar sorulmaz.' },
      { q: 'Ücreti ne kadar?', a: 'Fiyat çalışan sayına ve ihtiyacına göre değişiyor. Başvuru formunu doldur ya da bizi ara; sana uygun teklifi telefonda söyleyelim.' },
      { q: 'Aynı saate iki randevu yazılabilir mi?', a: 'Hayır. Bir saat dolduğu anda müşterilere gösterilmez. İki kişi aynı anda aynı saati seçse bile sistem yalnızca birine verir.' },
      { q: 'Birden fazla çalışanım var, her birinin takvimi ayrı olur mu?', a: 'Evet. Her çalışanın kendi çalışma saatleri, izinleri ve verebildiği hizmetler ayrı tutulur. Müşteri isterse çalışanını kendisi seçer.' },
      { q: 'Müşterilere hatırlatma mesajı gidiyor mu?', a: 'Evet; randevu onayı, hatırlatma ve iptal ya da saat değişikliği mesajları gönderilebilir. Hangilerinin gideceğini ve hatırlatmanın kaç saat önce gideceğini sen seçersin. Mesaj gönderimi kurulum sırasında birlikte ayarlanır.' },
      { q: 'Telefonla arayan müşterinin randevusunu nasıl eklerim?', a: 'Panelden “Randevu ekle” der, müşterinin adını ve numarasını yazar, boş saatlerden birini seçersin. Online randevularla aynı takvimde görünür.' },
      { q: 'Bilgilerim güvende mi?', a: 'Her işletmenin verisi ayrı tutulur ve yalnızca o işletmenin yöneticisi görebilir. Şifreler ve doğrulama kodları şifrelenerek saklanır.' },
    ],
  },

  apply: {
    title: 'Bilgilerini bırak, gerisini konuşalım',
    paragraphs: [
      'Fiyat; çalışan sayına ve ihtiyacına göre değişir. Formu doldur, bir iş günü içinde arayıp sana uygun teklifi söyleyelim.',
      'Anlaşırsak hizmetlerini, çalışanlarını ve çalışma saatlerini birlikte girer, randevu sayfanı aynı gün açarız.',
    ],
  },

  form: {
    businessName: 'İşletme adı',
    contactName: 'Adın soyadın',
    phone: 'Telefon',
    phonePlaceholder: '0532 123 45 67',
    sector: 'Sektör',
    staffCount: 'Çalışan sayısı',
    choose: 'Seç',
    sectorOptions: [
      { value: 'BARBER', label: 'Berber' },
      { value: 'HAIR', label: 'Kuaför' },
      { value: 'BEAUTY', label: 'Güzellik / bakım' },
      { value: 'HEALTH', label: 'Sağlık / danışmanlık' },
      { value: 'SPORT', label: 'Spor / antrenör' },
      { value: 'OTHER', label: 'Diğer' },
    ],
    staffLabel: (option) => (option === '1' ? 'Sadece ben' : `${option} kişi`),
    city: 'Şehir / ilçe',
    cityPlaceholder: 'Örn. İstanbul, Kadıköy',
    message: 'Eklemek istediğin bir şey var mı? (isteğe bağlı)',
    messagePlaceholder: 'Örn. Aramanız için en uygun saat öğleden sonra',
    honeypot: 'Web sitesi',
    consent:
      'Bilgilerimin yalnızca bu başvuru için benimle iletişime geçmek amacıyla kullanılmasını kabul ediyorum.',
    required: 'İşletme adı, adın ve telefon numaran gerekli.',
    consentRequired: 'Devam etmek için onay kutusunu işaretle.',
    connectionError: 'Bağlantı kurulamadı. Sayfayı yenile.',
    sendError: 'Başvuru gönderilemedi.',
    sending: 'Gönderiliyor…',
    submit: 'Başvuruyu gönder',
    doneTitle: 'Başvurun bize ulaştı',
    doneText:
      'En geç bir iş günü içinde seni arayacağız. Görüşmede işletmene uygun fiyatı konuşur, istersen hesabını o gün birlikte kurarız.',
    again: 'Yeni başvuru yap',
  },

  contact: {
    whatsapp: 'WhatsApp',
    call: 'Bizi ara',
  },

  footer: {
    tagline: 'Saatle çalışan küçük işletmeler için randevu sayfası, ekip takvimi ve müşteri defteri.',
    pages: 'Sayfalar',
    apply: 'Başvuru',
    panel: 'Panele gir',
    forWhom: 'Kimler için',
    rights: 'Tüm hakları saklıdır.',
  },

  // "Sadece tanıtım" derlemesi (backend yok, form yok): formdan söz eden metinlerin yerine.
  // Bölüm bölüm yukarıdaki metinlerle birleştirilir (src/landing/preferences.js).
  landingOnly: {
    header: { apply: 'Bize ulaş' },
    hero: { primary: 'Bize ulaş' },
    how: {
      steps: [
        { title: 'Bize yaz ya da ara', text: 'WhatsApp’tan yaz ya da bizi ara; sistemi sana canlı olarak gösterelim.' },
        { title: 'Birlikte kuralım', text: 'Hizmet listeni, sürelerini, çalışanlarını ve saatlerini beraber girelim.' },
        { title: 'Adresini paylaş', text: 'Bağlantını müşterilerine gönder; ilk online randevun aynı gün gelebilir.' },
      ],
    },
    faq: {
      lead: 'Cevabını bulamadığın bir şey olursa WhatsApp’tan yaz ya da bizi ara.',
      answers: {
        2: 'Fiyat çalışan sayına ve ihtiyacına göre değişiyor. WhatsApp’tan yaz ya da bizi ara; sana uygun teklifi söyleyelim.',
      },
    },
    apply: {
      title: 'WhatsApp’tan yaz ya da bizi ara',
      paragraphs: [
        'Fiyat; çalışan sayına ve ihtiyacına göre değişir. Bize yaz ya da ara, sorularını yanıtlayıp sana uygun teklifi söyleyelim.',
        'Anlaşırsak hizmetlerini, çalışanlarını ve çalışma saatlerini birlikte girer, randevu sayfanı aynı gün açarız.',
      ],
    },
    contactBox: {
      title: 'Bize ulaş',
      text: 'Sistemi telefonda ya da görüntülü olarak canlı gösterelim.',
      whatsapp: 'WhatsApp’tan yaz',
      call: 'Bizi ara',
    },
    footer: { apply: 'İletişim' },
  },
};

export default tr;
