-- V11: SMS bildirimleri.
-- Mevcut veriye etkisi: işletmelere bildirim ayarları eklenir
-- (müşteri SMS'leri açık, hatırlatma 3 saat önce, işletme bildirimi kapalı).
-- Randevulara "hatırlatma gönderildi" bilgisi eklenir (boş başlar).
-- Hiçbir kayıt silinmez.

-- 1) İŞLETME BİLDİRİM AYARLARI
ALTER TABLE business
    ADD COLUMN sms_confirmation BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN sms_changes BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN sms_reminder BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN reminder_hours_before INTEGER NOT NULL DEFAULT 3,
    ADD COLUMN notify_owner BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN notify_phone VARCHAR(20);

ALTER TABLE business
    ADD CONSTRAINT chk_business_reminder_hours
        CHECK (reminder_hours_before BETWEEN 1 AND 48),

    ADD CONSTRAINT chk_business_notify_phone
        CHECK (notify_phone IS NULL OR notify_phone ~ '^\+[1-9][0-9]{7,14}$');

-- 2) HATIRLATMA: hangi randevu saati için hatırlatma gönderildi?
-- Randevu ertelenirse saat değişir ve yeni saat için yeniden hatırlatılır.
ALTER TABLE appointment
    ADD COLUMN reminder_sent_for TIMESTAMP;

-- 3) GÖNDERİLEN SMS KAYITLARI
CREATE TABLE sms_message (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL REFERENCES business (id),
    appointment_id UUID REFERENCES appointment (id),

    type VARCHAR(30) NOT NULL,
    phone VARCHAR(20) NOT NULL,

    -- Doğrulama kodları burada gizlenmiş olarak saklanır
    body VARCHAR(500) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',

    provider VARCHAR(30),
    provider_message_id VARCHAR(100),
    error VARCHAR(500),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMPTZ,

    CONSTRAINT chk_sms_message_type
        CHECK (type IN (
            'OTP',
            'BOOKING_CONFIRMED',
            'BOOKING_CANCELLED',
            'BOOKING_RESCHEDULED',
            'REMINDER',
            'OWNER_NEW_BOOKING',
            'OWNER_CANCELLED'
        )),

    CONSTRAINT chk_sms_message_status
        CHECK (status IN ('PENDING', 'SENT', 'FAILED'))
);

CREATE INDEX idx_sms_message_business_created
    ON sms_message (business_id, created_at DESC);

-- Hatırlatma zamanlayıcısının hızlı çalışması için
CREATE INDEX idx_appointment_status_start
    ON appointment (status, start_time);
