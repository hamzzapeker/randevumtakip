-- V20 (K3): Randevu zamanlarını saat dilimli hale getir.
--
-- Önce: start_time / end_time / reminder_sent_for "timestamp" (saat dilimi
-- yok) ve İŞLETMENİN duvar saatini tutuyordu (ör. 10:30 İstanbul).
-- Sonra: "timestamptz", yani gerçek zaman anı. Uygulama bunu işletmenin
-- saat dilimine (business.timezone) çevirerek gösterir; ekranda görünen
-- saat DEĞİŞMEZ (10:30 yine 10:30).
--
-- Dönüşüm:
--  * start_time, end_time, reminder_sent_for: her randevu KENDİ işletmesinin
--    business.timezone değeriyle yorumlanır.
--  * created_at: veritabanının kendi saatiyle (CURRENT_TIMESTAMP) yazıldığı
--    için veritabanının TimeZone ayarıyla yorumlanır.
--
-- Hiçbir randevu silinmez; yalnızca sütun türü ve tutulma biçimi değişir.

-- Randevunun işletmesinin saat dilimi. pg_temp'te: bu bağlantı kapanınca
-- kendiliğinden silinir, veritabanında iz bırakmaz.
CREATE FUNCTION pg_temp.v20_business_zone(p_business_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
    SELECT timezone FROM business WHERE id = p_business_id
$$;

-- Çakışma kuralı tsrange kullanıyor; tür değişmeden önce kaldırılmalı
ALTER TABLE appointment
    DROP CONSTRAINT ex_appointment_no_overlap;

ALTER TABLE appointment
    ALTER COLUMN start_time TYPE TIMESTAMPTZ
        USING start_time AT TIME ZONE pg_temp.v20_business_zone(business_id),
    ALTER COLUMN end_time TYPE TIMESTAMPTZ
        USING end_time AT TIME ZONE pg_temp.v20_business_zone(business_id),
    ALTER COLUMN reminder_sent_for TYPE TIMESTAMPTZ
        USING reminder_sent_for AT TIME ZONE pg_temp.v20_business_zone(business_id),
    ALTER COLUMN created_at TYPE TIMESTAMPTZ
        USING created_at AT TIME ZONE current_setting('TimeZone');

-- Aynı kural, saat dilimli aralıkla: aynı çalışanda iptal edilmemiş iki
-- randevu çakışamaz.
ALTER TABLE appointment
    ADD CONSTRAINT ex_appointment_no_overlap
    EXCLUDE USING gist (
        staff_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (status <> 'CANCELLED');

DROP FUNCTION pg_temp.v20_business_zone(UUID);
