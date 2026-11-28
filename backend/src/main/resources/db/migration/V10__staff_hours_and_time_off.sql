-- V10: Çalışana özel haftalık çalışma saatleri ve izinler.
-- Mevcut veriye etkisi yok: tablolar boş başlar. Bir çalışanın satırı
-- yoksa o gün işletmenin çalışma saatleri geçerlidir.

-- 1) HAFTALIK SAATLER (yalnızca işletme saatinden farklı olan günler)
CREATE TABLE staff_working_hours (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,
    staff_id UUID NOT NULL,

    -- 1 = Pazartesi ... 7 = Pazar
    day_of_week INTEGER NOT NULL,

    -- TRUE: o gün çalışmıyor
    closed BOOLEAN NOT NULL DEFAULT FALSE,

    open_time TIME(0),
    close_time TIME(0),

    CONSTRAINT fk_staff_hours_staff
        FOREIGN KEY (business_id, staff_id)
        REFERENCES staff (business_id, id)
        ON DELETE CASCADE,

    CONSTRAINT uq_staff_hours_day
        UNIQUE (staff_id, day_of_week),

    CONSTRAINT chk_staff_hours_day
        CHECK (day_of_week BETWEEN 1 AND 7),

    CONSTRAINT chk_staff_hours_times
        CHECK (
            closed = TRUE
            OR (open_time IS NOT NULL
                AND close_time IS NOT NULL
                AND open_time < close_time)
        )
);

-- 2) İZİNLER
CREATE TABLE staff_time_off (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,
    staff_id UUID NOT NULL,

    date DATE NOT NULL,
    all_day BOOLEAN NOT NULL DEFAULT TRUE,
    start_time TIME(0),
    end_time TIME(0),
    reason VARCHAR(200),

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_staff_time_off_staff
        FOREIGN KEY (business_id, staff_id)
        REFERENCES staff (business_id, id)
        ON DELETE CASCADE,

    CONSTRAINT chk_staff_time_off_times
        CHECK (
            all_day = TRUE
            OR (start_time IS NOT NULL
                AND end_time IS NOT NULL
                AND start_time < end_time)
        )
);

CREATE INDEX idx_staff_time_off_business_date
    ON staff_time_off (business_id, date);
