-- V4: Daha önce Hibernate tarafından oluşturulan tabloları
-- migration altına alır. Tablolar zaten varsa hiçbir şey değişmez.

CREATE TABLE IF NOT EXISTS business_admin (
    id UUID NOT NULL,
    active BOOLEAN NOT NULL,
    created_at TIMESTAMP(6) WITH TIME ZONE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    username VARCHAR(100) NOT NULL,
    business_id UUID NOT NULL,

    CONSTRAINT business_admin_pkey
        PRIMARY KEY (id),

    CONSTRAINT uq_business_admin_username
        UNIQUE (username),

    CONSTRAINT fk_business_admin_business
        FOREIGN KEY (business_id)
        REFERENCES business (id)
);

CREATE TABLE IF NOT EXISTS business_working_hours (
    id UUID NOT NULL,
    close_time TIME(0) WITHOUT TIME ZONE,
    closed BOOLEAN NOT NULL,
    day_of_week INTEGER NOT NULL,
    open_time TIME(0) WITHOUT TIME ZONE,
    business_id UUID NOT NULL,

    CONSTRAINT business_working_hours_pkey
        PRIMARY KEY (id),

    CONSTRAINT uk_business_working_day
        UNIQUE (business_id, day_of_week),

    CONSTRAINT fk_working_hours_business
        FOREIGN KEY (business_id)
        REFERENCES business (id)
);

CREATE TABLE IF NOT EXISTS business_time_off (
    id UUID NOT NULL,
    all_day BOOLEAN NOT NULL,
    date DATE NOT NULL,
    end_time TIME(0) WITHOUT TIME ZONE,
    reason VARCHAR(255),
    start_time TIME(0) WITHOUT TIME ZONE,
    business_id UUID NOT NULL,

    CONSTRAINT business_time_off_pkey
        PRIMARY KEY (id),

    CONSTRAINT fk_time_off_business
        FOREIGN KEY (business_id)
        REFERENCES business (id)
);