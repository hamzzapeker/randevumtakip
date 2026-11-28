-- V9: Personel altyapısı.
--
-- Mevcut veriye etkisi:
--  * Her işletmeye, işletmenin adıyla bir "varsayılan çalışan" eklenir.
--  * Mevcut tüm randevular o işletmenin varsayılan çalışanına bağlanır.
--  * Çakışma kuralı "aynı işletmede" yerine "aynı çalışanda" olarak
--    yeniden tanımlanır. Tek çalışanlı işletmede bu tamamen aynı sonucu verir.
--  Hiçbir randevu silinmez, saatleri değişmez.

-- 1) ÇALIŞANLAR
CREATE TABLE staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,

    name VARCHAR(100) NOT NULL,

    -- Örn. "Usta berber", "Cilt bakım uzmanı" (isteğe bağlı)
    title VARCHAR(100),

    active BOOLEAN NOT NULL DEFAULT TRUE,

    -- TRUE: işletmenin tüm hizmetlerini yapar.
    -- FALSE: yalnızca staff_service tablosundaki hizmetleri yapar.
    all_services BOOLEAN NOT NULL DEFAULT TRUE,

    sort_order INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_staff_business
        FOREIGN KEY (business_id)
        REFERENCES business (id),

    -- Randevu ve hizmet eşlemesinin "aynı işletme" kontrolü için gerekli
    CONSTRAINT uq_staff_business_id
        UNIQUE (business_id, id),

    CONSTRAINT chk_staff_name
        CHECK (length(trim(name)) > 0)
);

CREATE INDEX idx_staff_business
    ON staff (business_id, sort_order);

-- 2) ÇALIŞAN - HİZMET EŞLEMESİ
-- Hizmet ve çalışan aynı işletmeye ait olmak ZORUNDA.
ALTER TABLE service_offering
    ADD CONSTRAINT uq_service_offering_business_id
        UNIQUE (business_id, id);

CREATE TABLE staff_service (
    business_id UUID NOT NULL,
    staff_id UUID NOT NULL,
    service_id UUID NOT NULL,

    PRIMARY KEY (staff_id, service_id),

    CONSTRAINT fk_staff_service_staff
        FOREIGN KEY (business_id, staff_id)
        REFERENCES staff (business_id, id)
        ON DELETE CASCADE,

    CONSTRAINT fk_staff_service_service
        FOREIGN KEY (business_id, service_id)
        REFERENCES service_offering (business_id, id)
        ON DELETE CASCADE
);

-- 3) HER İŞLETMEYE VARSAYILAN ÇALIŞAN
INSERT INTO staff (business_id, name, sort_order)
SELECT id, left(name, 100), 0
FROM business;

-- 4) RANDEVUYU ÇALIŞANA BAĞLAMA
ALTER TABLE appointment
    ADD COLUMN staff_id UUID;

UPDATE appointment a
SET staff_id = s.id
FROM staff s
WHERE s.business_id = a.business_id;

ALTER TABLE appointment
    ALTER COLUMN staff_id SET NOT NULL;

-- Randevunun çalışanı, randevunun işletmesine ait olmak ZORUNDA.
ALTER TABLE appointment
    ADD CONSTRAINT fk_appointment_staff_same_business
        FOREIGN KEY (business_id, staff_id)
        REFERENCES staff (business_id, id);

-- 5) ÇAKIŞMA KURALI: artık aynı ÇALIŞANDA iki randevu çakışamaz.
-- Kural adı aynı kalır; hata mesajları değişmeden çalışır.
ALTER TABLE appointment
    DROP CONSTRAINT ex_appointment_no_overlap;

ALTER TABLE appointment
    ADD CONSTRAINT ex_appointment_no_overlap
    EXCLUDE USING gist (
        staff_id WITH =,
        tsrange(start_time, end_time, '[)') WITH &&
    )
    WHERE (status <> 'CANCELLED');

CREATE INDEX idx_appointment_staff_start
    ON appointment (staff_id, start_time);
