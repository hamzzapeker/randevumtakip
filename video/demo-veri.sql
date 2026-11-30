-- =====================================================================
-- Video ve saha sunumu için DEMO İŞLETMESİ: "Serenza Saç Atölyesi"
-- =====================================================================
-- Uydurma bir işletme; gerçek bir işletmeye, kişiye ya da adrese ait değildir.
-- Müşteri telefonları yalnızca 555 ile başlayan sahte numaralardır.
--
-- Tekrar kurulabilir: her çalıştırıldığında işletmeyi ilk haline döndürür
-- (ayarlar, çalışanlar, hizmetler, saatler, müşteriler, randevular, SMS geçmişi).
-- Tarihler çalıştırıldığı güne göre hesaplanır (İstanbul saati); pazar günleri
-- işletme kapalı olduğu için atlanır.
--
-- Demo YÖNETİCİ HESABINA DOKUNMAZ (kullanıcı adı: serenza.demo). Hesap ve
-- şifresi video/demo-yonetici.ps1 ile ayrıca oluşturulur; şifre hiçbir
-- dosyada tutulmaz.
--
-- Çalıştırma (geliştirme veritabanı):
--   psql -h localhost -U postgres -d randevumonline -v ON_ERROR_STOP=1 -f video/demo-veri.sql
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- İşletme
-- ---------------------------------------------------------------------
INSERT INTO business (
    id, name, slug, timezone, status, description, phone, address,
    map_url, instagram, customer_cancel_min_hours,
    sms_confirmation, sms_changes, sms_reminder, reminder_hours_before,
    notify_owner, notify_phone, monthly_fee, paid_until, suspended_reason,
    max_booking_days_ahead, max_active_appointments_per_customer)
VALUES (
    'de300000-0000-4000-8000-000000000001',
    'Serenza Saç Atölyesi',
    'serenza-atolyesi',
    'Europe/Istanbul',
    'ACTIVE',
    'Nişantaşı''nda kişiye özel saç tasarımı, renk ve bakım. Her randevu yalnızca size ayrılır.',
    '+902125550147',
    'Mavi Zambak Sokağı No: 14, Nişantaşı / İstanbul',
    NULL,
    NULL,
    6,
    TRUE, TRUE, TRUE, 3,
    FALSE, NULL, NULL, NULL, NULL,
    30, 3)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    slug = EXCLUDED.slug,
    timezone = EXCLUDED.timezone,
    status = EXCLUDED.status,
    description = EXCLUDED.description,
    phone = EXCLUDED.phone,
    address = EXCLUDED.address,
    map_url = EXCLUDED.map_url,
    instagram = EXCLUDED.instagram,
    customer_cancel_min_hours = EXCLUDED.customer_cancel_min_hours,
    sms_confirmation = EXCLUDED.sms_confirmation,
    sms_changes = EXCLUDED.sms_changes,
    sms_reminder = EXCLUDED.sms_reminder,
    reminder_hours_before = EXCLUDED.reminder_hours_before,
    notify_owner = EXCLUDED.notify_owner,
    notify_phone = EXCLUDED.notify_phone,
    monthly_fee = EXCLUDED.monthly_fee,
    paid_until = EXCLUDED.paid_until,
    suspended_reason = EXCLUDED.suspended_reason,
    max_booking_days_ahead = EXCLUDED.max_booking_days_ahead,
    max_active_appointments_per_customer = EXCLUDED.max_active_appointments_per_customer,
    updated_at = now();

-- ---------------------------------------------------------------------
-- Eski demo verisini temizle (yönetici hesabı hariç)
-- ---------------------------------------------------------------------
DELETE FROM sms_message                WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM customer_otp               WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM customer_remember_token    WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM customer_push_subscription WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM push_subscription          WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM appointment                WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM staff_time_off             WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM staff_working_hours        WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM staff_service              WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM business_time_off          WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM business_working_hours     WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM customer                   WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM service_offering           WHERE business_id = 'de300000-0000-4000-8000-000000000001';
DELETE FROM staff                      WHERE business_id = 'de300000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------
-- Çalışma saatleri: Pazartesi–Cumartesi 10:00–20:00, Pazar kapalı
-- ---------------------------------------------------------------------
INSERT INTO business_working_hours (id, business_id, day_of_week, open_time, close_time, closed)
SELECT gen_random_uuid(), 'de300000-0000-4000-8000-000000000001', d,
       CASE WHEN d = 7 THEN NULL ELSE TIME '10:00' END,
       CASE WHEN d = 7 THEN NULL ELSE TIME '20:00' END,
       d = 7
FROM generate_series(1, 7) AS d;

-- ---------------------------------------------------------------------
-- Çalışanlar
-- ---------------------------------------------------------------------
INSERT INTO staff (id, business_id, name, title, active, all_services, sort_order) VALUES
    ('de300000-0000-4000-8000-000000000011', 'de300000-0000-4000-8000-000000000001', 'Defne Aksoy',  'Kreatif direktör', TRUE, TRUE,  0),
    ('de300000-0000-4000-8000-000000000012', 'de300000-0000-4000-8000-000000000001', 'Elif Karaca',  'Renk uzmanı',      TRUE, FALSE, 1),
    ('de300000-0000-4000-8000-000000000013', 'de300000-0000-4000-8000-000000000001', 'Mert Yalçın',  'Kıdemli stilist',  TRUE, FALSE, 2);

-- ---------------------------------------------------------------------
-- Hizmetler
-- ---------------------------------------------------------------------
INSERT INTO service_offering (id, business_id, name, description, duration_minutes, price, status) VALUES
    ('de300000-0000-4000-8000-000000000021', 'de300000-0000-4000-8000-000000000001', 'Kesim ve fön',      'Yüz hattınıza göre kesim, yıkama ve fön',           45,  750.00, 'ACTIVE'),
    ('de300000-0000-4000-8000-000000000022', 'de300000-0000-4000-8000-000000000001', 'Fön',               'Yıkama ve hacimli fön',                             30,  400.00, 'ACTIVE'),
    ('de300000-0000-4000-8000-000000000023', 'de300000-0000-4000-8000-000000000001', 'Saç boyama',        'Tek renk boyama ve bakım kremi',                    90, 1800.00, 'ACTIVE'),
    ('de300000-0000-4000-8000-000000000024', 'de300000-0000-4000-8000-000000000001', 'Balyaj',            'El yapımı geçişli renk, tonlama dahil',            150, 3500.00, 'ACTIVE'),
    ('de300000-0000-4000-8000-000000000025', 'de300000-0000-4000-8000-000000000001', 'Keratin bakımı',    'Yıpranmış saçlar için yoğun bakım',                120, 2400.00, 'ACTIVE'),
    ('de300000-0000-4000-8000-000000000026', 'de300000-0000-4000-8000-000000000001', 'Sakal tasarımı',    'Sıcak havlu ile sakal şekillendirme',               30,  350.00, 'ACTIVE');

-- Kim hangi hizmeti verir (Defne hepsini yapar)
INSERT INTO staff_service (business_id, staff_id, service_id) VALUES
    -- Elif: renk ve bakım
    ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000012', 'de300000-0000-4000-8000-000000000022'),
    ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000012', 'de300000-0000-4000-8000-000000000023'),
    ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000012', 'de300000-0000-4000-8000-000000000024'),
    ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000012', 'de300000-0000-4000-8000-000000000025'),
    -- Mert: kesim, fön, sakal
    ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000013', 'de300000-0000-4000-8000-000000000021'),
    ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000013', 'de300000-0000-4000-8000-000000000022'),
    ('de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000013', 'de300000-0000-4000-8000-000000000026');

-- Elif öğleden sonra çalışır: Pazartesi–Cumartesi 12:00–20:00
INSERT INTO staff_working_hours (business_id, staff_id, day_of_week, closed, open_time, close_time)
SELECT 'de300000-0000-4000-8000-000000000001', 'de300000-0000-4000-8000-000000000012', d, FALSE, TIME '12:00', TIME '20:00'
FROM generate_series(1, 6) AS d;

-- ---------------------------------------------------------------------
-- Müşteriler (yalnızca sahte 555 numaraları)
-- ---------------------------------------------------------------------
INSERT INTO customer (id, business_id, phone, full_name, phone_verified_at, created_at, admin_note) VALUES
    ('de300000-0000-4000-8000-000000000031', 'de300000-0000-4000-8000-000000000001', '+905550100001', 'Zeynep Arslan', now() - interval '60 days', now() - interval '60 days', 'Sıcak fön sever, kahvesini şekersiz içer.'),
    ('de300000-0000-4000-8000-000000000032', 'de300000-0000-4000-8000-000000000001', '+905550100002', 'Selin Demir',   now() - interval '52 days', now() - interval '52 days', 'Boyada amonyaksız ürün tercih ediyor.'),
    ('de300000-0000-4000-8000-000000000033', 'de300000-0000-4000-8000-000000000001', '+905550100003', 'Can Öztürk',    now() - interval '45 days', now() - interval '45 days', NULL),
    ('de300000-0000-4000-8000-000000000034', 'de300000-0000-4000-8000-000000000001', '+905550100004', 'Ece Yıldız',    now() - interval '40 days', now() - interval '40 days', 'Saç derisi hassas; keratin öncesi test.'),
    ('de300000-0000-4000-8000-000000000035', 'de300000-0000-4000-8000-000000000001', '+905550100005', 'Burak Şahin',   now() - interval '33 days', now() - interval '33 days', NULL),
    ('de300000-0000-4000-8000-000000000036', 'de300000-0000-4000-8000-000000000001', '+905550100006', 'Deniz Kaya',    now() - interval '28 days', now() - interval '28 days', 'Her ay düzenli kesim.'),
    ('de300000-0000-4000-8000-000000000037', 'de300000-0000-4000-8000-000000000001', '+905550100007', 'Ayşe Çelik',    now() - interval '21 days', now() - interval '21 days', NULL),
    ('de300000-0000-4000-8000-000000000038', 'de300000-0000-4000-8000-000000000001', '+905550100008', 'Kerem Aydın',   now() - interval '14 days', now() - interval '14 days', 'Sakalı kısa ve keskin hatlı ister.'),
    ('de300000-0000-4000-8000-000000000039', 'de300000-0000-4000-8000-000000000001', '+905550100009', 'Nil Erdem',     now() - interval '9 days',  now() - interval '9 days',  NULL),
    ('de300000-0000-4000-8000-000000000040', 'de300000-0000-4000-8000-000000000001', '+905550100010', 'Ozan Koç',      now() - interval '4 days',  now() - interval '4 days',  NULL);

-- ---------------------------------------------------------------------
-- Randevular: geçmiş 3 açık gün, bugün, önümüzdeki 6 açık gün
-- (P3..P1 = geçmiş, T = bugün, F1..F6 = gelecek; pazarlar atlanır)
-- ---------------------------------------------------------------------
DO $$
DECLARE
    b CONSTANT UUID := 'de300000-0000-4000-8000-000000000001';
    today DATE := (now() AT TIME ZONE 'Europe/Istanbul')::date;
    days JSONB := '{}'::jsonb;
    d DATE;
    n INTEGER;
    rec RECORD;
    start_at TIMESTAMPTZ;
    svc_minutes INTEGER;
    cust RECORD;
BEGIN
    -- Geçmiş 3 açık gün
    d := today; n := 0;
    WHILE n < 3 LOOP
        d := d - 1;
        IF extract(isodow FROM d) <> 7 THEN
            n := n + 1;
            days := days || jsonb_build_object('P' || n, d);
        END IF;
    END LOOP;

    -- Bugün (pazarsa bugün randevu yok)
    IF extract(isodow FROM today) <> 7 THEN
        days := days || jsonb_build_object('T', today);
    END IF;

    -- Gelecek 6 açık gün
    d := today; n := 0;
    WHILE n < 6 LOOP
        d := d + 1;
        IF extract(isodow FROM d) <> 7 THEN
            n := n + 1;
            days := days || jsonb_build_object('F' || n, d);
        END IF;
    END LOOP;

    FOR rec IN
        SELECT * FROM (VALUES
            -- gün, saat,   çalışan, hizmet, müşteri, durum
            ('P3', '11:00', 11, 21, 31, 'BOOKED'),
            ('P3', '14:00', 12, 23, 32, 'BOOKED'),
            ('P2', '12:00', 13, 26, 33, 'BOOKED'),
            ('P2', '15:00', 11, 25, 34, 'CANCELLED'),
            ('P1', '13:00', 12, 24, 37, 'BOOKED'),
            ('P1', '16:00', 13, 21, 35, 'BOOKED'),
            ('T',  '10:30', 11, 21, 36, 'BOOKED'),
            ('T',  '13:00', 12, 23, 39, 'BOOKED'),
            ('T',  '15:30', 13, 26, 38, 'BOOKED'),
            ('T',  '17:00', 11, 22, 40, 'BOOKED'),
            ('F1', '11:00', 13, 21, 35, 'BOOKED'),
            ('F1', '12:00', 12, 25, 31, 'BOOKED'),
            ('F1', '18:00', 11, 22, 32, 'CANCELLED'),
            ('F2', '10:00', 11, 24, 34, 'BOOKED'),
            ('F2', '14:30', 13, 26, 40, 'BOOKED'),
            ('F3', '13:00', 12, 23, 36, 'BOOKED'),
            ('F4', '16:00', 11, 21, 38, 'BOOKED'),
            ('F5', '11:30', 13, 21, 33, 'BOOKED'),
            ('F6', '15:00', 12, 25, 39, 'BOOKED')
        ) AS t(day_key, at_time, staff_no, service_no, customer_no, status)
    LOOP
        CONTINUE WHEN NOT days ? rec.day_key;

        d := (days ->> rec.day_key)::date;
        start_at := (d + rec.at_time::time) AT TIME ZONE 'Europe/Istanbul';

        SELECT duration_minutes INTO svc_minutes
        FROM service_offering
        WHERE id = ('de300000-0000-4000-8000-0000000000' || rec.service_no)::uuid;

        SELECT id, full_name, phone INTO cust
        FROM customer
        WHERE id = ('de300000-0000-4000-8000-0000000000' || rec.customer_no)::uuid;

        INSERT INTO appointment (
            business_id, service_id, staff_id, customer_id,
            customer_name, customer_phone, start_time, end_time,
            status, created_at)
        VALUES (
            b,
            ('de300000-0000-4000-8000-0000000000' || rec.service_no)::uuid,
            ('de300000-0000-4000-8000-0000000000' || rec.staff_no)::uuid,
            cust.id,
            cust.full_name,
            cust.phone,
            start_at,
            start_at + make_interval(mins => svc_minutes),
            rec.status,
            LEAST(start_at - interval '3 days', now() - interval '1 hour'));
    END LOOP;

    -- Mert'in yıllık izni (gelecek 4. açık gün, o gün randevusu yok)
    INSERT INTO staff_time_off (business_id, staff_id, date, all_day, reason)
    VALUES (b, 'de300000-0000-4000-8000-000000000013', (days ->> 'F4')::date, TRUE, 'Yıllık izin');
END $$;

-- ---------------------------------------------------------------------
-- SMS geçmişi (panelde örnek; gerçek gönderim değildir)
-- ---------------------------------------------------------------------
INSERT INTO sms_message (business_id, appointment_id, type, phone, body, status, provider, created_at, sent_at)
SELECT a.business_id, a.id, 'BOOKING_CONFIRMED', a.customer_phone,
       'Serenza Sac Atolyesi: Randevunuz olusturuldu. '
           || to_char(a.start_time AT TIME ZONE 'Europe/Istanbul', 'DD.MM HH24:MI')
           || '. Randevularim: randevumtakip.com/serenza-atolyesi',
       'SENT', 'demo', a.created_at, a.created_at
FROM appointment a
WHERE a.business_id = 'de300000-0000-4000-8000-000000000001'
  AND a.status = 'BOOKED';

INSERT INTO sms_message (business_id, appointment_id, type, phone, body, status, provider, created_at, sent_at)
SELECT a.business_id, a.id, 'REMINDER', a.customer_phone,
       'Serenza Sac Atolyesi hatirlatma: '
           || to_char(a.start_time AT TIME ZONE 'Europe/Istanbul', 'HH24:MI')
           || ' randevunuz var. Adres: Mavi Zambak Sokagi No: 14, Nisantasi.',
       'SENT', 'demo', a.start_time - interval '3 hours', a.start_time - interval '3 hours'
FROM appointment a
WHERE a.business_id = 'de300000-0000-4000-8000-000000000001'
  AND a.status = 'BOOKED'
  AND a.start_time < now();

COMMIT;

-- Özet
SELECT
    (SELECT count(*) FROM staff            WHERE business_id = 'de300000-0000-4000-8000-000000000001') AS calisan,
    (SELECT count(*) FROM service_offering WHERE business_id = 'de300000-0000-4000-8000-000000000001') AS hizmet,
    (SELECT count(*) FROM customer         WHERE business_id = 'de300000-0000-4000-8000-000000000001') AS musteri,
    (SELECT count(*) FROM appointment      WHERE business_id = 'de300000-0000-4000-8000-000000000001') AS randevu,
    (SELECT count(*) FROM appointment      WHERE business_id = 'de300000-0000-4000-8000-000000000001' AND status = 'CANCELLED') AS iptal,
    (SELECT count(*) FROM appointment      WHERE business_id = 'de300000-0000-4000-8000-000000000001' AND start_time < now()) AS gecmis,
    (SELECT count(*) FROM sms_message      WHERE business_id = 'de300000-0000-4000-8000-000000000001') AS sms;
