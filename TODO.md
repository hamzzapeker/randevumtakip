# Yapılacaklar

Öncelik: 🔴 yüksek · 🟠 orta · 🟡 düşük

## Güvenlik ve oturum

- [x] 🟠 **401/403 mesaj gerilemesi** (K2 değişikliğiyle geldi) — **yapıldı**
  - Backend: gerekli rol yoksa 401 `UNAUTHENTICATED`, rol var ama işletme yanlışsa
    403 `FORBIDDEN`; listede olmayan yollar girişliyken 403 kalır. Frontend
    (`adminFetch`): 403'te anlamlı mesaj. `SecurityRulesTest` güncellendi (334 senaryo).
  - Not: platform panelinde ortak istek fonksiyonu yok; 401'i oturum uyarısına
    çevirmesi "İki panelin oturum çakışması" maddesiyle birlikte ele alınmalı.
  - **Sorun:** Tarayıcıda platform yöneticisi oturumu varken işletme paneli bir istek
    attığında backend artık 401 yerine 403 dönüyor (kullanıcı "giriş yapmış ama yetkisiz"
    sayılıyor). Panelin ortak istek fonksiyonu yalnızca 401'de "Oturum sona erdi. Lütfen
    yeniden giriş yap." diyor (`frontend/src/AdminAppointments.jsx:69`); 403'te yönetici
    yalnızca "Randevular alınamadı." görüyor ve nedenini anlayamıyor.
  - **Çözüm (backend):** `SecurityConfig` içinde gerekli rol hiç yoksa (ör. işletme
    yöneticisi değilse) 401 `UNAUTHENTICATED`, rol var ama adresteki `{businessId}`
    oturumdakiyle eşleşmiyorsa 403 `FORBIDDEN` dönsün. `SecurityRulesTest` buna göre
    güncellenmeli ("platform yöneticisi işletme uçlarında" senaryoları 401 olur).
  - **Çözüm (frontend):** 403 için de anlamlı bir mesaj göster (ör. "Bu işlem için
    yetkin yok. Farklı bir hesapla giriş yapmış olabilirsin."), yanıttaki `code`
    alanına göre karar ver.

- [x] 🟡 **CSRF reddi "yetkin yok" olarak görünüyor** — **yapıldı**
  - **Sorun:** Geçersiz ya da eksik CSRF tokenı, yetkisizlikle aynı 403 `FORBIDDEN`
    koduyla dönüyor. İşletme paneli bu durumda "Farklı bir hesapla giriş yapmış
    olabilirsin" diyor; asıl sebep sayfanın eski kalmış olması.
  - **Çözüm:** Backend CSRF reddinde 403 `CSRF_INVALID` dönsün; panel "Sayfanın süresi
    doldu, lütfen sayfayı yenile" göstersin.

- [ ] 🟠 **İki panelin oturum çakışması** (K2'den önce de vardı)
  - **Sorun:** İşletme paneli ve platform paneli aynı tarayıcıda aynı `JSESSIONID`
    çerezini paylaşıyor. İki giriş ucu da girişte eski oturumu siliyor
    (`AdminAuthController.java:106`, `PlatformAdminAuthController.java:73`). Birine giriş
    yapmak diğerinin oturumunu bitiriyor; diğer panel ekranda girişli görünmeye devam
    ediyor ama veri gelmiyor. İki yönde de doğrulandı.
  - **Çözüm:** Kısa vadede: `invalidate()` yerine `changeSessionId()` + yalnızca o
    rolün oturum alanlarını yazmak (diğer rolün alanları korunur, oturum sabitleme
    koruması da kalır). Panel, `admin/me` / platform kontrolünü sekmeye dönüldüğünde
    (visibilitychange) tekrar yapıp oturum düştüyse giriş ekranına dönsün.
    Uzun vadede: platform paneli ayrı bir alt alan adında (ör. `yonetim.` ) çalışsın,
    çerezler zaten ayrılır.

- [ ] 🟠 **`request-code` için istek sınırı (rate limit)**
  `POST /api/businesses/{businessId}/customer-auth/request-code` herkese açık ve her
  çağrı SMS gönderiyor (maliyet + SMS bombalama riski).
  - Bugün var olan: `CustomerAuthService.requestCode` içinde veritabanına dayalı
    sınırlar (aynı numaraya 60 sn'de bir, numara başına saatte 5, IP başına saatte 20).
    Bunlar istek veritabanına ulaştıktan sonra çalışıyor ve işletme başına değil,
    tek tek numara/IP başına sayıyor.
  - Yapılacak: istek controller'a gelmeden önce çalışan bir sınır (ör. Bucket4j veya
    Caddy/ters vekil seviyesinde), IP başına ve işletme başına günlük toplam SMS
    tavanı, aşımda `429` + `Retry-After`.
  - `verify-code` ve `firebase-login` için de IP başına deneme sınırı düşünülmeli.
  - `SecurityConfig` içinde bu yolun yanına TODO notu düşüldü.

## Randevu mantığı

- [x] 🟠 **Aynı müşteri aynı saatte birden fazla randevu alabiliyor** (analiz: O3) — **yapıldı (V21)**
  - Müşteri online randevusunda: en fazla 30 gün ileri, aynı anda en fazla 3 aktif
    randevu (ikisi de işletme ayarı), aynı müşteri çakışan saate ikinci randevu alamaz,
    gönderilen saat gerçekten boş bir slot olmalı. Panelden elle randevuda yalnızca
    müşteri çakışması kontrol edilir. Veritabanında `ex_appointment_customer_no_overlap`.
  - **Sorun:** Çakışma kuralı (`ex_appointment_no_overlap`) yalnızca çalışan bazında.
    Aynı müşteri, farklı çalışanlara aynı saate randevu alabiliyor. Geliştirme
    veritabanında örnek var: 20 Kasım 09:30, "Hamza Pekerr" için iki aktif randevu.
    Müşteri başına toplam aktif randevu sınırı da yok.
  - **Çözüm:** `AppointmentService.createAppointment` içinde müşterinin o aralıkta
    iptal edilmemiş başka randevusu var mı kontrolü; son savunma olarak veritabanında
    `customer_id` + `tsrange` için ikinci bir EXCLUDE kuralı (customer_id NULL olan eski
    kayıtlar hariç). İşletme ayarına bağlı "aynı anda en fazla N aktif randevu" sınırı.
    Yönetici panelinden elle eklenen randevular için uyarı verip onayla geçilebilir.

## Performans

- [ ] 🟡 **`by-date` ucu kullanılmıyor / sayfalama yok** (analiz: O7)
  - **Sorun:** İşletme paneli tarih görünümü için `GET .../appointments/by-date`
    ucunu kullanmıyor; `GET .../appointments` ile işletmenin bütün randevu geçmişini
    tek seferde çekip tarayıcıda süzüyor. Randevu sayısı arttıkça panel yavaşlar.
  - **Çözüm:** Backend'de tarih aralığı (`from`, `to`) ve `Pageable` destekli liste ucu;
    frontend'de takvim/günlük görünüm yalnızca görünen aralığı, liste görünümü sayfa
    sayfa istesin. Müşteri listesi ve platform işletme listesi için de aynısı.

## Kod kalitesi

- [ ] 🟡 **Unutulmuş debug logları**
  - **Sorun:** `frontend/src/AdminAppointments.jsx:439` ve `:441` her çalışma saati
    yüklemesinde konsola "Günler state öncesi / güncellendi" yazıyor. Backend'de de
    `GlobalExceptionHandler` ve `PlatformAdminBootstrap` `System.out.println` kullanıyor.
  - **Çözüm:** Frontend'deki `console.log` satırlarını sil, ESLint'e `no-console`
    (warn/error hariç) kuralı ekle. Backend'de SLF4J logger'a geç.

- [ ] 🟡 **Kullanılmayan varsayılan Spring kullanıcısı**
  - **Sorun:** Açılışta "Using generated security password" uyarısı basılıyor.
    Giriş formu ve basic auth kapalı olduğu için açık değil ama gereksiz.
  - **Çözüm:** `UserDetailsServiceAutoConfiguration`'ı hariç tut.

## Abonelik

- [ ] 🟠 **İlk ödeme gelmeden gecikme sayılmıyor** (ör. esmia)
  - **Sorun:** `PlatformBillingService.suspendOverdue`
    (`backend/.../billing/PlatformBillingService.java:154-170`) yalnızca en az bir kez
    ödeme yapmış (`paid_until IS NOT NULL`) işletmeleri askıya alıyor. Bu bilinçli bir
    tasarım ("ücretsiz/deneme işletmeleri kapanmaz") ama sonucu: aylık ücreti tanımlı
    olup hiç ödeme yapmayan işletme süresiz açık kalıyor ve panelde "Gecikmiş" sayılmıyor.
    esmia'da ücret ₺1.500 tanımlı, ödeme yok, durum aktif.
  - **Çözüm:** İşletmeye deneme bitiş tarihi (`trial_ends_on`) ekle; ücret tanımlıysa
    ve deneme bittiyse `paid_until` yokken de bekleme süresi sonunda askıya al.
    Platform panelinde "Deneme süresi" ve "İlk ödeme bekleniyor" durumlarını ayrı göster.

## İlk müşterilerden sonra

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
