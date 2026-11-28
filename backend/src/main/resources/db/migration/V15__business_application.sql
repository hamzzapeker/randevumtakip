-- V15: Tanıtım sitesinden gelen işletme başvuruları.
-- Mevcut verilere etkisi yok; yalnızca yeni ve boş bir tablo eklenir.

CREATE TABLE business_application (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_name VARCHAR(150) NOT NULL,
    contact_name VARCHAR(150) NOT NULL,

    -- +90 ile başlayan 10 haneli Türkiye numarası (cep ya da sabit)
    phone VARCHAR(20) NOT NULL,

    city VARCHAR(80),
    sector VARCHAR(30),
    staff_count VARCHAR(10),
    message VARCHAR(1000),

    -- NEW = yeni, CONTACTED = arandı, APPROVED = hesap açıldı,
    -- REJECTED = olumsuz
    status VARCHAR(20) NOT NULL DEFAULT 'NEW',

    -- Yalnızca platform yöneticisinin gördüğü not
    admin_note VARCHAR(1000),

    request_ip VARCHAR(64),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_business_application_phone
        CHECK (phone ~ '^\+90[2-5][0-9]{9}$'),

    CONSTRAINT chk_business_application_status
        CHECK (status IN ('NEW', 'CONTACTED', 'APPROVED', 'REJECTED')),

    CONSTRAINT chk_business_application_sector
        CHECK (sector IS NULL OR sector IN (
            'BARBER', 'HAIR', 'BEAUTY', 'HEALTH', 'SPORT', 'OTHER')),

    CONSTRAINT chk_business_application_staff
        CHECK (staff_count IS NULL OR staff_count IN ('1', '2-3', '4-6', '7+'))
);

CREATE INDEX idx_business_application_created
    ON business_application (created_at DESC);

CREATE INDEX idx_business_application_ip_created
    ON business_application (request_ip, created_at);

CREATE INDEX idx_business_application_phone_created
    ON business_application (phone, created_at);
