-- V7: İşletmenin müşteri sayfasında görünen bilgileri ve ayarları.
-- Mevcut işletmelere dokunmaz: yeni alanlar boş başlar,
-- online iptal süresi varsayılan olarak 2 saattir.

ALTER TABLE business
    ADD COLUMN description VARCHAR(500),
    ADD COLUMN phone VARCHAR(20),
    ADD COLUMN address VARCHAR(300),
    ADD COLUMN map_url VARCHAR(500),
    ADD COLUMN instagram VARCHAR(30),
    ADD COLUMN customer_cancel_min_hours INTEGER NOT NULL DEFAULT 2;

ALTER TABLE business
    ADD CONSTRAINT chk_business_phone
        CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{7,14}$'),

    -- Harita bağlantısı yalnızca https ile başlayabilir
    ADD CONSTRAINT chk_business_map_url
        CHECK (map_url IS NULL OR map_url LIKE 'https://%'),

    ADD CONSTRAINT chk_business_instagram
        CHECK (instagram IS NULL OR instagram ~ '^[A-Za-z0-9._]{1,30}$'),

    ADD CONSTRAINT chk_business_cancel_hours
        CHECK (customer_cancel_min_hours BETWEEN 0 AND 72);
