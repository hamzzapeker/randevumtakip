-- V18: Anlık bildirimler (web push) - ücretsiz.
-- Mevcut verilere etkisi yok; yalnızca iki yeni ve boş tablo eklenir.

-- Platform ayarları (ör. bildirim imza anahtarı ilk açılışta burada üretilir).
-- Canlıda anahtarları çevre değişkeniyle vermek önerilir; o zaman bu tablo boş kalır.
CREATE TABLE app_setting (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- İşletme yöneticisinin bildirim almak istediği cihazlar
CREATE TABLE push_subscription (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,
    admin_id UUID NOT NULL,

    -- Tarayıcının bildirim adresi (Google, Apple, Mozilla sunucusu)
    endpoint TEXT NOT NULL,

    -- Bildirimi şifrelemek için tarayıcının verdiği anahtarlar
    p256dh VARCHAR(200) NOT NULL,
    auth VARCHAR(100) NOT NULL,

    user_agent VARCHAR(300),

    fail_count INTEGER NOT NULL DEFAULT 0,
    last_success_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_push_subscription_endpoint UNIQUE (endpoint),

    CONSTRAINT fk_push_subscription_business
        FOREIGN KEY (business_id) REFERENCES business (id) ON DELETE CASCADE,

    CONSTRAINT fk_push_subscription_admin
        FOREIGN KEY (admin_id) REFERENCES business_admin (id) ON DELETE CASCADE,

    CONSTRAINT chk_push_subscription_endpoint
        CHECK (endpoint ~ '^https://')
);

CREATE INDEX idx_push_subscription_business
    ON push_subscription (business_id);
