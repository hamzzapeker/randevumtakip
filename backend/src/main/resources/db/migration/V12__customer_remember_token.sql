-- V12: "Beni hatırla" - müşteri her seferinde SMS kodu girmesin.
-- Mevcut verilere dokunmaz; yalnızca yeni bir tablo ekler.

-- Tarayıcıya rastgele bir anahtar verilir (çerez). Veritabanında
-- anahtarın kendisi değil, SHA-256 özeti (token_hash) saklanır.
-- Böylece veritabanı sızsa bile bu kayıtlarla kimse giriş yapamaz.
CREATE TABLE customer_remember_token (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,
    customer_id UUID NOT NULL,

    -- SHA-256 özeti, 64 karakter (hex)
    token_hash VARCHAR(64) NOT NULL,

    -- Her kullanımda ileri kaydırılır (müşteri geldikçe süre yenilenir)
    expires_at TIMESTAMPTZ NOT NULL,

    last_used_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_customer_remember_token_hash
        UNIQUE (token_hash),

    -- Anahtarın müşterisi, anahtarın işletmesine ait olmak ZORUNDA
    CONSTRAINT fk_customer_remember_token_customer
        FOREIGN KEY (business_id, customer_id)
        REFERENCES customer (business_id, id)
        ON DELETE CASCADE,

    CONSTRAINT chk_customer_remember_token_hash
        CHECK (token_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX idx_customer_remember_token_customer
    ON customer_remember_token (customer_id, created_at DESC);
