# Yapılacaklar

Uygulama **v1.0** etiketiyle donduruldu (30.11.2026). v1.0'a kadar yapılanlar git
geçmişinde: `git log v1.0`. Canlıya çıkış adımları ve migration notları: `DEPLOY_NOTLARI.md`.

Öncelik: 🔴 yüksek · 🟠 orta · 🟡 düşük

---

## Canlıya çıkarken yapılacaklar

- [ ] 🔴 **Gerçek SMS sağlayıcısı** (analiz: O6)
  - Şu an yalnızca `ConsoleSmsSender` var: mesajlar gönderilmez, loga yazılır. Firebase
    kapalıysa müşteri doğrulama kodları da müşteriye ulaşmaz.
  - Yapılacak: Netgsm / İleti Merkezi gibi bir sağlayıcı için `SmsSender` uygulaması,
    `APP_SMS_PROVIDER` ile seçim; canlı profilde `console` seçiliyse uygulama açılmasın.
    Gönderim hatası `sms_message` tablosuna yazılıyor, panelde görünüyor.

- [ ] 🔴 **Sunucu kurulumu ve dağıtım dosyaları**
  - Java 21, PostgreSQL, Caddy (HTTPS, `/api` → backend, geri kalanı frontend `dist`).
  - Dağıtım dosyaları repoda yok: Caddyfile, systemd servisi (ya da Dockerfile) ve bir
    kurulum betiği eklenmeli; JVM saat dilimi artık önemsiz (K3).
  - Ortam değişkenleri: `DEPLOY_NOTLARI.md` bölüm 2. `JPA_DDL_AUTO` / `JPA_SHOW_SQL`
    verilmemeli (O1 varsayılanları güvenli), `SPRING_PROFILES_ACTIVE=dev` olmamalı,
    `APP_COOKIE_SECURE=true`, `APP_CORS_ORIGINS`, `APP_PUBLIC_BASE_URL`.

- [ ] 🔴 **Çıkış kontrol listesini uygula** (`DEPLOY_NOTLARI.md` bölüm 1, 4, 5)
  - Canlıdaki son migration'ı bul; V20 (timestamptz) ve V21 (müşteri çakışması)
    öncesi sorguları çalıştır; yedek al; `validate` nedeniyle canlı şemanın
    migration'larla uyumunu yedeğin bir kopyasında dene.
  - Uptime izleme `/api/database-check` kullanıyorsa `/api/health`'e çevir.

- [ ] 🟠 **Telefon doğrulaması (Firebase)**
  - Backend: `FIREBASE_PROJECT_ID`. Frontend: `.env.production` içine `VITE_FIREBASE_*`
    değerleri; Firebase konsolunda canlı alan adını yetkili alan adlarına ekle, web
    API anahtarını alan adıyla kısıtla.
  - Yerelde frontend Firebase'i açık, backend kapalı olduğu için müşteri girişi
    arayüzden denenemiyor; canlıda ikisi birlikte ayarlanmalı.

- [ ] 🟠 **`request-code` için istek sınırı (rate limit)** — SMS maliyeti nedeniyle
  gerçek SMS açılmadan önce.
  - Bugün var olan: `CustomerAuthService.requestCode` içinde veritabanına dayalı
    sınırlar (aynı numaraya 60 sn'de bir, numara başına saatte 5, IP başına saatte 20).
  - Yapılacak: istek controller'a gelmeden önce çalışan sınır (Bucket4j ya da Caddy),
    IP başına ve işletme başına günlük toplam SMS tavanı, aşımda `429` + `Retry-After`;
    `verify-code` ve `firebase-login` için IP başına deneme sınırı.

- [ ] 🟠 **Otomatik veritabanı yedeği**
  - Günlük `pg_dump -Fc`, en az 14 gün saklama, sunucu dışına kopya; ayda bir
    `pg_restore` ile geri yükleme denemesi.

- [ ] 🟠 **Push bildirim anahtarları**
  - `APP_PUSH_PUBLIC_KEY` / `APP_PUSH_PRIVATE_KEY` ortam değişkeni olarak sabitlenmeli;
    anahtar değişirse cihaz izinleri sıfırlanır.

- [ ] 🟠 **KVKK (öneri)**
  - Başvuru formu ve müşteri telefon girişi kişisel veri topluyor: aydınlatma metni /
    gizlilik sayfası ve formdaki onay metninden bu sayfaya bağlantı.

- [ ] 🟡 **Tanıtım sayfası videolarının yeri**
  - Şu an `frontend/public/videos/` altında, git içinde (~21 MB; `.gitignore` istisnası).
    Videolar sık değişecekse Git LFS ya da CDN / nesne depolama düşünülmeli.
  - Sunucu `.mp4` dosyalarını `Accept-Ranges` ile (kısmi istek) ve uzun önbellek
    süresiyle vermeli; bölüme atlama buna dayanıyor. Caddy varsayılan olarak destekler.

---

## İlk müşterilerden sonra

### Randevu ve iş kuralları

- [ ] 🟠 **O4: Randevu durumları, Geldi/Gelmedi, değişiklik geçmişi**
  v1.0'da yapılan küçük kısım: geçmiş bir randevunun iptalinde hiçbir SMS/bildirim
  gitmiyor ve geçmiş randevu ertelenemiyor (`PastAppointmentChangesTest`). Geri kalanı:
  - **Durumlar:** `BOOKED` (Aktif / Geçti, işaretlenmedi), `COMPLETED` (Geldi),
    `NO_SHOW` (Gelmedi, yeni — CHECK kuralına eklenmeli), `CANCELLED` (İptal).
  - **İzinli geçişler** (tek yerde, `AppointmentStatus` geçiş tablosu; izinsiz geçiş 400):
    | Geçiş | Kim | Ne zaman |
    |---|---|---|
    | BOOKED → CANCELLED | Müşteri | Yalnızca gelecekte ve iptal süresi içinde |
    | BOOKED → CANCELLED | İşletme | Her zaman (geçmişte = yanlış kayıt düzeltmesi, bildirim yok) |
    | BOOKED → COMPLETED / NO_SHOW | İşletme / sistem | Yalnızca başlangıç saatinden sonra |
    | COMPLETED ↔ NO_SHOW | İşletme | Yanlış işaretlemeyi düzeltme |
    | COMPLETED / NO_SHOW → BOOKED | İşletme | "İşareti geri al" |
    | CANCELLED → herhangi biri | — | İzin yok; gerekirse yeni randevu |
    | Erteleme | İşletme | Yalnızca gelecekteki BOOKED (v1.0'da yapıldı) |
  - **Otomatik tamamlama (karma):** İşletme panelde "Geldi / Gelmedi" işaretler;
    işaretlenmeyenler bitişten 24 saat sonra zamanlayıcıyla `COMPLETED` olur (aktör
    `SYSTEM`). Migration'da bitişinden 24 saati geçmiş `BOOKED` kayıtlar `COMPLETED` yapılır.
    Müşteri kartında "Geldi" ve gelir yalnızca `COMPLETED`'dan; "Gelmedi" ayrıca sayılır.
  - **Değişiklik geçmişi:** Yalnızca eklenen `appointment_history` tablosu: zaman, aktör
    (`CUSTOMER` / `BUSINESS` / `SYSTEM`) + yönetici kimliği, işlem (`CREATED`,
    `RESCHEDULED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`, `REVERTED`), önceki/yeni durum,
    erteleme için eski/yeni saat, isteğe bağlı neden (≤ 200 karakter). Hızlı liste için
    `appointment` üzerinde özet: `status_changed_at`, `status_changed_by`, `cancel_reason`.
  - **İptal nedeni:** İşletme hızlı seçenekler ("Müşteri aradı", "Personel yok", "İşletme
    kapalı", "Diğer") + isteğe bağlı not; müşteri isteğe bağlı kısa neden (zorunlu değil).
  - **Panelde:** "İptal · müşteri" / "İptal · işletme" / "Geldi" / "Gelmedi" etiketleri;
    geçmiş ve işaretlenmemiş randevularda "Geldi / Gelmedi" düğmeleri; randevu
    ayrıntısında zaman çizelgesi ("28 Kas 14:05 · Müşteri iptal etti · *Hastayım*").
    Müşteri "Randevularım"da yalnızca kimin iptal ettiğini görür, işletmenin notunu görmez.
    Eski iptaller "İptal · kayıt yok"; V21 otomatik iptali `SYSTEM`.
  - **Bildirim:** COMPLETED / NO_SHOW işaretlemesinde SMS yok.

- [ ] 🟡 **Slot adımı ayarlanabilir olsun** — bugün slot adımı hizmet süresine eşit;
  süreleri farklı hizmetler karışınca takvimde boşluk kalıyor (ör. 15 dk adım).

### Güvenlik ve oturum

- [ ] 🟠 **İki panelin oturum çakışması** (v1.0 öncesinden)
  - **Sorun:** İşletme paneli ve platform paneli aynı tarayıcıda aynı `JSESSIONID`
    çerezini paylaşıyor; iki giriş ucu da eski oturumu siliyor
    (`AdminAuthController`, `PlatformAdminAuthController`). Birine giriş diğerinin
    oturumunu bitiriyor. v1.0'da en azından işletme paneli bu durumda "Oturum sona erdi"
    gösteriyor (401).
  - **Çözüm:** `invalidate()` yerine `changeSessionId()` + yalnızca o rolün oturum
    alanlarını yazmak; panel sekmeye dönünce oturumu yeniden kontrol etsin. Uzun vadede
    platform paneli ayrı alt alan adında.
  - Platform panelinde ortak istek fonksiyonu yok; 401'i oturum uyarısına çevirmesi de
    bu maddeyle birlikte yapılmalı.

- [ ] 🟡 **Platform yöneticisi pasife alınınca açık oturum sürüyor**; platform oturumuna
  süre sınırı yok.

### Performans

- [ ] 🟡 **`by-date` ucu kullanılmıyor / sayfalama yok** (analiz: O7)
  - İşletme paneli bütün randevu geçmişini tek seferde çekip tarayıcıda süzüyor.
  - Çözüm: tarih aralığı (`from`, `to`) ve `Pageable` destekli uçlar; takvim yalnızca
    görünen aralığı, liste sayfa sayfa istesin. Müşteri ve platform işletme listeleri de.

### Kod kalitesi

- [ ] 🟡 **Unutulmuş debug logları** — `frontend/src/AdminAppointments.jsx` çalışma
  saatleri yüklemesinde "Günler state öncesi / güncellendi"; backend'de
  `GlobalExceptionHandler` ve `PlatformAdminBootstrap` `System.out.println` kullanıyor.
  ESLint'e `no-console`, backend'de SLF4J.
- [ ] 🟡 **Kullanılmayan varsayılan Spring kullanıcısı** — açılışta "Using generated
  security password" uyarısı; `UserDetailsServiceAutoConfiguration` hariç tutulmalı.
- [ ] 🟡 **Bilinmeyen kayıt 500 dönüyor** (analiz: O5) — `NoSuchElementException` için
  404 dönen handler (ör. olmayan işletme adresi).
- [ ] 🟡 **`AdminAppointments.jsx` lint hataları** — `useEffect` içinde state güncelleme
  (`react-hooks/set-state-in-effect`, v1.0 öncesinden).
- [ ] 🟡 **Büyük frontend dosyaları ve router** — `AdminAppointments.jsx` ~4200 satır;
  sayfalar elle seçiliyor. Bileşenlere bölme ve bir router.
- [ ] 🟡 **Tekrarlanan yetki kodu** — `AdminAppointmentController` ve
  `BusinessSettingsController` kendi `checkAdmin`'ini, diğerleri `AdminAccessService`'i
  kullanıyor; platform kontrolü dört controller'da kopya. Kurallar artık `SecurityConfig`'te
  olduğu için controller kontrolleri sadeleştirilebilir. Controller'lardaki eski
  `@CrossOrigin(localhost…)` notları da silinmeli.

### Tanıtım sitesi

- [ ] 🟡 **Sunucu hata mesajları İngilizce sayfada Türkçe** — başvuru formunda sunucunun
  döndürdüğü doğrulama mesajları (ör. geçersiz telefon) Türkçe; hata kodu + istemcide çeviri.
- [ ] 🟡 **İlk açılışta kısa başlık/dil kayması** — `index.html` `lang="tr"` ile yükleniyor,
  İngilizce tercihte React açılana kadar başlık Türkçe görünüyor.

### Abonelik

- [ ] 🟠 **İlk ödeme gelmeden gecikme sayılmıyor** (ör. esmia)
  - `PlatformBillingService.suspendOverdue` yalnızca en az bir kez ödeme yapmış
    işletmeleri askıya alıyor (bilinçli: "deneme işletmeleri kapanmaz"); ücreti tanımlı
    olup hiç ödemeyen işletme süresiz açık kalıyor.
  - Çözüm: `trial_ends_on`; deneme bittiyse ilk ödeme yokken de bekleme süresi sonunda
    askıya al; panelde "Deneme" ve "İlk ödeme bekleniyor" ayrı.

### SaaS'a dönüşüm (analiz: S1–S5)

- [ ] 🟠 **S1 Tek kullanıcı/rol modeli** — kullanılmayan `app_user` + `business_membership`
  (OWNER/MANAGER/STAFF) ile ayrı `business_admin` tablosu birleşmeli.
- [ ] 🟠 **S2 Merkezi kiracı (tenant) bağlamı** — `business_id` filtreleri elle yazılıyor;
  Hibernate filtresi ya da PostgreSQL RLS.
- [ ] 🟠 **S3 Yatay ölçek** — oturumlar bellekte (Spring Session JDBC/Redis); zamanlanmış
  işler her sunucuda çalışır (ShedLock).
- [ ] 🟠 **S4 Plan ve ödeme** — plan/özellik sınırları ve ödeme sağlayıcısı (iyzico/Stripe);
  bugün ödemeler elle kaydediliyor.
- [ ] 🟡 **S5 Sektör şablonları ve dil** — Türkiye'ye özel telefon biçimi, sabit sektör
  listesi, panel ve müşteri sayfasındaki Türkçe metinler (tanıtım sitesi v1.0'da TR/EN).
