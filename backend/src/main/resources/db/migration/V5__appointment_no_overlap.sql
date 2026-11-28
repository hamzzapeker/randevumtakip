-- V5: Aynı işletmede, iptal edilmemiş iki randevunun saatleri çakışamaz.
-- Kod tarafındaki kontrol aynı anda gelen iki isteği kaçırabilir;
-- bu kural son savunma hattıdır.

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointment
    ADD CONSTRAINT ex_appointment_no_overlap
    EXCLUDE USING gist (
        business_id WITH =,
        tsrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (status <> 'CANCELLED');