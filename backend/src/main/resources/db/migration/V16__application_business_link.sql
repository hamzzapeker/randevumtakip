-- V16: Onaylanan başvuruyu açılan işletmeye bağla.
-- Mevcut verilere etkisi: business_application tablosuna 1 BOŞ sütun eklenir.
ALTER TABLE business_application
    ADD COLUMN business_id UUID;

ALTER TABLE business_application
    ADD CONSTRAINT fk_business_application_business
        FOREIGN KEY (business_id)
        REFERENCES business (id);
