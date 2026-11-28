-- V14: Ödemesi geciken işletmenin otomatik askıya alınması.
-- Mevcut verilere etkisi: business tablosuna 1 BOŞ sütun eklenir.
-- Hiçbir işletmenin durumu bu dosyayla değişmez.

-- İşletme neden askıda?
--   NULL   = elle askıya alındı (ya da askıda değil)
--   UNPAID = ödeme yapılmadığı için sistem askıya aldı.
--            Ödeme kaydedilince sistem işletmeyi kendiliğinden tekrar açar.
ALTER TABLE business
    ADD COLUMN suspended_reason VARCHAR(20);

ALTER TABLE business
    ADD CONSTRAINT chk_business_suspended_reason
        CHECK (suspended_reason IS NULL OR suspended_reason IN ('UNPAID'));
