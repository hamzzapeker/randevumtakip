-- V19: Müşteriye ücretsiz anlık bildirim (hatırlatma, iptal, saat değişikliği).
--
-- Mevcut verilere etkisi:
-- 1) Yeni ve boş bir customer_push_subscription tablosu eklenir.
-- 2) SMS bildirimleri artık VARSAYILAN OLARAK KAPALI: müşteriye bildirim
--    önce ücretsiz anlık bildirimle gider. İşletme isterse panelden SMS'i açar.
--    Şu ana kadarki bütün işletmelerde (hepsi test işletmesi) SMS seçenekleri
--    kapatılır. Doğrulama kodu SMS'i bundan etkilenmez, her zaman gider.

CREATE TABLE customer_push_subscription (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,
    customer_id UUID NOT NULL,

    endpoint TEXT NOT NULL,
    p256dh VARCHAR(200) NOT NULL,
    auth VARCHAR(100) NOT NULL,

    user_agent VARCHAR(300),
    fail_count INTEGER NOT NULL DEFAULT 0,
    last_success_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Aynı cihaz aynı işletmede tek kayıt
    CONSTRAINT uq_customer_push_endpoint UNIQUE (business_id, endpoint),

    -- Müşteri, abonelikteki işletmeye ait olmak ZORUNDA
    CONSTRAINT fk_customer_push_customer
        FOREIGN KEY (business_id, customer_id)
        REFERENCES customer (business_id, id)
        ON DELETE CASCADE,

    CONSTRAINT chk_customer_push_endpoint
        CHECK (endpoint ~ '^https://')
);

CREATE INDEX idx_customer_push_customer
    ON customer_push_subscription (business_id, customer_id);

ALTER TABLE business ALTER COLUMN sms_confirmation SET DEFAULT FALSE;
ALTER TABLE business ALTER COLUMN sms_changes SET DEFAULT FALSE;
ALTER TABLE business ALTER COLUMN sms_reminder SET DEFAULT FALSE;

UPDATE business
SET sms_confirmation = FALSE,
    sms_changes = FALSE,
    sms_reminder = FALSE;
