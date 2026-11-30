# Canlıya çıkış notları

Bu dosya canlıya yükleme yapılacağı gün kullanılmak üzere tutulur.
**Kural:** Her yeni Flyway migration'ı eklendiğinde aşağıdaki "Migration kayıtları"
tablosu ve ilgili migration bölümü aynı commit'te güncellenir.

## Durum

| | |
|---|---|
| Canlıya en son yüklenen commit | **Bilinmiyor**: repo 30.11.2026'da git'e alındı, öncesinin kaydı yok |
| Canlıdaki son migration | **Bilinmiyor**: çıkıştan önce aşağıdaki sorguyla bak |
| Repodaki son migration | `V21__customer_booking_rules.sql` |
| Canlıya bekleyen commit'ler | `bb29390` (K1), `ecee489` (K2), `614605d` (401/403), `b6abaf8` (K3, V20), O3 (V21), ve sonrası |

```sql
-- Canlıda hangi migration'lar çalışmış?
SELECT version, description, installed_on, success
FROM flyway_schema_history ORDER BY installed_rank DESC LIMIT 5;
```

---

## 1. Çıkış öncesi kontrol listesi

- [ ] **Yedek al** (canlı sunucuda, uygulamayı durdurmadan önce):
  ```bash
  pg_dump -h localhost -U <kullanici> -d randevumonline -Fc \
    -f ~/randevu-yedekler/randevu_$(date +%F_%H%M)_deploy-oncesi.backup
  pg_restore --list <dosya> | grep -E "TABLE (public )?(appointment|business) "
  ```
  Yedek dosyası boşsa ya da `pg_restore --list` hata verirse **çıkışı durdur**.
- [ ] Canlıdaki son migration'ı not et (yukarıdaki sorgu).
- [ ] Bu dosyadaki, canlıdaki sürümden sonraki bütün migration bölümlerini oku;
      "Çıkış öncesi sorgu" olanları canlıda çalıştır.
- [ ] Sunucunun saat dilimini not et (K3 sonrası önemi kalmaz ama kayıt için):
  ```bash
  timedatectl | grep "Time zone"
  ps -o args= -C java            # -Duser.timezone var mı?
  psql -d randevumonline -c "show timezone;"
  ```
- [ ] Ortam değişkenlerini kontrol et (bölüm 2).
- [ ] Bakım için düşük trafikli bir saat seç (migration'lar tabloyu kısa süre kilitler).

## 2. Canlıda gerekli ortam değişkenleri

Spring, `app.x.y` ayarlarını `APP_X_Y` ortam değişkeninden de okur.

| Değişken | Canlı değeri | Not |
|---|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | canlı veritabanı | Zorunlu |
| `JPA_DDL_AUTO` | **verme** (varsayılan `validate`) | O1'den beri varsayılan `validate`: Hibernate şemaya dokunmaz, uyumsuzlukta uygulama açılmaz. **Asla `update` verme** |
| `JPA_SHOW_SQL` | **verme** (varsayılan `false`) | O1'den beri varsayılan kapalı; açılırsa SQL loglarına müşteri verisi düşer |
| `SPRING_PROFILES_ACTIVE` | **verme / `dev` OLMAMALI** | `dev` profili yalnızca yerel geliştirme içindir (SQL logları açık) |
| `APP_PUBLIC_BASE_URL` | `https://randevumtakip.com` | SMS bağlantıları ve PWA |
| `APP_CORS_ORIGINS` | `https://randevumtakip.com` | |
| `APP_COOKIE_SECURE` | **`true`** | HTTPS arkasında |
| `FIREBASE_PROJECT_ID` | Firebase proje kimliği | Boşsa müşteri kodları yalnızca loga yazılır |
| `APP_SMS_PROVIDER` | gerçek sağlayıcı | Şu an yalnızca `console` var (TODO: O6) |
| `APP_PUSH_PUBLIC_KEY`, `APP_PUSH_PRIVATE_KEY` | VAPID anahtarları | Boşsa veritabanında üretilir; değişirse cihaz izinleri sıfırlanır |
| `PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_PASSWORD` | yalnızca ilk kurulumda | Hesap varsa dokunulmaz |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_BUSINESS_ID` | genelde boş | Tek işletmeli dönemden kalma |

## 3. Kod değişikliklerinin canlıya etkisi (migration dışı)

### O1: güvenli varsayılanlar
- `application.properties`: `ddl-auto=validate`, `show-sql=false` varsayılan. Eskiden
  canlıda `JPA_DDL_AUTO=none` ve `JPA_SHOW_SQL=false` verilmesi gerekiyordu; artık
  verilmezse de güvenli. Canlıda bu değişkenler önceden tanımlıysa (`none`/`false`)
  zararı yok; `update` ya da `true` tanımlıysa **kaldır**.
- `validate` nedeniyle: canlı şema migration'larla birebir değilse (ör. geçmişte
  `ddl-auto=update` ile elle eklenmiş sütunlar eksik/fazla) uygulama **açılmaz**.
  Çıkıştan önce yerelde, canlı yedeğin bir kopyasına karşı uygulamayı başlatıp dene.
- Yerel geliştirme: `application-dev.properties` (`-Dspring-boot.run.profiles=dev`,
  `.claude/launch.json` böyle başlatır).

### K1 + K2: güvenlik kuralları (`bb29390`, `ecee489`, `614605d`)
- Bütün yetki kuralları `SecurityConfig`'te; listede olmayan adresler artık **reddediliyor**.
  Dışarıdan çağrılan, listede olmayan bir adres varsa (izleme, webhook) çıkıştan önce eklenmeli.
- **`/api/database-check` artık yalnızca platform yöneticisine açık.** Uptime izleme
  bu adresi kullanıyorsa **`/api/health`** adresine çevir.
- 401/403 yanıtları JSON: `{"code":"UNAUTHENTICATED|FORBIDDEN|CSRF_INVALID","error":…,"message":…}`.
  Rol yoksa 401, rol var ama işletme yanlışsa 403 `FORBIDDEN`, CSRF tokenı eksik/eski
  ise 403 `CSRF_INVALID` ("Sayfanın süresi doldu, lütfen sayfayı yenile.").
- Frontend ve backend **birlikte** yüklenmeli (`adminFetch` 403 mesajı).
- Açık oturumlar uygulama yeniden başlayınca düşer; yöneticiler yeniden giriş yapar.
  Müşteriler "beni hatırla" çereziyle otomatik içeri alınır.

## 4. Çıkış sonrası kontrol

```bash
curl -s https://<alan-adi>/api/health                       # 200, "UP"
curl -s -o /dev/null -w "%{http_code}\n" https://<alan-adi>/api/businesses          # 401
curl -s -o /dev/null -w "%{http_code}\n" https://<alan-adi>/api/database-check      # 401
curl -s https://<alan-adi>/api/businesses/slug/<bir-isletme>  # 200
```
- [ ] Uygulama logunda `Successfully validated N migrations` ve `Schema "public" is up to date` / `Successfully applied`.
- [ ] Müşteri sayfası açılıyor, boş saatler görünüyor.
- [ ] İşletme paneline giriş, randevu listesi, çalışma saatleri.
- [ ] Platform paneline giriş, işletme listesi.

## 5. Geri dönüş

Flyway migration'ları kendiliğinden geri alınmaz. Sorun çıkarsa:
1. Uygulamayı durdur.
2. Bir önceki sürümün jar'ını / frontend'ini geri koy.
3. Veritabanını çıkış öncesi yedekten geri yükle:
   ```bash
   pg_restore -h localhost -U <kullanici> -d randevumonline --clean --if-exists <yedek-dosyasi>
   ```
   Not: Yedekten sonra alınan randevular kaybolur; geri dönüş kararı buna göre verilmeli.

---

## Migration kayıtları

| Sürüm | Dosya | Ne yapar | Veriyi değiştirir mi? | Durum |
|---|---|---|---|---|
| V1–V19 | mevcut | Çekirdek şema … müşteri push | — | Repoda var; canlıdaki son sürüm bilinmiyor |
| V20 | `V20__appointment_timestamptz.sql` | K3: `appointment` zamanlarını `timestamptz`'e çevirme | Evet (dönüşüm) | Repoda; yerelde 30.11.2026'da uygulandı (0,55 sn, 35 randevu) |
| V21 | `V21__customer_booking_rules.sql` | O3: aynı müşteri için çakışma kuralı + işletme ayarları | Evet (çakışan geçmiş kayıtlar iptal) | Repoda; yerelde 30.11.2026'da uygulandı (0,52 sn, 1 randevu otomatik iptal) |

Her migration için aşağıdaki şablon doldurulur:

```
### Vxx__ad.sql
- Ne yapar:
- Veri etkisi:
- Çıkış öncesi sorgu (canlıda çalıştır, sonucu not et):
- Çalışma süresi / kilit:
- Uygulama sürümüyle bağımlılığı (eski jar bu şemayla çalışır mı?):
- Geri dönüş:
```

### V20__appointment_timestamptz.sql — K3 saat dilimi
- **Ne yapar:** `appointment.start_time`, `end_time`, `reminder_sent_for`, `created_at`
  sütunlarını `timestamp`'ten `timestamptz`'e çevirir; `ex_appointment_no_overlap`
  kısıtını `tstzrange` ile yeniden kurar. Dönüşüm için `pg_temp` içinde geçici bir
  fonksiyon kullanır ve sonunda siler (veritabanında iz kalmaz).
- **Veri etkisi:** `start_time`/`end_time`/`reminder_sent_for` her randevunun
  işletmesinin `business.timezone` değeriyle zaman anına çevrilir (ekranda görünen saat
  değişmez: İstanbul 10:30 → `07:30 UTC` saklanır, yine 10:30 gösterilir).
  `created_at` veritabanının `TimeZone` ayarıyla çevrilir. Kayıt silinmez.
- **Kod tarafı (aynı sürüm):** tek `Clock` bean'i (`TimeConfig`), `BusinessClock`
  (işletmenin saatiyle şu an/bugün), `Appointment` içinde `Instant startAt/endAt`.
  API'nin döndürdüğü saat biçimi değişmedi (işletme saatiyle, ofsetsiz); frontend
  değişikliği yok. **JVM'in saat dilimi artık sonucu etkilemez.**
- **Çalışma süresi / kilit:** Yerelde 35 randevuda 0,55 sn. Tablo yeniden yazılır
  (`ACCESS EXCLUSIVE` kilit); randevu sayısıyla doğru orantılı.
- **Çıkış sonrası kontrol:**
  ```sql
  SELECT data_type FROM information_schema.columns
  WHERE table_name = 'appointment' AND column_name = 'start_time';  -- timestamp with time zone
  ```
  Bilinen bir randevunun panelde/müşteri sayfasında aynı saatte göründüğünü kontrol et.
- **Çıkış öncesi sorgu:**
  ```sql
  SELECT timezone, count(*) FROM business GROUP BY timezone;
  SHOW timezone;  -- created_at dönüşümü bu değeri kullanır
  ```
  Veritabanının `TimeZone` ayarı geçmişte değiştirildiyse `created_at` değerleri
  kayabilir; o durumda çıkıştan önce kontrol et.
- **Uygulama bağımlılığı:** Eski jar yeni şemayla **çalışmaz** (entity `Instant`
  bekleyecek). Jar ve migration birlikte yüklenmeli.
- **Geri dönüş:** Yedekten geri yükleme.

### V21__customer_booking_rules.sql — O3 müşteri randevu kuralları
- **Ne yapar:** `business` tablosuna `max_booking_days_ahead` (varsayılan 30, 1–365) ve
  `max_active_appointments_per_customer` (varsayılan 3, 1–20) ayarları; aynı müşterinin
  iptal edilmemiş, saatleri çakışan randevularını engelleyen
  `ex_appointment_customer_no_overlap` kuralı (müşteri kaydı olmayan eski randevular hariç).
- **Veri etkisi:** Geçmişte kalmış çakışmalarda önce oluşturulan korunur, sonraki
  `CANCELLED` yapılır ve notuna `[V21: aynı müşterinin çakışan randevusu, otomatik iptal]`
  eklenir (silme yok, SMS gitmez). **Gelecekteki** bir çakışma varsa migration
  `RAISE EXCEPTION` ile durur ve hiçbir değişiklik kalmaz; elle karar gerekir.
  30 gün / 3 randevu sınırları mevcut kayıtlara dokunmaz, yalnızca yeni randevulara uygulanır.
- **Kod tarafı (aynı sürüm):** müşterinin online randevusunda 4 kural (ileri tarih,
  aktif randevu sınırı, müşteri çakışması, saat gerçekten boş slot mu); panelden elle
  eklenen randevularda yalnızca müşteri çakışması. Müşteri sayfasının `day-schedule`
  ucu sınırın ötesindeki günleri boş döner. İşletme ayarlarında iki yeni alan
  (frontend de güncellendi). **Frontend ve backend birlikte yüklenmeli.**
- **Çalışma süresi / kilit:** Yerelde 0,52 sn. Kısıt eklenirken `appointment` kilitlenir.
- **Çıkış öncesi sorgu:**
  ```sql
  SELECT a.id, b.id, a.customer_id, a.start_time, b.start_time, a.start_time > now() AS gelecekte
  FROM appointment a JOIN appointment b
    ON a.customer_id = b.customer_id AND a.id < b.id
   AND a.status <> 'CANCELLED' AND b.status <> 'CANCELLED'
   AND tstzrange(a.start_time, a.end_time, '[)') && tstzrange(b.start_time, b.end_time, '[)');
  ```
  (V20'den önce çalıştırılıyorsa `tstzrange` yerine `tsrange` kullan.)
  `gelecekte = true` satır varsa çıkıştan önce o randevulardan birini elle iptal et.
- **Geri dönüş:** Yedekten geri yükleme.
