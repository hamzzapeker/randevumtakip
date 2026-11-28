-- V6: Müşteri girişi (SMS doğrulama) için tablolar.
-- Mevcut verilere dokunmaz; yalnızca yeni yapı ekler.

-- 1) MÜŞTERİLER
-- Her müşteri tek bir işletmeye aittir (işletmeler arası veri ayrımı).
CREATE TABLE customer (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,

    -- Tek standart biçim: +905321234567
    phone VARCHAR(20) NOT NULL,

    -- Telefon doğrulandıktan sonra sorulur, başta boş olabilir
    full_name VARCHAR(150),

    phone_verified_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_customer_business
        FOREIGN KEY (business_id)
        REFERENCES business (id),

    -- Aynı işletmede aynı telefon bir kez kayıtlı olabilir
    CONSTRAINT uq_customer_business_phone
        UNIQUE (business_id, phone),

    -- Randevu tablosunun "aynı işletme" kontrolü için gerekli
    CONSTRAINT uq_customer_business_id
        UNIQUE (business_id, id),

    CONSTRAINT chk_customer_phone
        CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),

    CONSTRAINT chk_customer_full_name
        CHECK (full_name IS NULL OR length(trim(full_name)) > 0)
);

-- 2) DOĞRULAMA KODLARI
-- Kodun kendisi değil, şifrelenmiş hali (code_hash) saklanır.
CREATE TABLE customer_otp (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,
    phone VARCHAR(20) NOT NULL,

    code_hash VARCHAR(100) NOT NULL,

    expires_at TIMESTAMPTZ NOT NULL,

    -- Yanlış deneme sayısı
    attempt_count INTEGER NOT NULL DEFAULT 0,

    -- Kod başarıyla kullanıldığında dolar; bir kod iki kez kullanılamaz
    consumed_at TIMESTAMPTZ,

    -- Aynı yerden gelen aşırı istekleri sınırlamak için
    request_ip VARCHAR(64),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_customer_otp_business
        FOREIGN KEY (business_id)
        REFERENCES business (id),

    CONSTRAINT chk_customer_otp_phone
        CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),

    CONSTRAINT chk_customer_otp_attempts
        CHECK (attempt_count >= 0)
);

-- "Bu numaraya son bir saatte kaç kod gitti?" sorusu hızlı cevaplansın
CREATE INDEX idx_customer_otp_business_phone_created
    ON customer_otp (business_id, phone, created_at DESC);

-- "Bu adresten son bir saatte kaç istek geldi?" sorusu için
CREATE INDEX idx_customer_otp_ip_created
    ON customer_otp (request_ip, created_at DESC);

-- 3) RANDEVUYU MÜŞTERİYE BAĞLAMA
-- Eski randevularda boş kalır. Yeni randevularda dolacak.
ALTER TABLE appointment
    ADD COLUMN customer_id UUID;

-- Randevunun müşterisi, randevunun işletmesine ait olmak ZORUNDA.
ALTER TABLE appointment
    ADD CONSTRAINT fk_appointment_customer_same_business
        FOREIGN KEY (business_id, customer_id)
        REFERENCES customer (business_id, id);

CREATE INDEX idx_appointment_customer
    ON appointment (customer_id);