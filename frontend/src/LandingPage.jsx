import { useEffect, useMemo, useState } from 'react';
import API_BASE_URL from './api.js';
import BRAND from './brand.js';
import './LandingPage.css';

// Tanıtım sitesi (ana sayfa "/").
// Amaç: işletme sahibine ürünü hızlıca anlatmak ve başvuru almak.
// Not: Burada yalnızca sistemde GERÇEKTEN olan özellikler anlatılır.

// ------------------------------------------------------------------
// Küçük çizgi ikonlar
// ------------------------------------------------------------------

const ICONS = {
  calendar: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75',
  user: 'M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3zM9 12l2 2 4-4',
  bell: 'M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16l-2-2zM10 21h4',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 1 1 8 0v4',
  link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  swap: 'M7 7h13l-4-4M17 17H4l4 4',
  note: 'M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 17h5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
  chat: 'M4 5h16v11H8l-4 4V5z',
  off: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  check: 'M5 12.5l4.5 4.5L19 7',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M6 9l6 6 6-6',
};

function Icon({ name, size = 20 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

// ------------------------------------------------------------------
// İçerik
// ------------------------------------------------------------------

const SECTORS = [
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
];

const PAINS = [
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
];

const FEATURE_GROUPS = [
  {
    key: 'booking',
    label: 'Randevu',
    items: [
      {
        icon: 'link',
        title: 'Kendi randevu adresin',
        text: 'Sana ait bir internet adresi. Paylaştığın her yerden müşteri gelir, saatini kendisi seçer.',
      },
      {
        icon: 'user',
        title: 'Çalışan seçimi',
        text: 'Müşteri ister çalışanını seçer, ister “fark etmez” der; o saatte boş olan çalışana yazılır.',
      },
      {
        icon: 'shield',
        title: 'Çakışma koruması',
        text: 'İki kişi aynı anda aynı saati seçse bile sistem yalnızca birine verir.',
      },
      {
        icon: 'clock',
        title: 'Hizmet süreleri',
        text: 'Saç kesimi 30, boya 90 dakika. Süreye göre yalnızca sığan saatler görünür.',
      },
      {
        icon: 'phone',
        title: 'Telefonla geleni de ekle',
        text: 'Arayan müşterinin randevusunu panelden iki dokunuşla sen eklersin.',
      },
      {
        icon: 'swap',
        title: 'Saat değiştirme ve iptal',
        text: 'Randevuyu başka saate taşı ya da iptal et; müşterine haber gider.',
      },
    ],
  },
  {
    key: 'customers',
    label: 'Müşteri',
    items: [
      {
        icon: 'lock',
        title: 'Şifresiz giriş',
        text: 'Müşteri hesap açmaz, şifre hatırlamaz; numarasına gelen tek kullanımlık kodu yazar.',
      },
      {
        icon: 'spark',
        title: '6 ay hatırlanır',
        text: 'Aynı telefondan tekrar geldiğinde kod istenmez, randevusunu saniyeler içinde alır.',
      },
      {
        icon: 'list',
        title: 'Müşteri listesi',
        text: 'Kim kaç kez geldi, en son ne zaman, hangi hizmeti aldı. Arama ve sıralama dahil.',
      },
      {
        icon: 'note',
        title: 'Müşteriye özel not',
        text: '“Kısa sever”, “alerjisi var” gibi notlarını yaz; müşteri görmez, sen her gelişte görürsün.',
      },
      {
        icon: 'calendar',
        title: 'Müşteri kendi randevularını görür',
        text: 'Yaklaşan ve geçmiş randevularını kendi sayfasından takip eder.',
      },
      {
        icon: 'off',
        title: 'İptal kuralını sen koyarsın',
        text: 'Randevuya kaç saat kala artık online iptal edilemeyeceğine sen karar verirsin.',
      },
    ],
  },
  {
    key: 'team',
    label: 'Ekip ve takvim',
    items: [
      {
        icon: 'users',
        title: 'Ekibin günü yan yana',
        text: 'Her çalışanın programı ayrı sütunda; kimin hangi saatte boş olduğu tek bakışta belli.',
      },
      {
        icon: 'clock',
        title: 'Çalışana özel saatler',
        text: 'Biri sabah, biri öğleden sonra mı çalışıyor? Her çalışanın saatini ayrı gir.',
      },
      {
        icon: 'off',
        title: 'İzin ve kapalı günler',
        text: 'Tatil, öğle arası, çalışanın izni. Kapalı saatler müşteriye hiç görünmez.',
      },
      {
        icon: 'check',
        title: 'Kim hangi hizmeti verir',
        text: 'Boyayı yalnızca uzman çalışanın alabilmesini sağla.',
      },
      {
        icon: 'calendar',
        title: 'Gün ve liste görünümü',
        text: 'Bugünü saat saat gör ya da önümüzdeki randevuları liste halinde tara.',
      },
      {
        icon: 'list',
        title: 'Genel bakış',
        text: 'Bugünkü ve yaklaşan randevular, paylaşma bağlantın ve kısa özet tek ekranda.',
      },
    ],
  },
  {
    key: 'messages',
    label: 'Bildirimler',
    items: [
      {
        icon: 'check',
        title: 'Randevu onayı',
        text: 'Randevu alınınca müşterine onay mesajı gider.',
      },
      {
        icon: 'bell',
        title: 'Hatırlatma',
        text: 'Randevudan 1 ile 48 saat önce, seçtiğin zamanda hatırlatma gider.',
      },
      {
        icon: 'swap',
        title: 'İptal ve değişiklik bildirimi',
        text: 'Saati değişen ya da iptal edilen randevuyu müşteri hemen öğrenir.',
      },
      {
        icon: 'phone',
        title: 'Sana yeni randevu haberi',
        text: 'İstersen online randevu ya da iptal geldiğinde sana da mesaj gelir.',
      },
      {
        icon: 'list',
        title: 'Mesaj geçmişi',
        text: 'Hangi müşteriye hangi mesajın ne zaman gittiğini panelinden görürsün.',
      },
      {
        icon: 'spark',
        title: 'Hangisi gitsin, sen seç',
        text: 'Her bildirimi ayrı ayrı açıp kapatabilirsin.',
      },
    ],
  },
  {
    key: 'security',
    label: 'Güvenlik',
    items: [
      {
        icon: 'shield',
        title: 'Verin yalnızca sende',
        text: 'Her işletmenin müşterileri ve randevuları ayrı tutulur; başka işletme göremez.',
      },
      {
        icon: 'lock',
        title: 'Şifreler saklanmaz',
        text: 'Şifreler ve doğrulama kodları geri çözülemeyecek şekilde şifrelenir.',
      },
      {
        icon: 'user',
        title: 'Şifre tahmine karşı koruma',
        text: 'Art arda yanlış şifre girilirse giriş bir süre kilitlenir.',
      },
      {
        icon: 'clock',
        title: 'Her yerden erişim',
        text: 'Telefon, tablet ya da bilgisayar; tarayıcısı olan her cihazdan panelin açılır.',
      },
    ],
  },
];

const STEPS = [
  {
    title: 'Formu doldur',
    text: 'Bilgilerini bırak; seni arayıp sistemi canlı olarak gösterelim.',
  },
  {
    title: 'Birlikte kuralım',
    text: 'Hizmet listeni, sürelerini, çalışanlarını ve saatlerini beraber girelim.',
  },
  {
    title: 'Adresini paylaş',
    text: 'Bağlantını müşterilerine gönder; ilk online randevun aynı gün gelebilir.',
  },
];

const FAQS = [
  {
    q: 'Bilgisayarla aram iyi değil, yine de kullanabilir miyim?',
    a: 'Evet. İlk ayarları seninle birlikte biz yapıyoruz. Sonrasında yapacağın şey, telefonundan gelen randevulara bakmak; bir mesaj uygulaması kadar basit.',
  },
  {
    q: 'Müşterim bir şey indirecek mi?',
    a: 'Hayır. Bağlantına dokunur, numarasını yazar, gelen kodu girer. Aynı telefondan 6 ay boyunca kod tekrar sorulmaz.',
  },
  {
    q: 'Ücreti ne kadar?',
    a: 'Fiyat çalışan sayına ve ihtiyacına göre değişiyor. Başvuru formunu doldur ya da bizi ara; sana uygun teklifi telefonda söyleyelim.',
  },
  {
    q: 'Aynı saate iki randevu yazılabilir mi?',
    a: 'Hayır. Bir saat dolduğu anda müşterilere gösterilmez. İki kişi aynı anda aynı saati seçse bile sistem yalnızca birine verir.',
  },
  {
    q: 'Birden fazla çalışanım var, her birinin takvimi ayrı olur mu?',
    a: 'Evet. Her çalışanın kendi çalışma saatleri, izinleri ve verebildiği hizmetler ayrı tutulur. Müşteri isterse çalışanını kendisi seçer.',
  },
  {
    q: 'Müşterilere hatırlatma mesajı gidiyor mu?',
    a: 'Evet; randevu onayı, hatırlatma ve iptal ya da saat değişikliği mesajları gönderilebilir. Hangilerinin gideceğini ve hatırlatmanın kaç saat önce gideceğini sen seçersin. Mesaj gönderimi kurulum sırasında birlikte ayarlanır.',
  },
  {
    q: 'Telefonla arayan müşterinin randevusunu nasıl eklerim?',
    a: 'Panelden “Randevu ekle” der, müşterinin adını ve numarasını yazar, boş saatlerden birini seçersin. Online randevularla aynı takvimde görünür.',
  },
  {
    q: 'Bilgilerim güvende mi?',
    a: 'Her işletmenin verisi ayrı tutulur ve yalnızca o işletmenin yöneticisi görebilir. Şifreler ve doğrulama kodları şifrelenerek saklanır.',
  },
];

const SECTOR_OPTIONS = [
  { value: 'BARBER', label: 'Berber' },
  { value: 'HAIR', label: 'Kuaför' },
  { value: 'BEAUTY', label: 'Güzellik / bakım' },
  { value: 'HEALTH', label: 'Sağlık / danışmanlık' },
  { value: 'SPORT', label: 'Spor / antrenör' },
  { value: 'OTHER', label: 'Diğer' },
];

const STAFF_OPTIONS = ['1', '2-3', '4-6', '7+'];

const EMPTY_FORM = {
  businessName: '',
  contactName: '',
  phone: '',
  city: '',
  sector: '',
  staffCount: '',
  message: '',
  consent: false,
  website: '',
};

async function getCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/admin/csrf`, {
    credentials: 'include',
  });

  if (!response.ok) throw new Error('Bağlantı kurulamadı. Sayfayı yenile.');

  const data = await response.json();
  return data.token;
}

function ApplicationForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');

    if (!form.businessName.trim() || !form.contactName.trim() || !form.phone.trim()) {
      setError('İşletme adı, adın ve telefon numaran gerekli.');
      return;
    }

    if (!form.consent) {
      setError('Devam etmek için onay kutusunu işaretle.');
      return;
    }

    setSending(true);

    try {
      const token = await getCsrfToken();

      const response = await fetch(`${API_BASE_URL}/applications`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': token,
        },
        body: JSON.stringify(form),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Başvuru gönderilemedi.');
      }

      setDone(true);
      setForm(EMPTY_FORM);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="lp-form lp-form--done" role="status">
        <h3>Başvurun bize ulaştı</h3>
        <p>
          En geç bir iş günü içinde seni arayacağız. Görüşmede işletmene uygun
          fiyatı konuşur, istersen hesabını o gün birlikte kurarız.
        </p>
        <button type="button" className="lp-btn lp-btn--ghost" onClick={() => setDone(false)}>
          Yeni başvuru yap
        </button>
      </div>
    );
  }

  return (
    <form className="lp-form" onSubmit={submit} noValidate>
      <div className="lp-form__grid">
        <label className="lp-field lp-field--wide">
          <span>İşletme adı</span>
          <input
            value={form.businessName}
            onChange={(event) => update('businessName', event.target.value)}
            maxLength={150}
            autoComplete="organization"
            required
          />
        </label>

        <label className="lp-field">
          <span>Adın soyadın</span>
          <input
            value={form.contactName}
            onChange={(event) => update('contactName', event.target.value)}
            maxLength={150}
            autoComplete="name"
            required
          />
        </label>

        <label className="lp-field">
          <span>Telefon</span>
          <input
            type="tel"
            inputMode="tel"
            placeholder="0532 123 45 67"
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
            autoComplete="tel"
            required
          />
        </label>

        <label className="lp-field">
          <span>Sektör</span>
          <select value={form.sector} onChange={(event) => update('sector', event.target.value)}>
            <option value="">Seç</option>
            {SECTOR_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="lp-field">
          <span>Çalışan sayısı</span>
          <select
            value={form.staffCount}
            onChange={(event) => update('staffCount', event.target.value)}
          >
            <option value="">Seç</option>
            {STAFF_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option === '1' ? 'Sadece ben' : `${option} kişi`}
              </option>
            ))}
          </select>
        </label>

        <label className="lp-field lp-field--wide">
          <span>Şehir / ilçe</span>
          <input
            value={form.city}
            onChange={(event) => update('city', event.target.value)}
            maxLength={80}
            placeholder="Örn. İstanbul, Kadıköy"
          />
        </label>

        <label className="lp-field lp-field--wide">
          <span>Eklemek istediğin bir şey var mı? (isteğe bağlı)</span>
          <textarea
            rows={3}
            value={form.message}
            onChange={(event) => update('message', event.target.value)}
            maxLength={1000}
            placeholder="Örn. Aramanız için en uygun saat öğleden sonra"
          />
        </label>

        {/* Botlar için gizli alan; insanlar görmez ve doldurmaz */}
        <label className="lp-hp" aria-hidden="true">
          Web sitesi
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(event) => update('website', event.target.value)}
          />
        </label>
      </div>

      <label className="lp-consent">
        <input
          type="checkbox"
          checked={form.consent}
          onChange={(event) => update('consent', event.target.checked)}
        />
        <span>
          Bilgilerimin yalnızca bu başvuru için benimle iletişime geçmek amacıyla
          kullanılmasını kabul ediyorum.
        </span>
      </label>

      {error && (
        <p className="lp-form__error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="lp-btn lp-btn--primary lp-btn--block" disabled={sending}>
        {sending ? 'Gönderiliyor…' : 'Başvuruyu gönder'}
      </button>
    </form>
  );
}


// ------------------------------------------------------------------
// Hero: telefonda gerçekten tıklanabilen örnek randevu ekranı
// ------------------------------------------------------------------

const DEMO_SERVICES = [
  { name: 'Kesim', minutes: 30 },
  { name: 'Sakal', minutes: 15 },
  { name: 'Kesim ve sakal', minutes: 45 },
];

const DEMO_TIMES = ['10:00', '10:30', '11:00', '13:30', '14:00', '15:30'];
const DEMO_BUSY = ['11:00', '13:30'];

function useDemoDays() {
  return useMemo(() => {
    const names = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    const today = new Date();

    return Array.from({ length: 5 }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      return { key: i, name: i === 0 ? 'Bugün' : names[date.getDay()], day: date.getDate() };
    });
  }, []);
}

function PhoneDemo({ onBooked }) {
  const days = useDemoDays();
  const [service, setService] = useState(0);
  const [day, setDay] = useState(1);
  const [time, setTime] = useState('14:00');
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState('');

  function pickTime(value) {
    if (DEMO_BUSY.includes(value)) {
      setHint(`${value} dolu. Dolu saat kimseye ikinci kez verilmez.`);
      return;
    }

    setHint('');
    setTime(value);
  }

  function confirm() {
    setDone(true);
    onBooked?.({
      service: DEMO_SERVICES[service].name,
      day: days[day].name,
      time,
    });
  }

  return (
    <div className="lp-phone" aria-label="Örnek müşteri randevu ekranı">
      <div className="lp-phone__notch" aria-hidden="true" />
      <div className="lp-phone__screen">
        <div className="lp-phone__biz">
          <span className="lp-phone__avatar" aria-hidden="true">
            KS
          </span>
          <div>
            <strong>Kuzey Saç Tasarım</strong>
            <span>Örnek işletme</span>
          </div>
        </div>

        {done ? (
          <div className="lp-phone__done" role="status">
            <span className="lp-phone__tick" aria-hidden="true">
              <Icon name="check" size={28} />
            </span>
            <strong>Saatin ayrıldı</strong>
            <p>
              {days[day].name}, saat {time}
              <br />
              {DEMO_SERVICES[service].name}
            </p>
            <button type="button" className="lp-phone__again" onClick={() => setDone(false)}>
              Tekrar dene
            </button>
          </div>
        ) : (
          <>
            <p className="lp-phone__label">Hizmet</p>
            <div className="lp-phone__chips">
              {DEMO_SERVICES.map((item, index) => (
                <button
                  key={item.name}
                  type="button"
                  className={`lp-chip${service === index ? ' is-on' : ''}`}
                  onClick={() => setService(index)}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <p className="lp-phone__label">Gün</p>
            <div className="lp-phone__days">
              {days.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`lp-day${day === item.key ? ' is-on' : ''}`}
                  onClick={() => setDay(item.key)}
                >
                  <span>{item.name}</span>
                  <strong>{item.day}</strong>
                </button>
              ))}
            </div>

            <p className="lp-phone__label">Saat</p>
            <div className="lp-phone__times">
              {DEMO_TIMES.map((value) => {
                const busy = DEMO_BUSY.includes(value);

                return (
                  <button
                    key={value}
                    type="button"
                    className={`lp-time${busy ? ' is-busy' : ''}${time === value ? ' is-on' : ''}`}
                    onClick={() => pickTime(value)}
                    aria-disabled={busy}
                  >
                    {value}
                  </button>
                );
              })}
            </div>

            <p className="lp-phone__hint" role="status">
              {hint}
            </p>

            <button type="button" className="lp-phone__cta" onClick={confirm}>
              Bu saati al
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function HeroVisual() {
  const [booked, setBooked] = useState(null);

  return (
    <div className="lp-hero__visual">
      <div className="lp-hero__stage">
      <PhoneDemo onBooked={setBooked} />

      <div className="lp-float lp-float--top" aria-live="polite">
        <span className="lp-float__icon">
          <Icon name="calendar" />
        </span>
        <div>
          <strong>Takvimine eklendi</strong>
          <span>
            {booked ? `${booked.service}, ${booked.day} ${booked.time}` : 'Kesim, yarın 14:00'}
          </span>
        </div>
      </div>

      <div className="lp-float lp-float--bottom">
        <span className="lp-float__icon lp-float__icon--sun">
          <Icon name="bell" />
        </span>
        <div>
          <strong>Hatırlatmalar yolda</strong>
          <span>Yarın gelecek 6 müşteriye</span>
        </div>
      </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Sektör şeridi (kayan)
// ------------------------------------------------------------------

function SectorMarquee() {
  const row = [...SECTORS, ...SECTORS];

  return (
    <div className="lp-marquee" aria-label="Sektörler">
      <ul className="lp-marquee__track">
        {row.map((sector, index) => (
          <li key={`${sector}-${index}`} aria-hidden={index >= SECTORS.length}>
            {sector}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------
// Kağıt defter görseli (eski düzen) — dertler bölümü
// ------------------------------------------------------------------

function Notebook() {
  return (
    <div className="lp-notebook" aria-hidden="true">
      <div className="lp-notebook__page">
        <p className="lp-hand lp-hand--title">Perşembe</p>
        <p className="lp-hand">10:00 Emre - saç</p>
        <p className="lp-hand lp-hand--struck">10:00 Mert sakal</p>
        <p className="lp-hand lp-hand--note">↳ aynı saat?!</p>
        <p className="lp-hand">11:30 Can ????</p>
        <p className="lp-hand lp-hand--struck">13:00 Burak</p>
        <p className="lp-hand">14:00 Ali tel: 0532…</p>
        <p className="lp-hand lp-hand--note">gelmedi, aramadı</p>
      </div>
      <div className="lp-notebook__screen">
        <span className="lp-notebook__badge">
          <Icon name="check" size={16} /> Çakışma yok
        </span>
        <ul>
          <li>
            <b>10:00</b> Emre, saç kesimi
          </li>
          <li>
            <b>10:30</b> Mert, sakal
          </li>
          <li>
            <b>11:30</b> Can, kesim ve sakal
          </li>
          <li>
            <b>14:00</b> Ali, saç kesimi
          </li>
        </ul>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Vitrin görselleri
// ------------------------------------------------------------------

function MiniBookingVisual() {
  return (
    <div className="lp-mini" aria-hidden="true">
      <div className="lp-mini__biz">
        <span className="lp-phone__avatar">LT</span>
        <div>
          <strong>Lale Tırnak Stüdyosu</strong>
          <span>Örnek işletme</span>
        </div>
      </div>
      <div className="lp-mini__chips">
        <span className="lp-chip is-on">Kalıcı oje</span>
        <span className="lp-chip">Protez</span>
        <span className="lp-chip">Bakım</span>
      </div>
      <div className="lp-mini__times">
        <span className="lp-time">10:00</span>
        <span className="lp-time">10:30</span>
        <span className="lp-time is-busy">11:00</span>
        <span className="lp-time">13:30</span>
        <span className="lp-time is-on">14:00</span>
        <span className="lp-time">15:30</span>
      </div>
      <span className="lp-phone__cta">Bu saati al</span>
    </div>
  );
}

const STAFF_DAY = [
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
];

function StaffCalendarVisual() {
  return (
    <div className="lp-cal" aria-hidden="true">
      <div className="lp-cal__head">
        <Icon name="calendar" size={16} />
        <strong>Salı</strong>
      </div>
      <div className="lp-cal__cols">
        {STAFF_DAY.map((staff) => (
          <div key={staff.name} className="lp-cal__col">
            <span className={`lp-cal__name lp-cal__name--${staff.tone}`}>{staff.name}</span>
            <div className="lp-cal__lane">
              {staff.blocks.map((block) => (
                <span
                  key={block.label + block.top}
                  className={`lp-cal__block lp-cal__block--${staff.tone}`}
                  style={{
                    top: `${block.top * 28}px`,
                    height: `${block.height * 28 - 4}px`,
                  }}
                >
                  {block.label}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="lp-cal__toast">
        <span className="lp-float__icon lp-float__icon--sun">
          <Icon name="bell" size={18} />
        </span>
        <div>
          <strong>Mesaj gitti</strong>
          <span>Ece’nin 16:00 müşterisine hatırlatma</span>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Özellik sekmeleri
// ------------------------------------------------------------------

function FeatureTabs() {
  const [active, setActive] = useState(FEATURE_GROUPS[0].key);
  const group = FEATURE_GROUPS.find((item) => item.key === active);

  return (
    <div className="lp-ftabs">
      <div className="lp-ftabs__list" role="tablist" aria-label="Özellik grupları">
        {FEATURE_GROUPS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active === item.key}
            className={`lp-ftab${active === item.key ? ' is-on' : ''}`}
            onClick={() => setActive(item.key)}
          >
            {item.label}
            <span className="lp-ftab__count">{item.items.length}</span>
          </button>
        ))}
      </div>

      <div className="lp-fgrid" role="tabpanel">
        {group.items.map((item) => (
          <article key={item.title} className="lp-fcard">
            <span className="lp-fcard__icon">
              <Icon name={item.icon} />
            </span>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Sayfa
// ------------------------------------------------------------------

function FloatingContact() {
  if (!BRAND.phone && !BRAND.whatsapp) return null;

  const wa = BRAND.whatsapp.replace(/\D/g, '');

  return (
    <div className="lp-contact">
      {BRAND.whatsapp && (
        <a
          className="lp-contact__btn lp-contact__btn--wa"
          href={`https://wa.me/${wa}`}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="chat" size={18} />
          WhatsApp
        </a>
      )}
      {BRAND.phone && (
        <a className="lp-contact__btn lp-contact__btn--call" href={`tel:${BRAND.phone}`}>
          <Icon name="phone" size={18} />
          Bizi ara
        </a>
      )}
    </div>
  );
}

const NAV = [
  { href: '#sektorler', label: 'Kimler için' },
  { href: '#nasil', label: 'Nasıl işliyor' },
  { href: '#ozellikler', label: 'Özellikler' },
  { href: '#sorular', label: 'Sorular' },
];

function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`lp-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="lp-header__inner">
        <a className="lp-logo" href="/">
          <img className="lp-logo__mark" src="/favicon.svg" alt="" aria-hidden="true" />
          {BRAND.name}
        </a>

        <nav className="lp-nav" aria-label="Ana menü">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="lp-nav__link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="lp-header__actions">
          <a href="/admin" className="lp-btn lp-btn--ghost lp-btn--sm lp-hide-sm">
            Panele gir
          </a>
          <a href="#basvuru" className="lp-btn lp-btn--dark lp-btn--sm">
            Başvur
          </a>
          <button
            type="button"
            className="lp-burger"
            aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? 'close' : 'menu'} size={22} />
          </button>
        </div>
      </div>

      {open && (
        <nav className="lp-mobile-nav" aria-label="Mobil menü">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <a href="/admin">Panele gir</a>
        </nav>
      )}
    </header>
  );
}

function LandingPage() {
  return (
    <div className="lp">
      <Header />

      <main>
        {/* HERO */}
        <section className="lp-hero">
          <div className="lp-hero__text">
            <p className="lp-pill">
              <span className="lp-pill__dot" aria-hidden="true" />
              Berberden diyetisyene, saatle çalışan herkes için
            </p>
            <h1>Telefon susar, takvim dolar.</h1>
            <p className="lp-lead">
              Müşterilerin boş saatleri kendi telefonundan görür ve randevusunu
              kendisi alır. Sen makası bırakmadan bütün günü panelinden yönetirsin.
            </p>

            <ul className="lp-checks">
              <li>
                <Icon name="check" size={18} />
                Hizmetlerini ve çalışanlarını sisteme birlikte giriyoruz
              </li>
              <li>
                <Icon name="check" size={18} />
                Müşterine uygulama ya da üyelik gerekmiyor
              </li>
              <li>
                <Icon name="check" size={18} />
                Bir sorun olursa arayacağın bir insan var
              </li>
            </ul>

            <div className="lp-hero__actions">
              <a href="#basvuru" className="lp-btn lp-btn--primary lp-btn--lg">
                Sistemi bana göster
              </a>
              <a href="#nasil" className="lp-btn lp-btn--ghost lp-btn--lg">
                Nasıl işliyor?
              </a>
            </div>
            <p className="lp-hero__note">Yandaki ekran gerçek gibi çalışır; bir saat seçip dene.</p>
          </div>

          <HeroVisual />
        </section>

        {/* SEKTÖRLER */}
        <section id="sektorler" className="lp-band">
          <p className="lp-band__title">Saatle, sırayla, randevuyla çalışan işletmeler</p>
          <SectorMarquee />
          <ul className="lp-band__facts">
            <li>
              <Icon name="check" size={18} /> İlk kurulum birlikte
            </li>
            <li>
              <Icon name="check" size={18} /> Her cihazda açılır
            </li>
            <li>
              <Icon name="check" size={18} /> Sorunda arayabileceğin bir numara
            </li>
          </ul>
        </section>

        {/* DERTLER */}
        <section className="lp-section lp-pains">
          <div className="lp-section__head">
            <h2>Kağıt deftere veda</h2>
            <p>Defterle çalışan işletmelerde her gün aynı dört şey yaşanır. Hepsinin bir karşılığı var.</p>
          </div>

          <div className="lp-pains__grid">
            <Notebook />

            <div className="lp-pains__list">
              {PAINS.map((item) => (
                <article key={item.pain} className="lp-pain">
                  <span className="lp-pain__icon">
                    <Icon name={item.icon} />
                  </span>
                  <div>
                    <p className="lp-pain__problem">{item.pain}</p>
                    <p className="lp-pain__fix">{item.fix}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* VİTRİN */}
        <section className="lp-section lp-showcase">
          <article className="lp-show">
            <p className="lp-show__for">Müşterinin gördüğü</p>
            <h3>Bağlantıya dokun, saati seç, bitti</h3>
            <p>
              İşletmenin kendi adresi olur. Instagram biyografine, harita
              kaydına ya da kartvizitine eklersin; müşteri oradan gelir.
            </p>
            <ul className="lp-checks lp-checks--sm">
              <li>
                <Icon name="check" size={18} /> Sadece gerçekten boş olan saatler listelenir
              </li>
              <li>
                <Icon name="check" size={18} /> Numarasına gelen kodla giriş
              </li>
              <li>
                <Icon name="check" size={18} /> Randevusunu kendisi takip eder, gerekirse iptal eder
              </li>
            </ul>
            <div className="lp-show__stage">
              <MiniBookingVisual />
            </div>
          </article>

          <article className="lp-show">
            <p className="lp-show__for">Senin gördüğün</p>
            <h3>Bütün ekibin günü tek ekranda</h3>
            <p>
              Kim hangi saatte dolu, kim boş; bir bakışta görürsün. Mesajlar
              zamanı gelince kendiliğinden gider.
            </p>
            <ul className="lp-checks lp-checks--sm">
              <li>
                <Icon name="check" size={18} /> Çalışan başına saat, izin ve hizmet ayarı
              </li>
              <li>
                <Icon name="check" size={18} /> Onay, hatırlatma ve değişiklik mesajları
              </li>
              <li>
                <Icon name="check" size={18} /> Müşteri geçmişi ve sana özel notlar
              </li>
            </ul>
            <div className="lp-show__stage lp-show__stage--soft">
              <StaffCalendarVisual />
            </div>
          </article>
        </section>

        {/* ÖZELLİKLER */}
        <section id="ozellikler" className="lp-section">
          <div className="lp-section__head">
            <h2>Panelde seni neler bekliyor</h2>
            <p>Gün içinde lazım olan her şey; hepsi telefondan da açılır.</p>
          </div>
          <FeatureTabs />
        </section>

        {/* NASIL ÇALIŞIR */}
        <section id="nasil" className="lp-section lp-how">
          <div className="lp-section__head">
            <h2>Başlamak bir telefon kadar kolay</h2>
          </div>

          <ol className="lp-steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="lp-step">
                <span className="lp-step__num" aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>

          <div className="lp-how__actions">
            <a href="#basvuru" className="lp-btn lp-btn--primary lp-btn--lg">
              Sistemi bana göster
            </a>
            {BRAND.phone && (
              <a href={`tel:${BRAND.phone}`} className="lp-btn lp-btn--ghost lp-btn--lg">
                Bizi ara
              </a>
            )}
          </div>
        </section>

        {/* SORULAR */}
        <section id="sorular" className="lp-section lp-faq">
          <div className="lp-faq__head">
            <h2>Merak edilenler</h2>
            <p>Cevabını bulamadığın bir şey olursa formdan yaz, seni arayalım.</p>
          </div>

          <div className="lp-faq__list">
            {FAQS.map((item) => (
              <details key={item.q} className="lp-qa">
                <summary>
                  {item.q}
                  <Icon name="chevron" size={18} />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* BAŞVURU */}
        <section id="basvuru" className="lp-apply">
          <div className="lp-apply__text">
            <h2>Bilgilerini bırak, gerisini konuşalım</h2>
            <p>
              Fiyat; çalışan sayına ve ihtiyacına göre değişir. Formu doldur, bir
              iş günü içinde arayıp sana uygun teklifi söyleyelim.
            </p>
            <p>
              Anlaşırsak hizmetlerini, çalışanlarını ve çalışma saatlerini birlikte
              girer, randevu sayfanı aynı gün açarız.
            </p>
          </div>

          <ApplicationForm />
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer__grid">
          <div className="lp-footer__brand">
            <a className="lp-logo" href="/">
              <img className="lp-logo__mark" src="/favicon.svg" alt="" aria-hidden="true" />
              {BRAND.name}
            </a>
            <p>
              Saatle çalışan küçük işletmeler için randevu sayfası, ekip
              takvimi ve müşteri defteri.
            </p>
          </div>

          <div>
            <h4>Sayfalar</h4>
            <ul>
              {NAV.map((item) => (
                <li key={item.href}>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
              <li>
                <a href="#basvuru">Başvuru</a>
              </li>
              <li>
                <a href="/admin">Panele gir</a>
              </li>
            </ul>
          </div>

          <div className="lp-footer__sectors">
            <h4>Kimler için</h4>
            <ul>
              {SECTORS.map((sector) => (
                <li key={sector}>{sector}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="lp-footer__bottom">
          <span>
            © {new Date().getFullYear()} {BRAND.name}. Tüm hakları saklıdır.
          </span>
        </div>
      </footer>

      <FloatingContact />
    </div>
  );
}

export default LandingPage;
