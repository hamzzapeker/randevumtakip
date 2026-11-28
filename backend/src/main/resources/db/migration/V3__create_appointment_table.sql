
CREATE TABLE appointment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL
        REFERENCES business(id),

    service_id UUID NOT NULL
        REFERENCES service_offering(id),

    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(30) NOT NULL,

    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'BOOKED',

    notes TEXT,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_appointment_time
        CHECK (end_time > start_time),

    CONSTRAINT chk_appointment_status
        CHECK (status IN ('BOOKED', 'CANCELLED', 'COMPLETED'))
);

CREATE INDEX idx_appointment_business_start
    ON appointment (business_id, start_time);

CREATE INDEX idx_appointment_service
    ON appointment (service_id);
