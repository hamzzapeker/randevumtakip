-- V17: Giriş denemeleri (şifre tahmin saldırılarına karşı).
-- Mevcut verilere etkisi yok; yalnızca yeni ve boş bir tablo eklenir.
-- Kayıtlar 1 gün sonra otomatik silinir. Şifreler ASLA kaydedilmez.

CREATE TABLE login_attempt (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- BUSINESS_ADMIN = işletme paneli, PLATFORM_ADMIN = platform paneli
    scope VARCHAR(20) NOT NULL,

    -- Küçük harfe çevrilmiş kullanıcı adı / e-posta
    login_name VARCHAR(150) NOT NULL,

    ip VARCHAR(64),

    success BOOLEAN NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_login_attempt_scope
        CHECK (scope IN ('BUSINESS_ADMIN', 'PLATFORM_ADMIN'))
);

CREATE INDEX idx_login_attempt_name
    ON login_attempt (scope, login_name, created_at);

CREATE INDEX idx_login_attempt_ip
    ON login_attempt (scope, ip, created_at);

CREATE INDEX idx_login_attempt_created
    ON login_attempt (created_at);
