-- V21 (O3): Müşteri randevu kuralları.
--
-- 1) İşletme ayarları:
--    * max_booking_days_ahead: müşteri en fazla kaç gün sonrasına randevu
--      alabilir (varsayılan 30)
--    * max_active_appointments_per_customer: bir müşterinin aynı anda en
--      fazla kaç aktif (gelecekteki) randevusu olabilir (varsayılan 3)
--    Bu iki sınır uygulamada kontrol edilir; yalnızca YENİ randevulara uygulanır.
--
-- 2) Aynı müşteri, çalışan farklı olsa bile çakışan saatlere iki randevu
--    alamaz. Veritabanı kuralı (ex_appointment_customer_no_overlap) aynı anda
--    gelen iki isteğe karşı son savunma hattıdır.
--
-- Mevcut veride çakışan randevular (onaylanan yöntem):
--  * GEÇMİŞTE kalan çakışmalarda önce oluşturulan randevu korunur, sonraki
--    CANCELLED yapılır ve notuna açıklama eklenir. Silme yok; SMS gitmez.
--  * GELECEKTE (ya da şu an süren) bir çakışma varsa migration DURUR:
--    hangi randevunun kalacağına işletme karar vermeli.
--  * Müşteri kaydına bağlı olmayan eski randevular (customer_id NULL)
--    kurala dahil değildir.

-- 1) Ayarlar
ALTER TABLE business
    ADD COLUMN max_booking_days_ahead INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN max_active_appointments_per_customer INTEGER NOT NULL DEFAULT 3;

ALTER TABLE business
    ADD CONSTRAINT chk_business_max_booking_days_ahead
        CHECK (max_booking_days_ahead BETWEEN 1 AND 365),
    ADD CONSTRAINT chk_business_max_active_appointments
        CHECK (max_active_appointments_per_customer BETWEEN 1 AND 20);

-- 2a) Gelecekteki çakışma varsa dur
DO $$
DECLARE
    future_conflicts INTEGER;
BEGIN
    SELECT count(*) INTO future_conflicts
    FROM appointment a
    JOIN appointment b
      ON a.customer_id = b.customer_id
     AND a.id < b.id
     AND a.status <> 'CANCELLED'
     AND b.status <> 'CANCELLED'
     AND tstzrange(a.start_time, a.end_time, '[)')
         && tstzrange(b.start_time, b.end_time, '[)')
    WHERE a.end_time > now() OR b.end_time > now();

    IF future_conflicts > 0 THEN
        RAISE EXCEPTION
            'V21: Aynı müşterinin gelecekte çakışan % randevu çifti var. '
            'Çıkıştan önce bunlardan birini elle iptal edin '
            '(DEPLOY_NOTLARI.md, V21 bölümündeki sorgu).', future_conflicts;
    END IF;
END $$;

-- 2b) Geçmişteki çakışmaları çöz: her turda, çakışan çiftlerdeki EN YENİ
-- oluşturulmuş randevu iptal edilir; çakışma kalmayınca durur. Böylece her
-- grupta yalnızca gerçekten gereken kadar randevu iptal edilir.
DO $$
DECLARE
    victim UUID;
BEGIN
    LOOP
        SELECT b.id INTO victim
        FROM appointment a
        JOIN appointment b
          ON a.customer_id = b.customer_id
         AND a.id <> b.id
         AND a.status <> 'CANCELLED'
         AND b.status <> 'CANCELLED'
         AND tstzrange(a.start_time, a.end_time, '[)')
             && tstzrange(b.start_time, b.end_time, '[)')
         AND (a.created_at, a.id) < (b.created_at, b.id)
        ORDER BY b.created_at DESC, b.id DESC
        LIMIT 1;

        EXIT WHEN victim IS NULL;

        UPDATE appointment
        SET status = 'CANCELLED',
            notes = concat_ws(' ', NULLIF(notes, ''),
                '[V21: aynı müşterinin çakışan randevusu, otomatik iptal]')
        WHERE id = victim;

        victim := NULL;
    END LOOP;
END $$;

-- 2c) Kural: aynı müşteride iptal edilmemiş iki randevu çakışamaz
ALTER TABLE appointment
    ADD CONSTRAINT ex_appointment_customer_no_overlap
    EXCLUDE USING gist (
        customer_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (status <> 'CANCELLED' AND customer_id IS NOT NULL);
