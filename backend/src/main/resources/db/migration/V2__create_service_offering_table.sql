
CREATE TABLE service_offering (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    business_id UUID NOT NULL,
    name VARCHAR(150) NOT NULL,
    description VARCHAR(1000),

    duration_minutes INTEGER NOT NULL,
    price NUMERIC(10, 2) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_service_offering_business
        FOREIGN KEY (business_id)
        REFERENCES business (id),

    CONSTRAINT chk_service_offering_name
        CHECK (length(trim(name)) > 0),

    CONSTRAINT chk_service_offering_duration
        CHECK (duration_minutes > 0),

    CONSTRAINT chk_service_offering_price
        CHECK (price >= 0),

    CONSTRAINT chk_service_offering_status
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

CREATE INDEX idx_service_offering_business_id
    ON service_offering (business_id);
