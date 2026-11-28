-- V13: Abonelik ve ödeme takibi (platform yöneticisi için).
-- Mevcut verilere etkisi: business tablosuna 2 BOŞ sütun eklenir,
-- yeni ve boş bir subscription_payment tablosu oluşturulur.
-- Hiçbir işletmenin durumu (ACTIVE/SUSPENDED) değişmez.

-- 1) İşletmenin aylık ücreti ve ödemesinin geçerli olduğu son gün
ALTER TABLE business
    ADD COLUMN monthly_fee NUMERIC(10, 2),
    ADD COLUMN paid_until DATE;

ALTER TABLE business
    ADD CONSTRAINT chk_business_monthly_fee
        CHECK (monthly_fee IS NULL OR monthly_fee >= 0);

-- 2) Alınan ödemeler
CREATE TABLE subscription_payment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,

    amount NUMERIC(10, 2) NOT NULL,

    -- Bu ödeme kaç ayı kapsıyor
    months INTEGER NOT NULL,

    -- Ödemenin alındığı gün
    paid_on DATE NOT NULL,

    -- Ödemenin kapsadığı dönem (ikisi de dahil)
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,

    -- Ödeme geri alınırsa işletmenin eski "ödendiği son gün"e dönmek için
    previous_paid_until DATE,

    -- TRANSFER = havale/EFT, CARD = kart, CASH = elden, OTHER = diğer
    method VARCHAR(20) NOT NULL,

    note VARCHAR(300),

    -- Ödemeyi kaydeden platform yöneticisi
    recorded_by UUID,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_subscription_payment_business
        FOREIGN KEY (business_id)
        REFERENCES business (id),

    CONSTRAINT fk_subscription_payment_user
        FOREIGN KEY (recorded_by)
        REFERENCES app_user (id),

    CONSTRAINT chk_subscription_payment_amount
        CHECK (amount >= 0),

    CONSTRAINT chk_subscription_payment_months
        CHECK (months BETWEEN 1 AND 24),

    CONSTRAINT chk_subscription_payment_period
        CHECK (period_end >= period_start),

    CONSTRAINT chk_subscription_payment_method
        CHECK (method IN ('TRANSFER', 'CARD', 'CASH', 'OTHER'))
);

CREATE INDEX idx_subscription_payment_business_created
    ON subscription_payment (business_id, created_at DESC);
